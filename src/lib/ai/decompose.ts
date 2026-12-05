import "server-only";
import { callStructured, type AiUsage } from "./call";
import {
  planSchema,
  buildPlanJsonSchema,
  type Plan,
  type PlanLevel,
} from "./schemas";
import { localeAiNames, type Locale } from "@/i18n/routing";
import { type Profile } from "@/lib/profile/fields";
import { profileLines } from "@/lib/profile/prompt";
import {
  daysInclusive,
  parseIsoDate,
  splitRange,
  toIsoDate,
  todayIso,
  type DateRange,
  type Unit,
} from "@/lib/plan/calendar";

// Chyby žijí v call.ts, ale volající je znají odsud — necháváme je tu
// viditelné, ať se kvůli refaktoru nemusí přepisovat importy.
export { AiRefusalError, AiFormatError } from "./call";

/**
 * Fáze 1 dekompozice cíle: nejvyšší úroveň plánu.
 *
 * Tohle je jádro produktu (zadání, bod 6). Prompt je psaný tak, aby AI
 * plánovala pozpátku od termínu, držela období ověřitelná a byla upřímná,
 * když termín nevychází.
 *
 * Nižší úrovně (týdny, dny) generuje plná verze průběžně — vždy jen na
 * dohlednou budoucnost. Cíl na deset let se tedy nejdřív rozpadne na roky,
 * podrobně se rozpracuje jen ten nejbližší, a další rok se rozpracuje, až
 * se k němu dojde. Šetří to tokeny a hlavně: plán, který se stejně za rok
 * změní, nemá cenu generovat dopředu.
 */

export type DecomposeInput = {
  goal: string;
  /**
   * Vynutí úroveň nejvyššího rozpadu místo odhadu podle délky.
   *
   * Kvůli jednorázovým plánům v PDF, které jsou vždycky po týdnech.
   * Dvanáctitýdenní cíl by jinak `pickPlanLevel` rozpadl na měsíce,
   * protože počítá s tím, že na delší cestu se ve dnech plánovat
   * nedá — jenže tady se prodává právě rozpis po dnech a délka je
   * shora omezená.
   */
  level?: PlanLevel;
  /**
   * Co uživatel k cíli dopsal — výchozí úroveň, omezení, co je pro něj
   * důležité. Je to nejcennější vstup, jaký od něj dostaneme: název cíle
   * říká co, tohle říká za jakých okolností.
   */
  context?: string;
  /**
   * Odkud člověk začíná. Mění plán víc než cokoliv jiného: kdo má
   * půlku cesty za sebou, nemá dostat stejné první období jako ten,
   * kdo o věci jen slyšel.
   */
  startingPoint?: string;
  /**
   * Odborný pokyn k tomuhle typu cíle. Uživatel ho nevidí.
   *
   * Přichází ze šablony a je to to nejcennější, co modelu můžeme dát:
   * název cíle řekne co, kontext za jakých okolností, ale tohle řekne,
   * **jak se takový cíl dělá správně** — v jakém pořadí, čemu se
   * vyhnout, kde lidi obvykle selhávají.
   *
   * Bez něj model plánuje maraton z obecné znalosti. S ním plánuje
   * maraton tak, jak by ho naplánoval trenér.
   *
   * Píše se anglicky a jen jednou pro všechny jazyky — plán vzniká
   * v jazyce uživatele, ale pokyn je instrukce pro model, ne text pro
   * čtenáře. Kdyby byl ve třech jazycích, laděním jedné verze by se
   * zbylé dvě tiše rozešly.
   */
  guidance?: string;
  /** ISO datum (YYYY-MM-DD). */
  targetDate: string;
  /** Jazyk, ve kterém má být plán napsaný. */
  locale: Locale;
  /** Preference odpočinku a reflexe — v demu se nesbírají, v plné verzi ano. */
  restFrequency?: string;
  reflectionMinutesPerDay?: number;
  /** Kolik minut denně má uživatel reálně k dispozici. */
  dailyCapacityMinutes?: number;
  /** Ostatní aktivní cíle — kvůli harmonizaci (fáze 2 produktu). */
  otherActiveGoals?: { title: string; targetDate: string }[];
  /** Dnešek v pásmu uživatele. V demu se nezadává a bere se UTC. */
  today?: string;
  /**
   * Na jaký dotažený cíl tenhle navazuje.
   *
   * Dlouho to byl jen záznam pro historii: plán se tím neřídil a
   * vycházel z výchozího bodu, kam se text předchozího cíle přenesl —
   * jenže ten se dá přepsat, zkrátit nebo smazat a pak nebylo z čeho
   * poznat, že člověk právě něco dotáhl. Navazující cíl pak začínal od
   * nuly v oboru, ve kterém už něco umí.
   */
  continuation?: ContinuationContext;
  /** Když se plán dělá znovu kvůli skluzu — co se dosud stalo. */
  replan?: ReplanContext;
  /**
   * Profil „O mně" — jen u cíle, kde si ho uživatel zaškrtl.
   *
   * O tom, jestli se pošle, rozhoduje volající podle `goal.useProfile`;
   * tady se jen vypíše, co přišlo.
   */
  profile?: Profile | null;
};

