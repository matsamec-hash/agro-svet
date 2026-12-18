// Build-time / SSR auto-linker. Scans HTML article content, finds first
// occurrence of each glossary term (brand, plemeno, druh, kategorie strojů)
// and wraps it in <a>. One link per target URL per article. Skips inside
// headings (h1–h6), existing anchors, code/pre, script/style. Driven by
// YAML catalogs already loaded via @modyfi/vite-plugin-yaml.

import { getAllBrands, getAllModels, FUNCTIONAL_GROUPS, type FunctionalGroupSlug } from './stroje';
import { getAllDruhy, getAllPlemena } from './plemena';
import { getSlovnik } from './slovnik';
import { tierLists } from './tier-lists';
import remoteCatalog from '../data/remote-catalog.json';
import { localizeInternalHref, stripLocale, canLinkToSection } from '../i18n/utils';
import { defaultLocale, type Locale } from '../i18n/config';

interface GlossaryEntry {
  term: string;
  /** Lowercased term — used for cheap String.includes() prefilter in hot path. */
  termLower: string;
  /** Pre-compiled lookbehind/lookahead regex — built once at glossary load time. */
  pattern: RegExp;
  url: string;
  /** Higher wins when terms overlap; longer terms also matched first by length. */
  priority: number;
  /** External URL (cross-site link) — adds target="_blank" rel="noopener" in render. */
  external?: boolean;
  /** ‼️ DEPRECATED — nepoužívá se při renderu. Byl to snapshot „co je launchnuté",
   *  který zestárnul: nastavený byl jen u brand+model, takže odkazy na slovník,
   *  plemena a žebříčky zůstávaly pod /pl a /sk české, přestože ty sekce mezitím
   *  launchnuly. O prefixu teď rozhoduje `localizeInternalHref` → `isLaunchedPath`,
   *  což se aktualizuje samo s LAUNCHED_PREFIXES. Ponecháno kvůli signatuře
   *  `makeEntry`, kterou volá ~10 míst. */
  localizable?: boolean;
}

interface RemoteCatalogEntry {
  term: string;
  aliases?: string[];
  url: string;
  category?: string;
  priority?: number;
  description?: string;
}

const PROTECTED_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'code', 'pre', 'script', 'style', 'figcaption']);
const SELF_CLOSING = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source']);
/** Hard cap per article — over-linking is a spam signal. */
const MAX_LINKS_PER_ARTICLE = 10;
/** Min term length — filters out ambiguous short tokens like "T4", "CX50", "7110". */
const MIN_TERM_LENGTH = 5;

/**
 * Aliasy slovníku, které jsou zároveň běžná slova s jiným významem. Ve slovníku
 * zůstávají (hledání, FAQ), ale auto-linker je neodkazuje — jinak „plod“ v textu
 * o plodinách (plod = obilka, lusk…) vedl na /slovnik/vceli-plod/ a německé
 * „im Rahmen der GAP“ na včelařský rámek. Hlavní název hesla („Včelí plod“)
 * se odkazuje dál. Porovnává se bez ohledu na velikost písmen.
 */
const GENERIC_ALIASES: Partial<Record<Locale, ReadonlySet<string>>> = {
  cs: new Set(['plod', 'dílo', 'rámek', 'smyk']),
  sk: new Set(['plod', 'dielo', 'rámek', 'smyk', 'koš', 'box']),
  pl: new Set(['ramka', 'plastry', 'zabudowa']),
  uk: new Set(['розплід', 'рамка', 'гніздо']),
  de: new Set(['brut', 'rahmen']),
};

export function isGenericAlias(alias: string, locale: Locale): boolean {
  return GENERIC_ALIASES[locale]?.has(alias.toLowerCase()) ?? false;
}

// Glosář per locale: termíny se berou z lokalizovaných dat (slovník, plemena,
// žebříčky), jinak by se na /sk|/pl|/uk stránkách nemělo co potkat. Značky
// a modely jsou vlastní jména → shodné napříč jazyky.
const cachedGlossary = new Map<Locale, GlossaryEntry[]>();

