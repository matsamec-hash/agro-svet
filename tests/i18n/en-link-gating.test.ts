// tests/i18n/en-link-gating.test.ts
// EN launchuje /znacky a /encyklopedie bez /stroje, /hledat, /bazar, /slovnik…
// localizeInternalHref() by pro takovou sekci vrátil ČESKOU cestu a localizePath()
// tmavou /en/… stránku. canLinkToSection() je brána, kterou šablony ptají,
// jestli smí odkaz vůbec vykreslit. Starší jazyky vrací vždy true (HTML se nemění).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { canLinkToSection, STRICT_LINK_LOCALES } from '../../src/i18n/utils';
import { siteSchemaGraph, machineProductSchema } from '../../src/lib/structured-data';
import { getFooterColumns } from '../../src/i18n/nav';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('canLinkToSection', () => {
  it('cs a starší jazyky smějí odkazovat kamkoli (jejich HTML se nemění)', () => {
    for (const l of ['cs', 'sk', 'uk', 'pl', 'de'] as const) {
      for (const p of ['/stroje/', '/hledat/', '/bazar/', '/slovnik/', '/podminky-pouziti/']) {
        expect(canLinkToSection(l, p), `${l} ${p}`).toBe(true);
      }
    }
  });
  it('EN je přísné: sekce, které F1 nelaunchuje, nenabídne', () => {
    expect(STRICT_LINK_LOCALES).toEqual(['en']);
    for (const p of ['/stroje/', '/stroje/fendt/', '/hledat/', '/bazar/', '/slovnik/', '/srovnani/', '/zebricky/', '/podminky-pouziti/', '/redakce/']) {
      expect(canLinkToSection('en', p), p).toBe(false);
    }
  });
});

// Zdrojové hlídače: šablona, která odkaz do nelaunchnuté sekce vykreslí bez brány,
// by v EN vedla na češtinu. Seznam se rozšiřuje v dalších úkolech.
const GUARDS: [string, string[]][] = [
  ['src/components/Header.astro', ["canLinkToSection(locale, '/hledat/')"]],
  ['src/components/Footer.astro', [
    "canLinkToSection(locale, '/hledat/')",
    "canLinkToSection(locale, '/redakce/')",
    "canLinkToSection(locale, '/podminky-pouziti/')",
    "canLinkToSection(locale, '/zpracovani-osobnich-udaju/')",
    "canLinkToSection(locale, '/dsa-kontakt/')",
  ]],
  ['src/lib/auto-linker.ts', ['canLinkToSection(locale, e.url)']],
  ['src/pages/404.astro', ["originalLocale === 'en'", "canLinkToSection(locale, '/stroje/')", "canLinkToSection(locale, '/bazar/')", "canLinkToSection(locale, '/hledat/')"]],
  ['src/components/Footer.astro', ["canLinkToSection(locale, '/kontakt/')"]],
  ['src/components/LangSwitcher.astro', ["isNoindexPath('en', path)"]],
  ['src/pages/znacky/[slug].astro', ["canLinkToSection(locale, '/stroje/')", "canLinkToSection(locale, '/bazar/')"]],
  ['src/pages/encyklopedie/[slug].astro', ["canLinkToSection(locale, '/stroje/')", "canLinkToSection(locale, '/redakce/')"]],
  ['src/pages/encyklopedie/index.astro', ["canLinkToSection(locale, '/slovnik/')", "canLinkToSection(locale, '/stroje/')", "enc.list.introPlain"]],
];
describe('šablony hlídají odkazy do nelaunchnutých sekcí', () => {
  for (const [file, needles] of GUARDS) {
    it(file, () => {
      const src = read(file);
      for (const n of needles) expect(src, n).toContain(n);
    });
  }
});

describe('JSON-LD v EN neodkazuje do nelaunchnutých sekcí ani nenese češtinu', () => {
  const m = {
    brandName: 'Fendt', brandSlug: 'fendt', seriesName: '900 Vario', modelName: 'Fendt 942 Vario', modelSlug: 'fendt-942-vario',
    category: 'traktory', url: 'https://agro-svet.cz/en/encyklopedie/fendt-942-vario/', description: 'x', imageUrl: '/images/stroje/fendt/a.jpg',
    powerHp: 415, powerKw: 305, weightKg: 12800, yearFrom: 2020, yearTo: null, engine: 'MAN', transmission: 'Vario',
  } as any;
  const site = (l: string) => (siteSchemaGraph(l)['@graph'] as any[]).find((n) => n['@type'] === 'WebSite');
  it('WebSite: SearchAction (/hledat) jen tam, kde /hledat existuje', () => {
    expect(site('en').potentialAction).toBeUndefined();
    for (const l of ['cs', 'sk', 'pl', 'uk', 'de']) expect(site(l).potentialAction?.['@type'], l).toBe('SearchAction');
  });
  it('machineProductSchema en: anglické názvy, značka míří na /en/znacky/, nic na /stroje/ ani česky', () => {
    const j = JSON.stringify(machineProductSchema({ ...m, lang: 'en-GB' }));
    expect(j).toContain('"url":"https://agro-svet.cz/en/znacky/fendt/"');
    expect(j).toContain('"name":"Years of production"');
    expect(j).toContain('2020–present');
    expect(j.replace(/\/images\/stroje\//g, '')).not.toMatch(/\/stroje\//);
    expect(j).not.toMatch(/Výkon|Převodovka|dosud|Traktor/);
  });
  it('machineProductSchema cs/de: beze změny (Brand url na /stroje/)', () => {
    expect(JSON.stringify(machineProductSchema({ ...m, lang: 'cs-CZ' }))).toContain('"url":"https://agro-svet.cz/stroje/fendt/"');
    expect(JSON.stringify(machineProductSchema({ ...m, lang: 'de-DE' }))).toContain('"url":"https://agro-svet.cz/stroje/fendt/"');
  });
});

describe('patička', () => {
  it('EN nemá sloupec bez odkazů (osamělý nadpis)', () => {
    expect(getFooterColumns('en').filter((c) => c.links.length === 0)).toEqual([]);
  });
  it('cs a de mají sloupec Obsah s odkazy (HTML se nemění)', () => {
    for (const l of ['cs', 'de'] as const) {
      expect(getFooterColumns(l).find((c) => c.section === 'content')?.links.length, l).toBeGreaterThan(0);
    }
  });
});
