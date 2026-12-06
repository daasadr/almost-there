# Tasks

## 1. Limit ve zkušebním období

- [x] 1.1 `getPlanAllowance` se zkušebním limitem; ověření: testy na
      zkoušku, placený a ručně přidělený přístup.
- [x] 1.2 Chyba `trialPlanLimitReached`, upozornění na přehledu, měřič
      v účtu, texty u spuštění zkoušky, ceník, podmínky, návod (cs/en/de).

## 2. Výmaz po 90 dnech

- [x] 2.1 Migrace `retentionWarnedAt`, `retentionPurgedAt`.
- [x] 2.2 `lib/account/retention.ts` — výběr, upozornění, výmaz;
      ověření: testy na výběr dat a pořadí upozornění → výmaz.
- [x] 2.3 E-mail v cs/en/de, napojení na cron, reset značky
      v webhooku a při přidělení přístupu.
- [x] 2.4 Zásady: přesné znění, `LEGAL_VERSION`.

## 3. Smazání účtu správcem

- [x] 3.1 `DELETE /api/admin/users/[id]` s opsaným e-mailem a auditem.
- [x] 3.2 Panel ve správě s ochranou proti překliknutí.

## 4. Uzavření

- [x] 4.1 Review bezpečnosti (autorizace mazání, cron, e-mail).
- [x] 4.2 `npm run check`, `npm run build`, bezrodá čeština.
