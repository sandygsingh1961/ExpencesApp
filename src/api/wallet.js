import { recordsApi } from './records.js';

// The wallet is a ledger kept as ordinary records under one key. Every purchase that was paid with Cash, UPI,
// NetBanking or Cheque gets a "debit" line (which account, how much, where it was spent); money the user adds is a "credit".
//   { kind: 'debit' | 'credit', account: 'bank' | 'cash', amount, note, source?, refId? }   refId = the purchase's record id
const LEDGER_KEY = 'wallet:ledger';

export const ACCOUNTS = { bank: 'Account', cash: 'Cash' };
const BANK_MODES = ['UPI', 'NetBanking', 'Cheque']; // Credit Card is borrowed money, so it is not taken from a balance
const round = (n) => Math.round(n * 100) / 100;

// Which balance does this purchase come out of? null = none (pending bill, credit card, no payment mode).
export function accountFor(values) {
  if (values.payment && values.payment !== 'Paid') return null;
  if (values.mode === 'Cash') return 'cash';
  if (BANK_MODES.includes(values.mode)) return 'bank';
  return null;
}

// Money spent only: forms for money coming in (`income: true`, e.g. crop sales, insurance claims) never debit a balance.
export const tracksWallet = (config) => !config.income && ['mode', 'amount'].every((k) => config.fields.some((f) => f.key === k));

const list = () => recordsApi.list(LEDGER_KEY);

// Create, update or remove the ledger line that belongs to one purchase (called after it is saved or edited).
const inFlight = new Map(); // refId -> the sync that is running for that purchase
export function syncExpense(args) {
  const id = String(args.refId);
  const run = (inFlight.get(id) || Promise.resolve()).catch(() => {}).then(() => syncOne(args));
  inFlight.set(id, run);
  return run.finally(() => inFlight.get(id) === run && inFlight.delete(id));
}

async function syncOne({ refId, values, source, note }) {
  const entries = await list();
  const existing = entries.find((e) => e.kind === 'debit' && String(e.refId) === String(refId));
  const account = accountFor(values);
  const amount = Number(values.amount);
  if (!account || !(amount > 0)) {
    if (existing) await recordsApi.remove(existing.id);
    return;
  }
  const data = { kind: 'debit', account, amount, source, note, refId: String(refId), ...(account === 'bank' && { mode: values.mode }) }; // Account entries show how they were paid
  if (existing) await recordsApi.update(existing.id, data);
  else await recordsApi.create(LEDGER_KEY, data);
}

// The purchase was deleted: give the money back.
export async function removeExpense(refId) {
  const entries = await list();
  await Promise.all(entries.filter((e) => e.kind === 'debit' && String(e.refId) === String(refId)).map((e) => recordsApi.remove(e.id)));
}

// Oldest first, then each line gets the balance of its account before and after it.
export function buildLedger(entries) {
  const balance = { bank: 0, cash: 0 };
  const rows = [...entries]
    .sort((a, b) => new Date(a.date) - new Date(b.date) || String(a.id).localeCompare(String(b.id)))
    .map((e) => {
      const before = balance[e.account] ?? 0;
      const change = e.kind === 'credit' ? Number(e.amount) : -Number(e.amount);
      const after = round(before + change);
      balance[e.account] = after;
      return { ...e, before, change, after };
    });
  return { rows: rows.reverse(), balance }; // newest first for display
}
