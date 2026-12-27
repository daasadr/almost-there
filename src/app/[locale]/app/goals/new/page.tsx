import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { endedLoginPath } from "@/lib/auth/ended";
import { GoalForm } from "@/components/plan/GoalForm";
import { FreeAccountNotice } from "@/components/billing/FreeAccountNotice";
import { getAccess } from "@/lib/billing/access";
import { db } from "@/lib/db";
import { hasProfile, PROFILE_SELECT, profileFromRow } from "@/lib/profile/fields";
import { isStoreApp } from "@/lib/store-app";
import { templateById } from "@/content/templates";
import { importanceFromWeight } from "@/lib/goals/planner";
import { toIsoDate } from "@/lib/plan/calendar";
import { loadWalkById } from "@/lib/labyrinth/server";
import { BudgetNotice } from "@/components/plan/BudgetNotice";
import { matchTemplate, prefillFromWalk } from "@/lib/labyrinth/handoff";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "plan.form" });
  return { title: `${t("title")} — AlmostThere` };
}

export default async function NewGoalPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    from?: string;
    template?: string;
    redo?: string;
    labyrinth?: string;
  }>;
}) {
  const { locale } = await params;
  const { from, template: templateId, redo, labyrinth } = await searchParams;
  const session = await auth();
  if (!session?.user) redirect(endedLoginPath(locale));

  const { hasAccess, revoked } = await getAccess(
    session.user.id,
    session.user.issuedAt,
  );
  if (revoked) redirect(endedLoginPath(locale));

  /**
   * Bez předplatného se formulář nenabízí — vyplnit ho a až pak narazit
   * na placení by bylo horší než říct to rovnou. Dřív se tu ale mlčky
   * přesměrovávalo na dnešek, takže tlačítko „nový cíl“ vypadalo, že
   * nedělá nic. Kontrola je stejně i v API, tohle je jen o tom, aby
   * stránka dávala smysl.
   */
  if (!hasAccess) {
    const tb = await getTranslations({ locale, namespace: "billing" });
    return (
      <section className="mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-14">
        <FreeAccountNotice
          locale={locale}
          storeApp={isStoreApp(await headers())}
          reason={tb("freeNewGoalReason")}
        />
      </section>
    );
  }

  /**
   * Barvy rozebrané běžícími cíli. Nezakazují se, jen se u nich ukáže,
   * kdo je má — u pěti cílů si nikdo nepamatuje, co je volné.
   */
  const running = await db.goal.findMany({
    where: { userId: session.user.id, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { title: true, color: true },
  });

  const usedColors: Record<string, string> = {};
  for (const goal of running) {
    // První cíl s tou barvou vyhrává — u dalších by se název jen přepsal.
    usedColors[goal.color] ??= goal.title;
  }

  // Kapacita se ve formuláři jen ukazuje — nastavuje se v předvolbách,
  // ale je to nejsilnější vstup do plánu a nemá být neviditelná.
  const prefs = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: {
      ...PROFILE_SELECT,
      dailyCapacityMinutes: true,
      restFrequency: true,
      reflectionMinutesDay: true,
    },
  });
  // Formulář potřebuje vědět jen to, jestli je co použít — text profilu
  // do prohlížeče kvůli zaškrtávátku posílat netřeba.
  const profileFilled = hasProfile(profileFromRow(prefs));

  const t = await getTranslations({ locale, namespace: "plan.form" });

  /**
   * Navazuje tenhle cíl na dotažený?
   *
   * Po oslavě chce člověk někdy pokračovat, jen trochu jinam — po kurzu
   * skicování se pustit do krajiny. Rozšířit původní cíl by znamenalo
   * vzít zpátky jeho dotažení; navazující ho nechá být a jen z něj
   * vyjde.
   *
   * Praktický užitek je ve výchozím bodě: plán nezačíná od nuly, protože
   * ví, kde ten člověk po předchozím cíli skončil. To je u dovednostních
   * cílů ten nejsilnější vstup, jaký model může dostat.
   *
   * Cizí cíl se nenačte — `userId` v podmínce. Jinak by šlo přetáhnout
   * si do svého plánu cizí text.
   */
  const source = from
    ? await db.goal.findFirst({
        where: { id: from, userId: session.user.id, status: "COMPLETED" },
        select: { id: true, title: true, restatement: true, completionNote: true },
      })
    : null;

  /**
   * Zakládá se cíl ze šablony?
   *
   * Předvyplněný název a termín jsou jen pohodlí. To podstatné je, že
   * se `id` donese až do API, kde se podle něj dohledá odborný pokyn
   * pro model — ten uživatel nevidí a sám by ho nenapsal.
   *
   * Neznámé `id` se tiše ignoruje. Šablona se může přestat nabízet
   * a starý odkaz zůstane v oběhu; prázdný formulář je lepší než
   * stránka, která se nenajde.
   */
  /**
   * Plánuje se tenhle cíl znovu?
   *
   * Když plán vyjde špatně — málo času, špatně popsaný výchozí bod —
   * nedá se opravit. Úprava směru mění cestu, ne termín, a přepočet po
   * skluzu se nabídne až při skluzu a datum si určí sám. Zbývalo tedy
   * založit cíl znovu a vyplnit celý formulář od začátku, což při pěti
   * polích a třech odpovědích ze šablony nikdo dvakrát dělat nebude.
   *
   * Tohle vezme, co už je uložené, a nabídne to k úpravě. Předvyplňuje
   * se všechno, i termín a důležitost — hledá se tu obvykle právě ta
   * jedna věc, která byla špatně.
   *
   * Cizí cíl se nenačte, `userId` je v podmínce.
   */
  const previous = redo
    ? await db.goal.findFirst({
        where: { id: redo, userId: session.user.id },
        select: {
          id: true,
          title: true,
          description: true,
          startingPoint: true,
          targetDate: true,
          priorityWeight: true,
          color: true,
          templateId: true,
          _count: { select: { tasks: { where: { status: "DONE" } } } },
        },
      })
    : null;

  /**
   * Přišel ten cíl z labyrintu?
   *
   * Z adresy jde jen `id` průchodu, ne text — cíle v adrese by skončily
   * v historii prohlížeče a v logu nginxu. Cizí průchod se nenačte,
   * `userId` je v podmínce.
   */
  const walk =
    labyrinth && labyrinth !== "browser" && labyrinth.length <= 40
      ? await loadWalkById(session.user.id, labyrinth)
      : null;
  const fromLabyrinthFields = walk ? prefillFromWalk(walk.walk) : null;
  const fromLabyrinth = fromLabyrinthFields
    ? { ...fromLabyrinthFields, labyrinthId: walk!.id }
    : null;

  /*
   * Šablona u cíle z labyrintu se dohledává podle názvu.
   *
   * Nese odborný pokyn pro model, takže když sedí, je to ten nejlepší
   * vstup, jaký plán může dostat. Když nesedí, je horší než žádná —
   * plán by se řídil pokynem o jiném oboru. Hledání je proto
   * opatrné a pochybnost znamená nic (viz `matchTemplate`).
   */
  const labyrinthTemplateId = fromLabyrinth
    ? matchTemplate(fromLabyrinth.title, locale as Locale)
    : undefined;

  const template = templateId
    ? templateById(templateId)
    : previous?.templateId
      ? templateById(previous.templateId)
      : labyrinthTemplateId
        ? templateById(labyrinthTemplateId)
        : undefined;
  const templateText = template?.text[locale as Locale];


  const prefill = source
    ? {
        title: source.title,
        startingPoint: [source.restatement, source.completionNote]
          .filter(Boolean)
          .join("\n\n"),
        continuesFromId: source.id,
      }
    : undefined;

  return (
    <section className="mx-auto max-w-2xl px-5 py-16 sm:px-8 sm:py-24">
      <Link
        href={`/${locale}/app/goals`}
        className="text-sm text-[var(--color-paper-faint)] hover:text-[var(--color-paper)]"
      >
        ← {t("cancel")}
      </Link>

      <h1 className="display mt-6 text-3xl sm:text-4xl">{t("title")}</h1>
      <p className="mt-3 text-base leading-relaxed text-[var(--color-paper-dim)]">
        {t("subtitle")}
      </p>

      {/* Zkoušející tu vidí, kolik plánů mu zbývá, dřív než jeden spotřebuje.
          Ostatním se upozornění ukáže až u konce měsíčního limitu. */}
      <div className="mt-8">
        <BudgetNotice userId={session.user.id} locale={locale} />
      </div>

      <div className="card mt-8 p-6 sm:p-8">
        <GoalForm
          planning={{
            dailyCapacityMinutes: prefs.dailyCapacityMinutes,
            restFrequency: prefs.restFrequency,
            reflectionMinutesDay: prefs.reflectionMinutesDay,
          }}
          hasProfile={profileFilled}
          usedColors={usedColors}
          prefill={
            fromLabyrinth
              ? fromLabyrinth
              : previous
              ? {
                  title: previous.title,
                  description: previous.description ?? undefined,
                  startingPoint: previous.startingPoint ?? undefined,
                  targetDate: toIsoDate(previous.targetDate),
                  importance: importanceFromWeight(previous.priorityWeight),
                  color: previous.color,
                }
              : templateText
                ? { title: templateText.goal }
                : prefill
          }
          replaces={
            previous
              ? { id: previous.id, title: previous.title, done: previous._count.tasks }
              : undefined
          }
          template={
            template && templateText
              ? { id: template.id, questions: templateText.questions }
              : undefined
          }
        />
      </div>
    </section>
  );
}