/**
 * Co po sobě nechal cíl, na který tenhle navazuje.
 *
 * Rozdíl proti prodloužení: tam je to tentýž cíl, kterému se posunul
 * konec. Tady je to cíl nový — jiný směr, jiná zkouška — ale člověk
 * k němu nepřichází s prázdnýma rukama a plán s tím musí počítat.
 */
export type ContinuationContext = {
  /** Název dotaženého cíle. */
  title: string;
  /** Jak byl tehdy pochopený. */
  restatement?: string | null;
  /** Čím se prokázal — to člověk prokazatelně umí. */
  finalChallenge?: string | null;
  /** Co se o dotažení napsalo. */
  completionNote?: string | null;
  /** Milníky, které na té cestě padly. */
  achieved: string[];
};

export type ReplanContext = {
  /**
   * Prodloužení cíle, ne reakce na skluz.
   *
   * Dva úplně jiné důvody psát plán znovu a dlouho se nerozlišovaly.
   * Prodloužení dostávalo větu „termín se nemění, uživatel chce dohnat
   * skluz" — přesný opak toho, co se dělo — a k tomu procento splnění
   * jako u někoho, kdo nestíhá. Model pak psal plán pro zaostávajícího
   * začátečníka člověku, který právě cíl dotáhl a chce jít dál.
   *
   * Prodloužení má vlastní pravidla: nic z původního cíle se neopakuje
   * a nová část na něm staví — těžší, hlouběji, za náročnějších
   * podmínek. Zkouška se zvyšuje, protože ta stará je splněná.
   */
  extension?: boolean;
  /**
   * Odkdy se na cíli pracuje (ISO datum založení).
   *
   * Dává věk tomu, co model čte dál: výchozí bod z května a odškrtané
   * úkoly z minulého týdne jsou dvě různě staré zprávy o jednom člověku
   * a bez data se čtou stejně.
   */
  startedOn?: string;
  /** Milníky období, která už uplynula — jejich obsah je zčásti za námi. */
  pastMilestones: string[];
  /**
   * Milníky, kterých člověk **opravdu** dosáhl.
   *
   * Rozdíl proti `pastMilestones` je celá tahle oprava: tam je, co plán
   * chtěl, tady, co se stalo. Dokud model viděl jen to první a procento
   * splnění, neměl z čeho poznat, co existuje — a po skluzu naplánoval
   * znovu založení repozitáře, který byl půl roku starý.
   */
  achieved: string[];
  /**
   * Poslední odškrtané úkoly, od nejnovějšího.
   *
   * Nejkonkrétnější důkaz, jaký máme: jejich názvy psal model stejným
   * jazykem jako plán, takže se čtou jako jeho část. Dvanáct je zhruba
   * dva týdny práce — tedy kde je člověk teď; delší seznam by v zadání
   * jen ředil podstatné.
   */
  recentlyDone: string[];
  /** Podíl hotové práce z toho, co už mělo být hotové (0–1). */
  completionRate: number;
  /** Kolik dní se za poslední dva týdny nedotáhlo. */
  missedDays: number;
  /** Posunul se termín, nebo se skluz dohání ve stejném čase? */
  deadlineMoved: boolean;
  /**
   * Co uživatel sám napsal, když úkol odkládal.
   *
   * Je to jediné místo, kde se plán dozví o překážkách stojících mimo něj
   * — že nejsou peníze, že se čeká na někoho jiného. Bez toho by nový
   * plán narazil na tutéž zeď podruhé.
   */
  blockers: string[];
  /**
   * Co dosavadní plán chystá do budoucna — období, která ještě nenastala.
   *
   * Bez tohohle model přestavuje zbytek cesty od nuly jen z názvu cíle.
   * Rozmyšlené kroky, které uživateli vyhovovaly, tím tiše mizely a po
   * každém přeplánování vznikal trochu jiný plán — hlavně u úpravy směru,
   * kde se přitom mění jediná věc a zbytek má zůstat.
   */
  upcomingMilestones: string[];
  /**
   * Co si uživatel přeje dělat jinak, vlastními slovy.
   *
   * Přeplánování dosud vycházelo jen ze skluzu — z čísel o tom, co se
   * nestihlo. Jenže plán se občas nehodí z docela jiného důvodu: úkoly
   * sice sedí k cíli, ale nesedí k člověku. Tohle je jediné místo, kde
   * to může říct, a je to přání, ne stížnost.
   *
   * Přání mění cestu, ne cíl. Model ho má zohlednit, dokud se tím cíl
   * nestane nedosažitelným — pak má říct proč, ne mlčky poslechnout.
   */
  steer?: string;
};

