import { describe, expect, it } from "vitest";
import { matchTemplate, prefillFromWalk } from "./handoff";
import { answer, emptyWalk, leaveWith } from "./walk";

/**
 * Předání cíle z labyrintu do plánovače.
 *
 * Dvě věci se tu můžou pokazit tiše. Do formuláře se dostane text,
 * který nikdo neřekl — a plán pak staví na vymyšleném výchozím bodě.
 * Nebo se nabídne šablona, která s cílem nesouvisí, a plán se řídí
 * odborným pokynem o běhání u cíle o kreslení.
 */

const chosen = () =>
  leaveWith(
    answer(emptyWalk(), "graveyard", {
      items: [{ what: "kurz kreslení", killedBy: "zimní semestr v práci" }],
    }),
    { title: "Nakreslit portrét z živého modelu", source: "own", weeks: 24 },
  );

describe("prefillFromWalk", () => {
  it("bez vybraného cíle nic nevrací", () => {
    expect(prefillFromWalk(emptyWalk())).toBeNull();
  });

  it("přenese název a spočítá termín z týdnů", () => {
    const prefill = prefillFromWalk(chosen());

    expect(prefill?.title).toBe("Nakreslit portrét z živého modelu");
    expect(prefill?.targetDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("výchozím bodem jsou dřívější pokusy, vlastními slovy", () => {
    // Co se jednou nepovedlo, říká o výchozí úrovni víc než cokoliv
    // jiného — a je to text, který napsal uživatel, ne my.
    expect(prefillFromWalk(chosen())?.startingPoint).toBe(
      "kurz kreslení — zimní semestr v práci",
    );
  });

  it("nepřidává nic, co člověk nenapsal", () => {
    const bare = leaveWith(emptyWalk(), {
      title: "Uběhnout maraton",
      source: "own",
      weeks: 30,
    });

    const prefill = prefillFromWalk(bare);

    expect(prefill?.startingPoint).toBeUndefined();
    expect(prefill?.description).toBeUndefined();
  });
});

describe("matchTemplate", () => {
  it("najde šablonu i přes české skloňování", () => {
    expect(matchTemplate("Natrénovat na maraton v Berlíně", "cs")).toBe("marathon");
    expect(matchTemplate("Chci doběhnout maratonu", "cs")).toBe("marathon");
  });

  it("nenabídne šablonu k cíli, se kterým nesouvisí", () => {
    // Špatná šablona je horší než žádná: plán by se řídil odborným
    // pokynem o úplně jiném oboru a nikdo by nepoznal proč.
    expect(matchTemplate("Naučit se vázat mašle na dárky", "cs")).toBeUndefined();
    expect(matchTemplate("Přespat v lese jen s tím, co unesu", "cs")).toBeUndefined();
  });

  it("nechytne se na krátké obecné slovo", () => {
    // „deset“ je v názvu šablony o prvních zákaznících, ale samo
    // o sobě neznamená nic.
    expect(matchTemplate("Přečíst deset knih", "cs")).toBeUndefined();
  });

  it("na prázdném názvu mlčí", () => {
    expect(matchTemplate("   ", "cs")).toBeUndefined();
  });

  it("funguje i v angličtině", () => {
    expect(matchTemplate("Train for a marathon next autumn", "en")).toBe("marathon");
  });
});
