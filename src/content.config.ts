import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Pozn.: legacy kolekce `novinky` (src/content/novinky/*.md) byla odstraněna —
// živé novinky se čtou ze Supabase tabulky `articles` (viz src/pages/novinky/*).
// Markdown soubory byly duplikáty už publikovaných článků a nic je nekonzumovalo.

const encyklopedieSchema = () =>
  z.object({
    name: z.string(),
    slug: z.string(),
    znacka: z.string(),
    kategorie: z.enum(['traktor', 'kombajn', 'stroj', 'puda-technika']),
    // Display strings (UI), kept for backwards compatibility.
    vykon: z.string(),
    hmotnost: z.string(),
    rok_uvedeni: z.number(),
    popis: z.string(),
    // Ruční <title> (bez brandu, max. 60 znaků) — jen když stránka nabízí víc,
    // než říká šablona „{name} — technické údaje, výkon {power} k" (např. cenu
    // a spotřebu). Slibovat smí jen sekce, které v textu opravdu jsou.
    titulek: z.string().max(60).optional(),
    heroImage: z.string().optional(),
    // Atribuce hero fotky. POVINNÁ u CC snímků (Wikimedia) — bez ní se licence porušuje.
    heroCredit: z.object({
      author: z.string(),
      license: z.string(),
      sourceUrl: z.string().optional(),
    }).optional(),
    // Galerie modelu. Zdroj musí být legální (Wikimedia CC / vlastní / se svolením)
    // a autor + licence se renderují u každého snímku.
    galerie: z.array(z.object({
      src: z.string(),
      alt: z.string(),
      author: z.string().optional(),
      license: z.string().optional(),
      sourceUrl: z.string().optional(),
    })).optional(),
    // Plná tabulka technických údajů. Popisky nesou přímo lokalizované soubory,
    // takže nepotřebuje registr klíčů v i18n. `mereno: true` odliší nezávisle
    // NAMĚŘENOU hodnotu od údaje výrobce — to je to, co nikdo jiný neuvádí.
    technickeUdaje: z.object({
      zdroj: z.string().optional(),
      zdrojUrl: z.string().optional(),
      zdrojMereni: z.string().optional(),
      zdrojMereniUrl: z.string().optional(),
      skupiny: z.array(z.object({
        nazev: z.string(),
        polozky: z.array(z.object({
          k: z.string(),
          v: z.string(),
          mereno: z.boolean().optional(),
        })),
      })),
    }).optional(),
    // Interaktivní 3D model (glTF/GLB) — renderuje se přes <model-viewer>.
    model3d: z.object({
      src: z.string(),
      poster: z.string().optional(),
      autor: z.string().optional(),
      licence: z.string().optional(),
      zdrojUrl: z.string().optional(),
      popis: z.string().optional(),
    }).optional(),
    highlights: z.array(z.string()),
    // Structured numeric fields — feed Vehicle JSON-LD when present.
    powerHp: z.number().optional(),
    powerKw: z.number().optional(),
    weightKg: z.number().optional(),
    yearTo: z.number().optional(),
    engine: z.string().optional(),
    transmission: z.string().optional(),
    seriesName: z.string().optional(),
    // FAQ — generates FAQPage JSON-LD + on-page Q&A section.
    faq: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
    // Editorial trust signals.
    lastVerified: z.date().optional(),
    // Odkaz na zdroj technických údajů. Jen https a konkrétní stránka modelu/řady
    // (ne homepage, ne odhadnutá URL) — hlídá tests/lib/zdroje-url.test.ts.
    sourceUrl: z.string().url().startsWith('https://').optional(),
    // Když zdroj NENÍ oficiální stránka výrobce (TractorData, archiv), jméno zdroje.
    // Bez něj trust bar tvrdí „oficiální specifikace výrobce“.
    sourceName: z.string().optional(),
    // Volitelný YouTube embed — feeduje VideoObject JSON-LD + lazy facade na detailu.
    youtubeId: z.string().optional(),
    youtubeTitle: z.string().optional(),
    // Volitelná redakční recenze — feeduje Review JSON-LD + on-page verdict card.
    // Plnit jen u modelů, které redakce skutečně posoudila. Mimo CMS prozatím
    // ručně z odborné rešerše, ne user-generated.
    recenze: z.object({
      hodnoceni: z.number().min(1).max(5),
      verdikt: z.string(),
      plusy: z.array(z.string()).optional(),
      minusy: z.array(z.string()).optional(),
      datum: z.date().optional(),
    }).optional(),
  });

const encyklopedie = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/encyklopedie' }),
  schema: encyklopedieSchema(),
});

// SK-localizovaná overlay kolekce encyklopedie (slug = REUSE cs slug). Držené
// zvlášť, aby cs-facing getCollection('encyklopedie') zůstalo nedotčené.
const encyklopedieSk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/encyklopedie-sk' }),
  schema: encyklopedieSchema(),
});

// UK-localizovaná overlay kolekce encyklopedie (slug = REUSE cs slug).
const encyklopedieUk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/encyklopedie-uk' }),
  schema: encyklopedieSchema(),
});

// PL-localizovaná overlay kolekce encyklopedie (slug = REUSE cs slug).
const encyklopediePl = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/encyklopedie-pl' }),
  schema: encyklopedieSchema(),
});

// DE-localized encyclopedia entries (overlay collection). Trh Německo + Rakousko.
const encyklopedieDe = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/encyklopedie-de' }),
  schema: encyklopedieSchema(),
});

// EN-localized encyclopedia entries (overlay collection). Trh: zahraniční kupci techniky.
const encyklopedieEn = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/encyklopedie-en' }),
  schema: encyklopedieSchema(),
});

const znackySchema = () =>
  z.object({
    name: z.string(),
    slug: z.string(),
    logo: z.string().optional(),
    zeme: z.string(),
    zalozena: z.number(),
    popis: z.string(),
    website: z.string().optional(),
    kategorie: z.array(z.string()),
    /** Wikipedia article URL (cs preferred). Used in JSON-LD sameAs. */
    wikipedia: z.string().optional(),
    /** Wikidata entity URL (Qxxxxx). Knowledge graph anchor. */
    wikidata: z.string().optional(),
    /** Datum poslední redakční revize obsahu (E-E-A-T signál). */
    aktualizovano: z.date().optional(),
    /** Zakladatel — feeduje schema.org Organization.founder (Person). */
    founder: z.object({
      name: z.string(),
      birth: z.string().optional(),
      death: z.string().optional(),
      note: z.string().optional(),
    }).optional(),
    /** Vizuální časová osa značky (rok + událost). Render jako vertical timeline. */
    timeline: z.array(z.object({
      year: z.number(),
      label: z.string(),
      detail: z.string().optional(),
    })).optional(),
    /** Snapshot stat-karty (aktuální klíčové ukazatele). */
    snapshot: z.array(z.object({
      label: z.string(),
      value: z.string(),
    })).optional(),
    /** Finanční ukazatele po fiskálních letech — render jako tabulka. */
    financials: z.array(z.object({
      year: z.number(),
      revenue: z.string().optional(),
      netIncome: z.string().optional(),
      note: z.string().optional(),
    })).optional(),
    /** Citované zdroje (jako reference na Wikipedii). */
    sources: z.array(z.object({
      title: z.string(),
      url: z.string(),
    })).optional(),
  });

