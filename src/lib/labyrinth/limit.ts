import "server-only";
import { db } from "@/lib/db";
import { checkRateLimit, hashIp } from "@/lib/rate-limit";

/**
 * Strop na zastavení, kde se volá model.
 *
 * Labyrint je zdarma a zůstat zdarma má — je to jediná část aplikace
 * pro člověka, který ještě neví, jestli ji vůbec chce. Modelová
 * zastavení ale stojí peníze, takže je na ně strop.
 *
 * ── Počítají se průchody, ne volání ─────────────────────────────────
 *
 * Člověk má vědět, kolik hledání mu zbývá. Kolik volání za jedním
 * hledáním stojí, není jeho starost a plete to: „zbývají ti dvě
 * otázky" by znamenalo počítat, jestli se vyplatí doladit návrhy.
 * Proto se značka zapíše při prvním sáhnutí na model v průchodu
 * a zbytek průchodu už nic neukrajuje.
 *
 * ── Nepřihlášený se počítá jinak ────────────────────────────────────
 *
 * Bez účtu není kde držet měsíční počet — záznam se nezakládá
 * schválně. Zbývá otisk adresy v paměti procesu, a ten přežije nanejvýš
 * do restartu. Okno je proto den, ne měsíc: měsíční strop by byl
 * slib, který se nedá dodržet.
 *
 * Je to slabší ochrana a ví se to. Tvrdší zeď by zahnala přesně ty
 * lidi, kvůli kterým labyrint vznikl.
 */

/** Kolik hledání s modelem měsíčně pro přihlášené. */
export const WALKS_PER_MONTH = 3;

/** Kolik za den pro nepřihlášené. */
const WALKS_PER_DAY_ANONYMOUS = 1;
const DAY_MS = 24 * 60 * 60 * 1000;

export type LimitVerdict = {
  allowed: boolean;
  /** Kdy se strop obnoví. */
  resetAt: Date;
};

function startOfNextMonth(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

function startOfMonth(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/**
 * Smí tenhle průchod sáhnout na model?
 *
 * Průchod, který už model jednou použil, se nepočítá znovu — strop je
 * na hledání, ne na otázky uvnitř něj.
 */
export async function checkWalkLimit({
  userId,
  walkId,
  ip,
  now = new Date(),
}: {
  userId?: string | null;
  walkId?: string | null;
  ip?: string | null;
  now?: Date;
}): Promise<LimitVerdict> {
  if (userId) {
    if (walkId) {
      const current = await db.labyrinthWalk.findFirst({
        where: { id: walkId, userId, aiUsedAt: { not: null } },
        select: { id: true },
      });
      // Tenhle průchod už se do stropu započítal.
      if (current) return { allowed: true, resetAt: startOfNextMonth(now) };
    }

    const used = await db.labyrinthWalk.count({
      where: { userId, aiUsedAt: { gte: startOfMonth(now) } },
    });

    return {
      allowed: used < WALKS_PER_MONTH,
      resetAt: startOfNextMonth(now),
    };
  }

  const key = `labyrinth:${hashIp(ip ?? "unknown")}`;
  const result = checkRateLimit(key, WALKS_PER_DAY_ANONYMOUS, DAY_MS);

  return { allowed: result.allowed, resetAt: new Date(result.resetAt) };
}

/** Zapíše, že průchod sáhl na model. Podruhé už nic nemění. */
export async function markAiUsed({
  userId,
  walkId,
}: {
  userId: string;
  walkId: string;
}): Promise<void> {
  await db.labyrinthWalk.updateMany({
    where: { id: walkId, userId, aiUsedAt: null },
    data: { aiUsedAt: new Date() },
  });
}
