// src/i18n/nav.ts
import type { Locale } from './config';
import { t, isLaunchedPath, isPrerenderedOnlyPath } from './utils';

export type NavLink = { label: string; href: string };
export type NavItem = NavLink & { section: string; children?: NavLink[] };
export type FooterColumn = { section: string; heading: string; links: NavLink[] };

/** Sekce skryté v daném locale (jurisdikčně vázané / CZ-provozní). cs = nic. */
export const HIDDEN_SECTIONS: Record<Locale, string[]> = {
  // 'bazar' dočasně skryt i pro cs (2026-06-09): registrace přes e-mail je
  // rozbitá kvůli vyčerpanému rate limitu vestavěného Supabase SMTP. Skrývá
  // jen nav + footer odkaz; /bazar stránky zůstávají funkční (přihlášení přes
  // Google). Vrátit na [] po nasazení custom SMTP (Resend).
  // 'photo' (fotosoutěž) dočasně skryt i pro cs (2026-08-01): launch 1.–31.8.
  // odložen. Skrývá jen nav + footer odkaz; /fotosoutez stránky zůstávají
  // funkční. Vrátit 'photo' ze seznamu při spuštění soutěže.
  cs: ['bazar', 'photo'],
  // Fáze 2b A: `data` už sk neskrývá — /dotace a /kalkulacka/dotace-cap byly
  // odemčeny (SK obsah nasazen). Fáze 2b B: /statistiky taky odemčeno (SK obsah).
  // Fáze 2b C: /puda odemčeno → LOCKED_SECTION_PREFIXES je teď prázdné, takže
  // getNav už nic z `data` nefiltruje.
  // `svet` (profily zemí + srovnání) je teď podsekce `data` (cs-only). V sk/uk/pl
  // se /svet děti odfiltrují přes isLaunchedPath (není v LAUNCHED_PREFIXES), ne
  // přes HIDDEN_SECTIONS, protože `data` musí zůstat viditelná.
  sk: ['bazar', 'photo'],
  // UK 4d follow-up: `data` už uk neskrývá — /statistiky, /puda i /dotace jsou
  // launchnuté pro uk. getNav filtruje NElaunchnuté `data` děti (kalkulačky) přes
  // isLaunchedPath, takže header ukáže jen launchnuté (žádný cs-fallback dead-link).
  // UK homepage-hub follow-up: `tema` (/novinky/), `animals` (/plemena/) a `farms`
  // (/farmy/) skryté — nemají UA obsah, vedly by celé do češtiny. UA hlavička tak
  // ukazuje jen sekce s reálným UA obsahem: `tech` (katalog + slovník) a `data`
  // (statistiky/půda/dotace) — stejný princip jako homepage rozcestník.
  // 2026-08-31: `tema` a `animals` ODEMČENY. Byly skryté z doby, kdy uk mělo jen
  // katalog + data — jenže mezitím se launchnulo /plemena, /vcelarstvi, /plodiny,
  // /choroby i /jak-na-to, a ty všechny visí právě pod nimi. Menu je tak celé
  // zamykalo, i když stránky žily → 22 launchnutých sekcí a v hlavičce dvě.
  // Děti filtruje isLaunchedPath, takže se nelaunchnuté (/akce, /sezona, novinky)
  // neukážou samy od sebe. `tema` top-level href (/novinky/) launchnuté není →
  // getNav ho přesměruje na první viditelné dítě.
  uk: ['bazar', 'photo', 'farms'],
  // PL fáze 2: jako uk — jen sekce s reálným PL obsahem. `tech` (katalog +
  // slovník), `data` (statistiky + půda + /data hub) a `animals` (/plemena —
  // přeložený overlay plemena-pl, launchnuto 2026-08-01) zůstávají viditelné;
  // getNav odfiltruje NElaunchnuté data-děti (kalkulačky, dotace, /svet,
  // /historie) přes isLaunchedPath. novinky/farmy jsou české články → skryté.
  // 2026-08-31: `tema` ODEMČENA. Byla skrytá jako „české články", jenže pod ní
  // visí /plodiny, /sezona a /choroby — všechny tři mají pl overlay a jsou
  // launchnuté, takže je menu zamykalo. /novinky je pro pl taky launchnuté
  // (article_translations), takže top-level odkaz sedí a samostatná injektáž
  // „Nowości" níže se ruší jako duplicitní.
  pl: ['bazar', 'photo', 'farms'],
  // DE fáze 1: viditelná je jen `tech` (katalog techniky = jediný pan-evropský,
  // reálně přeložený obsah). `data` skrytá, protože VŠECHNY její děti jsou
  // česká jurisdikční data — bez skrytí by top-level „Daten" dead-linkovalo
  // na český /data/. `animals` skrytá do doby, než vznikne overlay plemena-de.
  // 2026-08-31: `animals` a `tema` ODEMČENY — stejná zaseknutá past jako u uk.
  // `animals` byla skrytá „do doby, než vznikne overlay plemena-de"; ten vznikl
  // ve fázi 3c (78 plemen) spolu s /vcelarstvi, jen se filtr nikdy nesundal.
  // `tema` odemčena kvůli /choroby (de overlay, fáze 3c); ostatní děti jsou
  // nelaunchnuté a odfiltruje je isLaunchedPath. `data` zůstává skrytá — všechny
  // její děti jsou česká jurisdikční data (ČSÚ, SZIF), bez de ekvivalentu.
  // `data` odemčena spolu s launchem /akcie — kurzy akcií agro firem jsou
  // světová data bez jurisdikce. Ostatní děti sekce (/statistiky, /puda,
  // /kalkulacka, /dotace, /svet, /historie) launchnuté nejsou a odfiltruje je
  // isLaunchedPath, takže „Daten" nabízí jen to, co reálně existuje; top-level
  // href se přesměruje na první viditelné dítě.
  // 2026-10-15 byla `data` skrytá (/akcie i /svet stažené kvůli licenci dat);
  // 2026-10-16 se /akcie vrátilo bez kurzů, takže „Daten“ má zase dítě;
  // 2026-10-17 se vrátil i /svet (geometrie z Natural Earth) — děti profily,
  // srovnání a mapa projdou přes isLaunchedPath samy.
  de: ['bazar', 'photo', 'farms'],
  // EN: F0 nic nelaunchuje, takže se skrývají VŠECHNY sekce (i `tech`): sekce bez
  // jediného launchnutého dítěte by v menu vedla na českou stránku. F1 odemkne
  // `tech` (značky, encyklopedie; děti filtruje isLaunchedPath), F3 `data`.
  // `tema`/`animals` nemají v EN plán; `bazar`/`photo`/`farms` jsou jen české.
  en: ['bazar', 'photo', 'farms', 'tema', 'animals', 'data', 'tech'],
};

