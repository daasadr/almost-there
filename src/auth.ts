import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { compare } from "bcryptjs";
import { db } from "@/lib/db";
import { authConfig } from "@/lib/auth/config";
import { isSessionLive } from "@/lib/auth/session";
import { loginSchema } from "@/lib/auth/validation";
import { checkRateLimit, getClientIp, hashIp } from "@/lib/rate-limit";

/**
 * Plná konfigurace přihlašování. Importuj jen v Node runtimu —
 * proxy používá `src/lib/auth/config.ts`, který je bez databáze.
 */
/** Okno pro počítání pokusů o přihlášení. */
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(db),
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      // Google adresu ověřuje sám, takže účet přes něj je rovnou ověřený.
      allowDangerousEmailAccountLinking: false,
      profile(profile) {
        return {
          id: profile.sub,
          email: profile.email,
          name: profile.name,
          image: profile.picture,
          emailVerified: profile.email_verified ? new Date() : null,
          authProvider: "GOOGLE" as const,
        };
      },
    }),

    Credentials({
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Heslo", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();

        // Bez tohohle jde heslo zkoušet donekonečna. Dvě počítadla vedle
        // sebe: podle adresy útočníka a podle napadeného účtu. Samotné IP
        // by nestačilo — kdo má botnet, obejde ho; samotný e-mail taky ne,
        // protože útok se dá vést proti mnoha účtům naráz.
        //
        // Vedlejší efekt je stejně důležitý: bcrypt schválně trvá čtvrt
        // vteřiny, takže bez stropu je přihlašovací formulář páka, kterou
        // jde vyčerpat procesor serveru.
        const ip = getClientIp(request.headers);
        const blocked =
          !checkRateLimit(`login:ip:${hashIp(ip)}`, 30, LOGIN_WINDOW_MS)
            .allowed ||
          !checkRateLimit(`login:email:${email}`, 10, LOGIN_WINDOW_MS).allowed;

        // Mlčky jako u špatného hesla. Kdybychom rozlišili „moc pokusů“,
        // útočník by věděl, že trefil existující účet.
        if (blocked) return null;

        const user = await db.user.findUnique({ where: { email } });

        // Účet bez hesla vznikl přes Google. Neříkáme to nahlas —
        // odpověď musí být stejná jako u neexistujícího účtu, jinak
        // by šlo zjišťovat, které adresy jsou zaregistrované.
        if (!user?.passwordHash || user.deletedAt) return null;

        const valid = await compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          emailVerified: user.emailVerified,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    /**
     * Platnost přihlášení se ověřuje tady, na jednom místě.
     *
     * Dřív si ji měl hlídat každý endpoint sám a většina to nedělala:
     * po změně hesla šlo ukradeným přihlášením dál číst obrázky, zrušit
     * předplatné, smazat účet i chodit do správy. Prázdný návrat znamená
     * nepřihlášeného, a to už řeší každé volání `auth()`.
     *
     * Stojí to jeden dotaz podle klíče. Proxy ho nedělá, ta používá
     * `authConfig` bez databáze.
     */
    async jwt(params) {
      const token = authConfig.callbacks.jwt(params);
      if (params.user) return token;
      const live = await isSessionLive(
        token.id as string,
        token.signedInAt as number,
      );
      return live ? token : null;
    },
    /**
     * Přihlášení přes Google nevyžaduje potvrzení adresy — Google ji ověřil
     * za nás a posílat vlastní potvrzovací e-mail by uživatele jen zdržovalo.
     *
     * Spoléháme se ale na to, co Google skutečně tvrdí. Když u účtu hlásí
     * neověřenou adresu (stává se to u některých firemních účtů), přihlášení
     * odmítneme — jinak by šlo cizí adresu obsadit účtem, který ji nevlastní.
     */
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      if (profile?.email_verified !== true) return false;

      /**
       * Náprava účtů založených dřív, než se tohle spravilo.
       *
       * Adaptér při zakládání účtu z Googlu zahodí údaj o ověření adresy
       * a uloží prázdno, ať `profile()` vrátí cokoliv. Takové účty pak
       * napořád vidí výzvu, ať kliknou na odkaz v e-mailu, který jim
       * nikdy nepřišel — ověřovací e-mail posílá jen registrace
       * formulářem.
       *
       * `updateMany` schválně: u nově zakládaného účtu tady ještě žádný
       * řádek není a `update` by spadl. Podmínka na prázdné heslo míří
       * jen na účty vzniklé přes Google — účtu se skutečným heslem by
       * přihlášení Googlem nemělo přepisovat způsob přihlášení.
       */
      if (profile.email) {
        await db.user.updateMany({
          where: {
            email: profile.email,
            emailVerified: null,
            passwordHash: null,
          },
          data: { emailVerified: new Date(), authProvider: "GOOGLE" },
        });
      }

      return true;
    },
  },
  events: {
    /**
     * Adaptér vytvoří uživatele s výchozími hodnotami. Dorovnáme, co
     * o něm neví: způsob přihlášení a ověření adresy, které zahazuje.
     */
    async linkAccount({ user, account }) {
      if (account.provider !== "google" || !user.id) return;

      await db.user.update({
        where: { id: user.id },
        data: { authProvider: "GOOGLE", emailVerified: new Date() },
      });
    },
  },
});
