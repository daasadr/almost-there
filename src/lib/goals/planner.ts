import "server-only";
import { db } from "@/lib/db";
import { PROFILE_SELECT, profileFromRow, type Profile } from "@/lib/profile/fields";
import { templateById } from "@/content/templates";
import { decomposeGoal, planUnit } from "@/lib/ai/decompose";
import { expandIntoBlocks, expandIntoDays, type GoalContext } from "@/lib/ai/expand";
import {
  assertWithinBudget,
  getPlanAllowance,
  PlanAllowanceError,
  recordUsage,
} from "@/lib/ai/usage";
import {
  childUnit,
  parseIsoDate,
  splitRange,
  toIsoDate,
  todayIso,
  type DateRange,
  type Unit,
} from "@/lib/plan/calendar";
import type { Locale } from "@/i18n/routing";
import { AiFormatError } from "@/lib/ai/call";
import { syncMilestones } from "./milestones";
import type { AiOperation, BlockLevel, Prisma } from "@/generated/prisma";

/**
 * Založení cíle a průběžné dorozpadávání plánu.
 *
 * Klíčové rozhodnutí: při založení se generuje jen nejvyšší úroveň. Nižší
 * se dopočítávají teprve tehdy, když se k nim uživatel přiblíží. Rozepsat
 * desetiletý cíl rovnou na dny by trvalo hodiny, stálo majlant a stejně by
 * to bylo k ničemu — plán se do té doby mnohokrát změní.
 */

type UserPrefs = {
  id: string;
  locale: string;
  timezone: string;
  dailyCapacityMinutes: number;
  restFrequency: string;
  reflectionMinutesDay: number;
  /** Profil „O mně"; použije se jen u cíle s `useProfile`. */
  profile?: Profile;
};

/** Slovní popis pro prompt. Model rozumí líp větě než enumu. */
const REST_WORDS: Record<string, string> = {
  NONE: "no fixed rest days",
  ONE_DAY_PER_WEEK: "one full rest day per week",
  TWO_DAYS_PER_WEEK: "two full rest days per week",
  EVERY_OTHER_DAY: "every other day is a rest day",
};

function asLocale(value: string): Locale {
  return (value === "cs" || value === "de" ? value : "en") as Locale;
}

/**
 * Důležitost cíle na stupnici 1–5 převedená na váhu.
 *
 * Podle vah se dělí denní kapacita mezi běžící cíle. Rozestupy jsou
 * schválně nerovnoměrné: rozdíl mezi „hlavní věc, kterou teď řeším“
 * a „něco, k čemu se dostanu“ má být znát mnohem víc než rozdíl mezi
 * dvěma prostředními stupni.
 */
const IMPORTANCE_WEIGHTS = [20, 35, 50, 75, 110] as const;

export function weightForImportance(importance: number): number {
  const index = Math.min(5, Math.max(1, Math.round(importance))) - 1;
  return IMPORTANCE_WEIGHTS[index];
}

/**
 * Zpátky z váhy na stupeň 1–5.
 *
 * Potřeba při plánování cíle znovu: ve formuláři se vybírá důležitost,
 * v databázi leží váha. Váha, která v řadě není (ze starých dat nebo
 * z ruční úpravy), spadne na nejbližší — lepší než prostředek, protože
 * se tím zachová, jestli šlo o okrajovou nebo hlavní věc.
 */
export function importanceFromWeight(weight: number): number {
  let best = 0;
  for (let i = 1; i < IMPORTANCE_WEIGHTS.length; i += 1) {
    if (
      Math.abs(IMPORTANCE_WEIGHTS[i] - weight) <
      Math.abs(IMPORTANCE_WEIGHTS[best] - weight)
    ) {
      best = i;
    }
  }
  return best + 1;
}

/**
 * Zaúčtuje spotřebu i u volání, které skončilo chybou.
 *
 * Tokeny se platí za každou odpověď, i za tu zahozenou. Kdyby se
 * zapisovaly jen úspěchy, strop by neviděl právě ten případ, proti
 * kterému má chránit — volání, které selhává dokola.
 */
