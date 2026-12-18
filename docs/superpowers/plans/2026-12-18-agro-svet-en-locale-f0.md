# agro-svět.cz — EN verze, fáze 0 (infrastruktura + HomeEn, „tmavě“) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zapojit `en` jako šestý jazyk (`/en/`) tak, aby kód i testy byly kompletní, ale `/en/` zůstalo „tmavé“: bez hreflang, bez sitemapy, bez odkazu v přepínači, v navigaci a patičce, a s `noindex` na každé stránce.

**Architecture:** Stejné zapojení jako `de`: `locales` + `LAUNCHED_PREFIXES.en = []` (prázdné = nic není launchnuté = vše noindex a nikde nenabízené), rewrite `/en/*` na cs routu už dělá middleware sám, `ui/en.ts` s textem rozhraní, `HomeEn.astro` bez Supabase. Zveřejnění jazyka je pak jen naplnění `LAUNCHED_PREFIXES.en` ve fázi F1 (jiný plán).

**Tech Stack:** Astro 7.4.13 (SSR, `@astrojs/node`), TypeScript, Vitest 4, Node ≥ 24 (lokálně `/opt/homebrew/bin/node` = v25).

**Spec:** `docs/superpowers/specs/2026-12-18-agro-svet-en-locale-design.md`. **Pracovní adresář:** `/Users/matejsamec/agro-svet/agro-en` (větev `feat/en-locale`, upstream odpojený). ‼️ Nikdy `git push`, žádné nasazení: obojí jen po výslovném souhlasu usera.

## Zjištění z přípravy (platí pro celý plán)

- `tsc` na čistém masteru už má **163 starých chyb**. Kontrola se proto dělá jako **rozdíl proti základu** (příkaz v Task 0), cíl = 0 nových řádků.
- Přidání `'en'` do `locales` rozbije **15 testových souborů (25 testů)** a **31 chyb `tsc` ve 22 souborech** (seznam v Task 2). Je to záměr: jsou to „každý jazyk musí mít…“ testy a slouží jako kontrolní seznam. Sada je červená od konce Task 1 do konce Task 3; v tu dobu se commituje po jednotlivých souborech a počet červených testů klesá k 0.
- `getAlternates()` nemá mimo test žádné volající, takže `en` v ní nic na webu neodhalí.
- `sectionSitemapRoute` vrací 404 pro prázdnou sekci a index sitemap vynechá sekci s 0 URL, takže sitemapa je „tmavá“ sama od sebe.
- ‼️ `tests/i18n/launched-reachable.test.ts` parsuje `href: '/en/…'` ze zdroje `HomeEn.astro` a vyžaduje, aby každá karta mířila na launchnutou sekci. Ve F0 proto `HomeEn` **nemá žádné karty** sekcí; přidají se s F1/F2/F3.
- Cookie lišta (`CookieConsent.astro`) bere texty z `ui` přes klíče `cc.*`, takže `ui/en.ts` je musí mít.

## Struktura souborů

| Soubor | Akce | Odpovědnost |
|---|---|---|
| `src/i18n/config.ts` | upravit | `en` v `locales` a `localeNames` |
| `src/i18n/utils.ts` | upravit | `LAUNCHED_PREFIXES.en`, `BCP47.en`, plurál |
| `src/i18n/nav.ts` | upravit | `HIDDEN_SECTIONS.en`, `HIDDEN_NEWS_CATEGORIES.en`, `STRICT_LAUNCHED_NAV_LOCALES` |
| `src/i18n/ui/en.ts` | vytvořit | text rozhraní (chrome + klíče vyžadované testy) |
| `src/i18n/ui/index.ts`, `cs.ts`, `sk.ts`, `uk.ts`, `pl.ts`, `de.ts` | upravit | registrace `en`, klíč `lang.en` |
| `src/layouts/Layout.astro` | upravit | `og:locale`, hreflang `en` jen pro launchnuté cesty |
| `src/components/LangSwitcher.astro` | upravit | `en` v přepínači jen když má aspoň jednu launchnutou sekci |
| `src/components/home/HomeEn.astro` | vytvořit | homepage EN bez karet a bez DB |
| `src/pages/index.astro` | upravit | větev `isEn` |
| `src/lib/sitemap-sections.ts`, `sitemap-mirror.ts`, `src/pages/sitemap/en.xml.ts` | upravit/vytvořit | sitemap sekce `en` (dnes prázdná → 404 a mimo index) |
| `src/i18n/{akcie,dotace,kontakt,prevodniky,svet,znacky-srovnani}.ts`, `src/i18n/kalkulacka/{common,dotace-cap,index}.ts`, `src/lib/{bazar-vek,vcelarstvi}.ts` | upravit | doplnění `en` do `Record<Locale, …>` |
| `tests/i18n/en-launch.test.ts` | vytvořit | hlídá tmavý stav a obsah `ui/en.ts` |

---

### Task 0: Prostředí a základní stavy

**Files:** žádné změny v repu.

- [ ] **Step 1: Ověř worktree, symlink a Node**

```bash
git -C /Users/matejsamec/agro-svet/agro-en status --short --branch
ls -l /Users/matejsamec/agro-svet/agro-en/node_modules
/opt/homebrew/bin/node --version
```

Expected: `## feat/en-locale` bez dalších řádků; `node_modules` je symlink na `/Users/matejsamec/agro-svet/wt-astro7-upgrade/node_modules` (shodný `package.json` i lock s masterem, Astro 7.4.13); Node `v25.x`. Pokud symlink chybí:

