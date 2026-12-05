import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const bodySchema = z.object({ useProfile: z.boolean() }).strict();

/**
 * Řídí se cíl profilem „O mně"?
 *
 * Jen přihlášení, ne předplatné. Vypnout posílání osobních údajů
 * k modelu musí jít vždycky, i s propadlým předplatným — a zapnutí bez
 * předplatného nic nepošle, protože se bez něj plán nepíše.
 *
 * Vlastnictví je přímo v podmínce zápisu: cizí cíl se nenajde a vrátí
 * se totéž, co u neexistujícího, aby nešlo zjišťovat cizí `id`.
 * Napsané části plánu se nepřepisují; volba platí pro to, co se teprve
 * bude psát.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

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

  const { id } = await params;
  const result = await db.goal.updateMany({
    where: { id, userId: session.user.id },
    data: { useProfile: parsed.data.useProfile },
  });
  if (result.count === 0) {
    return NextResponse.json({ ok: false, error: "notFound" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
