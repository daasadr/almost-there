import { describe, expect, it } from "vitest";
import {
  buildUserPrompt,
  pickPlanLevel,
  planUnit,
  type DecomposeInput,
  type ReplanContext,
} from "./decompose";
import { goalLines } from "./expand";
import { addDays, parseIsoDate, splitRange } from "@/lib/plan/calendar";

/**
 * Volba nejvyšší úrovně rozpadu.
 *
 * Rozhoduje o ceně i o čitelnosti: desetiletý cíl rozdělený na měsíce
 * by měl 120 položek, které nikdo nepřečte a za které se zaplatí
 * pětinásobek. Tříletý cíl v týdnech je totéž ještě hůř.
 */

describe("pickPlanLevel", () => {
  it("krátký horizont rozdělí na týdny", () => {
    expect(pickPlanLevel(14)).toBe("week");
    expect(pickPlanLevel(70)).toBe("week");
  });

  it("střední horizont na měsíce", () => {
    expect(pickPlanLevel(71)).toBe("month");
    expect(pickPlanLevel(550)).toBe("month");
  });

  it("dlouhý horizont na roky", () => {
    expect(pickPlanLevel(551)).toBe("year");
    expect(pickPlanLevel(3650)).toBe("year");
  });

  it("žádný horizont nedá plán o jediném období", () => {
    /*
     * To je ta skutečná mez, na které záleží: plán s jedním obdobím
     * není plán, jen cíl přepsaný jinými slovy.
     *
     * Horní hranice je volnější, než tvrdí popis u funkce. Na rozhraní
     * měsíců a let vychází 550 dní na osmnáct měsíců, ne na patnáct —
     * je to čitelné, ale ta věta o „2 až 15 položkách" je zaokrouhlená.
     */
    const start = parseIsoDate("2026-09-21");

    for (const days of [14, 30, 70, 71, 200, 365, 550, 551, 1200, 3650]) {
      const level = pickPlanLevel(days);
      // Přes `splitRange`, ne dělením pevnou délkou: období se řežou
      // po hranicích kalendáře, takže počet nevychází z průměru.
      const ranges = splitRange(start, addDays(start, days), planUnit(level));

      expect(ranges.length, `${days} dní → ${level}`).toBeGreaterThanOrEqual(2);
      expect(ranges.length, `${days} dní → ${level}`).toBeLessThanOrEqual(20);
    }
  });
});

describe("planUnit", () => {
  it("převede úroveň na jednotku kalendáře", () => {
    expect(planUnit("week")).toBe("WEEK");
    expect(planUnit("month")).toBe("MONTH");
    expect(planUnit("year")).toBe("YEAR");
  });
});

/**
 * Zadání pro model při přeplánování.
 *
 * Tyhle testy stojí nad konkrétním průšvihem: cíl v polovině cesty se
 * po přepočtu rozjel znovu od nuly — založit aplikaci, založit
 * repozitář. Model to neudělal svévolně, zadání mu to řeklo třikrát
 * (pokyn ze šablony psaný od začátku, výchozí bod bez data a nic o tom,
 * co je hotové). Testy hlídají, že se to do zadání nevrátí.
 *
 * Kontroluje se text zadání, ne odpověď modelu. Co model udělá, se
 * testem zaručit nedá — co se ho zeptáme, ano.
 */

const TODAY = "2026-11-16";
const TARGET = "2027-05-16";
const RANGES = splitRange(parseIsoDate(TODAY), parseIsoDate(TARGET), "MONTH");

const BASE: DecomposeInput = {
  goal: "Od vibecodingu ke skutečnému programování",
  targetDate: TARGET,
  locale: "cs",
  today: TODAY,
  guidance: "Something that runs, in the first few days. Version control from the first week.",
  startingPoint: "Aplikaci si nechám napsat asistentem, sám jsem nenapsal skoro nic.",
};

const REPLAN: ReplanContext = {
  startedOn: "2026-05-04",
  pastMilestones: ["Běžící stránka, kterou sis napsal sám"],
  achieved: ["Běžící stránka, kterou sis napsal sám"],
  recentlyDone: ["Napsat ověření vstupu bez pomoci asistenta"],
  upcomingMilestones: ["Přihlašování, které si napíšeš sám"],
  completionRate: 0.7,
  missedDays: 9,
  deadlineMoved: true,
  blockers: [],
};

function prompt(input: Partial<DecomposeInput> = {}): string {
  return buildUserPrompt({ ...BASE, ...input }, "month", RANGES, TODAY);
}

describe("zadání při přeplánování", () => {
  it("zakáže naplánovat znovu, co je hotové", () => {
    expect(prompt({ replan: REPLAN })).toContain(
      "do not plan anything they have already done",
    );
  });

  it("vypíše dosažené milníky i odškrtané úkoly", () => {
    const text = prompt({ replan: REPLAN });

    expect(text).toContain("Běžící stránka, kterou sis napsal sám");
    expect(text).toContain("Napsat ověření vstupu bez pomoci asistenta");
    expect(text).toContain("never plan them again");
  });

  it("neuvádí postup, který se nestal", () => {
    // Cíl bez jediného odškrtnutí. Prázdný seznam s nadpisem „tohle máš
    // hotové" by modelu tvrdil něco, co není — a u nového cíle po pauze
    // je to rozdíl mezi navázáním a výmyslem.
    const text = prompt({
      replan: { ...REPLAN, achieved: [], recentlyDone: [] },
    });

    expect(text).not.toContain("Milestones they have actually reached");
    expect(text).not.toContain("The most recent work they ticked off");
  });

  it("označí výchozí bod za minulost a doplní datum", () => {
    const text = prompt({ replan: REPLAN });

    expect(text).toContain("when they set this goal on 2026-05-04");
    expect(text).toContain("This is history");
  });

  it("zarámuje pokyn ze šablony jako cestu od začátku", () => {
    expect(prompt({ replan: REPLAN })).toContain(
      "describes such a goal from its very beginning",
    );
  });

  it("při prvním rozpadu nic z toho nepřidává", () => {
    // Pro člověka, který cíl zakládá, je výchozí bod dnešek a pokyn
    // platí celý. Rámování by tam bylo matoucí.
    const text = prompt();

    expect(text).toContain("Where they are starting from.");
    expect(text).not.toContain("This is history");
    expect(text).not.toContain("describes such a goal from its very beginning");
    expect(text).not.toContain("REPLAN");
  });
});

