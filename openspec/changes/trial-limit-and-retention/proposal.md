# Proposal

## Why

První člověk zvenčí si během pár dnů založil šest plánů a protočil kolem
šedesáti korun za model — přesně to, čeho se zkušební období mělo bát:
zkoušet, co aplikace snese, ne dosáhnout cíle. Zkouška přitom měla
stejný limit jako placené předplatné, deset plánů. Peníze za model jdou
z jednoho malého kreditu, který jednou už došel.

Zároveň dvě věci kolem účtů neplní, co slibujeme:

- Zásady slibují, že 90 dní po konci předplatného obsah cílů smažeme.
  Nic to nedělá — data zůstávají napořád.
- Když někdo požádá o smazání účtu e-mailem nebo hlášením, správa nemá
  jak mu vyhovět. Účet si umí smazat jen on sám.

## What Changes

- **Zkušební období má dva nové plány místo deseti.** Počítá se za celé
  zkušební období, ne za kalendářní měsíc. Zkoušející to vidí předem:
  u spuštění zkoušky, v účtu, na přehledu i v chybě po vyčerpání —
  vždy s tím, že s placeným předplatným je to deset měsíčně. Ručně
  přidělený přístup má plných deset.
- **Smazání účtu ve správě.** Tlačítko u účtu, které vyžaduje opsat
  e-mail mazaného účtu; zapíše se do auditu. Maže stejně jako výmaz
  z nastavení. Vlastní účet správce ani jiný správcovský účet smazat
  nejde.
- **Výmaz 90 dní po konci předplatného.** Smažou se cíle (s plány,
  úkoly a obrázky) a profil „O mně“. Účet zůstane jako neplacený —
  Vision Board, labyrint a koupené plány v PDF fungují dál. Čtrnáct dní
  předem přijde e-mail; obnovení předplatného výmaz zastaví.
- Zásady a obchodní podmínky to popíšou přesně; nová verze právních
  dokumentů.

## Non-goals

- Nižší strop v korunách pro zkušební období. Limit dvou plánů ho
  nepřímo snižuje; když nebude stačit, řeší se zvlášť.
- Výmaz celého účtu po neaktivitě. Zásady nic takového neslibují.
- Mazání zákazníka ve Stripu (úkol `at-c28`).

## Capabilities

### New Capabilities

- `account-limits`: limit plánů ve zkušebním období, výmaz obsahu po
  konci předplatného, smazání účtu správcem.

## Impact

- `lib/ai/usage.ts` (limit), `lib/goals/planner.ts`, `api/goals`
  (chyba), `BudgetNotice`, `UsageMeter`, texty v cs/en/de.
- Nový `lib/account/retention.ts`, spouští se z `api/cron/notify`.
  Migrace: dvě značky u uživatele.
- `api/admin/users/[id]` (DELETE), komponenta ve správě, audit.
- `content/legal.ts`, `LEGAL_VERSION`, návod.
