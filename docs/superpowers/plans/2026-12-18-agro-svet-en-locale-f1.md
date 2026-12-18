# agro-svět.cz — EN verze, fáze 1 (značky + encyklopedie, zveřejnění `/en/`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Přidat do EN 22 profilů značek a 38 encyklopedických hesel v angličtině a zveřejnit `/en/` (homepage + `/znacky` + `/encyklopedie`) tak, aby z žádné EN stránky nevedl odkaz na českou stránku ani na tmavou EN stránku.

**Architecture:** Dvě overlay kolekce (`znackyEn`, `encyklopedieEn`) podle vzoru DE; zveřejnění = naplnění `LAUNCHED_PREFIXES.en`. Protože EN je první jazyk, který launchuje `/znacky` a `/encyklopedie` BEZ `/stroje`, `/hledat`, `/bazar`, `/slovnik`, `/zebricky` a právních stránek, přibývá jedna nová brána `canLinkToSection(locale, path)` (jen pro `en`, ostatní jazyky vrací `true` → jejich HTML se nemění). Nasazení jsou **dvě**: A = vše kromě zveřejnění („tmavě“, `/en/…` zůstává noindex, jde ověřit na produkci), B = zveřejnění po souhlasu usera a po splnění právní brány.

**Tech Stack:** Astro 7.4.13 (SSR, `@astrojs/node`), content collections (glob loader), TypeScript, Vitest 4, `js-yaml`, Node ≥ 24 (lokálně `/opt/homebrew/bin/node` = v25).

**Spec:** `docs/superpowers/specs/2026-12-18-agro-svet-en-locale-design.md` (sekce F1). **Navazuje na:** `docs/superpowers/plans/2026-12-18-agro-svet-en-locale-f0.md` (hotovo, nasazeno `e86ed22b`). **Pracovní adresář:** `/Users/matejsamec/agro-svet/agro-en` (větev `feat/en-locale`, upstream odpojený). ‼️ Nikdy `git push`, žádné nasazení: obojí jen po výslovném souhlasu usera. Commity po jednotlivých souborech (`git add <cesty>`, nikdy `-A`; symlink `node_modules` se nestaguje).

## Zjištění z přípravy (platí pro celý plán)

1. **EN launchuje sekce bez jejich sousedů.** `localizeInternalHref('en', …)` vrací pro nelaunchnutou sekci ČESKOU cestu a `localizePath('en', …)` vrací `/en/…` (tmavá noindex stránka). Obojí je únik z indexované EN stránky. Konkrétní místa (čísla řádků k 18. 12., `e86ed22b`):
   - `src/pages/znacky/[slug].astro`: řádek ~198 (štítek „katalog“ nahoře), ~296–320 (mřížka modelů + „všechny modely“), ~414 (tlačítko `/stroje/<značka>/`), ~415 (`/bazar/?znacka=` natvrdo bez `navHref`). `catalogModels = getAllModels(locale)` by pro `en` vrátil české názvy řad.
   - `src/pages/encyklopedie/[slug].astro`: ř. 65–66 + 100 (`strojeDataHref` → JSON-LD `sameAs`), ř. 517 (`related-link` na `/stroje/<značka>/`), ř. 529 (`data-crosslink`).
   - `src/pages/encyklopedie/index.astro`: ř. 70–71 (odkazy na `/slovnik/` a `/stroje/` v úvodní větě pro `locale !== 'cs'`).
   - `src/components/Header.astro` ř. 60–74 (lupa míří na `/hledat/`) a `src/components/Footer.astro` ř. 44–60 (`/hledat/`, `/redakce/`, `/podminky-pouziti/`, `/zpracovani-osobnich-udaju/`, `/dsa-kontakt/`).
   - `src/lib/auto-linker.ts` `getGlossary()` (ř. 184): do těla encyklopedie by vložil odkazy na `/stroje/…`, `/zebricky/…`, `/slovnik/…`.
   - `src/lib/machine-crosslink.ts` ř. 11: `ENC_COLLECTIONS` nemá `de` ani `en` (padá na cs množinu slugů) — pro `en` doplnit.
2. **`/znacky/srovnani/**` zdědí launch `/znacky`.** Je to hub + stovky stránek „značka vs značka“ s odkazy na `/stroje/`, `/srovnani/`, `/bazar/` a natvrdo českými popisky. Rozhodnutí F1: pro `en` je celý podstrom **noindex** (`NOINDEX_PATHS.en`), takže není v sitemapě ani v hreflang (vzor: DE `/srovnani/<x>`). Zveřejnění s F2.
3. **Objem po zveřejnění:** `/en/` (1) + `/en/znacky/` (1) + 22 + `/en/encyklopedie/` (1) + 38 = **63 URL** v `/sitemap/en.xml`. Cs zdroj: `znacky` 22 souborů (61 kB), `encyklopedie` 38 souborů (169 kB). Počty se v Task 0 znovu ověří.
4. **Změny cs/sk/uk/pl/de HTML po zveřejnění smějí být JEN:** (a) `<link rel="alternate" hreflang="en">` na launchnutých cestách, (b) `en-GB` v sitewide JSON-LD `inLanguage`, (c) položka EN v přepínači jazyků. Cokoli jiného = chyba (porovnání HTML v Task 10). Mezitagové bílé znaky se při porovnání ignorují.
5. **Právní brána.** EN patička a cookie lišta potřebují anglické právní texty (`/podminky-pouziti`, `/zpracovani-osobnich-udaju`, `/redakce`, `/dsa-kontakt`) a lištu `cc.*`; to je úkol usera `3e74ba15` + právník (spec, sekce Překlad a obsah). Do té doby brána `canLinkToSection` patičku zbaví těchto odkazů. **Zveřejnění B se bez právních stránek nedělá** (Task 12).
6. **Překlad běží v dávkách** (spec říká „jeden subagent na soubor“, ale 60 agentů je zbytečně drahých): značky 3 dávky (7+7+8), encyklopedie 5 dávek (8×3 + 7×2), vždy Sonnet, hlášení „hotovo“ se ověřuje testem `tests/i18n/en-content.test.ts`, ne slovem agenta.
7. **Prostředí:** viz paměť `project-agro-svet-en-verze-2026-12-18` (Astro 7 + Node 25, `node_modules` symlink, `tsc` z hlavního stromu, 163 starých `tsc` chyb → jen rozdíl). `astro dev` běží jako démon: `astro dev stop --root <cesta>`.

## Struktura souborů

| Soubor | Akce | Odpovědnost |
|---|---|---|
| `src/i18n/utils.ts` | upravit | `STRICT_LINK_LOCALES`, `canLinkToSection`, `NOINDEX_PATHS.en`, (Task 12) `LAUNCHED_PREFIXES.en` |
| `src/components/Header.astro`, `Footer.astro` | upravit | lupa a patičkové odkazy jen když cílová sekce existuje |
| `src/lib/auto-linker.ts` | upravit | glosář bez odkazů do nelaunchnutých sekcí |
| `src/pages/znacky/[slug].astro`, `src/pages/encyklopedie/[slug].astro`, `src/pages/encyklopedie/index.astro` | upravit | brána odkazů na `/stroje`, `/slovnik`, `/bazar` |
| `src/content.config.ts` | upravit | kolekce `znackyEn`, `encyklopedieEn` |
| `src/pages/znacky/index.astro`, `[slug].astro`, `src/pages/encyklopedie/index.astro`, `[slug].astro`, `src/lib/machine-crosslink.ts` | upravit | mapy locale → kolekce |
| `src/i18n/ui/{cs,sk,uk,pl,de,en}.ts` | upravit | nový klíč `enc.list.introPlain`; `en` + klíče F1 (`cat.zn.*`, `cat.bc.*`, `cat.rada.dosud`, `enc.*`, `foto.*`) |
| `src/content/znacky-en/*.md` (22), `src/content/encyklopedie-en/*.md` (38) | vytvořit | anglický obsah |
| `scripts/check-en-html.mjs` | vytvořit | kontrola vykresleného HTML (jazyk, robots, canonical, úniky odkazů a češtiny) |
| `tests/i18n/en-link-gating.test.ts`, `tests/i18n/en-content.test.ts` | vytvořit | brána odkazů; parita a čistota obsahu |
| `tests/i18n/en-launch.test.ts`, `en-home.test.ts`, `overlay-parita-404.test.ts`, `auto-linker-locale.test.ts` | upravit | F1 stav |
| `src/components/home/HomeEn.astro`, `src/i18n/nav.ts` | upravit | (Task 12) karty a menu |

---

### Task 0: Prostředí, základy a srovnávací worktree

**Files:** žádné změny v repu.

- [ ] **Step 1: Ověř worktree, symlink, Node a počty zdrojů**

```bash
git -C /Users/matejsamec/agro-svet/agro-en status --short --branch
git -C /Users/matejsamec/agro-svet/agro-en log --oneline -1
ls -l /Users/matejsamec/agro-svet/agro-en/node_modules
/opt/homebrew/bin/node --version
ls /Users/matejsamec/agro-svet/agro-en/src/content/znacky | wc -l
ls /Users/matejsamec/agro-svet/agro-en/src/content/encyklopedie | wc -l
ls /Users/matejsamec/agro-svet/agro-en/src/content/znacky-de | wc -l
ls /Users/matejsamec/agro-svet/agro-en/src/content/encyklopedie-de | wc -l
```

Expected: `## feat/en-locale` bez dalších řádků; HEAD `e86ed22b`; `node_modules` symlink na `/Users/matejsamec/agro-svet/wt-astro7-upgrade/node_modules`; Node `v25.x`; počty `22`, `38`, `22`, `38`. Jakýkoli jiný počet → STOP, přepočítat „63 URL“ ve Zjištění 3 a velikosti dávek v Task 6/7.

