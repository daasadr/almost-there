import "server-only";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { buildRetentionWarningEmail } from "@/lib/email/templates";
import { siteUrl } from "@/lib/seo/site";
import { deleteGoalImages } from "@/lib/uploads/images";
import type { Locale } from "@/i18n/routing";
import {
  purgeDate,
  RETENTION_DAYS,
  retentionStep,
  WARN_DAYS_BEFORE,
} from "./retention-rule";

/**
 * Výmaz obsahu 90 dní po konci předplatného — tak, jak to slibují zásady.
 *
 * Maže se obsah, ne účet: cíle s plány, úkoly a obrázky a profil „O mně".
 * Účet zůstává jako bezplatný, protože na něm visí věci, které předplatné
 * nepotřebují (Vision Board, labyrint, koupené plány v PDF).
 *
 * Týká se jen dvou situací, kde je konec jistý:
 *  - předplatné je zrušené (`CANCELED`) a má datum konce,
 *  - přidělený přístup (`COMPLIMENTARY`) vypršel.
 * Aktivní předplatné ze Stripu se sem nedostane ani s prošlým datem —
 * to znamená spíš nedoručený webhook než konec, a smazat cíle platícímu
 * člověku je chyba, kterou nejde vzít zpátky.
 *
 * Bez odeslaného upozornění se nemaže. Značka upozornění se zapisuje
 * jen po úspěšném odeslání, takže výpadek pošty výmaz odsune, ne urychlí.
 */

const DAY_MS = 86_400_000;

export type RetentionResult = { checked: number; warned: number; purged: number };

export async function runRetention(now = new Date()): Promise<RetentionResult> {
  // Kdo je blíž než 76 dní od konce, toho se nic netýká, a nemusí se načítat.
  const cutoff = new Date(
    now.getTime() - (RETENTION_DAYS - WARN_DAYS_BEFORE) * DAY_MS,
  );

  const users = await db.user.findMany({
    where: {
      deletedAt: null,
      subscriptionEndsAt: { not: null, lte: cutoff },
      OR: [
        { subscriptionStatus: "CANCELED" },
        { subscriptionStatus: "ACTIVE", subscriptionSource: "COMPLIMENTARY" },
      ],
      // Kdo nemá co smazat, tomu se ani nepíše.
      AND: [
        {
          OR: [
            { goals: { some: {} } },
            { profileAbout: { not: null } },
            { profileDay: { not: null } },
            { profileLikes: { not: null } },
            { profileDislikes: { not: null } },
            { profileValues: { not: null } },
            { profileOther: { not: null } },
          ],
        },
      ],
    },
    select: {
      id: true,
      email: true,
      name: true,
      locale: true,
      subscriptionEndsAt: true,
      retentionWarnedAt: true,
    },
  });

  let warned = 0;
  let purged = 0;

  for (const user of users) {
    const endedAt = user.subscriptionEndsAt;
    const step = retentionStep({ endedAt, warnedAt: user.retentionWarnedAt, now });

    if (step === "warn" && endedAt && user.email) {
      const locale = (["cs", "de"].includes(user.locale) ? user.locale : "en") as Locale;
      const mail = await buildRetentionWarningEmail({
        locale,
        name: user.name ?? "",
        purgeAt: purgeDate(endedAt, now),
        accountUrl: `${siteUrl()}/${locale}/app/account`,
      });
      const result = await sendEmail({ to: user.email, ...mail });
      if (result.ok) {
        await db.user.update({
          where: { id: user.id },
          data: { retentionWarnedAt: now },
        });
        warned += 1;
      } else {
        console.error("[retention] upozornění neodešlo", user.id, result.error);
      }
    } else if (step === "purge") {
      try {
        await purgeContent(user.id);
        purged += 1;
      } catch (error) {
        console.error("[retention] výmaz selhal", user.id, error);
      }
    }
  }

  return { checked: users.length, warned, purged };
}

/** Smaže cíle i s tím, co na nich visí, a profil. Účet nechá. */
export async function purgeContent(userId: string): Promise<void> {
  const goals = await db.goal.findMany({ where: { userId }, select: { id: true } });

  // Soubory napřed: smazaný řádek cíle už neřekne, kde jeho obrázky leží.
  for (const goal of goals) {
    try {
      await deleteGoalImages(goal.id);
    } catch (error) {
      console.error("[retention] obrázky cíle se nepodařilo smazat", goal.id, error);
    }
  }

  await db.$transaction([
    db.goal.deleteMany({ where: { userId } }),
    db.user.update({
      where: { id: userId },
      data: {
        profileAbout: null,
        profileDay: null,
        profileLikes: null,
        profileDislikes: null,
        profileValues: null,
        profileOther: null,
        retentionPurgedAt: new Date(),
      },
    }),
  ]);
}
