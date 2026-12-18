// Text rozhraní pro EN (britská angličtina). F0 = „tmavě“: jazyk je zapojený, ale
// nic není launchnuté (LAUNCHED_PREFIXES.en = []), takže se z těchto textů zatím
// nic veřejně nezobrazuje. Zdroj významu je cs.ts, vzor tvaru de.ts.
// Pokrývá jen chrome (značka, hlavička, patička, cookie lišta, hledání, RSS, štítky
// novinek) a popisek modelu; ostatní klíče se doplňují s fázemi F1–F3 a do té doby
// padají na cs (t() → cs). Hlídá to tests/i18n/en-launch.test.ts.
// Pravidla: žádná čeština ani němčina (kromě názvu značky), {tokeny} a HTML beze změny.
// Skryté sekce (bazar, fotosoutěž, dotace, legislativa) EN texty nesmí slibovat.
const en: Record<string, string> = {
  // — jazyky (kódy, ne názvy; stejné ve všech jazycích) —
  'lang.switch': 'Language',
  'lang.cs': 'CZ',
  'lang.sk': 'SK',
  'lang.uk': 'UA',
  'lang.pl': 'PL',
  'lang.de': 'DE',
  'lang.en': 'EN',

  // — značka / přístupnost —
  'brand.name': 'agro-svět.cz',
  'a11y.skipToContent': 'Skip to content',
  'a11y.breadcrumb': 'Breadcrumb',
  'a11y.lb.gallery': 'Photo gallery',
  'a11y.lb.close': 'Close (Esc)',
  'a11y.lb.prev': 'Previous',
  'a11y.lb.next': 'Next',

  // — RSS feed —
  'rss.title': 'agro-svět.cz — news',
  // Jen to, co EN feed opravdu nese: dotace a legislativa jsou pro en skryté kategorie.
  'rss.desc': 'Latest news from the agricultural sector — machinery, market, brands.',
  'rss.linkTitle': 'agro-svět.cz — news (RSS)',

  // — navigace: Technika —
  'nav.tech': 'Machinery',
  'nav.tech.all': 'All machinery',
  'nav.tech.tractors': 'Tractors',
  'nav.tech.combines': 'Combine harvesters',
  'nav.tech.machines': 'Machines',
  'nav.tech.brands': 'Brands',
  'nav.tech.compare': 'Model comparison',
  'nav.tech.toplists': 'Top-N rankings',
  'nav.tech.glossary': 'Glossary',
  'nav.tech.quizzes': 'Quizzes',
  'nav.tech.dealers': 'Where to buy',

  // — hlavička —
  'header.search': 'Search',
  'header.searchPlaceholder': 'Search…',
  'header.account': 'Account',
  'header.myAds': 'My listings',
  'header.newAd': '+ New listing',
  'header.profile': 'Profile',
  'header.logout': 'Log out',
  'header.login': 'Log in',
  'header.menu': 'Menu',
  'header.mainMenu': 'Main menu',
  'header.expand': 'Expand',

  // — patička —
  // Bez bazaru a fotosoutěže: pro en jsou skryté (HIDDEN_SECTIONS.en), stejně jako ve vzoru de.
  'footer.tagline': 'Agricultural machinery, news and an encyclopaedia — everything for Czech farmers.',
  'footer.rights': 'All rights reserved',
  'footer.content': 'Content',
  'footer.news': 'News',
  'footer.events': 'Events calendar',
  'footer.techCatalog': 'Machinery catalogue',
  'footer.breeds': 'Livestock breeds',
  'footer.soil': 'Agricultural land',
  'footer.dataStats': 'Data and statistics',
  'footer.bazar': 'Marketplace',
  'footer.allAds': 'All listings',
  'footer.addAd': 'Post a listing',
  'footer.login': 'Log in',
  'footer.registration': 'Registration',
  'footer.bazarRules': 'Marketplace rules',
  'footer.photo': 'Photo contest',
  'footer.photoCurrent': 'Current round',
  'footer.photoArchive': 'Archive',
  'footer.photoRules': 'Rules',
  'footer.photoGdpr': 'Personal data protection',
  'footer.operatedBy': 'Operated by',
  'footer.logoHome': 'agro-svět.cz home',
  'footer.search': 'Search',
  'footer.editorial': 'Editorial team',
  'footer.terms': 'Terms of use',
  'footer.privacy': 'Personal data protection',
  'footer.gdpr': 'GDPR',
  'footer.dsa': 'DSA',
  'footer.dataLicense': 'Data licence',
  'footer.contact': 'Contact',

  // — cookie lišta (věcně totéž jako cs, žádné nové sliby) —
  'cc.text': 'Essential cookies are needed for the website to&nbsp;operate. With your consent, we add visitor measurement, which shows us what is worth writing about.',
  'cc.more': 'More information',
  'cc.essentials': 'Essential only',
  'cc.acceptAll': 'Accept all',
  'cc.settings': 'Cookie settings',
  'cc.title': 'Cookies',
  'cc.necessary': 'Essential',
  'cc.necessaryDesc': 'They hold the website together — sign-in, voting in polls and remembering this choice. The website does not work without them, so they cannot be switched off.',
  'cc.analytics': 'Analytics',
  'cc.analyticsDesc': 'Google Analytics and Microsoft Clarity — visitor statistics, heatmaps and recordings of visits, which show us which pages nobody reads to the end. Google Analytics stores cookies for up to 2 years; Google and Microsoft may transfer data to the USA.',
  'cc.always': 'always on',
  'cc.back': 'Back',
  'cc.save': 'Save choice',

  // — novinky: téma a kategorie (štítek novinek: search.g.novinky musí být shodný s nov.cat.novinky) —
  'nov.tema.desc': 'Articles on the topic “{tag}” on agro-svět.cz — {count} {unit}{cats}.',
  'nov.tema.descCats': ' from the categories {cats}',
  'nov.tema.empty': 'There are no articles on the topic “{tag}” yet.',
  'nov.tema.count': '{count} {unit} on the topic {tag}.',
  'nov.cat.technika': 'Machinery',
  'nov.cat.dotace': 'Subsidies',
  'nov.cat.trh': 'Market',
  'nov.cat.legislativa': 'Legislation',
  'nov.cat.znacky': 'Brands',
  'nov.cat.novinky': 'News',
  'nov.cat.allInTitle': 'All articles in the category {label}',

  // — vyhledávání —
  'search.h1': 'Search',
  'search.label': 'Search',
  'search.titleQuery': 'Searching for: “{q}”',
  'search.resultsFor': 'Results: “{q}”',
  // Bazar se v EN neprohledává (searchGroupsFor), proto ho metaDesc ani placeholder neslibují.
  'search.metaDesc': 'Search the news and the machinery and livestock breed catalogues on agro-svět.cz.',
  'search.placeholder': 'Enter a search term — brand, model, breed…',
  'search.minChars': 'Enter at least 2 characters.',
  // Bez množného čísla („1 results“): {n} a {s} stojí za dvojtečkou.
  'search.found': 'Total results: {n}. Sections with matches: {s}.',
  'search.empty': 'Nothing found for “{q}”.',
  'search.emptyHint': 'Try another term or a more general one.',
  'search.g.novinky': 'News',
  'search.g.stroje': 'Machinery',
  'search.g.plemena': 'Animals',
  'search.g.bazar': 'Agro marketplace',
  'search.more.novinky': 'All articles',
  'search.more.stroje': 'All {n} models',
  'search.more.plemena': 'All {n} breeds',
  'search.more.bazar': 'All listings',
  'search.scopeIntro': 'The search covers:',
  'search.scope.novinky': 'title and teaser',
  'search.scope.stroje': 'brand, model and series',
  'search.scope.plemena': 'name, origin and alternative names',
  'search.scope.bazar': 'title and description',

  // — detail modelu: titulek a popisek (lib/seo-titles.ts) —
  // ‼️ NESLIBOVAT CENY v popisku (descFallback): bazar je skrytý, viz tests/i18n/ui.test.ts.
  // Spec-led začátek ({power} + {years}) zůstává.
  'cat.s.d.singular.traktory': 'tractor',
  'cat.s.d.singular.kombajny': 'combine harvester',
  'cat.s.d.seoTitle': '{name} — specifications',
  'cat.s.d.seoTitlePrice': '{name} — specifications and price',
  'cat.s.d.seoPower': '{power} hp',
  'cat.s.d.seoSince': 'from {year}',
  'cat.s.d.descFallback': '{title} — {singular}, power {power} hp{kw}, produced {years}{extra}.',
  'cat.s.d.descKw': ' ({kw} kW)',
  'cat.s.d.descEngine': 'engine {engine}',
  'cat.s.d.descWeight': 'weight {kg} kg',
  'cat.s.d.descOfferTable': 'full table of technical specifications',
  'cat.s.d.descOfferFaults': 'common faults',
  'cat.s.d.descOfferUsedPrice': 'typical used price',
  'cat.s.d.descAnd': ' and ',
  'cat.s.d.altPhoto': '{model} — {category}',
};

export default en;