const znacky = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/znacky' }),
  schema: znackySchema(),
});

// SK-localized brand profiles (overlay collection — kept separate so cs-facing
// getCollection('znacky') listings/sitemap/llms stay untouched).
const znackySk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/znacky-sk' }),
  schema: znackySchema(),
});

// UK-localized brand profiles (overlay collection).
const znackyUk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/znacky-uk' }),
  schema: znackySchema(),
});

// PL-localized brand profiles (overlay collection).
const znackyPl = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/znacky-pl' }),
  schema: znackySchema(),
});

// DE-localized brand profiles (overlay collection). Trh Německo + Rakousko.
const znackyDe = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/znacky-de' }),
  schema: znackySchema(),
});

// EN-localized brand profiles (overlay collection).
const znackyEn = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/znacky-en' }),
  schema: znackySchema(),
});

const pudaSchema = () =>
  z.object({
    title: z.string(),
    popis: z.string(),
  });

const puda = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/puda' }),
  schema: pudaSchema(),
});

// SK-localized článková kolekce o pôde (overlay). Držené zvlášť, aby cs-facing
// getCollection('puda') zůstalo nedotčené. Slug = REUSE cs slug.
const pudaSk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/puda-sk' }),
  schema: pudaSchema(),
});

// UK-localized článková kolekce o pôde (overlay). Slug = REUSE cs slug.
// Chybějící uk slug pod /uk = 404 (žádný cs leak).
const pudaUk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/puda-uk' }),
  schema: pudaSchema(),
});

// PL-localized článková kolekce o pôde (overlay). Slug = REUSE cs slug.
// Chybějící pl slug pod /pl = 404 (žádný cs leak).
const pudaPl = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/puda-pl' }),
  schema: pudaSchema(),
});