- [ ] **Step 2: Typy a základ `tsc` a testů**

```bash
SP=/private/tmp/claude-501/-Users-matejsamec/b685c540-31b9-4c1e-a72a-96eab763b2b0/scratchpad
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx astro sync
PATH=/opt/homebrew/bin:$PATH /Users/matejsamec/agro-svet/agro-svet/node_modules/.bin/tsc --noEmit -p tsconfig.json > $SP/tsc-baseline.txt 2>&1; grep -c "error TS" $SP/tsc-baseline.txt
PATH=/opt/homebrew/bin:$PATH npx vitest run 2>&1 | grep -E "Test Files|Tests "
```

Expected: `[types] Generated …`; počet `tsc` chyb si zapiš (po F0 má být stejný jako master, 163); vitest `Test Files  205 passed (205)`, `Tests  2043 passed (2043)`. Při zátěži stroje padají 3 testy na `Test timed out in 5000ms` (photo-credits-html, odruda-podobnost, srovnani-vykon) → pustit je izolovaně s `--testTimeout=60000`, nehonit v kódu.

- [ ] **Step 3: Srovnávací worktree s čistým stavem před F1** (pro porovnání HTML v Task 10)

```bash
git -C /Users/matejsamec/agro-svet/agro-en worktree add --detach /Users/matejsamec/agro-svet/agro-en-base e86ed22b
ln -s /Users/matejsamec/agro-svet/wt-astro7-upgrade/node_modules /Users/matejsamec/agro-svet/agro-en-base/node_modules
cd /Users/matejsamec/agro-svet/agro-en && for f in .env .env.local; do [ -f "$f" ] && ln -s "$PWD/$f" "/Users/matejsamec/agro-svet/agro-en-base/$f"; done; ls -a /Users/matejsamec/agro-svet/agro-en-base | head -30
```

Expected: worktree vznikl, `node_modules` (a případně `.env*`) jsou symlinky. ‼️ Obsah `.env*` se nikdy nevypisuje ani nesourceuje.

- [ ] **Step 4: Příkaz `tsc-delta`** (vypíše jen NOVÉ chyby proti základu; použije se v dalších úkolech)

```bash
SP=/private/tmp/claude-501/-Users-matejsamec/b685c540-31b9-4c1e-a72a-96eab763b2b0/scratchpad
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH /Users/matejsamec/agro-svet/agro-svet/node_modules/.bin/tsc --noEmit -p tsconfig.json > $SP/tsc-now.txt 2>&1
diff <(grep "error TS" $SP/tsc-baseline.txt | sed -E 's/\([0-9]+,[0-9]+\)//' | sort -u) <(grep "error TS" $SP/tsc-now.txt | sed -E 's/\([0-9]+,[0-9]+\)//' | sort -u) | grep '^>' | cut -c1-200
```

Expected: prázdný výstup. (Bez commitu.)

---

### Task 1: Brána `canLinkToSection` + Header a Footer

**Files:**
- Modify: `src/i18n/utils.ts` (za `isLaunchedPath`, ~ř. 264), `src/components/Header.astro` (ř. 2 a 60–74), `src/components/Footer.astro` (ř. 2 a 44–60)
- Create: `tests/i18n/en-link-gating.test.ts`

- [ ] **Step 1: Napiš test (ať selže)**

`tests/i18n/en-link-gating.test.ts`:

```ts
// tests/i18n/en-link-gating.test.ts
// EN launchuje /znacky a /encyklopedie bez /stroje, /hledat, /bazar, /slovnik…
// localizeInternalHref() by pro takovou sekci vrátil ČESKOU cestu a localizePath()
// tmavou /en/… stránku. canLinkToSection() je brána, kterou šablony ptají,
// jestli smí odkaz vůbec vykreslit. Starší jazyky vrací vždy true (HTML se nemění).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { canLinkToSection, STRICT_LINK_LOCALES } from '../../src/i18n/utils';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('canLinkToSection', () => {
  it('cs a starší jazyky smějí odkazovat kamkoli (jejich HTML se nemění)', () => {
    for (const l of ['cs', 'sk', 'uk', 'pl', 'de'] as const) {
      for (const p of ['/stroje/', '/hledat/', '/bazar/', '/slovnik/', '/podminky-pouziti/']) {
        expect(canLinkToSection(l, p), `${l} ${p}`).toBe(true);
      }
    }
  });
  it('EN je přísné: sekce, které F1 nelaunchuje, nenabídne', () => {
    expect(STRICT_LINK_LOCALES).toEqual(['en']);
    for (const p of ['/stroje/', '/stroje/fendt/', '/hledat/', '/bazar/', '/slovnik/', '/srovnani/', '/zebricky/', '/podminky-pouziti/', '/redakce/']) {
      expect(canLinkToSection('en', p), p).toBe(false);
    }
  });
});

// Zdrojové hlídače: šablona, která odkaz do nelaunchnuté sekce vykreslí bez brány,
// by v EN vedla na češtinu. Seznam se rozšiřuje v dalších úkolech.
const GUARDS: [string, string[]][] = [
  ['src/components/Header.astro', ["canLinkToSection(locale, '/hledat/')"]],
  ['src/components/Footer.astro', [
    "canLinkToSection(locale, '/hledat/')",
    "canLinkToSection(locale, '/redakce/')",
    "canLinkToSection(locale, '/podminky-pouziti/')",
    "canLinkToSection(locale, '/zpracovani-osobnich-udaju/')",
    "canLinkToSection(locale, '/dsa-kontakt/')",
  ]],
];
describe('šablony hlídají odkazy do nelaunchnutých sekcí', () => {
  for (const [file, needles] of GUARDS) {
    it(file, () => {
      const src = read(file);
      for (const n of needles) expect(src, n).toContain(n);
    });
  }
});
```

- [ ] **Step 2: Ověř, že selže**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-link-gating.test.ts`
Expected: FAIL (`canLinkToSection` není exportovaná).

- [ ] **Step 3: Implementuj bránu v `src/i18n/utils.ts`** — hned za funkci `isLaunchedPath` (končí `…startsWith(`${p}/`));\n}`) vlož:

```ts
/** Jazyky, jejichž stránky smějí odkazovat JEN do sekcí, které v nich existují.
 *  EN je první jazyk, který launchuje /znacky a /encyklopedie bez /stroje, /hledat,
 *  /bazar a právních stránek: localizeInternalHref() by u nich vrátil ČESKOU cestu,
 *  localizePath() tmavou noindex /en/ stránku. Starší jazyky (cs, sk, uk, pl, de)
 *  si ponechávají dosavadní chování, aby jejich HTML zůstalo beze změny. */
export const STRICT_LINK_LOCALES: readonly Locale[] = ['en'];

/** True, pokud smí stránka v `locale` vykreslit odkaz do sekce `csRootPath`
 *  (cs cesta, s lomítkem na konci nebo bez). Pro jazyky mimo STRICT_LINK_LOCALES
 *  je vždy true. */
export function canLinkToSection(locale: Locale, csRootPath: string): boolean {
  if (!STRICT_LINK_LOCALES.includes(locale)) return true;
  return isLaunchedPath(locale, csRootPath.replace(/\/+$/, '') || '/');
}
```

- [ ] **Step 4: Header — schovej lupu, když `/hledat` v jazyce není**

V `src/components/Header.astro` změň import na ř. 2:

```astro
import { getLocaleFromUrl, stripLocale, navHref, isLaunchedPath, canLinkToSection } from '../i18n/utils';
```

Otevírací řádek `    <div class="search-container" id="search-container">` nahraď:

```astro
    {canLinkToSection(locale, '/hledat/') && (
    <div class="search-container" id="search-container">
```

a uzavření za formulářem (`      </form>\n    </div>\n\n    <!-- User menu`) nahraď:

```astro
      </form>
    </div>
    )}

    <!-- User menu
