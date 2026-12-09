# Spec Delta

## Purpose

Pomáhá člověku, který neví, co by si měl dát za cíl, dojít k jednomu
pojmenovanému cíli, se kterým se dá rovnou založit plán — a to tak, že
se ho na jeho touhy neptá přímo, ale nechá ho reagovat na konkrétní
nabídky a vzpomínky.

## ADDED Requirements

### Requirement: Jedna cesta se zastaveními

Labyrint SHALL vést jednou cestou složenou ze zastavení v daném pořadí.
Cesta NESMÍ obsahovat slepé uličky ani větvení, ze kterého by se člověk
nedostal dál. Z každého zastavení SHALL být vidět, kolik cesty je za ním
a kolik před ním.

#### Scenario: Průchod zastaveními

- **WHEN** člověk vstoupí do labyrintu
- **THEN** dostane první zastavení a údaj o tom, kolikáté z kolika to je
- **AND** po jeho dokončení přejde na následující zastavení
- **AND** může se vrátit na kterékoliv zastavení, kterým už prošel

#### Scenario: Přeskočení zastavení

- **WHEN** člověk zastavení přeskočí
- **THEN** cesta pokračuje dalším zastavením
- **AND** přeskočené zastavení se do podkladů nezapočítá

### Requirement: Odejít s cílem se dá z každého zastavení

Na každém zastavení SHALL být možnost odejít s pojmenovaným cílem.
Labyrint NESMÍ podmiňovat předání cíle tím, že se dojde na konec.

#### Scenario: Prozření v půlce cesty

- **WHEN** člověk na třetím zastavení pozná, co je jeho cíl, a napíše ho
- **THEN** labyrint končí a cíl se předá do zakládání plánu
- **AND** zbývající zastavení se nenabízejí jako nedokončená povinnost

### Requirement: Režim hledání určuje cestu

První zastavení SHALL nabídnout, jaký cíl člověk hledá, a podle volby
SHALL určit pořadí a obsah dalších zastavení. Volby SHALL být psané jako
věty v první osobě, ne jako štítky. Člověk SHALL mít možnost odpovědět,
že neví.

#### Scenario: Volba režimu

- **WHEN** si člověk vybere režim
- **THEN** další zastavení odpovídají zvolenému režimu
- **AND** režim jde kdykoliv během průchodu změnit

#### Scenario: Člověk neví, co hledá

- **WHEN** zvolí „nevím"
- **THEN** dostane krátkou sérii dvojic, ze kterých režim vyjde sám
- **AND** výsledný režim se mu ukáže i s tím, z čeho vyšel
- **AND** může ho přijmout nebo si zvolit jiný

### Requirement: Zastavení se ptají nepřímo

Zastavení, která sbírají podklady, SHALL se ptát na konkrétní věci, na
které jde odpovědět bez introspekce — reakce na nabídku, vzpomínka na
konkrétní den, rozdělení omezeného času, přiznaná závist, nedokončené
věci. Labyrint NESMÍ stavět na přímých otázkách po hodnotách, touhách
ani poslání.

#### Scenario: Karty budoucnosti

- **WHEN** člověk projde balíčkem konkrétních budoucností
- **THEN** u každé odpovídá jen přijetím nebo odmítnutím
- **AND** přijaté karty se zapíšou do podkladů
- **AND** mezi kartami se dá volně chodit tam i zpátky a rozhodnutí
  u kterékoliv karty jde změnit nebo vzít zpátky

#### Scenario: Nedokončené věci

- **WHEN** člověk vypíše, co začal a nedodělal
- **THEN** se u každé věci ptá, co ji zastavilo
- **AND** odpovědi se zapíšou do podkladů jako překážky

#### Scenario: Nucené rozdělení času

- **WHEN** člověk rozděluje omezený počet hodin mezi oblasti
- **THEN** rozdělení nejde odeslat, dokud součet nesedí
- **AND** pořadí oblastí podle hodin se zapíše do podkladů

#### Scenario: Citlivé zastavení jde přeskočit

- **WHEN** se zastavení ptá na závist nebo na nespokojenost
- **THEN** je u něj řečeno, proč se na to ptáme
- **AND** jde přeskočit bez jakéhokoliv dopadu na zbytek cesty

### Requirement: Návrhy cílů ukazují, z čeho vyšly

Zastavení s návrhy SHALL vrátit tři záměrně odlišné cíle. U každého
SHALL být uvedeno, ze kterých odpovědí člověka vyšel, co po něm bude
chtít, co z toho bude a kolik času zabere. Návrh bez doložení, z čeho
vyšel, SE NESMÍ zobrazit.

#### Scenario: Tři návrhy po průchodu zastaveními

- **WHEN** člověk dojde k zastavení s návrhy a má vyplněné alespoň jedno
  zastavení s podklady
- **THEN** dostane tři cíle, které se navzájem liší
- **AND** u každého vidí své vlastní odpovědi, ze kterých cíl vznikl

#### Scenario: Žádný z návrhů nesedí

- **WHEN** člověk odmítne všechny tři
- **THEN** je to přijato jako platná odpověď
- **AND** cesta pokračuje dalším zastavením

### Requirement: Navržený cíl musí jít naplánovat

