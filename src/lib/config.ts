// Centralized site config — single source of truth for site-wide constants.
// Avoids scattered magic strings across pages/components.

export const AGRO_SVET_SITE_ID = 'cadc73fd-6bd9-4dc5-a0da-ea33725762e1';
export const SITE_URL = 'https://agro-svet.cz';

// Bazar je POZASTAVENÝ — veřejně se ukazuje stránka „Otvíráme brzy" (/bazar/brzy/).
// Dřív (2026-06-09) se bazar „schoval" jen z nav + footeru + homepage, ale všechny
// /bazar stránky zůstaly dostupné přímou URL, v sitemapě i v Googlu. Tahle vlajka
// zavírá celou veřejnou část: middleware (lib/bazar-brzy.ts) ukáže „Otvíráme brzy"
// místo výpisu, detailu, kategorií, mapy, registrace i formuláře, sitemapa bazar
// vynechá, vyhledávání, MCP search_bazar a llms.txt o něm mlčí. Zůstává otevřené jen
// přihlášení (admin + fotosoutěž přes něj chodí), pravidla a hlášení závadného obsahu
// (DSA). Admin /admin/bazar a cron joby jedou dál. Data v DB se nemažou.
// Otevření = přepnout na `true`.
export const BAZAR_OTEVRENO = false;

// Topování (placené zvýraznění inzerátu) je dočasně vypnuté — čeká na spuštění
// online platby (Stripe). Zpět zapneš přepnutím na `true`; vstupní CTA, stránka
// /bazar/moje/[id]/topovat i API /api/bazar/featured/request se řídí touto vlajkou.
export const BAZAR_TOPOVANI_ENABLED = false;

// Claim e-maily prodejcům z převzaté (seedované) inzerce („převezměte svůj inzerát")
// jsou VYPNUTÉ. Adresáti se u nás neregistrovali, nedali souhlas a e-mail nemá
// odhlášení, takže se nesmí rozesílat. Vypnutí je vratné (jen tato vlajka) a data
// (bazar_seed_prospects, drafty) se nemažou. Flag řídí sendClaimEmail() — jediné
// místo, které claim e-mail odesílá — i API /admin/bazar/seed/api/send a tlačítko
// „Poslat e-mail" v adminu, i odkaz „WhatsApp" na prodejce. Zapnout znovu až s právním základem a odhlášením.
export const BAZAR_CLAIM_EMAIL_ENABLED = false;

// Vynucení retenčních lhůt (/api/cron/data-retention). Ve vypnutém stavu endpoint
// jen REPORTUJE, co by smazal — mazání je nevratné, takže si čísla nejdřív projdi
// nasucho a teprve pak přepni na `true`.
// 2026-10-17: zapnuto. Job jen maže pokusy o kód starší 30 dní a u oznámení
// v bazaru nuluje kontakt / otisk IP (řádky zůstávají) — nic, co by šlo
// potřebovat. Spouští ho .github/workflows/cron-data-retention.yml.
export const DATA_RETENTION_ENABLED = true;