```

(Skript `searchToggle?.addEventListener` je null-safe — ověřeno, neměnit.) Pokud Astro hlásí chybu kvůli HTML komentáři `<!-- ‼️ … -->` uvnitř výrazu, přesuň komentář nad řádek `{canLinkToSection…`.

- [ ] **Step 5: Footer — pět odkazů za bránu**

V `src/components/Footer.astro` ř. 2 přidej `canLinkToSection` do importu z `'../i18n/utils'`. Každou dvojici „odkaz + oddělovač“ nahraď podle vzoru (vzor už v souboru existuje u `Impressum`):

```astro
        {canLinkToSection(locale, '/hledat/') && (<><a href={navHref(locale, '/hledat/')}>{tr('footer.search')}</a>
        <span aria-hidden="true">·</span></>)}
        {canLinkToSection(locale, '/redakce/') && (<><a href={navHref(locale, '/redakce/')}>{tr('footer.editorial')}</a>
        <span aria-hidden="true">·</span></>)}
```

a stejně `'/podminky-pouziti/'` (`footer.terms`), `'/zpracovani-osobnich-udaju/'` (`footer.privacy`) a `'/dsa-kontakt/'` (`footer.dsa`). Řádky `Impressum`, `/data/licence/`, `/mcp/`, `data-cc-reopen`, `aktualizovano.cz` a `Přidat farmu` se NEMĚNÍ.

- [ ] **Step 6: Testy zelené**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-link-gating.test.ts tests/i18n/nav.test.ts tests/i18n/utils.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
cd /Users/matejsamec/agro-svet/agro-en && git add src/i18n/utils.ts src/components/Header.astro src/components/Footer.astro tests/i18n/en-link-gating.test.ts && git commit -m "feat(en): canLinkToSection — hlavička a patička nenabídnou sekci, která v jazyce není"
```

---

### Task 2: Auto-linker nevkládá odkazy do nelaunchnutých sekcí

**Files:**
- Modify: `src/lib/auto-linker.ts` (ř. 12 import, ř. 184–190 `getGlossary`)
- Test: `tests/i18n/auto-linker-locale.test.ts`, `tests/i18n/en-link-gating.test.ts`

- [ ] **Step 1: Napiš test (ať selže)** — na konec `tests/i18n/auto-linker-locale.test.ts` přidej:

```ts
describe('auto-linker v EN (F1: bez /stroje, /slovnik, /zebricky)', () => {
  it('vložený odkaz v EN nikdy nevede mimo /en/ (žádná čeština, žádné tmavé sekce)', () => {
    const text = 'The Fendt 942 Vario and the John Deere 8R 410 are compared with a Zetor Proxima in the encyclopedia.';
    const html = injectLinksInText(text, '/nekde/', 'en');
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    for (const h of hrefs) expect(h.startsWith('/en/') || h.startsWith('http'), h).toBe(true);
    expect(html).not.toMatch(/href="\/(stroje|slovnik|zebricky|srovnani)/);
  });
});
```

A do `GUARDS` v `tests/i18n/en-link-gating.test.ts` přidej řádek:

```ts
  ['src/lib/auto-linker.ts', ['canLinkToSection(locale, e.url)']],
```

- [ ] **Step 2: Ověř, že selže**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/auto-linker-locale.test.ts tests/i18n/en-link-gating.test.ts`
Expected: FAIL (guard nenalezen; případně i odkaz `/stroje/…` v EN výstupu).

- [ ] **Step 3: Implementuj** — v `src/lib/auto-linker.ts` ř. 12 doplň import a uprav `getGlossary`:

```ts
import { localizeInternalHref, stripLocale, canLinkToSection } from '../i18n/utils';
```

```ts
function getGlossary(locale: Locale): GlossaryEntry[] {
  const hit = cachedGlossary.get(locale);
  if (hit) return hit;
  // Starší jazyky: canLinkToSection() je vždy true → glosář beze změny.
  // EN: žádné odkazy do sekcí, které v EN nejsou (jinak by anglický text vedl na češtinu).
  const built = buildGlossary(locale).filter((e) => e.external || canLinkToSection(locale, e.url));
  cachedGlossary.set(locale, built);
  return built;
}
```

- [ ] **Step 4: Testy zelené + commit**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/auto-linker-locale.test.ts tests/i18n/en-link-gating.test.ts tests/i18n/pl-autolink.test.ts`
Expected: PASS.

```bash
git add src/lib/auto-linker.ts tests/i18n/auto-linker-locale.test.ts tests/i18n/en-link-gating.test.ts && git commit -m "feat(en): auto-linker vynechá odkazy do sekcí, které v EN nejsou"
```

---

### Task 3: Brána odkazů na stránkách značek a encyklopedie + klíč `enc.list.introPlain`

**Files:**
- Modify: `src/pages/znacky/[slug].astro`, `src/pages/encyklopedie/[slug].astro`, `src/pages/encyklopedie/index.astro`, `src/i18n/ui/{cs,sk,uk,pl,de,en}.ts`
- Test: `tests/i18n/en-link-gating.test.ts`

- [ ] **Step 1: Rozšiř `GUARDS`** v `tests/i18n/en-link-gating.test.ts` o:

```ts
  ['src/pages/znacky/[slug].astro', ["canLinkToSection(locale, '/stroje/')", "canLinkToSection(locale, '/bazar/')"]],
  ['src/pages/encyklopedie/[slug].astro', ["canLinkToSection(locale, '/stroje/')"]],
  ['src/pages/encyklopedie/index.astro', ["canLinkToSection(locale, '/slovnik/')", "canLinkToSection(locale, '/stroje/')", "enc.list.introPlain"]],
```

Run: `PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-link-gating.test.ts` → Expected: FAIL (3 nové guardy).

- [ ] **Step 2: `src/pages/znacky/[slug].astro`**

a) Import (ř. 13) — přidej `canLinkToSection`:

```astro
import { useTranslations, tf, getLocaleFromUrl, localizePath, localizeInternalHref, bcp47, isLaunchedPath, ceskaVerzeNebo404, canLinkToSection } from '../../i18n/utils';
```

b) Blok `const catalogModels = getAllModels(locale)…` (ř. 90–92) nahraď:

```astro
// EN (F1): /stroje není launchnuté → žádná mřížka modelů ani odkaz do katalogu.
// Ostatní jazyky: canLinkToSection() je true, výstup se nemění.
const strojeLive = canLinkToSection(locale, '/stroje/');
const catalogModels = strojeLive
  ? getAllModels(locale)
      .filter((m) => m.brand_slug === znacka.id)
      .sort((a, b) => (b.power_hp ?? 0) - (a.power_hp ?? 0))
  : [];
```

(Sekce `catalogModels.length > 0 &&` a `catalogTop.length > 0 &&` pak zmizí samy.)

c) Spodní tlačítka (ř. ~414–415). Odkaz na `/stroje/<značka>/` a odkaz na bazar obal:

```astro
      {strojeLive && (<a href={localizeInternalHref(locale, `/stroje/${znacka.id}/`)} style="display:inline-flex; align-items:center; gap:8px; background:#0A0A0B; color:#FFEA00; font-weight:700; font-size:14px; text-decoration:none; padding:12px 18px; border-radius:8px;">{NL}{tf(locale, 'cat.zn.d.allModels', { brand: znacka.data.name })}{NL}</a>)}
      {canLinkToSection(locale, '/bazar/') && (<a href={`/bazar/?znacka=${znacka.id}`} style="display:inline-flex; align-items:center; gap:8px; background:#FFEA00; color:#0A0A0B; font-weight:700; font-size:14px; text-decoration:none; padding:12px 18px; border-radius:8px;">{NL}{tr('cat.zn.d.bazarAds')}{NL}</a>)}
```

(styl a obsah řádků zkopíruj ze stávajících — mění se jen obalení výrazem.)

- [ ] **Step 3: `src/pages/encyklopedie/[slug].astro`**

a) Import ř. 18: `import { useTranslations, getLocaleFromUrl, localizePath, tf, BCP47, canLinkToSection } from '../../i18n/utils';`

b) Řádky 65–66:

```astro
const strojeLive = canLinkToSection(locale, '/stroje/');
const strojeDataUrl = slug && strojeLive ? strojeUrlForEncSlug(slug) : null;
const strojeDataHref = strojeDataUrl ? localizePath(locale, strojeDataUrl) : null;
```

c) Odkaz `related-link` na `/stroje/<značka>/` (ř. ~517) obal `{strojeLive && (<a href={localizePath(locale, `/stroje/${item.data.znacka}/`)} class="related-link">…</a>)}` (obsah a třída beze změny). `data-crosslink` (ř. 529) a JSON-LD `sameAs` už řídí `strojeDataHref` (v EN `null`).

- [ ] **Step 4: `src/pages/encyklopedie/index.astro`**

a) Import ř. 13 — přidej `canLinkToSection`.

b) Za `const t = useTranslations(locale);` přidej:

```astro
const linksLive = canLinkToSection(locale, '/slovnik/') && canLinkToSection(locale, '/stroje/');
```

c) Větev `locale !== 'cs' ? (…)`: stávající odstavec obal podmínkou a přidej odstavec bez odkazů:

```astro
      {locale !== 'cs' ? (
        linksLive ? (
          <p style="font-size:16px; color:#666; max-width:680px; line-height:1.6;">
            {tf(locale, 'enc.list.introA', { count: sorted.length })}
            <a href={localizePath(locale, '/slovnik/')} style="color:#2d7a3e; font-weight:600; text-decoration:none;">{t('enc.list.introSlovnik')}</a>;
            {t('enc.list.introMid')} <a href={localizePath(locale, '/stroje/')} style="color:#2d7a3e; font-weight:600; text-decoration:none;">{t('enc.list.introKatalog')}</a>{t('enc.list.introEnd')}
          </p>
        ) : (
          <p style="font-size:16px; color:#666; max-width:680px; line-height:1.6;">
            {tf(locale, 'enc.list.introPlain', { count: sorted.length })}
          </p>
        )
      ) : (
```

(cs větev za `) : (` zůstává beze změny.)

- [ ] **Step 5: Klíč `enc.list.introPlain` do všech šesti slovníků** (parita testů `ui*.test.ts` vyžaduje stejnou množinu klíčů). Vlož hned za řádek `'enc.list.introEnd'` v každém souboru:

```ts
// cs.ts
  'enc.list.introPlain': 'Encyklopedie agro-svět shromažďuje {count} traktorů, kombajnů a další zemědělské techniky s technickými parametry, popisem a výkonem. Databáze průběžně roste.',
// sk.ts
  'enc.list.introPlain': 'Encyklopédia agro-svět zhromažďuje {count} traktorov, kombajnov a ďalšej poľnohospodárskej techniky s technickými parametrami, popisom a výkonom. Databáza priebežne rastie.',
// pl.ts
  'enc.list.introPlain': 'Encyklopedia agro-svět gromadzi {count} ciągników, kombajnów i innych maszyn rolniczych wraz z danymi technicznymi, opisem i mocą. Baza stale się rozrasta.',
// uk.ts
  'enc.list.introPlain': 'Енциклопедія agro-svět збирає {count} тракторів, комбайнів та іншої сільськогосподарської техніки з технічними параметрами, описом і потужністю. База постійно зростає.',
// de.ts
  'enc.list.introPlain': 'Die Enzyklopädie von agro-svět versammelt {count} Traktoren, Mähdrescher und weitere Landtechnik mit technischen Daten, Beschreibung und Leistung. Die Datenbank wächst laufend.',
```

