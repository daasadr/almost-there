# Tasks

Epic v Beads: `at-ls2`. Skupiny odpovídají dětským úkolům
`at-ls2.1` až `at-ls2.8`.

## 1. Kostra průchodu

- [x] 1.1 Model průchodu v Prismě (vlastník nebo anonym, režim, stav,
      sloupec s odpověďmi) a migrace; ověření: migrace projde a `npm run build`
      s `prisma generate` doběhne.
- [x] 1.2 Sloupec s odpověďmi mezi šifrovaná pole v
      `lib/crypto/prisma-extension.ts`; ověření: test uloží průchod
      a v surovém dotazu do databáze není čitelný text.
- [x] 1.3 Zastavení a pořadí pro jednotlivé režimy jako data
      v `src/content/labyrinth/`; ověření: test projde všechny režimy
      a hlásí neznámé zastavení i režim bez pořadí.
- [x] 1.4 Běh průchodu — které zastavení je na řadě, zápis odpovědi,
      přeskočení, návrat na hotové; ověření: testy nad čistou funkcí bez
      databáze.
- [x] 1.5 Uložení: databáze pro přihlášené, prohlížeč pro nepřihlášené,
      přenos průchodu při přihlášení; ověření: test přenosu a ruční
      zkouška, že se po obnovení stránky pokračuje tam, kde se skončilo.

## 2. Rozcestí

- [x] 2.1 Obsah režimů (věty v první osobě) v cs/en/de; ověření: test
      hlásí režim, kterému chybí kterýkoliv ze tří jazyků.
- [x] 2.2 Obrazovka rozcestí a změna režimu během průchodu; ověření:
      výběr režimu změní pořadí dalších zastavení.
- [x] 2.3 Větev „nevím" — dvojice otázek a odvození režimu i s tím,
      z čeho vyšel; ověření: testy odvození pro každou kombinaci
      odpovědí.

## 3. Zastavení bez modelu

- [x] 3.1 Komponenta karet budoucnosti, ovladatelná ukazatelem
      i klávesnicí; ověření: test přístupnosti z klávesnice a ruční
      zkouška na šířce 390 px.
- [x] 3.2 Balíčky karet pro režimy; ověření: test hlásí chybějící
      překlad i opakované `id` napříč balíčky.
- [x] 3.3 Zastavení „hřbitov nedodělaného" včetně otázky, co to
      zastavilo; ověření: odpovědi se objeví v podkladech průchodu.
- [x] 3.4 Zastavení „závist jako kompas" — přeskočitelné a s vysvětlením,
      proč se ptáme; ověření: přeskočení nezapíše do podkladů nic.
- [x] 3.5 Zastavení „rozdělení hodin"; ověření: test, že odeslání
      nejde, dokud součet nesedí.
- [x] 3.6 Zastavení „den, po kterém se dobře spalo"; ověření: text se
      uloží do podkladů a přežije obnovení stránky.
- [x] 3.7 Souhrn vlastních odpovědí bez modelu; ověření: test, že se
      sestaví i z jediného vyplněného zastavení.

## 4. Zastavení s modelem

- [x] 4.1 Sestavení zadání z podkladů a schéma odpovědi se třemi návrhy,
      u každého doložení a termín; ověření: testy nad sestaveným zadáním
      jako v `lib/ai/decompose.test.ts`.
- [x] 4.2 Tvrdá podmínka na výstup (termín zhruba šest týdnů až dva roky,
      ověřitelný cíl) v zadání i v kontrole odpovědi; ověření: test, že
      odpověď mimo rozsah neprojde.
- [x] 4.3 Zahození návrhu bez doložení a jedno opakování; ověření: test
      s podvrženou odpovědí modelu.
- [x] 4.4 Zastavení „ostrá otázka" — jedna doplňující otázka ze všeho
      dosavadního; ověření: zadání obsahuje podklady ze všech vyplněných
      zastavení.
- [x] 4.5 Zastavení „tepleji/chladněji" a druhé kolo návrhů; ověření:
      námitka se objeví v zadání pro druhé kolo.
- [x] 4.6 API tří zastavení s modelem včetně stropu pokusů (účet i IP)
      a minima podkladů před prvním voláním; ověření: testy stropu
      a odmítnutí prázdného zadání.
- [ ] 4.7 Review bezpečnosti zastavení s modelem — cizí průchod, vstupy
      od uživatele v promptu, logování, strop; nálezy opravit, přijatá
      rizika zapsat do `design.md`.

## 5. Konce labyrintu

- [x] 5.1 Odejít s vlastním cílem z kteréhokoliv zastavení; ověření:
      test z prvního i z posledního zastavení.
- [x] 5.2 Střed labyrintu — souhrn odpovědí a offline cesty (rozhovor
      s blízkým, procházka bez telefonu, otázka mozku před spaním);
      ověření: zobrazí se i při vyčerpaném stropu.
- [x] 5.3 Hlášky o vyčerpaném stropu i s datem obnovení; ověření:
      labyrint zůstane průchozí a texty jsou ve všech třech jazycích.

## 6. Předání do plánovače

- [x] 6.1 Předvyplnění zakládání cíle z průchodu (`?from=`), načtené na
      serveru; ověření: test, že se v adrese neobjeví text cíle.
- [x] 6.2 Nepřihlášený: po přihlášení se předvyplní z průchodu uloženého
      v prohlížeči; ověření: ruční zkouška celé cesty bez účtu.
- [ ] 6.3 Dohledání šablony podle podkladů; ověření: test, že se
      nenabídne šablona, která s cílem nesouvisí.
- [ ] 6.4 Review bezpečnosti předání — vlastnictví průchodu, cizí
      identifikátor, co se dostane do formuláře.

## 7. Soukromí, upozornění, jazyk

- [ ] 7.1 Smazání průchodu i s odpověďmi; ověření: test, že po smazání
      nezůstane žádná odpověď a cíl z něj vzniklý zůstává.
- [ ] 7.2 Odstavec do zásad soukromí o tom, co labyrint ukládá a jak se
      to maže; ověření: test porovná text zásad se seznamem toho, co se
      opravdu ukládá.
- [x] 7.3 Upozornění u návrhů, které se dotýkají zdraví, jídla, pohybu
      nebo duševního stavu; ověření: test nad návrhem z téhle oblasti.
- [ ] 7.4 Test nad českými texty labyrintu, který hlásí rodové tvary
      (`-l jsem/jsi`, `sám`, `sama`); ověření: test chytí podstrčenou
      větu v mužském rodě.

## 8. Uzavření

- [ ] 8.1 Projít celý labyrint na desktopu i na telefonu a vyfotit
      zastavení (Playwright); ověření: žádné vodorovné přetečení na
      390 px a všechna zastavení čitelná.
- [ ] 8.2 Projít labyrint s vyčerpaným stropem od začátku do konce;
      ověření: dá se dojít až k vlastnímu cíli bez jediného volání
      modelu.
- [ ] 8.3 `npm run check` i `npm run build` procházejí.
