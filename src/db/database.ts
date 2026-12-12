import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import type { Customer, Entry, EntryType, Lang, Profile, Summary } from '../types';
import { round2 } from '../lib/format';
import { normalizeNameKey, type CustomerCandidate } from '../lib/nlp/customer';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('voice-khata.db');
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((version?.user_version ?? 0) < 2) {
    // Version 1 held development data only, so it is dropped rather than converted.
    await db.execAsync(`
      DROP TABLE IF EXISTS entries;
      DROP TABLE IF EXISTS customers;
      DROP TABLE IF EXISTS profile;
    `);
  }
  await db.execAsync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ownerName TEXT NOT NULL, shopName TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL DEFAULT '', language TEXT NOT NULL,
      passwordHash TEXT NOT NULL, salt TEXT NOT NULL, createdAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      accountId INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL COLLATE NOCASE,
      createdAt INTEGER NOT NULL,
      UNIQUE (accountId, name)
    );
    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customerId INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('credit', 'payment')),
      transcript TEXT NOT NULL DEFAULT '',
      createdAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_aliases (
      accountId INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      customerId INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      nameKey TEXT NOT NULL,
      PRIMARY KEY (accountId, nameKey)
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    PRAGMA user_version = 2;
  `);
  return db;
}

function database() {
  dbPromise ??= open().catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

async function entryTransaction(db: SQLite.SQLiteDatabase, write: (txn: SQLite.SQLiteDatabase) => Promise<void>) {
  if (Platform.OS === 'web') {
    await db.withTransactionAsync(() => write(db));
  } else {
    await db.withExclusiveTransactionAsync(write);
  }
}

const BALANCE = `ROUND(COALESCE(SUM(CASE e.type WHEN 'credit' THEN e.amount WHEN 'payment' THEN -e.amount END), 0), 2)`;
const CUSTOMER_SELECT = `SELECT c.id, c.name, c.createdAt, ${BALANCE} AS balance,
  COUNT(e.id) AS entryCount, MAX(e.createdAt) AS lastAt
  FROM customers c LEFT JOIN entries e ON e.customerId = c.id`;
const ENTRY_SELECT = `SELECT e.*, c.name AS customerName FROM entries e JOIN customers c ON c.id = e.customerId`;

const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** The signed-in account. Every customer query is limited to it. */
let accountId = 0;

async function readSetting(key: string): Promise<string | null> {
  const db = await database();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

async function writeSetting(key: string, value: string | number): Promise<void> {
  const db = await database();
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, String(value));
}

/** Language of the screens shown before anyone is signed in. */
export async function getUiLanguage(): Promise<Lang> {
  return (await readSetting('language')) === 'hi' ? 'hi' : 'en';
}

export const setUiLanguage = (language: Lang) => writeSetting('language', language);

export async function getSessionAccount(): Promise<Profile | null> {
  const id = Number(await readSetting('session'));
  const db = await database();
  const account = id ? await db.getFirstAsync<Profile>('SELECT * FROM accounts WHERE id = ?', id) : null;
  accountId = account?.id ?? 0;
  return account;
}

export async function findAccountByPhone(phone: string): Promise<Profile | null> {
  const db = await database();
  return db.getFirstAsync<Profile>('SELECT * FROM accounts WHERE phone = ?', phone);
}

export async function startSession(account: Profile): Promise<void> {
  accountId = account.id;
  await writeSetting('session', account.id);
  await setUiLanguage(account.language);
}

export async function endSession(): Promise<void> {
  const db = await database();
  await db.runAsync("DELETE FROM settings WHERE key = 'session'");
  accountId = 0;
}

/** Fails if the mobile number already has an account (UNIQUE). Signs the new account in. */
export async function createAccount(p: Omit<Profile, 'id' | 'createdAt'>): Promise<Profile> {
  const db = await database();
  await db.runAsync(
    `INSERT INTO accounts (ownerName, shopName, phone, city, language, passwordHash, salt, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    p.ownerName, p.shopName, p.phone, p.city, p.language, p.passwordHash, p.salt, Date.now(),
  );
  const account = (await findAccountByPhone(p.phone))!;
  await startSession(account);
  return account;
}

const MAX_ATTEMPTS = 5;
const LOCK_MS = 30_000;

/** When sign-in may be tried again; 0 if it is not locked. Survives an app restart. */
export async function getLockedUntil(): Promise<number> {
  const until = Number(await readSetting('lockedUntil'));
  return until > Date.now() ? until : 0;
}

