# Užitečné příkazy

Taháček na provoz AlmostThere. Všechno kromě posledního oddílu se
spouští **na serveru** v adresáři projektu:

```bash
ssh dasauser@box-4h2q.taildafd82.ts.net   # přes Tailscale
cd /opt/almostthere
```

> **Nikdy:** `docker compose down -v` ani `docker volume prune`.
> Obojí smaže svazek s databází — všechny účty, cíle i platby.

---

## Adresy

| Co | Kde |
|---|---|
| Správa uživatelů | `https://almost-there.eu/cs/administratorka` |
| Hlášení od uživatelů | `https://almost-there.eu/cs/administratorka#hlaseni` |
| Měření (Umami) | jen SSH tunelem, viz [umami.md](umami.md) |

Do správy se chodí **až po přihlášení**. Nepřihlášenému (i komukoli,
kdo není v `ADMIN_EMAILS`) adresa vrátí obyčejnou 404, ne přesměrování
na přihlášení — aby nikdo nepoznal, že tam něco je.

---

## Stav a logy

```bash
docker compose ps                       # běží všechny kontejnery?
docker compose logs -f app              # živé logy (Ctrl+C ukončí)
docker compose logs --since 1h app      # poslední hodina
docker compose logs --since 24h app | grep -i error
curl -fsS http://127.0.0.1:3002/api/health && echo OK   # odpovídá appka i databáze?
```

**Došly kredity na Anthropic API?** Uživatelé pak vidí jen „Nepovedlo
se to“ — v labyrintu i u plánů. Log to řekne přímo:

```bash
docker compose logs --since 24h app | grep -i "credit balance"
```

---

## Nasazení

```bash
./deploy/deploy.sh
```

Stáhne změny z GitHubu, přestaví image, pustí migrace databáze,
restartuje aplikaci a počká, až odpoví. Migrace jdou **jen** touhle
cestou — obyčejný `docker compose up -d --build` je přeskočí.

Když nová verze neodpoví, skript **sám vrátí předchozí** a skončí chybou.
Log nepovedené verze zůstane v `.deploy/last-failure.log`.

Návrat ručně — aplikace odpovídá, ale chová se špatně:

```bash
./deploy/deploy.sh rollback
```

Přepne na image `almostthere:previous`, takže trvá chvíli, ne dvě hodiny.
Drží se jen jedna předchozí verze.

**Databáze se nevrací.** Když nová verze nějaký sloupec přejmenovala nebo
smazala, stará by nad ní padala, a skript návrat odmítne. Pak je správná
cesta opravit chybu a nasadit znovu. `rollback --force` kontrolu přeskočí;
je pro případ, kdy je napůl funkční aplikace lepší než žádná.

> **Nepoužívat** `docker image prune -a` ani `docker system prune -a`,
> ani kvůli jinému projektu na serveru: smažou i `almostthere:previous`.

Restart bez nové verze (třeba po změně `.env`):

```bash
docker compose up -d app        # načte změněné .env
docker compose restart app      # jen restart, .env se znovu nečte
```

Po nasazení, když přibyly stránky:

```bash
docker compose exec app npm run indexnow
```

---

## Databáze

Vstup do databáze:

```bash
docker compose exec db psql -U almostthere -d almostthere
```

Dotazy níž se do ní vkládají celé, i se středníkem na konci. Ven `\q`.
Všechny jen čtou, nic nemění.

### Kdo kolik spotřeboval za AI — celkem

```sql
SELECT coalesce(u.email, '(bez účtu)') AS ucet,
       e.operation,
       count(*) AS volani,
       round(sum(e."costHellers") / 100.0, 2) AS kc
FROM "AiUsageEvent" e
LEFT JOIN "User" u ON u.id = e."userId"
GROUP BY 1, 2
ORDER BY 4 DESC;
```

### Kdo kolik spotřeboval — po dnech, posledních 30 dní

```sql
SELECT date(e."createdAt") AS den,
       coalesce(u.email, '(bez účtu)') AS ucet,
       e.operation,
       count(*) AS volani,
       round(sum(e."costHellers") / 100.0, 2) AS kc
FROM "AiUsageEvent" e
LEFT JOIN "User" u ON u.id = e."userId"
WHERE e."createdAt" > now() - interval '30 days'
GROUP BY 1, 2, 3
ORDER BY 1, 2;
```

