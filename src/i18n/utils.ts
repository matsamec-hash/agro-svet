import { locales, defaultLocale, isLocale, isRetiredLocale, type Locale } from './config';
import { localizedTag } from './novinky-tagy';
import { ui } from './ui';

const SITE_ORIGIN = 'https://agro-svet.cz';

/** Odvodí locale z prefixu cesty. cs (default) nemá prefix. */
export function getLocaleFromUrl(url: URL): Locale {
  const seg = url.pathname.split('/')[1] ?? '';
  return isLocale(seg) && seg !== defaultLocale ? seg : defaultLocale;
}

/** Rozdělí pathname na locale + cs-root path (bez prefixu). */
export function stripLocale(pathname: string): { locale: Locale; path: string } {
  const seg = pathname.split('/')[1] ?? '';
  if (isLocale(seg) && seg !== defaultLocale) {
    const rest = pathname.slice(seg.length + 1) || '/';
    return { locale: seg, path: rest };
  }
  return { locale: defaultLocale, path: pathname };
}

/** Z cs-root path udělá lokalizovanou cestu. cs = beze změny. */
export function localizePath(locale: Locale, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (locale === defaultLocale) return clean;
  return `/${locale}${clean}`;
}

/** Per-locale launchnuté (přeložené → indexovatelné) prefixy. cs je default bez
 *  prefixu, gating se na něj neaplikuje. Zbytek dané /<locale> sekce zůstává
 *  noindex (servíruje cs tělo) dokud není lokalizován. */