/** Counts a wrong password and returns the lock time if this one triggered a lock. */
export async function recordFailedSignIn(): Promise<number> {
  const attempts = Number(await readSetting('failedAttempts')) + 1;
  if (attempts < MAX_ATTEMPTS) {
    await writeSetting('failedAttempts', attempts);
    return 0;
  }
  const until = Date.now() + LOCK_MS;
  await writeSetting('failedAttempts', 0);
  await writeSetting('lockedUntil', until);
  return until;
}

export const clearFailedSignIns = () => writeSetting('failedAttempts', 0);

export async function setLanguage(language: Lang): Promise<void> {
  const db = await database();
  await db.runAsync('UPDATE accounts SET language = ? WHERE id = ?', language, accountId);
  await setUiLanguage(language);
}

export async function resetEverything(): Promise<void> {
  const db = await database();
  await db.execAsync('DELETE FROM customer_aliases; DELETE FROM entries; DELETE FROM customers; DELETE FROM accounts; DELETE FROM settings;');
  accountId = 0;
}

export async function listCustomers(): Promise<Customer[]> {
  const db = await database();
  return db.getAllAsync<Customer>(`${CUSTOMER_SELECT} WHERE c.accountId = ? GROUP BY c.id ORDER BY balance DESC, lastAt DESC`, accountId);
}

export async function listVoiceCustomers(): Promise<CustomerCandidate[]> {
  const owner = accountId;
  const db = await database();
  const rows = await db.getAllAsync<{ id: number; name: string; alias: string | null }>(
    `SELECT c.id, c.name, a.name AS alias FROM customers c
     LEFT JOIN customer_aliases a ON a.customerId = c.id AND a.accountId = c.accountId
     WHERE c.accountId = ? ORDER BY c.name, a.name`,
    owner,
  );
  const customers = new Map<number, CustomerCandidate>();
  for (const row of rows) {
    const customer = customers.get(row.id) ?? { id: row.id, name: row.name, aliases: [] };
    if (row.alias) customer.aliases?.push(row.alias);
    customers.set(row.id, customer);
  }
  return [...customers.values()];
}

export async function listCustomerAliases(id: number): Promise<string[]> {
  const db = await database();
  const aliases = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM customer_aliases WHERE customerId = ? AND accountId = ? ORDER BY name',
    id, accountId,
  );
  return aliases.map((alias) => alias.name);
}

export async function addCustomerAlias(id: number, name: string): Promise<boolean> {
  const owner = accountId;
  const clean = cleanName(name);
  const key = normalizeNameKey(clean);
  if (!key) return false;
  const customers = await listVoiceCustomers();
  if (customers.some((customer) => normalizeNameKey(customer.name) === key)) return false;
  const db = await database();
  const result = await db.runAsync(
    `INSERT INTO customer_aliases (accountId, customerId, name, nameKey)
     SELECT accountId, id, ?, ? FROM customers WHERE id = ? AND accountId = ?
     ON CONFLICT (accountId, nameKey) DO NOTHING`,
    clean, key, id, owner,
  );
  return result.changes === 1;
}

export async function removeCustomerAlias(id: number, name: string): Promise<void> {
  const db = await database();
  await db.runAsync(
    'DELETE FROM customer_aliases WHERE customerId = ? AND accountId = ? AND nameKey = ?',
    id, accountId, normalizeNameKey(name),
  );
}

export async function getCustomer(id: number): Promise<Customer | null> {
  const db = await database();
  return db.getFirstAsync<Customer>(`${CUSTOMER_SELECT} WHERE c.id = ? AND c.accountId = ? GROUP BY c.id`, id, accountId);
}

export async function findCustomerByName(name: string): Promise<Customer | null> {
  const db = await database();
  return db.getFirstAsync<Customer>(
    `${CUSTOMER_SELECT} WHERE c.name = ? COLLATE NOCASE AND c.accountId = ? GROUP BY c.id`,
    cleanName(name), accountId,
  );
}

async function findOrCreate(db: SQLite.SQLiteDatabase, name: string, createdAt: number, owner: number): Promise<number> {
  const clean = cleanName(name);
  const found = await db.getFirstAsync<{ id: number }>('SELECT id FROM customers WHERE name = ? COLLATE NOCASE AND accountId = ?', clean, owner);
  if (found) return found.id;
  const result = await db.runAsync('INSERT INTO customers (accountId, name, createdAt) VALUES (?, ?, ?)', owner, clean, createdAt);
  return result.lastInsertRowId;
}

export interface EntryInput {
  name: string;
  amount: number;
  type: EntryType;
  transcript?: string;
  createdAt?: number;
  customerId?: number;
}