```bash
ln -s /Users/matejsamec/agro-svet/wt-astro7-upgrade/node_modules /Users/matejsamec/agro-svet/agro-en/node_modules
```

‼️ Symlink se nikdy nestaguje (vždy `git add` s výčtem cest, nikdy `-A`).

- [ ] **Step 2: Vygeneruj typy Astro**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx astro sync
```

Expected: poslední řádek `[types] Generated …`, vznikne `.astro/` (ignorované gitem).

- [ ] **Step 3: Ulož základ `tsc`**

TypeScript v Astro-7 `node_modules` není, použije se kompilátor z hlavního stromu:

```bash
SP=/private/tmp/claude-501/-Users-matejsamec/e8dbcab9-b8d0-470c-ba47-1fac8af0c196/scratchpad
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH /Users/matejsamec/agro-svet/agro-svet/node_modules/.bin/tsc --noEmit -p tsconfig.json > $SP/tsc-baseline.txt 2>&1; grep -c "error TS" $SP/tsc-baseline.txt
```

Expected: `163`.

- [ ] **Step 4: Ulož základ testů**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run 2>&1 | grep -E "Test Files|Tests "
```

Expected: `Test Files  203 passed (203)` a `Tests  2019 passed (2019)`.

- [ ] **Step 5: Zapiš si příkaz `tsc-delta`** (používá se v dalších úkolech; vypíše jen NOVÉ chyby proti základu)

```bash
SP=/private/tmp/claude-501/-Users-matejsamec/e8dbcab9-b8d0-470c-ba47-1fac8af0c196/scratchpad
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH /Users/matejsamec/agro-svet/agro-svet/node_modules/.bin/tsc --noEmit -p tsconfig.json > $SP/tsc-now.txt 2>&1
diff <(grep "error TS" $SP/tsc-baseline.txt | sed -E 's/\([0-9]+,[0-9]+\)//' | sort -u) <(grep "error TS" $SP/tsc-now.txt | sed -E 's/\([0-9]+,[0-9]+\)//' | sort -u) | grep '^>' | cut -c1-200
```

Expected před jakoukoli změnou: prázdný výstup.

(Bez commitu, nic se neměnilo.)

---

### Task 1: Registrace jazyka `en` (config, utils, nav, ui, Layout, přepínač)

**Files:**
- Modify: `src/i18n/config.ts`, `src/i18n/utils.ts`, `src/i18n/nav.ts`, `src/i18n/ui/index.ts`, `src/i18n/ui/{cs,sk,uk,pl,de}.ts`, `src/layouts/Layout.astro`, `src/components/LangSwitcher.astro`
- Create: `src/i18n/ui/en.ts` (zatím jen `lang.*`; plný obsah v Task 3)
- Test: `tests/i18n/config.test.ts`, `tests/i18n/utils.test.ts`, `tests/i18n/plural.test.ts`

- [ ] **Step 1: Přepiš testy na očekávaný stav (ať selžou)**

`tests/i18n/config.test.ts`: změň tři bloky:

```ts
  it('obsahuje cs, sk, uk, pl, de, en a default je cs', () => {
    expect(locales).toEqual(['cs', 'sk', 'uk', 'pl', 'de', 'en']);
    expect(defaultLocale).toBe('cs');
  });
```

v `isLocale rozpozná…` nahraď `expect(isLocale('en')).toBe(false);` za `expect(isLocale('en')).toBe(true);` a přidej `expect(isLocale('fr')).toBe(false);`; v bloku `má lidský název…` přidej `expect(localeNames.en).toBe('English');`.

`tests/i18n/utils.test.ts`, blok `getAlternates`: změň název na `vrátí cs/sk/uk/pl/de/en + x-default…` a do očekávaného pole vlož před `x-default`:

```ts
      { hreflang: 'en', href: 'https://agro-svet.cz/en/stroje/' },
```

`tests/i18n/plural.test.ts`: přidej na konec souboru (importy `plural` už soubor má; pokud ne, doplň z `../../src/i18n/utils`):

```ts
describe('plural — en', () => {
  const forms = { one: 'machine', few: 'machines', many: 'machines' };
  it('1 = singulár, vše ostatní vč. 0 = plurál', () => {
    expect(plural('en', 1, forms)).toBe('machine');
    expect(plural('en', 0, forms)).toBe('machines');
    expect(plural('en', 2, forms)).toBe('machines');
    expect(plural('en', 5, forms)).toBe('machines');
    expect(plural('en', 21, forms)).toBe('machines');
  });
});
```

- [ ] **Step 2: Spusť testy, ať vidíš selhání**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/config.test.ts tests/i18n/utils.test.ts tests/i18n/plural.test.ts 2>&1 | grep -E "FAIL|Tests "
```

Expected: selžou `config`, `isLocale`, `getAlternates` a `plural — en` (en zatím neexistuje).

- [ ] **Step 3: `config.ts`**

Řádek 1 změň na:

```ts
export const locales = ['cs', 'sk', 'uk', 'pl', 'de', 'en'] as const;
```

a v `localeNames` přidej za `de: 'Deutsch',`:

```ts
  en: 'English',