export const LAUNCHED_PREFIXES: Record<Locale, string[]> = {
  cs: [],
  // '/' = SK homepage (HomeSk.astro — vlastní slovenský feed přes
  // article_translations + rozcestník). Byla hotová, ale negatovaná → noindex
  // a mimo sitemapu, takže 7k+ indexovaných /sk URL nemělo vstupní bod.
  // Všechny odkazy z HomeSk míří do launchnutých /sk sekcí (viz sk-launch.test.ts).
  // '/kontakt' (sk, uk, pl, de) — kontaktní formulář, druhá rychlá elektronická
  // cesta vedle e-mailu, kterou chce Impressum (§ 5 DDG / § 5 ECG, SDEU C-298/07).
  // Texty všech jazyků jsou v i18n/kontakt.ts; launch i sitemapa se drží
  // stejných jazyků jako /dsa-kontakt.
  sk: ['/', '/data', '/svet', '/slovnik', '/stroje', '/znacky', '/srovnani', '/novinky', '/kalkulacka', '/dotace', '/statistiky', '/puda', '/encyklopedie', '/plemena', '/vcelarstvi', '/jak-na-to', '/pruvodce', '/podminky-pouziti', '/zpracovani-osobnich-udaju', '/dsa-kontakt', '/kontakt', '/redakce', '/hledat', '/zebricky', '/plodiny', '/choroby', '/sezona', '/akcie', '/kviz'],
  // '/' = UK homepage (HomeUk.astro — vlastní ukrajinský rozcestník na
  // statistiku, trh s půdou, dotace a slovník). Stejný případ jako sk: byla
  // hotová, ale negatovaná → noindex a mimo sitemapu, takže 6 956 /uk URL
  // nemělo vstupní bod.
  uk: ['/', '/stroje', '/srovnani', '/znacky', '/encyklopedie', '/jak-na-to', '/slovnik', '/puda', '/statistiky', '/dotace', '/hledat', '/zebricky', '/plodiny', '/choroby', '/akcie', '/kviz',
    '/podminky-pouziti', '/zpracovani-osobnich-udaju', '/dsa-kontakt', '/kontakt', '/redakce',
    '/plemena', '/vcelarstvi',
    // 2026-08-31: /sezona — sezona.uk.ts. Měsíce se NEMĚNÍ (Praha 50°,
    // Kyjev 50,5° = tentýž pás), ale SKLADBA PLODIN ano: kukuřice a slunečnice
    // jsou hlavní exportní plodiny, ne doplňkové, a na jihu začíná sklizeň
    // o 2–3 týdny dřív. Text je ukrajinský obsah, ne překlad českého.
    '/sezona',
    // Fáze 3g: univerzální převodníky. Sada jednotek je bez jurisdikce, ALE
    // ukrajinský blok není překlad českého: „сотка" (= ар) je běžná jednotka
    // pro присадибні ділянки a historická jednotka je десятина (1,0925 ha),
    // ne české jitro. Tabulka to uvádí místo českých jednotek.
    // ‼️ Tyhle dvě URL vracely na produkci HTTP 500 (prázdný blok v mapě).
    '/kalkulacka/prevody-jednotek', '/kalkulacka/prevody-hmotnost',
    // Fáze 3h: /svet — profily zemí, mapa Evropy a srovnání. Data jsou Eurostat
    // a World Bank, tedy jazykově neutrální; překládají se jen labely (i18n/svet).
    // ‼️ Referenční zemí NENÍ Česko: uk se poměřuje s Ukrajinou (SVET_REFERENCE),
    // jinak by tabulka Ukrajinci hlásila odchylku od cizí země.
    '/svet',
    // Fáze 3i: /novinky — stejný princip jako de. Výpis drží jen REÁLNĚ
    // přeložené články (fetchTranslatedArticleIds), `dotace` a `legislativa`
    // navíc drží mimo HIDDEN_NEWS_CATEGORIES.uk.
    // ‼️ Odemknutí si vyžádalo migraci na produkční CMS databázi: CHECK
    // constraint `article_translations_locale_check` locale 'uk' nepouštěl
    // (povolené byly en/es/pt/sk/de/fr/it/pl). Zapsáno 2026-09-01.
    '/novinky'],
  // PL fáze 2: katalog (data-driven) + slovník + /puda + datová sekce
  // (/data hub + /statistiky). Data jsou česká (ČSÚ), servírovaná v PL jazyce
  // přes stat.*/data.hub./komodita. klíče. /dotace + /jak-na-to zůstávají cs
  // (PL má vlastní dotační systém / jiný how-to obsah) → pozdější fáze.
  // /encyklopedie LAUNCHNUTÉ: `encyklopediePl` overlay kolekce (42 md, plná parita
  // s cs/sk/uk) + pl klíče v ENC_COLLECTION/bcp47 ([slug].astro) + hub pl větev.
  // Kalkulačky: jen 2 UNIVERZÁLNÍ převodníky (plocha/hmotnost) — bez jurisdikce.
  // Finanční (leasing = čeští poskytovatelé, náklady/nafta = české ceny, CAP =
  // české sazby) + /kalkulacka hub zůstávají cs → potřebují PL data, ne překlad.
  // /vcelarstvi LAUNCHNUTÉ: `pl/` YAML overlay (6 včel + 10 vybavení + 7 medů), enum
  // hodnoty zůstávají kanonicky česky (CSS třídy + JSON-LD), překládá je *Label().
  // /doplaty-bezposrednie = PL-only landing (dopłaty bezpośrednie ARiMR), jurisdykčně
  // vázané, obsah přímo polsky (žádný cs ekvivalent → non-pl locale 404). Launchnuté
  // → index+self-canonical (noHreflang v Layoutu, žádné cross-locale alternates).
  // '/' = homepage indexable (má reálný PL feed přes article_translations).
  // '/novinky' = PL zpravodajský výpis (jen reálně přeložené články, žádný cs leak).
  // '/choroby' = atlas chorob polních plodin. Čistá agronomie, žádná jurisdikce
  // (patogeny nerespektují hranice) → pl overlay 11 entit, plná parita s cs.
  // '/sezona' = sezónní práce + kalendář setí a sklizně. ‼️ Měsíce se NEMĚNÍ —
  // na měsíční granularitě vycházejí pro ČR i PL stejně (Praha 50° / Varšava 52°),
  // ale stránka to pod ne-cs říká nahlas (sez.note), ať to nevypadá jako polsky
  // měřená data. Blok českých akcí se pod ne-cs skrývá celý.
  // Právní + redakční stránky: polské verze byly v kódu HOTOVÉ (isPl větve
  // v podminky-pouziti / zpracovani-osobnich-udaju / dsa-kontakt), jen nikdy
  // nelaunchnuté — takže /pl neměl polsky ani zásady zpracování údajů, ani
  // kontaktní bod podle DSA, ačkoliv sk je má. /redakce polskou větev nemělo
  // vůbec, doplněna (zdroje dat GUS/ARiMR, ne ČSÚ/MZe).
  // Provozovatel a sídlo zůstávají české — to je fakt, ne lokalizovatelný údaj.
  // '/kviz' = hub + kvíz historie značek. PL sada NENÍ překlad: 3 ze 16 otázek
  // byly vázané na české dotace (VCS chmel v Kč, BISS, LPIS/SZIF) a jsou
  // nahrazené polskými se skutečnými sazbami ARiMR. Zbylé dva kvízy
  // (jaký traktor / jaká včela) zůstávají cs — hub je pod pl nenabízí.
  // '/zebricky' = žebříčky odvozené z katalogu strojů (výkon, kategorie) —
  // žádná jurisdikce, jen strojní data. Na rozdíl od /pruvodce (Kč, SZIF) a
  // /prehled (české registrace), které pro pl NEjdou přeložit, jen nahradit.
  // '/plodiny' = jen ÚROVEŇ PLODINY (hub, pillar, faceta skupiny) — agronomie
  // (norma wysiewu, nawożenie, zmianowanie) je univerzální. DETAIL ODRŮDY
  // zůstává cs-only: je to úřední popis ÚKZÚZ k odrůdě registrované v ČR,
  // Polsko má vlastní registr (COBORU). Pillar proto pod ne-cs odrůdy nelinkuje
  // a sitemapa detaily do pl mirroru nepouští (isOdrudaDetailPath).
  pl: ['/', '/novinky', '/svet', '/stroje', '/znacky', '/srovnani', '/slovnik', '/puda', '/statistiky', '/data', '/kalkulacka/prevody-jednotek', '/kalkulacka/prevody-hmotnost', '/doplaty-bezposrednie', '/ekoschematy', '/encyklopedie', '/plemena', '/poradniki', '/vcelarstvi', '/choroby', '/plodiny', '/zebricky', '/kviz', '/podminky-pouziti', '/zpracovani-osobnich-udaju', '/dsa-kontakt', '/kontakt', '/redakce', '/sezona', '/hledat', '/akcie'],

  // DE fáze 1 (trh: Německo + Rakousko). Launchnuté jen NEjurisdikční sekce —
  // katalog techniky je pan-evropský (tytéž značky, tytéž modely, tytéž
  // technické údaje), takže se překládá 1:1. NElaunchnuto záměrně:
  //   /statistiky, /data, /puda  → česká data (ČSÚ, FARMY.CZ index)
  //   /dotace, /kalkulacka/*     → české sazby a čeští poskytovatelé
  //   /novinky, /akce, /farmy    → český obsah vázaný na ČR
  //   /jak-na-to, /pruvodce      → návody psané pro české podmínky
  // Pro DE/AT vzniká vlastní obsah (Direktzahlungen/GAP DE, ÖPUL AT, Destatis /
  // Statistik Austria) — ne překlad českého. /slovnik, /encyklopedie a /plemena
  // čekají na de overlay dat (slovnik.de.ts, encyklopedieDe, plemena-de).
  // /znacky taky ne: profily značek jsou české .md (kolekce `znacky`) a overlay
  // `znackyDe` zatím neexistuje → launch by indexoval německou hlavičku nad
  // českým tělem. Přidat spolu s overlayem.
  // Fáze 2: +/znacky — profily 22 značek mají německý overlay (znacky-de),
  // stejně jako srovnávací podsekce /znacky/srovnani (znackySrovnani.de).
  // '/' = kurátovaný německý rozcestník (HomeDe), ne český feed → indexovatelné.
  // '/direktzahlungen' + '/oeko-regelungen' = DE-only landingy s německými
  // sazbami GAP (obdoba pl /doplaty-bezposrednie a /ekoschematy). Jurisdikčně
  // vázané, žádný cs ekvivalent → non-de locale na nich dostane 404.
  // Fáze 3a: +/zebricky (žebříčky nad katalogem strojů — žádná jurisdikce;
  // ‼️ vyžaduje de blok v tier-lists.i18n.ts, jinak by se pod německým
  // chrome vypsaly ČESKÉ názvy žebříčků — přesně past HomeDe/HomeUk)
  // + právní a redakční stránky. Ty de větev NEMĚLY vůbec, takže /de
  // neměl německy ani zásady zpracování údajů, ani kontaktní bod podle DSA.
  // Provozovatel a sídlo zůstávají české — to je fakt, ne lokalizovatelný údaj;
  // dozorový úřad je proto ÚOOÚ, stránka ale odkazuje i na německé zemské
  // úřady a rakouskou DSB (čl. 77 odst. 1 GDPR).
  // /hledat: DOŘEŠENO 2026-09-01 (fáze 3g). Důvod odkladu byl platný — stránka
  // měla 18 řetězců natvrdo česky a prohledávala české `articles` i český bazar.
  // Teď se skupiny výsledků gatují podle toho, jestli je CÍLOVÁ sekce v dané
  // locale launchnutá (/de tak hledá v technice a plemenech, ne v novinkách),
  // ne-cs články se hledají v `article_translations` a bazar zůstává cs-only.
  // Fáze 3b: RAKOUSKO. Trh je DE+AT, ale dosud tu byla jen německá jurisdikce.
  // /oepul = agrárně-environmentální program (2. pilíř), /direktzahlungen-oesterreich
  // = 1. pilíř. ‼️ Rakousko NEvyhlašuje roční Einheitsbeträge jako německý
  // Bundesanzeiger — zdroje uvádějí „rund/etwa" pro celé období 2023–2027,
  // a stránky to musí říkat nahlas místo předstírané přesnosti.
  // ‼️ /oeko-regelungen, /oepul a /direktzahlungen-oesterreich byly 2026-10-14 stažené
  // (Rakousko prý nevyhlašuje Einheitsbeträge — vyhlašuje je AMA každý prosinec;
  // chybné sazby ÖPUL a ÖR). 2026-10-15 přepsané podle BAnz, GAPDZV, SRL ÖPUL 10/2026
  // a AMA a vrácené. Každá z nich bez záznamu tady vrací 404.
  de: ['/', '/stroje', '/srovnani', '/znacky', '/encyklopedie', '/direktzahlungen', '/oeko-regelungen',
    '/zebricky', '/podminky-pouziti', '/zpracovani-osobnich-udaju', '/dsa-kontakt', '/kontakt', '/redakce',
    '/oepul', '/direktzahlungen-oesterreich',
    // /impressum — DE-only Anbieterkennzeichnung (od návratu němčiny 2026-10-14).
    '/impressum',
    // Fáze 3c: /plemena — plemena-de overlay (78 plemen ve 4 druzích).
    // Pan-evropská data (rasy hranice nerespektují), enum užitkovosti zůstává
    // kanonicky česky a překládá ho getUzitkovostLabels.
    '/plemena',
    // /choroby — atlas chorob polních plodin. Čistá agronomie, žádná
    // jurisdikce (patogeny hranice nerespektují). ‼️ Registrace přípravků
    // ale jurisdikční JE: de overlay nese jen účinné látky (INN) a odkazuje
    // na BVL a BAES/AGES místo českého ÚKZÚZ.
    '/choroby',
    // /vcelarstvi — de YAML overlay (6 včel + 10 vybavení + 7 medů). Enum
    // hodnoty zůstávají kanonicky česky (CSS třídy + JSON-LD), překládá je
    // *Label(). ‼️ Ceny vybavení jsou v Kč z českého trhu — stránka to říká
    // nahlas přes slov.czkNote, a to nově i ve výpisu, nejen v detailu.
    '/vcelarstvi',
    // Fáze 3d: /slovnik — slovnik.de.ts, 306 hesel. ‼️ NENÍ to překlad:
    // jurisdikčně vázaná hesla jsou NAHRAZENA německým/rakouským ekvivalentem
    // (DZES→GLÖZ, jednotná žádost→Sammelantrag/MFA, ÚKZÚZ→BVL/BAES,
    // ČSCHM→D.I.B./Biene Österreich, robota→Frondienst/Robot, grunt→Bauerngut).
    // Přeložené je i FAQ (102 hesel) — teče do FAQPage JSON-LD, takže by jinak
    // Google dostal české otázky pod německou stránkou.
    '/slovnik',
    // Fáze 3e: /sezona — sezona.de.ts. ‼️ Měsíce setí a sklizně se NEMĚNÍ
    // (Praha 50°, Berlín 52°, Vídeň 48° = tentýž pás); stránka to říká nahlas
    // přes sez.note. Odkazy na práce míří jen do launchnutých DE sekcí, protože
    // /jak-na-to a /pruvodce pro de launchnuté nejsou.
    '/sezona',
    // /kviz — hub + kvíz historie značek. DE sada NENÍ překlad: 3 ze 16 otázek
    // byly vázané na české dotace (VCS chmel v Kč, BISS v Kč, LPIS pod SZIF)
    // a jsou nahrazené německými se sazbami z /de/direktzahlungen. Zbylé dva
    // kvízy (jaký traktor / jaká včela) zůstávají cs — hub je pod de nenabízí.
    '/kviz',
    // /akcie — kurzy akcií agro firem. Faktická data (ticker, burza, měna) jsou
    // jazykově neutrální, kurátorské texty má de overlay akcie-agro-de.ts
    // (16/16 tickerů). Žádná jurisdikce — jsou to světové firmy.
    // ‼️ 2026-10-15 staženo (kurzy z Yahoo Finance a fundamenty z Finnhubu —
    // podmínky obou zakazují komerční použití a redistribuci). 2026-10-16 kurzy
    // i fundamenty odstraněné ve všech jazycích, sekce nese jen vlastní profily
    // firem → vráceno.
    '/akcie',
    // /plodiny — de YAML overlay (18 plodin v src/data/plodiny/de/). Překládá se
    // JEN próza; slug, skupina, hero_*, seti_mesice/sklizen_mesice a wikipedia
    // zůstávají z cs, protože jsou to klíče (mapování, obrázky, kalendář).
    // ‼️ choroby[] drží stejné pořadí i délku jako cs — chipy se mapují na
    // entitu choroby přes cs index, jiná délka overlay tiše zahodí.
    // ‼️ DETAIL ODRŮDY zůstává cs-only: je to úřední popis ÚKZÚZ k odrůdě
    // registrované v ČR, Německo má vlastní registr (Bundessortenamt).
    // Řeší isOdrudaDetailPath — pillar pod ne-cs odrůdy nelinkuje a sitemapa
    // je do de mirroru nepouští.
    '/plodiny',
    // Fáze 3g: /hledat — noindex, ale je to vstupní bod z hlavičky. Skupiny
    // výsledků se gatují podle launchnutých sekcí (viz hledat.astro), takže
    // /de/hledat prohledává katalog techniky a plemena; novinky a bazar ne.
    '/hledat',
    // Univerzální převodníky. Sada jednotek v převodníku je PEVNÁ a historické
    // jednotky se nepřejmenovávají (jiný převodní poměr) — rakouské jitro ALE
    // Joch je, takže se tak jmenuje. Referenční tabulka navíc uvádí Joch,
    // bavorský Tagwerk a pruský Morgen; Doppelzentner místo „q".
    '/kalkulacka/prevody-jednotek', '/kalkulacka/prevody-hmotnost',
    // /svet — referenční zemí je Německo, ne Česko (SVET_REFERENCE), a mapa
    // zvýrazňuje DE. Historicky tu byl ternář `locale === 'sk' ? 'SK' : … : 'CZ'`,
    // takže by /de dostalo zvýrazněné Česko.
    // ‼️ 2026-10-15 staženo (hranice NUTS z GISCO — „will not be used for commercial
    // purposes“ — a mapa Evropy z historical-basemaps, GPL-3.0). 2026-10-17 všechny
    // geometrie přestavěné z Natural Earth (public domain; USA z U.S. Census Bureau
    // přes us-atlas) a doplněná atribuce Eurostatu a World Bank → vráceno.
    '/svet',
    // Fáze 3i: /novinky — výpis se omezuje na REÁLNĚ přeložené články
    // (fetchTranslatedArticleIds), takže žádný český článek do /de neprosákne.
    // ‼️ Feed je zatím úzký (5 strojních novinek: Fendt, Claas, New Holland,
    // Zetor) a je to záměr, ne nedodělek — zbytek fondu je reportáž o ČESKÉM
    // zemědělství („na českých polích", sazby SZIF), což se pro DE/AT nepřekládá,
    // ale píše znovu. Kategorie `dotace` a `legislativa` navíc drží
    // HIDDEN_NEWS_CATEGORIES.de mimo.
    '/novinky',
    // Fáze 3j: /jak-na-to — overlay kolekce `howtoDe`, 10 z 12 návodů.
    // ‼️ Dva jurisdikční NEpřeloženy záměrně: `registrace-vcelaru` (evidence
    // u ČMSCH podle českého veterinárního zákona) a
    // `jak-naplanovat-dotaci-na-techniku` (SZIF, kola PRV). Chybějící slug
    // pod /de vrací 404, ne český fallback. Ve zbylých návodech jsou české
    // reálie NAHRAZENÉ, ne přeložené: hlášení včelstev jde na Veterinäramt
    // a Tierseuchenkasse (DE) resp. do VIS (AT), ČSV → Imkerverein / D.I.B. /
    // Biene Österreich, metodika SVS → Bieneninstitute a AGES, prodej medu
    // podle Honigverordnung. Ceny v Kč vypuštěné — německé si nevymýšlím.
    '/jak-na-to'],
  // en: ‼️ ZÁMĚRNĚ PRÁZDNÉ do fáze F1. Prázdné pole = nic není launchnuté:
  // každá /en/* stránka je noindex a /en/ není v hreflang, sitemapě, přepínači
  // jazyků, navigaci ani patičce. Zveřejnění = naplnit pole (viz spec
  // docs/superpowers/specs/2026-12-18-agro-svet-en-locale-design.md).
  // Smí obsahovat jen sekce z ALLOWED_EN_SECTIONS v tests/i18n/en-launch.test.ts.
  en: [],
};

