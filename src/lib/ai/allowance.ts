import type { SubscriptionStatus } from "@/generated/prisma";

/**
 * Jaký limit nových plánů platí.
 *
 * Zvlášť a bez databáze, aby se dalo otestovat, kdo dostane který
 * limit — to je ta část, kde chyba stojí peníze nebo zákazníka.
 *
 * Zkušební limit platí jen pro stav `TRIAL`. Ručně přidělený přístup
 * má stav `ACTIVE` (se zdrojem `COMPLIMENTARY`) a plný limit: přidělení
 * je vědomé rozhodnutí provozovatelky.
 */
export function planAllowanceRule({
  status,
  trialAllowance,
  monthlyAllowance,
}: {
  status: SubscriptionStatus;
  trialAllowance: number;
  monthlyAllowance: number;
}): { allowed: number; trial: boolean } {
  if (status === "TRIAL") return { allowed: trialAllowance, trial: true };
  return { allowed: monthlyAllowance, trial: false };
}