```

- [ ] **Step 4: `utils.ts`**

a) V `LAUNCHED_PREFIXES` přidej za záznam `de: [...]` (před uzavírací `};` objektu, tj. za `'/jak-na-to'],` na ř. 245):

```ts
  // en: ‼️ ZÁMĚRNĚ PRÁZDNÉ do fáze F1. Prázdné pole = nic není launchnuté:
  // každá /en/* stránka je noindex, /en/ není v hreflang, sitemapě, přepínači
  // jazyků, navigaci ani patičce. Zveřejnění = naplnit pole (viz spec
  // docs/superpowers/specs/2026-12-18-agro-svet-en-locale-design.md).
  // Smí obsahovat jen sekce z ALLOWED_EN_SECTIONS v tests/i18n/en-launch.test.ts.
  en: [],
```

b) V `plural()` změň řádek `if (locale === 'de') return …` na:

```ts
  if (locale === 'de' || locale === 'en') return abs === 1 ? forms.one : forms.many;
```

a komentář nad ním doplň o „en“ (`// de + en: germánská dvojtvarost …`).

c) `BCP47` nahraď za:

```ts
export const BCP47: Record<Locale, string> = {
  cs: 'cs-CZ', sk: 'sk-SK', pl: 'pl-PL', uk: 'uk-UA', de: 'de-DE', en: 'en-GB',
};
```

- [ ] **Step 5: `nav.ts`**

a) V `HIDDEN_SECTIONS` přidej za `de: ['bazar', 'photo', 'farms'],`:

```ts
  // EN: F0 nic nelaunchuje, takže VŠECHNY sekce s dětmi skrýt; `tech` zůstává,
  // aby se po F1 objevila bez zásahu do tohoto souboru (děti filtruje isLaunchedPath).
  // F1 odemkne `tech` (značky, encyklopedie), F3 `data`. `tema`/`animals` nemají EN plán.
  en: ['bazar', 'photo', 'farms', 'tema', 'animals', 'data'],
```

b) V `HIDDEN_NEWS_CATEGORIES` přidej `en: ['dotace', 'legislativa'],`.

c) `STRICT_LAUNCHED_NAV_LOCALES` změň na `['uk', 'pl', 'de', 'en']`.

- [ ] **Step 6: `ui` — klíč `lang.en` a registrace**

V každém z `src/i18n/ui/{cs,sk,uk,pl,de}.ts` najdi řádek `'lang.de': 'DE',` a přidej pod něj `'lang.en': 'EN',`.

Vytvoř `src/i18n/ui/en.ts`:

```ts
// Text rozhraní pro EN. Plný obsah doplňuje Task 3; klíč `lang.*` je tu od začátku,
// aby přepínač jazyků měl popisek ve všech slovnících.
const en: Record<string, string> = {
  'lang.switch': 'Language',
  'lang.cs': 'CS',
  'lang.sk': 'SK',
  'lang.uk': 'UA',
  'lang.pl': 'PL',
  'lang.de': 'DE',
  'lang.en': 'EN',
};

export default en;
```

(Ověř, že hodnoty `lang.cs…lang.pl` odpovídají tomu, co mají stávající soubory — `grep "'lang\." src/i18n/ui/de.ts` — a zkopíruj je.)

`src/i18n/ui/index.ts`:

```ts
import type { Locale } from '../config';
import cs from './cs';
import sk from './sk';
import uk from './uk';
import pl from './pl';
import de from './de';
import en from './en';

export const ui: Record<Locale, Record<string, string>> = { cs, sk, uk, pl, de, en };
```

- [ ] **Step 7: `Layout.astro`**

a) ř. 76 nahraď:

```ts
const ogLocale = { cs: 'cs_CZ', sk: 'sk_SK', uk: 'uk_UA', pl: 'pl_PL', de: 'de_DE', en: 'en_GB' }[locale];
```

b) ř. 106 změň typ: `const hasContentIn = (l: 'sk' | 'uk' | 'pl' | 'de' | 'en') => …` (zbytek řádku beze změny).

c) Za řádek `const deLaunchedPath = …` přidej a uprav `anyAlt`:

```ts
const enLaunchedPath = isLaunchedPath('en', csRootPath) && !locked && hasContentIn('en');
const anyAlt = skLaunchedPath || ukLaunchedPath || plLaunchedPath || deLaunchedPath || enLaunchedPath;
```

(původní řádek `const anyAlt = …` smaž.)

d) Za `const hreflangDeUrl = …` přidej:

```ts
const hreflangEnUrl = new URL(`/en${csRootCanonical}`, SITE_ORIGIN).toString();
```

e) V bloku `<link rel="alternate">` přidej za řádek `{deLaunchedPath && …}`:

```astro
      {enLaunchedPath && <link rel="alternate" hreflang="en" href={hreflangEnUrl} />}
```

- [ ] **Step 8: `LangSwitcher.astro`**

a) Do importů přidej `LAUNCHED_PREFIXES` k importu z `../i18n/utils`: `import { stripLocale, langSwitchHref, t, LAUNCHED_PREFIXES } from '../i18n/utils';` a `defaultLocale` z `../i18n/config`: `import { isRetiredLocale, defaultLocale } from '../i18n/config';`.

b) Za `const deHref = …` přidej:

```ts
// EN cíl: nelaunchnuté sekce padají na /en/ (EN homepage).
const enHref = langSwitchHref('en', path, HIDDEN_NEWS_CATEGORIES.en, available);
// Jazyk bez jediné launchnuté sekce (EN do fáze F1) se v přepínači nenabízí:
// odkaz by vedl na noindex stránku.
const isLive = (code: string) =>
  code === defaultLocale || (LAUNCHED_PREFIXES[code as keyof typeof LAUNCHED_PREFIXES]?.length ?? 0) > 0;
```

