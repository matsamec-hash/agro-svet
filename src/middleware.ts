import { defineMiddleware } from 'astro:middleware';
import { createAnonClient, createServerClient } from './lib/supabase';
import { stripLocale, localizePath } from './i18n/utils';
import { legacyRedirectTarget } from './lib/legacy-redirects';
import { isRetiredLocale, isWithdrawnPath } from './i18n/config';
import { isLockedSectionPath } from './i18n/nav';
import { isBazarClosedPage, isBazarClosedApi, BAZAR_BRZY_PATH } from './lib/bazar-brzy';
import { isPrerenderedRewriteError } from './lib/prerendered-rewrite';
import { applySecurityHeaders } from './lib/security-headers';
import {
  gateActive,
  isGateBypassed,
  expectedGateHash,
  GATE_COOKIE_NAME,
} from './lib/site-gate';

const PROTECTED_PATHS = [
  '/bazar/novy',
  '/bazar/moje',
  '/bazar/profil',
  '/fotosoutez/nahrat',
  '/fotosoutez/moje',
];

const ADMIN_PATHS = ['/admin/'];
// Náhled pro Seznam Newsfeed. Dynamická routa se s `trailingSlash: 'always'` otevře
// jen s lomítkem na konci (viz sectionSitemapRoute), Seznam chce přímý odkaz na .jpg.
const SEZNAM_IMAGE_PATH = /^\/rss-seznam\/[^/]+\.jpg$/;

// Routes that may consult locals.user (page-level redirects, ownership checks,
// or API auth). Anything outside this set is "public" and skips the Supabase
// setSession round-trip — cheaper for the 99% of requests that don't need auth.
function needsAuthContext(pathname: string): boolean {
  if (pathname.startsWith('/api/')) return true;
  // Fotosoutěž API žije pod /fotosoutez/api/ (ne /api/) — upload+vote čtou
  // locals.user, takže bez tohohle by dostaly null → 401 i pro přihlášené.
  if (pathname.startsWith('/fotosoutez/api/')) return true;
  if (ADMIN_PATHS.some((p) => pathname.startsWith(p))) return true;
  if (PROTECTED_PATHS.some((p) => pathname.startsWith(p))) return true;
  // /bazar/prihlaseni & /bazar/registrace want to redirect already-logged-in
  // users away; odhlaseni clears the session.
  if (
    pathname.startsWith('/bazar/prihlaseni') ||
    pathname.startsWith('/bazar/registrace') ||
    pathname.startsWith('/bazar/auth/') ||
    pathname.startsWith('/bazar/odhlaseni')
  ) return true;
  if (pathname.startsWith('/bazar/prevzit')) return true;
  return false;
}

