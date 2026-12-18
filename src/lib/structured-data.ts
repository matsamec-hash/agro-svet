// JSON-LD structured data helpers — schema.org markup pro Google rich results.
// Konzistentní formát napříč pages, jeden zdroj pravdy.
import { SITE_URL } from './config';
import { BCP47, LAUNCHED_PREFIXES, canLinkToSection } from '../i18n/utils';
import { defaultLocale, type Locale } from '../i18n/config';
import { attrDef } from './bazar-attributes';
import { casZnamy } from './akce-recurrence';

export interface BreadcrumbItem {
  name: string;
  url: string;
}

// Stabilní @id kotvy pro sitewide entity. Všechna ostatní schémata (NewsArticle
// publisher, WebPage isPartOf, …) na ně odkazují přes { '@id': … } místo aby
// duplikovala celý objekt — Google pak nody slučuje do jedné entity (silnější
// E-E-A-T / Knowledge Graph signál).
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

// ‼️ Sitewide Organization JSON-LD jede na KAŽDÉ stránce včetně /de, /pl, /sk
// a /uk. Popis byl natvrdo česky, takže Googlu na německé stránce popisoval
// web česky — únik neviditelný v těle stránky, zato ve strukturovaných datech.
// Není to i18n klíč: structured-data.ts je čistý lib bez přístupu k locale
// slovníku, a popis organizace je krátký a stabilní.
const ORG_DESCRIPTION_BY_LOCALE: Record<string, string> = {
  cs: 'Zemědělský portál — encyklopedie traktorů a kombajnů, plemena hospodářských zvířat, agro bazar zdarma a aktuální novinky.',
  sk: 'Poľnohospodársky portál — encyklopédia traktorov a kombajnov, plemená hospodárskych zvierat, agro bazár zadarmo a aktuálne novinky.',
  pl: 'Portal rolniczy — encyklopedia ciągników i kombajnów, rasy zwierząt gospodarskich, darmowy bazar rolniczy i aktualne wiadomości.',
  uk: 'Аграрний портал — енциклопедія тракторів і комбайнів, породи сільськогосподарських тварин, безкоштовний агро базар та актуальні новини.',
  de: 'Agrarportal — Enzyklopädie der Traktoren und Mähdrescher, Nutztierrassen, Landmaschinenkatalog und die Beträge der Agrarförderung je Hektar.',
  en: 'Agricultural portal — a catalogue of agricultural machinery with technical data, manufacturer profiles and an encyclopedia of tractors and combine harvesters.',
};

