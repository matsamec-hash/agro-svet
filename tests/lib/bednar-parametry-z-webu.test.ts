import { describe, it, expect } from 'vitest';
import { getAllBrands } from '../../src/lib/stroje';

// Parametry ověřené 7. 12. 2026 proti bednar.com (WP REST API /wp-json/wp/v2/produkt, pole acf,
// a stránky modelů). Dřívější čísla vygeneroval skript „z představy o produktech“ a nesedela.
// [záběr min, záběr max, příkon HP min, příkon HP max, závěs]
const OVERENO: Record<string, [number | null, number | null, number | null, number | null, string]> = {
  'omega-oo': [3, 9, 120, 500, 'tazeny'],
  'omega-oo-fl': [4, 9, 180, 500, 'tazeny'],
  'corsa-cn': [6, 9, 150, 250, 'neseny'],
  'terraland-tn': [3, 4, 70, 350, 'neseny'],
  'terraland-to': [4, 6.4, 320, 600, 'poloneseny'],
  'terraland-do': [4.1, 6.4, 380, 620, 'tazeny'],
  'swifter-so': [4, 8, 120, 230, 'tazeny'],
  'swifter-sm': [14, 18, 400, 600, 'tazeny'],
  'swifter-sn': [3, 5, 100, 200, 'neseny'],
  'atlas-ao': [5, 7, 250, 400, 'tazeny'],
  'atlas-an': [3, 3.5, 150, 260, 'neseny'],
  'atlas-ae': [10.4, 12.4, 450, 650, 'tazeny'],
  'fenix-fn': [3, 4, 150, 255, 'neseny'],
  'fenix-fo': [4, 7.9, 200, 620, 'poloneseny'],
  'versatill-vo': [5.8, 7.5, 200, 400, 'poloneseny'],
  'strip-master-en': [4.8, 6, 180, 400, 'neseny'],
  'row-master-rn': [4.8, 9.6, 60, 150, 'neseny'],
  'v-presspack-vt': [7, 7, 200, 650, 'tazeny'],
};

const bednar = getAllBrands('cs').find((b) => b.slug === 'bednar')!;
const models = Object.values(bednar.categories ?? {}).flatMap((c: any) => c.series.flatMap((s: any) => s.models)) as any[];

describe('Bednar: parametry modelů odpovídají webu výrobce', () => {
  for (const [slug, [zmin, zmax, hmin, hmax, typ]] of Object.entries(OVERENO)) {
    it(slug, () => {
      const m = models.find((x) => x.slug === slug);
      expect(m, `model ${slug} chybí v katalogu`).toBeTruthy();
      expect(m.pracovni_zaber_m).toBe(zmax);
      expect(m.pracovni_zaber_min_m ?? zmax).toBe(zmin ?? zmax);
      expect(m.prikon_traktor_hp_min).toBe(hmin);
      expect(m.prikon_traktor_hp_max).toBe(hmax);
      expect(m.typ_zavesu).toBe(typ);
    });
  }

  it('FERTI-BOX FB (zásobník) nemá vymyšlený záběr ani příkon', () => {
    const m = models.find((x) => x.slug === 'ferti-box-fb');
    expect(m.pracovni_zaber_m ?? null).toBeNull();
    expect(m.prikon_traktor_hp_min ?? null).toBeNull();
    expect(m.typ_zavesu).toBe('neseny');
  });

  it('modely, které výrobce nemá, v katalogu nejsou (ATLAS AM)', () => {
    expect(models.find((x) => x.slug === 'atlas-am')).toBeUndefined();
  });

  it('každý katalogový model je v tomto seznamu ověřených (nový model = ověřit na bednar.com)', () => {
    const slugs = models.map((m) => m.slug).sort();
    expect(slugs).toEqual([...Object.keys(OVERENO), 'ferti-box-fb'].sort());
  });
});