(`agro-svět` piš tak, jak ho má `enc.list.introA` v daném souboru — v uk/pl se může lišit; zkontroluj `grep "enc.list.introA" src/i18n/ui/<jazyk>.ts`.) Do `en.ts` přijde klíč v Task 4 spolu s ostatními `enc.*`.

- [ ] **Step 6: Testy a commit**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n && tsc-delta (viz Task 0 Step 4)`
Expected: `en-link-gating` zelený; ostatní beze změny oproti Task 0 (`en-launch` může hlásit chybějící `enc.list.introPlain` v `en`? — ne, ten test kontroluje jen klíče, které `en` už má, a jen skupiny `CHROME_PREFIXES`); `tsc-delta` prázdný.

```bash
git add "src/pages/znacky/[slug].astro" "src/pages/encyklopedie/[slug].astro" src/pages/encyklopedie/index.astro src/i18n/ui/cs.ts src/i18n/ui/sk.ts src/i18n/ui/pl.ts src/i18n/ui/uk.ts src/i18n/ui/de.ts tests/i18n/en-link-gating.test.ts && git commit -m "feat(en): značky a encyklopedie nenabídnou /stroje, /slovnik a bazar tam, kde v jazyce nejsou"
```

---

### Task 4: UI klíče F1 v `ui/en.ts`

**Files:**
- Modify: `src/i18n/ui/en.ts`
- Test: `tests/i18n/en-launch.test.ts`

Klíče: skupiny `cat.zn.` (42), `cat.bc.` (2), `enc.` (65 vč. nového `enc.list.introPlain`), `foto.` (6) a jednotlivě `cat.rada.dosud`.

- [ ] **Step 1: Napiš test (ať selže)** — do `tests/i18n/en-launch.test.ts` přidej nový blok (importy `en`, `cs` už v souboru jsou):

```ts
describe('ui/en.ts — klíče F1 (značky + encyklopedie)', () => {
  const F1_PREFIXES = ['cat.zn.', 'cat.bc.', 'enc.', 'foto.'];
  const F1_KEYS = ['cat.rada.dosud'];
  const required = Object.keys(cs).filter((k) => F1_PREFIXES.some((p) => k.startsWith(p)) || F1_KEYS.includes(k));
  const tokens = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort();

  it('má všechny klíče F1', () => {
    expect(required.length).toBeGreaterThan(100);
    expect(required.filter((k) => !(k in en))).toEqual([]);
  });
  it('zachovává {tokeny} z cs', () => {
    const bad = required.filter((k) => k in en && tokens(en[k]).join() !== tokens(cs[k]).join());
    expect(bad).toEqual([]);
  });
  it('žádný klíč F1 není zkopírovaná čeština (kratší hodnoty se smí shodovat jen u jmen a zkratek)', () => {
    const same = required.filter((k) => k in en && cs[k] === en[k] && cs[k].length > 12);
    expect(same).toEqual([]);
  });
});
```

Run: `PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-launch.test.ts` → Expected: FAIL (chybí ~100 klíčů).

- [ ] **Step 2: Vypiš české podklady** (do scratchpadu; nepíše se do repa)

```bash
SP=/private/tmp/claude-501/-Users-matejsamec/b685c540-31b9-4c1e-a72a-96eab763b2b0/scratchpad
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH node -e "
const fs=require('fs');
const src=fs.readFileSync('src/i18n/ui/cs.ts','utf8');
const lines=src.split('\n').filter(l=>/^\s*'(cat\.zn\.|cat\.bc\.|enc\.|foto\.|cat\.rada\.dosud)/.test(l));
fs.writeFileSync(process.argv[1], lines.join('\n')+'\n'); console.log(lines.length);
" $SP/en-f1-keys-cs.txt
```

Expected: `116` (± klíče přidané mezitím). Výstup je soubor řádků `  'klíč': 'česká hodnota',` pro překlad.

- [ ] **Step 3: Přelož a vlož** — překlad dělá jeden Sonnet subagent (nebo ručně) podle pravidel níž a výsledek se vloží do `src/i18n/ui/en.ts` těsně před `};` jako blok začínající komentářem `  // — F1: značky a encyklopedie —`. Pravidla (patří do zadání agenta doslova):

```text
Přelož hodnoty v souboru do britské angličtiny. Výstup = stejné řádky `  'klíč': 'hodnota',`, klíče beze změny, jeden řádek na klíč, nic jiného.
- {tokeny} ({count}, {brand}, {year}…) a HTML značky ponech beze změny a ve stejném pořadí.
- Žádná čeština, němčina ani polština (kromě názvu agro-svět). Apostrof ve hodnotě piš jako \' nebo použij typografický ’.
- Výkon v kW a „hp“ (metrické koně, ne PS). Ceny v „CZK“, nic nepřepočítávej. Čísla a roky neměň.
- Tvrzení vázaná na Česko formuluj „In the Czech Republic …“.
- Nic nevymýšlej: žádná nová čísla, žádné nové funkce webu. Kategorie: traktor = tractor, kombajn = combine harvester, stroj = machine, puda-technika = tillage equipment (jen popisek, ne slug).
- Příkazy: nepoužívej Bash. Ulož výsledek do souboru, jehož cestu dostaneš, pomocí Write.
```

Příkazy pro agenta (pravidla z paměti `feedback-prikazy-ktere-se-ptaji`): zadání obsahuje „čti přes Read, piš přes Write, žádné `cd && ; | $ for > * {}`“.

- [ ] **Step 4: Testy zelené**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-launch.test.ts tests/i18n/ui.test.ts tests/i18n/locale-dict-purity.test.ts tests/i18n/astro-translator-calls.test.ts`
Expected: PASS (vč. testu „en neobsahuje českou ani německou diakritiku“ a „en proza není zkopírovaná z cs“).

- [ ] **Step 5: Commit**

```bash
git add src/i18n/ui/en.ts tests/i18n/en-launch.test.ts && git commit -m "feat(en): ui/en.ts — klíče značek a encyklopedie (cat.zn, cat.bc, enc, foto)"
```

---

### Task 5: Kolekce `znackyEn` a `encyklopedieEn`, mapy v šablonách a test obsahu

**Files:**
- Modify: `src/content.config.ts`, `src/pages/znacky/index.astro` (ř. 20), `src/pages/znacky/[slug].astro` (ř. 29 a 68), `src/pages/encyklopedie/index.astro` (ř. 22), `src/pages/encyklopedie/[slug].astro` (ř. 22), `src/lib/machine-crosslink.ts` (ř. 11), `tests/i18n/overlay-parita-404.test.ts`
- Create: `tests/i18n/en-content.test.ts`, `src/content/znacky-en/.gitkeep`, `src/content/encyklopedie-en/.gitkeep`

- [ ] **Step 1: Napiš test obsahu (ať selže)** — `tests/i18n/en-content.test.ts`:

```ts
// tests/i18n/en-content.test.ts
// Parita a čistota anglického obsahu (znacky-en, encyklopedie-en) proti cs zdroji.
// Běží vždy, i když je EN tmavé: obsah musí být správně dřív, než se zveřejní.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = process.cwd();
const COLLECTIONS = [
  { name: 'znacky', cs: 'src/content/znacky', en: 'src/content/znacky-en' },
  { name: 'encyklopedie', cs: 'src/content/encyklopedie', en: 'src/content/encyklopedie-en' },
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
function diffShape(a: any, b: any, p: string, inT: boolean, out: string[]): void {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) { out.push(`${p}: jiná délka pole`); return; }
    a.forEach((x, i) => diffShape(x, b[i], `${p}[${i}]`, inT, out));
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !(a instanceof Date)) {
    const ka = Object.keys(a).sort(); const kb = Object.keys(b).sort();
    if (ka.join() !== kb.join()) { out.push(`${p}: jiné klíče (${ka.join()} ≠ ${kb.join()})`); return; }
    for (const k of ka) diffShape(a[k], b[k], `${p}.${k}`, inT || TRANSLATABLE.has(k), out);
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
const digitRuns = (s: string) => (s.match(/\d+/g) ?? []).sort().join(',');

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
          diffShape(cs.fm, en.fm, '', false, out);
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
          expect(digitRuns(en.raw)).toBe(digitRuns(cs.raw));
        });
        it('rozsah těla odpovídá originálu (0,6–1,4×)', () => {
          const r = en.body.length / Math.max(cs.body.length, 1);
          expect(r, `poměr ${r.toFixed(2)}`).toBeGreaterThan(0.6);
          expect(r, `poměr ${r.toFixed(2)}`).toBeLessThan(1.4);
        });
        it('anglicky: žádná čeština/němčina/polština, žádné Kč ani PS', () => {
          // URL (např. cs.wikipedia.org/wiki/Škoda) se nekontrolují, jsou beze změny a hlídá je test frontmatteru.
          expect(leakedWords(en.raw.replace(/https?:\/\/\S+/g, ' ')), 'uniklá slova').toEqual([]);
          expect(en.raw).not.toMatch(/\bKč\b/);
          expect(en.raw).not.toMatch(/\d\s*PS\b/);
        });
      });
    }
  });
}
```

Run: `PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-content.test.ts` → Expected: FAIL (`znacky-en` a `encyklopedie-en` neexistují → „stejné slugy“ červené u obou kolekcí).

- [ ] **Step 2: Kolekce** — v `src/content.config.ts` za `znackyDe` (ř. ~205) a za `encyklopedieDe` (ř. ~128) doplň:

```ts
// EN-localized encyclopedia entries (overlay collection). Trh: zahraniční kupci techniky.
const encyklopedieEn = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/encyklopedie-en' }),
  schema: encyklopedieSchema(),
});
```

```ts
// EN-localized brand profiles (overlay collection).
const znackyEn = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/znacky-en' }),
  schema: znackySchema(),
});
```

a do exportu (ř. 347) přidej `encyklopedieEn` za `encyklopedieDe` a `znackyEn` za `znackyDe`. Glob loader u prázdné složky padá — proto vytvoř zástupné soubory a po překladu je smaž:

```bash
mkdir -p /Users/matejsamec/agro-svet/agro-en/src/content/znacky-en /Users/matejsamec/agro-svet/agro-en/src/content/encyklopedie-en
touch /Users/matejsamec/agro-svet/agro-en/src/content/znacky-en/.gitkeep /Users/matejsamec/agro-svet/agro-en/src/content/encyklopedie-en/.gitkeep
```

- [ ] **Step 3: Mapy v šablonách** — do každé mapy přidej `en` (jména přesně takto):

- `src/pages/znacky/index.astro` ř. 20: `const ZNACKY_COLLECTION = { cs: 'znacky', sk: 'znackySk', pl: 'znackyPl', uk: 'znackyUk', de: 'znackyDe', en: 'znackyEn' } as const;`
- `src/pages/znacky/[slug].astro` ř. 29: `const ZN_COLLECTION = { cs: 'znacky', sk: 'znackySk', uk: 'znackyUk', pl: 'znackyPl', de: 'znackyDe', en: 'znackyEn' } as const;` a ř. 68: `const ENC_COLLECTION = { …, de: 'encyklopedieDe', en: 'encyklopedieEn' } as const;`
- `src/pages/encyklopedie/index.astro` ř. 22 a `[slug].astro` ř. 22: `ENC_COLLECTION = { …, de: 'encyklopedieDe', en: 'encyklopedieEn' } as const;`
- `src/lib/machine-crosslink.ts` ř. 11: `const ENC_COLLECTIONS = { cs: 'encyklopedie', sk: 'encyklopedieSk', uk: 'encyklopedieUk', pl: 'encyklopediePl', en: 'encyklopedieEn' } as const;` (`de` se NEdoplňuje — změnilo by DE chování mimo rozsah).

- [ ] **Step 4: Paritní test launchnutých sekcí** — `tests/i18n/overlay-parita-404.test.ts`: do `/znacky` přidej `en: 'src/content/znacky-en'` a přidej sekci:

```ts
  {
    section: '/encyklopedie',
    cs: 'src/content/encyklopedie',
    overlays: { sk: 'src/content/encyklopedie-sk', uk: 'src/content/encyklopedie-uk', pl: 'src/content/encyklopedie-pl', de: 'src/content/encyklopedie-de', en: 'src/content/encyklopedie-en' },
  },
