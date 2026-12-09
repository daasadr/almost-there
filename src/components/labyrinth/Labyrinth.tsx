"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { deriveMode } from "@/content/labyrinth/discriminator";
import { STATIONS, type ModeId, type StationId } from "@/content/labyrinth/stations";
import type { LabyrinthContent } from "@/lib/labyrinth/content";
import {
  clearBrowserWalk,
  hasAnything,
  readBrowserWalkRaw,
  subscribeBrowserWalk,
  walkToAdopt,
  writeBrowserWalk,
} from "@/lib/labyrinth/storage";
import {
  answer,
  back,
  backToCrossroads,
  canGoBack,
  clearAnswer,
  currentStation,
  emptyWalk,
  leaveWith,
  modeOf,
  next,
  parseWalk,
  skip,
  stepOf,
  type Candidate,
  type Walk,
} from "@/lib/labyrinth/walk";
import { MAX_GOAL_DETAIL, MAX_GOAL_TITLE, MIN_GOAL_TITLE } from "@/lib/demo-validation";
import { Candidates, Refine, SharpQuestion } from "./ModelStations";
import { Cards, Crossroads, Envy, GoodDay, Graveyard, Hours, Unsure } from "./Stations";
import { Centre, Summary } from "./Centre";

/**
 * Průchod labyrintem.
 *
 * Jedna komponenta drží stav a podle zastavení vykreslí, co má —
 * žádná stránka na zastavení. Cesta je data (viz
 * `content/labyrinth/stations.ts`) a tohle je jediné místo, které je
 * umí přečíst; rozsypat ji do deseti adres by znamenalo deset míst,
 * kde se dá pořadí rozbít.
 *
 * Ukládá se po každé změně: do prohlížeče vždycky, na server jen
 * přihlášenému. Nepřihlášenému se na serveru nezakládá nic, takže je
 * prohlížeč jediné místo, kde jeho odpovědi jsou — a proto se při
 * volání modelu posílá celý průchod s sebou.
 */

type Phase = "intro" | "walking";

