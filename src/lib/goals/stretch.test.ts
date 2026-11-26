import { describe, expect, it } from "vitest";
import { catchUpSlots, stretchRanges } from "./stretch";
import { addDays, parseIsoDate, toIsoDate } from "@/lib/plan/calendar";

/**
 * Roztažení zbytku plánu.
 *
 * Chyba v těchhle výpočtech se pozná až za týdny: den, který nepatří
 * do žádného období, se neprojeví ničím — jen v něm jednoho rána nic
 * není a plán se zastaví. Proto se tu hlídá hlavně návaznost, ne
 * konkrétní data.
 */

const ANCHOR = parseIsoDate("2026-12-01");
const OLD_TARGET = parseIsoDate("2027-03-01");
const NEW_TARGET = parseIsoDate("2027-06-01");

/** Tři období po zhruba měsíci, navazující na sebe. */
const BLOCKS = [
  { startDate: parseIsoDate("2026-12-01"), endDate: parseIsoDate("2026-12-31") },
  { startDate: parseIsoDate("2027-01-01"), endDate: parseIsoDate("2027-01-31") },
  { startDate: parseIsoDate("2027-02-01"), endDate: parseIsoDate("2027-03-01") },
];

describe("stretchRanges", () => {
  it("nechá první období začít na kotvě", () => {
    const stretched = stretchRanges({
      blocks: BLOCKS,
      anchor: ANCHOR,
      oldTarget: OLD_TARGET,
      newTarget: NEW_TARGET,
    });

    expect(toIsoDate(stretched[0].startDate)).toBe("2026-12-01");
  });

  it("dotáhne poslední období přesně na nový termín", () => {
    const stretched = stretchRanges({
      blocks: BLOCKS,
      anchor: ANCHOR,
      oldTarget: OLD_TARGET,
      newTarget: NEW_TARGET,
    });

    expect(toIsoDate(stretched.at(-1)!.endDate)).toBe("2027-06-01");
  });

  it("nenechá mezi obdobími mezeru ani překryv", () => {
    // Tohle je ta vlastnost, na které všechno stojí. Zkouší se na
    // nerovnoměrných obdobích i na nepěkném poměru, protože právě tam
    // se zaokrouhlení pozná.
    const uneven = [
      { startDate: parseIsoDate("2026-12-01"), endDate: parseIsoDate("2026-12-07") },
      { startDate: parseIsoDate("2026-12-08"), endDate: parseIsoDate("2027-01-19") },
      { startDate: parseIsoDate("2027-01-20"), endDate: parseIsoDate("2027-02-02") },
      { startDate: parseIsoDate("2027-02-03"), endDate: parseIsoDate("2027-03-01") },
    ];

    const stretched = stretchRanges({
      blocks: uneven,
      anchor: ANCHOR,
      oldTarget: OLD_TARGET,
      newTarget: parseIsoDate("2027-05-11"),
    });

    for (const [index, range] of stretched.entries()) {
      expect(
        range.endDate.getTime(),
        `období ${index + 1} končí dřív, než začalo`,
      ).toBeGreaterThanOrEqual(range.startDate.getTime());

      const next = stretched[index + 1];
      if (!next) continue;

      expect(
        toIsoDate(addDays(range.endDate, 1)),
        `mezi obdobím ${index + 1} a ${index + 2} je díra nebo překryv`,
      ).toBe(toIsoDate(next.startDate));
    }
  });

  it("zachová pořadí a počet období", () => {
    const stretched = stretchRanges({
      blocks: BLOCKS,
      anchor: ANCHOR,
      oldTarget: OLD_TARGET,
      newTarget: NEW_TARGET,
    });

    expect(stretched).toHaveLength(BLOCKS.length);
    for (const [index, range] of stretched.entries()) {
      const previous = stretched[index - 1];
      if (!previous) continue;
      expect(range.startDate.getTime()).toBeGreaterThan(
        previous.startDate.getTime(),
      );
    }
  });

  it("dá každému období víc času, ne míň", () => {
    const stretched = stretchRanges({
      blocks: BLOCKS,
      anchor: ANCHOR,
      oldTarget: OLD_TARGET,
      newTarget: NEW_TARGET,
    });

    for (const [index, range] of stretched.entries()) {
      const before = BLOCKS[index];
      const lengthBefore = before.endDate.getTime() - before.startDate.getTime();
      const lengthAfter = range.endDate.getTime() - range.startDate.getTime();
      expect(lengthAfter).toBeGreaterThanOrEqual(lengthBefore);
    }
  });

  it("nechá plán být, když se termín nikam neposouvá", () => {
    // Zkrácení sem nepatří — a spadnout kvůli němu by bylo horší než
    // nechat plán tak, jak byl.
    expect(
      stretchRanges({
        blocks: BLOCKS,
        anchor: ANCHOR,
        oldTarget: OLD_TARGET,
        newTarget: parseIsoDate("2027-02-01"),
      }),
    ).toEqual(BLOCKS);
  });

  it("na prázdném zbytku plánu nedělá nic", () => {
    expect(
      stretchRanges({
        blocks: [],
        anchor: ANCHOR,
        oldTarget: OLD_TARGET,
        newTarget: NEW_TARGET,
      }),
    ).toEqual([]);
  });
});

describe("catchUpSlots", () => {
  it("odehraje nestihnuté dny v pořadí hned od zítřka", () => {
    /*
     * Dagmařin příklad: je čtvrtek, od pondělí nic. Pondělí se má
     * odehrát v pátek, úterý v sobotu, středa v neděli — a zbytek
     * plánu se o tři dny posune. Ne že by se tři dny práce rozsypaly
     * mezi dny, které už svoje úkoly mají.
     */
    const slots = catchUpSlots({
      missedDates: [
        parseIsoDate("2026-11-23"),
        parseIsoDate("2026-11-24"),
        parseIsoDate("2026-11-25"),
      ],
      from: parseIsoDate("2026-11-27"),
    });

    expect(slots.map((slot) => [toIsoDate(slot.was), toIsoDate(slot.now)])).toEqual(
      [
        ["2026-11-23", "2026-11-27"],
        ["2026-11-24", "2026-11-28"],
        ["2026-11-25", "2026-11-29"],
      ],
    );
  });

  it("počet dvojic říká, o kolik se posouvá zbytek", () => {
    const slots = catchUpSlots({
      missedDates: [parseIsoDate("2026-11-23"), parseIsoDate("2026-11-25")],
      from: parseIsoDate("2026-11-27"),
    });

    // Dva nestihnuté dny znamenají posun o dva dny, i když mezi nimi
    // v kalendáři byla mezera — nedohání se prázdno, dohání se práce.
    expect(slots).toHaveLength(2);
    expect(toIsoDate(slots[1].now)).toBe("2026-11-28");
  });

  it("bez nestihnutých dnů nevrací nic", () => {
    expect(
      catchUpSlots({ missedDates: [], from: parseIsoDate("2026-12-01") }),
    ).toEqual([]);
  });
});
