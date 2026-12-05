# Tasks

Epic v Beads: `at-25v`. Skupiny odpovídají dětským úkolům
`at-25v.1` až `at-25v.6`.

Stav 5. 12. 2026: kód je celý hotový, `npm run check` i `npm run build`
procházejí. Otevřené zůstávají úkoly, jejichž ověření potřebuje
databázi — lokálně neběží. Migrace je zatím ověřená jen porovnáním
s `prisma migrate diff` (shodné sloupce, jen místo smazání a založení
přejmenování). Úkol 3.5 má místo testu nad zadáním odměn test volby
`only` v `profileLines`, kterou zadání odměn používá; zadání se jinak
skládá uvnitř funkce s databází.

## 1. Data a šifrování

- [ ] 1.1 Migrace: `rewardLikes`/`rewardDislikes` přejmenované na
      `profileLikes`/`profileDislikes`, nové `profileAbout`, `profileDay`,
      `profileValues`, `profileOther` u `User`, `useProfile Boolean
      @default(false)` u `Goal`; ověření: migrace projde na čisté databázi
      a `npm run build` s `prisma generate` doběhne.
- [x] 1.2 `ENCRYPTED_FIELDS` — nová jména místo `reward*`, ve stejném
      commitu jako migrace; ověření: test v `prisma-extension.test.ts`,
      že všech šest oddílů se šifruje a staré názvy v seznamu nejsou.

## 2. Profil v nastavení

- [x] 2.1 `PUT /api/account/profile` — přihlášení, zod s mezí 700 znaků
      na oddíl, `trim()` a prázdné jako `null`, zápis jen do vlastního
      účtu; ověření: testy na příliš dlouhý oddíl (400, nic se neuloží),
      vymazaný oddíl (`null`) a nepřihlášeného (401).
- [ ] 2.2 Stránka `/app/profile` s formulářem šesti oddílů, návodnými
      otázkami, počítadlem znaků a upozorněním u zdraví; texty v oddílu
      `profile` v cs/en/de a oddíl v `CLIENT_NAMESPACES`; ověření: test
      překladů hlásí chybějící klíč v kterémkoli jazyce, ruční uložení
      a znovuotevření ukáže uložené texty.
- [x] 2.3 Nastavení: pole pro odměny pryč ze `SettingsForm`
      i z `/api/account/preferences`, místo nich odkaz na profil; ověření:
      `npm run check` bez odkazů na `rewardLikes`, stránka nastavení
      ukazuje odkaz.

## 3. Profil v zadání pro model

- [x] 3.1 `lib/profile/prompt.ts` — `profileLines` s rámováním „popis,
      ne pokyny", jen vyplněné oddíly, volba `only`; ověření: testy na
      prázdný profil (žádné řádky), částečný profil a `only` pro odměny.
- [x] 3.2 Založení cíle: `DecomposeInput.profile`, `buildUserPrompt`
      a `createGoalWithPlan` předá profil jen při `useProfile`; ověření:
      test zadání obsahuje profil u cíle se zaškrtnutím a neobsahuje ho bez.
- [x] 3.3 Rozepisování: `GoalContext.profile`, `goalLines`
      a `ensureCurrentPlan` čtou aktuální profil; ověření: test `goalLines`
      s profilem a bez něj.
- [x] 3.4 Přeplánování: `replan.ts` předá profil při `useProfile`;
      ověření: test zadání přeplánování s profilem.
- [x] 3.5 Odměny: `milestones.ts` přes `profileLines` s `only` na
      „baví" a „nesedí", bez ohledu na `useProfile`; ověření: test, že
      zadání odměn obsahuje tyto dva oddíly a ostatní ne.

## 4. Volba u cíle

- [ ] 4.1 `POST /api/goals` přijme `useProfile`; `GoalForm` ukáže
      zaškrtávátko „Použít profil" na viditelném místě, výchozí
      nezaškrtnuté a mimo uložený koncept, a při prázdném profilu místo
      něj odkaz na profil; texty cs/en/de; ověření: test API uloží
      hodnotu, ruční zkouška výchozího stavu i po obnovení konceptu.
- [ ] 4.2 `PATCH /api/goals/[id]/profile` s vlastnictvím ve `where`
      a přepínač v detailu cíle; ověření: test, že cizí cíl vrátí 404
      a nic nezmění, ruční přepnutí se po obnovení stránky drží.

## 5. Soukromí

- [x] 5.1 Odstavec o profilu v zásadách ochrany osobních údajů
      (`content/legal.ts`) v cs/en/de: co obsahuje, k čemu je, kdy odchází
      k modelu, jak ho smazat; ověření: stránka `/privacy` ve všech třech
      jazycích odstavec ukazuje.
- [x] 5.2 Review bezpečnosti — autorizace obou endpointů, meze vstupu,
      obsah profilu v lozích a v záznamech útraty, rámování v zadání;
      nálezy opravit, přijatá rizika zapsat do `design.md`; ověření:
      oddíl „Review bezpečnosti" v `design.md`.

## 6. Uzavření

- [ ] 6.1 Projít celou cestu na desktopu i telefonu: vyplnit profil,
      založit cíl se zaškrtnutím a bez, přepnout volbu v detailu; ověření:
      snímky a v logu zadání (mock) vidět profil jen u správného cíle.
- [x] 6.2 České texty bez rodových tvarů (`-l jsem/jsi`, `sám`, `sama`)
      a `npm run check` i `npm run build` procházejí.
