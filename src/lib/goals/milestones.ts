import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { profileLines } from "@/lib/profile/prompt";
import { callStructured } from "@/lib/ai/call";
import { recordUsage } from "@/lib/ai/usage";
import { env } from "@/lib/env";
import { localeAiNames, type Locale } from "@/i18n/routing";
import { dateIn, todayIso } from "@/lib/plan/calendar";

/**
 * Milníky a odměny (zadání, bod 6).
 *
 * Milník je konec jedné etapy plánu — místo, kde je co ukázat. Odměna
 * u něj není ozdoba: dlouhý cíl nemá žádnou zpětnou vazbu měsíce dopředu
 * a bez menších zastávek se dojíždí jen na vůli, které dojde dřív než čas.
 *
 * Odměnu si člověk může napsat sám, nebo si nechat poradit. Návrh od AI
 * je návrh, ne přiřazení — přepsat ho jde kdykoliv.
 */

function asLocale(value: string): Locale {
  return (value === "cs" || value === "de" ? value : "en") as Locale;
}

/**
 * Založí milníky podle období nejvyšší úrovně.
 *
 * Volá se po vytvoření plánu i po přeplánování. Už dosažené milníky
 * zůstávají — jsou to zážitky, ne položky rozvrhu.
 */
export async function syncMilestones(goalId: string): Promise<void> {
  const blocks = await db.timeBlock.findMany({
    where: { goalId, parentBlockId: null },
    orderBy: { position: "asc" },
    select: { id: true, title: true, summary: true, endDate: true },
  });

  const existing = await db.milestone.findMany({
    where: { goalId },
    select: { id: true, timeBlockId: true, achievedAt: true },
  });

  const linked = new Set(
    existing.filter((m) => m.timeBlockId).map((m) => m.timeBlockId!),
  );

  // Milníky bez bloku a bez dosažení jsou pozůstatky po přeplánování —
  // jejich období už v plánu není a nemá je co naplnit.
  const orphaned = existing
    .filter((m) => !m.timeBlockId && !m.achievedAt)
    .map((m) => m.id);

  if (orphaned.length) {
    await db.milestone.deleteMany({ where: { id: { in: orphaned } } });
  }

  const missing = blocks.filter((block) => !linked.has(block.id));
  if (missing.length === 0) return;

  await db.milestone.createMany({
    data: missing.map((block) => ({
      goalId,
      timeBlockId: block.id,
      title: block.title ?? block.summary.slice(0, 80),
      targetDate: block.endDate,
    })),
  });
}

export type MilestoneRow = {
  id: string;
  title: string;
  targetDate: Date;
  rewardText: string | null;
  rewardSource: string | null;
  rewardClaimed: boolean;
  achievedAt: Date | null;
  summary: string | null;
};

export async function listMilestones(goalId: string): Promise<MilestoneRow[]> {
  const rows = await db.milestone.findMany({
    where: { goalId },
    orderBy: { targetDate: "asc" },
    select: {
      id: true,
      title: true,
      targetDate: true,
      rewardText: true,
      rewardSource: true,
      rewardClaimed: true,
      achievedAt: true,
      timeBlock: { select: { summary: true } },
    },
  });

  return rows.map(({ timeBlock, ...row }) => ({
    ...row,
    summary: timeBlock?.summary ?? null,
  }));
}

/** Milníky, jejichž datum uplynulo a uživatel je ještě nepotvrdil. */
export async function getReachedMilestones(userId: string) {
  return db.milestone.findMany({
    where: {
      goal: { userId, status: "ACTIVE" },
      achievedAt: null,
      targetDate: { lte: new Date() },
    },
    orderBy: { targetDate: "asc" },
    take: 3,
    select: {
      id: true,
      title: true,
      targetDate: true,
      rewardText: true,
      goal: { select: { id: true, title: true, color: true } },
      timeBlock: { select: { summary: true } },
    },
  });
}