// Sitewide @graph emitovaný v Layout.astro na KAŽDÉ stránce. Definuje kanonickou
// Organization + WebSite entitu jednou; ostatní stránky už jen referencují @id.
export function siteSchemaGraph(locale: string = 'cs') {
  const ORG_DESCRIPTION = ORG_DESCRIPTION_BY_LOCALE[locale] ?? ORG_DESCRIPTION_BY_LOCALE.cs;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ORG_ID,
        name: 'agro-svět.cz',
        alternateName: 'agro-svet.cz',
        url: SITE_URL + '/',
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/icon-512.png`,
          width: 512,
          height: 512,
        },
        description: ORG_DESCRIPTION,
        parentOrganization: {
          '@type': 'Organization',
          name: 'Samec Digital s.r.o.',
          legalName: 'Samec Digital s.r.o.',
          url: 'https://samecdigital.com/',
          identifier: {
            '@type': 'PropertyValue',
            propertyID: 'IČO',
            value: '29547539',
          },
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'Na Břehu 378',
            postalCode: '387 11',
            addressLocality: 'Katovice',
            addressCountry: 'CZ',
          },
        },
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: 'info@samecdigital.com',
          availableLanguage: ['Czech', 'Slovak'],
        },
      },
      {
        '@type': 'WebSite',
        '@id': WEBSITE_ID,
        name: 'agro-svět.cz',
        alternateName: 'agro-svet.cz',
        url: SITE_URL + '/',
        // Vícejazyčný portál — WebSite entita je sdílená (stejné @id) napříč všemi
        // jazykovými URL, proto deklarujeme jazyky polem místo jediné hodnoty.
        // ‼️ Komentář i hodnota tvrdily „dvojjazyčný, cs + sk" dávno poté, co
        // přibyly pl, uk a de — Googlu jsme tedy o třech mutacích neřekli.
        // Per-page jazyk řeší <html lang> + page-level inLanguage.
        // ‼️ Jen jazyky, které mají aspoň jednu launchnutou sekci (EN je do fáze F1
        // tmavé → nesmí se ohlašovat). Pořadí klíčů BCP47 zachovává byte-identitu cs.
        inLanguage: (Object.keys(BCP47) as Locale[])
          .filter((l) => l === defaultLocale || LAUNCHED_PREFIXES[l].length > 0)
          .map((l) => BCP47[l]),
        description: ORG_DESCRIPTION,
        publisher: { '@id': ORG_ID },
        // EN (F1) nemá /hledat → hledací akce by mířila na českou stránku. Ostatní jazyky beze změny.
        ...(canLinkToSection(locale as Locale, '/hledat/')
          ? {
              potentialAction: {
                '@type': 'SearchAction',
                target: {
                  '@type': 'EntryPoint',
                  urlTemplate: `${SITE_URL}/hledat/?q={search_term_string}`,
                },
                'query-input': 'required name=search_term_string',
              },
            }
          : {}),
      },
    ],
  };
}

export function breadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url.startsWith('http') ? it.url : `${SITE_URL}${it.url}`,
    })),
  };
}

export interface DatasetVariable { name: string; unitText?: string }
export interface DatasetSource { name: string; url?: string }
/** Stažitelná podoba datové sady (CSV/JSON). Google Dataset Search bere sady
 *  s `distribution` výrazně vážněji než ty bez — a AI má co citovat. */
export interface DatasetDistribution {
  url: string;
  encodingFormat: 'text/csv' | 'application/json';
  name?: string;
}

// Vlastní zpracování cizích veřejných dat (ČSÚ, Eurostat, ÚKZÚZ, FAO) pouštíme
// pod CC BY 4.0 — podmínkou užití je uvedení zdroje s odkazem. Přesně to od
// AI asistentů i agregátorů chceme: citaci, ne mlčení. Zdrojová data zůstávají
// pod licencí svých pořizovatelů, viz /data/licence/.
export const DATA_LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const DATA_LICENSE_PAGE = `${SITE_URL}/data/licence/`;

export interface DatasetInput {
  name: string;
  description: string;
  url: string;
  countryName: string;
  keywords?: string[];
  temporalCoverage?: string;   // '2010/2025'
  dateModified?: string;       // 'YYYY-MM-DD'
  variables?: DatasetVariable[];
  sources?: DatasetSource[];
  distribution?: DatasetDistribution[];
  /** BCP-47 jazyk stránky. Výchozí cs-CZ; /sk /pl mutace musí poslat vlastní,
   *  jinak by hlásily český obsah. */
  lang?: string;
}

// schema.org/Dataset — profily zemí /svet JSOU datové sady (zemědělská
// statistika). Silný signál pro Google Dataset Search i běžné rich results.
export function datasetSchema(input: DatasetInput) {
  const node: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: input.name,
    description: input.description,
    url: input.url.startsWith('http') ? input.url : `${SITE_URL}${input.url}`,
    inLanguage: input.lang ?? 'cs-CZ',
    isAccessibleForFree: true,
    license: DATA_LICENSE_URL,
    usageInfo: DATA_LICENSE_PAGE,
    publisher: { '@id': ORG_ID },
    spatialCoverage: { '@type': 'Place', name: input.countryName },
  };
  if (input.keywords?.length) node.keywords = input.keywords;
  if (input.temporalCoverage) node.temporalCoverage = input.temporalCoverage;
  if (input.dateModified) node.dateModified = input.dateModified;
  if (input.variables?.length)
    node.variableMeasured = input.variables.map((v) => ({
      '@type': 'PropertyValue',
      name: v.name,
      ...(v.unitText ? { unitText: v.unitText } : {}),
    }));
  if (input.sources?.length)
    node.creator = input.sources.map((s) => ({
      '@type': 'Organization',
      name: s.name,
      ...(s.url ? { url: s.url } : {}),
    }));
  if (input.distribution?.length) node.distribution = distributionNodes(input.distribution);
  return node;
}

// DataDownload nody — sdílené mezi datasetSchema a případnými dalšími sadami.
export function distributionNodes(dists: DatasetDistribution[]) {
  return dists.map((d) => ({
    '@type': 'DataDownload',
    encodingFormat: d.encodingFormat,
    contentUrl: d.url.startsWith('http') ? d.url : `${SITE_URL}${d.url}`,
    ...(d.name ? { name: d.name } : {}),
  }));
}

export interface BazarListingForSchema {
  id: string;
  title: string;
  description: string | null;
  price: number | null;
  category: string;
  brand: string | null;
  location: string;
  created_at: string;
  year_of_manufacture?: number | null;
  power_hp?: number | null;
  hours_operated?: number | null;
  attributes?: Record<string, unknown> | null;
}

const VEHICLE_BAZAR_CATEGORIES = new Set(['traktory', 'kombajny']);

export function bazarListingProductSchema(
  listing: BazarListingForSchema,
  imageUrls: string[],
  sellerName: string,
) {
  const url = `${SITE_URL}/bazar/${listing.id}/`;
  const isVehicle = VEHICLE_BAZAR_CATEGORIES.has(listing.category);
  const hasPrice = !!listing.price;
  // Product Snippet requires offers/review/aggregateRating. Listings without price
  // emit Vehicle/Thing only (entity-rich, valid for indexing without rich-result errors).
  const typeWhenNoPrice = isVehicle ? 'Vehicle' : 'Thing';
  const typeWhenPriced = isVehicle ? ['Product', 'Vehicle'] : 'Product';
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': hasPrice ? typeWhenPriced : typeWhenNoPrice,
    name: listing.title,
    url,
    description: listing.description ?? listing.title,
    category: listing.category,
    sku: listing.id,
  };
  if (listing.brand) schema.brand = { '@type': 'Brand', name: listing.brand };
  if (imageUrls.length > 0) schema.image = imageUrls;

  if (isVehicle) {
    if (listing.year_of_manufacture) {
      schema.vehicleModelDate = String(listing.year_of_manufacture);
      schema.productionDate = String(listing.year_of_manufacture);
    }
    if (listing.hours_operated) {
      schema.mileageFromOdometer = {
        '@type': 'QuantitativeValue',
        value: listing.hours_operated,
        unitCode: 'HUR',
      };
    }
    if (listing.power_hp) {
      schema.vehicleEngine = {
        '@type': 'EngineSpecification',
        enginePower: { '@type': 'QuantitativeValue', value: listing.power_hp, unitCode: 'BHP' },
      };
    }
  }

  if (listing.price) {
    schema.offers = {
      '@type': 'Offer',
      price: listing.price,
      priceCurrency: 'CZK',
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/UsedCondition',
      url,
      seller: { '@type': 'Person', name: sellerName },
      areaServed: { '@type': 'Country', name: 'CZ' },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'CZ',
        returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'CZK' },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'CZ' },
      },
    };
  }

  // Strukturovaná výbava → additionalProperty (bot/LLM čitelné).
  const attrs = listing.attributes && typeof listing.attributes === 'object' ? listing.attributes : {};
  const additionalProperty = Object.entries(attrs).map(([key, value]) => {
    const def = attrDef(key);
    const name = def?.label ?? key;
    let v: string;
    if (value === true) v = 'Ano';
    else if (def?.type === 'enum') v = def.optionLabels?.[String(value)] ?? String(value);
    else v = String(value);
    return { '@type': 'PropertyValue', name, value: v };
  });
  if (additionalProperty.length > 0) schema.additionalProperty = additionalProperty;

  return schema;
}

export interface MachineModelForSchema {
  brandName: string;
  brandSlug: string;
  seriesName: string;
  modelName: string;
  modelSlug: string;
  category: string;
  url: string;
  description?: string;
  imageUrl?: string;
  /** Další fotky modelu (galerie) → Thing.image jako pole (hero + galerie). */
  galleryImageUrls?: string[];
  // Vehicle fields (only traktory + kombajny use Vehicle type)
  powerHp?: number | null;
  powerKw?: number | null;
  weightKg?: number | null;
  yearFrom?: number | null;
  yearTo?: number | null;
  engine?: string;
  transmission?: string;
  /** BCP-47 language of the page (e.g. 'cs-CZ', 'sk-SK'). Default cs → no inLanguage
   *  emitted (byte-identický s původním výstupem). */
  lang?: string;
  /** Absolutní URL druhé stránky téže entity (encyklopedie ↔ stroje) → sameAs.
   *  Google spojí obě URL do jedné entity, každá může cílit jiný search intent. */
  sameAs?: string;
}

// Categories that map to Schema.org Vehicle (self-propelled = vehicle).
// Pulled implements (pluhy, postrikovace-tazene, etc.) stay as Product only.
const VEHICLE_CATEGORIES = new Set([
  'traktory',
  'kombajny',
  'postrikovace-samojizdne',
  'rezacky-samojizdne',
  'sklizece-brambor',
  'sklizece-repy',
  'teleskopy',
  'kolove-nakladace',
  'kloubove-nakladace',
  'smykove-nakladace',
  'lesni-vyvazecky',
]);

export function machineProductSchema(m: MachineModelForSchema) {
  const isVehicle = VEHICLE_CATEGORIES.has(m.category);
  const url = m.url.startsWith('http') ? m.url : `${SITE_URL}${m.url}`;
  // EN: žádný odkaz do tmavé sekce /stroje a anglické štítky (ostatní jazyky beze změny).
  const isEn = (m.lang ?? '').slice(0, 2) === 'en';
  const categoryLabel = isEn
    ? (m.category === 'traktory' ? 'Tractor' : m.category === 'kombajny' ? 'Combine harvester' : m.category)
    : (m.category === 'traktory' ? 'Traktor' : m.category === 'kombajny' ? 'Kombajn' : m.category);

  // Non-transactional catalog: avoid the entire Product hierarchy (Vehicle is a Product
  // subtype, so Google's Product Snippets validator triggers on it and demands
  // offers/review/aggregateRating which we don't have). Use Thing with additionalType
  // pointing at the schema.org Vehicle URL — keeps entity hint without inheriting
  // Product validation. Spec values go into additionalProperty (consumed by Knowledge
  // Graph / AI Overviews extractors without rich-result candidacy).
  // Some callers pass modelName already prefixed with brand (encyklopedie content),
  // others pass just the bare model (stroje [brand]/[series]/[model] route).
  // Detect duplicate prefix to avoid "Zetor Zetor Proxima 120".
  const fullName = m.modelName.toLowerCase().startsWith(m.brandName.toLowerCase())
    ? m.modelName
    : `${m.brandName} ${m.modelName}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Thing',
    additionalType: isVehicle ? 'https://schema.org/Vehicle' : (isEn ? undefined : `https://agro-svet.cz/stroje/${m.category}/`),
    name: fullName,
    url,
    category: categoryLabel,
  };

  // Only emit inLanguage for non-default locales — keeps cs output byte-identical.
  if (m.lang && m.lang !== 'cs-CZ') schema.inLanguage = m.lang;
  if (m.description) schema.description = m.description;
  const abs = (u: string) => (u.startsWith('http') ? u : `${SITE_URL}${u}`);
  const imgs = [m.imageUrl, ...(m.galleryImageUrls ?? [])].filter((u): u is string => !!u).map(abs);
  const uniqImgs = [...new Set(imgs)];
  if (uniqImgs.length === 1) schema.image = uniqImgs[0];
  else if (uniqImgs.length > 1) schema.image = uniqImgs;

  // Brand and series as Thing references (non-Product types).
  schema.subjectOf = {
    '@type': 'Brand',
    name: m.brandName,
    url: isEn ? `${SITE_URL}/en/znacky/${m.brandSlug}/` : `${SITE_URL}/stroje/${m.brandSlug}/`,
  };
  if (m.seriesName) {
    schema.isPartOf = { '@type': 'Thing', name: m.seriesName };
  }
  // sameAs → druhá stránka téže entity (encyklopedie recenze ↔ stroje data).
  if (m.sameAs) schema.sameAs = [m.sameAs.startsWith('http') ? m.sameAs : `${SITE_URL}${m.sameAs}`];

  // Vehicle/machine specs as PropertyValue pairs — entity-rich without Product type.
  // PropertyValue názvy lokalizované dle m.lang (jinak by /sk /uk /pl JSON-LD nesly
  // české labely). cs = default → byte-identické s původním chováním.
  const L = ((lang?: string) => {
    switch ((lang ?? 'cs-CZ').slice(0, 2)) {
      case 'sk': return { power: 'Výkon', powerKw: 'Výkon (kW)', weight: 'Hmotnosť', engine: 'Motor', transmission: 'Prevodovka', years: 'Roky výroby', hp: 'k', present: 'súčasnosť' };
      case 'uk': return { power: 'Потужність', powerKw: 'Потужність (кВт)', weight: 'Маса', engine: 'Двигун', transmission: 'Трансмісія', years: 'Роки випуску', hp: 'к.с.', present: 'дотепер' };
      case 'pl': return { power: 'Moc', powerKw: 'Moc (kW)', weight: 'Masa', engine: 'Silnik', transmission: 'Przekładnia', years: 'Lata produkcji', hp: 'KM', present: 'obecnie' };
      case 'en': return { power: 'Power', powerKw: 'Power (kW)', weight: 'Weight', engine: 'Engine', transmission: 'Transmission', years: 'Years of production', hp: 'hp', present: 'present' };
      case 'de': return { power: 'Leistung', powerKw: 'Leistung (kW)', weight: 'Gewicht', engine: 'Motor', transmission: 'Getriebe', years: 'Baujahre', hp: 'PS', present: 'heute' };
      default: return { power: 'Výkon', powerKw: 'Výkon (kW)', weight: 'Hmotnost', engine: 'Motor', transmission: 'Převodovka', years: 'Roky výroby', hp: 'k', present: 'dosud' };
    }
  })(m.lang);
  const props: Array<Record<string, unknown>> = [];
  if (m.powerHp) props.push({ '@type': 'PropertyValue', name: L.power, value: m.powerHp, unitCode: 'BHP', unitText: L.hp });
  if (m.powerKw) props.push({ '@type': 'PropertyValue', name: L.powerKw, value: m.powerKw, unitCode: 'KWT', unitText: 'kW' });
  if (m.weightKg) props.push({ '@type': 'PropertyValue', name: L.weight, value: m.weightKg, unitCode: 'KGM', unitText: 'kg' });
  if (m.engine) props.push({ '@type': 'PropertyValue', name: L.engine, value: m.engine });
  if (m.transmission) props.push({ '@type': 'PropertyValue', name: L.transmission, value: m.transmission });
  if (m.yearFrom) {
    const yearValue = m.yearTo ? `${m.yearFrom}–${m.yearTo}` : `${m.yearFrom}–${L.present}`;
    props.push({ '@type': 'PropertyValue', name: L.years, value: yearValue });
  }
  if (props.length > 0) schema.additionalProperty = props;

  return schema;
}