/** Novinkové KATEGORIE skryté v non-cs locale: jurisdikčně uzamčené (české
 *  dotace/SZIF, česká legislativa). Vyřazují se z /sk i /uk novinek (nav,
 *  listing, kategorie, tag, related, sitemap). `trh` (ceny komodit) je
 *  přeshraničně relevantní → od 2026-06 odemčen pro sk i uk. cs = nic. */
export const HIDDEN_NEWS_CATEGORIES: Record<Locale, string[]> = {
  cs: [],
  sk: ['dotace', 'legislativa'],
  uk: ['dotace', 'legislativa'],
  pl: ['dotace', 'legislativa'],
  de: ['dotace', 'legislativa'],
  en: ['dotace', 'legislativa'],
};

/** cs-root prefixy CZ-jurisdikčních nástrojů/dat. Po Fázi 2b balíku C jsou
 *  VŠECHNY `data` nástroje odemčeny (A=dotace, B=statistiky, C=puda) → prázdné.
 *  Ponecháno pro budoucí použití + lock-guard v Layoutu. */
export const LOCKED_SECTION_PREFIXES: string[] = [];

/** True, pokud cs-root cesta patří do CZ-jurisdikčně uzamčené sekce. */
export function isLockedSectionPath(csRootPath: string): boolean {
  return LOCKED_SECTION_PREFIXES.some((p) => csRootPath === p || csRootPath.startsWith(`${p}/`));
}

/** True, pokud je novinková kategorie v daném locale skrytá (jurisdikčně uzamčená). */
export function isNewsCategoryHidden(locale: Locale, category: string | null | undefined): boolean {
  return !!category && HIDDEN_NEWS_CATEGORIES[locale].includes(category);
}

/** Locale, které v nav/footer ukazují VÝHRADNĚ launchnuté odkazy (žádný
 *  cs-fallback dead-link). sk zůstává mimo — historicky si cs-fallback děti
 *  ponechává a jeho výstup se nesmí změnit. */
