# Design

Tenhle dokument drží architekturu a rozhodnutí, na kterých stojí celek.
Podrobnosti jednotlivých zastavení — přesné znění otázek, obsah balíčků,
rozvržení obrazovek — se píšou až před prací na tom konkrétním zastavení,
jak to má projekt ve zvyku.

## Context

Motivace je v `proposal.md`, požadavky v `specs/goal-discovery/spec.md`.
Z existujícího kódu jsou podstatné tři věci:

- **Šifrování se řídí názvem pole**, ne modelem
  (`src/lib/crypto/prisma-extension.ts`). Nové citlivé pole stačí
  pojmenovat a zapsat do seznamu.
- **Volání modelu se účtují** přes `recordUsage` a hlídají stropem
  v korunách (`src/lib/ai/usage.ts`). Nepřihlášené uživatele tenhle
  mechanismus nezná.
- **Předvyplnění zakládání cíle už existuje** — `/app/goals/new?redo=<id>`
  načte zdrojový cíl na serveru a předá ho formuláři jako `prefill`.

## Goals / Non-Goals

**Design cílí na:**

- Přidání dalšího zastavení bez zásahu do běhu labyrintu.
- Obsah zastavení oddělený od kódu, aby se dal ladit bez nasazování
  nové logiky.
- Použitelnost bez účtu a bez modelu.

**Design neřeší:**

- Vzhled a přesná slova zastavení (patří k práci na nich).
- Jakékoliv měření chování uvnitř labyrintu nad rámec toho, co už
  Umami sbírá na veřejné části.

## Decisions

### Zastavení jako data, běh jako jeden automat

Každé zastavení je položka v seznamu: jeho druh, co vrací do podkladů,
a zda potřebuje model. Pořadí pro každý režim je zase jen seznam
identifikátorů. Běh labyrintu z toho jen čte — ví, které zastavení je
na řadě, co už je vyplněné a kam se jde dál.

Alternativa byla samostatná stránka a komponenta na zastavení s vlastní
navigací. Odmítnuto: deset zastavení krát osm režimů je příliš mnoho
míst, kde se dá rozbít pořadí, a změna pořadí by znamenala přepisovat
odkazy. Takhle je pořadí jedno pole v jednom souboru.

### Podklady jsou přírůstkový záznam, ne formulář

Každé zastavení zapíše do průchodu svůj kousek — přijaté karty,
nedokončené věci, rozdělení hodin, text. Model vždycky dostane všechno,
co je zatím zapsané. Zastavení se tím stávají nezávislá: přeskočené
prostě nic nepřidá, dvakrát vyplněné svůj kousek přepíše.

Je to zároveň důvod, proč se dá odejít z kteréhokoliv místa — podklady
nemusí být úplné, aby se z nich dalo něco vyčíst.

**Odchylka 5. 12. 2026 — kde se stojí, určuje „Dál“, ne odpověď.**
Původně bylo zastavení hotové, jakmile mělo odpověď. Při prvním
průchodu naostro se ukázalo, že první klik na kartu, první posun
slideru hodin nebo první písmeno textu člověka přehodí na další
zastavení, než stihne dodělat zbytek — a cesta zpátky nebyla. Průchod
má proto pole `passed`: zastavení se uzavře až tlačítkem „Dál“
(bez odpovědi to je přeskočení) a „Zpět“ znovu otevře předchozí
zastavení i všechno za ním, odpovědi nechá. Rozcestí jde dál hned po
volbě, protože je to jediná volba. Průchody uložené před změnou si
`passed` doplní z odpovědí, aby se nevrátily na začátek.

### Jedno šifrované pole místo tabulky odpovědí

Průchod je jeden řádek a odpovědi v něm jeden sloupec JSON. Šifrování
Prismy pracuje podle názvu pole, takže se sloupec pojmenuje tak, aby
spadl mezi šifrovaná — stejně jako `planJson` u koupených plánů.

Alternativa — tabulka s jednou odpovědí na řádek — by dala hezčí dotazy,
jenže se na odpovědi nikdy nedotazujeme: čtou se vždycky všechny
najednou a jdou rovnou do promptu. Za to nestojí deset řádků na průchod
a desítky dešifrování.

### Nepřihlášený má průchod v prohlížeči

