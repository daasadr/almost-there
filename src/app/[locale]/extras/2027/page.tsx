import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { locales, type Locale } from "@/i18n/routing";
import { localeAlternates, pageSocial } from "@/lib/seo/metadata";
import { WorksheetActions } from "@/components/extras/WorksheetActions";
import { WORKSHEET_2027, worksheetPage } from "@/content/worksheet2027";

/**
 * Pracovní list „Kam mířím 2027“ — dárek k Novému roku.
 *
 * Stránka má jediný úkol: aby si člověk list stáhl nebo vytiskl
 * a o svátcích si na něj udělal čas. Proto stojí stažení i tisk hned
 * nahoře a znovu na konci, a mezi nimi je jen to, co k tomu přesvědčí:
 * proč na směru záleží, jak si z toho udělat pěkný večer a co na papíře
 * čeká.
 *
 * Aplikace se tu nabízí až v poslední větě a jen jako „co dál“. List
 * je dárek a dárek, za kterým se skrývá prodej, přestává být dárkem.
 *
 * Stránka je veřejná a statická. Stažení nic nepočítá a nic se při
 * něm neodesílá — na stránce to i slibujeme.
 */

const PARTS = ["p1", "p2", "p3", "p4"] as const;
const RITUAL = ["cozy", "pencil", "slow", "dream"] as const;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "extras.year2027" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: localeAlternates(locale, "/extras/2027"),
    ...pageSocial({
      locale,
      path: "/extras/2027",
      title: t("metaTitle"),
      description: t("metaDescription"),
      image: `/og-2027-${locale}.png`,
    }),
  };
}

export default async function Worksheet2027Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "extras.year2027" });
  const sheet = WORKSHEET_2027[locale as Locale];
  const actions = (
    <WorksheetActions
      file={sheet.file}
      name={sheet.name}
      labels={{ download: t("download"), print: t("print"), printing: t("printing") }}
    />
  );

  return (
    <article className="overflow-x-clip">
      {/* ── Úvod ──────────────────────────────────────────────── */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pb-24">
        <div>
          <p className="inline-flex items-center gap-2.5 rounded-full border border-edge bg-surface px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-paper-dim)]">
            <span className="metal-bead inline-block h-2 w-2" />
            {t("eyebrow")}
          </p>

          <h1 className="display type-hero mt-7">
            {t("title")}
            <span className="text-gradient mt-1 block">{t("year")}</span>
          </h1>

          <p className="type-lead measure-wide mt-7 text-[var(--color-paper)]">
            {t("subtitle")}
          </p>
          <p className="measure-wide mt-4 text-base leading-relaxed text-[var(--color-paper-dim)]">
            {t("lead")}
          </p>

          <div className="mt-9">{actions}</div>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--color-paper-faint)]">
            {(["pages", "time", "account", "free"] as const).map((fact) => (
              <li key={fact} className="flex items-center gap-2">
                <Check />
                {t(`facts.${fact}`)}
              </li>
            ))}
          </ul>
        </div>

        <WorksheetFan locale={locale as Locale} alt={t("previewAlt")} />
      </section>

      {/* ── Proč na tom záleží ────────────────────────────────── */}
      <section className="border-y border-edge-faint bg-surface">
        <div className="mx-auto max-w-2xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="display type-section">{t("why.title")}</h2>
          <div className="mt-10 space-y-6 text-lg leading-relaxed text-[var(--color-paper-dim)]">
            <p>{t("why.p1")}</p>
            <p className="text-[var(--color-paper)]">{t("why.p2")}</p>
            <p>{t("why.p3")}</p>
            <p>{t("why.p4")}</p>
          </div>
          <p className="worksheet-quote display mt-14 pl-6 text-3xl leading-tight sm:text-4xl">
            <span className="text-gradient">{t("why.quote")}</span>
          </p>
        </div>
      </section>

      {/* ── Jak si to udělat hezké ────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="max-w-2xl">
          <h2 className="display type-section">{t("ritual.title")}</h2>
          <p className="mt-8 text-lg leading-relaxed text-[var(--color-paper-dim)]">
            {t("ritual.p1")}
          </p>
          <p className="mt-5 text-lg leading-relaxed text-[var(--color-paper)]">
            {t("ritual.p2")}
          </p>
        </div>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2">
          {RITUAL.map((item) => (
            <li key={item} className="card p-6 sm:p-7">
              <RitualIcon kind={item} />
              <h3 className="display mt-5 text-xl">{t(`ritual.items.${item}.title`)}</h3>
              <p className="mt-2 text-base leading-relaxed text-[var(--color-paper-dim)]">
                {t(`ritual.items.${item}.body`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Co je uvnitř ──────────────────────────────────────── */}
      <section className="border-t border-edge-faint">
        <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="display type-section">{t("inside.title")}</h2>

          <ol className="mt-12 space-y-9">
            {PARTS.map((part, index) => (
              <li key={part} className="flex gap-5">
                {/* Kov jen na číslech: jsou to kroky cesty, a kov je
                    na tomhle webu jazyk postupu, ne ozdoba. */}
                <span className="metal metal-coin h-11 w-11 shrink-0 text-base">
                  {index + 1}
                </span>
                <div>
                  <h3 className="display text-xl">{t(`inside.parts.${part}.title`)}</h3>
                  <p className="mt-2 text-base leading-relaxed text-[var(--color-paper-dim)]">
                    {t(`inside.parts.${part}.body`)}
                  </p>
                </div>
              </li>
            ))}
            <li className="flex gap-5">
              <span className="metal metal-coin h-11 w-11 shrink-0">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="metal-mark h-5 w-5 fill-none stroke-[2.2]">
                  <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div>
                <h3 className="display text-xl">{t("inside.parts.final.title")}</h3>
                <p className="mt-2 text-base leading-relaxed text-[var(--color-paper-dim)]">
                  {t("inside.parts.final.body")}
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* ── Závěr ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-5xl px-5 pb-24 sm:px-8 sm:pb-32">
        <div className="card relative overflow-hidden p-8 sm:p-12">
          <Sparkles />
          <h2 className="display type-section">{t("closing.title")}</h2>
          <p className="measure-wide mt-6 text-lg leading-relaxed text-[var(--color-paper-dim)]">
            {t("closing.body")}
          </p>
          <div className="mt-9">{actions}</div>

          <p className="mt-10 border-t border-edge-faint pt-6 text-sm text-[var(--color-paper-faint)]">
            {t("closing.otherLanguages")}:{" "}
            {locales
              .filter((code) => code !== locale)
              .map((code, index) => (
                <span key={code}>
                  {index > 0 && " · "}
                  <a
                    href={WORKSHEET_2027[code].file}
                    download={WORKSHEET_2027[code].name}
                    hrefLang={code}
                    className="text-[var(--color-paper-dim)] underline-offset-4 hover:text-[var(--color-paper)] hover:underline"
                  >
                    {WORKSHEET_2027[code].label} (PDF)
                  </a>
                </span>
              ))}
          </p>
        </div>

        <p className="mx-auto mt-12 max-w-xl text-center text-base leading-relaxed text-[var(--color-paper-dim)]">
          {t("closing.app")}{" "}
          <Link
            href="/"
            className="whitespace-nowrap font-medium text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
          >
            {t("closing.appLink")} →
          </Link>
        </p>
      </section>
    </article>
  );
}