// ---------------------------------------------------------------------------
// Návrhy odměn
// ---------------------------------------------------------------------------

const suggestionsSchema = z.object({
  rewards: z.array(
    z.object({
      index: z.number().int(),
      reward: z.string().min(1),
    }),
  ),
  /**
   * Odměna za celý cíl. Vlastní pole, ne další položka v seznamu.
   *
   * Přiřazení odměn k etapám jde podle pořadí v poli, ne podle `index`
   * z odpovědi — model ho občas přeskočí. Kdyby závěrečná odměna byla
   * poslední položkou téhož seznamu, stačilo by jedno chybějící číslo
   * a celý cíl by dostal odměnu za jednu etapu.
   */
  finalReward: z.string().min(1).optional(),
});

const SYSTEM = `You suggest small rewards a person gives themselves for reaching a stage of a long goal.

A long goal has no feedback for weeks. Without smaller stops along the way it runs on willpower alone, and willpower runs out before the time does. The reward is what makes a stage worth reaching.

Rules for every suggestion:

- Keep it proportionate to the stage. An early stage is worth an evening off, not a holiday.
- Prefer things that cost little or nothing: an afternoon with a book, a long bath, a walk somewhere new, a film they have been putting off, dinner cooked properly instead of quickly.
- Never suggest anything that undermines the goal itself. No drink for someone stopping drinking, no day of screens for someone getting off their phone.
- Make it concrete enough to picture. "Something nice" is not a reward.
- When you are told what this person enjoys, draw the rewards from that, not from what people generally like. When you are told what they do not enjoy, avoid it entirely — a reward someone does not want is worse than none.
- One sentence each, at most fifteen words. No exclamation marks.
- Do not repeat the same reward twice in the list.

When you are asked for a reward for the whole goal, that one is different. It closes months of work that nobody else saw, and an evening off does not mark that — it is the one place to go bigger. A weekend away, the thing they have been talking themselves out of buying, a proper dinner out with the person who put up with all those evenings. Keep it inside what an ordinary budget bears: the point is that it is unmistakably an occasion, not that it is expensive. The other rules still hold — concrete, drawn from what this person enjoys, and never anything that undoes the goal.

Write in the language you are told to use.`;

/**
 * Jazyk se opakuje i v systémovém pokynu.
 *
 * Jedna řádka `Write in: …` uprostřed zadání nestačila. Návrhy odměn
 * běží na nízkém stupni uvažování a všechno kolem — systémový pokyn,
 * popisy ve schématu — je anglicky, takže model občas sklouzl zpátky
 * do angličtiny. Plán přitom vyšel česky, protože ten se počítá na
 * vyšším stupni. Uživatel pak měl český cíl s anglickou odměnou.
 *
 * V systémovém pokynu se pokyny drží nejspolehlivěji, proto je jazyk
 * i tady a naposledy, aby na něm pohled skončil.
 */
function systemFor(locale: Locale): string {
  const language = localeAiNames[locale];
  return `${SYSTEM}

Write every reward in ${language}, and in no other language. The person reads the app in ${language}; a reward they cannot read is worse than no reward at all. This applies even though these instructions are in English.`;
}

export type SuggestedRewards = {
  /** Kolik etap dostalo odměnu. */
  milestones: number;
  /** Vznikla i odměna za celý cíl? */
  final: boolean;
};

/**
 * Návrhy odměn — pro etapy bez odměny a pro celý cíl, když ji nemá.
 *
 * Obojí v jednom volání schválně. Jsou to dva dotazy na totéž a model
 * potřebuje na oba stejný kontext: cíl, etapy a co má ten člověk rád.
 * Dvě volání by stála dvakrát a odměna za cíl by nevěděla, co padlo
 * u etap — vyšla by stejná jako některá z nich.
 */