// Product + AggregateOffer — emitován JEN když má model aktivní bazarové inzeráty s cenou.
// Doplňuje (ne nahrazuje) Thing/Vehicle schema výše; teprve s offers je Product validní
// pro Google (viz komentář v machineProductSchema) → kandidát na cenu v SERPu.
export function machineAggregateOfferSchema(
  m: { name: string; url: string; offerUrl: string; imageUrl?: string | null; brandName: string },
  price: { min: number; max: number; count: number },
) {
  const url = m.url.startsWith('http') ? m.url : `${SITE_URL}${m.url}`;
  const offerUrl = m.offerUrl.startsWith('http') ? m.offerUrl : `${SITE_URL}${m.offerUrl}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: m.name,
    url,
    brand: { '@type': 'Brand', name: m.brandName },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'CZK',
      lowPrice: price.min,
      highPrice: price.max,
      offerCount: price.count,
      availability: 'https://schema.org/InStock',
      url: offerUrl,
    },
  };
  if (m.imageUrl) schema.image = m.imageUrl.startsWith('http') ? m.imageUrl : `${SITE_URL}${m.imageUrl}`;
  return schema;
}

export interface ExpertReviewInput {
  /** Page URL of the review (typically the encyklopedie detail). */
  url: string;
  /** Reviewed model — schema.org Thing. */
  itemName: string;
  itemUrl: string;
  itemImageUrl?: string;
  itemCategory?: string;
  itemBrand?: string;
  /** Editorial rating, 1–5 (decimals allowed: 4.5). */
  rating: number;
  /** Short verdict paragraph. */
  verdict: string;
  /** Optional plusses / minuses summarised as a sentence each. */
  pros?: string[];
  cons?: string[];
  /** ISO 8601 date when the review was published / last updated. */
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
  /** BCP-47 jazyk stránky. Bez něj JSON-LD tvrdí cs-CZ i pod /de. */
  lang?: string;
}

// Editorial Review of a machine model. Mapped to schema.org Review with
// itemReviewed pointing at a Thing/Vehicle entity. Doesn't claim user-generated
// AggregateRating — that requires real review collection infrastructure.
export function expertReviewSchema(r: ExpertReviewInput) {
  const reviewUrl = r.url.startsWith('http') ? r.url : `${SITE_URL}${r.url}`;
  const itemUrl = r.itemUrl.startsWith('http') ? r.itemUrl : `${SITE_URL}${r.itemUrl}`;
  const itemImageUrl = r.itemImageUrl
    ? (r.itemImageUrl.startsWith('http') ? r.itemImageUrl : `${SITE_URL}${r.itemImageUrl}`)
    : undefined;
  const reviewBody = [
    r.verdict,
    r.pros && r.pros.length > 0 ? `Plusy: ${r.pros.join('; ')}.` : null,
    r.cons && r.cons.length > 0 ? `Mínusy: ${r.cons.join('; ')}.` : null,
  ].filter(Boolean).join(' ');
  return {
    '@context': 'https://schema.org',
    '@type': 'Review',
    url: reviewUrl,
    name: `Hodnocení redakce — ${r.itemName}`,
    reviewBody,
    inLanguage: r.lang ?? 'cs-CZ',
    datePublished: r.datePublished ?? new Date().toISOString().slice(0, 10),
    ...(r.dateModified ? { dateModified: r.dateModified } : {}),
    author: {
      '@type': 'Organization',
      name: r.authorName ?? 'Redakce agro-svět.cz',
      url: SITE_URL,
    },
    publisher: {
      '@type': 'Organization',
      name: 'agro-svět.cz',
      url: SITE_URL,
    },
    reviewRating: {
      '@type': 'Rating',
      ratingValue: r.rating,
      bestRating: 5,
      worstRating: 1,
    },
    itemReviewed: {
      '@type': 'Thing',
      name: r.itemName,
      url: itemUrl,
      ...(itemImageUrl ? { image: itemImageUrl } : {}),
      ...(r.itemBrand ? { brand: { '@type': 'Brand', name: r.itemBrand } } : {}),
      ...(r.itemCategory ? { category: r.itemCategory } : {}),
    },
    ...(r.pros && r.pros.length > 0 ? { positiveNotes: { '@type': 'ItemList', itemListElement: r.pros.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p })) } } : {}),
    ...(r.cons && r.cons.length > 0 ? { negativeNotes: { '@type': 'ItemList', itemListElement: r.cons.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c })) } } : {}),
  };
}

export interface FaqItem {
  q: string;
  a: string;
}

export function faqPageSchema(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  };
}

export interface VideoObjectInput {
  /** YouTube video ID (e.g. "K3WmtzFIUbA"). */
  youtubeId: string;
  name: string;
  description: string;
  /** Page URL where the video is embedded. */
  pageUrl: string;
  /** Optional ISO 8601 upload date; defaults to lastVerified or today. */
  uploadDate?: string;
  /** BCP-47 jazyk stránky. Bez něj JSON-LD tvrdí cs-CZ i pod /de. */
  lang?: string;
}

export function videoObjectSchema(v: VideoObjectInput) {
  const thumbnail = `https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`;
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: v.name,
    description: v.description,
    thumbnailUrl: thumbnail,
    uploadDate: v.uploadDate ?? new Date().toISOString().slice(0, 10),
    contentUrl: `https://www.youtube.com/watch?v=${v.youtubeId}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${v.youtubeId}`,
    inLanguage: v.lang ?? 'cs-CZ',
  };
}

