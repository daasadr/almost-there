import type { Locale } from "@/i18n/routing";

/**
 * Oblasti pro rozdělení hodin.
 *
 * Člověk dostane tři sta hodin na příští rok a musí je rozdělit —
 * všechny, do posledního kusu. Nedostatek je celý trik tohohle
 * zastavení: kdyby se mělo každé oblasti dát jedna až pět hvězdiček,
 * dostane všechno pětku a nevyjde z toho nic. Když se musí někde ubrat,
 * aby se jinde mohlo přidat, pořadí se ukáže samo.
 *
 * Tři sta je schválně. Vyjde to na necelou hodinu denně, tedy zhruba
 * na tolik, kolik má člověk vedle práce k dispozici — a je to číslo,
 * které se dá dělit bez přemýšlení.
 */

export const TOTAL_HOURS = 300;

export type Area = {
  id: string;
  text: Record<Locale, { title: string; hint: string }>;
};

export const AREAS: Area[] = [
  {
    id: "body",
    text: {
      cs: { title: "Tělo a zdraví", hint: "Pohyb, spánek, jídlo, síla, výdrž." },
      en: { title: "Body and health", hint: "Movement, sleep, food, strength, stamina." },
      de: {
        title: "Körper und Gesundheit",
        hint: "Bewegung, Schlaf, Essen, Kraft, Ausdauer.",
      },
    },
  },
  {
    id: "skills",
    text: {
      cs: { title: "Učení a dovednosti", hint: "Něco umět líp, než to umíš dnes." },
      en: { title: "Learning and skills", hint: "Being better at something than you are today." },
      de: {
        title: "Lernen und Fähigkeiten",
        hint: "Etwas besser können als heute.",
      },
    },
  },
  {
    id: "making",
    text: {
      cs: { title: "Tvorba a projekty", hint: "Věci, které po tobě zůstanou." },
      en: { title: "Making and projects", hint: "Things that stay behind you." },
      de: { title: "Schaffen und Projekte", hint: "Dinge, die von dir bleiben." },
    },
  },
  {
    id: "people",
    text: {
      cs: { title: "Lidé", hint: "Blízcí, přátelé, noví lidé, společná práce." },
      en: { title: "People", hint: "Family, friends, new people, working together." },
      de: { title: "Menschen", hint: "Nahestehende, Freunde, neue Leute, gemeinsame Arbeit." },
    },
  },
  {
    id: "going-out",
    text: {
      cs: { title: "Zážitky a cesty", hint: "Být jinde, vidět a zkusit nové." },
      en: { title: "Experiences and travel", hint: "Being elsewhere, seeing and trying new things." },
      de: {
        title: "Erlebnisse und Reisen",
        hint: "Woanders sein, Neues sehen und ausprobieren.",
      },
    },
  },
  {
    id: "quiet",
    text: {
      cs: { title: "Klid", hint: "Odpočinek, četba, nic. Taky se to počítá." },
      en: { title: "Quiet", hint: "Rest, reading, nothing at all. It counts too." },
      de: { title: "Ruhe", hint: "Erholung, Lesen, nichts. Das zählt auch." },
    },
  },
];

export function isKnownArea(id: string): boolean {
  return AREAS.some((area) => area.id === id);
}
