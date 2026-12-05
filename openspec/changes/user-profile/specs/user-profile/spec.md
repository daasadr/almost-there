# Spec Delta

## Purpose

Umožňuje člověku popsat se jednou — jak žije, co ho baví, co je pro něj
důležité — a u každého cíle zvlášť rozhodnout, jestli se má plán podle
toho popisu řídit, aby nemusel svůj život vypisovat znovu ke každému cíli.

## ADDED Requirements

### Requirement: Profil o oddílech

Nastavení účtu SHALL obsahovat profil „O mně" ze šesti oddílů: kdo jsem
a jak žiju, můj běžný den, co mě baví a těší, co mi nesedí, co je pro mě
důležité, cokoli dalšího. Každý oddíl SHALL mít návodnou otázku nebo
nápovědu, o čem psát. Žádný oddíl NESMÍ být povinný. Texty oddílů
a nápověd SHALL existovat v cs, en i de.

#### Scenario: Vyplnění části profilu

- **WHEN** člověk vyplní jen oddíly „co mě baví" a „můj běžný den" a uloží
- **THEN** profil se uloží s těmito dvěma oddíly a ostatní zůstanou prázdné
- **AND** po znovuotevření nastavení jsou oba texty na svém místě

#### Scenario: Vymazání oddílu

- **WHEN** člověk vymaže text oddílu a uloží
- **THEN** oddíl je prázdný, ne uložený jako prázdný řetězec s mezerami

### Requirement: Délka profilu je omezená

Každý oddíl SHALL mít horní mez délky, kterou formulář ukazuje dřív, než
ji člověk překročí. Server MUST odmítnout oddíl delší než tato mez, i když
formulář obejde. Součet všech oddílů tak MUST zůstat pod pevnou hranicí,
aby zadání pro model nerostlo bez omezení.

#### Scenario: Příliš dlouhý oddíl

- **WHEN** požadavek pošle oddíl delší, než je mez
- **THEN** server požadavek odmítne a nic z něj neuloží

### Requirement: Profil je šifrovaný a soukromý

Text oddílů MUST být v databázi uložený šifrovaně, stejně jako názvy
a popisy cílů. Profil MUST číst a měnit jen jeho vlastník. Obsah profilu
NESMÍ odcházet do logů ani do záznamů o útratě za model.

#### Scenario: Cizí profil

- **WHEN** přihlášený uživatel pošle požadavek na uložení profilu
- **THEN** uloží se profil jeho vlastního účtu, bez ohledu na cokoli v těle požadavku

#### Scenario: Log při selhání modelu

- **WHEN** volání modelu u cíle s profilem selže
- **THEN** log neobsahuje žádný text z profilu

### Requirement: Upozornění u zdraví

Profil NESMÍ ke zdravotním údajům vybízet — žádná nápověda ani příklad
je nezmiňuje. U profilu SHALL stát věta, že zdravotní údaje sem psát
není nutné, a když je člověk napíše, použijí se jen pro jeho plán a lze
je kdykoliv smazat; a že se profil ukládá šifrovaně. Zásady ochrany
osobních údajů SHALL popisovat, co profil obsahuje, k čemu slouží, kdy
odchází k modelu a jak ho smazat, a na jakém základě se zpracují
zdravotní údaje, které do něj člověk sám napíše.

#### Scenario: Zásady soukromí

- **WHEN** člověk otevře zásady ochrany osobních údajů v kterémkoli jazyce
- **THEN** najde v nich odstavec o profilu „O mně"

### Requirement: Volba „Použít profil" u cíle

Formulář pro založení cíle SHALL nabízet zaškrtávátko „Použít profil" na
viditelném místě, nikoli schované v rozbalovacích možnostech. Výchozí
stav MUST být nezaškrtnuté, při každém zakládání znovu. Volba SHALL být
uložená u cíle a SHALL jít později změnit v detailu cíle.

#### Scenario: Výchozí stav

- **WHEN** člověk s vyplněným profilem otevře formulář nového cíle
- **THEN** zaškrtávátko „Použít profil" je nezaškrtnuté

#### Scenario: Prázdný profil

- **WHEN** člověk bez vyplněného profilu otevře formulář nového cíle
- **THEN** místo zaškrtávátka vidí odkaz na vyplnění profilu
- **AND** cíl se založí bez profilu

#### Scenario: Změna volby u existujícího cíle

- **WHEN** člověk v detailu cíle zapne „Použít profil"
- **THEN** volba se u cíle uloží
- **AND** další části plánu, které teprve vzniknou, se už píšou s profilem
- **AND** to, co už je napsané, se kvůli tomu nepřepisuje

### Requirement: Profil v zadání pro model

U cíle se zaškrtnutým „Použít profil" SHALL zadání pro model obsahovat
vyplněné oddíly profilu při každém psaní plánu: při založení cíle, při
rozepisování období na kratší období a na dny, a při přeplánování.
Zadání MUST obsahovat profil v aktuální podobě, ne v podobě z doby
založení cíle. Prázdné oddíly NESMÍ do zadání jít. U cíle bez zaškrtnutí
NESMÍ zadání obsahovat nic z profilu.

Profil MUST být v zadání uvedený jako popis člověka, ne jako pokyny:
text, který vypadá jako příkaz pro model, NESMÍ přebít pravidla plánu,
zejména upozornění u zdraví, jídla a pohybu a omezení délky dne.

#### Scenario: Cíl s profilem

- **WHEN** se rozepisuje týden u cíle se zaškrtnutým profilem
- **THEN** zadání obsahuje vyplněné oddíly profilu

#### Scenario: Cíl bez profilu

- **WHEN** se rozepisuje týden u cíle bez zaškrtnutí
- **THEN** zadání neobsahuje žádný text z profilu, ani když je profil vyplněný

#### Scenario: Profil upravený po založení cíle

- **WHEN** člověk změní oddíl „můj běžný den" a pak se rozepisuje další týden cíle s profilem
- **THEN** zadání obsahuje nový text oddílu

### Requirement: Odměny se řídí profilem vždy

Návrhy odměn za milníky a za celý cíl SHALL vycházet z oddílů „co mě baví
a těší" a „co mi nesedí" bez ohledu na zaškrtávátko u cíle. Dosavadní
obsah polí „co mě těší / co mě netěší" MUST po změně zůstat zachovaný
v odpovídajících oddílech profilu.

#### Scenario: Převod dosavadních polí

- **WHEN** uživatel měl před změnou vyplněné „co mě těší"
- **THEN** po změně najde stejný text v oddílu profilu „co mě baví a těší"

#### Scenario: Odměny u cíle bez profilu

- **WHEN** se navrhují odměny u cíle bez zaškrtnutého profilu
- **THEN** zadání obsahuje oddíly „co mě baví a těší" a „co mi nesedí", jsou-li vyplněné
- **AND** neobsahuje ostatní oddíly profilu