async function accountFailure(
  userId: string,
  operation: AiOperation,
  label: string,
  error: unknown,
): Promise<void> {
  if (!(error instanceof AiFormatError) || !error.usage) return;

  await recordUsage({
    userId,
    operation,
    usage: error.usage,
    label: `${label} — NEÚSPĚCH`,
  });
}

function goalContext(
  user: UserPrefs,
  goal: {
    title: string;
    targetDate: Date;
    restatement: string | null;
    finalChallenge: string | null;
    locale: string;
    useProfile: boolean;
  },
  minutesForThisGoal: number,
  /** Dosažené milníky — ať se hotové nenaplánuje znovu jako denní úkol. */
  achieved: string[] = [],
): GoalContext {
  return {
    title: goal.title,
    targetDate: toIsoDate(goal.targetDate),
    restatement: goal.restatement,
    finalChallenge: goal.finalChallenge,
    // Z cíle, ne z uživatele — plán nesmí v půlce změnit jazyk.
    locale: asLocale(goal.locale),
    dailyCapacityMinutes: minutesForThisGoal,
    restFrequency: REST_WORDS[user.restFrequency] ?? REST_WORDS.ONE_DAY_PER_WEEK,
    reflectionMinutesPerDay: user.reflectionMinutesDay,
    achieved,
    // Živý profil, ne snímek z doby založení: kdo si upraví běžný den,
    // má ho mít i v týdnech, které se teprve rozepíšou.
    profile: goal.useProfile && user.profile ? user.profile : null,
  };
}

// ---------------------------------------------------------------------------
// Založení cíle
// ---------------------------------------------------------------------------

