import type { Lang } from '../types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Indian digit grouping: 1234567 -> ₹12,34,567 */
export function formatINR(amount: number): string {
  const value = round2(amount);
  const [whole, fraction] = Math.abs(value).toFixed(2).split('.');
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = rest ? `${rest},${last3}` : last3;
  return `${value < 0 ? '-' : ''}₹${grouped}${fraction === '00' ? '' : `.${fraction}`}`;
}

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  hi: ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्तू', 'नव', 'दिस'],
};

export function formatDateTime(ms: number, lang: Lang): string {
  const d = new Date(ms);
  const hour = d.getHours() % 12 || 12;
  const minute = String(d.getMinutes()).padStart(2, '0');
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[lang][d.getMonth()]}, ${hour}:${minute} ${d.getHours() < 12 ? 'am' : 'pm'}`;
}
