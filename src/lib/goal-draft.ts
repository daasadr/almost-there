import { readStored, removeStored, writeStored } from "@/lib/safe-storage";

/**
 * Rozepsané zadání cíle uložené v prohlížeči.
 *
 * Drží se v `localStorage`, protože Android aplikaci odloženou na pozadí
 * ruší a `sessionStorage` by restart nepřežilo. To ale znamená, že údaje
 * zůstávají i po odhlášení — a s tím se musí počítat.
 *
 * Na společném telefonu doma je to reálná situace, ne teoretická: kdyby
 * se koncept ukazoval komukoliv, kdo se na tom zařízení přihlásí, uviděl
 * by název cíle někoho jiného. Proto je ke konceptu připsané, komu patří,
 * a cizímu se nevydá — rovnou se smaže.
 *
 * Druhá věc je stárnutí. Koncept, ke kterému se nikdo půl roku nevrátil,
 * už není rozdělaná práce, ale zapomenutý zbytek; po měsíci se zahodí sám.
 *
 * Hromadit se nemá co: je to jediný klíč, který se přepisuje na místě,
 * a při založení cíle i při zahození se maže.
 */

const DRAFT_KEY = "almostthere:goalDraft";

/** Po jak dlouhé nečinnosti se koncept zahodí sám. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type GoalDraft = {
  title: string;
  description: string;
  startingPoint: string;
  /**
   * Odpovědi na otázky šablony, podle `id` otázky.
   *
   * Nepovinné, protože cíl psaný od ruky žádné nemá. Ukládají se
   * s konceptem ze stejného důvodu jako všechno ostatní: kdo zavře
   * záložku uprostřed vyplňování, nemá o odpovědi přijít.
   */
  answers?: Record<string, string>;
  /**
   * Ze které šablony se cíl rozepisoval.
   *
   * Bez tohohle se rozepsaný cíl vracel do prázdného formuláře.
   * Šablona se totiž bere z adresy (`?template=…`) a kdo odešel
   * a vrátil se na „nový cíl", přišel rovnou o otázky — a s nimi
   * i o odpovědi, které do nich napsal. Vypadalo to, že se koncept
   * uložil jen napůl.
   */
  templateId?: string;
  /**
   * Ze kterého průchodu labyrintem cíl přišel.
   *
   * Podle toho se pozná, jestli koncept patří k cíli z labyrintu, se
   * kterým člověk právě přichází, nebo je to starší rozepsaný cíl.
   * Ten starší by jinak cíl z labyrintu přebil a formulář by ukázal
   * něco úplně jiného, než si člověk před chvílí vybral.
   */
  labyrinthId?: string;
  targetDate: string;
  importance: number;
  color: string;
};

type Envelope = {
  /** Komu koncept patří. Bez shody se nevydá. */
  userId: string;
  savedAt: number;
  data: GoalDraft;
};

export function clearGoalDraft(): void {
  removeStored(DRAFT_KEY);
}

export function saveGoalDraft(userId: string, data: GoalDraft): void {
  const envelope: Envelope = { userId, savedAt: Date.now(), data };
  writeStored(DRAFT_KEY, JSON.stringify(envelope));
}

/**
 * Vrátí koncept, jen když patří tomuhle uživateli a není starý.
 *
 * V ostatních případech ho po sobě rovnou uklidí — cizí ani prošlý
 * koncept nemá důvod v prohlížeči dál ležet.
 */
export function loadGoalDraft(userId: string): GoalDraft | null {
  const raw = readStored(DRAFT_KEY);
  if (!raw) return null;

  try {
    const envelope = JSON.parse(raw) as Partial<Envelope>;

    // Sem spadne i starší formát bez údaje o vlastníkovi. Komu patřil,
    // se zpětně zjistit nedá, takže se s ním zachází jako s cizím.
    if (envelope.userId !== userId) {
      clearGoalDraft();
      return null;
    }

    if (
      typeof envelope.savedAt !== "number" ||
      Date.now() - envelope.savedAt > MAX_AGE_MS
    ) {
      clearGoalDraft();
      return null;
    }

    return envelope.data ?? null;
  } catch {
    // Poškozený obsah není k ničemu a jen by překážel.
    clearGoalDraft();
    return null;
  }
}

/**
 * Koncept, který se má obnovit, když formulář dostal i předvyplnění.
 *
 * Jinde má koncept přednost, ale s cílem z labyrintu člověk přichází
 * hned po kliknutí „tenhle si beru“ — starší rozepsaný cíl by výběr
 * přebil a vypadalo by to, že se ztratil. Koncept téhož průchodu se
 * obnoví: to je jen návrat k rozepsanému cíli z labyrintu.
 */
export function draftToRestore(
  stored: GoalDraft | null,
  labyrinthId: string | undefined,
): GoalDraft | null {
  if (!stored) return null;
  if (labyrinthId && stored.labyrinthId !== labyrinthId) return null;
  return stored;
}

/** Má uživatel rozepsaný cíl, který stojí za připomenutí? */
export function hasGoalDraft(draft: GoalDraft | null): boolean {
  // Prázdný koncept vzniká i pouhým otevřením formuláře. Připomínat, že
  // „máš rozepsaný cíl“, když člověk jen nakoukl a odešel, by bylo otravné.
  return Boolean(draft && (draft.title.trim() || draft.description.trim()));
}