export interface HowToStep {
  name: string;
  text: string;
}

export interface HowToInput {
  name: string;
  description: string;
  /** Absolute or site-relative URL of the HowTo page. */
  url: string;
  imageUrl?: string;
  /** ISO 8601 duration, e.g. "PT30M" or "PT2H". */
  totalTime?: string;
  tools?: string[];
  supplies?: string[];
  steps: HowToStep[];
  /** BCP-47 jazyk stránky. Bez něj JSON-LD tvrdí cs-CZ i pod /de. */
  lang?: string;
}

export function howToSchema(h: HowToInput) {
  const url = h.url.startsWith('http') ? h.url : `${SITE_URL}${h.url}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: h.name,
    description: h.description,
    inLanguage: h.lang ?? 'cs-CZ',
  };
  if (h.imageUrl) schema.image = h.imageUrl.startsWith('http') ? h.imageUrl : `${SITE_URL}${h.imageUrl}`;
  if (h.totalTime) schema.totalTime = h.totalTime;
  if (h.tools && h.tools.length > 0) {
    schema.tool = h.tools.map((t) => ({ '@type': 'HowToTool', name: t }));
  }
  if (h.supplies && h.supplies.length > 0) {
    schema.supply = h.supplies.map((s) => ({ '@type': 'HowToSupply', name: s }));
  }
  schema.step = h.steps.map((s, i) => ({
    '@type': 'HowToStep',
    position: i + 1,
    name: s.name,
    text: s.text,
    url: `${url}#krok-${i + 1}`,
  }));
  return schema;
}

