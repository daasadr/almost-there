import { describe, expect, it } from "vitest";
import { isWorksheetSeason } from "./worksheet-season";

describe("isWorksheetSeason", () => {
  it("ukazuje bublinu do konce ledna", () => {
    expect(isWorksheetSeason(new Date("2026-12-30T12:00:00Z"))).toBe(true);
    expect(isWorksheetSeason(new Date("2027-01-31T22:59:59Z"))).toBe(true);
  });

  it("od 1. února pražského času ji schová", () => {
    expect(isWorksheetSeason(new Date("2027-01-31T23:00:00Z"))).toBe(false);
  });
});
