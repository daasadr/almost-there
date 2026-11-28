import { NextResponse } from "next/server";
import { z } from "zod";
import { optionalUser } from "@/lib/api/guard";
import { deleteWalk, loadWalk, saveWalk } from "@/lib/labyrinth/server";
import { walkSchema } from "@/lib/labyrinth/walk";

export const runtime = "nodejs";

/**
 * Uložení průchodu labyrintem.
 *
 * Jen pro přihlášené. Nepřihlášenému se na serveru nezakládá nic —
 * jeho průchod žije v prohlížeči, takže sem nemá co posílat a tohle
 * mu vrátí prosté „neuloženo". Není to chyba a klient se tím neřídí:
 * ukládá si do prohlížeče tak jako tak.
 */

const bodySchema = z.object({
  walkId: z.string().max(40).optional(),
  walk: walkSchema,
});

export async function POST(request: Request) {
  const user = await optionalUser();
  if (!user) return NextResponse.json({ ok: true, stored: false });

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

  const walkId = await saveWalk({
    userId: user.id,
    walkId: parsed.data.walkId,
    walk: parsed.data.walk,
  });

  return NextResponse.json({ ok: true, stored: true, walkId });
}

/** Rozdělaný průchod přihlášeného. */
export async function GET() {
  const user = await optionalUser();
  if (!user) return NextResponse.json({ ok: true, walk: null });

  const stored = await loadWalk(user.id);

  return NextResponse.json({
    ok: true,
    walk: stored ? { id: stored.id, ...stored.walk } : null,
  });
}

/** Smazání průchodu i se vším, co v něm člověk napsal. */
export async function DELETE(request: Request) {
  const user = await optionalUser();
  if (!user) return NextResponse.json({ ok: true });

  const walkId = new URL(request.url).searchParams.get("walkId");
  if (!walkId) {
    return NextResponse.json({ ok: false, error: "generic" }, { status: 400 });
  }

  // Vlastnictví je v podmínce dotazu, ne v kontrole po načtení.
  await deleteWalk({ userId: user.id, walkId });

  return NextResponse.json({ ok: true });
}
