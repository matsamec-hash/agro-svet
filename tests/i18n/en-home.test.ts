// tests/i18n/en-home.test.ts
// EN homepage (HomeEn.astro). F0 = tmavě: jen hero, žádné karty sekcí, žádná databáze.
// Karty přibývají s fázemi F1/F2/F3 — zapisují se jako literály `href: '/en/…'`,
// protože tests/i18n/launched-reachable.test.ts parsuje právě tenhle tvar.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const home = fs.readFileSync(path.join(root, 'src/components/home/HomeEn.astro'), 'utf8');
const index = fs.readFileSync(path.join(root, 'src/pages/index.astro'), 'utf8');
// Kód bez komentářů (komentáře smí být česky a smí zmiňovat `href: '/en/…'`)
// a samotná šablona (vše za druhým `---`), ve které žije text pro čtenáře.
const code = home.replace(/^\s*\/\/.*$/gm, '');
const template = home.split(/^---$/m).slice(2).join('---');

describe('HomeEn', () => {
  it('nemá žádné karty sekcí ve F0 (launched-reachable by je odmítl)', () => {
    expect([...code.matchAll(/href:\s*'\/en\/[^']*'/g)]).toEqual([]);
  });
  it('nesahá do databáze ani na články (EN nemá překlady článků)', () => {
    expect(code).not.toMatch(/createAnonClient|fetchTranslatedArticleIds|supabase/i);
  });
  it('title a popisek jsou anglicky', () => {
    expect(home).toMatch(/title="[^"]*[Aa]gricultural/);
    expect(home).toMatch(/description="[^"]*English/);
  });
  it('text pro čtenáře neobsahuje českou ani německou diakritiku (kromě značky agro-svět)', () => {
    const FORBIDDEN = /[ěřůĚŘŮąęłńśźżľĺŕôäöüßÄÖÜ]/;
    const visible = (template + code.match(/(title|description)="[^"]*"/g)?.join(' ')).replace(/agro-svět/g, '');
    expect(visible).not.toMatch(FORBIDDEN);
  });
});

describe('index.astro pro EN', () => {
  it('importuje HomeEn a pro locale en přeskakuje feed článků', () => {
    expect(index).toContain("import HomeEn from '../components/home/HomeEn.astro'");
    expect(index).toContain("const isEn = locale === 'en';");
    expect(index).toMatch(/if \(!isUk && !isPl && !isSk && !isDe && !isEn\)/);
    expect(index).toContain('isEn ? <HomeEn />');
  });
});
