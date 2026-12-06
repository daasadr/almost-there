import type { Locale } from "@/i18n/routing";

/**
 * Obchodní podmínky a zásady zpracování osobních údajů.
 *
 * Texty jsou dlouhé, takže nesedí do `messages/*.json` vedle UI stringů —
 * mají vlastní modul, ale pořád jsou vedené per jazyk, ne natvrdo v komponentě.
 *
 * Znění prošlo kontrolou právničky (srpen 2026). Při každé věcné změně
 * zvyš LEGAL_VERSION níž — podle ní se u souhlasů pozná, s jakým zněním
 * uživatel souhlasil.
 */

/**
 * Verze právních dokumentů. Ukládá se ke každému souhlasu — bez ní
 * nejde doložit, s JAKÝM zněním uživatel souhlasil (zadání, bod 13).
 * Při každé věcné změně podmínek tuhle hodnotu zvyš.
 */
export const LEGAL_VERSION = "2026-12-06";

export type LegalSection = { heading: string; paragraphs: string[] };
export type LegalDocument = {
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
};

/**
 * Identifikace provozovatele.
 *
 * Živnostník nemá vlastní obchodní firmu — jeho jménem je on sám, takže
 * tu stojí jméno, ne značka. AlmostThere je značka produktu a používá se
 * všude jinde; sem patří to, s kým zákazník uzavírá smlouvu.
 */
const OPERATOR =
  "Dagmar Drbálková, IČO 22360999, se sídlem V Jezírku 544, 252 43 Průhonice";

/** Kontaktní adresa pro dotazy, reklamace i odstoupení od smlouvy. */
export const CONTACT_EMAIL = "daasa.d@seznam.cz";