export async function suggestRewards(
  goalId: string,
  /**
   * Na co se ptát. Bez upřesnění na všechno, co odměnu nemá.
   *
   * `milestoneId` se ptá na jeden milník, a to i když odměnu **už má** —
   * od toho to je, když se návrh nelíbí a chce se jiný. `final` se ptá
   * jen na odměnu za celý cíl; dřív ji nešlo vyžádat samostatně a
   * klepnutí u Zakončení potichu vyplnilo i všechny milníky, takže
   * z oddílu milníků zmizela nabídka a vypadalo to, že tam nikdy nebyla.
   */
  scope?: { milestoneId?: string; final?: boolean },
): Promise<SuggestedRewards> {
  const goal = await db.goal.findUniqueOrThrow({
    where: { id: goalId },
    select: {
      id: true,
      userId: true,
      title: true,
      locale: true,
      status: true,
      finalChallenge: true,
      finalRewardText: true,
      // Co má uživatel rád. Bez toho model hádá z ničeho a vychází
      // z toho průměr, který nikoho neosloví.
      user: { select: { profileLikes: true, profileDislikes: true } },
    },
  });

  /*
   * U dotaženého cíle se etapy už neodměňují.
   *
   * Závěrečnou odměnu si spousta lidí vybere až na oslavné stránce —
   * a kdyby se u toho rozdaly odměny i za etapy, které jsou dávno za
   * námi, platilo by se za návrhy, které nikdo nevyužije.
   */
  const only = scope?.milestoneId;

  const pending =
    scope?.final || (goal.status === "COMPLETED" && !only)
      ? []
      : await db.milestone.findMany({
          where: only
            ? { id: only, goalId }
            : // U dotaženého cíle se etapy už neodměňují: platit za návrhy
              // k něčemu, co je dávno za námi, nemá smysl.
              { goalId, rewardText: null },
          orderBy: { targetDate: "asc" },
          select: {
            id: true,
            title: true,
            rewardText: true,
            timeBlock: { select: { summary: true } },
          },
        });

  const wantsFinal = only ? false : !goal.finalRewardText || Boolean(scope?.final);
  if (pending.length === 0 && !wantsFinal) {
    return { milestones: 0, final: false };
  }

  const language = asLocale(goal.locale);

  const lines = [
    `Goal: ${goal.title}`,
    `Write in: ${localeAiNames[language]}`,
    /*
     * Z profilu jen „baví" a „nesedí", a to vždy — bez ohledu na volbu
     * u cíle. Dřív na to byla samostatná pole, kterými se odměny řídily
     * bez ptaní, a profil je převzal i s tímhle chováním. Zbytek života
     * k odměně nepatří a platilo by se za něj zbytečně.
     *
     * Prázdné oddíly se vynechají: „Likes:“ bez obsahu by model četl
     * jako „nemá rád nic“ a odměny by z toho vyšly opatrné.
     */
    ...profileLines(
      { likes: goal.user.profileLikes, dislikes: goal.user.profileDislikes },
      { only: ["likes", "dislikes"] },
    ),
  ];

  if (pending.length) {
    lines.push(
      "",
      `Suggest one reward for each of these ${pending.length} stages, in order:`,
      ...pending.map(
        (milestone, i) =>
          `  ${i + 1}. ${milestone.title}${
            milestone.timeBlock ? ` — ${milestone.timeBlock.summary}` : ""
          }${
            // Když už odměnu má, chce se jiná — jinak by se vrátila
            // skoro tatáž a klepnutí by vypadalo, že nic nedělá.
            milestone.rewardText
              ? ` (they already have "${milestone.rewardText}" here and want something different)`
              : ""
          }`,
      ),
    );
  }

  if (wantsFinal) {
    lines.push(
      "",
      "Also suggest one reward for reaching the whole goal. This is the big one and it has to feel like more than the stages above.",
      ...(goal.finalChallenge
        ? [`What they will have just done to earn it: ${goal.finalChallenge}`]
        : []),
    );
  }

  const { data, usage } = await callStructured({
    system: systemFor(language),
    user: lines.join("\n"),
    jsonSchema: {
      type: "object",
      properties: {
        ...(wantsFinal
          ? {
              finalReward: {
                type: "string",
                description: `One reward for reaching the whole goal, written in ${localeAiNames[language]}. Bigger than the stage rewards — this one closes months of work. At most twenty-five words.`,
              },
            }
          : {}),
        rewards: {
          type: "array",
          description: `Exactly ${pending.length} rewards, in the same order as the stages.`,
          items: {
            type: "object",
            properties: {
              index: {
                type: "integer",
                description: "1-based position of the stage.",
              },
              reward: {
                type: "string",
                description: `One concrete, proportionate reward, written in ${localeAiNames[language]}. At most fifteen words.`,
              },
            },
            required: ["index", "reward"],
            additionalProperties: false,
          },
        },
      },
      required: wantsFinal ? ["rewards", "finalReward"] : ["rewards"],
      additionalProperties: false,
    },
    parser: suggestionsSchema,
    maxTokens: 4000,
    model: env.aiBlocksModel,
    effort: "low",
  });

  await recordUsage({
    userId: goal.userId,
    operation: "REWARD_SUGGESTION",
    usage,
    label: `odměny pro ${pending.length} milníků${
      wantsFinal ? " a za celý cíl" : ""
    }`,
  });

  // Podle pořadí v poli, ne podle `index` z odpovědi — model ho občas
  // přeskočí a přiřazení odměny k cizí etapě by bylo horší než žádná.
  const assignments = data.rewards.slice(0, pending.length);
  const finalReward = wantsFinal ? data.finalReward?.trim() : undefined;

  await db.$transaction([
    ...assignments.map((entry, i) =>
      db.milestone.update({
        where: { id: pending[i].id },
        data: { rewardText: entry.reward, rewardSource: "AI_SUGGESTED" },
      }),
    ),
    ...(finalReward
      ? [
          db.goal.update({
            where: { id: goalId },
            data: {
              finalRewardText: finalReward,
              finalRewardSource: "AI_SUGGESTED" as const,
            },
          }),
        ]
      : []),
  ]);

  return { milestones: assignments.length, final: Boolean(finalReward) };
}

