import { describe, it, expect } from 'vitest';
import { formatZaber } from '../../src/lib/zaber-format';
import { getAllModels } from '../../src/lib/stroje';

describe('formatZaber — rozsah pracovního záběru', () => {
  it('rozsah ukáže jako min–max s desetinnou čárkou podle jazyka', () => {
    expect(formatZaber({ pracovni_zaber_min_m: 3, pracovni_zaber_m: 9 })).toBe('3–9');
    expect(formatZaber({ pracovni_zaber_min_m: 4.1, pracovni_zaber_m: 6.4 }, 'cs-CZ')).toBe('4,1–6,4');
    expect(formatZaber({ pracovni_zaber_min_m: 4.1, pracovni_zaber_m: 6.4 }, 'de-DE')).toBe('4,1–6,4');
  });
  it('čtvrtmetry se nezaokrouhlují (SWIFTERDISC XN 1,75 m, XO_PROFI 6,25–7,25 m)', () => {
    expect(formatZaber({ pracovni_zaber_min_m: 1.75, pracovni_zaber_m: 6 })).toBe('1,75–6');
    expect(formatZaber({ pracovni_zaber_min_m: 6.25, pracovni_zaber_m: 7.25 }, 'de-DE')).toBe('6,25–7,25');
  });
  it('bez dolní meze nebo se stejnou mezí je to jedna hodnota', () => {
    expect(formatZaber({ pracovni_zaber_m: 7 })).toBe('7');
    expect(formatZaber({ pracovni_zaber_min_m: 7, pracovni_zaber_m: 7 })).toBe('7');
  });
  it('bez záběru vrací null', () => {
    expect(formatZaber({})).toBeNull();
    expect(formatZaber({ pracovni_zaber_min_m: 3 })).toBeNull();
  });
});

describe('katalog strojů — dolní mez záběru', () => {
  it('dolní mez je vždy menší než horní a horní mez existuje', () => {
    const bad = getAllModels('cs').filter((m) => {
      const min = m.pracovni_zaber_min_m;
      return min != null && (m.pracovni_zaber_m == null || min >= m.pracovni_zaber_m);
    });
    expect(bad.map((m) => m.slug)).toEqual([]);
  });
});