// SZIF dotační tituly — evergreen průvodci. Žádná automatizace: SZIF nemá API,
// cyklus výzev je pomalý (2× ročně), takže ruční revize 2-4× ročně stačí.
const dotaceSchema = () =>
  z.object({
    name: z.string(),
    slug: z.string(),
    /** Intervence kód SP SZP 2023-2027, např. "33.73". */
    intervence: z.string(),
    popis: z.string(),
    /** % dotace pro rostlinnou výrobu. */
    procentoRostlinna: z.number().optional(),
    /** % dotace pro živočišnou výrobu. */
    procentoZivocisna: z.number().optional(),
    /** Maximální výše dotace na projekt (Kč / €). */
    stropDotace: z.number().optional(),
    /** Minimální způsobilé výdaje (Kč / €). */
    minVydaje: z.number().optional(),
    /** Kdo může žádat. */
    zadatel: z.string(),
    /** True = výdaje na mobilní stroje max 49 % způsobilých výdajů. */
    strojeMax49: z.boolean().default(false),
    /** Odkaz na primární zdroj (Pravidla SZIF / MZe / PPA). */
    primarniZdroj: z.string(),
    aktualizovano: z.date(),
    highlights: z.array(z.string()),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
    /** Per-titul cílené cross-linky (stroje/howto/srovnání). První = primární. */
    relatedLinks: z
      .array(z.object({ href: z.string(), label: z.string() }))
      .optional(),
  });

const dotace = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/dotace' }),
  schema: dotaceSchema(),
});

// SK-localized dotační tituly (overlay collection — PPA SR výzvy).
// Držené zvlášť, aby cs-facing getCollection('dotace') zůstalo nedotčené.
const dotaceSk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/dotace-sk' }),
  schema: dotaceSchema(),
});

// HowTo průvodci — krok-za-krokem návody pro AI Overviews a voice search.
// Strukturované kroky ve frontmatteru feedují HowTo JSON-LD i on-page seznam.
const howtoSchema = () =>
  z.object({
    title: z.string(),
    slug: z.string(),
    description: z.string(),
    heroImage: z.string().optional(),
    datePublished: z.date(),
    lastVerified: z.date().optional(),
    /** ISO 8601 duration, např. "PT30M", "PT2H". Feeduje HowTo.totalTime. */
    totalTime: z.string().optional(),
    /** Volné textové vyjádření náročnosti — zobrazeno v UI. */
    obtiznost: z.string().optional(),
    /** Nářadí potřebné k provedení. */
    tools: z.array(z.string()).optional(),
    /** Spotřební materiál. */
    supplies: z.array(z.string()).optional(),
    steps: z.array(z.object({ name: z.string(), text: z.string() })),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
    /** Volitelný odkaz na související hub (např. /kalkulacka/, /dotace/). */
    relatedUrl: z.string().optional(),
    relatedLabel: z.string().optional(),
  });

const howto = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/howto' }),
  schema: howtoSchema(),
});

// SK-localizovaná overlay kolekce howto (slug = REUSE cs slug). Držené zvlášť,
// aby cs-facing getCollection('howto') zůstalo nedotčené. Chybějící sk slug
// pod /sk = 404 (žádný cs leak).
const howtoSk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/howto-sk' }),
  schema: howtoSchema(),
});

// UK-localizovaná overlay kolekce howto (slug = REUSE cs slug). Chybějící uk
// slug pod /uk = 404 (žádný cs leak). 2 jurisdikční návody (registrace-vcelaru,
// jak-naplanovat-dotaci-na-techniku) záměrně NEpřeloženy → UK jurisdikční fáze.
const howtoUk = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/howto-uk' }),
  schema: howtoSchema(),
});

// DE-localizovaná overlay kolekce howto (slug = REUSE cs slug). Chybějící de
// slug pod /de = 404 (žádný cs leak). Dva jurisdikční návody NEpřeloženy
// záměrně: `registrace-vcelaru` (evidence u ČMSCH a povinnosti podle českého
// veterinárního zákona) a `jak-naplanovat-dotaci-na-techniku` (SZIF, kola PRV).
// Pro DE/AT k nim vznikne vlastní obsah, ne překlad.
const howtoDe = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/howto-de' }),
  schema: howtoSchema(),
});

// PL-only sekce /poradniki — polské evergreen návody (agrotechnika + technika).
// Není overlay cs sekce (žádný cs ekvivalent), obsah přímo polsky. Stejné schema
// jako howto (steps → HowTo JSON-LD). Chybějící slug pod /pl = 404.
const poradnikiPl = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/poradniki-pl' }),
  schema: howtoSchema(),
});

export const collections = { encyklopedie, encyklopedieSk, encyklopedieUk, encyklopediePl, encyklopedieDe, encyklopedieEn, znacky, znackySk, znackyUk, znackyPl, znackyDe, znackyEn, puda, pudaSk, pudaUk, pudaPl, dotace, dotaceSk, howto, howtoSk, howtoUk, howtoDe, poradnikiPl };