Bez účtu se průchod ukládá do prohlížeče (`lib/safe-storage.ts`),
přihlášenému do databáze. Tvar je stejný, takže se při přihlášení dá
průchod přenést — a přesně tenhle okamžik nastane, když si člověk
vybral cíl a chce ho naplánovat.

Alternativa byla řádek v databázi pro každého návštěvníka s cookie. To
znamená ukládat osobní texty lidem, kteří žádný účet nechtěli; u otázky
na závist a na vlastní neúspěchy je to špatně.

### Model se volá nejvýš třikrát za průchod

Ostrá otázka, návrhy, ladění. Nic jiného model nedělá — karty, dvojice
na určení režimu i rozdělení hodin jsou psané ručně a vyhodnocují se
počítáním.

Strop se počítá jako počet pokusů za měsíc, ne v korunách: člověk má
vědět, kolik mu zbývá, a „zbývá ti 14 Kč" nikomu nic neřekne. Strop
v korunách (`assertWithinBudget`) platí dál jako tichá pojistka.

Zastavení s modelem se navíc nespustí, dokud není vyplněné aspoň jedno
zastavení s podklady. Volání s prázdným zadáním by stálo peníze a
vrátilo horoskop.

### Nepřihlášené hlídá strop na adresu

Pro nepřihlášené se počítá podle IP (`lib/rate-limit.ts`), pro
přihlášené podle účtu. Je to slabší ochrana, ale labyrint je zdarma
schválně — tvrdší zeď by zahnala přesně ty lidi, kvůli kterým vzniká.

### Návrh bez doložení se nezobrazí

Model vrací ke každému návrhu seznam odkazů na to, z čeho vyšel.
Odpověď, která je nemá, se zahodí a zkusí se znovu — jednou. Je to
jediná mechanická pojistka proti tomu, aby se z labyrintu stal
horoskop, a stojí za to ji mít v kódu, ne jen v promptu.

### Předání přes identifikátor průchodu, ne přes adresu

Cíl se do zakládání plánu předá jako `/app/goals/new?from=<průchod>`
a text se načte na serveru, stejně jako u `?redo=`. Texty cílů v adrese
by skončily v historii prohlížeče a v logu nginxu.

U nepřihlášeného, který průchod nemá v databázi, se předvyplní
z prohlížeče po přihlášení.

### Kde vznikají texty

Dvě místa, každé z jiného důvodu:

- **`messages/{cs,en,de}.json`** — ovládání a rámec: popisky tlačítek,
  nadpisy zastavení, hlášky o stropu. Je toho hodně, ale je to tentýž
  druh textu jako zbytek aplikace.
- **`src/content/labyrinth/`** — obsah: balíčky karet, znění režimů,
  otázky zastavení. Tady je u každé položky stabilní `id` a text ve
  všech třech jazycích pohromadě, jako u šablon v `src/content/templates`.
  Důvod je stejný jako tam: je to dlouhý obsah s identitou, ne řetězce
  rozhraní, a v JSONu s překlady by se v něm nedalo vyznat.

Pokyny pro model se píšou **jen anglicky a jen jednou**, jako u šablon.

### Bez nové závislosti

Nic z toho nepotřebuje nový balíček. Karty se ovládají ukazatelem
a klávesnicí přes vlastní komponentu, posuvníky na rozdělení hodin jsou
`input[type=range]`. Dopad na velikost balíku je tedy jen vlastní kód,
na výkon žádný — zastavení jsou malé obrazovky bez animovaných seznamů.

Knihovna na gesta by přidala desítky kilobajtů kvůli jedné obrazovce a
labyrint musí být rychlý i na telefonu, který na web přijde ze sociální
sítě.

## Risks / Trade-offs

- **Horoskopový efekt** → návrh se nezobrazí bez doložení z vlastních
  odpovědí; model dostává citace jako povinnou část odpovědi.
- **Odpadávání v půlce** → každé zastavení stojí samo, průchod se
  ukládá průběžně a odejít s cílem jde odkudkoliv.
- **Cena a zneužití** → nejvýš tři volání na průchod, strop pokusů za
  měsíc, minimum podkladů před prvním voláním, strop v korunách jako
  pojistka.
