/**
 * Přihlášení, které skončilo dřív než jeho token — po změně hesla
 * na jiném zařízení nebo po smazání účtu.
 *
 * Proxy umí ověřit jen podpis tokenu, do databáze nesahá. Takového
 * člověka má proto dál za přihlášeného a z `/login` by ho poslala zpátky
 * do aplikace, ta zase na `/login`, a tak dokola. Značka v adrese jí
 * řekne, ať token zahodí a přihlašovací stránku ukáže.
 *
 * Bez importu databáze, používá to i proxy.
 */
export const ENDED_PARAM = "ended";

/** Kam poslat člověka z aplikace, když `auth()` nevrátí uživatele. */
export function endedLoginPath(locale: string): string {
  return `/${locale}/login?${ENDED_PARAM}=1`;
}

/**
 * Je to cookie s přihlášením? Název se liší podle HTTPS (`__Secure-`)
 * a delší token se dělí na díly s číslem na konci.
 */
export function isSessionCookie(name: string): boolean {
  return /^(__Secure-)?authjs\.session-token(\.\d+)?$/.test(name);
}
