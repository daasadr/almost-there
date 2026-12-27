import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { endedLoginPath } from "@/lib/auth/ended";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ReportProblem } from "@/components/account/ReportProblem";
import { CancelSubscription } from "@/components/billing/CancelSubscription";
import { UsageMeter } from "@/components/plan/UsageMeter";
import { isAdminEmail } from "@/lib/admin/guard";
import { getAccess } from "@/lib/billing/access";
import { db } from "@/lib/db";
import { isStoreApp } from "@/lib/store-app";
import { FreeAccountNotice } from "@/components/billing/FreeAccountNotice";
import { priceFor } from "@/lib/stripe/plans";
import type { Locale } from "@/i18n/routing";

/**
 * Účet: co uživatel platí, kolik spotřeboval a jak odejít.
 *
 * Dřív to viselo pod denním plánem, kam se nikdo nescrolloval a kde to
 * působilo nepatřičně. Vlastní stránka je struktura, kterou lidé znají
 * odjinud a čekají ji.
 *
 * Dostupná i bez předplatného — právě tady se dá zjistit, co se s účtem
 * děje, a odhlásit se.
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.app" });
  return {
    title: `${t("accountTitle")} — AlmostThere`,
    robots: { index: false, follow: false },
  };
}

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await auth();
  if (!session?.user) redirect(endedLoginPath(locale));

  const t = await getTranslations({ locale, namespace: "auth.app" });
  const tPlan = await getTranslations({ locale, namespace: "plan.nav" });

  // Nabídka zaplacení se v aplikaci z obchodu nahrazuje odkazem na demo.
  const storeApp = isStoreApp(await headers());

  const { status, hasAccess, revoked } = await getAccess(
    session.user.id,
    session.user.issuedAt,
  );
  if (revoked) redirect(endedLoginPath(locale));

  const billing = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      stripeSubscriptionId: true,
      subscriptionEndsAt: true,
      // Kvůli upozornění, do kdy běží zkušební období.
      subscriptionStatus: true,
      subscriptionCancelAtPeriodEnd: true,
      subscriptionSource: true,
    },
  });

  const tBilling = await getTranslations({ locale, namespace: "billing" });

  const tSettings = await getTranslations({
    locale,
    namespace: "plan.settings",
  });

  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: "long" });

  return (
    <section className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <h1 className="display mt-8 text-3xl">{t("accountTitle")}</h1>

      {/*
        Bez předplatného je tohle druhé místo, kam se cesta k zaplacení
        musí dostat.

        Nabídka stojí jen na denním přehledu, a kdo z něj odejde sem, ji
        ztratí z očí — pak už se k ní proklikává a hledá. Bez předplatného
        přitom aplikace neumí nic než demo, takže dokud není zaplaceno,
        má tahle nabídka být vidět všude.

        V aplikaci z obchodu se místo toho ukazuje odkaz na demo. Placení
        mimo obchod tam nabízet nesmíme — viz lib/store-app.ts.
      */}
      {!hasAccess && (
        <FreeAccountNotice locale={locale} storeApp={storeApp} />
      )}

      {/*
        Nastavení nahoru a výrazně.

        Denní kapacita, odpočinek, časové pásmo, odměny a připomínky —
        z toho se staví každý plán a podle toho chodí oznámení. Viselo to
        dole u odhlášení jako bledý odkaz vedle „Návodu“, kde to vypadalo
        jako další stránka s vysvětlováním. Nikdo to nenašel, a přitom je
        to jediná věc na téhle stránce, kterou člověk opravdu nastavuje.
      */}
      <Link
        href={`/${locale}/app/settings`}
        className="card card-hover mt-6 flex items-start gap-4 border-l-[3px] border-l-[var(--color-lime-soft)] p-5 sm:p-6"
      >
        <span
          aria-hidden="true"
          className="mt-0.5 text-xl leading-none text-[var(--color-lime-soft)]"
        >
          ⚙
        </span>
        <span className="min-w-0">
          <span className="display block text-lg">{tSettings("title")}</span>
          <span className="mt-1 block text-sm leading-relaxed text-[var(--color-paper-dim)]">
            {tSettings("subtitle")}
          </span>
        </span>
      </Link>

      <div className="card mt-6 p-6 sm:p-8">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[var(--color-paper-faint)]">
              {t("accountEmail")}
            </dt>
            <dd className="mt-1 text-[var(--color-paper)]">
              {session.user.email}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--color-paper-faint)]">
              {t("accountPlan")}
            </dt>
            <dd className="mt-1 text-[var(--color-paper)]">
              {/*
                U přiděleného přístupu nestačí napsat „Aktivní“.

                Přidělený přístup má často datum konce, ale uživatel ho
                dosud neviděl nikde — jen v administraci. Na účtu mu
                svítilo „Aktivní“ a jednoho rána mu aplikace bez varování
                zamkla cíle. Kdo něco dostal darem, má aspoň vědět, do kdy.
              */}
              {billing?.subscriptionSource === "COMPLIMENTARY" ? (
                <>
                  {t("complimentaryLabel")}{" "}
                  <span className="text-[var(--color-paper-dim)]">
                    {billing.subscriptionEndsAt
                      ? t("complimentaryUntil", {
                          date: formatDate.format(billing.subscriptionEndsAt),
                        })
                      : t("complimentaryOpen")}
                  </span>
                </>
              ) : (
                t(`plan.${status}`)
              )}
            </dd>
          </div>
        </dl>

        {/*
          Zkušební období s konkrétním datem a částkou.

          Že se to samo změní v placené, se člověk dozví u pokladny —
          jenže to je jedna věta ve chvíli, kdy se soustředí na kartu.
          Tady to má stát celý týden, kdykoliv se na účet podívá.
        */}
        {billing?.subscriptionStatus === "TRIAL" &&
          billing.subscriptionEndsAt && (
            <div className="mt-7 rounded-xl border border-[color-mix(in_oklab,var(--color-lime-glow)_30%,transparent)] bg-[color-mix(in_oklab,var(--color-lime-glow)_7%,transparent)] p-4">
              <p className="display text-sm">{tBilling("trialTitle")}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-paper-dim)]">
                {tBilling("trialBody", {
                  date: formatDate.format(billing.subscriptionEndsAt),
                  amount: priceFor(locale as Locale, "monthly").amount,
                })}
              </p>
            </div>
          )}

        {hasAccess && (
          <div className="mt-7 border-t border-edge-faint pt-6 text-sm">
            <UsageMeter userId={session.user.id} locale={locale} />
          </div>
        )}

        {/* Zrušit předplatné musí jít z aplikace, ne jen ve Stripu.
            U přiděleného přístupu není co vypovídat. */}
        {billing?.stripeSubscriptionId && (
          <div className="mt-7 border-t border-edge-faint pt-6">
            <CancelSubscription
              endsAt={billing.subscriptionEndsAt?.toISOString() ?? null}
              cancelAtPeriodEnd={billing.subscriptionCancelAtPeriodEnd}
            />
          </div>
        )}
      </div>

      {/* Hlášení závad. Nenápadné, ale k nalezení — a nad odhlášením,
          protože kdo odchází naštvaný, projde kolem něj. */}
      <ReportProblem />

      <div className="mt-8 flex flex-wrap items-center gap-6">
        <SignOutButton label={t("signOut")} />

        {/* Návod patří i sem, ne jen do patičky webu. Kdo si něčím není
            jistý, hledá pomoc v aplikaci, ne na úvodní stránce. */}
        <Link
          href={`/${locale}/guide`}
          className="text-sm text-[var(--color-paper-faint)] hover:text-[var(--color-paper)]"
        >
          {tPlan("guide")}
        </Link>

        {/* Odkaz vidí jen správce. Stránka si oprávnění stejně ověřuje
            sama — tohle je pohodlí, ne ochrana. */}
        {isAdminEmail(session.user.email) && (
          <Link
            href={`/${locale}/administratorka`}
            className="text-sm text-[var(--color-paper-faint)] hover:text-[var(--color-paper)]"
          >
            Správa uživatelů
          </Link>
        )}
      </div>
    </section>
  );
}
