import { z } from "zod";
import {
  MODE_IDS,
  STATIONS,
  STATION_IDS,
  pathFor,
  type ModeId,
  type StationId,
} from "@/content/labyrinth/stations";

/**
 * Průchod labyrintem.
 *
 * Čistá data a čisté funkce nad nimi — žádná databáze, žádný prohlížeč.
 * Je to schválně: průchod přihlášeného leží v databázi, průchod
 * nepřihlášeného v prohlížeči, a obojí musí počítat stejně. Kdyby běh
 * záležel na tom, kde je uloženo, rozešlo by se to při prvním rozdílu.
 *
 * Odpovědi jsou přírůstkový záznam, ne formulář. Každé zastavení přidá
 * svůj kousek a nic nepotřebuje vědět o ostatních; přeskočené prostě
 * nepřidá nic. Díky tomu se dá odejít z kteréhokoliv místa — podklady
 * nemusí být úplné, aby se z nich dalo něco vyčíst.
 */

/**
 * Návrh cíle od modelu.
 *
 * `why` je doložení z vlastních odpovědí člověka a je povinné: návrh,
 * u kterého není vidět, z čeho vyšel, je horoskop. Rozsah v týdnech
 * drží to, aby šel výsledek naplánovat — pod šest týdnů není co
 * rozpadat, nad dva roky si plán stejně nikdo nedočte.
 */
export const candidateSchema = z.object({
  id: z.string().min(1).max(64),
  /**
   * Krátký název cíle. Model ho má držet pod délkou názvu ve formuláři
   * cíle (80 znaků); 200 tu zůstává kvůli návrhům uloženým dřív —
   * přísnější schéma by rozdělaný průchod při načtení zahodilo celý.
   * Délku pak hlídá předání do formuláře (`handoff.ts`).
   */
  title: z.string().min(1).max(200),
  /**
   * Cíl celý: co přesně znamená „hotovo“ a co k tomu patří. Do názvu se
   * to nevejde, a přitom je to pro plán to nejdůležitější. Nepovinné
   * jen kvůli návrhům uloženým dřív, model ho posílá vždycky.
   */
  detail: z.string().min(1).max(1000).optional(),
  /** Z čeho návrh vyšel — citace vlastních odpovědí. */
  why: z.array(z.string().min(1).max(400)).min(1).max(5),
  /** Co po člověku bude chtít. */
  asks: z.string().min(1).max(600),
  /** Co z toho bude. */
  gives: z.string().min(1).max(600),
  weeks: z.number().int().min(6).max(104),
  /**
   * Dotýká se cíl zdraví, jídla, pohybu nebo duševního stavu?
   *
   * Hlásí to model, ne hledání klíčových slov. Seznam slov ve třech
   * jazycích by polovinu případů minul a druhou půlku označil
   * omylem — a tohle je přesně ta věc, která se nesmí minout.
   */
  sensitive: z.boolean().optional(),
});

export type Candidate = z.infer<typeof candidateSchema>;

/** Co které zastavení ukládá. */
export const ANSWER_SCHEMAS = {
  crossroads: z.object({ mode: z.enum(MODE_IDS) }),
  cards: z.object({
    liked: z.array(z.string().min(1).max(64)).max(200),
    rejected: z.array(z.string().min(1).max(64)).max(200),
  }),
  graveyard: z.object({
    items: z
      .array(
        z.object({
          what: z.string().min(1).max(300),
          /** Co to zastavilo. Nepovinné — ne každý to ví. */
          killedBy: z.string().max(300).optional(),
        }),
      )
      .max(12),
  }),
  envy: z.object({
    who: z.string().max(200).optional(),
    what: z.string().min(1).max(800),
  }),
  hours: z.object({
    split: z
      .array(
        z.object({
          area: z.string().min(1).max(64),
          hours: z.number().int().min(0).max(300),
        }),
      )
      .max(12),
  }),
  "good-day": z.object({ text: z.string().min(1).max(1500) }),
  question: z.object({
    question: z.string().min(1).max(600),
    // Prázdná odpověď je platná: otázka od modelu se uloží dřív, než na
    // ni člověk začne psát, a s povinným textem by uložení spadlo.
    answer: z.string().max(1500),
  }),
  candidates: z.object({ offered: z.array(candidateSchema).max(3) }),
  refine: z.object({
    /** Ke kterému návrhu se člověk vyjádřil a jak. */
    reactions: z
      .array(
        z.object({
          candidateId: z.string().min(1).max(64),
          verdict: z.enum(["warmer", "colder", "no"]),
          note: z.string().max(600).optional(),
        }),
      )
      .max(3),
    offered: z.array(candidateSchema).max(3).optional(),
  }),
  centre: z.object({}),
} as const;