const STRICT_LAUNCHED_NAV_LOCALES: readonly Locale[] = ['uk', 'pl', 'de', 'en'];

/** Strom s překladovými klíči (labelKey) + hrefs. Jediný zdroj pravdy o menu. */
const NAV: { section: string; labelKey: string; href: string; children?: { labelKey: string; href: string }[] }[] = [
  {
    section: 'tema', labelKey: 'nav.tema', href: '/novinky/',
    children: [
      { labelKey: 'nav.tema.akce', href: '/akce/' },
      { labelKey: 'nav.tema.plodiny', href: '/plodiny/' },
      { labelKey: 'nav.tema.sezona', href: '/sezona/' },
      { labelKey: 'nav.tema.choroby', href: '/choroby/' },
      { labelKey: 'nav.tema.all', href: '/novinky/' },
      { labelKey: 'nav.tema.tech', href: '/novinky/kategorie/technika/' },
      // Záměrně NEgated pro sk/uk: tohle je novinková KATEGORIE (tag), ne
      // jurisdikčně vázaný nástroj. Skrytá je top-level sekce `data` níže,
      // která obsahuje reálnou /dotace/ stránku (CZ dotační kalkulačky).
      { labelKey: 'nav.tema.dotace', href: '/novinky/kategorie/dotace/' },
      { labelKey: 'nav.tema.trh', href: '/novinky/kategorie/trh/' },
      { labelKey: 'nav.tema.legislativa', href: '/novinky/kategorie/legislativa/' },
      { labelKey: 'nav.tema.howto', href: '/jak-na-to/' },
      { labelKey: 'nav.tema.guide', href: '/pruvodce/' },
      { labelKey: 'nav.tema.market', href: '/prehled/' },
    ],
  },
  {
    section: 'animals', labelKey: 'nav.animals', href: '/plemena/',
    children: [
      { labelKey: 'nav.animals.all', href: '/plemena/' },
      { labelKey: 'nav.animals.cattle', href: '/plemena/hovezi/' },
      { labelKey: 'nav.animals.horses', href: '/plemena/kone/' },
      { labelKey: 'nav.animals.sheep', href: '/plemena/ovce/' },
      { labelKey: 'nav.animals.pigs', href: '/plemena/prasata/' },
      { labelKey: 'nav.animals.bees', href: '/vcelarstvi/' },
      { labelKey: 'nav.animals.snails', href: '/chov-hlemyzdu/' },
    ],
  },
  {
    section: 'tech', labelKey: 'nav.tech', href: '/stroje/',
    children: [
      { labelKey: 'nav.tech.all', href: '/stroje/' },
      { labelKey: 'nav.tech.tractors', href: '/stroje/traktory/' },
      { labelKey: 'nav.tech.combines', href: '/stroje/kombajny/' },
      { labelKey: 'nav.tech.machines', href: '/stroje/zemedelske-stroje/' },
      { labelKey: 'nav.tech.brands', href: '/znacky/' },
      { labelKey: 'nav.tech.compare', href: '/srovnani/' },
      { labelKey: 'nav.tech.toplists', href: '/zebricky/' },
      { labelKey: 'nav.tech.glossary', href: '/slovnik/' },
      { labelKey: 'nav.tech.quizzes', href: '/kviz/' },
      { labelKey: 'nav.tech.dealers', href: '/prodejci/' },
    ],
  },
  {
    section: 'data', labelKey: 'nav.data', href: '/data/',
    children: [
      { labelKey: 'nav.data.markets', href: '/statistiky/' },
      { labelKey: 'nav.data.sales', href: '/data/prodeje-techniky/' },
      { labelKey: 'nav.data.stocks', href: '/akcie/' },
      { labelKey: 'nav.data.historie', href: '/historie/' },
      { labelKey: 'nav.data.soil', href: '/puda/' },
      { labelKey: 'nav.data.calculators', href: '/kalkulacka/' },
      { labelKey: 'nav.data.capCalc', href: '/kalkulacka/dotace-cap/' },
      { labelKey: 'nav.data.subsidies', href: '/dotace/' },
      // `svet` (profily zemí + srovnání) přesunut pod Data jako podsekce
      // (2026-06-21). Sekce zůstává cs-only → v sk/uk/pl tyto děti vyfiltruje
      // launched-filtr / HIDDEN_SECTIONS níže nehraje roli, protože `data` je
      // viditelná; proto explicitní gating /svet u non-cs řeší isLaunchedPath.
      { labelKey: 'nav.svet.profiles', href: '/svet/' },
      { labelKey: 'nav.svet.compare', href: '/svet/srovnani/' },
      { labelKey: 'nav.svet.map', href: '/svet/mapa/' },
    ],
  },
  { section: 'farms', labelKey: 'nav.farms', href: '/farmy/' },
  { section: 'bazar', labelKey: 'nav.bazar', href: '/bazar/' },
  { section: 'photo', labelKey: 'nav.photo', href: '/fotosoutez/' },
];

