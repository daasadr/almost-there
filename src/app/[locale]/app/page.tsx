import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { endedLoginPath } from "@/lib/auth/ended";
import { Paywall } from "@/components/billing/Paywall";
import { CheckoutPending } from "@/components/billing/CheckoutPending";
import { BudgetNotice } from "@/components/plan/BudgetNotice";
import { WorksheetBubble } from "@/components/extras/WorksheetBubble";
import { DailyMotivation } from "@/components/motivation/DailyMotivation";
import { GoalFinishable } from "@/components/plan/GoalFinishable";
import { NotifyInvite } from "@/components/plan/NotifyInvite";
import { PlanTrigger } from "@/components/plan/PlanTrigger";
import { TodayChecklist } from "@/components/plan/TodayChecklist";
import { PaceCheck } from "@/components/plan/PaceCheck";
import { WeekStrip } from "@/components/plan/WeekStrip";
import { ClaimDemoGoal } from "@/components/plan/ClaimDemoGoal";
import { InstallPrompt } from "@/components/plan/InstallPrompt";
import { GoalDraftNotice } from "@/components/plan/GoalDraftNotice";
import { ReachedMilestones } from "@/components/plan/ReachedMilestones";
import { EarnedRewards } from "@/components/plan/EarnedRewards";
import { UnfinishedTasks } from "@/components/plan/UnfinishedTasks";
import { DeferredTasks } from "@/components/plan/DeferredTasks";
import { DayRollover } from "@/components/plan/DayRollover";
import { TodayGuard } from "@/components/plan/TodayGuard";
import { getAccess } from "@/lib/billing/access";
import { getFinishableGoals } from "@/lib/goals/complete";
import { getDeferred, getOverdue, getToday } from "@/lib/goals/queries";
import { getBehindGoals } from "@/lib/goals/pace";
import { getWeekProgress } from "@/lib/goals/checkin";
import { findClaimableDemo } from "@/lib/goals/claim";
import { cookies, headers } from "next/headers";
import { isStoreApp } from "@/lib/store-app";
import {
  getReachedMilestones,
  getTodaysRewards,
} from "@/lib/goals/milestones";
import { parseIsoDate, toIsoDate, todayIso } from "@/lib/plan/calendar";
import { db } from "@/lib/db";
import Link from "next/link";
import { TRIAL_DAYS } from "@/lib/stripe/plans";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.app" });
  return { title: `${t("title")} — AlmostThere` };
}

/**
 * Zatím rozcestí za přihlášením — potvrzuje, že celý tok funguje.
 * Sem přijde paywall a po něm zakládání cílů a denní checklist.
 */
