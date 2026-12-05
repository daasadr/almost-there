"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type {
  LabyrinthContent,
  LocalCard,
  LocalMode,
} from "@/lib/labyrinth/content";
import type { ModeId } from "@/content/labyrinth/stations";
import type { AnswerFor } from "@/lib/labyrinth/walk";

/**
 * Zastavení, která sbírají podklady.
 *
 * Žádné z nich se neptá „co chceš". Ptají se na věci, na které jde
 * odpovědět bez zpytování: vybrat z nabídky, vzpomenout si na jeden
 * den, rozdělit omezený čas, přiznat závist. Přímá otázka po touze
 * vrátí frázi, tyhle vrátí data.
 *
 * Každé zastavení dostane, co potřebuje, a vrátí svou odpověď. O tom,
 * co bylo předtím a co bude potom, nic neví — běh průchodu je jinde
 * (`lib/labyrinth/walk.ts`).
 */

export function Crossroads({
  modes,
  chosen,
  onPick,
  onUnsure,
}: {
  modes: LocalMode[];
  chosen: ModeId | null;
  onPick: (mode: ModeId) => void;
  onUnsure: () => void;
}) {
  const t = useTranslations("labyrinth.crossroads");

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        {modes.map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => onPick(mode.id)}
            aria-pressed={chosen === mode.id}
            className={`rounded-2xl border p-4 text-left transition hover:border-edge-hover ${
              chosen === mode.id
                ? "border-[var(--color-lime-glow)] bg-surface"
                : "border-edge"
            }`}
          >
            <span className="block text-base font-medium text-[var(--color-paper)]">
              {mode.title}
            </span>
            <span className="mt-1 block text-sm leading-relaxed text-[var(--color-paper-dim)]">
              {mode.hint}
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onUnsure}
        className="mt-5 text-sm text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-paper-dim)] hover:underline"
      >
        {t("dontKnow")}
      </button>
    </div>
  );
}

/**
 * Větev „nevím".
 *
 * Tři dvojice a z nich vyjde režim. Výsledek se ukáže i s tím, že si
 * ho jde přepsat — hádat za člověka je v pořádku jen potud, pokud má
 * poslední slovo on.
 */
