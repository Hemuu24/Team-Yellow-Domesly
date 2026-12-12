import { maskNonMonetaryNumbers, normalizeText } from "./normalize";

export interface CustomerCandidate {
  id: number;
  name: string;
  aliases?: string[];
}

export interface CustomerMatchResult {
  status: "exact" | "alias" | "fuzzy" | "ambiguous" | "none";
  matched: CustomerCandidate | null;
  candidates: CustomerCandidate[];
}

const STOPWORDS = new Set([
  "add",
  "record",
  "enter",
  "save",
  "credit",
  "credited",
  "debit",
  "payment",
  "paid",
  "pay",
  "received",
  "repaid",
  "owes",
  "owe",
  "balance",
  "outstanding",
  "due",
  "amount",
  "money",
  "cash",
  "rupee",
  "rupees",
  "rupaye",
  "rupaya",
  "paise",
  "paisa",
  "rs",
  "inr",
  "to",
  "from",
  "for",
  "by",
  "on",
  "of",
  "in",
  "the",
  "a",
  "an",
  "is",
  "are",
  "was",
  "what",
  "whats",
  "how",
  "much",
  "does",
  "do",
  "did",
  "not",
  "never",
  "no",
  "and",
  "or",
  "customer",
  "account",
  "khata",
  "khate",
  "mein",
  "me",
  "ko",
  "ne",
  "se",
  "ka",
  "ki",
  "ke",
  "udhaar",
  "udhar",
  "jama",
  "wapas",
  "waapas",
  "diye",
  "diya",
  "kiye",
  "kiya",
  "liya",
  "liye",
  "mile",
  "mila",
  "hai",
  "hain",
  "kitna",
  "kitne",
  "baaki",
  "baki",
  "bakaya",
  "jod",
  "likh",
  "daal",
  "he",
  "she",
  "they",
  "someone",
  "anyone",
  "unknown",
  "hundred",
  "thousand",
  "lakh",
  "lac",
  "crore",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "fifty",
  "उधार",
  "जमा",
  "वापस",
  "दिए",
  "दिया",
  "किए",
  "किया",
  "लिया",
  "लिए",
  "मिले",
  "मिला",
  "बाकी",
  "बकाया",
  "कितना",
  "कितने",
  "रुपये",
  "रुपए",
  "रुपया",
  "पैसे",
  "पैसा",
  "खाते",
  "खाता",
  "में",
  "जोड़",
  "दो",
  "को",
  "ने",
  "से",
  "का",
  "की",
  "के",
  "है",
  "हैं",
  "और",
  "नहीं",
  "नही",
  "मत",
  "पाँच",
  "पांच",
  "सौ",
  "हजार",
  "हज़ार",
  "लाख",
  "ढाई",
  "डेढ़",
  "साढ़े",
]);

