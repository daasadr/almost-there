/**
 * Kdy se po konci předplatného upozorňuje a kdy maže.
 *
 * Zásady slibují: po konci předplatného se obsah cílů drží ještě
 * 90 dní, pak se smaže. Tady je jen počítání nad daty, bez databáze,
 * aby se dalo otestovat — omyl tu znamená buď smazané cíle platícího
 * člověka, nebo nesplněný slib v zásadách.
 */

const DAY_MS = 86_400_000;

/** Po kolika dnech od konce předplatného se maže. */
export const RETENTION_DAYS = 90;
/** Kolik dní předem chodí upozornění. */
export const WARN_DAYS_BEFORE = 14;
/**
 * Kolik dní musí od upozornění uběhnout, než se smaže.
 *
 * Účty, kterým předplatné skončilo dávno před nasazením výmazu, by
 * jinak dostaly upozornění a výmaz v tomtéž běhu. Upozornění, na které
 * nejde zareagovat, není upozornění.
 */
export const MIN_NOTICE_DAYS = 7;

export type RetentionStep = "none" | "warn" | "wait" | "purge";

export function retentionStep({
  endedAt,
  warnedAt,
  now,
}: {
  /** Konec posledního období předplatného nebo přiděleného přístupu. */
  endedAt: Date | null;
  warnedAt: Date | null;
  now: Date;
}): RetentionStep {
  if (!endedAt) return "none";

  const purgeAt = endedAt.getTime() + RETENTION_DAYS * DAY_MS;
  const warnAt = purgeAt - WARN_DAYS_BEFORE * DAY_MS;
  if (now.getTime() < warnAt) return "none";

  // Upozornění z dřívějšího konce předplatného se nepočítá: člověk mezitím
  // předplatil znovu a to staré se týkalo jiné situace.
  const warned = warnedAt && warnedAt.getTime() >= endedAt.getTime() ? warnedAt : null;
  if (!warned) return "warn";

  const noticeOver = warned.getTime() + MIN_NOTICE_DAYS * DAY_MS;
  return now.getTime() >= purgeAt && now.getTime() >= noticeOver ? "purge" : "wait";
}

/** Den výmazu, který se píše do upozornění. */
export function purgeDate(endedAt: Date, warnedAt: Date): Date {
  return new Date(
    Math.max(
      endedAt.getTime() + RETENTION_DAYS * DAY_MS,
      warnedAt.getTime() + MIN_NOTICE_DAYS * DAY_MS,
    ),
  );
}