export interface ItemListEntry {
  url: string;
  name: string;
}

export function itemListSchema(entries: ItemListEntry[], listName?: string) {
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    numberOfItems: entries.length,
    itemListElement: entries.map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: e.url.startsWith('http') ? e.url : `${SITE_URL}${e.url}`,
      name: e.name,
    })),
  };
  if (listName) schema.name = listName;
  return schema;
}

export interface OdrudaDatasetInput {
  /** Název odrůdy (např. "Annie"). */
  odrudaName: string;
  /** Název plodiny (např. "Pšenice ozimá"). */
  plodinaName: string;
  /** Slug plodiny pro odkaz na pillar (isPartOf). */
  plodinaSlug: string;
  /** URL detailu odrůdy (absolutní nebo site-relativní). */
  url: string;
  /** Popis odrůdy (oficiální próza z ÚKZÚZ / enrichment). */
  description: string;
  udrzovatel?: string | null;
  rokRegistrace?: number | null;
  typ?: string | null;
  ranost?: string | null;
  vlastnosti?: Record<string, string | number>;
  odolnosti?: Record<string, string | number>;
  /** Odkaz na zdrojový záznam ÚKZÚZ. */
  zdrojUrl?: string | null;
}

// Odrůda = záznam v databázi odrůd ÚKZÚZ → Dataset je nejpřesnější schema.org
// typ (schema.org nemá PlantVariety). Strukturovaná agronomická pole jdou do
// variableMeasured (PropertyValue), creator = ÚKZÚZ (autorita dat), isPartOf
// odkazuje na kolekci odrůd plodiny. Entity-rich, validní bez Product požadavků.
export function odrudaDatasetSchema(d: OdrudaDatasetInput) {
  const url = d.url.startsWith('http') ? d.url : `${SITE_URL}${d.url}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${d.odrudaName} — odrůda (${d.plodinaName})`,
    description: d.description,
    url,
    inLanguage: 'cs-CZ',
    isAccessibleForFree: true,
    license: DATA_LICENSE_URL,
    usageInfo: DATA_LICENSE_PAGE,
    creator: {
      '@type': 'GovernmentOrganization',
      name: 'Ústřední kontrolní a zkušební ústav zemědělský',
      alternateName: 'ÚKZÚZ',
      url: 'https://www.ukzuz.cz/',
    },
    // Vnořený Dataset musí mít vlastní description — jinak GSC hlásí
    // „Chybí pole description" u položky „Odrůdy plodiny …".
    isPartOf: {
      '@type': 'Dataset',
      name: `Odrůdy plodiny ${d.plodinaName}`,
      description: `Přehled registrovaných odrůd plodiny ${d.plodinaName} v České republice: vlastnosti, odolnosti, udržovatel a rok registrace podle ÚKZÚZ.`,
      url: `${SITE_URL}/plodiny/${d.plodinaSlug}/`,
    },
  };

  schema.keywords = [
    d.odrudaName,
    d.plodinaName,
    'odrůda',
    d.udrzovatel,
    d.typ,
    d.ranost,
  ].filter(Boolean);

  const vars: Array<Record<string, unknown>> = [];
  if (d.rokRegistrace) vars.push({ '@type': 'PropertyValue', name: 'Rok registrace', value: d.rokRegistrace });
  if (d.typ) vars.push({ '@type': 'PropertyValue', name: 'Typ', value: d.typ });
  if (d.ranost) vars.push({ '@type': 'PropertyValue', name: 'Ranost', value: d.ranost });
  if (d.udrzovatel) vars.push({ '@type': 'PropertyValue', name: 'Udržovatel', value: d.udrzovatel });
  for (const [name, value] of Object.entries(d.vlastnosti ?? {})) {
    vars.push({ '@type': 'PropertyValue', name, value });
  }
  for (const [name, value] of Object.entries(d.odolnosti ?? {})) {
    vars.push({ '@type': 'PropertyValue', name, value });
  }
  if (vars.length > 0) schema.variableMeasured = vars;

  if (d.zdrojUrl) schema.isBasedOn = d.zdrojUrl;

  return schema;
}

