import fs from 'node:fs';
import path from 'node:path';
import { convertToBengali } from './seed.js';
import { readDataJson, writeDataJson } from './storagePaths.js';
import { compatFetch } from './httpFetch.js';

const CACHE_FILE = 'external-notices-cache.json';
let memoryExternalCache = null;

export const EXTERNAL_NOTICE_SOURCES = [
  {
    key: 'dme',
    label: 'মাদ্রাসা শিক্ষা অধিদপ্তর',
    shortLabel: 'মাদ্রাসা অধিদপ্তর',
    baseUrl: 'https://dme.gov.bd',
    boardUrl: 'https://dme.gov.bd/site/view/notices',
    fallbackUrl: 'https://dme.gov.bd/',
    tone: 'emerald',
  },
  {
    key: 'bmeb',
    label: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড',
    shortLabel: 'মাদ্রাসা শিক্ষা বোর্ড',
    baseUrl: 'https://bmeb.gov.bd',
    boardUrl: 'https://bmeb.gov.bd/site/view/notices',
    fallbackUrl: 'https://bmeb.gov.bd/',
    tone: 'blue',
  },
  {
    key: 'iau',
    label: 'ইসলামি আরবি বিশ্ববিদ্যালয়',
    shortLabel: 'আরবি বিশ্ববিদ্যালয়',
    baseUrl: 'http://iau.edu.bd',
    boardUrl: 'http://iau.edu.bd/allnotice/exam-related/',
    fallbackUrl: 'http://iau.edu.bd/',
    tone: 'violet',
  },
];

const AUTO_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const MANUAL_COOLDOWN_MS = 30 * 1000;
const FETCH_TIMEOUT_MS = 9000;
const MAX_ITEMS_PER_SOURCE = 15;

let refreshPromise = null;
let lastRefreshAttemptMs = 0;

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function stripTags(html) {
  return decodeHtmlEntities(String(html || '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveUrl(href, baseUrl) {
  const raw = decodeHtmlEntities(String(href || '')).trim();
  if (!raw || raw === '#' || /^javascript:/i.test(raw)) return '';
  try {
    return new URL(raw, baseUrl).toString();
  } catch {
    return '';
  }
}

function normalizeDateToBn(rawDate) {
  const txt = stripTags(rawDate).replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!txt) return '';
  // Match YYYY-MM-DD or MM/DD/YYYY or DD-MM-YYYY
  const isoMatch = txt.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return convertToBengali(`${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`);
  }
  const slashMatch = txt.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const mm = slashMatch[1].padStart(2, '0');
    const dd = slashMatch[2].padStart(2, '0');
    return convertToBengali(`${dd}-${mm}-${slashMatch[3]}`);
  }
  return convertToBengali(txt);
}

function parseSortableTimestamp(rawDate) {
  const en = String(rawDate || '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
  const dmy = en.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) {
    const day = Number(dmy[1]);
    const mon = Number(dmy[2]);
    const yr = Number(dmy[3]);
    const ts = Date.UTC(yr, mon - 1, day);
    if (Number.isFinite(ts)) return ts;
  }
  const ymd = en.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymd) {
    const ts = Date.UTC(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    if (Number.isFinite(ts)) return ts;
  }
  return 0;
}

function isRecentNotice(dateText) {
  const ts = parseSortableTimestamp(dateText);
  if (!ts) return false;
  const diffDays = (Date.now() - ts) / (1000 * 60 * 60 * 24);
  return diffDays >= -2 && diffDays <= 10;
}

