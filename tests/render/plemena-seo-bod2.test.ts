import { describe, it, expect } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';

/**
 * SEO přepis stránek plemen (bod 2, 25. 12. 2026) — hlídá VYRENDEROVANÉ HTML.
 *
 * Mění se jen cs a sk (YAML `src/data/plemena/` a `plemena-sk/`). Nová pole
 * (`seo_title`, `seo_description`, `intro`, `sections`, `faq` u druhu,
 * `h1`, `answer` u plemene) jsou nepovinná — pl/uk/de overlaye a ostatní druhy
 * musí zůstat beze změny a nesmí do nich uniknout česká věta.
 *
 * Každá položka `CASES` nese i marker, podle kterého se po nasazení dá ověřit
 * produkce (viz docs/seo-bod2-2026-12-25.md).
 */

async function render(mod: unknown, opts: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return container.renderToString(mod as any, opts as any);
}

const DRUH = () => import('../../src/pages/plemena/[druh]/index.astro');
const PLEMENO = () => import('../../src/pages/plemena/[druh]/[plemeno]/index.astro');

type Loc = 'cs' | 'sk' | 'pl' | 'uk' | 'de';

async function renderDruh(druh: string, locale: Loc): Promise<string> {
  const page = (await DRUH()).default;
  const prefix = locale === 'cs' ? '' : `/${locale}`;
  return render(page, {
    params: { druh },
    locals: { locale },
    request: new Request(`https://agro-svet.cz${prefix}/plemena/${druh}/`),
  });
}

async function renderPlemeno(druh: string, plemeno: string, locale: Loc): Promise<string> {
  const page = (await PLEMENO()).default;
  const prefix = locale === 'cs' ? '' : `/${locale}`;
  return render(page, {
    params: { druh, plemeno },
    locals: { locale },
    request: new Request(`https://agro-svet.cz${prefix}/plemena/${druh}/${plemeno}/`),
  });
}

function titleOf(html: string): string {
  const m = /<title>([^<]*)<\/title>/.exec(html);
  expect(m, 'stránka nemá <title>').toBeTruthy();
  return m![1]!.replace(/&amp;/g, '&').trim();
}

function h1Of(html: string): string {
  const m = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html);
  expect(m, 'stránka nemá <h1>').toBeTruthy();
  return m![1]!.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function descriptionOf(html: string): string {
  const m = /<meta name="description" content="([^"]*)"/.exec(html);
  expect(m, 'stránka nemá meta description').toBeTruthy();
  return m![1]!.replace(/&amp;/g, '&').replace(/&quot;/g, '"');
}

function hasFaqJsonLd(html: string): boolean {
  return [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].some((m) =>
    m[1]!.includes('"FAQPage"'),
  );
}

const ANSWER_CARD = /class="answer-card/;

interface DruhCase {
  url: string;
  druh: string;
  locale: 'cs' | 'sk';
  titleStart: string;
  marker: string;
  h2: string;
}

const DRUH_CASES: DruhCase[] = [
  {
    url: '/plemena/ovce/',
    druh: 'ovce',
    locale: 'cs',
    titleStart: 'Plemena ovcí: masná, mléčná a vlnařská',
    marker: 'Plemena ovcí se podle užitkovosti dělí na masná, mléčná, vlnařská a kombinovaná.',
    h2: 'Druhy ovcí podle užitkovosti',
  },
  {
    url: '/sk/plemena/ovce/',
    druh: 'ovce',
    locale: 'sk',
    titleStart: 'Plemená oviec: mäsové, mliečne a vlnárske',
    marker: 'Plemená oviec sa podľa úžitkovosti delia na mäsové, mliečne, vlnárske a kombinované.',
    h2: 'Druhy oviec',
  },
  {
    url: '/plemena/prasata/',
    druh: 'prasata',
    locale: 'cs',
    titleStart: 'Plemena a druhy prasat v ČR',
    marker: 'Prasata domácí se v Česku chovají především jako mateřská a otcovská plemena.',
    h2: 'Druhy prasat',
  },
  {
    url: '/sk/plemena/prasata/',
    druh: 'prasata',
    locale: 'sk',
    titleStart: 'Plemená ošípaných a druhy prasiat',
    marker: 'Domáce prasatá (ošípané) sa chovajú ako materské a otcovské plemená.',
    h2: 'Druhy prasiat',
  },
  {
    url: '/plemena/kone/',
    druh: 'kone',
    locale: 'cs',
    titleStart: 'Plemena koní: tažní, teplokrevní, pony',
    marker: 'Koně se podle temperamentu a stavby těla dělí na chladnokrevníky (tažní koně)',
    h2: 'Druhy koní',
  },
  {
    url: '/sk/plemena/kone/',
    druh: 'kone',
    locale: 'sk',
    titleStart: 'Plemená koní: ťažné, teplokrvné a pony',
    marker: 'Plemená koní sa podľa temperamentu a stavby tela delia na chladnokrvníky (ťažné kone)',
    h2: 'Druhy koní',
  },
];