Každý navržený cíl SHALL být takový, aby z něj plánovač uměl udělat
plán: SHALL mít navržený termín v rozmezí zhruba šesti týdnů až dvou
let a SHALL být ověřitelný — tedy musí jít poznat, že je splněný.
Návrhy typu „být spokojenější" SE NESMÍ nabízet.

#### Scenario: Návrh se předává do plánovače

- **WHEN** si člověk vybere návrh
- **THEN** předvyplní se název, popis, výchozí bod a termín
- **AND** název je krátký a vejde se do formuláře cíle; co přesně cíl
  znamená a co se do názvu nevešlo, stojí v popisu
- **AND** když se podkladům podobá některá šablona, předvyplní se i ta
- **AND** člověk může všechno před založením změnit

### Requirement: Ladění návrhů reakcí

Po návrzích SHALL labyrint nabídnout, aby člověk u každého řekl, jestli
je blíž nebo dál, a proč. Na základě toho SHALL vrátit upravené návrhy.

#### Scenario: Druhé kolo

- **WHEN** člověk označí jeden návrh jako blízký a napíše, co mu na něm
  vadí
- **THEN** dostane upravené návrhy, které s tou námitkou počítají

### Requirement: Střed labyrintu je poctivý konec

Kdo projde všechna zastavení a nenajde cíl, SHALL dostat střed
labyrintu: nabídku věcí, které se dělají mimo aplikaci a které v hledání
cíle pomáhají. Labyrint NESMÍ tenhle konec podávat jako selhání ani na
něm nic nabízet k prodeji.

#### Scenario: Průchod bez nalezeného cíle

- **WHEN** člověk projde všechna zastavení a žádný cíl si nevybere
- **THEN** dostane shrnutí svých vlastních odpovědí
- **AND** nabídku offline cest — rozhovor s blízkým člověkem nad tímhle
  tématem, procházka bez telefonu, zadání otázky mozku před spaním
  a zachycení první myšlenky po probuzení
- **AND** možnost vrátit se k rozdělanému průchodu později

### Requirement: Zdarma, s měsíčním stropem na použití modelu

Labyrint SHALL být přístupný bez předplatného i bez přihlášení.
Zastavení, která volají model, SHALL mít měsíční strop pokusů. Po jeho
vyčerpání SHALL zůstat celý labyrint průchozí bez nich.

#### Scenario: Vyčerpaný strop

- **WHEN** člověk vyčerpá měsíční počet pokusů
- **THEN** se mu to řekne i s tím, kdy se strop obnoví
- **AND** zastavení bez modelu jdou procházet dál
- **AND** místo návrhů od modelu dostane souhrn svých vlastních odpovědí
- **AND** může si cíl pojmenovat sám a odejít s ním

#### Scenario: Nepřihlášený návštěvník

- **WHEN** labyrintem prochází někdo bez účtu
- **THEN** projde ho celý včetně zastavení s modelem, v rámci stropu pro
  nepřihlášené
- **AND** k založení plánu z vybraného cíle potřebuje účet

### Requirement: Rozdělaný průchod se neztratí

Labyrint SHALL uchovat odpovědi rozdělaného průchodu a umožnit návrat
k němu. Přihlášenému SHALL zůstat průchod dostupný i na jiném zařízení.

#### Scenario: Návrat k rozdělanému průchodu

- **WHEN** se člověk vrátí do labyrintu, který nedokončil
- **THEN** pokračuje tam, kde skončil, i se svými odpověďmi
- **AND** může místo toho začít znovu od začátku

### Requirement: Odpovědi z labyrintu jsou soukromé

Odpovědi SHALL být uložené zašifrovaně stejně jako obsah cílů. U každého
průchodu SHALL jít smazat všechno, co v něm člověk napsal. Odpovědi SE
NESMÍ použít k ničemu jinému než k hledání cíle v tom průchodu.

#### Scenario: Smazání průchodu

- **WHEN** člověk smaže průchod labyrintem
- **THEN** zmizí i všechny odpovědi, které v něm napsal
- **AND** cíl, který z něj případně vznikl, zůstává

#### Scenario: Co se o ukládání říká

- **WHEN** se zastavení ptá na něco osobního
- **THEN** je u něj vidět, kde odpovědi leží a že jdou smazat

### Requirement: Upozornění u zdraví, jídla a duševního stavu

Když se návrh cíle dotýká zdraví, jídla, pohybu nebo duševního stavu,
SHALL být u něj vidět upozornění, že plán píše model a ne odborník.
Labyrint NESMÍ vyhodnocovat duševní stav ani nabízet cokoliv, co by
vypadalo jako terapeutická rada.

#### Scenario: Návrh se dotýká zdraví

- **WHEN** se mezi návrhy objeví cíl o hubnutí, jídle nebo pohybu
- **THEN** je u něj upozornění vidět už v návrhu, ne až v plánu

### Requirement: Tři jazyky a bezrodá čeština

Všechny texty labyrintu SHALL existovat v češtině, angličtině
i němčině. České texty NESMÍ určovat rod člověka, který je čte.

#### Scenario: Průchod v němčině

- **WHEN** člověk prochází labyrintem s němčinou v adrese
- **THEN** jsou všechna zastavení, karty i návrhy německy
