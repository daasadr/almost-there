# Proposal

## Why

Plán sedí jen tak, jak dobře model zná člověka, pro kterého ho píše.
Popsat se znovu u každého cíle se ale nikomu nechce, a tak lidé píšou
obecně. Dagmar si na testovacím cíli „každý den v měsíci jedna věc, kterou
jsem ještě nedělala" musela výslovně připsat, ať je to použitelné pro
kohokoliv — protože popisovat do políčka svůj život jen kvůli jednomu cíli
se jí nechtělo. Plán, který mohl být šitý na míru, vyšel jako z katalogu.

Stačí se popsat jednou a u každého cíle zvlášť rozhodnout, jestli se má
plán podle toho popisu řídit.

## What Changes

- **Profil „O mně" v nastavení.** Šest nepovinných oddílů, každý s krátkou
  návodnou otázkou: kdo jsem a jak žiju, můj běžný den, co mě baví a těší,
  co mi nesedí, co je pro mě důležité, cokoli dalšího. Člověk napíše, co
  chce, aby AI věděla; nic z toho není povinné.
- **Zaškrtávátko „Použít profil" při zakládání cíle**, na viditelném
  místě, **výchozí stav nezaškrtnuté**. Ne u každého cíle člověk chce, aby
  se plán řídil jeho životem — a jde o osobní údaje, takže se posílají jen
  na výslovné přání. Volba se uloží k cíli a dá se později změnit.
- **Profil se čte při každém psaní plánu**, ne jen při založení: rozpad
  cíle, rozepisování týdnů a dnů i přeplánování. Čte se vždy aktuální
  profil, takže úprava profilu se promítne do dalších částí plánu.
- **Odměny za milníky se řídí profilem vždy.** Dosavadní pole „co mě
  těší / co mě netěší" v nastavení se slučují s odpovídajícími oddíly
  profilu; nebudou dvě místa na totéž. Odměny na zaškrtávátku nezávisí —
  dřív se těmi poli řídily bez ptaní a tak to zůstane.
- **Zdraví do profilu smí, ale profil k němu nevybízí.** U profilu stojí
  věta, že zdravotní údaje sem psát není nutné, a když je člověk napíše,
  použijí se jen pro jeho plán. Zásady ochrany osobních údajů dostanou
  odstavec o profilu a doplnění o tom, jak se zachází se zdravotními
  údaji, které tam člověk napíše sám.

## Non-goals

- **Model profil nevyplňuje ani nedoplňuje.** Žádné „pověz mi o sobě"
  rozhovorem, žádné odvozování profilu z cílů a úkolů. Profil je jen to,
  co člověk sám napíše.
- **Profil se nepoužívá v labyrintu, v demu ani u PDF plánů.** Labyrint
  sbírá vlastní podklady a demo i PDF plány jsou pro lidi bez účtu nebo
  bez vyplněného profilu. Rozšířit to jde později, až bude vidět, jestli
  se profil používá.
- **Žádný snímek profilu u cíle.** Cíl si nepamatuje, jak profil vypadal
  při založení. Kdo profil změní, mění ho pro všechny cíle se zaškrtnutím.
- **Žádná strukturovaná data** (věk, pohlaví, povolání jako výběr ze
  seznamu). Volný text v oddílech; model si z něj vezme, co potřebuje.

## Capabilities

### New Capabilities

- `user-profile`: profil „O mně" — jeho oddíly, ukládání a limity,
  volba „Použít profil" u cíle a to, kdy a jak se profil dostává do
  zadání pro model.

### Modified Capabilities

(žádné — v `openspec/specs/` zatím žádné specifikace nejsou)

## Impact

- **Databáze:** nové sloupce u uživatele pro oddíly profilu (šifrované),
  přejmenování `rewardLikes`/`rewardDislikes` na oddíly profilu se
  zachováním obsahu, nový sloupec `useProfile` u cíle. Migrace.
- **API:** `PATCH /api/account/preferences` (nebo samostatný endpoint
  profilu), `POST /api/goals` přijme `useProfile`, nová cesta ke změně
  volby u existujícího cíle.
- **Zadání pro model:** `lib/ai/decompose.ts`, `lib/ai/expand.ts`,
  `lib/goals/planner.ts`, `lib/goals/replan.ts`, `lib/goals/milestones.ts`.
  Každé volání u cíle se zaškrtnutím zaplatí za text profilu navíc.
- **UI:** stránka nastavení (nový oddíl místo polí pro odměny),
  formulář cíle (`GoalForm`), detail cíle (přepnutí volby).
- **Texty:** cs, en, de — oddíly, návodné otázky, zaškrtávátko,
  upozornění u zdraví, odstavec v zásadách soukromí (`content/legal.ts`).
- **Šifrování:** nová pole do `ENCRYPTED_FIELDS` ve stejném nasazení
  jako migrace.
