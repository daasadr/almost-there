import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/routing";
import { AREAS } from "./areas";
import { CARDS, deckFor } from "./cards";
import { PAIRS, deriveMode, isKnownChoice } from "./discriminator";
import { MODES, modeById } from "./modes";
import { MODE_IDS } from "./stations";

/**
 * Obsah labyrintu.
 *
 * Chybějící překlad se v aplikaci neprojeví jako chyba — uživateli se
 * jen ukáže holý klíč nebo prázdno. U textu, kterého je tolik jako
 * tady, se to pozná až od člověka, kterému se labyrint rozpadl pod
 * rukama. Proto se to hlídá strojově.
 */

const LOCALES = [...locales];

describe("režimy", () => {
  it("existují všechny a ve všech jazycích", () => {
    for (const id of MODE_IDS) {
      const mode = modeById(id);
      expect(mode, `režim ${id} není popsaný`).toBeDefined();

      for (const locale of LOCALES) {
        const text = mode?.text[locale];
        expect(text?.title, `režim ${id}: chybí title v ${locale}`).toBeTruthy();
        expect(text?.hint, `režim ${id}: chybí hint v ${locale}`).toBeTruthy();
      }
    }
  });

  it("nenabízí dva režimy se stejným id", () => {
    expect(new Set(MODES.map((mode) => mode.id)).size).toBe(MODES.length);
  });
});

describe("karty", () => {
  it("mají text ve všech jazycích", () => {
    for (const card of CARDS) {
      for (const locale of LOCALES) {
        expect(card.text[locale], `karta ${card.id}: chybí ${locale}`).toBeTruthy();
      }
    }
  });

  it("nemají opakované id", () => {
    // Id se ukládá do odpovědí. Dvě karty se stejným klíčem znamenají
    // odpověď, o které se nedá říct, co znamenala.
    expect(new Set(CARDS.map((card) => card.id)).size).toBe(CARDS.length);
  });

  it("patří jen do známých režimů", () => {
    const known = new Set<string>(MODE_IDS);
    for (const card of CARDS) {
      expect(card.modes.length, `karta ${card.id} nepatří nikam`).toBeGreaterThan(0);
      for (const mode of card.modes) {
        expect(known.has(mode), `karta ${card.id}: neznámý režim ${mode}`).toBe(true);
      }
    }
  });

  it("každý režim má na čem stavět", () => {
    // Balíček o pěti kartách nic nerozdělí. Deset je minimum, pod
    // kterým se ze zastavení stane formalita.
    for (const mode of MODE_IDS) {
      expect(deckFor(mode).length, `režim ${mode} má málo karet`).toBeGreaterThanOrEqual(
        10,
      );
    }
  });

  it("nejsou psané v minulém čase", () => {
    /*
     * Hrubá kontrola bezrodé češtiny. Minulý čas v češtině určuje rod,
     * takže „zkusil jsi" mluví k polovině lidí — a v šedesáti kartách
     * se to přehlédne snadno.
     */
    /*
     * Schválně bez zpětných lomítek a bez zkratek jako \s nebo \w.
     * Výraz se sem jednou dostal s useknutými lomítky a tiše přestal
     * hledat cokoliv — a test, který nic nenajde, vypadá úplně stejně
     * jako test, který prošel.
     */
    const WORD = "[a-záčďéěíňóřšťúůýž]+";
    const gendered = new RegExp(
      [
        // „zkusil jsi“, „jsi zkusil“
        `(jsem|jsi) ${WORD}l[aiy]?`,
        `${WORD}l[ay]? (jsem|jsi)`,
        // „sis ušil“, „ses naučil“ — tyhle se hledají nejhůř
        `(sis|ses) ${WORD}l[aiy]?`,
        // „koupil bys“, „bys koupil“
        `(bys|bych|byste|bychom) ${WORD}l[aiy]?`,
        `${WORD}l[aiy]? (bys|bych|byste|bychom)`,
        "(^| )sám[ ,.]",
        "(^| )sama[ ,.]",
      ].join("|"),
      "i",
    );

    for (const card of CARDS) {
      expect(gendered.test(card.text.cs), `karta ${card.id}: rodový tvar`).toBe(false);
    }
  });
});

describe("větev „nevím“", () => {
  it("má otázky i volby ve všech jazycích", () => {
    for (const pair of PAIRS) {
      for (const locale of LOCALES) {
        expect(pair.question[locale], `dvojice ${pair.id}: chybí ${locale}`).toBeTruthy();
        for (const option of pair.options) {
          expect(
            option.text[locale],
            `volba ${option.id}: chybí ${locale}`,
          ).toBeTruthy();
        }
      }
    }
  });

  it("z každé kombinace odpovědí vyjde režim", () => {
    // Osm kombinací u tří dvojic. Žádná nesmí skončit bez výsledku —
    // člověk, který odpoví na všechno, nemůže zůstat stát.
    const known = new Set<string>(MODE_IDS);

    for (const first of PAIRS[0].options) {
      for (const second of PAIRS[1].options) {
        for (const third of PAIRS[2].options) {
          const ids = [first.id, second.id, third.id];
          const mode = deriveMode(ids);
          expect(known.has(mode), `kombinace ${ids.join("+")} dala ${mode}`).toBe(true);
        }
      }
    }
  });

  it("nezáleží na pořadí klikání", () => {
    const ids = [PAIRS[0].options[0].id, PAIRS[1].options[1].id, PAIRS[2].options[0].id];

    expect(deriveMode(ids)).toBe(deriveMode([...ids].reverse()));
  });

  it("bez odpovědí nespadne", () => {
    expect(MODE_IDS).toContain(deriveMode([]));
  });

  it("zná svoje volby", () => {
    expect(isKnownChoice(PAIRS[0].options[0].id)).toBe(true);
    expect(isKnownChoice("vymyšlená-volba")).toBe(false);
  });
});

describe("oblasti pro rozdělení hodin", () => {
  it("mají texty ve všech jazycích", () => {
    for (const area of AREAS) {
      for (const locale of LOCALES) {
        expect(area.text[locale]?.title, `oblast ${area.id}: ${locale}`).toBeTruthy();
        expect(area.text[locale]?.hint, `oblast ${area.id}: ${locale}`).toBeTruthy();
      }
    }
  });

  it("je jich tolik, aby šlo rozdělovat a dalo se to přehlédnout", () => {
    expect(AREAS.length).toBeGreaterThanOrEqual(4);
    expect(AREAS.length).toBeLessThanOrEqual(8);
  });
});