/** True, pokud cs-root cesta patří do launchnuté sekce daného locale.
 *
 *  Stažená mutace (RETIRED_LOCALES) není launchnutá NIKDE, ať má v
 *  LAUNCHED_PREFIXES cokoli — data se schválně nemažou, aby šel jazyk vrátit.
 *  Tahle jediná podmínka drží celý útlum: hreflang (Layout.astro), zrcadlení do
 *  sitemapy (lib/sitemap-mirror), nav + footer (i18n/nav) i skupiny /hledat se
 *  ptají právě sem. Samotné URL odbavuje 410 v middleware.ts. */
export function isLaunchedPath(locale: Locale, csRootPath: string): boolean {
  if (isRetiredLocale(locale)) return false;
  return (LAUNCHED_PREFIXES[locale] ?? []).some((p) => csRootPath === p || csRootPath.startsWith(`${p}/`));
}

/** Jazyky, jejichž stránky smějí odkazovat JEN do sekcí, které v nich existují.
 *  EN je první jazyk, který launchuje /znacky a /encyklopedie bez /stroje, /hledat,
 *  /bazar a právních stránek: localizeInternalHref() by u nich vrátil ČESKOU cestu,
 *  localizePath() tmavou noindex /en/ stránku. Starší jazyky (cs, sk, uk, pl, de)
 *  si ponechávají dosavadní chování, aby jejich HTML zůstalo beze změny. */
