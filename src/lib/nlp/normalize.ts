export interface NormalizedText {
  /** NFC-normalized, Devanagari digits converted, Indian commas stripped, currency symbols spaced, casing preserved */
  display: string;
  /** Lowercased display string for case-insensitive matching */
  lower: string;
  /** Cleaned string with punctuation normalized to spaces for token/keyword matching */
  tokensText: string;
}

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

/**
 * Converts Devanagari digits (०-९) to ASCII digits (0-9).
 */
export function devanagariToAsciiDigits(text: string): string {
  return text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Removes Indian and international thousands commas inside numbers (e.g. 1,50,000 -> 150000)
 * without removing commas that separate words or clauses.
 */
export function stripNumberCommas(text: string): string {
  return text.replace(/(?<![\d,])\d{1,3}(?:,\d{2})*,\d{3}(?![\d,])|(?<![\d,])\d{1,3}(?:,\d{3})+(?![\d,])/g, (value) => value.replace(/,/g, ""));
}

/**
 * Separates currency symbols/abbreviations from adjacent numbers (e.g. ₹500 -> 500, Rs.500 -> Rs 500).
 */
export function normalizeCurrencySymbols(text: string): string {
  return text
    .replace(/₹/g, " ")
    .replace(/\b(rs|inr)\.?\s*(?=\d)/gi, "$1 ")
    .replace(/(\d)\s*₹/g, "$1 ");
}

/**
 * Masks dates, phone numbers, and explicit identifiers so they are never mistaken for monetary amounts.
 */
export function maskNonMonetaryNumbers(text: string): string {
  let masked = text;
  // Dates: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM
  masked = masked.replace(/\b\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}\b/g, " __DATE__ ");
  masked = masked.replace(/\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/g, " __DATE__ ");
  masked = masked.replace(/\b\d{1,2}\/\d{1,2}\b/g, " __DATE__ ");
  // Ordinals like 1st, 2nd, 3rd, 15th
  masked = masked.replace(/\b\d+(?:st|nd|rd|th)\b/gi, " __ORD__ ");
  // Phone numbers: +91..., 10-digit mobile numbers, 5+5 split mobile numbers
  masked = masked.replace(/(?:\+91[\s\-]?)?\b[6-9]\d{4}[\s\-]\d{5}\b/g, " __PHONE__ ");
  masked = masked.replace(/(?:\+91[\s\-]?)?\b[6-9]\d{9}\b/g, " __PHONE__ ");
  masked = masked.replace(/\b0\d{10}\b/g, " __PHONE__ ");
  masked = masked.replace(/\b\d{10,}\b/g, " __PHONE__ ");
  // Explicit IDs / account numbers / bill numbers
  masked = masked.replace(
    /\b(?:customer\s*id|cust\s*id|id|account\s*(?:no\.?|number)|khata\s*(?:no\.?|number)|token\s*(?:no\.?|number)|bill\s*(?:no\.?|number)|invoice\s*(?:no\.?|number)|ref\s*(?:no\.?|number)|no\.?)\s*[:#\-]?\s*\d+\b/gi,
    " __ID__ "
  );
  masked = masked.replace(/(?:^|\s)#\d+\b/g, " __ID__ ");
  return masked;
}

/**
 * Normalizes English, Devanagari Hindi, and Roman Hindi input while preserving customer name casing.
 */
export function normalizeText(raw: string): NormalizedText {
  const nfc = (raw ?? "").normalize("NFC");
  const asciiDigits = devanagariToAsciiDigits(nfc);
  const noNumberCommas = stripNumberCommas(asciiDigits);
  const currencyFixed = normalizeCurrencySymbols(noNumberCommas);
  const display = currencyFixed.replace(/\s+/g, " ").trim();
  const lower = display.toLowerCase();
  const tokensText = lower
    .replace(/[।|?!,;:"“”‘’()\[\]{}]/g, " ")
    .replace(/\.+(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    display,
    lower,
    tokensText,
  };
}
