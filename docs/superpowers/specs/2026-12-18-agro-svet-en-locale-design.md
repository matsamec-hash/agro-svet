# agro-svět.cz — anglická verze (EN), návrh

Datum: 2026-12-18 · Větev: `feat/en-locale` (worktree `~/agro-svet/agro-en`, z `origin/master` `c95d852e`) · Stav: návrh schválený userem, čeká na kontrolu spec souboru.

## Cíl

Anglická mutace agro-svet.cz jako **vitrína techniky a dat** pro zahraniční kupce a čtenáře: katalog strojů, značky, srovnání, encyklopedie a statistiky. Nejde o plnohodnotný portál (žádné novinky, dotace ani bazar).

## Rozhodnutí

- **Přístup A: klon receptu DE, po fázích.** EN je šestý jazyk pod prefixem `/en/`, zapojený stejně jako `de`. Žádné nové route složky, jazyk se přepisuje v middleware.
- **Jedna sekce na nasazení**, mezi nasazeními 2–3 týdny a hlídka v GSC. Pravidla z worldstadiums (viz paměť `project-agro-svet-jazykove-verze-expanze`): nesypat objem naráz, launchovat jen sekce s reálnou hodnotou, hreflang jen na indexované locale, při propadu STOP.
- Zamítnuto: **B** (všechno naráz: tenký obsah a stovky nových URL, u `/stroje/` navíc pravidlo „nepřidávat nové stránky“) a **C** (překlad za běhu přes API: neindexovatelné, nejistá kvalita, platí se pořád).

## Architektura

Vzor je DE na `origin/master`:

| Místo | Změna pro EN |
|---|---|
| `src/i18n/config.ts` | `'en'` do `locales`, `localeNames.en = 'English'` |
| `src/i18n/utils.ts` | `LAUNCHED_PREFIXES.en`, `BCP47.en = 'en-GB'`, pluralizace jako `de` (1 / jinak plurál), případné `NOINDEX_PATHS.en` |
| `src/i18n/ui/en.ts` | nová tabulka řetězců, baseline = `cs.ts` |
| `src/middleware.ts` | rewrite `/en/*` na cs routu (stejný mechanismus jako ostatní jazyky) |
| `src/layouts/Layout.astro` | hreflang `en` + x-default cs (přes `isLaunchedPath`, žádná ruční větev) |
| `src/components/LangSwitcher.astro`, `Footer.astro`, `src/i18n/nav.ts` | EN položka jen když je launchnutá |
| `src/lib/sitemap-mirror.ts`, `src/pages/sitemap/en.xml.ts`, `sitemap-sections.ts` | sitemap mirror pro `en` |
| `src/components/home/HomeEn.astro`, `src/pages/index.astro` | homepage EN |
| `robots.txt.ts`, `llms.txt.ts` | zaregistrovat `en` |

‼️ `/en/` se nesmí stát `Disallow` v robots.txt (viz komentář u `RETIRED_LOCALES`).

## Fáze

Každá fáze je samostatné nasazení po souhlasu usera.

- **F0: infrastruktura + `HomeEn`, „tmavě“.** Zapojení z tabulky výše, ale `/en/` není v nav, hreflang ani sitemapě. Samotná homepage s odkazy na české sekce by byla tenký obsah, proto se zveřejní až společně s F1.
- **F1: značky + encyklopedie.** `src/content/znacky-en` (22 souborů), `src/content/encyklopedie-en` (38 souborů). Teprve tady se `/en/` zveřejní.
- **F2: stroje + srovnání.** `src/data/stroje/en` (22 yaml) a `/srovnani`. ⛔ `/stroje/` je citlivé pro SEO (`project-seo-plan-zari-2026`): spustí se jen když GSC po F1 vypadá dobře, a user to potvrdí znovu.
- **F3: statistiky a data.** Hlavně klíče v `ui/en.ts` (komoditní data zůstávají stejná, jen v anglickém rozhraní).

Číslování a obsah F1–F3 odpovídá pokrytí DE (`encyklopedie-de` 38, `znacky-de` 22, `stroje/de` 22). Před každou fází se počty znovu ověří proti cs zdroji.

## Překlad a obsah

- **Nepřekládá se nic jurisdikčně české:** novinky, dotace, bazar, kalkulačky s českými sazbami.
- **Postup:** subagenti na Sonnetu, jeden na soubor, jako u DE. Slugy, čísla a URL zůstávají 1:1, překládají se jen texty a názvy. Tvrzení vázaná na ČR dostanou formu „In the Czech Republic…“. Žádná nová čísla, žádné vymyšlené parametry strojů (viz zkušenost s Bednarem).
- **Kontrola po každé dávce:** parse a parita počtů a slugů proti cs, grep českých znaků (`ě ř ů` i slov bez diakritiky), grep natvrdo napsané češtiny v šablonách (`feedback-agro-svet-hardcoded-strings-bypass-i18n`).
- **Jednotky a formáty:** výkon v kW a hp (metrické koně, ne PS), ceny v Kč bez vymyšlených kurzů, data `en-GB`.
- **Fotky:** stejné soubory a atribuce jako u DE. Nové zdroje fotek nepřibudou. Před F1 ověřit, že foto-audit v `~/agro-svet/foto-audit/de/` pokrývá i EN (zatím jen zkontrolováno, že složka existuje, obsah nečten).
- **Právní stránky** (podmínky, GDPR, redakce, DSA kontakt): anglický překlad s doložkou „The Czech version prevails“. Před zveřejněním je projde právník (podklad `docs/PODKLAD-PRAVNIK-2026-11.md`). `/impressum` je DE-only a v EN se nepřidává.

## Testy a ověření

- Testy jako u DE: `en-launch`, hreflang cluster, parita klíčů `ui/en.ts` vůči cs pro launchnuté sekce, `launched-reachable`, `sitemap-mirror`, `nav`.
- Před „hotovo“: `npx tsc --noEmit`, `npm test` (celá suite zelená), `npm run build` na Node 22.
- Po nasazení (až user schválí): produkce s cache-busterem opakovaně vrací marker, `/en/` má `lang=en`, `index,follow`, self-canonical, rel=alternate cluster jen s launchnutými jazyky, v HTML není čeština, sitemapa obsahuje jen launchnuté sekce. Zalogovat počet přidaných URL za fázi. `npm run purge` po konvergenci Coolify blue-green okna (~48 s).

## Mimo rozsah

Novinky, dotace, bazar a kalkulačky s českými sazbami v EN, USD/GBP přepočty, nové fotky, nové stránky specifické jen pro EN, a jakákoli změna cs obsahu (cs musí zůstat byte-identické).

## Rizika

- Tenký nebo přeložený obsah: proto fáze, parita a gating přes `LAUNCHED_PREFIXES`.
- Čeština v EN: natvrdo psané řetězce v `.astro` obejdou `t()`, kontrola na prod HTML je povinná.
- Pracovní strom `~/agro-svet/agro-svet` je na cizí větvi s rozdělanou prací (`feat/pl-gus-komodity`). EN se dělá jen ve worktree `agro-en`. ‼️ Větev `feat/en-locale` nesmí sledovat `origin/master`, push z ní by šel do produkčního deploye (upstream je odpojený).
- `/stroje/`: viz F2.