export interface ImageObjectInput {
  /** Absolutní nebo site-relativní cesta k obrázku (např. /images/plodiny/oves.jpg). */
  contentUrl: string;
  /** Jméno autora / fotografa. Může být prázdné u Public domain. */
  author?: string;
  /** Textový popis licence, např. "Public domain" nebo "CC BY-SA 3.0". */
  license?: string;
  /** URL na zdrojovou stránku (Wikimedia Commons soubor). */
  acquireLicensePage?: string;
  /** Pokud true, přidá representativeOfPage: true. */
  representativeOfPage?: boolean;
}

/**
 * schema.org ImageObject pro hero obrázky s open-source licencí.
 * Emituje creditText/author/license/acquireLicensePage pro správnou atribuci.
 */
export function imageObjectSchema(img: ImageObjectInput) {
  const contentUrl = img.contentUrl.startsWith('http')
    ? img.contentUrl
    : `${SITE_URL}${img.contentUrl}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ImageObject',
    contentUrl,
  };
  if (img.author) {
    schema.creditText = img.author;
    schema.author = { '@type': 'Person', name: img.author };
  }
  if (img.license) {
    schema.copyrightNotice = img.license;
    // acquireLicensePage = zdrojový soubor (Wikimedia Commons)
    if (img.acquireLicensePage) schema.acquireLicensePage = img.acquireLicensePage;
  }
  if (img.representativeOfPage) schema.representativeOfPage = true;
  return schema;
}

/**
 * Ořízne text na čistou hranici pro meta description — nikdy uprostřed slova.
 * Pokud věta končí v poslední třetině limitu, ukončí na ní (bez výpustky);
 * jinak ořízne na poslední celé slovo, odstraní koncovou interpunkci/mezeru
 * a přidá výpustku „…". Text kratší než limit vrací beze změny.
 */
export function truncateAtBoundary(text: string, max = 155, sentenceEndMinRatio = 0.6): string {
  // Sjednotí vnitřní bílé znaky (ÚKZÚZ popisy mají zalomení řádků) na jednu mezeru.
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const slice = t.slice(0, max);

  // Preferuj ukončení na hranici věty, pokud je rozumně blízko limitu.
  const sentenceEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (sentenceEnd >= max * sentenceEndMinRatio) {
    return slice.slice(0, sentenceEnd + 1).trim();
  }
  // Jinak ořízni na poslední celé slovo + výpustka.
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace > 0 ? slice.slice(0, lastSpace) : slice;
  return base.replace(/[\s.,;:–—-]+$/, '') + '…';
}

export interface FarmForSchema {
  slug: string;
  name: string;
  description: string;
  region: string;
  address?: string | null;
  lat: number;
  lng: number;
  products: string[]; // human labely
  eco: boolean;
  tel?: string | null;
  web?: string | null;
  email?: string | null;
  imageUrls?: string[];
}

// LocalBusiness/GroceryStore pro farmu prodávající ze dvora. Bez Offer cen
// (nemáme transakční data) — makesOffer drží sortiment jako Product nody,
// což je entity-rich a validní bez Product Snippet požadavků.
export function farmLocalBusinessSchema(f: FarmForSchema) {
  const url = `${SITE_URL}/farmy/${f.slug}/`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'GroceryStore',
    name: f.name,
    url,
    description: f.description,
    geo: { '@type': 'GeoCoordinates', latitude: f.lat, longitude: f.lng },
    areaServed: { '@type': 'AdministrativeArea', name: f.region },
  };
  if (f.address) {
    schema.address = {
      '@type': 'PostalAddress',
      streetAddress: f.address,
      addressRegion: f.region,
      addressCountry: 'CZ',
    };
  }
  if (f.tel) schema.telephone = f.tel;
  if (f.email) schema.email = f.email;
  const sameAs = [f.web].filter(Boolean) as string[];
  if (sameAs.length > 0) schema.sameAs = sameAs;
  if (f.imageUrls && f.imageUrls.length > 0) schema.image = f.imageUrls.map((u) => (u.startsWith('http') ? u : `${SITE_URL}${u}`));
  if (f.products.length > 0) {
    schema.makesOffer = f.products.map((p) => ({
      '@type': 'Offer',
      itemOffered: { '@type': 'Product', name: p },
    }));
  }
  if (f.eco) {
    schema.additionalProperty = [{ '@type': 'PropertyValue', name: 'Ekologické zemědělství', value: 'Ano' }];
  }
  return schema;
}

// ── Akce (schema.org/Event) ────────────────────────────────────────────────
// Long-tail SEO: každá zveřejněná akce jako Event node → Google rich results
// pro události (název, datum, místo, pořadatel). Termín se odvozuje z typu
// (jednorázová = zacatek/konec, opakovaná = příští výskyt).
export interface EventSchemaAkce {
  slug: string;
  nazev: string;
  popis: string;
  druh: 'jednorazova' | 'opakovana';
  zacatek?: string | null;
  konec?: string | null;
  pristi_vyskyt: string | null;
  misto_nazev?: string | null;
  adresa?: string | null;
  obec: string;
  lat: number | null;
  lng: number | null;
  poradatel?: string | null;
  web?: string | null;
}

export function eventSchema(a: EventSchemaAkce, opts?: { imageUrl?: string }) {
  const url = `${SITE_URL}/akce/${a.slug}/`;
  const startDate = a.druh === 'jednorazova' ? (a.zacatek ?? a.pristi_vyskyt) : a.pristi_vyskyt;

  const location: Record<string, unknown> = {
    '@type': 'Place',
    name: a.misto_nazev || a.obec,
    address: {
      '@type': 'PostalAddress',
      ...(a.adresa ? { streetAddress: a.adresa } : {}),
      addressLocality: a.obec,
      addressCountry: 'CZ',
    },
  };
  if (a.lat != null && a.lng != null) {
    location.geo = { '@type': 'GeoCoordinates', latitude: a.lat, longitude: a.lng };
  }

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: a.nazev,
    description: a.popis,
    url,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location,
  };
  // Bez zveřejněného času (0:00 pražského času) jen datum — schema.org Date
  // je poctivější než vymyšlená půlnoc.
  const pragueDate = (iso: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  const bezCasu = !!(startDate && !casZnamy(startDate));
  if (startDate) schema.startDate = bezCasu ? pragueDate(startDate) : startDate;
  if (a.druh === 'jednorazova' && a.konec) schema.endDate = bezCasu ? pragueDate(a.konec) : a.konec;
  if (a.poradatel) {
    schema.organizer = {
      '@type': 'Organization',
      name: a.poradatel,
      ...(a.web ? { url: a.web } : {}),
    };
  }
  if (opts?.imageUrl) schema.image = [opts.imageUrl];
  return schema;
}
