import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { endedLoginPath } from "@/lib/auth/ended";
import { DeleteGoalButton } from "@/components/plan/DeleteGoalButton";
import { GoalImages } from "@/components/plan/GoalImages";
import { MAX_IMAGES_PER_GOAL } from "@/lib/uploads/images";
import { GoalStatusControls } from "@/components/plan/GoalStatusControls";
import { GoalFinale } from "@/components/plan/GoalFinale";
import { Milestones } from "@/components/plan/Milestones";
import { PaceCheck } from "@/components/plan/PaceCheck";
import { PlanTree } from "@/components/plan/PlanTree";
import { PlanTrigger } from "@/components/plan/PlanTrigger";
import { SteerGoal } from "@/components/plan/SteerGoal";
import { GoalProfileToggle } from "@/components/plan/GoalProfileToggle";
import { getAccess } from "@/lib/billing/access";
import { getGoalDetail } from "@/lib/goals/queries";
import { getPaceStatus } from "@/lib/goals/pace";
import { getFinishState } from "@/lib/goals/complete";
import { listMilestones, syncMilestones } from "@/lib/goals/milestones";
import { toIsoDate } from "@/lib/plan/calendar";
import { db } from "@/lib/db";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return {};

  const goal = await getGoalDetail(session.user.id, id);
  return { title: goal ? `${goal.title} — AlmostThere` : "AlmostThere" };
}

/** Barva podle toho, jak upřímné hodnocení termínu je. */
const FEASIBILITY_STYLE: Record<string, string> = {
  comfortable: "border-emerald-400/25 text-[var(--color-emerald-soft)]",
  realistic: "border-emerald-400/25 text-[var(--color-emerald-soft)]",
  ambitious: "border-amber-400/25 text-[var(--color-warn)]",
  unrealistic: "border-red-400/30 text-[var(--color-danger)]",
};