function cleanCandidate(candidate: string): string | null {
  let cleaned = candidate
    .replace(/['’]s\b/gi, "")
    .replace(/[।|?!,;:"“”‘’()\[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return null;

  // Trim leading/trailing stopwords/connectors (e.g. "to Ramesh" -> "Ramesh")
  const words = cleaned.split(" ").filter(Boolean);
  while (words.length > 0 && STOPWORDS.has(words[0].toLowerCase())) {
    words.shift();
  }
  while (words.length > 0 && STOPWORDS.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }

  if (words.length === 0 || words.length > 4) {
    return null;
  }

  // Reject if any token is a digit, placeholder, or stopword
  for (const w of words) {
    const lw = w.toLowerCase();
    if (/\d/.test(lw) || lw.startsWith("__") || STOPWORDS.has(lw)) {
      return null;
    }
  }

  cleaned = words.join(" ").trim();
  if (!/^[\p{L}\p{M} .’-]+$/u.test(cleaned)) return null;
  return cleaned;
}

/**
 * Extracts a customer name (single or multi-word, English or Devanagari) from a normalized transcript.
 * Never invents missing names.
 */
export function extractCustomerName(rawText: string): string | null {
  const norm = normalizeText(rawText);
  if (!norm.display) return null;

  // Strip masked dates, phones, and IDs along with preceding noise prepositions ("phone ...", "on ...")
  const display = maskNonMonetaryNumbers(norm.display)
    .replace(/\b(?:phone|mobile|mob|contact|number|no\.?)\s+__PHONE__/gi, " ")
    .replace(/\b(?:on|dated|date)\s+__DATE__/gi, " ")
    .replace(/__(?:DATE|PHONE|ID|ORD)__/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!display) return null;

  // Ordered patterns from most explicit to general
  const patterns: RegExp[] = [
    // English balance enquiries: "What is Ramesh's balance?" / "What is the balance of Ramesh?"
    /(?:what(?:'s| is)\s+(?:the\s+)?(?:outstanding\s+)?balance\s+(?:of|for)\s+)([^?.!]+)/i,
    /(?:what(?:'s| is)\s+)([^?.!]+?)(?:'s|’s)?\s+(?:outstanding\s+)?balance\b/i,
    /(?:how\s+much\s+(?:does|do)\s+)([^?.!]+?)\s+(?:owe|owes)\b/i,
    /(?:how\s+much\s+is\s+due\s+(?:from|by|for)\s+)([^?.!]+)/i,
    /(?:(?:check|show)\s+)([^?.!]+?)(?:'s|’s)?\s+balance\b/i,
    /(?:balance\s+(?:of|for)\s+)([^?.!]+)/i,

    // Hindi / Roman Hindi balance enquiries: "Ramesh ka kitna baaki hai?" / "रमेश का कितना बाकी है?"
    /^(.+?)\s+(?:ka|ki|ke|का|की|के)\s+(?:kul|कुल|total|abhi|अभी)?\s*(?:kitna|kitne|कितना|कितने|udhaar|udhar|उधार|baaki|baki|bakaya|बाकी|बकाया|balance|hisab|हिसाब)/i,

    // Hindi / Roman Hindi postposition subject before को / ने / से
    /^(.+?)\s+(?:के\s+खाते|ke\s+khate)(?=\s|$)/i,
    /^(.+?)\s+(?:ko|ne|se|को|ने|से)(?=\s|$)/i,

    // English prepositional target: "Add 500 rupees credit to Ramesh." / "Received 200 rupees from Amit."
    /\b(?:from|to|by|for)\s+([\p{L}][\p{L}\p{M}.\s]{0,50}?)(?=\s*(?:,|\.|\?|!|$|\b(?:for|on|of|towards|credit|paid|payment|rupees|rupaye|rs|inr|udhaar|udhar|jama|की|के|को)\b))/iu,

    // English subject before transaction verb: "Ramesh paid 200 rupees." / "Ramesh did not pay 500."
    /^([\p{L}][\p{L}\p{M}.\s]{0,50}?)\s+(?:(?:did\s+not|didn't|does\s+not|doesn't|do\s+not|don't|has\s+not|hasn't)\s+)?(?:paid|pay|owes|owe|credited|repaid|gave|took|deposited|received)\b/iu,

    // Comma-delimited structured entry: "Ramesh Kumar, 500 rupees, credit."
    /^([\p{L}][\p{L}\p{M}.\s]{0,50}?)\s*,/u,
  ];

  for (const rx of patterns) {
    const match = display.match(rx);
    if (match && match[1]) {
      const candidate = cleanCandidate(match[1]);
      if (candidate) {
        return candidate;
      }
    }
  }

  return null;
}

export function normalizeNameKey(name: string): string {
  return name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/**
 * Matches a parsed customer name against existing customer records using:
 * 1) exact name match, 2) explicit stored aliases, 3) conservative fuzzy matching.
 * Never auto-merges multiple matching candidates.
 */
export function matchCustomer(
  queryName: string,
  customers: CustomerCandidate[]
): CustomerMatchResult {
  const target = normalizeNameKey(queryName);
  if (!target || customers.length === 0) {
    return { status: "none", matched: null, candidates: [] };
  }

  const literal = customers.filter((c) => c.name === queryName.trim());
  if (literal.length === 1) return { status: "exact", matched: literal[0], candidates: literal };

  // 1. Normalized name match
  const exactMatches = customers.filter((c) => normalizeNameKey(c.name) === target);
  if (exactMatches.length === 1) {
    return { status: "exact", matched: exactMatches[0], candidates: exactMatches };
  }
  if (exactMatches.length > 1) {
    return { status: "ambiguous", matched: null, candidates: exactMatches };
  }

  // 2. Stored alias match
  const aliasMatches = customers.filter((c) =>
    (c.aliases ?? []).some((alias) => normalizeNameKey(alias) === target)
  );
  if (aliasMatches.length === 1) {
    return { status: "alias", matched: aliasMatches[0], candidates: aliasMatches };
  }
  if (aliasMatches.length > 1) {
    return { status: "ambiguous", matched: null, candidates: aliasMatches };
  }

  // 3. Conservative fuzzy match (edit distance <= 1 for short names >= 4 chars, <= 2 for >= 7 chars)
  const maxDist = target.length >= 7 ? 2 : target.length >= 4 ? 1 : 0;
  if (maxDist === 0) {
    return { status: "none", matched: null, candidates: [] };
  }

  const fuzzyMatches = customers.filter((c) => {
    const keys = [c.name, ...(c.aliases ?? [])].map(normalizeNameKey);
    return keys.some((k) => {
      if (Math.abs(k.length - target.length) > maxDist) return false;
      return levenshtein(k, target) <= maxDist;
    });
  });

  if (fuzzyMatches.length === 1) {
    return { status: "fuzzy", matched: fuzzyMatches[0], candidates: fuzzyMatches };
  }
  if (fuzzyMatches.length > 1) {
    return { status: "ambiguous", matched: null, candidates: fuzzyMatches };
  }

  return { status: "none", matched: null, candidates: [] };
}
