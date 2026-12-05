import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { parseProfileBody } from "@/lib/profile/validate";

export const runtime = "nodejs";

/**
 * Profil „O mně".
 *
 * Samostatně, ne v `/api/account/preferences`: profil je dlouhý text
 * s jiným účelem a ukládat ho pokaždé spolu s časovým pásmem by
 * znamenalo, že chyba v jednom zahodí obojí.
 *
 * Zapisuje se vždy do účtu z přihlášení. V těle nic, co by určovalo
 * čí profil to je, být nesmí — a validace neznámé klíče odmítne.
 * Obsah profilu se nikam neloguje.
 */
export async function PUT(request: Request) {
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

  const data = parseProfileBody(body);
  if (!data) {
    return NextResponse.json({ ok: false, error: "generic" }, { status: 400 });
  }

  await db.user.update({ where: { id: session.user.id }, data });

  return NextResponse.json({ ok: true });
}
