import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// Migrace 030: anon i authenticated vidí v bazar_listings všechny sloupce KROMĚ phone a email
// a do bazar_listings / bazar_images nesmí zapisovat (TOP zdarma). Kontakt prodejce čte jen
// server přes service_role (detail inzerátu). Kdyby kód pod anon klíčem začal číst phone,
// email nebo `*`, stránka by na produkci spadla na 42501. Tenhle test to chytí dřív.

const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src');

function soubory(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return soubory(p);
    return /\.(ts|astro|mjs|js)$/.test(name) && !/\.test\./.test(name) ? [p] : [];
  });
}

const vse = soubory(SRC).map((p) => ({ cesta: relative(ROOT, p), kod: readFileSync(p, 'utf8') }));

// Soubor pracuje s klientem pod veřejným klíčem (anon, nebo prohlížeč s JWT = authenticated).
const VEREJNY_KLIENT = /createAnonClient|getSupabaseBrowser|PUBLIC_SUPABASE_ANON_KEY|createClient\(\s*cfg\./;

type Dotaz = { cesta: string; tabulka: string; operace: string; sloupce: string | null };

function dotazy(cesta: string, kod: string): Dotaz[] {
  const out: Dotaz[] = [];
  const re = /\.from\(\s*['"`](bazar_listings|bazar_images)['"`]\s*\)\s*\.(select|insert|update|upsert|delete)\(\s*(?:(['"`])([\s\S]*?)\3)?/g;
  for (const m of kod.matchAll(re)) {
    out.push({ cesta, tabulka: m[1], operace: m[2], sloupce: m[4] ?? null });
  }
  return out;
}

const verejneSoubory = vse.filter((f) => VEREJNY_KLIENT.test(f.kod) && !f.cesta.startsWith('src/lib/supabase'));
const verejneDotazy = verejneSoubory.flatMap((f) => dotazy(f.cesta, f.kod));

describe('bazar: kontakt prodejce jen přes server (migrace 030)', () => {
  it('najde aspoň známá čtení pod anon klíčem (test opravdu něco kontroluje)', () => {
    const cesty = new Set(verejneDotazy.filter((d) => d.tabulka === 'bazar_listings').map((d) => d.cesta));
    expect(cesty).toContain('src/components/home/FreshBazarListings.astro');
    expect(cesty).toContain('src/lib/sitemap-entries.ts');
    expect(cesty).toContain('src/pages/hledat.astro');
  });

  it('pod anon klíčem se bazar_listings čte jen výčtem sloupců bez phone, email a *', () => {
    const spatne = verejneDotazy
      .filter((d) => d.tabulka === 'bazar_listings' && d.operace === 'select')
      .filter((d) => d.sloupce === null || /\*|\bphone\b|\bemail\b/.test(d.sloupce))
      .map((d) => `${d.cesta}: select(${d.sloupce ?? '<není literál>'})`);
    expect(spatne).toEqual([]);
  });

  it('pod anon klíčem se do bazar_listings ani bazar_images nezapisuje', () => {
    const zapisy = verejneDotazy
      .filter((d) => d.operace !== 'select')
      .map((d) => `${d.cesta}: ${d.tabulka}.${d.operace}`);
    expect(zapisy).toEqual([]);
  });

  it('detail inzerátu čte kontakt přes server klient', () => {
    const detail = vse.find((f) => f.cesta === 'src/pages/bazar/[id].astro')!;
    expect(detail.kod).toMatch(/const supabase = createServerClient\(\)/);
    expect(detail.kod).not.toMatch(VEREJNY_KLIENT);
    expect(detail.kod).toMatch(/\bphone, email\b/);
  });

  it('bazar_extend_featured volá jen kód se server klientem', () => {
    const volajici = vse.filter((f) => /\.rpc\(\s*['"`]bazar_extend_featured['"`]/.test(f.kod));
    expect(volajici.length).toBeGreaterThan(0);
    for (const f of volajici) {
      expect(f.kod, f.cesta).toMatch(/createServerClient\(\)/);
      expect(f.kod, f.cesta).not.toMatch(VEREJNY_KLIENT);
    }
  });
});
