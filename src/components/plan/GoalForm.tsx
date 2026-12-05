"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { GenerationProgress } from "@/components/demo/GenerationProgress";
import { planErrorKey } from "@/lib/plan/errors";
import { useSession } from "next-auth/react";
import {
  clearGoalDraft,
  draftToRestore,
  loadGoalDraft,
  saveGoalDraft,
} from "@/lib/goal-draft";
import { goalColors, goalHex, type GoalColor } from "@/lib/plan/colors";
import Link from "next/link";
import {
  defaultTargetDate,
  maxTargetDate,
  minTargetDate,
  validateGoalTitle,
  validateTargetDate,
  MAX_GOAL_DETAIL,
  MAX_GOAL_TITLE,
} from "@/lib/demo-validation";

/**
 * Založení cíle. Validace je stejná jako v demu a běží i na serveru —
 * tady jen proto, aby uživatel nečekal na kolečko kvůli prázdnému poli.
 */
const importanceLevels = [1, 2, 3, 4, 5] as const;

/*
 * Zadání cíle je dlouhé a člověk kvůli němu často odskočí — do nastavení
 * pro denní kapacitu, do kalendáře pro termín, nebo na mobilu úplně jinam.
 * Když se pak vrátí a najde prázdný formulář, podruhé už ho vyplňovat
 * nebude. Rozepsané se proto průběžně ukládá.
 *
 * Kam a s jakými pojistkami řeší lib/goal-draft.ts.
 */

