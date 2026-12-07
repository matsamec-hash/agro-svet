import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { getAllBrands, getAllModels } from '../../src/lib/stroje';
import { creditFor } from '../../src/lib/photo-credit';

const MODEL_PAGE = readFileSync('src/pages/stroje/[brand]/[series]/[model]/index.astro', 'utf8');
const LOCALES = ['cs', 'sk', 'pl', 'de', 'uk'];

describe('odkaz na stránku modelu u výrobce (Bednar)', () => {
  it('každý Bednar model s `url` míří na https a host brand.website (jinak se odkaz neukáže)', () => {
    const bednar = getAllBrands('cs').find((b) => b.slug === 'bednar');
    expect(bednar?.website).toBeTruthy();
    const host = new URL(bednar!.website!).host;
    const models = Object.values(bednar!.categories ?? {}).flatMap((c: any) => c.series.flatMap((s: any) => s.models));
    const sUrl = models.filter((m: any) => m.url);
    expect(sUrl.length).toBeGreaterThanOrEqual(15);
    for (const m of sUrl as any[]) {
      const u = new URL(m.url);
      expect(u.protocol, m.slug).toBe('https:');
      expect(u.host, m.slug).toBe(host);
    }
  });

  it('šablona: odkaz je dofollow (bez nofollow/sponsored), jen pro Bednar, s hostem hlídaným proti brand.website', () => {
    const blok = MODEL_PAGE.slice(MODEL_PAGE.indexOf('{officialUrl && ('));
    const a = blok.slice(0, blok.indexOf('</a>'));
    expect(a).toContain('rel="noopener"');
    expect(a).not.toMatch(/nofollow|sponsored/);
    expect(MODEL_PAGE).toContain("new Set(['bednar'])");
    expect(MODEL_PAGE).toContain('u.host === new URL(brand.website).host');
  });

  it('fotky v kartách modelů na /znacky/bednar/: zmenšeniny existují, kredit se dohledá a top 12 fotky má všechny', () => {
    const bednar = getAllModels('cs')
      .filter((m) => m.brand_slug === 'bednar')
      .sort((a, b) => (b.power_hp ?? 0) - (a.power_hp ?? 0))
      .slice(0, 12);
    expect(bednar).toHaveLength(12);
    for (const m of bednar) {
      expect(m.image_url, m.slug).toMatch(/^\/images\/stroje\/bednar\/.+\.webp$/);
      const base = `public${m.image_url}`;
      for (const w of [400, 800]) {
        expect(existsSync(base.replace(/\.webp$/, `__v-w${w}.webp`)), `${m.slug} w${w}`).toBe(true);
      }
      const c = creditFor(m.image_url);
      expect(c?.author, m.slug).toBe('Využito se svolením společnosti Bednar fmt');
      expect(c?.license, m.slug).toBe('Se svolením výrobce');
    }
  });

  it('šablona značky: fotky v kartách jen když je mají všechny zobrazené modely, kredit jde do bloku Fotografie', () => {
    const src = readFileSync('src/pages/znacky/[slug].astro', 'utf8');
    expect(src).toContain('catalogTop.every((m) => !!m.image_url');
    expect(src).toMatch(/<PhotoCredits images=\{\[[^\n]*catalogPhotos \? catalogTop\.map/);
  });

  it('text tlačítka existuje ve všech jazycích', async () => {
    for (const loc of LOCALES) {
      const mod: any = await import(`../../src/i18n/ui/${loc}.ts`);
      const dict = mod.default ?? Object.values(mod)[0];
      expect(dict['cat.s.d.officialPage'], loc).toBeTruthy();
    }
  });
});
