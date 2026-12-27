import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { endedLoginPath } from "@/lib/auth/ended";
import { ProfileForm } from "@/components/plan/ProfileForm";
import { db } from "@/lib/db";
import { PROFILE_SELECT, profileFromRow } from "@/lib/profile/fields";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "plan.profile" });
  return { title: `${t("title")} — AlmostThere` };
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { locale } = await params;
  const { from } = await searchParams;
  // Do profilu se odskakuje i z rozepsaného cíle — formulář cíle si
  // koncept pamatuje, takže cesta zpátky o nic nepřijde.
  const backToGoal = from === "new-goal";

  const session = await auth();
  if (!session?.user) redirect(endedLoginPath(locale));

  // Profil jde vyplnit i bez předplatného, stejně jako nastavení: jsou to
  // údaje o uživateli, ne funkce produktu.
  const user = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: PROFILE_SELECT,
  });

  const t = await getTranslations({ locale, namespace: "plan.profile" });

  return (
    <section className="mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-14">
      <Link
        href={backToGoal ? `/${locale}/app/goals/new` : `/${locale}/app/settings`}
        className="mt-6 inline-block text-sm text-[var(--color-paper-faint)] hover:text-[var(--color-paper)]"
      >
        ← {backToGoal ? t("backToGoal") : t("backToSettings")}
      </Link>

      <h1 className="display mt-6 text-3xl sm:text-4xl">{t("title")}</h1>
      <p className="mt-3 text-base leading-relaxed text-[var(--color-paper-dim)]">
        {t("subtitle")}
      </p>

      <div className="card mt-8 p-6 sm:p-8">
        <ProfileForm initial={profileFromRow(user)} backToGoal={backToGoal} />
      </div>
    </section>
  );
}