export type AnswerFor<S extends StationId> = z.infer<(typeof ANSWER_SCHEMAS)[S]>;

const answersSchema = z.object({
  crossroads: ANSWER_SCHEMAS.crossroads.optional(),
  cards: ANSWER_SCHEMAS.cards.optional(),
  graveyard: ANSWER_SCHEMAS.graveyard.optional(),
  envy: ANSWER_SCHEMAS.envy.optional(),
  hours: ANSWER_SCHEMAS.hours.optional(),
  "good-day": ANSWER_SCHEMAS["good-day"].optional(),
  question: ANSWER_SCHEMAS.question.optional(),
  candidates: ANSWER_SCHEMAS.candidates.optional(),
  refine: ANSWER_SCHEMAS.refine.optional(),
  centre: ANSWER_SCHEMAS.centre.optional(),
});

export const walkSchema = z.object({
  answers: answersSchema.default({}),
  /** Zastavení, která člověk vědomě minul. */
  skipped: z.array(z.enum(STATION_IDS)).max(STATION_IDS.length).default([]),
  /**
   * Zastavení, ze kterých člověk odešel tlačítkem „Dál“.
   *
   * Odpověď sama zastavení neuzavírá. Dřív ano — a první klik na kartu
   * nebo první posun slideru hodin člověka přehodil na další zastavení,
   * než stihl dodělat zbytek.
   */
  passed: z.array(z.enum(STATION_IDS)).max(STATION_IDS.length).default([]),
  /** Cíl, se kterým z labyrintu odešel — vlastní nebo vybraný návrh. */
  chosen: z
    .object({
      title: z.string().min(1).max(200),
      /** Z návrhu, nebo napsaný rukou. */
      source: z.enum(["candidate", "own"]),
      weeks: z.number().int().min(6).max(104).optional(),
      /** Podrobnosti k vlastnímu cíli, které se nevešly do názvu. */
      detail: z.string().max(2000).optional(),
    })
    .optional(),
});

export type Walk = z.infer<typeof walkSchema>;

export function emptyWalk(): Walk {
  return { answers: {}, skipped: [], passed: [] };
}

/**
 * Načte uložený průchod.
 *
 * Nikdy nespadne. Uložený tvar se časem změní a člověk, který se po
 * půl roce vrátí k rozdělanému hledání, nemá dostat chybovou stránku —
 * dostane prázdný labyrint a začne znovu. Je to horší než převod dat
 * a lepší než rozbitá stránka.
 */
export function parseWalk(stored: string | null | undefined): Walk {
  if (!stored) return emptyWalk();

  try {
    const raw: unknown = JSON.parse(stored);
    const parsed = walkSchema.safeParse(withPassed(raw));
    return parsed.success ? parsed.data : emptyWalk();
  } catch {
    return emptyWalk();
  }
}

/**
 * Průchod uložený dřív, než existovalo `passed`.
 *
 * Tehdy byla hotová každá zastavení s odpovědí. Bez doplnění by se
 * rozdělaný průchod vrátil na rozcestí a člověk by musel všechno
 * odklikat znovu.
 */
function withPassed(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || "passed" in raw) return raw;
  const answers = (raw as { answers?: unknown }).answers;
  if (typeof answers !== "object" || answers === null) return raw;
  return {
    ...raw,
    passed: Object.keys(answers).filter((key): key is StationId =>
      (STATION_IDS as readonly string[]).includes(key),
    ),
  };
}

export function serializeWalk(walk: Walk): string {
  return JSON.stringify(walk);
}

/** Zvolený režim hledání, nebo `null`, dokud si člověk nevybral. */
export function modeOf(walk: Walk): ModeId | null {
  return walk.answers.crossroads?.mode ?? null;
}

/** Cesta, kterou tenhle průchod jde. */
export function pathOf(walk: Walk): StationId[] {
  return pathFor(modeOf(walk));
}

/** Má zastavení za sebou — odešel z něj dál, nebo ho vědomě minul. */
export function isDone(walk: Walk, station: StationId): boolean {
  return walk.passed.includes(station) || walk.skipped.includes(station);
}

/**
 * Kde se teď stojí.
 *
 * První zastavení cesty, které ještě nemá odpověď ani přeskočení.
 * Když jsou všechna hotová, je to střed — ten se „neodpovídá", takže
 * z něj cesta sama od sebe nikam nepokračuje.
 */
export function currentStation(walk: Walk): StationId {
  const path = pathOf(walk);
  return path.find((station) => !isDone(walk, station)) ?? path[path.length - 1];
}

/** Zastavení, na která se dá vrátit. */
export function visited(walk: Walk): StationId[] {
  return pathOf(walk).filter((station) => isDone(walk, station));
}