```

(Test přeskočí `en`, dokud není launchnuté; po Task 12 ho zapne.)

- [ ] **Step 5: Ověř, že build typů prochází**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx astro sync && tsc-delta (Task 0 Step 4)`
Expected: `astro sync` bez chyby a `tsc-delta` prázdný. Kdyby `astro sync` na prázdné složce selhal, tento krok přeskoč a ověř ho až po prvních přeložených souborech v Task 6.

- [ ] **Step 6: Commit**

```bash
git add src/content.config.ts src/pages/znacky/index.astro "src/pages/znacky/[slug].astro" src/pages/encyklopedie/index.astro "src/pages/encyklopedie/[slug].astro" src/lib/machine-crosslink.ts tests/i18n/overlay-parita-404.test.ts tests/i18n/en-content.test.ts src/content/znacky-en/.gitkeep src/content/encyklopedie-en/.gitkeep && git commit -m "feat(en): kolekce znackyEn a encyklopedieEn, mapy v šablonách, test parity obsahu (zatím červený)"
```

---

### Task 6: Překlad 22 profilů značek

**Files:**
- Create: `src/content/znacky-en/<slug>.md` × 22 (slugy = názvy souborů v `src/content/znacky/`)
- Delete: `src/content/znacky-en/.gitkeep` (až po prvním překladu)

- [ ] **Step 1: Rozděl na dávky** (seřazené abecedně): D1 = `amazone … fendt` (7), D2 = `horsch … kverneland` (7), D3 = `lemken … zetor` (8). Skutečné rozdělení vypočti:

```bash
ls /Users/matejsamec/agro-svet/agro-en/src/content/znacky | sed -n '1,7p;8,14p;15,22p'
```

- [ ] **Step 2: Spusť 3 subagenty (`model: sonnet`, paralelně)**, každý jednu dávku. Zadání agenta (doslova, doplň jen seznam souborů):

```text
Cíl: přelož profily značek zemědělské techniky z češtiny do britské angličtiny.
Pracovní adresář: /Users/matejsamec/agro-svet/agro-en (git worktree, nic nemaž, nepushuj, necommituj).
Vstup: /Users/matejsamec/agro-svet/agro-en/src/content/znacky/<soubor>.md (čti přes Read).
Vzor stylu: /Users/matejsamec/agro-svet/agro-en/src/content/znacky-de/<soubor>.md (jak se překládá frontmatter a tělo; angličtinu piš vlastní).
Výstup: stejný název souboru v /Users/matejsamec/agro-svet/agro-en/src/content/znacky-en/ (zapiš přes Write).

Pravidla:
1. Frontmatter: překládej jen text (popis, zeme, snapshot label/value, timeline label/detail, financials note/revenue/netIncome, founder.note, sources.title jen když je to popis, ne název publikace). Beze změny: name, slug, logo, zalozena, website, wikipedia, wikidata, kategorie, aktualizovano, founder.name/birth/death, timeline.year, financials.year, sources.url. Stejné klíče, stejné pořadí, stejný počet položek polí.
2. Tělo: stejné nadpisy (## stejný počet a pořadí), stejné řádky tabulek, stejné odkazy [text](cesta) — cesty beze změny (/encyklopedie/…), text odkazu přelož.
3. Čísla: nepřidávej, neodebírej, nepřepočítávej. Česká sazba 12 800 → anglicky 12,800; desetinná čárka → tečka (9,0 → 9.0). Slovní čísla nahrazená číslicemi nebo naopak nedělej. Kontrola: posloupnosti číslic v celém souboru musejí být stejné jako v originále.
4. Jednotky: výkon v kW a hp (metrické koně, ne PS). Ceny „CZK“, žádný přepočet kurzem. Data v prózě „12 March 2024“.
5. Tvrzení vázaná na Česko začni „In the Czech Republic …“ (pozice na českém trhu, české prodejní sítě apod.).
6. Nic nevymýšlej: žádná nová fakta, parametry ani tvrzení; co v originále není, v překladu být nesmí.
7. Žádná čeština ani němčina v textu. Vlastní jména (osoby, města, firmy) ponech v původním pravopisu s velkým počátečním písmenem.
8. Příkazy: nepoužívej Bash. Čti Read, piš Write. Nepoužívej `cd`, `&&`, `;`, `|`, `$`, `for`, `>`, `*`, `{}`.
Po dokončení vypiš jen seznam zapsaných souborů a případné pochybnosti (jedna věta na soubor).
```

- [ ] **Step 3: Ověř sám (hlášení agenta nestačí)**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-content.test.ts -t "znacky-en" 2>&1 | tail -60`
Expected: PASS pro všech 22 × 5 testů + „stejné slugy“. Každý červený test opravit ručně (nebo vrátit agentovi konkrétní řádek): nejčastější jsou (a) `diffShape` — agent přeložil `name`/`url`/`year`, (b) `digitRuns` — „dvacet“ → „20“ nebo „tis.“ → „thousand“ (přepiš tak, aby číslice zůstaly), (c) `leakedWords` — zbylé české slovo; legitimní vlastní jméno s malým počátečním písmenem (výjimečné) přidej do `ALLOWED_LOWERCASE_FOREIGN` s komentářem proč.

- [ ] **Step 4: Věcná kontrola vzorku** — přečti celé `fendt.md`, `zetor.md`, `bednar.md` (český původ a licence) a ověř: žádné vymyšlené údaje, „In the Czech Republic“ u českých tvrzení, žádný text typu „as an AI“. Pozn.: `bednar` a `joskin` mají logo s povinnou atribucí — frontmatter `logo` beze změny.

- [ ] **Step 5: Úklid a commit**

```bash
cd /Users/matejsamec/agro-svet/agro-en && rm -f src/content/znacky-en/.gitkeep && git add src/content/znacky-en && git commit -m "feat(en): profily 22 značek v angličtině"
```

---

### Task 7: Překlad 38 hesel encyklopedie

**Files:**
- Create: `src/content/encyklopedie-en/<slug>.md` × 38
- Delete: `src/content/encyklopedie-en/.gitkeep`

- [ ] **Step 1: Dávky po 7–8 souborech** (5 dávek, abecedně): `ls /Users/matejsamec/agro-svet/agro-en/src/content/encyklopedie | sed -n '1,8p;9,16p;17,24p;25,31p;32,38p'`. Spusť max. 3 agenty najednou (`model: sonnet`), zbylé po dokončení první vlny.

- [ ] **Step 2: Zadání agenta** — stejné jako Task 6 Step 2 s těmito rozdíly (nahraď jimi body 1 a 4, ostatní pravidla beze změny; cesty `encyklopedie` místo `znacky`):

```text
Vstup: /Users/matejsamec/agro-svet/agro-en/src/content/encyklopedie/<soubor>.md; vzor stylu: …/encyklopedie-de/<soubor>.md; výstup: …/encyklopedie-en/<soubor>.md.
1. Frontmatter — PŘEKLÁDEJ: popis, titulek (max. 60 znaků, jinak test spadne), vykon, hmotnost, engine, transmission, seriesName, highlights, faq (q i a), youtubeTitle, galerie[].alt, recenze (verdikt, plusy, minusy), technickeUdaje (zdroj, zdrojMereni, skupiny[].nazev, polozky[].k a .v).
   BEZE ZMĚNY: name, slug, znacka, kategorie (enum), rok_uvedeni, heroImage, všechny URL (sourceUrl, zdrojUrl, zdrojMereniUrl, sourceUrl u heroCredit/galerie), heroCredit.author/license, youtubeId, powerHp, powerKw, weightKg, yearTo, model3d.*, lastVerified, recenze.hodnoceni a .datum, mereno, sourceName.
   sourceUrl nech přesně jako v cs (mezinárodní adresa výrobce); NEvymýšlej jazykové varianty URL.