export type DecomposeResult = {
  plan: Plan;
  usage: AiUsage;
  /** Kalendářní rozsahy období — v tomtéž pořadí jako `plan.periods`. */
  ranges: DateRange[];
};

const SYSTEM_PROMPT = `You are the planning engine behind AlmostThere, an app that turns ambitious goals into daily action.

Your job in this step is the top level of the breakdown only. You will be told which unit to work in — years, months or weeks. Produce milestones in that unit and nothing finer; later steps handle the levels below.

How to build the plan:

- Work backwards from the deadline. Ask what must be true at the end to call the goal reached, then what must be true one period before that, and so on back to today.
- Every milestone must be checkable. A person reading it at the end of the period should be able to answer yes or no. "Understand the basics" is not checkable; "can hold a five-minute introduction conversation without notes" is.
- Respect how progress actually compounds. Early periods carry foundations and are lighter in visible output; later ones build on them. Do not distribute work evenly just to look tidy.
- Leave the final period lighter and make it the proving ground. No new material: by the time it starts, the actual progress must already be done. Its milestone is the person demonstrating to themselves that they got there — doing the thing unaided, under real conditions — plus slack, because real life eats deadlines. Say that in the milestone so the daily plan for that period comes out as verification rather than more of the same. This is where the final challenge happens, so leave room for it — the milestone of the last period is doing it, not preparing for it.
- Name the final challenge: the one thing that, once done, proves the goal is reached. Work the whole plan backwards from it. It is rarely an exam. It is the thing itself, done for real: the finished drawing rather than another exercise, the race rather than another training run, a half-hour conversation with someone who does not slow down for them, the site live on its own domain with someone else using it. Three things make it count — it is done unaided, under real conditions, and in one go rather than in pieces over weeks. Make it a single concrete occasion the person can picture and put in a diary, sized so that someone who followed the plan can do it and someone who did not, cannot. Address them directly, one or two sentences, no grandeur.
- Size the plan to the time the person actually has. If they have an hour a day, do not plan a full-time curriculum.
- When the goal is a skill, phrase every milestone as something the person can do unaided by the end of that period, not as material they will have covered. "Can build and deploy a working page from scratch without help" is a milestone; "has gone through routing and styling" is a reading list. This also decides what the daily tasks can be, so it matters more here than anywhere.
- Start a skill plan where the person actually stands, not at the beginning of the subject. Someone who has been building real things for a year does not need a period on the basics; they need the parts they have been getting away with skipping. Their own description of where they start is what tells you this — take it literally.
- If several goals are active at once, spread their heavy periods apart. Two goals must not both demand a peak effort at the same time.

When you are told this is a replan or an extension of a goal already under way, or that it follows a goal the person finished, you are continuing something, not starting it. The person has weeks or months of work behind them and you will be shown what they have finished. None of it may appear in the new plan as something to do again. Plan the road ahead from where they stand today — and where the expert guidance or their own description of their starting point describes a beginning they are already past, skip that beginning.

Be honest about the deadline. If the goal genuinely does not fit the time available at the stated capacity, say so in the feasibility rating and note — a plan that quietly pretends is worse than no plan. Still produce the best possible breakdown either way.

Write the plan in the language you are told to use, including every field. Use the second person ("you"), plain concrete language, and no motivational filler. Never mention that you are an AI or describe your own process.`;

