import "server-only";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Kdo smí do správy.
 *
 * Seznam je v prostředí, ne v databázi — viz komentář u `env.adminEmails`.
 * Když seznam chybí nebo je prázdný, do správy nesmí nikdo. Prázdná
 * konfigurace nesmí znamenat otevřená vrátka.
 */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const admins = env.adminEmails;
  if (admins.length === 0) return false;
  return admins.includes(email.toLowerCase());
}

export type AdminSession = { id: string; email: string };

/**
 * Pro stránky. Vrací `null`, když přihlášený správcem není.
 *
 * Adresa musí být ověřená. Registrace heslem pustí dovnitř i bez toho,
 * takže kdo by si jako první založil účet na adresu ze seznamu správců,
 * dostal by se do správy, aniž by tu schránku kdy viděl.
 */
export async function currentAdmin(): Promise<AdminSession | null> {
  const session = await auth();
  const email = session?.user?.email;

  if (!session?.user?.id || !isAdminEmail(email)) return null;

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, emailVerified: true },
  });
  if (!user?.emailVerified || !isAdminEmail(user.email)) return null;

  return { id: session.user.id, email: user.email };
}

type AdminGuard =
  | { ok: true; admin: AdminSession }
  | { ok: false; response: NextResponse };

/**
 * Pro API. Nepřihlášený i nesprávce dostanou 404, ne 403 — o tom, že
 * nějaká správa vůbec existuje, nemá cizí člověk zjistit nic.
 */
export async function requireAdmin(): Promise<AdminGuard> {
  const admin = await currentAdmin();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false }, { status: 404 }),
    };
  }
  return { ok: true, admin };
}
