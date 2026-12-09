"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { AnswerFor, Candidate } from "@/lib/labyrinth/walk";

/**
 * Zastavení, kde promluví model.
 *
 * Tři a každé dělá něco jiného: jedna otázka šitá na míru, tři návrhy
 * cílů, a druhé kolo podle toho, co na nich člověku vadilo.
 *
 * Všechna umí stav „nejde to" — strop vyčerpaný, volání spadlo. Není
 * to výjimka, je to běžný stav: labyrint je zdarma a projít se musí
 * dát i bez nich.
 */

function Thinking({ label }: { label: string }) {
  return (
    <p className="journey-hint mt-6 flex items-center gap-2 text-sm text-[var(--color-paper-faint)]">
      <span className="metal-bead inline-block h-2.5 w-2.5" />
      {label}
    </p>
  );
}

/** Jedna doplňující otázka. */
export function SharpQuestion({
  value,
  loading,
  onChange,
  onRetry,
}: {
  value: AnswerFor<"question"> | undefined;
  loading: boolean;
  onChange: (value: AnswerFor<"question">) => void;
  onRetry: () => void;
}) {
  const t = useTranslations("labyrinth.question");

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      {loading && <Thinking label={t("thinking")} />}

      {!loading && value?.question && (
        <div className="mt-6">
          <p className="display text-lg leading-relaxed sm:text-xl">
            {value.question}
          </p>
          <textarea
            value={value.answer}
            rows={5}
            maxLength={1500}
            placeholder={t("placeholder")}
            onChange={(event) =>
              onChange({ question: value.question, answer: event.target.value })
            }
            className="mt-4 w-full rounded-2xl border border-edge bg-surface px-4 py-3 text-base leading-relaxed text-[var(--color-paper)]"
          />
        </div>
      )}

      {!loading && !value?.question && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 rounded-full border border-edge px-5 py-2.5 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
        >
          {t("retry")}
        </button>
      )}
    </div>
  );
}

function CandidateCard({
  candidate,
  children,
}: {
  candidate: Candidate;
  children?: React.ReactNode;
}) {
  const t = useTranslations("labyrinth.candidates");
  const tPlan = useTranslations("plan.detail");

  return (
    <article className="card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="display text-lg leading-snug">{candidate.title}</h3>
        <span className="shrink-0 text-xs text-[var(--color-paper-faint)]">
          {t("weeks", { weeks: candidate.weeks })}
        </span>
      </div>

      {/* Název je schválně krátký, aby se vešel do formuláře cíle;
          co přesně ten cíl znamená, stojí tady. */}
      {candidate.detail && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-paper)]">
          {candidate.detail}
        </p>
      )}

      {/* Doložení stojí hned pod názvem schválně. Je to jediná věc,
          která odlišuje návrh od horoskopu, a ta se nemá schovávat. */}
      <div className="mt-4 rounded-xl border border-edge-faint bg-surface p-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-paper-faint)]">
          {t("why")}
        </p>
        <ul className="mt-2 space-y-1">
          {candidate.why.map((line, index) => (
            <li key={index} className="text-sm leading-relaxed text-[var(--color-paper-dim)]">
              {line}
            </li>
          ))}
        </ul>
      </div>

      <dl className="mt-4 space-y-2 text-sm leading-relaxed">
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("asks")}</dt>
          <dd className="text-[var(--color-paper-dim)]">{candidate.asks}</dd>
        </div>
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("gives")}</dt>
          <dd className="text-[var(--color-paper-dim)]">{candidate.gives}</dd>
        </div>
      </dl>

      {/*
        U zdraví, jídla, pohybu a duševního stavu musí být vidět, že to
        psal model. Tady, u návrhu — ne až v plánu: rozhodnutí padne
        v téhle chvíli a upozornění po něm je jen alibi.
      */}
      {candidate.sensitive && (
        <p className="mt-4 rounded-xl border border-edge-faint bg-surface p-3 text-xs leading-relaxed text-[var(--color-paper-faint)]">
          {tPlan("aiDisclaimer")}
        </p>
      )}

      {children}
    </article>
  );
}