export default async function GoalPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const session = await auth();
  if (!session?.user) redirect(endedLoginPath(locale));

  const { hasAccess, revoked } = await getAccess(
    session.user.id,
    session.user.issuedAt,
  );
  if (revoked) redirect(endedLoginPath(locale));
  if (!hasAccess) redirect(`/${locale}/app`);

  const goal = await getGoalDetail(session.user.id, id);
  if (!goal) notFound();

  const profile = await db.user.findUnique({
    where: { id: session.user.id },
    select: { timezone: true, imagesBelowTasks: true },
  });
  const pace = await getPaceStatus(goal.id, profile?.timezone ?? "Europe/Prague");
  const finish = await getFinishState(goal.id, goal.targetDate);
  // Cíle založené dřív, než milníky existovaly, je dostanou při prvním
  // otevření. Operace je idempotentní, takže se to stane jen jednou.
  let milestones = await listMilestones(goal.id);
  if (milestones.length === 0 && goal.tree.length > 0) {
    await syncMilestones(goal.id);
    milestones = await listMilestones(goal.id);
  }

  const t = await getTranslations({ locale, namespace: "plan.detail" });
  const tGoals = await getTranslations({ locale, namespace: "plan.goals" });
  const tStatus = await getTranslations({ locale, namespace: "plan.status" });

  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: "long" });

  // Dokud nejsou dny s úkoly, plán se ještě dorozpadává. Pustíme to hned
  // po otevření cíle, ať to čekání proběhne, než se na plán uživatel podívá.
  const hasDays = goal.tree.some((node) => hasDayLevel(node));

  return (
    <section className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
      <Link
        href={`/${locale}/app/goals`}
        className="text-sm text-[var(--color-paper-faint)] hover:text-[var(--color-paper)]"
      >
        ← {t("back")}
      </Link>

      <h1 className="display mt-6 text-3xl sm:text-4xl">{goal.title}</h1>
      <p className="mt-2 text-sm text-[var(--color-paper-dim)]">
        {tGoals("targetDate", { date: formatDate.format(goal.targetDate) })}
      </p>

      {goal.description && (
        <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-[var(--color-paper-dim)]">
          {goal.description}
        </p>
      )}

      {/* Když už jsou dny hotové, hlavní cesta vede na dnešek — ne zpátky
          do čtení plánu. Bez tohohle musel uživatel hledat cestu sám. */}
      {hasDays && goal.status === "ACTIVE" && (
        <Link href={`/${locale}/app`} className="btn-primary mt-6 inline-flex">
          {tStatus("seeToday")}
        </Link>
      )}

      {/*
        Rozpad na dny na stejném místě, kde se pak objeví cesta na dnešek.

        Bez `auto`: na detailu se spouští až na kliknutí. Uživatel si tu
        čte horní rozpad a teprve se rozhoduje, jestli si cíl nechá —
        utrácet za dny dřív než on sám řekne, je zbytečné.

        Dřív to viselo dole pod obrázky. Kdo na tlačítko klepl, měl před
        sebou půl minuty ticha, a když rozpad doběhl, rámeček zmizel
        a tlačítko „zobrazit dnešní úkoly“ se objevilo sem nahoru, tedy
        mimo obraz. Vypadalo to, že se nestalo nic. Teď obojí sedí na
        témže místě a jedno vystřídá druhé.
      */}
      {!hasDays && goal.status === "ACTIVE" && (
        <div className="mt-6">
          <PlanTrigger goalIds={[goal.id]} auto={false} />
        </div>
      )}

      {goal.status === "PAUSED" && (
        <p className="mt-6 rounded-2xl border border-edge bg-surface p-5 text-sm leading-relaxed text-[var(--color-paper-dim)]">
          {tStatus("paused")}
        </p>
      )}

      {goal.feasibility && (
        <div className="mt-6">
          <span
            className={`inline-block rounded-full border px-3 py-1 text-xs font-semibold ${
              FEASIBILITY_STYLE[goal.feasibility] ?? "border-edge-strong"
            }`}
          >
            {t("feasibilityTitle")}: {t(`feasibility.${goal.feasibility}`)}
          </span>
          {goal.feasibilityNote && (
            <p className="mt-2.5 text-base leading-relaxed text-[var(--color-paper-dim)]">
              {goal.feasibilityNote}
            </p>
          )}
        </div>
      )}

      {goal.restatement && (
        <div className="card mt-8 p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-paper-faint)]">
            {t("restatement")}
          </h2>
          <p className="mt-2 text-base leading-relaxed text-[var(--color-paper)]">
            {goal.restatement}
          </p>

          {goal.assumptions.length > 0 && (
            <>
              <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-[var(--color-paper-faint)]">
                {t("assumptions")}
              </h3>
              <ul className="mt-2 space-y-1.5">
                {goal.assumptions.map((assumption) => (
                  <li
                    key={assumption}
                    className="text-sm leading-relaxed text-[var(--color-paper-dim)]"
                  >
                    {assumption}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {/*
        Zakončení patří sem, ne na konec stránky.

        Je to konec cesty, takže by se nabízelo dát ho dolů — jenže tam
        se nikdo nedívá. Tohle je přitom to, k čemu celý plán míří, a kdo
        neví, čím cíl skončí, odškrtává dny naslepo.
      */}
      <div className="mt-8">
        <GoalFinale
          goalId={goal.id}
          goalColor={goal.color}
          challenge={goal.finalChallenge}
          rewardText={goal.finalRewardText}
          rewardSource={goal.finalRewardSource}
          rewardClaimed={goal.finalRewardClaimed}
          completed={goal.status === "COMPLETED"}
        />
      </div>

      {/*
        Plán psal model, ne odborník.

        U běhání, jídla nebo hubnutí to není formalita: člověk se podle
        toho bude řídit tělem, a model nezná jeho zdraví, léky ani to,
        co mu kdy lékař řekl. Pokyny pro model to hlídají uvnitř plánu,
        ale to uživatel nevidí — proto to musí stát i tady, nahlas
        a u každého cíle. Právní věty v podmínkách nikdo nečte.
      */}
      <p className="mt-6 rounded-xl border border-amber-400/25 bg-amber-400/5 px-4 py-3 text-sm leading-relaxed text-[var(--color-warn)]">
        {t("aiDisclaimer")}
      </p>

      <div className="mt-8">
        <GoalStatusControls
          goalId={goal.id}
          status={goal.status}
          readyToFinish={goal.status === "ACTIVE" && finish.ready}
          pendingTasks={finish.pending}
        />
      </div>

      {/* Profil „O mně" jde zapnout i vypnout i po založení. Nic se tím
          nepřepisuje — platí to pro části plánu, které se teprve napíšou.
          U dotaženého cíle se už nic nepíše, tak tam přepínač nemá co dělat. */}
      {goal.status !== "COMPLETED" && (
        <div className="mt-6">
          <GoalProfileToggle goalId={goal.id} initial={goal.useProfile} />
        </div>
      )}

      {/*
        Naplánovat znovu jinak.

        Úprava směru pod tím mění cestu, ne zadání. Když je špatně
        samotné zadání — málo času, mlhavý výchozí bod, přestřelená
        důležitost — nedalo se s tím dělat nic než založit cíl od
        začátku a vyplnit celý formulář znovu. Tohle otevře tentýž
        formulář se vším, co už je uložené.
      */}
      {goal.status === "ACTIVE" && (
        <p className="mt-6 text-sm leading-relaxed text-[var(--color-paper-dim)]">
          {t("redoLead")}{" "}
          <Link
            href={`/${locale}/app/goals/new?redo=${goal.id}`}
            className="text-[var(--color-lime-soft)] underline-offset-4 hover:underline"
          >
            {t("redoCta")}
          </Link>
        </p>
      )}

      {/* Úprava směru jen u běžícího cíle, který už má co upravovat.
          U pozastaveného ani dotaženého by přepracování plánu nedávalo
          smysl a u čerstvě založeného ještě není podle čeho soudit. */}
      {goal.status === "ACTIVE" && hasDays && (
        <div className="mt-6">
          <SteerGoal goalId={goal.id} />
        </div>
      )}

      {/* Nabídka přeplánování patří nad plán: když se cíl rozešel se
          skutečností, je čtení starého rozpisu ztráta času. */}
      {pace?.behind && (
        <div className="mt-8">
          <PaceCheck
            goalId={goal.id}
            goalTitle={goal.title}
            goalColor={goal.color}
            missedDays={pace.missedDays}
            completionRate={pace.completionRate}
            unfinishedPast={pace.unfinishedPast}
            debtDays={pace.debtDays}
            catchUpDate={toIsoDate(pace.catchUpDate)}
            targetDate={toIsoDate(pace.targetDate)}
            suggestedDate={toIsoDate(pace.suggestedDate)}
            catchUpFailed={pace.catchUpFailed}
            showTitle={false}
          />
        </div>
      )}

      <div className="mt-8">
        <Milestones
          goalId={goal.id}
          goalColor={goal.color}
          milestones={milestones.map((milestone) => ({
            ...milestone,
            // Do klientské komponenty jdou data jako řetězce; Date by se
            // při serializaci stejně proměnil v řetězec, jen bez typu.
            targetDate: milestone.targetDate.toISOString(),
            achievedAt: milestone.achievedAt?.toISOString() ?? null,
          }))}
        />
      </div>

      <div className="mt-8">
        <GoalImages
          goalId={goal.id}
          images={goal.images}
          maxImages={MAX_IMAGES_PER_GOAL}
          imagesBelowTasks={profile?.imagesBelowTasks ?? false}
        />
      </div>

      <h2 className="display mt-12 text-2xl">{t("planTitle")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--color-paper-faint)]">
        {t("expandHint")}
      </p>

      <div className="mt-6">
        <PlanTree nodes={goal.tree} locale={locale} />
      </div>

      <div className="mt-12 border-t border-edge pt-8">
        <DeleteGoalButton goalId={goal.id} />
      </div>
    </section>
  );
}

function hasDayLevel(node: {
  level: string;
  children: { level: string; children: unknown[] }[];
}): boolean {
  if (node.level === "DAY") return true;
  return node.children.some((child) =>
    hasDayLevel(child as Parameters<typeof hasDayLevel>[0]),
  );
}
