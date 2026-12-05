import { beforeAll, describe, expect, it } from "vitest";

/**
 * Šifrování citlivých polí při zápisu.
 *
 * Zapomenuté pole se nijak neprojeví: aplikace čte dál správně, jen
 * v databázi stojí čitelný text. Pozná se to až tím, že se někdo
 * podívá do tabulky — a to je pozdě. Tenhle test je jediné místo, kde
 * se to dá chytit dopředu.
 */

// Klíč musí stát dřív, než se modul poprvé zeptá — cachuje si ho.
beforeAll(() => {
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
});

async function walker() {
  const { encryptWritePayload } = await import("./prisma-extension");
  return encryptWritePayload;
}

async function isEncrypted(value: unknown) {
  const { isEncrypted: check } = await import("./field");
  return typeof value === "string" && check(value);
}

describe("encryptWritePayload", () => {
  it("zašifruje odpovědi z labyrintu", async () => {
    // Co komu člověk závidí a co nedodělal je citlivější než cíl,
    // který z toho vzejde.
    const encrypt = await walker();
    const result = encrypt({
      mode: "putting-off",
      answersJson: '{"envy":"kamarádce, že si otevřela ateliér"}',
    }) as Record<string, unknown>;

    expect(await isEncrypted(result.answersJson)).toBe(true);
    // Režim se šifrovat nemá — je to náš vlastní klíč, ne text od
    // uživatele, a hledá se podle něj.
    expect(result.mode).toBe("putting-off");
  });

  it("nenechá citlivý text projít ani ve vnořeném zápisu", async () => {
    const encrypt = await walker();
    const result = encrypt({
      user: { connect: { id: "u1" } },
      walk: { create: { answersJson: '{"regret":"nedodělaná dizertace"}' } },
    }) as { walk: { create: Record<string, unknown> } };

    expect(await isEncrypted(result.walk.create.answersJson)).toBe(true);
  });

  it("zašifruje všech šest oddílů profilu", async () => {
    // Profil smí obsahovat i zdraví. Zapomenutý oddíl by v databázi
    // ležel čitelně a nikdo by si toho nevšiml.
    const encrypt = await walker();
    const profile = {
      profileAbout: "Dvě děti, práce na směny.",
      profileDay: "Vstávám v pět, odpoledne volno.",
      profileLikes: "Les, keramika.",
      profileDislikes: "Hluk, běhání.",
      profileValues: "Rodina na prvním místě.",
      profileOther: "Bolí mě koleno.",
    };
    const result = encrypt(profile) as Record<string, unknown>;

    for (const field of Object.keys(profile)) {
      expect(await isEncrypted(result[field]), field).toBe(true);
    }
  });

  it("nezná už pole pro odměny pod starým jménem", async () => {
    // Sloupce se přejmenovaly. Kdyby staré jméno zůstalo v seznamu,
    // nic by se nerozbilo — ale nové by v něm mohlo chybět a test výš
    // by to chytil. Tohle hlídá, že přejmenování proběhlo celé.
    const encrypt = await walker();
    const result = encrypt({ rewardLikes: "x" }) as Record<string, unknown>;
    expect(result.rewardLikes).toBe("x");
  });

  it("obyčejná pole nechá být", async () => {
    const encrypt = await walker();
    const result = encrypt({ stationId: "cards", position: 3 }) as Record<
      string,
      unknown
    >;

    expect(result.stationId).toBe("cards");
    expect(result.position).toBe(3);
  });
});
