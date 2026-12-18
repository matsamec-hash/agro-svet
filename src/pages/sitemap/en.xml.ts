// Dílčí sitemapa EN. Dokud je LAUNCHED_PREFIXES.en prázdné, nepustí zrcadlení do
// sitemapy žádnou cestu → sectionSitemapRoute vrací 404 (prázdná sekce) a index
// sitemap ji nevypíše. Statická routa (ne dynamická) záměrně — viz
// sectionSitemapRoute v src/lib/sitemap-entries.ts.
import { sectionSitemapRoute } from '../../lib/sitemap-entries';

export const GET = sectionSitemapRoute('en');