4. Výkon: „415 k (305 kW)“ → „415 hp (305 kW)“; hmotnost „cca 12 800 kg“ → „approx. 12,800 kg“; objem „9,0 L“ → „9.0 L“.
```

- [ ] **Step 3: Ověř sám**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-content.test.ts 2>&1 | tail -80`
Expected: PASS (obě kolekce, 60 × 5 testů + 2× „stejné slugy“). Opravy jako v Task 6 Step 3; navíc typická chyba u encyklopedie: `titulek` nad 60 znaků (schéma `z.string().max(60)` shodí `astro sync`) a `faq` s jiným počtem položek.

- [ ] **Step 4: Věcná kontrola vzorku** — přečti celé `fendt-942-vario.md`, `zetor-major-80.md`, `valtra-t254.md`; ověř odpovědi `faq` proti číslům v `vykon`/`technickeUdaje` (žádný rozpor, žádné nové údaje).

- [ ] **Step 5: Úklid, schéma a commit**

```bash
cd /Users/matejsamec/agro-svet/agro-en && rm -f src/content/encyklopedie-en/.gitkeep && PATH=/opt/homebrew/bin:$PATH npx astro sync 2>&1 | tail -5
git add src/content/encyklopedie-en && git commit -m "feat(en): 38 hesel encyklopedie v angličtině"
```

Expected: `astro sync` bez chyby schématu.

---

### Task 8: `/znacky/srovnani/**` je v EN noindex

**Files:**
- Modify: `src/i18n/utils.ts` (`NOINDEX_PATHS`, ~ř. 272)
- Test: `tests/i18n/en-launch.test.ts`

- [ ] **Step 1: Napiš test (ať selže)** — do `tests/i18n/en-launch.test.ts` přidej (import `isNoindexPath` doplň do řádku s importem z `utils`):

```ts
describe('EN: srovnání značek je noindex', () => {
  it('hub i dvojice /znacky/srovnani/** jsou noindex, profily značek ne', () => {
    expect(isNoindexPath('en', '/znacky/srovnani/')).toBe(true);
    expect(isNoindexPath('en', '/znacky/srovnani/fendt-vs-zetor/')).toBe(true);
    expect(isNoindexPath('en', '/znacky/fendt/')).toBe(false);
    expect(isNoindexPath('en', '/znacky/')).toBe(false);
    // DE se nemění (její pravidlo je /srovnani/<x>, ne /znacky/srovnani)
    expect(isNoindexPath('de', '/znacky/srovnani/fendt-vs-zetor/')).toBe(false);
  });
});
```

Run: `PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-launch.test.ts -t "srovnání značek"` → Expected: FAIL.

- [ ] **Step 2: Implementuj** — v `NOINDEX_PATHS` ponech řádek `de` beze změny a přidej `en`. Výsledek:

```ts
const NOINDEX_PATHS: Partial<Record<Locale, RegExp[]>> = {
  de: [/^\/srovnani\/[^/]+\/?$/],
  // EN F1: srovnání značek (hub + dvojice) odkazuje do /stroje, /srovnani a bazaru, které
  // v EN nejsou, a stovky dvojic by byly tenký obsah. Zveřejní se s F2.
  en: [/^\/znacky\/srovnani(\/.*)?$/],
};
```

- [ ] **Step 3: Testy zelené + commit**

Run: `PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-launch.test.ts tests/i18n/sitemap-mirror.test.ts tests/i18n/de-launch.test.ts`
Expected: PASS.

```bash
git add src/i18n/utils.ts tests/i18n/en-launch.test.ts && git commit -m "feat(en): /znacky/srovnani/** je v EN noindex a mimo sitemapu"
```

---

### Task 9: Kontrolní skript HTML a plná sada

**Files:**
- Create: `scripts/check-en-html.mjs`

- [ ] **Step 1: Vytvoř skript** `scripts/check-en-html.mjs`:

```js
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

function visibleText(html) {
  return html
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
    const lw = leaked(raw.replace(/https?:\/\/[^"\s]+/g, ' '));
    if (lw.length) bad(p, `JSON-LD česká slova: ${[...new Set(lw)].slice(0, 8).join(', ')}`);
  }
  console.log(`ok? ${p}  robots="${robots}"`);
}
if (problems.length) { console.error('\nNÁLEZY:\n' + problems.join('\n')); process.exit(1); }
console.log(`\nVše v pořádku (${PATHS.length} stránek, očekáváno: ${opt.expect}).`);
```

- [ ] **Step 2: Plná sada**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run 2>&1 | grep -E "Test Files|Tests |FAIL" | head -20
```

Expected: všechny soubory zelené. Základ byl `205 / 2043`; přibývají `en-link-gating`, `en-content` (≈ 60 × 5 + 3 testy), nové bloky v `en-launch` a `auto-linker-locale`. Případné `Test timed out in 5000ms` u třech známých testů → izolovaně `--testTimeout=60000`.

- [ ] **Step 3: `tsc-delta` (Task 0 Step 4)** — Expected: prázdný výstup.

- [ ] **Step 4: Build**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npm run build 2>&1 | tail -15; git status --short
```

Expected: build bez chyby (spec uvádí Node 22, platí ale Astro 7 + Node ≥ 24). Lokální build přepíše OG PNG a `content-dates.json` (paměť `project-next-astro-zaplaty-2026-11-19`): `git status` ukáže cizí změny → vrať je `git checkout -- <soubor>`, do commitu nepatří.

- [ ] **Step 5: Commit**

```bash
git add scripts/check-en-html.mjs && git commit -m "feat(en): scripts/check-en-html.mjs — kontrola vykresleného HTML (jazyk, robots, úniky)"
```

---

### Task 10: Zkouška v režimu „zveřejněno“ a porovnání HTML ostatních jazyků

**Files:** žádné trvalé změny (`utils.ts` se dočasně upraví a vrátí).

- [ ] **Step 1: Dočasně zapni zveřejnění (necommituje se)**

V `src/i18n/utils.ts` změň `en: [],` (ř. ~251) na:

```ts
  en: ['/', '/znacky', '/encyklopedie'],
```

a v `src/i18n/nav.ts` z `HIDDEN_SECTIONS.en` dočasně odeber `'tech'`. (Obojí vrátí Step 6.)

- [ ] **Step 2: Spusť dva dev servery** (nový stav a srovnávací stav před F1)

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx astro dev --port 4401
cd /Users/matejsamec/agro-svet/agro-en-base && PATH=/opt/homebrew/bin:$PATH npx astro dev --port 4402
```

(`astro dev` se spouští jako démon; na konci `astro dev stop --root <cesta>` pro obě.) Počkej, až `curl -s -o /dev/null -w "%{http_code}" http://localhost:4401/znacky/` a `…:4402/znacky/` vrátí `200`.

- [ ] **Step 3: EN stránky — skript proti dev serveru v režimu „launched“**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH node scripts/check-en-html.mjs http://localhost:4401 --expect=launched`
Expected: `Vše v pořádku (8 stránek, očekáváno: launched).` Každý nález oprav v šabloně/obsahu (nejčastější: zapomenutý odkaz bez `canLinkToSection`, chybějící klíč `ui/en.ts` → česká věta v textu, česká slova v JSON-LD) a skript pusť znovu; po každé opravě patří nová červená zkouška do `tests/i18n/en-link-gating.test.ts` (GUARDS) nebo `en-launch.test.ts`.

- [ ] **Step 4: Ruční pohled na 3 stránky** (Playwright MCP, snímek PNG do scratchpadu, desktop + 390 px): `http://localhost:4401/en/`, `/en/znacky/fendt/`, `/en/encyklopedie/fendt-942-vario/`. Zkontroluj: žádná prázdná sekce po schovaném katalogu, hlavička bez lupy, patička jen s povolenými odkazy, blok fotografií (`foto.blok.*`) u stránky s licencovaným logem (`/en/znacky/bednar/`: autor + licence + odkaz na zdroj). Hodnotu `foto.blok.nadpis` zjisti `grep "'foto.blok.nadpis'" src/i18n/ui/en.ts` a ověř, že je v HTML: `curl -s http://localhost:4401/en/znacky/bednar/ | grep -c "<text>"` (nahraď hodnotou).

- [ ] **Step 5: Porovnání HTML ostatních jazyků proti stavu před F1** — skript do scratchpadu `html-compare.mjs`:

