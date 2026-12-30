import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LandingCta } from "@/components/LandingCta";
import { TreeBackground } from "@/components/TreeBackground";
import { ExampleBreakdown } from "@/components/ExampleBreakdown";
import { Faq } from "@/components/Faq";
import { JsonLd } from "@/components/seo/JsonLd";
import { WorksheetBubble } from "@/components/extras/WorksheetBubble";
import { StoreAppHome } from "@/components/native/StoreAppHome";
import { localeAlternates } from "@/lib/seo/metadata";
import {
  faqLd,
  graph,
  organizationLd,
  softwareApplicationLd,
  webSiteLd,
} from "@/lib/seo/jsonLd";
import type { Locale } from "@/i18n/routing";

/**
 * Stránka je předgenerovaná a bublina s pracovním listem má datum konce.
 * Bez obnovy by zůstala viset až do dalšího nasazení.
 */
export const revalidate = 3600;

type Step = { step: string; title: string; body: string };
type Feature = { title: string; body: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: localeAlternates(locale) };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <StructuredData locale={locale as Locale} />
      {/* Přihlášeného v aplikaci z obchodu pošle rovnou na dnešek. Web se
          tím nemění — v prohlížeči má úvodní stránka smysl i pro
          přihlášeného. */}
      <StoreAppHome />
      <Hero />
      <HowItWorks />
      <ExampleBreakdown />
      <Features />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  );
}

/**
 * Fakta o produktu strojově.
 *
 * Skládá se ze stejných textů, které jsou na stránce vidět — jiné by to
 * být nesmělo. Rozpor mezi strukturovanými daty a viditelným obsahem se
 * bere jako klamání a Google za něj web vyhazuje z výsledků.
 */
async function StructuredData({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "meta" });
  const tPricing = await getTranslations({ locale, namespace: "pricing" });
  const tFaq = await getTranslations({ locale, namespace: "faq" });

  const data = graph(
    organizationLd(),
    webSiteLd(locale),
    softwareApplicationLd(
      locale,
      t("description"),
      tPricing.raw("includes") as string[],
    ),
    faqLd(tFaq.raw("items") as { q: string; a: string }[]),
  );

  return <JsonLd data={data} />;
}

function Hero() {
  const t = useTranslations("hero");
  const tNav = useTranslations("nav");

  return (
    <section className="relative isolate overflow-hidden">
      <TreeBackground />

      <div className="relative mx-auto max-w-6xl px-5 pb-28 pt-8 sm:px-8 sm:pb-36 sm:pt-12">
        {/* Bere si místo z horního okraje, aby nadpis a tlačítka
            klesly co nejméně. Po sezóně vrátit pt-20 a sm:pt-28. */}
        <WorksheetBubble className="mb-8 sm:mb-10" />
        <div className="lg:grid lg:grid-cols-[minmax(0,42rem)_minmax(0,22rem)] lg:items-center lg:justify-between lg:gap-12">
        <div className="max-w-2xl">
          {/* Kovový korálek. První prvek nadpisu — na jednom hmotném bodě se dá poznat materiál
              celého webu dřív, než se přečte jedno slovo. */}
          <p className="eyebrow">
            <span className="metal-bead inline-block h-2.5 w-2.5" />
            {t("eyebrow")}
          </p>

          <h1 className="display type-hero mt-7">
            {t("title")}
            <br />
            <span className="text-gradient">{t("titleAccent")}</span>
          </h1>

          {/*
            Dva odstavce, ne jeden, a schválně různě velké.

            Ten první je celé kouzlo v jedné větě: mám složitý dlouhodobý
            cíl a za minutu vím, co mám dělat dnes. Kdo si přečte jen
            tohle, pochopil, o co jde.

            Ten druhý je pro toho, kdo chce vědět jak. Dřív byly obě věci
            slité dohromady a ta jednoduchost se v nich ztrácela — člověk
            se musel prokousat popisem fází, aby došel k tomu podstatnému.
          */}
          <p className="mt-7 max-w-xl text-xl leading-relaxed text-[var(--color-paper)]">
            {t("subtitle")}
          </p>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--color-paper-dim)]">
            {t("subtitleDetail")}
          </p>

          {/* Dvě rovnocenná CTA vedle sebe — ne každý chce demo (zadání, bod 8).
              Přihlášenému se místo nich nabídne vstup do aplikace. */}
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <LandingCta
              primaryLabel={t("ctaDemo")}
              secondaryLabel={t("ctaBuy")}
              appLabel={tNav("openApp")}
            />
          </div>

          <p className="mt-5 text-sm text-[var(--color-paper-faint)]">
            {t("ctaNote")}
          </p>
        </div>

          {/*
            Labyrint hned pod hlavní nabídkou, ne až dole mezi funkcemi.

            Celá aplikace stojí na tom, že člověk cíl má. Kdo přijde
            a žádný nemá, odejde právě tady — po přečtení nadpisu, který
            mluví o cíli, jako by byl samozřejmost. Tohle je jediné místo,
            kde ho ještě jde zastihnout.

            Na širokém displeji stojí vpravo vedle nadpisu, kde je místo
            volné — pod tlačítky by vyšel až pod okraj obrazovky.
          */}
          <Link
            href="/labyrinth"
            className="card card-hover mt-10 block max-w-xl p-5 sm:p-6 lg:mt-0"
          >
            <p className="display text-xl">{t("labyrinthTitle")}</p>
            <p className="mt-2 text-base leading-relaxed text-[var(--color-paper-dim)]">
              {t("labyrinthBody")}
            </p>
            <p className="mt-3 text-sm font-semibold text-[var(--color-lime-soft)]">
              {t("labyrinthLink")} →
            </p>
          </Link>
        </div>

        <p className="mt-20 max-w-md border-l border-edge pl-4 text-sm text-[var(--color-paper-faint)] sm:mt-28">
          {t("trustLine")}
        </p>
      </div>
    </section>
  );
}

