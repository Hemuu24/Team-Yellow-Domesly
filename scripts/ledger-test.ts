/// <reference types="node" />
import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import Module from 'node:module';
import { matchCustomer } from '../src/lib/nlp/customer';
import { parseEntry } from '../src/lib/parser';

// Use real SQLite in memory and adapt only Expo's asynchronous native transport.
const sqlite = new DatabaseSync(':memory:');
const connection = {
  execAsync: async (sql: string) => sqlite.exec(sql),
  getFirstAsync: async (sql: string, ...params: SQLInputValue[]) => sqlite.prepare(sql).get(...params) ?? null,
  getAllAsync: async (sql: string, ...params: SQLInputValue[]) => sqlite.prepare(sql).all(...params),
  runAsync: async (sql: string, ...params: SQLInputValue[]) => {
    const result = sqlite.prepare(sql).run(...params);
    return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
  },
};
const database = {
  ...connection,
  withExclusiveTransactionAsync: async (work: (txn: typeof connection) => Promise<void>) => {
    sqlite.exec('BEGIN');
    try {
      await work(connection);
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  },
};

const loader = Module as typeof Module & { _load: (request: string, ...args: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = (request, ...args) => {
  if (request === 'expo-sqlite') return { openDatabaseAsync: async () => database };
  if (request === 'react-native') return { Platform: { OS: 'android' } };
  return originalLoad.call(Module, request, ...args);
};

async function main() {
  const db = await import('../src/db/database');
  loader._load = originalLoad;
  const profile = { ownerName: 'Test', shopName: 'Demo', city: '', language: 'en', passwordHash: 'fixture', salt: 'fixture' } as const;

  // A version-2 ledger predates the alias table. Preserve its records on open.
  sqlite.exec(`
    PRAGMA user_version = 2;
    CREATE TABLE accounts (id INTEGER PRIMARY KEY, ownerName TEXT, shopName TEXT, phone TEXT UNIQUE,
      city TEXT, language TEXT, passwordHash TEXT, salt TEXT, createdAt INTEGER);
    CREATE TABLE customers (id INTEGER PRIMARY KEY, accountId INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
      name TEXT COLLATE NOCASE, createdAt INTEGER, UNIQUE(accountId, name));
    CREATE TABLE entries (id INTEGER PRIMARY KEY, customerId INTEGER REFERENCES customers(id) ON DELETE CASCADE,
      amount REAL, type TEXT, transcript TEXT, createdAt INTEGER);
    INSERT INTO accounts VALUES (1, 'Test', 'Demo', '6000000001', '', 'en', 'fixture', 'fixture', 0);
    INSERT INTO customers VALUES (1, 1, 'Existing Customer', 0);
    INSERT INTO entries VALUES (1, 1, 12.34, 'credit', '', 0);
  `);
  const originalOwner = await db.findAccountByPhone('6000000001');
  assert.ok(originalOwner);
  await db.startSession(originalOwner);
  assert.equal((await db.getCustomer(1))?.balance, 12.34);

  const credit = parseEntry('Ramesh, 500 rupees, credit');
  assert.ok(credit.name && credit.amount && credit.type);
  const { customerId, balance } = await db.addEntry({
    name: credit.name, amount: credit.amount, type: credit.type, transcript: 'Ramesh, 500 rupees, credit',
  });
  assert.equal(balance, 500);
  assert.equal(await db.addCustomerAlias(customerId, 'रमेश'), true);
  assert.equal(await db.addCustomerAlias(1, 'रमेश'), false);

  const payment = parseEntry('रमेश ने दो सौ रुपये जमा किए।', 'hi');
  assert.ok(payment.name && payment.amount && payment.type);
  const customer = matchCustomer(payment.name, await db.listVoiceCustomers()).matched;
  assert.ok(customer);
  assert.equal(customer.id, customerId);
  assert.equal((await db.addEntry({
    customerId: customer.id, name: payment.name, amount: payment.amount, type: payment.type,
  })).balance, 300);

  const creditRow = (await db.listEntries(customerId)).find((entry) => entry.type === 'credit');
  const paymentRow = (await db.listEntries(customerId)).find((entry) => entry.type === 'payment');
  assert.ok(creditRow && paymentRow);
  await db.updateEntry(creditRow.id, { name: 'Ramesh', amount: 600, type: 'credit' });
  assert.equal((await db.getCustomer(customerId))?.balance, 400);
  await db.deleteEntry(paymentRow.id);
  assert.equal((await db.getCustomer(customerId))?.balance, 600);
  const enquiry = parseEntry('रमेश का कितना उधार बाकी है?', 'hi');
  assert.equal(enquiry.intent, 'balance');
  assert.equal(enquiry.type, null);
  assert.equal(enquiry.amount, null);
  const account = matchCustomer(enquiry.name ?? '', await db.listVoiceCustomers()).matched;
  assert.ok(account);
  assert.equal(account.id, customerId);
  assert.equal((await db.getCustomer(account.id))?.balance, 600);
  assert.equal((await db.listEntries(customerId)).length, 1);
  assert.equal((await db.getSummary()).toCollect, 612.34);

  sqlite.exec("CREATE TRIGGER reject_test_entry BEFORE INSERT ON entries WHEN NEW.amount = 123 BEGIN SELECT RAISE(ABORT, 'fixture failure'); END;");
  await assert.rejects(db.addEntry({ name: 'Rollback', amount: 123, type: 'credit' }), /fixture failure/);
  assert.equal(await db.findCustomerByName('Rollback'), null);

  await db.createAccount({ ...profile, phone: '6000000002' });
  assert.equal((await db.listVoiceCustomers()).length, 0);
  assert.equal(await db.getCustomer(customerId), null);
  assert.equal(await db.getEntry(creditRow.id), null);
  await assert.rejects(db.addEntry({ customerId, name: 'Ramesh', amount: 1, type: 'payment' }));
  await db.deleteEntry(creditRow.id);
  await db.startSession(originalOwner);
  assert.equal((await db.getCustomer(customerId))?.balance, 600);
  await db.removeCustomerAlias(customerId, 'रमेश');
  assert.equal(matchCustomer('रमेश', await db.listVoiceCustomers()).status, 'none');
  console.log('SQLite integration passed: migration preservation, credit/payment/edit/delete, read-only enquiry, rollback, aliases and account isolation');
}

main().finally(() => {
  loader._load = originalLoad;
  sqlite.close();
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