„(bez účtu)“ jsou ukázky na webu, labyrint bez přihlášení a volání ze
smazaných účtů (při smazání se od člověka odpojí, útrata zůstane).

Druhy volání: `DECOMPOSE_GOAL` = nový plán (počítá se do limitu),
`REPLAN` = přeplánování, `LABYRINTH` = labyrint, `PDF_PLAN` = plán v PDF.

### Útrata celkem za tento měsíc

```sql
SELECT round(sum("costHellers") / 100.0, 2) AS kc_tento_mesic
FROM "AiUsageEvent"
WHERE "createdAt" >= date_trunc('month', now());
```

### Kolik je lidí v jakém stavu předplatného

```sql
SELECT "subscriptionStatus", "subscriptionSource", count(*)
FROM "User"
WHERE "deletedAt" IS NULL
GROUP BY 1, 2
ORDER BY 3 DESC;
```

### Noví lidé za posledních 14 dní

```sql
SELECT date("createdAt") AS den, count(*)
FROM "User"
WHERE "createdAt" > now() - interval '14 days'
GROUP BY 1
ORDER BY 1;
```

### Běží cron?

```sql
SELECT job, "ranAt", note FROM "CronRun";
```

`notify` by měl mít čas ne starší než pět minut. Když je starší, cron na
serveru neběží — oznámení, upozornění na konec zkoušky ani výmaz po
90 dnech pak nechodí. (Je to vidět i ve správě.)

### Upozornění a výmaz po 90 dnech

```sql
SELECT email, "subscriptionStatus", "subscriptionEndsAt",
       "retentionWarnedAt", "retentionPurgedAt"
FROM "User"
WHERE "retentionWarnedAt" IS NOT NULL OR "retentionPurgedAt" IS NOT NULL
ORDER BY "retentionWarnedAt" DESC NULLS LAST;
```

### Zásahy ve správě (přidělení, odebrání, smazání účtu)

```sql
SELECT "createdAt", "adminEmail", action, "targetUserId", detail
FROM "AdminAuditEvent"
ORDER BY "createdAt" DESC
LIMIT 30;
```

Obsah cílů, profilů a hlášení je v databázi zašifrovaný — v dotazech
se ukáže jako nečitelný text. To je v pořádku a tak to má zůstat.

---

## Cron

```bash
crontab -l          # co je naplánované
```

Mají tam být tři řádky: `api/cron/notify` (každých 5 minut),
`deploy/backup.sh` (v noci) a `deploy/watch.sh` (každých 5 minut).

Ruční spuštění rozesílání (tajemství se čte z `.env`, na obrazovku
se nevypíše):

```bash
curl -fsS -X POST \
  -H "Authorization: Bearer $(grep -E '^CRON_SECRET=' .env | cut -d= -f2-)" \
  https://almost-there.eu/api/cron/notify
```

Logy záloh a hlídače:

```bash
tail -n 30 /var/log/almostthere-backup.log
tail -n 30 /var/log/almostthere-watch.log
```

---

## Zálohy

```bash
./deploy/backup.sh                       # záloha hned teď
ls -lh /var/backups/almostthere | tail   # poslední zálohy
./deploy/restore.sh /var/backups/almostthere/db-RRRRMMDD-HHMMSS.sql.gz.enc
```

Obnova **přepíše** současnou databázi. Zálohu, kterou nikdo nezkusil
obnovit, nelze brát jako jistou — jednou za čas ji vyzkoušet nanečisto.

---

## Nginx a certifikát

```bash
sudo nginx -t && sudo systemctl reload nginx    # po změně konfigurace
sudo certbot renew --dry-run                    # obnova certifikátu funguje?
```

---

## Na vlastním počítači (vývoj)

Spouští se v adresáři repozitáře, v PowerShellu (testy v Git Bash
nefungují).

```powershell
npm run dev            # vývojový server
npm run check          # typy + lint + testy — musí projít před commitem
$env:NODE_OPTIONS="--max-old-space-size=2048"; npm run build   # build (bez stropu haldy padá)
npm run og             # překreslí náhledové obrázky po změně názvů šablon
npm run motivation     # přehled knihovny myšlenek, hledá opakování
```

Úkoly v Beads:

```powershell
bd ready               # co je připravené k práci
bd list --status open  # všechno otevřené
bd show at-xxx         # detail úkolu
```
