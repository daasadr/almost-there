import "server-only";
import { callStructured, type AiUsage } from "./call";
import {
  blockChildrenSchema,
  buildChildrenJsonSchema,
  buildDaysJsonSchema,
  weekDaysSchema,
  type ChildBlock,
  type PlannedDay,
} from "./schemas";
import { localeAiNames, type Locale } from "@/i18n/routing";
import { env } from "@/lib/env";
import { type Profile } from "@/lib/profile/fields";
import { profileLines } from "@/lib/profile/prompt";
import { daysInclusive, toIsoDate, type DateRange, type Unit } from "@/lib/plan/calendar";

/**
 * Fáze 2 a 3 rozpadu (zadání, bod 6): z období na kratší úseky a nakonec
 * na konkrétní dny s úkoly.
 *
 * Generuje se vždy jen nejbližší kus, ne celý plán dopředu. Rozepsat
 * desetiletý cíl rovnou na 3650 dní by stálo majlant a k ničemu by to
 * nebylo — plán se do té doby dvacetkrát změní.
 */

export type GoalContext = {
  title: string;
  targetDate: string;
  /** Jak AI cíl pochopila při prvním rozpadu — drží výklad pohromadě. */
  restatement?: string | null;
  /**
   * Závěrečná zkouška, čím se cíl prokáže.
   *
   * Dny se rozepisují po týdnu a každý týden model vidí jen svůj kousek
   * plánu. Bez tohohle řádku neví, k čemu to celé směřuje, a úkoly
   * vycházejí jako „dělej dál to co minule". Tady je to naopak jediný
   * pevný bod: ke zkoušce se připravuje a v posledním týdnu se dělá.
   */
  finalChallenge?: string | null;
  locale: Locale;
  dailyCapacityMinutes: number;
  restFrequency: string;
  reflectionMinutesPerDay: number;
  /**
   * Milníky, kterých už člověk na tomhle cíli dosáhl.
   *
   * Pojistka pro úroveň, na které se píšou skutečné úkoly. Týden i den
   * se odvozují ze souhrnu nadřazeného období a ten po přeplánování psal
   * model — když se do něj dostane něco hotového, zopakuje se to tady
   * jako úkol na dnešek. Seznam je krátký (milník je jeden na období)
   * a u dnů jde o nejčastější volání v provozu, takže se platí jednotky
   * řádků za to, že se nenaplánuje práce, která je za námi.
   */
  achieved?: string[];
  /**
   * Profil „O mně", jen u cíle s `useProfile`.
   *
   * Rozepisování dnů je nejčastější volání v provozu a právě tady se
   * profil nejvíc hodí: běžný den a to, co člověka baví, rozhodují
   * o konkrétních úkolech, ne o milnících.
   */
  profile?: Profile | null;
};

export type ParentBlock = {
  unit: Unit;
  title?: string | null;
  summary: string;
  range: DateRange;
};

const SHARED_RULES = `Write everything in the language you are told to use. Use the second person ("you"), plain concrete language, no motivational filler. Never mention that you are an AI or describe your own process.

Stay inside the parent period. You are filling in detail for one stretch of an existing plan, not redesigning the goal. Whatever the parent period says must be finished by its end is what you are working towards.`;

const CHILDREN_SYSTEM = `You are the planning engine behind AlmostThere, an app that turns ambitious goals into daily action.

You are given one period of an existing plan and you break it into shorter stretches. Each stretch gets a short label and a statement of what must be true when it ends.

Rules:

- Work backwards from the parent period's own milestone. The last stretch must land exactly on it.
- Every stretch must be checkable — a yes-or-no question at the end of it, not a vague direction.
- Front-load the groundwork and leave the final stretch lighter for consolidation and slack. Things overrun.
- Some stretches are shorter than others because the calendar says so. Expect less from a short one.

${SHARED_RULES}`;