export default async function AppPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ checkout?: string; day?: string }>;
}) {
  const { locale } = await params;
  const session = await auth();

  // Proxy sem nepřihlášeného nepustí, tohle je druhá pojistka
  // pro případ, že by se sem někdy sáhlo jinou cestou.
  if (!session?.user) redirect(endedLoginPath(locale));

  const t = await getTranslations({ locale, namespace: "auth.app" });
  const tb = await getTranslations({ locale, namespace: "billing" });

  // Z databáze, ne ze session — viz komentář v lib/billing/access.ts.
  const { hasAccess, revoked } = await getAccess(
    session.user.id,
    session.user.issuedAt,
  );

  // Přihlášení vydané před změnou hesla už neplatí — ven a znovu.
  if (revoked) redirect(endedLoginPath(locale));

  // Návrat od pokladny. Sama o sobě tahle adresa nic neodemyká, jen mění
  // to, co uživatel po návratu uvidí — otevřít si ji může kdokoliv.
  const { checkout, day } = await searchParams;

  // Datum z adresy. Ověřuje se tvarem, ne důvěrou — cizí hodnota by
  // jinak propadla až do dotazu.
  const selectedDay = /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") ? day : undefined;

  // Aplikace stažená z obchodu se pozná podle podpisu v hlavičce. Tahle
  // stránka je stejně dynamická kvůli přihlášení, takže se nic neztrácí.
  const storeApp = isStoreApp(await headers());

  /**
   * Veřejná půlka podpisového klíče pro oznámení. Bez nastavených klíčů
   * se nabídka neukáže — nabízet funkci, která by mlčky nefungovala, je
   * horší než ji nemít.
   */
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY ?? "";


  const account = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      stripeSubscriptionId: true,
      subscriptionEndsAt: true,
      subscriptionCancelAtPeriodEnd: true,
      subscriptionSource: true,
      // Pro myšlenku na den, která se ukazuje i bez předplatného.
      createdAt: true,
      timezone: true,
      motivationPlacement: true,
      // Nabídka zapnout ranní myšlenku se ukáže jen tomu, kdo ji nemá.
      notifyMode: true,
      // Pro rozhodnutí, jestli nabídnout zkušební období.
      subscriptionStatus: true,
      /**
       * Ověření adresy z databáze, ne z přihlašovacího tokenu.
       *
       * Ze stejného důvodu jako stav předplatného: mění se mimo přihlášení.
       * Uživatel klikne na odkaz v e-mailu — často v telefonu, zatímco
       * aplikaci má otevřenou na počítači — a token o tom nemá jak vědět.
       * Výzva „ověř si adresu" by mu pak svítila až třicet dní, do vypršení
       * tokenu, i když je adresa dávno ověřená.
       */
      emailVerified: true,
    },
  });


  /*
   * Aktuální čas se čte tady, ne uprostřed vykreslování.
   *
   * `Date.now()` v těle komponenty je nečistá funkce — výsledek se liší
   * při každém zavolání. U serverové komponenty na tom nezáleží, protože
   * se vykreslí jednou za požadavek, ale je to zvyk, který se u klientské
   * komponenty vymstí: React si může vykreslení zopakovat a dostat pokaždé
   * jiný výsledek.
   */
  /**
   * Do kdy by běžela zkouška, kdyby ji člověk začal teď.
   *
   * Počítá se tady, na serveru, a do paywallu jde hotové datum — viz
   * komentář u `Paywall`. Nabízí se jen tomu, kdo předplatné nikdy
   * neměl; kdo ho zrušil, zkoušku už dostal.
   */
  const trialEndsOn =
    account && account.subscriptionStatus === "NONE" && !account.stripeSubscriptionId
      ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(
          new Date(Date.now() + TRIAL_DAYS * 86_400_000),
        )
      : undefined;

  const complimentaryEndingSoon =
    account?.subscriptionSource === "COMPLIMENTARY" &&
    account.subscriptionEndsAt !== null &&
    account.subscriptionEndsAt.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000;

  return (
    <section className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <WorksheetBubble />

      <h1 className="display mt-8 text-3xl sm:text-4xl">
        {t("welcome", { name: session.user.name ?? session.user.email ?? "" })}
      </h1>

      {!account?.emailVerified && (
        <div className="mt-8 rounded-2xl border border-amber-400/25 bg-amber-400/5 p-5">
          <h2 className="text-sm font-semibold text-[var(--color-warn)]">
            {t("verifyTitle")}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-warn)]">
            {t("verifyBody")}
          </p>
        </div>
      )}

      {/*
        Přidělený přístup se blíží ke konci.

        Dřív přístup prostě jednoho rána zmizel a člověk nechápal, co se
        stalo — na účtu mu do té doby svítilo „Aktivní“. Kdo dostal něco
        darem, má mít čas se rozhodnout, jestli bude pokračovat, a hlavně
        vědět, že o rozdělané cíle nepřijde.

        Týden dopředu je dost na rozmyšlenou a málo na to, aby si toho
        člověk přestal všímat.
      */}
      {hasAccess && complimentaryEndingSoon && account?.subscriptionEndsAt && (
          <div className="mt-8 rounded-2xl border border-amber-400/25 bg-amber-400/5 p-5">
            <h2 className="text-sm font-semibold text-[var(--color-warn)]">
              {t("endingTitle")}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-warn)]">
              {t("endingBody", {
                date: new Intl.DateTimeFormat(locale, {
                  dateStyle: "long",
                }).format(account.subscriptionEndsAt),
              })}
            </p>
          </div>
        )}

      {/* Zaplaceno, ale potvrzení od Stripu ještě nedorazilo. Místo paywallu
          ukážeme, že se čeká — jinak by to vypadalo, že platba propadla. */}
      {!hasAccess && checkout === "success" && (
        <div className="mt-8 rounded-2xl border border-[color-mix(in_oklab,var(--color-lime-glow)_35%,transparent)] bg-[color-mix(in_oklab,var(--color-lime-glow)_8%,transparent)] p-5 sm:p-6">
          <h2 className="display text-lg">{tb("successTitle")}</h2>
          <p className="mt-1.5 text-base leading-relaxed text-[var(--color-paper-dim)]">
            {tb("successBody")}
          </p>
          <CheckoutPending />
        </div>
      )}

      {/* V aplikaci z obchodu se místo paywallu ukáže vysvětlení a odkaz
          na demo. Placení mimo obchod tam nabízet nesmíme — viz
          lib/store-app.ts — ale nechat uživatele u holé věty, že se tu
          předplatné nespravuje, znamenalo poslat ho do slepé uličky.
          Demo je jediné, co s bezplatným účtem opravdu má, a musí být
          vidět. */}
      {!hasAccess && checkout !== "success" && storeApp && (
        <div className="mt-8 rounded-2xl border border-edge bg-surface p-5 sm:p-6">
          <h2 className="display text-lg">{tb("freeTitle")}</h2>
          <p className="mt-1.5 text-base leading-relaxed text-[var(--color-paper-dim)]">
            {tb("freeBody")}
          </p>
          <Link href={`/${locale}/demo`} className="btn-primary mt-5 inline-block">
            {tb("demoCta")}
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-[var(--color-paper-faint)]">
            {tb("freeStoreNote")}
          </p>
        </div>
      )}

      {/* Dokud není zaplaceno, je paywall to hlavní na stránce. */}
      {!hasAccess && checkout !== "success" && !storeApp && (
        <div className="mt-8">
          {checkout === "cancelled" && (
            <div className="mb-4 rounded-2xl border border-edge p-5">
              <h2 className="text-sm font-semibold text-[var(--color-paper)]">
                {tb("cancelledTitle")}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-paper-dim)]">
                {tb("cancelledBody")}
              </p>
            </div>
          )}
          <Paywall trialEndsOn={trialEndsOn} />

          {/* Kdo si není jistý, nemá odejít pryč — demo je levnější
              způsob, jak se rozhodnout, než zavřená záložka. */}
          <p className="mt-5 text-center text-sm leading-relaxed text-[var(--color-paper-faint)]">
            {tb("demoHint")}{" "}
            <Link
              href={`/${locale}/demo`}
              className="text-[var(--color-lime-soft)] underline underline-offset-4"
            >
              {tb("demoCta")}
            </Link>
          </p>
        </div>
      )}

      {/* Vlastní obsah aplikace. Bez předplatného se nenačítá vůbec —
          nemá cenu sahat do databáze pro data, která se nezobrazí. */}
      {/* Rozepsaný cíl patří nad všechno ostatní — kdo ho má, přišel se
          k němu nejspíš vrátit. Vykresluje se až v prohlížeči, koncept
          je uložený u uživatele a server o něm neví. */}
      {hasAccess && <GoalDraftNotice />}

      {/*
        Myšlenka na den i bez předplatného.

        Uvnitř plánu se vykresluje taky, ale ten se bez zaplacení nenačítá
        vůbec — a myšlenka na den není to, co se platí. Text má veřejnou
        stránku, dá se poslat dál a je to jediná věc, kvůli které má smysl
        se sem vracet i bez cíle. Zamykat ji by bylo jen na obtíž.
      */}
      {/*
        Nabídka zapnout ranní myšlenku.

        Nastavení připomínek sedí v „Důležitých nastaveních“ a kdo tam
        nezabloudí, nedozví se o nich — přitom je to jediná věc, která
        člověka do aplikace vrací sama od sebe. Ukáže se jen tomu, kdo
        je vypnuté má, a jen dokud ji jednou neodmítne.
      */}
      {account?.notifyMode === "OFF" && vapidPublicKey && (
        <div className="mt-8">
          <NotifyInvite vapidPublicKey={vapidPublicKey} />
        </div>
      )}

      {!hasAccess && account && account.motivationPlacement !== "OFF" && (
        <div className="mt-8">
          <DailyMotivation
            locale={locale}
            startedAt={account.createdAt}
            today={parseIsoDate(todayIso(account.timezone))}
          />
        </div>
      )}

      {hasAccess && (
        <div className="mt-10 space-y-10">
          {/* Hotový plán z dema má přednost před vším ostatním: uživatel
              právě zaplatil a tohle je nejrychlejší cesta k tomu, aby
              aplikaci hned na něco použil. */}
          <ClaimDemo userId={session.user.id} />
          <BudgetNotice userId={session.user.id} locale={locale} />
          {/* Ukáže se jen tehdy, když prohlížeč instalaci skutečně nabízí —
              jinak se nevykreslí vůbec. */}
          <InstallPrompt />
          <Today userId={session.user.id} locale={locale} day={selectedDay} />
        </div>
      )}

    </section>
  );
}

