#!/usr/bin/env bash
# Nasazení nové verze na server. Spouštěj na VPS z adresáře projektu:
#   ./deploy/deploy.sh                    nasadí novou verzi
#   ./deploy/deploy.sh rollback           vrátí předchozí verzi aplikace
#   ./deploy/deploy.sh rollback --force   totéž, i když nesedí databáze
#
# Předpoklad: repozitář je naklonovaný, vedle docker-compose.yml leží .env
# s vyplněnými hodnotami a nginx už je nakonfigurovaný.
#
# Když nová verze po spuštění neodpoví, skript sám vrátí tu předchozí.
# Uklízí se až úplně nakonec, když je jisté, že nová verze běží.
#
# Rollback vrací jen aplikaci, NE databázi. Migrace, které něco jen
# přidaly, staré verzi nevadí. Po přejmenování nebo smazání sloupce by
# ale stará verze naběhla, /api/health by hlásil, že je zdravá, a padala
# by až uživatelům. Takový rollback skript sám neudělá a řekne proč.

set -euo pipefail

cd "$(dirname "$0")/.."

MODE="${1:-deploy}"
FORCE="${2:-}"
case "$MODE:$FORCE" in
  deploy:|rollback:|rollback:--force) ;;
  *)
    echo "Použití: ./deploy/deploy.sh [rollback [--force]]" >&2
    exit 2
    ;;
esac

if [ ! -f .env ]; then
  echo "Chybí .env. Zkopíruj .env.example do .env a doplň hodnoty." >&2
  exit 1
fi

# Jedna hodnota z .env. Chybějící není chyba, od toho jsou výchozí.
env_value() {
  grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | tr -d "[:space:]\"'" || true
}

# Na kterém portu appka poslouchá — musí sedět s APP_PORT v .env,
# jinak by kontrola níž ťukala na cizí projekt.
APP_PORT="$(env_value APP_PORT)"
APP_URL="http://127.0.0.1:${APP_PORT:-3000}"
DB_USER="$(env_value POSTGRES_USER)"
DB_USER="${DB_USER:-almostthere}"
DB_NAME="$(env_value POSTGRES_DB)"
DB_NAME="${DB_NAME:-almostthere}"

IMAGE="almostthere:latest"
PREVIOUS="almostthere:previous"

# Které migrace zná běžící a které předchozí verze. Podle toho se pozná,
# jestli se dá vrátit. Neleží to ve /var/tmp, odkud systém staré soubory
# maže, a je to v .gitignore i .dockerignore.
STATE_DIR=".deploy"
KNOWN_CURRENT="$STATE_DIR/migrations-current"
KNOWN_PREVIOUS="$STATE_DIR/migrations-previous"
FAILURE_LOG="$STATE_DIR/last-failure.log"
mkdir -p "$STATE_DIR"
chmod 700 "$STATE_DIR"

# --- Kontrola, že aplikace běží ------------------------------------------

# Ptá se /api/health, který sahá i do databáze. Kdyby se čekalo na
# obyčejnou stránku, deploy by ohlásil „hotovo" i ve chvíli, kdy appka
# na databázi nedosáhne — a poznal by to až první uživatel. Úvodní
# stránka je navíc: health neprojde vykreslováním ani překlady.
is_healthy() {
  curl -fsS -m 10 -o /dev/null "$APP_URL/api/health" 2>/dev/null &&
    curl -fsS -m 10 -o /dev/null "$APP_URL/cs" 2>/dev/null
}

# Třikrát po sobě, ne jednou: kontejner, který padá a znovu nabíhá,
# mezi pády klidně jednou odpoví.
wait_healthy() {
  local deadline=$((SECONDS + 90)) streak=0
  while [ "$SECONDS" -lt "$deadline" ]; do
    if is_healthy; then
      streak=$((streak + 1))
      [ "$streak" -ge 3 ] && return 0
    else
      streak=0
    fi
    sleep 2
  done
  return 1
}