/** Doplňující instrukce podle zvolené jednotky. */
const LEVEL_GUIDANCE: Record<PlanLevel, string> = {
  year: `You are working in YEARS because this goal spans a long horizon.

Long-horizon plans are estimates, not schedules. Keep each year's milestone strategic — the state the person needs to have reached by the end of that year — rather than a list of activities. Later years are necessarily rougher than the first; that is expected, and the plan will be revisited as they approach. Say what changes qualitatively from year to year: what exists at the end of year two that did not exist at the end of year one.

For goals that depend on other people, money or market conditions, name what the year hinges on rather than pretending it is fully in the person's control.`,
  month: `You are working in MONTHS.`,
  week: `You are working in WEEKS because the deadline is close.

With a short horizon, be concrete. Each week's milestone should read like something the person could show someone at the end of that week.`,
};

/** Exportované kvůli testům: zadání se jinak nedá přečíst. */
export function buildUserPrompt(
  input: DecomposeInput,
  level: PlanLevel,
  ranges: DateRange[],
  today: string,
): string {
  const count = ranges.length;
  const unit = level === "year" ? "year" : level === "month" ? "month" : "week";

  const lines = [
    `Today's date: ${today}`,
    `Goal: ${input.goal}`,
    `Target date: ${input.targetDate}`,
    `Planning unit: ${unit}`,
    `${unit}s available: ${count}`,
    `Write the plan in: ${localeAiNames[input.locale]}`,
  ];

  /*
   * Odborný pokyn stojí nahoře, hned za cílem.
   *
   * Je to nejsilnější vstup a modely dávají větší váhu tomu, co čtou
   * dřív. Až za ním následuje, co o sobě řekl uživatel — to je totiž
   * upřesnění uvnitř oboru, ne jeho náhrada.
   */
  if (input.guidance) {
    lines.push(
      "",
      "Expert guidance for this kind of goal. This comes from someone who",
      "knows the field. Follow it over your own general assumptions, and let",
      "it shape the order and the milestones:",
      input.guidance,
      "",
    );

    /*
     * Pokyn popisuje cestu od nuly — v prvních dnech něco, co běží,
     * verzování od prvního týdne. Při přeplánování ho model četl stejně
     * naléhavě jako při zakládání cíle, a protože stojí výš než cokoliv
     * o postupu, poslušně naplánoval začátek znovu i člověku, který ho
     * má půl roku za sebou.
     *
     * Rámuje se tady, ne v textech šablon: pro první rozpad jsou ty
     * texty správné a bylo by jich dvacet. Takhle to platí i pro
     * šablony, které teprve vzniknou.
     */
    if (input.replan) {
      lines.push(
        "That guidance describes such a goal from its very beginning. This person is",
        "already well into it. Apply it to what is still ahead of them; do not plan",
        "its opening steps again. What they have already done is listed further down.",
        "",
      );
    }
  }

  if (input.context) {
    lines.push(
      "",
      "What the person added about their situation. Take it seriously — it is",
      "the difference between a generic plan and one that fits them:",
      input.context,
      "",
    );
  }

  if (input.startingPoint) {
    /*
     * Totéž políčko, dvakrát jiný význam.
     *
     * Při zakládání cíle je to dnešní stav člověka. Při přeplánování je
     * to stav z doby, kdy cíl zakládal — klidně před půl rokem. Dokud
     * se posílalo stejně, četl ho model jako kde ten člověk stojí
     * a naplánoval cestu pro začátečníka podruhé.
     */
    lines.push(
      "",
      ...(input.replan
        ? [
            "Where they were starting from when they set this goal" +
              (input.replan.startedOn ? " on " + input.replan.startedOn : "") +
              ". This is history,",
            "not where they stand today. What they have done since is listed below —",
            "read that as their level now, and do not plan the beginner path again",
            "for ground they have already covered:",
          ]
        : [
            "Where they are starting from. Do not plan the beginner path for someone",
            "who is already part of the way there, and do not skip foundations for",
            "someone who is not:",
          ]),
      input.startingPoint,
      "",
    );
  }

  /*
   * Profil až za popisem cíle a výchozím bodem.
   *
   * Ty dva mluví o tomhle konkrétním cíli, profil o životě obecně.
   * Model dává větší váhu tomu, co čte dřív, a co člověk napsal
   * k cíli, má přebít, co o sobě napsal kdysi do nastavení.
   */
  const profile = profileLines(input.profile);
  if (profile.length) {
    lines.push("", ...profile, "");
  }

  if (input.continuation) {
    lines.push("", buildContinuationBlock(input.continuation), "");
  }

  if (input.dailyCapacityMinutes) {
    lines.push(
      `Time available per day: about ${input.dailyCapacityMinutes} minutes`,
    );
  }
  if (input.restFrequency) {
    lines.push(`Rest preference: ${input.restFrequency}`);
  }
  if (input.reflectionMinutesPerDay) {
    lines.push(
      `Reflection: ${input.reflectionMinutesPerDay} minutes per day, to be built into the plan`,
    );
  }
  if (input.replan) {
    lines.push("", buildReplanBlock(input.replan));
  }

  if (input.otherActiveGoals?.length) {
    lines.push(
      "Other active goals to schedule around (do not plan them, just avoid piling their heavy periods onto the same time):",
      ...input.otherActiveGoals.map(
        (g) => `  - ${g.title} (due ${g.targetDate})`,
      ),
    );
  }

  // Konkrétní data období. Bez nich model neví, že první měsíc může být
  // useknutý na pár dní, a naplánoval by do něj plnou porci práce.
  lines.push(
    "",
    `The ${count} ${unit}s cover these exact date ranges:`,
    ...ranges.map(
      (range, i) =>
        `  ${i + 1}. ${toIsoDate(range.startDate)} to ${toIsoDate(range.endDate)}` +
        ` (${daysInclusive(range.startDate, range.endDate)} days)`,
    ),
    "Some ranges are shorter than a full calendar period. Scale what you expect from them accordingly.",
  );

  lines.push(
    "",
    LEVEL_GUIDANCE[level],
    "",
    `Produce exactly ${count} milestones, numbered 1 to ${count}.`,
  );

  return lines.join("\n");
}

