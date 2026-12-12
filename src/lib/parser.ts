import { extractCustomerName } from './nlp/customer';
import { detectIntentAndType } from './nlp/keywords';
import { extractAmount } from './nlp/numbers';
import { maskNonMonetaryNumbers, normalizeText } from './nlp/normalize';
import type { EntryType, Lang } from '../types';

export interface ParsedEntry {
  name: string | null;
  amount: number | null;
  type: EntryType | null;
  intent: 'entry' | 'balance';
}

/** Unifies Devanagari spelling variants (nukta, chandrabindu) and case. */
function norm(text: string): string {
  return text.normalize('NFD').replace(/़/g, '').replace(/ँ/g, 'ं').normalize('NFC').toLowerCase();
}

const set = (words: string) => new Set(norm(words).split(/\s+/).filter(Boolean));

const CURRENCY = set('rupee rupees rupay rupaya rupaye rupiya rupiye rupaiya rs inr रुपये रुपए रुपया रुपयों रु');

const STRONG_PAYMENT = set(
  'jama jamaa जमा wapas vapas wapis वापस वापिस paid received receive deposit deposited returned return cleared ' +
    'chukaya chukaye chukaaya chukta चुकाया चुकाए चुकाये चुकता',
);
const STRONG_CREDIT = set('udhaar udhar udhari उधार उधारी credit owes owe borrowed borrow loan क्रेडिट');
const DIRECTION_WORDS = set('diye diya diyaa दिए दिये दिया');
const BALANCE_WORDS = set('baaki baki bakaya बाकी बकाया due pending');
const QUERY = set('kitna kitne kitni कितना कितने कितनी balance बैलेंस');

const FILLER = set(
  'record save check show customer someone anyone unknown not never no didn’t didnt nahi nahin mat नहीं नही मत payment pay ' +
  'ko ka ke ki ne se hai hain tha thi ho hua hue hui gaya gaye gayi kiya kiye kiyaa kar karo likh likho lo le liya ' +
    'liye de do dena lena aur and to for from of on the a an is are was add added entry new me mein par ' +
    'please ji how much does did what has have had i my total amount money paise khata khate account give gave ' +
    'took taken today aaj kal mr shri he she his her him ' +
    'को का के की ने से है हैं था थी हो हुआ हुए हुई गया गए गये गई किया किए किये कर करो लिख लिखो लो ले लिया लिए ' +
    'दे दो देना लेना और में पर जी पैसे खाता खाते हिसाब आज कल श्री',
);

interface Token {
  raw: string;
  key: string;
}

function tokenize(text: string): Token[] {
  const cleaned = text
    .replace(/['’]s\b/gi, '')
    .replace(/\brs\.?(?=\s*\d)/gi, ' ')
    .replace(/(\d)(?=[^\d\s.,])/g, '$1 ')
    .replace(/\.(?!\d)/g, ' ');
  return cleaned
    .split(/[\s,;:!?।|()"“”\-–—/]+/)
    .filter(Boolean)
    .map((raw) => ({ raw, key: norm(raw) }));
}

function titleCase(word: string): string {
  return /^[a-z]/i.test(word) ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word;
}

export function parseEntry(text: string, _lang?: Lang): ParsedEntry {
  // Both languages are always matched, because shopkeepers mix them in one sentence.
  const normalized = normalizeText(text);
  const tokens = tokenize(maskNonMonetaryNumbers(normalized.display));
  const amountResult = extractAmount(normalized.display);
  const intentResult = detectIntentAndType(
    normalized.display,
    amountResult.amount !== null || amountResult.hasInvalidAmount || amountResult.hasMultipleAmounts,
  );

  const numberWords = new Set(amountResult.matchedTokens.map(norm));

  const notNames = [CURRENCY, STRONG_PAYMENT, STRONG_CREDIT, DIRECTION_WORDS, BALANCE_WORDS, QUERY, FILLER];
  const nameParts: string[] = [];
  for (let i = 0; i < tokens.length && nameParts.length < 4; i++) {
    const { raw, key } = tokens[i];
    if (!/^[\p{L}\p{M}’']+$/u.test(raw) || numberWords.has(key) || notNames.some((words) => words.has(key))) {
      if (nameParts.length) break;
      continue;
    }
    nameParts.push(titleCase(raw));
  }

  const name = extractCustomerName(normalized.display) ?? (nameParts.join(' ') || null);
  const { intent, type, hasMultipleOperations } = intentResult;
  return {
    name,
    amount: intent === 'balance' || hasMultipleOperations ? null : amountResult.amount,
    type,
    intent,
  };
}
