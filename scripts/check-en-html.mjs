#!/usr/bin/env node
// Kontrola vykresleného HTML anglických stránek: jazyk, robots, canonical, hreflang,
// úniky odkazů do cs/tmavých sekcí a úniky češtiny. Použití:
//   node scripts/check-en-html.mjs <baseUrl> --expect=launched|dark [--paths=/en/,/en/znacky/…]
// Exit 1 při jakémkoli nálezu. Běží proti dev serveru i proti produkci.
const [base, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
if (!base || !['launched', 'dark'].includes(opt.expect)) {
  console.error('použití: check-en-html.mjs <baseUrl> --expect=launched|dark [--paths=a,b]');
  process.exit(2);
}
const PATHS = (opt.paths ?? [
  '/en/', '/en/znacky/', '/en/znacky/fendt/', '/en/znacky/zetor/', '/en/znacky/bednar/',
  '/en/encyklopedie/', '/en/encyklopedie/fendt-942-vario/', '/en/encyklopedie/zetor-major-80/',
].join(',')).split(',');

// Interní odkazy mimo /en/, které smí v EN stránce zůstat (cs-only odkazy z patičky jsou
// označené hreflang="cs", obrázky a skripty nejsou stránky).
// /bazar/(prihlaseni|moje|novy|profil|odhlaseni): skryté prvky uživatelského menu v hlavičce (`hidden`,
// u jazyků bez bazaru se nikdy neukážou). Jiný odkaz do /bazar/ (např. ?znacka=) je únik.
const HREF_ALLOW = [/^\/en\//, /^\/_astro\//, /^\/images\//, /^\/fonts\//, /^\/favicon/, /^\/data\/licence\/?$/, /^\/mcp\/?$/, /^\/api\//, /^\/bazar\/(prihlaseni|moje|novy|profil|odhlaseni)\/?$/, /^#/];
const CZ_DIACRITICS = /[ěščřžýáíéúůďťň]/;           // jen malá písmena: vlastní jména se píšou velkým
const CZ_STOP = new Set(['jsou', 'nebo', 'jako', 'byla', 'bylo', 'ktery', 'ktera', 'ktere', 'vsak', 'tento', 'tato', 'toto', 'kdyz', 'jeho', 'jeji', 'mezi', 'jehoz']);
const JSONLD_LEAK = /(?:agro-svet\.cz)?\/(?:stroje|hledat|bazar|srovnani|zebricky|slovnik|novinky)(?:\/|["?#])/;

const problems = [];
const bad = (url, msg) => problems.push(`${url}  ${msg}`);

// Název webu „agro-svět“ (s „ě“) je značka, ne česká věta.
const stripBrand = (s) => s.replace(/agro-svět/g, 'agro-svet');

function visibleText(html) {
  return stripBrand(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
}
function leaked(text) {
  return (text.match(/[A-Za-zÀ-ž]+/g) ?? []).filter((w) => {
    const upper = w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase();
    return (!upper && CZ_DIACRITICS.test(w)) || CZ_STOP.has(w.toLowerCase());
  });
}

for (const p of PATHS) {
  const url = `${base.replace(/\/$/, '')}${p}${p.includes('?') ? '&' : '?'}cb=${Date.now()}`;
  const res = await fetch(url, { redirect: 'manual' });
  if (res.status !== 200) { bad(p, `HTTP ${res.status}`); continue; }
  const html = await res.text();
  if (!/<html[^>]*\blang="en(-GB)?"/.test(html)) bad(p, 'chybí <html lang="en">');
  const robots = (html.match(/<meta name="robots" content="([^"]*)"/) ?? [])[1] ?? '';
  const noindex = /noindex/.test(robots);
  if (opt.expect === 'launched' && noindex) bad(p, `robots=${robots} (čekáno index)`);
  if (opt.expect === 'dark' && !noindex) bad(p, `robots=${robots} (čekáno noindex)`);
  const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) ?? [])[1];
  if (!canon || !canon.endsWith(p.split('?')[0])) bad(p, `canonical=${canon} (čekáno self)`);
  const hreflangEn = /<link rel="alternate" hreflang="en"/.test(html);
  if (opt.expect === 'launched' && !hreflangEn) bad(p, 'chybí hreflang="en"');
  if (opt.expect === 'dark' && hreflangEn) bad(p, 'hreflang="en" se nesmí objevit, dokud je EN tmavé');
  // odkazy: dokud je EN tmavé, vrací localizeInternalHref() záměrně cs cesty, proto se
  // kontrolují jen v režimu „launched“ (v „dark“ by hlásily všechny odkazy mezi sekcemi)
  if (opt.expect === 'launched') {
    for (const m of html.matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)[^"]*"/g)) {
      if (!HREF_ALLOW.some((r) => r.test(m[1]))) bad(p, `odkaz mimo EN: ${m[1]}`);
    }
  }
  // čeština ve viditelném textu
  const words = [...new Set(leaked(visibleText(html)))];
  if (words.length) bad(p, `česká slova v textu: ${words.slice(0, 12).join(', ')}`);
  // JSON-LD
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const raw = m[1];
    if (opt.expect === 'launched' && JSONLD_LEAK.test(raw.replace(/https:\/\/agro-svet\.cz\/en\//g, ''))) bad(p, 'JSON-LD odkazuje mimo EN (stroje/hledat/bazar/…)');
    const lw = leaked(stripBrand(raw).replace(/https?:\/\/[^"\s]+/g, ' '));
    if (lw.length) bad(p, `JSON-LD česká slova: ${[...new Set(lw)].slice(0, 8).join(', ')}`);
  }
  console.log(`ok? ${p}  robots="${robots}"`);
}
if (problems.length) { console.error('\nNÁLEZY:\n' + problems.join('\n')); process.exit(1); }
console.log(`\nVše v pořádku (${PATHS.length} stránek, očekáváno: ${opt.expect}).`);
