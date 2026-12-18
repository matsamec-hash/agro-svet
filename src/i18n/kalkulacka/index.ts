import type { Locale } from '../config';
import { content as prevodyJednotek } from './prevody-jednotek';
import { content as prevodyHmotnost } from './prevody-hmotnost';
import { content as leasingTraktoru } from './leasing-traktoru';
import { content as usporaNafty } from './uspora-nafty';
import { content as naklady } from './naklady-na-hektar';
import { kombajn, postrikovac, lis, secacka, rozmetadlo, telehandler } from './navratnost';

// ‼️ Obsahy kalkulaček jsou ZÁMĚRNĚ `Partial<Record<Locale, …>>` (locale bez překladu
// klíč nemá, viz leasing-traktoru.ts) — registr proto drží taky Partial. EN nemá žádný
// překlad kalkulaček mimo common.ts a prevodniky.ts, takže `en` tu klíč nemá.
export const calcRegistry: Record<string, Partial<Record<Locale, unknown>>> = {
  'prevody-jednotek': prevodyJednotek,
  'prevody-hmotnost': prevodyHmotnost,
  'leasing-traktoru': leasingTraktoru,
  'uspora-nafty': usporaNafty,
  'naklady-na-hektar': naklady,
  'navratnost-kombajnu': kombajn,
  'navratnost-postrikovace': postrikovac,
  'navratnost-lisu': lis,
  'navratnost-seciho-stroje': secacka,
  'navratnost-rozmetadla': rozmetadlo,
  'navratnost-telehandleru': telehandler,
};
