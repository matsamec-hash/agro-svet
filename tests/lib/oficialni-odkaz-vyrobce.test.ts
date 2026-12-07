import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllBrands } from '../../src/lib/stroje';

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

  it('text tlačítka existuje ve všech jazycích', async () => {
    for (const loc of LOCALES) {
      const mod: any = await import(`../../src/i18n/ui/${loc}.ts`);
      const dict = mod.default ?? Object.values(mod)[0];
      expect(dict['cat.s.d.officialPage'], loc).toBeTruthy();
    }
  });
});
