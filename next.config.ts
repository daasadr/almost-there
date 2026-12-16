import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // standalone build = malý Docker image, běží přes `node server.js`
  output: "standalone",

  /**
   * Na Windows padají souběžné pracovní procesy při sběru dat stránek
   * (worker skončí s 0xC0000409) a build se nedokončí. Na Linuxu, kde
   * běží produkční build v Dockeru, se to nestává — proto se omezení
   * uplatní jen tam, kde je potřeba, a nasazení se tím nezpomalí.
   */
  ...(process.platform === "win32" ? { experimental: { cpus: 1 } } : {}),
  poweredByHeader: false,
  reactStrictMode: true,

  /**
   * Typová kontrola se v produkčním buildu přeskakuje.
   *
   * Není to ústupek kvalitě — typy se kontrolují dřív, před každým
   * commitem (`npm run typecheck`). Tohle je totéž ověření podruhé,
   * jen na stroji, kde trvá 23 minut místo dvaceti vteřin. Build na
   * VPS kvůli tomu běžel skoro dvě hodiny a každé nasazení bylo
   * odpoledne čekání.
   *
   * Řídí se proměnnou, ne natvrdo: místní `npm run build` typy
   * kontroluje dál a jen Dockerfile si o přeskočení řekne. Kdyby to
   * bylo natvrdo, chyba v typech by se poprvé ukázala až v provozu.
   */
  typescript: {
    ignoreBuildErrors: process.env.SKIP_TYPE_CHECK === "1",
  },

  /**
   * Co se nemá dostat do produkčního balíčku.
   *
   * Ukládání obrázků skládá cesty za běhu (`path.resolve`, `fs.readFile`)
   * a sledovač závislostí z toho usoudí, že modul může sáhnout kamkoliv —
   * pro jistotu proto přibalí celý projekt. Tady mu říkáme, co v běhovém
   * image nemá co dělat: zadání, dokumentace, nasazovací skripty a
   * migrace, které spouští samostatný kontejner.
   */
  outputFileTracingExcludes: {
    "*": [
      "**/*.md",
      "Dockerfile",
      "docker-compose.yml",
      "deploy/**",
      "prisma/migrations/**",
      "tsconfig.tsbuildinfo",
      "uploads/**",
      /**
       * Projekt pro Android se serverem nemá nic společného — a hlavně
       * v něm leží podpisový klíč a soubor s heslem k němu. Bez tohohle
       * je Next zabalil do serverového buildu a putovaly by do obrazu
       * a odtud na server, kde nemají co dělat.
       */
      "android/**",
      "capacitor.config.ts",
      /** Pomocné skripty se pouštějí ručně, ne ze serveru. */
      "scripts/**",
      /** Obrázky pro záznam v obchodě. Se serverem nemají nic společného. */
      "store/**",
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            /**
             * Obrana do hloubky proti vloženému skriptu.
             *
             * React sám o sobě text escapuje, takže XSS by musel vzniknout
             * chybou v kódu — jenže právě proti chybám tahle hlavička je.
             * I kdyby se skript do stránky dostal, nesmí načíst nic zvenčí
             * ani nikam odeslat, co našel.
             *
             * `unsafe-inline` u skriptů je ústupek Next.js, který vkládá
             * vlastní inline kód pro hydrataci. Odstranit ho jde jen přes
             * nonce v každém požadavku, což u staticky předgenerovaných
             * stránek nejde. Zbytek pravidel platí i tak: cizí doména se
             * nenačte, stránku nejde vložit do rámu a formulář nejde
             * přesměrovat jinam.
             */
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(),
          },
        ],
      },
      /*
       * Tisk pracovního listu jedním tlačítkem.
       *
       * Tlačítko „vytisknout“ vloží PDF do neviditelného rámu a zavolá
       * na něm tisk. Jinak by člověk musel PDF otevřít, najít v prohlížeči
       * tlačítko tisku a teprve pak tisknout — a o to tu jde: aby list
       * skončil na papíře co nejsnáz.
       *
       * Povolení je co nejužší. Do rámu jdou jen naše vlastní soubory
       * z /downloads a vkládat je smí jen stránka s listem. Pozdější
       * pravidlo se stejnou hlavičkou přepíše to obecné výš.
       */
      {
        source: "/downloads/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy({ frameAncestors: "'self'" }),
          },
        ],
      },
      {
        source: "/:locale/extras/2027",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy({ frameSrc: "'self'" }),
          },
        ],
      },
    ];
  },
};

/**
 * Pravidla pro obsah stránek. Funkce, ne řetězec, kvůli výjimkám pro
 * tisk pracovního listu (viz `headers`) — kdyby se kopírovala, rozešla
 * by se při první změně.
 */
function contentSecurityPolicy({
  frameSrc = "'none'",
  frameAncestors = "'none'",
}: { frameSrc?: string; frameAncestors?: string } = {}): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    // Platební stránka běží u Stripu, ne v rámu u nás.
    `frame-src ${frameSrc}`,
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export default withNextIntl(nextConfig);
