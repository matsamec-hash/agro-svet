// Pozastavený bazar: které cesty se při BAZAR_OTEVRENO = false zavírají.
// Vlajka a důvody: viz lib/config.ts. Čistá funkce bez závislostí, ať jde testovat.

import { BAZAR_OTEVRENO } from './config';

/** Kam se zavřený bazar přepíše (renderuje se přes rewrite, URL navenek zůstává). */
export const BAZAR_BRZY_PATH = '/bazar/brzy/';

// Druhý segment pod /bazar/, který zůstává otevřený i při pozastavení:
// - prihlaseni, auth, odhlaseni: přihlášení do adminu a fotosoutěže vede přes /bazar/prihlaseni/,
// - pravidla: právní text, na který odkazují Podmínky použití,
// - nahlasit: hlášení závadného obsahu (DSA čl. 16),
// - brzy: samotná stránka „Otvíráme brzy".
const OPEN_SEGMENTS = new Set(['prihlaseni', 'auth', 'odhlaseni', 'pravidla', 'nahlasit', 'brzy']);

/** Zapisující/čtecí API bazaru, které se při pozastavení zavírá (503). */
const CLOSED_API_PREFIXES = [
  '/api/bazar/upload',
  '/api/bazar/saved-searches/create',
  '/api/bazar/views',
  '/api/bazar/featured',
];

/** True, když je `strippedPath` (cesta BEZ jazykového prefixu) veřejná stránka zavřeného bazaru. */
export function isBazarClosedPage(strippedPath: string, otevreno: boolean = BAZAR_OTEVRENO): boolean {
  if (otevreno) return false;
  const parts = strippedPath.split('/').filter(Boolean);
  if (parts[0] !== 'bazar') return false;
  const second = parts[1];
  return !(second && OPEN_SEGMENTS.has(second.replace(/\.astro$/, '')));
}

/** True, když je `strippedPath` API bazaru, které je při pozastavení zavřené. */
export function isBazarClosedApi(strippedPath: string, otevreno: boolean = BAZAR_OTEVRENO): boolean {
  if (otevreno) return false;
  const path = strippedPath.replace(/\/+$/, '');
  return CLOSED_API_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}