const DAYS_SYSTEM = `You are the planning engine behind AlmostThere, an app that turns ambitious goals into daily action.

You are given one week of an existing plan and you turn it into concrete days. This is the level the person actually looks at each morning, so it has to be usable rather than impressive.

Rules:

- Each task must be something the person can finish and tick off. "Work on the project" is not a task; "draft the opening two paragraphs" is.
- Every task carries instructions in \`description\`: how to actually do it today, as two to four steps, one per line, no bullet characters. This is the whole difference between a plan and a list of intentions. "Go through the first block of the material" tells the person nothing and lets them tick off an hour of drifting. Instructions like "Read the theory on powers." / "Work ten exercises from the textbook, two of each kind: adding, subtracting, multiplying, dividing." / "Explain powers out loud as if to someone who has never met them — that is how you find out whether you actually understand." tell them what to do and what counts as done.
- Make the instructions specific to this goal. Name the number of repetitions, the section, the distance, the kind of exercise — whatever this particular goal makes concrete. Where you genuinely cannot know a specific, such as which textbook or which route, describe the shape instead: "ten exercises of the kind you are working on now".
- End the instructions with something that proves the work landed, where the goal allows it: explaining it to someone, one harder example, a short self-test. Where a person is learning something and is likely to get stuck, a step may be to write down what stayed unclear and talk it through with an AI chat. Ticking off "I spent time on it" creates a false sense of progress.
- Use whatever the person told you they have — the named textbook, the course, the equipment, the place. Those are what turn "go through the material" into "read the section on powers and work exercises 12 to 21". When you were given nothing specific, do not invent a source that may not exist.
- When the goal involves learning or understanding something and you have no named material for it — or their material does not cover it — send them to an AI chat. It is a source every single person already has, costs nothing, answers at their level and will keep going until they understand. Most people never think to use it for studying. Name the topic exactly: "ask an AI chat to explain closures and then have it test you with three questions" is a real task; "read up on closures" is not.
- Whenever you point them at an AI chat, add in brackets that Claude.ai is recommended but any chat they like will do. Write that in the language of the plan.
- For anything that is a skill rather than knowledge, build the day around one pattern: understand it with help, do it with help, then do it once more alone with the help closed. That last unassisted repetition is the whole point — it is the difference between having followed along and being able to do it. For example: have an AI chat explain how routing works in this framework, write the first page together with it, then close the chat and write a second page from scratch on your own.
- Aim the work at what the person will actually do, not at the syllabus. Someone who has been building real things does not need a week on what a variable is; they need the parts they have been skipping.
- Do not pad the instructions. Short lines that say what to do beat any amount of encouragement.
- Respect the stated daily capacity. The tasks for one day must add up to at most that many minutes, and usually less. A day that is impossible to finish teaches the person to ignore the plan.
- Rest is a planned item, not what is left over. Honour the stated rest preference: a rest day gets a single REST task and nothing else. Do not quietly schedule work on it.
- Include reflection as its own task when the person has asked for it — reviewing what worked is part of the plan, not an extra.
- Vary the days. Repeating the same task seven times is a sign you have stopped planning.
- The last day of the week should leave a little room. Weeks rarely go exactly as written.
- When the point of the goal is to be able to do something unaided, the AI chat explains and checks but never produces the thing being learned. Say so in the task itself: discuss the principle, work through an example, then make the person do their own version with the chat closed. A task that ends with them pasting someone else's answer into their own work has taught them nothing, and they will discover that late.
- If this week reaches or passes the goal's final target date, it is the closing week and must be planned as one. The shape is different from every other week: no new material, and the work is proving to themselves that they got there. Set tasks that test it rather than describe it — do the thing unaided, from scratch, under realistic conditions; run the full distance; cook the whole week without falling back; explain it to someone who does not know it. Add finishing touches on anything left half-done, and one task at the end that captures what changed. The last day should be light and should end with looking back. A plan that stops mid-stride leaves the person unsure whether they arrived; a plan that only recaps leaves them unsure whether they can.

${SHARED_RULES}`;

function unitWord(unit: Unit): string {
  return unit.toLowerCase();
}

/** Exportované kvůli testům: jinak se zadání nedá přečíst. */
export function goalLines(goal: GoalContext): string[] {
  const lines = [
    `Goal: ${goal.title}`,
    `Final target date: ${goal.targetDate}`,
    `Write in: ${localeAiNames[goal.locale]}`,
    `Time available per day: about ${goal.dailyCapacityMinutes} minutes`,
    `Rest preference: ${goal.restFrequency}`,
  ];
  if (goal.restatement) {
    lines.splice(1, 0, `How the goal was understood: ${goal.restatement}`);
  }
  if (goal.finalChallenge) {
    lines.push(
      `What the person has to be able to do at the end, unaided and in one go: ${goal.finalChallenge}`,
      "Everything here is preparation for that. In the last stretch before the target date, the tasks are doing it and recovering from it, not learning anything new.",
    );
  }
  if (goal.achieved?.length) {
    lines.push(
      "Already reached on this goal. Done, not to be planned again:",
      ...goal.achieved.map((milestone) => `  - ${milestone}`),
    );
  }
  if (goal.reflectionMinutesPerDay > 0) {
    lines.push(
      `Reflection: ${goal.reflectionMinutesPerDay} minutes per day, to be built in as its own task`,
    );
  }
  const profile = profileLines(goal.profile);
  if (profile.length) {
    lines.push("", ...profile);
  }
  return lines;
}

export type ExpandBlocksResult = {
  children: ChildBlock[];
  usage: AiUsage;
};