export const STRICT_LINK_LOCALES: readonly Locale[] = ['en'];

/** True, pokud smí stránka v `locale` vykreslit odkaz do sekce `csRootPath`
 *  (cs cesta, s lomítkem na konci nebo bez). Pro jazyky mimo STRICT_LINK_LOCALES
 *  je vždy true. */
export function canLinkToSection(locale: Locale, csRootPath: string): boolean {
  if (!STRICT_LINK_LOCALES.includes(locale)) return true;
  return isLaunchedPath(locale, csRootPath.replace(/\/+$/, '') || '/');
}

/** Cesty, které v dané mutaci fungují, ale nemají se indexovat: noindex, mimo
 *  sitemapu a bez hreflang alternate (Layout, lib/sitemap-mirror).
 *  2026-10-16 (rozhodnutí vlastníka): jednotlivá srovnání pod de. Obsahový audit
 *  (rizika/D-obsah.md kap. 4) našel u 99 % ze 3 826 stránek jen tabulku čísel bez
 *  jediné vlastní věty — riziko „scaled content abuse“ pro celou doménu. Hub
 *  /srovnani/ zůstává indexovaný. */
const NOINDEX_PATHS: Partial<Record<Locale, RegExp[]>> = {
  de: [/^\/srovnani\/[^/]+\/?$/],
  // EN F1: srovnání značek (hub + dvojice) odkazuje do /stroje, /srovnani a bazaru, které
  // v EN nejsou, a stovky dvojic by byly tenký obsah. Zveřejní se s F2.
  en: [/^\/znacky\/srovnani(\/.*)?$/],
};

