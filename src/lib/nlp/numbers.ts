import { maskNonMonetaryNumbers, normalizeText } from "./normalize";

const ENGLISH_UNITS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const HINDI_DEV_NUMBERS: Record<string, number> = {
  "शून्य": 0,
  "एक": 1,
  "दो": 2,
  "तीन": 3,
  "चार": 4,
  "पाँच": 5,
  "पांच": 5,
  "छह": 6,
  "छः": 6,
  "छे": 6,
  "सात": 7,
  "आठ": 8,
  "नौ": 9,
  "दस": 10,
  "ग्यारह": 11,
  "बारह": 12,
  "तेरह": 13,
  "चौदह": 14,
  "पंद्रह": 15,
  "पन्द्रह": 15,
  "सोलह": 16,
  "सत्रह": 17,
  "अठारह": 18,
  "अट्ठारह": 18,
  "उन्नीस": 19,
  "बीस": 20,
  "इक्कीस": 21,
  "बाईस": 22,
  "तेईस": 23,
  "चौबीस": 24,
  "पच्चीस": 25,
  "छब्बीस": 26,
  "सत्ताईस": 27,
  "सताईस": 27,
  "अट्ठाईस": 28,
  "अठाईस": 28,
  "उनतीस": 29,
  "तीस": 30,
  "इकतीस": 31,
  "इकत्तीस": 31,
  "बत्तीस": 32,
  "तैंतीस": 33,
  "चौंतीस": 34,
  "पैंतीस": 35,
  "छत्तीस": 36,
  "सैंतीस": 37,
  "अड़तीस": 38,
  "उनतालीस": 39,
  "चालीस": 40,
  "इकतालीस": 41,
  "बयालीस": 42,
  "ब्यालीस": 42,
  "तैंतालीस": 43,
  "चवालीस": 44,
  "चौवालीस": 44,
  "पैंतालीस": 45,
  "छियालीस": 46,
  "सैंतालीस": 47,
  "अड़तालीस": 48,
  "उनचास": 49,
  "पचास": 50,
  "इक्यावन": 51,
  "इक्कावन": 51,
  "बावन": 52,
  "तिरपन": 53,
  "तिरेपन": 53,
  "चौवन": 54,
  "पचपन": 55,
  "छप्पन": 56,
  "सत्तावन": 57,
  "सतावन": 57,
  "अट्ठावन": 58,
  "अठावन": 58,
  "उनसठ": 59,
  "साठ": 60,
  "इकसठ": 61,
  "बासठ": 62,
  "तिरसठ": 63,
  "तिरेसठ": 63,
  "चौंसठ": 64,
  "पैंसठ": 65,
  "छियासठ": 66,
  "सड़सठ": 67,
  "अड़सठ": 68,
  "उनहत्तर": 69,
  "सत्तर": 70,
  "इकहत्तर": 71,
  "बहत्तर": 72,
  "तिहत्तर": 73,
  "चौहत्तर": 74,
  "पचहत्तर": 75,
  "छिहत्तर": 76,
  "सतहत्तर": 77,
  "अठहत्तर": 78,
  "उनासी": 79,
  "उन्यासी": 79,
  "अस्सी": 80,
  "इक्यासी": 81,
  "बयासी": 82,
  "ब्यासी": 82,
  "तिरासी": 83,
  "चौरासी": 84,
  "पचासी": 85,
  "पच्चासी": 85,
  "छियासी": 86,
  "सत्तासी": 87,
  "सतासी": 87,
  "अट्ठासी": 88,
  "अठासी": 88,
  "नवासी": 89,
  "नवासा": 89,
  "नब्बे": 90,
  "इक्यानवे": 91,
  "बानवे": 92,
  "तिरानवे": 93,
  "चौरानवे": 94,
  "पचानवे": 95,
  "पच्चानवे": 95,
  "छियानवे": 96,
  "सत्तानवे": 97,
  "सतानवे": 97,
  "अट्ठानवे": 98,
  "अठानवे": 98,
  "निन्यानवे": 99,
  "निनानवे": 99,
};