export async function createGoalWithPlan({
  userId,
  title,
  description,
  targetDate,
  locale,
  startingPoint,
  importance = 3,
  color = "lime",
  continuesFromId,
  templateId,
  useProfile = false,
}: {
  userId: string;
  title: string;
  /**
   * Ze které šablony cíl vzniká.
   *
   * Šablona do plánu nepřináší předvyplněná políčka — ta jsou jen
   * pohodlí. Přináší odborný pokyn, který uživatel nevidí a sám by ho
   * nenapsal, protože by musel ten obor umět.
   */
  templateId?: string;
  /**
   * Na který dotažený cíl tenhle navazuje.
   *
   * Řídí se tím i plán, ne jen historie. Předchozí cíl se načte a jde
   * do zadání pro model: co se jím umí, čím se prokázal a jaké milníky
   * cestou padly. Dřív to byl pouhý záznam a spoléhalo se na text, co
   * si uživatel přenesl do výchozího bodu — jenže ten se dá přepsat
   * i smazat a navazující cíl pak začínal od začátku oboru.
   */
  continuesFromId?: string;
  description?: string;
  targetDate: string;
  /** Jazyk stránky, ze které se cíl zakládá. V něm bude celý plán. */
  locale: Locale;
  /** Odkud uživatel začíná. */
  startingPoint?: string;
  /** Jak je cíl pro uživatele důležitý, 1–5. Řídí podíl na denní kapacitě. */
  importance?: number;
  /** Barva z palety, kterou je cíl označený napříč aplikací. */
  color?: string;
  /** Řídit plán profilem „O mně". Výchozí ne — viz `Goal.useProfile`. */
  useProfile?: boolean;
}): Promise<string> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      ...PROFILE_SELECT,
      id: true,
      locale: true,
      timezone: true,
      dailyCapacityMinutes: true,
      restFrequency: true,
      reflectionMinutesDay: true,
    },
  });

  // Dvě různé pojistky: limit plánů zná zákazník z ceníku, strop v korunách
  // je tichá ochrana proti zneužití. Poctivé použití narazí jen na ten první.
  const allowance = await getPlanAllowance(userId);
  if (allowance.exhausted) {
    throw new PlanAllowanceError(
      allowance.trial
        ? "Limit plánů zkušebního období je vyčerpaný."
        : "Měsíční limit nových plánů je vyčerpaný.",
      allowance.trial,
    );
  }
  await assertWithinBudget(userId);

  // Ostatní běžící cíle jdou do promptu, aby si AI nenaplánovala náročné
  // období na stejnou dobu jako už existující cíl (zadání, bod 7).
  const others = await db.goal.findMany({
    where: { userId, status: "ACTIVE" },
    select: { title: true, targetDate: true },
    orderBy: { targetDate: "asc" },
    take: 10,
  });

  const today = todayIso(user.timezone);

  /*
   * Co po sobě nechal cíl, na který tenhle navazuje.
   *
   * Dlouho byla vazba jen záznam pro historii a plán se jí neřídil —
   * spoléhalo se na to, že si uživatel přenese text do výchozího bodu.
   * Ten se ale dá přepsat i smazat, a pak navazující cíl začínal od
   * nuly v oboru, ve kterém má člověk hotovou zkoušku.
   */
  const predecessor = continuesFromId
    ? await db.goal.findFirst({
        where: { id: continuesFromId, userId },
        select: {
          title: true,
          restatement: true,
          finalChallenge: true,
          completionNote: true,
          milestones: {
            where: { achievedAt: { not: null } },
            orderBy: { targetDate: "asc" },
            select: {
              title: true,
              timeBlock: { select: { summary: true } },
            },
          },
        },
      })
    : null;

  const decomposed = await decomposeGoal({
    goal: title,
    // Odborný pokyn ze šablony. Tohle je to, proč šablona existuje:
    // uživatel ho nevidí a sám by ho nenapsal, protože by musel ten
    // obor umět.
    guidance: templateId ? templateById(templateId)?.guidance : undefined,
    // Popis od uživatele patří modelu, ne jen do databáze. Bez něj plánuje
    // podle názvu cíle a všechno ostatní si domýšlí.
    context: description,
    startingPoint,
    // Profil jen na výslovné přání u tohohle cíle. Načtený je vždy,
    // protože je to jeden dotaz tak jako tak; ven jde až tady.
    profile: useProfile ? profileFromRow(user) : null,
    targetDate,
    locale,
    today,
    dailyCapacityMinutes: user.dailyCapacityMinutes,
    restFrequency: REST_WORDS[user.restFrequency],
    reflectionMinutesPerDay: user.reflectionMinutesDay,
    otherActiveGoals: others.map((goal) => ({
      title: goal.title,
      targetDate: toIsoDate(goal.targetDate),
    })),
    continuation: predecessor
      ? {
          title: predecessor.title,
          restatement: predecessor.restatement,
          finalChallenge: predecessor.finalChallenge,
          completionNote: predecessor.completionNote,
          achieved: predecessor.milestones.map(
            (milestone) => milestone.timeBlock?.summary ?? milestone.title,
          ),
        }
      : undefined,
  }).catch(async (error) => {
    await accountFailure(userId, "DECOMPOSE_GOAL", `cíl „${title}“`, error);
    throw error;
  });

  const { plan, usage, ranges } = decomposed;

  // DECOMPOSE_GOAL, ne DECOMPOSE_MONTHLY: podle počtu těchhle záznamů se
  // počítá měsíční limit nových plánů, který zákazník zná z ceníku.
  await recordUsage({
    userId,
    operation: "DECOMPOSE_GOAL",
    usage,
    label: `cíl level=${plan.level} období=${plan.periods.length}`,
  });

  const level = planUnit(plan.level) as BlockLevel;

  const goal = await db.goal.create({
    data: {
      continuesFromId,
      userId,
      title,
      description: description || null,
      startingPoint: startingPoint || null,
      useProfile,
      targetDate: parseIsoDate(targetDate),
      locale,
      color,
      priorityWeight: weightForImportance(importance),
      templateId: templateId ?? null,
      restatement: plan.goalRestated,
      assumptions: plan.assumptions,
      finalChallenge: plan.finalChallenge ?? null,
      feasibility: plan.feasibility,
      feasibilityNote: plan.feasibilityNote,
      timeBlocks: {
        create: plan.periods.map((period, i) => ({
          level,
          startDate: ranges[i].startDate,
          endDate: ranges[i].endDate,
          title: period.title,
          summary: period.milestone,
          position: i + 1,
        })),
      },
    },
    select: { id: true },
  });

  // Milníky vycházejí z období nejvyšší úrovně — každá etapa je místo,
  // kde je co ukázat, a tedy i místo pro odměnu.
  await syncMilestones(goal.id);

  return goal.id;
}