/** Přeložený + locale-filtrovaný navigační strom. */
export function getNav(locale: Locale): NavItem[] {
  const hidden = HIDDEN_SECTIONS[locale];
  const hiddenCats = HIDDEN_NEWS_CATEGORIES[locale];
  const hiddenCatHrefs = hiddenCats.map((c) => `/novinky/kategorie/${c}/`);
  // Non-cs locale: z viditelných sekcí vyfiltruj stále uzamčené CZ-nástroje
  // (/puda) a přesměruj header dead-linkující na locked cestu.
  // cs musí zůstat byte-identické → filtr neaplikujeme (i když isLockedSectionPath
  // je locale-agnostické, cs si všech 5 dětí + header /statistiky/ ponechává).
  const filterLocked = locale !== 'cs';
  const norm = (href: string) => href.replace(/\/+$/, '') || '/';
  const items = NAV
    .filter((item) => !hidden.includes(item.section))
    .map((item) => {
      const out: NavItem = { section: item.section, label: t(locale, item.labelKey), href: item.href };
      if (item.children) {
        // Skryj jurisdikčně uzamčené novinkové kategorie (locale-specific; pro cs
        // prázdné → beze změny).
        out.children = item.children
          .filter((c) => !hiddenCatHrefs.includes(c.href))
          .filter((c) => !filterLocked || !isLockedSectionPath(norm(c.href)))
          // Data sekce (jurisdikční huby) u non-cs: ukaž jen launchnuté děti, ať
          // header nedead-linkuje na cs-fallback. cs = beze změny.
          .filter((c) => !(filterLocked && item.section === 'data') || isLaunchedPath(locale, norm(c.href)))
          // …a stejně tak děti, které sice launchnuté jsou, ale jsou prerendered
          // cs-only (/data/prodeje-techniky) → pod locale prefixem 302. Bez toho
          // header nabízí českou stránku v polském/slovenském menu.
          .filter((c) => !filterLocked || !isPrerenderedOnlyPath(norm(c.href)))
          // uk+pl+de: stejný launched-filtr na VŠECHNY viditelné sekce (tj. `tech`), ať
          // dropdown nedead-linkuje na cs (žebříčky/kvíz/prodejci nejsou launchnuté).
          // Scope-nuté přes STRICT_LAUNCHED_NAV_LOCALES → sk nav beze změny.
          .filter((c) => !STRICT_LAUNCHED_NAV_LOCALES.includes(locale) || isLaunchedPath(locale, norm(c.href)))
          .map((c) => ({ label: t(locale, c.labelKey), href: c.href }));
        // Pokud vlastní top-level href sekce ukazuje na locked cestu NEBO není pro daný
        // locale launchnutá (a filtrujeme), přesměruj na první viditelné (launchnuté) dítě
        // — jinak by header dead-linkoval na cs (např. pl „Dane"→/data/ není pl-launched,
        // ale dítě /puda/ ano). cs beze změny (filterLocked=false).
        if (filterLocked && out.children.length &&
            (isLockedSectionPath(norm(item.href)) || !isLaunchedPath(locale, norm(item.href)))) {
          out.href = out.children[0].href;
        }
      }
      return out;
    });
  // /poradniki je PL-only sekce (žádný cs ekvivalent) → do sdíleného cs-stromu
  // nepatří (leakla by do cs/sk nav → 404). Injektuj jen pro pl, jako první
  // (obsahový rozcestník, obdoba cs „Téma"). navHref přidá /pl prefix.
  if (locale === 'pl') {
    items.unshift({ section: 'poradniki', label: 'Poradniki', href: '/poradniki/' });
    // PL-only jurisdikční landingy + sekce, na které sdílený cs strom nemá
    // položku. Bez toho byly osiřelé: /doplaty-bezposrednie a /ekoschematy jsou
    // vlajkové polské stránky (sazby ARiMR) a nevedl na ně žádný odkaz,
    // /encyklopedie a univerzální převodníky taktéž. Injektuje se JEN pro pl,
    // takže sdílený strom (a tím cs/sk/uk/de nav) zůstává nedotčený.
    items.unshift({
      section: 'doplaty', label: 'Dopłaty', href: '/doplaty-bezposrednie/',
      children: [
        { label: 'Dopłaty bezpośrednie', href: '/doplaty-bezposrednie/' },
        { label: 'Ekoschematy', href: '/ekoschematy/' },
        { label: 'Encyklopedia maszyn', href: '/encyklopedie/' },
        { label: 'Przelicznik powierzchni', href: '/kalkulacka/prevody-jednotek/' },
        { label: 'Przelicznik masy', href: '/kalkulacka/prevody-hmotnost/' },
      ],
    });
  }
  return items;
}

