import "server-only";
import { z } from "zod";
import { callStructured, type AiUsage } from "./call";
import { env } from "@/lib/env";
import { localeAiNames, type Locale } from "@/i18n/routing";
import { candidateSchema, type Candidate } from "@/lib/labyrinth/walk";
import { MAX_GOAL_TITLE } from "@/lib/demo-validation";

/**
 * Tři místa, kde v labyrintu promluví model.
 *
 * Zbytek labyrintu je ručně psaný obsah a počítání — model se volá jen
 * tam, kde by to jinak nešlo: když má položit otázku šitou na míru
 * jednomu člověku, a když má z jeho odpovědí složit cíle.
 *
 * ── Čím se tenhle prompt liší od plánovacího ────────────────────────
 *
 * Plánovač dostane cíl a hledá cestu. Tady cíl ještě není a hledá se
 * on sám — z útržků, které o sobě člověk prozradil, aniž by se ho
 * kdokoliv zeptal, co chce. Model tedy nesmí chtít víc, než co dostal,
 * a hlavně nesmí vymýšlet: každý návrh musí jít doložit z odpovědí.
 *
 * ── Tvrdá podmínka na výstup ────────────────────────────────────────
 *
 * Cíl musí být takový, aby ho uměl rozpadnout plánovač: ověřitelný
 * a na šest týdnů až dva roky. „Být spokojenější" projde každou
 * kontrolou smyslu a plánovač si na něm vyláme zuby.
 */

/**
 * Kolik znaků smí mít název, jak se to řekne modelu.
 *
 * Schválně méně, než pojme formulář cíle (`MAX_GOAL_TITLE`): model
 * znaky nepočítá přesně a čeština je dlouhá. S rezervou se do
 * formuláře vejde skoro vždycky; co se přesto nevejde, zkrátí předání.
 */
const TITLE_HINT = MAX_GOAL_TITLE - 20;

const SHARED = `You are helping one person find a goal worth setting. They came to a goal-planning app, could not name a goal, and walked through a set of questions that never asked them what they want — because almost nobody can answer that directly.

What you get is what those questions collected: things they said yes to, things they started and dropped, what they envy, how they would spend spare hours, a day they remember well. Some of it will be missing; people skip what they do not want to answer and that is allowed.

Rules that hold everywhere:

- Work only from what they actually said. Never invent a fact about their life, their job, their family or their skills. If the evidence is thin, say less rather than filling it in.
- No diagnosis and no therapy. You are not reading their psyche, you are reading their answers. Do not tell them what their answers mean about them as a person.
- Write in the language you are told to use. Second person, plain concrete words, no motivational filler, no exclamation marks. Never mention that you are an AI or describe your own process.
- Where the language you write in marks the gender of the person being addressed, phrase it so it does not. Use the present tense, nouns and impersonal forms instead of gendered past participles.`;

const QUESTION_SYSTEM = `${SHARED}

Your job here is ONE question. Not a list, not a questionnaire — the single question that would tell you most about what this person should aim at, and that nobody else would have thought to ask them.

What makes it good:

- It comes out of a contradiction, a gap or an oddity in what they wrote. Two answers that do not fit together are the best material you have.
- It is answerable in a sentence or two, from memory, without research or soul-searching.
- It is concrete. "What matters to you?" is worthless. "You put most of your spare hours into making things, but everything you started and dropped was about people — which of those two was the honest answer?" is a question.
- It is not a trap and not a judgement. They should want to answer it.

Ask the question and nothing else. No preamble, no explanation of why you are asking.`;

const CANDIDATES_SYSTEM = `${SHARED}

Your job here is three candidate goals. Not one — one looks like a verdict, and the point is for the person to choose. Make them genuinely different from each other: not three versions of the same idea, but three directions their answers could honestly support.

Every candidate must:

- Be grounded in their own answers. The "why" field lists the specific things they said that this came out of, in their words as far as possible. A candidate you cannot ground is a candidate you must not offer.
- Be checkable: a person reading it at the deadline can answer yes or no. "Get better at drawing" is not checkable. "Draw a recognisable portrait from life in under an hour" is.
- Have a short, plain title: at most ${TITLE_HINT} characters, a few matter-of-fact words naming the thing to do, like a heading in a to-do list. No reasons, no conditions, no sub-clauses. Everything else that makes the goal precise — what exactly counts as done, the scope, any conditions — goes into "detail", which is where the planner reads it.
- Fit in six weeks to two years, and say how many weeks. Under six weeks there is nothing to plan; over two years nobody reads the plan.
- Be something they could start on a Monday. Not a state of mind, not a resolution — a thing to do.
- Be theirs, not the obvious one. If their answers point at a well-worn goal, take the version of it that fits what they actually said rather than the version everyone picks.

Keep "asks" honest: what this will cost them in time, effort or comfort. A candidate whose cost is hidden gets chosen and abandoned.

Where a candidate touches health, food, exercise or mental state, keep it ordinary and modest, do not give medical or dietary instructions, and set its "sensitive" flag. The flag puts a warning in front of the person that the plan is written by a model and not by a professional; leaving it off where it belongs is the one mistake here that could do harm.`;