c) Do pole `options` přidej za řádek `de`: `{ code: 'en', href: enHref, hreflang: 'en' },` a změň `.filter(...)` na:

```ts
].filter((o) => !isRetiredLocale(o.code) && isLive(o.code));
```

Poznámka: ostatní jazyky mají neprázdné `LAUNCHED_PREFIXES`, takže se jejich výstup nemění.

- [ ] **Step 9: Spusť cílené testy**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/config.test.ts tests/i18n/utils.test.ts tests/i18n/plural.test.ts 2>&1 | grep -E "FAIL|Tests |passed|failed"
```

Expected: všechny tři soubory zelené.

- [ ] **Step 10: Commit** (celá sada je teď červená kvůli slovníkům, to je očekávané, viz „Zjištění“)

```bash
git add src/i18n/config.ts src/i18n/utils.ts src/i18n/nav.ts src/i18n/ui/index.ts src/i18n/ui/en.ts src/i18n/ui/cs.ts src/i18n/ui/sk.ts src/i18n/ui/uk.ts src/i18n/ui/pl.ts src/i18n/ui/de.ts src/layouts/Layout.astro src/components/LangSwitcher.astro tests/i18n/config.test.ts tests/i18n/utils.test.ts tests/i18n/plural.test.ts
git commit -m "feat(en): registrace jazyka en (tmavě: LAUNCHED_PREFIXES.en prázdné)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Doplnit `en` do všech `Record<Locale, …>`

Pokrývá všech 22 míst, kde `tsc` po Task 1 hlásí chybu, a testy „každý jazyk má…“. Postup je u všech stejný; po každém souboru: `tsc-delta` (viz Task 0, Step 5) → počet řádků pro daný soubor musí klesnout, cílový test zezelená, commit.

**Pravidla pro text v EN** (platí pro všechny níže): britská pravopis (`en-GB`), žádné ě ř ů ą ę ł ń ś ź ż ľ ĺ ŕ ô ä ö ü ß, žádná čeština ani němčina; názvy značek, modelů a vlastní jména beze změny; německý blok `de` je vzor tvaru, ne zdroj překladu. Zdroj významu je vždy české (`cs`) znění. Čísla, odkazy a klíče 1:1.

**Pro sekce, které se v EN nelaunchují (akcie, dotace, kalkulačky mimo převodníky, vcelarstvi):** použij zástupný zápis `en: cs` nebo `en: de`, přesně podle předlohy v souboru (dnes `uk: cs` v `src/i18n/dotace.ts:320`), s komentářem `// EN: nelaunchnuté, zástupně cs — NEPRODUKOVAT dřív, než vznikne EN překlad (hlídá en-launch.test.ts)`. Zástupný zápis ale NESMÍ být u slovníku, který kontroluje test „není zkopírovaná čeština“ (kontakt, svět, znacky-srovnani, search.*, rss).

- [ ] **Step 1: Malé slovníky s vloženým textem**

`src/lib/bazar-vek.ts` (ř. 14, pod řádek `de:`): `en: 'By registering, you confirm that you are at least 15 years old.',`

`src/i18n/kalkulacka/common.ts`: do `faqTitle` (pod `de:` na ř. 22) `en: 'Frequently asked questions',`; do `crumbs` (pod `de:` na ř. 30) `en: { home: 'Home', hub: 'Calculators', nav: 'Breadcrumb', calcWord: 'Calculator' },`.

`src/i18n/prevodniky.ts` ř. 17–18: rozšiř typ `NumberLocale` o `'en-GB'` (typ je definován v tomtéž souboru nad ř. 17) a přidej `en: 'en-GB'` do `NUMBER_LOCALE`. Bloky `AREA_DEFAULTS.en` a `WEIGHT_DEFAULTS.en` (vzor: bloky `de` na ř. 63 a 124) vyplň anglicky podle pravidel výše; jednotky `acre`, `bushel`, `lb` jsou v EN přirozené.

`src/lib/vcelarstvi.ts` (ř. 88–90, 183, 216, 248): `en` mezi launchnuté nepatří → přidej zástupně `en: de…Modules` podle předlohy v souboru; typ indexu `'cs' | … | 'en'` rozšiř tam, kde `tsc-delta` hlásí `TS7053`.

`src/i18n/akcie.ts` ř. 365, `dotace.ts` ř. 320, `kalkulacka/dotace-cap.ts` ř. 84 a `kalkulacka/index.ts`: zástupné `en` podle pravidla výše (typy v `kalkulacka/index.ts` hlásí `Partial<Record<…>>` → doplň `en` do `Record<string, Record<Locale, unknown>>` tak, aby překladač přijal `Partial`; předloha: stávající způsob pro `uk`).

- [ ] **Step 2: Slovníky s testem „není kopie češtiny“** (potřebují skutečný EN text)

Pro každý soubor: otevři blok `de` (vzor tvaru) a `cs` (zdroj významu), napiš blok `en`, spusť cílový test.

| Soubor | Blok vzoru | Cílový test |
|---|---|---|
| `src/i18n/kontakt.ts` (`const de: KontaktCopy`, ř. 299; `content` ř. 354) | `de` | `tests/kontakt.test.ts`, `tests/render/kontakt.test.ts` |
| `src/i18n/svet.ts` (ř. 42 `ks…rok`, ř. 58 `SVET_REFERENCE`, `COUNTRY_NAMES`, `SVET_LANGS` ř. 15, další mapy podle `tsc-delta`) | `de` | `tests/i18n/svet-locale.test.ts`, `tests/lib/svet-atribuce.test.ts` |
| `src/i18n/znacky-srovnani.ts` (ř. 267) | `de` | `tests/i18n/znacky-srovnani.test.ts` |

