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

/** "value:word word;value:word" */
function table(pairs: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const group of norm(pairs).split(';')) {
    const [value, words] = group.split(':');
    for (const word of words.trim().split(/\s+/)) map.set(word, Number(value));
  }
  return map;
}

const NUMBERS = table(
  '1:ek one एक;2:do two दो;3:teen tin three तीन;4:char chaar four चार;5:panch paanch five पांच;' +
    '6:chhe che chah six छह छः;7:saat seven सात;8:aath eight आठ;9:nau nine नौ;10:das dus ten दस;' +
    '11:gyarah eleven ग्यारह;12:barah baarah twelve बारह;13:terah thirteen तेरह;14:chaudah fourteen चौदह;' +
    '15:pandrah fifteen पंद्रह;16:solah sixteen सोलह;17:satrah seventeen सत्रह;18:atharah eighteen अठारह;' +
    '19:unnis nineteen उन्नीस;20:bees bis twenty बीस;25:pachees pachis पच्चीस;30:tees thirty तीस;' +
    '35:paintis पैंतीस;40:chalis chaalis forty चालीस;45:paintalis पैंतालीस;50:pachas pachaas fifty पचास;' +
    '55:pachpan पचपन;60:sixty साठ;70:sattar seventy सत्तर;75:pachhattar पचहत्तर;80:assi eighty अस्सी;' +
    '90:nabbe ninety नब्बे',
);
const MULTIPLIERS = table('100:sau hundred सौ;1000:hazaar hazar hajar thousand हजार;100000:lakh lac लाख');
/** "dedh sau" = 1.5 x 100 */
const FRACTIONS = table('1.5:dedh derh डेढ़;2.5:dhai dhaai adhai ढाई अढ़ाई');
/** "saadhe teen sau" = (3 + 0.5) x 100 */
const OFFSETS = table('0.5:saadhe sadhe साढ़े;0.25:sawa sava सवा;-0.25:paune पौने');
/** Words that are also ordinary words or names ("de do", "Ramesh Das"). */
const AMBIGUOUS = set('do दो das');

const CURRENCY = set('rupee rupees rupay rupaya rupaye rupiya rupiye rupaiya rs inr रुपये रुपए रुपया रुपयों रु');

const STRONG_PAYMENT = set(
  'jama jamaa जमा wapas vapas wapis वापस वापिस paid received receive deposit deposited returned return cleared ' +
    'chukaya chukaye chukaaya chukta चुकाया चुकाए चुकाये चुकता',
);
const STRONG_CREDIT = set('udhaar udhar udhari उधार उधारी credit owes owe borrowed borrow loan क्रेडिट');
const WEAK_PAYMENT = set('diye diya diyaa दिए दिये दिया');
const WEAK_CREDIT = set('baaki baki bakaya बाकी बकाया due pending');
const QUERY = set('kitna kitne kitni कितना कितने कितनी balance बैलेंस');

const FILLER = set(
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
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/₹/g, ' ')
    .replace(/(\d),(?=\d{2,3}(\D|$))/g, '$1')
    .replace(/['’]s\b/gi, '')
    .replace(/\brs\.?(?=\s*\d)/gi, ' ')
    .replace(/(\d)(?=[^\d\s.,])/g, '$1 ')
    .replace(/\.(?!\d)/g, ' ');
  return cleaned
    .split(/[\s,;:!?।|()"“”\-–—/]+/)
    .filter(Boolean)
    .map((raw) => ({ raw, key: norm(raw) }));
}

const isDigits = (key: string) => /^\d+(\.\d+)?$/.test(key);

function isNumberToken(tokens: Token[], i: number): boolean {
  const key = tokens[i]?.key;
  if (key === undefined) return false;
  if (isDigits(key) || MULTIPLIERS.has(key) || FRACTIONS.has(key) || OFFSETS.has(key)) return true;
  if (!NUMBERS.has(key)) return false;
  if (!AMBIGUOUS.has(key)) return true;
  const next = tokens[i + 1]?.key;
  return (
    next !== undefined &&
    (MULTIPLIERS.has(next) || CURRENCY.has(next) || STRONG_CREDIT.has(next) || STRONG_PAYMENT.has(next))
  );
}

/** Reads the number expression starting at `start`; returns its value and the index after it. */
function readNumber(tokens: Token[], start: number): { value: number; end: number } {
  let total = 0;
  let current = 0;
  let offset = 0;
  let i = start;
  for (; i < tokens.length; i++) {
    const key = tokens[i].key;
    if (key === 'and' && i > start && isNumberToken(tokens, i + 1)) continue;
    if (!isNumberToken(tokens, i)) break;

    const multiplier = MULTIPLIERS.get(key);
    if (multiplier !== undefined) {
      const base = (current || 1) + offset;
      offset = 0;
      if (multiplier === 100) current = base * 100;
      else {
        total += base * multiplier;
        current = 0;
      }
      continue;
    }
    if (OFFSETS.has(key)) {
      if (current) break;
      offset = OFFSETS.get(key)!;
      continue;
    }
    const value = isDigits(key) ? Number(key) : (FRACTIONS.get(key) ?? NUMBERS.get(key)!);
    const addable =
      current === 0 || (current >= 100 && current % 100 === 0) || (current >= 20 && current % 10 === 0 && value < 10);
    if (!addable) break;
    current += value;
  }
  return { value: Math.round((total + current) * 100) / 100, end: i };
}

function titleCase(word: string): string {
  return /^[a-z]/i.test(word) ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word;
}

export function parseEntry(text: string, _lang?: Lang): ParsedEntry {
  // Both languages are always matched, because shopkeepers mix them in one sentence.
  const tokens = tokenize(text);

  let amount: number | null = null;
  const numberTokens = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    if (!isNumberToken(tokens, i)) continue;
    const { value, end } = readNumber(tokens, i);
    for (let j = i; j < end; j++) numberTokens.add(j);
    if (amount === null && value > 0) amount = value;
    i = Math.max(i, end - 1);
  }

  const has = (words: Set<string>) => tokens.some((token) => words.has(token.key));
  const asksHowMuch = tokens.some((token, i) => token.key === 'how' && tokens[i + 1]?.key === 'much');
  const intent = amount === null && (has(QUERY) || asksHowMuch) ? 'balance' : 'entry';

  let type: EntryType | null = null;
  if (intent === 'entry') {
    if (has(STRONG_PAYMENT)) type = 'payment';
    else if (has(STRONG_CREDIT)) type = 'credit';
    else if (has(WEAK_PAYMENT)) type = 'payment';
    else if (has(WEAK_CREDIT)) type = 'credit';
  }

  const notNames = [CURRENCY, STRONG_PAYMENT, STRONG_CREDIT, WEAK_PAYMENT, WEAK_CREDIT, QUERY, FILLER];
  const nameParts: string[] = [];
  for (let i = 0; i < tokens.length && nameParts.length < 3; i++) {
    const { raw, key } = tokens[i];
    if (numberTokens.has(i) || notNames.some((words) => words.has(key))) {
      if (nameParts.length) break;
      continue;
    }
    nameParts.push(titleCase(raw));
  }

  return { name: nameParts.length ? nameParts.join(' ') : null, amount, type, intent };
}
