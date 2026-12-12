import * as Speech from 'expo-speech';
import type { EntryType, Lang } from '../types';
import { t } from './i18n';
import { round2 } from './format';

export function speak(text: string, lang: Lang): void {
  try {
    Speech.stop();
    Speech.speak(text, { language: lang === 'hi' ? 'hi-IN' : 'en-IN', rate: 0.95 });
  } catch {
    // Speech is a convenience; saving must never fail because of it.
  }
}

export function balanceSentence(lang: Lang, name: string, balance: number): string {
  const amount = Math.abs(round2(balance));
  const key = balance > 0 ? 'speakOwes' : balance < 0 ? 'speakAdvance' : 'speakSettled';
  return t(lang, key, { name, amount });
}

export function confirmationSentence(
  lang: Lang,
  name: string,
  amount: number,
  type: EntryType,
  balance: number,
): string {
  const head = t(lang, type === 'credit' ? 'speakCredit' : 'speakPayment', { name, amount });
  const key = balance > 0 ? 'speakTotalPending' : balance < 0 ? 'speakTotalAdvance' : 'speakTotalClear';
  return `${head} ${t(lang, key, { amount: Math.abs(round2(balance)) })}`;
}
