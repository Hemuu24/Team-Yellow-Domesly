import { parseEntry, type ParsedEntry } from '../src/lib/parser';
import { formatINR } from '../src/lib/format';
import { matchCustomer } from '../src/lib/nlp/customer';
import { generateBalanceResponse, generateConfirmation } from '../src/lib/speechTemplates';

let failed = 0;
let passed = 0;

function check(label: string, actual: unknown, expected: unknown) {
  if (actual === expected) passed++;
  else {
    failed++;
    console.log(`FAIL ${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function parses(text: string, expected: Partial<ParsedEntry>) {
  const result = parseEntry(text);
  for (const key of Object.keys(expected) as (keyof ParsedEntry)[]) {
    check(`"${text}" ${key}`, result[key], expected[key]);
  }
}

parses('Ramesh, 150 rupees, credit', { name: 'Ramesh', amount: 150, type: 'credit' });
parses('Ramesh ko 100 rupaye udhaar diya', { name: 'Ramesh', amount: 100, type: 'credit' });
parses('Sita paid 200', { name: 'Sita', amount: 200, type: 'payment' });
parses('Sita ne 200 diye', { name: 'Sita', amount: 200, type: 'payment' });
parses('Ramesh, jama, 150', { name: 'Ramesh', amount: 150, type: 'payment' });
parses('रमेश को १५० रुपये उधार', { name: 'रमेश', amount: 150, type: 'credit' });
parses('सीता ने 200 जमा किए', { name: 'सीता', amount: 200, type: 'payment' });
parses('Ramesh ko dedh sau rupaye udhaar', { amount: 150 });
parses('Gopal ko do hazaar paanch sau udhaar', { name: 'Gopal', amount: 2500 });
parses('Ramesh 1,500 udhaar', { amount: 1500 });
parses('Added 500 rupees credit for Anita Devi', { name: 'Anita Devi', amount: 500, type: 'credit' });
parses('Kiran paid 75.50', { amount: 75.5, type: 'payment' });
parses('Ramesh ka kitna baaki hai?', { intent: 'balance', name: 'Ramesh' });
parses('How much does Ramesh owe', { intent: 'balance', name: 'Ramesh' });
parses('रमेश का कितना बाकी है', { intent: 'balance', name: 'रमेश' });
parses('Ramesh udhaar', { amount: null, type: 'credit' });
parses('रमेश को दो सौ रुपए उधार', { name: 'रमेश', amount: 200 });
parses('Ramesh ko udhaar de do', { name: 'Ramesh', amount: null });
parses('Ramesh Das 100 udhaar', { name: 'Ramesh Das', amount: 100 });
parses('Mohan saadhe teen sau udhaar', { amount: 350 });
parses('Mohan sawa sau udhaar', { amount: 125 });
parses('Mohan two thousand and five hundred credit', { amount: 2500 });
parses('Rs.150 Ramesh udhaar', { name: 'Ramesh', amount: 150 });
parses("What is Ramesh's balance", { name: 'Ramesh', intent: 'balance' });

check('formatINR 1234567', formatINR(1234567), '₹12,34,567');
check('formatINR 75.5', formatINR(75.5), '₹75.50');
check('formatINR -250', formatINR(-250), '-₹250');


parses('Received 500 rupees from Ramesh.', { name: 'Ramesh', amount: 500, type: 'payment', intent: 'entry' });
parses('Add 500 rupees credit to Ramesh Kumar.', { name: 'Ramesh Kumar', amount: 500, type: 'credit' });
parses('रमेश कुमार ने दो सौ रुपये जमा किए।', { name: 'रमेश कुमार', amount: 200, type: 'payment' });
parses('रमेश का कितना उधार बाकी है?', { name: 'रमेश', amount: null, type: null, intent: 'balance' });
parses('What is the balance for Venkatesh, is it 500?', { name: 'Venkatesh', amount: null, type: null, intent: 'balance' });
parses('Ramesh ko two hundred and fifty rupaye udhaar', { name: 'Ramesh', amount: 250, type: 'credit' });
parses('Ramesh paid rupees', { name: 'Ramesh', amount: null, type: 'payment' });
parses('Paid 200 rupees', { name: null, amount: 200, type: 'payment' });
parses('Credit one thousand five hundred rupees to Ramesh', { name: 'Ramesh', amount: 1500, type: 'credit' });
parses('Ramesh paid 19.99', { amount: 19.99, type: 'payment' });
parses('Ramesh paid 0 rupees', { amount: null });
parses('Ramesh paid ₹-500', { amount: null });
parses('Ramesh ko 100 diye', { name: 'Ramesh', amount: 100, type: null });
parses('Ramesh paid 500 credit', { amount: 500, type: null });
parses('Ramesh paid 500 or 200', { amount: null });
parses('Ramesh paid 500, 200', { amount: null });
parses('Ramesh did not pay 500', { name: 'Ramesh', amount: 500, type: null });
parses('रमेश ने 500 रुपये जमा नहीं किए', { name: 'रमेश', amount: 500, type: null });
parses('Ramesh paid five hundred and two hundred rupees', { amount: null });
parses('Ramesh paid 500 rupees towards his balance', { name: 'Ramesh', amount: 500, type: 'payment', intent: 'entry' });
parses('Ramesh paid constructor', { amount: null });

for (const [phrase, amount] of [
  ['₹500', 500], ['५००', 500], ['five hundred', 500], ['पाँच सौ', 500], ['पांच सौ', 500],
  ['डेढ़ सौ', 150], ['ढाई सौ', 250], ['साढ़े तीन सौ', 350], ['डेढ़ हजार', 1500],
  ['paanch sau', 500], ['dedh sau', 150], ['dhai sau', 250], ['do hazaar paanch sau', 2500],
] as const) {
  parses(`Ramesh ko ${phrase} udhaar`, { name: 'Ramesh', amount, type: 'credit' });
}

const customers = [
  { id: 1, name: 'Ramesh', aliases: ['रमेश'] },
  { id: 2, name: 'Ramesh Kumar' },
  { id: 3, name: 'Suresh' },
  { id: 4, name: 'Naresh' },
  { id: 5, name: 'Paresh' },
];
check('normalized existing name', matchCustomer(' ramesh  KUMAR ', customers).matched?.id, 2);
check('verified Devanagari alias', matchCustomer('रमेश', customers).status, 'alias');
check('verified alias identity', matchCustomer('रमेश', customers).matched?.id, 1);
check('fuzzy name is a suggestion', matchCustomer('Rameh', customers).status, 'fuzzy');
check('similar names require selection', matchCustomer('Maresh', customers).status, 'ambiguous');
check('ambiguous name has no verified customer', matchCustomer('Maresh', customers).matched, null);
check('unrecognized customer', matchCustomer('Venkatesh', customers).status, 'none');
check('zero balance', generateBalanceResponse('Ramesh', 0, 'en'), 'Ramesh has no outstanding balance.');
check('advance balance', generateBalanceResponse('रमेश', -30, 'hi'), 'रमेश के खाते में 30 रुपये एडवांस जमा हैं।');
check('successful credit response', generateConfirmation('Ramesh', 500, 'credit', 500, 'en'),
  "500 rupees credit added to Ramesh's account. The outstanding balance is 500 rupees.");

const benchmark = ['Ramesh paid 200 rupees', 'रमेश को पाँच सौ रुपये उधार दिए।', 'Ramesh ka kitna baaki hai?'];
const elapsedStart = performance.now();
for (let round = 0; round < 1000; round++) {
  for (const sentence of benchmark) parseEntry(sentence);
}
console.log(`Parser average over 3000 calls: ${((performance.now() - elapsedStart) / 3000).toFixed(4)} ms`);

console.log(`${passed} checks passed, ${failed} failed`);
if (failed) throw new Error('parser tests failed');