```js
// html-compare.mjs <novyBase> <staryBase> — vypíše rozdíly HTML mezi dvěma servery.
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const [A, B] = process.argv.slice(2);
const LOCALES = ['', '/sk', '/uk', '/pl', '/de'];
const PATHS = ['/znacky/', '/znacky/fendt/', '/znacky/zetor/', '/encyklopedie/', '/encyklopedie/fendt-942-vario/', '/stroje/', '/stroje/fendt/', '/slovnik/', '/kontakt/', '/redakce/'];
const norm = (h) => h
  .replace(/\s*data-astro-source-(?:loc|file)="[^"]*"/g, '')
  .replace(/\/Users\/matejsamec\/agro-svet\/agro-en(?:-base)?/g, '/WT')
  .replace(/localhost:440[12]/g, 'HOST')
  .replace(/>\s+</g, '><');
mkdirSync('cmp/a', { recursive: true }); mkdirSync('cmp/b', { recursive: true });
let n = 0;
for (const l of LOCALES) for (const p of PATHS) {
  const [a, b] = await Promise.all([A, B].map(async (base) => norm(await (await fetch(base + l + p)).text())));
  const f = `${l.replace('/', '') || 'cs'}_${p.replace(/\W+/g, '_')}.html`;
  writeFileSync(`cmp/a/${f}`, a.replace(/></g, '>\n<')); writeFileSync(`cmp/b/${f}`, b.replace(/></g, '>\n<')); n++;
}
console.log(n, 'dvojic uloženo; diff:');
try { console.log(execSync('diff -r cmp/b cmp/a || true', { encoding: 'utf8', maxBuffer: 1 << 26 }).slice(0, 12000)); } catch (e) { console.log(e.message); }
```

Run: `cd /private/tmp/claude-501/-Users-matejsamec/b685c540-31b9-4c1e-a72a-96eab763b2b0/scratchpad && PATH=/opt/homebrew/bin:$PATH node html-compare.mjs http://localhost:4401 http://localhost:4402`

Expected: rozdíly **jen** tří druhů — (a) řádek `<link rel="alternate" hreflang="en" …>` na launchnutých cestách (`/znacky/`, `/znacky/fendt/`, `/encyklopedie/…`), (b) `"en-GB"` v `inLanguage` v sitewide JSON-LD, (c) položka EN v přepínači jazyků. Cokoli jiného (zejména jakákoli změna v cs/sk/uk/pl/de patičce, hlavičce nebo tělech stránek) = chyba brány → vrať se do Task 1–3. Stránky, které selžou na obou serverech stejně (např. chybějící Supabase), se ignorují.

- [ ] **Step 6: Vrať dočasné změny a zastav servery**

```bash
cd /Users/matejsamec/agro-svet/agro-en && git checkout -- src/i18n/utils.ts src/i18n/nav.ts && git status --short
PATH=/opt/homebrew/bin:$PATH npx astro dev stop --root /Users/matejsamec/agro-svet/agro-en
PATH=/opt/homebrew/bin:$PATH npx astro dev stop --root /Users/matejsamec/agro-svet/agro-en-base
```

Expected: `git status` čistý (žádné `utils.ts` ani `nav.ts`), oba servery zastavené. Pokud Step 3/5 vedly k opravám, jsou už commitnuté (jinak `git checkout` výše by je smazal — opravy commituj před Step 6 jen na souborech, které NEJSOU `utils.ts`/`nav.ts` s dočasnou změnou; úpravy `utils.ts` uprav až po vrácení).

---

### Task 11: Nasazení A („tmavě“) — jen po výslovném souhlasu usera

**Files:** žádné změny v repu. ‼️ Bez souhlasu usera se NIC nepushuje ani nenasazuje.

- [ ] **Step 1: Bezpečnostní kontrola**

Run: `node ~/samec-security/samec-security/ci/security-check.mjs /Users/matejsamec/agro-svet/agro-en`
Expected: bez `FAIL` (F1 nepřidává endpoint ani formulář; kontrola je jen formální).

- [ ] **Step 2: Požádej usera o souhlas** jednou větou: „F1 tmavě je připravená (EN obsah + brány, `/en/…` zůstává noindex, cs/sk/uk/pl/de HTML beze změny); pushnout `feat/en-locale:master` a nasadit?“ — dál jen po „ano“.

- [ ] **Step 3: Push a nasazení (po souhlasu)**

```bash
cd /Users/matejsamec/agro-svet/agro-en && git push origin feat/en-locale:master
~/.claude/skills/coolify-deploy/deploy.sh deploy n132yjaw951x4x3sy665rnvz --marker "<první věta <h1> z lokálního /en/znacky/>" --url https://agro-svet.cz/en/znacky/ --repo /Users/matejsamec/agro-svet/agro-en
```

Marker = anglický `<h1>` z `curl -s http://localhost:4401/en/znacky/` (zkopíruj skutečný text). ‼️ Hlášení „deployment queued“ ani HTTP 200 nejsou důkaz: marker musí produkce vrátit opakovaně s cache-busterem.

