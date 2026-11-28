import { addDays, toIsoDate } from "@/lib/plan/calendar";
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
