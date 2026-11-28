/**
 * Hledání rodových tvarů v češtině.
 *
 * Minulý čas v češtině určuje rod, takže „zkusil jsi“ mluví k polovině
 * lidí. V jednotlivé větě se to pozná snadno; v několika stech větách
 * napříč třemi soubory ne — a nejhorší na tom je, že to zní normálně.
 *
 * Je to hrubý nástroj a nachytá jen nejčastější tvary. Chytá přitom
 * přesně ty, kterých se dopouštíme: sloveso v příčestí vedle `jsem`,
 * `jsi`, `sis`, `ses` nebo podmiňovacího `bys`, a osamocené „sám“
 * a „sama“.
 *
 * Schválně bez zpětných lomítek a bez zkratek jako `\s` nebo `\w`:
 * výraz se jednou dostal do souboru s useknutými lomítky a tiše
 * přestal hledat cokoliv. Test, který nic nenajde, vypadá úplně stejně
 * jako test, který prošel.
 */

const WORD = "[a-záčďéěíňóřšťúůýž]+";

const GENDERED = new RegExp(
  [
    // „zkusil jsi“, „jsi zkusil“
    `(jsem|jsi) ${WORD}l[aiy]?`,
    `${WORD}l[ay]? (jsem|jsi)`,
    // „sis ušil“, „ses naučil“ — tyhle se hledají nejhůř
    `(sis|ses) ${WORD}l[aiy]?`,
    // „koupil bys“, „bys koupil“
    `(bys|bych|byste|bychom) ${WORD}l[aiy]?`,
    `${WORD}l[aiy]? (bys|bych|byste|bychom)`,
    "(^| )sám[ ,.]",
    "(^| )sama[ ,.]",
  ].join("|"),
  "i",
);

/** Najde v textu rodový tvar, nebo vrátí `null`. */
export function genderedForm(text: string): string | null {
  const found = GENDERED.exec(text);
  return found ? found[0].trim() : null;
}
