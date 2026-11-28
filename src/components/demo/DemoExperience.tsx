"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import type { Plan } from "@/lib/ai/schemas";
import {
  defaultTargetDate,
  maxTargetDate,
  minTargetDate,
  validateGoal,
  validateTargetDate,
  MAX_GOAL_LENGTH,
  type DemoErrorKey,
} from "@/lib/demo-validation";
import { DemoResult } from "./DemoResult";
import { GenerationProgress } from "./GenerationProgress";
import { trackEvent } from "@/components/Analytics";

type State =
  | { status: "form" }
  | { status: "loading" }
  | {
      status: "done";
      plan: Plan;
      goal: string;
      targetDate: string;
      /** Jak dlouho rozfázování trvalo, v sekundách. */
      seconds: number;
    };

export function DemoExperience() {
  const t = useTranslations("demo");
  const locale = useLocale() as Locale;
  const tLabyrinth = useTranslations("labyrinth.prompt");

  const [goal, setGoal] = useState("");
  const [targetDate, setTargetDate] = useState(() => defaultTargetDate());
  const [error, setError] = useState<DemoErrorKey | null>(null);
  const [state, setState] = useState<State>({ status: "form" });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    // Validujeme i na klientovi, ať uživatel nečeká na kolečko
    // kvůli chybě, kterou vidíme hned. Server validuje znovu.
    const goalError = validateGoal(goal);
    if (goalError) return setError(goalError);
    const dateError = validateTargetDate(targetDate);
    if (dateError) return setError(dateError);

    setError(null);
    setState({ status: "loading" });

    /**
     * Měří se skutečný čas, ne odhad.
     *
     * Je to jediné číslo, ze kterého člověk pozná, co právě dostal.
     * Rozfázovat cíl na papíře je práce na hodiny a kdo to nikdy
     * nezkoušel, netuší to — a kdo to zkoušel, tomu stačí připomenout.
     * Napsané číslo je přesvědčivější než jakékoliv tvrzení o rychlosti,
     * protože si ho uživatel právě odseděl.
     */
    const startedAt = performance.now();

    try {
      const response = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: goal.trim(), targetDate, locale }),
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        setError((data?.error as DemoErrorKey) ?? "generic");
        setState({ status: "form" });
        return;
      }

      /*
       * Kolik lidí demo doopravdy dojelo.
       *
       * Registrace a platby vidíš ve správě, spuštění dema je ale ten
       * krok mezi nimi — bez něj nejde poznat, jestli lidé odcházejí
       * před vyzkoušením, nebo po něm. Hlásí se až tady, po úspěchu:
       * odeslaný formulář, který spadl, nic neříká.
       */
      trackEvent("demo");

      setState({
        status: "done",
        plan: data.plan as Plan,
        goal: goal.trim(),
        targetDate,
        // Nejmíň jedna sekunda: „hotovo za 0 sekund“ zní jako chyba.
        seconds: Math.max(1, Math.round((performance.now() - startedAt) / 1000)),
      });
    } catch {
      setError("generic");
      setState({ status: "form" });
    }
  };

  if (state.status === "done") {
    return (
      <DemoResult
        plan={state.plan}
        goal={state.goal}
        targetDate={state.targetDate}
        seconds={state.seconds}
        onReset={() => {
          setState({ status: "form" });
          setGoal("");
        }}
      />
    );
  }

  const loading = state.status === "loading";

  return (
    <form onSubmit={submit} className="card p-6 sm:p-8" noValidate>
      <div>
        <label
          htmlFor="goal"
          className="block text-sm font-semibold text-[var(--color-paper)]"
        >
          {t("form.goalLabel")}
        </label>
        <textarea
          id="goal"
          value={goal}
          onChange={(event) => {
            setGoal(event.target.value);
            if (error) setError(null);
          }}
          rows={3}
          maxLength={MAX_GOAL_LENGTH}
          disabled={loading}
          placeholder={t("form.goalPlaceholder")}
          className="mt-2.5 w-full resize-none rounded-xl border border-edge bg-scrim px-4 py-3 text-base leading-relaxed text-[var(--color-paper)] placeholder:text-[var(--color-paper-faint)] transition focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60"
        />
        <p className="mt-2 text-xs text-[var(--color-paper-faint)]">
          {t("form.goalHint")}
        </p>

        {/* Totéž, co ve formuláři cíle: nabídka labyrintu jen dokud
            je políčko prázdné. Tady je to ještě důležitější — kdo
            přijde na web a nemá co napsat do dema, odejde a už se
            nevrátí. */}
        {goal.trim().length === 0 && (
          <p className="mt-2 text-xs text-[var(--color-paper-faint)]">
            {tLabyrinth("question")}{" "}
            <Link
              href={`/${locale}/labyrinth`}
              className="text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
            >
              {tLabyrinth("link")}
            </Link>
          </p>
        )}
      </div>

      <div className="mt-6">
        <label
          htmlFor="targetDate"
          className="block text-sm font-semibold text-[var(--color-paper)]"
        >
          {t("form.dateLabel")}
        </label>
        <input
          id="targetDate"
          type="date"
          value={targetDate}
          min={minTargetDate()}
          max={maxTargetDate()}
          disabled={loading}
          onChange={(event) => {
            setTargetDate(event.target.value);
            if (error) setError(null);
          }}
          className="mt-2.5 w-full rounded-xl border border-edge bg-scrim px-4 py-3 text-base text-[var(--color-paper)] transition focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60 sm:w-auto"
        />
        <p className="mt-2 text-xs text-[var(--color-paper-faint)]">
          {t("form.dateHint")}
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm text-[var(--color-danger)]"
        >
          {t(`errors.${error}`)}
        </p>
      )}

      <button type="submit" disabled={loading} className="btn-primary mt-7">
        {loading && <Spinner />}
        {loading ? t("form.submitting") : t("form.submit")}
      </button>

      {loading && <GenerationProgress />}
    </form>
  );
}

function Spinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4 animate-spin fill-none stroke-current stroke-[2.5]"
    >
      <circle cx="12" cy="12" r="9" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}

