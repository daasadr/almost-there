import { describe, expect, it } from "vitest";
import { purgeDate, retentionStep } from "./retention-rule";

/**
 * Výmaz obsahu 90 dní po konci předplatného.
 *
 * Zásady to slibují a dlouho to nic nedělalo. Chyba na jednu stranu
 * smaže cíle někomu, kdo o tom neví; na druhou nechá slib nesplněný.
 */

const day = (n: number) => new Date(Date.UTC(2027, 0, 1) + n * 86_400_000);
const ended = day(0);

describe("kdy se upozorňuje a maže", () => {
  it("bez data konce se nedělá nic", () => {
    expect(retentionStep({ endedAt: null, warnedAt: null, now: day(500) })).toBe("none");
  });

  it("před 76. dnem se nic neděje", () => {
    expect(retentionStep({ endedAt: ended, warnedAt: null, now: day(75) })).toBe("none");
  });

  it("76. den odchází upozornění", () => {
    expect(retentionStep({ endedAt: ended, warnedAt: null, now: day(76) })).toBe("warn");
  });

  it("po upozornění se čeká do 90. dne", () => {
    expect(retentionStep({ endedAt: ended, warnedAt: day(76), now: day(89) })).toBe("wait");
  });

  it("90. den se maže", () => {
    expect(retentionStep({ endedAt: ended, warnedAt: day(76), now: day(90) })).toBe("purge");
  });

  it("bez upozornění se nemaže, ani dlouho po termínu", () => {
    // Účet, kterému předplatné skončilo dávno před nasazením: nejdřív
    // upozornění, ne výmaz v tomtéž běhu.
    expect(retentionStep({ endedAt: ended, warnedAt: null, now: day(400) })).toBe("warn");
  });

  it("po pozdním upozornění se čeká aspoň týden", () => {
    expect(retentionStep({ endedAt: ended, warnedAt: day(400), now: day(405) })).toBe("wait");
    expect(retentionStep({ endedAt: ended, warnedAt: day(400), now: day(407) })).toBe("purge");
  });

  it("upozornění z dřívějšího konce předplatného neplatí", () => {
    // Člověk předplatné obnovil a znovu zrušil — nový konec, nové upozornění.
    expect(
      retentionStep({ endedAt: day(200), warnedAt: day(76), now: day(290) }),
    ).toBe("warn");
  });

  it("v upozornění je pozdější z obou termínů", () => {
    expect(purgeDate(ended, day(76))).toEqual(day(90));
    expect(purgeDate(ended, day(400))).toEqual(day(407));
  });
});