describe('SEO přepis rozcestníků plemen (cs + sk)', () => {
  for (const c of DRUH_CASES) {
    it(`${c.url} — nový title, přímá odpověď, tabulka a FAQPage`, async () => {
      const html = await renderDruh(c.druh, c.locale);
      const title = titleOf(html);
      expect(title.startsWith(c.titleStart), `title: ${title}`).toBe(true);
      expect(html, 'chybí marker přímé odpovědi').toContain(c.marker);
      expect(html, 'chybí sekce s přehledem').toContain(c.h2);
      expect(html).toMatch(ANSWER_CARD);
      expect(html, 'chybí tabulka přehledu').toContain('<table');
      expect(hasFaqJsonLd(html), 'chybí FAQPage JSON-LD').toBe(true);
      // Mřížka plemen pod textem zůstává.
      expect(html).toMatch(/class="breed-card|class="plemeno-card|href="\/(sk\/)?plemena\/[a-z]+\/[a-z-]+\/"/);
      // Description se nesmí useknout (Layout krátí nad 165 znaků).
      expect(descriptionOf(html).length, 'description').toBeLessThanOrEqual(160);
    });
  }

  it('sk stránky nenesou českou větu (přepis je jen ve sk YAML, ne v šabloně)', async () => {
    for (const druh of ['ovce', 'prasata', 'kone']) {
      const html = await renderDruh(druh, 'sk');
      expect(html, `/sk/plemena/${druh}/ obsahuje českou přímou odpověď`).not.toContain('se podle užitkovosti dělí');
      expect(html).not.toContain('chovají především jako mateřská');
      expect(html).not.toContain('se podle temperamentu a stavby těla dělí');
    }
  });

  it('pl / uk / de overlaye zůstaly beze změny — žádný SEO blok, žádná česká věta', async () => {
    for (const locale of ['pl', 'uk', 'de'] as const) {
      for (const druh of ['ovce', 'prasata', 'kone']) {
        const html = await renderDruh(druh, locale);
        const where = `/${locale}/plemena/${druh}/`;
        expect(html, `${where}: SEO blok z cs/sk`).not.toMatch(ANSWER_CARD);
        expect(hasFaqJsonLd(html), `${where}: FAQPage z cs/sk`).toBe(false);
        expect(titleOf(html), `${where}: cs seo_title`).not.toMatch(/přehled druhů|mateřská a otcovská|tažní, teplokrevní/);
        expect(html, `${where}: česká věta`).not.toContain('se podle užitkovosti dělí');
        expect(html, `${where}: česká věta`).not.toContain('chovají především jako mateřská');
        expect(html, `${where}: česká věta`).not.toContain('Druhy ovcí podle užitkovosti');
        expect(html, `${where}: česká věta`).not.toContain('Druhy prasat – mateřská');
        expect(html, `${where}: česká věta`).not.toContain('Druhy koní – tažní');
      }
    }
  });

  it('ostatní druhy (hovězí) se nezměnily — bez SEO bloku a bez FAQ', async () => {
    for (const locale of ['cs', 'sk'] as const) {
      const html = await renderDruh('hovezi', locale);
      expect(html, `hovezi ${locale}`).not.toMatch(ANSWER_CARD);
      expect(hasFaqJsonLd(html), `hovezi ${locale}: FAQPage`).toBe(false);
    }
  });
});

