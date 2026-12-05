import { describe, expect, it } from "vitest";
import {
  answer,
  back,
  backToCrossroads,
  canGoBack,
  canAskModel,
  collected,
  currentStation,
  emptyWalk,
  isDone,
  leaveWith,
  modeOf,
  next,
  parseWalk,
  serializeWalk,
  skip,
  stepOf,
  visited,
} from "./walk";

/**
 * Běh průchodu labyrintem.
 *
 * Tohle je jediné místo, kde se rozhoduje, kam se jde dál — a chyba
 * tady znamená člověka, který uvízne na zastavení, nebo kterému se
 * ztratí odpovědi. Proto čisté funkce a testy na papíře.
 */

const onCrossroads = () => emptyWalk();

const afterCrossroads = () =>
  next(answer(emptyWalk(), "crossroads", { mode: "learn-something" }), "crossroads");

describe("cesta průchodu", () => {
  it("začíná na rozcestí", () => {
    expect(currentStation(onCrossroads())).toBe("crossroads");
  });

  it("volbou režimu se otevře zbytek cesty", () => {
    const walk = afterCrossroads();

    expect(modeOf(walk)).toBe("learn-something");
    expect(currentStation(walk)).not.toBe("crossroads");
    expect(stepOf(walk, currentStation(walk)).total).toBeGreaterThan(1);
  });

  it("po první odpovědi zůstane na zastavení", () => {
    /*
     * Karet je dvacet a hodiny se rozdělují do několika oblastí. Když
     * zastavení uzavírala první odpověď, první klik přehodil člověka
     * jinam, než stihl dodělat zbytek.
     */
    const walk = answer(afterCrossroads(), "cards", {
      liked: ["umet-opravit-kolo"],
      rejected: [],
    });

    expect(currentStation(walk)).toBe("cards");
    expect(isDone(walk, "cards")).toBe(false);
  });

  it("posune se až tlačítkem Dál", () => {
    const walk = next(
      answer(afterCrossroads(), "cards", { liked: ["umet-opravit-kolo"], rejected: [] }),
      "cards",
    );

    expect(currentStation(walk)).toBe("graveyard");
    expect(isDone(walk, "cards")).toBe(true);
    expect(walk.skipped).not.toContain("cards");
  });

  it("Dál bez odpovědi zastavení přeskočí", () => {
    const walk = next(afterCrossroads(), "cards");

    expect(walk.skipped).toContain("cards");
    expect(currentStation(walk)).toBe("graveyard");
  });

  it("přeskočené zastavení se bere jako vyřízené, ale nic nepřinese", () => {
    const walk = skip(afterCrossroads(), "cards");

    expect(isDone(walk, "cards")).toBe(true);
    expect(currentStation(walk)).not.toBe("cards");
    expect(collected(walk)).not.toContain("cards");
  });

  it("vyplnění přebije dřívější přeskočení", () => {
    // Kdo se vrátil a zastavení vyplnil, už ho nepřeskočil.
    const walk = answer(skip(afterCrossroads(), "cards"), "cards", {
      liked: ["umet-opravit-kolo"],
      rejected: [],
    });

    expect(walk.skipped).not.toContain("cards");
    expect(collected(walk)).toContain("cards");
  });

  it("vrátit se jde jen na to, co už je za námi", () => {
    const walk = next(
      answer(afterCrossroads(), "cards", { liked: [], rejected: [] }),
      "cards",
    );

    expect(visited(walk)).toEqual(["crossroads", "cards"]);
  });

  it("na konci cesty stojí střed", () => {
    // Kdo projde všechno a nic si nevybere, skončí ve středu —
    // a to je poctivý konec, takže se z něj nikam dál neposouvá.
    let walk = afterCrossroads();
    for (const station of [
      "cards",
      "graveyard",
      "good-day",
      "question",
      "candidates",
      "refine",
    ] as const) {
      walk = skip(walk, station);
    }

    expect(currentStation(walk)).toBe("centre");
  });
});

describe("podklady pro model", () => {
  it("samotné rozcestí nestačí", () => {
    // Režim říká, co člověk hledá, ne co o sobě ví. Volání s tímhle
    // jediným vstupem by stálo peníze a vrátilo frázi.
    expect(canAskModel(afterCrossroads())).toBe(false);
  });

  it("jedno vyplněné zastavení stačí", () => {
    const walk = answer(afterCrossroads(), "good-day", {
      text: "Den, kdy jsem dodělala tu skříň.",
    });

    expect(canAskModel(walk)).toBe(true);
  });

  it("přeskočená zastavení se do podkladů nepočítají", () => {
    const walk = skip(skip(afterCrossroads(), "cards"), "graveyard");

    expect(canAskModel(walk)).toBe(false);
  });
});