export function isNoindexPath(locale: Locale, csRootPath: string): boolean {
  return (NOINDEX_PATHS[locale] ?? []).some((r) => r.test(csRootPath));
}

/** Sekce, do které která skupina výsledků vyhledávání odkazuje. `null` = skupina
 *  je cs-only. `bazar` takový je: inzeráty jsou české texty s cenami v Kč a
 *  českými lokalitami, takže pod ne-cs jde o únik jazyka, ne o překlad — a
 *  /bazar navíc není launchnuté v žádné locale. */
export const SEARCH_GROUP_SECTIONS: Record<string, string | null> = {
  novinky: '/novinky',
  stroje: '/stroje',
  plemena: '/plemena',
  bazar: null,
};

/** Skupiny, které /hledat v dané locale reálně prohledá. JEDINÝ zdroj pravdy —
 *  gatuje zároveň dotazy i výčet „co vyhledávání prohledává". Kdyby to byly dvě
 *  nezávislé podmínky, /de by slibovalo novinky, které nikdy neprohledá.
 *  Skupina projde jen tehdy, když je její cílová sekce v locale launchnutá;
 *  jinak by výsledek odkazoval na české URL (localizeInternalHref u
 *  nelaunchnuté sekce vrací cs cestu) a uživatel by z německého vyhledávání
 *  propadl do češtiny. */
