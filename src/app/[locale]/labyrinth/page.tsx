import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Labyrinth } from "@/components/labyrinth/Labyrinth";
import { optionalUser } from "@/lib/api/guard";
import { contentFor } from "@/lib/labyrinth/content";
import { loadWalk } from "@/lib/labyrinth/server";
import { localeAlternates, pageSocial } from "@/lib/seo/metadata";
import { locales, type Locale } from "@/i18n/routing";

/**
 * Labyrint — hledání cíle pro toho, kdo ho neumí pojmenovat.
 *
 * Veřejná stránka bez přihlášení. Je to nejlepší branka do aplikace,
 * jakou máme: člověk přijde, protože neví, a odchází s cílem, který si
 * chce nechat naplánovat.
 *
 * Obsah zastavení se vybírá tady, na serveru, a posílá se do prohlížeče
 * jen v jednom jazyce. Zastavení běží v prohlížeči a klientské
 * komponenty dostávají jen vyjmenované oddíly překladů — obsah ve třech
 * jazycích by tam chodil zbytečně a chybějící oddíl by se neprojevil
 * jako chyba, jen by se místo textu ukázal holý klíč.
 */

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "labyrinth.meta" });

  return {
    title: `${t("title")} — AlmostThere`,
    description: t("description"),
    alternates: localeAlternates(locale, "/labyrinth"),
    ...pageSocial({
      locale,
      path: "/labyrinth",
      title: t("title"),
      description: t("description"),
      // Zatím obecný náhled webu. Vlastní se dá dokreslit v `npm run og`,
      // až bude jasné, jak se labyrint bude jmenovat v rozhraní.
      image: `/og-${locale}.png`,
    }),
  };
}

export default async function LabyrinthPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await optionalUser();
  const stored = user ? await loadWalk(user.id) : null;

  return (
    <section className="mx-auto max-w-2xl px-5 py-16 sm:px-8 sm:py-24">
      <Labyrinth
        content={contentFor(locale as Locale)}
        locale={locale}
        signedIn={Boolean(user)}
        accountWalk={stored?.walk ?? null}
        accountWalkId={stored?.id ?? null}
      />
    </section>
  );
}