const HINDI_ROMAN_NUMBERS: Record<string, number> = {
  shunya: 0,
  ek: 1,
  do: 2,
  teen: 3,
  tin: 3,
  char: 4,
  chaar: 4,
  panch: 5,
  paanch: 5,
  chhe: 6,
  chhah: 6,
  che: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  ath: 8,
  nau: 9,
  das: 10,
  dus: 10,
  gyarah: 11,
  gyara: 11,
  barah: 12,
  bara: 12,
  terah: 13,
  tera: 13,
  chaudah: 14,
  choudah: 14,
  pandrah: 15,
  pandra: 15,
  solah: 16,
  sola: 16,
  satrah: 17,
  satra: 17,
  atharah: 18,
  athara: 18,
  unnis: 19,
  unees: 19,
  bees: 20,
  bis: 20,
  ikkis: 21,
  ikkees: 21,
  bais: 22,
  baees: 22,
  teis: 23,
  teees: 23,
  chaubis: 24,
  choubis: 24,
  pachis: 25,
  pachchis: 25,
  pachees: 25,
  chhabbis: 26,
  chabbis: 26,
  sattais: 27,
  satais: 27,
  atthais: 28,
  athais: 28,
  untis: 29,
  untees: 29,
  tees: 30,
  tis: 30,
  ikatis: 31,
  ikattis: 31,
  battis: 32,
  batis: 32,
  taintis: 33,
  tentis: 33,
  chautis: 34,
  chauntis: 34,
  paintis: 35,
  pentis: 35,
  chhatis: 36,
  chhattis: 36,
  saintis: 37,
  sentis: 37,
  adtis: 38,
  artis: 38,
  untalis: 39,
  untaalis: 39,
  chalis: 40,
  chaalis: 40,
  iktalis: 41,
  iktaalis: 41,
  bayalis: 42,
  byalis: 42,
  taintalis: 43,
  tetalis: 43,
  chawalis: 44,
  chauwalis: 44,
  paintalis: 45,
  pentalis: 45,
  chhiyalis: 46,
  chiyalis: 46,
  saintalis: 47,
  sentalis: 47,
  adtalis: 48,
  artalis: 48,
  unchas: 49,
  unchaas: 49,
  pachas: 50,
  pachaas: 50,
  ikyavan: 51,
  ikawan: 51,
  bawan: 52,
  baavan: 52,
  tirpan: 53,
  chauwan: 54,
  chawan: 54,
  pachpan: 55,
  chhappan: 56,
  sattawan: 57,
  satawan: 57,
  atthawan: 58,
  athawan: 58,
  unsath: 59,
  saath: 60,
  sath: 60,
  iksath: 61,
  basath: 62,
  baasath: 62,
  tirsath: 63,
  chausath: 64,
  painsath: 65,
  chhiyasath: 66,
  sarsath: 67,
  arsath: 68,
  unhattar: 69,
  sattar: 70,
  ikhattar: 71,
  bahattar: 72,
  tihattar: 73,
  chauhattar: 74,
  pachhattar: 75,
  chihattar: 76,
  chhihattar: 76,
  satahattar: 77,
  satattar: 77,
  athahattar: 78,
  athattar: 78,
  unasi: 79,
  unyaasi: 79,
  assi: 80,
  asee: 80,
  ikyasi: 81,
  ikyassi: 81,
  bayasi: 82,
  byasi: 82,
  tirasi: 83,
  tiraasi: 83,
  chaurasi: 84,
  chauraasi: 84,
  pachasi: 85,
  pachaasi: 85,
  chhiyasi: 86,
  chiyasi: 86,
  sattasi: 87,
  satasi: 87,
  athasi: 88,
  atthasi: 88,
  nawasi: 89,
  navasi: 89,
  nabbe: 90,
  nabwe: 90,
  ikyanwe: 91,
  ikyanabe: 91,
  banwe: 92,
  baanwe: 92,
  tiranwe: 93,
  tiraanwe: 93,
  chauranwe: 94,
  chauraanwe: 94,
  pachanwe: 95,
  pachaanwe: 95,
  chhiyanwe: 96,
  chiyanwe: 96,
  sattanwe: 97,
  satanwe: 97,
  atthanwe: 98,
  athanwe: 98,
  ninyanwe: 99,
  ninnanwe: 99,
};

const SCALES: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  lacs: 100000,
  crore: 10000000,
  crores: 10000000,
  "सौ": 100,
  "हजार": 1000,
  "हज़ार": 1000,
  "लाख": 100000,
  "करोड़": 10000000,
  "करोड": 10000000,
  sau: 100,
  hazar: 1000,
  hazaar: 1000,
  karod: 10000000,
};