export const termsByLocale: Record<Locale, LegalDocument> = {
  cs: {
    lastUpdated: LEGAL_VERSION,
    intro: `Tyto obchodní podmínky upravují používání webové a mobilní aplikace AlmostThere, kterou provozuje ${OPERATOR} (dále jen „provozovatel“). Registrací účtu s nimi vyjadřuješ souhlas.`,
    sections: [
      {
        heading: "1. Co služba dělá",
        paragraphs: [
          "AlmostThere je nástroj pro plánování. Na základě cíle a termínu, které zadáš, pomocí umělé inteligence sestaví hierarchický plán — měsíční milníky, týdenní cíle a denní úkoly — a průběžně ho přizpůsobuje podle toho, jak plnění zvládáš.",
          "Služba je poskytována jako digitální obsah dodávaný online, dostupný po dobu trvání předplatného.",
        ],
      },
      {
        heading: "2. Účet a registrace",
        paragraphs: [
          "K plnému využití služby je potřeba účet. Údaje, které při registraci uvedeš, musí být pravdivé a aktuální. Za zabezpečení přihlašovacích údajů odpovídáš ty.",
          "Součástí registrace je povinné odsouhlasení těchto podmínek a zásad zpracování osobních údajů. Bez něj registraci nelze dokončit.",
          "Účet je určen pro jednu osobu. Sdílení přístupu s dalšími osobami není dovoleno.",
          "Službu mohou objednat osoby starší 18 let. Mladší ji mohou používat pouze se souhlasem zákonného zástupce, který za takové užívání odpovídá.",
        ],
      },
      {
        heading: "3. Předplatné, cena a platby",
        paragraphs: [
          "Služba je zpoplatněna jednotným měsíčním předplatným ve výši 179 Kč. K dispozici je i roční varianta za 1790 Kč. Cena uvedená na webu a v obchodě s aplikacemi je cena konečná — žádné skryté příplatky se neúčtují.",
          "Nový zákazník dostává sedmidenní zkušební období zdarma. Platební údaje se zadávají hned na začátku a po uplynutí zkoušky předplatné automaticky pokračuje za uvedenou cenu, pokud ho do té doby nezrušíš. Datum konce zkoušky je uvedené před zadáním platebních údajů i ve tvém účtu a dva dny před koncem ti přijde e-mailová připomínka. Zrušení je dostupné kdykoliv v účtu a do konce zkušebního období ti služba zůstává.",
          "Uvedená cena je konečná a zahrnuje daň z přidané hodnoty, kterou jako právní prodejce odvádí Stripe. Provozovatel není plátcem DPH.",
          "Předplatné se automaticky obnovuje na konci každého zúčtovacího období, dokud ho nezrušíš. Zrušit ho můžeš kdykoliv v nastavení účtu; služba pak zůstává dostupná do konce už zaplaceného období.",
          "Platby na webu probíhají v režimu Stripe Managed Payments. Stripe v něm vystupuje jako právní prodejce (merchant of record): uzavírá s tebou platební transakci, vydává doklad a odvádí daň z přidané hodnoty. Provozovatel je dodavatelem samotné služby.",
          "Z toho plyne rozdělení odpovědnosti. S dotazy k platbě, dokladu, vrácení peněz nebo k platebnímu sporu se obracej na Stripe. S dotazy k fungování a kvalitě aplikace na provozovatele — za vady poskytované služby odpovídá on.",
          "Stripe je jako právní prodejce oprávněn samostatně rozhodnout o vrácení platby nebo o vyřešení platebního sporu, a to i bez předchozího souhlasu provozovatele.",
          "Platby uvnitř mobilních aplikací zpracovává Apple App Store nebo Google Play podle jejich vlastních pravidel; správu a rušení takového předplatného řeší přímo příslušný obchod.",
          "Změnu ceny oznámíme nejméně 30 dní předem. Stávajícím předplatitelům zůstává původní cena, dokud předplatné nezruší.",
        ],
      },
      {
        heading: "4. Odstoupení od smlouvy a reklamace",
        paragraphs: [
          "Jako spotřebitel máš právo odstoupit od smlouvy do 14 dnů od jejího uzavření bez udání důvodu.",
          "Odsouhlasením těchto podmínek výslovně žádáš, aby služba začala fungovat ihned po zaplacení, tedy před uplynutím této lhůty, a potvrzuješ, že jsi byl poučen o důsledcích. Potvrzení o tomto souhlasu i o poučení ti pošleme e-mailem hned po nákupu.",
          "Odstoupíš-li po zahájení služby, právo na odstoupení tím nezaniká celé: zaplatíš poměrnou část ceny odpovídající době, po kterou ti byla služba k dispozici, a zbytek se vrací. Poměr se počítá z délky zaplaceného období.",
          "Odstoupit můžeš jakýmkoliv jednoznačným prohlášením, například e-mailem. Vzorový formulář pro odstoupení najdeš na samostatné stránce, na kterou odkazuje i potvrzovací e-mail; jeho použití je dobrovolné.",
          "Peníze vracíme stejným způsobem, jakým jsi platil, nejpozději do 14 dnů od doručení odstoupení. Vzhledem k tomu, že prodejcem platby je Stripe, může vrácení proběhnout přímo od něj.",
          "Pokud služba nefunguje, jak má, napiš nám. Vadu se pokusíme odstranit v přiměřené lhůtě; není-li to možné, máš nárok na přiměřenou slevu nebo vrácení peněz za nevyužité období.",
        ],
      },
      {
        heading: "5. Rozsah předplatného a ochrana proti zneužití",
        paragraphs: [
          "Předplatné zahrnuje až pět souběžně běžících cílů a deset nových plánů za kalendářní měsíc. Nový plán se počítá ve chvíli, kdy založíš cíl a služba k němu vytvoří rozpad.",
          "Během zkušebního období lze založit nejvýše dva nové plány za celou dobu zkoušky. Limit deseti plánů měsíčně platí od začátku placeného předplatného.",
          "Práce s již založeným cílem se do limitu nepočítá a není nijak omezena: rozpad na týdny a dny, denní úkoly i přeplánování při změně tempa zůstávají dostupné i po vyčerpání měsíčního limitu nových plánů. Kolik z limitu jsi využil, ti aplikace kdykoliv ukáže; limit se obnovuje prvního dne kalendářního měsíce a nevyčerpaná část se nepřevádí.",
          "Nad rámec tohoto limitu platí na účet ještě technický strop celkové spotřeby AI. Slouží výhradně k ochraně před zneužitím — typicky automatizovanými požadavky ve velkém objemu — a je nastavený tak, aby na něj používání v mezích uvedených výše nedosáhlo. Pokud by k jeho vyčerpání přesto došlo, upozorníme tě a vysvětlíme proč; hotové plány a ostatní funkce aplikace zůstávají dostupné.",
        ],
      },
      {
        heading: "6. Jak služby využívat",
        paragraphs: [
          "Službu nelze používat k protiprávní činnosti, k obcházení technických opatření, k automatizovanému stahování dat ani k jednání, které by mohlo narušit její provoz nebo dostupnost pro ostatní.",
          "Při závažném nebo opakovaném porušení těchto pravidel můžeme účet omezit nebo zrušit. Za nevyužité období v takovém případě vrátíme poměrnou část předplatného, pokud porušení nespočívalo v úmyslném poškozování služby.",
        ],
      },
      {
        heading: "7. Odpovědnost provozovatele",
        paragraphs: [
          "AlmostThere je pomůcka pro plánování. Nezaručujeme dosažení tvého cíle — výsledek závisí především na tobě, na okolnostech a na správnosti zadání.",
          "Plány generuje umělá inteligence a mohou obsahovat nepřesnosti nebo nevhodná doporučení. Ber je jako návrh, ne jako odbornou radu. Aplikace neposkytuje zdravotní, právní, finanční ani jiné odborné poradenství; u cílů, které se takových oblastí týkají, se obrať na kvalifikovaného odborníka.",
          "Odpovědnost provozovatele za škodu se v rozsahu povoleném právními předpisy omezuje na částku zaplacenou za předplatné za posledních 12 měsíců. Nároky spotřebitele podle kogentních ustanovení právních předpisů tím nejsou dotčeny.",
        ],
      },
      {
        heading: "8. Zpracování dat třetími stranami",
        paragraphs: [
          "K provozu služby využíváme dodavatele: Anthropic (generování plánů pomocí AI), Stripe (platby na webu), Apple a Google (platby v mobilních aplikacích) a poskytovatele hostingu.",
          "Obsah tvých cílů se předává poskytovateli AI výhradně za účelem vygenerování plánu. Podrobnosti o zpracování osobních údajů, právních základech a tvých právech najdeš v zásadách zpracování osobních údajů.",
        ],
      },
      {
        heading: "9. Změny podmínek",
        paragraphs: [
          "Podmínky můžeme měnit. O podstatné změně tě informujeme e-mailem nebo v aplikaci nejméně 30 dní předem. Pokud se změnou nesouhlasíš, můžeš předplatné do jejího účinnosti zrušit.",
        ],
      },
      {
        heading: "10. Rozhodné právo a řešení sporů",
        paragraphs: [
          "Vztah se řídí právním řádem České republiky. Spotřebitelská práva vyplývající z právních předpisů státu tvého obvyklého pobytu v rámci EU tím nejsou dotčena.",
          "Spory se pokusíme vyřešit dohodou. Jako spotřebitel se můžeš obrátit na Českou obchodní inspekci (coi.cz) jako subjekt mimosoudního řešení spotřebitelských sporů.",
        ],
      },
    ],
  },

  en: {
    lastUpdated: LEGAL_VERSION,
    intro: `These terms govern the use of the AlmostThere web and mobile application, operated by ${OPERATOR} ("the operator"). By creating an account you agree to them.`,
    sections: [
      {
        heading: "1. What the service does",
        paragraphs: [
          "AlmostThere is a planning tool. From the goal and deadline you enter, it uses AI to build a hierarchical plan — monthly milestones, weekly targets and daily tasks — and adapts it as your actual completion rate changes.",
          "The service is digital content supplied online, available for the duration of your subscription.",
        ],
      },
      {
        heading: "2. Account and registration",
        paragraphs: [
          "An account is required to use the full service. The information you provide must be accurate and current, and you are responsible for keeping your credentials secure.",
          "Accepting these terms and the privacy policy is a mandatory part of registration. Registration cannot be completed without it.",
          "An account is for one person. Sharing access with others is not permitted.",
          "The service may be ordered by persons aged 18 or over. Younger users may use it only with the consent of a legal guardian, who is responsible for such use.",
        ],
      },
      {
        heading: "3. Subscription, price and payment",
        paragraphs: [
          "The service costs a single monthly subscription of $7.99, or $79 a year. The price shown on the website and in the app store is the final price — there are no hidden charges.",
          "A new customer gets a seven-day free trial. Payment details are entered at the start, and once the trial ends the subscription continues automatically at the stated price unless you cancel before then. The trial end date is shown before you enter payment details and in your account, and a reminder email arrives two days before it ends. You can cancel at any time in your account and keep the service until the trial period is over.",
          "You are charged in the currency shown on the page — US dollars in the English version, euros in the German one and Czech koruna in the Czech one. The currency is fixed before checkout, so the amount you see is the amount that is charged.",
          "The price shown is final and includes value added tax, which Stripe remits as the merchant of record. The operator is not registered for VAT.",
          "The subscription renews automatically at the end of each billing period until you cancel. You can cancel any time in your account settings; the service remains available until the end of the period already paid for.",
          "Payments on the web run through Stripe Managed Payments. In this arrangement Stripe acts as the merchant of record: it concludes the payment transaction with you, issues the receipt and remits value added tax. The operator is the supplier of the service itself.",
          "Responsibility is divided accordingly. For questions about payment, receipts, refunds or payment disputes, contact Stripe. For questions about how the app works or its quality, contact the operator — defects in the service provided are the operator’s responsibility.",
          "As the merchant of record, Stripe is entitled to decide independently on refunding a payment or resolving a payment dispute, including without the operator’s prior agreement.",
          "Payments made inside the mobile apps are processed by the Apple App Store or Google Play under their own rules; managing and cancelling such subscriptions is handled directly through that store.",
          "We will announce any price change at least 30 days in advance. Existing subscribers keep their original price until they cancel.",
        ],
      },
      {
        heading: "4. Withdrawal and complaints",
        paragraphs: [
          "As a consumer you have the right to withdraw from the contract within 14 days of concluding it, without giving a reason.",
          "By accepting these terms you expressly request that the service starts working immediately after payment, that is before this period expires, and you confirm that you have been informed of the consequences. We send you confirmation of that consent and of the information by email right after the purchase.",
          "If you withdraw after the service has started, the right of withdrawal does not disappear entirely: you pay a proportionate part of the price corresponding to the time the service was available to you, and the rest is refunded. The proportion is calculated from the length of the period paid for.",
          "You may withdraw by any clear statement, for example by email. A model withdrawal form is available on a separate page, also linked from the confirmation email; using it is optional.",
          "We refund by the same means you used to pay, no later than 14 days after the withdrawal reaches us. Because Stripe is the seller of the payment, the refund may come directly from them.",
          "If the service does not work as it should, contact us. We will try to fix the fault within a reasonable time; if that is not possible, you are entitled to a proportionate discount or a refund for the unused period.",
        ],
      },
      {
        heading: "5. What the subscription covers, and abuse protection",
        paragraphs: [
          "The subscription covers up to five goals running at once and ten new plans per calendar month. A new plan counts at the moment you create a goal and the service builds its breakdown.",
          "During the free trial you can create at most two new plans for the whole trial. The limit of ten plans a month applies from the start of the paid subscription.",
          "Working with a goal you already have does not count towards the limit and is not restricted: the breakdown into weeks and days, the daily tasks and replanning when your pace changes all stay available even after the monthly limit on new plans is used up. The app shows you how much of the limit you have used at any time; the limit resets on the first day of each calendar month and unused capacity does not carry over.",
          "On top of this limit, a technical cap on total AI usage applies to each account. Its sole purpose is protection against abuse — typically high-volume automated requests — and it is set so that use within the limits above will not reach it. Should it nonetheless be reached, we will tell you and explain why; finished plans and all other features remain available.",
        ],
      },
      {
        heading: "6. Acceptable use",
        paragraphs: [
          "The service may not be used for unlawful activity, to circumvent technical measures, for automated data scraping, or for anything that could disrupt its operation or availability for others.",
          "In case of serious or repeated breach we may restrict or close the account. Where we do, we refund the proportionate part of the subscription for the unused period, unless the breach involved deliberate harm to the service.",
        ],
      },
      {
        heading: "7. Liability",
        paragraphs: [
          "AlmostThere is a planning aid. We do not guarantee that you will reach your goal — that depends primarily on you, on circumstances, and on the accuracy of what you enter.",
          "Plans are generated by AI and may contain inaccuracies or unsuitable recommendations. Treat them as a draft, not as professional advice. The app does not provide medical, legal, financial or other professional advice; for goals touching those areas, consult a qualified professional.",
          "To the extent permitted by law, the operator's liability for damages is limited to the amount paid in subscription fees over the preceding 12 months. Mandatory consumer rights are unaffected.",
        ],
      },
      {
        heading: "8. Third-party processing",
        paragraphs: [
          "We use suppliers to run the service: Anthropic (AI plan generation), Stripe (web payments), Apple and Google (in-app payments), and a hosting provider.",
          "The content of your goals is sent to the AI provider solely to generate your plan. Details of personal data processing, the legal bases and your rights are in the privacy policy.",
        ],
      },
      {
        heading: "9. Changes to these terms",
        paragraphs: [
          "We may change these terms. We will notify you of any material change by email or in the app at least 30 days in advance. If you do not agree, you can cancel your subscription before the change takes effect.",
        ],
      },
      {
        heading: "10. Governing law and disputes",
        paragraphs: [
          "This relationship is governed by the law of the Czech Republic. Consumer rights arising from the law of your country of habitual residence within the EU are unaffected.",
          "We will try to resolve any dispute by agreement. As a consumer you may also turn to the Czech Trade Inspection Authority (coi.cz) as the body for out-of-court resolution of consumer disputes.",
        ],
      },
    ],
  },

  de: {
    lastUpdated: LEGAL_VERSION,
    intro: `Diese Bedingungen regeln die Nutzung der Web- und Mobil-App AlmostThere, betrieben von ${OPERATOR} („der Betreiber“). Mit der Registrierung stimmst du ihnen zu.`,
    sections: [
      {
        heading: "1. Was der Dienst leistet",
        paragraphs: [
          "AlmostThere ist ein Planungswerkzeug. Aus dem Ziel und der Frist, die du eingibst, erstellt es mithilfe von KI einen hierarchischen Plan — Monatsmeilensteine, Wochenziele und Tagesaufgaben — und passt ihn laufend an, wie viel du tatsächlich schaffst.",
          "Der Dienst ist online bereitgestellter digitaler Inhalt und für die Dauer des Abonnements verfügbar.",
        ],
      },
      {
        heading: "2. Konto und Registrierung",
        paragraphs: [
          "Für die volle Nutzung ist ein Konto erforderlich. Deine Angaben müssen zutreffend und aktuell sein; für die Sicherheit deiner Zugangsdaten bist du verantwortlich.",
          "Die Zustimmung zu diesen Bedingungen und zur Datenschutzerklärung ist verpflichtender Teil der Registrierung. Ohne sie kann die Registrierung nicht abgeschlossen werden.",
          "Ein Konto ist für eine Person bestimmt. Die Weitergabe des Zugangs ist nicht gestattet.",
          "Der Dienst kann von Personen ab 18 Jahren bestellt werden. Jüngere dürfen ihn nur mit Zustimmung eines gesetzlichen Vertreters nutzen, der für diese Nutzung verantwortlich ist.",
        ],
      },
      {
        heading: "3. Abonnement, Preis und Zahlung",
        paragraphs: [
          "Der Dienst kostet ein einheitliches Monatsabonnement von 6,99 € oder 69 € pro Jahr. Der auf der Website und im App-Store angegebene Preis ist der Endpreis — versteckte Zuschläge gibt es nicht.",
          "Neukunden erhalten eine siebentägige kostenlose Testphase. Die Zahlungsdaten werden zu Beginn eingegeben, und nach Ablauf der Testphase läuft das Abonnement automatisch zum genannten Preis weiter, sofern du bis dahin nicht kündigst. Das Enddatum der Testphase wird vor Eingabe der Zahlungsdaten und in deinem Konto angezeigt, und zwei Tage vor Ende kommt eine Erinnerung per E-Mail. Kündigen kannst du jederzeit im Konto und behältst den Dienst bis zum Ende der Testphase.",
          "Abgerechnet wird in der auf der Seite angezeigten Währung — Euro in der deutschen Fassung, US-Dollar in der englischen und tschechische Kronen in der tschechischen. Die Währung steht vor dem Bezahlvorgang fest, der angezeigte Betrag ist also auch der abgebuchte.",
          "Der angegebene Preis ist ein Endpreis und enthält die Umsatzsteuer, die Stripe als Verkäufer abführt. Der Betreiber ist nicht umsatzsteuerpflichtig.",
          "Das Abonnement verlängert sich am Ende jedes Abrechnungszeitraums automatisch, bis du kündigst. Kündigen kannst du jederzeit in den Kontoeinstellungen; der Dienst bleibt bis zum Ende des bereits bezahlten Zeitraums verfügbar.",
          "Zahlungen im Web laufen über Stripe Managed Payments. Stripe tritt dabei als Verkäufer auf (merchant of record): Stripe schließt die Zahlungstransaktion mit dir ab, stellt den Beleg aus und führt die Umsatzsteuer ab. Der Betreiber ist Anbieter der Leistung selbst.",
          "Daraus ergibt sich die Aufteilung der Verantwortung. Bei Fragen zu Zahlung, Beleg, Erstattung oder Zahlungsstreit wende dich an Stripe. Bei Fragen zur Funktion und Qualität der App an den Betreiber — für Mängel der erbrachten Leistung haftet er.",
          "Als Verkäufer ist Stripe berechtigt, eigenständig über die Erstattung einer Zahlung oder die Beilegung eines Zahlungsstreits zu entscheiden, auch ohne vorherige Zustimmung des Betreibers.",
          "Zahlungen innerhalb der mobilen Apps laufen nach den eigenen Regeln über den Apple App Store oder Google Play; Verwaltung und Kündigung erfolgen dort direkt.",
          "Preisänderungen kündigen wir mindestens 30 Tage im Voraus an. Bestehende Abonnentinnen und Abonnenten behalten ihren ursprünglichen Preis, bis sie kündigen.",
        ],
      },
      {
        heading: "4. Widerruf und Reklamation",
        paragraphs: [
          "Als Verbraucherin oder Verbraucher hast du das Recht, den Vertrag innerhalb von 14 Tagen nach Abschluss ohne Angabe von Gründen zu widerrufen.",
          "Mit der Annahme dieser Bedingungen verlangst du ausdrücklich, dass der Dienst sofort nach der Zahlung startet, also vor Ablauf dieser Frist, und bestätigst, dass du über die Folgen belehrt wurdest. Eine Bestätigung dieser Zustimmung und der Belehrung senden wir dir direkt nach dem Kauf per E-Mail.",
          "Widerrufst du nach dem Start des Dienstes, erlischt das Widerrufsrecht nicht vollständig: Du zahlst einen anteiligen Preis für die Zeit, in der dir der Dienst zur Verfügung stand, der Rest wird erstattet. Der Anteil bemisst sich an der Länge des bezahlten Zeitraums.",
          "Der Widerruf ist mit jeder eindeutigen Erklärung möglich, etwa per E-Mail. Ein Musterformular findest du auf einer eigenen Seite, auf die auch die Bestätigungs-E-Mail verweist; seine Nutzung ist freiwillig.",
          "Wir erstatten auf demselben Weg, auf dem du gezahlt hast, spätestens 14 Tage nach Eingang des Widerrufs. Da Stripe Verkäufer der Zahlung ist, kann die Erstattung direkt von dort kommen.",
          "Funktioniert der Dienst nicht wie vorgesehen, melde dich bei uns. Wir versuchen, den Mangel in angemessener Frist zu beheben; ist das nicht möglich, hast du Anspruch auf eine angemessene Minderung oder Rückerstattung für den ungenutzten Zeitraum.",
        ],
      },
      {
        heading: "5. Leistungsumfang des Abonnements und Missbrauchsschutz",
        paragraphs: [
          "Das Abonnement umfasst bis zu fünf gleichzeitig laufende Ziele und zehn neue Pläne pro Kalendermonat. Ein neuer Plan zählt in dem Moment, in dem du ein Ziel anlegst und der Dienst dafür eine Zerlegung erstellt.",
          "In der Testphase lassen sich insgesamt höchstens zwei neue Pläne anlegen. Das Limit von zehn Plänen pro Monat gilt ab Beginn des bezahlten Abonnements.",
          "Die Arbeit an einem bereits angelegten Ziel zählt nicht auf das Limit und ist nicht eingeschränkt: Die Zerlegung in Wochen und Tage, die Tagesaufgaben und die Neuplanung bei geändertem Tempo bleiben auch dann verfügbar, wenn das Monatslimit für neue Pläne aufgebraucht ist. Wie viel du verbraucht hast, zeigt dir die App jederzeit; das Limit setzt sich am ersten Tag jedes Kalendermonats zurück, nicht genutzte Kapazität verfällt.",
          "Zusätzlich gilt für jedes Konto eine technische Obergrenze der gesamten KI-Nutzung. Sie schützt ausschließlich vor Missbrauch — typischerweise vor massenhaft automatisierten Anfragen — und ist so bemessen, dass eine Nutzung im oben genannten Rahmen sie nicht erreicht. Sollte sie dennoch erreicht werden, weisen wir dich darauf hin und erklären den Grund; fertige Pläne und alle übrigen Funktionen bleiben verfügbar.",
        ],
      },
      {
        heading: "6. Zulässige Nutzung",
        paragraphs: [
          "Der Dienst darf nicht für rechtswidrige Zwecke, zur Umgehung technischer Schutzmaßnahmen, zum automatisierten Auslesen von Daten oder für Handlungen genutzt werden, die seinen Betrieb oder die Verfügbarkeit für andere beeinträchtigen könnten.",
          "Bei schwerwiegenden oder wiederholten Verstößen können wir das Konto einschränken oder schließen. In diesem Fall erstatten wir den anteiligen Betrag für den ungenutzten Zeitraum, sofern der Verstoß nicht in vorsätzlicher Schädigung des Dienstes bestand.",
        ],
      },
      {
        heading: "7. Haftung",
        paragraphs: [
          "AlmostThere ist eine Planungshilfe. Wir garantieren nicht, dass du dein Ziel erreichst — das hängt vor allem von dir, den Umständen und der Richtigkeit deiner Angaben ab.",
          "Die Pläne werden von KI erzeugt und können Ungenauigkeiten oder unpassende Empfehlungen enthalten. Betrachte sie als Entwurf, nicht als fachliche Beratung. Die App leistet keine medizinische, rechtliche, finanzielle oder sonstige fachliche Beratung; bei Zielen aus diesen Bereichen wende dich an qualifizierte Fachleute.",
          "Soweit gesetzlich zulässig, ist die Haftung des Betreibers auf die in den letzten 12 Monaten gezahlten Abonnementgebühren begrenzt. Zwingende Verbraucherrechte bleiben unberührt.",
        ],
      },
      {
        heading: "8. Verarbeitung durch Dritte",
        paragraphs: [
          "Für den Betrieb setzen wir Dienstleister ein: Anthropic (KI-Planerstellung), Stripe (Web-Zahlungen), Apple und Google (In-App-Zahlungen) sowie einen Hosting-Anbieter.",
          "Der Inhalt deiner Ziele wird ausschließlich zur Erstellung deines Plans an den KI-Anbieter übermittelt. Einzelheiten zur Verarbeitung personenbezogener Daten, zu den Rechtsgrundlagen und zu deinen Rechten findest du in der Datenschutzerklärung.",
        ],
      },
      {
        heading: "9. Änderungen dieser Bedingungen",
        paragraphs: [
          "Wir können diese Bedingungen ändern. Über wesentliche Änderungen informieren wir dich mindestens 30 Tage vorher per E-Mail oder in der App. Bist du nicht einverstanden, kannst du dein Abonnement vor Inkrafttreten kündigen.",
        ],
      },
      {
        heading: "10. Anwendbares Recht und Streitbeilegung",
        paragraphs: [
          "Es gilt das Recht der Tschechischen Republik. Verbraucherrechte nach dem Recht deines gewöhnlichen Aufenthaltsstaats innerhalb der EU bleiben unberührt.",
          "Streitigkeiten versuchen wir einvernehmlich zu lösen. Als Verbraucherin oder Verbraucher kannst du dich zudem an die Tschechische Handelsinspektion (coi.cz) als Stelle zur außergerichtlichen Streitbeilegung wenden.",
        ],
      },
    ],
  },
};