export function Labyrinth({
  content,
  locale,
  signedIn,
  accountWalk,
  accountWalkId,
}: {
  content: LabyrinthContent;
  locale: string;
  signedIn: boolean;
  /** Rozdělaný průchod z účtu, pokud nějaký je. */
  accountWalk: Walk | null;
  accountWalkId: string | null;
}) {
  const t = useTranslations("labyrinth");
  const format = useFormatter();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("intro");
  const [edited, setEdited] = useState<Walk | null>(null);
  const [walkId, setWalkId] = useState<string | null>(accountWalkId);
  const [unsure, setUnsure] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitAt, setLimitAt] = useState<string | null>(null);
  const [exiting, setExiting] = useState(false);

  /*
   * Průchod z prohlížeče vyhrává nad tím z účtu.
   *
   * Nejčastější cesta celým labyrintem: projít ho nepřihlášený, vybrat
   * cíl a teprve kvůli plánu se zaregistrovat. Kdyby se v tu chvíli
   * zahodilo, co člověk před chvílí napsal, přišel by o práci přesně
   * ve chvíli, kdy se rozhodl zůstat.
   *
   * Čte se přes `useSyncExternalStore`, ne v efektu: na serveru vyjde
   * `null`, takže se nejdřív vykreslí průchod z účtu a ten z prohlížeče
   * přijde hned po hydrataci. Efekt by na to musel sáhnout `setState`
   * a rozběhnout druhé vykreslení kvůli něčemu, co se dá přečíst rovnou.
   */
  const browserRaw = useSyncExternalStore(
    subscribeBrowserWalk,
    readBrowserWalkRaw,
    () => null,
  );

  const adopted = useMemo(
    () =>
      walkToAdopt({
        browser: browserRaw === null ? null : parseWalk(browserRaw),
        account: accountWalk,
      }).walk,
    [browserRaw, accountWalk],
  );

  /** Rozepsaný průchod, dokud se do něj nesáhlo; pak ten upravený. */
  const walk = edited ?? adopted;
  const resumable = hasAnything(walk);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Uloží průchod. Do prohlížeče hned, na server se zpožděním. */
  const persist = useCallback(
    (next: Walk) => {
      writeBrowserWalk(next);
      if (!signedIn) return;

      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void fetch("/api/labyrinth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ walkId: walkId ?? undefined, walk: next }),
        })
          .then((response) => response.json())
          .then((data) => {
            if (data?.walkId) setWalkId(data.walkId);
          })
          .catch(() => {
            // Uložení na server je pohodlí, ne podmínka. V prohlížeči
            // průchod je a odtud se při příštím načtení vezme.
          });
      }, 800);
    },
    [signedIn, walkId],
  );

  const update = useCallback(
    (next: Walk) => {
      setEdited(next);
      persist(next);
    },
    [persist],
  );

  const station = currentStation(walk);
  const step = stepOf(walk, station);

  // Nové zastavení začíná nahoře. Bez toho by se po „Dál“ z dlouhého
  // zastavení na telefonu objevil konec toho dalšího.
  const top = useRef<HTMLDivElement>(null);
  const shownStation = useRef(station);
  useEffect(() => {
    if (shownStation.current === station) return;
    shownStation.current = station;
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [station]);

  // Totéž po „Už to vím“: formulář nastoupí místo zastavení, takže
  // se má ukázat od začátku, ne od místa, kam člověk zrovna doscrolloval.
  useEffect(() => {
    if (exiting) top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [exiting]);

  /*
   * Rozdělení hodin se nedá odeslat, dokud součet nesedí.
   *
   * Nedostatek je celý smysl toho zastavení: kdyby se dalo přejít
   * s polovinou rozdaných hodin, zůstalo by u „všeho trochu“ a pořadí
   * by z toho nevyšlo. Kdo se slideru ani nedotkl, zastavení prostě
   * přeskakuje — to je něco jiného než nedodělat ho.
   */
  const hoursUsed = (walk.answers.hours?.split ?? []).reduce(
    (sum, item) => sum + item.hours,
    0,
  );
  const blocked =
    station === "hours" && hoursUsed > 0 && hoursUsed !== content.totalHours;

  /** Zavolá model pro zastavení, které ho potřebuje. */
  const callModel = useCallback(
    async (stage: "question" | "candidates" | "refine", current: Walk) => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/labyrinth/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stage,
            walkId: walkId ?? undefined,
            walk: current,
            locale,
          }),
        });

        const data = await response.json().catch(() => null);

        if (!response.ok || !data?.ok) {
          if (data?.error === "limitReached") setLimitAt(data.resetAt ?? "");
          else setError(data?.error === "needsSomething" ? "needsSomething" : "generic");
          return null;
        }

        if (data.walkId) setWalkId(data.walkId);
        return data as { question?: string; candidates?: Candidate[] };
      } catch {
        setError("generic");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [locale, walkId],
  );

  // Zastavení s modelem si o svůj obsah řekne samo, jakmile se na něj
  // dojde — a jen jednou. Opakované volání by stálo peníze za totéž.
  const asked = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (phase !== "walking" || limitAt !== null) return;
    if (station === "question" && !walk.answers.question && !asked.current.has("question")) {
      asked.current.add("question");
      void callModel("question", walk).then((data) => {
        if (data?.question) {
          update(answer(walk, "question", { question: data.question, answer: "" }));
        }
      });
    }
    if (
      station === "candidates" &&
      !walk.answers.candidates &&
      !asked.current.has("candidates")
    ) {
      asked.current.add("candidates");
      void callModel("candidates", walk).then((data) => {
        if (data?.candidates) {
          update(answer(walk, "candidates", { offered: data.candidates }));
        }
      });
    }
  }, [phase, station, walk, limitAt, callModel, update]);

  const go = (next: Walk) => update(next);

  /**
   * Odchod s cílem.
   *
   * Bez účtu se plánovat nedá, ale průchod se nesmí ztratit — zůstane
   * v prohlížeči a po registraci se sem člověk vrátí, labyrint si ho
   * převezme a tlačítko „naplánovat" čeká na úvodní obrazovce.
   *
   * Přihlášenému se průchod nejdřív uloží a teprve pak se jde dál:
   * formulář si ho na serveru najde podle `id`, takže text cíle nemusí
   * cestovat adresou a skončit v historii prohlížeče a v logu.
   */
  const chooseGoal = async (chosen: {
    title: string;
    weeks?: number;
    candidateId?: string;
    detail?: string;
  }) => {
    const next = leaveWith(walk, {
      title: chosen.title,
      source: chosen.candidateId ? "candidate" : "own",
      weeks: chosen.weeks,
      detail: chosen.detail || undefined,
    });
    setEdited(next);
    writeBrowserWalk(next);

    /*
     * Zpožděné uložení se tu ruší a průchod se uloží jen jednou, hned.
     * Dřív běželo obojí: výslovné uložení vrátilo `id`, formulář se
     * otevřel, a o chvíli později doběhlo zpožděné uložení ještě bez
     * `id` a založilo druhý záznam. Formulář pak hledal jiný průchod,
     * než ze kterého člověk odešel, a otevřel se prázdný.
     */
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }

    if (!signedIn) {
      router.push(
        `/${locale}/register?next=${encodeURIComponent(`/${locale}/labyrinth`)}`,
      );
      return;
    }

    const saved = await fetch("/api/labyrinth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walkId: walkId ?? undefined, walk: next }),
    })
      .then((response) => response.json())
      .catch(() => null);

    const id = saved?.walkId ?? walkId;
    if (!id) {
      setError("generic");
      return;
    }

    setWalkId(id);
    router.push(`/${locale}/app/goals/new?labyrinth=${id}`);
  };

  if (phase === "intro") {
    return (
      <div>
        {/* Nadpis říká, co tu člověk udělá; „Labyrint" je jen jméno
            cesty. Obráceně by první, co uvidí, bylo slovo, které mu
            samo o sobě nic neřekne. */}
        <h1 className="display type-section">{t("intro.title")}</h1>
        <p className="display text-gradient mt-2 text-2xl">{t("intro.subtitle")}</p>
        <p className="type-lead measure mt-6 text-[var(--color-paper-dim)]">
          {t("intro.lead")}
        </p>
        <p className="measure mt-4 text-base leading-relaxed text-[var(--color-paper-dim)]">
          {t("intro.note")}
        </p>
        <p className="mt-4 text-sm text-[var(--color-paper-faint)]">{t("intro.time")}</p>

        {/* Kdo odešel s cílem a vrátil se (typicky po registraci), má
            mít to tlačítko hned nahoře. Projít labyrint znovu kvůli
            tomu, aby se dostal k témuž cíli, je výsměch. */}
        {walk.chosen && signedIn && (
          <div className="mt-8 rounded-2xl border border-edge bg-surface p-5">
            <p className="display text-lg">{walk.chosen.title}</p>
            <button
              type="button"
              onClick={() =>
                void chooseGoal({
                  title: walk.chosen!.title,
                  weeks: walk.chosen!.weeks,
                  detail: walk.chosen!.detail,
                  candidateId: walk.chosen!.source === "candidate" ? "x" : undefined,
                })
              }
              className="btn-primary mt-4 rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              {t("exit.submit")}
            </button>
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setPhase("walking")}
            className="btn-primary rounded-full px-6 py-3 text-sm font-semibold"
          >
            {resumable ? t("intro.resume") : t("intro.start")}
          </button>

          {resumable && (
            <button
              type="button"
              onClick={() => {
                clearBrowserWalk();
                setEdited(emptyWalk());
                asked.current.clear();
                setPhase("walking");
              }}
              className="rounded-full border border-edge px-6 py-3 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
            >
              {t("intro.restart")}
            </button>
          )}
        </div>

        <p className="mt-8 max-w-prose text-sm leading-relaxed text-[var(--color-paper-faint)]">
          {t("privacy.note")}
        </p>

        {/* Smazat jde jen to, co leží na serveru. Co je v prohlížeči,
            smaže „začít znovu“ — a hlavně to tam nikdo jiný nemá. */}
        {signedIn && walkId && (
          <button
            type="button"
            onClick={() => {
              void fetch(`/api/labyrinth?walkId=${walkId}`, { method: "DELETE" });
              clearBrowserWalk();
              setEdited(emptyWalk());
              setWalkId(null);
              asked.current.clear();
            }}
            className="mt-3 text-sm text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-paper-dim)] hover:underline"
          >
            {t("privacy.delete")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div ref={top} className="scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-sm text-[var(--color-paper-faint)]">
          {t("nav.step", { index: step.index, total: step.total })}
        </p>
        {modeOf(walk) && station !== "crossroads" && station !== "centre" && (
          <button
            type="button"
            onClick={() => go(backToCrossroads(walk))}
            className="text-sm text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-paper-dim)] hover:underline"
          >
            {t("crossroads.change")}
          </button>
        )}
        {station !== "centre" && !exiting && (
          <button
            type="button"
            onClick={() => setExiting(true)}
            className="text-sm text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
          >
            {t("nav.exit")}
          </button>
        )}
      </div>

      {limitAt !== null && station !== "centre" && (
        <section className="mt-5 rounded-2xl border border-edge bg-surface p-5">
          <p className="text-base font-medium text-[var(--color-paper)]">
            {t("limit.title")}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-paper-dim)]">
            {t("limit.body")}
          </p>
          {limitAt && (
            <p className="mt-2 text-sm text-[var(--color-paper-faint)]">
              {t("limit.resets", {
                date: format.dateTime(new Date(limitAt), { dateStyle: "long" }),
              })}
            </p>
          )}
          <button
            type="button"
            onClick={() => go(skip(walk, station))}
            className="mt-4 rounded-full border border-edge px-5 py-2.5 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
          >
            {t("limit.continueWithout")}
          </button>
        </section>
      )}

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm text-[var(--color-danger)]"
        >
          {t(`errors.${error}`)}
        </p>
      )}

      {/*
        Odchod s cílem zabírá místo zastavení, ne místo pod ním.

        Dřív se formulář přidal až pod celé zastavení a spodní tlačítka.
        Tlačítko „Už to vím“ je ale nahoře, takže po kliknutí se na
        obrazovce nic nezměnilo — formulář byl o kus dolů mimo dohled
        a vypadalo to, že tlačítko nefunguje.
      */}
      {exiting ? (
        <ExitWithGoal
          onCancel={() => setExiting(false)}
          onSubmit={(title, weeks, detail) => void chooseGoal({ title, weeks, detail })}
        />
      ) : (
      <>
      <div className="mt-6">
        <Station
          station={station}
          walk={walk}
          content={content}
          loading={loading}
          unsure={unsure}
          onUnsure={setUnsure}
          onChange={go}
          onChoose={(candidate) =>
            void chooseGoal({
              title: candidate.title,
              weeks: candidate.weeks,
              candidateId: candidate.id,
            })
          }
          onRetry={(stage) => {
            asked.current.delete(stage);
            void callModel(stage, walk).then((data) => {
              if (stage === "question" && data?.question) {
                go(answer(walk, "question", { question: data.question, answer: "" }));
              }
              if (data?.candidates) {
                go(
                  stage === "refine"
                    ? answer(walk, "refine", {
                        ...(walk.answers.refine ?? { reactions: [] }),
                        offered: data.candidates,
                      })
                    : answer(walk, "candidates", { offered: data.candidates }),
                );
              }
            });
          }}
          onRestart={() => {
            clearBrowserWalk();
            setEdited(emptyWalk());
            asked.current.clear();
          }}
        />
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-edge-faint pt-5">
        {canGoBack(walk) && (
          <button
            type="button"
            onClick={() => go(back(walk))}
            className="rounded-full border border-edge px-5 py-2.5 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
          >
            ← {t("nav.back")}
          </button>
        )}
        {station !== "centre" && (
          <button
            type="button"
            disabled={blocked || (station === "crossroads" && !modeOf(walk))}
            onClick={() => go(next(walk, station))}
            className={`rounded-full px-5 py-2.5 text-sm transition disabled:opacity-40 ${
              walk.answers[station] !== undefined
                ? "btn-primary font-semibold"
                : "border border-edge text-[var(--color-paper-dim)] hover:border-edge-hover"
            }`}
          >
            {station === "hours" && hoursUsed > 0
              ? t("hours.done")
              : walk.answers[station] === undefined && STATIONS[station].skippable
                ? t("nav.skip")
                : t("nav.next")}{" "}
            →
          </button>
        )}
      </div>
      </>
      )}
    </div>
  );
}

