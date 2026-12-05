"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  PROFILE_SECTION_MAX,
  PROFILE_SECTIONS,
  type Profile,
  type ProfileSection,
} from "@/lib/profile/fields";

const textareaClass =
  "mt-2 w-full rounded-xl border border-edge bg-scrim px-4 py-3 text-base leading-relaxed text-[var(--color-paper)] transition placeholder:text-[var(--color-paper-faint)] focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60";

/**
 * Formulář profilu „O mně".
 *
 * Každý oddíl má vlastní otázku. Prázdná plocha s výzvou „napiš
 * o sobě" se vyplňuje hůř než konkrétní otázka — a model pak dostane
 * text roztříděný, ne jeden odstavec, ve kterém se běžný den míchá
 * s tím, co člověka baví.
 */
export function ProfileForm({
  initial,
  backToGoal = false,
}: {
  initial: Profile;
  backToGoal?: boolean;
}) {
  const t = useTranslations("plan.profile");
  const router = useRouter();
  const locale = useLocale();

  const [values, setValues] = useState<Record<ProfileSection, string>>(
    () =>
      Object.fromEntries(
        PROFILE_SECTIONS.map((section) => [section, initial[section] ?? ""]),
      ) as Record<ProfileSection, string>,
  );
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);

  const update = (section: ProfileSection, text: string) => {
    setValues((current) => ({ ...current, [section]: text }));
    setSaved(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError(false);

    try {
      const response = await fetch("/api/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) throw new Error("save failed");

      setSaved(true);
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit}>
      {/* Zdraví smí do profilu, ale nemusí. Kdo ho tam napíše, má vědět,
          kam to jde — a kdo nechce, nemá mít pocit, že by měl. */}
      <p className="rounded-xl border border-edge bg-surface px-4 py-3 text-sm leading-relaxed text-[var(--color-paper-dim)]">
        {t("privacyNote")}
      </p>

      {PROFILE_SECTIONS.map((section) => {
        const length = values[section].length;
        return (
          <div key={section} className="mt-8">
            <label htmlFor={`profile-${section}`} className="block text-sm font-medium">
              {t(`sections.${section}.label`)}
            </label>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-paper-faint)]">
              {t(`sections.${section}.hint`)}
            </p>
            <textarea
              id={`profile-${section}`}
              value={values[section]}
              disabled={pending}
              rows={4}
              maxLength={PROFILE_SECTION_MAX}
              placeholder={t(`sections.${section}.placeholder`)}
              onChange={(event) => update(section, event.target.value)}
              className={textareaClass}
            />
            {/* Počítadlo až u konce, ať nestraší toho, kdo píše tři věty. */}
            {length > PROFILE_SECTION_MAX * 0.8 && (
              <p className="mt-1 text-right text-xs tabular-nums text-[var(--color-paper-faint)]">
                {t("counter", { length, max: PROFILE_SECTION_MAX })}
              </p>
            )}
          </div>
        );
      })}

      {error && (
        <p
          role="alert"
          className="mt-7 rounded-xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm text-[var(--color-danger)]"
        >
          {t("failed")}
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? t("saving") : t("save")}
        </button>
        {saved && !pending && (
          <span className="text-sm text-[var(--color-lime-soft)]">{t("saved")}</span>
        )}
        {backToGoal && saved && !pending && (
          <Link
            href={`/${locale}/app/goals/new`}
            className="btn-primary !px-5 !py-2 text-sm"
          >
            {t("backToGoal")}
          </Link>
        )}
      </div>

      <p className="mt-6 text-xs leading-relaxed text-[var(--color-paper-faint)]">
        {t("usageNote")}
      </p>
    </form>
  );
}
