# Spec Delta

## ADDED Requirements

### Requirement: Limit plánů ve zkušebním období

Účet ve zkušebním období SHALL smět založit nejvýš dva nové plány za
celé zkušební období. Účet s placeným nebo ručně přiděleným přístupem
SHALL mít limit deseti nových plánů za kalendářní měsíc. Zkoušející
MUST vidět svůj limit dřív, než na něj narazí, i s tím, že po zaplacení
se zvýší na deset měsíčně.

#### Scenario: Třetí plán na zkoušku

- **WHEN** účet ve zkušebním období založil dva cíle a zakládá třetí
- **THEN** cíl se nezaloží a model se nezavolá
- **AND** chyba říká, že na zkoušku jsou dva plány a s předplatným deset měsíčně

#### Scenario: Ručně přidělený přístup

- **WHEN** účet s ručně přiděleným přístupem zakládá třetí cíl v měsíci
- **THEN** cíl se založí

### Requirement: Výmaz obsahu po konci předplatného

Devadesát dní po konci předplatného SHALL služba smazat cíle uživatele
se vším, co k nim patří, a jeho profil „O mně“. Účet MUST zůstat
zachovaný jako neplacený. Nejméně sedm dní před výmazem MUST uživateli
odejít e-mail s datem výmazu; bez odeslaného upozornění se nemaže.
Obnovené předplatné MUST výmaz zastavit.

#### Scenario: Výmaz

- **WHEN** předplatné skončilo před 90 dny a upozornění odešlo před 14 dny
- **THEN** cíle a profil jsou smazané a účet existuje dál bez nich

#### Scenario: Obnovení předplatného

- **WHEN** uživatel po upozornění znovu předplatí
- **THEN** nic se nesmaže

### Requirement: Smazání účtu správcem

Správa SHALL umět smazat cizí účet stejně důkladně jako výmaz
z nastavení. Smazání MUST vyžadovat opsání e-mailu mazaného účtu
a MUST se zapsat do auditu. Účet správce NESMÍ jít smazat ze správy.

#### Scenario: Překlep v e-mailu

- **WHEN** správce opíše e-mail s překlepem
- **THEN** nic se nesmaže
