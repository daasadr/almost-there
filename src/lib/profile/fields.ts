/**
 * Oddíly profilu „O mně".
 *
 * Jedno místo pro pořadí, jména sloupců i mez délky — čte to formulář,
 * endpoint i skládání zadání pro model. Kdyby si každý držel vlastní
 * seznam, nový oddíl by se uložil, ale do plánu by nedorazil.
 */

export const PROFILE_SECTIONS = [
  "about",
  "day",
  "likes",
  "dislikes",
  "values",
  "other",
] as const;

export type ProfileSection = (typeof PROFILE_SECTIONS)[number];

/** Sloupec v tabulce uživatele pro každý oddíl. */
export const PROFILE_COLUMNS = {
  about: "profileAbout",
  day: "profileDay",
  likes: "profileLikes",
  dislikes: "profileDislikes",
  values: "profileValues",
  other: "profileOther",
} as const satisfies Record<ProfileSection, string>;

/**
 * Mez na oddíl.
 *
 * Šest oddílů po 700 znacích je nejvýš 4 200 znaků, zhruba 1 100–1 400
 * tokenů navíc na každé volání modelu u cíle s profilem. Víc by se
 * u rozepisování dnů, které běží nejčastěji, znatelně prodražilo —
 * a co se nevejde do 700 znaků, model stejně nevyužije.
 */
export const PROFILE_SECTION_MAX = 700;

export type Profile = Partial<Record<ProfileSection, string | null>>;

/** Select pro Prisma, kterým se načte celý profil. */
export const PROFILE_SELECT = {
  profileAbout: true,
  profileDay: true,
  profileLikes: true,
  profileDislikes: true,
  profileValues: true,
  profileOther: true,
} as const;

type ProfileRow = { [K in (typeof PROFILE_COLUMNS)[ProfileSection]]: string | null };

/** Z řádku databáze profil podle oddílů. */
export function profileFromRow(row: ProfileRow): Profile {
  const profile: Profile = {};
  for (const section of PROFILE_SECTIONS) {
    profile[section] = row[PROFILE_COLUMNS[section]];
  }
  return profile;
}

/** Je v profilu aspoň jeden vyplněný oddíl? */
export function hasProfile(profile: Profile): boolean {
  return PROFILE_SECTIONS.some((section) => Boolean(profile[section]?.trim()));
}