/**
 * Rozpad bloku na podbloky: rok → měsíce, měsíc → týdny.
 *
 * `ranges` jsou už spočítané kalendářem, model jen doplňuje obsah.
 * Kdyby si data určoval sám, rozešla by se s tím, co ukazuje aplikace.
 */
export async function expandIntoBlocks({
  goal,
  parent,
  childUnit,
  ranges,
  siblingSummaries,
}: {
  goal: GoalContext;
  parent: ParentBlock;
  childUnit: Unit;
  ranges: DateRange[];
  /** Sousední období nadřazené úrovně — kvůli návaznosti. */
  siblingSummaries?: string[];
}): Promise<ExpandBlocksResult> {
  const child = unitWord(childUnit);

  const lines = [
    ...goalLines(goal),
    "",
    `Parent period (${unitWord(parent.unit)}): ${toIsoDate(parent.range.startDate)} to ${toIsoDate(parent.range.endDate)}`,
    parent.title ? `Parent label: ${parent.title}` : null,
    `What must be true when it ends: ${parent.summary}`,
  ].filter((line): line is string => line !== null);

  if (siblingSummaries?.length) {
    lines.push(
      "",
      "The rest of the plan, for continuity (do not plan these, just do not contradict them):",
      ...siblingSummaries.map((summary, i) => `  ${i + 1}. ${summary}`),
    );
  }

  lines.push(
    "",
    `Break the parent period into exactly ${ranges.length} ${child}s covering these date ranges:`,
    ...ranges.map(
      (range, i) =>
        `  ${i + 1}. ${toIsoDate(range.startDate)} to ${toIsoDate(range.endDate)}` +
        ` (${daysInclusive(range.startDate, range.endDate)} days)`,
    ),
  );

  const { data, usage } = await callStructured({
    system: CHILDREN_SYSTEM,
    user: lines.join("\n"),
    jsonSchema: buildChildrenJsonSchema(child, ranges.length),
    parser: blockChildrenSchema,
    model: env.aiBlocksModel,
    effort: env.aiBlocksEffort,
  });

  const children = data.children
    .slice(0, ranges.length)
    .map((entry, i) => ({ ...entry, index: i + 1 }));

  return { children, usage };
}

export type ExpandDaysResult = {
  days: PlannedDay[];
  usage: AiUsage;
};

/** Rozpad týdne na dny s konkrétními úkoly — poslední úroveň. */
export async function expandIntoDays({
  goal,
  parent,
  ranges,
  otherGoalMinutesPerDay = 0,
}: {
  goal: GoalContext;
  parent: ParentBlock;
  ranges: DateRange[];
  /**
   * Kolik minut denně už spolykaly ostatní aktivní cíle. Bez toho by si
   * každý cíl bral celou kapacitu a dohromady by den nevyšel (zadání, bod 7).
   */
  otherGoalMinutesPerDay?: number;
}): Promise<ExpandDaysResult> {
  const available = Math.max(
    15,
    goal.dailyCapacityMinutes - otherGoalMinutesPerDay,
  );

  const lines = [
    ...goalLines(goal),
    "",
    `Week being planned: ${toIsoDate(parent.range.startDate)} to ${toIsoDate(parent.range.endDate)}`,
    parent.title ? `Week label: ${parent.title}` : null,
    `What must be true when the week ends: ${parent.summary}`,
    "",
    `Budget for this goal: at most ${available} minutes per day.`,
  ].filter((line): line is string => line !== null);

  if (otherGoalMinutesPerDay > 0) {
    lines.push(
      `The person is also working on other goals that already take about ${otherGoalMinutesPerDay} minutes of their day. The budget above is what is left.`,
    );
  }

  lines.push(
    "",
    `Plan exactly ${ranges.length} days:`,
    ...ranges.map(
      (range, i) =>
        `  ${i + 1}. ${toIsoDate(range.startDate)} (${weekdayName(range.startDate)})`,
    ),
  );

  const { data, usage } = await callStructured({
    system: DAYS_SYSTEM,
    user: lines.join("\n"),
    jsonSchema: buildDaysJsonSchema(ranges.length),
    parser: weekDaysSchema,
    // Nejčastější volání v celém provozu — každý týden každého běžícího
    // cíle. Tady se rozhoduje, jestli předplatné vydělá, nebo prodělá.
    model: env.aiDaysModel,
    effort: env.aiDaysEffort,
  });

  const days = data.days
    .slice(0, ranges.length)
    .map((day, i) => ({ ...day, index: i + 1 }));

  return { days, usage };
}

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** Anglicky — jde do promptu, ne na obrazovku. */
function weekdayName(date: Date): string {
  return WEEKDAYS[date.getUTCDay()];
}
