import { describe, it, expect } from 'vitest';
import { getAllBrands } from '../../src/lib/stroje';

// Parametry ověřené proti bednar.com (WP REST API /wp-json/wp/v2/produkt, pole acf, a stránky
// modelů – tabulka „Technická data“). 7. 12. 2026 opraveno 18 modelů (dřívější čísla vygeneroval
// skript „z představy o produktech“), 7. 12. 2026 večer doplněno dalších 31 modelů (21 nových řad).
// [záběr min, záběr max, příkon HP min, příkon HP max, závěs]; null = web údaj neuvádí
// (zásobníky a secí jednotka nemají záběr ani příkon).
// Typ závěsu: jen oko/K80/koule = tazeny; pravítko kat. + oko = poloneseny; jen tříbodový = neseny;
// bez tabulky podle nadpisu stránky (Mounted / Semi-Mounted / Trailed); bez opory na webu = null.
// Výjimka: řady, jejichž popis uvádí „tažené“ (OMEGA OO, SWIFTER SO, ATLAS AO), drží typ sourozence
// i při pravítku kat. + oku (SO_PROFI, OO_FL GEN II).
const OVERENO: Record<string, [number | null, number | null, number | null, number | null, string | null]> = {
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
  'ferti-box-fb': [null, null, null, null, 'neseny'],
  // nové řady (7. 12. 2026 večer)
  'swifterdisc-xn': [1.75, 6, 60, 200, 'neseny'],
  'swifterdisc-xn-z': [4, 6, 120, 200, 'neseny'],
  'swifterdisc-xo-f': [4, 7.2, 140, 340, 'poloneseny'],
  'swifterdisc-xo-profi': [6.25, 7.25, 250, 350, 'poloneseny'],
  'swifterdisc-xe': [10, 12.4, 350, 500, 'tazeny'],
  'swifterdisc-xe-profi': [10.4, 12.4, 350, 500, 'tazeny'],
  'swifterdisc-xe-mega': [14.4, 18.4, 400, 650, 'tazeny'],
  'kator-kn': [3, 8, 70, 430, 'neseny'],
  'actros-ro': [3, 3.8, 180, 370, 'poloneseny'],
  'actros-ro-gen-ii': [3, 3.8, 180, 400, 'poloneseny'],
  'terraduo-dn': [3, 4, 150, 350, 'neseny'],
  'terrastrip-zn': [null, 5.6, 300, 460, 'neseny'],
  'roto-master-rmn': [6, 12.4, 90, 200, null],
  'striegel-pro-pn': [6, 9, 80, 220, null],
  'striegel-pro-pe': [null, 12, 230, 350, 'tazeny'],
  'tillcut-te': [7.5, 12.5, 150, 360, 'tazeny'],
  'speed-chop-sc-f': [3, 6, 90, 200, 'neseny'],
  'galaxy-ge': [6.3, 12.3, 80, 250, 'tazeny'],
  'matador-mo': [4.5, 6, 210, 400, 'poloneseny'],
  'directo-no': [6, 8, 200, 360, null],
  'directo-ne': [null, 12, 250, 350, 'tazeny'],
  'efecta-ce': [null, 12, 300, 450, 'tazeny'],
  'girona-gn': [null, 6, 150, 200, 'neseny'],
  'katara-kn-s': [null, 6, 280, 430, 'neseny'],
  'soniq-on': [null, 3, 120, 180, 'neseny'],
  'seed-box-sb': [null, null, null, null, 'neseny'],
  'ferti-cart-fc': [null, null, null, null, 'tazeny'],
  'combo-system-cs': [null, null, null, null, 'tazeny'],
  'alfa-drill': [null, null, null, null, null],
  'mulcher-mz': [4.5, 5.8, 120, 200, 'poloneseny'],
  'mulcher-mm': [null, 7, 200, 230, 'poloneseny'],
  // varianty stávajících řad (7. 12. 2026 noc); RN_PROFI: web neuvádí typ závěsu ani tříbodový závěs → null
  'terraland-tn-profi': [3, 4, 230, 360, 'neseny'],
  'swifter-so-profi': [5, 6, 140, 230, 'tazeny'],
  'swifter-se': [8, 12, 220, 380, 'tazeny'],
  'versatill-vn-l': [4.1, 5.85, 100, 200, 'neseny'],
  'versatill-vo-profi': [6, 7.5, 200, 400, 'poloneseny'],
  'row-master-rn-s': [6, 12.4, 80, 250, 'neseny'],
  'row-master-rn-profi': [4.8, 9.6, 100, 250, null],
  'omega-oo-fl-gen-ii': [6, 6, 250, 400, 'tazeny'],
  'atlas-ae-l': [12.4, 12.4, 500, 650, 'tazeny'],
  'ferti-box-fb-f': [null, null, null, null, 'neseny'],
};

const bednar = getAllBrands('cs').find((b) => b.slug === 'bednar')!;
const models = Object.values(bednar.categories ?? {}).flatMap((c: any) => c.series.flatMap((s: any) => s.models)) as any[];

describe('Bednar: parametry modelů odpovídají webu výrobce', () => {
  for (const [slug, [zmin, zmax, hmin, hmax, typ]] of Object.entries(OVERENO)) {
    it(slug, () => {
      const m = models.find((x) => x.slug === slug);
      expect(m, `model ${slug} chybí v katalogu`).toBeTruthy();
      expect(m.pracovni_zaber_m ?? null).toBe(zmax);
      expect(m.pracovni_zaber_min_m ?? zmax).toBe(zmin ?? zmax);
      expect(m.prikon_traktor_hp_min ?? null).toBe(hmin);
      expect(m.prikon_traktor_hp_max ?? null).toBe(hmax);
      expect(m.typ_zavesu ?? null).toBe(typ);
    });
  }

  it('modely, které výrobce nemá, v katalogu nejsou (ATLAS AM)', () => {
    expect(models.find((x) => x.slug === 'atlas-am')).toBeUndefined();
  });

  it('každý katalogový model je v tomto seznamu ověřených (nový model = ověřit na bednar.com)', () => {
    const slugs = models.map((m) => m.slug).sort();
    expect(slugs).toEqual(Object.keys(OVERENO).sort());
  });

  it('každý model má odkaz na stránku výrobce a fotku se svolením', () => {
    for (const m of models) {
      expect(m.url, `${m.slug}: url`).toMatch(/^https:\/\/www\.bednar\.com\//);
      expect(m.image_url, `${m.slug}: image_url`).toMatch(/^\/images\/stroje\/bednar\/bednar-.+\.webp$/);
      expect(m.image_license, `${m.slug}: image_license`).toBe('Se svolením výrobce');
    }
  });
});