function applyGateHeaders(response: Response, opts: { redirect?: boolean } = {}): Response {
  // Always: noindex (gate is pre-launch — don't index any of it)
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  response.headers.set('Vary', 'Cookie');
  if (opts.redirect) {
    // Hard no-store on the unlock redirect itself (don't cache the bounce)
    response.headers.set('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
    response.headers.set('Pragma', 'no-cache');
  } else {
    // Unlocked content — `private` keeps it off CF edge cache (cookie-gated),
    // but browser may still serve from local cache + 304-revalidate.
    // Better than no-store for back/forward nav and repeat visits.
    response.headers.set('Cache-Control', 'private, max-age=0, must-revalidate');
  }
  return response;
}

// Náhrada za Astro vestavěný checkOrigin (viz astro.config.mjs: security.checkOrigin=false).
// Schéma-NECITLIVÁ CSRF kontrola: u nebezpečných metod musí host v Origin headeru
// odpovídat hostu requestu. Za reverzní proxy je request.url schéma `http://`
// (Node nečte X-Forwarded-Proto), takže porovnáváme jen HOST, ne celý origin.
// Bez Origin headeru (cron, server-to-server) propouštíme — prohlížeč Origin u
// cross-origin POST posílá vždy, takže jeho absence není browser CSRF útok.
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
function isCrossSite(request: Request, host: string): boolean {
  if (!UNSAFE_METHODS.has(request.method)) return false;
  const origin = request.headers.get('origin');
  if (!origin) return false; // no Origin → not a browser cross-origin POST
  try {
    return new URL(origin).host !== host;
  } catch {
    return true; // malformed Origin on unsafe method → reject
  }
}

/** Tělo odpovědi 410 pro staženou jazykovou mutaci. Německy (návštěvník přišel
 *  na německou URL) s odkazem na českou homepage — jediná verze, která existuje
 *  pro každou sekci. Držíme ho jako prostý řetězec, ne Astro stránku: 410 se
 *  vrací z middleware ještě před routerem, takže žádná routa se nerenderuje. */
const RETIRED_LOCALE_BODY = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Diese Seite gibt es nicht mehr — agro-svet.cz</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;max-width:34rem;margin:18vh auto;padding:0 1.5rem;color:#0A0A0B;line-height:1.6}
h1{font-size:1.4rem;margin:0 0 .75rem}
p{margin:0 0 1rem;color:#4a4a52}
a{color:#0A0A0B;font-weight:700}
</style>
</head>
<body>
<h1>Diese Seite gibt es nicht mehr</h1>
<p>Die deutschsprachige Ausgabe von agro-sv\u011Bt.cz wurde eingestellt. Die Inhalte sind nur noch auf Tschechisch verf\u00FCgbar.</p>
<p><a href="https://agro-svet.cz/">agro-sv\u011Bt.cz &rarr;</a></p>
</body>
</html>
`;

/** 410 pro sekci staženou z jedné mutace (WITHDRAWN_SECTIONS). Jen de ji zatím má. */
const WITHDRAWN_SECTION_BODY = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Dieser Bereich ist derzeit nicht verf\u00FCgbar — agro-svet.cz</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;max-width:34rem;margin:18vh auto;padding:0 1.5rem;color:#0A0A0B;line-height:1.6}
h1{font-size:1.4rem;margin:0 0 .75rem}
p{margin:0 0 1rem;color:#4a4a52}
a{color:#0A0A0B;font-weight:700}
</style>
</head>
<body>
<h1>Dieser Bereich ist derzeit nicht verf\u00FCgbar</h1>
<p>Wir haben ihn vor\u00FCbergehend offline genommen, bis die Nutzungsrechte an den verwendeten Daten gekl\u00E4rt sind.</p>
<p><a href="/de/">agro-sv\u011Bt.cz &rarr;</a></p>
</body>
</html>
`;

/**
 * Vlastní logika webu. Obaluje ji `onRequest` níž, aby hlavičky dostala KAŽDÁ
 * odpověď — 403 na cross-site POST, 410 stažené mutace, 308 zkratky kalkulaček,
 * 307 na zamčené sekce, redirecty site gate i normální stránka. Proto wrapper,
 * a ne `sequence()`: návratových bodů tu přibývá a na každý se zapomene.
 */
const handleRequest = defineMiddleware(async (context, next) => {
  const { cookies, url, locals, redirect } = context;

  // Vestavěný image endpoint Astro nikdo nepoužívá (žádné astro:assets) a pouští
  // sharp na libovolné w/h/f/q. Zavřený, ať není zbytečná plocha pro libvips.
  if (url.pathname === '/_image' || url.pathname.startsWith('/_image/')) {
    return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }

  // CSRF: blokuj cross-site nebezpečné POSTy (host-based, viz výše).
  // Výjimka: /api/mcp je veřejné read-only MCP rozhraní (jen public reference
  // data, žádný cookie-based state) určené pro programové cross-origin klienty
  // (MCP klienti přes Streamable HTTP), takže host-based CSRF kontrola tu nedává
  // smysl a blokovala by legitimní cross-origin volání. Transport sám validuje
  // JSON-RPC; není co CSRF-em zneužít (žádná mutace, žádná autentizace cookie).
  if (!url.pathname.startsWith('/api/mcp') && isCrossSite(context.request, url.host)) {
    return new Response('Cross-site request forbidden', { status: 403 });
  }

  // Krátké „memorable" URL kalkulaček návratnosti (sdílí se na sítích, píšou se
  // ručně z IG) → trvalý 308 redirect na kanonickou stránku. Řeší i chybějící
  // trailing slash (`/kombajn` i `/kombajn/`), který by jinak spadl na 404.
  const SHORT_CALC: Record<string, string> = {
    '/kombajn': '/kalkulacka/navratnost-kombajnu/',
    '/postrikovac': '/kalkulacka/navratnost-postrikovace/',
    '/lis': '/kalkulacka/navratnost-lisu/',
    '/secacka': '/kalkulacka/navratnost-seciho-stroje/',
    '/rozmetadlo': '/kalkulacka/navratnost-rozmetadla/',
    '/telehandler': '/kalkulacka/navratnost-telehandleru/',
  };
  const shortCalcTarget = SHORT_CALC[url.pathname.replace(/\/+$/, '')];
  if (shortCalcTarget) return redirect(shortCalcTarget, 308);

  // ---- Stažená jazyková mutace → 410 Gone -----------------------------------
  // Jazyk v RETIRED_LOCALES (i18n/config.ts; de tam bylo 2026-09-14 až 2026-10-14). 410, ne 404:
  // „Gone" je pro Google explicitní „tohle se nevrátí", a URL z indexu vyhazuje
  // rychleji než 404, které si ještě chvíli ověřuje. 301 na češtinu by stránku
  // jen přesměroval — pořád by šla ve výsledcích dohledat, a to je přesně to,
  // co se tímhle ruší.
  // Kryje i /sitemap/de.xml, která by po vypnutí zrcadlení jinak vracela
  // prázdný <urlset> (GSC to hlásí jako chybu sitemapy).
  // ‼️ Tohle MUSÍ zůstat crawlovatelné — žádný Disallow: /de/ do robots.txt,
  // jinak Googlebot 410 nikdy neuvidí a URL v indexu zůstanou.
  const retiredPrefix = url.pathname.split('/')[1] ?? '';
  const retiredSitemap = url.pathname.match(/^\/sitemap\/([a-z]{2})\.xml$/)?.[1] ?? '';
  if (isRetiredLocale(retiredPrefix) || isRetiredLocale(retiredSitemap)) {
    return new Response(RETIRED_LOCALE_BODY, {
      status: 410,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  // Locale prefix: odvoď locale + původní cestu, propiš do locals. Pro ne-cs
  // se na konci rewritne na kanonickou cs routu (next(strippedPath)).
  const { locale, path: strippedPath } = stripLocale(url.pathname);
  locals.locale = locale;
  locals.localizedPathname = url.pathname;

  // Sekce stažená z téhle mutace (licence dat) → 410, ne noindex render.
  if (isWithdrawnPath(locale, strippedPath)) {
    return new Response(WITHDRAWN_SECTION_BODY, {
      status: 410,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  // Legacy URL z dřív rozbitých interních odkazů → 301 na platnou stránku
  // ve stejném jazyce (pravidla v lib/legacy-redirects.ts).
  const legacyTarget = legacyRedirectTarget(strippedPath);
  if (legacyTarget) return redirect(localizePath(locale, legacyTarget) + url.search, 301);
  const advance = async (): Promise<Response> => {
    // Astro 7: dynamické souborové endpointy (`[slug].jpg.ts`) se matchují BEZ lomítka.
    if (SEZNAM_IMAGE_PATH.test(url.pathname)) return next();
    if (locale === 'cs') return next();
    try {
      // Ne-cs locale: rewrite na kanonickou cs routu (zachová lokalizovaný URL navenek).
      return await next(strippedPath + url.search);
    } catch (err) {
      // cs-only prerendered sekce pod locale prefixem → 302 na kanonickou cs
      // URL místo 500. 302 (dočasný): až dostanou lokalizaci, nesmí být
      // redirect natvrdo zacachovaný. Detekce viz isPrerenderedRewriteError.
      if (isPrerenderedRewriteError(err)) {
        return redirect(strippedPath + url.search, 302);
      }
      // Cokoliv jiného (reálná chyba stránky) re-throw — ať skutečné 500 nezmizí.
      throw err;
    }
  };

  // CZ-jurisdikční sekce (dotace/statistiky/kalkulačky/ceny půdy) se pod non-cs
  // locale NEservírují jako SK obsah — přesměruj na cs URL (poctivě = český web).
  // Reálné SK ekvivalenty sem doplní Fáze 2b. Dočasný redirect (307).
  if (locale !== 'cs' && isLockedSectionPath(strippedPath)) {
    return redirect(strippedPath + url.search, 307);
  }

  // Admin nemá jazykové mutace. `/sk/admin/…` by se přes next(strippedPath)
  // vykreslil jako `/admin/…` a Astro při rewritu middleware znovu nespustí,
  // takže by kontrola admina níž neproběhla (únik 22. 10. 2026) → 404.
  if (locale !== 'cs' && ADMIN_PATHS.some((p) => strippedPath.startsWith(p))) {
    return new Response('Not Found', { status: 404 });
  }

  // ---- Site gate: runs FIRST, above everything else -------------------------
  // To disable: unset SITE_GATE_PASSCODE env var and redeploy.
  const gateOn = gateActive();
  (locals as { siteGateActive?: boolean }).siteGateActive = gateOn;

  if (gateOn) {
    if (url.pathname === '/sitemap.xml') {
      return applyGateHeaders(new Response('Not Found', { status: 404 }), { redirect: true });
    }
    if (!isGateBypassed(url.pathname)) {
      const cookieVal = cookies.get(GATE_COOKIE_NAME)?.value;
      const expected = await expectedGateHash();
      if (cookieVal !== expected) {
        const nextPath = url.pathname + url.search;
        return applyGateHeaders(redirect(`/unlock/?next=${encodeURIComponent(nextPath)}`), { redirect: true });
      }
    }
  }
  // ---------------------------------------------------------------------------

  // ---- Pozastavený bazar (BAZAR_OTEVRENO = false, lib/config.ts) --------------
  // Veřejná část bazaru se nahradí stránkou „Otvíráme brzy". Rewrite, ne redirect:
  // URL navenek zůstává a bot dostane noindex. Zapisující požadavky (POST na
  // formuláře) a API dostanou 503 — nic se při zavřeném bazaru neukládá.
  // Admin (/admin/bazar), cron joby a přihlášení tu vyjmuté jsou (viz bazar-brzy.ts).
  if (isBazarClosedPage(strippedPath)) {
    if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
      return new Response('Bazar je dočasně pozastaven.', {
        status: 503,
        headers: { 'Retry-After': '86400', 'Cache-Control': 'no-store' },
      });
    }
    locals.user = null;
    const closed = await next(BAZAR_BRZY_PATH);
    closed.headers.set('X-Robots-Tag', 'noindex, follow');
    closed.headers.set('Cache-Control', 'public, max-age=300, s-maxage=300');
    return closed;
  }
  if (isBazarClosedApi(strippedPath)) {
    return new Response(JSON.stringify({ error: 'bazar_paused' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '86400', 'Cache-Control': 'no-store' },
    });
  }
  // ---------------------------------------------------------------------------

  // Fast path: public route (and gate is off) — skip auth processing entirely.
  // Saves the Supabase setSession round-trip for anonymous traffic on hot pages
  // like /, /novinky/[slug], /bazar/, /bazar/[id].
  // Všechny kontroly přístupu nad cestou BEZ jazyka: stránka se vykreslí podle
  // strippedPath, takže podle ní se musí i hlídat (jinak /sk/bazar/moje projde).
  if (!needsAuthContext(strippedPath)) {
    locals.user = null;
    const response = await advance();
    if (gateOn) applyGateHeaders(response);
    return response;
  }

  const accessToken = cookies.get('sb-access-token')?.value;
  const refreshToken = cookies.get('sb-refresh-token')?.value;

  if (accessToken && refreshToken) {
    const supabase = createAnonClient();
    const { data } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (data.session) {
      locals.user = data.session.user;

      // Refresh tokens if they changed.
      // secure=true would be ignored on http://localhost in dev — gate it
      // on PROD so dev login cookies actually persist in the browser.
      if (data.session.access_token !== accessToken) {
        const cookieOpts = {
          path: '/',
          httpOnly: true,
          secure: import.meta.env.PROD,
          sameSite: 'lax' as const,
          maxAge: 60 * 60 * 24 * 7,
        };
        cookies.set('sb-access-token', data.session.access_token, cookieOpts);
        cookies.set('sb-refresh-token', data.session.refresh_token!, cookieOpts);
      }
    } else {
      locals.user = null;
    }
  } else {
    locals.user = null;
  }

  // Protect routes
  const isProtected = PROTECTED_PATHS.some(p => strippedPath.startsWith(p));
  if (isProtected && !locals.user) {
    const redirectTarget = strippedPath.startsWith('/fotosoutez')
      ? `/bazar/prihlaseni/?redirect=${encodeURIComponent(url.pathname)}`
      : '/bazar/prihlaseni/';
    return redirect(redirectTarget);
  }

  const isAdmin = ADMIN_PATHS.some(p => strippedPath.startsWith(p));
  if (isAdmin) {
    if (!locals.user) {
      return redirect('/bazar/prihlaseni/?redirect=' + encodeURIComponent(url.pathname));
    }
    // Service-role read: bazar_users SELECT RLS is owner-scoped (auth.uid()=id),
    // and this anon-context middleware has no user JWT, so an anon client would
    // see no row and lock admins out. Service-role bypasses RLS; we still scope
    // the lookup to the authenticated user's id.
    const sb = createServerClient();
    const { data } = await sb
      .from('bazar_users')
      .select('is_admin')
      .eq('id', locals.user.id)
      .maybeSingle();
    const isAdminUser = (data as { is_admin?: boolean } | null)?.is_admin === true;
    if (!isAdminUser) {
      return new Response('Forbidden', { status: 403 });
    }
  }

  const response = await advance();

  if (gateOn) {
    applyGateHeaders(response);
  }

  return response;
});

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await handleRequest(context, next);
  return applySecurityHeaders(response as Response, context.url.pathname);
});
