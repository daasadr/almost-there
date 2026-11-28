import { describe, expect, it } from "vitest";
import cs from "../../../messages/cs.json";
import { genderedForm } from "../../../tests/genderless";
import { AREAS } from "./areas";
import { CARDS } from "./cards";
import { PAIRS } from "./discriminator";
import { MODES } from "./modes";

/**
 * Bezrodá čeština napříč celým labyrintem.
 *
 * Labyrint je zdaleka nejtextovější část aplikace — osm režimů,
 * šedesát karet, šest oblastí, dvě stě řádků rozhraní. Mužský rod
 * v tom zní normálně a přehlédne se; při psaní se mi to stalo dvakrát
 * během jednoho odpoledne.
 *
 * Kontrolují se všechny české texty labyrintu naráz, ne jen ty, na
 * které si někdo vzpomene.
 */

/** Všechny řetězce z oddílu `labyrinth` v překladech, i s cestou. */
function uiStrings(): { path: string; text: string }[] {
  const found: { path: string; text: string }[] = [];

  const walk = (value: unknown, path: string) => {
    if (typeof value === "string") {
      found.push({ path, text: value });
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, inner] of Object.entries(value)) {
      walk(inner, path ? `${path}.${key}` : key);
    }
  };

  walk((cs as Record<string, unknown>).labyrinth, "labyrinth");
  return found;
}

describe("čeština v labyrintu", () => {
  it("rozhraní nemluví v mužském rodě", () => {
    const strings = uiStrings();
    expect(strings.length, "oddíl labyrinth v cs.json je prázdný").toBeGreaterThan(
      50,
    );

    for (const { path, text } of strings) {
      const found = genderedForm(text);
      expect(found, `${path}: „${found}“`).toBeNull();
    }
  });

  it("karty nemluví v mužském rodě", () => {
    for (const card of CARDS) {
      const found = genderedForm(card.text.cs);
      expect(found, `karta ${card.id}: „${found}“`).toBeNull();
    }
  });

  it("režimy, oblasti a dvojice taky ne", () => {
    for (const mode of MODES) {
      for (const text of [mode.text.cs.title, mode.text.cs.hint]) {
        expect(genderedForm(text), `režim ${mode.id}`).toBeNull();
      }
    }

    for (const area of AREAS) {
      for (const text of [area.text.cs.title, area.text.cs.hint]) {
        expect(genderedForm(text), `oblast ${area.id}`).toBeNull();
      }
    }

    for (const pair of PAIRS) {
      expect(genderedForm(pair.question.cs), `dvojice ${pair.id}`).toBeNull();
      for (const option of pair.options) {
        expect(genderedForm(option.text.cs), `volba ${option.id}`).toBeNull();
      }
    }
  });

  it("pozná podstrčenou větu", () => {
    // Test, který nic nenajde, vypadá stejně jako test, který prošel.
    expect(genderedForm("Vzpomeň si, co jsi zkusil loni.")).toBe("jsi zkusil");
    expect(genderedForm("Věc, kterou sis ušil.")).toBe("sis ušil");
    expect(genderedForm("Koupil bys to znovu?")).toBe("Koupil bys");
    expect(genderedForm("Zvládneš to sám, bez pomoci.")).toBe("sám,");
  });
});