const FRACTIONAL_BASE: Record<string, number> = {
  "डेढ़": 1.5,
  "डेढ": 1.5,
  dedh: 1.5,
  derh: 1.5,
  "ढाई": 2.5,
  dhai: 2.5,
  "आधा": 0.5,
  "आधे": 0.5,
  aadha: 0.5,
  adha: 0.5,
  half: 0.5,
};

const FRACTIONAL_PREFIX: Record<string, number> = {
  "साढ़े": 0.5,
  "साढे": 0.5,
  sadhe: 0.5,
  saadhe: 0.5,
  "सवा": 0.25,
  sawa: 0.25,
  sava: 0.25,
  "पौने": -0.25,
  paune: -0.25,
};

const CONNECTORS = new Set(["and", "और"]);

const NEGATION_PREFIXES = new Set(["minus", "negative", "माइनस"]);

export interface AmountExtractionResult {
  amount: number | null;
  matchedTokens: string[];
  hasInvalidAmount: boolean;
  hasMultipleAmounts: boolean;
}

function getBaseWordValue(token: string): number | null {
  if (hasKey(ENGLISH_UNITS, token)) return ENGLISH_UNITS[token];
  if (hasKey(HINDI_DEV_NUMBERS, token)) return HINDI_DEV_NUMBERS[token];
  if (hasKey(HINDI_ROMAN_NUMBERS, token)) return HINDI_ROMAN_NUMBERS[token];
  return null;
}

function isValidNumericToken(token: string): number | null {
  if (/^\d+(?:\.\d+)?$/.test(token)) {
    const parts = token.split(".");
    if (parts.length === 2 && parts[1].length > 2) {
      return Number.NaN; // > 2 decimal places -> explicitly invalid
    }
    const val = Number(token);
    return Number.isFinite(val) ? val : Number.NaN;
  }
  return null;
}

const hasKey = (table: Record<string, number>, key: string) => Object.prototype.hasOwnProperty.call(table, key);

function isNumberStarter(token: string, nextToken?: string): boolean {
  if (isValidNumericToken(token) !== null) return true;
  if (getBaseWordValue(token) !== null) return true;
  if (hasKey(FRACTIONAL_BASE, token)) return true;
  if (hasKey(FRACTIONAL_PREFIX, token)) return true;
  if (hasKey(SCALES, token)) return true;
  // "a hundred", "a thousand"
  if (token === "a" && nextToken && hasKey(SCALES, nextToken)) return true;
  return false;
}

interface ParsedSpanResult {
  value: number;
  consumed: number;
  isInvalid: boolean;
}