export function searchGroupsFor(locale: Locale): string[] {
  return Object.entries(SEARCH_GROUP_SECTIONS)
    .filter(([, section]) =>
      section === null ? locale === defaultLocale : locale === defaultLocale || isLaunchedPath(locale, section),
    )
    .map(([id]) => id);
}

/** Zpětně kompatibilní SK alias (volá ho Layout/sitemap; ponecháno kvůli minimal-diff). */
export const SK_LAUNCHED_PREFIXES = LAUNCHED_PREFIXES.sk;
export function isSkLaunchedPath(csRootPath: string): boolean {
  return isLaunchedPath('sk', csRootPath);
}

/** Cesty uvnitř launchnutých sekcí, které ALE pod locale prefixem NEfungují:
 *  jsou `prerender = true`, takže je middleware rewrite nepokryje a /sk|/uk|/pl
 *  varianta 302-uje zpátky na cs.
 *
 *  Musí se držet na cs ve VŠECH třech místech, jinak vzniká tichý rozpad:
 *  odkaz (localizeInternalHref), přepínač jazyka (langSwitchHref) a sitemapa.
 *  `/data/prodeje-techniky` sem patří od 2026-08-21 — `/data` je launchnuté pro
 *  sk i pl, takže hub /pl/data/ na tu stránku linkoval přes /pl/ (302) a sk
 *  varianta se dokonce dostala do sitemapy. pl to obcházelo hackem přímo
 *  v sitemap.xml.ts; sk a uk ne.
 *  `/data/licence` sem patří od 2026-09-08 ze stejného důvodu: licenční text
 *  je psaný česky a překládat právní podmínky nechceme (viz pravidlo o cizí
 *  jurisdikci), ale `/data` je launchnuté pro sk i pl. */
export const PRERENDERED_ONLY_PATHS: string[] = ['/data/prodeje-techniky', '/data/licence'];

/** Kvízy, které NEJSOU lokalizované — cílí na české podmínky (servisní síť
 *  značek, český chov včel), takže by pod locale prefixem nešlo o překlad, ale
 *  o jiná data. Zůstávají prerendered cs-only; hub /kviz/ lokalizovaný je
 *  a vypisuje jen kvízy dostupné v dané locale (viz kviz/index.astro). */
const CS_ONLY_QUIZZES = ['jaky-traktor-potrebujete', 'jaka-vcela-pro-vas', 'poznas-znacku'];

/** Plodiny, které vědomě žijí JEN v češtině — zeleninový registr ÚKZÚZ (2026-09).
 *  Overlay do sk/pl/uk/de pro ně neexistuje, a protože `/plodiny` JE pro sk i uk
 *  launchnuté, musí je brána držet mimo: jinak by `applyPlodinaOverlay` spadl na cs
 *  a uprostřed přeložené sekce by seděla česká stránka, na kterou navíc míří sitemapa.
 *  ‼️ Až pro plodinu vznikne overlay ve VŠECH locale, smaž ji odsud — jinak zůstane
 *  skrytá i po přeložení. Hlídá to test `plodiny-zelenina`. */
export const CS_ONLY_PLODINY: readonly string[] = [
  'bob-zahradni', 'brokolice', 'celer', 'cesnek', 'cibule', 'fazol', 'kaderavek',
  'kapusta', 'kedluben', 'kvetak', 'lilek', 'meloun', 'mrkev', 'okurka', 'paprika',
  'pazitka', 'petrzel', 'por', 'rajce', 'redkev', 'redkvicka', 'repa-salatova',
  'salat', 'tykev', 'zeli', 'zeli-pekingske',
];