describe("uložení a načtení", () => {
  it("přežije cestu tam a zpátky", () => {
    const walk = answer(afterCrossroads(), "envy", {
      what: "že si otevřela ateliér",
    });

    expect(parseWalk(serializeWalk(walk))).toEqual(walk);
  });

  it("z prázdna udělá prázdný průchod", () => {
    expect(parseWalk(null)).toEqual(emptyWalk());
    expect(parseWalk("")).toEqual(emptyWalk());
  });

  it("z rozbitého obsahu nespadne", () => {
    /*
     * Uložený tvar se časem změní a člověk, který se po půl roce vrátí
     * k rozdělanému hledání, nemá dostat chybovou stránku. Dostane
     * prázdný labyrint.
     */
    expect(parseWalk("{tohle není json")).toEqual(emptyWalk());
    expect(parseWalk('{"answers":{"crossroads":{"mode":"neznámý"}}}')).toEqual(
      emptyWalk(),
    );
  });
});

describe("odchod s cílem", () => {
  it("jde hned z prvního zastavení", () => {
    // Kdo pozná svůj cíl na rozcestí, nemá důvod chodit dál.
    const walk = leaveWith(onCrossroads(), {
      title: "Naučit se vázat mašle na dárky",
      source: "own",
      weeks: 8,
    });

    expect(walk.chosen?.title).toBe("Naučit se vázat mašle na dárky");
  });

  it("odmítne cíl na dva týdny", () => {
    // Pod šest týdnů není co rozpadat — plánovač by si na tom vylámal
    // zuby a člověk by dostal plán o třech položkách.
    expect(() =>
      leaveWith(onCrossroads(), { title: "Uklidit sklep", source: "own", weeks: 2 }),
    ).toThrow();
  });
});

describe("změna režimu", () => {
  it("vrátí průchod na rozcestí a zahodí starou volbu", () => {
    /*
     * Režim mění zbytek cesty, takže se mění i to, na co se bude ptát.
     * Kdo se vrací, aby si vybral jinak, nemá se čeho držet — stará
     * volba by jen svítila jako vybraná.
     */
    const walk = backToCrossroads(afterCrossroads());

    expect(modeOf(walk)).toBeNull();
    expect(currentStation(walk)).toBe("crossroads");
  });

  it("odpovědi z ostatních zastavení nechá být", () => {
    const walk = backToCrossroads(
      answer(afterCrossroads(), "good-day", { text: "Den u moře." }),
    );

    expect(walk.answers["good-day"]?.text).toBe("Den u moře.");
  });
});

describe("zpátky o zastavení", () => {
  const twoStationsIn = () =>
    next(
      next(
        answer(afterCrossroads(), "cards", { liked: ["umet-opravit-kolo"], rejected: [] }),
        "cards",
      ),
      "graveyard",
    );

  it("vrátí na předchozí zastavení a odpovědi nechá", () => {
    const walk = back(twoStationsIn());

    expect(currentStation(walk)).toBe("graveyard");
    expect(walk.answers.cards?.liked).toEqual(["umet-opravit-kolo"]);
  });

  it("po dvou krocích zpět vede Dál zase po jednom", () => {
    // Kdyby zůstalo všechno za námi uzavřené, „Dál“ by skočilo
    // rovnou na konec a opravená odpověď by se nedala zkontrolovat.
    const walk = next(back(back(twoStationsIn())), "cards");

    expect(currentStation(walk)).toBe("graveyard");
  });

  it("z rozcestí zpátky nevede", () => {
    expect(canGoBack(onCrossroads())).toBe(false);
    expect(back(onCrossroads())).toEqual(onCrossroads());
  });

  it("na rozcestí se vrátí i s vybraným režimem", () => {
    const walk = back(afterCrossroads());

    expect(currentStation(walk)).toBe("crossroads");
    expect(modeOf(walk)).toBe("learn-something");
  });
});

describe("průchod uložený před tlačítkem Dál", () => {
  it("zastavení s odpovědí bere jako prošlá", () => {
    // Bez převodu by se rozdělaný průchod vrátil na rozcestí.
    const stored = JSON.stringify({
      answers: {
        crossroads: { mode: "learn-something" },
        cards: { liked: [], rejected: [] },
      },
      skipped: ["graveyard"],
    });

    expect(currentStation(parseWalk(stored))).toBe("good-day");
  });
});
