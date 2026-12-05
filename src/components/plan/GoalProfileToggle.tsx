"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

/**
 * Přepínač „Použít profil" u existujícího cíle.
 *
 * Ukládá se hned po cvaknutí, bez tlačítka — je to jediná volba
 * a čekat na „uložit" by u ní nikdo nečekal. Když uložení selže, vrátí
 * se přepínač zpátky, aby neukazoval stav, který na serveru není.
 */
export function GoalProfileToggle({
  goalId,
  initial,
}: {
  goalId: string;
  initial: boolean;
}) {
  const t = useTranslations("plan.detail");
  const locale = useLocale();
  const [on, setOn] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  const toggle = async (next: boolean) => {
    setOn(next);
    setPending(true);
    setError(false);
    try {
      const response = await fetch(`/api/goals/${goalId}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useProfile: next }),
      });
      if (!response.ok) throw new Error("save failed");
    } catch {
      setOn(!next);
      setError(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="rounded-xl border border-edge bg-surface p-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(event) => void toggle(event.target.checked)}
          className="mt-1 size-4 shrink-0 accent-[var(--color-lime-soft)]"
        />
        <span className="text-sm leading-relaxed">
          <span className="font-medium">{t("useProfileLabel")}</span>
          <span className="mt-1 block text-[var(--color-paper-dim)]">
            {t("useProfileHint")}{" "}
            <Link
              href={`/${locale}/app/profile`}
              className="text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
            >
              {t("useProfileEdit")}
            </Link>
          </span>
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">
          {t("useProfileFailed")}
        </p>
      )}
    </div>
  );
}