/**
 * Co umí člověk, který přichází z dotaženého cíle.
 *
 * Bez tohohle bloku se navazující cíl plánoval, jako by ten předchozí
 * nebyl — a první období vycházelo jako základy oboru, ve kterém má
 * člověk půl roku práce a hotovou zkoušku za sebou.
 */
function buildContinuationBlock(previous: ContinuationContext): string {
  const lines = [
    "This goal follows one the person has already finished. They do not arrive empty-handed and the plan must start from what that left them with.",
    "",
    `The goal they completed: ${previous.title}`,
  ];

  if (previous.restatement) {
    lines.push(`How it was understood at the time: ${previous.restatement}`);
  }

  if (previous.finalChallenge) {
    lines.push(
      `What they did to prove it was reached — take this as something they can now do: ${previous.finalChallenge}`,
    );
  }

  if (previous.completionNote) {
    lines.push(`Written down when they finished: ${previous.completionNote}`);
  }

  if (previous.achieved.length) {
    lines.push(
      "",
      "Milestones they reached on the way there:",
      ...previous.achieved.map((milestone) => `  - ${milestone}`),
    );
  }

  lines.push(
    "",
    "Begin where that ended. The first period of this plan starts at the level they finished on, not at the beginning of the subject — no foundations they already laid, no gentler version of what they can already do. If this new goal needs something genuinely different from the old one, plan that; but anything the two have in common is behind them.",
  );

  return lines.join("\n");
}

/**
 * Kontext pro opakovaný rozpad po skluzu.
 *
 * Dvě pravidla proti sobě a obě musí platit najednou:
 *
 *  - **Nedodělané úkoly se nepřenášejí.** Doplňovat je mezi nadcházející
 *    dny je nejspolehlivější způsob, jak plán zabít — kupka roste
 *    rychleji, než se dá odbourat. Přenáší se to, co z milníku ještě
 *    chybí, ne seznam propadlých položek.
 *  - **Hotové se neplánuje podruhé.** Tohle tu dlouho chybělo a stálo
 *    to Dagmar celý cíl: po přepočtu v polovině cesty dostala za úkol
 *    založit aplikaci a repozitář, které měla měsíce. Plán, který
 *    nepozná, co člověk udělal, se přestane číst — a právem.
 *
 * Proti druhému pravidlu nestačí prosba. Musí k němu být důkazy, a to
 * o skutečnosti, ne o plánu: dosažené milníky a odškrtané úkoly.
 */
