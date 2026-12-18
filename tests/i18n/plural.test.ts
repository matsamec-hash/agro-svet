import { describe, it, expect } from 'vitest';
import { tf, plural } from '../../src/i18n/utils';

describe('tf (interpolace)', () => {
  it('nahradí {token} parametrem', () => {
    // klíč 'test.greet' musí existovat ve slovníku; pro test použijeme reálný přidaný klíč
    expect(tf('cs', 'cat.foundedIn', { country: 'Německo' })).toBe('založeno · Německo');
    expect(tf('sk', 'cat.foundedIn', { country: 'Nemecko' })).toBe('založené · Nemecko');
  });
  it('nezná-li klíč, vrátí klíč (po fallbacku)', () => {
    expect(tf('cs', 'nonexistent.key', {})).toBe('nonexistent.key');
  });
});

describe('plural (cs/sk 1 / 2-4 / 5+)', () => {
  it('cs vybírá správný tvar', () => {
    expect(plural('cs', 1, { one: 'model', few: 'modely', many: 'modelů' })).toBe('model');
    expect(plural('cs', 3, { one: 'model', few: 'modely', many: 'modelů' })).toBe('modely');
    expect(plural('cs', 5, { one: 'model', few: 'modely', many: 'modelů' })).toBe('modelů');
    expect(plural('cs', 0, { one: 'model', few: 'modely', many: 'modelů' })).toBe('modelů');
  });
  it('sk používá stejné schéma', () => {
    expect(plural('sk', 1, { one: 'model', few: 'modely', many: 'modelov' })).toBe('model');
    expect(plural('sk', 2, { one: 'model', few: 'modely', many: 'modelov' })).toBe('modely');
    expect(plural('sk', 8, { one: 'model', few: 'modely', many: 'modelov' })).toBe('modelov');
  });
});

describe('plural — uk (východoslovanská pravidla: one / few / many s mod-100 výjimkami)', () => {
  const f = { one: 'модель', few: 'моделі', many: 'моделей' };
  it('one: n%10==1 & n%100!=11', () => {
    expect(plural('uk', 1, f)).toBe('модель');
    expect(plural('uk', 21, f)).toBe('модель');
    expect(plural('uk', 101, f)).toBe('модель');
  });
  it('few: n%10 in 2..4 & n%100 not in 12..14', () => {
    expect(plural('uk', 2, f)).toBe('моделі');
    expect(plural('uk', 3, f)).toBe('моделі');
    expect(plural('uk', 4, f)).toBe('моделі');
    expect(plural('uk', 22, f)).toBe('моделі');
    expect(plural('uk', 34, f)).toBe('моделі');
  });
  it('many: zbytek vč. 0, 5–20, 11–14, x5–x9', () => {
    expect(plural('uk', 0, f)).toBe('моделей');
    expect(plural('uk', 5, f)).toBe('моделей');
    expect(plural('uk', 11, f)).toBe('моделей'); // n%100==11 → many i když n%10==1
    expect(plural('uk', 12, f)).toBe('моделей');
    expect(plural('uk', 14, f)).toBe('моделей');
    expect(plural('uk', 25, f)).toBe('моделей');
    expect(plural('uk', 111, f)).toBe('моделей');
  });
});

describe('plural — en (dvojtvarost: 1 = singulár, vše ostatní vč. 0 = plurál)', () => {
  // `few` je schválně jiný text: 2–4 se v en NESMÍ chovat jako v cs.
  const f = { one: 'machine', few: 'FEW-NESMI-PROJIT', many: 'machines' };
  it('1 = singulár, ostatní plurál', () => {
    expect(plural('en', 1, f)).toBe('machine');
    expect(plural('en', 0, f)).toBe('machines');
    expect(plural('en', 2, f)).toBe('machines');
    expect(plural('en', 5, f)).toBe('machines');
    expect(plural('en', 21, f)).toBe('machines');
  });
});

describe('plural — pl (polská pravidla = stejná jako uk: one / few / many)', () => {
  const f = { one: 'model', few: 'modele', many: 'modeli' };
  it('one: n%10==1 & n%100!=11', () => {
    expect(plural('pl', 1, f)).toBe('model');
    expect(plural('pl', 21, f)).toBe('model');
  });
  it('few: n%10 in 2..4 & n%100 not in 12..14', () => {
    expect(plural('pl', 2, f)).toBe('modele');
    expect(plural('pl', 22, f)).toBe('modele');
    expect(plural('pl', 23, f)).toBe('modele');
  });
  it('many: zbytek vč. 0, 5, 11–14', () => {
    expect(plural('pl', 0, f)).toBe('modeli');
    expect(plural('pl', 5, f)).toBe('modeli');
    expect(plural('pl', 11, f)).toBe('modeli');
    expect(plural('pl', 12, f)).toBe('modeli');
    expect(plural('pl', 25, f)).toBe('modeli');
  });
});