/** Tři návrhy cílů. */
export function Candidates({
  candidates,
  loading,
  onChoose,
  onNone,
  onRetry,
}: {
  candidates: Candidate[];
  loading: boolean;
  onChoose: (candidate: Candidate) => void;
  onNone: () => void;
  onRetry: () => void;
}) {
  const t = useTranslations("labyrinth.candidates");

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      {loading && <Thinking label={t("thinking")} />}

      {!loading && candidates.length > 0 && (
        <div className="mt-6 space-y-4">
          {candidates.map((candidate) => (
            <CandidateCard key={candidate.id} candidate={candidate}>
              <button
                type="button"
                onClick={() => onChoose(candidate)}
                className="btn-primary mt-5 w-full rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                {t("choose")}
              </button>
            </CandidateCard>
          ))}

          <button
            type="button"
            onClick={onNone}
            className="text-sm text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-paper-dim)] hover:underline"
          >
            {t("none")}
          </button>
        </div>
      )}

      {!loading && candidates.length === 0 && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 rounded-full border border-edge px-5 py-2.5 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
        >
          {t("retry")}
        </button>
      )}
    </div>
  );
}

/** Tepleji, chladněji — druhé kolo. */
export function Refine({
  offered,
  value,
  loading,
  onChange,
  onSubmit,
  onChoose,
}: {
  offered: Candidate[];
  value: AnswerFor<"refine">;
  loading: boolean;
  onChange: (value: AnswerFor<"refine">) => void;
  onSubmit: () => void;
  onChoose: (candidate: Candidate) => void;
}) {
  const t = useTranslations("labyrinth.refine");
  const tc = useTranslations("labyrinth.candidates");
  // Po návratu na zastavení se má ukázat druhé kolo, ne zase to první.
  const [done, setDone] = useState(Boolean(value.offered?.length));

  const verdictOf = (id: string) =>
    value.reactions.find((reaction) => reaction.candidateId === id);

  const setVerdict = (
    id: string,
    verdict: "warmer" | "colder" | "no",
    note?: string,
  ) => {
    const rest = value.reactions.filter((reaction) => reaction.candidateId !== id);
    onChange({
      ...value,
      reactions: [...rest, { candidateId: id, verdict, note }],
    });
  };

  // Druhé kolo návrhů přepíše ty původní.
  const shown = done && value.offered?.length ? value.offered : offered;

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      {loading && <Thinking label={tc("thinking")} />}

      {!loading && (
        <div className="mt-6 space-y-4">
          {shown.map((candidate) => {
            const reaction = verdictOf(candidate.id);
            return (
              <CandidateCard key={candidate.id} candidate={candidate}>
                <div className="mt-5 flex flex-wrap gap-2">
                  {(["warmer", "colder", "no"] as const).map((verdict) => (
                    <button
                      key={verdict}
                      type="button"
                      onClick={() => setVerdict(candidate.id, verdict, reaction?.note)}
                      aria-pressed={reaction?.verdict === verdict}
                      className={`rounded-full border px-4 py-2 text-sm transition ${
                        reaction?.verdict === verdict
                          ? "border-[var(--color-lime-glow)] text-[var(--color-paper)]"
                          : "border-edge text-[var(--color-paper-dim)] hover:border-edge-hover"
                      }`}
                    >
                      {t(verdict)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onChoose(candidate)}
                    className="rounded-full border border-edge px-4 py-2 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
                  >
                    {tc("choose")}
                  </button>
                </div>

                {reaction && (
                  <label className="mt-3 block text-sm text-[var(--color-paper-faint)]">
                    {t("note")}
                    <input
                      type="text"
                      value={reaction.note ?? ""}
                      maxLength={600}
                      placeholder={t("notePlaceholder")}
                      onChange={(event) =>
                        setVerdict(candidate.id, reaction.verdict, event.target.value)
                      }
                      className="mt-1 w-full rounded-xl border border-edge bg-transparent px-3 py-2 text-base text-[var(--color-paper)]"
                    />
                  </label>
                )}
              </CandidateCard>
            );
          })}

          {value.reactions.length > 0 && !done && (
            <button
              type="button"
              onClick={() => {
                setDone(true);
                onSubmit();
              }}
              className="btn-primary rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              {t("submit")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