Zvláštnosti: v `svet.ts` je `SVET_REFERENCE.en = 'cesko'` (referenční země srovnání zůstává Česko, shodně s cs/sk/pl; „vs Czechia“), `SVET_LANGS` rozšiř o `'en'`; do `COUNTRY_NAMES` přidej `en` pro každou zemi (`Iceland`, `Norway`, `Sweden`, `Finland`, … `Czechia`, `Poland`, `Germany`, …; úplný výčet = klíče objektu, každý musí dostat `en`). V `kontakt.ts` musí `en` nést totéž věcné sdělení, včetně lhůty „2 pracovní dny“ (test `lhůta odpovědi`: najdi, jak ji kontrolují ostatní jazyky, a použij anglické „2 working days“, pokud test hledá číslici s jednotkou; jinak test uprav tak, aby `en` rozpoznal).

- [ ] **Step 3: Testy, které vyžadují klíče v `ui/en.ts`** (vyřeší se v Task 3)

`tests/i18n/hledat-locale.test.ts` (klíče `search.*`), `tests/i18n/rss-locale.test.ts` (`rss.title`, `rss.description`), `tests/i18n/ui.test.ts` (štítek novinek, popisek modelu), `tests/lib/seo-titles.test.ts` (typ `Record` s `en`, ř. dle `tsc-delta`; titulky generuje kód v `src/lib/seo-titles.ts`: najdi tabulku per-locale šablon a doplň `en`), `tests/render/home-weather.test.ts` (atribuce MET Norway v `src/components/HomeWeather.astro`: najdi mapu `locale → věta` a doplň `en: 'Weather data: …'` podle vzoru `de`), `tests/render/odkazy-html.test.ts` (po Task 1 pravděpodobně zezelená; pokud ne, přečti chybu a oprav příčinu v přepínači).

- [ ] **Step 4: Po každém souboru**

```bash
# tsc-delta (příkaz z Task 0, Step 5) → řádky pro upravený soubor zmizely
# cílový test:
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run <cesta k testu> 2>&1 | grep -E "FAIL|Tests "
git add <upravený soubor> <případně test>
git commit -m "feat(en): <soubor> — doplněné en

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 5: Hotovo, když**

`tsc-delta` vypíše **jen** řádky vztahující se k `src/i18n/ui/en.ts` (ten je prázdný, řeší ho Task 3) nebo nic; z původních 25 červených testů zbývají jen ty z kroku 3.

---

### Task 3: `ui/en.ts` — text rozhraní

**Files:**
- Modify: `src/i18n/ui/en.ts`
- Test: `tests/i18n/en-launch.test.ts` (vytvoří se tady, v Task 6 se rozšíří)

Požadované skupiny klíčů ve F0 (všechny existují v `cs.ts`; zdroj významu je cs, vzor tvaru `de.ts`):

`brand.*`, `a11y.*`, `header.*`, `footer.*`, `lang.*`, `cc.*` (cookie lišta), `nav.tech` + `nav.tech.*`, `search.*`, `rss.*`, `nov.cat.*`, `nov.tema.*` a dále každý klíč, který tvrdí test z Task 2, krok 3 (`ui.test.ts`: štítek novinek a popisek modelu).

- [ ] **Step 1: Napiš test (selže)** — `tests/i18n/en-launch.test.ts`:

```ts
// tests/i18n/en-launch.test.ts
// EN mutace: F0 = tmavě. Hlídá, že en NENÍ nikde vidět, dokud se nelaunchne
// sekce, a že text rozhraní je skutečná angličtina (ne uniklá čeština).
import { describe, it, expect } from 'vitest';
import en from '../../src/i18n/ui/en';
import cs from '../../src/i18n/ui/cs';
import { LAUNCHED_PREFIXES, isLaunchedPath, localizeInternalHref } from '../../src/i18n/utils';
import { getNav, getFooterColumns } from '../../src/i18n/nav';

/** Sekce, které smí být v LAUNCHED_PREFIXES.en. Rozšiřuje se po jedné s každou fází
 *  (F1: '/', '/znacky', '/encyklopedie'; F2: '/stroje', '/srovnani'; F3: '/statistiky', '/data').
 *  Brání launchnout sekci, která má v EN zatím jen zástupný (cs) obsah. */
const ALLOWED_EN_SECTIONS: string[] = [];

const CHROME_PREFIXES = ['brand.', 'a11y.', 'header.', 'footer.', 'lang.', 'cc.', 'nav.tech', 'search.', 'rss.'];

describe('ui/en.ts', () => {
  it('každý en klíč existuje v cs (žádný osiřelý klíč)', () => {
    const csKeys = new Set(Object.keys(cs));
    const orphans = Object.keys(en).filter((k) => !csKeys.has(k));
    expect(orphans).toEqual([]);
  });
  it('en má všechny klíče chrome skupin, které má cs', () => {
    const missing = Object.keys(cs).filter(
      (k) => CHROME_PREFIXES.some((p) => k.startsWith(p)) && !(k in en),
    );
    expect(missing).toEqual([]);
  });
  it('žádná en hodnota není prázdná', () => {
    for (const [k, v] of Object.entries(en)) expect(v, k).toBeTruthy();
  });
  it('en neobsahuje českou ani německou diakritiku (uniklý jazyk)', () => {
    const FORBIDDEN = /[ěřůĚŘŮąęłńśźżľĺŕôäöüßÄÖÜ]/;
    const allowBrand = (v: string) => v.replace(/agro-svět/g, '');
    const bad = Object.entries(en).filter(([, v]) => FORBIDDEN.test(allowBrand(v))).map(([k, v]) => `${k} = ${v}`);
    expect(bad, bad.join('\n')).toEqual([]);
  });
  it('en proza není zkopírovaná z cs (hodnoty > 40 znaků se liší)', () => {
    const same = Object.entries(en).filter(([k, v]) => v.length > 40 && cs[k] === v).map(([k]) => k);
    expect(same).toEqual([]);
  });
});

