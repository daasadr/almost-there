import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { MusicPlayer } from "@/components/extras/MusicPlayer";
import { tracks } from "@/content/music";
import { motivationByLocale } from "@/content/motivation";
import { localeAlternates } from "@/lib/seo/metadata";
import type { Locale } from "@/i18n/routing";
import { QrShare } from "@/components/QrShare";
import { MyDevices } from "@/components/visionboard/MyDevices";
import { MyInvite } from "@/components/visionboard/MyInvite";
import { siteUrl } from "@/lib/seo/site";
import Image from "next/image";
import { WORKSHEET_2027, worksheetPage } from "@/content/worksheet2027";

/**
 * Extra — co aplikace dává navíc.
 *
 * Vzniklo z toho, že těch věcí přibývá: myšlenka na den, hudba a brzy
 * nástroj na nástěnku snů. Do hlavního menu nepatří — to má tři položky
 * (dnešek, cíle, účet) a čtvrtá by rozbila poměr, který funguje. Zato
 * schovat je do nastavení by znamenalo, že je nikdo nenajde.
 *
 * Proto vlastní stránka a tlačítko v hlavičce, vedle přepínače vzhledu.
 *
 * Stránka je veřejná. Nic z toho se neplatí a je to zároveň to
 * nejsdílenější, co aplikace má — texty i hudba můžou přivést lidi
 * zvenčí, pokud se k nim dostanou bez účtu.
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "extras" });

  return {
    title: `${t("title")} — AlmostThere`,
    description: t("intro"),
    alternates: localeAlternates(locale, "/extras"),
  };
}

export default async function ExtrasPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "extras" });
  const pieces = motivationByLocale[locale as Locale] ?? [];
  const worksheet = WORKSHEET_2027[locale as Locale];

  /*
   * Jen hrstka, od nejnovějších.
   *
   * Textů budou časem stovky a celý seznam by z téhle stránky udělal
   * rejstřík. Extra má ukázat, co všechno tu je — ne všechno vypsat.
   * Úplný seznam je na vlastní stránce.
   */
  const recent = pieces
    .map((piece, index) => ({ piece, number: index + 1 }))
    .reverse()
    .slice(0, 5);

  return (
    <section className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <h1 className="display mt-6 text-3xl sm:text-4xl">{t("title")}</h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--color-paper-dim)]">
        {t("intro")}
      </p>

      {/* ── Kam mířím 2027 ──────────────────────────────────────
          Nahoře, protože je to teď nejcennější věc na stránce a má
          svou sezónu: po Novém roce ji tu nikdo hledat nebude. */}
      <div className="card card-hover relative mt-12 overflow-hidden">
        <div className="grid items-center gap-6 p-6 sm:grid-cols-[1fr_11rem] sm:p-8">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-paper-dim)]">
              <span className="metal-bead inline-block h-2 w-2" />
              {t("year2027.card.eyebrow")}
            </p>
            <h2 className="display mt-3 text-2xl sm:text-3xl">
              <Link href="/extras/2027" className="after:absolute after:inset-0">
                {t("year2027.card.title")}
              </Link>
            </h2>
            <p className="mt-3 max-w-md text-base leading-relaxed text-[var(--color-paper-dim)]">
              {t("year2027.card.body")}
            </p>
            <div className="relative mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="text-sm font-medium text-[var(--color-lime-soft)]">
                {t("year2027.card.more")} →
              </span>
              {/* Nad odkazem přes celou kartu, aby šlo stáhnout rovnou. */}
              <a
                href={worksheet.file}
                download={worksheet.name}
                className="relative z-10 text-sm text-[var(--color-paper-dim)] underline-offset-4 hover:text-[var(--color-paper)] hover:underline"
              >
                {t("year2027.card.download")}
              </a>
            </div>
          </div>

          <div className="relative mx-auto hidden w-40 sm:block" aria-hidden="true">
            <Image
              src={worksheetPage(locale as Locale, 9)}
              alt=""
              width={760}
              height={1075}
              sizes="10rem"
              className="absolute left-3 top-2 rotate-[7deg] rounded-[4px] opacity-80 shadow-lg"
            />
            <Image
              src={worksheetPage(locale as Locale, 1)}
              alt=""
              width={760}
              height={1075}
              sizes="10rem"
              className="relative -rotate-[3deg] rounded-[4px] shadow-xl"
            />
          </div>
        </div>
      </div>

      {/* ── Myšlenka na den ─────────────────────────────────────── */}
      <div className="mt-14">
        <h2 className="display text-xl">{t("thoughts.title")}</h2>
        <p className="mt-2 max-w-xl text-base leading-relaxed text-[var(--color-paper-dim)]">
          {t("thoughts.body")}
        </p>

        {pieces.length > 0 && (
          <>
            <ul className="mt-5 space-y-2">
              {recent.map(({ piece, number }) => (
                <li key={number}>
                  <Link
                    href={`/motivation/${number}`}
                    className="card card-hover block px-4 py-3 text-base"
                  >
                    {piece.title}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Odkaz se ukáže, až je co skrývat. Při pěti textech by
                vedl na tutéž pětici a vypadal by jako chyba. */}
            {pieces.length > recent.length && (
              <p className="mt-4">
                <Link
                  href="/motivation"
                  className="text-sm font-medium text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
                >
                  {t("thoughts.more", { count: pieces.length })} →
                </Link>
              </p>
            )}
          </>
        )}
      </div>

      {/* ── Hudba ───────────────────────────────────────────────── */}
      <div className="mt-14">
        <h2 className="display text-xl">{t("music.title")}</h2>
        <p className="mt-2 max-w-xl text-base leading-relaxed text-[var(--color-paper-dim)]">
          {t("music.body")}
        </p>

        <div className="mt-5">
          {tracks.length > 0 ? (
            <>
              <MusicPlayer tracks={tracks} />
              <div className="mt-5">
                <QrShare
                  url={`${siteUrl()}/${locale}/extras`}
                  label={t("music.shareQr")}
                  hint={`almost-there.eu/${locale}/extras`}
                />
              </div>
            </>
          ) : (
            /* Prázdný seznam se přizná. Nadpis bez obsahu vypadá jako
               rozbitá stránka, tahle věta jako příslib. */
            <p className="card p-5 text-sm text-[var(--color-paper-dim)]">
              {t("music.empty")}
            </p>
          )}
        </div>
      </div>

      {/* ── Vision Board ────────────────────────────────────────── */}
      <div className="mt-14">
        <h2 className="display text-xl">{t("visionboard.title")}</h2>
        <p className="mt-2 max-w-xl text-base leading-relaxed text-[var(--color-paper-dim)]">
          {t("visionboard.body")}
        </p>
        <p className="mt-4">
          <Link
            href="/visionboard"
            className="text-sm font-medium text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
          >
            {t("visionboard.more")} →
          </Link>
        </p>
      </div>

      {/* Zařízení s Vision Boardem. Načítá se až v prohlížeči, aby
          tahle veřejná stránka zůstala staticky generovaná — viz
          komentář v MyDevices. Nepřihlášenému se nevykreslí nic. */}
      <MyDevices />
      <MyInvite />
    </section>
  );
}