function parseNumberSpan(tokens: string[], startIndex: number): ParsedSpanResult | null {
  const first = tokens[startIndex];
  const second = tokens[startIndex + 1];
  if (!isNumberStarter(first, second)) {
    return null;
  }

  let i = startIndex;
  let total = 0;
  let current = 0;
  let lastScale = Number.POSITIVE_INFINITY;
  let hasAnyValue = false;
  let isInvalid = false;
  let lastWasTens = false;

  while (i < tokens.length) {
    const tok = tokens[i];
    const next = tokens[i + 1];

    // Connector like "and" / "और" only inside an active number phrase when followed by a smaller value
    if (CONNECTORS.has(tok)) {
      if (hasAnyValue && next && isNumberStarter(next, tokens[i + 2])) {
        // Peek ahead to verify it isn't a brand new independent large scale >= lastScale
        const peekNumeric = isValidNumericToken(next);
        if (peekNumeric !== null && lastScale === Number.POSITIVE_INFINITY) {
          break;
        }
        if (hasKey(SCALES, next) && SCALES[next] >= lastScale) {
          break;
        }
        i += 1;
        continue;
      }
      break;
    }

    if (tok === "a" && next && hasKey(SCALES, next)) {
      if (current !== 0) break;
      current = 1;
      hasAnyValue = true;
      lastWasTens = false;
      i += 1;
      continue;
    }

    // Check fractional prefix: साढ़े तीन सौ, सवा दो, पौने दो सौ, सवा सौ
    if (hasKey(FRACTIONAL_PREFIX, tok)) {
      const delta = FRACTIONAL_PREFIX[tok];
      if (next) {
        const nextBase = getBaseWordValue(next);
        const nextDigit = isValidNumericToken(next);
        if (nextBase !== null && !Number.isNaN(nextBase)) {
          if (current !== 0) break;
          current = nextBase + delta;
          hasAnyValue = true;
          lastWasTens = false;
          i += 2;
          continue;
        }
        if (nextDigit !== null && !Number.isNaN(nextDigit)) {
          if (current !== 0) break;
          current = nextDigit + delta;
          hasAnyValue = true;
          lastWasTens = false;
          i += 2;
          continue;
        }
        if (hasKey(SCALES, next)) {
          // e.g. "सवा सौ" = 1.25 * 100 = 125, "पौने सौ" = 0.75 * 100 = 75
          if (current !== 0) break;
          const scale = SCALES[next];
          if (scale >= lastScale) break;
          total += (1 + delta) * scale;
          lastScale = scale;
          hasAnyValue = true;
          lastWasTens = false;
          i += 2;
          continue;
        }
      }
      if (tok === "सवा" || tok === "sawa" || tok === "sava") {
        if (current !== 0) break;
        current = 1.25;
        hasAnyValue = true;
        i += 1;
        continue;
      }
      break;
    }

    if (hasKey(FRACTIONAL_BASE, tok)) {
      if (current !== 0) break;
      current = FRACTIONAL_BASE[tok];
      hasAnyValue = true;
      lastWasTens = false;
      i += 1;
      continue;
    }

    const numTokenVal = isValidNumericToken(tok);
    if (numTokenVal !== null) {
      if (Number.isNaN(numTokenVal)) {
        isInvalid = true;
        hasAnyValue = true;
        i += 1;
        break;
      }
      if (current !== 0 || (hasAnyValue && lastScale === Number.POSITIVE_INFINITY)) {
        // Two standalone numbers side by side e.g. "500 200"
        break;
      }
      current = numTokenVal;
      hasAnyValue = true;
      lastWasTens = false;
      i += 1;
      continue;
    }

    const wordVal = getBaseWordValue(tok);
    if (wordVal !== null) {
      if (current === 0) {
        current = wordVal;
        lastWasTens = wordVal >= 20 && wordVal < 100 && wordVal % 10 === 0;
      } else if (lastWasTens && wordVal >= 1 && wordVal <= 9) {
        current += wordVal;
        lastWasTens = false;
      } else {
        // Unrelated consecutive number words like "five two"
        break;
      }
      hasAnyValue = true;
      i += 1;
      continue;
    }

    if (hasKey(SCALES, tok)) {
      const scale = SCALES[tok];
      if (scale >= lastScale) {
        // Decreasing scale rule violated -> starts a separate amount
        break;
      }
      const multiplier = current === 0 ? 1 : current;
      total += multiplier * scale;
      current = 0;
      lastScale = scale;
      hasAnyValue = true;
      lastWasTens = false;
      i += 1;
      continue;
    }

    break;
  }

  if (!hasAnyValue) return null;

  // Check if immediately preceded by a negative token (or negative sign attached)
  const prev = startIndex > 0 ? tokens[startIndex - 1] : "";
  if (NEGATION_PREFIXES.has(prev)) {
    isInvalid = true;
  }

  const rawValue = total + current;
  // Round floating point noise like 1.25 * 100 or 2.25 * 1000 safely to 4 decimals, then verify <= 2 decimals
  const rounded = Math.round(rawValue * 10000) / 10000;
  if (!Number.isSafeInteger(Math.round(rounded * 100)) || Math.round(rounded * 100) / 100 !== rounded) {
    isInvalid = true;
  }

  return {
    value: rounded,
    consumed: i - startIndex,
    isInvalid,
  };
}

/**
 * Parses a standalone English, Devanagari Hindi, or Roman Hindi number expression.
 * Returns null if invalid, negative, zero (when positiveOnly=true), or contains trailing non-number tokens.
 */
export function parseNumberWords(
  phrase: string,
  options: { positiveOnly?: boolean } = {}
): number | null {
  const { positiveOnly = true } = options;
  const norm = normalizeText(phrase);
  if (!norm.tokensText) return null;

  if (/^-\d/.test(norm.tokensText)) {
    return null;
  }

  // Handle hyphenated English numbers like "twenty-five"
  const expanded = norm.tokensText.replace(/\b([a-z]+)-([a-z]+)\b/g, "$1 $2");
  const tokens = expanded.split(" ").filter(Boolean);
  if (tokens.length === 0) return null;

  if (NEGATION_PREFIXES.has(tokens[0])) {
    return null;
  }

  const parsed = parseNumberSpan(tokens, 0);
  if (!parsed || parsed.isInvalid || parsed.consumed !== tokens.length) {
    return null;
  }

  if (positiveOnly && parsed.value <= 0) {
    return null;
  }
  return parsed.value;
}

