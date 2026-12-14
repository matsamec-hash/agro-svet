import { describe, it, expect } from 'vitest';
import { articleDates } from '../../src/lib/article-dates';

// Časy volené daleko od půlnoci, ať test nezávisí na pásmu stroje.
const PUB = '2026-10-20T12:25:07.721+00:00';

describe('articleDates', () => {
  it('bez last_updated_at: dateModified = published_at, štítek se neukáže', () => {
    for (const lu of [null, undefined, '']) {
      const d = articleDates(PUB, lu, 'cs-CZ');
      expect(d.dateModified).toBe(PUB);
      expect(d.lastUpdated).toBeNull();
      expect(d.updatedLabel).toBeNull();
      expect(d.showUpdated).toBe(false);
    }
  });

  it('pozdější aktualizace v jiný den: dateModified i štítek podle last_updated_at', () => {
    const lu = '2026-12-12T12:28:27.875+00:00';
    const d = articleDates(PUB, lu, 'cs-CZ');
    expect(d.dateModified).toBe(lu);
    expect(d.lastUpdated).toBe(lu);
    expect(d.updatedLabel).toBe('12. prosince 2026');
    expect(d.showUpdated).toBe(true);
  });

  it('last_updated_at o pár sekund dřív než published_at (generace-porevolucnich-farmaru): ignorovat', () => {
    const d = articleDates('2026-07-28T12:35:53.558+00:00', '2026-07-28T12:35:00+00:00', 'cs-CZ');
    expect(d.dateModified).toBe('2026-07-28T12:35:53.558+00:00');
    expect(d.showUpdated).toBe(false);
  });

  it('aktualizace téhož dne po vydání: dateModified je pozdější čas, štítek ne', () => {
    const lu = '2026-10-20T15:00:00+00:00';
    const d = articleDates(PUB, lu, 'cs-CZ');
    expect(d.dateModified).toBe(lu);
    expect(d.showUpdated).toBe(false);
  });

  it('štítek se formátuje v jazyce stránky', () => {
    const lu = '2026-12-12T12:28:27.875+00:00';
    expect(articleDates(PUB, lu, 'de-DE').updatedLabel).toBe('12. Dezember 2026');
    expect(articleDates(PUB, lu, 'pl-PL').updatedLabel).toBe('12 grudnia 2026');
  });
});
