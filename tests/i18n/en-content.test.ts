// tests/i18n/en-content.test.ts
// Parita a čistota anglického obsahu (znacky-en, encyklopedie-en) proti cs zdroji.
// Běží vždy, i když je EN tmavé: obsah musí být správně dřív, než se zveřejní.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = process.cwd();
// `kategorie` je u značek zobrazovaný štítek (znacky/index.astro, DE ho překládá), u encyklopedie enum slugů.
const COLLECTIONS = [
  { name: 'znacky', cs: 'src/content/znacky', en: 'src/content/znacky-en', extraTranslatable: ['kategorie'] },
  { name: 'encyklopedie', cs: 'src/content/encyklopedie', en: 'src/content/encyklopedie-en', extraTranslatable: [] as string[] },
];

/** Klíče (kdekoli ve frontmatteru), jejichž TEXT se překládá. Cokoli jiného — slugy, čísla,
 *  URL, data, enumy, booleany — musí být v EN stejné jako v cs. */
const TRANSLATABLE = new Set([
  'popis', 'titulek', 'vykon', 'hmotnost', 'engine', 'transmission', 'seriesName', 'highlights',
  'faq', 'q', 'a', 'alt', 'youtubeTitle', 'verdikt', 'plusy', 'minusy', 'label', 'detail', 'value',
  'note', 'title', 'zeme', 'nazev', 'k', 'v', 'zdroj', 'zdrojMereni', 'revenue', 'netIncome',
  'skupiny', 'polozky', 'snapshot', 'timeline', 'financials', 'sources', 'recenze',
]);

/** Vlastní jména, která smí mít diakritiku, i když se píšou malými písmeny (obvykle žádná). */
const ALLOWED_LOWERCASE_FOREIGN: string[] = [];

type Doc = { fm: Record<string, any>; body: string; raw: string };
function parse(file: string): Doc {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: chybí frontmatter`);
  return { fm: yaml.load(m[1]) as Record<string, any>, body: m[2], raw };
}
const slugs = (dir: string) =>
  fs.existsSync(path.join(ROOT, dir))
    ? fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).sort()
    : [];

/** Vrátí seznam rozdílů ve tvaru/netextových hodnotách dvou frontmatterů. */
function diffShape(a: any, b: any, p: string, inT: boolean, out: string[], extra: string[] = []): void {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) { out.push(`${p}: jiná délka pole`); return; }
    a.forEach((x, i) => diffShape(x, b[i], `${p}[${i}]`, inT, out, extra));
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !(a instanceof Date)) {
    const ka = Object.keys(a).sort(); const kb = Object.keys(b).sort();
    if (ka.join() !== kb.join()) { out.push(`${p}: jiné klíče (${ka.join()} ≠ ${kb.join()})`); return; }
    for (const k of ka) diffShape(a[k], b[k], `${p}.${k}`, inT || TRANSLATABLE.has(k) || extra.includes(k), out, extra);
    return;
  }
  if (typeof a === 'string' && typeof b === 'string' && inT) {
    // URL uvnitř překládaného kontejneru (např. sources[].url) se NEpřekládá.
    if (/^https?:\/\//.test(a)) { if (a !== b) out.push(`${p}: URL ${a} ≠ ${b}`); return; }
    if (!b.trim()) out.push(`${p}: prázdný překlad`);
    return;
  }
  if (String(a) !== String(b)) out.push(`${p}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
}

const CZ_DIACRITICS = /[ěščřžýáíéúůďťňĚŠČŘŽÝÁÍÉÚŮĎŤŇ]/;
const FOREIGN_DIACRITICS = /[ąęłńśźżľĺŕôäöüßÄÖÜ]/;
const CZ_STOP = new Set(['jsou', 'nebo', 'jako', 'byla', 'bylo', 'ktery', 'ktera', 'ktere', 'vsak', 'tento', 'tato', 'toto', 'kdyz', 'jeho', 'jeji', 'mezi', 'jehoz']);