/**
 * Zadání při prodloužení cíle.
 *
 * Prodloužení a skluz jsou dva opačné důvody psát plán znovu a dlouho
 * se nerozlišovaly: prodloužení dostávalo větu o nezměněném termínu
 * a o dohánění zameškaného. Model pak psal plán pro zaostávajícího
 * začátečníka člověku, který cíl právě dotáhl.
 */
describe("zadání při prodloužení cíle", () => {
  const EXTENSION: ReplanContext = { ...REPLAN, extension: true };

  it("řekne, že člověk cíle dosáhl a jde dál", () => {
    const text = prompt({ replan: EXTENSION });

    expect(text).toContain("EXTENSION");
    expect(text).toContain("They are not behind");
  });

  it("netvrdí, že se dohání skluz ani že termín zůstává", () => {
    const text = prompt({ replan: EXTENSION });

    expect(text).not.toContain("They want to catch up");
    expect(text).not.toContain("The deadline is unchanged");
    // Procento splnění u dotaženého cíle neříká nic a svádí k tomu,
    // naplánovat chybějící zbytek znovu.
    expect(text).not.toContain("Completion so far");
  });

  it("žádá těžší pokračování, ne opakování", () => {
    const text = prompt({ replan: EXTENSION });

    expect(text).toContain("Do not cover ground the original goal already covered");
    expect(text).toContain("has to ask more of them");
  });

  it("zvedne závěrečnou zkoušku místo zachování té staré", () => {
    const text = prompt({ replan: EXTENSION });

    expect(text).toContain("Raise the final challenge");
    expect(text).not.toContain("The final challenge stays the same thing");
  });

  it("u obyčejného přeplánování zkoušku naopak nechává být", () => {
    const text = prompt({ replan: REPLAN });

    expect(text).toContain("The final challenge stays the same thing");
    expect(text).not.toContain("Raise the final challenge");
  });
});

/**
 * Zadání u cíle, který navazuje na dotažený.
 *
 * Vazba na předchozí cíl bývala jen záznam pro historii a plán se jí
 * neřídil. Spoléhalo se na text, co si uživatel přenesl do výchozího
 * bodu — jenže ten se dá přepsat i smazat.
 */
describe("zadání u navazujícího cíle", () => {
  const CONTINUATION = {
    title: "Kurz skicování",
    restatement: "Umět nakreslit, co vidíš, tužkou a z ruky.",
    finalChallenge: "Nakreslit portrét z živého modelu za hodinu.",
    completionNote: "Portréty zvládnuté, krajina zatím ne.",
    achieved: ["Zvládnutá perspektiva na jednoduchých scénách"],
  };

  it("řekne, co má člověk za sebou, a odkud má plán začít", () => {
    const text = prompt({ continuation: CONTINUATION });

    expect(text).toContain("follows one the person has already finished");
    expect(text).toContain("Kurz skicování");
    expect(text).toContain("Nakreslit portrét z živého modelu za hodinu.");
    expect(text).toContain("Zvládnutá perspektiva na jednoduchých scénách");
    expect(text).toContain("Begin where that ended");
  });

  it("u cíle bez předchůdce mlčí", () => {
    expect(prompt()).not.toContain("follows one the person has already finished");
  });
});

describe("zadání pro týdny a dny", () => {
  const goal = {
    title: "Od vibecodingu ke skutečnému programování",
    targetDate: TARGET,
    restatement: null,
    finalChallenge: null,
    locale: "cs" as const,
    dailyCapacityMinutes: 60,
    restFrequency: "one full rest day per week",
    reflectionMinutesPerDay: 0,
  };

  it("nese dosažené milníky", () => {
    const text = goalLines({
      ...goal,
      achieved: ["Běžící stránka, kterou sis napsal sám"],
    }).join(" ");

    expect(text).toContain("Already reached on this goal");
    expect(text).toContain("Běžící stránka, kterou sis napsal sám");
  });

  it("u cíle bez dosažených milníků mlčí", () => {
    expect(goalLines(goal).join(" ")).not.toContain("Already reached");
  });
});

describe("profil v zadání", () => {
  const PROFILE = { day: "Pracuju na směny, volno mám dopoledne.", likes: "Les." };

  it("bez profilu v zadání nic z něj není", () => {
    expect(prompt()).not.toContain("About this person");
  });

  it("s profilem vypíše vyplněné oddíly", () => {
    const text = prompt({ profile: PROFILE });
    expect(text).toContain("Pracuju na směny, volno mám dopoledne.");
    expect(text).toContain("Les.");
  });

  it("dá profil až za výchozí bod", () => {
    // Výchozí bod mluví o tomhle cíli, profil o životě obecně — a co
    // model čte dřív, tomu dává větší váhu.
    const text = prompt({ profile: PROFILE });
    expect(text.indexOf("About this person")).toBeGreaterThan(
      text.indexOf(BASE.startingPoint!),
    );
  });

  it("platí i při přeplánování", () => {
    expect(prompt({ profile: PROFILE, replan: REPLAN })).toContain("Les.");
  });
});