/** /plodiny/<cs-only plodina>/ i /plodiny/skupina/zelenina/ — pod cizím locale 404. */
function isCsOnlyPlodinaPath(csRootPath: string): boolean {
  const seg = csRootPath.split('/').filter(Boolean);
  if (seg[0] !== 'plodiny') return false;
  if (seg.length === 2 && CS_ONLY_PLODINY.includes(seg[1]!)) return true;
  return seg.length === 3 && seg[1] === 'skupina' && seg[2] === 'zelenina';
}

/** Detail odrůdy: /plodiny/<plodina>/<odruda>/ — tři segmenty, kde druhý není
 *  faceta `skupina`. Je to úřední popis ÚKZÚZ k odrůdě registrované v ČR, takže
 *  zůstává cs-only i tam, kde je /plodiny launchnuté. */
function isOdrudaDetailPath(csRootPath: string): boolean {
  const seg = csRootPath.split('/').filter(Boolean);
  return seg.length === 3 && seg[0] === 'plodiny' && seg[1] !== 'skupina';
}

/** True, pokud je cesta (nebo její podstrom) prerendered cs-only.
 *  Takové cesty se nelokalizují (pod prefixem 302 na cs) a nesmí se dostat ani
 *  do locale mirroru sitemapy — jinak sitemapa nabere tisíce redirectů. */
export function isPrerenderedOnlyPath(csRootPath: string): boolean {
  if (PRERENDERED_ONLY_PATHS.some((p) => csRootPath === p || csRootPath.startsWith(`${p}/`))) return true;
  if (isOdrudaDetailPath(csRootPath)) return true;
  if (isCsOnlyPlodinaPath(csRootPath)) return true;
  const quiz = csRootPath.split('/').filter(Boolean);
  return quiz[0] === 'kviz' && quiz.length > 1 && CS_ONLY_QUIZZES.includes(quiz[1]);
}

/** Lokalizuje interní href pro daný locale POUZE u launchnutých (reálně
 *  renderovaných) sekcí; jinak vrací cs href beze změny. Pro cs no-op.
 *  Sdílené: nav/footer + huby/listingy + auto-linker. */
export function localizeInternalHref(locale: Locale, href: string): string {
  if (locale === defaultLocale) return href;
  const root = href.replace(/\/+$/, '') || '/';
  if (root === '/') return localizePath(locale, href);
  if (isLaunchedPath(locale, root) && !isPrerenderedOnlyPath(root)) return localizePath(locale, href);
  return href;
}

/** Zpětně kompatibilní alias (volá ho Layout/nav/footer). */
export const navHref = localizeInternalHref;

/** Cílová cesta přepínače jazyka. Když cílový locale danou cs-cestu nemá
 *  (skrytá novinková kategorie, nelaunchnutá sekce nebo prerendered-pod-/sk
 *  cesta), spadne na lokalizovaný hub místo 404 — uživatel reálně přepne jazyk
 *  místo přistání na chybě. cs je kanonické → vrací cestu beze změny.
 *  `hiddenNewsCats` = skryté novinkové kategorie cílového locale.
 *  `available` = jazyky, ve kterých existuje obsah TÉTO stránky (locals.
 *  availableLocales). Chybí-li v nich cíl, míří přepínač na hub sekce — detail
 *  bez překladu vrací 404, ačkoli je sekce launchnutá. */
/** Sekce, které existují jen v jednom jazyce (jurisdikční landingy, PL poradniki).
 *  Stránka pod jiným locale vrací 404 a cs ekvivalent nemá — přepínač proto
 *  míří na homepage cílového jazyka. Dřív vedl z /pl/poradniki/… na /poradniki/…
 *  (404 pro cs) a takových odkazů Google našel přes 20. */
export const LOCALE_ONLY_SECTIONS: Readonly<Record<string, Locale>> = {
  poradniki: 'pl',
  'doplaty-bezposrednie': 'pl',
  ekoschematy: 'pl',
  direktzahlungen: 'de',
  'direktzahlungen-oesterreich': 'de',
  'oeko-regelungen': 'de',
  oepul: 'de',
  impressum: 'de',
};

export function langSwitchHref(
  target: Locale,
  path: string,
  hiddenNewsCats: string[],
  available?: readonly Locale[],
): string {
  const owner = LOCALE_ONLY_SECTIONS[path.split('/').filter(Boolean)[0] ?? ''];
  if (owner && owner !== target) return localizePath(target, '/');
  if (available && !available.includes(target)) {
    const section = path.split('/').filter(Boolean)[0];
    path = section ? `/${section}/` : '/';
  }
  if (target === defaultLocale) return localizePath(target, path);
  const catMatch = path.match(/^\/novinky\/kategorie\/([^/]+)\/?$/);
  if (catMatch && hiddenNewsCats.includes(catMatch[1])) return localizePath(target, '/novinky/');
  const root = path.replace(/\/+$/, '') || '/';
  if (root !== '/' && (!isLaunchedPath(target, root) || isPrerenderedOnlyPath(root))) {
    return localizePath(target, '/');
  }
  return localizePath(target, path);
}

