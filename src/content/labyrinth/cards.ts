import type { ModeId } from "./stations";
import type { Locale } from "@/i18n/routing";

/**
 * Karty budoucnosti.
 *
 * Jedna věta, jedno rozhodnutí: chci to, nebo nechci. Je to nejlehčí
 * zastavení celého labyrintu a zároveň to, které dává nejvíc dat —
 * protože vybrat z nabídky umí každý, kdežto vymyslet z ničeho skoro
 * nikdo.
 *
 * ── Jak se karty píšou ──────────────────────────────────────────────
 *
 * Vždycky **konkrétně a v přítomném čase**. Ne „umíš líp vařit", ale
 * „uvaříš bez receptu večeři pro šest lidí". Obecná karta se odsouhlasí
 * všem a neřekne nic; konkrétní rozdělí lidi na dvě půlky, a přesně
 * o to jde.
 *
 * Věta popisuje **stav za rok**, ne činnost. „Chodit běhat" je předsevzetí,
 * „doběhneš závod, o kterém se mluví" je budoucnost, ve které se člověk
 * vidí nebo nevidí.
 *
 * **Bezrodě.** Minulý čas v češtině určuje rod, takže žádné „zkusil jsi"
 * ani „sám". Pozná se to snadno přehlédnout a mluví to k polovině lidí.
 *
 * ── Proč jsou karty značkované režimy, ne rozdělené ─────────────────
 *
 * Jedna karta slouží víc režimům: „opravíš si kolo bez cizí pomoci"
 * sedí tomu, kdo se chce něco naučit, i tomu, kdo má schopnost ležet
 * ladem. Rozdělené balíčky by znamenaly tytéž věty třikrát a při
 * ladění by se rozešly.
 *
 * Obrázky tu schválně nejsou. Dvacet karet krát osm režimů je sto
 * šedesát obrázků, které by se musely sladit do jednoho stylu — a věta
 * udělá tutéž práci hned.
 */

export type Card = {
  /** Stabilní klíč. Ukládá se do odpovědí, takže se nikdy nemění. */
  id: string;
  /** Pro které režimy má karta smysl. */
  modes: ModeId[];
  text: Record<Locale, string>;
};

/**
 * Balíček.
 *
 * Pořadí je úmyslné, ne abecední: na začátku stojí karty, které jsou
 * srozumitelné hned, aby se první rozhodnutí udělalo samo.
 */