- **Citlivá data** → šifrovaný sloupec, smazání celého průchodu, bez
  účtu se neukládá nic na server.
- **Množství textu ve třech jazycích** → rámec do `messages`, obsah do
  `src/content/labyrinth` s texty pohromadě; chybějící překlad se
  neprojeví jako chyba, takže na to musí být kontrola při psaní.
- **Rod v češtině** → nejvíc textu, jaký zatím jedna změna přinesla,
  a rodové tvary se přehlédnou snadno. Navrhuje se test, který projde
  české texty labyrintu a hlásí `-l jsem/jsi`, `sám`, `sama` a podobné
  tvary. Je to hrubý nástroj, ale chytí přesně tu chybu, která se jinak
  pozná až od uživatele.
- **Obsah může být slabý** → karty a otázky se dají měnit bez zásahu do
  logiky, takže se dá ladit podle toho, kde lidé odpadávají.

## Migration Plan

Změna je přírůstková: nic stávajícího nemění chování.

1. Migrace schématu — tabulka průchodu a nová hodnota v číselníku
   operací modelu. Nasazuje se `./deploy/deploy.sh`, aby proběhl
   kontejner `migrate`.
2. Nové pole do seznamu šifrovaných v `prisma-extension.ts` **ve stejném
   nasazení** jako migrace. Opačné pořadí znamená řádky v otevřené
   podobě, které se pak musí dohánět ručně.
3. Zveřejnění odkazu na labyrint až potom.

Návrat zpět: odebrat odkazy na labyrint. Tabulka může zůstat, nic
jiného na ní nestojí.

## Rozhodnuté otázky

Původně otevřené, rozhodnuto 30. 11. 2026.

- **Strop pokusů s modelem:** tři průchody měsíčně pro účty, jeden denně
  pro nepřihlášené (`lib/labyrinth/limit.ts`). Návrh zněl „jeden pro
  nepřihlášené" bez okna. Den je proto, že u nepřihlášeného není kde
  držet měsíční počet — otisk adresy v paměti přežije jen do restartu,
  takže měsíc by byl slib, který se nedá dodržet.
  *Odchylka 5. 12. 2026 (`at-byx`):* u nepřihlášených se počítala
  každá volání se stropem jedna, takže po otázce narazili u návrhů.
  Strop je teď tři volání denně (otázka, návrhy, druhé kolo) a počítá
  se jen volání, které model obsloužil — selhání, třeba došlé kredity,
  nic neubere.
- **Velikost balíčku karet:** zhruba dvacet na režim, nejméně patnáct;
  dolní mez hlídá test. Odhad čtyřicet až šedesát se ukázal jako moc:
  karty se rozhodují po jedné a padesát unaví dřív, než zastavení něco
  rozdělí. Režim „zkusit nanečisto" měl jedenáct, dopsány čtyři.
  Upravit podle toho, jak se bude labyrint procházet.
- **Jméno v UI:** nadpis „Najdi svůj cíl", pod ním podtitul „Labyrint".
  Nadpis říká, co tu člověk udělá; samotné slovo labyrint nic neřekne.

## Review bezpečnosti

Provedeno 28. 11. 2026, úkoly `at-ls2.4` a `at-ls2.6`.

**Vlastnictví je v podmínce dotazu, ne v kontrole po načtení.** Čtení,
zápis i smazání průchodu mají `userId` přímo ve `where`, takže cizí
průchod se nenačte ani tomu, kdo zná jeho `id`. Předvyplnění formuláře
načte průchod uživatele a teprve pak porovná `id` z adresy — cizí
identifikátor prostě nesedí a nic se nepředvyplní.

**Průchod chodí od klienta a je to tak správně.** U nepřihlášeného je
jeho prohlížeč jediné místo, kde průchod existuje; posílat se tedy
musí. Vyplývá z toho, že si v něm jde vymyslet cokoliv — a proto:

- Karty se překládají přes seznam, takže vymyšlené `id` propadne samo.
- Neznámá oblast se zahodí. Bez toho by se vymyšlený text dostal do
  zadání pro model a platily by se za něj tokeny. Opraveno v rámci
  review.
- Velikost zadání je shora omezená schématem (délky textů, počty
  položek), takže se nedá nafouknout do nekonečna.

