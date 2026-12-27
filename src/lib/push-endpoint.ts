/**
 * Smí se na tuhle adresu posílat oznámení?
 *
 * Adresu dodává prohlížeč, takže ji přihlášený člověk může nahradit
 * čímkoliv, a server na ni pak sám pošle požadavek. Bez kontroly by tak
 * šlo ťukat na kontejnery a služby ve vnitřní síti, kam se zvenčí nikdo
 * nedostane.
 *
 * Schválně to není seznam povolených služeb: každý prohlížeč má vlastní
 * a nová by tiše přestala fungovat. Stačí, že jde o veřejné jméno
 * na běžném portu — poštovní služby prohlížečů jiné nemají.
 */
export function isPublicPushEndpoint(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (url.protocol !== "https:" || url.port !== "") return false;
  if (url.username || url.password) return false;

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  // IPv6 je v hranatých závorkách; IPv4 parser převede na čtyři čísla
  // i ze zápisu jako 0x7f000001, takže stačí jeden tvar.
  if (host.startsWith("[") || /^[\d.]+$/.test(host)) return false;
  // Jméno bez tečky je kontejner nebo stroj v místní síti.
  if (!host.includes(".")) return false;

  return !/\.(localhost|local|internal|lan|home|arpa)$/.test(host);
}
