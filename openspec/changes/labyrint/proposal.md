# Proposal

## Why

Prázdné políčko „jaký je tvůj cíl?" je nejtěžší okamžik v celé aplikaci.
Šablony řeší otázku „který z těchhle cílů", ne „co vlastně chci" — a kdo
na tu druhou neumí odpovědět, odejde dřív, než se k šablonám dostane.
Dagmařina kamarádka to pojmenovala rovnou: vymyslet cíl je pro ni těžší
než ho splnit, a uvažovala kvůli tomu o samostatné aplikaci.

Patří to sem, ne vedle. Výstup hledání jsou přesně ty vstupy, na kterých
stojí kvalita plánu — výchozí bod, popis okolností a překážky, o které se
to už jednou rozbilo. Samostatná aplikace by je musela předat a při
předávání by se ztratily. Navíc je to nejlepší branka zdarma do placené
části: člověk přijde, protože neví, a odchází s cílem, který si chce
nechat naplánovat.

## What Changes

- **Nová část aplikace „Labyrint"** — průchod několika zastaveními, na
  jehož konci má člověk pojmenovaný cíl, se kterým může rovnou založit
  plán.
- **Labyrint, ne bludiště.** V bludišti se bloudí, v labyrintu se jde
  jedna cesta k prozření. Žádné slepé uličky, žádné větvení do neznáma:
  zastavení jdou za sebou a **z každého se dá odejít s cílem**.
- **Deset zastavení, každé s jiným přístupem.** Žádné z nich nefunguje
  na každého, a proto jsou tam všechna — dohromady pokryjí nejvíc lidí.
  Šest sbírá podklady bez modelu, tři s modelem pracují, poslední je
  střed labyrintu.
- **Neptá se „co chceš".** Aplikace navrhuje, člověk reaguje. Přímá
  otázka po touze nebo hodnotách vrátí frázi; reakce na konkrétní
  nabídku, vzpomínka na konkrétní den nebo přiznaná závist vrátí data.
- **Dojít do středu a pořád nevědět je poctivý konec**, ne selhání. Tam
  se nabídnou věci, které aplikace neumí a které fungují: rozhovor
  s někým blízkým nad tímhle tématem, procházka v přírodě bez telefonu
  a zadání úkolu mozku před spaním, protože odpověď často přijde ve snu
  nebo jako první myšlenka po probuzení.
- **Zdarma, s měsíčním stropem na zastavení s modelem.** Po vyčerpání
  zůstává labyrint průchozí bez nich — se souhrnem vlastních odpovědí
  místo návrhů od modelu.
- **Předání do plánovače.** Vybraný cíl předvyplní zakládání cíle:
  název, popis, výchozí bod, návrh termínu a dohledanou šablonu.

## Capabilities

### New Capabilities

- `goal-discovery`: Průchod labyrintem — zastavení, jejich pořadí podle
  zvoleného režimu, návrhy cílů a jejich ladění, strop na použití
  modelu, uložení a návrat k rozdělanému průchodu, předání vybraného
  cíle do zakládání plánu.

### Modified Capabilities

Žádné. Plánovač ani šablony se nemění; labyrint jen plní jejich vstupy.

## Non-goals

- **Osobnostní test.** Žádné typy, žádná skóre, žádné „jsi typ
  Budovatel". Výsledkem je cíl s termínem, ne nálepka.
- **Terapie.** Labyrint se ptá na nespokojenost a závist, ale neléčí
  a nekomentuje. U zdraví, jídla a duševního stavu platí totéž
  upozornění jako u plánů.
- **Chat s modelem.** Volné okno s kurzorem je tentýž prázdný papír jako
  prázdné políčko pro cíl, jen dražší. Zastavení jsou ohraničená.
- **Generování plánu.** Labyrint končí pojmenovaným cílem. Rozpad na
  období a dny dělá plánovač, beze změny.
- **Náhrada šablon.** Kdo ví, co chce, jde rovnou na šablonu nebo píše
  vlastní cíl. Labyrint je pro toho, kdo neví.
- **Hledání za člověka.** Aplikace nabízí a ptá se; rozhodnutí, co je
  jeho cíl, zůstává jemu. Proto se nabízejí tři návrhy, ne jeden, a
  „žádný z nich" je platná odpověď.

## Impact

**Nové:**

- Stránky `/[locale]/labyrint/...` (veřejné, bez přihlášení).
- `src/lib/labyrinth/` — běh průchodu, pořadí zastavení podle režimu,
  sestavení podkladů pro model.
- `src/content/labyrinth/` — obsah zastavení: režimy, karty budoucnosti,
  znění otázek. Obsahová práce v rozsahu srovnatelném se šablonami.
- API pro tři zastavení s modelem, se stropem pokusů.
- Prisma: uložený průchod a jeho odpovědi.

**Dotčené:**

- `src/lib/crypto/prisma-extension.ts` — odpovědi z labyrintu jsou
  citlivé jako obsah cílů a musí přibýt mezi šifrovaná pole.
- `src/lib/ai/usage.ts` a `src/lib/rate-limit.ts` — nový druh operace
  a strop pro nepřihlášené.
- `src/components/plan/GoalForm.tsx` a `/app/goals/new` — předvyplnění
  z labyrintu, obdobně jako dnešní `?redo=<id>`.
- `messages/{cs,en,de}.json` — nejvíc textu, jaký zatím jedna změna
  přinesla.
- Zásady soukromí — co se v labyrintu ukládá a jak se to maže.

**Bez dopadu:** plánovač, přeplánování, platby, oznámení.