running_image() {
  local container
  container="$(docker compose ps -aq app | head -n 1)"
  [ -n "$container" ] || return 0
  docker inspect --format '{{.Image}}' "$container"
}

# --- Databáze a rollback -------------------------------------------------

applied_migrations() {
  docker compose exec -T db psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -tAc \
    'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL' \
    | LC_ALL=C sort
}

# Vadí tahle migrace starší verzi aplikace? Schválně přísně: zbytečně
# odmítnutý rollback jde vynutit, tiše rozbitá aplikace se nepozná.
is_breaking() {
  local sql added
  sql="$(sed 's/--.*//' "$1")"
  if grep -Eiq '\b(DROP|RENAME|TRUNCATE|SET NOT NULL|SET DATA TYPE)\b|ALTER COLUMN .* TYPE ' <<<"$sql"; then
    return 0
  fi
  # Nový povinný sloupec bez výchozí hodnoty: stará verze ho neumí vyplnit.
  added="$(grep -i 'ADD COLUMN' <<<"$sql" | grep -i 'NOT NULL' | grep -vi 'DEFAULT' || true)"
  [ -n "$added" ]
}

# Vypíše migrace, které předchozí verze nezná a které by jí vadily.
# Nenulový návrat znamená „nevím", a to se bere jako „nevracet".
breaking_migrations() {
  local applied name file
  [ -f "$KNOWN_PREVIOUS" ] || return 1
  applied="$(applied_migrations)" || return 1
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    file="prisma/migrations/$name/migration.sql"
    if [ ! -f "$file" ] || is_breaking "$file"; then
      echo "$name"
    fi
  done < <(LC_ALL=C comm -13 "$KNOWN_PREVIOUS" <(printf '%s\n' "$applied"))
}

rollback() {
  local force="${1:-}" breaking

  if ! docker image inspect "$PREVIOUS" >/dev/null 2>&1; then
    echo "Předchozí verze ($PREVIOUS) neexistuje, není se k čemu vrátit." >&2
    return 1
  fi

  if [ "$force" != "--force" ]; then
    if ! breaking="$(breaking_migrations)"; then
      echo "Nejde ověřit, jestli předchozí verze sedí k databázi. Nevracím." >&2
      echo "Zkontroluj: docker compose ps db" >&2
      echo "Vynutit to jde: ./deploy/deploy.sh rollback --force" >&2
      return 1
    fi
    if [ -n "$breaking" ]; then
      echo "Nevracím: předchozí verze by nad dnešní databází nefungovala. Migrace:" >&2
      echo "$breaking" | sed 's/^/    /' >&2
      echo "Bezpečná cesta je opravit chybu a nasadit znovu." >&2
      echo "Vynutit to jde: ./deploy/deploy.sh rollback --force" >&2
      return 1
    fi
  fi

  echo "==> Vracím předchozí verzi"
  # --no-build: staví se skoro dvě hodiny, tady se jen přepíná hotový image.
  docker tag "$PREVIOUS" "$IMAGE" || return 1
  docker compose up -d --no-build --no-deps app || return 1

  if ! wait_healthy; then
    echo "Neodpovídá ani předchozí verze. Zkontroluj: docker compose logs --tail=100 app" >&2
    return 1
  fi
  if [ -f "$KNOWN_PREVIOUS" ]; then
    cp "$KNOWN_PREVIOUS" "$KNOWN_CURRENT" || return 1
  fi
  echo "Předchozí verze běží a odpovídá."
}

# --- Co se stane při chybě -----------------------------------------------

# Zámek, podle kterého hlídač dostupnosti pozná, že nedostupnost je
# naše práce, a nemá kvůli ní budit. Uklízí se i při chybě a při
# přerušení — zapomenutý zámek by hlídače umlčel.
LOCK="/var/tmp/almostthere-deploy.lock"

# Jak daleko se došlo: start → build → switch → done.
STAGE="start"
RUNNING=""