// ---------------------------------------------------------------------------
// Průběžné dorozpadávání
// ---------------------------------------------------------------------------

type BlockRow = {
  id: string;
  level: BlockLevel;
  startDate: Date;
  endDate: Date;
  title: string | null;
  summary: string;
};

/**
 * Vybere blok, který se uživatele týká teď: ten, do kterého dnešek spadá,
 * jinak nejbližší budoucí. Když jsou všechny za námi, není co plánovat.
 */
function currentBlock(blocks: BlockRow[], today: Date): BlockRow | null {
  const containing = blocks.find(
    (block) => block.startDate <= today && today <= block.endDate,
  );
  if (containing) return containing;

  return blocks.find((block) => block.endDate >= today) ?? null;
}

/**
 * Kolik minut denně připadá na tenhle cíl.
 *
 * Kapacita se dělí mezi běžící cíle podle váhy. Bez toho by si každý cíl
 * naplánoval celý den a dohromady by z toho vyšlo něco, co se nedá stihnout
 * — přesně to, čemu má harmonizace zabránit (zadání, bod 7).
 */
async function minutesForGoal(
  userId: string,
  goalId: string,
  capacity: number,
): Promise<{ mine: number; others: number }> {
  const active = await db.goal.findMany({
    where: { userId, status: "ACTIVE" },
    select: { id: true, priorityWeight: true },
  });

  const totalWeight = active.reduce(
    (sum, goal) => sum + Math.max(1, goal.priorityWeight),
    0,
  );
  const mineWeight = Math.max(
    1,
    active.find((goal) => goal.id === goalId)?.priorityWeight ?? 50,
  );

  if (totalWeight <= 0) return { mine: capacity, others: 0 };

  const mine = Math.max(15, Math.round((capacity * mineWeight) / totalWeight));
  return { mine, others: Math.max(0, capacity - mine) };
}

export type PlanProgress = {
  /** Kolik volání AI se při dorozpadu provedlo. */
  calls: number;
  /** Nejnižší dosažená úroveň. */
  reached: BlockLevel | null;
  /** Hotovo — na dnešek už existují denní úkoly. Když ne, volej znovu. */
  done: boolean;
};

/**
 * Dorozpadá plán tak, aby na dnešek existovaly konkrétní úkoly.
 *
 * Postupuje shora dolů a na každé úrovni dogeneruje jen ten jeden blok,
 * do kterého dnešek spadá. Když už rozpad existuje, neudělá nic — je to
 * bezpečné volat při každém načtení stránky.
 *
 * `maxCalls` úmyslně omezuje jeden požadavek na jedno volání modelu.
 * U ročního cíle by se jinak zřetězily tři (měsíce → týdny → dny) a
 * požadavek by běžel i přes tři minuty — to už spolehlivě utne proxy
 * nebo netrpělivý uživatel. Klient místo toho zavolá endpoint víckrát.
 */