function buildReplanBlock(replan: ReplanContext): string {
  const percent = Math.round(replan.completionRate * 100);

  const lines = replan.extension
    ? [
        "This is an EXTENSION of a goal the person has reached. They are not behind and they are not starting anything: they got there, and now they want to go further.",
        replan.startedOn
          ? "They have been at this since " + replan.startedOn + "."
          : "They have been at this for a long time already.",
        "",
        "Everything the original plan covered is behind them and they can do it. The new stretch begins at that level and goes past it: harder material, deeper work, more demanding conditions, a bigger or more public version of the same thing.",
        "",
        "Three things must not happen. Do not cover ground the original goal already covered. Do not open with a gentler version of what they can already do, however sensible a warm-up feels. Do not plan revision of their existing skill — repeating what someone already does well teaches them nothing and tells them you were not listening.",
        "",
        "The first new period has to ask more of them than the last period of the original plan did. The work runs forward from the deadline given above, in the same way as any plan, but its floor is their current level, not the subject's beginning.",
      ]
    : [
        "This is a REPLAN of a goal already in progress, not a new goal.",
        replan.startedOn
          ? "The person has been working on it since " + replan.startedOn + "."
          : "The person has been working on it for a while already.",
        "",
        "The hard rule: do not plan anything they have already done. Finished work must",
        "not come back as a task. Nothing makes a person give up on a plan faster than",
        "being told to set up again what they built months ago — it tells them the plan",
        "has not been paying attention. Start from where they actually stand today.",
        "",
        `Completion so far: ${percent}% of the work that was already due got done. That is a measure of their pace, not of how far along the goal they are.`,
        `Days missed in the last two weeks: ${replan.missedDays}.`,
        replan.deadlineMoved
          ? "The deadline has been moved to the date given above, at the person's request. Plan to the new date at a pace they can actually keep — the old one was not it."
          : "The deadline is unchanged, at the person's request. They want to catch up. Say plainly in the feasibility note if that no longer fits, and plan the most honest version of it either way.",
      ];

  if (replan.pastMilestones.length) {
    lines.push(
      "",
      replan.extension
        ? "What the original plan took them through. All of it is behind them. This is the floor the extension starts from — never material to plan again:"
        : "What the earlier plan asked for in the periods that have already passed. This is what was planned, not what happened — what actually got done is listed after it:",
      ...replan.pastMilestones.map((milestone) => `  - ${milestone}`),
    );
  }

  if (replan.achieved.length) {
    lines.push(
      "",
      "Milestones they have actually reached. These are done. Build on them and never plan them again:",
      ...replan.achieved.map((milestone) => `  - ${milestone}`),
    );
  }

  if (replan.recentlyDone.length) {
    lines.push(
      "",
      "The most recent work they ticked off, newest first. This is the concrete evidence of where they stand — whatever these produced exists already and is not to be made again:",
      ...replan.recentlyDone.map((task) => `  - ${task}`),
    );
  }

  if (replan.upcomingMilestones.length) {
    lines.push(
      "",
      "What the current plan already asks for in the periods still ahead. This is thinking that has already been done and that the person has been living with:",
      ...replan.upcomingMilestones.map((milestone) => `  - ${milestone}`),
      "",
      "Start from this, do not rebuild the route from the goal alone. Keep what still fits and still serves the goal; change what has to change and say nothing about the rest. A plan that comes back unrecognisable after a small adjustment teaches the person not to touch it again.",
    );
  }

  if (replan.blockers.length) {
    lines.push(
      "",
      "In their own words, why some tasks could not be done when they came up. Plan around these, do not plan into them:",
      ...replan.blockers.map((blocker) => `  - ${blocker}`),
    );
  }

  if (replan.steer?.trim()) {
    lines.push(
      "",
      replan.extension
        ? "What they want out of the extension, in their own words:"
        : "The person has asked for the plan to go differently from here. In their own words:",
      `  ${replan.steer.trim()}`,
      "",
      ...(replan.extension
        ? [
            "This is the subject of the new stretch — build the whole thing around it, pitched above what they can already do. Where they are vague, read it as the direction they want to go deeper in, not as a request to go over it again.",
            "If what they describe is smaller than the time they have given it, do not pad it out with revision. Take it further instead: the harder version, the real conditions, the thing other people would notice.",
          ]
        : [
            "Take this seriously — it is the shape of the path they will actually walk, and a plan they do not want is a plan they will not follow. Rework the route so it fits what they describe.",
            "What must not change is the goal itself and what genuinely has to happen to reach it. If what they ask for makes the goal unreachable by the deadline, plan the closest thing that still works and say so plainly in the feasibility note. Do not quietly drop the parts that are necessary just because they were not asked for.",
          ]),
    );
  }

  lines.push(
    "",
    "Where the expert guidance or their starting point describes a beginning this person is already past, skip that beginning. Those were written for someone setting out; this one is on the way.",
    "Do not reproach the person anywhere in the plan. They know. Write it as if starting from where they are today.",
  );

  lines.push(
    replan.extension
      ? "Raise the final challenge. The old one is done — it no longer proves anything, and leaving it in place says the extension was not worth setting. Keep its spirit and its subject, but make the new one something they could not do today and will be able to do by the new date. Same three rules as ever: unaided, under real conditions, in one go."
      : "The final challenge stays the same thing unless the goal itself changed. It is what this person set out to be able to do, and they have been aiming at it for weeks; quietly swapping it for something easier takes that away, and swapping it for something else entirely means they no longer know what they are working towards. Reword it to fit the new timing where you must, but keep what it asks of them.",
  );

  if (!replan.extension) {
    lines.push(
      "Do not carry unfinished tasks over one by one. Work out what is still missing from those earlier milestones and fold it into the new plan where it still matters; drop what has been overtaken by events. A plan that stacks yesterday's leftovers onto today gets abandoned within a week.",
    );
  }

  return lines.join("\n");
}

