import type { Locale } from "@/i18n/routing";

/**
 * Pracovní list „Kam mířím 2027“ — soubory ke stažení.
 *
 * PDF leží v `public/downloads`, náhledy stran v `public/extras/2027`.
 * Náhledy jsou vykreslené z PDF jednorázově (strany 1, 6 a 9 při
 * 150 dpi, zmenšené na šířku 760 px). Při nové verzi listu je potřeba
 * vykreslit je znovu a pustit `npm run og`, který je skládá do obrázku
 * pro sdílení.
 *
 * `name` je jméno, pod kterým se soubor uloží ke stažení. Na serveru
 * je bez diakritiky a s jazykem v názvu, aby se tři verze nepletly;
 * člověku se uloží tak, jak se list jmenuje.
 */
export const WORKSHEET_2027: Record<
  Locale,
  { file: string; name: string; label: string }
> = {
  cs: {
    file: "/downloads/kam-mirim-2027-cs.pdf",
    name: "Kam-mirim-2027.pdf",
    label: "Čeština",
  },
  en: {
    file: "/downloads/where-im-heading-2027-en.pdf",
    name: "Where-Im-Heading-2027.pdf",
    label: "English",
  },
  de: {
    file: "/downloads/wohin-ich-will-2027-de.pdf",
    name: "Wohin-ich-will-2027.pdf",
    label: "Deutsch",
  },
};

/** Náhled jedné strany listu. */
export function worksheetPage(locale: Locale, page: 1 | 6 | 9): string {
  return `/extras/2027/${locale}-p${page}.webp`;
}
