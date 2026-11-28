import { addDays, toIsoDate } from "@/lib/plan/calendar";
import { templates } from "@/content/templates";
import type { Locale } from "@/i18n/routing";
import type { Walk } from "./walk";

/**
 * Z průchodu labyrintem předvyplněný formulář cíle.
 *
 * Předává se jen to, co člověk sám napsal nebo si sám vybral. Žádné
 * naše věty, žádné popisky — jinak by se do plánu dostal text, který
 * nikdo neřekl, a výchozí bod by najednou tvrdil něco, co není.
 *
 * Co kam jde:
 *
 *  - **Název** je vybraný cíl.
 *  - **Termín** se spočítá z počtu týdnů u toho cíle. Plánovač z něj
 *    dělá období, takže musí být; šest týdnů až dva roky hlídá už
 *    schéma průchodu.
 *  - **Popis** jsou věty, kterými návrh doložil sám sebe — tedy citace
 *    z odpovědí člověka. Je to nejlepší kontext, jaký plánovač může
 *    dostat, a je celý z jeho vlastních slov.
 *  - **Výchozí bod** jsou dřívější pokusy z hřbitova nedodělaného.
 *    Co se jednou nepovedlo, říká o výchozí úrovni víc než cokoliv
 *    jiného — a plánovač se díky tomu vyhne tomu, co už jednou selhalo.
 */
export function prefillFromWalk(walk: Walk): {
  title: string;
  description?: string;
  startingPoint?: string;
  targetDate?: string;
} | null {
  const chosen = walk.chosen;
  if (!chosen) return null;

  const offered = [
    ...(walk.answers.candidates?.offered ?? []),
    ...(walk.answers.refine?.offered ?? []),
  ];
  const candidate = offered.find((item) => item.title === chosen.title);

  const attempts = (walk.answers.graveyard?.items ?? [])
    .filter((item) => item.what.trim().length > 0)
    .map((item) =>
      item.killedBy?.trim()
        ? `${item.what.trim()} — ${item.killedBy.trim()}`
        : item.what.trim(),
    );

  return {
    title: chosen.title,
    description: candidate?.why.join("\n") || undefined,
    startingPoint: attempts.length > 0 ? attempts.join("\n") : undefined,
    targetDate: chosen.weeks
      ? toIsoDate(addDays(new Date(), chosen.weeks * 7))
      : undefined,
  };
}

/**
 * Sedí na ten cíl některá šablona?
 *
 * Šablona nese odborný pokyn pro model a je to nejsilnější vstup,
 * jaký plán může dostat — takže se vyplatí ji nabídnout. Nabídnout
 * špatnou je ale horší než žádnou: plán by se řídil pokynem o běhání
 * u cíle, který je o kreslení, a nikdo by nepoznal proč.
 *
 * Proto se porovnávají jen slova z názvu šablony s názvem cíle a práh
 * je schválně vysoko. Pochybnost znamená nic.
 *
 * Porovnává se na předponu, ne přesně: čeština ohýbá a „maraton“
 * v názvu cíle bude skoro vždycky „maraton**u**“ nebo „maraton**ě**“.
 */
const SHORT_WORD = 4;
const STRONG_WORD = 6;
const PREFIX = 5;

/**
 * Slova k porovnání: bez diakritiky, bez krátkých spojek.
 *
 * Háčky se odstraňují ručně, ne výrazem s rozsahem znaků — ten se
 * v tomhle souboru už jednou proměnil v nečitelnou změť a nikdo by
 * si toho nevšiml, dokud by přestal fungovat.
 */
function words(text: string): string[] {
  const bare = text
    .toLowerCase()
    .normalize("NFD")
    .split("")
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      // Rozsah spojovacích znamének, tedy háčků a čárek.
      return code < 0x0300 || code > 0x036f;
    })
    .join("");

  return bare.split(/[^a-z0-9]+/).filter((word) => word.length >= SHORT_WORD);
}
function sharesPrefix(a: string, b: string): boolean {
  const length = Math.min(PREFIX, a.length, b.length);
  return length >= PREFIX && a.slice(0, length) === b.slice(0, length);
}

/**
 * Slova, která v názvu nic neurčují.
 *
 * Skoro každý název šablony začíná slovesem — naučit se, získat,
 * rozjet, přejít. Na ta se chytne cokoliv: „naučit se vázat mašle“
 * sedlo na šablonu o prodeji, protože obě začínají slovem naučit.
 * Téma nese podstatné jméno, ne to, co se s ním dělá.
 */
const EMPTY_WORDS = new Set([
  // česky
  "naucit",
  "natrenovat",
  "trenovat",
  "naucim",
  "zacit",
  "delat",
  "delam",
  "udelat",
  "prejit",
  "ziskat",
  "rozjet",
  "zvladnout",
  "skutecnemu",
  "prvnich",
  "vedle",
  "deset",
  // anglicky
  "learn",
  "train",
  "start",
  "first",
  "switch",
  "build",
  "make",
  "better",
  "real",
  "alongside",
  "your",
  "what",
  // německy
  "lernen",
  "trainiere",
  "trainieren",
  "starten",
  "ersten",
  "erste",
  "wechseln",
  "bauen",
  "machen",
  "besser",
  "neben",
  "deine",
]);

export function matchTemplate(
  goalTitle: string,
  locale: Locale,
): string | undefined {
  const goal = words(goalTitle);
  if (goal.length === 0) return undefined;

  let best: { id: string; hits: string[] } | null = null;

  for (const template of templates) {
    const hits = words(template.text[locale].title).filter(
      (word) =>
        !EMPTY_WORDS.has(word) &&
        goal.some((candidate) => sharesPrefix(word, candidate)),
    );

    // Při shodě vyhrává ta dřívější. Stane se to u šablon, které si
    // jsou blízké — maraton a půlmaraton — a tam je jedno která:
    // rozdíl je v cíli, ne v oboru, a termín si člověk stejně zadává.
    if (!best || hits.length > best.hits.length) {
      best = { id: template.id, hits };
    }
  }

  if (!best) return undefined;

  // Jedno určující slovo stačí, když je dost dlouhé („maraton“,
  // „programování“). Dvě kratší taky. Jedno krátké ne — na „knihu“
  // nebo „práci“ by se chytlo skoro všechno.
  const strong = best.hits.some((word) => word.length >= STRONG_WORD);
  return strong || best.hits.length >= 2 ? best.id : undefined;
}
