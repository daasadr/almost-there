import { MODE_IDS, type ModeId } from "./stations";
import type { Locale } from "@/i18n/routing";

/**
 * Větev „nevím".
 *
 * Režim si vybere většina lidí hned — ale ne každý. Kdo neví, jaký cíl
 * hledá, je přesně ten, kvůli komu labyrint vznikl, a odpovědí „tak si
 * vyber" se mu nepomůže.
 *
 * Tři dvojice. Žádná se neptá na cíle ani na hodnoty; ptají se na
 * **teď** — co štve, co by potěšilo, co by zbylo, kdyby se nikdo
 * nedíval. Na to odpovědět jde.
 *
 * Z odpovědí se sečtou body a vyhraje režim s nejvyšším součtem. Je to
 * schválně hloupé počítání, na které je vidět: když někomu vyjde režim,
 * který mu nesedí, má si ho přepsat, ne hádat, co se v tom počítalo.
 */

export type Choice = {
  id: string;
  /** Kolik bodů dá kterému režimu. */
  points: Partial<Record<ModeId, number>>;
  text: Record<Locale, string>;
};

export type Pair = {
  id: string;
  question: Record<Locale, string>;
  options: [Choice, Choice];
};

export const PAIRS: Pair[] = [
  {
    id: "what-irks",
    question: {
      cs: "Co tě teď štve víc?",
      en: "Which bothers you more right now?",
      de: "Was stört dich im Moment mehr?",
    },
    options: [
      {
        id: "nothing-happens",
        points: { experience: 3, "try-out": 2, "for-fun": 2 },
        text: {
          cs: "Že se nic neděje. Dny jsou si podobné.",
          en: "That nothing is happening. The days all look alike.",
          de: "Dass nichts passiert. Die Tage gleichen sich.",
        },
      },
      {
        id: "too-much-unfinished",
        points: { "putting-off": 3, limits: 1, "unused-skill": 1 },
        text: {
          cs: "Že toho je moc a nic není dotažené.",
          en: "That there is too much and nothing is finished.",
          de: "Dass es zu viel ist und nichts fertig wird.",
        },
      },
    ],
  },
  {
    id: "what-pleases",
    question: {
      cs: "Co by tě za rok potěšilo víc?",
      en: "Which would please you more a year from now?",
      de: "Worüber würdest du dich in einem Jahr mehr freuen?",
    },
    options: [
      {
        id: "can-do-new",
        points: { "learn-something": 3, limits: 2, "try-out": 1 },
        text: {
          cs: "Umět něco, co dnes neumím.",
          en: "Being able to do something I can't today.",
          de: "Etwas zu können, das ich heute nicht kann.",
        },
      },
      {
        id: "have-made",
        points: { "leave-behind": 3, "unused-skill": 2 },
        text: {
          cs: "Mít hotové něco, co tu zůstane.",
          en: "Having finished something that stays.",
          de: "Etwas fertig zu haben, das bleibt.",
        },
      },
    ],
  },
  {
    id: "if-unseen",
    question: {
      cs: "Kdyby to nikdo nikdy neviděl —",
      en: "If nobody ever saw it —",
      de: "Wenn es nie jemand sehen würde —",
    },
    options: [
      {
        id: "still-worth",
        points: { "for-fun": 3, experience: 2, "try-out": 1 },
        text: {
          cs: "pořád to má smysl.",
          en: "it would still be worth it.",
          de: "hätte es trotzdem Sinn.",
        },
      },
      {
        id: "loses-point",
        points: { "leave-behind": 2, "unused-skill": 2, limits: 2 },
        text: {
          cs: "ztrácí to půlku smyslu.",
          en: "it loses half the point.",
          de: "verliert es den halben Sinn.",
        },
      },
    ],
  },
];

/**
 * Z odpovědí vybere režim.
 *
 * Při rovnosti vyhrává ten, který stojí dřív v `MODE_IDS` — jen aby
 * výsledek nezáležel na pořadí klikání. Člověk ho pak vidí i s tím,
 * z čeho vyšel, a může si vybrat jiný.
 */
export function deriveMode(choiceIds: string[]): ModeId {
  const score = new Map<ModeId, number>();

  for (const pair of PAIRS) {
    for (const option of pair.options) {
      if (!choiceIds.includes(option.id)) continue;

      for (const [mode, points] of Object.entries(option.points)) {
        const id = mode as ModeId;
        score.set(id, (score.get(id) ?? 0) + points);
      }
    }
  }

  let winner: ModeId = MODE_IDS[0];
  let best = -1;

  // Prochází se v pořadí `MODE_IDS`, ne podle mapy: při rovnosti má
  // rozhodnout pevné pořadí, ne to, co se zapsalo dřív.
  for (const mode of MODE_IDS) {
    const points = score.get(mode) ?? 0;
    if (points > best) {
      winner = mode;
      best = points;
    }
  }

  return winner;
}

/** Všechny volby z jedné dvojice i z ostatních — kvůli ověření vstupu. */
export function isKnownChoice(id: string): boolean {
  return PAIRS.some((pair) => pair.options.some((option) => option.id === id));
}
