// tests/i18n/en-link-gating.test.ts
// EN launchuje /znacky a /encyklopedie bez /stroje, /hledat, /bazar, /slovnik…
// localizeInternalHref() by pro takovou sekci vrátil ČESKOU cestu a localizePath()
// tmavou /en/… stránku. canLinkToSection() je brána, kterou šablony ptají,
// jestli smí odkaz vůbec vykreslit. Starší jazyky vrací vždy true (HTML se nemění).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { canLinkToSection, STRICT_LINK_LOCALES } from '../../src/i18n/utils';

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
