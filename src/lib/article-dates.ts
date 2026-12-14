/**
 * Data vydání a aktualizace článku (`published_at` + `last_updated_at`).
 *
 * `last_updated_at` se plní jen u ručně aktualizovaných článků a u části z nich je
 * o pár sekund DŘÍV než `published_at` (zápis v CMS), takže „je vyplněné“ nestačí:
 *  - platí jen když je striktně pozdější než `published_at`,
 *  - štítek „Aktualizováno“ se ukáže jen když to je jiný kalendářní den než vydání
 *    (jinak by dvakrát za sebou stálo totéž datum).
 * `dateModified` pro JSON-LD / og:article:modified_time bere pozdější čas i v rámci
 * téhož dne; bez aktualizace se rovná `published_at`.
 */
export interface ArticleDates {
  /** Hodnota pro `dateModified` / `modifiedTime`. */
  dateModified: string;
  /** Skutečná aktualizace (ISO), nebo null. */
  lastUpdated: string | null;
  /** Formátované datum aktualizace, nebo null. */
  updatedLabel: string | null;
  /** Má se pod titulkem zobrazit „Aktualizováno <datum>“? */
  showUpdated: boolean;
}

export function articleDates(
  publishedAt: string,
  lastUpdatedAt: string | null | undefined,
  dateLocale: string,
): ArticleDates {
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

  const lastUpdated =
    lastUpdatedAt && new Date(lastUpdatedAt).getTime() > new Date(publishedAt).getTime() ? lastUpdatedAt : null;
  const updatedLabel = lastUpdated ? fmt(lastUpdated) : null;

  return {
    dateModified: lastUpdated ?? publishedAt,
    lastUpdated,
    updatedLabel,
    showUpdated: !!lastUpdated && updatedLabel !== fmt(publishedAt),
  };
}
