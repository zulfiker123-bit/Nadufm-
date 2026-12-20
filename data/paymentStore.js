import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bnToEnNumber } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.join(__dirname, 'payment-store.json');

export const VALID_PROVIDERS = ['bkash', 'nagad'];
export const VALID_ACCOUNT_TYPES = ['Merchant', 'Personal', 'Agent'];
export const VALID_STATUSES = ['initiated', 'pending_verification', 'paid', 'failed', 'cancelled', 'rejected'];

export const DEFAULT_PAYMENT_SETTINGS = {
  bkashEnabled: true,
  bkashNumber: '',
  bkashAccountType: 'Merchant',
  bkashInstructions: 'বিকাশ অ্যাপের Payment অথবা Send Money অপশন ব্যবহার করে নির্ধারিত নম্বরে টাকা পাঠান এবং নিচে Transaction ID (TrxID) লিখুন।',
  nagadEnabled: true,
  nagadNumber: '',
  nagadAccountType: 'Merchant',
  nagadInstructions: 'নগদ অ্যাপের Merchant Pay অথবা Send Money অপশন ব্যবহার করে নির্ধারিত নম্বরে টাকা পাঠান এবং নিচে Transaction ID (TrxID) লিখুন।',
};

export function normalizeBdMobile(raw) {
  let digits = bnToEnNumber(String(raw || '')).replace(/\D+/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    digits = '0' + digits.slice(3);
  } else if (digits.startsWith('1') && digits.length === 10) {
    digits = '0' + digits;
  }
  return digits;
}

export function isValidBdMobile(raw) {
  const normalized = normalizeBdMobile(raw);
  return /^01[3-9]\d{8}$/.test(normalized);
}

export function normalizeTrxId(raw) {
  return bnToEnNumber(String(raw || '')).trim().toUpperCase();
}

export function isValidTrxId(raw) {
  const val = normalizeTrxId(raw);
  return /^[A-Z0-9_-]{5,40}$/.test(val);
}

export function parsePaymentAmount(raw) {
  const cleaned = bnToEnNumber(String(raw ?? '')).replace(/[^0-9.]/g, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num);
}

export function sanitizeTextField(raw, maxLen = 140) {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    bkashEnabled: src.bkashEnabled !== false,
    bkashNumber: normalizeBdMobile(src.bkashNumber || ''),
    bkashAccountType: VALID_ACCOUNT_TYPES.includes(src.bkashAccountType) ? src.bkashAccountType : 'Merchant',
    bkashInstructions: sanitizeTextField(src.bkashInstructions, 320) || DEFAULT_PAYMENT_SETTINGS.bkashInstructions,
    nagadEnabled: src.nagadEnabled !== false,
    nagadNumber: normalizeBdMobile(src.nagadNumber || ''),
    nagadAccountType: VALID_ACCOUNT_TYPES.includes(src.nagadAccountType) ? src.nagadAccountType : 'Merchant',
    nagadInstructions: sanitizeTextField(src.nagadInstructions, 320) || DEFAULT_PAYMENT_SETTINGS.nagadInstructions,
  };
}

function normalizeTransaction(tx) {
  if (!tx || typeof tx !== 'object') return null;
  const provider = VALID_PROVIDERS.includes(tx.provider) ? tx.provider : 'bkash';
  const status = VALID_STATUSES.includes(tx.status) ? tx.status : 'initiated';
  return {
    id: String(tx.id || `pay_${Date.now()}`),
    invoiceNo: sanitizeTextField(tx.invoiceNo, 48),
    receiptToken: String(tx.receiptToken || crypto.randomBytes(16).toString('hex')),
    provider,
    mode: tx.mode === 'gateway_api' ? 'gateway_api' : 'manual_trx',
    status,
    amount: Math.max(0, Number(tx.amount) || 0),
    currency: 'BDT',
    className: sanitizeTextField(tx.className, 80),
    academicYear: sanitizeTextField(tx.academicYear, 30),
    studentName: sanitizeTextField(tx.studentName, 120),
    roll: sanitizeTextField(tx.roll, 30),
    mobile: normalizeBdMobile(tx.mobile || ''),
    feeCategory: sanitizeTextField(tx.feeCategory, 100),
    note: sanitizeTextField(tx.note, 200),
    trxId: normalizeTrxId(tx.trxId || ''),
    senderMobile: normalizeBdMobile(tx.senderMobile || ''),
    providerPaymentId: sanitizeTextField(tx.providerPaymentId || '', 120),
    providerReference: sanitizeTextField(tx.providerReference || '', 120),
    adminNote: sanitizeTextField(tx.adminNote || '', 200),
    createdAt: String(tx.createdAt || new Date().toISOString()),
    updatedAt: String(tx.updatedAt || tx.createdAt || new Date().toISOString()),
    paidAt: tx.paidAt ? String(tx.paidAt) : '',
  };
}