describe('EN je tmavé', () => {
  it('LAUNCHED_PREFIXES.en obsahuje jen povolené sekce', () => {
    for (const p of LAUNCHED_PREFIXES.en) expect(ALLOWED_EN_SECTIONS, p).toContain(p);
  });
  it('ve F0 nic není launchnuté a odkazy zůstávají na cs', () => {
    expect(LAUNCHED_PREFIXES.en).toEqual([]);
    expect(isLaunchedPath('en', '/')).toBe(false);
    expect(isLaunchedPath('en', '/znacky/')).toBe(false);
    expect(localizeInternalHref('en', '/znacky/')).toBe('/znacky/');
  });
  it('navigace a patička neobsahují žádný odkaz na /en/ ani cs-fallback', () => {
    const navLinks = getNav('en').flatMap((i) => [i.href, ...(i.children ?? []).map((c) => c.href)]);
    const footLinks = getFooterColumns('en').flatMap((c) => c.links.map((l) => l.href));
    expect([...navLinks, ...footLinks].filter((h) => h.startsWith('/en/'))).toEqual([]);
  });
});
```

- [ ] **Step 2: Spusť, ať vidíš selhání**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run tests/i18n/en-launch.test.ts 2>&1 | grep -E "FAIL|Tests |missing|orphans" | head
```

Expected: selže test `en má všechny klíče chrome skupin` (seznam chybějících klíčů).

- [ ] **Step 3: Doplň klíče**

Seznam chybějících klíčů vypiš takto a každý přelož (hodnoty `cs` → angličtina podle pravidel z Task 2):

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH node --input-type=module -e "
import cs from './src/i18n/ui/cs.ts'; import en from './src/i18n/ui/en.ts';
const P=['brand.','a11y.','header.','footer.','lang.','cc.','nav.tech','search.','rss.','nov.cat.','nov.tema.'];
for (const [k,v] of Object.entries(cs)) if (P.some(p=>k.startsWith(p)) && !(k in en)) console.log(k+'\t'+v);
" 2>&1 | head -200
```

(Pokud `node` nenačte `.ts`, použij `npx tsx -e …` s týmž kódem.) Klíče z `ui.test.ts` a `hledat-locale.test.ts` zjisti ze selhání těch testů a přidej. Hodnoty s `{token}` zachovej beze změny (`{count}`, `{n}`…). `footer.tagline` smí obsahovat HTML (`set:html`), zachovej značky.

Pozor, texty, které je třeba přeložit významově, ne doslova: `footer.operatedBy`, `footer.dsa`, `footer.dataLicense` (CC BY 4.0), `cc.*` (cookie lišta: věcně totéž jako cs, žádné nové sliby) a `brand.name` (`agro-svět.cz` zůstává).

- [ ] **Step 4: Spusť testy**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run 2>&1 | grep -E "FAIL|Test Files|Tests "
```

Expected: **0 FAIL**, `Test Files 204 passed`. Pokud něco zbývá, je to test z Task 2, krok 3: oprav příčinu.

- [ ] **Step 5: `tsc-delta`**

Expected: prázdný výstup (žádná nová chyba proti základu).

- [ ] **Step 6: Commit**

```bash
git add src/i18n/ui/en.ts tests/i18n/en-launch.test.ts
git commit -m "feat(en): ui/en.ts (chrome, cookie lišta, hledání, RSS) + test tmavého stavu

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: `HomeEn` a homepage

**Files:**
- Create: `src/components/home/HomeEn.astro`
- Modify: `src/pages/index.astro` (ř. 17, 44–56, 142)
- Test: `tests/i18n/en-launch.test.ts` (přidat blok)

- [ ] **Step 1: Test (selže)** — přidej do `tests/i18n/en-launch.test.ts`:

```ts
import fs from 'node:fs';
import path from 'node:path';

describe('HomeEn', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'src/components/home/HomeEn.astro'), 'utf8');
  it('nemá žádné karty sekcí ve F0 (launched-reachable by je odmítl)', () => {
    expect([...src.matchAll(/href:\s*'\/en\/[^']*'/g)]).toEqual([]);
  });
  it('nesahá do databáze ani na články (EN nemá překlady článků)', () => {
    expect(src).not.toMatch(/createAnonClient|fetchTranslatedArticleIds/);
  });
  it('title a popisek jsou anglicky', () => {
    expect(src).toMatch(/title="[^"]*Agricultural/);
  });
});
```

- [ ] **Step 2: Spusť** (`vitest run tests/i18n/en-launch.test.ts`) — Expected: selže (soubor `HomeEn.astro` neexistuje).

- [ ] **Step 3: Vytvoř `src/components/home/HomeEn.astro`**

```astro
---
// Anglická homepage. F0: jen hero a věta o rozsahu. Karty sekcí přibývají s fázemi
// (F1 značky + encyklopedie, F2 stroje + srovnání, F3 statistiky a data) — zapisují
// se jako literály `href: '/en/…'`, protože tests/i18n/launched-reachable.test.ts
// parsuje právě tenhle tvar a každou kartu porovnává s LAUNCHED_PREFIXES.en.
//
// ‼️ Žádná databáze ani články: EN nemá překlady článků a české články se do /en
// nesmí dostat (stejná past jako dřív u /de a /uk).
import Layout from '../../layouts/Layout.astro';
import '../../styles/home.css';
---