/** Vykreslí zastavení, na kterém se zrovna stojí. */
function Station({
  station,
  walk,
  content,
  loading,
  unsure,
  onUnsure,
  onChange,
  onChoose,
  onRetry,
  onRestart,
}: {
  station: StationId;
  walk: Walk;
  content: LabyrinthContent;
  loading: boolean;
  unsure: boolean;
  onUnsure: (value: boolean) => void;
  onChange: (walk: Walk) => void;
  onChoose: (candidate: Candidate) => void;
  onRetry: (stage: "question" | "candidates" | "refine") => void;
  onRestart: () => void;
}) {
  const mode = modeOf(walk);

  switch (station) {
    case "crossroads":
      return unsure ? (
        <Unsure
          pairs={content.pairs}
          modes={content.modes}
          onDerived={(choices) => deriveMode(choices)}
          onAccept={(picked: ModeId) => {
            onUnsure(false);
            onChange(next(answer(walk, "crossroads", { mode: picked }), "crossroads"));
          }}
          onPickSelf={() => onUnsure(false)}
        />
      ) : (
        <Crossroads
          modes={content.modes}
          chosen={mode}
          // Rozcestí je jedna volba, takže vybráním se rovnou jde dál.
          onPick={(picked: ModeId) =>
            onChange(next(answer(walk, "crossroads", { mode: picked }), "crossroads"))
          }
          onUnsure={() => onUnsure(true)}
        />
      );

    case "cards":
      return (
        <Cards
          cards={content.cards.filter((card) => !mode || card.modes.includes(mode))}
          value={walk.answers.cards ?? { liked: [], rejected: [] }}
          onChange={(value) => onChange(answer(walk, "cards", value))}
        />
      );

    case "graveyard":
      return (
        <Graveyard
          value={walk.answers.graveyard ?? { items: [] }}
          onChange={(value) => onChange(answer(walk, "graveyard", value))}
        />
      );

    case "envy":
      return (
        <Envy
          value={walk.answers.envy ?? { what: "" }}
          onChange={(value) =>
            onChange(
              value.what.trim() ? answer(walk, "envy", value) : clearAnswer(walk, "envy"),
            )
          }
        />
      );

    case "hours":
      return (
        <Hours
          areas={content.areas}
          total={content.totalHours}
          value={walk.answers.hours ?? { split: [] }}
          onChange={(value) => onChange(answer(walk, "hours", value))}
        />
      );

    case "good-day":
      return (
        <GoodDay
          value={walk.answers["good-day"] ?? { text: "" }}
          onChange={(value) =>
            onChange(
              value.text.trim()
                ? answer(walk, "good-day", value)
                : clearAnswer(walk, "good-day"),
            )
          }
        />
      );

    case "question":
      return (
        <SharpQuestion
          value={walk.answers.question}
          loading={loading}
          onChange={(value) => onChange(answer(walk, "question", value))}
          onRetry={() => onRetry("question")}
        />
      );

    case "candidates":
      return (
        <Candidates
          candidates={walk.answers.candidates?.offered ?? []}
          loading={loading}
          onChoose={onChoose}
          onNone={() => onChange(skip(walk, "candidates"))}
          onRetry={() => onRetry("candidates")}
        />
      );

    case "refine":
      return (
        <Refine
          offered={walk.answers.candidates?.offered ?? []}
          value={walk.answers.refine ?? { reactions: [] }}
          loading={loading}
          onChange={(value) => onChange(answer(walk, "refine", value))}
          onSubmit={() => onRetry("refine")}
          onChoose={onChoose}
        />
      );

    case "centre":
      return <Centre walk={walk} content={content} onRestart={onRestart} />;
  }
}

