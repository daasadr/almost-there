import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { worksheetPage } from "@/content/worksheet2027";
import { isWorksheetSeason } from "@/lib/worksheet-season";

/**
 * Dočasná bublina s odkazem na pracovní list „Kam mířím 2027“.
 *
 * Stojí nad nadpisem úvodní stránky i dnešku. Je to jeden řádek, ne
 * karta: na sebe upozorní světlem a kouskem papíru, který vyčnívá ven,
 * a hlavní tlačítko i dnešní úkoly zůstanou tam, kde je člověk čeká.
 *
 * Texty si bere z karty na stránce Extra, takže se list všude jmenuje
 * stejně. Po sezóně se nevykreslí — viz `lib/worksheet-season`.
 */
export function WorksheetBubble({ className = "" }: { className?: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("extras.year2027");

  if (!isWorksheetSeason()) return null;

  return (
    <div className={className}>
      <Link href="/extras/2027" className="worksheet-bubble">
        <span className="worksheet-bubble-paper" aria-hidden="true">
          <Image
            src={worksheetPage(locale, 1)}
            alt=""
            width={760}
            height={1075}
            sizes="48px"
          />
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-[var(--color-paper-dim)]">
            {/* Na úzkém displeji bez „zdarma“, jinak se řádek láme. */}
            <span className="sm:hidden">{t("card.eyebrow")}</span>
            <span className="hidden sm:inline">{t("eyebrow")}</span>
          </span>
          <span className="display mt-0.5 block text-lg leading-tight text-[var(--color-paper)] sm:text-xl">
            {t("card.title")}
          </span>
        </span>
        <span className="worksheet-bubble-arrow" aria-hidden="true">
          →
        </span>
      </Link>
    </div>
  );
}