async function fetchWithTimeout(url, accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8') {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ac ? setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS) : null;
  try {
    const res = await compatFetch(url, {
      signal: ac ? ac.signal : undefined,
      timeoutMs: FETCH_TIMEOUT_MS,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: accept,
        'Accept-Language': 'bn-BD,bn;q=0.9,en;q=0.8',
      },
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text, finalUrl: res.url || url };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function parseNationalPortalTable(html, source) {
  const items = [];
  const seen = new Set();
  const trMatches = html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi);

  for (const trMatch of trMatches) {
    const rowHtml = trMatch[1];
    if (!/data-column=["']title["']/i.test(rowHtml)) continue;

    const titleCellMatch = rowHtml.match(/<td[^>]*data-column=["']title["'][^>]*>([\s\S]*?)<\/td>/i);
    if (!titleCellMatch) continue;
    const subject = stripTags(titleCellMatch[1]);
    if (!subject || subject.length < 4) continue;

    const filesCellMatch = rowHtml.match(/<td[^>]*data-column=["']files["'][^>]*>([\s\S]*?)<\/td>/i);
    const dateCellMatch = rowHtml.match(/<td[^>]*data-column=["']publish_date["'][^>]*>([\s\S]*?)<\/td>/i);

    const fileLinks = filesCellMatch
      ? [...filesCellMatch[1].matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>/gi)]
          .map((m) => resolveUrl(m[1], source.baseUrl))
          .filter(Boolean)
      : [];

    const detailMatch = rowHtml.match(/<a[^>]+href=["']([^"']*\/pages\/notices\/[^"']+)["'][^>]*>/i);
    const detailUrl = detailMatch ? resolveUrl(detailMatch[1], source.baseUrl) : '';
    const pdfUrl = fileLinks.find((u) => /\.pdf(\?|$)/i.test(u)) || fileLinks[0] || '';
    const primaryLink = pdfUrl || detailUrl || source.boardUrl;

    const dedupeKey = `${subject.toLowerCase()}|${primaryLink}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    let dateText = dateCellMatch ? normalizeDateToBn(dateCellMatch[1]) : '';
    if (!dateText) {
      const commentDate = rowHtml.match(/<!--\s*<td[^>]*>\s*([0-9/\-]+)\s*<\/td>\s*-->/i);
      if (commentDate) dateText = normalizeDateToBn(commentDate[1]);
    }

    items.push({
      id: `${source.key}_${items.length + 1}`,
      sourceKey: source.key,
      sourceLabel: source.shortLabel,
      sourceFullLabel: source.label,
      tone: source.tone,
      subject,
      date: dateText || 'সাম্প্রতিক',
      link: primaryLink,
      pdfUrl,
      detailUrl,
      isPdf: Boolean(pdfUrl),
      isNew: isRecentNotice(dateText) ? 'yes' : 'no',
    });

    if (items.length >= MAX_ITEMS_PER_SOURCE) break;
  }

  return items;
}

function parseNationalPortalCards(html, source) {
  const items = [];
  const seen = new Set();
  const liMatches = html.matchAll(/<li[^>]*class=["'][^"']*notice-content-list[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi);

  for (const liMatch of liMatches) {
    const liHtml = liMatch[1];
    const linkMatch = liHtml.match(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const detailUrl = resolveUrl(linkMatch[1], source.baseUrl);
    if (!detailUrl) continue;

    const pTitleMatch = liHtml.match(/<p[^>]*title=["']([^"']+)["'][^>]*>/i);
    const subject = decodeHtmlEntities(pTitleMatch ? pTitleMatch[1] : stripTags(linkMatch[2]))
      .replace(/\s+/g, ' ')
      .trim();
    if (!subject || subject.length < 4) continue;

    if (seen.has(detailUrl)) continue;
    seen.add(detailUrl);

    const dateSpanMatch = liHtml.match(/<span[^>]*class=["'][^"']*notice-tag[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const dateText = dateSpanMatch ? normalizeDateToBn(dateSpanMatch[1]) : '';
    const hasNewTag = /নতুন/i.test(liHtml);

    items.push({
      id: `${source.key}_${items.length + 1}`,
      sourceKey: source.key,
      sourceLabel: source.shortLabel,
      sourceFullLabel: source.label,
      tone: source.tone,
      subject,
      date: dateText || 'সাম্প্রতিক',
      link: detailUrl,
      pdfUrl: '',
      detailUrl,
      isPdf: /\.pdf(\?|$)/i.test(detailUrl),
      isNew: hasNewTag || isRecentNotice(dateText) ? 'yes' : 'no',
    });

    if (items.length >= MAX_ITEMS_PER_SOURCE) break;
  }

  return items;
}

function parseIauTickerAnchors(html, source) {
  const items = [];
  const seen = new Set();
  const matches = html.matchAll(/<a[^>]+href=["']([^"']+\.pdf(?:\?[^"']*)?)["'][^>]*>([\s\S]*?)(?=<a\b|<\/a>|<\/marquee>|<\/div>)/gi);
  for (const m of matches) {
    const rawInner = m[2];
    const subMatch = rawInner.match(/<sub[^>]*>([\s\S]*?)<\/sub>/i);
    if (!subMatch) continue; // Only pick dated notice ticker items
    const pdfUrl = resolveUrl(m[1], source.baseUrl);
    if (!pdfUrl || seen.has(pdfUrl)) continue;
    if (/INDOSLOTO|toto|slot/i.test(rawInner)) continue;

    const dateText = normalizeDateToBn(stripTags(subMatch[1]).replace(/\//g, '-'));
    const subject = stripTags(rawInner.replace(/<sub[\s\S]*?<\/sub>/gi, ''));
    if (!subject || subject.length < 8) continue;

    seen.add(pdfUrl);
    items.push({
      id: `${source.key}_${items.length + 1}`,
      sourceKey: source.key,
      sourceLabel: source.shortLabel,
      sourceFullLabel: source.label,
      tone: source.tone,
      subject,
      date: dateText || 'সাম্প্রতিক',
      link: pdfUrl,
      pdfUrl,
      detailUrl: '',
      isPdf: true,
      isNew: isRecentNotice(dateText) ? 'yes' : 'no',
      _sortTs: parseSortableTimestamp(dateText),
    });
  }
  return items;
}

function parseIauNoticeTable(html, source) {
  const items = [];
  const seen = new Set();
  if (/<title>\s*Database Error\s*<\/title>/i.test(html) || /INDOSLOTO/i.test(html)) {
    return [];
  }
  const cleaned = html
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '');

  const trMatches = cleaned.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi);
  for (const trMatch of trMatches) {
    const rowHtml = trMatch[1];
    const tds = [...rowHtml.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (tds.length < 2) continue;

    const subject = stripTags(tds[0]);
    if (!subject || subject.length < 6 || /^(বিষয়|নং|ক্রমিক|title|subject)$/i.test(subject)) continue;

    const linkMatch = rowHtml.match(/<a[^>]+href=["']([^"']+)["'][^>]*>/i);
    const pdfUrl = linkMatch ? resolveUrl(linkMatch[1], source.baseUrl) : '';
    if (!pdfUrl || seen.has(pdfUrl)) continue;

    const rawDate = tds.length >= 3 ? stripTags(tds[2]) : '';
    const dateText = normalizeDateToBn(rawDate.replace(/\//g, '-'));
    seen.add(pdfUrl);

    items.push({
      id: `${source.key}_${items.length + 1}`,
      sourceKey: source.key,
      sourceLabel: source.shortLabel,
      sourceFullLabel: source.label,
      tone: source.tone,
      subject,
      date: dateText || 'সাম্প্রতিক',
      link: pdfUrl,
      pdfUrl,
      detailUrl: /\.pdf(\?|$)/i.test(pdfUrl) ? '' : pdfUrl,
      isPdf: /\.pdf(\?|$)/i.test(pdfUrl),
      isNew: isRecentNotice(dateText) ? 'yes' : 'no',
      _sortTs: parseSortableTimestamp(dateText),
    });
  }
  return items;
}

async function fetchSourceNotices(source) {
  if (source.key === 'dme' || source.key === 'bmeb') {
    const res = await fetchWithTimeout(source.boardUrl);
    if (res.ok && res.text) {
      const tableItems = parseNationalPortalTable(res.text, source);
      if (tableItems.length > 0) return tableItems;
    }
    const homeRes = await fetchWithTimeout(source.fallbackUrl);
    if (!homeRes.ok) {
      throw new Error(`HTTP ${homeRes.status}`);
    }
    const cardItems = parseNationalPortalCards(homeRes.text, source);
    if (cardItems.length > 0) return cardItems;
    throw new Error('নোটিশ তালিকা পাওয়া যায়নি');
  }

  // IAU: combine exam-related + administrative notice tables + homepage notice ticker
  const iauUrls = [
    { url: 'http://iau.edu.bd/allnotice/exam-related/', mode: 'table' },
    { url: 'http://iau.edu.bd/allnotice/administrative/', mode: 'table' },
    { url: 'http://iau.edu.bd/', mode: 'ticker' },
  ];

  const settled = await Promise.allSettled(
    iauUrls.map(async (entry) => {
      const res = await fetchWithTimeout(entry.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return entry.mode === 'ticker'
        ? parseIauTickerAnchors(res.text, source)
        : parseIauNoticeTable(res.text, source);
    })
  );

  const merged = [];
  const seenLinks = new Set();
  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled') continue;
    for (const item of outcome.value) {
      const normKey = item.pdfUrl || item.link;
      if (!normKey || seenLinks.has(normKey)) continue;
      seenLinks.add(normKey);
      merged.push(item);
    }
  }

  if (merged.length === 0) {
    throw new Error('ইসলামি আরবি বিশ্ববিদ্যালয়ের নোটিশ সাময়িকভাবে লোড করা যায়নি');
  }

  merged.sort((a, b) => (b._sortTs || 0) - (a._sortTs || 0));
  return merged.slice(0, MAX_ITEMS_PER_SOURCE).map((item, idx) => {
    const { _sortTs, ...clean } = item;
    return { ...clean, id: `${source.key}_${idx + 1}` };
  });
}

function createEmptyCache() {
  const sources = {};
  for (const src of EXTERNAL_NOTICE_SOURCES) {
    sources[src.key] = {
      key: src.key,
      label: src.label,
      shortLabel: src.shortLabel,
      boardUrl: src.boardUrl,
      tone: src.tone,
      status: 'pending',
      lastFetchedAt: null,
      lastSuccessAt: null,
      errorMessage: '',
      items: [],
    };
  }
  return {
    updatedAt: null,
    sources,
  };
}

export function loadExternalNoticesCache() {
  if (memoryExternalCache) return memoryExternalCache;
  const fallback = createEmptyCache();
  try {
    const parsed = readDataJson(CACHE_FILE);
    if (!parsed || typeof parsed !== 'object') {
      memoryExternalCache = fallback;
      return memoryExternalCache;
    }
    const out = {
      updatedAt: parsed?.updatedAt || null,
      sources: {},
    };
    for (const src of EXTERNAL_NOTICE_SOURCES) {
      const prev = parsed?.sources?.[src.key];
      out.sources[src.key] = {
        key: src.key,
        label: src.label,
        shortLabel: src.shortLabel,
        boardUrl: src.boardUrl,
        tone: src.tone,
        status: prev?.status || 'pending',
        lastFetchedAt: prev?.lastFetchedAt || null,
        lastSuccessAt: prev?.lastSuccessAt || null,
        errorMessage: prev?.errorMessage || '',
        items: Array.isArray(prev?.items) ? prev.items : [],
      };
    }
    memoryExternalCache = out;
    return memoryExternalCache;
  } catch {
    memoryExternalCache = fallback;
    return memoryExternalCache;
  }
}

function saveExternalNoticesCache(cache) {
  memoryExternalCache = cache;
  writeDataJson(CACHE_FILE, cache);
}

export function getExternalNoticesSnapshot() {
  const cache = loadExternalNoticesCache();
  const sourcesList = EXTERNAL_NOTICE_SOURCES.map((src) => {
    const entry = cache.sources[src.key] || {};
    return {
      key: src.key,
      label: src.label,
      shortLabel: src.shortLabel,
      boardUrl: src.boardUrl,
      tone: src.tone,
      status: entry.status || 'pending',
      lastFetchedAt: entry.lastFetchedAt || null,
      lastSuccessAt: entry.lastSuccessAt || null,
      errorMessage: entry.errorMessage || '',
      count: Array.isArray(entry.items) ? entry.items.length : 0,
      items: Array.isArray(entry.items) ? entry.items : [],
    };
  });

  const allItems = sourcesList.flatMap((s) => s.items);

  return {
    updatedAt: cache.updatedAt,
    sources: sourcesList,
    items: allItems,
  };
}

export function isExternalCacheStale(maxAgeMs = AUTO_REFRESH_INTERVAL_MS) {
  const cache = loadExternalNoticesCache();
  if (!cache.updatedAt) return true;
  const age = Date.now() - Date.parse(cache.updatedAt);
  return !Number.isFinite(age) || age > maxAgeMs;
}

export async function refreshExternalNotices({ force = false } = {}) {
  if (refreshPromise) return refreshPromise;
  const now = Date.now();
  if (!force && now - lastRefreshAttemptMs < MANUAL_COOLDOWN_MS) {
    return getExternalNoticesSnapshot();
  }
  lastRefreshAttemptMs = now;

  refreshPromise = (async () => {
    const cache = loadExternalNoticesCache();
    const results = await Promise.allSettled(
      EXTERNAL_NOTICE_SOURCES.map((src) => fetchSourceNotices(src))
    );

    const fetchedIso = new Date().toISOString();
    let anySuccess = false;

    EXTERNAL_NOTICE_SOURCES.forEach((src, idx) => {
      const prev = cache.sources[src.key] || { items: [] };
      const outcome = results[idx];
      if (outcome.status === 'fulfilled' && Array.isArray(outcome.value) && outcome.value.length > 0) {
        anySuccess = true;
        cache.sources[src.key] = {
          key: src.key,
          label: src.label,
          shortLabel: src.shortLabel,
          boardUrl: src.boardUrl,
          tone: src.tone,
          status: 'ok',
          lastFetchedAt: fetchedIso,
          lastSuccessAt: fetchedIso,
          errorMessage: '',
          items: outcome.value,
        };
      } else {
        const errMsg = outcome.status === 'rejected'
          ? (outcome.reason?.message || 'তথ্য আনা সম্ভব হয়নি')
          : 'কোনো নোটিশ পাওয়া যায়নি';
        cache.sources[src.key] = {
          key: src.key,
          label: src.label,
          shortLabel: src.shortLabel,
          boardUrl: src.boardUrl,
          tone: src.tone,
          status: (prev.items && prev.items.length > 0) ? 'stale' : 'error',
          lastFetchedAt: fetchedIso,
          lastSuccessAt: prev.lastSuccessAt || null,
          errorMessage: errMsg,
          items: Array.isArray(prev.items) ? prev.items : [],
        };
      }
    });

    if (anySuccess || !cache.updatedAt) {
      cache.updatedAt = fetchedIso;
    }
    saveExternalNoticesCache(cache);
    return getExternalNoticesSnapshot();
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export function startExternalNoticeScheduler() {
  // Initial sync shortly after startup if cache is missing or stale
  setTimeout(() => {
    if (isExternalCacheStale(15 * 60 * 1000)) {
      refreshExternalNotices({ force: true }).catch((err) => {
        console.warn('Initial external notice sync warning:', err?.message || err);
      });
    }
  }, 1200).unref();

  // Periodic automatic sync every 30 minutes
  const intervalId = setInterval(() => {
    refreshExternalNotices({ force: true }).catch((err) => {
      console.warn('Scheduled external notice sync warning:', err?.message || err);
    });
  }, AUTO_REFRESH_INTERVAL_MS);
  if (typeof intervalId.unref === 'function') {
    intervalId.unref();
  }
}
