import crypto from 'node:crypto';

const DEFAULT_BKASH_SANDBOX_BASE = 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
const DEFAULT_NAGAD_SANDBOX_BASE = 'https://sandbox.mynagad.com:10080/remote-payment-gateway-1.0/api/dfs';

function validateGatewayUrl(rawUrl, allowedHosts) {
  const parsed = new URL(String(rawUrl || '').trim());
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('অবৈধ গেটওয়ে প্রোটোকল।');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('169.254.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.')
  ) {
    throw new Error('অননুমোদিত গেটওয়ে হোস্ট।');
  }
  const ok = allowedHosts.some((suffix) => host === suffix || host.endsWith('.' + suffix));
  if (!ok) {
    throw new Error('অস্বীকৃত গেটওয়ে ডোমেইন।');
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function getBkashEnvConfig() {
  const appKey = String(process.env.BKASH_APP_KEY || '').trim();
  const appSecret = String(process.env.BKASH_APP_SECRET || '').trim();
  const username = String(process.env.BKASH_USERNAME || '').trim();
  const password = String(process.env.BKASH_PASSWORD || '').trim();
  const rawBase = String(process.env.BKASH_BASE_URL || DEFAULT_BKASH_SANDBOX_BASE).trim();
  const configured = Boolean(appKey && appSecret && username && password);
  let baseUrl = DEFAULT_BKASH_SANDBOX_BASE;
  if (configured) {
    baseUrl = validateGatewayUrl(rawBase, ['bka.sh', 'bkash.com']);
  }
  return {
    configured,
    isSandbox: baseUrl.includes('sandbox'),
    baseUrl,
    appKey,
    appSecret,
    username,
    password,
  };
}

export function getNagadEnvConfig() {
  const merchantId = String(process.env.NAGAD_MERCHANT_ID || '').trim();
  const merchantNumber = String(process.env.NAGAD_MERCHANT_NUMBER || '').trim();
  const merchantPrivateKey = String(process.env.NAGAD_MERCHANT_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  const pgPublicKey = String(process.env.NAGAD_PG_PUBLIC_KEY || '').replace(/\\n/g, '\n').trim();
  const rawBase = String(process.env.NAGAD_BASE_URL || DEFAULT_NAGAD_SANDBOX_BASE).trim();
  const configured = Boolean(merchantId && merchantPrivateKey && pgPublicKey);
  let baseUrl = DEFAULT_NAGAD_SANDBOX_BASE;
  if (configured) {
    baseUrl = validateGatewayUrl(rawBase, ['mynagad.com', 'nagad.com.bd']);
  }
  return {
    configured,
    isSandbox: baseUrl.includes('sandbox'),
    baseUrl,
    merchantId,
    merchantNumber,
    merchantPrivateKey,
    pgPublicKey,
  };
}

export function getGatewayCapabilities() {
  const bkash = getBkashEnvConfig();
  const nagad = getNagadEnvConfig();
  return {
    bkashApiReady: bkash.configured,
    bkashSandbox: bkash.isSandbox,
    nagadApiReady: nagad.configured,
    nagadSandbox: nagad.isSandbox,
  };
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let json = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { raw: text };
    }
    return { ok: res.ok, status: res.status, data: json };
  } finally {
    clearTimeout(timer);
  }
}

// ==========================================
// bKash Tokenized Checkout API Integration
// ==========================================
let bkashTokenCache = { idToken: '', expiresAt: 0 };

