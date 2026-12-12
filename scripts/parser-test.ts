import { parseEntry, type ParsedEntry } from '../src/lib/parser';
import { formatINR } from '../src/lib/format';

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

console.log(`${passed} checks passed, ${failed} failed`);
if (failed) throw new Error('parser tests failed');