/** Hreflang alternates pro daný pathname (přijímá i lokalizovaný). */
export function getAlternates(pathname: string): { hreflang: string; href: string }[] {
  const { path } = stripLocale(pathname);
  const list = locales.map((loc) => ({
    hreflang: loc as string,
    href: new URL(localizePath(loc, path), SITE_ORIGIN).toString(),
  }));
  list.push({ hreflang: 'x-default', href: new URL(localizePath(defaultLocale, path), SITE_ORIGIN).toString() });
  return list;
}

/** Překlad klíče s fallbackem locale → cs → klíč. */
export function t(locale: Locale, key: string): string {
  return ui[locale]?.[key] ?? ui[defaultLocale][key] ?? key;
}

export function useTranslations(locale: Locale) {
  return (key: string) => t(locale, key);
}

/** Lokalizovaný název kategorie novinek s fallbackem na surovou hodnotu.
 *  Reprodukuje původní `categoryLabels[category] ?? category`: pro známé
 *  kategorie vrátí překlad, pro neznámé surovou kategorii (ne klíč). */
export function localizedCategory(locale: Locale, category: string): string {
  const key = `nov.cat.${category}`;
  const val = t(locale, key);
  if (val !== key) return val;
  // Kategorie, které v DB nesou rovnou český NÁZEV (ne slug) — „Zemědělství",
  // „zemědělství" — klíč `nov.cat.*` nemají. Zkus mapu štítků, ať pod /pl a /sk
  // nezůstane česká kategorie; jinak vrať vstup beze změny.
  return localizedTag(locale, category);
}

/** Překlad s interpolací {token} → params[token]. Fallback locale→cs→klíč. */
export function tf(locale: Locale, key: string, params: Record<string, string | number>): string {
  const tmpl = ui[locale]?.[key] ?? ui[defaultLocale][key] ?? key;
  return tmpl.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}

/** Pluralizace.
 *  cs/sk: 1 / 2–4 / 5+. de: 1 / jinak plurál.
 *  uk (východoslovanská): one = n%10==1 & n%100!=11; few = n%10∈2..4 & n%100∉12..14;
 *  many = zbytek (0, 5–20, x5–x9, 11–14). Tři tvary se mapují na stejné `forms`
 *  (one = nominativ sg, few = tvar 2–4, many = genitiv pl). */
export function plural(
  locale: Locale,
  n: number,
  forms: { one: string; few: string; many: string },
): string {
  const abs = Math.abs(n);
  // de + en: germánská dvojtvarost — 1 = singulár, všechno ostatní (vč. 0) = plurál.
  // `few` se pro de/en nikdy nepoužije; ve slovnících je proto few === many.
  if (locale === 'de' || locale === 'en') return abs === 1 ? forms.one : forms.many;
  if (locale === 'uk' || locale === 'pl') {
    const mod10 = abs % 10;
    const mod100 = abs % 100;
    if (mod10 === 1 && mod100 !== 11) return forms.one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms.few;
    return forms.many;
  }
  if (abs === 1) return forms.one;
  if (abs >= 2 && abs <= 4) return forms.few;
  return forms.many;
}

/** BCP-47 tag pro Intl a JSON-LD `inLanguage`.
 *  ‼️ Ternáře `locale === 'sk' ? 'sk-SK' : … : 'cs-CZ'` roztroušené po stránkách
 *  na pl ZAPOMÍNALY — /pl/znacky/<slug>/ pak psalo „Treść ostatnio zweryfikowana:
 *  květen 2026" (český měsíc). Používej tohle, ne vlastní ternář. */
export const BCP47: Record<Locale, string> = {
  cs: 'cs-CZ', sk: 'sk-SK', pl: 'pl-PL', uk: 'uk-UA', de: 'de-DE', en: 'en-GB',
};
export function bcp47(locale: string): string {
  return BCP47[locale as Locale] ?? BCP47.cs;
}

/**
 * Detail, který v jazyce prefixu neexistuje → 302 na českou verzi; pod češtinou
 * 404 (není kam). Dřív se pod /sk|uk|pl servíroval celý český text s HTTP 200
 * a jen `noindex`. Čistá 404 by ale zahodila prokliky na URL, které Google už
 * zná (např. /sk/novinky/pestovani-lanyzu/ — 10 prokliků za 3 měsíce v GSC)
 * i odkazy zvenku. 302, ne 301: překlad může přibýt a trvalý redirect by
 * prohlížeče i CDN držely dál. Stejně to dělá middleware u cs-only sekcí.
 */
export function ceskaVerzeNebo404(astro: {
  locals: App.Locals;
  url: URL;
  redirect: (path: string, status?: 301 | 302 | 303 | 307 | 308) => Response;
  rewrite: (path: string) => Promise<Response>;
}): Response | Promise<Response> {
  const locale = astro.locals.locale ?? defaultLocale;
  if (locale === defaultLocale) return astro.rewrite('/404');
  const { path } = stripLocale(astro.locals.localizedPathname ?? astro.url.pathname);
  return astro.redirect(path + astro.url.search, 302);
}
