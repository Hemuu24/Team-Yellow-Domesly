import type { Lang, EntryType } from '../types';

function formatAmount(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0$/, "");
}

/**
 * Generates a spoken/display confirmation response after saving a credit or payment transaction.
 */
export function generateConfirmation(
  name: string,
  amount: number,
  type: EntryType,
  balance: number,
  lang: Lang
): string {
  const amtText = formatAmount(amount);
  const absBal = Math.abs(balance);
  const balText = formatAmount(absBal);

  if (lang === "hi") {
    if (type === "credit") {
      if (balance === 0) {
        return `${name} के खाते में ${amtText} रुपये उधार जोड़ दिए गए हैं। अब कोई बकाया बाकी नहीं है।`;
      }
      if (balance < 0) {
        return `${name} के खाते में ${amtText} रुपये उधार जोड़ दिए गए हैं। अब ${balText} रुपये एडवांस जमा हैं।`;
      }
      return `${name} के खाते में ${amtText} रुपये उधार जोड़ दिए गए हैं। कुल बकाया ${balText} रुपये है।`;
    }

    // payment in Hindi
    if (balance === 0) {
      return `${name} से ${amtText} रुपये प्राप्त हुए। पूरा हिसाब चुकता हो गया है, कोई बकाया नहीं है।`;
    }
    if (balance < 0) {
      return `${name} से ${amtText} रुपये प्राप्त हुए। ${balText} रुपये एडवांस जमा हैं।`;
    }
    return `${name} से ${amtText} रुपये प्राप्त हुए। बाकी बकाया ${balText} रुपये है।`;
  }

  // English
  if (type === "credit") {
    if (balance === 0) {
      return `${amtText} rupees credit added to ${name}'s account. The account is now settled with zero balance.`;
    }
    if (balance < 0) {
      return `${amtText} rupees credit added to ${name}'s account. There is an advance balance of ${balText} rupees.`;
    }
    return `${amtText} rupees credit added to ${name}'s account. The outstanding balance is ${balText} rupees.`;
  }

  // payment in English
  if (balance === 0) {
    return `Payment of ${amtText} rupees received from ${name}. The account is now settled with zero balance.`;
  }
  if (balance < 0) {
    return `Payment of ${amtText} rupees received from ${name}. There is an advance balance of ${balText} rupees.`;
  }
  return `Payment of ${amtText} rupees received from ${name}. The remaining balance is ${balText} rupees.`;
}

/**
 * Generates a spoken/display response for a customer balance enquiry.
 */
export function generateBalanceResponse(
  name: string,
  balance: number,
  lang: Lang
): string {
  const absBal = Math.abs(balance);
  const balText = formatAmount(absBal);

  if (lang === "hi") {
    if (balance === 0) {
      return `${name} के खाते में कोई बकाया नहीं है।`;
    }
    if (balance < 0) {
      return `${name} के खाते में ${balText} रुपये एडवांस जमा हैं।`;
    }
    return `${name} के खाते में ${balText} रुपये बाकी हैं।`;
  }

  if (balance === 0) {
    return `${name} has no outstanding balance.`;
  }
  if (balance < 0) {
    return `${name} has an advance balance of ${balText} rupees.`;
  }
  return `${name} has an outstanding balance of ${balText} rupees.`;
}