on_exit() {
  local code=$?
  # Návrat se nesmí přerušit v půlce, ani Ctrl+C ani spadlým SSH.
  trap - EXIT
  trap '' INT TERM HUP
  set +e

  case "$STAGE" in
    build)
      # Stará verze pořád běží. Značka „latest" už ale může ukazovat na
      # novou, a obyčejné `docker compose up -d` (třeba po změně .env) by
      # ji spustilo bez migrací a bez kontroly.
      echo "Nasazení skončilo před přepnutím. Běžící aplikace se neměnila." >&2
      if [ -n "$RUNNING" ]; then docker tag "$RUNNING" "$IMAGE"; fi
      echo "Pokud chyba přišla až u migrací, ověř: docker compose run --rm migrate npx prisma migrate status" >&2
      ;;
    switch)
      echo "Nová verze se nerozjela." >&2
      # Návrat kontejner nahradí a jeho logy zmizí s ním.
      (umask 077; docker compose logs --no-color --tail=300 app >"$FAILURE_LOG" 2>&1)
      tail -n 30 "$FAILURE_LOG" >&2
      echo "Celý log je v $FAILURE_LOG" >&2
      if rollback; then
        echo "NASAZENÍ SE NEPOVEDLO, běží předchozí verze." >&2
      else
        echo "NASAZENÍ SE NEPOVEDLO A APLIKACE POTŘEBUJE ZÁSAH." >&2
      fi
      ;;
  esac

  rm -f "$LOCK"
  exit "$code"
}
trap on_exit EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
touch "$LOCK"

if [ "$MODE" = "rollback" ]; then
  rollback "$FORCE"
  exit
fi

# --- Nasazení ------------------------------------------------------------

echo "==> Stahuji změny z gitu"
SCRIPT_BEFORE="$(cksum <deploy/deploy.sh)"
git pull --ff-only
# Bash dál čte starou podobu skriptu. Bez tohohle by se každá jeho oprava
# projevila až o jedno nasazení později.
if [ "$SCRIPT_BEFORE" != "$(cksum <deploy/deploy.sh)" ]; then
  echo "==> Změnil se i tenhle skript, pouštím jeho novou podobu"
  exec bash deploy/deploy.sh
fi

echo "==> Označuji běžící verzi pro případný návrat"
# Bere se image běžícího kontejneru, ne „latest" — ta mohla zůstat po
# nepovedeném buildu. A jen když aplikace odpovídá: rozbitá verze nesmí
# přepsat poslední dobrou.
RUNNING="$(running_image)"
if [ -n "$RUNNING" ] && is_healthy; then
  if [ ! -f "$KNOWN_CURRENT" ]; then
    applied_migrations >"$KNOWN_CURRENT.tmp"
    mv "$KNOWN_CURRENT.tmp" "$KNOWN_CURRENT"
  fi
  docker tag "$RUNNING" "$PREVIOUS"
  cp "$KNOWN_CURRENT" "$KNOWN_PREVIOUS"
else
  echo "    aplikace teď neodpovídá, nechávám dřívější značku (pokud je)"
fi

STAGE="build"
echo "==> Sestavuji image"
# `migrate` se vyjmenovává schválně. Je v profilu `tools`, a služby
# z neaktivních profilů `docker compose build` bez vyjmenování přeskočí.
# Následné `run` by pak použilo starý image, ve kterém nové migrace ještě
# nejsou — a nová verze aplikace by běžela nad starým schématem.
#
# `--pull` se ptá po novější podobě základního obrazu. Bez něj Docker
# staví pořád nad tím `node:24-alpine`, který si stáhl kdysi poprvé,
# a bezpečnostní opravy Node se na server nedostanou.
docker compose build --pull app migrate