/** Tři strany listu do vějíře: vpředu obálka, za ní karta cíle a závěr. */
function WorksheetFan({ locale, alt }: { locale: Locale; alt: string }) {
  const sheets = [
    { page: 9, className: "worksheet-sheet--back" },
    { page: 6, className: "worksheet-sheet--middle" },
    { page: 1, className: "worksheet-sheet--front" },
  ] as const;

  return (
    <div className="worksheet-stage mx-auto w-full max-w-[34rem]" role="img" aria-label={alt}>
      <div className="worksheet-glow" />
      <Sparkles />
      {sheets.map(({ page, className }) => (
        <div key={page} className={`worksheet-sheet ${className}`}>
          <Image
            src={worksheetPage(locale, page)}
            alt=""
            width={760}
            height={1075}
            sizes="(min-width: 1024px) 18rem, 54vw"
            priority={page === 1}
          />
        </div>
      ))}
    </div>
  );
}

/** Pár bodů světla. Pozice ručně, aby nepadly do textu ani na papír. */
function Sparkles() {
  const spots = [
    { top: "4%", left: "8%" },
    { top: "14%", right: "6%" },
    { top: "58%", left: "2%" },
    { bottom: "8%", right: "14%" },
    { bottom: "18%", left: "40%" },
    { top: "30%", right: "30%" },
  ];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      {spots.map((style, index) => (
        <span key={index} className="worksheet-star" style={style} />
      ))}
    </div>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 fill-none stroke-[var(--color-lime-soft)] stroke-2">
      <path d="m3 8.5 3 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Drobné kreslené ikonky. Tah v barvách motivu, žádné emoji. */
function RitualIcon({ kind }: { kind: (typeof RITUAL)[number] }) {
  const paths: Record<(typeof RITUAL)[number], React.ReactNode> = {
    // hrnek s párou
    cozy: (
      <>
        <path d="M5 11h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" />
        <path d="M16 12.5h1.5a2.5 2.5 0 0 1 0 5H16" />
        <path d="M8.5 4.5c-.8 1 .8 2-.1 3.2M12 4c-.8 1 .8 2-.1 3.2" />
      </>
    ),
    // tužka
    pencil: (
      <>
        <path d="m15 5 4 4L9 19H5v-4z" />
        <path d="m13 7 4 4" />
      </>
    ),
    // měsíc
    slow: <path d="M18.5 14.5A7 7 0 0 1 9.5 5.5a7 7 0 1 0 9 9z" />,
    // hvězda
    dream: (
      <path d="m12 3.5 2.4 5 5.4.6-4 3.7 1.1 5.4L12 15.5l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" />
    ),
  };

  return (
    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-edge bg-surface">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-6 w-6 fill-none stroke-[var(--color-lime-soft)] stroke-[1.6]"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {paths[kind]}
      </svg>
    </span>
  );
}