export async function ensureCurrentPlan(
  goalId: string,
  { maxCalls = 1 }: { maxCalls?: number } = {},
): Promise<PlanProgress> {
  const goal = await db.goal.findUniqueOrThrow({
    where: { id: goalId },
    select: {
      id: true,
      userId: true,
      title: true,
      targetDate: true,
      restatement: true,
      finalChallenge: true,
      locale: true,
      status: true,
      useProfile: true,
      user: {
        select: {
          ...PROFILE_SELECT,
          id: true,
          locale: true,
          timezone: true,
          dailyCapacityMinutes: true,
          restFrequency: true,
          reflectionMinutesDay: true,
        },
      },
    },
  });

  const progress: PlanProgress = { calls: 0, reached: null, done: true };
  if (goal.status !== "ACTIVE") return progress;

  const today = parseIsoDate(todayIso(goal.user.timezone));
  const budget = await minutesForGoal(
    goal.userId,
    goal.id,
    goal.user.dailyCapacityMinutes,
  );
  /*
   * Potvrzené milníky. Jen potvrzené: datum dosažení zapisuje uživatel
   * sám, takže je to jeho slovo o tom, co má za sebou — ne náš odhad.
   */
  const achieved = await db.milestone.findMany({
    where: { goalId, achievedAt: { not: null } },
    orderBy: { targetDate: "asc" },
    // Souhrn období říká, co se tím umí; název milníku bývá jen štítek.
    select: { title: true, timeBlock: { select: { summary: true } } },
  });

  const context = goalContext(
    { ...goal.user, profile: profileFromRow(goal.user) },
    goal,
    budget.mine,
    achieved.map((milestone) => milestone.timeBlock?.summary ?? milestone.title),
  );

  // Nejvyšší úroveň vznikla při založení cíle.
  let siblings = await db.timeBlock.findMany({
    where: { goalId, parentBlockId: null },
    orderBy: { position: "asc" },
    select: blockSelect,
  });

  let block = currentBlock(siblings, today);

  while (block) {
    progress.reached = block.level;

    const nextUnit = childUnit(block.level as Unit);
    if (!nextUnit) break;

    let children = await db.timeBlock.findMany({
      where: { parentBlockId: block.id },
      orderBy: { position: "asc" },
      select: blockSelect,
    });

    if (children.length === 0) {
      // Došel limit volání na tenhle požadavek. Plán zůstane rozdělaný
      // a klient si řekne znovu — proto `done: false`.
      if (progress.calls >= maxCalls) {
        progress.done = false;
        break;
      }

      await assertWithinBudget(goal.userId);

      const ranges = splitRange(block.startDate, block.endDate, nextUnit);
      if (ranges.length === 0) break;

      children = await generateChildren({
        goalId,
        userId: goal.userId,
        context,
        parent: block,
        parentSiblings: siblings,
        childUnit: nextUnit,
        ranges,
        otherGoalMinutes: budget.others,
      });
      progress.calls += 1;
    }

    siblings = children;
    block = currentBlock(children, today);
  }

  /**
   * Dny na příští období dopředu.
   *
   * Dny vznikaly jen pro období, ve kterém je dnešek, a jen ve chvíli, kdy
   * uživatel aplikaci otevřel. Kdo se týden neozval, měl v plánu díru:
   * dny existovaly do konce rozepsaného týdne a pak nic, dokud se
   * nepřihlásil. A dny bez úkolů se nepočítají jako vynechané, takže
   * aplikace zrovna u toho, kdo zmizel, tvrdila, že se nic neděje.
   *
   * Rozepsat období dopředu stojí jedno volání a pár desetin koruny —
   * a je to práce, kterou bychom stejně udělali o týden později.
   */
  await ensureNextPeriod(goalId, goal.userId, context, today, progress, maxCalls);

  return progress;
}

/** Rozepíše nejbližší celé období, které leží za tím dnešním. */
async function ensureNextPeriod(
  goalId: string,
  userId: string,
  context: GoalContext,
  today: Date,
  progress: PlanProgress,
  maxCalls: number,
): Promise<void> {
  if (progress.calls >= maxCalls) {
    progress.done = false;
    return;
  }

  // Nejnižší úroveň nad dny — období, které se na dny rozpadá.
  const parents = await db.timeBlock.findMany({
    where: { goalId, endDate: { gt: today } },
    orderBy: { startDate: "asc" },
    select: {
      ...blockSelect,
      parentBlockId: true,
      _count: { select: { children: true } },
    },
  });

  const next = parents.find(
    (candidate) =>
      candidate.startDate > today &&
      candidate._count.children === 0 &&
      childUnit(candidate.level as Unit) !== null,
  );
  if (!next) return;

  const unit = childUnit(next.level as Unit)!;
  const ranges = splitRange(next.startDate, next.endDate, unit);
  if (ranges.length === 0) return;

  await assertWithinBudget(userId);

  const parentSiblings = await db.timeBlock.findMany({
    where: { goalId, parentBlockId: next.parentBlockId },
    orderBy: { position: "asc" },
    select: blockSelect,
  });

  const budget = await minutesForGoal(userId, goalId, 0);

  await generateChildren({
    goalId,
    userId,
    context,
    parent: next,
    parentSiblings,
    childUnit: unit,
    ranges,
    otherGoalMinutes: budget.others,
  });
  progress.calls += 1;
}