echo "==> Stahuji opravy databáze a měření"
# Totéž pro hotové obrazy: samotné `up` se po novějším neptá. Řady jsou
# dané v docker-compose.yml, takže Postgres zůstane na své hlavní verzi.
# Když se stažení nepovede, nasazení nepadá — poběží dosavadní podoba.
docker compose pull db umami ||
  echo "VAROVÁNÍ: nové obrazy databáze nebo Umami se nestáhly." >&2

echo "==> Spouštím databázi"
docker compose up -d --wait db

# Databáze pro měření návštěvnosti.
#
# Postgres pouští inicializační skripty jen nad prázdným svazkem a náš je
# dávno plný, takže ji musíme založit sami. Podmínka je tu proto, aby to
# šlo pustit při každém nasazení a podruhé to neudělalo nic.
echo "==> Ověřuji databázi pro měření"
UMAMI_DB="$(docker compose exec -T db psql -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT 1 FROM pg_database WHERE datname='umami'")"
if [ "$UMAMI_DB" != "1" ]; then
  echo "    zakládám databázi umami"
  docker compose exec -T db psql -U "$DB_USER" -d "$DB_NAME" -c "CREATE DATABASE umami"
fi

echo "==> Aplikuji migrace databáze"
# Běží před startem aplikace — kdyby appka naběhla dřív než schéma,
# první požadavky by spadly na chybějící sloupce.
docker compose run --rm migrate

# Kontrola navíc: `migrate deploy` umí skončit s nulou i tehdy, když se
# k databázi vůbec nedostane k tomu, co čekáme. Nová verze aplikace se
# nesmí rozjet nad starým schématem — projeví se to až u uživatele.
echo "==> Ověřuji, že schéma odpovídá kódu"
if ! docker compose run --rm migrate npx prisma migrate status; then
  echo "Databáze neodpovídá migracím. Aplikaci nespouštím." >&2
  exit 1
fi

STAGE="switch"
echo "==> Spouštím novou verzi"
# Jen aplikaci. Kdyby se tu pouštělo všechno, vrátila by se dobrá verze
# kvůli tomu, že se třeba nepovedlo stáhnout Umami.
docker compose up -d app

echo "==> Čekám, až aplikace naběhne"
if ! wait_healthy; then
  echo "Aplikace do 90 s neodpověděla." >&2
  exit 1
fi
STAGE="done"
echo "Nová verze odpovídá."

# --- Úklid ---------------------------------------------------------------
#
# Až tady, když je jisté, že nová verze běží. Chyba v úklidu už nasazení
# neshodí, jen se vypíše.

if applied_migrations >"$KNOWN_CURRENT.tmp"; then
  mv "$KNOWN_CURRENT.tmp" "$KNOWN_CURRENT"
else
  # Starý seznam je kratší než skutečnost, takže by se příště rollback
  # nanejvýš zbytečně odmítl.
  rm -f "$KNOWN_CURRENT.tmp"
  echo "VAROVÁNÍ: nepodařilo se zapsat seznam migrací." >&2
fi

echo "==> Spouštím ostatní služby a odstraňuji kontejnery zrušených"
# --remove-orphans se týká jen kontejnerů tohohle projektu (podle jména
# projektu, tedy adresáře). Svazků ani ostatních projektů na serveru se
# nedotkne.
docker compose up -d --remove-orphans ||
  echo "VAROVÁNÍ: některá z ostatních služeb se nespustila: docker compose ps" >&2

echo "==> Uklízím staré images"
# Bez -a! Maže jen images bez značky. S -a by zmizela i „previous",
# protože z ní žádný kontejner neběží.
docker image prune -f || echo "VAROVÁNÍ: úklid images selhal." >&2

# Cache z buildů si Docker drží donekonečna a na serveru s víc projekty
# z ní během měsíců narostou desítky gigabajtů. Týden je kompromis:
# běžné nasazení má cache pořád k dispozici, staré vrstvy odejdou.
docker builder prune -f --filter until=168h || echo "VAROVÁNÍ: úklid cache selhal." >&2

echo "Hotovo."
