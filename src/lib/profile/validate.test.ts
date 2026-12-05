import { describe, expect, it } from "vitest";
import { PROFILE_SECTION_MAX } from "./fields";
import { parseProfileBody } from "./validate";

const EMPTY = {
  about: null,
  day: null,
  likes: null,
  dislikes: null,
  values: null,
  other: null,
};

describe("parseProfileBody", () => {
  it("uloží vyplněné oddíly pod jejich sloupce", () => {
    const data = parseProfileBody({ ...EMPTY, day: "Vstávám v pět.", likes: "Les." });
    expect(data).toMatchObject({
      profileDay: "Vstávám v pět.",
      profileLikes: "Les.",
      profileAbout: null,
    });
  });

  it("vymazaný oddíl uloží jako prázdno, ne jako mezery", () => {
    const data = parseProfileBody({ ...EMPTY, about: "   ", other: "" });
    expect(data?.profileAbout).toBeNull();
    expect(data?.profileOther).toBeNull();
  });

  it("odmítne příliš dlouhý oddíl a nevrátí nic k uložení", () => {
    const long = "a".repeat(PROFILE_SECTION_MAX + 1);
    expect(parseProfileBody({ ...EMPTY, values: long })).toBeNull();
  });

  it("vezme oddíl přesně na mezi", () => {
    const exact = "a".repeat(PROFILE_SECTION_MAX);
    expect(parseProfileBody({ ...EMPTY, values: exact })?.profileValues).toBe(exact);
  });

  it("odmítne neúplný profil", () => {
    // Vymazaný oddíl se nesmí plést s neposlaným.
    expect(parseProfileBody({ day: "Ráno běhám." })).toBeNull();
  });

  it("odmítne neznámé klíče", () => {
    // Formulář nic dalšího neposílá. Hlavně ne cizí `userId`.
    expect(parseProfileBody({ ...EMPTY, userId: "cizi" })).toBeNull();
  });

  it("odmítne tělo, které není objekt", () => {
    expect(parseProfileBody(null)).toBeNull();
    expect(parseProfileBody("profil")).toBeNull();
  });
});
