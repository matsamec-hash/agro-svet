// tests/i18n/en-launch.test.ts
// EN mutace: F0 = tmavě. Hlídá, že en NENÍ nikde vidět, dokud se nelaunchne
// sekce, a že text rozhraní je skutečná angličtina (ne uniklá čeština).
import { describe, it, expect } from 'vitest';
import en from '../../src/i18n/ui/en';
import cs from '../../src/i18n/ui/cs';
import { LAUNCHED_PREFIXES, isLaunchedPath, localizeInternalHref, isNoindexPath } from '../../src/i18n/utils';
import { getNav, getFooterColumns } from '../../src/i18n/nav';
import { siteSchemaGraph } from '../../src/lib/structured-data';

/** Sekce, které smí být v LAUNCHED_PREFIXES.en. Rozšiřuje se po jedné s každou fází
 *  (F1: '/', '/znacky', '/encyklopedie'; F2: '/stroje', '/srovnani'; F3: '/statistiky', '/data').
 *  Brání launchnout sekci, která má v EN zatím jen zástupný (cs) obsah. */
const ALLOWED_EN_SECTIONS: string[] = [];

const CHROME_PREFIXES = ['brand.', 'a11y.', 'header.', 'footer.', 'lang.', 'cc.', 'nav.tech', 'search.', 'rss.'];

describe('ui/en.ts', () => {
  it('každý en klíč existuje v cs (žádný osiřelý klíč)', () => {
    const csKeys = new Set(Object.keys(cs));
    const orphans = Object.keys(en).filter((k) => !csKeys.has(k));
    expect(orphans).toEqual([]);
  });
  it('en má všechny klíče chrome skupin, které má cs', () => {
    const missing = Object.keys(cs).filter(
      (k) => CHROME_PREFIXES.some((p) => k.startsWith(p)) && !(k in en),
    );
    expect(missing).toEqual([]);
  });
  it('žádná en hodnota není prázdná', () => {
    for (const [k, v] of Object.entries(en)) expect(v, k).toBeTruthy();
  });
  it('en neobsahuje českou ani německou diakritiku (uniklý jazyk)', () => {
    const FORBIDDEN = /[ěřůĚŘŮąęłńśźżľĺŕôäöüßÄÖÜ]/;
    const allowBrand = (v: string) => v.replace(/agro-svět/g, '');
    const bad = Object.entries(en).filter(([, v]) => FORBIDDEN.test(allowBrand(v))).map(([k, v]) => `${k} = ${v}`);
    expect(bad, bad.join('\n')).toEqual([]);
  });
  it('en proza není zkopírovaná z cs (hodnoty > 40 znaků se liší)', () => {
    const same = Object.entries(en).filter(([k, v]) => v.length > 40 && cs[k] === v).map(([k]) => k);
    expect(same).toEqual([]);
  });
});

describe('EN je tmavé', () => {
  it('LAUNCHED_PREFIXES.en obsahuje jen povolené sekce', () => {
    for (const p of LAUNCHED_PREFIXES.en) expect(ALLOWED_EN_SECTIONS, p).toContain(p);
  });
  it('ve F0 nic není launchnuté a odkazy zůstávají na cs', () => {
    expect(LAUNCHED_PREFIXES.en).toEqual([]);
    expect(isLaunchedPath('en', '/')).toBe(false);
    expect(isLaunchedPath('en', '/znacky/')).toBe(false);
    expect(localizeInternalHref('en', '/znacky/')).toBe('/znacky/');
  });
  it('navigace a patička neobsahují žádný odkaz na /en/ ani cs-fallback', () => {
    const navLinks = getNav('en').flatMap((i) => [i.href, ...(i.children ?? []).map((c) => c.href)]);
    const footLinks = getFooterColumns('en').flatMap((c) => c.links.map((l) => l.href));
    expect([...navLinks, ...footLinks].filter((h) => h.startsWith('/en/'))).toEqual([]);
  });
  it('sitewide JSON-LD (jede na každé stránce vč. cs) neinzeruje en-GB, dokud je EN tmavé', () => {
    const graph = siteSchemaGraph('cs')['@graph'] as { '@type': string; inLanguage?: string[] }[];
    const web = graph.find((n) => n['@type'] === 'WebSite');
    // Přesně tohle stálo v cs HTML před přidáním EN (pořadí je součást byte-identity cs).
    expect(web?.inLanguage).toEqual(['cs-CZ', 'sk-SK', 'pl-PL', 'uk-UA', 'de-DE']);
  });
});

describe('ui/en.ts — klíče F1 (značky + encyklopedie)', () => {
  const F1_PREFIXES = ['cat.zn.', 'cat.bc.', 'enc.', 'foto.'];
  const F1_KEYS = ['cat.rada.dosud'];
  const required = Object.keys(cs).filter((k) => F1_PREFIXES.some((p) => k.startsWith(p)) || F1_KEYS.includes(k));
  const tokens = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort();

  it('má všechny klíče F1', () => {
    expect(required.length).toBeGreaterThan(100);
    expect(required.filter((k) => !(k in en))).toEqual([]);
  });
  it('zachovává {tokeny} z cs', () => {
    const bad = required.filter((k) => k in en && tokens(en[k]).join() !== tokens(cs[k]).join());
    expect(bad).toEqual([]);
  });
  it('žádný klíč F1 není zkopírovaná čeština (kratší hodnoty se smí shodovat jen u jmen a zkratek)', () => {
    // {tokeny} se do délky nepočítají (např. 'Model: {autor}{licence}' je v cs i en stejné)
    const same = required.filter((k) => k in en && cs[k] === en[k] && cs[k].replace(/\{[^}]+\}/g, '').trim().length > 12);
    expect(same).toEqual([]);
  });
});

describe('EN: srovnání značek je noindex', () => {
  it('hub i dvojice /znacky/srovnani/** jsou noindex, profily značek ne', () => {
    expect(isNoindexPath('en', '/znacky/srovnani/')).toBe(true);
    expect(isNoindexPath('en', '/znacky/srovnani/fendt-vs-zetor/')).toBe(true);
    expect(isNoindexPath('en', '/znacky/fendt/')).toBe(false);
    expect(isNoindexPath('en', '/znacky/')).toBe(false);
    // DE se nemění (její pravidlo je /srovnani/<x>, ne /znacky/srovnani)
    expect(isNoindexPath('de', '/znacky/srovnani/fendt-vs-zetor/')).toBe(false);
  });
});