- [ ] **Step 4: Ověř produkci v režimu „dark“**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH node scripts/check-en-html.mjs https://agro-svet.cz --expect=dark
for u in /znacky/ /znacky/fendt/ /encyklopedie/ /sitemap/en.xml; do printf "%s " $u; curl -s -o /dev/null -w "%{http_code}\n" "https://agro-svet.cz${u}?cb=$(date +%s)"; done
curl -s "https://agro-svet.cz/sitemap.xml?cb=$(date +%s)" | grep -c "sitemap/en.xml"
```

Expected: skript `Vše v pořádku (…očekáváno: dark)`; `/znacky/` `/znacky/fendt/` `/encyklopedie/` → `200`; `/sitemap/en.xml` → `404`; poslední příkaz `0` (EN není v indexu sitemap). Cs stránky `/znacky/fendt/` a `/encyklopedie/fendt-942-vario/` neobsahují `hreflang="en"`.

- [ ] **Step 5: Zapiš stav** — do paměti `project-agro-svet-en-verze-2026-12-18` doplň řádek „F1 tmavě nasazeno <datum>, commit <hash>, zveřejnění čeká na právní bránu (3e74ba15)“. Úkol 03c4f46c ZŮSTÁVÁ otevřený.

---

### Task 12: Právní brána a zveřejnění B — jen po splnění podmínek a výslovném souhlasu usera

**Podmínky (všechny, jinak STOP a oznam userovi, co chybí):**
1. Úkol usera `3e74ba15` hotový: cookie lišta `cc.*` a právní texty EN (`/podminky-pouziti`, `/zpracovani-osobnich-udaju`, `/redakce`, `/dsa-kontakt`) přeložené, s doložkou „The Czech version prevails“, prošlé právníkem. Přidání těchto cest do `LAUNCHED_PREFIXES.en` je samostatný plán (texty dodá user); F1 je nezveřejňuje.
2. User výslovně schválil zveřejnění `/en/` (nejde o banalitu: změní se hreflang a sitemapa na cs stránkách).
3. GSC: poslední kontrola po nasazení F0 nevykazuje propad (user říká „ano“).

**Files:**
- Modify: `src/i18n/utils.ts` (`LAUNCHED_PREFIXES.en`), `src/i18n/nav.ts` (`HIDDEN_SECTIONS.en`), `src/components/home/HomeEn.astro`
- Test: `tests/i18n/en-launch.test.ts`, `tests/i18n/en-home.test.ts`, `tests/i18n/launched-reachable.test.ts` (HUB_FILE)

- [ ] **Step 1: Přepiš testy na stav „F1 zveřejněno“ (ať selžou)**

`tests/i18n/en-launch.test.ts`: `ALLOWED_EN_SECTIONS` na `['/', '/znacky', '/encyklopedie']`; blok `describe('EN je tmavé'` přejmenuj na `describe('EN po F1'`; v něm **nahraď** dva stávající testy („ve F0 nic není launchnuté a odkazy zůstávají na cs“ a „navigace a patička neobsahují žádný odkaz na /en/ ani cs-fallback“) těmito dvěma (test `LAUNCHED_PREFIXES.en obsahuje jen povolené sekce` zůstává):

```ts
  it('F1: launchnuté jsou přesně /, /znacky a /encyklopedie', () => {
    expect(LAUNCHED_PREFIXES.en).toEqual(['/', '/znacky', '/encyklopedie']);
    expect(isLaunchedPath('en', '/znacky/fendt/')).toBe(true);
    expect(isLaunchedPath('en', '/stroje/')).toBe(false);
    expect(localizeInternalHref('en', '/znacky/')).toBe('/en/znacky/');
    expect(localizeInternalHref('en', '/stroje/')).toBe('/stroje/'); // nelaunchnuté → cs (proto je brána v šablonách)
  });
  it('navigace a patička EN vedou jen do /en/', () => {
    const navLinks = getNav('en').flatMap((i) => [i.href, ...(i.children ?? []).map((c) => c.href)]);
    const footLinks = getFooterColumns('en').flatMap((c) => c.links.map((l) => l.href));
    const all = [...navLinks, ...footLinks];
    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((h) => !h.startsWith('/en/'))).toEqual([]);
  });
```

a test sitewide JSON-LD změň na `expect(web?.inLanguage).toEqual(['cs-CZ', 'sk-SK', 'pl-PL', 'uk-UA', 'de-DE', 'en-GB']);` (název testu: „… obsahuje en-GB, protože EN má launchnutou sekci“). `tests/i18n/launched-reachable.test.ts`: do `HUB_FILE` přidej `en: 'src/components/home/HomeEn.astro',`.

`tests/i18n/en-home.test.ts`: test „nemá žádné karty“ nahraď:

```ts
  it('má právě dvě karty: /en/znacky/ a /en/encyklopedie/ (obojí launchnuté)', () => {
    const hrefs = [...code.matchAll(/href:\s*'(\/en\/[^']*)'/g)].map((m) => m[1]);
    expect(hrefs).toEqual(['/en/znacky/', '/en/encyklopedie/']);
  });
```

Run: `PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-launch.test.ts tests/i18n/en-home.test.ts tests/i18n/launched-reachable.test.ts tests/i18n/overlay-parita-404.test.ts` → Expected: FAIL.

- [ ] **Step 2: Zveřejni** — `src/i18n/utils.ts`: `en: [],` → `en: ['/', '/znacky', '/encyklopedie'],` s komentářem:

```ts
  // EN F1 (2026-12): jen sekce s reálným anglickým obsahem (22 značek, 38 hesel encyklopedie).
  // NElaunchnuto záměrně: /stroje, /srovnani (F2), /statistiky, /data (F3), právní stránky
  // (čekají na překlad a právníka), /hledat, /slovnik, /zebricky, /bazar. /znacky/srovnani je
  // noindex (NOINDEX_PATHS.en). Odkazy do nelaunchnutých sekcí hlídá canLinkToSection().
  en: ['/', '/znacky', '/encyklopedie'],
```

`src/i18n/nav.ts`: z `HIDDEN_SECTIONS.en` odeber `'tech'` → `en: ['bazar', 'photo', 'farms', 'tema', 'animals', 'data'],` a uprav komentář nad ním (F1 odemkla `tech`; děti filtruje `isLaunchedPath`, takže zbude „Brands“).

- [ ] **Step 3: HomeEn — dvě karty** — v `src/components/home/HomeEn.astro` do frontmatteru (mezi `---`) přidej a pod odstavec `hen-lede` vykresli:

```astro
const CARDS = [
  { href: '/en/znacky/', icon: '🏭', title: 'Brands', desc: 'Profiles of 22 agricultural machinery manufacturers: history, product range and position on the market.' },
  { href: '/en/encyklopedie/', icon: '📚', title: 'Machinery encyclopedia', desc: 'In-depth portraits of individual tractors and combine harvesters: engine, transmission, equipment and who they are for.' },
];
```

```astro
    <ul class="hen-cards">
      {CARDS.map((c) => (
        <li>
          <a href={c.href} class="hen-card">
            <span class="hen-card-icon" aria-hidden="true">{c.icon}</span>
            <strong>{c.title}</strong>
            <span>{c.desc}</span>
          </a>
        </li>
      ))}
    </ul>
```

a do `<style>`:

```css
  .hen-cards { list-style: none; padding: 0; margin: 0 0 32px; display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); }
  .hen-card { display: flex; flex-direction: column; gap: 6px; height: 100%; padding: 22px; border-radius: 14px; background: #fff; box-shadow: 0 0 10px rgba(0,0,0,.12); color: inherit; text-decoration: none; }
  .hen-card:hover { box-shadow: 0 4px 18px rgba(0,0,0,.18); }
  .hen-card-icon { font-size: 1.6rem; }
```

Text `description` v `<Layout>` (`English`) a `title` zůstávají (test `en-home` je hlídá). Věta v `hen-lede` „The English edition is being built section by section.“ ponech.

- [ ] **Step 4: Testy, `tsc-delta`, plná sada**

Run: `cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run 2>&1 | grep -E "Test Files|Tests |FAIL"` a `tsc-delta`.
Expected: vše zelené (nově se zapnou `overlay-parita-404` pro `en` — 22/38 souborů —, `sitemap-mirror`, `nav`), `tsc-delta` prázdný.

- [ ] **Step 5: Lokální kontrola v režimu launched + porovnání HTML** — zopakuj Task 10 Step 2, 3, 5 (nyní už bez dočasné úpravy; základ `agro-en-base` zůstává `e86ed22b`). Expected: `check-en-html.mjs … --expect=launched` zelený; `html-compare.mjs` jen tři povolené druhy rozdílů ze Zjištění 4. Servery zastav (`astro dev stop`).

- [ ] **Step 6: Commit**

```bash
cd /Users/matejsamec/agro-svet/agro-en && git add src/i18n/utils.ts src/i18n/nav.ts src/components/home/HomeEn.astro tests/i18n/en-launch.test.ts tests/i18n/en-home.test.ts tests/i18n/launched-reachable.test.ts && git commit -m "feat(en): F1 — zveřejnění /en/, /en/znacky/ a /en/encyklopedie/"
```

- [ ] **Step 7: Souhlas, push a nasazení** (znovu výslovně od usera, viz podmínka 2)

```bash
node ~/samec-security/samec-security/ci/security-check.mjs /Users/matejsamec/agro-svet/agro-en
git push origin feat/en-locale:master
~/.claude/skills/coolify-deploy/deploy.sh deploy n132yjaw951x4x3sy665rnvz --marker "Machinery encyclopedia" --url https://agro-svet.cz/en/ --repo /Users/matejsamec/agro-svet/agro-en
```

---

### Task 13: Ověření produkce po zveřejnění a uzavření

**Files:** žádné změny v repu.

- [ ] **Step 1: Skript a sitemapa na produkci** (až po konvergenci Coolify blue-green okna, ~48 s)

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH node scripts/check-en-html.mjs https://agro-svet.cz --expect=launched
curl -s "https://agro-svet.cz/sitemap/en.xml?cb=$(date +%s)" | grep -o "<loc>[^<]*</loc>" | wc -l
curl -s "https://agro-svet.cz/sitemap/en.xml?cb=$(date +%s)" | grep -o "<loc>[^<]*</loc>" | grep -vE "/en/(znacky|encyklopedie)/|/en/</loc>" | head
curl -s "https://agro-svet.cz/sitemap.xml?cb=$(date +%s)" | grep -c "sitemap/en.xml"
curl -s "https://agro-svet.cz/robots.txt?cb=$(date +%s)" | grep -i "en"
```

Expected: skript zelený; počet `<loc>` = **63** (1 + 1 + 22 + 1 + 38); druhý příkaz nevypíše nic (žádná URL mimo `/en/`, `/en/znacky/…`, `/en/encyklopedie/…`) a nejsou tam žádné `/znacky/srovnani`; `sitemap.xml` obsahuje `sitemap/en.xml` (1); `robots.txt` nemá `Disallow: /en/`. Počet jiný než 63 → vypiš rozdíl proti očekávání a rozhodni s userem, jestli je URL v pořádku (každá musí být skutečná EN stránka).

- [ ] **Step 2: Cs stránky na produkci** — `curl -s "https://agro-svet.cz/znacky/fendt/?cb=$(date +%s)" | grep -c 'hreflang="en"'` → `1`; `…/stroje/fendt/…` (nelaunchnutá sekce) → `0`; cs/sk/de `/znacky/` stále 200 a bez změny jinde (rychlá prohlídka v prohlížeči).

- [ ] **Step 3: Nástroje pro správce** — user: v GSC přidat sitemapu `https://agro-svet.cz/sitemap/en.xml` a požádat o indexaci `/en/`. Založ úkol: `node ~/.claude/scripts/ukoly.mjs add "agro-svet EN: po 2–3 týdnech zkontrolovat v GSC indexaci /en/ a při propadu STOP před F2 (stroje + srovnání)" --projekt agro-svet --kdo human --kos week --priorita 2 --prinos traffic`.

- [ ] **Step 4: Uzavři** — `node ~/.claude/scripts/ukoly.mjs done 03c4f46c` (až po Step 1 a 2 zelených; úkol zní „F1 značky + encyklopedie“). Do paměti `project-agro-svet-en-verze-2026-12-18` zapiš: F1 NASAZENO + datum + commit, počet URL v sitemapě, otevřené: F2 čeká na GSC 2–3 týdny + souhlas usera (`/stroje/` je SEO-citlivé), `enc.list.introPlain` existuje ve všech 6 slovnících, brána `canLinkToSection` (jak ji rozšířit v F2: přidat sekci do `LAUNCHED_PREFIXES.en` a ve šablonách se odkaz sám odemkne). Odstraň srovnávací worktree: `git -C /Users/matejsamec/agro-svet/agro-en worktree remove --force /Users/matejsamec/agro-svet/agro-en-base`.

---

## Self-Review

**Pokrytí spec (sekce F1 + Překlad a obsah + Testy a ověření):** značky 22 (Task 6), encyklopedie 38 (Task 7), zveřejnění `/en/` (Task 12), jednotky kW/hp, ceny v CZK, `In the Czech Republic…` (pravidla Task 4, 6, 7), parita počtů a slugů, grep češtiny, čísla beze změny (`en-content.test.ts`), grep natvrdo psané češtiny v šablonách (`check-en-html.mjs` — česká slova ve viditelném textu a JSON-LD), testy `en-launch`, `launched-reachable`, `sitemap-mirror`, `nav` (Task 4, 8, 12), `tsc` + plná sada + build (Task 9; build `npm run build` pustit na konci Task 9 na Node 25 — viz poznámka níž), produkce s cache-busterem, `lang=en`, `index,follow`, self-canonical, hreflang, sitemapa jen launchnuté sekce, zalogovaný počet URL (Task 11, 13), fotky ze stejných zdrojů + atribuce (Task 10 Step 4), právní stránky (Task 12 podmínka 1, Zjištění 5). Pokryto.

**Poznámky k provádění:**
- Foto-audit `~/agro-svet/foto-audit/de/` je vázaný na DE crawl (`crawl.mjs`, `resolved.json`) a v F1 se nespouští: EN používá stejné soubory a stejnou komponentu `PhotoCredits`; kontrola vykreslené atribuce je ruční (Task 10 Step 4).
- `znacky/srovnani/<combo>` na cs stránce: ověř v Task 10 Step 5 i přepínač jazyků na `/znacky/srovnani/<existující-dvojice>/` (nemá nabízet EN, protože cesta je noindex); přidej cestu do `PATHS` v `html-compare.mjs`.

**Placeholdery:** jediné vstupy od jiných než Claude jsou překlady (agenti, hlídané testem), právní texty (user + právník, mimo F1) a marker pro `deploy.sh` (text z lokálního HTML, postup uveden).

**Konzistence jmen:** `canLinkToSection`, `STRICT_LINK_LOCALES`, `znackyEn`, `encyklopedieEn`, `enc.list.introPlain`, `scripts/check-en-html.mjs`, `tests/i18n/en-content.test.ts`, `tests/i18n/en-link-gating.test.ts` — shodně ve všech úkolech.
