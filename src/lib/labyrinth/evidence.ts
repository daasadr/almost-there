import type { Evidence } from "@/lib/ai/labyrinth";
import type { LabyrinthContent } from "./content";
import type { Walk } from "./walk";

/**
 * Z průchodu podklady pro model.
 *
 * Překládá klíče na texty: karta je v odpovědích uložená jako `id`,
 * ale model potřebuje tu větu. Totéž oblasti a režim.
 *
 * Posílá se jen to, co člověk opravdu vyplnil. Prázdná sekce se
 * nevypíše vůbec — nadpis bez obsahu by modelu říkal, že se na něco
 * ptalo a nic z toho nevyšlo, což není totéž jako že se neptalo.
 */
export function buildEvidence({
  walk,
  content,
}: {
  walk: Walk;
  content: LabyrinthContent;
}): Evidence {
  const cardText = new Map(content.cards.map((card) => [card.id, card.text]));
  const areaTitle = new Map(content.areas.map((area) => [area.id, area.title]));
  const mode = content.modes.find(
    (item) => item.id === walk.answers.crossroads?.mode,
  );

  const cards = walk.answers.cards;

  return {
    mode: mode?.title,
    wants: (cards?.liked ?? [])
      .map((id) => cardText.get(id))
      .filter((text): text is string => Boolean(text)),
    rejects: (cards?.rejected ?? [])
      .map((id) => cardText.get(id))
      .filter((text): text is string => Boolean(text)),
    unfinished: (walk.answers.graveyard?.items ?? [])
      .filter((item) => item.what.trim().length > 0)
      .map((item) => ({
        what: item.what.trim(),
        killedBy: item.killedBy?.trim() || undefined,
      })),
    envy: walk.answers.envy?.what.trim()
      ? {
          who: walk.answers.envy.who?.trim() || undefined,
          what: walk.answers.envy.what.trim(),
        }
      : undefined,
    /*
     * Neznámá oblast se zahodí, nepropíše se dál.
     *
     * Průchod chodí od klienta — u nepřihlášeného je jeho prohlížeč
     * jediné místo, kde existuje — takže si v něm jde vymyslet cokoliv.
     * Karty se překládají přes seznam a vymyšlené id tím propadne samo;
     * u oblastí by se bez tohohle vymyšlený text dostal rovnou do
     * zadání pro model. Je to text toho člověka v jeho vlastním
     * hledání, takže nic cizího neohrozí, ale platí se za něj tokeny.
     */
    hours: (walk.answers.hours?.split ?? [])
      .filter((item) => item.hours > 0 && areaTitle.has(item.area))
      .sort((a, b) => b.hours - a.hours)
      .map((item) => ({
        area: areaTitle.get(item.area) ?? item.area,
        hours: item.hours,
      })),
    goodDay: walk.answers["good-day"]?.text.trim() || undefined,
    extra: walk.answers.question?.answer.trim()
      ? {
          question: walk.answers.question.question,
          answer: walk.answers.question.answer.trim(),
        }
      : undefined,
  };
}

/** Nese průchod aspoň něco, z čeho se dá vyjít? */
export function hasEvidence(evidence: Evidence): boolean {
  return Boolean(
    evidence.wants.length ||
      evidence.rejects.length ||
      evidence.unfinished.length ||
      evidence.envy ||
      evidence.hours.length ||
      evidence.goodDay ||
      evidence.extra,
  );
}
