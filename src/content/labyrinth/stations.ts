/**
 * Zastavení labyrintu a pořadí, ve kterém se procházejí.
 *
 * Labyrint se od bludiště liší tím, že se v něm nebloudí: je to jedna
 * cesta, po které se jde k prozření. Promítá se to i sem — cesta je
 * prostý seznam identifikátorů, žádné větvení a žádné podmínky. Změnit
 * pořadí znamená přepsat jedno pole v tomhle souboru; přidat zastavení
 * znamená dopsat řádek.
 *
 * Běh labyrintu z těchhle dat jen čte. Kdyby měl každý krok vlastní
 * stránku s vlastní navigací, bylo by osm režimů krát deset zastavení
 * míst, kde se dá pořadí rozbít.
 *
 * Texty zastavení tu nejsou — ty patří k jednotlivým zastavením
 * a k překladům. Tady je jen kostra.
 */

/** Druhy zastavení. Identifikátory jdou do adresy, takže se nemění. */
export const STATION_IDS = [
  "crossroads",
  "cards",
  "graveyard",
  "envy",
  "hours",
  "good-day",
  "question",
  "candidates",
  "refine",
  "centre",
] as const;

export type StationId = (typeof STATION_IDS)[number];

export type Station = {
  /**
   * Volá se u něj model?
   *
   * Rozhoduje o tom, co se stane po vyčerpání stropu: zastavení
   * s modelem se přeskočí, zbytek labyrintu zůstane průchozí.
   */
  ai: boolean;
  /**
   * Přispívá do podkladů pro návrhy?
   *
   * Zastavení, která nesbírají, se nezapočítávají do minima, které
   * musí být vyplněné, než se poprvé sáhne na model.
   */
  collects: boolean;
  /**
   * Smí se přeskočit bez vysvětlování?
   *
   * Platí u zastavení, která se ptají na nepříjemné věci. Přeskočení
   * nesmí mít žádný následek — jinak to není nabídka, ale nátlak.
   */
  skippable: boolean;
};

export const STATIONS: Record<StationId, Station> = {
  /** Jaký cíl člověk hledá. Určuje zbytek cesty. */
  crossroads: { ai: false, collects: true, skippable: false },
  /** Karty budoucnosti — přijmout, nebo odmítnout. */
  cards: { ai: false, collects: true, skippable: true },
  /** Co se začalo a nedodělalo a co to zastavilo. */
  graveyard: { ai: false, collects: true, skippable: true },
  /** Komu a co se závidí. Nejsilnější signál a zároveň nepříjemný. */
  envy: { ai: false, collects: true, skippable: true },
  /** Rozdělení omezeného počtu hodin mezi oblasti. */
  hours: { ai: false, collects: true, skippable: true },
  /** Den, po kterém se dobře spalo. */
  "good-day": { ai: false, collects: true, skippable: true },
  /** Jedna doplňující otázka, kterou by se nikdo jiný nezeptal. */
  question: { ai: true, collects: true, skippable: true },
  /** Tři návrhy cílů i s tím, z čeho vyšly. */
  candidates: { ai: true, collects: false, skippable: true },
  /** Tepleji, chladněji — druhé kolo návrhů. */
  refine: { ai: true, collects: false, skippable: true },
  /** Střed labyrintu: souhrn a cesty, které vedou mimo aplikaci. */
  centre: { ai: false, collects: false, skippable: false },
};

/** Režimy hledání — jaký cíl člověk vlastně hledá. */
export const MODE_IDS = [
  "putting-off",
  "learn-something",
  "leave-behind",
  "experience",
  "try-out",
  "limits",
  "unused-skill",
  "for-fun",
] as const;

export type ModeId = (typeof MODE_IDS)[number];

/**
 * Cesta pro každý režim.
 *
 * Všechny začínají rozcestím a končí středem; mezi tím se liší tím,
 * co má u toho kterého hledání smysl. Kdo hledá cíl, který odkládá,
 * má nejvíc co říct ke svým nedodělaným věcem; kdo hledá zábavu, se
 * nemá co vyptávat na promarněné roky.
 *
 * Zastavení s modelem stojí vždycky až za sběrem — model, který dostane
 * prázdné zadání, vrátí horoskop.
 */
export const PATHS: Record<ModeId, StationId[]> = {
  "putting-off": [
    "crossroads",
    "graveyard",
    "hours",
    "envy",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
  "learn-something": [
    "crossroads",
    "cards",
    "graveyard",
    "good-day",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
  "leave-behind": [
    "crossroads",
    "cards",
    "hours",
    "good-day",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
  experience: [
    "crossroads",
    "cards",
    "envy",
    "good-day",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
  "try-out": [
    "crossroads",
    "cards",
    "good-day",
    "envy",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
  limits: [
    "crossroads",
    "cards",
    "hours",
    "graveyard",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
  "unused-skill": [
    "crossroads",
    "cards",
    "graveyard",
    "good-day",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
  "for-fun": [
    "crossroads",
    "cards",
    "good-day",
    "question",
    "candidates",
    "refine",
    "centre",
  ],
};

/**
 * Cesta, dokud si člověk režim nevybral.
 *
 * Rozcestí je jediné, co se dá projít bez volby — za ním se cesta řídí
 * tím, co si vybral.
 */
export const ENTRY_PATH: StationId[] = ["crossroads"];

export function pathFor(mode: ModeId | null | undefined): StationId[] {
  return mode ? PATHS[mode] : ENTRY_PATH;
}
