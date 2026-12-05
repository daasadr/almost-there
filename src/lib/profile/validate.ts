import { z } from "zod";
import {
  PROFILE_COLUMNS,
  PROFILE_SECTION_MAX,
  PROFILE_SECTIONS,
  type ProfileSection,
} from "./fields";

/**
 * Tělo požadavku na uložení profilu.
 *
 * Posílá se vždy celý profil — formulář má všech šest oddílů najednou
 * a „co chybí, to se nemění" by znamenalo, že vymazaný oddíl nejde
 * poznat od neposlaného. Neznámé klíče se odmítnou: kdo posílá něco,
 * co formulář nikdy neposílá, nemá co ukládat.
 */
const sectionSchema = z.string().max(PROFILE_SECTION_MAX).nullable();

const bodySchema = z
  .object(
    Object.fromEntries(PROFILE_SECTIONS.map((section) => [section, sectionSchema])) as Record<
      ProfileSection,
      typeof sectionSchema
    >,
  )
  .strict();

type ProfileColumns = { [K in (typeof PROFILE_COLUMNS)[ProfileSection]]: string | null };

/**
 * Z těla požadavku data pro zápis do databáze, nebo `null`, když je
 * tělo neplatné.
 *
 * Prázdný oddíl i oddíl ze samých mezer se ukládá jako `null`, aby
 * v databázi nestály prázdné řetězce vedle NULL a nemuselo se testovat
 * obojí. Mez délky platí pro text před ořezáním: formulář ji ukazuje
 * stejně a člověk by jinak nepochopil, proč mu server vrátil chybu.
 */
export function parseProfileBody(body: unknown): ProfileColumns | null {
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return null;

  const data = {} as ProfileColumns;
  for (const section of PROFILE_SECTIONS) {
    data[PROFILE_COLUMNS[section]] = parsed.data[section]?.trim() || null;
  }
  return data;
}
