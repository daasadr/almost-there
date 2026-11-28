import { AREAS, TOTAL_HOURS } from "@/content/labyrinth/areas";
import { CARDS } from "@/content/labyrinth/cards";
import { PAIRS } from "@/content/labyrinth/discriminator";
import { MODES } from "@/content/labyrinth/modes";
import type { ModeId } from "@/content/labyrinth/stations";
import type { Locale } from "@/i18n/routing";

/**
 * Obsah labyrintu v jednom jazyce.
 *
 * Zastavení běží v prohlížeči, ale obsah se vybírá na serveru a posílá
 * jako props. Dva důvody: do prohlížeče nemá co chodit obsah ve třech
 * jazycích, a klientské komponenty dostávají jen vyjmenované oddíly
 * překladů — chybějící oddíl se neprojeví jako chyba, jen se místo
 * textu ukáže holý klíč. Takhle se to stát nemůže.
 */

export type LocalMode = { id: ModeId; title: string; hint: string };
export type LocalCard = { id: string; modes: ModeId[]; text: string };
export type LocalArea = { id: string; title: string; hint: string };
export type LocalPair = {
  id: string;
  question: string;
  options: { id: string; text: string }[];
};

export type LabyrinthContent = {
  modes: LocalMode[];
  cards: LocalCard[];
  areas: LocalArea[];
  pairs: LocalPair[];
  totalHours: number;
};

export function contentFor(locale: Locale): LabyrinthContent {
  return {
    modes: MODES.map((mode) => ({
      id: mode.id,
      title: mode.text[locale].title,
      hint: mode.text[locale].hint,
    })),
    cards: CARDS.map((card) => ({
      id: card.id,
      modes: card.modes,
      text: card.text[locale],
    })),
    areas: AREAS.map((area) => ({
      id: area.id,
      title: area.text[locale].title,
      hint: area.text[locale].hint,
    })),
    pairs: PAIRS.map((pair) => ({
      id: pair.id,
      question: pair.question[locale],
      options: pair.options.map((option) => ({
        id: option.id,
        text: option.text[locale],
      })),
    })),
    totalHours: TOTAL_HOURS,
  };
}
