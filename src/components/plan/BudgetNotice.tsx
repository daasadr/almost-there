import { getTranslations } from "next-intl/server";
import { getBudget, getPlanAllowance } from "@/lib/ai/usage";

/**
 * Upozornění, že se blíží konec měsíčního limitu.
 *
 * Ukazuje se až od 70 % — do té doby by to byl jen šum. Kdo na limit
 * narazí, musí se dozvědět dvě věci: že o hotové plány nepřijde a kdy se
 * limit obnoví. Bez toho to vypadá, že se aplikace rozbila.
 *
 * Hlídají se dva limity. Zákazník zná ten na počet nových plánů; strop
 * v korunách je tichá pojistka proti zneužití a poctivé použití na něj
 * nedosáhne. Hlásíme oba stejně — pro uživatele je to jedna a tatáž věc.
 */
export async function BudgetNotice({
  userId,
  locale,
}: {
  userId: string;
  locale: string;
}) {
  const [allowance, budget] = await Promise.all([
    getPlanAllowance(userId),
    getBudget(userId),
  ]);

  const t = await getTranslations({ locale, namespace: "plan.budget" });

  /*
   * Zkušební období se hlásí pořád, ne až od 70 %.
   *
   * Dva plány se vyčerpají jedním překlepem v zadání a člověk má vědět
   * dopředu, kolik jich má — a že po zaplacení jich bude deset měsíčně.
   * Dozvědět se to až z chyby po vyčerpání působí jako past.
   */
  if (allowance.trial && !budget.exhausted) {
    return (
      <div
        className={`rounded-2xl border p-5 ${
          allowance.exhausted
            ? "border-red-400/25 bg-red-400/5"
            : "border-edge bg-surface"
        }`}
      >
        <h2
          className={`text-sm font-semibold ${
            allowance.exhausted
              ? "text-[var(--color-danger)]"
              : "text-[var(--color-paper)]"
          }`}
        >
          {t("trialTitle", {
            remaining: allowance.remaining,
            allowed: allowance.allowed,
          })}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-paper-dim)]">
          {t("trialBody", {
            allowed: allowance.allowed,
            paid: allowance.paidAllowed,
          })}
        </p>
      </div>
    );
  }

  const exhausted = allowance.exhausted || budget.exhausted;
  const percent = Math.max(allowance.percent, budget.percent);
  if (!exhausted && percent < 70) return null;

  return (
    <div
      className={`rounded-2xl border p-5 ${
        exhausted
          ? "border-red-400/25 bg-red-400/5"
          : "border-amber-400/25 bg-amber-400/5"
      }`}
    >
      <h2
        className={`text-sm font-semibold ${
          exhausted ? "text-[var(--color-danger)]" : "text-[var(--color-warn)]"
        }`}
      >
        {exhausted ? t("exhaustedTitle") : t("warningTitle")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-paper-dim)]">
        {exhausted ? t("exhaustedBody") : t("warningBody", { percent })}
      </p>
    </div>
  );
}