/** Nabídka převzít cíl z dema, pokud v prohlížeči zůstal odkaz. */
async function ClaimDemo({ userId }: { userId: string }) {
  const jar = await cookies();
  const demo = await findClaimableDemo(jar.get("demoGoal")?.value);
  if (!demo) return null;

  const profile = await db.user.findUnique({
    where: { id: userId },
    select: { dailyCapacityMinutes: true },
  });

  return (
    <ClaimDemoGoal
      title={demo.title}
      targetDate={toIsoDate(demo.targetDate)}
      periodCount={demo.periodCount}
      dailyCapacityMinutes={profile?.dailyCapacityMinutes ?? 60}
    />
  );
}

/**
 * Dnešní checklist.
 *
 * Když na dnešek úkoly nejsou, spustí se dorozpad. Prázdný den totiž může
 * znamenat dvě věci — buď je podle plánu volno, nebo se ještě nerozepsal —
 * a uživatel ten rozdíl sám nepozná.
 */
async function Today({
  userId,
  locale,
  day,
}: {
  userId: string;
  locale: string;
  /** Zobrazovaný den. Bez něj dnešek. */
  day?: string;
}) {
  const t = await getTranslations({ locale, namespace: "plan.today" });
  const tWeek = await getTranslations({ locale, namespace: "plan.week" });

  const profile = await db.user.findUnique({
    where: { id: userId },
    // `createdAt` kvůli myšlence na den: řadí se podle toho, kolikátý
    // den uživatel aplikaci má, ne podle kalendáře.
    select: {
      timezone: true,
      imagesBelowTasks: true,
      createdAt: true,
      motivationPlacement: true,
    },
  });
  const timezone = profile?.timezone ?? "Europe/Prague";
  const [today, overdue, deferred, behind, reached, earned, finishable] =
    await Promise.all([
      getToday(userId, timezone, day),
      getOverdue(userId, timezone),
      getDeferred(userId),
      getBehindGoals(userId, timezone),
      getReachedMilestones(userId),
      getTodaysRewards(userId, timezone),
      getFinishableGoals(userId),
    ]);

  const week = await getWeekProgress(userId, timezone, today.date);

  // Prohlíží si uživatel jiný den? Pak ho na dnešek nepřepínáme.
  const showingToday = !day || day === todayIso(timezone);

  /**
   * Myšlenka na den. Vykresluje se jednou, umístí se podle volby.
   *
   * Jen na dnešku: při listování do minulosti by u starého dne visela
   * dnešní myšlenka a nešlo by poznat, ke kterému dni patří.
   */
  const motivation = showingToday
    ? (profile?.motivationPlacement ?? "BELOW")
    : "OFF";

  const motivationCard = profile ? (
    <DailyMotivation
      locale={locale}
      startedAt={profile.createdAt}
      today={parseIsoDate(today.date)}
    />
  ) : null;

  const heading = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${today.date}T12:00:00Z`));

  return (
    <section>
      {/* Appka na ploše nemá tlačítko pro obnovení. Kdo ji nechá otevřenou
          přes noc, uviděl by ráno včerejšek i s odškrtanými úkoly. */}
      {showingToday ? (
        <DayRollover renderedDay={today.date} timeZone={timezone} />
      ) : day ? (
        /* A naopak: kdo na jiný den přišel zvenčí, ten na něj nechtěl.
           Typicky mu prohlížeč obnovil včerejší záložku. */
        <TodayGuard locale={locale} day={day} />
      ) : null}

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="display text-2xl">{t("title")}</h2>
        <span className="text-sm text-[var(--color-paper-faint)]">
          {heading}
        </span>
      </div>

      {day && day !== todayIso(timezone) && (
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-edge px-4 py-2.5 text-sm text-[var(--color-paper-dim)]">
          <span>{tWeek("otherDay", { date: heading })}</span>
          <Link
            href={`/${locale}/app`}
            className="font-medium text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
          >
            {tWeek("backToToday")}
          </Link>
        </p>
      )}

      {/* Týden jako navigace i jako přehled. Kliknutím se dá vrátit do
          minulých dnů a nahlédnout do už rozfázovaných budoucích. */}
      <div className="mt-5">
        <WeekStrip days={week} selected={today.date} locale={locale} />
      </div>

      {/* Proužek třiceti dní tu býval taky, hned pod týdenním. Dvě řady
          okének nad sebou ale dělaly ze začátku stránky změť a týdenní
          proužek sám o sobě stačí — delší běh si člověk otevře
          v kalendáři, kde na něj je místo. */}

      <div className="mt-5 space-y-4">
        {/*
          Dotažený cíl má přednost před vším ostatním.

          Je to jediná chvíle, kdy se něco povedlo celé — a dřív se
          neukázala vůbec. Cíl doběhl, poslední úkol se odškrtl,
          aplikace mlčky jela dál a uživatelka si toho týden nevšimla.
          Nabídka existovala, ale jen na stránce cíle, kam se v posledním
          týdnu nikdo nedívá.
        */}
        {showingToday && <GoalFinishable goals={finishable} />}

        <EarnedRewards rewards={earned} />

        {/* Dosažený milník má přednost před vším ostatním — je to jediná
            dobrá zpráva na stránce a schovat ji pod seznam úkolů by z ní
            udělalo poznámku pod čarou. */}
        <ReachedMilestones
          milestones={reached.map((milestone) => ({
            id: milestone.id,
            title: milestone.title,
            targetDate: milestone.targetDate.toISOString(),
            rewardText: milestone.rewardText,
            summary: milestone.timeBlock?.summary ?? null,
            goalTitle: milestone.goal.title,
            goalColor: milestone.goal.color,
          }))}
        />

        {/*
          Myšlenka na den nahoře — jen když si to uživatel takhle přeje.
          Výchozí je dole: je to delší text a nahoře by odsunul úkoly pod
          okraj obrazovky. Viz `motivationPlacement`.
        */}
        {motivation === "ABOVE" && motivationCard}

        {/*
          Tyhle tři mluví o „teď“, ne o zobrazeném dni — nabídka
          přeplánování, nedodělky z minulých dnů a odložené úkoly.

          Při listování do minulosti se proto neukazují. Bylo to matoucí:
          u dne, na který žádné úkoly nebyly, svítilo „z předchozích dnů
          se tři věci nedotáhly“ a nedalo se poznat, jestli se to týká
          toho dne, nebo dneška.
        */}
        {showingToday && (
          <>
            {/* Nejdřív nabídka přeplánování: když se cíl rozešel se
                skutečností, nemá cenu odškrtávat úkoly ze starého plánu. */}
            {behind.map((goal) => (
              <PaceCheck
                key={goal.goalId}
                goalId={goal.goalId}
                goalTitle={goal.title}
                goalColor={goal.color}
                missedDays={goal.missedDays}
                completionRate={goal.completionRate}
                unfinishedPast={goal.unfinishedPast}
                debtDays={goal.debtDays}
                catchUpDate={toIsoDate(goal.catchUpDate)}
                targetDate={toIsoDate(goal.targetDate)}
                suggestedDate={toIsoDate(goal.suggestedDate)}
                catchUpFailed={goal.catchUpFailed}
              />
            ))}

            {/* Nedodělky z minulých dnů: kdo je má, má je vidět dřív,
                než začne odškrtávat další. */}
            {overdue.length > 0 && <UnfinishedTasks tasks={overdue} />}

            <DeferredTasks tasks={deferred} />
          </>
        )}

        {today.goalsNeedingPlan.length > 0 && (
          <PlanTrigger goalIds={today.goalsNeedingPlan.map((goal) => goal.id)} />
        )}

        {today.tasks.length > 0 ? (
          <TodayChecklist
            tasks={today.tasks}
            daySeed={daySeed(today.date)}
            dailyImages={today.dailyImages}
            imagesBelow={profile?.imagesBelowTasks ?? false}
          />
        ) : (
          today.goalsNeedingPlan.length === 0 && (
            <div className="card p-6">
              <p className="text-base text-[var(--color-paper)]">
                {t("empty")}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-paper-dim)]">
                {t("emptyBody")}
              </p>
            </div>
          )
        )}

        {/* Výchozí poloha: pod úkoly. Cesta k odškrtávání zůstane krátká
            a myšlenka na den čeká pod ní na toho, kdo o ni stojí. */}
        {motivation === "BELOW" && motivationCard}
      </div>
    </section>
  );
}

/**
 * Číslo dne pro výběr dnešní pochvaly.
 *
 * Počítá se z data, ne z náhody — jeden den, jedna hláška. Zároveň se
 * tím vyhneme rozdílu mezi tím, co vykreslí server a co klient.
 */
function daySeed(isoDate: string): number {
  return Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000);
}