<Layout
  title="Agricultural machinery catalogue, brands and encyclopedia"
  description="agro-svět.cz in English: a catalogue of agricultural machinery with technical data, manufacturer profiles and an encyclopedia of tractors and combine harvesters."
>
  <section class="hero-section">
    <h1>Agricultural machinery: catalogue, brands and encyclopedia</h1>
    <p>
      Technical data, manufacturer profiles and model portraits from the Czech agricultural portal
      agro-svět.cz. The English edition is being built section by section.
    </p>
  </section>
</Layout>
```

(Pokud `styles/home.css` neexistuje s tímto názvem, použij import tak, jak ho má `HomeDe.astro` na ř. 22.)

- [ ] **Step 4: `index.astro`**

a) Za import `HomeDe` (ř. 17) přidej: `import HomeEn from '../components/home/HomeEn.astro';`.

b) Za `const isDe = locale === 'de';` (ř. 44) přidej:

```ts
// EN homepage = holý rozcestník (HomeEn) bez feedu: EN nemá překlady článků.
const isEn = locale === 'en';
```

c) Ř. 56 změň na `if (!isUk && !isPl && !isSk && !isDe && !isEn) {`.

d) Ř. 142 změň na: `{isSk ? <HomeSk /> : isPl ? <HomePl /> : isUk ? <HomeUk /> : isDe ? <HomeDe /> : isEn ? <HomeEn /> : (`.

- [ ] **Step 5: Spusť testy** (`npx vitest run tests/i18n/en-launch.test.ts tests/i18n/launched-reachable.test.ts`) — Expected: zelené.

- [ ] **Step 6: Ruční kontrola v dev serveru**

```bash
cd /Users/matejsamec/agro-svet/agro-en && (PATH=/opt/homebrew/bin:$PATH npx astro dev --port 4401 > /private/tmp/claude-501/-Users-matejsamec/e8dbcab9-b8d0-470c-ba47-1fac8af0c196/scratchpad/dev.log 2>&1 &) ; sleep 12
curl -s http://localhost:4401/en/ | grep -oE '<html lang="[a-z]+"|name="robots" content="[^"]+"|<title>[^<]+|hreflang="[a-z-]+"'
```

Expected: `<html lang="en"`, `robots` = `noindex, nofollow`, `<title>` anglicky, **žádný** `hreflang="en"`. Potom `pkill -f "astro dev --port 4401"`.

- [ ] **Step 7: Commit**

```bash
git add src/components/home/HomeEn.astro src/pages/index.astro tests/i18n/en-launch.test.ts
git commit -m "feat(en): HomeEn (tmavá homepage bez karet a bez DB)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Sitemapa (zapojit, ale prázdná)

**Files:**
- Modify: `src/lib/sitemap-sections.ts` (ř. 7–19, 25), `src/lib/sitemap-mirror.ts` (ř. 16, 21)
- Create: `src/pages/sitemap/en.xml.ts`
- Test: `tests/i18n/sitemap-mirror.test.ts`, `tests/lib/sitemap-sections.test.ts`

- [ ] **Step 1: Test (selže)** — do `tests/lib/sitemap-sections.test.ts` přidej:

```ts
it('en je jazyková sekce sitemapy', () => {
  expect(sitemapSection('https://agro-svet.cz/en/znacky/')).toBe('en');
});
```

(importy `sitemapSection` soubor už má; jinak z `../../src/lib/sitemap-sections`.)

- [ ] **Step 2: Spusť** — Expected: selže (`ostatni`).

- [ ] **Step 3: Úpravy**

`sitemap-sections.ts`: do pole `SITEMAP_SECTIONS` přidej `'en',` za `'de',` a `const LOCALE_SECTIONS = new Set<string>(['sk', 'uk', 'pl', 'de', 'en']);`.

`sitemap-mirror.ts`: `export type MirrorLocale = 'sk' | 'uk' | 'pl' | 'de' | 'en';` a `ALL_MIRROR_LOCALES = ['sk', 'uk', 'pl', 'de', 'en']`.

`src/pages/sitemap/en.xml.ts`:

```ts
// Dílčí sitemapa EN. Dokud LAUNCHED_PREFIXES.en je prázdné, vrací 404 a index
// sitemap ji nevypíše (sectionSitemapRoute: prázdná sekce = 404).
import { sectionSitemapRoute } from '../../lib/sitemap-entries';

export const GET = sectionSitemapRoute('en');
```

- [ ] **Step 4: Testy** — `npx vitest run tests/i18n/sitemap-mirror.test.ts tests/lib/sitemap-sections.test.ts tests/i18n/retired-locale.test.ts`. Expected: zelené (`MIRROR_LOCALES` obsahuje `en`, ale `allowInMirror` pustí 0 cest, protože nic není launchnuté).

- [ ] **Step 5: Ověř v dev serveru, že je EN v sitemapě tmavé**

Po spuštění dev serveru jako v Task 4: `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4401/sitemap/en.xml` → `404`; `curl -s http://localhost:4401/sitemap.xml | grep -c "/sitemap/en.xml"` → `0`. (Sitemapa čte Supabase; pokud dev server bez `.env` vrátí 500, spusť místo toho `npx vitest run tests/i18n/sitemap-mirror.test.ts` a v dalším kroku to uveď jako omezení.)

- [ ] **Step 6: Commit**

```bash
git add src/lib/sitemap-sections.ts src/lib/sitemap-mirror.ts src/pages/sitemap/en.xml.ts tests/lib/sitemap-sections.test.ts
git commit -m "feat(en): sekce sitemapy en (prázdná, v indexu se nevypisuje)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Regrese a závěrečná kontrola

- [ ] **Step 1: Celá sada**

```bash
cd /Users/matejsamec/agro-svet/agro-en && PATH=/opt/homebrew/bin:$PATH npx vitest run 2>&1 | grep -E "FAIL|Test Files|Tests "
```

Expected: **0 FAIL**, `Test Files 204 passed`, `Tests` ≥ 2019 + nové.

- [ ] **Step 2: `tsc-delta`** — Expected: prázdný výstup.

- [ ] **Step 3: cs zůstalo byte-identické** (jediný povolený rozdíl v celém webu je nulový, protože `en` je tmavé)

Spusť dev server na **master** kopii a na tuto větev a porovnej tělo čtyř stránek bez DB. Z hlavního stromu nelze (cizí WIP), proto použij `git stash`-free postup přes druhý worktree:

```bash
git -C /Users/matejsamec/agro-svet/agro-en worktree add /Users/matejsamec/agro-svet/agro-en-base origin/master
ln -s /Users/matejsamec/agro-svet/wt-astro7-upgrade/node_modules /Users/matejsamec/agro-svet/agro-en-base/node_modules
```

V obou stromech (porty 4401 = `agro-en`, 4402 = `agro-en-base`) spusť `npx astro dev --port <port>` (s `PATH=/opt/homebrew/bin:$PATH`), pak:

```bash
for p in /stroje/ /znacky/ /encyklopedie/ /sk/stroje/ /pl/znacky/ /de/encyklopedie/; do
  a=$(curl -s "http://localhost:4401$p" | md5); b=$(curl -s "http://localhost:4402$p" | md5)
  [ "$a" = "$b" ] && echo "SHODA $p" || echo "ROZDÍL $p"
done
```

Expected: `SHODA` u všech šesti. U `ROZDÍL`: `diff <(curl -s http://localhost:4401$p) <(curl -s http://localhost:4402$p)` a oprav příčinu (nejpravděpodobněji přepínač jazyků nebo `hreflang`). Potom oba servery vypni a odstraň worktree `agro-en-base`: `git -C /Users/matejsamec/agro-svet/agro-en worktree remove --force /Users/matejsamec/agro-svet/agro-en-base`.

- [ ] **Step 4: Tmavý stav na stránce `/en/znacky/`**

```bash
curl -s http://localhost:4401/en/znacky/ | grep -oE 'name="robots" content="[^"]+"|hreflang="[a-z-]+"|<html lang="[a-z]+"'
```

Expected: `lang="en"`, `robots` = `noindex, nofollow`, jen `hreflang="cs"` a `hreflang="x-default"`.

- [ ] **Step 5: Úkoly a paměť**

```bash
node ~/.claude/scripts/ukoly.mjs list
```

Pokud tam EN F1 není, přidej: `node ~/.claude/scripts/ukoly.mjs add "agro-svět EN: F0 hotová lokálně (feat/en-locale), další F1 = značky + encyklopedie (plán napsat)" --projekt agro-svet --kdo agent --kos week`. (Úkol za přípravu F0 nezakládej, je hotová tímto plánem.)

- [ ] **Step 6: Nic nepushuj ani nenasazuj.** Ohlas userovi: počet testů, výsledek `tsc-delta`, SHODA u šesti stránek, a že `/en/` je tmavé. F1 (značky + encyklopedie) je samostatný plán a nasazení vyžaduje jeho souhlas.

---

## Self-review (proti specu)

- **Architektura (tabulka ve specu):** `config.ts` ✅ T1, `utils.ts` ✅ T1, `ui/en.ts` ✅ T3, `middleware.ts` ✅ beze změny (rewrite je obecný přes `stripLocale`), `Layout.astro` ✅ T1, `LangSwitcher/Footer/nav` ✅ T1 (Footer nemá locale-specifickou větev pro EN), sitemap mirror ✅ T5, `HomeEn` + `index.astro` ✅ T4, `robots.txt.ts`/`llms.txt.ts` ✅ beze změny (žádná per-locale řádka; ověřeno čtením).
- **F0 „tmavě“:** `LAUNCHED_PREFIXES.en = []` + testy `EN je tmavé` (T3) + regrese cs (T6).
- **Testy ze specu:** `en-launch` ✅ T3/T4, hreflang cluster ✅ T1 (`getAlternates`) a T6 krok 4, parita klíčů ✅ T3, `launched-reachable` ✅ T4 (HomeEn bez karet), `sitemap-mirror`/`nav` ✅ T5/T1.
- **Mimo tento plán (správně):** překlad značek a encyklopedie (F1), právní stránky (před F1 ke schválení právníkem), stroje (F2), statistiky (F3).
- **Známé riziko:** Task 2 a 3 vyžadují psaní anglických textů; každý text hlídá test (klíče, diakritika, „není kopie cs“), ale věcnou správnost (zejména `cc.*`, `kontakt`, `footer.dsa`) musí zkontrolovat člověk před F1.
