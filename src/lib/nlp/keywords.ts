import type { EntryType } from "../../types";
import { normalizeText } from "./normalize";

export interface IntentClassification {
  intent: "entry" | "balance";
  type: EntryType | null;
  hasNegation: boolean;
  hasConflict: boolean;
  hasMultipleOperations: boolean;
}

const BALANCE_PHRASES = [
  "outstanding balance",
  "how much does",
  "how much is due",
  "how much is left",
  "how much pending",
  "what is the balance",
  "what's the balance",
  "check balance",
  "show balance",
  "balance enquiry",
  "balance inquiry",
  "kitna baaki",
  "kitna baki",
  "kitne baaki",
  "kitne baki",
  "kitna bakaya",
  "kitna udhaar baaki",
  "kitna udhar baki",
  "kitna udhar baaki",
  "kitna udhaar baki",
  "कितना बाकी",
  "कितने बाकी",
  "कितना बकाया",
  "कितना उधार बाकी",
  "उधार बाकी है",
  "बाकी है",
  "बकाया है",
];

const BALANCE_QUESTION_WORDS = [
  /\bis\b.*\bbalance\b.*\d/i,
  /\bwhat(?:'s| is)\b.*\bbalance\b/i,
  /\bhow much\b.*\b(?:owe|owes|due|pending|balance|left)\b/i,
  /\bbalance\s+(?:of|for)\b/i,
  /\b(?:ka|ki|ke|का|की|के)\s+balance\b/i,
  /\bkitn[ae]\s+(?:baaki|baki|bakaya|udhaar|udhar)\b/i,
  /कितन[ाे]\s+(?:बाकी|बकाया|उधार)/,
];

const CREDIT_PHRASES = [
  "on credit",
  "customer owes",
  "add credit",
  "credit to",
  "khate mein jod do",
  "khate me jod do",
  "khate mein likh do",
  "khate me likh do",
  "khate mein daal do",
  "khate me daal do",
  "खाते में जोड़ दो",
  "खाते में लिख दो",
  "खाते में डाल दो",
  "उधार दिया",
  "उधार दिए",
  "उधार ली",
  "उधार लिया",
  "उधार लिए",
  "udhaar diya",
  "udhaar diye",
  "udhar diya",
  "udhar diye",
];

const CREDIT_WORDS = new Set([
  "credit",
  "borrowed",
  "borrow",
  "udhari",
  "उधारी",
  "क्रेडिट",
  "credited",
  "owes",
  "owe",
  "udhaar",
  "udhar",
  "उधार",
]);

const PAYMENT_PHRASES = [
  "waapas diye",
  "wapas diye",
  "wapas diya",
  "waapas diya",
  "wapas kiye",
  "वापस दिए",
  "वापस दिया",
  "वापस किए",
  "जमा किए",
  "जमा किया",
  "जमा कराए",
  "jama kiye",
  "jama kiya",
  "jama karaye",
  "paid back",
  "received from",
  "payment from",
  "payment of",
];

const PAYMENT_WORDS = new Set([
  "paid",
  "deposit",
  "deposited",
  "returned",
  "cleared",
  "jamaa",
  "wapas",
  "vapas",
  "wapis",
  "वापस",
  "वापिस",
  "chukaya",
  "चुकाया",
  "pay",
  "payment",
  "received",
  "repaid",
  "repay",
  "jama",
  "जमा",
  "vasool",
  "वसूल",
]);

const NEGATION_PATTERNS = [
  /\b(?:not|never|didn't|did not|don't|do not|doesn't|does not|haven't|have not|hasn't|has not|cannot|can't|won't|will not)\b/i,
  /\bno\s+(?:payment|credit|money|amount|rupees|rupaye)\b/i,
  /\b(?:nahi|nahin|na|mat)\b/i,
  /(?:^|\s)(?:नहीं|नही|मत|ना)(?=\s|$)/,
];

function containsPhrase(tokensText: string, phrases: string[]): boolean {
  return phrases.some((p) => tokensText.includes(p));
}

function containsWord(tokens: string[], words: Set<string>): boolean {
  return tokens.some((t) => words.has(t));
}

/**
 * Checks whether "पैसे दिए" / "paise diye" / "रुपये दिए" has a clear payment direction
 * (e.g. "रमेश ने पैसे दिए" or "रमेश से पैसे मिले" rather than ambiguous "पैसे दिए").
 */
function hasClearDirectionalPayment(tokensText: string): boolean {
  const directionalPayment = [
    /(?:^|\s)(?:ne|ने)\s+.+?\s+(?:diye|diya|दिए|दिया)(?=\s|$)/i,
    /(?:^|\s)(?:se|से)\s+.*?(?:paise|rupaye|rupees|रुपये|रुपए|पैसे)\s+(?:mile|mila|aaye|aaya|मिले|मिला|आए|आया)(?=\s|$)/i,
    /(?:^|\s)(?:ne|ने)\s+(?:paise|पैसे)\s+(?:diye|diya|दिए|दिया)(?=\s|$)/i,
  ];
  return directionalPayment.some((rx) => rx.test(tokensText));
}

/**
 * Checks whether "को ... उधार/दिए" clearly indicates credit given to customer.
 */
function hasDirectionalCredit(tokensText: string): boolean {
  return (
    /(?:^|\s)(?:ko|को)\s+.*?(?:udhaar|udhar|उधार)(?=\s|$)/i.test(tokensText) ||
    /(?:^|\s)(?:ne|ने)\s+.*?(?:udhaar|udhar|उधार)\s+(?:liya|liye|li|लिया|लिए|ली)(?=\s|$)/i.test(tokensText)
  );
}

/**
 * Detects business intent (balance vs entry) and transaction type (credit vs payment).
 * Conservative on negation, conflicting keywords, and multiple operations.
 */
export function detectIntentAndType(
  rawText: string,
  hasAmount: boolean
): IntentClassification {
  const norm = normalizeText(rawText);
  const text = norm.tokensText;
  const tokens = text.split(" ").filter(Boolean);

  const hasNegation = NEGATION_PATTERNS.some((rx) => rx.test(text));

  // Check explicit credit and payment signals (before balance check for conflict detection)
  const hasExplicitPayment =
    containsPhrase(text, PAYMENT_PHRASES) ||
    containsWord(tokens, PAYMENT_WORDS) ||
    hasClearDirectionalPayment(text);

  // Balance detection runs BEFORE entry classification
  const isQuestionMark = norm.display.includes("?");
  const hasBalanceKeyword =
    containsPhrase(text, BALANCE_PHRASES) ||
    BALANCE_QUESTION_WORDS.some((rx) => rx.test(text)) ||
    (tokens.includes("balance") && !hasAmount);

  // Do not treat "balance" as an enquiry if the sentence clearly describes a monetary transaction
  // (e.g. "Ramesh paid 200 towards his balance") unless it is explicitly a balance question without a transaction verb.
  const isBalanceQuestion =
    BALANCE_QUESTION_WORDS.some((rx) => rx.test(text)) ||
    containsPhrase(text, [
      "kitna baaki",
      "kitna baki",
      "kitne baaki",
      "kitne baki",
      "kitna bakaya",
      "kitna udhaar baaki",
      "kitna udhar baaki",
      "कितना बाकी",
      "कितने बाकी",
      "कितना बकाया",
      "कितना उधार बाकी",
      "how much does",
      "how much is due",
    ]) ||
    (hasBalanceKeyword && !hasAmount && !hasExplicitPayment) ||
    (hasBalanceKeyword && isQuestionMark && !hasAmount);

  if (isBalanceQuestion && (!hasAmount || isQuestionMark || BALANCE_QUESTION_WORDS.some((rx) => rx.test(text)))) {
    return {
      intent: "balance",
      type: null,
      hasNegation,
      hasConflict: false,
      hasMultipleOperations: false,
    };
  }

  // Entry classification
  // Note: ignore "udhaar" inside "कितना उधार बाकी" (already handled above) and ignore "baki" when used as "baaki hai"
  const creditSignal =
    containsPhrase(text, CREDIT_PHRASES) ||
    containsWord(tokens, CREDIT_WORDS) ||
    hasDirectionalCredit(text);

  const paymentSignal = hasExplicitPayment;

  const hasConflict = creditSignal && paymentSignal;

  // Detect multiple operations joined by "and" / "aur" / "और" with two action verbs
  const clauses = text.split(/(?:^|\s)(?:and|aur|और)(?=\s|$)/).map((c) => c.trim()).filter(Boolean);
  let actionClauseCount = 0;
  if (clauses.length > 1) {
    for (const clause of clauses) {
      const cTokens = clause.split(" ").filter(Boolean);
      const cCredit =
        containsPhrase(clause, CREDIT_PHRASES) ||
        cTokens.some((t) => CREDIT_WORDS.has(t));
      const cPayment =
        containsPhrase(clause, PAYMENT_PHRASES) ||
        cTokens.some((t) => PAYMENT_WORDS.has(t)) ||
        /(?:diye|diya|दिए|दिया|liya|liye|लिया|लिए)/.test(clause);
      if (cCredit || cPayment) {
        actionClauseCount += 1;
      }
    }
  }
  const hasMultipleOperations = actionClauseCount > 1;

  if (hasNegation || hasConflict || hasMultipleOperations) {
    return {
      intent: "entry",
      type: null,
      hasNegation,
      hasConflict,
      hasMultipleOperations,
    };
  }

  let type: EntryType | null = null;
  if (creditSignal) {
    type = "credit";
  } else if (paymentSignal) {
    type = "payment";
  }

  return {
    intent: "entry",
    type,
    hasNegation,
    hasConflict,
    hasMultipleOperations,
  };
}