/** Malá písmena slov s cizí diakritikou: vlastní jména (začínají velkým písmenem) se ignorují. */
function leakedWords(text: string): string[] {
  const words = text.match(/[A-Za-zÀ-ž]+/g) ?? [];
  return words.filter((w) => {
    if (ALLOWED_LOWERCASE_FOREIGN.includes(w)) return false;
    const upperStart = w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase();
    if (!upperStart && (CZ_DIACRITICS.test(w) || FOREIGN_DIACRITICS.test(w))) return true;
    return CZ_STOP.has(w.toLowerCase());
  });
}
// Dekády: cs „30. letech“ ↔ en „1930s“. Jen tak se číslice liší, proto se zápis dekády sjednotí na „30“.
// (Století nehlídá — to je věcná kontrola vzorku, viz plán Task 6 Step 4.)
// Data: cs „16. 7. 2024“ ↔ en „16 July 2024“ (číslo měsíce se nehlídá, den a rok ano). Zápis „15. srpna 2014“ ↔ „15 August 2014“ nemá co sjednocovat.
// cs „v 20. letech 20. století“ = en „in the 1920s“ (století je v en obsaženo v „19“).
const digitRuns = (s: string, en = false) =>
  ((en
    ? s.replace(/\b1[89](\d0)s\b/g, '$1').replace(/\b(\d{1,2}) (?:January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})\b/g, '$1 $2')
    : s.replace(/\b(\d0)\. (?:letech|léta|let|letý) \d+\. století/g, '$1').replace(/\b(\d{1,2})\. \d{1,2}\. (\d{4})\b/g, '$1 $2')
  ).match(/\d+/g) ?? []).sort().join(',');

for (const c of COLLECTIONS) {
  describe(`${c.name}-en: parita a čistota proti cs`, () => {
    const csSlugs = slugs(c.cs);
    it('stejné slugy jako cs', () => {
      expect(slugs(c.en)).toEqual(csSlugs);
    });
    for (const slug of csSlugs) {
      const enFile = path.join(ROOT, c.en, `${slug}.md`);
      if (!fs.existsSync(enFile)) continue; // chybějící soubor hlásí test výše
      describe(slug, () => {
        const cs = parse(path.join(ROOT, c.cs, `${slug}.md`));
        const en = parse(enFile);
        it('frontmatter: stejné klíče, čísla, URL, slugy a enumy; texty neprázdné', () => {
          const out: string[] = [];
          diffShape(cs.fm, en.fm, '', false, out, c.extraTranslatable);
          expect(out).toEqual([]);
        });
        it('tělo: stejný počet nadpisů, řádků tabulek a stejné cíle odkazů', () => {
          const n = (s: string, r: RegExp) => (s.match(r) ?? []).length;
          expect(n(en.body, /^#{2,6} /gm)).toBe(n(cs.body, /^#{2,6} /gm));
          expect(n(en.body, /^\|/gm)).toBe(n(cs.body, /^\|/gm));
          const links = (s: string) => [...s.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).sort();
          expect(links(en.body)).toEqual(links(cs.body));
        });
        it('žádná nová ani ztracená čísla (posloupnosti číslic jsou stejné)', () => {
          expect(digitRuns(en.raw, true)).toBe(digitRuns(cs.raw));
        });
        it('rozsah těla odpovídá originálu (0,6–1,4×)', () => {
          const r = en.body.length / Math.max(cs.body.length, 1);
          expect(r, `poměr ${r.toFixed(2)}`).toBeGreaterThan(0.6);
          expect(r, `poměr ${r.toFixed(2)}`).toBeLessThan(1.4);
        });
        it('anglicky: žádná čeština/němčina/polština, žádné Kč ani PS', () => {
          // URL (např. cs.wikipedia.org/wiki/Škoda) se nekontrolují, jsou beze změny a hlídá je test frontmatteru.
          // Název webu „agro-svět“ (s „ě“) je značka, ne česká věta.
          expect(leakedWords(en.raw.replace(/https?:\/\/\S+/g, ' ').replace(/agro-svět/g, 'agro-svet')), 'uniklá slova').toEqual([]);
          expect(en.raw).not.toMatch(/\bKč\b/);
          expect(en.raw).not.toMatch(/\d\s*PS\b/);
        });
      });
    }
  });
}