interface PlemenoCase {
  url: string;
  druh: string;
  plemeno: string;
  locale: 'cs' | 'sk';
  title: string;
  h1: string;
  marker: string;
  faqMarker: string;
}

const PLEMENO_CASES: PlemenoCase[] = [
  {
    url: '/plemena/prasata/divoke-prase/',
    druh: 'prasata',
    plemeno: 'divoke-prase',
    locale: 'cs',
    title: 'Divoké prase: kolik váží divočák, kanec a bachyně',
    h1: 'Divoké prase (divočák, Sus scrofa)',
    marker: 'váží v Evropě obvykle 75–100 kg (kanec, tedy samec)',
    faqMarker: 'Jaký je největší divoký kanec v České republice?',
  },
  {
    url: '/sk/plemena/prasata/divoke-prase/',
    druh: 'prasata',
    plemeno: 'divoke-prase',
    locale: 'sk',
    title: 'Divoké prasa: koľko váži diviak, kanec a bachyňa',
    h1: 'Divoké prasa (diviak, Sus scrofa)',
    marker: 'váži spravidla 50 – 190 kg (samec, kanec) a 35 – 160 kg (samica, bachyňa)',
    faqMarker: 'Koľko váži diviak alebo kanec najviac?',
  },
  {
    url: '/plemena/prasata/iberico/',
    druh: 'prasata',
    plemeno: 'iberico',
    locale: 'cs',
    title: 'Iberské (iberijské) prase: pata negra a jamón ibérico',
    h1: 'Iberské prase (iberijské)',
    marker: 'Iberské prase (též iberijské, španělsky',
    faqMarker: 'Co znamená pata negra?',
  },
];

describe('SEO přepis detailů plemen (divoké prase, iberské prase)', () => {
  for (const c of PLEMENO_CASES) {
    it(`${c.url} — title, H1, přímá odpověď nad tělem, FAQ`, async () => {
      const html = await renderPlemeno(c.druh, c.plemeno, c.locale);
      expect(titleOf(html).startsWith(c.title), `title: ${titleOf(html)}`).toBe(true);
      expect(h1Of(html)).toBe(c.h1);
      expect(html, 'chybí marker přímé odpovědi').toContain(c.marker);
      expect(html).toMatch(ANSWER_CARD);
      expect(html, 'chybí FAQ otázka').toContain(c.faqMarker);
      expect(hasFaqJsonLd(html), 'chybí FAQPage JSON-LD').toBe(true);
      expect(descriptionOf(html).length, 'description').toBeLessThanOrEqual(160);
      // Přímá odpověď stojí před tělem stránky (nad záhybem), ne pod ním.
      expect(html.search(ANSWER_CARD), 'answer-card není před obsahem').toBeLessThan(html.indexOf('content-grid'));
    });
  }

  it('divoké prase — přeceňovaná čísla 200 / 130 kg už nejsou jako typická hmotnost', async () => {
    for (const locale of ['cs', 'sk'] as const) {
      const html = await renderPlemeno('prasata', 'divoke-prase', locale);
      expect(html, `${locale}: stará věta o 200/130 kg`).not.toMatch(/(dorůstají|dorastajú) kolem? 200 kg|okolo 200 kg, bachyne zhruba 130/);
      expect(html, `${locale}: starý údaj 130 kg`).not.toMatch(/zhruba 130 kg|približne 130 kg|přibližně 130 kg/);
    }
  });

  it('ostatní plemena prasat zůstala beze změny (H1 = název, žádný answer-card)', async () => {
    const html = await renderPlemeno('prasata', 'duroc', 'cs');
    expect(h1Of(html)).toBe('Duroc');
    expect(html).not.toMatch(ANSWER_CARD);
  });

  it('pl / uk / de detail divokého prasete bez změny (žádný cs SEO blok)', async () => {
    for (const locale of ['pl', 'uk', 'de'] as const) {
      const html = await renderPlemeno('prasata', 'divoke-prase', locale);
      expect(html, `${locale}: answer-card`).not.toMatch(ANSWER_CARD);
      expect(html, `${locale}: česká věta`).not.toContain('váží v Evropě obvykle');
      expect(titleOf(html), `${locale}: cs seo_title`).not.toContain('kolik váží divočák');
    }
  });
});