async function grantBkashToken(cfg) {
  if (bkashTokenCache.idToken && Date.now() < bkashTokenCache.expiresAt) {
    return bkashTokenCache.idToken;
  }
  const { ok, data } = await fetchJsonWithTimeout(`${cfg.baseUrl}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: cfg.username,
      password: cfg.password,
    },
    body: JSON.stringify({
      app_key: cfg.appKey,
      app_secret: cfg.appSecret,
    }),
  });
  if (!ok || !data?.id_token) {
    throw new Error(data?.statusMessage || 'বিকাশ টোকেন সংগ্রহ করা যায়নি।');
  }
  const ttlSec = Math.max(60, Number(data.expires_in) || 3300);
  bkashTokenCache = {
    idToken: data.id_token,
    expiresAt: Date.now() + (ttlSec - 60) * 1000,
  };
  return data.id_token;
}

export async function createBkashCheckout({ invoiceNo, amount, payerMobile, callbackUrl }) {
  const cfg = getBkashEnvConfig();
  if (!cfg.configured) {
    throw new Error('বিকাশ গেটওয়ে API সেট করা নেই।');
  }
  const idToken = await grantBkashToken(cfg);
  const { ok, data } = await fetchJsonWithTimeout(`${cfg.baseUrl}/tokenized/checkout/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      authorization: idToken,
      'x-app-key': cfg.appKey,
    },
    body: JSON.stringify({
      mode: '0011',
      payerReference: payerMobile || invoiceNo,
      callbackURL: callbackUrl,
      amount: String(amount),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: invoiceNo,
    }),
  });

  if (!ok || data?.statusCode !== '0000' || !data?.bkashURL || !data?.paymentID) {
    throw new Error(data?.statusMessage || 'বিকাশ পেমেন্ট সেশন তৈরি করা যায়নি।');
  }

  return {
    paymentId: String(data.paymentID),
    redirectUrl: String(data.bkashURL),
  };
}

export async function executeAndVerifyBkashPayment(paymentId) {
  const cfg = getBkashEnvConfig();
  if (!cfg.configured) {
    throw new Error('বিকাশ গেটওয়ে API সেট করা নেই।');
  }
  const idToken = await grantBkashToken(cfg);
  const execRes = await fetchJsonWithTimeout(`${cfg.baseUrl}/tokenized/checkout/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      authorization: idToken,
      'x-app-key': cfg.appKey,
    },
    body: JSON.stringify({ paymentID: String(paymentId) }),
  });

  let payload = execRes.data;
  if (!execRes.ok || !payload?.transactionStatus) {
    const queryRes = await fetchJsonWithTimeout(`${cfg.baseUrl}/tokenized/checkout/payment/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        authorization: idToken,
        'x-app-key': cfg.appKey,
      },
      body: JSON.stringify({ paymentID: String(paymentId) }),
    });
    payload = queryRes.data;
  }

  const completed =
    payload?.statusCode === '0000' &&
    String(payload?.transactionStatus || '').toLowerCase() === 'completed' &&
    Boolean(payload?.trxID);

  return {
    paid: completed,
    trxId: String(payload?.trxID || ''),
    amount: Number(payload?.amount || 0),
    currency: String(payload?.currency || 'BDT'),
    invoiceNo: String(payload?.merchantInvoiceNumber || ''),
    payerReference: String(payload?.customerMsisdn || payload?.payerReference || ''),
    statusMessage: String(payload?.statusMessage || ''),
  };
}

// ==========================================
// Nagad Merchant Checkout API Integration
// ==========================================
function formatPemKey(rawKey, type) {
  if (rawKey.includes('-----BEGIN')) return rawKey;
  const wrapped = rawKey.replace(/\s+/g, '').match(/.{1,64}/g)?.join('\n') || rawKey;
  if (type === 'PRIVATE') {
    return `-----BEGIN RSA PRIVATE KEY-----\n${wrapped}\n-----END RSA PRIVATE KEY-----`;
  }
  return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;
}

function nagadEncryptWithPublicKey(dataObj, pgPublicKey) {
  const pem = formatPemKey(pgPublicKey, 'PUBLIC');
  const buf = Buffer.from(JSON.stringify(dataObj), 'utf8');
  return crypto
    .publicEncrypt({ key: pem, padding: crypto.constants.RSA_PKCS1_PADDING }, buf)
    .toString('base64');
}

function nagadDecryptWithPrivateKey(base64Cipher, merchantPrivateKey) {
  const pem = formatPemKey(merchantPrivateKey, 'PRIVATE');
  const buf = Buffer.from(base64Cipher, 'base64');
  const plain = crypto.privateDecrypt({ key: pem, padding: crypto.constants.RSA_PKCS1_PADDING }, buf);
  return JSON.parse(plain.toString('utf8'));
}

function nagadSignWithPrivateKey(dataObj, merchantPrivateKey) {
  const pem = formatPemKey(merchantPrivateKey, 'PRIVATE');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(JSON.stringify(dataObj));
  signer.end();
  return signer.sign(pem, 'base64');
}

