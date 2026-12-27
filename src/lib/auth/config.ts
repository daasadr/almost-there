import type { NextAuthConfig } from "next-auth";

/**
 * Část konfigurace, která musí fungovat i v proxy.
 *
 * Proxy běží v Edge runtimu, kde nejde spustit Prisma ani bcrypt.
 * Proto je konfigurace rozdělená: tady zůstává jen to, co Edge zvládne
 * (callbacky, cesty), a poskytovatelé s databází se přidávají až
 * v `src/auth.ts`, které se importuje pouze v Node runtimu.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    // JWT, ne databázové sessions — proxy tak ověří přihlášení
    // bez dotazu do databáze, což by v Edge runtimu ani nešlo.
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 dnů
  },
  callbacks: {
    /**
     * Do tokenu patří jen to, co se během přihlášení nemění.
     *
     * Stav předplatného sem výslovně NEPATŘÍ: mění ho webhook od Stripu,
     * tedy zvenčí, a token by o tom nevěděl. Uživatel by zaplatil a paywall
     * by mu zůstal až do dalšího přihlášení. Čte se z databáze —
     * viz lib/billing/access.ts.
     *
     * Ze stejného důvodu tu není ani ověření e-mailové adresy. Uživatel
     * klikne na odkaz v e-mailu — často v telefonu, zatímco aplikaci má
     * otevřenou na počítači — a token o tom nemá jak vědět. Výzva „ověř
     * si adresu" mu pak svítí až do vypršení tokenu, tedy třicet dní.
     * Čte se přímo v místě, kde se zobrazuje.
     */
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.signedInAt = Math.floor(Date.now() / 1000);
      } else if (typeof token.signedInAt !== "number") {
        // Tokeny vydané dřív, než tenhle údaj vznikl. Čas vydání se jim
        // tady zafixuje, takže od teď už neomládnou ani ony.
        token.signedInAt = typeof token.iat === "number" ? token.iat : 0;
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        // Kdy se člověk přihlásil. Podle toho se pozná, jestli to nebylo
        // dřív, než si změnil heslo — viz lib/auth/session.ts.
        //
        // Schválně ne `iat`: Auth.js token při každém požadavku podepíše
        // znovu a `iat` přitom posune na teď. Ukradené přihlášení by tak
        // po změně hesla omládlo hned první návštěvou stránky.
        session.user.issuedAt =
          typeof token.signedInAt === "number" ? token.signedInAt : 0;
      }
      return session;
    },
  },
  // Poskytovatele doplňuje src/auth.ts — tady zůstává prázdné,
  // protože Credentials potřebuje databázi a ta v Edge runtimu není.
  providers: [],
} satisfies NextAuthConfig;
