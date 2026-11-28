import { describe, expect, it } from "vitest";
import {
  MODE_IDS,
  PATHS,
  STATIONS,
  STATION_IDS,
  pathFor,
  type StationId,
} from "./stations";

/**
 * Kostra labyrintu.
 *
 * Chyba v cestě se nijak neprojeví při psaní ani při sestavení — jen
 * jednoho dne někdo uvízne na zastavení, které nikam nevede, nebo
 * dostane návrhy dřív, než cokoliv vyplnil. Proto se cesty kontrolují
 * všechny najednou a strojově.
 */

describe("cesty režimů", () => {
  it("každý režim má cestu", () => {
    for (const mode of MODE_IDS) {
      expect(PATHS[mode], `režim ${mode} nemá cestu`).toBeDefined();
      expect(PATHS[mode].length, `cesta režimu ${mode} je prázdná`).toBeGreaterThan(0);
    }
  });

  it("cesty se skládají jen ze známých zastavení", () => {
    const known = new Set<string>(STATION_IDS);

    for (const mode of MODE_IDS) {
      for (const station of PATHS[mode]) {
        expect(known.has(station), `režim ${mode}: neznámé zastavení ${station}`).toBe(
          true,
        );
      }
    }
  });

  it("každá cesta začíná rozcestím a končí středem", () => {
    // Rozcestí určuje zbytek cesty, takže nemůže stát jinde než první.
    // Střed je poslední, protože je to konec pro toho, kdo cíl nenašel.
    for (const mode of MODE_IDS) {
      expect(PATHS[mode][0], `režim ${mode}`).toBe("crossroads");
      expect(PATHS[mode].at(-1), `režim ${mode}`).toBe("centre");
    }
  });

  it("žádné zastavení se v jedné cestě neopakuje", () => {
    for (const mode of MODE_IDS) {
      const seen = new Set<StationId>();
      for (const station of PATHS[mode]) {
        expect(seen.has(station), `režim ${mode}: ${station} dvakrát`).toBe(false);
        seen.add(station);
      }
    }
  });

  it("před prvním zastavením s modelem se něco sbírá", () => {
    /*
     * Tohle je ta chyba, která by stála peníze: model dostane prázdné
     * zadání a vrátí horoskop. Cesta na to musí být postavená už svým
     * pořadím, ne až kontrolou při volání.
     */
    for (const mode of MODE_IDS) {
      const firstAi = PATHS[mode].findIndex((station) => STATIONS[station].ai);
      expect(firstAi, `režim ${mode} nemá zastavení s modelem`).toBeGreaterThan(0);

      const collectsBefore = PATHS[mode]
        .slice(0, firstAi)
        .filter((station) => STATIONS[station].collects);

      expect(
        collectsBefore.length,
        `režim ${mode}: před modelem se nic nesbírá`,
      ).toBeGreaterThan(0);
    }
  });

  it("návrhy stojí před laděním", () => {
    for (const mode of MODE_IDS) {
      const candidates = PATHS[mode].indexOf("candidates");
      const refine = PATHS[mode].indexOf("refine");
      if (refine === -1) continue;

      expect(candidates, `režim ${mode} ladí návrhy, které nevznikly`).toBeGreaterThan(
        -1,
      );
      expect(refine, `režim ${mode}: ladění je před návrhy`).toBeGreaterThan(candidates);
    }
  });

  it("každé zastavení je aspoň v jedné cestě", () => {
    // Zastavení, které nikam nepatří, je mrtvý kód s obsahem ve třech
    // jazycích — tedy ta nejdražší možná verze mrtvého kódu.
    const used = new Set(MODE_IDS.flatMap((mode) => PATHS[mode]));

    for (const station of STATION_IDS) {
      expect(used.has(station), `zastavení ${station} není v žádné cestě`).toBe(true);
    }
  });
});

describe("pathFor", () => {
  it("bez zvoleného režimu vede jen na rozcestí", () => {
    expect(pathFor(null)).toEqual(["crossroads"]);
    expect(pathFor(undefined)).toEqual(["crossroads"]);
  });

  it("se zvoleným režimem vrátí jeho cestu", () => {
    expect(pathFor("for-fun")).toBe(PATHS["for-fun"]);
  });
});