function makeEntry(term: string, url: string, priority: number, external = false, localizable = false): GlossaryEntry {
  return {
    term,
    termLower: term.toLowerCase(),
    pattern: new RegExp(`(?<![\\p{L}\\p{N}_])(${escapeRegex(term)})(?![\\p{L}\\p{N}_])`, 'iu'),
    url,
    priority,
    external,
    localizable,
  };
}

function buildGlossary(locale: Locale): GlossaryEntry[] {
  const entries: GlossaryEntry[] = [];

  for (const b of getAllBrands()) {
    entries.push(makeEntry(b.name, `/stroje/${b.slug}/`, 10, false, true));
  }

  // Models: only currently-in-production (year_to === null), name >= MIN_TERM_LENGTH
  // to avoid false positives on bare numbers like "7110" or short codes like "CX50".
  for (const m of getAllModels()) {
    if (!m.name || m.name.length < MIN_TERM_LENGTH) continue;
    if (m.year_to !== null) continue;
    entries.push(makeEntry(m.name, `/stroje/${m.brand_slug}/${m.series_slug}/${m.slug}/`, 12, false, true));
  }

  for (const d of getAllDruhy(locale)) {
    entries.push(makeEntry(d.name_plural, `/plemena/${d.slug}/`, 7));
    if (d.name && d.name !== d.name_plural) {
      entries.push(makeEntry(d.name, `/plemena/${d.slug}/`, 6));
    }
  }

  for (const p of getAllPlemena(locale)) {
    entries.push(makeEntry(p.name, `/plemena/${p.druh_slug}/${p.slug}/`, 9));
    if (p.alternative_names) {
      for (const alt of p.alternative_names) {
        // Zkratky typu D, H, BO by se chytaly na „km/h“ nebo polské „bo“.
        if (alt.length < 3) continue;
        // Alt names are weaker — only link if no canonical name match found first.
        entries.push(makeEntry(alt, `/plemena/${p.druh_slug}/${p.slug}/`, 5));
      }
    }
  }

  for (const [slug, group] of Object.entries(FUNCTIONAL_GROUPS) as Array<[FunctionalGroupSlug, typeof FUNCTIONAL_GROUPS[FunctionalGroupSlug]]>) {
    entries.push(makeEntry(group.name, `/stroje/zemedelske-stroje/${slug}/`, 4));
  }

  // Slovník — definitions feed AI Overviews + Knowledge Graph. Lower MIN length
  // here because uppercase-only terms like "ISOBUS", "AdBlue", "DPF", "PTO",
  // "CVT" jsou jednoznačné a auto-link na slovník přesně to, co text potřebuje
  // vysvětlit. Priorita 8 — pod brand (10) a model (12), aby v textu o
  // "John Deere AdBlue" wrappnuli značku, ne acronym.
  for (const term of getSlovnik(locale)) {
    // Hlavní jméno (case-insensitive regex match)
    if (term.term.length >= 3) {
      entries.push({
        term: term.term,
        termLower: term.term.toLowerCase(),
        // Bez MIN_TERM_LENGTH guardu — slovník je curated, žádné false pozitive jako "T4".
        pattern: new RegExp(`(?<![\\p{L}\\p{N}_])(${escapeRegex(term.term)})(?![\\p{L}\\p{N}_])`, 'iu'),
        url: `/slovnik/${term.slug}/`,
        priority: 8,
      });
    }
    // Aliases — weaker (priorita 3), často krátké zkratky.
    if (term.alias) {
      for (const a of term.alias) {
        if (a.length < 3) continue;
        if (isGenericAlias(a, locale)) continue;
        entries.push({
          term: a,
          termLower: a.toLowerCase(),
          pattern: new RegExp(`(?<![\\p{L}\\p{N}_])(${escapeRegex(a)})(?![\\p{L}\\p{N}_])`, 'iu'),
          url: `/slovnik/${term.slug}/`,
          priority: 3,
        });
      }
    }
  }

  // Žebříčky — když článek zmiňuje "nejlepší traktory do 100 koní" nebo
  // "top 250 koní", link na konkrétní žebříček. Priorita 5 (under encyklopedie + slovník).
  for (const t of tierLists(locale)) {
    entries.push(makeEntry(t.title, `/zebricky/${t.slug}/`, 5));
  }

  // Cross-site catalog (Samec Digital síť) — external links na sister sites
  // (Šanon, Naše kořeny, ChargeMate atd.). Priorita 4 (pod stroje/plemena/slovník),
  // aby internal linky vyhrály když by se overlapovaly s external term.
  // Renderne s target="_blank" rel="noopener" díky entry.external flag.
  const remoteEntries = (remoteCatalog?.entries ?? []) as RemoteCatalogEntry[];
  for (const e of remoteEntries) {
    if (!e.term || !e.url) continue;
    const prio = typeof e.priority === 'number' ? e.priority : 4;
    entries.push(makeEntry(e.term, e.url, prio, true));
    for (const alias of e.aliases ?? []) {
      if (alias.length < 3) continue;
      entries.push(makeEntry(alias, e.url, Math.max(3, prio - 2), true));
    }
  }

  // Sort by term length DESC (so "John Deere" matches before "Deere"), priority DESC tie-break.
  entries.sort((a, b) => b.term.length - a.term.length || b.priority - a.priority);
  return entries;
}