const blockSelect = {
  id: true,
  level: true,
  startDate: true,
  endDate: true,
  title: true,
  summary: true,
} as const;

/** Vygeneruje a uloží podbloky jednoho bloku. U dnů rovnou i úkoly. */
async function generateChildren({
  goalId,
  userId,
  context,
  parent,
  parentSiblings,
  childUnit: unit,
  ranges,
  otherGoalMinutes,
}: {
  goalId: string;
  userId: string;
  context: GoalContext;
  parent: BlockRow;
  parentSiblings: BlockRow[];
  childUnit: Unit;
  ranges: DateRange[];
  otherGoalMinutes: number;
}): Promise<BlockRow[]> {
  const parentInput = {
    unit: parent.level as Unit,
    title: parent.title,
    summary: parent.summary,
    range: { startDate: parent.startDate, endDate: parent.endDate },
  };

  const label = `${unit.toLowerCase()} pod ${toIsoDate(parent.startDate)}`;

  if (unit === "DAY") {
    const { days, usage } = await expandIntoDays({
      goal: context,
      parent: parentInput,
      ranges,
      otherGoalMinutesPerDay: otherGoalMinutes,
    }).catch(async (error) => {
      await accountFailure(userId, "DECOMPOSE_DAILY", label, error);
      throw error;
    });

    await recordUsage({
      userId,
      operation: "DECOMPOSE_DAILY",
      usage,
      label: `dny týdne ${toIsoDate(parent.startDate)} počet=${days.length}`,
    });

    // Jedna transakce: buď vznikne celý týden, nebo nic. Půlka týdne
    // v databázi by se pak dogenerovat nedala — kontrola „má potomky?“
    // by ji považovala za hotovou.
    //
    // Zápisy jdou po sobě, ne přes Promise.all: paralelní zápisy uvnitř
    // jedné transakce si umí navzájem zamknout řádky a celé to zatuhne.
    return db.$transaction(async (tx) => {
      const created: BlockRow[] = [];

      for (const [i, day] of days.entries()) {
        created.push(
          await tx.timeBlock.create({
            data: {
              goalId,
              parentBlockId: parent.id,
              level: "DAY",
              startDate: ranges[i].startDate,
              endDate: ranges[i].startDate,
              summary: day.summary,
              position: i + 1,
              tasks: {
                create: day.tasks.map((task, position) => ({
                  goalId,
                  title: task.title,
                  description: task.description || null,
                  type: task.type,
                  // Nula znamená „doba nedává smysl“, typicky u odpočinku.
                  // V databázi je to prázdná hodnota, ať UI nepíše „0 min“.
                  estimatedMinutes: task.estimatedMinutes || null,
                  position: position + 1,
                })),
              },
            },
            select: blockSelect,
          }),
        );
      }

      return created;
    });
  }

  const operation = unit === "WEEK" ? "DECOMPOSE_WEEKLY" : "DECOMPOSE_MONTHLY";

  const { children, usage } = await expandIntoBlocks({
    goal: context,
    parent: parentInput,
    childUnit: unit,
    ranges,
    siblingSummaries: parentSiblings
      .filter((sibling) => sibling.id !== parent.id)
      .map((sibling) => sibling.summary),
  }).catch(async (error) => {
    await accountFailure(userId, operation, label, error);
    throw error;
  });

  await recordUsage({
    userId,
    operation,
    usage,
    label: `${label} počet=${children.length}`,
  });

  const rows: Prisma.TimeBlockCreateManyInput[] = children.map((child, i) => ({
    goalId,
    parentBlockId: parent.id,
    level: unit as BlockLevel,
    startDate: ranges[i].startDate,
    endDate: ranges[i].endDate,
    title: child.title,
    summary: child.summary,
    position: i + 1,
  }));

  await db.timeBlock.createMany({ data: rows });

  return db.timeBlock.findMany({
    where: { parentBlockId: parent.id },
    orderBy: { position: "asc" },
    select: blockSelect,
  });
}
