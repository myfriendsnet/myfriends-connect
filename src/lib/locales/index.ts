import type { Dict } from "./en";
import { en } from "./en";
import { ar } from "./ar";
import { bn } from "./bn";
import { de } from "./de";
import { el } from "./el";
import { es } from "./es";
import { fa } from "./fa";
import { fr } from "./fr";
import { he } from "./he";
import { hi } from "./hi";
import { id } from "./id";
import { it } from "./it";
import { ja } from "./ja";
import { ko } from "./ko";
import { mr } from "./mr";
import { ms } from "./ms";
import { nl } from "./nl";
import { pl } from "./pl";
import { pt } from "./pt";
import { ru } from "./ru";
import { sv } from "./sv";
import { sw } from "./sw";
import { ta } from "./ta";
import { te } from "./te";
import { th } from "./th";
import { tr } from "./tr";
import { uk } from "./uk";
import { ur } from "./ur";
import { vi } from "./vi";
import { zh } from "./zh";

export type { Dict };
export { en };

export const dictionaries: Record<string, Dict> = {
  en,
  ar,
  bn,
  de,
  el,
  es,
  fa,
  fr,
  he,
  hi,
  id,
  it,
  ja,
  ko,
  mr,
  ms,
  nl,
  pl,
  pt,
  ru,
  sv,
  sw,
  ta,
  te,
  th,
  tr,
  uk,
  ur,
  vi,
  zh,
};
