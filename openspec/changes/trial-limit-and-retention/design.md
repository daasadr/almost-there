# Design

## Limit ve zkušebním období

`getPlanAllowance` se podívá na stav předplatného. Při `TRIAL` je limit
`TRIAL_PLAN_ALLOWANCE` (výchozí 2) a počítají se záznamy
`DECOMPOSE_GOAL` za celou dobu účtu, ne od začátku měsíce. Zkouška se
dává jednou, takže „celá doba“ je totéž co „od začátku zkoušky“, a
zkouška přes přelom měsíce tím nedostane limit dvakrát.

Ručně přidělený přístup má stav `ACTIVE` se zdrojem `COMPLIMENTARY`,
takže na něj se zkušební limit nevztahuje — rozhodnutí Dagmar
6. 12. 2026: přidělení je vědomé.

Upozornění na přehledu (`BudgetNotice`) se při zkoušce ukazuje vždy,
ne až od 70 %: dva plány se vyčerpají jedním překlepem a člověk má
vědět dopředu, kolik jich má.

## Výmaz po 90 dnech

Rozhodnutí Dagmar 6. 12. 2026: maže se obsah, ne účet. Licence
k Vision Boardu patří ke každému účtu, i neplacenému, a doslovný výklad
zásad by ji bral lidem, kteří zrušili jen předplatné.

Kdo je na řadě:

- `CANCELED` se `subscriptionEndsAt` (konec posledního období),
- nebo ručně přidělený přístup, jehož `subscriptionEndsAt` uplynulo,
- a má aspoň jeden cíl nebo vyplněný profil.

Dvě značky u uživatele: `retentionWarnedAt` (odeslané upozornění)
a `retentionPurgedAt` (proběhlý výmaz, pro dohledání). Upozornění jde
76. den, výmaz 90. den, ale nejdřív sedm dní po upozornění. Účty, které
skončily dávno před nasazením, tak dostanou upozornění a smažou se až
za týden, ne hned.

Značka upozornění se zapisuje až po odeslání (stejně jako u připomínky
zkoušky). Kdyby se e-mail nedařil odeslat, výmaz se odkládá — slib
„napíšeme předem“ je silnější než slib termínu.

Nové předplatné (webhook se stavem `ACTIVE`/`TRIAL`) i ručně přidělený
přístup značku upozornění smažou, aby další konec předplatného
upozornil znovu.

Spouští se z `api/cron/notify` (každých pět minut). Dotaz je levný,
vlastní cron by byl další řádek v `crontab` k zapomenutí.

## Smazání správcem

`DELETE /api/admin/users/[id]` s tělem `{ confirm: email }`. Kontroluje
správce, shodu e-mailu, že cíl není správcovský účet, a zapíše
`AdminAuditEvent`. Maže `deleteAccount` — tatáž funkce jako výmaz
z nastavení, aby se nemohly rozejít.

Proti překliknutí: tlačítko je v řádku účtu nenápadné, otevře panel
s vysvětlením, co se smaže, a pole pro opsání e-mailu. Potvrzovací
tlačítko je neaktivní, dokud e-mail nesedí; server shodu ověřuje znovu.

## Rizika

- Strop zkoušky v korunách zůstává stejný jako u předplatného. Dva
  plány ho nepřímo snižují; přeplánování se do počtu nepočítá.
- Účty, kterým byl ručně přidělený přístup odebrán (stav `NONE`, bez
  data konce), výmaz nezachytí — není od čeho počítat. Je to pár účtů
  známých provozovatelce.

## Odchylky při implementaci (6. 12. 2026)

- Pravidlo výmazu je oddělené do `lib/account/retention-rule.ts` bez
  databáze, aby šlo otestovat; `retention.ts` jen vybírá, posílá a maže.
- Správa u lidí ve zkušební době ukazuje plány za celou zkoušku
  a limit `TRIAL_PLAN_ALLOWANCE`. Jinak by tabulka ukazovala „0 / 10"
  i u účtu, který už limit vyčerpal.
- Znění o uchování v zásadách přišlo zároveň o „mohl/a" (část `at-c28`).

## Review bezpečnosti

Prošlý diff proti hrozbám:

- **Autorizace mazání.** `DELETE /api/admin/users/[id]` prochází
  `requireAdmin` (nesprávce dostane 404 jako u ostatních cest správy).
  E-mail mazaného účtu se porovnává na serveru, ne jen v rozhraní.
  Správcovský účet ani vlastní účet smazat nejde.
- **CSRF.** Metoda DELETE s tělem `application/json` vyžaduje u cizího
  původu preflight, který server nepovolí, a přihlašovací cookie má
  SameSite=Lax. Stejné jako u přidělování přístupu.
- **Audit a logy.** Zápis `DELETE_ACCOUNT` nese jen id účtu, ne e-mail —
  výmaz má odstranit i ten. Logy výmazu a upozornění nesou jen id.
- **Omylem smazaná data.** Výmaz se týká jen `CANCELED` a vypršelého
  `COMPLIMENTARY`; aktivní předplatné ze Stripu se nemaže ani s prošlým
  datem (to je spíš nedoručený webhook). Bez úspěšně odeslaného
  upozornění se nemaže a mezi upozorněním a výmazem je aspoň týden.
- **Cron.** Žádný nový koncový bod; výmaz jede z `api/cron/notify`
  za stejným tajemstvím porovnávaným v konstantním čase.
- **E-mail.** Jméno uživatele jde do šablony přes `escapeHtml`.
- **Limit zkoušky.** Počítá se na serveru z `AiUsageEvent` za celou
  zkoušku; rozhraní jen ukazuje. Obejít ho jde jen novým účtem — to
  samé platí i bez změny a brání tomu ověření e-mailu a karta u zkoušky.

Přijatá rizika:

- Účet, kterému byl přidělený přístup ručně odebrán (stav `NONE`, bez
  data), výmaz nezachytí — datum konce se při odebrání maže. Týká se
  jednotek lidí, které správa zná jménem.
- Selže-li smazání obrázků, cíl se smaže i tak a složka zůstane
  osiřelá. Výmaz dat má přednost před úklidem disku.