export function GoalForm({
  /**
   * Barvy, které už mají běžící cíle, a názvy těch cílů.
   *
   * Nezakazují se — když někdo chce dva zelené cíle, je to jeho věc.
   * Ale u pěti souběžných cílů si nikdo nepamatuje, která barva je
   * volná, a náhodná shoda pak maří to jediné, k čemu barvy jsou:
   * poznat v denním seznamu na první pohled, co ke komu patří.
   */
  usedColors = {},
  planning,
  prefill,
  template,
  replaces,
  hasProfile = false,
}: {
  /**
   * Šablona, ze které se cíl zakládá.
   *
   * Místo jednoho prázdného „odkud začínáš?" se ptá na tři věci, které
   * u téhle konkrétní věci rozhodují. Tím to přestává být vyplňování
   * a začíná to být rozhovor, na jehož konci model ví to, co nemohl
   * uhodnout.
   *
   * `id` jde na server. Tam se podle něj dohledá odborný pokyn, který
   * uživatel nikdy nevidí — to je ta část šablony, která doopravdy
   * mění plán.
   */
  template?: {
    id: string;
    questions: { id: string; label: string; hint?: string }[];
  };
  /**
   * Co má být ve formuláři předvyplněné.
   *
   * Zatím z navazujícího cíle, brzy ze šablon — obojí je totéž: založení
   * cíle, které nezačíná prázdnou stránkou. Hodnoty jdou normálně měnit,
   * jsou to návrhy, ne zadání.
   *
   * Rozepsaný koncept má přednost. Kdo si tu něco nechal rozepsané
   * a vrátí se, nemá o to přijít jen proto, že přišel přes odkaz
   * s předvyplněním.
   */
  prefill?: {
    title?: string;
    description?: string;
    startingPoint?: string;
    /** ISO datum. Vyplňuje se při plánování cíle znovu. */
    targetDate?: string;
    importance?: number;
    color?: string;
    /** Na který dotažený cíl tenhle navazuje. */
    continuesFromId?: string;
    /** Průchod labyrintem, ze kterého cíl přišel. */
    labyrinthId?: string;
  };
  /**
   * Cíl, který se tímhle plánuje znovu.
   *
   * Nabídne se smazat ho, až nový plán vznikne — a předzaškrtnuté je to
   * jen u cíle, na kterém nic není odškrtnuté. Jakmile na něm nějaká
   * historie je, musí si smazání člověk odkliknout sám; ztratit odškrtané
   * dny omylem je horší než mít v seznamu cíl navíc.
   */
  replaces?: { id: string; title: string; done: number };
  /**
   * Předvolby, ze kterých se plán staví. Nastavují se jinde, ale musí
   * být vidět tady — jsou to nejsilnější vstupy do výsledku a uživatel
   * o nich jinak neví.
   */
  planning: {
    dailyCapacityMinutes: number;
    restFrequency: string;
    reflectionMinutesDay: number;
  };
  /** Barva → název cíle, který ji už používá. */
  usedColors?: Record<string, string>;
  /** Má uživatel vyplněný profil „O mně"? Jinak není co zaškrtnout. */
  hasProfile?: boolean;
}) {
  const t = useTranslations("plan.form");
  const tError = useTranslations("plan.errors");
  const tSettings = useTranslations("plan.settings");
  const router = useRouter();
  const locale = useLocale();
  const tLabyrinth = useTranslations("labyrinth.prompt");

  // Ke konceptu se připisuje, komu patří — na sdíleném zařízení se cizí
  // rozepsaný cíl ukázat nesmí. Viz lib/goal-draft.ts.
  const { data: session } = useSession();
  const userId = session?.user?.id;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startingPoint, setStartingPoint] = useState("");
  /** Odpovědi na otázky šablony, podle `id` otázky. */
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [targetDate, setTargetDate] = useState(defaultTargetDate());
  const [importance, setImportance] = useState(3);
  /*
   * Použít profil „O mně"? Vždycky začíná nezaškrtnuté a do konceptu se
   * neukládá: jde o osobní údaje a k modelu mají odejít jen tam, kde si
   * to člověk u tohohle cíle výslovně řekl. Obnovený koncept by volbu
   * z minula tiše přenesl.
   */
  const [useProfile, setUseProfile] = useState(false);
  const [color, setColor] = useState<GoalColor>("lime");
  /**
   * Obrázky vybrané ještě před založením cíle.
   *
   * Nahrát je dřív nejde — patří k cíli a ten zatím neexistuje. Drží se
   * proto v paměti prohlížeče a odešlou se hned, jak cíl vznikne.
   * Uživatel je hledá tady, protože sem patří celé zadání; že je server
   * potřebuje až o krok později, není jeho starost.
   */
  const [images, setImages] = useState<File[]>([]);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Otevřená otázka „hotovo?“ před samotným založením. */
  const [confirming, setConfirming] = useState(false);
  /** Smazat původní cíl, až se ten nový povede? */
  const [dropPrevious, setDropPrevious] = useState(replaces?.done === 0);

  /**
   * Odpovědi na otázky šablony jako jeden výchozí bod.
   *
   * Otázka zůstává u odpovědi. Samotné „tři roky" modelu nic neřekne,
   * kdežto „Jak dlouho už kreslíš? tři roky" je věta, ze které se dá
   * plánovat — a je to levnější než posílat odpovědi zvlášť a skládat
   * je až v promptu.
   *
   * Strop je ten, který unese server. Useknout to tady je lepší než
   * nechat vzniknout požadavek, který se odmítne až po odeslání.
   */
  const composedStart = (): string => {
    if (!template) return startingPoint.trim();

    return template.questions
      .map((question) => {
        const answer = answers[question.id]?.trim();
        return answer ? `${question.label} ${answer}` : null;
      })
      .filter((line): line is string => line !== null)
      .join("\n")
      .slice(0, 1000);
  };

  // Dokud se rozdělaný cíl nenačte, nesmí se nic ukládat — jinak by
  // prázdný formulář při prvním vykreslení přepsal to, co se má obnovit.
  const restored = useRef(false);

  useEffect(() => {
    // Bez známého uživatele se koncept nenačítá ani neukládá — nešlo by
    // ověřit, komu patří.
    if (!userId) return;

    // Cíl z labyrintu přebíjí starší koncept, viz `draftToRestore`.
    const draft = draftToRestore(loadGoalDraft(userId), prefill?.labyrinthId);

    if (!draft && prefill) {
      if (prefill.title) setTitle(prefill.title);
      if (prefill.description) setDescription(prefill.description);
      if (prefill.startingPoint) setStartingPoint(prefill.startingPoint);
      // Termín, důležitost a barva jen při plánování znovu — tam se
      // hledá obvykle právě ta jedna věc, která byla špatně.
      if (prefill.targetDate) setTargetDate(prefill.targetDate);
      if (prefill.importance) setImportance(prefill.importance);
      if (prefill.color) setColor(prefill.color as GoalColor);
    }

    /*
     * Koncept ze šablony se vrací do šablony.
     *
     * Otázky přicházejí ze serveru podle `?template=…` v adrese, takže
     * při návratu na holý „nový cíl" by se vykreslil obyčejný formulář
     * a odpovědi by zůstaly v konceptu bez míst, kam je vypsat.
     * Doplníme tedy adresu a stránka se vykreslí znovu i s otázkami.
     *
     * Jen když se liší — jinak by `replace` běžel pořád dokola.
     */
    if (draft?.templateId && draft.templateId !== template?.id) {
      router.replace(`?template=${encodeURIComponent(draft.templateId)}`);
      return;
    }

    if (draft) {
      if (typeof draft.title === "string") setTitle(draft.title);
      if (typeof draft.description === "string") setDescription(draft.description);
      if (typeof draft.startingPoint === "string") setStartingPoint(draft.startingPoint);
      if (draft.answers && typeof draft.answers === "object") {
        setAnswers(draft.answers as Record<string, string>);
      }
      if (typeof draft.targetDate === "string") setTargetDate(draft.targetDate);
      if (typeof draft.importance === "number") setImportance(draft.importance);
      if (typeof draft.color === "string") setColor(draft.color as GoalColor);
    }
    restored.current = true;
  }, [userId, prefill, template?.id, router]);

  /**
   * Rozepsané zadání se drží v `localStorage`, ne v `sessionStorage`.
   *
   * Na mobilu je to zásadní rozdíl. Android aplikaci odloženou na pozadí
   * běžně zruší, aby uvolnil paměť, a po návratu ji spustí znovu —
   * `sessionStorage` je v tu chvíli prázdné a s ním i všechno, co měl
   * člověk napsané. Kdo odskočil na zprávu a vrátil se, našel prázdný
   * formulář.
   *
   * `localStorage` restart přežije. Zadání se drží, dokud se cíl nezaloží
   * nebo dokud ho uživatel sám nezahodí.
   */
  useEffect(() => {
    if (!restored.current || !userId) return;
    saveGoalDraft(userId, {
      title,
      description,
      startingPoint,
      answers,
      templateId: template?.id,
      labyrinthId: prefill?.labyrinthId,
      targetDate,
      importance,
      color,
    });
  }, [
    prefill?.labyrinthId,
    userId,
    title,
    description,
    startingPoint,
    answers,
    template?.id,
    targetDate,
    importance,
    color,
  ]);

  /**
   * Enter v jednořádkovém poli nesmí odeslat formulář.
   *
   * Prohlížeč to dělá sám, když má formulář jediné odesílací tlačítko.
   * U tohohle formuláře to bylo špatně: člověk psal název cíle, chtěl
   * odřádkovat — nebo trefil klávesu omylem — a cíl se rovnou založil
   * i s rozepsaným zbytkem. Založení stojí čas i peníze za rozfázování
   * a vrátit se nedá.
   *
   * V textových polích Enter zůstává, tam odřádkovat opravdu chce.
   * Tlačítka si Enter obsluhují sama.
   */
  const guardEnter = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== "Enter") return;
    const tag = (event.target as HTMLElement).tagName;
    if (tag === "TEXTAREA" || tag === "BUTTON" || tag === "A") return;
    event.preventDefault();
  };

  /** Zahodí rozepsané zadání i to, co je uložené. */
  const discard = () => {
    if (!window.confirm(t("discardConfirm"))) return;
    clearGoalDraft();
    router.push(`/${locale}/app/goals`);
  };

  /**
   * Odeslání formuláře cíl ještě nezakládá — jen se zeptá.
   *
   * Rozfázování je nevratné a chvíli trvá, takže poslední krok má být
   * vědomý. Zkontroluje se, co jde zkontrolovat hned, a teprve pak se
   * ukáže otázka; chybu ve formuláři nemá smysl schovávat za dialog.
   */
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;

    const titleError = validateGoalTitle(title);
    if (titleError) return setError(titleError);

    const dateError = validateTargetDate(targetDate);
    if (dateError) return setError(dateError);

    setError(null);
    setConfirming(true);
  };

  const create = async () => {
    if (pending) return;

    setConfirming(false);
    setPending(true);

    try {
      const response = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          continuesFromId: prefill?.continuesFromId,
          replacesId: dropPrevious ? replaces?.id : undefined,
          title: title.trim(),
          description: description.trim() || undefined,
          templateId: template?.id,
          startingPoint: composedStart() || undefined,
          targetDate,
          importance,
          color,
          useProfile: hasProfile && useProfile,
          // Plán bude v jazyce, ve kterém uživatel aplikaci právě používá.
          locale,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        setError(planErrorKey(data.error));
        setPending(false);
        return;
      }

      /**
       * Obrázky až teď, když je cíl na světě a má id.
       *
       * Postupně, ne najednou: každý se na serveru překóduje a paralelní
       * nahrání pěti fotek z telefonu by zbytečně zatížilo malý server.
       *
       * Selhání se schválně neřeší chybou. Cíl je založený, plán se
       * rozjíždí — shodit celé zakládání kvůli obrázku by bylo horší než
       * ten obrázek postrádat. Přidat se dá kdykoliv na detailu cíle.
       */
      for (const file of images) {
        const upload = new FormData();
        upload.append("file", file);
        try {
          await fetch(`/api/goals/${data.goalId}/images`, {
            method: "POST",
            body: upload,
          });
        } catch {
          // Viz komentář výš.
        }
      }

      // Cíl je založený, rozdělané zadání už není k čemu. Přes pojistku:
      // kdyby tu úložiště vyhodilo výjimku, spadlo by to do `catch` níž
      // a uživatel by viděl chybu u cíle, který se právě povedlo založit.
      clearGoalDraft();

      // Na detail cíle, kde se dopočítá zbytek rozfázování.
      router.push(`/${locale}/app/goals/${data.goalId}`);
    } catch {
      setError("generic");
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} onKeyDown={guardEnter} noValidate>
      {/* Krátký štítek do seznamů a do denního checklistu. */}
      <div>
        <label htmlFor="goal-title" className="block text-sm font-medium">
          {t("nameLabel")}
        </label>
        {/*
          Textarea, ne jednořádkový vstup.

          Název smí mít až osmdesát znaků, jenže do jednoho řádku se jich
          vejde míň — a co se nevejde, odjede doprava a není vidět.
          U delšího názvu to vypadá, jako by se text uřízl. Nerozšiřuje
          se o řádek, jen zalomí.

          Odřádkování se zahazuje: je to pořád název, ne odstavec,
          a Enter má formulář odeslat jako dřív.
        */}
        <textarea
          id="goal-title"
          aria-describedby="goal-title-hint"
          value={title}
          onChange={(event) => setTitle(event.target.value.replace(/\n/g, " "))}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          rows={2}
          maxLength={MAX_GOAL_TITLE}
          disabled={pending}
          placeholder={t("namePlaceholder")}
          className="mt-2.5 w-full resize-none rounded-xl border border-edge bg-scrim px-4 py-3 text-base leading-snug text-[var(--color-paper)] placeholder:text-[var(--color-paper-faint)] transition focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60"
        />
        <p
          id="goal-title-hint"
          className="mt-1.5 text-xs text-[var(--color-paper-faint)]"
        >
          {t("nameHint")}
        </p>

        {/*
          Odkaz do labyrintu stojí přesně tady a jen dokud je políčko
          prázdné.

          Tohle je ten okamžik, kdy se lidi zasekávají: kurzor bliká
          v prázdném poli a nic nepřichází. Nabídka o obrazovku dřív
          by se přečetla jako reklama, o obrazovku později už nikoho
          nezastihne. A jakmile se začne psát, zmizí — kdo ví, co chce,
          nemá co hledat.
        */}
        {title.trim().length === 0 && (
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

      {/* Tohle je pole, ze kterého vzniká dobrý plán. Je proto hned za
          názvem a má víc místa než on. */}
      <div className="mt-6">
        <label htmlFor="goal-detail" className="block text-sm font-medium">
          {t("detailLabel")}
        </label>
        <textarea
          id="goal-detail"
          aria-describedby="goal-detail-hint"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={5}
          maxLength={MAX_GOAL_DETAIL}
          disabled={pending}
          placeholder={t("detailPlaceholder")}
          className="mt-2.5 w-full resize-y rounded-xl border border-edge bg-scrim px-4 py-3 text-base leading-relaxed text-[var(--color-paper)] placeholder:text-[var(--color-paper-faint)] transition focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60"
        />
        <p
          id="goal-detail-hint"
          className="mt-1.5 text-xs leading-relaxed text-[var(--color-paper-faint)]"
        >
          {t("detailHint")}
        </p>
      </div>

      {/*
        U šablony se ptáme konkrétně.

        Jedno prázdné „odkud začínáš?" vyplní málokdo a odpověď bývá
        jedno slovo. Tři cílené otázky vyplní skoro každý, protože je
        jasné, co se po něm chce — a odpovědi na ně jsou přesně to, co
        by model jinak musel hádat.
      */}
      {template ? (
        <div className="mt-6 space-y-5">
          {template.questions.map((question) => (
            <div key={question.id}>
              <label
                htmlFor={`tpl-${question.id}`}
                className="block text-sm font-medium"
              >
                {question.label}
              </label>
              <textarea
                id={`tpl-${question.id}`}
                value={answers[question.id] ?? ""}
                onChange={(event) =>
                  setAnswers((current) => ({
                    ...current,
                    [question.id]: event.target.value,
                  }))
                }
                rows={2}
                maxLength={300}
                disabled={pending}
                placeholder={question.hint}
                className="mt-2.5 w-full resize-y rounded-xl border border-edge bg-scrim px-4 py-3 text-base leading-relaxed text-[var(--color-paper)] placeholder:text-[var(--color-paper-faint)] transition focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60"
              />
            </div>
          ))}
        </div>
      ) : (
      /* Výchozí bod je zvlášť schválně. Když byl jen zmínkou v dlouhém
         zástupném textu u podrobností, nikdo ho nevyplnil — a plán pak
         vypadal stejně pro začátečníka i pro pokročilého. */
      <div className="mt-6">
        <label htmlFor="goal-start" className="block text-sm font-medium">
          {t("startLabel")}
        </label>
        <textarea
          id="goal-start"
          aria-describedby="goal-start-hint"
          value={startingPoint}
          onChange={(event) => setStartingPoint(event.target.value)}
          rows={3}
          maxLength={1000}
          disabled={pending}
          placeholder={t("startPlaceholder")}
          className="mt-2.5 w-full resize-y rounded-xl border border-edge bg-scrim px-4 py-3 text-base leading-relaxed text-[var(--color-paper)] placeholder:text-[var(--color-paper-faint)] transition focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60"
        />
        <p
          id="goal-start-hint"
          className="mt-1.5 text-xs leading-relaxed text-[var(--color-paper-faint)]"
        >
          {t("startHint")}
        </p>
      </div>
      )}

      {/*
        Profil „O mně" hned pod tím, co člověk píše o cíli — je to totéž,
        jen napsané jednou provždy. Kdyby stál dole mezi předvolbami,
        přehlédl by se, a celá věc je o tom, aby se nemuselo psát znovu.
      */}
      <div className="mt-6 rounded-xl border border-edge bg-surface p-4">
        {hasProfile ? (
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={useProfile}
              onChange={(event) => setUseProfile(event.target.checked)}
              disabled={pending}
              className="mt-1 size-4 shrink-0 accent-[var(--color-lime-soft)]"
            />
            <span className="text-sm leading-relaxed">
              <span className="font-medium">{t("useProfileLabel")}</span>
              <span className="mt-1 block text-[var(--color-paper-dim)]">
                {t("useProfileHint")}{" "}
                <Link
                  href={`/${locale}/app/profile?from=new-goal`}
                  className="text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
                >
                  {t("useProfileEdit")}
                </Link>
              </span>
            </span>
          </label>
        ) : (
          <p className="text-sm leading-relaxed text-[var(--color-paper-dim)]">
            {t("noProfile")}{" "}
            <Link
              href={`/${locale}/app/profile?from=new-goal`}
              className="font-medium text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
            >
              {t("noProfileLink")}
            </Link>
          </p>
        )}
      </div>

      <div className="mt-6">
        <label htmlFor="goal-date" className="block text-sm font-medium">
          {t("dateLabel")}
        </label>
        <input
          id="goal-date"
          type="date"
          value={targetDate}
          min={minTargetDate()}
          max={maxTargetDate()}
          disabled={pending}
          onChange={(event) => setTargetDate(event.target.value)}
          className="mt-2.5 w-full rounded-xl border border-edge bg-scrim px-4 py-3 text-base text-[var(--color-paper)] transition focus:border-[color-mix(in_oklab,var(--color-lime-glow)_45%,transparent)] disabled:opacity-60 sm:w-auto"
        />
      </div>

      {/* Důležitost řídí, jak velký díl denní kapacity cíl dostane, když
          jich běží víc. Slovní stupnice schválně — číslo od jedné do pěti
          si každý vyloží jinak. */}
      <fieldset className="mt-6">
        <legend className="block text-sm font-medium">
          {t("importanceLabel")}
        </legend>
        <p className="mt-1.5 text-xs text-[var(--color-paper-faint)]">
          {t("importanceHint")}
        </p>

        <div className="mt-3 flex flex-col gap-2">
          {importanceLevels.map((level) => (
            <label
              key={level}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-base transition ${
                importance === level
                  ? "border-[color-mix(in_oklab,var(--color-lime-glow)_50%,transparent)] bg-[color-mix(in_oklab,var(--color-lime-glow)_7%,transparent)]"
                  : "border-edge hover:border-edge-hover"
              }`}
            >
              <input
                type="radio"
                name="importance"
                value={level}
                checked={importance === level}
                disabled={pending}
                onChange={() => setImportance(level)}
                className="h-4 w-4 accent-[var(--color-lime-soft)]"
              />
              <span>{t(`importance.${level}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Barva odliší úkoly tohohle cíle od ostatních v denním seznamu.
          U už rozebraných je vidět, který cíl je má — viz usedColors. */}
      <fieldset className="mt-6">
        <legend className="block text-sm font-medium">{t("colorLabel")}</legend>
        <p className="mt-1.5 text-xs text-[var(--color-paper-faint)]">
          {t("colorHint")}
        </p>

        <div className="mt-3 flex flex-wrap gap-2.5">
          {goalColors.map((option) => (
            <label
              key={option}
              title={
                usedColors[option]
                  ? `${t(`color.${option}`)} — ${t("colorTaken", { goal: usedColors[option] })}`
                  : t(`color.${option}`)
              }
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 transition ${
                color === option
                  ? "border-[var(--color-paper)]"
                  : "border-transparent hover:border-edge-hover"
              }`}
            >
              <input
                type="radio"
                name="color"
                value={option}
                checked={color === option}
                disabled={pending}
                onChange={() => setColor(option)}
                className="sr-only"
              />
              <span className="sr-only">
                {usedColors[option]
                  ? `${t(`color.${option}`)} — ${t("colorTaken", { goal: usedColors[option] })}`
                  : t(`color.${option}`)}
              </span>
              <span
                aria-hidden="true"
                className="relative h-6 w-6 rounded-full"
                style={{ backgroundColor: goalHex(option) }}
              >
                {usedColors[option] && (
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-[var(--color-ink-950)] bg-[var(--color-paper)]" />
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Dřív to byla jedna věta o šedesáti minutách, kterou každý
          přehlédl — a přitom se za ní schovávají tři nejsilnější vstupy
          do plánu. Teď je z toho karta, kde je všechny tři vidět naráz. */}
      <section className="mt-8 rounded-2xl border border-edge p-5">
        <h3 className="text-sm font-medium">{t("planningTitle")}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-paper-faint)]">
          {t("planningHint")}
        </p>

        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-[var(--color-paper-faint)]">
              {t("planningCapacity")}
            </dt>
            <dd className="text-[var(--color-paper)]">
              {t("minutesPerDay", { minutes: planning.dailyCapacityMinutes })}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-[var(--color-paper-faint)]">
              {t("planningRest")}
            </dt>
            <dd className="text-[var(--color-paper)]">
              {tSettings(`rest.${planning.restFrequency}`)}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-[var(--color-paper-faint)]">
              {t("planningReflection")}
            </dt>
            <dd className="text-[var(--color-paper)]">
              {planning.reflectionMinutesDay > 0
                ? t("minutesPerDay", { minutes: planning.reflectionMinutesDay })
                : tSettings("noReflection")}
            </dd>
          </div>
        </dl>

        {/* Rozepsaný cíl se drží v prohlížeči, takže odskok sem o nic
            nepřipraví — a odkaz si nese, odkud se má vrátit. */}
        <Link
          href={`/${locale}/app/settings?from=new-goal`}
          className="mt-4 inline-block rounded-full border border-edge-strong px-4 py-1.5 text-sm font-medium transition hover:border-[color-mix(in_oklab,var(--color-lime-glow)_50%,transparent)]"
        >
          {t("planningChange")}
        </Link>

        <p className="mt-3 text-xs text-[var(--color-paper-faint)]">
          {t("planningKeepsDraft")}
        </p>
      </section>

      {/* Obrázky, které připomínají, proč to člověk dělá. Jeden z nich
          se pak ukazuje u denního seznamu. Spravovat jdou i potom na
          detailu cíle — tam se dají i odebírat. */}
      <fieldset className="mt-6">
        <legend className="block text-sm font-medium">
          {t("imagesLabel")}
        </legend>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-paper-faint)]">
          {t("imagesHint")}
        </p>

        <input
          id="goal-images"
          type="file"
          accept="image/*"
          multiple
          disabled={pending}
          onChange={(event) =>
            setImages(Array.from(event.target.files ?? []))
          }
          className="sr-only"
        />
        <label
          htmlFor="goal-images"
          className={`mt-3 inline-block rounded-full border border-edge-strong px-4 py-2 text-sm font-medium text-[var(--color-paper)] transition ${
            pending
              ? "cursor-not-allowed opacity-50"
              : "cursor-pointer hover:border-edge-hover"
          }`}
        >
          {t("imagesChoose")}
        </label>

        {images.length > 0 && (
          <p className="mt-2 text-xs text-[var(--color-paper-faint)]">
            {t("imagesChosen", { count: images.length })}
          </p>
        )}
      </fieldset>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-red-400/25 bg-red-400/10 px-4 py-3 text-sm text-[var(--color-danger)]"
        >
          {tError(error)}
        </p>
      )}

      {/*
        Co s původním cílem.

        Stojí těsně nad odesláním schválně — je to poslední rozhodnutí
        před tím, než se něco smaže, a nemá být o dvě obrazovky výš.
      */}
      {replaces && (
        <div className="mt-7 rounded-xl border border-edge bg-surface p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={dropPrevious}
              onChange={(event) => setDropPrevious(event.target.checked)}
              disabled={pending}
              className="mt-1 size-4 shrink-0 accent-[var(--color-lime-soft)]"
            />
            <span className="text-sm leading-relaxed">
              <span className="font-medium">
                {t("replaceLabel", { goal: replaces.title })}
              </span>
              <span className="mt-1 block text-[var(--color-paper-dim)]">
                {replaces.done > 0
                  ? t("replaceHasHistory", { count: replaces.done })
                  : t("replaceClean")}
              </span>
            </span>
          </label>
        </div>
      )}

      <button type="submit" disabled={pending} className="btn-primary mt-7">
        {t("submit")}
      </button>

      {pending && <GenerationProgress namespace="plan.form.progress" />}

      {/* Zahození schválně až úplně dole a nenápadně. Je nevratné, takže
          sem nikdo nemá dojít omylem — ale kdo chce začít znovu, nemá
          mazat text po znacích. */}
      {!pending && (
        <p className="mt-10 border-t border-edge-faint pt-6">
          <button
            type="button"
            onClick={discard}
            className="text-sm text-[var(--color-paper-faint)] underline underline-offset-4 hover:text-[var(--color-paper-dim)]"
          >
            {t("discard")}
          </button>
        </p>
      )}

      {/*
        Poslední otázka před založením.

        Rozfázování je nevratné, trvá a stojí peníze — a dřív se spouštělo
        jediným klepnutím, které šlo trefit i omylem. Tady se člověk
        naposledy podívá, co má napsané, a rozhodne se vědomě.
      */}
      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-confirm-title"
          className="fixed inset-0 z-50 grid place-items-center bg-scrim-strong p-5"
        >
          <div className="card w-full max-w-md p-6">
            <h2 id="goal-confirm-title" className="display text-xl">
              {t("confirmTitle")}
            </h2>
            <p className="mt-2.5 text-base leading-relaxed text-[var(--color-paper-dim)]">
              {t("confirmBody")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={create}
                autoFocus
                className="btn-primary"
              >
                {t("confirmYes")}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full border border-edge-strong px-5 py-2 text-sm font-medium text-[var(--color-paper-dim)] transition hover:border-edge-hover hover:text-[var(--color-paper)]"
              >
                {t("confirmBack")}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