export const CARDS: Card[] = [
  // ── Dovednosti ────────────────────────────────────────────────────
  {
    id: "speak-language",
    modes: ["learn-something", "limits", "unused-skill"],
    text: {
      cs: "Bavíš se cizím jazykem s někým, kdo ti nejde naproti.",
      en: "You hold a conversation in another language with someone who does not slow down for you.",
      de: "Du unterhältst dich in einer Fremdsprache mit jemandem, der dir nicht entgegenkommt.",
    },
  },
  {
    id: "play-song",
    modes: ["learn-something", "for-fun"],
    text: {
      cs: "Zahraješ zpaměti skladbu, kterou si pouštíš, když je ti smutno.",
      en: "You play from memory the piece you put on when you are low.",
      de: "Du spielst auswendig das Stück, das du auflegst, wenn es dir schlecht geht.",
    },
  },
  {
    id: "draw-portrait",
    modes: ["learn-something", "limits"],
    text: {
      cs: "Nakreslíš portrét, na kterém je ten člověk k poznání.",
      en: "You draw a portrait in which the person is recognisable.",
      de: "Du zeichnest ein Porträt, auf dem die Person zu erkennen ist.",
    },
  },
  {
    id: "cook-without-recipe",
    modes: ["learn-something", "for-fun", "unused-skill"],
    text: {
      cs: "Uvaříš bez receptu večeři pro šest lidí.",
      en: "You cook dinner for six without a recipe.",
      de: "Du kochst ohne Rezept ein Abendessen für sechs.",
    },
  },
  {
    id: "write-code",
    modes: ["learn-something", "leave-behind", "limits"],
    text: {
      cs: "Napíšeš aplikaci, kterou používá někdo cizí.",
      en: "You write an application that a stranger uses.",
      de: "Du schreibst eine Anwendung, die ein Fremder benutzt.",
    },
  },
  {
    id: "fix-bike",
    modes: ["learn-something", "putting-off", "unused-skill"],
    text: {
      cs: "Opravíš si kolo bez cizí pomoci.",
      en: "You fix your own bike without help.",
      de: "Du reparierst dein Fahrrad ohne fremde Hilfe.",
    },
  },
  {
    id: "swim-crawl",
    modes: ["learn-something", "limits"],
    text: {
      cs: "Uplaveš kilometr kraulem bez zastávky.",
      en: "You swim a kilometre of front crawl without stopping.",
      de: "Du schwimmst einen Kilometer Kraul ohne Pause.",
    },
  },
  {
    id: "dance-ball",
    modes: ["learn-something", "experience", "for-fun"],
    text: {
      cs: "Zatančíš si na plese bez počítání kroků.",
      en: "You dance at a ball without counting the steps.",
      de: "Du tanzt auf einem Ball, ohne die Schritte zu zählen.",
    },
  },
  {
    id: "public-speak",
    modes: ["learn-something", "limits", "unused-skill"],
    text: {
      cs: "Mluvíš před padesáti lidmi bez papíru v ruce.",
      en: "You speak to fifty people without notes in your hand.",
      de: "Du sprichst vor fünfzig Leuten ohne Zettel in der Hand.",
    },
  },
  {
    id: "sew-clothes",
    modes: ["learn-something", "for-fun", "leave-behind"],
    text: {
      cs: "Nosíš věc ušitou vlastníma rukama a lidé se na ni ptají.",
      en: "You wear something you sewed yourself and people ask where to get one.",
      de: "Du trägst etwas, das du selbst genäht hast, und Leute fragen, wo es das gibt.",
    },
  },
  {
    id: "woodwork",
    modes: ["learn-something", "leave-behind"],
    text: {
      cs: "Doma stojí nábytek, který je tvoje práce.",
      en: "There is furniture in your home that is your own work.",
      de: "Bei dir steht ein Möbelstück, das deine eigene Arbeit ist.",
    },
  },
  {
    id: "photograph",
    modes: ["learn-something", "for-fun", "unused-skill"],
    text: {
      cs: "Na zdi ti visí vlastní fotka, která by obstála i jako cizí.",
      en: "On your wall hangs a photo of your own that you would buy if it were someone else's.",
      de: "An deiner Wand hängt ein eigenes Foto, das du kaufen würdest, wäre es von jemand anderem.",
    },
  },
  {
    id: "repair-home",
    modes: ["learn-something", "putting-off", "unused-skill"],
    text: {
      cs: "Spravíš doma to, na co se dnes volá řemeslník.",
      en: "You fix the thing at home you currently call a tradesperson for.",
      de: "Du reparierst zu Hause das, wofür du heute einen Handwerker rufst.",
    },
  },
  {
    id: "sing-solo",
    modes: ["learn-something", "experience", "limits"],
    text: {
      cs: "Zazpíváš sólo a nikdo se v sále neošívá.",
      en: "You sing a solo and nobody in the room shifts in their seat.",
      de: "Du singst ein Solo und niemand im Saal rutscht herum.",
    },
  },
  {
    id: "chess-win",
    modes: ["learn-something", "limits", "for-fun"],
    text: {
      cs: "Vyhraješ partii nad někým, kdo dnes hraje líp než ty.",
      en: "You win a game against someone who today plays better than you.",
      de: "Du gewinnst eine Partie gegen jemanden, der heute besser spielt als du.",
    },
  },

  // ── Dílo, které zůstane ───────────────────────────────────────────
  {
    id: "write-book",
    modes: ["leave-behind", "limits"],
    text: {
      cs: "Máš dopsanou knihu a někdo cizí ji přečetl do konce.",
      en: "Your book is finished and a stranger has read it to the end.",
      de: "Dein Buch ist fertig, und jemand Fremdes hat es bis zum Ende gelesen.",
    },
  },
  {
    id: "first-paying-customer",
    modes: ["leave-behind", "unused-skill", "try-out"],
    text: {
      cs: "Máš za sebou první objednávku, za kterou ti zaplatil cizí člověk.",
      en: "You have taken your first order paid for by someone you do not know.",
      de: "Du hast den ersten Auftrag hinter dir, den ein Fremder bezahlt hat.",
    },
  },
  {
    id: "garden-grows",
    modes: ["leave-behind", "for-fun", "putting-off"],
    text: {
      cs: "Na zahradě ti roste vlastní výsadba, ze které se dá jíst.",
      en: "In your garden grows a planting of your own that you can eat from.",
      de: "In deinem Garten wächst eine eigene Pflanzung, von der man essen kann.",
    },
  },
  {
    id: "record-songs",
    modes: ["leave-behind", "unused-skill"],
    text: {
      cs: "Máš nahrané vlastní písničky, které jdou poslat odkazem.",
      en: "Your own songs are recorded and you can send them as a link.",
      de: "Deine eigenen Lieder sind aufgenommen und als Link verschickbar.",
    },
  },
  {
    id: "family-archive",
    modes: ["leave-behind", "putting-off"],
    text: {
      cs: "Rodinné fotky a příběhy jsou na jednom místě a dají se předat dál.",
      en: "The family photos and stories are in one place and can be passed on.",
      de: "Die Familienfotos und Geschichten liegen an einem Ort und lassen sich weitergeben.",
    },
  },
  {
    id: "own-workshop",
    modes: ["leave-behind", "putting-off"],
    text: {
      cs: "Máš dílnu nebo koutek, kde se dá pracovat a nic se nemusí uklízet.",
      en: "You have a workshop or a corner where you can work and nothing has to be tidied away.",
      de: "Du hast eine Werkstatt oder eine Ecke, wo du arbeiten kannst, ohne aufräumen zu müssen.",
    },
  },
  {
    id: "teach-someone",
    modes: ["leave-behind", "unused-skill"],
    text: {
      cs: "Učíš někoho to, co umíš, a ten člověk chodí znovu.",
      en: "You teach someone what you know, and they keep coming back.",
      de: "Du bringst jemandem bei, was du kannst, und die Person kommt wieder.",
    },
  },
  {
    id: "own-site",
    modes: ["leave-behind", "learn-something"],
    text: {
      cs: "Běží ti vlastní stránka, na kterou chodí lidé, co tě neznají.",
      en: "Your own site is live and people who do not know you visit it.",
      de: "Deine eigene Seite läuft, und Leute, die dich nicht kennen, besuchen sie.",
    },
  },
  {
    id: "restore-heirloom",
    modes: ["leave-behind", "putting-off", "for-fun"],
    text: {
      cs: "Stará věc po někom blízkém je zase funkční a používá se.",
      en: "An old thing from someone close to you works again and gets used.",
      de: "Ein altes Stück von jemandem, der dir nahesteht, funktioniert wieder und wird benutzt.",
    },
  },

  // ── Zážitky ───────────────────────────────────────────────────────
  {
    id: "sleep-outside",
    modes: ["experience", "limits"],
    text: {
      cs: "Přespíš venku jen s tím, co uneseš na zádech.",
      en: "You sleep outdoors with nothing but what you can carry on your back.",
      de: "Du übernachtest draußen nur mit dem, was du auf dem Rücken trägst.",
    },
  },
  {
    id: "long-walk",
    modes: ["experience", "limits"],
    text: {
      cs: "Ujdeš pěšky cestu, která trvá víc než týden.",
      en: "You walk a route that takes more than a week.",
      de: "Du gehst zu Fuß einen Weg, der länger als eine Woche dauert.",
    },
  },
  {
    id: "sea-at-dawn",
    modes: ["experience", "for-fun"],
    text: {
      cs: "Plaveš v moři za svítání, když na pláži nikdo není.",
      en: "You swim in the sea at dawn with the beach to yourself.",
      de: "Du schwimmst im Meer bei Sonnenaufgang, wenn der Strand leer ist.",
    },
  },
  {
    id: "on-stage",
    modes: ["experience", "limits"],
    text: {
      cs: "Stojíš na jevišti před publikem, které tě nezná.",
      en: "You stand on a stage in front of an audience that does not know you.",
      de: "Du stehst auf einer Bühne vor einem Publikum, das dich nicht kennt.",
    },
  },
  {
    id: "alone-abroad",
    modes: ["experience", "try-out"],
    text: {
      cs: "Strávíš týden někde, kde tě nikdo nezná a nikdo na tebe nečeká.",
      en: "You spend a week somewhere nobody knows you and nobody is waiting for you.",
      de: "Du verbringst eine Woche dort, wo dich niemand kennt und niemand auf dich wartet.",
    },
  },
  {
    id: "dark-sky",
    modes: ["experience", "for-fun"],
    text: {
      cs: "Vidíš noční oblohu někde, kde kolem nesvítí jediná lampa.",
      en: "You see a night sky somewhere without a single lamp around.",
      de: "Du siehst einen Nachthimmel irgendwo ohne eine einzige Lampe ringsum.",
    },
  },
  {
    id: "cold-water",
    modes: ["experience", "limits"],
    text: {
      cs: "Koupeš se v ledové vodě a je ti v ní dobře.",
      en: "You bathe in ice-cold water and feel good in it.",
      de: "Du badest in eiskaltem Wasser und fühlst dich wohl darin.",
    },
  },
  {
    id: "famous-race",
    modes: ["experience", "limits"],
    text: {
      cs: "Doběhneš závod, o kterém se mluví i mimo tvoje okolí.",
      en: "You finish a race that people talk about beyond your own circle.",
      de: "Du läufst ein Rennen zu Ende, über das man auch außerhalb deines Umfelds spricht.",
    },
  },
  {
    id: "host-strangers",
    modes: ["experience", "for-fun", "unused-skill"],
    text: {
      cs: "Uspořádáš večeři pro lidi, kteří se navzájem neznají, a vyjde to.",
      en: "You host a dinner for people who do not know each other, and it works.",
      de: "Du richtest ein Essen für Leute aus, die sich nicht kennen, und es gelingt.",
    },
  },
  {
    id: "see-sunrise-summit",
    modes: ["experience", "limits"],
    text: {
      cs: "Stojíš za svítání na vrcholu, na který se jde celou noc.",
      en: "You stand at dawn on a summit that takes all night to reach.",
      de: "Du stehst bei Sonnenaufgang auf einem Gipfel, zu dem man die ganze Nacht geht.",
    },
  },

  // ── Zkoušky nanečisto ─────────────────────────────────────────────
  {
    id: "try-pottery",
    modes: ["try-out", "for-fun"],
    text: {
      cs: "Víš z vlastní zkušenosti, jestli tě baví točit na kruhu.",
      en: "You know from your own hands whether throwing pots is for you.",
      de: "Du weißt aus eigener Erfahrung, ob dir Töpfern liegt.",
    },
  },
  {
    id: "try-coding",
    modes: ["try-out", "learn-something"],
    text: {
      cs: "Víš, jestli tě baví programovat — ne jestli to dobře zní.",
      en: "You know whether you enjoy programming, not whether it sounds good.",
      de: "Du weißt, ob dir Programmieren Spaß macht, nicht ob es gut klingt.",
    },
  },
  {
    id: "try-volunteer",
    modes: ["try-out", "experience"],
    text: {
      cs: "Víš, jaké to je pomáhat tam, kde to nikdo nevidí.",
      en: "You know what it is like to help where nobody sees it.",
      de: "Du weißt, wie es ist, dort zu helfen, wo es niemand sieht.",
    },
  },
  {
    id: "try-teaching",
    modes: ["try-out", "unused-skill"],
    text: {
      cs: "Víš, jestli tě baví učit, protože to máš vyzkoušené.",
      en: "You know whether teaching suits you, because you have tried it.",
      de: "Du weißt, ob dir Unterrichten liegt, weil du es ausprobiert hast.",
    },
  },
  {
    id: "try-writing",
    modes: ["try-out", "leave-behind"],
    text: {
      cs: "Víš, jestli tě psaní baví i ve dnech, kdy to nejde.",
      en: "You know whether writing holds you even on the days it will not come.",
      de: "Du weißt, ob dich Schreiben auch an den Tagen hält, an denen es nicht läuft.",
    },
  },
  {
    id: "try-selling",
    modes: ["try-out", "unused-skill"],
    text: {
      cs: "Víš, jestli tě baví prodávat vlastní práci, nebo se ti z toho dělá zle.",
      en: "You know whether selling your own work suits you or turns your stomach.",
      de: "Du weißt, ob dir der Verkauf eigener Arbeit liegt oder ob dir davon übel wird.",
    },
  },
  {
    id: "try-mountains",
    modes: ["try-out", "experience"],
    text: {
      cs: "Víš, jestli tě hory baví i za deště a v botách plných vody.",
      en: "You know whether the mountains hold you in the rain, with your boots full of water.",
      de: "Du weißt, ob dich die Berge auch im Regen halten, mit Wasser in den Schuhen.",
    },
  },
  {
    id: "try-instrument",
    modes: ["try-out", "learn-something", "for-fun"],
    text: {
      cs: "Víš, jestli tě nástroj baví po tom, co přejde první nadšení.",
      en: "You know whether the instrument holds you after the first excitement wears off.",
      de: "Du weißt, ob dich das Instrument hält, wenn die erste Begeisterung weg ist.",
    },
  },
  {
    id: "try-climbing",
    modes: ["try-out", "limits"],
    text: {
      cs: "Víš, jestli tě baví lézt po skále, nebo tě láká jen ten výhled nahoře.",
      en: "You know whether you enjoy climbing the rock, or only the view from the top.",
      de: "Du weißt, ob dir das Klettern am Fels Spaß macht oder nur die Aussicht oben.",
    },
  },
  {
    id: "try-choir",
    modes: ["try-out", "for-fun"],
    text: {
      cs: "Víš, jestli tě baví zpívat ve sboru, a ne jen ve sprše.",
      en: "You know whether you enjoy singing in a choir, not just in the shower.",
      de: "Du weißt, ob dir das Singen im Chor gefällt und nicht nur unter der Dusche.",
    },
  },
  {
    id: "try-animal-care",
    modes: ["try-out", "experience"],
    text: {
      cs: "Víš, jestli tě baví starat se o zvíře, i když je venku zima a tma.",
      en: "You know whether you enjoy looking after an animal, even when it is cold and dark outside.",
      de: "Du weißt, ob du dich gern um ein Tier kümmerst, auch wenn es draußen kalt und dunkel ist.",
    },
  },
  {
    id: "try-dream-job",
    modes: ["try-out", "putting-off"],
    text: {
      cs: "Víš, jak vypadá obyčejný den v práci, o které zatím jen sníš.",
      en: "You know what an ordinary day looks like in the job you only dream about so far.",
      de: "Du weißt, wie ein gewöhnlicher Tag in dem Beruf aussieht, von dem du bisher nur träumst.",
    },
  },

  // ── Kam až to jde ─────────────────────────────────────────────────
  {
    id: "marathon",
    modes: ["limits"],
    text: {
      cs: "Uběhneš maraton.",
      en: "You run a marathon.",
      de: "Du läufst einen Marathon.",
    },
  },
  {
    id: "hundred-days",
    modes: ["limits", "putting-off"],
    text: {
      cs: "Máš za sebou sto dní v řadě, kdy se neuhnulo.",
      en: "You have a hundred days in a row behind you with no day skipped.",
      de: "Du hast hundert Tage am Stück hinter dir, an denen du nicht ausgewichen bist.",
    },
  },
  {
    id: "lift-heavy",
    modes: ["limits"],
    text: {
      cs: "Zvedneš víc, než ti dnes přijde možné.",
      en: "You lift more than seems possible to you today.",
      de: "Du hebst mehr, als dir heute möglich erscheint.",
    },
  },
  {
    id: "long-swim",
    modes: ["limits", "experience"],
    text: {
      cs: "Přeplaveš vodu, na kterou je potřeba doprovod na lodi.",
      en: "You swim across water that needs a boat alongside you.",
      de: "Du durchschwimmst ein Gewässer, bei dem ein Begleitboot nötig ist.",
    },
  },
  {
    id: "learn-fast",
    modes: ["limits", "learn-something"],
    text: {
      cs: "Naučíš se za tři měsíce to, na co se běžně dává rok.",
      en: "In three months you learn what people usually give a year to.",
      de: "In drei Monaten lernst du, wofür man sonst ein Jahr ansetzt.",
    },
  },
  {
    id: "read-fifty",
    modes: ["limits", "for-fun"],
    text: {
      cs: "Přečteš padesát knih za rok a umíš o každé něco říct.",
      en: "You read fifty books in a year and can say something about each one.",
      de: "Du liest fünfzig Bücher im Jahr und kannst zu jedem etwas sagen.",
    },
  },

  // ── Co leží ladem ─────────────────────────────────────────────────
  {
    id: "use-language-at-work",
    modes: ["unused-skill", "putting-off"],
    text: {
      cs: "Jazyk, který umíš, používáš při práci, ne jen na dovolené.",
      en: "The language you know is part of your work, not just your holidays.",
      de: "Die Sprache, die du kannst, gehört zu deiner Arbeit, nicht nur zum Urlaub.",
    },
  },
  {
    id: "paid-for-craft",
    modes: ["unused-skill", "leave-behind"],
    text: {
      cs: "Za to, co umíš, ti lidé platí.",
      en: "People pay you for what you can do.",
      de: "Leute bezahlen dich für das, was du kannst.",
    },
  },
  {
    id: "mentor-younger",
    modes: ["unused-skill", "leave-behind"],
    text: {
      cs: "Předáváš své řemeslo někomu, kdo začíná.",
      en: "You pass your craft on to someone who is starting out.",
      de: "Du gibst dein Handwerk an jemanden weiter, der anfängt.",
    },
  },
  {
    id: "side-income",
    modes: ["unused-skill", "try-out"],
    text: {
      cs: "Tvoje dovednost ti vydělává vedle běžné práce.",
      en: "Your skill earns you something alongside your usual work.",
      de: "Deine Fähigkeit bringt dir neben der normalen Arbeit etwas ein.",
    },
  },
  {
    id: "lead-a-group",
    modes: ["unused-skill", "leave-behind"],
    text: {
      cs: "Vedeš partu lidí, kteří dělají to, co umíš.",
      en: "You lead a group of people doing the thing you are good at.",
      de: "Du leitest eine Gruppe von Leuten, die das tun, was du kannst.",
    },
  },

  // ── Jen tak, pro radost ───────────────────────────────────────────
  {
    id: "collection",
    modes: ["for-fun"],
    text: {
      cs: "Máš sbírku, která těší tebe a nikomu nic nedokazuje.",
      en: "You have a collection that pleases you and proves nothing to anyone.",
      de: "Du hast eine Sammlung, die dich freut und niemandem etwas beweist.",
    },
  },
  {
    id: "run-a-game",
    modes: ["for-fun", "unused-skill"],
    text: {
      cs: "Vedeš pravidelnou hru pro partu, která se na ni těší.",
      en: "You run a regular game for a group that looks forward to it.",
      de: "Du leitest ein regelmäßiges Spiel für eine Runde, die sich darauf freut.",
    },
  },
  {
    id: "useless-thing",
    modes: ["for-fun", "leave-behind"],
    text: {
      cs: "Máš hotovou úplně zbytečnou věc, u které ti utekl celý podzim.",
      en: "You have finished a completely useless thing that ate a whole autumn.",
      de: "Du hast ein völlig nutzloses Ding fertig, über dem ein ganzer Herbst vergangen ist.",
    },
  },
  {
    id: "bake-awaited",
    modes: ["for-fun", "learn-something"],
    text: {
      cs: "Pečeš dort, na který se lidé u tebe doma předem těší.",
      en: "You bake a cake people look forward to before they arrive.",
      de: "Du backst einen Kuchen, auf den sich die Leute schon vorher freuen.",
    },
  },
  {
    id: "flowers-around",
    modes: ["for-fun", "putting-off"],
    text: {
      cs: "Máš kolem sebe kvetoucí věci, o které se staráš a které to poznají.",
      en: "You have flowering things around you that you tend and that show it.",
      de: "Um dich herum blüht etwas, das du pflegst und dem man es ansieht.",
    },
  },
  {
    id: "slow-puzzle",
    modes: ["for-fun", "limits"],
    text: {
      cs: "Složíš něco, co trvá měsíce a nemá to žádný užitek.",
      en: "You finish something that takes months and serves no purpose.",
      de: "Du vollendest etwas, das Monate dauert und keinen Zweck erfüllt.",
    },
  },
  {
    id: "jam-with-people",
    modes: ["for-fun", "unused-skill"],
    text: {
      cs: "Hraješ s lidmi jen tak, bez publika a bez zkoušek.",
      en: "You play music with people just like that, no audience and no rehearsals.",
      de: "Du musizierst mit Leuten einfach so, ohne Publikum und ohne Proben.",
    },
  },
  {
    id: "handwritten-letters",
    modes: ["for-fun", "putting-off"],
    text: {
      cs: "Píšeš dopisy rukou a chodí ti odpovědi.",
      en: "You write letters by hand and answers come back.",
      de: "Du schreibst Briefe mit der Hand, und es kommen Antworten zurück.",
    },
  },

  // ── Co se odkládá ─────────────────────────────────────────────────
  {
    id: "papers-done",
    modes: ["putting-off"],
    text: {
      cs: "Papíry, které tě tíží, jsou vyřízené a nic nevisí.",
      en: "The paperwork weighing on you is done and nothing is left hanging.",
      de: "Der Papierkram, der dich drückt, ist erledigt und nichts hängt mehr.",
    },
  },
  {
    id: "doctor-visit",
    modes: ["putting-off"],
    text: {
      cs: "Prohlídka, kterou odkládáš, je za tebou i s výsledky.",
      en: "The check-up you keep putting off is behind you, results and all.",
      de: "Die Untersuchung, die du aufschiebst, ist erledigt, samt Ergebnissen.",
    },
  },
  {
    id: "money-in-order",
    modes: ["putting-off", "limits"],
    text: {
      cs: "Máš srovnané peníze a víš, kolik jich kam teče.",
      en: "Your money is in order and you know where it goes.",
      de: "Dein Geld ist geordnet und du weißt, wohin es fließt.",
    },
  },
  {
    id: "home-as-wanted",
    modes: ["putting-off", "leave-behind"],
    text: {
      cs: "Byt vypadá tak, jak ho chceš mít, ne jak zrovna vyšel.",
      en: "Your home looks the way you want it, not the way it happened to turn out.",
      de: "Deine Wohnung sieht so aus, wie du sie haben willst, nicht wie es sich ergeben hat.",
    },
  },
  {
    id: "mend-a-rift",
    modes: ["putting-off", "experience"],
    text: {
      cs: "Rozhovor, který odkládáš roky, proběhl.",
      en: "The conversation you have been putting off for years has happened.",
      de: "Das Gespräch, das du seit Jahren aufschiebst, hat stattgefunden.",
    },
  },
];

/** Karty pro režim, v pořadí, v jakém jsou napsané. */
export function deckFor(mode: ModeId): Card[] {
  return CARDS.filter((card) => card.modes.includes(mode));
}