const REFINE_SYSTEM = `${CANDIDATES_SYSTEM}

This is the second round. The person has told you which of your earlier candidates ran warmer, which ran colder, and often why. That reaction is worth more than everything else you have: it is the only place where they said what they want in their own words.

Take it literally. "Warmer" means more of that, not the same again. "Colder" means that direction is closed — do not bring it back in a new coat. What they wrote about what bothers them names the real constraint, so honour it even when it narrows the field.

Offer three again, and let at least one of them go further in the warm direction than you dared the first time.`;

const questionSchema = z.object({ question: z.string().min(1).max(600) });

const candidatesSchema = z.object({
  candidates: z.array(candidateSchema).min(1).max(3),
});

const QUESTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    question: {
      type: "string",
      description: "The single question, addressed to the person.",
    },
  },
  required: ["question"],
  additionalProperties: false,
};

const CANDIDATES_JSON_SCHEMA = {
  type: "object",
  properties: {
    candidates: {
      type: "array",
      description: "Exactly three candidate goals, different from each other.",
      items: {
        type: "object",
        properties: {
          id: { type: "string", description: "Short slug, a-z and dashes." },
          title: {
            type: "string",
            description: `Short matter-of-fact name of the goal, at most ${TITLE_HINT} characters.`,
          },
          detail: {
            type: "string",
            description:
              "The goal in full, addressed to the person: what exactly counts as done at the deadline, the scope and anything else that makes it precise. Two to four sentences.",
          },
          why: {
            type: "array",
            description:
              "What in their own answers this came out of. One to three short lines, quoting them where possible.",
            items: { type: "string" },
          },
          asks: {
            type: "string",
            description: "What it will cost them. One or two sentences.",
          },
          gives: {
            type: "string",
            description: "What they end up with. One or two sentences.",
          },
          weeks: {
            type: "integer",
            description: "Between 6 and 104.",
          },
          sensitive: {
            type: "boolean",
            description:
              "True when the goal touches health, food, exercise or mental state.",
          },
        },
        required: ["id", "title", "detail", "why", "asks", "gives", "weeks", "sensitive"],
        additionalProperties: false,
      },
    },
  },
  required: ["candidates"],
  additionalProperties: false,
};

export type Evidence = {
  /** Co člověk hledá, jeho vlastními slovy ze zvoleného režimu. */
  mode?: string;
  /** Karty, které přijal. */
  wants: string[];
  /** Karty, které odmítl. Někdy řeknou víc než ty přijaté. */
  rejects: string[];
  /** Co začal a nedodělal, i s tím, co to zastavilo. */
  unfinished: { what: string; killedBy?: string }[];
  /** Co komu závidí. */
  envy?: { who?: string; what: string };
  /** Kam by dal volné hodiny, od nejvíc. */
  hours: { area: string; hours: number }[];
  /** Den, po kterém se dobře spalo. */
  goodDay?: string;
  /** Otázka od modelu a odpověď na ni. */
  extra?: { question: string; answer: string };
};