function getDhakaTimestamp() {
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mi = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}${hh}${mi}${ss}`;
}

export async function createNagadCheckout({ invoiceNo, amount, clientIp, callbackUrl }) {
  const cfg = getNagadEnvConfig();
  if (!cfg.configured) {
    throw new Error('নগদ গেটওয়ে API সেট করা নেই।');
  }
  const orderId = invoiceNo.replace(/[^A-Za-z0-9]/g, '').slice(0, 20);
  const dateTime = getDhakaTimestamp();
  const sensitiveInit = {
    merchantId: cfg.merchantId,
    datetime: dateTime,
    orderId,
    challenge: crypto.randomBytes(16).toString('hex'),
  };

  const initHeaders = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-KM-Api-Version': 'v-0.2.0',
    'X-KM-IP-V4': clientIp || '127.0.0.1',
    'X-KM-Client-Type': 'PC_WEB',
  };

  const initRes = await fetchJsonWithTimeout(
    `${cfg.baseUrl}/check-out/initialize/${encodeURIComponent(cfg.merchantId)}/${encodeURIComponent(orderId)}`,
    {
      method: 'POST',
      headers: initHeaders,
      body: JSON.stringify({
        dateTime,
        sensitiveData: nagadEncryptWithPublicKey(sensitiveInit, cfg.pgPublicKey),
        signature: nagadSignWithPrivateKey(sensitiveInit, cfg.merchantPrivateKey),
      }),
    }
  );

  if (!initRes.ok || !initRes.data?.sensitiveData) {
    throw new Error(initRes.data?.message || 'নগদ পেমেন্ট ইনিশিয়ালাইজ করা যায়নি।');
  }

  const decryptedInit = nagadDecryptWithPrivateKey(initRes.data.sensitiveData, cfg.merchantPrivateKey);
  const paymentReferenceId = String(decryptedInit.paymentReferenceId || '');
  const challenge = String(decryptedInit.challenge || '');
  if (!paymentReferenceId || !challenge) {
    throw new Error('নগদ পেমেন্ট রেফারেন্স পাওয়া যায়নি।');
  }

  const sensitiveComplete = {
    merchantId: cfg.merchantId,
    orderId,
    currencyCode: '050',
    amount: String(amount),
    challenge,
  };

  const completeRes = await fetchJsonWithTimeout(
    `${cfg.baseUrl}/check-out/complete/${encodeURIComponent(paymentReferenceId)}`,
    {
      method: 'POST',
      headers: initHeaders,
      body: JSON.stringify({
        sensitiveData: nagadEncryptWithPublicKey(sensitiveComplete, cfg.pgPublicKey),
        signature: nagadSignWithPrivateKey(sensitiveComplete, cfg.merchantPrivateKey),
        merchantCallbackURL: callbackUrl,
        additionalMerchantInfo: { invoiceNo },
      }),
    }
  );

  if (!completeRes.ok || completeRes.data?.status !== 'Success' || !completeRes.data?.callBackUrl) {
    throw new Error(completeRes.data?.message || 'নগদ চেকআউট লিংক তৈরি করা যায়নি।');
  }

  return {
    paymentId: paymentReferenceId,
    orderId,
    redirectUrl: String(completeRes.data.callBackUrl),
  };
}

export async function verifyNagadPayment(paymentRefId) {
  const cfg = getNagadEnvConfig();
  if (!cfg.configured) {
    throw new Error('নগদ গেটওয়ে API সেট করা নেই।');
  }
  const verifyRes = await fetchJsonWithTimeout(
    `${cfg.baseUrl}/verify/payment/${encodeURIComponent(String(paymentRefId))}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-KM-Api-Version': 'v-0.2.0',
        'X-KM-Client-Type': 'PC_WEB',
      },
    }
  );

  const data = verifyRes.data || {};
  const paid = verifyRes.ok && String(data.status || '').toLowerCase() === 'success' && Boolean(data.issuerPaymentRefNo || data.orderId);
  return {
    paid,
    trxId: String(data.issuerPaymentRefNo || data.paymentRefId || ''),
    amount: Number(data.amount || 0),
    orderId: String(data.orderId || ''),
    payerReference: String(data.clientMobileNo || ''),
    statusMessage: String(data.status || data.message || ''),
  };
}
