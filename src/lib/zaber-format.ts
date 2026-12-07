/** Text pracovního záběru bez jednotky: rozsah „3–9“ (výrobce dává min–max), jinak jedna hodnota „6“.
 *  Desetinná čárka podle jazyka. Bez záběru vrací null. */
export function formatZaber(
  model: { pracovni_zaber_m?: number | null; pracovni_zaber_min_m?: number | null },
  numLocale = 'cs-CZ',
): string | null {
  const max = model.pracovni_zaber_m;
  if (max == null) return null;
  // 2 desetinná místa: výrobce uvádí i čtvrtmetry (SWIFTERDISC XN 1,75 m, XO_PROFI 6,25–7,25 m).
  const nf = new Intl.NumberFormat(numLocale, { maximumFractionDigits: 2 });
  const min = model.pracovni_zaber_min_m;
  return min != null && min < max ? `${nf.format(min)}–${nf.format(max)}` : nf.format(max);
}
