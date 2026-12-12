export type Lang = 'en' | 'hi';
export type EntryType = 'credit' | 'payment';

export interface Profile {
  id: number;
  ownerName: string;
  shopName: string;
  phone: string;
  city: string;
  language: Lang;
  passwordHash: string;
  salt: string;
  createdAt: number;
}

export interface Customer {
  id: number;
  name: string;
  createdAt: number;
  balance: number;
  entryCount: number;
  lastAt: number | null;
}

export interface Entry {
  id: number;
  customerId: number;
  customerName: string;
  amount: number;
  type: EntryType;
  transcript: string;
  createdAt: number;
}

export interface Summary {
  toCollect: number;
  customerCount: number;
  entriesToday: number;
}
