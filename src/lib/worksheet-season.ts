/**
 * Do kdy se na úvodní stránce a na dnešku ukazuje bublina s pracovním
 * listem „Kam mířím 2027“.
 *
 * Bublina je dočasná a má zmizet sama. Bez data by na jaře pořád
 * nabízela novoroční dárek, dokud by si na ni někdo nevzpomněl.
 * Konec ledna, protože do té doby se o cílech na nový rok ještě mluví.
 *
 * První okamžik, kdy už vidět není: půlnoc na 1. února v Praze.
 */
export const WORKSHEET_BUBBLE_ENDS = new Date("2027-02-01T00:00:00+01:00");

export function isWorksheetSeason(now: Date = new Date()): boolean {
  return now < WORKSHEET_BUBBLE_ENDS;
}