function HowItWorks() {
  const t = useTranslations("how");
  const steps = t.raw("steps") as Step[];

  return (
    <section id="how" className="relative py-28 sm:py-40">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl reveal">
          <h2 className="display type-section">{t("title")}</h2>
          <p className="type-lead measure mt-6 text-[var(--color-paper-dim)]">
            {t("subtitle")}
          </p>
        </div>

        <ol className="mt-14 grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.step}
              className="card card-hover reveal p-7"
              style={{ transitionDelay: `${index * 90}ms` }}
            >
              <span className="display text-4xl text-[color-mix(in_oklab,var(--color-lime-glow)_38%,transparent)]">
                {step.step}
              </span>
              <h3 className="display mt-5 text-xl">{step.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-[var(--color-paper-dim)]">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Features() {
  const t = useTranslations("features");
  const items = t.raw("items") as Feature[];

  return (
    <section id="features" className="relative py-28 sm:py-40">
      {/* Jemná záře, aby sekce nebyla jen plochý tmavý blok */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(55% 40% at 85% 15%, rgba(139,92,246,0.10), transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl reveal">
          <p className="eyebrow">02</p>
          <h2 className="display type-section mt-5">{t("title")}</h2>
          <p className="type-lead measure mt-6 text-[var(--color-paper-dim)]">
            {t("subtitle")}
          </p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <article
              key={item.title}
              className={`card card-hover reveal p-7 ${
                // První karta je jádro produktu, dostane víc prostoru.
                index === 0 ? "lg:col-span-2" : ""
              }`}
              style={{ transitionDelay: `${index * 70}ms` }}
            >
              {/* Číslo na kovové minci místo v kroužku z tenké linky.
                  Vlastnosti jsou to, co se tu prodává, takže smí být
                  hmotné. */}
              <div className="metal metal-coin h-9 w-9 text-sm">
                {index + 1}
              </div>
              <h3 className="display mt-5 text-xl">{item.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-[var(--color-paper-dim)]">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  const t = useTranslations("pricing");
  const tNav = useTranslations("nav");
  const includes = t.raw("includes") as string[];

  return (
    <section id="pricing" className="relative py-28 sm:py-40">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center reveal">
          <p className="eyebrow justify-center">03</p>
          <h2 className="display type-section mt-5">{t("title")}</h2>
          <p className="type-lead measure-wide mx-auto mt-6 text-[var(--color-paper-dim)]">
            {t("subtitle")}
          </p>
        </div>

        <div className="mx-auto mt-14 max-w-2xl">
          <div className="card reveal relative overflow-hidden p-8 sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(163,230,53,0.16), transparent 70%)",
              }}
            />

            <div className="relative flex flex-wrap items-baseline gap-x-3">
              <span className="display text-5xl sm:text-6xl">{t("price")}</span>
              <span className="text-lg text-[var(--color-paper-dim)]">
                {t("period")}
              </span>
            </div>
            <p className="relative mt-2 text-sm text-[var(--color-paper-faint)]">
              {t("yearlyNote")}
            </p>

            <ul className="relative mt-8 space-y-3.5">
              {includes.map((item) => (
                <li key={item} className="flex gap-3 text-base">
                  <svg
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 fill-none stroke-[var(--color-lime-soft)] stroke-[1.8]"
                  >
                    <path
                      d="M4 10.5 8 14.5 16 6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="text-[var(--color-paper-dim)]">{item}</span>
                </li>
              ))}
            </ul>

            <div className="relative mt-9">
              <LandingCta
                primaryLabel={t("cta")}
                primaryHref="/register"
                appLabel={tNav("openApp")}
                fullWidth
              />
            </div>
          </div>

          {/*
            Jednorázová možnost hned pod předplatným, ne schovaná
            v patičce. Část lidí předplatné odmítne ne kvůli ceně, ale
            protože je pravidelné — a ti by jinak odešli s tím, že se
            tu nedá koupit nic jiného.

            Rozdíl je napsaný rovnou a nelichotivě: PDF je snímek.
            Prodat ho někomu, kdo čekal odškrtávání v telefonu, je
            horší než neprodat nic.
          */}
          <Link
            href="/pdf-plans"
            className="card card-hover reveal mt-6 block p-6"
          >
            <span className="display block text-lg">{t("oneOffTitle")}</span>
            <span className="mt-2 block text-base leading-relaxed text-[var(--color-paper-dim)]">
              {t("oneOffBody")}
            </span>
            <span className="mt-3 block text-sm font-medium text-[var(--color-lime-soft)]">
              {t("oneOffCta")} →
            </span>
          </Link>

          {/* Limit AI musí být vysvětlený transparentně, ne schovaný v ToC */}
          <div className="reveal mt-6 rounded-2xl border border-edge-faint bg-surface p-6">
            <h3 className="text-sm font-semibold text-[var(--color-paper)]">
              {t("limitsTitle")}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-paper-faint)]">
              {t("limitsBody")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  const t = useTranslations("finalCta");
  const tNav = useTranslations("nav");

  return (
    <section className="relative py-28 sm:py-40">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="hairline" />
        <div className="mx-auto mt-16 max-w-2xl text-center reveal">
          <h2 className="display type-section">
            {t("title")}
            <br />
            <span className="text-gradient">{t("subtitle")}</span>
          </h2>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <LandingCta
              primaryLabel={t("ctaDemo")}
              secondaryLabel={t("ctaBuy")}
              appLabel={tNav("openApp")}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