function getGlossary(locale: Locale): GlossaryEntry[] {
  const hit = cachedGlossary.get(locale);
  if (hit) return hit;
  // Starší jazyky: canLinkToSection() je vždy true → glosář beze změny.
  // EN: žádné odkazy do sekcí, které v EN nejsou (jinak by anglický text vedl na češtinu).
  const built = buildGlossary(locale).filter((e) => e.external || canLinkToSection(locale, e.url));
  cachedGlossary.set(locale, built);
  return built;
}

interface Token {
  type: 'tag' | 'text';
  value: string;
  tagName?: string;
  isClosing?: boolean;
  isSelfClosing?: boolean;
}

function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < html.length) {
    if (html[i] === '<') {
      const end = html.indexOf('>', i);
      if (end === -1) {
        tokens.push({ type: 'text', value: html.slice(i) });
        break;
      }
      const raw = html.slice(i, end + 1);
      const m = raw.match(/^<\s*(\/)?\s*([a-zA-Z][a-zA-Z0-9-]*)/);
      if (m) {
        const tagName = m[2].toLowerCase();
        tokens.push({
          type: 'tag',
          value: raw,
          tagName,
          isClosing: m[1] === '/',
          isSelfClosing: raw.endsWith('/>') || SELF_CLOSING.has(tagName),
        });
      } else {
        // <!-- comment --> or <!DOCTYPE> — preserve as raw text-like
        tokens.push({ type: 'tag', value: raw });
      }
      i = end + 1;
    } else {
      const next = html.indexOf('<', i);
      const text = html.slice(i, next === -1 ? undefined : next);
      tokens.push({ type: 'text', value: text });
      i = next === -1 ? html.length : next;
    }
  }
  return tokens;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tryInject(text: string, glossary: GlossaryEntry[], used: Set<string>, locale: Locale): string {
  if (used.size >= MAX_LINKS_PER_ARTICLE) return text;
  // Lowercase the haystack ONCE per text node, then String.includes() prefilter
  // skips ~90% of glossary entries for free. Without this, 640 entries × N text nodes
  // × lookbehind regex = CF Worker CPU spike → error 1102 (10ms free / 50ms paid limit).
  // Pattern is precompiled at glossary build, so the only hot-path cost is includes().
  const textLower = text.toLowerCase();
  // Segmentový přístup: vložené <a> se „zmrazí" (linked:true) a další termy se
  // matchují JEN v plain segmentech. Bez toho by sekvenční string-replace mohl
  // matchnout term uvnitř právě vloženého href (např. „axial-flow" v
  // /stroje/case-ih/axial-flow-.../ ) → vnořený <a> = rozbité HTML.
  let segments: Array<{ text: string; linked: boolean }> = [{ text, linked: false }];
  for (const entry of glossary) {
    if (used.size >= MAX_LINKS_PER_ARTICLE) break;
    if (used.has(entry.url)) continue;
    if (!textLower.includes(entry.termLower)) continue;
    for (let idx = 0; idx < segments.length; idx++) {
      const seg = segments[idx];
      if (seg.linked) continue;
      const match = entry.pattern.exec(seg.text);
      if (!match) continue;
      const before = seg.text.slice(0, match.index);
      const matched = match[0];
      const after = seg.text.slice(match.index + matched.length);
      // Externí (cross-site) odkazy nikdy nelokalizuj; u interních rozhodne
      // localizeInternalHref sám podle LAUNCHED_PREFIXES — nelaunchnutá sekce
      // dostane cs href beze změny, takže tu nehrozí leak do 302/češtiny.
      const href = entry.external ? entry.url : localizeInternalHref(locale, entry.url);
      const attrs = entry.external
        ? ` class="auto-link auto-link-external" target="_blank" rel="noopener"`
        : ` class="auto-link"`;
      const repl: Array<{ text: string; linked: boolean }> = [];
      if (before) repl.push({ text: before, linked: false });
      repl.push({ text: `<a href="${href}"${attrs}>${matched}</a>`, linked: true });
      if (after) repl.push({ text: after, linked: false });
      segments.splice(idx, 1, ...repl);
      used.add(entry.url);
      break; // jeden link per term (jako dřív)
    }
  }
  return segments.map((seg) => seg.text).join('');
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Normalizuje URL (plný i lokalizovaný) na cs-root path, aby self-exclusion
 *  klíč odpovídal cs-root glossary URL bez ohledu na to, co caller předá. */
function normalizeToCsRoot(url: string): string {
  let path = url;
  const scheme = path.indexOf('://');
  if (scheme !== -1) {
    const slash = path.indexOf('/', scheme + 3);
    path = slash === -1 ? '/' : path.slice(slash);
  }
  return stripLocale(path).path;
}

/** Shared state used to dedupe links across multiple injectLinks() calls (e.g. perex + body). */
export function createLinkContext(excludeUrl?: string): Set<string> {
  const used = new Set<string>();
  if (excludeUrl) used.add(normalizeToCsRoot(excludeUrl));
  return used;
}

/**
 * Inject internal links into plain text (e.g. perex / lead). HTML-escapes input first
 * so output is safe to use with `set:html`.
 *
 * Pass `used` from createLinkContext() to share dedup state with a subsequent injectLinks() call.
 * @param locale — cílový locale; cs (default) = no-op, sk/uk lokalizuje brand/model odkazy.
 */
export function injectLinksInText(text: string, excludeUrlOrUsed?: string | Set<string>, locale: Locale = defaultLocale): string {
  if (!text) return text;
  return injectLinks(escapeHtml(text), excludeUrlOrUsed, locale);
}

/**
 * Inject internal links into article HTML.
 * @param html — article HTML (CMS-rendered, may contain <p>, <h2>, <a>, <img>, etc.)
 * @param excludeUrlOrUsed — current page URL path (e.g. `/stroje/fendt/`) or a shared Set from createLinkContext(); the linker won't link to this URL.
 * @param locale — cílový locale; cs (default) = no-op, sk/uk lokalizuje brand/model odkazy.
 */
export function injectLinks(html: string, excludeUrlOrUsed?: string | Set<string>, locale: Locale = defaultLocale): string {
  if (!html) return html;
  try {
    const glossary = getGlossary(locale);
    const used = excludeUrlOrUsed instanceof Set
      ? excludeUrlOrUsed
      : createLinkContext(excludeUrlOrUsed);

    const tokens = tokenize(html);
    let protectedDepth = 0;
    const out: string[] = [];

    for (const tok of tokens) {
      if (tok.type === 'tag' && tok.tagName && PROTECTED_TAGS.has(tok.tagName)) {
        if (tok.isClosing) {
          protectedDepth = Math.max(0, protectedDepth - 1);
        } else if (!tok.isSelfClosing) {
          protectedDepth++;
        }
        out.push(tok.value);
      } else if (tok.type === 'text' && protectedDepth === 0) {
        out.push(tryInject(tok.value, glossary, used, locale));
      } else {
        out.push(tok.value);
      }
    }
    return out.join('');
  } catch (e) {
    console.error('[auto-linker] injectLinks failed, returning original HTML', e);
    return html;
  }
}