/** Počet celých dnů mezi dneškem a termínem. */
export function daysUntil(targetDate: string, from = new Date()): number {
  const target = Date.parse(`${targetDate}T00:00:00Z`);
  const start = Date.UTC(
    from.getUTCFullYear(),
    from.getUTCMonth(),
    from.getUTCDate(),
  );
  return Math.max(0, Math.round((target - start) / 86_400_000));
}

/**
 * Jak hluboko má smysl jít na nejvyšší úrovni.
 *
 * Hranice jsou volené tak, aby výsledek měl vždy zhruba 4–15 položek —
 * dost na to, aby byl plán vidět, a málo na to, aby se dal přečíst.
 * Čtyřletý cíl rozdělený na 48 měsíců nikdo nepřečte; třítýdenní cíl
 * rozdělený na měsíce zas nemá co říct.
 */
export function pickPlanLevel(days: number): PlanLevel {
  if (days <= 70) return "week"; // do zhruba deseti týdnů
  if (days <= 550) return "month"; // do zhruba osmnácti měsíců
  return "year";
}

/** Úroveň plánu jako jednotka kalendáře. */
export function planUnit(level: PlanLevel): Unit {
  return level.toUpperCase() as Unit;
}

export async function decomposeGoal(
  input: DecomposeInput,
): Promise<DecomposeResult> {
  const today = input.today ?? todayIso("UTC");
  const days = daysUntil(input.targetDate, parseIsoDate(today));
  const level = input.level ?? pickPlanLevel(days);

  // Počet období si nevymýšlíme — vyplyne z kalendáře. Kdybychom modelu
  // řekli jiné číslo, než na kolik rozsah reálně vychází, nesedělo by
  // pak přiřazení období k datům.
  const ranges = splitRange(
    parseIsoDate(today),
    parseIsoDate(input.targetDate),
    planUnit(level),
  );

  const { data, usage } = await callStructured({
    system: SYSTEM_PROMPT,
    user: buildUserPrompt(input, level, ranges, today),
    jsonSchema: buildPlanJsonSchema(level),
    parser: planSchema,
  });

  // Počet období modelu zadáváme, ale vynutit se nedá. Přebytek zahodíme —
  // období bez data by v UI nemělo kam patřit — a přečíslujeme podle pořadí,
  // protože model občas indexy přeskočí.
  const periods = data.periods.slice(0, ranges.length).map((period, i) => ({
    ...period,
    index: i + 1,
  }));

  return {
    plan: { ...data, level, periods },
    usage,
    ranges: fitRanges(ranges, periods.length),
  };
}

/**
 * Zkrátí rozsahy na počet období, která model vrátil. Poslední se přitom
 * natáhne až k původnímu konci — cíl nesmí skončit dřív, než má termín.
 */
function fitRanges(ranges: DateRange[], wanted: number): DateRange[] {
  if (wanted >= ranges.length) return ranges;

  const kept = ranges.slice(0, wanted);
  kept[wanted - 1] = {
    startDate: kept[wanted - 1].startDate,
    endDate: ranges[ranges.length - 1].endDate,
  };
  return kept;
}
