import { describe, it, expect } from 'vitest';
import { isBazarClosedPage, isBazarClosedApi, BAZAR_BRZY_PATH } from './bazar-brzy';
import { BAZAR_OTEVRENO } from './config';

describe('pozastavený bazar', () => {
  it('je ve výchozím stavu zavřený', () => {
    expect(BAZAR_OTEVRENO).toBe(false);
  });

  it('zavírá výpis, detail, kategorie, mapu, registraci i formuláře', () => {
    for (const p of [
      '/bazar', '/bazar/', '/bazar/mapa/', '/bazar/kategorie/traktory/', '/bazar/kraj/jihocesky/',
      '/bazar/123e4567-e89b-12d3-a456-426614174000/', '/bazar/novy/', '/bazar/moje/', '/bazar/profil/',
      '/bazar/registrace/', '/bazar/prevzit/abc/', '/bazar/prodejce/jan/', '/bazar/topovani/', '/bazar/sledovani/',
    ]) {
      expect(isBazarClosedPage(p), p).toBe(true);
    }
  });

  it('nechává otevřené přihlášení, odhlášení, pravidla, hlášení a stránku Otvíráme brzy', () => {
    for (const p of [
      '/bazar/prihlaseni/', '/bazar/prihlaseni', '/bazar/auth/callback/', '/bazar/auth/odkaz/',
      '/bazar/odhlaseni/', '/bazar/pravidla/', '/bazar/nahlasit/', BAZAR_BRZY_PATH,
    ]) {
      expect(isBazarClosedPage(p), p).toBe(false);
    }
  });

  it('nesahá na nic mimo /bazar (admin, fotosoutěž, katalog, podobný prefix)', () => {
    for (const p of ['/', '/stroje/', '/admin/bazar/', '/admin/bazar/seed/', '/fotosoutez/', '/bazarek/', '/novinky/bazar-hal/']) {
      expect(isBazarClosedPage(p), p).toBe(false);
    }
  });

  it('zavírá zapisující API, ale ne přihlášení, hlášení a odhlášení z odběru', () => {
    for (const p of ['/api/bazar/upload', '/api/bazar/upload/', '/api/bazar/saved-searches/create', '/api/bazar/views/abc', '/api/bazar/featured/request']) {
      expect(isBazarClosedApi(p), p).toBe(true);
    }
    for (const p of ['/api/bazar/me', '/api/bazar/session', '/api/bazar/password', '/api/bazar/reports',
      '/api/bazar/saved-searches/unsubscribe', '/api/bazar/saved-searches/confirm', '/api/cron/bazar-reconcile', '/api/cron/saved-search-digest']) {
      expect(isBazarClosedApi(p), p).toBe(false);
    }
  });

  it('při otevřeném bazaru nezavírá nic', () => {
    expect(isBazarClosedPage('/bazar/', true)).toBe(false);
    expect(isBazarClosedPage('/bazar/novy/', true)).toBe(false);
    expect(isBazarClosedApi('/api/bazar/upload', true)).toBe(false);
  });
});

describe('pozastavený bazar: žádná zavřená stránka nesmí být prerenderovaná', () => {
  // Prerenderované stránky Node adapter servíruje jako statické HTML mimo middleware,
  // takže by je zavření bazaru (middleware) nezachytilo a zůstaly by veřejně dostupné.
  it('žádná /bazar stránka se zavřenou cestou nemá `prerender = true`', async () => {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    const { join, relative } = await import('node:path');
    const root = join(process.cwd(), 'src/pages/bazar');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (name.endsWith('.astro') || name.endsWith('.ts')) files.push(full);
      }
    };
    walk(root);
    const offenders = files
      .filter((f) => /export const prerender\s*=\s*true/.test(readFileSync(f, 'utf-8')))
      .map((f) => '/bazar/' + relative(root, f).replace(/(\/)?index\.(astro|ts)$/, '').replace(/\.(astro|ts)$/, '') + '/')
      .filter((route) => isBazarClosedPage(route.replace(/\/+/g, '/')));
    expect(offenders).toEqual([]);
  });
});
