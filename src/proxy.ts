import { NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { hasLocale } from "next-intl";
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/config";
import { routing } from "@/i18n/routing";
import {
  REF_COOKIE,
  REF_TTL_SECONDS,
  isRefCode,
} from "@/lib/visionboard/ref-cookie";

/**
 * Proxy dělá dvě věci najednou: řeší jazyk v URL a hlídá přístup
 * do chráněné oblasti.
 *
 * Autentizace se sem přidává přes `authConfig` bez poskytovatelů —
 * běží to v Edge runtimu, kde Prisma ani bcrypt nefungují. Ověřuje se
 * jen podpis JWT, což Edge zvládne.
 *
 * ── Proč `proxy.ts` a ne `proxy.ts` ────────────────────────────
 *
 * Next 16 přejmenoval tuhle konvenci; starý název od 16.4 hlásí, že
 * je zastaralý, a v příští velké verzi přestane fungovat. Je to jen
 * jiné jméno souboru, chování i `config` zůstávají stejné.
 */

const intlMiddleware = createIntlMiddleware(routing);
const { auth } = NextAuth(authConfig);

/**
 * Cesty (bez jazykového prefixu), které vyžadují přihlášení.
 *
 * Správa (`/administratorka`) tu schválně chybí. Přesměrování na
 * přihlášení by cizímu člověku prozradilo, že na té adrese něco je;
 * takhle dostane stejnou 404 jako u kterékoli neexistující stránky.
 * Stránka si správce ověřuje sama a nesprávci vrací `notFound()`.
 * Cena za to: do správy se chodí až po přihlášení.
 */
const PROTECTED_PREFIXES = ["/app"];

/** Cesty, které nemá smysl ukazovat přihlášenému uživateli. */
const GUEST_ONLY = ["/login", "/register", "/forgot-password"];

export default auth((request) => {
  const { pathname } = request.nextUrl;

  // Z cesty odloupneme jazyk, ať se pravidla píšou jednou, ne pro každý jazyk.
  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0];
  const locale = hasLocale(routing.locales, first)
    ? first
    : routing.defaultLocale;
  const path = hasLocale(routing.locales, first)
    ? `/${segments.slice(1).join("/")}`
    : pathname;

  const isLoggedIn = Boolean(request.auth);

  if (
    !isLoggedIn &&
    PROTECTED_PREFIXES.some((prefix) => path.startsWith(prefix))
  ) {
    const url = new URL(`/${locale}/login`, request.nextUrl);
    // Kam se vrátit po přihlášení — ať uživatel nepřistane na rozcestí.
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  if (isLoggedIn && GUEST_ONLY.some((prefix) => path.startsWith(prefix))) {
    return NextResponse.redirect(new URL(`/${locale}/app`, request.nextUrl));
  }

  const response = intlMiddleware(request);

  // Kód pozvánky z adresy. Dělá se to tady, a ne na stránce, aby
  // stránka Vision Boardu zůstala statická — jakmile by sáhla na
  // parametry adresy, Next by ji vykresloval znovu při každém
  // zobrazení. Proxy běží tak jako tak.
  const ref = request.nextUrl.searchParams.get("ref");
  if (isRefCode(ref)) {
    response.cookies.set(REF_COOKIE, ref, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: REF_TTL_SECONDS,
    });
  }

  return response;
});

export const config = {
  // Vše kromě API, statických souborů Next.js a souborů s příponou.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