/**
 * Extracts a single unambiguous positive monetary amount (<= 2 decimal places) from a transcript.
 * Rejects negative numbers, zero, phone numbers, dates, IDs, and multiple unrelated amounts.
 */
export function extractAmount(rawText: string): AmountExtractionResult {
  const norm = normalizeText(rawText);
  const masked = maskNonMonetaryNumbers(norm.lower);

  // Detect explicit negative digit tokens like -500 before stripping punctuation
  if (/(?:^|\s)-\s*\d+(?:\.\d+)?/.test(masked)) {
    return {
      amount: null,
      matchedTokens: [],
      hasInvalidAmount: true,
      hasMultipleAmounts: false,
    };
  }

  const cleaned = masked
    .replace(/\b([a-z]+)-([a-z]+)\b/g, "$1 $2")
    .replace(/[।|?!,;:]/g, " | ").replace(/["“”‘’()\[\]{}]/g, " ")
    .replace(/\.+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return {
      amount: null,
      matchedTokens: [],
      hasInvalidAmount: false,
      hasMultipleAmounts: false,
    };
  }

  const tokens = cleaned.split(" ").filter(Boolean);
  const matches: { value: number; tokens: string[]; isInvalid: boolean }[] = [];

  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === "__date__" || tok === "__phone__" || tok === "__id__" || tok === "__ord__") {
      i += 1;
      continue;
    }

    // Avoid treating standalone "do" (verb "give/add", e.g. "khate mein jod do", "udhaar do") as number 2!
    // "do" is only treated as 2 when followed by a scale ("do sau", "do hazaar", "do lakh") or monetary unit ("do rupaye", "do rupees")
    // or preceded by fractional prefix ("sadhe do", "sawa do", "paune do").
    if (tok === "do" || tok === "das") {
      const next = tokens[i + 1];
      const prev = i > 0 ? tokens[i - 1] : "";
      const currencyWords = new Set(["rupaye", "rupaya", "rupees", "rupee", "rs", "inr"]);
      const isNumberContext =
        (next && (hasKey(SCALES, next) || currencyWords.has(next))) ||
        (prev && hasKey(FRACTIONAL_PREFIX, prev));
      if (!isNumberContext) {
        i += 1;
        continue;
      }
    }

    // Similarly avoid treating standalone "दो" when it's the imperative verb "जोड़ दो" / "कर दो" / "लिख दो" / "दे दो"!
    if (tok === "दो") {
      const next = tokens[i + 1];
      const prev = i > 0 ? tokens[i - 1] : "";
      const imperativeStems = new Set(["जोड़", "कर", "लिख", "दे", "डाल", "चढ़ा", "बना"]);
      if (imperativeStems.has(prev) && (!next || !(hasKey(SCALES, next)))) {
        i += 1;
        continue;
      }
    }

    const span = parseNumberSpan(tokens, i);
    if (span) {
      matches.push({
        value: span.value,
        tokens: tokens.slice(i, i + span.consumed),
        isInvalid: span.isInvalid || span.value <= 0,
      });
      i += span.consumed;
    } else {
      i += 1;
    }
  }

  if (matches.length === 0) {
    return {
      amount: null,
      matchedTokens: [],
      hasInvalidAmount: false,
      hasMultipleAmounts: false,
    };
  }

  if (matches.length > 1) {
    return {
      amount: null,
      matchedTokens: matches.flatMap((m) => m.tokens),
      hasInvalidAmount: matches.some((m) => m.isInvalid),
      hasMultipleAmounts: true,
    };
  }

  const single = matches[0];
  if (single.isInvalid || single.value <= 0) {
    return {
      amount: null,
      matchedTokens: single.tokens,
      hasInvalidAmount: true,
      hasMultipleAmounts: false,
    };
  }

  return {
    amount: single.value,
    matchedTokens: single.tokens,
    hasInvalidAmount: false,
    hasMultipleAmounts: false,
  };
}