const FOOTER: { section: string; headingKey: string; links: { labelKey: string; href: string }[] }[] = [
  {
    section: 'content', headingKey: 'footer.content',
    links: [
      { labelKey: 'footer.news', href: '/novinky/' },
      { labelKey: 'footer.events', href: '/akce/' },
      { labelKey: 'footer.techCatalog', href: '/stroje/' },
      { labelKey: 'footer.breeds', href: '/plemena/' },
      { labelKey: 'footer.soil', href: '/puda/' },
      { labelKey: 'footer.dataStats', href: '/data/' },
    ],
  },
  {
    section: 'bazar', headingKey: 'footer.bazar',
    links: [
      { labelKey: 'footer.allAds', href: '/bazar/' },
      { labelKey: 'footer.addAd', href: '/bazar/novy/' },
      { labelKey: 'footer.login', href: '/bazar/prihlaseni/' },
      { labelKey: 'footer.registration', href: '/bazar/registrace/' },
      { labelKey: 'footer.bazarRules', href: '/bazar/pravidla/' },
    ],
  },
  {
    section: 'photo', headingKey: 'footer.photo',
    links: [
      { labelKey: 'footer.photoCurrent', href: '/fotosoutez/' },
      { labelKey: 'footer.photoArchive', href: '/fotosoutez/archiv/' },
      { labelKey: 'footer.photoRules', href: '/fotosoutez/pravidla/' },
      { labelKey: 'footer.photoGdpr', href: '/fotosoutez/gdpr/' },
    ],
  },
];

/** Přeložené + locale-filtrované footer sloupce. */
export function getFooterColumns(locale: Locale): FooterColumn[] {
  const hidden = HIDDEN_SECTIONS[locale];
  // Non-cs locale skryje odkazy na stále uzamčené CZ-jurisdikční nástroje
  // (/puda) i v ostatních footer sloupcích. Odděleno od `data` hidden flagu
  // (Fáze 2b A/B `data` sk neskrývá, /statistiky odemčeno). cs = false → beze změny.
  const hideLocked = locale !== 'cs';
  // uk+pl+de: footer odkazy jen na launchnuté sekce (zahodí /novinky/, /plemena/
  // ve sloupci Obsah — vedly by do češtiny). sk footer beze změny.
  const filterLaunchedFooter = STRICT_LAUNCHED_NAV_LOCALES.includes(locale);
  const norm = (href: string) => href.replace(/\/+$/, '') || '/';
  return FOOTER
    .filter((col) => !hidden.includes(col.section))
    .map((col) => ({
      section: col.section,
      heading: t(locale, col.headingKey),
      links: col.links
        .filter((l) => !(hideLocked && isLockedSectionPath(norm(l.href))))
        .filter((l) => !filterLaunchedFooter || isLaunchedPath(locale, norm(l.href)))
        .map((l) => ({ label: t(locale, l.labelKey), href: l.href })),
    }))
    // Strict jazyky (EN ve F1 nemá v patičce žádnou launchnutou sekci): sloupec bez odkazů by byl
    // osamělý nadpis → zahodit. Ostatní jazyky mají vždy aspoň jeden odkaz → HTML beze změny.
    .filter((col) => !filterLaunchedFooter || col.links.length > 0);
}