/** Kolikáté z kolika — pro ukazatel cesty. */
export function stepOf(
  walk: Walk,
  station: StationId,
): { index: number; total: number } {
  const path = pathOf(walk);
  return { index: path.indexOf(station) + 1, total: path.length };
}

export function answer<S extends StationId>(
  walk: Walk,
  station: S,
  value: AnswerFor<S>,
): Walk {
  // Ověřuje se i tady, ne jen na vstupu z rozhraní: tahle funkce je
  // jediná cesta, jak se do průchodu něco dostane.
  const parsed = ANSWER_SCHEMAS[station].parse(value);

  return {
    ...walk,
    answers: { ...walk.answers, [station]: parsed },
    // Odpověď přebíjí dřívější přeskočení — kdo se vrátil a vyplnil to,
    // už to nepřeskočil.
    skipped: walk.skipped.filter((skipped) => skipped !== station),
  };
}

/**
 * Smaže odpověď zastavení, na kterém se stojí.
 *
 * Kdo vymaže text, který napsal, nemá v podkladech zůstat ta stará verze.
 */
export function clearAnswer(walk: Walk, station: StationId): Walk {
  if (walk.answers[station] === undefined) return walk;
  const answers = { ...walk.answers };
  delete answers[station];
  return { ...walk, answers };
}

export function skip(walk: Walk, station: StationId): Walk {
  if (walk.skipped.includes(station)) return walk;

  const answers = { ...walk.answers };
  delete answers[station];

  return {
    ...walk,
    answers,
    skipped: [...walk.skipped, station],
    passed: walk.passed.filter((passed) => passed !== station),
  };
}

/**
 * Tlačítko „Dál“.
 *
 * S odpovědí zastavení uzavře, bez ní ho přeskočí — prázdné
 * zastavení, ze kterého člověk odešel, je přeskočené, ať se tlačítko
 * jmenuje jakkoliv.
 */
export function next(walk: Walk, station: StationId): Walk {
  if (walk.answers[station] === undefined) return skip(walk, station);
  if (walk.passed.includes(station)) return walk;
  return {
    ...walk,
    passed: [...walk.passed, station],
    skipped: walk.skipped.filter((skipped) => skipped !== station),
  };
}

/**
 * O zastavení zpátky.
 *
 * Odpovědi zůstanou — vrací se, aby je viděl nebo opravil, ne aby
 * o ně přišel. Znovu otevřené je předchozí zastavení i všechno za ním,
 * takže „Dál“ pak vede zase po jednom, ne skokem na konec.
 */
export function back(walk: Walk): Walk {
  const path = pathOf(walk);
  const index = path.indexOf(currentStation(walk));
  if (index <= 0) return walk;

  const reopened = new Set(path.slice(index - 1));
  return {
    ...walk,
    passed: walk.passed.filter((station) => !reopened.has(station)),
    skipped: walk.skipped.filter((station) => !reopened.has(station)),
  };
}

/** Dá se jít zpátky? Z rozcestí není kam. */
export function canGoBack(walk: Walk): boolean {
  return pathOf(walk).indexOf(currentStation(walk)) > 0;
}

/** Zastavení, která něco přinesla do podkladů. */
export function collected(walk: Walk): StationId[] {
  return pathOf(walk).filter(
    (station) => STATIONS[station].collects && walk.answers[station] !== undefined,
  );
}

/**
 * Smí se sáhnout na model?
 *
 * Volání s prázdným zadáním stojí peníze a vrátí frázi. Rozcestí samo
 * nestačí — vybraný režim říká, co člověk hledá, ne co o sobě ví.
 */
export function canAskModel(walk: Walk): boolean {
  return collected(walk).some((station) => station !== "crossroads");
}

/**
 * Zpátky na rozcestí.
 *
 * Zvolený režim mění zbytek cesty, takže se mění i to, co se bude
 * ptát. Odpověď z rozcestí se proto zahodí celá — kdo se vrací, aby
 * si vybral jinak, nemá se čeho držet.
 */
export function backToCrossroads(walk: Walk): Walk {
  const answers = { ...walk.answers };
  delete answers.crossroads;

  return {
    ...walk,
    answers,
    skipped: walk.skipped.filter((station) => station !== "crossroads"),
    passed: walk.passed.filter((station) => station !== "crossroads"),
  };
}

/** Odchod s cílem. Dá se z kteréhokoliv zastavení. */
export function leaveWith(
  walk: Walk,
  chosen: NonNullable<Walk["chosen"]>,
): Walk {
  return { ...walk, chosen: walkSchema.shape.chosen.unwrap().parse(chosen) };
}