export async function addEntry(input: EntryInput): Promise<{ customerId: number; name: string; balance: number }> {
  const owner = accountId;
  const db = await database();
  let saved: { customerId: number; name: string; balance: number } | undefined;
  await entryTransaction(db, async (txn) => {
    const createdAt = input.createdAt ?? Date.now();
    const customerId = input.customerId ?? await findOrCreate(txn, input.name, createdAt, owner);
    const exists = await txn.getFirstAsync<{ id: number }>(
      'SELECT id FROM customers WHERE id = ? AND accountId = ?', customerId, owner,
    );
    if (!exists) throw new Error('Customer unavailable');
    await txn.runAsync(
      'INSERT INTO entries (customerId, amount, type, transcript, createdAt) VALUES (?, ?, ?, ?, ?)',
      customerId, round2(input.amount), input.type, input.transcript ?? '', createdAt,
    );
    const customer = await txn.getFirstAsync<Customer>(
      `${CUSTOMER_SELECT} WHERE c.id = ? AND c.accountId = ? GROUP BY c.id`, customerId, owner,
    );
    if (!customer) throw new Error('Customer unavailable');
    saved = { customerId, name: customer.name, balance: customer.balance };
  });
  return saved!;
}

export async function getEntry(id: number): Promise<Entry | null> {
  const db = await database();
  return db.getFirstAsync<Entry>(`${ENTRY_SELECT} WHERE e.id = ? AND c.accountId = ?`, id, accountId);
}

export async function listEntries(customerId: number): Promise<Entry[]> {
  const db = await database();
  return db.getAllAsync<Entry>(`${ENTRY_SELECT} WHERE e.customerId = ? AND c.accountId = ? ORDER BY e.createdAt DESC, e.id DESC`, customerId, accountId);
}

export async function updateEntry(id: number, input: EntryInput): Promise<void> {
  const owner = accountId;
  const db = await database();
  await entryTransaction(db, async (txn) => {
    const existing = await txn.getFirstAsync<Entry>(`${ENTRY_SELECT} WHERE e.id = ? AND c.accountId = ?`, id, owner);
    if (!existing) throw new Error('Entry unavailable');
    const customerId = await findOrCreate(txn, input.name, Date.now(), owner);
    await txn.runAsync(
      'UPDATE entries SET customerId = ?, amount = ?, type = ? WHERE id = ?',
      customerId, round2(input.amount), input.type, id,
    );
  });
}

export async function deleteEntry(id: number): Promise<void> {
  const db = await database();
  await db.runAsync('DELETE FROM entries WHERE id = ? AND customerId IN (SELECT id FROM customers WHERE accountId = ?)', id, accountId);
}

export async function deleteCustomer(id: number): Promise<void> {
  const db = await database();
  await db.runAsync('DELETE FROM customers WHERE id = ? AND accountId = ?', id, accountId);
}

export async function getSummary(): Promise<Summary> {
  const customers = await listCustomers();
  const db = await database();
  const midnight = new Date().setHours(0, 0, 0, 0);
  const today = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM entries e JOIN customers c ON c.id = e.customerId WHERE e.createdAt >= ? AND c.accountId = ?', midnight, accountId);
  return {
    toCollect: round2(customers.reduce((sum, c) => sum + Math.max(c.balance, 0), 0)),
    customerCount: customers.length,
    entriesToday: today?.n ?? 0,
  };
}

/** [name, [daysAgo, amount, type][]] */
const SAMPLE: [string, [number, number, EntryType][]][] = [
  ['Ramesh', [[6, 500, 'credit'], [4, 200, 'payment'], [1, 150, 'credit']]],
  ['Sita', [[5, 320, 'credit'], [2, 320, 'payment']]],
  ['Mohan', [[8, 1200, 'credit'], [3, 400, 'payment'], [0, 250, 'credit']]],
  ['Anita Devi', [[7, 760, 'credit'], [1, 100, 'payment']]],
  ['Kiran', [[4, 90, 'credit'], [2, 200, 'payment']]],
];

/** Adds only the sample customers that do not exist yet, so pressing it twice changes nothing. */
export async function seedSampleData(): Promise<number> {
  let added = 0;
  const day = 24 * 60 * 60 * 1000;
  for (const [name, rows] of SAMPLE) {
    if (await findCustomerByName(name)) continue;
    added++;
    for (const [daysAgo, amount, type] of rows) {
      await addEntry({ name, amount, type, createdAt: Date.now() - daysAgo * day });
    }
  }
  return added;
}
