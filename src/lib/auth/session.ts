import "server-only";
import { db } from "@/lib/db";

/**
 * Zneplatnění přihlášení po změně hesla.
 *
 * Přihlášení nosí uživatel v podepsaném tokenu, který si server nikam
 * neukládá — proto je rychlý a proto ho taky neumí odvolat. Kdyby někdo
 * ukradl přihlášenou relaci, změna hesla by ho nevyhodila a zloděj by
 * měl přístup ještě třicet dní.
 *
 * Řeší to jedna značka času na účtu. Token si nese, kdy se člověk
 * přihlásil; když je to dřív než ta značka, neplatí. Změna hesla značku
 * posune a všechna dřívější přihlášení tím spadnou naráz.
 *
 * Kontroluje se v `src/auth.ts` při každém volání `auth()`.
 */

/**
 * Je token vydaný v `issuedAt` (v sekundách) ještě platný?
 *
 * Vteřinová rezerva je tu kvůli tomu, že čas v tokenu je zaokrouhlený
 * na sekundy dolů, kdežto značka v databázi má milisekundy. Bez ní by se
 * uživatel po změně hesla odhlásil i z toho zařízení, na kterém heslo
 * právě měnil.
 */
export function isTokenValid(
  issuedAt: number | undefined,
  validFrom: Date,
): boolean {
  if (!issuedAt) return false;
  return issuedAt * 1000 >= validFrom.getTime() - 1000;
}

/**
 * Platí tohle přihlášení pořád? Neplatí po změně hesla ani po smazání účtu.
 *
 * Když databáze neodpoví, token se nechá být. Auth.js by výjimku bral
 * jako rozbitý token a smazal cookie, takže by krátký výpadek odhlásil
 * každého, kdo má zrovna otevřenou stránku. Nic se tím neodemyká:
 * bez databáze stejně žádný endpoint nic nevydá.
 */
export async function isSessionLive(
  userId: string,
  signedInAt: number | undefined,
): Promise<boolean> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { sessionsValidFrom: true, deletedAt: true },
    });
    if (!user || user.deletedAt) return false;
    return isTokenValid(signedInAt, user.sessionsValidFrom);
  } catch (error) {
    console.error("[auth] platnost přihlášení nešlo ověřit", error);
    return true;
  }
}

/** Posune hranici platnosti na teď — odhlásí všechna zařízení. */
export async function revokeAllSessions(userId: string): Promise<void> {
  await db.user.update({
    where: { id: userId },
    data: { sessionsValidFrom: new Date() },
  });
}