/**
 * Odchod s vlastním cílem.
 *
 * Dá se odkudkoliv a kdykoliv — i z prvního zastavení. Celý labyrint
 * existuje proto, aby člověka něco napadlo, a když ho to napadne hned,
 * nemá důvod chodit dál.
 */
function ExitWithGoal({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (title: string, weeks: number, detail: string) => void;
}) {
  const t = useTranslations("labyrinth.exit");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [weeks, setWeeks] = useState(12);
  const valid = title.trim().length >= MIN_GOAL_TITLE;

  return (
    <div className="mt-6 rounded-2xl border border-edge bg-surface p-5 sm:p-6">
      <h2 className="display text-2xl">{t("title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      {/* Délka názvu je stejná jako ve formuláři cíle. Kdyby tu šlo napsat
          víc, cíl by se ve formuláři nedal založit a člověk by nevěděl proč. */}
      <label className="mt-4 block text-sm text-[var(--color-paper-faint)]">
        {t("titleLabel")}
        <input
          type="text"
          value={title}
          autoFocus
          maxLength={MAX_GOAL_TITLE}
          placeholder={t("placeholder")}
          onChange={(event) => setTitle(event.target.value)}
          className="mt-1 w-full rounded-xl border border-edge bg-transparent px-3 py-2 text-base text-[var(--color-paper)]"
        />
        <span className="mt-1 block text-right text-xs tabular-nums">
          {title.length}/{MAX_GOAL_TITLE}
        </span>
      </label>

      <label className="mt-2 block text-sm text-[var(--color-paper-faint)]">
        {t("detailLabel")}
        <textarea
          value={detail}
          rows={3}
          maxLength={MAX_GOAL_DETAIL}
          placeholder={t("detailPlaceholder")}
          onChange={(event) => setDetail(event.target.value)}
          className="mt-1 w-full rounded-xl border border-edge bg-transparent px-3 py-2 text-base leading-relaxed text-[var(--color-paper)]"
        />
      </label>

      <label className="mt-4 block text-sm text-[var(--color-paper-faint)]">
        {t("weeks")}
        <span className="ml-2 text-[var(--color-paper-dim)]">
          {t("weeksUnit", { weeks })}
        </span>
        <input
          type="range"
          min={6}
          max={104}
          step={1}
          value={weeks}
          onChange={(event) => setWeeks(Number(event.target.value))}
          className="mt-2 w-full accent-[var(--color-lime-glow)]"
        />
      </label>

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!valid}
          onClick={() => onSubmit(title.trim(), weeks, detail.trim())}
          className="btn-primary rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          {t("submit")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-edge px-5 py-2.5 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
        >
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}

export { Summary };
