import { readStored, removeStored, writeStored } from "@/lib/safe-storage";
import { emptyWalk, parseWalk, serializeWalk, type Walk } from "./walk";

/**
 * Kde průchod labyrintem leží.
 *
 * Přihlášenému v databázi, nepřihlášenému v prohlížeči. Tvar je stejný,
 * takže se při přihlášení dá průchod přenést — a právě tenhle okamžik
 * nastane, když si člověk vybral cíl a chce ho naplánovat.
 *
 * Nepřihlášenému se na serveru nezakládá nic. Zakládat lidem záznam
 * s tím, co komu závidí a co nedodělali, jen proto, že se přišli
 * podívat, je přes čáru — a byl by to záznam, o který si nikdo
 * neřekl a nikdo by nevěděl, že ho má.
 *
 * Práce s databází je v `server.ts`; tady je jen prohlížeč a
 * rozhodnutí, který průchod vyhrává.
 */

const STORAGE_KEY = "almostthere:labyrinth";

/** Načte průchod z prohlížeče. Když tam žádný není, vrátí prázdný. */
export function readBrowserWalk(): Walk {
  return parseWalk(readStored(STORAGE_KEY));
}

/**
 * Uložený průchod tak, jak leží — jako text, nebo `null`.
 *
 * Pro `useSyncExternalStore`: ten porovnává snímky, a kdyby se vracel
 * rozparsovaný objekt, byl by pokaždé jiný a React by se točil dokola.
 * Řetězec se porovná hodnotou.
 */
export function readBrowserWalkRaw(): string | null {
  return readStored(STORAGE_KEY);
}

/**
 * Průchod v prohlížeči se sám od sebe nemění, takže není na co se
 * přihlašovat. `useSyncExternalStore` přesto odběr vyžaduje.
 */
export function subscribeBrowserWalk(): () => void {
  return () => {};
}

/** Je v prohlížeči rozdělaný průchod? */
export function hasBrowserWalk(): boolean {
  return readStored(STORAGE_KEY) !== null;
}

export function writeBrowserWalk(walk: Walk): void {
  writeStored(STORAGE_KEY, serializeWalk(walk));
}

export function clearBrowserWalk(): void {
  removeStored(STORAGE_KEY);
}

/** Nese průchod aspoň jednu odpověď? */
export function hasAnything(walk: Walk): boolean {
  return (
    Object.keys(walk.answers).length > 0 ||
    walk.skipped.length > 0 ||
    walk.passed.length > 0
  );
}

/**
 * Který průchod platí po přihlášení.
 *
 * Člověk prošel kus labyrintu nepřihlášený, vybral si cíl a teprve
 * kvůli plánu se registruje. V tu chvíli má dva průchody: ten
 * z prohlížeče a případně nějaký starší z účtu. Vyhrává ten
 * z prohlížeče — je to ten, který právě prošel, a kdyby se zahodil,
 * přišel by o všechno, co před chvílí napsal.
 *
 * Starší průchod z účtu zůstává nedotčený; tohle rozhoduje jen o tom,
 * který se nabídne k pokračování.
 */
export function walkToAdopt({
  browser,
  account,
}: {
  browser: Walk | null;
  account: Walk | null;
}): { walk: Walk; from: "browser" | "account" | "none" } {
  if (browser && hasAnything(browser)) return { walk: browser, from: "browser" };
  if (account && hasAnything(account)) return { walk: account, from: "account" };
  return { walk: emptyWalk(), from: "none" };
}
