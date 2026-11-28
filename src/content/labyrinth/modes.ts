import type { ModeId } from "./stations";
import type { Locale } from "@/i18n/routing";

/**
 * Režimy hledání — jaký cíl člověk vlastně hledá.
 *
 * Jsou to věty v první osobě, ne štítky. „Růstový cíl" je kategorie
 * z katalogu; „chci umět něco, co dnes neumím" je věta, ve které se
 * člověk pozná nebo nepozná. Rozdíl je v tom, že na první se musí
 * myslet a na druhou se jen kývne.
 *
 * Volba režimu mění zbytek cesty (viz `PATHS` ve `stations.ts`), takže
 * tohle je jediné zastavení, které se nedá přeskočit — a zároveň jediné,
 * kde si člověk může vybrat „nevím".
 *
 * Čeština je bezrodá. Minulý čas určuje rod a „zkusil jsi" mluví
 * k polovině lidí, takže se tu píše přítomným časem a podstatnými jmény.
 */

export type ModeText = {
  /** Věta v první osobě. Tohle je to, na co se kliká. */
  title: string;
  /** Jedna řádka pod ní. Odliší režimy, které zní podobně. */
  hint: string;
};

export type Mode = {
  id: ModeId;
  text: Record<Locale, ModeText>;
};

export const MODES: Mode[] = [
  {
    id: "putting-off",
    text: {
      cs: {
        title: "Něco, co pořád odkládám",
        hint: "Vím o tom roky a pořád to není.",
      },
      en: {
        title: "Something I keep putting off",
        hint: "I have known about it for years and it is still not done.",
      },
      de: {
        title: "Etwas, das ich ständig aufschiebe",
        hint: "Ich weiß seit Jahren davon, und es ist immer noch nicht getan.",
      },
    },
  },
  {
    id: "learn-something",
    text: {
      cs: {
        title: "Chci umět něco, co dnes neumím",
        hint: "Dovednost, ne znalost — něco, co se dá předvést.",
      },
      en: {
        title: "I want to be able to do something I can't",
        hint: "A skill, not knowledge — something you can show.",
      },
      de: {
        title: "Ich will etwas können, das ich heute nicht kann",
        hint: "Eine Fähigkeit, kein Wissen — etwas, das man zeigen kann.",
      },
    },
  },
  {
    id: "leave-behind",
    text: {
      cs: {
        title: "Chci po sobě něco zanechat",
        hint: "Dílo, projekt, věc, která tu zůstane.",
      },
      en: {
        title: "I want to leave something behind",
        hint: "A work, a project, something that stays.",
      },
      de: {
        title: "Ich will etwas hinterlassen",
        hint: "Ein Werk, ein Projekt, etwas, das bleibt.",
      },
    },
  },
  {
    id: "experience",
    text: {
      cs: {
        title: "Chci zažít něco, co se mi dosud nestalo",
        hint: "Ne nutně užitečné. Hlavně skutečné.",
      },
      en: {
        title: "I want to experience something I never have",
        hint: "Not necessarily useful. Real, though.",
      },
      de: {
        title: "Ich will etwas erleben, das mir noch nie passiert ist",
        hint: "Nicht unbedingt nützlich. Aber echt.",
      },
    },
  },
  {
    id: "try-out",
    text: {
      cs: {
        title: "Chci zjistit, jestli mě něco chytne",
        hint: "Zkouška nanečisto, bez závazku na roky.",
      },
      en: {
        title: "I want to find out whether something grabs me",
        hint: "A trial run, without signing up for years.",
      },
      de: {
        title: "Ich will herausfinden, ob mich etwas packt",
        hint: "Ein Versuch, ohne sich auf Jahre zu binden.",
      },
    },
  },
  {
    id: "limits",
    text: {
      cs: {
        title: "Chci zjistit, kam až to jde",
        hint: "Posunout vlastní strop, ne začínat od nuly.",
      },
      en: {
        title: "I want to find out how far I can go",
        hint: "Raise your own ceiling, not start from zero.",
      },
      de: {
        title: "Ich will herausfinden, wie weit es geht",
        hint: "Die eigene Decke heben, nicht bei null anfangen.",
      },
    },
  },
  {
    id: "unused-skill",
    text: {
      cs: {
        title: "Mám schopnost, která leží ladem",
        hint: "Něco umím a nikde to nepoužívám.",
      },
      en: {
        title: "I have a skill going to waste",
        hint: "I can do something and use it nowhere.",
      },
      de: {
        title: "Ich habe eine Fähigkeit, die brachliegt",
        hint: "Ich kann etwas und nutze es nirgends.",
      },
    },
  },
  {
    id: "for-fun",
    text: {
      cs: {
        title: "Chci něco jen tak, pro radost",
        hint: "Bez užitku, bez výsledku k předvedení.",
      },
      en: {
        title: "I want something just for the joy of it",
        hint: "No use, nothing to show.",
      },
      de: {
        title: "Ich will etwas einfach aus Freude",
        hint: "Ohne Nutzen, ohne Ergebnis zum Vorzeigen.",
      },
    },
  },
];

export function modeById(id: string): Mode | undefined {
  return MODES.find((mode) => mode.id === id);
}
