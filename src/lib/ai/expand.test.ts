import { describe, expect, it } from "vitest";
import { goalLines, type GoalContext } from "./expand";

/**
 * Zadání při rozepisování období a dnů.
 *
 * Rozepisuje se postupně, dlouho po založení cíle. Kdyby se sem profil
 * nedostal, řídil by se jím jen první rozpad a konkrétní úkoly — kde
 * na běžném dni člověka záleží nejvíc — by vyšly obecné.
 */

const GOAL: GoalContext = {
  title: "Každý den něco, co jsem ještě nedělala",
  targetDate: "2027-01-31",
  locale: "cs",
  dailyCapacityMinutes: 45,
  restFrequency: "one full rest day per week",
  reflectionMinutesPerDay: 0,
};

describe("goalLines a profil", () => {
  it("bez profilu nic z něj neposílá", () => {
    expect(goalLines(GOAL).join("\n")).not.toContain("About this person");
  });

  it("s profilem pošle vyplněné oddíly", () => {
    const text = goalLines({
      ...GOAL,
      profile: { day: "Odpoledne mám volno.", dislikes: "Výšky." },
    }).join("\n");

    expect(text).toContain("Odpoledne mám volno.");
    expect(text).toContain("Výšky.");
  });

  it("s prázdným profilem nepošle ani nadpis", () => {
    const text = goalLines({ ...GOAL, profile: { about: "", day: null } }).join("\n");
    expect(text).not.toContain("About this person");
  });
});
