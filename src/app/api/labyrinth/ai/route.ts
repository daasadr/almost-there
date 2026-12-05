import { NextResponse } from "next/server";
import { z } from "zod";
import { optionalUser } from "@/lib/api/guard";
import { getClientIp } from "@/lib/rate-limit";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import {
  askSharpQuestion,
  keepGrounded,
  proposeCandidates,
  refineCandidates,
} from "@/lib/ai/labyrinth";
import { recordUsage } from "@/lib/ai/usage";
import { contentFor } from "@/lib/labyrinth/content";
import { buildEvidence, hasEvidence } from "@/lib/labyrinth/evidence";
import { checkWalkLimit, markAiUsed, markAnonymousCall } from "@/lib/labyrinth/limit";
import { saveWalk } from "@/lib/labyrinth/server";
import { walkSchema } from "@/lib/labyrinth/walk";

export const runtime = "nodejs";
// Tři návrhy i s doložením jsou delší odpověď než jedna věta.
export const maxDuration = 120;

/**
 * Zastavení labyrintu, kde promluví model.
 *
 * Tři fáze v jednom endpointu, protože se liší jen tím, co se modelu
 * řekne — zbytek (strop, podklady, účtování) je stejný a rozdělené by
 * se to časem rozešlo.
 *
 * Průchod přichází od klienta celý. Zní to divně, ale je to správně:
 * nepřihlášený ho na serveru nemá a mít nemá, takže jediné místo, kde
 * průchod existuje, je jeho prohlížeč. Ověřuje se schématem a nic
 * z něj se neukládá nikomu jinému.
 */

const bodySchema = z.object({
  stage: z.enum(["question", "candidates", "refine"]),
  walkId: z.string().max(40).optional(),
  walk: walkSchema,
  locale: z.string().max(5).optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "generic" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "generic" }, { status: 400 });
  }

  const { stage, walk } = parsed.data;
  const user = await optionalUser();

  const locale: Locale = hasLocale(routing.locales, parsed.data.locale)
    ? parsed.data.locale
    : hasLocale(routing.locales, user?.locale)
      ? user.locale
      : routing.defaultLocale;

  const evidence = buildEvidence({ walk, content: contentFor(locale) });

  /*
   * Bez podkladů se model nevolá.
   *
   * Volání s prázdným zadáním stojí peníze a vrátí horoskop — a ten
   * se tváří úplně stejně chytře jako doložený návrh. Je to první
   * kontrola, ne poslední: pořadí zastavení je postavené tak, aby se
   * sem s prázdnou nedalo dojít.
   */
  if (!hasEvidence(evidence)) {
    return NextResponse.json(
      { ok: false, error: "needsSomething" },
      { status: 400 },
    );
  }

  // Průchod přihlášeného se ukládá hned, ať se strop počítá nad něčím,
  // co existuje — a ať se odpovědi neztratí, když volání spadne.
  const walkId = user
    ? await saveWalk({ userId: user.id, walkId: parsed.data.walkId, walk })
    : null;

  const ip = getClientIp(request.headers);
  const limit = await checkWalkLimit({ userId: user?.id, walkId, ip });

  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "limitReached", resetAt: limit.resetAt.toISOString() },
      { status: 429 },
    );
  }

  try {
    if (stage === "question") {
      const { data, usage } = await askSharpQuestion({ evidence, locale });

      if (!user) markAnonymousCall(ip);
      if (user && walkId) {
        await markAiUsed({ userId: user.id, walkId });
        await recordUsage({
          userId: user.id,
          operation: "LABYRINTH",
          usage,
          label: "labyrint — otázka",
        });
      }

      return NextResponse.json({ ok: true, walkId, question: data.question });
    }

    const reactions = (walk.answers.refine?.reactions ?? []).map((reaction) => {
      const offered = walk.answers.candidates?.offered ?? [];
      const match = offered.find((item) => item.id === reaction.candidateId);
      return {
        title: match?.title ?? reaction.candidateId,
        verdict: reaction.verdict,
        note: reaction.note,
      };
    });

    const { data, usage } =
      stage === "refine" && reactions.length > 0
        ? await refineCandidates({ evidence, reactions, locale })
        : await proposeCandidates({ evidence, locale });

    // Započítá se i odpověď, ze které po očištění nic nezbude — model ji
    // obsloužil a zaplatila se.
    if (!user) markAnonymousCall(ip);
    if (user && walkId) {
      await markAiUsed({ userId: user.id, walkId });
      await recordUsage({
        userId: user.id,
        operation: "LABYRINTH",
        usage,
        label: `labyrint — ${stage}`,
      });
    }

    /*
     * Návrh bez doložení se zahodí.
     *
     * Pojistka je schválně v kódu, ne jen v promptu: vymyšlený návrh
     * vypadá stejně chytře jako doložený a rozdíl se z něj nepozná.
     * Když po očištění nezbude nic, je to chyba volání, ne prázdný
     * výsledek — ať se dá zkusit znovu.
     */
    const grounded = keepGrounded(data.candidates);
    if (grounded.length === 0) {
      return NextResponse.json(
        { ok: false, error: "generic" },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true, walkId, candidates: grounded });
  } catch (error) {
    console.error("[labyrint] volání modelu selhalo", stage, error);
    return NextResponse.json({ ok: false, error: "generic" }, { status: 502 });
  }
}