export const privacyByLocale: Record<Locale, LegalDocument> = {
  cs: {
    lastUpdated: LEGAL_VERSION,
    intro: `Správcem osobních údajů je ${OPERATOR}. Tento dokument popisuje, jaké údaje o tobě zpracováváme, proč, jak dlouho a jaká máš práva. Zpracování se řídí nařízením GDPR.`,
    sections: [
      {
        heading: "1. Jaké údaje zpracováváme",
        paragraphs: [
          "Údaje účtu: e-mailová adresa, heslo v podobě nevratného otisku, případně identifikátor z přihlášení přes Google, datum vytvoření účtu.",
          "Obsah, který zadáš: znění cílů, cílová data, preference odpočinku a reflexe, vygenerované plány, stav plnění úkolů a případné poznámky.",
          "Obrázky, které nahraješ k cíli: ukládají se na našem serveru mimo databázi. Při nahrání je překódujeme, čímž se odstraní metadata fotografie včetně údajů o poloze. Obrázky se nepředávají poskytovateli AI ani nikomu jinému a zobrazují se jen tobě po přihlášení. Se smazáním cíle nebo účtu se smažou i soubory.",
          "Platební údaje: stav a typ předplatného a identifikátor u platební brány. Čísla platebních karet neuchováváme ani k nim nemáme přístup.",
          "Technické údaje: údaje nezbytné pro provoz a bezpečnost, například otisk IP adresy pro ochranu proti zneužití. IP adresu v čitelné podobě neukládáme.",
          "Odpovědi z labyrintu, pokud ho projdeš: vybrané karty, nedodělané věci, rozdělení času a to, co napíšeš vlastními slovy. Bez přihlášení zůstávají jen ve tvém prohlížeči a na server se neodesílají. Přihlášenému se ukládají u účtu zašifrované, dají se kdykoliv smazat a slouží jen k hledání toho jednoho cíle; u zastavení, která píše model, se předají poskytovateli AI stejně jako znění cílů.",
          "Profil „O mně“, pokud si ho vyplníš: co o sobě napíšeš do jeho oddílů — jak žiješ, jak vypadá tvůj běžný den, co tě baví, co ti nesedí a co je pro tebe důležité. Ukládá se u účtu zašifrovaný. Poskytovateli AI se předává jen při psaní plánu cíle, u kterého si zaškrtneš „Použít profil“, a při návrzích odměn za milníky — tam ale jen oddíly o tom, co tě baví a co ti nesedí. Profil můžeš kdykoliv upravit nebo vymazat; se smazáním účtu zmizí i on.",
        ],
      },
      {
        heading: "2. Proč je zpracováváme a na jakém základě",
        paragraphs: [
          "Plnění smlouvy (čl. 6 odst. 1 písm. b GDPR): vedení účtu, generování a uchovávání plánů, sledování postupu, správa předplatného.",
          "Oprávněný zájem (čl. 6 odst. 1 písm. f GDPR): zabezpečení služby, ochrana proti zneužití a podvodům, řešení technických problémů.",
          "Oprávněný zájem (čl. 6 odst. 1 písm. f GDPR): měření návštěvnosti webu. Měří se bez cookies a bez identifikace jednotlivce, jen souhrnné počty — viz oddíl 7.",
          "Plnění právní povinnosti (čl. 6 odst. 1 písm. c GDPR): uchovávání účetních dokladů.",
        ],
      },
      {
        heading: "3. Citlivá povaha obsahu cílů",
        paragraphs: [
          "Cíle mohou být osobní — finanční, zdravotní, kariérní. Ber prosím v úvahu, jak podrobně je popisuješ.",
          "Text cílů, plánů a úkolů je v databázi uložený zašifrovaný. Kdo by získal databázi nebo zálohu bez přístupu na server, nepřečte z nich nic. Šifrovací klíč je ale na serveru, takže před provozovatelem tě šifrování neochrání — a tvrdit opak by bylo nepoctivé.",
          "Co tě ochránit má: v aplikaci neexistuje žádná obrazovka ani rozhraní, kterým by se provozovatel k obsahu tvých cílů dostal. Správa uživatelů zobrazuje jen e-mail, stav předplatného a počty, nikdy text. Zdrojový kód služby je veřejný, takže si to může ověřit kdokoliv, nejen my.",
          "Zvláštní kategorie údajů podle čl. 9 GDPR (například údaje o zdravotním stavu) po tobě nepožadujeme a nedoporučujeme je do cílů uvádět.",
          "Pokud je přesto do cíle nebo do profilu „O mně“ napíšeš — třeba proto, aby plán počítal se zdravotním omezením —, zpracováváme je jen k tomu, abychom ti připravili plán, a to na základě tvého výslovného souhlasu (čl. 9 odst. 2 písm. a GDPR), který dáváš tím, že je tam napíšeš. Souhlas můžeš kdykoliv odvolat tím, že je z cíle nebo profilu smažeš.",
        ],
      },
      {
        heading: "4. Komu údaje předáváme",
        paragraphs: [
          "Anthropic, PBC — generování plánů pomocí AI. Předává se znění cíle, termín a preference, nikoliv tvá e-mailová adresa ani identifikátor účtu.",
          "Stripe — platby na webu. U plateb v režimu Managed Payments je Stripe právním prodejcem, a pro tu část údajů, která se týká platby, daní, fakturace a ochrany před podvody, vystupuje jako samostatný správce, ne jako náš zpracovatel: zpracovává je z vlastní zákonné povinnosti, ne na náš pokyn. Jak s nimi nakládá, popisují jeho vlastní zásady ochrany osobních údajů.",
          "Apple a Google — zpracování plateb v mobilních aplikacích podle vlastních pravidel obchodů.",
          "Poskytovatel hostingu, kde běží servery aplikace.",
          "Údaje neprodáváme a nepředáváme je pro marketingové účely třetích stran.",
        ],
      },
      {
        heading: "5. Jak dlouho údaje uchováváme",
        paragraphs: [
          "Údaje účtu: po dobu trvání účtu. Obsah cílů (cíle s plány, úkoly a obrázky) a profil „O mně“: po dobu předplatného a ještě 90 dnů po jeho skončení, aby šlo předplatné obnovit bez ztráty dat. Dva týdny před výmazem pošleme e-mail s datem; poté obsah cílů i profil nevratně smažeme. Účet samotný zůstává jako bezplatný (Vision Board, labyrint, koupené plány v PDF) do doby, než ho smažeš.",
          "Pokud účet smažeš sám/sama, smažeme údaje do 30 dnů, s výjimkou dokladů, které musíme uchovat podle účetních a daňových předpisů.",
          "Demo cíle zadané bez registrace se uchovávají nejvýše 30 dnů a nejsou spojené s žádným účtem.",
          "Technické záznamy nezbytné pro bezpečnost: nejvýše 12 měsíců.",
        ],
      },
      {
        heading: "6. Tvá práva",
        paragraphs: [
          "Máš právo na přístup ke svým údajům, na jejich opravu, na výmaz, na omezení zpracování, na přenositelnost a právo vznést námitku proti zpracování na základě oprávněného zájmu.",
          "Výmaz účtu je dostupný přímo v nastavení a znamená skutečné smazání dat, nikoliv jen deaktivaci účtu.",
          "Proti měření návštěvnosti, které stojí na oprávněném zájmu, můžeš vznést námitku. Stačí nám napsat.",
          "Pokud máš za to, že zpracováváme údaje v rozporu s předpisy, můžeš podat stížnost u Úřadu pro ochranu osobních údajů (uoou.gov.cz) nebo u dozorového úřadu ve své zemi.",
        ],
      },
      {
        heading: "7. Cookies",
        paragraphs: [
          "Nezbytné cookies zajišťují přihlášení a základní fungování webu; bez nich by služba nefungovala a nevyžadují souhlas.",
          "Analytické ani marketingové cookies nepoužíváme vůbec.",
          "Návštěvnost měříme nástrojem Umami, který běží na našem serveru a ukládá do naší databáze. Neukládá nic do tvého zařízení, nepřiřazuje návštěvy ke konkrétnímu člověku a nesleduje tě napříč weby. Vidíme souhrnné počty zobrazení, odkud návštěva přišla, přibližnou zemi, typ zařízení a prohlížeč. Údaje se nepředávají nikomu dalšímu.",
          "Uvnitř přihlášené aplikace se neměří nic. Měření běží jen na veřejných stránkách.",
        ],
      },
      {
        heading: "8. Kontakt",
        paragraphs: [
          `S jakýmkoliv dotazem k ochraně osobních údajů se obrať na ${OPERATOR}.`,
        ],
      },
    ],
  },

  en: {
    lastUpdated: LEGAL_VERSION,
    intro: `The data controller is ${OPERATOR}. This document describes what data we process about you, why, for how long, and what rights you have. Processing is governed by the GDPR.`,
    sections: [
      {
        heading: "1. What data we process",
        paragraphs: [
          "Account data: email address, password stored as an irreversible hash, optionally a Google sign-in identifier, and the account creation date.",
          "Content you enter: the wording of your goals, target dates, rest and reflection preferences, generated plans, task completion status and any notes.",
          "Images you upload to a goal: stored on our server outside the database. We re-encode them on upload, which strips photo metadata including location data. Images are never sent to the AI provider or anyone else, and are shown only to you once signed in. Deleting the goal or your account deletes the files as well.",
          "Payment data: subscription status and type, and an identifier at the payment provider. We do not store or have access to card numbers.",
          "Technical data: what is necessary for operation and security, for example a hash of your IP address for abuse protection. We do not store IP addresses in readable form.",
          "Answers from the Labyrinth, if you walk it: the cards you picked, the things left unfinished, how you would split your time and whatever you write in your own words. Without an account they stay in your browser and are not sent to the server. Signed in, they are stored with your account in encrypted form, can be deleted at any time, and serve only to find that one goal; at the stations written by a model they are passed to the AI provider, like the wording of goals.",
          "Your About me profile, if you fill it in: whatever you write about yourself in its sections — how you live, what your ordinary day looks like, what you enjoy, what does not suit you and what matters to you. It is stored with your account in encrypted form. It is passed to the AI provider only when a plan is written for a goal where you ticked “Use profile”, and for milestone reward suggestions — which only see the sections about what you enjoy and what does not suit you. You can edit or clear the profile at any time; it is deleted together with your account.",
        ],
      },
      {
        heading: "2. Why we process it and on what basis",
        paragraphs: [
          "Performance of a contract (Art. 6(1)(b) GDPR): running your account, generating and storing plans, tracking progress, managing your subscription.",
          "Legitimate interest (Art. 6(1)(f) GDPR): securing the service, protecting against abuse and fraud, resolving technical problems.",
          "Legitimate interest (Art. 6(1)(f) GDPR): measuring site traffic. It is measured without cookies and without identifying anyone, as aggregate counts only — see section 7.",
          "Legal obligation (Art. 6(1)(c) GDPR): retention of accounting records.",
        ],
      },
      {
        heading: "3. The sensitive nature of goal content",
        paragraphs: [
          "Goals can be personal — financial, health-related, career-related. Please bear that in mind when deciding how much detail to write.",
          "The text of your goals, plans and tasks is stored encrypted. Anyone who obtained the database or a backup without access to the server would read nothing from it. The key, however, lives on the server, so encryption does not protect you from the operator — and claiming otherwise would be dishonest.",
          "What is meant to protect you: the application has no screen and no interface through which the operator could read the content of your goals. User administration shows only the email address, subscription status and counts, never the text. The source code is public, so anyone can verify this, not just us.",
          "We do not ask for special categories of data under Art. 9 GDPR (such as health data) and recommend you do not include them in your goals.",
          "If you do write them into a goal or your About me profile — for instance so the plan takes a health limitation into account — we process them only to prepare your plan, on the basis of your explicit consent (Art. 9(2)(a) GDPR), which you give by writing them there. You can withdraw that consent at any time by deleting them from the goal or profile.",
        ],
      },
      {
        heading: "4. Who we share data with",
        paragraphs: [
          "Anthropic, PBC — AI plan generation. We send the goal text, deadline and preferences; we do not send your email address or account identifier.",
          "Stripe — payments on the web. Under Managed Payments, Stripe is the merchant of record, and for the part of the data concerning payment, taxes, invoicing and fraud protection it acts as an independent controller rather than our processor: it processes that data under its own legal obligations, not on our instructions. How it handles the data is described in Stripe’s own privacy policy.",
          "Apple and Google — processing in-app payments under the stores’ own rules.",
          "Our hosting provider, where the application servers run.",
          "We do not sell your data and do not share it for third-party marketing.",
        ],
      },
      {
        heading: "5. How long we keep data",
        paragraphs: [
          "Account data: for as long as the account exists. Goal content (goals with their plans, tasks and images) and the “About me” profile: for the duration of the subscription and a further 90 days after it ends, so you can resume without losing your data. Two weeks before the deletion we send an email with the date; after that the goal content and profile are irreversibly deleted. The account itself remains as a free account (Vision Board, the labyrinth, purchased PDF plans) until you delete it.",
          "If you delete your account yourself, we delete the data within 30 days, except records we must retain under accounting and tax law.",
          "Demo goals entered without registration are kept for at most 30 days and are not linked to any account.",
          "Technical records needed for security: at most 12 months.",
        ],
      },
      {
        heading: "6. Your rights",
        paragraphs: [
          "You have the right of access to your data, and to rectification, erasure, restriction of processing, data portability, and to object to processing based on legitimate interest.",
          "Account deletion is available directly in settings and means actual deletion of the data, not merely deactivation of the account.",
          "You can object to traffic measurement, which rests on legitimate interest. Just write to us.",
          "If you believe we process your data unlawfully, you may lodge a complaint with the Czech Office for Personal Data Protection (uoou.gov.cz) or the supervisory authority in your country.",
        ],
      },
      {
        heading: "7. Cookies",
        paragraphs: [
          "Strictly necessary cookies handle sign-in and basic site function; without them the service would not work, and they do not require consent.",
          "We use no analytics or marketing cookies at all.",
          "We measure traffic with Umami, which runs on our own server and stores into our own database. It puts nothing on your device, does not tie visits to a particular person, and does not follow you across sites. We see aggregate view counts, where a visit came from, an approximate country, device type and browser. The data is not passed to anyone else.",
          "Nothing is measured inside the signed-in app. Measurement runs on public pages only.",
        ],
      },
      {
        heading: "8. Contact",
        paragraphs: [
          `For any question about data protection, contact ${OPERATOR}.`,
        ],
      },
    ],
  },

  de: {
    lastUpdated: LEGAL_VERSION,
    intro: `Verantwortlicher im Sinne des Datenschutzrechts ist ${OPERATOR}. Dieses Dokument beschreibt, welche Daten wir über dich verarbeiten, warum, wie lange und welche Rechte du hast. Die Verarbeitung richtet sich nach der DSGVO.`,
    sections: [
      {
        heading: "1. Welche Daten wir verarbeiten",
        paragraphs: [
          "Kontodaten: E-Mail-Adresse, Passwort als nicht umkehrbarer Hash, gegebenenfalls eine Kennung aus der Google-Anmeldung sowie das Erstellungsdatum des Kontos.",
          "Von dir eingegebene Inhalte: Formulierung deiner Ziele, Zieldaten, Präferenzen zu Erholung und Reflexion, erzeugte Pläne, Erledigungsstatus und etwaige Notizen.",
          "Bilder, die du zu einem Ziel hochlädst: gespeichert auf unserem Server außerhalb der Datenbank. Beim Hochladen kodieren wir sie neu, wodurch Foto-Metadaten einschließlich Standortdaten entfernt werden. Die Bilder gehen weder an den KI-Anbieter noch an sonst jemanden und werden nur dir nach der Anmeldung angezeigt. Mit dem Ziel oder dem Konto werden auch die Dateien gelöscht.",
          "Zahlungsdaten: Status und Art des Abonnements sowie eine Kennung beim Zahlungsdienstleister. Kartennummern speichern wir nicht und haben keinen Zugriff darauf.",
          "Technische Daten: was für Betrieb und Sicherheit nötig ist, etwa ein Hash deiner IP-Adresse zum Missbrauchsschutz. IP-Adressen speichern wir nicht im Klartext.",
          "Antworten aus dem Labyrinth, wenn du es durchläufst: die gewählten Karten, das Unvollendete, die Aufteilung deiner Zeit und alles, was du in eigenen Worten schreibst. Ohne Konto bleiben sie in deinem Browser und werden nicht an den Server gesendet. Angemeldet werden sie verschlüsselt beim Konto gespeichert, lassen sich jederzeit löschen und dienen nur der Suche nach diesem einen Ziel; bei den Stationen, die ein Modell schreibt, werden sie wie der Wortlaut von Zielen an den KI-Anbieter übergeben.",
          "Dein Profil „Über mich“, wenn du es ausfüllst: was du in seinen Abschnitten über dich schreibst — wie du lebst, wie dein gewöhnlicher Tag aussieht, was dir Freude macht, was dir nicht liegt und was dir wichtig ist. Es wird verschlüsselt bei deinem Konto gespeichert. An den KI-Anbieter geht es nur, wenn ein Plan für ein Ziel geschrieben wird, bei dem du „Profil verwenden“ angekreuzt hast, und bei Vorschlägen für Belohnungen — dort aber nur die Abschnitte darüber, was dir Freude macht und was dir nicht liegt. Du kannst das Profil jederzeit ändern oder leeren; mit deinem Konto wird es gelöscht.",
        ],
      },
      {
        heading: "2. Zwecke und Rechtsgrundlagen",
        paragraphs: [
          "Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO): Führung des Kontos, Erstellung und Speicherung der Pläne, Fortschrittsverfolgung, Verwaltung des Abonnements.",
          "Berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO): Absicherung des Dienstes, Schutz vor Missbrauch und Betrug, Behebung technischer Störungen.",
          "Berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO): Messung der Websitezugriffe. Gemessen wird ohne Cookies und ohne Identifikation einzelner Personen, nur als Gesamtzahlen — siehe Abschnitt 7.",
          "Rechtliche Verpflichtung (Art. 6 Abs. 1 lit. c DSGVO): Aufbewahrung von Buchhaltungsbelegen.",
        ],
      },
      {
        heading: "3. Sensibler Charakter der Zielinhalte",
        paragraphs: [
          "Ziele können persönlich sein — finanziell, gesundheitlich, beruflich. Bitte berücksichtige das bei der Detailtiefe deiner Beschreibungen.",
          "Der Text deiner Ziele, Pläne und Aufgaben wird verschlüsselt gespeichert. Wer die Datenbank oder ein Backup ohne Zugriff auf den Server erlangte, könnte nichts daraus lesen. Der Schlüssel liegt allerdings auf dem Server — vor dem Betreiber schützt dich die Verschlüsselung also nicht, und etwas anderes zu behaupten wäre unredlich.",
          "Was dich schützen soll: Die Anwendung hat keine Ansicht und keine Schnittstelle, über die der Betreiber den Inhalt deiner Ziele lesen könnte. Die Nutzerverwaltung zeigt nur E-Mail-Adresse, Abo-Status und Zahlen, niemals Text. Der Quellcode ist öffentlich, das kann also jeder überprüfen, nicht nur wir.",
          "Besondere Kategorien personenbezogener Daten nach Art. 9 DSGVO (etwa Gesundheitsdaten) fragen wir nicht ab und empfehlen, sie nicht in Ziele aufzunehmen.",
          "Wenn du sie trotzdem in ein Ziel oder in dein Profil „Über mich“ schreibst — etwa damit der Plan eine gesundheitliche Einschränkung berücksichtigt —, verarbeiten wir sie nur, um dir den Plan zu erstellen, und zwar auf Grundlage deiner ausdrücklichen Einwilligung (Art. 9 Abs. 2 lit. a DSGVO), die du gibst, indem du sie dort hineinschreibst. Du kannst sie jederzeit widerrufen, indem du sie aus dem Ziel oder Profil löschst.",
        ],
      },
      {
        heading: "4. Empfänger der Daten",
        paragraphs: [
          "Anthropic, PBC — KI-gestützte Planerstellung. Übermittelt werden Zieltext, Frist und Präferenzen, nicht deine E-Mail-Adresse oder Kontokennung.",
          "Stripe — Zahlungen im Web. Bei Managed Payments ist Stripe Verkäufer und tritt für den Teil der Daten, der Zahlung, Steuern, Rechnungsstellung und Betrugsschutz betrifft, als eigenständig Verantwortlicher auf, nicht als unser Auftragsverarbeiter: Stripe verarbeitet diese Daten aufgrund eigener gesetzlicher Pflichten, nicht auf unsere Weisung. Wie damit umgegangen wird, beschreibt Stripes eigene Datenschutzerklärung.",
          "Apple und Google — Abwicklung von In-App-Zahlungen nach den eigenen Regeln der Stores.",
          "Unser Hosting-Anbieter, auf dessen Servern die Anwendung läuft.",
          "Wir verkaufen deine Daten nicht und geben sie nicht für Marketingzwecke Dritter weiter.",
        ],
      },
      {
        heading: "5. Speicherdauer",
        paragraphs: [
          "Kontodaten: solange das Konto besteht. Zielinhalte (Ziele mit Plänen, Aufgaben und Bildern) und das Profil „Über mich“: für die Dauer des Abonnements und weitere 90 Tage nach dessen Ende, damit du ohne Datenverlust fortsetzen kannst. Zwei Wochen vor der Löschung schicken wir eine E-Mail mit dem Datum; danach werden Zielinhalte und Profil unwiderruflich gelöscht. Das Konto selbst bleibt als kostenloses Konto bestehen (Vision Board, Labyrinth, gekaufte PDF-Pläne), bis du es löschst.",
          "Löschst du dein Konto selbst, löschen wir die Daten binnen 30 Tagen — mit Ausnahme der Belege, die wir nach Buchhaltungs- und Steuerrecht aufbewahren müssen.",
          "Ohne Registrierung eingegebene Demo-Ziele werden höchstens 30 Tage gespeichert und sind keinem Konto zugeordnet.",
          "Für die Sicherheit erforderliche technische Aufzeichnungen: höchstens 12 Monate.",
        ],
      },
      {
        heading: "6. Deine Rechte",
        paragraphs: [
          "Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit sowie das Recht, der Verarbeitung auf Grundlage berechtigten Interesses zu widersprechen.",
          "Die Kontolöschung ist direkt in den Einstellungen verfügbar und bedeutet tatsächliche Löschung der Daten, nicht bloß eine Deaktivierung des Kontos.",
          "Gegen die Zugriffsmessung, die auf berechtigtem Interesse beruht, kannst du Widerspruch einlegen. Schreib uns einfach.",
          "Wenn du der Ansicht bist, dass wir Daten rechtswidrig verarbeiten, kannst du dich beim tschechischen Amt für Datenschutz (uoou.gov.cz) oder bei der Aufsichtsbehörde deines Landes beschweren.",
        ],
      },
      {
        heading: "7. Cookies",
        paragraphs: [
          "Unbedingt erforderliche Cookies ermöglichen Anmeldung und Grundfunktionen; ohne sie funktioniert der Dienst nicht, und sie bedürfen keiner Einwilligung.",
          "Analyse- oder Marketing-Cookies verwenden wir überhaupt nicht.",
          "Die Zugriffe messen wir mit Umami, das auf unserem eigenen Server läuft und in unsere eigene Datenbank schreibt. Es legt nichts auf deinem Gerät ab, ordnet Besuche keiner bestimmten Person zu und verfolgt dich nicht über Websites hinweg. Wir sehen Gesamtzahlen der Aufrufe, woher ein Besuch kam, ein ungefähres Land, den Gerätetyp und den Browser. Die Daten werden an niemanden weitergegeben.",
          "Innerhalb der angemeldeten App wird nichts gemessen. Die Messung läuft nur auf öffentlichen Seiten.",
        ],
      },
      {
        heading: "8. Kontakt",
        paragraphs: [
          `Bei Fragen zum Datenschutz wende dich an ${OPERATOR}.`,
        ],
      },
    ],
  },
};
