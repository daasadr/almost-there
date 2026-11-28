import { describe, expect, it } from "vitest";
import { evidenceLines, keepGrounded } from "@/lib/ai/labyrinth";
import { contentFor } from "./content";
import { buildEvidence, hasEvidence } from "./evidence";
import { answer, candidateSchema, emptyWalk, type Candidate } from "./walk";

/**
 * Podklady pro model a pojistky kolem nich.
 *
 * Dvě věci se tu hlídají a obě jsou o penězích a o důvěře: že se model
 * nevolá s prázdnou (to stojí peníze a vrátí frázi) a že se nezobrazí
 * návrh, který si vymyslel (to stojí důvěru a nepozná se to).
 */

const content = contentFor("cs");
const firstCard = content.cards[0];

const walkWith = () =>
  answer(
    answer(answer(emptyWalk(), "crossroads", { mode: "learn-something" }), "cards", {
      liked: [firstCard.id],
      rejected: [],
    }),
    "graveyard",
    { items: [{ what: "kurz kreslení", killedBy: "zimní semestr v práci" }] },
  );

describe("buildEvidence", () => {
  it("přeloží klíče karet na věty", () => {
    // V odpovědích je `id`, model potřebuje tu větu. Kdyby se posílalo
    // id, dostal by seznam nic neříkajících slov.
    const evidence = buildEvidence({ walk: walkWith(), content });

    expect(evidence.wants).toEqual([firstCard.text]);
    expect(evidence.wants[0]).not.toBe(firstCard.id);
  });

  it("nese nedodělané věci i s tím, co je zastavilo", () => {
    const evidence = buildEvidence({ walk: walkWith(), content });

    expect(evidence.unfinished).toEqual([
      { what: "kurz kreslení", killedBy: "zimní semestr v práci" },
    ]);
  });

  it("prázdný průchod nemá z čeho vycházet", () => {
    const empty = buildEvidence({ walk: emptyWalk(), content });

    expect(hasEvidence(empty)).toBe(false);
  });

  it("samotný režim se za podklad nepočítá", () => {
    // Režim říká, co člověk hledá, ne co o sobě ví.
    const onlyMode = buildEvidence({
      walk: answer(emptyWalk(), "crossroads", { mode: "for-fun" }),
      content,
    });

    expect(onlyMode.mode).toBeTruthy();
    expect(hasEvidence(onlyMode)).toBe(false);
  });
});

describe("zadání pro model", () => {
  it("vypíše jen to, co člověk vyplnil", () => {
    const text = evidenceLines(buildEvidence({ walk: walkWith(), content })).join("\n");

    expect(text).toContain("kurz kreslení");
    // Nadpis bez obsahu by modelu říkal, že se na něco ptalo a nic
    // z toho nevyšlo — což není totéž jako že se neptalo.
    expect(text).not.toContain("What they envy");
    expect(text).not.toContain("300 spare hours");
  });

  it("závist orámuje jako odpověď, ne jako přiznání", () => {
    const walk = answer(walkWith(), "envy", {
      who: "kamarádce",
      what: "že si otevřela ateliér",
    });

    const text = evidenceLines(buildEvidence({ walk, content })).join("\n");

    expect(text).toContain("že si otevřela ateliér");
    expect(text).toContain("envy is information rather than a fault");
  });
});

describe("keepGrounded", () => {
  const candidate = (why: string[]): Candidate => ({
    id: "x",
    title: "Nakreslit portrét z živého modelu",
    why,
    asks: "Tři hodiny týdně a jednou měsíčně model.",
    gives: "Portrét, který je k poznání.",
    weeks: 24,
  });

  it("nechá projít návrh doložený z odpovědí", () => {
    expect(keepGrounded([candidate(["kurz kreslení jsi nedodělal kvůli práci"])])).toHaveLength(
      1,
    );
  });

  it("zahodí návrh bez doložení", () => {
    // Vymyšlený návrh vypadá stejně chytře jako doložený a z ničeho se
    // to nepozná. Proto se to hlídá v kódu, ne jen v promptu.
    expect(keepGrounded([candidate([])])).toHaveLength(0);
    expect(keepGrounded([candidate([" "])])).toHaveLength(0);
  });
});

describe("tvrdá podmínka na výstup", () => {
  const base = {
    id: "x",
    title: "Uběhnout půlmaraton",
    why: ["běhání ti vyšlo nejvíc hodin"],
    asks: "Čtyři tréninky týdně.",
    gives: "Doběhnutý závod.",
  };

  it("pustí cíl mezi šesti týdny a dvěma lety", () => {
    expect(candidateSchema.safeParse({ ...base, weeks: 6 }).success).toBe(true);
    expect(candidateSchema.safeParse({ ...base, weeks: 104 }).success).toBe(true);
  });

  it("odmítne cíl, na kterém si plánovač vyláme zuby", () => {
    // Pod šest týdnů není co rozpadat, nad dva roky si plán nikdo
    // nepřečte — a „být spokojenější“ by vyšlo právě takhle.
    expect(candidateSchema.safeParse({ ...base, weeks: 3 }).success).toBe(false);
    expect(candidateSchema.safeParse({ ...base, weeks: 260 }).success).toBe(false);
  });

  it("odmítne návrh bez doložení už na schématu", () => {
    expect(candidateSchema.safeParse({ ...base, weeks: 12, why: [] }).success).toBe(
      false,
    );
  });
});