export function Unsure({
  pairs,
  modes,
  onDerived,
  onAccept,
  onPickSelf,
}: {
  pairs: LabyrinthContent["pairs"];
  modes: LocalMode[];
  onDerived: (choices: string[]) => ModeId;
  onAccept: (mode: ModeId) => void;
  onPickSelf: () => void;
}) {
  const t = useTranslations("labyrinth.unsure");
  const [picked, setPicked] = useState<Record<string, string>>({});

  const complete = pairs.every((pair) => picked[pair.id]);
  const derived = complete ? onDerived(Object.values(picked)) : null;
  const derivedMode = modes.find((mode) => mode.id === derived);

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <div className="mt-7 space-y-6">
        {pairs.map((pair) => (
          <fieldset key={pair.id}>
            <legend className="text-base font-medium text-[var(--color-paper)]">
              {pair.question}
            </legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {pair.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() =>
                    setPicked((prev) => ({ ...prev, [pair.id]: option.id }))
                  }
                  aria-pressed={picked[pair.id] === option.id}
                  className={`rounded-2xl border p-4 text-left text-sm leading-relaxed transition hover:border-edge-hover ${
                    picked[pair.id] === option.id
                      ? "border-[var(--color-lime-glow)] bg-surface text-[var(--color-paper)]"
                      : "border-edge text-[var(--color-paper-dim)]"
                  }`}
                >
                  {option.text}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {derivedMode && (
        <div className="mt-7 rounded-2xl border border-edge bg-surface p-5">
          <p className="text-sm text-[var(--color-paper-faint)]">{t("result")}</p>
          <p className="display mt-2 text-lg">{derivedMode.title}</p>
          <p className="mt-1 text-sm text-[var(--color-paper-dim)]">
            {derivedMode.hint}
          </p>
          <button
            type="button"
            onClick={() => onAccept(derivedMode.id)}
            className="btn-primary mt-4 rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            {t("accept")}
          </button>
          <button
            type="button"
            onClick={onPickSelf}
            className="mt-4 ml-4 text-sm text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-paper-dim)] hover:underline"
          >
            {t("pickOther")}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Karty budoucnosti.
 *
 * Jedna karta, dvě tlačítka. Žádné přetahování: gesto by znamenalo
 * knihovnu kvůli jedné obrazovce a hlavně by se nedalo ovládat
 * z klávesnice.
 */
export function Cards({
  cards,
  value,
  onChange,
}: {
  cards: LocalCard[];
  value: AnswerFor<"cards">;
  onChange: (value: AnswerFor<"cards">) => void;
}) {
  const t = useTranslations("labyrinth.cards");
  const decided = new Set([...value.liked, ...value.rejected]);
  const current = cards.find((card) => !decided.has(card.id));

  const decide = (id: string, liked: boolean) => {
    onChange({
      liked: liked ? [...value.liked, id] : value.liked,
      rejected: liked ? value.rejected : [...value.rejected, id],
    });
  };

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <p className="mt-6 text-sm text-[var(--color-paper-faint)]">
        {t("counter", { done: decided.size, total: cards.length })}
      </p>

      {current ? (
        <div className="mt-3">
          {/* `key` na kartě: každá se vykreslí znovu, takže nástup
              vypadá jako nová karta, ne jako změna textu. */}
          <div
            key={current.id}
            className="card flex min-h-[7rem] items-center p-6 text-lg leading-relaxed sm:p-8 sm:text-xl"
          >
            {current.text}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => decide(current.id, true)}
              className="btn-primary rounded-full px-5 py-3 text-sm font-semibold"
            >
              {t("yes")}
            </button>
            <button
              type="button"
              onClick={() => decide(current.id, false)}
              className="rounded-full border border-edge px-5 py-3 text-sm text-[var(--color-paper-dim)] transition hover:border-edge-hover"
            >
              {t("no")}
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border border-edge bg-surface p-5 text-sm text-[var(--color-paper-dim)]">
          {value.liked.length > 0
            ? t("done", { count: value.liked.length })
            : t("empty")}
        </p>
      )}
    </div>
  );
}

/** Co se začalo a nedodělalo. Nejcennější zastavení celého labyrintu. */
export function Graveyard({
  value,
  onChange,
}: {
  value: AnswerFor<"graveyard">;
  onChange: (value: AnswerFor<"graveyard">) => void;
}) {
  const t = useTranslations("labyrinth.graveyard");

  /*
   * Řádky se drží tady, ne jen v odpovědi. Do odpovědi smí jen řádek
   * s vyplněným „co“ — prázdný nový řádek nebo rozepsané „co to
   * zastavilo“ bez „co“ by jinak při prvním znaku zmizely.
   */
  type Item = { what: string; killedBy?: string };
  const [items, setItems] = useState<Item[]>(() =>
    value.items.length > 0 ? value.items : [{ what: "", killedBy: "" }],
  );

  const change = (next: Item[]) => {
    setItems(next);
    onChange({ items: next.filter((item) => item.what.trim().length > 0) });
  };

  const update = (index: number, patch: Partial<Item>) =>
    change(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <div className="mt-7 space-y-4">
        {items.map((item, index) => (
          <div key={index} className="rounded-2xl border border-edge bg-surface p-4">
            <label className="block text-sm text-[var(--color-paper-faint)]">
              {t("what")}
              <input
                type="text"
                value={item.what}
                maxLength={300}
                placeholder={t("whatPlaceholder")}
                onChange={(event) => update(index, { what: event.target.value })}
                className="mt-1 w-full rounded-xl border border-edge bg-transparent px-3 py-2 text-base text-[var(--color-paper)]"
              />
            </label>
            <label className="mt-3 block text-sm text-[var(--color-paper-faint)]">
              {t("killedBy")}
              <input
                type="text"
                value={item.killedBy ?? ""}
                maxLength={300}
                placeholder={t("killedByPlaceholder")}
                onChange={(event) => update(index, { killedBy: event.target.value })}
                className="mt-1 w-full rounded-xl border border-edge bg-transparent px-3 py-2 text-base text-[var(--color-paper)]"
              />
            </label>
          </div>
        ))}
      </div>

      {items.length < 12 && items[items.length - 1].what.trim().length > 0 && (
        <button
          type="button"
          onClick={() => setItems([...items, { what: "", killedBy: "" }])}
          className="mt-4 text-sm text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-paper-dim)] hover:underline"
        >
          {t("add")}
        </button>
      )}
    </div>
  );
}

/** Závist jako kompas. Nepříjemné a nejsilnější zároveň. */
export function Envy({
  value,
  onChange,
}: {
  value: AnswerFor<"envy">;
  onChange: (value: AnswerFor<"envy">) => void;
}) {
  const t = useTranslations("labyrinth.envy");

  // Odpověď existuje jen s vyplněným „co“. Kdo začne políčkem „komu“,
  // nesmí o něj přijít, než dopíše druhé.
  const [draft, setDraft] = useState(value);
  const change = (next: AnswerFor<"envy">) => {
    setDraft(next);
    onChange(next);
  };

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <div className="mt-7 space-y-4">
        <label className="block text-sm text-[var(--color-paper-faint)]">
          {t("who")}
          <input
            type="text"
            value={draft.who ?? ""}
            maxLength={200}
            placeholder={t("whoPlaceholder")}
            onChange={(event) => change({ ...draft, who: event.target.value })}
            className="mt-1 w-full rounded-xl border border-edge bg-transparent px-3 py-2 text-base text-[var(--color-paper)]"
          />
        </label>
        <label className="block text-sm text-[var(--color-paper-faint)]">
          {t("what")}
          <textarea
            value={draft.what}
            maxLength={800}
            rows={4}
            placeholder={t("whatPlaceholder")}
            onChange={(event) => change({ ...draft, what: event.target.value })}
            className="mt-1 w-full rounded-xl border border-edge bg-transparent px-3 py-2 text-base leading-relaxed text-[var(--color-paper)]"
          />
        </label>
      </div>
    </div>
  );
}

/**
 * Rozdělení hodin.
 *
 * Součet musí sedět přesně. Dokud nesedí, nejde jít dál — právě ten
 * nedostatek je celý smysl zastavení.
 */
export function Hours({
  areas,
  total,
  value,
  onChange,
}: {
  areas: LabyrinthContent["areas"];
  total: number;
  value: AnswerFor<"hours">;
  onChange: (value: AnswerFor<"hours">) => void;
}) {
  const t = useTranslations("labyrinth.hours");

  const byArea = useMemo(() => {
    const map = new Map(value.split.map((item) => [item.area, item.hours]));
    return areas.map((area) => ({ area, hours: map.get(area.id) ?? 0 }));
  }, [areas, value.split]);

  const used = byArea.reduce((sum, item) => sum + item.hours, 0);
  const left = total - used;

  const set = (id: string, hours: number) => {
    onChange({
      split: byArea.map((item) => ({
        area: item.area.id,
        hours: item.area.id === id ? hours : item.hours,
      })),
    });
  };

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <p
        className={`mt-6 text-sm font-medium ${
          left < 0 ? "text-[var(--color-danger)]" : "text-[var(--color-lime-soft)]"
        }`}
        role="status"
      >
        {left < 0 ? t("over", { hours: -left }) : t("left", { hours: left })}
      </p>

      <div className="mt-4 space-y-4">
        {byArea.map(({ area, hours }) => (
          <div key={area.id} className="rounded-2xl border border-edge bg-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-medium text-[var(--color-paper)]">
                {area.title}
              </span>
              <span className="text-sm tabular-nums text-[var(--color-paper-dim)]">
                {hours} h
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[var(--color-paper-faint)]">
              {area.hint}
            </p>
            <input
              type="range"
              min={0}
              max={total}
              step={10}
              value={hours}
              aria-label={area.title}
              onChange={(event) => set(area.id, Number(event.target.value))}
              className="mt-3 w-full accent-[var(--color-lime-glow)]"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Den, po kterém se dobře spalo. */
export function GoodDay({
  value,
  onChange,
}: {
  value: AnswerFor<"good-day">;
  onChange: (value: AnswerFor<"good-day">) => void;
}) {
  const t = useTranslations("labyrinth.goodDay");

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <textarea
        value={value.text}
        rows={6}
        maxLength={1500}
        placeholder={t("placeholder")}
        onChange={(event) => onChange({ text: event.target.value })}
        className="mt-6 w-full rounded-2xl border border-edge bg-surface px-4 py-3 text-base leading-relaxed text-[var(--color-paper)]"
      />
    </div>
  );
}