**Vsunuté pokyny do promptu jsou vlastní text vlastního hledání.**
Závist, nedodělané věci, odpověď na otázku — to všechno píše uživatel
a jde to do jeho vlastního zadání. Kdo si tam napíše pokyn pro model,
pokazí si svoje návrhy. Je to stejná úvaha jako u `deferReason`
v přeplánování.

**Logy a účtování neobsahují obsah.** Hlásí se, které zastavení
selhalo, a účtuje se počet tokenů se štítkem „labyrint — <fáze>".
Žádná odpověď uživatele nikam neodchází.

### Přijatá rizika

- **Strop pro nepřihlášené je slabý.** Počítá se podle otisku adresy
  v paměti procesu, takže ho restart vynuluje a rotace adres obejde.
  Tvrdší zeď (účet, captcha) by zahnala přesně ty lidi, kvůli kterým
  labyrint vznikl. Strop v korunách nad celým provozem platí dál.
- **Ukládání průchodu nemá vlastní strop.** Přihlášený může psát do
  databáze tak rychle, jak stíhá klikat; klient zápisy zdržuje, ale
  nic to nevynucuje. Je to jeden řádek na účet, takže se tím nedá
  narůst. *Oprava 6. 12. 2026:* jeden řádek na účet to není — bez
  platného `walkId` se založí nový. Peníze to nestojí, jen místo;
  úkol `at-cv3`.

### Kontrola 6. 12. 2026

- **Labyrint neměl strop v korunách.** Přihlášeným se nehlídala
  měsíční útrata za model (`assertWithinBudget`), kterou mají všechna
  ostatní volání, a průchod, který už model použil, pouštěl další
  volání bez omezení. Jedním průchodem šlo volat model donekonečna,
  i bez předplatného. Opraveno: kontrola útraty a denní strop dvanácti
  volání na účet (`lib/labyrinth/limit.ts`).
- **Závislosti:** `npm update` a `npm audit fix` v mezích verzí.
  Zbývající nálezy jsou jen v nástrojích, které neobsluhují požadavky
  (`tar` v CLI Capacitoru, `effect` v konfiguraci Prisma); oprava by
  znamenala Prismu 6.

### Úpravy 9. 12. 2026

- **„Už to vím, mám svůj cíl" vypadalo, že nedělá nic.** Formulář
  s vlastním cílem se přidával až pod celé zastavení a spodní tlačítka,
  zatímco tlačítko je nahoře — po kliknutí se v dohledu nic nezměnilo.
  Teď formulář nastoupí místo zastavení, stránka se posune nahoru
  a kurzor je v poli. Chování zůstává podle specifikace: labyrint končí
  a cíl jde do zakládání plánu.
- **Karty budoucnosti jdou procházet tam i zpátky.** Dřív karta po
  rozhodnutí zmizela a vrátit se k ní nešlo. Lidi si chtějí nejdřív
  prohlédnout celou nabídku a pak vybírat, takže přibyla tlačítka
  Předchozí a Další a rozhodnutí jde změnit nebo druhým klikem vzít
  zpátky. Odpověď zastavení se tím nemění (`liked`, `rejected`).
- **Cíl z labyrintu nešel založit kvůli dlouhému názvu.** Formulář cíle
  pustí 80 znaků (`MAX_GOAL_TITLE`), návrhy od modelu jich mívaly přes
  sto. Model teď píše krátký věcný název (do 60 znaků) a zvlášť pole
  `detail` s tím, co přesně cíl znamená. Předání do formuláře skládá
  popis z `detail`, „co z toho bude", „co to bude chtít" a doložení
  z odpovědí; vlastní cíl má nepovinné pole na podrobnosti. Delší
  názvy (uložené dřív) předání zkrátí na hranici slova a celé znění
  dá na začátek popisu. Schéma průchodu nechává 200 znaků schválně —
  přísnější by rozdělané průchody při načtení zahodilo.
- *Odchylka od dřívějšího rozhodnutí:* popis už nejsou jen citace
  z odpovědí, ale i věty modelu z návrhu (`detail`, `asks`, `gives`).
  Člověk je u návrhu viděl a podle nich si ho vybral, takže nejde
  o text, který by nikdo neřekl; pro plánovač jsou to nejpřesnější
  údaje o cíli, jaké existují.