/**
 * Odměny získané dnes, které si uživatel ještě nedopřál.
 *
 * Když se milník potvrdí, zmizí ze seznamu i s textem odměny — a s ním
 * i to jediné, co člověku připomíná, že si má něco dopřát. Odměnu si
 * málokdo vezme hned ráno; přečte si ji, řekne si „až večer" a do večera
 * na ni zapomene.
 *
 * Proto zůstane na dnešku viset, dokud si ji uživatel neodškrtne — nebo
 * dokud den neskončí. Na detailu cíle je pak pořád k dohledání, tohle je
 * připomínka, ne jediné místo.
 *
 * Den se počítá v pásmu uživatele, ne serveru. Vybere se poslední dva dny
 * a rozhodne se až porovnáním data — místní půlnoc padá v UTC pokaždé
 * jinam podle ročního období.
 */
export async function getTodaysRewards(userId: string, timezone: string) {
  const since = new Date(Date.now() - 2 * 86_400_000);

  const recent = await db.milestone.findMany({
    where: {
      goal: { userId, status: "ACTIVE" },
      achievedAt: { gte: since },
      rewardClaimed: false,
      rewardText: { not: null },
    },
    orderBy: { achievedAt: "desc" },
    select: {
      id: true,
      title: true,
      rewardText: true,
      achievedAt: true,
      goal: { select: { title: true, color: true } },
    },
  });

  const today = todayIso(timezone);

  return recent
    .filter((m) => m.achievedAt && dateIn(m.achievedAt, timezone) === today)
    .map(({ goal, achievedAt: _achievedAt, ...milestone }) => ({
      ...milestone,
      rewardText: milestone.rewardText ?? "",
      goalTitle: goal.title,
      goalColor: goal.color,
    }));
}
