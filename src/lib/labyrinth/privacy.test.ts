import { describe, expect, it } from "vitest";
import { privacyByLocale } from "@/content/legal";
import { locales } from "@/i18n/routing";
import { encryptWritePayload } from "@/lib/crypto/prisma-extension";

/**
 * Shoda mezi tím, co zásady slibují, a tím, co kód dělá.
 *
 * Zásady zpracování se píšou jednou a kód se mění pořád. Věta „ukládá
 * se zašifrovaně" je přitom buď pravda, nebo lež — nic mezi tím —
 * a pozná se to jedině tak, že se zeptáme kódu.
 *
 * Tenhle test proto nehlídá, že je text hezký. Hlídá, že platí.
 */

process.env.ENCRYPTION_KEY ??= Buffer.alloc(32, 3).toString("base64");

function privacyText(locale: (typeof locales)[number]): string {
  const document = privacyByLocale[locale];
  return [
    document.intro,
    ...document.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
    ]),
  ].join("\n");
}

describe("zásady a labyrint", () => {
  it("zmiňují odpovědi z labyrintu ve všech jazycích", () => {
    for (const locale of locales) {
      expect(
        /labyrint/i.test(privacyText(locale)),
        `${locale}: zásady o labyrintu mlčí`,
      ).toBe(true);
    }
  });

  it("slibují šifrování, které kód opravdu dělá", () => {
    /*
     * Zásady tvrdí, že se odpovědi ukládají zašifrované. Šifrování se
     * řídí názvem sloupce, takže stačí přejmenovat pole a slib
     * přestane platit — bez jediné chyby a bez varování.
     */
    const written = encryptWritePayload({
      answersJson: '{"envy":"že si otevřela ateliér"}',
    }) as Record<string, unknown>;

    expect(String(written.answersJson).startsWith("enc:v1:")).toBe(true);
  });

  it("slibují smazání, které jde provést", async () => {
    // Nejde spustit mazání bez databáze, ale dá se ověřit, že ta cesta
    // vůbec existuje — a že se nesmazalo jen rozhraní.
    const server = await import("./server");
    expect(typeof server.deleteWalk).toBe("function");
  });
});
