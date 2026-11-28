"use client";

import { useTranslations } from "next-intl";
import type { LabyrinthContent } from "@/lib/labyrinth/content";
import type { Walk } from "@/lib/labyrinth/walk";

/**
 * Střed labyrintu.
 *
 * Konec pro toho, kdo prošel všechno a cíl z toho nevypadl. Není to
 * selhání a nesmí tak vypadat — nic se tu neprodává, nic se nenabízí
 * k registraci. Jsou tu tři věci, které v hledání cíle fungují
 * a aplikace je neumí, protože se dějí mimo obrazovku.
 *
 * Nad nimi stojí souhrn vlastních odpovědí. Je to to jediné, co
 * labyrint spočítá bez modelu — a pro člověka, kterému došel strop,
 * je to zároveň celý výstup.
 */

export function Summary({
  walk,
  content,
}: {
  walk: Walk;
  content: LabyrinthContent;
}) {
  const t = useTranslations("labyrinth.summary");

  const cardText = new Map(content.cards.map((card) => [card.id, card.text]));
  const areaTitle = new Map(content.areas.map((area) => [area.id, area.title]));
  const mode = content.modes.find(
    (item) => item.id === walk.answers.crossroads?.mode,
  );

  const liked = (walk.answers.cards?.liked ?? [])
    .map((id) => cardText.get(id))
    .filter((text): text is string => Boolean(text));

  const unfinished = (walk.answers.graveyard?.items ?? []).filter((item) =>
    item.what.trim(),
  );

  const hours = (walk.answers.hours?.split ?? [])
    .filter((item) => item.hours > 0)
    .sort((a, b) => b.hours - a.hours)
    .slice(0, 3);

  const envy = walk.answers.envy?.what.trim();
  const goodDay = walk.answers["good-day"]?.text.trim();

  const empty =
    !mode && !liked.length && !unfinished.length && !hours.length && !envy && !goodDay;

  if (empty) {
    return (
      <p className="text-sm text-[var(--color-paper-dim)]">{t("empty")}</p>
    );
  }

  return (
    <dl className="space-y-4 text-sm leading-relaxed">
      {mode && (
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("mode")}</dt>
          <dd className="text-[var(--color-paper-dim)]">{mode.title}</dd>
        </div>
      )}

      {liked.length > 0 && (
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("cards")}</dt>
          <dd>
            <ul className="mt-1 space-y-1 text-[var(--color-paper-dim)]">
              {liked.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </dd>
        </div>
      )}

      {unfinished.length > 0 && (
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("graveyard")}</dt>
          <dd>
            <ul className="mt-1 space-y-1 text-[var(--color-paper-dim)]">
              {unfinished.map((item, index) => (
                <li key={index}>
                  {item.what}
                  {item.killedBy ? ` — ${item.killedBy}` : ""}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      )}

      {envy && (
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("envy")}</dt>
          <dd className="text-[var(--color-paper-dim)]">{envy}</dd>
        </div>
      )}

      {hours.length > 0 && (
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("hours")}</dt>
          <dd className="text-[var(--color-paper-dim)]">
            {hours
              .map((item) => `${areaTitle.get(item.area) ?? item.area} (${item.hours} h)`)
              .join(" · ")}
          </dd>
        </div>
      )}

      {goodDay && (
        <div>
          <dt className="text-[var(--color-paper-faint)]">{t("goodDay")}</dt>
          <dd className="text-[var(--color-paper-dim)]">{goodDay}</dd>
        </div>
      )}
    </dl>
  );
}

export function Centre({
  walk,
  content,
  onRestart,
}: {
  walk: Walk;
  content: LabyrinthContent;
  onRestart: () => void;
}) {
  const t = useTranslations("labyrinth.centre");

  const ways = [
    { key: "talk", title: t("talkTitle"), body: t("talkBody") },
    { key: "walk", title: t("walkTitle"), body: t("walkBody") },
    { key: "sleep", title: t("sleepTitle"), body: t("sleepBody") },
  ];

  return (
    <div>
      <h2 className="display text-2xl sm:text-3xl">{t("title")}</h2>
      <p className="type-lead measure mt-3 text-[var(--color-paper-dim)]">
        {t("lead")}
      </p>

      <div className="mt-7 space-y-4">
        {ways.map((way) => (
          <article key={way.key} className="card p-5 sm:p-6">
            <h3 className="display text-lg">{way.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-paper-dim)]">
              {way.body}
            </p>
          </article>
        ))}
      </div>

      <section className="mt-8 rounded-2xl border border-edge bg-surface p-5 sm:p-6">
        <h3 className="display text-lg">{t("summaryTitle")}</h3>
        <div className="mt-4">
          <Summary walk={walk} content={content} />
        </div>
      </section>

      <p className="mt-6 text-sm text-[var(--color-paper-faint)]">{t("comeBack")}</p>

      <button
        type="button"
        onClick={onRestart}
        className="mt-3 text-sm text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-paper-dim)] hover:underline"
      >
        {t("startOver")}
      </button>
    </div>
  );
}