export function loadPaymentStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = {
        settings: { ...DEFAULT_PAYMENT_SETTINGS },
        transactions: [],
      };
      savePaymentStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      settings: normalizeSettings(parsed?.settings),
      transactions: Array.isArray(parsed?.transactions)
        ? parsed.transactions.map(normalizeTransaction).filter(Boolean)
        : [],
    };
  } catch (err) {
    console.warn('Could not read payment store:', err?.message || err);
    return {
      settings: { ...DEFAULT_PAYMENT_SETTINGS },
      transactions: [],
    };
  }
}

export function savePaymentStore(store) {
  const safe = {
    settings: normalizeSettings(store?.settings),
    transactions: Array.isArray(store?.transactions)
      ? store.transactions.map(normalizeTransaction).filter(Boolean)
      : [],
  };
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(safe, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function generateInvoiceNo() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rnd = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `NADU-${ymd}-${rnd}`;
}

export function safeTokenCompare(expected, provided) {
  const a = String(expected || '');
  const b = String(provided || '');
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

export function createPaymentTransaction(payload) {
  const store = loadPaymentStore();
  const now = new Date().toISOString();
  const tx = normalizeTransaction({
    id: `pay_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    invoiceNo: generateInvoiceNo(),
    receiptToken: crypto.randomBytes(16).toString('hex'),
    ...payload,
    createdAt: now,
    updatedAt: now,
  });
  store.transactions = [tx, ...store.transactions];
  savePaymentStore(store);
  return tx;
}

export function findTransactionByInvoice(invoiceNo) {
  const key = sanitizeTextField(invoiceNo, 48).toUpperCase();
  if (!key) return null;
  const store = loadPaymentStore();
  return store.transactions.find((tx) => tx.invoiceNo.toUpperCase() === key) || null;
}

export function findTransactionByProviderPaymentId(provider, providerPaymentId) {
  const pid = sanitizeTextField(providerPaymentId, 120);
  if (!pid) return null;
  const store = loadPaymentStore();
  return store.transactions.find((tx) => tx.provider === provider && tx.providerPaymentId === pid) || null;
}

export function updatePaymentTransaction(id, updater) {
  const store = loadPaymentStore();
  const idx = store.transactions.findIndex((tx) => tx.id === String(id));
  if (idx === -1) return null;
  const current = store.transactions[idx];
  const patch = typeof updater === 'function' ? updater(current) : updater;
  const updated = normalizeTransaction({
    ...current,
    ...patch,
    id: current.id,
    invoiceNo: current.invoiceNo,
    receiptToken: current.receiptToken,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  });
  store.transactions[idx] = updated;
  savePaymentStore(store);
  return updated;
}

export function isDuplicateActiveTrxId(trxId, excludeTxId = '') {
  const normalized = normalizeTrxId(trxId);
  if (!normalized) return false;
  const store = loadPaymentStore();
  return store.transactions.some(
    (tx) =>
      tx.id !== String(excludeTxId) &&
      tx.trxId === normalized &&
      (tx.status === 'paid' || tx.status === 'pending_verification')
  );
}

export function computePaymentSummary(transactions) {
  const list = Array.isArray(transactions) ? transactions : [];
  let totalPaidAmount = 0;
  let bkashPaidAmount = 0;
  let nagadPaidAmount = 0;
  let paidCount = 0;
  let pendingCount = 0;

  for (const tx of list) {
    if (tx.status === 'paid') {
      totalPaidAmount += tx.amount || 0;
      paidCount += 1;
      if (tx.provider === 'bkash') bkashPaidAmount += tx.amount || 0;
      if (tx.provider === 'nagad') nagadPaidAmount += tx.amount || 0;
    } else if (tx.status === 'pending_verification') {
      pendingCount += 1;
    }
  }
  return {
    totalPaidAmount,
    bkashPaidAmount,
    nagadPaidAmount,
    paidCount,
    pendingCount,
    totalCount: list.length,
  };
}