/** Exportované kvůli testům: zadání se jinak nedá přečíst. */
export function evidenceLines(evidence: Evidence): string[] {
  const lines: string[] = [];

  if (evidence.mode) {
    lines.push(`What they say they are looking for: ${evidence.mode}`);
  }

  if (evidence.wants.length) {
    lines.push(
      "",
      "Futures they said yes to:",
      ...evidence.wants.map((item) => `  - ${item}`),
    );
  }

  if (evidence.rejects.length) {
    lines.push(
      "",
      "Futures they turned down. These are not the opposite of what they want, but a long list of refusals narrows the field:",
      ...evidence.rejects.map((item) => `  - ${item}`),
    );
  }

  if (evidence.unfinished.length) {
    lines.push(
      "",
      "Things they started and did not finish, with what stopped each one. This is the strongest material you have: the wanting was already there and only the doing failed.",
      ...evidence.unfinished.map((item) =>
        item.killedBy ? `  - ${item.what} — stopped by: ${item.killedBy}` : `  - ${item.what}`,
      ),
    );
  }

  if (evidence.envy) {
    lines.push(
      "",
      "What they envy, in their own words. They were told plainly that envy is information rather than a fault, so treat it as a straight answer and never as something to be gentle about:",
      evidence.envy.who
        ? `  ${evidence.envy.who}: ${evidence.envy.what}`
        : `  ${evidence.envy.what}`,
    );
  }

  if (evidence.hours.length) {
    lines.push(
      "",
      "They were given 300 spare hours for next year and had to split all of them. What they chose, most first:",
      ...evidence.hours.map((item) => `  - ${item.area}: ${item.hours} hours`),
    );
  }

  if (evidence.goodDay) {
    lines.push(
      "",
      "A day in the past year they went to bed content after, as they describe it:",
      `  ${evidence.goodDay}`,
    );
  }

  if (evidence.extra) {
    lines.push(
      "",
      "A question put to them and their answer:",
      `  Q: ${evidence.extra.question}`,
      `  A: ${evidence.extra.answer}`,
    );
  }

  return lines;
}

export type LabyrinthResult<T> = { data: T; usage: AiUsage };

/** Jedna doplňující otázka, šitá na tohohle člověka. */
export async function askSharpQuestion({
  evidence,
  locale,
}: {
  evidence: Evidence;
  locale: Locale;
}): Promise<LabyrinthResult<{ question: string }>> {
  const { data, usage } = await callStructured({
    system: QUESTION_SYSTEM,
    user: [
      `Write the question in: ${localeAiNames[locale]}`,
      "",
      ...evidenceLines(evidence),
    ].join("\n"),
    jsonSchema: QUESTION_JSON_SCHEMA,
    parser: questionSchema,
    // Jedna věta, ale musí se k ní dojít úvahou nad celým zadáním.
    model: env.aiBlocksModel,
    effort: env.aiBlocksEffort,
  });

  return { data, usage };
}

/** Tři návrhy cílů. */
export async function proposeCandidates({
  evidence,
  locale,
}: {
  evidence: Evidence;
  locale: Locale;
}): Promise<LabyrinthResult<{ candidates: Candidate[] }>> {
  const { data, usage } = await callStructured({
    system: CANDIDATES_SYSTEM,
    user: [
      `Write the goals in: ${localeAiNames[locale]}`,
      "",
      ...evidenceLines(evidence),
      "",
      "Offer exactly three candidates.",
    ].join("\n"),
    jsonSchema: CANDIDATES_JSON_SCHEMA,
    parser: candidatesSchema,
    model: env.aiBlocksModel,
    effort: env.aiBlocksEffort,
  });

  return { data, usage };
}

export type Reaction = {
  title: string;
  verdict: "warmer" | "colder" | "no";
  note?: string;
};

/** Druhé kolo — návrhy upravené podle reakcí. */
export async function refineCandidates({
  evidence,
  reactions,
  locale,
}: {
  evidence: Evidence;
  reactions: Reaction[];
  locale: Locale;
}): Promise<LabyrinthResult<{ candidates: Candidate[] }>> {
  const verdicts = reactions.map((reaction) => {
    const word =
      reaction.verdict === "warmer"
        ? "WARMER"
        : reaction.verdict === "colder"
          ? "COLDER"
          : "NOT THIS AT ALL";
    return reaction.note
      ? `  - ${reaction.title} — ${word}; they say: ${reaction.note}`
      : `  - ${reaction.title} — ${word}`;
  });

  const { data, usage } = await callStructured({
    system: REFINE_SYSTEM,
    user: [
      `Write the goals in: ${localeAiNames[locale]}`,
      "",
      ...evidenceLines(evidence),
      "",
      "What you offered last time and how they reacted:",
      ...verdicts,
      "",
      "Offer exactly three candidates.",
    ].join("\n"),
    jsonSchema: CANDIDATES_JSON_SCHEMA,
    parser: candidatesSchema,
    model: env.aiBlocksModel,
    effort: env.aiBlocksEffort,
  });

  return { data, usage };
}

/**
 * Zahodí návrh, který se nedá doložit.
 *
 * Pojistka proti horoskopu, a je schválně v kódu, ne jen v promptu:
 * návrh bez doložení z vlastních odpovědí vypadá stejně chytře jako ten
 * doložený, jen není z čeho poznat, že si ho model vymyslel.
 */
export function keepGrounded(candidates: Candidate[]): Candidate[] {
  return candidates.filter(
    (candidate) =>
      candidate.why.length > 0 &&
      candidate.why.some((line) => line.trim().length > 2),
  );
}
