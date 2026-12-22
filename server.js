import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { resolveRuntimeEnv } from './scripts/env-config.mjs';
import { buildDocxBuffer } from './data/docxExport.js';
import {
  convertToBengali,
  bnToEnNumber,
  getGradeInfo,
  parseCsv,
  isScienceGroupText,
  formatStudentNameWithGroup,
} from './data/seed.js';
import {
  loadExcelStore,
  saveExcelStore,
  parseExcelBuffer,
  autoDetectStudentMapping,
  detectResultColumns,
  buildResultColumnsFromCurriculum,
  computeResultSheet,
  buildExcelBuffer,
  buildMultiSheetExcelBuffer,
  listBackups,
  createBackupSnapshot,
  restoreBackupSnapshot,
  restoreBackupFromData,
  deleteBackupSnapshot,
  exportPortableBackupObject,
} from './data/excelStore.js';
import {
  loadPortalStore,
  savePortalStore,
  normalizeCurriculumClass,
  normalizeCurriculumSubject,
  normalizeCurriculumYear,
  getActiveAcademicClasses,
  getActiveAcademicSubjects,
  getActiveAcademicYears,
  getCurrentAcademicYear,
  ensureAcademicYearInPortal,
  buildDynamicClassMap,
  getAcademicSubjectsForClass,
  resolveCurriculumSubjectMatch,
  CLUB_CATEGORIES,
  CLUB_LEVELS,
  inferClubVisuals,
  normalizeClubMember,
  normalizeCoCurricularClub,
  getActiveCoCurricularClubs,
  HIGHLIGHT_TYPES,
  inferHighlightVisuals,
  sanitizeHighlightImage,
  normalizeInstitutionHighlight,
  getActiveInstitutionHighlights,
} from './data/portalStore.js';
import {
  getUnifiedStudents,
  getClassesAndRolls,
  findUnifiedStudents,
  promoteStudentsInStore,
  normalizeClassInput,
  normalizeRollKey,
  normalizeYearKey,
  sanitizeImageUrl,
} from './data/studentHub.js';
import { ICONS, iconSvg, icon3dSvg } from './data/iconSet.js';
import {
  getExternalNoticesSnapshot,
  isExternalCacheStale,
  refreshExternalNotices,
  startExternalNoticeScheduler,
} from './data/externalNotices.js';
import {
  NCTB_CLASSES,
  NCTB_LEVEL_LABELS,
  getNctbBookById,
  listNctbBooksPublic,
} from './data/nctbBooks.js';
import {
  DEFAULT_CASUAL_LEAVE_QUOTA,
  loadTeacherPortalStore,
  saveTeacherPortalStore,
  normalizeIndexNo,
  normalizeMobileDigits,
  hashTeacherPassword,
  verifyTeacherPassword,
  normalizeClassSubjectRules,
  getTeacherClassSubjectRules,
  getTeacherAssignedSubjects,
  getTeacherAssignedClasses,
  isSubjectAllowedForTeacher,
  isClassAllowedForTeacher,
  hasAllSubjectMarksPrivilege,
  getTeacherMarksRoleLabel,
  isNctbBookAllowedForTeacher,
  filterNctbBooksForTeacher,
  filterNctbClassesForTeacher,
  sanitizeTeacherPublicProfile,
} from './data/teacherPortalStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const runtimeEnv = resolveRuntimeEnv();
if (runtimeEnv.errors.length > 0) {
  for (const error of runtimeEnv.errors) {
    console.error(`[server] ENV ERROR: ${error}`);
  }
  process.exit(1);
}

const app = express();
const PORT = runtimeEnv.listenTarget;
const HOST = runtimeEnv.host;

function getHeadlines() {
  const store = loadPortalStore();
  return (store.notices || [])
    .filter((n) => n.type === 'headline')
    .sort((a, b) => b.id - a.id)
    .slice(0, 5)
    .map((n) => ({ announcement: n.subject }));
}

function getNoticesForBoard() {
  const store = loadPortalStore();
  return (store.notices || [])
    .filter((n) => n.type === 'notice')
    .sort((a, b) => b.id - a.id)
    .map((n) => ({
      id: n.id,
      date: n.notice_date,
      subject: n.subject,
      description: n.description,
      link: n.link,
      isNew: n.is_new,
    }));
}

function getExternalNoticesForBoard() {
  if (isExternalCacheStale()) {
    refreshExternalNotices({ force: false }).catch((err) => {
      console.warn('Background external notice refresh warning:', err?.message || err);
    });
  }
  return getExternalNoticesSnapshot();
}

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.get(['/manifest.webmanifest', '/manifest.json'], (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'public', 'manifest.webmanifest'));
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});

app.get('/healthz', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    status: 'up',
    env: runtimeEnv.nodeEnv,
    uptime: Math.round(process.uptime()),
  });
});

app.use('/vendor/html2pdf.bundle.min.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'vendor', 'html2pdf.bundle.min.js'));
});
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(express.json({ limit: '25mb' }));
app.use((req, res, next) => {
  res.locals.institutionName = 'নলতা আহছানিয়া দারুল উলুম ফাজিল (ডিগ্রী) মাদ্রাসা';
  res.locals.isEmbedded = req.query.embed === '1' || req.body?.embed === '1';
  res.locals.iconSvg = iconSvg;
  res.locals.icon3dSvg = icon3dSvg;
  res.locals.ICONS = ICONS;
  res.locals.isAdmin = Boolean(getValidAdminSession(req));
  res.locals.isTeacher = Boolean(getValidTeacherSession(req));
  next();
});

const ADMIN_COOKIE_NAME = 'nadufm_admin_sid';
const TEACHER_COOKIE_NAME = 'nadufm_teacher_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 12;
const DEFAULT_ADMIN_SCRYPT = 'd469f1a8242713b974d298aae6a24578:ee415d053409ab438eb8792abd799b3534dffa22eb8399bc80aca7c4d5998607e2b7189a7e19a867568ed75735596b070b72239cfcd3ec3d4a7815140a852b4f';

const adminSessions = new Map();
const loginAttempts = new Map();
const teacherSessions = new Map();
const teacherLoginAttempts = new Map();

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return Boolean(req.secure || proto === 'https');
}

function buildAdminCookieHeader(req, token, maxAgeSeconds) {
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function getSafeNextUrl(rawNext) {
  const val = String(rawNext || '').trim();
  if (!val || !val.startsWith('/') || val.startsWith('//') || val.startsWith('/\\')) {
    return '/dashboard.php';
  }
  return val;
}

function verifyAdminPassword(candidate) {
  const input = String(candidate || '');
  if (!input) return false;
  const envPw = String(process.env.ADMIN_PASSWORD || '');
  if (envPw.trim()) {
    const a = crypto.createHash('sha256').update(input).digest();
    const b = crypto.createHash('sha256').update(envPw).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const [salt, expectedHex] = DEFAULT_ADMIN_SCRYPT.split(':');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(input, salt, expectedBuf.length);
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function getValidAdminSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[ADMIN_COOKIE_NAME];
  if (!sid) return null;
  const sess = adminSessions.get(sid);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    adminSessions.delete(sid);
    return null;
  }
  return { sid, ...sess };
}

function verifySameOrigin(req, res, next) {
  const origin = req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      if (expectedHost && originHost !== expectedHost) {
        return res.status(403).json({ error: 'অননুমোদিত অনুরোধ।' });
      }
    } catch {
      return res.status(403).json({ error: 'অবৈধ অনুরোধ।' });
    }
  }
  next();
}

function requireAdminPage(req, res, next) {
  if (getValidAdminSession(req)) {
    return next();
  }
  const nextUrl = getSafeNextUrl(req.originalUrl);
  return res.redirect(`/admin-login?next=${encodeURIComponent(nextUrl)}`);
}

function requireAdminApi(req, res, next) {
  if (!getValidAdminSession(req)) {
    return res.status(401).json({ error: 'অ্যাডমিন অনুমোদন প্রয়োজন। অনুগ্রহ করে পুনরায় লগইন করুন।' });
  }
  next();
}

app.get(['/admin-login', '/admin-login.php'], (req, res) => {
  const nextUrl = getSafeNextUrl(req.query.next);
  if (getValidAdminSession(req)) {
    return res.redirect(nextUrl);
  }
  res.render('admin-login', {
    error: '',
    nextUrl,
    isEmbedded: req.query.embed === '1' || nextUrl.includes('embed=1'),
  });
});

app.post(['/admin-login', '/admin-login.php'], verifySameOrigin, (req, res) => {
  const nextUrl = getSafeNextUrl(req.body?.next || req.query.next);
  const isEmbedded = req.query.embed === '1' || nextUrl.includes('embed=1');
  const wantsJson = String(req.headers.accept || '').includes('application/json')
    || String(req.headers['x-requested-with'] || '').toLowerCase() === 'xmlhttprequest';
  const clientKey = String(req.ip || 'unknown');
  const now = Date.now();
  const attemptInfo = loginAttempts.get(clientKey);
  if (attemptInfo && now < attemptInfo.resetAt && attemptInfo.count >= MAX_LOGIN_ATTEMPTS) {
    const rateMsg = 'অতিরিক্ত ভুল চেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
    if (wantsJson) {
      return res.status(429).json({ ok: false, error: rateMsg });
    }
    return res.status(429).render('admin-login', {
      error: rateMsg,
      nextUrl,
      isEmbedded,
    });
  }

  const password = String(req.body?.password || '');
  if (!verifyAdminPassword(password)) {
    const nextCount = (!attemptInfo || now >= attemptInfo.resetAt) ? 1 : attemptInfo.count + 1;
    loginAttempts.set(clientKey, {
      count: nextCount,
      resetAt: (!attemptInfo || now >= attemptInfo.resetAt) ? now + LOGIN_WINDOW_MS : attemptInfo.resetAt,
    });
    const wrongMsg = 'ভুল পাসওয়ার্ড! সঠিক অ্যাডমিন পাসওয়ার্ড দিন।';
    if (wantsJson) {
      return res.status(401).json({ ok: false, error: wrongMsg });
    }
    return res.status(401).render('admin-login', {
      error: wrongMsg,
      nextUrl,
      isEmbedded,
    });
  }

  loginAttempts.delete(clientKey);
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, {
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  res.setHeader('Set-Cookie', buildAdminCookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000)));
  if (wantsJson) {
    return res.status(200).json({ ok: true, redirectTo: nextUrl });
  }
  return res.redirect(nextUrl);
});

app.post(['/admin-logout', '/admin-logout.php'], verifySameOrigin, (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[ADMIN_COOKIE_NAME];
  if (sid) {
    adminSessions.delete(sid);
  }
  res.setHeader('Set-Cookie', buildAdminCookieHeader(req, '', 0));
  return res.redirect('/index.php');
});

function buildTeacherCookieHeader(req, token, maxAgeSeconds) {
  const parts = [
    `${TEACHER_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function getSafeTeacherNextUrl(rawNext) {
  const val = String(rawNext || '').trim();
  if (!val || !val.startsWith('/') || val.startsWith('//') || val.startsWith('/\\')) {
    return '/teacher-portal.php';
  }
  return val;
}

function findTeacherByIndex(indexInput) {
  const target = normalizeIndexNo(indexInput);
  if (!target) return null;
  const portal = loadPortalStore();
  return (portal.teachers || []).find((t) => normalizeIndexNo(t.index_no) === target) || null;
}

function findTeacherById(teacherId) {
  const portal = loadPortalStore();
  return (portal.teachers || []).find((t) => String(t.id) === String(teacherId)) || null;
}

function getValidTeacherSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[TEACHER_COOKIE_NAME];
  if (!sid) return null;
  const sess = teacherSessions.get(sid);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    teacherSessions.delete(sid);
    return null;
  }
  const teacher = findTeacherById(sess.teacherId);
  if (!teacher) {
    teacherSessions.delete(sid);
    return null;
  }
  const tStore = loadTeacherPortalStore();
  const account = tStore.accounts?.[teacher.id] || {};
  if (account.isActive === false) {
    teacherSessions.delete(sid);
    return null;
  }
  return { sid, teacher, account, ...sess };
}

function requireTeacherPage(req, res, next) {
  if (getValidTeacherSession(req)) {
    return next();
  }
  const nextUrl = getSafeTeacherNextUrl(req.originalUrl);
  return res.redirect(`/teacher-login.php?next=${encodeURIComponent(nextUrl)}`);
}

function requireTeacherApi(req, res, next) {
  const sess = getValidTeacherSession(req);
  if (!sess) {
    return res.status(401).json({ error: 'শিক্ষক পোর্টালে লগইন প্রয়োজন। অনুগ্রহ করে পুনরায় লগইন করুন।' });
  }
  req.teacherSession = sess;
  next();
}

function computeLeaveSummary(leaveRequests, teacherId, account) {
  const quota = Number(account?.casualLeaveQuota) > 0
    ? Number(account.casualLeaveQuota)
    : DEFAULT_CASUAL_LEAVE_QUOTA;
  const currentYear = String(new Date().getFullYear());
  const mine = (leaveRequests || []).filter((l) => String(l.teacherId) === String(teacherId));
  const yearFiltered = mine.filter((l) => String(l.startDate || l.createdAt || '').startsWith(currentYear));
  const activeList = yearFiltered.length > 0 ? yearFiltered : mine;
  const approvedDays = activeList
    .filter((l) => l.status === 'approved')
    .reduce((sum, l) => sum + (Number(l.days) || 0), 0);
  const pendingDays = activeList
    .filter((l) => l.status === 'pending')
    .reduce((sum, l) => sum + (Number(l.days) || 0), 0);
  const remainingDays = Math.max(0, quota - approvedDays);
  return { quota, approvedDays, pendingDays, remainingDays };
}

function buildTeacherAccountsMeta(teachers, tStore) {
  const meta = {};
  for (const t of teachers || []) {
    const acc = tStore.accounts?.[t.id] || {};
    meta[t.id] = {
      hasPassword: Boolean(acc.passwordHash),
      assignedClassSubjects: getTeacherClassSubjectRules(acc),
      assignedSubjects: getTeacherAssignedSubjects(t, acc),
      assignedClasses: getTeacherAssignedClasses(acc),
      marksAccess: ['all', 'assigned'].includes(String(acc.marksAccess || '').toLowerCase())
        ? String(acc.marksAccess).toLowerCase()
        : 'auto',
      hasAllMarksAccess: hasAllSubjectMarksPrivilege(t, acc),
      marksRoleLabel: getTeacherMarksRoleLabel(t, acc),
      casualLeaveQuota: Number(acc.casualLeaveQuota) > 0
        ? Number(acc.casualLeaveQuota)
        : DEFAULT_CASUAL_LEAVE_QUOTA,
      isActive: acc.isActive !== false,
    };
  }
  return meta;
}

app.get(['/teacher-login', '/teacher-login.php'], (req, res) => {
  const nextUrl = getSafeTeacherNextUrl(req.query.next);
  if (getValidTeacherSession(req)) {
    return res.redirect(nextUrl);
  }
  res.render('teacher-login', {
    pageTitle: 'শিক্ষক পোর্টাল লগইন - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    error: '',
    nextUrl,
    isEmbedded: req.query.embed === '1' || nextUrl.includes('embed=1'),
  });
});

app.post(['/teacher-login', '/teacher-login.php'], verifySameOrigin, (req, res) => {
  const nextUrl = getSafeTeacherNextUrl(req.body?.next || req.query.next);
  const isEmbedded = req.query.embed === '1' || nextUrl.includes('embed=1');
  const wantsJson = String(req.headers.accept || '').includes('application/json')
    || String(req.headers['x-requested-with'] || '').toLowerCase() === 'xmlhttprequest';
  const clientKey = String(req.ip || 'unknown');
  const now = Date.now();
  const attemptInfo = teacherLoginAttempts.get(clientKey);
  if (attemptInfo && now < attemptInfo.resetAt && attemptInfo.count >= MAX_LOGIN_ATTEMPTS) {
    const rateMsg = 'অতিরিক্ত ভুল চেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
    if (wantsJson) return res.status(429).json({ ok: false, error: rateMsg });
    return res.status(429).render('teacher-login', {
      pageTitle: 'শিক্ষক পোর্টাল লগইন',
      error: rateMsg,
      nextUrl,
      isEmbedded,
    });
  }

  const indexNo = String(req.body?.indexNo || '').trim();
  const password = String(req.body?.password || '');
  const teacher = findTeacherByIndex(indexNo);
  const tStore = loadTeacherPortalStore();
  const account = teacher ? (tStore.accounts?.[teacher.id] || {}) : null;

  if (!teacher || !account || account.isActive === false || !account.passwordHash || !verifyTeacherPassword(password, account.passwordHash)) {
    const nextCount = (!attemptInfo || now >= attemptInfo.resetAt) ? 1 : attemptInfo.count + 1;
    teacherLoginAttempts.set(clientKey, {
      count: nextCount,
      resetAt: (!attemptInfo || now >= attemptInfo.resetAt) ? now + LOGIN_WINDOW_MS : attemptInfo.resetAt,
    });
    let errMsg = 'ইনডেক্স নম্বর বা পাসওয়ার্ড সঠিক নয়।';
    if (teacher && account && account.isActive === false) {
      errMsg = 'আপনার শিক্ষক অ্যাকাউন্টটি সাময়িকভাবে নিষ্ক্রিয় আছে। অ্যাডমিনের সাথে যোগাযোগ করুন।';
    } else if (teacher && (!account || !account.passwordHash)) {
      errMsg = 'এই ইনডেক্সের জন্য এখনো পাসওয়ার্ড সেট করা হয়নি। অনুগ্রহ করে অ্যাডমিন প্যানেল থেকে পাসওয়ার্ড সেট করে নিন।';
    }
    if (wantsJson) return res.status(401).json({ ok: false, error: errMsg });
    return res.status(401).render('teacher-login', {
      pageTitle: 'শিক্ষক পোর্টাল লগইন',
      error: errMsg,
      nextUrl,
      isEmbedded,
    });
  }

  teacherLoginAttempts.delete(clientKey);
  const token = crypto.randomBytes(32).toString('hex');
  teacherSessions.set(token, {
    teacherId: teacher.id,
    indexNo: normalizeIndexNo(teacher.index_no),
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });
  res.setHeader('Set-Cookie', buildTeacherCookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000)));
  if (wantsJson) {
    return res.status(200).json({ ok: true, redirectTo: nextUrl });
  }
  return res.redirect(nextUrl);
});

app.post('/api/teacher/claim-password', verifySameOrigin, (req, res) => {
  return res.status(403).json({
    error: 'শিক্ষক পোর্টালের পাসওয়ার্ড শুধুমাত্র অ্যাডমিন প্যানেল থেকে সেট করা যাবে।',
  });
});

app.post(['/teacher-logout', '/teacher-logout.php'], verifySameOrigin, (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[TEACHER_COOKIE_NAME];
  if (sid) {
    teacherSessions.delete(sid);
  }
  res.setHeader('Set-Cookie', buildTeacherCookieHeader(req, '', 0));
  return res.redirect('/teacher-login.php');
});

app.post('/api/teacher/change-password', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'বর্তমান এবং নতুন পাসওয়ার্ড দিন।' });
  }
  if (newPassword.length < 6 || newPassword.length > 100) {
    return res.status(400).json({ error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
  }
  if (!account?.passwordHash || !verifyTeacherPassword(currentPassword, account.passwordHash)) {
    return res.status(401).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
  }
  const tStore = loadTeacherPortalStore();
  tStore.accounts[teacher.id] = {
    ...(tStore.accounts?.[teacher.id] || {}),
    passwordHash: hashTeacherPassword(newPassword),
    updatedAt: new Date().toISOString(),
  };
  saveTeacherPortalStore(tStore);
  return res.json({ ok: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।' });
});

function formatClassLabel(name, classId = '', activeClassMap = null) {
  const dynMap = activeClassMap || buildDynamicClassMap(loadPortalStore());
  const raw = String(name || (classId && dynMap[classId]?.name) || '').trim();
  if (!raw || raw === 'custom') return 'নির্ধারিত শ্রেণি';
  return /(?:শ্রেণি|শ্রেণী|বর্ষ)$/.test(raw) ? raw : `${raw} শ্রেণি`;
}

function buildCsvSyntheticExam(classId, className, csvRows) {
  const headers = csvRows[0] || [];
  const rawSubjectCols = [];
  const infoCols = [];

  for (let i = 0; i < headers.length; i++) {
    const label = String(headers[i] || '').trim();
    const key = `col_${i}`;
    if (i < 3) {
      infoCols.push({ key, label: label || key, isSubject: false, fullMarks: 0, idx: i });
    } else if (label !== '') {
      rawSubjectCols.push({ key, label, idx: i });
    }
  }

  const detectedSubs = detectResultColumns(rawSubjectCols).map((col, pos) => ({
    ...col,
    idx: rawSubjectCols[pos].idx,
  }));

  const columns = [
    ...infoCols.map(({ key, label, isSubject, fullMarks }) => ({ key, label, isSubject, fullMarks })),
    ...detectedSubs.map(({ key, label, isSubject, fullMarks, isOptional }) => ({ key, label, isSubject, fullMarks, isOptional })),
  ];

  const col1Label = String(headers[1] || '').trim();
  const groupCol = detectedSubs.find((c) => !c.isSubject && /বিভাগ|গ্রুপ|group|department|dept|stream/i.test(c.label))?.key
    || (/বিভাগ|গ্রুপ|group|department|dept|stream/i.test(col1Label) ? 'col_1' : '');
  const fatherCol = /পিতা|father/i.test(col1Label) ? 'col_1' : '';
  const optionalCol = detectedSubs.find((c) => !c.isSubject && /৪র্থ|ঐচ্ছিক|4th|optional/i.test(c.label))?.key || '';

  const rows = [];
  for (let r = 1; r < csvRows.length; r++) {
    const data = csvRows[r];
    if (!data || !data[0] || !String(data[0]).trim()) continue;
    const obj = { _id: `csv_${r}` };
    for (const c of infoCols) {
      obj[c.key] = String(data[c.idx] ?? '').trim();
    }
    for (const c of detectedSubs) {
      obj[c.key] = String(data[c.idx] ?? '').trim();
    }
    rows.push(obj);
  }

  return {
    id: `csv_${classId}`,
    classId: String(classId || ''),
    className: String(className || ''),
    examName: 'বার্ষিক পরীক্ষা',
    year: '২০২৬',
    passPercent: 33,
    maxPromoteFail: 0,
    columns,
    mapping: {
      roll: 'col_2',
      name: 'col_0',
      father: fatherCol,
      id: '',
      group: groupCol,
      optionalSubject: optionalCol,
    },
    rows,
  };
}

function normalizeExamMetaKey(val, fallback = '') {
  const s = bnToEnNumber(String(val || fallback || '').trim())
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return s;
}

function isExamPublished(ex) {
  return Boolean(ex && Array.isArray(ex.rows) && ex.rows.length > 0 && ex.published !== false);
}

function getUploadedExamsSummary(store, { includeDrafts = false, activeClassMap = null, portal = null } = {}) {
  const dynMap = activeClassMap || buildDynamicClassMap(portal || loadPortalStore());
  const dynKeysCount = Object.keys(dynMap).length;
  const exams = (store.results && store.results.exams) || {};
  return Object.values(exams)
    .filter((ex) => {
      if (!Array.isArray(ex.rows) || ex.rows.length === 0) return false;
      if (!includeDrafts && ex.published === false) return false;
      if (!includeDrafts && dynKeysCount > 0 && ex.classId) {
        return Object.prototype.hasOwnProperty.call(dynMap, String(ex.classId));
      }
      return true;
    })
    .map((ex) => {
      const className = String((ex.classId && dynMap[ex.classId]?.name) || ex.className || '').trim();
      const classLabel = formatClassLabel(className, ex.classId, dynMap);
      const examName = String(ex.examName || 'বার্ষিক পরীক্ষা').trim();
      const year = String(ex.year || '২০২৬').trim();
      const dropdownLabel = `${classLabel} — ${examName}${year ? ` (${year})` : ''}`;
      return {
        id: ex.id,
        title: ex.title || dropdownLabel,
        dropdownLabel,
        classId: ex.classId || '',
        className,
        classLabel,
        examName,
        year: year || '২০২৬',
        yearKey: normalizeYearKey(year || '২০২৬'),
        published: ex.published !== false,
        rowCount: ex.rows.length,
        updatedAt: ex.updatedAt || null,
      };
    })
    .sort((a, b) => {
      const ya = parseInt(bnToEnNumber(a.year), 10) || 0;
      const yb = parseInt(bnToEnNumber(b.year), 10) || 0;
      if (yb !== ya) return yb - ya;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
}

function getAvailableExamYears(store, activeClassMap = null, uploadedExams = null, portal = null) {
  const portalStore = portal || loadPortalStore();
  const list = Array.isArray(uploadedExams) ? uploadedExams : getUploadedExamsSummary(store, { activeClassMap, portal: portalStore });
  const yearsMap = new Map();
  for (const yr of getActiveAcademicYears(portalStore)) {
    if (!yr || !yr.key || yearsMap.has(yr.key)) continue;
    yearsMap.set(yr.key, {
      key: yr.key,
      label: yr.label || convertToBengali(yr.key),
      isCurrent: Boolean(yr.isCurrent),
    });
  }
  for (const ex of list) {
    const rawY = String(ex.year || '').trim();
    const yKey = normalizeYearKey(rawY);
    if (!yKey) continue;
    if (!yearsMap.has(yKey)) {
      yearsMap.set(yKey, { key: yKey, label: convertToBengali(yKey), isCurrent: false });
    }
  }
  const hasCsvFallback = activeClassMap && Object.values(activeClassMap).some((c) => Boolean(c && c.gid));
  if ((hasCsvFallback || yearsMap.size === 0) && !yearsMap.has('2026')) {
    yearsMap.set('2026', { key: '2026', label: '২০২৬', isCurrent: yearsMap.size === 0 });
  }
  return Array.from(yearsMap.values()).sort((a, b) => (parseInt(b.key, 10) || 0) - (parseInt(a.key, 10) || 0));
}

function serializeExcelState(store, portal = null) {
  const portalStore = portal || loadPortalStore();
  const dynClassMap = buildDynamicClassMap(portalStore);
  const activeClasses = getActiveAcademicClasses(portalStore);
  const activeSubjects = getActiveAcademicSubjects(portalStore);
  const examsMap = (store.results && store.results.exams) || {};
  const computedExams = {};
  for (const [id, ex] of Object.entries(examsMap)) {
    const computed = computeResultSheet(ex, portalStore);
    computedExams[id] = {
      ...ex,
      computed,
    };
  }
  return {
    students: store.students,
    results: {
      activeExamId: store.results.activeExamId,
      exams: computedExams,
    },
    documents: store.documents,
    classMap: dynClassMap,
    academicClasses: activeClasses,
    academicSubjects: activeSubjects,
    academicYears: Array.isArray(portalStore.academicYears) ? portalStore.academicYears : [],
    activeAcademicYears: getActiveAcademicYears(portalStore),
    backups: listBackups(),
  };
}

// Public routes
app.get(['/', '/index.php'], (req, res) => {
  const portal = loadPortalStore();
  const carouselTeachers = (portal.teachers || []).map((t) => ({
    name: t.name,
    desg: t.designation,
    index: t.index_no,
    phone: t.mobile,
    img: t.photo || 'logo.png',
  }));
  res.render('index', {
    pageTitle: 'নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    headlines: getHeadlines(),
    notices: getNoticesForBoard(),
    externalNotices: getExternalNoticesForBoard(),
    teachers: carouselTeachers,
    gallery: portal.gallery || [],
    galleryIntervalSec: portal.galleryIntervalSec || 12,
    coCurricularClubs: getActiveCoCurricularClubs(portal),
    clubCategories: CLUB_CATEGORIES,
    clubLevels: CLUB_LEVELS,
    institutionHighlights: getActiveInstitutionHighlights(portal),
    highlightTypes: HIGHLIGHT_TYPES,
  });
});

app.get(['/notices', '/notices.php'], (req, res) => {
  res.render('notices', {
    pageTitle: 'নোটিশ বোর্ড - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    notices: getNoticesForBoard(),
    externalNotices: getExternalNoticesForBoard(),
  });
});

app.get('/api/notices', (req, res) => {
  res.json({
    headlines: getHeadlines(),
    notices: getNoticesForBoard(),
    external: getExternalNoticesForBoard(),
  });
});

app.get('/api/external-notices', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === '1';
    const data = forceRefresh
      ? await refreshExternalNotices({ force: false })
      : getExternalNoticesForBoard();
    res.setHeader('Cache-Control', 'no-store');
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err?.message || 'অফিসিয়াল নোটিশ আনা যায়নি' });
  }
});

app.post('/api/external-notices/refresh', async (req, res) => {
  try {
    const data = await refreshExternalNotices({ force: true });
    res.setHeader('Cache-Control', 'no-store');
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err?.message || 'অফিসিয়াল নোটিশ রিফ্রেশ করা যায়নি' });
  }
});

app.get('/api/offline/bootstrap', (req, res) => {
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  const isAdmin = Boolean(getValidAdminSession(req));
  const activeClassMap = buildDynamicClassMap(portal);
  const activeClasses = getActiveAcademicClasses(portal);
  const activeSubjects = getActiveAcademicSubjects(portal);
  const uploadedExams = getUploadedExamsSummary(excelStore, { activeClassMap, portal });
  const availableYears = getAvailableExamYears(excelStore, activeClassMap, uploadedExams, portal);
  const students = getUnifiedStudents(excelStore, portal);
  const classesAndRolls = getClassesAndRolls(excelStore, portal, '');

  const mapMeritRow = (item) => ({
    name: item.name || '—',
    displayName: item.displayName || formatStudentNameWithGroup(item.name || '—', item.isScience),
    isScience: Boolean(item.isScience),
    groupLabel: item.groupLabel || (item.isScience ? 'বিজ্ঞান' : 'সাধারণ'),
    roll: item.roll,
    total: item.totalObtained,
    fullMarks: item.totalFullMarks,
    pct: item.percentage,
    gpa: item.gpa,
    gpaWithoutOptional: item.gpaWithoutOptional ?? item.gpa,
    isBoardExam: Boolean(item.isBoardExam),
    hasOptionalSubject: Boolean(item.hasOptionalSubject),
    optionalBonus: item.optionalBonus || 0,
    fail: item.failCount,
    absent: item.allAbsent,
    isPromoted: item.isPromoted,
    status: item.status,
    statusBn: item.statusBn,
    meritRank: item.meritRank,
  });

  const meritByClass = {};
  const activeExamIdBoot = String(excelStore.results?.activeExamId || '');
  const sortedExamsForBoot = Object.values(excelStore.results?.exams || {}).slice().sort((a, b) => {
    if (a.id === activeExamIdBoot) return -1;
    if (b.id === activeExamIdBoot) return 1;
    const ya = parseInt(bnToEnNumber(a.year || ''), 10) || 0;
    const yb = parseInt(bnToEnNumber(b.year || ''), 10) || 0;
    if (yb !== ya) return yb - ya;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
  for (const ex of sortedExamsForBoot) {
    if (!isExamPublished(ex)) continue;
    if (ex.classId && Object.keys(activeClassMap).length > 0 && !Object.prototype.hasOwnProperty.call(activeClassMap, String(ex.classId))) {
      continue;
    }
    const computed = computeResultSheet(ex, portal);
    const selectedName = formatClassLabel(ex.className, ex.classId, activeClassMap);
    const exName = String(ex.examName || 'বার্ষিক পরীক্ষা').trim();
    const exYear = String(ex.year || '').trim();
    const yearKey = normalizeYearKey(exYear || '২০২৬');
    const selectedExamTitle = `শ্রেণি: ${selectedName} · ${exName}${exYear ? ` (${exYear})` : ''}`;
    const scienceMeritData = (computed.scienceMeritList || []).map(mapMeritRow);
    const otherMeritData = (computed.otherMeritList || []).map(mapMeritRow);
    const entry = {
      examId: ex.id,
      classId: String(ex.classId || ''),
      year: yearKey,
      yearBn: convertToBengali(yearKey || exYear),
      selectedName,
      selectedExamTitle,
      scienceMeritData,
      otherMeritData,
      meritData: [...otherMeritData, ...scienceMeritData],
    };
    meritByClass[`excel:${ex.id}`] = entry;
    if (ex.classId && yearKey && !meritByClass[`year:${yearKey}:${ex.classId}`]) {
      meritByClass[`year:${yearKey}:${ex.classId}`] = entry;
    }
    if (ex.classId && !meritByClass[String(ex.classId)]) {
      meritByClass[String(ex.classId)] = entry;
    }
  }

  const payload = {
    timestamp: new Date().toISOString(),
    isAdmin,
    classMap: activeClassMap,
    academicClasses: activeClasses,
    academicSubjects: activeSubjects,
    academicYears: portal.academicYears || [],
    activeAcademicYears: getActiveAcademicYears(portal),
    currentAcademicYear: getCurrentAcademicYear(portal),
    classesAndRolls,
    students,
    uploadedExams,
    availableYears,
    meritByClass,
    notices: {
      headlines: getHeadlines(),
      notices: getNoticesForBoard(),
      external: getExternalNoticesForBoard(),
    },
    teachers: portal.teachers || [],
    governingBody: portal.governingBody || { institutionName: '', tenure: '', members: [] },
    gallery: portal.gallery || [],
    galleryIntervalSec: portal.galleryIntervalSec || 12,
    academic: {
      routines: portal.routines || [],
      syllabus: portal.syllabus || [],
      fees: portal.fees || [],
      registrations: portal.registrations || [],
      studentStats: portal.studentStats || [],
    },
    coCurricularClubs: getActiveCoCurricularClubs(portal),
    institutionHighlights: getActiveInstitutionHighlights(portal),
    highlightTypes: HIGHLIGHT_TYPES,
  };

  if (isAdmin) {
    payload.admissions = portal.admissions || [];
    payload.excelState = serializeExcelState(excelStore, portal);
  }

  res.setHeader('Cache-Control', 'no-store');
  res.json(payload);
});

app.get('/api/portal/curriculum', (req, res) => {
  const portal = loadPortalStore();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    academicClasses: getActiveAcademicClasses(portal),
    academicSubjects: getActiveAcademicSubjects(portal),
    classMap: buildDynamicClassMap(portal),
  });
});

app.get(['/about', '/about.php'], (req, res) => {
  res.render('about', {
    pageTitle: 'আমাদের সম্পর্কে - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.get(['/teacher-list', '/teacher-list.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('teacher-list', {
    pageTitle: 'শিক্ষক কর্মচারী- নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    teachers: portal.teachers || [],
  });
});

app.get(['/contact', '/contact.php'], (req, res) => {
  res.render('contact', {
    pageTitle: 'যোগাযোগ - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.get(['/student', '/student.php'], (req, res) => {
  res.render('student', {
    pageTitle: 'ছাত্র ছাত্রী - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.get(['/governingbody', '/governingbody.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('governingbody', {
    pageTitle: 'গভর্নিং বডি- নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    governingBody: portal.governingBody || { institutionName: '', tenure: '', members: [] },
    convertToBengali,
  });
});

app.get(['/morehistory', '/morehistory.php'], (req, res) => {
  res.render('morehistory', {
    pageTitle: 'প্রতিষ্ঠানের ইতিহাস - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.get(['/presidentspeech', '/presidentspeech.php'], (req, res) => {
  res.render('presidentspeech', {
    pageTitle: 'সভাপতির বাণী- নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.get(['/principalspeech', '/principalspeech.php'], (req, res) => {
  res.render('principalspeech', {
    pageTitle: 'অধ্যক্ষের বাণী - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.get(['/calendar', '/calendar.php'], (req, res) => {
  res.render('calendar', {
    pageTitle: 'শিক্ষাপঞ্জি ও ক্যালেন্ডার ২০২৬ - নলতা আহছানিয়া দারুল উলুম ফাজিল (ডিগ্রী) মাদ্রাসা',
  });
});

app.get(['/holidays', '/holidays.php'], (req, res) => {
  res.render('holidays', {
    pageTitle: 'শিক্ষাপঞ্জি ও ক্যালেন্ডার - নলতা আহছানিয়া দারুল উলুম ফাজিল (ডিগ্রী) মাদ্রাসা',
  });
});

app.get(['/fees', '/fees.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('fees', {
    pageTitle: 'ফি পরিশোধ - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    feesList: portal.fees || [],
  });
});

app.get(['/registration', '/registration.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('registration', {
    pageTitle: 'রেজিস্ট্রেশন - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    registrations: portal.registrations || [],
  });
});

app.get(['/routine', '/routine.php', '/classroutine.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('routine', {
    pageTitle: 'ক্লাস রুটিন- নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    routines: portal.routines || [],
  });
});

app.get(['/student-info', '/student-info.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('student-info', {
    pageTitle: 'ছাত্র- ছাত্রী সংখ্যা- নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    studentStats: portal.studentStats || [],
    convertToBengali,
  });
});

app.get(['/syllabus', '/syllabus.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('syllabus', {
    pageTitle: 'সিলেবাস - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    syllabusList: portal.syllabus || [],
  });
});

app.get(['/print-form', '/print-form.php'], (req, res) => {
  res.render('print-form', {
    pageTitle: 'ভর্তি ফরম প্রিন্ট - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.get(['/view_notice', '/view_notice.php'], (req, res) => {
  if (req.query.offline_shell === '1') {
    return res.render('view_notice', {
      noticeId: '',
      subject: 'নোটিশ লোড হচ্ছে...',
      date: '',
      description: '',
      missingOnServer: true,
    });
  }

  const noticeId = parseInt(String(req.query.id || '0'), 10);
  if (!noticeId) {
    return res.redirect('/index.php');
  }

  const portal = loadPortalStore();
  const row = (portal.notices || []).find((n) => n.id === noticeId);
  if (!row) {
    return res.render('view_notice', {
      noticeId,
      subject: 'নোটিশ পাওয়া যায়নি',
      date: '',
      description: `নোটিশটি পাওয়া যায়নি। আইডি: ${noticeId}`,
      missingOnServer: true,
    });
  }

  const extLink = String(row.link || '').trim();
  if (extLink && extLink !== '#' && /^https?:\/\//i.test(extLink)) {
    return res.redirect(extLink);
  }

  res.render('view_notice', {
    noticeId,
    subject: row.subject,
    date: row.notice_date,
    description: row.description || 'এই নোটিশটির কোনো বিস্তারিত বর্ণনা পাওয়া যায়নি।',
    missingOnServer: false,
  });
});

app.get(['/merit-list', '/merit-list.php'], async (req, res) => {
  const selectedClass = String(req.query.class_id || '');
  const selectedExamId = String(req.query.exam_id || '');
  const selectedYear = normalizeYearKey(req.query.year || '');
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  const activeClassMap = buildDynamicClassMap(portal);
  const allUploadedExams = getUploadedExamsSummary(excelStore, { activeClassMap, portal });
  const availableYears = getAvailableExamYears(excelStore, activeClassMap, allUploadedExams, portal);
  const uploadedExams = selectedYear
    ? allUploadedExams.filter((ex) => normalizeYearKey(ex.year) === selectedYear)
    : allUploadedExams;
  const uploadedClassIds = uploadedExams
    .map((ex) => String(ex.classId || '').trim())
    .filter(Boolean);

  let selectedName = '';
  let selectedExamTitle = '';
  let meritData = [];
  let scienceMeritData = [];
  let otherMeritData = [];
  let sourceType = 'csv';

  const viewerIsAdmin = Boolean(getValidAdminSession(req));
  const activeExId = String(excelStore.results?.activeExamId || '');
  const findExamForClassAndYear = (clsQuery, yearKey) => {
    const normSel = normalizeClassInput(clsQuery, activeClassMap);
    const matches = Object.values(excelStore.results?.exams || {}).filter((ex) => {
      if (!isExamPublished(ex)) return false;
      if (ex.classId && Object.keys(activeClassMap).length > 0 && !Object.prototype.hasOwnProperty.call(activeClassMap, String(ex.classId))) return false;
      if (yearKey && normalizeYearKey(ex.year || '২০২৬') !== yearKey) return false;
      if (String(ex.classId) === String(clsQuery)) return true;
      const exNorm = normalizeClassInput(ex.className || ex.classId || '', activeClassMap);
      return Boolean(normSel.key && exNorm.key && normSel.key === exNorm.key);
    });
    matches.sort((a, b) => {
      if (a.id === activeExId) return -1;
      if (b.id === activeExId) return 1;
      const ya = parseInt(bnToEnNumber(a.year || ''), 10) || 0;
      const yb = parseInt(bnToEnNumber(b.year || ''), 10) || 0;
      if (yb !== ya) return yb - ya;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    return matches[0] || null;
  };

  let matchedExcelExam = null;
  if (selectedExamId && excelStore.results?.exams?.[selectedExamId]) {
    const candidate = excelStore.results.exams[selectedExamId];
    const clsAllowed = !candidate.classId || Object.prototype.hasOwnProperty.call(activeClassMap, String(candidate.classId));
    if ((isExamPublished(candidate) && clsAllowed) || (viewerIsAdmin && Array.isArray(candidate.rows) && candidate.rows.length > 0)) {
      if (selectedYear && normalizeYearKey(candidate.year || '২০২৬') !== selectedYear) {
        matchedExcelExam = findExamForClassAndYear(candidate.classId || candidate.className || '', selectedYear);
      } else {
        matchedExcelExam = candidate;
      }
    }
  } else if (selectedClass.startsWith('excel:')) {
    const eid = selectedClass.slice(6);
    const candidate = excelStore.results?.exams?.[eid];
    const clsAllowed = !candidate?.classId || Object.prototype.hasOwnProperty.call(activeClassMap, String(candidate.classId));
    if (candidate && ((isExamPublished(candidate) && clsAllowed) || (viewerIsAdmin && Array.isArray(candidate.rows) && candidate.rows.length > 0))) {
      if (selectedYear && normalizeYearKey(candidate.year || '২০২৬') !== selectedYear) {
        matchedExcelExam = findExamForClassAndYear(candidate.classId || candidate.className || '', selectedYear);
      } else {
        matchedExcelExam = candidate;
      }
    }
  } else if (selectedClass !== '') {
    matchedExcelExam = findExamForClassAndYear(selectedClass, selectedYear);
  }

  const mapComputedMeritItem = (item) => ({
    name: item.name || '—',
    displayName: item.displayName || formatStudentNameWithGroup(item.name || '—', item.isScience),
    isScience: Boolean(item.isScience),
    groupLabel: item.groupLabel || (item.isScience ? 'বিজ্ঞান' : 'সাধারণ'),
    roll: item.roll,
    total: item.totalObtained,
    fullMarks: item.totalFullMarks,
    pct: item.percentage,
    gpa: item.gpa,
    gpaWithoutOptional: item.gpaWithoutOptional ?? item.gpa,
    isBoardExam: Boolean(item.isBoardExam),
    hasOptionalSubject: Boolean(item.hasOptionalSubject),
    optionalBonus: item.optionalBonus || 0,
    fail: item.failCount,
    absent: item.allAbsent,
    isPromoted: item.isPromoted,
    status: item.status,
    statusBn: item.statusBn,
    meritRank: item.meritRank,
  });

  if (matchedExcelExam && Array.isArray(matchedExcelExam.rows) && matchedExcelExam.rows.length > 0) {
    sourceType = 'excel';
    selectedName = formatClassLabel(matchedExcelExam.className, matchedExcelExam.classId, activeClassMap);
    const exName = String(matchedExcelExam.examName || 'বার্ষিক পরীক্ষা').trim();
    const exYear = String(matchedExcelExam.year || '').trim();
    selectedExamTitle = `শ্রেণি: ${selectedName} · ${exName}${exYear ? ` (${exYear})` : ''}`;
    const computed = computeResultSheet(matchedExcelExam, portal);
    scienceMeritData = (computed.scienceMeritList || []).map(mapComputedMeritItem);
    otherMeritData = (computed.otherMeritList || []).map(mapComputedMeritItem);
    meritData = [...otherMeritData, ...scienceMeritData];
  } else if (selectedClass !== '' && Object.prototype.hasOwnProperty.call(activeClassMap, selectedClass) && (!selectedYear || selectedYear === '2026')) {
    selectedName = formatClassLabel(activeClassMap[selectedClass].name, selectedClass, activeClassMap);
    selectedExamTitle = `শ্রেণি: ${selectedName} · বার্ষিক পরীক্ষার মেধাতালিকা (২০২৬)`;
    const gid = activeClassMap[selectedClass].gid;
    if (gid) {
      const csvUrl = `https://docs.google.com/spreadsheets/d/e/2PACX-1vSYfZ7IOoN4gbjjSgT02E1ugUQvhPmL39Ch4gJns0GGbb9OrCO4Wm9hdmbpPaEerRC5m2S0-WOJQcV4/pub?output=csv&gid=${gid}`;

      try {
        const response = await fetch(csvUrl);
        if (response.ok) {
          const csvText = await response.text();
          const rows = parseCsv(csvText);
          if (rows.length > 1) {
            const syntheticExam = buildCsvSyntheticExam(selectedClass, activeClassMap[selectedClass].name, rows);
            const computed = computeResultSheet(syntheticExam, portal);
            scienceMeritData = (computed.scienceMeritList || []).map(mapComputedMeritItem);
            otherMeritData = (computed.otherMeritList || []).map(mapComputedMeritItem);
            meritData = [...otherMeritData, ...scienceMeritData];
          }
        }
      } catch (err) {
        console.warn('Failed to fetch merit list CSV:', err.message);
      }
    }
  } else if (selectedClass !== '' && selectedYear) {
    const fallbackClsKey = selectedClass.startsWith('excel:')
      ? String(excelStore.results?.exams?.[selectedClass.slice(6)]?.classId || '')
      : selectedClass;
    if (fallbackClsKey && activeClassMap[fallbackClsKey]) {
      selectedName = formatClassLabel(activeClassMap[fallbackClsKey].name, fallbackClsKey, activeClassMap);
      selectedExamTitle = `শ্রেণি: ${selectedName} · সাল: ${convertToBengali(selectedYear)}`;
    }
  }

  const resolvedMeritClassKey = matchedExcelExam?.classId
    ? String(matchedExcelExam.classId)
    : (Object.prototype.hasOwnProperty.call(activeClassMap, selectedClass)
      ? selectedClass
      : (normalizeClassInput(selectedClass.replace(/^excel:(?:exam_class_)?/i, ''), activeClassMap).key || ''));

  const selectedExamYear = matchedExcelExam
    ? normalizeYearKey(matchedExcelExam.year || '২০২৬')
    : (selectedYear || '');

  res.render('merit-list', {
    pageTitle: 'শ্রেণি ভিত্তিক মেধা তালিকা - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    classMap: activeClassMap,
    uploadedExams,
    allUploadedExams,
    availableYears,
    uploadedClassIds,
    selectedClass,
    selectedYear,
    selectedExamYear,
    selectedClassKey: resolvedMeritClassKey,
    selectedExamId: matchedExcelExam ? matchedExcelExam.id : selectedExamId,
    selectedName,
    selectedExamTitle,
    sourceType,
    meritData,
    scienceMeritData,
    otherMeritData,
    convertToBengali,
  });
});

// Unified Admin Panel & Dashboard route (password-protected)
app.all(['/dashboard', '/dashboard.php', '/admin', '/admin.php', '/admin-panel', '/admin-panel.php'], requireAdminPage, (req, res) => {
  const institutionName = 'নলতা আহছানিয়া দারুল উলুম ফাজিল (ডিগ্রী) মাদ্রাসা';
  const store = loadExcelStore();
  const portal = loadPortalStore();
  const noticesCount = (portal.notices || []).filter((n) => n.type === 'notice').length;
  const excelStudentsCount = (store.students?.rows || []).length;
  const excelExamsCount = Object.values(store.results?.exams || {}).filter((e) => (e.rows || []).length > 0).length;
  const excelDocsCount = (store.documents?.rows || []).length;
  const teachersCount = (portal.teachers || []).length;
  const governingBodyCount = (portal.governingBody?.members || []).length;
  const galleryCount = (portal.gallery || []).length;
  const admissionsCount = (portal.admissions || []).length;
  const routinesCount = (portal.routines || []).length;
  const syllabusCount = (portal.syllabus || []).length;
  const feesCount = (portal.fees || []).length;
  const registrationsCount = (portal.registrations || []).length;
  const studentStatsCount = (portal.studentStats || []).length;
  const activeClassesList = getActiveAcademicClasses(portal);
  const activeSubjectsList = getActiveAcademicSubjects(portal);
  const activeClassesCount = activeClassesList.length;
  const activeSubjectsCount = activeSubjectsList.length;
  const tStore = loadTeacherPortalStore();
  const specialCareActiveCount = (tStore.specialCareStudents || []).filter((x) => x.status !== 'resolved').length;
  const coCurricularCount = getActiveCoCurricularClubs(portal).length;
  const highlightsActiveCount = getActiveInstitutionHighlights(portal).length;

  const categories = [
    { id: 'all', label: 'সব ক্যাটাগরি', icon: 'grid-menu' },
    { id: 'students', label: 'শিক্ষার্থী, ভর্তি ও পরিচিতি', icon: 'grad-cap' },
    { id: 'results', label: 'ফলাফল, মেধা ও প্রিন্ট (A4)', icon: 'award' },
    { id: 'academic', label: 'পাঠ্যক্রম, রুটিন ও একাডেমিক', icon: 'book-open' },
    { id: 'institute', label: 'প্রতিষ্ঠান, নোটিশ ও প্রশাসন', icon: 'building' },
    { id: 'accounting', label: 'হিসাব ও অর্থ', icon: 'coins' },
  ];

  const modules = [
    {
      id: 'excel-students',
      category: 'students',
      label: 'শিক্ষার্থী তথ্য',
      meta: `${convertToBengali(excelStudentsCount)} জন শিক্ষার্থী`,
      icon: 'grad-cap',
      tone: 'ic-green',
      src: '/excel-studio.php?embed=1&tab=students&hideTabs=1',
    },
    {
      id: 'admissions',
      category: 'students',
      label: 'ভর্তি আবেদন ও ফরম',
      meta: `${convertToBengali(admissionsCount)}টি আবেদন`,
      icon: 'user-plus',
      tone: 'ic-indigo',
      src: '/admin-admissions.php?embed=1',
    },
    {
      id: 'student-search',
      category: 'students',
      label: 'শিক্ষার্থী প্রোফাইল ও সনদ',
      meta: 'তথ্য, প্রত্যায়ন ও প্রশংসা পত্র',
      icon: 'id-card-search',
      tone: 'ic-teal',
      src: '/student-search.php?embed=1',
    },
    {
      id: 'id-card',
      category: 'students',
      label: 'শিক্ষার্থী আইডি কার্ড',
      meta: 'আইডি কার্ড প্রিন্ট',
      icon: 'id-badge',
      tone: 'ic-teal',
      src: '/id-card.php?embed=1',
    },
    {
      id: 'special-care',
      category: 'students',
      label: 'স্পেশাল কেয়ার স্টুডেন্ট',
      meta: `${convertToBengali(specialCareActiveCount)} জন`,
      icon: 'special-care',
      tone: 'ic-rose',
      src: '/admin-special-care.php?embed=1',
    },
    {
      id: 'student-stats',
      category: 'students',
      label: 'ছাত্র-ছাত্রী সংখ্যা',
      meta: `${convertToBengali(studentStatsCount)}টি স্তর`,
      icon: 'bar-chart',
      tone: 'ic-indigo',
      src: '/admin-academic.php?embed=1&section=studentStats&single=1',
    },
    {
      id: 'excel-results',
      category: 'results',
      label: 'রেজাল্ট শিট ও GPA',
      meta: `${convertToBengali(excelExamsCount)}টি শ্রেণির শিট`,
      icon: 'calculator',
      tone: 'ic-amber',
      src: '/excel-studio.php?embed=1&tab=results&hideTabs=1',
    },
    {
      id: 'result-portal',
      category: 'results',
      label: 'অনলাইন ফলাফল ও মার্কশিট',
      meta: 'মার্কশিট ও প্রিন্ট',
      icon: 'award',
      tone: 'ic-green',
      src: '/result.php?embed=1',
    },
    {
      id: 'merit-portal',
      category: 'results',
      label: 'মেধা তালিকা',
      meta: 'শ্রেণি ভিত্তিক মেধাক্রম',
      icon: 'trophy',
      tone: 'ic-amber',
      src: '/merit-list.php?embed=1',
    },
    {
      id: 'admit-card',
      category: 'results',
      label: 'এডমিট কার্ড',
      meta: 'প্রবেশপত্র ও প্রিন্ট',
      icon: 'id-card',
      tone: 'ic-blue',
      src: '/admit.php?embed=1',
    },
    {
      id: 'a4-studio',
      category: 'results',
      label: 'ডকুমেন্ট ও প্রিন্ট (A4)',
      meta: 'মার্কশিট, আইডি ও সনদ',
      icon: 'printer',
      tone: 'ic-indigo',
      src: '/excel-studio.php?embed=1&tab=docstudio&hideTabs=1',
    },
    {
      id: 'curriculum',
      category: 'academic',
      label: 'শ্রেণি, বিষয় ও সাল',
      meta: `${convertToBengali(activeClassesCount)} শ্রেণি · ${convertToBengali(activeSubjectsCount)} বিষয় · ${convertToBengali(getActiveAcademicYears(portal).length)} সাল`,
      icon: 'book-open',
      tone: 'ic-green',
      src: '/admin-curriculum.php?embed=1',
    },
    {
      id: 'clubs',
      category: 'academic',
      label: 'ক্লাব, স্কাউট ও সহশিক্ষা',
      meta: `${convertToBengali(coCurricularCount)}টি সংগঠন`,
      icon: 'clubs-hub',
      tone: 'ic-teal',
      src: '/admin-clubs.php?embed=1',
    },
    {
      id: 'routine',
      category: 'academic',
      label: 'ক্লাস রুটিন',
      meta: `${convertToBengali(routinesCount)}টি সারি`,
      icon: 'clock',
      tone: 'ic-slate',
      src: '/admin-academic.php?embed=1&section=routines&single=1',
    },
    {
      id: 'syllabus',
      category: 'academic',
      label: 'সিলেবাস',
      meta: `${convertToBengali(syllabusCount)}টি শ্রেণি`,
      icon: 'book-open',
      tone: 'ic-green',
      src: '/admin-academic.php?embed=1&section=syllabus&single=1',
    },
    {
      id: 'registrations',
      category: 'academic',
      label: 'বোর্ড রেজিস্ট্রেশন',
      meta: `${convertToBengali(registrationsCount)}টি কার্যক্রম`,
      icon: 'clipboard-check',
      tone: 'ic-blue',
      src: '/admin-academic.php?embed=1&section=registrations&single=1',
    },
    {
      id: 'fees',
      category: 'academic',
      label: 'বেতন ও ফি কাঠামো',
      meta: `${convertToBengali(feesCount)}টি খাত`,
      icon: 'wallet',
      tone: 'ic-amber',
      src: '/admin-academic.php?embed=1&section=fees&single=1',
    },
    {
      id: 'notices',
      category: 'institute',
      label: 'নোটিশ ও হেডলাইন',
      meta: `${convertToBengali(noticesCount)}টি নোটিশ`,
      icon: 'megaphone',
      tone: 'ic-blue',
      src: '/add_notice.php?embed=1',
    },
    {
      id: 'teachers',
      category: 'institute',
      label: 'শিক্ষক ও কর্মচারী',
      meta: `${convertToBengali(teachersCount)} জন`,
      icon: 'chalkboard',
      tone: 'ic-teal',
      src: '/admin-teachers.php?embed=1',
    },
    {
      id: 'governing-body',
      category: 'institute',
      label: 'গভর্নিং বডি এডিট',
      meta: `${convertToBengali(governingBodyCount)} জন সদস্য`,
      icon: 'users',
      tone: 'ic-blue',
      src: '/admin-governingbody.php?embed=1',
    },
    {
      id: 'gallery',
      category: 'institute',
      label: 'গ্যালারি (হোম ছবি)',
      meta: `${convertToBengali(galleryCount)}টি ছবি`,
      icon: 'image',
      tone: 'ic-amber',
      src: '/admin-gallery.php?embed=1',
    },
    {
      id: 'highlights',
      category: 'institute',
      label: 'ঐতিহ্য, গৌরব ও কৃতি শিক্ষার্থী',
      meta: `${convertToBengali(highlightsActiveCount)}টি আইটেম`,
      icon: 'trophy',
      tone: 'ic-amber',
      src: '/admin-highlights.php?embed=1',
    },
    {
      id: 'accounting-entry',
      category: 'accounting',
      label: 'দৈনিক হিসাব এন্ট্রি',
      meta: 'আয় ও ব্যয়',
      icon: 'coins',
      tone: 'ic-teal',
      src: '/accounting_entry.php?embed=1',
    },
    {
      id: 'accounting-report',
      category: 'accounting',
      label: 'আর্থিক রিপোর্ট',
      meta: 'মাসিক ও বার্ষিক',
      icon: 'pie-chart',
      tone: 'ic-slate',
      src: '/accounting_report.php?embed=1',
    },
  ];

  const summaryStats = [
    { label: 'শিক্ষার্থী (Excel)', value: convertToBengali(excelStudentsCount), feature: 'excel-students' },
    { label: 'সক্রিয় শ্রেণি ও বিষয়', value: `${convertToBengali(activeClassesCount)} / ${convertToBengali(activeSubjectsCount)}`, feature: 'curriculum' },
    { label: 'পরীক্ষার শিট', value: convertToBengali(excelExamsCount), feature: 'excel-results' },
    { label: 'শিক্ষার্থী আইডি কার্ড', value: 'প্রস্তুত ও প্রিন্ট', feature: 'id-card' },
    { label: 'A4 প্রিন্ট ও সনদ', value: convertToBengali(excelStudentsCount || excelDocsCount), feature: 'a4-studio' },
    { label: 'সক্রিয় নোটিশ', value: convertToBengali(noticesCount), feature: 'notices' },
    { label: 'ভর্তি আবেদন', value: convertToBengali(admissionsCount), feature: 'admissions' },
    { label: 'শিক্ষক-কর্মচারী', value: convertToBengali(teachersCount), feature: 'teachers' },
  ];

  const requestedFeature = req.query.feature ? String(req.query.feature) : '';
  const activeMod = modules.find((m) => m.id === requestedFeature) || null;
  const activeFeature = activeMod ? activeMod.id : '';
  const requestedTab = req.query.tab ? String(req.query.tab) : '';
  const activeTab = activeMod
    ? activeMod.category
    : (categories.some((c) => c.id === requestedTab) ? requestedTab : 'all');

  res.render('dashboard', {
    institutionName,
    categories,
    modules,
    summaryStats,
    activeFeature,
    activeTab,
  });
});

app.get(['/admin-curriculum', '/admin-curriculum.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  const reqTab = String(req.query.tab || '').trim();
  const initialTab = ['classes', 'years'].includes(reqTab) ? reqTab : 'subjects';
  res.render('admin-curriculum', {
    academicClasses: portal.academicClasses || [],
    academicSubjects: portal.academicSubjects || [],
    academicYears: portal.academicYears || [],
    initialTab,
  });
});

app.get('/api/admin/curriculum', requireAdminApi, (req, res) => {
  const portal = loadPortalStore();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    academicClasses: portal.academicClasses || [],
    academicSubjects: portal.academicSubjects || [],
    academicYears: portal.academicYears || [],
    activeAcademicYears: getActiveAcademicYears(portal),
    classMap: buildDynamicClassMap(portal),
  });
});

app.post('/api/admin/curriculum/classes', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const body = req.body || {};
  const originalId = body.originalId ? String(body.originalId).trim() : '';
  const name = String(body.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'শ্রেণির নাম আবশ্যক।' });
  }
  let rawId = String(body.id || '').trim();
  if (!rawId) {
    rawId = originalId || bnToEnNumber(name).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || `cls_${Date.now()}`;
  }
  const list = Array.isArray(portal.academicClasses) ? portal.academicClasses.map((c, idx) => normalizeCurriculumClass(c, idx)) : [];
  const duplicate = list.find((c) => c.id === rawId && c.id !== originalId);
  if (duplicate) {
    return res.status(400).json({ error: `"${rawId}" শ্রেণি কোডটি ইতিমধ্যে ব্যবহৃত হয়েছে।` });
  }
  const nextClass = normalizeCurriculumClass({
    id: rawId,
    name,
    gid: body.gid || '',
    order: body.order,
    active: body.active !== false,
  }, list.length);

  const editIdx = originalId
    ? list.findIndex((c) => c.id === originalId)
    : list.findIndex((c) => c.id === rawId);
  if (editIdx !== -1) {
    list[editIdx] = nextClass;
  } else {
    list.push(nextClass);
  }
  list.sort((a, b) => a.order - b.order);
  portal.academicClasses = list;

  // Migrate subject assignments if class ID changed
  if (originalId && originalId !== rawId && Array.isArray(portal.academicSubjects)) {
    portal.academicSubjects = portal.academicSubjects.map((sub, idx) => {
      const s = normalizeCurriculumSubject(sub, idx);
      const nextIds = s.classIds.map((cid) => (cid === originalId ? rawId : cid));
      const nextCfm = { ...(s.classFullMarks || {}) };
      if (Object.prototype.hasOwnProperty.call(nextCfm, originalId)) {
        nextCfm[rawId] = nextCfm[originalId];
        delete nextCfm[originalId];
      }
      return { ...s, classIds: Array.from(new Set(nextIds)), classFullMarks: nextCfm };
    });
  }

  savePortalStore(portal);
  res.json({
    ok: true,
    message: editIdx !== -1 ? 'শ্রেণি সফলভাবে আপডেট হয়েছে।' : 'নতুন শ্রেণি যোগ করা হয়েছে।',
    academicClasses: portal.academicClasses,
    academicSubjects: portal.academicSubjects,
    classMap: buildDynamicClassMap(portal),
  });
});

app.delete('/api/admin/curriculum/classes/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const targetId = String(req.params.id || '').trim();
  const portal = loadPortalStore();
  portal.academicClasses = (portal.academicClasses || [])
    .filter((c) => String(c.id) !== targetId)
    .map((c, idx) => normalizeCurriculumClass(c, idx));

  // Safely clean removed class from subjects without accidentally turning class-specific subjects into all-class
  portal.academicSubjects = (portal.academicSubjects || []).map((sub, idx) => {
    const s = normalizeCurriculumSubject(sub, idx);
    if (!s.classIds.includes(targetId)) {
      if (s.classFullMarks && Object.prototype.hasOwnProperty.call(s.classFullMarks, targetId)) {
        const nextCfm = { ...s.classFullMarks };
        delete nextCfm[targetId];
        return { ...s, classFullMarks: nextCfm };
      }
      return s;
    }
    const remainingIds = s.classIds.filter((cid) => cid !== targetId);
    const nextCfm = { ...(s.classFullMarks || {}) };
    delete nextCfm[targetId];
    return {
      ...s,
      classIds: remainingIds,
      classFullMarks: nextCfm,
      active: remainingIds.length === 0 ? false : s.active,
    };
  });

  savePortalStore(portal);
  res.json({
    ok: true,
    academicClasses: portal.academicClasses,
    academicSubjects: portal.academicSubjects,
    classMap: buildDynamicClassMap(portal),
  });
});

app.post('/api/admin/curriculum/subjects', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const body = req.body || {};
  const name = String(body.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'বিষয়ের নাম আবশ্যক।' });
  }
  const fullMarks = Number(body.fullMarks);
  if (!Number.isFinite(fullMarks) || fullMarks < 5 || fullMarks > 500) {
    return res.status(400).json({ error: 'পূর্ণমান ৫ থেকে ৫০০ এর মধ্যে হতে হবে।' });
  }
  const list = Array.isArray(portal.academicSubjects)
    ? portal.academicSubjects.map((s, idx) => normalizeCurriculumSubject(s, idx))
    : [];

  const reqId = body.id ? String(body.id).trim() : '';
  const id = reqId || `sub_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  const nextSub = normalizeCurriculumSubject({
    id,
    name,
    code: String(body.code || '').trim(),
    order: body.order,
    fullMarks,
    passMarks: body.passMarks,
    isOptional: Boolean(body.isOptional),
    active: body.active !== false,
    classIds: Array.isArray(body.classIds) ? body.classIds : [],
    classFullMarks: body.classFullMarks && typeof body.classFullMarks === 'object' ? body.classFullMarks : {},
  }, list.length);

  const editIdx = reqId ? list.findIndex((s) => s.id === reqId) : -1;
  if (editIdx !== -1) {
    list[editIdx] = nextSub;
  } else {
    list.push(nextSub);
  }
  list.sort((a, b) => a.order - b.order);
  portal.academicSubjects = list;
  savePortalStore(portal);

  res.json({
    ok: true,
    message: editIdx !== -1 ? 'বিষয় ও পূর্ণমান আপডেট হয়েছে।' : 'নতুন বিষয় ও পূর্ণমান যোগ করা হয়েছে।',
    academicSubjects: portal.academicSubjects,
    academicClasses: portal.academicClasses,
  });
});

app.delete('/api/admin/curriculum/subjects/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const targetId = String(req.params.id || '').trim();
  const portal = loadPortalStore();
  portal.academicSubjects = (portal.academicSubjects || [])
    .filter((s) => String(s.id) !== targetId)
    .map((s, idx) => normalizeCurriculumSubject(s, idx));
  savePortalStore(portal);
  res.json({
    ok: true,
    academicSubjects: portal.academicSubjects,
    academicClasses: portal.academicClasses,
  });
});

app.post('/api/admin/curriculum/years', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const body = req.body || {};
  const rawInput = String(body.key || body.year || body.label || '').trim();
  const digits = bnToEnNumber(rawInput).match(/\d{4}/)?.[0] || '';
  const numYear = Number.parseInt(digits, 10);
  if (!digits || Number.isNaN(numYear) || numYear < 1990 || numYear > 2099) {
    return res.status(400).json({ error: 'সঠিক ৪ অঙ্কের শিক্ষাবর্ষ/সাল দিন (১৯৯০ থেকে ২০৯৯ এর মধ্যে, যেমন: ২০২৭)।' });
  }

  let list = Array.isArray(portal.academicYears)
    ? portal.academicYears.map((y) => normalizeCurriculumYear(y)).filter(Boolean)
    : [];
  const existingIdx = list.findIndex((y) => y.key === digits);
  const existingItem = existingIdx !== -1 ? list[existingIdx] : null;
  const nextIsCurrent = body.isCurrent !== undefined ? Boolean(body.isCurrent) : Boolean(existingItem?.isCurrent);
  const nextActive = nextIsCurrent ? true : (body.active !== undefined ? Boolean(body.active) : true);

  const nextItem = normalizeCurriculumYear({
    key: digits,
    label: convertToBengali(digits),
    active: nextActive,
    isCurrent: nextIsCurrent,
  });

  if (existingIdx !== -1) {
    list[existingIdx] = nextItem;
  } else {
    list.push(nextItem);
  }

  if (nextIsCurrent) {
    list = list.map((y) => (y.key === digits ? { ...y, active: true, isCurrent: true } : { ...y, isCurrent: false }));
  }

  const activeList = list.filter((y) => y.active !== false);
  if (activeList.length === 0) {
    return res.status(400).json({ error: 'কমপক্ষে একটি সক্রিয় শিক্ষাবর্ষ/সাল চালু থাকতে হবে।' });
  }

  list.sort((a, b) => Number(b.key) - Number(a.key));
  if (!list.some((y) => y.active !== false && y.isCurrent)) {
    const firstActive = list.find((y) => y.active !== false);
    if (firstActive) firstActive.isCurrent = true;
  }

  portal.academicYears = list;
  savePortalStore(portal);

  res.json({
    ok: true,
    message: existingIdx !== -1
      ? `${convertToBengali(digits)} সাল সফলভাবে আপডেট হয়েছে।`
      : `${convertToBengali(digits)} সাল সফলভাবে যুক্ত হয়েছে।`,
    academicYears: portal.academicYears,
    activeAcademicYears: getActiveAcademicYears(portal),
    academicClasses: portal.academicClasses,
    academicSubjects: portal.academicSubjects,
  });
});

app.delete('/api/admin/curriculum/years/:key', requireAdminApi, verifySameOrigin, (req, res) => {
  const digits = bnToEnNumber(String(req.params.key || '').trim()).match(/\d{4}/)?.[0] || '';
  if (!digits) {
    return res.status(400).json({ error: 'সঠিক সাল নির্বাচন করুন।' });
  }
  const portal = loadPortalStore();
  let list = Array.isArray(portal.academicYears)
    ? portal.academicYears.map((y) => normalizeCurriculumYear(y)).filter(Boolean)
    : [];
  const nextList = list.filter((y) => y.key !== digits);
  if (nextList.filter((y) => y.active !== false).length === 0) {
    return res.status(400).json({ error: 'সর্বশেষ সক্রিয় সাল মুছে ফেলা যাবে না।' });
  }
  nextList.sort((a, b) => Number(b.key) - Number(a.key));
  if (!nextList.some((y) => y.active !== false && y.isCurrent)) {
    const firstActive = nextList.find((y) => y.active !== false);
    if (firstActive) firstActive.isCurrent = true;
  }
  portal.academicYears = nextList;
  savePortalStore(portal);
  res.json({
    ok: true,
    message: `${convertToBengali(digits)} সাল মুছে ফেলা হয়েছে।`,
    academicYears: portal.academicYears,
    activeAcademicYears: getActiveAcademicYears(portal),
  });
});

app.get(['/admin-teachers', '/admin-teachers.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  const tStore = loadTeacherPortalStore();
  const teachers = portal.teachers || [];
  const teacherById = new Map(teachers.map((t) => [String(t.id), t]));
  const accountsMeta = buildTeacherAccountsMeta(teachers, tStore);
  const leaveRequests = (tStore.leaveRequests || [])
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .map((lr) => {
      const t = teacherById.get(String(lr.teacherId));
      return {
        ...lr,
        teacherName: t?.name || lr.teacherName || 'অজানা শিক্ষক',
        teacherIndex: t?.index_no || lr.teacherIndex || '—',
        teacherDesignation: t?.designation || '',
      };
    });
  res.render('admin-teachers', {
    teachers,
    accountsMeta,
    leaveRequests,
    academicClasses: getActiveAcademicClasses(portal),
    academicSubjects: getActiveAcademicSubjects(portal),
  });
});

app.post('/api/admin/teacher-account', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const tStore = loadTeacherPortalStore();
  const body = req.body || {};
  const teacherId = String(body.teacherId || '').trim();
  const teacher = (portal.teachers || []).find((t) => String(t.id) === teacherId);
  if (!teacher) {
    return res.status(404).json({ error: 'শিক্ষক পাওয়া যায়নি।' });
  }

  const current = tStore.accounts?.[teacherId] || {};
  const next = { ...current };

  if (body.clearPassword === true) {
    delete next.passwordHash;
  } else if (typeof body.password === 'string' && body.password.trim() !== '') {
    const pw = body.password.trim();
    if (pw.length < 6 || pw.length > 100) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    next.passwordHash = hashTeacherPassword(pw);
  }

  if (Array.isArray(body.assignedClassSubjects)) {
    const activeClasses = getActiveAcademicClasses(portal);
    const enriched = body.assignedClassSubjects.map((entry) => {
      const cid = String(entry?.classId || '').trim();
      const cname = String(entry?.className || '').trim();
      const matched = activeClasses.find((c) => (
        (cid && String(c.id) === cid) ||
        (cname && String(c.name || '').trim().toLowerCase() === cname.toLowerCase())
      ));
      return {
        classId: matched ? String(matched.id) : cid,
        className: matched ? String(matched.name || '').trim() : cname,
        subjects: Array.isArray(entry?.subjects) ? entry.subjects : [],
      };
    });
    const normalizedRules = normalizeClassSubjectRules(enriched);
    next.assignedClassSubjects = normalizedRules;
    next.assignedClasses = normalizedRules.map((r) => r.className || r.classId).filter(Boolean);
    const subSet = new Set();
    const derivedSubs = [];
    for (const r of normalizedRules) {
      for (const s of r.subjects) {
        const k = s.toLowerCase();
        if (!subSet.has(k)) {
          subSet.add(k);
          derivedSubs.push(s);
        }
      }
    }
    next.assignedSubjects = derivedSubs;
  } else {
    if (Array.isArray(body.assignedSubjects)) {
      next.assignedSubjects = body.assignedSubjects.map((s) => String(s || '').trim()).filter(Boolean);
    } else if (typeof body.assignedSubjects === 'string') {
      next.assignedSubjects = body.assignedSubjects.split(/[,|\n]+/).map((s) => s.trim()).filter(Boolean);
    }

    if (Array.isArray(body.assignedClasses)) {
      next.assignedClasses = body.assignedClasses.map((s) => String(s || '').trim()).filter(Boolean);
    } else if (typeof body.assignedClasses === 'string') {
      next.assignedClasses = body.assignedClasses.split(/[,|\n]+/).map((s) => s.trim()).filter(Boolean);
    }
  }

  if (body.casualLeaveQuota !== undefined) {
    const q = Number.parseInt(bnToEnNumber(String(body.casualLeaveQuota)), 10);
    if (!Number.isNaN(q) && q >= 1 && q <= 60) {
      next.casualLeaveQuota = q;
    }
  }

  if (typeof body.marksAccess === 'string') {
    const mode = body.marksAccess.trim().toLowerCase();
    if (['auto', 'all', 'assigned'].includes(mode)) {
      next.marksAccess = mode;
    }
  }

  if (body.isActive !== undefined) {
    next.isActive = Boolean(body.isActive);
  } else if (next.isActive === undefined) {
    next.isActive = true;
  }

  next.updatedAt = new Date().toISOString();
  tStore.accounts[teacherId] = next;
  saveTeacherPortalStore(tStore);

  if (!next.isActive) {
    for (const [sid, sess] of teacherSessions.entries()) {
      if (String(sess.teacherId) === teacherId) teacherSessions.delete(sid);
    }
  }

  res.json({
    ok: true,
    message: 'শিক্ষকের অ্যাকাউন্ট ও দায়িত্ব সফলভাবে আপডেট করা হয়েছে।',
    accountsMeta: buildTeacherAccountsMeta(portal.teachers || [], tStore),
  });
});

app.post('/api/admin/teacher-leaves/:id/decision', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const status = String(req.body?.status || '').trim();
  const adminNote = String(req.body?.adminNote || '').trim();
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'সঠিক সিদ্ধান্ত নির্বাচন করুন (অনুমোদিত বা বাতিল)।' });
  }
  const tStore = loadTeacherPortalStore();
  const idx = (tStore.leaveRequests || []).findIndex((l) => String(l.id) === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'ছুটির আবেদন পাওয়া যায়নি।' });
  }
  tStore.leaveRequests[idx] = {
    ...tStore.leaveRequests[idx],
    status,
    adminNote,
    decidedAt: new Date().toISOString(),
  };
  saveTeacherPortalStore(tStore);

  const portal = loadPortalStore();
  const teacherById = new Map((portal.teachers || []).map((t) => [String(t.id), t]));
  const leaveRequests = (tStore.leaveRequests || [])
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .map((lr) => {
      const t = teacherById.get(String(lr.teacherId));
      return {
        ...lr,
        teacherName: t?.name || lr.teacherName || 'অজানা শিক্ষক',
        teacherIndex: t?.index_no || lr.teacherIndex || '—',
        teacherDesignation: t?.designation || '',
      };
    });
  res.json({
    ok: true,
    message: status === 'approved' ? 'ছুটির আবেদন অনুমোদন করা হয়েছে।' : 'ছুটির আবেদন নামঞ্জুর করা হয়েছে।',
    leaveRequests,
  });
});

app.post('/api/portal/teachers', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const body = req.body || {};
  const id = body.id ? String(body.id) : `t_${Date.now()}`;
  const item = {
    id,
    name: String(body.name || '').trim(),
    designation: String(body.designation || '').trim(),
    index_no: String(body.index_no || '').trim(),
    subject: String(body.subject || '').trim(),
    mpo_date: String(body.mpo_date || '').trim(),
    mobile: String(body.mobile || '').trim(),
    photo: String(body.photo || 'logo.png').trim() || 'logo.png',
    showInCarousel: true,
  };
  if (!item.name || !item.designation) {
    return res.status(400).json({ error: 'নাম ও পদবি আবশ্যক।' });
  }
  const idx = (portal.teachers || []).findIndex((t) => t.id === id);
  if (idx !== -1) {
    portal.teachers[idx] = item;
  } else {
    portal.teachers.unshift(item);
  }
  savePortalStore(portal);
  res.json({ ok: true, teachers: portal.teachers });
});

app.delete('/api/portal/teachers/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  portal.teachers = (portal.teachers || []).filter((t) => t.id !== String(req.params.id));
  savePortalStore(portal);
  res.json({ ok: true, teachers: portal.teachers });
});

app.get(['/admin-governingbody', '/admin-governingbody.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  res.render('admin-governingbody', {
    governingBody: portal.governingBody || { institutionName: '', tenure: '', members: [] },
  });
});

app.post('/api/portal/governing-body/meta', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const body = req.body || {};
  const institutionName = String(body.institutionName || '').trim();
  const tenure = String(body.tenure || '').trim();
  if (!institutionName || !tenure) {
    return res.status(400).json({ error: 'মাদ্রাসার নাম ও কার্যকাল আবশ্যক।' });
  }
  const current = portal.governingBody || { institutionName: '', tenure: '', members: [] };
  portal.governingBody = {
    institutionName,
    tenure,
    members: Array.isArray(current.members) ? current.members : [],
  };
  savePortalStore(portal);
  res.json({ ok: true, governingBody: portal.governingBody });
});

app.post('/api/portal/governing-body', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const body = req.body || {};
  const current = portal.governingBody || { institutionName: '', tenure: '', members: [] };
  const members = Array.isArray(current.members) ? [...current.members] : [];
  const id = body.id ? String(body.id).trim() : `gb_${Date.now()}`;
  const name = String(body.name || '').trim();
  const designation = String(body.designation || '').trim();
  if (!name || !designation) {
    return res.status(400).json({ error: 'সদস্যের নাম ও পদবী আবশ্যক।' });
  }
  const item = { id, name, designation };
  const existingIdx = members.findIndex((m) => String(m.id) === id);
  const parsedPos = Number.parseInt(body.position, 10);
  if (existingIdx !== -1) {
    if (!Number.isNaN(parsedPos) && parsedPos >= 1) {
      members.splice(existingIdx, 1);
      const insertIdx = Math.min(parsedPos - 1, members.length);
      members.splice(insertIdx, 0, item);
    } else {
      members[existingIdx] = item;
    }
  } else if (!Number.isNaN(parsedPos) && parsedPos >= 1) {
    const insertIdx = Math.min(parsedPos - 1, members.length);
    members.splice(insertIdx, 0, item);
  } else {
    members.push(item);
  }
  portal.governingBody = {
    institutionName: current.institutionName || '',
    tenure: current.tenure || '',
    members,
  };
  savePortalStore(portal);
  res.json({ ok: true, governingBody: portal.governingBody });
});

app.delete('/api/portal/governing-body/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const current = portal.governingBody || { institutionName: '', tenure: '', members: [] };
  portal.governingBody = {
    institutionName: current.institutionName || '',
    tenure: current.tenure || '',
    members: (current.members || []).filter((m) => String(m.id) !== String(req.params.id)),
  };
  savePortalStore(portal);
  res.json({ ok: true, governingBody: portal.governingBody });
});

const GALLERY_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'gallery');
const SAFE_IMAGE_EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function isValidImageSignature(buf, ext) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return false;
  if (ext === '.jpg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === '.png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (ext === '.gif') return buf.slice(0, 4).toString('ascii') === 'GIF8';
  if (ext === '.webp') return buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
  return false;
}

app.get(['/admin-gallery', '/admin-gallery.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  res.render('admin-gallery', {
    gallery: portal.gallery || [],
    galleryIntervalSec: portal.galleryIntervalSec || 12,
  });
});

app.post('/api/portal/gallery', requireAdminApi, verifySameOrigin, upload.single('image'), (req, res) => {
  try {
    const portal = loadPortalStore();
    const caption = String(req.body?.caption || '').trim().slice(0, 140);
    let imageUrl = '';

    if (req.file && req.file.buffer && req.file.buffer.length > 0) {
      const mime = String(req.file.mimetype || '').toLowerCase();
      let ext = SAFE_IMAGE_EXT_BY_MIME[mime] || '';
      if (!ext) {
        const origExt = path.extname(String(req.file.originalname || '')).toLowerCase();
        if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(origExt)) {
          ext = origExt === '.jpeg' ? '.jpg' : origExt;
        }
      }
      if (!ext || !isValidImageSignature(req.file.buffer, ext)) {
        return res.status(400).json({ error: 'সঠিক ছবি ফাইল (JPG, PNG, WEBP বা GIF) আপলোড করুন।' });
      }
      fs.mkdirSync(GALLERY_UPLOAD_DIR, { recursive: true });
      const fileName = `gal_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(GALLERY_UPLOAD_DIR, fileName), req.file.buffer);
      imageUrl = `/uploads/gallery/${fileName}`;
    } else if (req.body?.imageUrl) {
      const sanitized = sanitizeImageUrl(req.body.imageUrl);
      if (!sanitized || sanitized === '/logo.png') {
        return res.status(400).json({ error: 'সঠিক ছবির লিংক বা ফাইল প্রদান করুন।' });
      }
      imageUrl = sanitized;
    } else {
      return res.status(400).json({ error: 'অনুগ্রহ করে একটি ছবি আপলোড করুন অথবা ছবির লিংক দিন।' });
    }

    const item = {
      id: `gal_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      imageUrl,
      caption: caption || 'মাদ্রাসা প্রাঙ্গণ',
      createdAt: new Date().toISOString(),
    };
    portal.gallery = [item, ...(Array.isArray(portal.gallery) ? portal.gallery : [])];
    savePortalStore(portal);
    res.json({
      ok: true,
      gallery: portal.gallery,
      galleryIntervalSec: portal.galleryIntervalSec || 12,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'ছবি সংরক্ষণ করা যায়নি।' });
  }
});

app.post('/api/portal/gallery/settings', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const raw = Number(req.body?.galleryIntervalSec);
  const clamped = Math.max(10, Math.min(20, Math.round(Number.isFinite(raw) ? raw : 12)));
  portal.galleryIntervalSec = clamped;
  savePortalStore(portal);
  res.json({ ok: true, galleryIntervalSec: portal.galleryIntervalSec });
});

app.delete('/api/portal/gallery/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const targetId = String(req.params.id || '');
  const existing = (portal.gallery || []).find((g) => String(g.id) === targetId);
  if (existing && typeof existing.imageUrl === 'string' && existing.imageUrl.startsWith('/uploads/gallery/')) {
    const fileName = path.basename(existing.imageUrl);
    const fullPath = path.join(GALLERY_UPLOAD_DIR, fileName);
    try {
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    } catch {
      // Ignore unlink failure
    }
  }
  portal.gallery = (portal.gallery || []).filter((g) => String(g.id) !== targetId);
  savePortalStore(portal);
  res.json({ ok: true, gallery: portal.gallery });
});

app.get(['/admin-academic', '/admin-academic.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  res.render('admin-academic', {
    initialSection: req.query.section ? String(req.query.section) : 'routines',
    isSingle: req.query.single === '1',
    academicClasses: getActiveAcademicClasses(portal),
    academicSubjects: getActiveAcademicSubjects(portal),
    academicData: {
      routines: portal.routines || [],
      syllabus: portal.syllabus || [],
      fees: portal.fees || [],
      registrations: portal.registrations || [],
      studentStats: portal.studentStats || [],
    },
  });
});

app.post('/api/portal/academic/:section', requireAdminApi, verifySameOrigin, (req, res) => {
  const section = String(req.params.section);
  const allowed = ['routines', 'syllabus', 'fees', 'registrations', 'studentStats'];
  if (!allowed.includes(section)) {
    return res.status(400).json({ error: 'অবৈধ সেকশন।' });
  }
  const portal = loadPortalStore();
  const item = { id: `${section}_${Date.now()}`, ...(req.body || {}) };
  if (section === 'studentStats') {
    item.boys = Number(item.boys) || 0;
    item.girls = Number(item.girls) || 0;
  }
  portal[section] = [item, ...(portal[section] || [])];
  savePortalStore(portal);
  res.json({ ok: true, items: portal[section] });
});

app.delete('/api/portal/academic/:section/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const section = String(req.params.section);
  const allowed = ['routines', 'syllabus', 'fees', 'registrations', 'studentStats'];
  if (!allowed.includes(section)) {
    return res.status(400).json({ error: 'অবৈধ সেকশন।' });
  }
  const portal = loadPortalStore();
  portal[section] = (portal[section] || []).filter((x) => x.id !== String(req.params.id));
  savePortalStore(portal);
  res.json({ ok: true, items: portal[section] });
});

function buildStudentRowFromAdmission(adm, mapping = {}) {
  const row = { _admId: String(adm.id) };
  const setMapped = (fieldKey, fallbackKey, val) => {
    const targetKey = (mapping && mapping[fieldKey]) ? mapping[fieldKey] : fallbackKey;
    row[targetKey] = val;
    if (targetKey !== fallbackKey && row[fallbackKey] === undefined) {
      row[fallbackKey] = val;
    }
  };
  setMapped('roll', 'roll', String(adm.roll_no || '').trim());
  setMapped('id', 'id', String(adm.id_no || adm.id || '').trim());
  setMapped('reg_no', 'reg_no', String(adm.birth_reg || adm.id_no || '').trim());
  setMapped('name_bn', 'name_bn', String(adm.name_bn || adm.name_en || '').trim());
  setMapped('name_en', 'name_en', String(adm.name_en || '').trim());
  setMapped('class_name', 'class_name', String(adm.student_class || '').trim());
  setMapped('father_bn', 'father_bn', String(adm.father_bn || '').trim());
  setMapped('mother_bn', 'mother_bn', String(adm.mother_bn || '').trim());
  setMapped('dob', 'dob', String(adm.dob || '').trim());
  setMapped('mobile', 'mobile', String(adm.mobile || '').trim());
  setMapped('address', 'address', String(adm.address || '').trim());
  setMapped('blood', 'blood', String(adm.blood_group || '').trim());
  setMapped('session', 'session', String(adm.session || '২০২৬').trim());
  if (adm.photo) {
    setMapped('photo', 'photo', sanitizeImageUrl(adm.photo));
  }
  return row;
}

function syncApprovedAdmissionToExcelStudents(adm) {
  const store = loadExcelStore();
  const portal = loadPortalStore();
  if (!store.students) store.students = { columns: [], mapping: {}, rows: [], updatedAt: null };
  const mapping = store.students.mapping || {};
  const rows = Array.isArray(store.students.rows) ? [...store.students.rows] : [];
  const rowObj = buildStudentRowFromAdmission(adm, mapping);
  const admIdStr = String(adm.id);
  const existingIdx = rows.findIndex((r) => String(r._admId || '') === admIdStr);
  if (existingIdx !== -1) {
    const curRow = rows[existingIdx];
    const classCol = mapping.class_name || 'class_name';
    const rollCol = mapping.roll || 'roll';
    const sessionCol = mapping.session || 'session';
    const curClassKey = normalizeClassInput(curRow[classCol] || curRow.class_name || '', portal).key;
    const admClassKey = normalizeClassInput(adm.student_class || '', portal).key;
    const alreadyPromoted = Boolean(
      curRow._promotedFrom
      || (Array.isArray(curRow._promotionHistory) && curRow._promotionHistory.length > 0)
      || (curClassKey && admClassKey && curClassKey !== admClassKey)
    );
    if (alreadyPromoted) {
      const merged = { ...curRow, ...rowObj };
      merged[classCol] = curRow[classCol];
      if (curRow.class_name !== undefined) merged.class_name = curRow.class_name;
      merged[rollCol] = curRow[rollCol];
      if (curRow.roll !== undefined) merged.roll = curRow.roll;
      merged[sessionCol] = curRow[sessionCol];
      if (curRow.session !== undefined) merged.session = curRow.session;
      rows[existingIdx] = merged;
    } else {
      rows[existingIdx] = { ...curRow, ...rowObj };
    }
  } else {
    rows.unshift(rowObj);
  }
  store.students.rows = rows;
  store.students.updatedAt = new Date().toISOString();
  saveExcelStore(store);
  return store;
}

function removeAdmissionFromExcelStudents(admId) {
  const store = loadExcelStore();
  if (!store.students || !Array.isArray(store.students.rows)) return store;
  const admIdStr = String(admId);
  const beforeLen = store.students.rows.length;
  store.students.rows = store.students.rows.filter((r) => String(r._admId || '') !== admIdStr);
  if (store.students.rows.length !== beforeLen) {
    store.students.updatedAt = new Date().toISOString();
    saveExcelStore(store);
  }
  return store;
}

function applyAdmissionEdits(existing, b = {}) {
  const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
  return {
    ...existing,
    roll_no: has('roll_no') ? String(b.roll_no || '').trim() : (existing.roll_no || ''),
    id_no: has('id_no') ? String(b.id_no || '').trim() : (existing.id_no || ''),
    birth_reg: has('birth_reg') ? String(b.birth_reg || '').trim() : (existing.birth_reg || ''),
    dob: has('dob') ? String(b.dob || '').trim() : (existing.dob || ''),
    blood_group: has('blood_group') ? String(b.blood_group || '').trim() : (existing.blood_group || ''),
    gender: has('gender') ? String(b.gender || '').trim() : (existing.gender || ''),
    name_bn: has('name_bn') ? String(b.name_bn || '').trim() : (existing.name_bn || ''),
    name_en: has('name_en') ? String(b.name_en || '').trim() : (existing.name_en || ''),
    student_class: has('student_class') ? String(b.student_class || '').trim() : (existing.student_class || ''),
    father_bn: has('father_bn') ? String(b.father_bn || '').trim() : (existing.father_bn || ''),
    father_en: has('father_en') ? String(b.father_en || '').trim() : (existing.father_en || ''),
    mother_bn: has('mother_bn') ? String(b.mother_bn || '').trim() : (existing.mother_bn || ''),
    mother_en: has('mother_en') ? String(b.mother_en || '').trim() : (existing.mother_en || ''),
    mobile: has('mobile') ? String(b.mobile || '').trim() : (existing.mobile || ''),
    address: has('address') ? String(b.address || '').trim() : (existing.address || ''),
    session: has('session') ? String(b.session || '').trim() : (existing.session || '২০২৬'),
    prev_school: has('prev_school') ? String(b.prev_school || '').trim() : (existing.prev_school || ''),
    prev_reg: has('prev_reg') ? String(b.prev_reg || '').trim() : (existing.prev_reg || ''),
  };
}

app.get(['/admin-admissions', '/admin-admissions.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  res.render('admin-admissions', {
    admissions: portal.admissions || [],
    academicClasses: getActiveAcademicClasses(portal),
  });
});

app.get('/api/portal/admissions', requireAdminApi, (req, res) => {
  const portal = loadPortalStore();
  res.json({ ok: true, admissions: portal.admissions || [] });
});

app.post('/api/portal/admissions', (req, res) => {
  const portal = loadPortalStore();
  const b = req.body || {};
  const addrParts = [String(b.village || '').trim(), String(b.union || '').trim(), String(b.upazila || '').trim(), String(b.district || '').trim()].filter(Boolean);
  const fallbackAddr = String(b.address || '').trim();
  const item = {
    id: `adm_${Date.now()}`,
    status: 'pending',
    roll_no: String(b.roll_no || '').trim(),
    id_no: String(b.id_no || '').trim(),
    birth_reg: String(b.birth_reg || '').trim(),
    dob: String(b.dob || '').trim(),
    blood_group: String(b.blood_group || '').trim(),
    gender: String(b.gender || '').trim(),
    name_bn: String(b.name_bn || '').trim(),
    name_en: String(b.name_en || '').trim(),
    student_class: String(b.student_class || '').trim(),
    father_bn: String(b.father_bn || '').trim(),
    father_en: String(b.father_en || '').trim(),
    mother_bn: String(b.mother_bn || '').trim(),
    mother_en: String(b.mother_en || '').trim(),
    mobile: String(b.mobile || '').trim(),
    address: addrParts.length ? addrParts.join(', ') : fallbackAddr,
    session: String(b.session || getCurrentAcademicYear(portal).label || '২০২৬').trim().slice(0, 30),
    prev_school: String(b.prev_school || '').trim(),
    prev_reg: String(b.prev_reg || '').trim(),
    photo: String(b.base64 || b.photo || ''),
    createdAt: new Date().toISOString(),
  };
  portal.admissions = [item, ...(portal.admissions || [])];
  savePortalStore(portal);
  res.json({ ok: true, admission: item });
});

app.put('/api/portal/admissions/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const targetId = String(req.params.id || '');
  const list = Array.isArray(portal.admissions) ? [...portal.admissions] : [];
  const idx = list.findIndex((a) => String(a.id) === targetId);
  if (idx === -1) {
    return res.status(404).json({ error: 'আবেদনটি পাওয়া যায়নি।' });
  }
  const b = req.body || {};
  const shouldApprove = Boolean(b.approve);
  const updated = applyAdmissionEdits(list[idx], b);
  if (!updated.name_bn && !updated.name_en) {
    return res.status(400).json({ error: 'শিক্ষার্থীর নাম আবশ্যক।' });
  }
  if (shouldApprove || updated.status === 'approved') {
    updated.status = 'approved';
    updated.approvedAt = updated.approvedAt || new Date().toISOString();
  } else {
    updated.status = updated.status || 'pending';
  }
  updated.updatedAt = new Date().toISOString();
  list[idx] = updated;
  portal.admissions = list;
  savePortalStore(portal);

  let excelStore = loadExcelStore();
  if (updated.status === 'approved') {
    excelStore = syncApprovedAdmissionToExcelStudents(updated);
  }
  const unifiedStudents = getUnifiedStudents(excelStore, portal);
  res.json({
    ok: true,
    admission: updated,
    admissions: portal.admissions,
    students: unifiedStudents,
    studentsCount: (excelStore.students?.rows || []).length,
  });
});

app.post('/api/portal/admissions/:id/approve', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const targetId = String(req.params.id || '');
  const list = Array.isArray(portal.admissions) ? [...portal.admissions] : [];
  const idx = list.findIndex((a) => String(a.id) === targetId);
  if (idx === -1) {
    return res.status(404).json({ error: 'আবেদনটি পাওয়া যায়নি।' });
  }
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const updated = applyAdmissionEdits(list[idx], b);
  updated.status = 'approved';
  updated.approvedAt = new Date().toISOString();
  updated.updatedAt = updated.approvedAt;
  list[idx] = updated;
  portal.admissions = list;
  savePortalStore(portal);

  const excelStore = syncApprovedAdmissionToExcelStudents(updated);
  const unifiedStudents = getUnifiedStudents(excelStore, portal);
  res.json({
    ok: true,
    admission: updated,
    admissions: portal.admissions,
    students: unifiedStudents,
    studentsCount: (excelStore.students?.rows || []).length,
  });
});

app.delete('/api/portal/admissions/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  const targetId = String(req.params.id || '');
  portal.admissions = (portal.admissions || []).filter((a) => String(a.id) !== targetId);
  savePortalStore(portal);
  const excelStore = removeAdmissionFromExcelStudents(targetId);
  const unifiedStudents = getUnifiedStudents(excelStore, portal);
  res.json({
    ok: true,
    admissions: portal.admissions,
    students: unifiedStudents,
    studentsCount: (excelStore.students?.rows || []).length,
  });
});

app.get('/api/portal/classes-and-rolls', (req, res) => {
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  const classParam = String(req.query.class || '').trim();
  const yearParam = String(req.query.year || '').trim();
  const data = getClassesAndRolls(excelStore, portal, classParam, yearParam);
  res.json(data);
});

app.get('/api/portal/student-record', (req, res) => {
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  const classParam = String(req.query.class || '').trim();
  const rollParam = String(req.query.roll || '').trim();
  const query = String(req.query.q || '').trim();
  const yearParam = String(req.query.year || '').trim();

  const { matches, exact } = findUnifiedStudents(excelStore, portal, {
    classParam,
    rollParam,
    query,
    yearParam,
  });

  if (!matches.length) {
    return res.json({ status: 'not_found', matches: [] });
  }

  return res.json({
    status: 'success',
    student: exact || matches[0],
    matches,
  });
});

app.get('/api/portal/admit-lookup', (req, res) => {
  const rollParam = String(req.query.roll || '').trim();
  const classParam = String(req.query.class || '').trim();
  if (!rollParam) {
    return res.json({ status: 'not_found' });
  }

  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  const { exact, matches } = findUnifiedStudents(excelStore, portal, {
    classParam,
    rollParam,
  });
  const student = exact || matches[0];

  if (student) {
    return res.json({
      status: 'success',
      name: student.name_bn || student.name_en || '—',
      father: student.father_bn || '',
      mother: student.mother_bn || '',
      class: student.class_name || classParam || '',
      classKey: student.classKey || '',
      roll: student.roll || rollParam,
      id: student.id || student.reg_no || '',
      session: student.session || '',
      photo: sanitizeImageUrl(student.photo),
    });
  }

  return res.json({ status: 'not_found' });
});

app.get(['/excel-studio', '/excel-studio.php'], requireAdminPage, (req, res) => {
  const store = loadExcelStore();
  const portal = loadPortalStore();
  res.render('excel-studio', {
    pageTitle: 'শিক্ষার্থী ও ফলাফল স্টুডিও - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    initialState: serializeExcelState(store, portal),
    isEmbedded: req.query.embed === '1',
    hideTabs: req.query.hideTabs === '1',
    initialTab: req.query.tab ? String(req.query.tab) : 'students',
  });
});

app.get('/api/excel/state', requireAdminApi, (req, res) => {
  const store = loadExcelStore();
  const portal = loadPortalStore();
  res.json(serializeExcelState(store, portal));
});

app.post('/api/excel/upload', requireAdminApi, verifySameOrigin, (req, res) => {
  upload.single('file')(req, res, (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'ফাইল আপলোড করা যায়নি।' });
    }
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ error: 'কোনো এক্সেল ফাইল নির্বাচন করা হয়নি।' });
      }
      const target = String(req.body.target || 'students');
      const skipEmptyHeaderColumns = target === 'results' && String(req.body.subjectMode || 'all').trim() !== 'single';
      const parsed = parseExcelBuffer(req.file.buffer, req.file.originalname || '', { skipEmptyHeaderColumns });
      const store = loadExcelStore();
      const now = new Date().toISOString();

    if (target === 'students') {
      store.students = {
        columns: parsed.columns,
        mapping: autoDetectStudentMapping(parsed.columns),
        rows: parsed.rows,
        updatedAt: now,
      };
    } else if (target === 'documents') {
      store.documents = {
        title: String(req.body.title || parsed.sheetName || 'সকল ডকুমেন্টস ডেটা শিট'),
        columns: parsed.columns,
        mapping: autoDetectStudentMapping(parsed.columns),
        rows: parsed.rows,
        updatedAt: now,
      };
    } else if (target === 'results') {
      const portal = loadPortalStore();
      const activeClassMap = buildDynamicClassMap(portal);
      const activeClasses = getActiveAcademicClasses(portal);
      const defaultCid = activeClasses[0]?.id || '6';
      const requestedClassId = (req.body.classId !== undefined && String(req.body.classId).trim() !== '')
        ? String(req.body.classId).trim()
        : defaultCid;
      const requestedExamName = String(req.body.examName || 'বার্ষিক পরীক্ষা').trim() || 'বার্ষিক পরীক্ষা';
      const requestedYear = String(req.body.year || '২০২৬').trim() || '২০২৬';
      const reqExamKey = normalizeExamMetaKey(requestedExamName, 'বার্ষিক পরীক্ষা');
      const reqYearKey = normalizeExamMetaKey(requestedYear, '২০২৬');
      const subjectMode = String(req.body.subjectMode || 'all').trim() === 'single' ? 'single' : 'all';
      const singleSubName = String(req.body.subjectName || '').trim();
      const singleSubFmRaw = parseFloat(bnToEnNumber(String(req.body.subjectFullMarks || '100')));
      const singleSubFm = (!Number.isNaN(singleSubFmRaw) && singleSubFmRaw >= 5 && singleSubFmRaw <= 500) ? singleSubFmRaw : 100;
      const singleSubPmRaw = parseFloat(bnToEnNumber(String(req.body.subjectPassMarks || '0')));
      const singleSubOptional = String(req.body.subjectIsOptional || '').toLowerCase() === 'true' || req.body.subjectIsOptional === '1';

      if (subjectMode === 'single' && !singleSubName) {
        return res.status(400).json({ error: 'একক বিষয় আপলোডের জন্য বিষয়ের নাম লিখুন বা নির্বাচন করুন।' });
      }

      const allocateOrMatchExamId = (cid, explicitId = '') => {
        if (explicitId && store.results.exams?.[explicitId]) {
          const cur = store.results.exams[explicitId];
          const sameSlot = String(cur.classId ?? '') === cid
            && normalizeExamMetaKey(cur.examName, 'বার্ষিক পরীক্ষা') === reqExamKey
            && normalizeExamMetaKey(cur.year, '২০২৬') === reqYearKey;
          if (sameSlot) return explicitId;
        }
        const matchedExisting = Object.values(store.results.exams || {}).find((ex) => (
          String(ex.classId ?? '') === cid
          && normalizeExamMetaKey(ex.examName, 'বার্ষিক পরীক্ষা') === reqExamKey
          && normalizeExamMetaKey(ex.year, '২০২৬') === reqYearKey
        ));
        if (matchedExisting) return matchedExisting.id;
        if (!store.results.exams?.[`exam_class_${cid}`]) return `exam_class_${cid}`;
        return `exam_${cid}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      };

      const resolvePublishedFlag = (existing) => {
        const hasPub = req.body.published !== undefined && String(req.body.published).trim() !== '';
        if (hasPub) {
          return String(req.body.published).toLowerCase() === 'true' || req.body.published === true || String(req.body.published) === '1';
        }
        return (existing?.id && existing.published !== undefined) ? Boolean(existing.published) : false;
      };

      const mappingGuess = autoDetectStudentMapping(parsed.columns);
      const detectedCols = detectResultColumns(parsed.columns);

      const upsertExamRows = (cid, cName, targetRows, explicitId = '') => {
        const examId = allocateOrMatchExamId(cid, explicitId);
        const existing = store.results.exams[examId] || {};
        const resolvedPublished = resolvePublishedFlag(existing);
        const resolvedClassName = String(cName || existing.className || activeClassMap[cid]?.name || activeClasses[0]?.name || 'ষষ্ঠ').trim();

        if (subjectMode === 'single') {
          const rollKey = mappingGuess.roll || (parsed.columns[0]?.key || '');
          const nameKey = mappingGuess.name_bn || '';
          const fatherKey = mappingGuess.father_bn || '';
          const idKey = mappingGuess.id || '';
          const groupKey = mappingGuess.group || '';
          const classColKey = mappingGuess.class_name || '';

          const cleanSingleSub = singleSubName.replace(/\s*\([^)]*\)/g, '').trim() || singleSubName;
          const cleanNormSub = normalizeExamMetaKey(cleanSingleSub);
          const reservedKeys = new Set([rollKey, nameKey, fatherKey, idKey, groupKey, classColKey].filter(Boolean));
          const curMatch = resolveCurriculumSubjectMatch(portal, cid, cleanSingleSub);
          const resolvedSinglePm = (!Number.isNaN(singleSubPmRaw) && singleSubPmRaw >= 1 && singleSubPmRaw <= singleSubFm)
            ? singleSubPmRaw
            : (curMatch && Number(curMatch.resolvedPassMarks) > 0 && Number(curMatch.resolvedFullMarks) === singleSubFm
              ? Number(curMatch.resolvedPassMarks)
              : 0);

          // Find mark column in uploaded file
          let scoreCol = parsed.columns.find((c) => !reservedKeys.has(c.key) && normalizeExamMetaKey(c.label.replace(/\s*\([^)]*\)/g, '')) === cleanNormSub);
          if (!scoreCol) {
            scoreCol = parsed.columns.find((c) => !reservedKeys.has(c.key) && /নম্বর|প্রাপ্ত|marks|score|number|subject/i.test(`${c.label} ${c.key}`));
          }
          if (!scoreCol) {
            scoreCol = parsed.columns.find((c) => !reservedKeys.has(c.key));
          }
          if (!scoreCol) {
            throw new Error(`"${cleanSingleSub}" বিষয়ের নম্বরের কলাম এক্সেলে পাওয়া যায়নি।`);
          }

          let baseCols = Array.isArray(existing.columns) && existing.columns.length > 0
            ? existing.columns.map((c) => ({ ...c }))
            : [
                { key: 'roll', label: 'রোল', isSubject: false, fullMarks: 0, passMarks: 0 },
                { key: 'name', label: 'শিক্ষার্থীর নাম', isSubject: false, fullMarks: 0, passMarks: 0 },
                { key: 'father', label: 'পিতার নাম', isSubject: false, fullMarks: 0, passMarks: 0 },
              ];
          let baseMapping = existing.mapping && existing.mapping.roll
            ? { ...existing.mapping }
            : { roll: 'roll', name: 'name', father: 'father', id: '', group: '', optionalSubject: '' };
          let baseRows = Array.isArray(existing.rows) ? existing.rows.map((r) => ({ ...r })) : [];

          let targetSubCol = baseCols.find((c) => c.isSubject && normalizeExamMetaKey(c.label.replace(/\s*\([^)]*\)/g, '')) === cleanNormSub);
          const formattedLabel = `${cleanSingleSub} (${singleSubFm})${singleSubOptional ? ' (4th)' : ''}`;
          if (targetSubCol) {
            targetSubCol.fullMarks = singleSubFm;
            targetSubCol.passMarks = resolvedSinglePm;
            targetSubCol.isOptional = singleSubOptional;
            targetSubCol.label = formattedLabel;
          } else {
            const newSubKey = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
            targetSubCol = {
              key: newSubKey,
              label: formattedLabel,
              isSubject: true,
              fullMarks: singleSubFm,
              passMarks: resolvedSinglePm,
              isOptional: singleSubOptional,
            };
            baseCols.push(targetSubCol);
          }

          const exRollKey = baseMapping.roll || 'roll';
          const exNameKey = baseMapping.name || 'name';
          const exFatherKey = baseMapping.father || 'father';
          const rollIndexMap = new Map();
          baseRows.forEach((r, idx) => {
            const rk = normalizeRollKey(r[exRollKey]);
            if (rk) rollIndexMap.set(rk, idx);
          });

          let updatedRows = 0;
          targetRows.forEach((srcRow, idx) => {
            const rawRoll = String(srcRow[rollKey] || '').trim();
            const rk = normalizeRollKey(rawRoll);
            if (!rk) return;
            const markVal = String(srcRow[scoreCol.key] ?? '').trim();
            const srcName = nameKey ? String(srcRow[nameKey] || '').trim() : '';
            const srcFather = fatherKey ? String(srcRow[fatherKey] || '').trim() : '';

            if (rollIndexMap.has(rk)) {
              const rowObj = baseRows[rollIndexMap.get(rk)];
              rowObj[targetSubCol.key] = markVal;
              if (srcName && !String(rowObj[exNameKey] || '').trim()) rowObj[exNameKey] = srcName;
              if (srcFather && !String(rowObj[exFatherKey] || '').trim()) rowObj[exFatherKey] = srcFather;
            } else {
              const newRow = { _id: `row_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}` };
              baseCols.forEach((c) => { newRow[c.key] = ''; });
              newRow[exRollKey] = rawRoll;
              if (exNameKey) newRow[exNameKey] = srcName;
              if (exFatherKey) newRow[exFatherKey] = srcFather;
              newRow[targetSubCol.key] = markVal;
              baseRows.push(newRow);
              rollIndexMap.set(rk, baseRows.length - 1);
            }
            updatedRows++;
          });

          store.results.exams[examId] = {
            id: examId,
            title: String(req.body.title || `${formatClassLabel(resolvedClassName, cid)} — ${requestedExamName}`),
            classId: cid,
            className: resolvedClassName,
            examName: requestedExamName,
            year: requestedYear,
            published: resolvedPublished,
            publishedAt: resolvedPublished ? (existing.publishedAt || now) : null,
            passPercent: Number(req.body.passPercent || existing.passPercent || 33),
            maxPromoteFail: Number(req.body.maxPromoteFail ?? existing.maxPromoteFail ?? 0),
            promotionLabel: String(req.body.promotionLabel || existing.promotionLabel || 'বিশেষ বিবেচনায় প্রমোটেড'),
            columns: baseCols,
            mapping: baseMapping,
            rows: baseRows,
            updatedAt: now,
          };
          return { examId, className: resolvedClassName, count: updatedRows };
        }

        const enrichedDetectedCols = detectedCols.map((col) => {
          if (!col.isSubject) return col;
          const match = resolveCurriculumSubjectMatch(portal, cid, col.label);
          if (!match) return col;
          return {
            ...col,
            passMarks: Number(col.fullMarks) === Number(match.resolvedFullMarks) ? Number(match.resolvedPassMarks) : (col.passMarks || 0),
          };
        });

        store.results.exams[examId] = {
          id: examId,
          title: String(req.body.title || `${formatClassLabel(resolvedClassName, cid, activeClassMap)} — ${requestedExamName}`),
          classId: cid,
          className: resolvedClassName,
          examName: requestedExamName,
          year: requestedYear,
          published: resolvedPublished,
          publishedAt: resolvedPublished ? (existing.publishedAt || now) : null,
          passPercent: Number(req.body.passPercent || existing.passPercent || 33),
          maxPromoteFail: Number(req.body.maxPromoteFail ?? existing.maxPromoteFail ?? 0),
          promotionLabel: String(req.body.promotionLabel || existing.promotionLabel || 'বিশেষ বিবেচনায় প্রমোটেড'),
          columns: enrichedDetectedCols,
          mapping: {
            roll: mappingGuess.roll || (parsed.columns[0]?.key || ''),
            name: mappingGuess.name_bn || (parsed.columns[1]?.key || ''),
            father: mappingGuess.father_bn || '',
            id: mappingGuess.id || '',
            group: mappingGuess.group || '',
            optionalSubject: mappingGuess.optionalSubject || '',
          },
          rows: targetRows,
          updatedAt: now,
        };
        return { examId, className: resolvedClassName, count: targetRows.length };
      };

      if (requestedClassId === 'auto') {
        const classColKey = mappingGuess.class_name;
        if (!classColKey) {
          return res.status(400).json({ error: 'সকল শ্রেণি একসাথে আপলোডের জন্য এক্সেল ফাইলে "শ্রেণি" কলাম থাকতে হবে, অথবা উপরের তালিকা থেকে নির্দিষ্ট শ্রেণি নির্বাচন করুন।' });
        }
        const grouped = new Map();
        for (const r of parsed.rows) {
          const rawCls = String(r[classColKey] || '').trim();
          if (!rawCls) continue;
          const norm = normalizeClassInput(rawCls, activeClassMap);
          const matchedCid = Object.keys(activeClassMap).find((k) => {
            if (norm.key && k === norm.key) return true;
            return normalizeClassInput(activeClassMap[k]?.name || '', activeClassMap).key === norm.key;
          });
          if (!matchedCid) continue;
          if (!grouped.has(matchedCid)) {
            grouped.set(matchedCid, { classId: matchedCid, className: activeClassMap[matchedCid].name, rows: [] });
          }
          grouped.get(matchedCid).rows.push(r);
        }
        if (grouped.size === 0) {
          return res.status(400).json({ error: 'ফাইলের "শ্রেণি" কলামে কোনো সক্রিয় শ্রেণি পাওয়া যায়নি।' });
        }
        const summaryParts = [];
        let firstExamId = '';
        for (const grp of grouped.values()) {
          const info = upsertExamRows(grp.classId, grp.className, grp.rows);
          if (!firstExamId) firstExamId = info.examId;
          summaryParts.push(`${formatClassLabel(info.className, grp.classId, activeClassMap)} (${convertToBengali(info.count)} জন)`);
        }
        if (firstExamId) store.results.activeExamId = firstExamId;
        if (ensureAcademicYearInPortal(portal, requestedYear)) savePortalStore(portal);
        saveExcelStore(store);
        return res.json({
          message: `${convertToBengali(grouped.size)}টি শ্রেণির ফলাফল সফলভাবে আপলোড হয়েছে: ${summaryParts.join(', ')}।`,
          state: serializeExcelState(store, portal),
        });
      }

      const requestedClassName = String(req.body.className || (activeClassMap[requestedClassId]?.name || activeClasses[0]?.name || 'ষষ্ঠ')).trim();
      const info = upsertExamRows(requestedClassId, requestedClassName, parsed.rows, String(req.body.examId || '').trim());
      store.results.activeExamId = info.examId;
      if (ensureAcademicYearInPortal(portal, requestedYear)) savePortalStore(portal);
      saveExcelStore(store);
      return res.json({
        message: subjectMode === 'single'
          ? `"${singleSubName}" বিষয়ের ${convertToBengali(info.count)} জন শিক্ষার্থীর নম্বর সফলভাবে যুক্ত/আপডেট হয়েছে।`
          : `ফাইল সফলভাবে আপলোড হয়েছে (${parsed.rows.length}টি সারি, ${parsed.columns.length}টি কলাম)।`,
        state: serializeExcelState(store, portal),
      });
    } else {
      return res.status(400).json({ error: 'অবৈধ টার্গেট শিট।' });
    }

      saveExcelStore(store);
      res.json({
        message: `ফাইল সফলভাবে আপলোড হয়েছে (${parsed.rows.length}টি সারি, ${parsed.columns.length}টি কলাম)।`,
        state: serializeExcelState(store),
      });
    } catch (err) {
      res.status(400).json({ error: err.message || 'এক্সেল ফাইল পড়তে সমস্যা হয়েছে।' });
    }
  });
});

app.post('/api/excel/students/save', requireAdminApi, verifySameOrigin, (req, res) => {
  const store = loadExcelStore();
  const { columns, mapping, rows } = req.body || {};
  if (!Array.isArray(columns) || !Array.isArray(rows)) {
    return res.status(400).json({ error: 'সঠিক কলাম ও সারি ডেটা প্রদান করুন।' });
  }
  store.students = {
    columns,
    mapping: mapping || store.students.mapping,
    rows,
    updatedAt: new Date().toISOString(),
  };
  saveExcelStore(store);
  res.json({ message: 'শিক্ষার্থীদের ডেটা সংরক্ষণ করা হয়েছে।', state: serializeExcelState(store) });
});

app.post('/api/excel/promote-students', requireAdminApi, verifySameOrigin, (req, res) => {
  try {
    const store = loadExcelStore();
    const portal = loadPortalStore();
    const result = promoteStudentsInStore(store, portal, req.body || {}, { createBackup: true });
    if (result.portalChanged) {
      savePortalStore(portal);
    }
    saveExcelStore(store);
    res.json({
      ok: true,
      ...result,
      message: `${convertToBengali(result.promotedCount)} জন শিক্ষার্থী সফলভাবে "${result.targetClassName}" (${result.targetSessionLabel}) শ্রেণিতে প্রমোশন দেওয়া হয়েছে।${result.targetExamAdded > 0 ? ` নতুন শ্রেণির নম্বর শিটেও ${convertToBengali(result.targetExamAdded)} জন যুক্ত হয়েছে।` : ''}`,
      state: serializeExcelState(store, portal),
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'শিক্ষার্থী প্রমোশন সম্পন্ন করা যায়নি।' });
  }
});

app.post('/api/excel/documents/save', requireAdminApi, verifySameOrigin, (req, res) => {
  const store = loadExcelStore();
  const { title, columns, mapping, rows } = req.body || {};
  if (!Array.isArray(columns) || !Array.isArray(rows)) {
    return res.status(400).json({ error: 'সঠিক কলাম ও সারি ডেটা প্রদান করুন।' });
  }
  store.documents = {
    title: String(title || store.documents.title || 'সকল ডকুমেন্টস ডেটা শিট'),
    columns,
    mapping: mapping || store.documents.mapping,
    rows,
    updatedAt: new Date().toISOString(),
  };
  saveExcelStore(store);
  res.json({ message: 'ডকুমেন্টস শিট সংরক্ষণ করা হয়েছে।', state: serializeExcelState(store) });
});

app.post('/api/excel/results/create', requireAdminApi, verifySameOrigin, (req, res) => {
  const store = loadExcelStore();
  const portal = loadPortalStore();
  const activeClassMap = buildDynamicClassMap(portal);
  const activeClasses = getActiveAcademicClasses(portal);
  const examId = `exam_${Date.now()}`;
  const classId = String(req.body.classId || activeClasses[0]?.id || '6');
  const className = String(req.body.className || activeClassMap[classId]?.name || activeClasses[0]?.name || 'নতুন শ্রেণি').trim();
  const examName = String(req.body.examName || 'বার্ষিক পরীক্ষা').trim();
  const year = String(req.body.year || '২০২৬').trim();
  const columns = buildResultColumnsFromCurriculum(portal, classId);

  store.results.exams[examId] = {
    id: examId,
    title: String(req.body.title || `${formatClassLabel(className, classId, activeClassMap)} — ${examName}`),
    classId,
    className,
    examName,
    year,
    published: Boolean(req.body.published),
    publishedAt: req.body.published ? new Date().toISOString() : null,
    passPercent: 33,
    maxPromoteFail: 0,
    promotionLabel: 'বিশেষ বিবেচনায় প্রমোটেড',
    columns,
    mapping: { roll: 'roll', name: 'name', father: 'father', id: '', group: 'group', optionalSubject: '' },
    rows: [],
    updatedAt: new Date().toISOString(),
  };
  store.results.activeExamId = examId;
  if (ensureAcademicYearInPortal(portal, year)) savePortalStore(portal);
  saveExcelStore(store);
  res.json({ message: 'নতুন রেজাল্ট শিট তৈরি হয়েছে।', examId, state: serializeExcelState(store, portal) });
});

app.post('/api/excel/results/save', requireAdminApi, verifySameOrigin, (req, res) => {
  const store = loadExcelStore();
  const portal = loadPortalStore();
  const { exam } = req.body || {};
  if (!exam || !exam.id || !Array.isArray(exam.columns) || !Array.isArray(exam.rows)) {
    return res.status(400).json({ error: 'সঠিক রেজাল্ট শিট ডেটা প্রদান করুন।' });
  }
  const existing = store.results.exams?.[exam.id] || {};
  const sanitizedColumns = exam.columns.map((c, idx) => {
    const isSubject = Boolean(c?.isSubject);
    const rawFm = Number(c?.fullMarks);
    const fullMarks = isSubject ? (rawFm >= 5 && rawFm <= 500 ? rawFm : 100) : 0;
    const rawPm = Number(c?.passMarks);
    let passMarks = isSubject && Number.isFinite(rawPm) && rawPm >= 1 && rawPm <= fullMarks ? rawPm : 0;
    if (isSubject && passMarks > 0) {
      const match = resolveCurriculumSubjectMatch(portal, exam?.classId || existing?.classId || '', String(c?.label || ''));
      const matchFm = Number(match?.resolvedFullMarks) > 0 ? Number(match.resolvedFullMarks) : 0;
      const matchPm = Number(match?.resolvedPassMarks) > 0 ? Number(match.resolvedPassMarks) : 0;
      const matchesCurrExact = Boolean(match && matchFm === fullMarks && matchPm === passMarks);
      if (!matchesCurrExact && matchFm > 0 && fullMarks !== matchFm && passMarks === matchPm) {
        passMarks = 0;
      } else if (!matchesCurrExact && passMarks === 33 && fullMarks < 100) {
        passMarks = 0;
      }
    }
    return {
      key: String(c?.key || `col_${idx + 1}`),
      label: String(c?.label || `কলাম ${idx + 1}`).trim() || `কলাম ${idx + 1}`,
      isSubject,
      fullMarks,
      passMarks,
      isOptional: isSubject && Boolean(c?.isOptional),
    };
  });
  const now = new Date().toISOString();
  const resolvedPublished = exam.published !== undefined
    ? Boolean(exam.published)
    : (existing.published !== undefined ? Boolean(existing.published) : true);
  store.results.exams[exam.id] = {
    ...exam,
    published: resolvedPublished,
    publishedAt: resolvedPublished ? (exam.publishedAt || existing.publishedAt || now) : null,
    columns: sanitizedColumns,
    passPercent: Number(exam.passPercent) > 0 ? Number(exam.passPercent) : 33,
    maxPromoteFail: Number(exam.maxPromoteFail) || 0,
    promotionLabel: String(exam.promotionLabel || 'বিশেষ বিবেচনায় প্রমোটেড'),
    updatedAt: now,
  };
  store.results.activeExamId = exam.id;
  if (ensureAcademicYearInPortal(portal, exam.year || existing.year)) savePortalStore(portal);
  saveExcelStore(store);
  res.json({
    message: 'রেজাল্ট শিট, GPA ও মেধা তালিকা সংরক্ষণ করা হয়েছে।',
    state: serializeExcelState(store, portal),
  });
});

app.post('/api/excel/results/publish', requireAdminApi, verifySameOrigin, (req, res) => {
  const store = loadExcelStore();
  const b = req.body || {};
  const published = Boolean(b.published);
  const now = new Date().toISOString();
  let updatedCount = 0;

  if (b.examId) {
    const ex = store.results.exams?.[String(b.examId)];
    if (!ex) {
      return res.status(404).json({ error: 'নির্বাচিত রেজাল্ট শিট পাওয়া যায়নি।' });
    }
    ex.published = published;
    ex.publishedAt = published ? now : null;
    ex.updatedAt = now;
    store.results.activeExamId = ex.id;
    updatedCount = 1;
  } else if (b.examName || b.year) {
    const targetExamKey = normalizeExamMetaKey(b.examName, 'বার্ষিক পরীক্ষা');
    const targetYearKey = normalizeExamMetaKey(b.year, '২০২৬');
    for (const ex of Object.values(store.results.exams || {})) {
      if (!Array.isArray(ex.rows) || ex.rows.length === 0) continue;
      if (
        normalizeExamMetaKey(ex.examName, 'বার্ষিক পরীক্ষা') === targetExamKey
        && normalizeExamMetaKey(ex.year, '২০২৬') === targetYearKey
      ) {
        ex.published = published;
        ex.publishedAt = published ? now : null;
        ex.updatedAt = now;
        updatedCount++;
      }
    }
    if (updatedCount === 0) {
      return res.status(400).json({ error: 'এই পরীক্ষা ও শিক্ষাবর্ষে কোনো আপলোডকৃত শ্রেণি পাওয়া যায়নি।' });
    }
  } else {
    return res.status(400).json({ error: 'প্রকাশের জন্য পরীক্ষা নির্বাচন করুন।' });
  }

  saveExcelStore(store);
  res.json({
    ok: true,
    updatedCount,
    message: published
      ? `${convertToBengali(updatedCount)}টি শ্রেণির ফলাফল প্রকাশ করা হয়েছে।`
      : `${convertToBengali(updatedCount)}টি শ্রেণির ফলাফল খসড়া অবস্থায় রাখা হয়েছে।`,
    state: serializeExcelState(store),
  });
});

app.delete('/api/excel/results/:examId', requireAdminApi, verifySameOrigin, (req, res) => {
  const store = loadExcelStore();
  const examId = String(req.params.examId || '');
  const keys = Object.keys(store.results.exams || {});
  if (!store.results.exams?.[examId]) {
    return res.status(404).json({ error: 'নির্বাচিত শ্রেণির রেজাল্ট শিট পাওয়া যায়নি।' });
  }
  if (keys.length <= 1) {
    store.results.exams[examId].rows = [];
    store.results.exams[examId].updatedAt = null;
  } else {
    delete store.results.exams[examId];
    if (store.results.activeExamId === examId) {
      const remaining = Object.values(store.results.exams || {});
      const withRows = remaining.find((ex) => Array.isArray(ex.rows) && ex.rows.length > 0);
      store.results.activeExamId = (withRows || remaining[0]).id;
    }
  }
  saveExcelStore(store);
  res.json({ message: 'শ্রেণির রেজাল্ট ডেটা মুছে ফেলা হয়েছে।', state: serializeExcelState(store) });
});

app.get('/api/excel/template/:type', requireAdminApi, (req, res) => {
  const type = String(req.params.type || 'students');
  const portal = loadPortalStore();
  const activeClasses = getActiveAcademicClasses(portal);
  const sampleClsName = activeClasses[0]?.name || 'ষষ্ঠ';
  const reqClassId = String(req.query.classId || activeClasses[0]?.id || '').trim();
  let headers = [];
  let rows = [];
  let filename = 'template.xlsx';

  if (type === 'students') {
    filename = 'students-template.xlsx';
    headers = ['রোল', 'আইডি', 'নাম (বাংলা)', 'নাম (ইংরেজি)', 'শ্রেণি', 'পিতার নাম', 'মাতার নাম', 'জন্ম তারিখ', 'মোবাইল', 'ঠিকানা'];
    rows = [
      ['1', 'STD-2026-01', 'মোঃ আব্দুল্লাহ আল মামুন', 'Md. Abdullah Al Mamun', sampleClsName, 'মোঃ আব্দুর রহমান', 'মোছাঃ আমেনা বেগম', '2013-05-12', '01711000001', 'নলতা, কালিগঞ্জ, সাতক্ষীরা'],
      ['2', 'STD-2026-02', 'মোছাঃ ফাতিমা তুজ জোহরা', 'Mst. Fatema Tuz Zohra', sampleClsName, 'মোঃ জাকারিয়া হোসেন', 'মোছাঃ রাবেয়া খাতুন', '2013-08-21', '01711000002', 'কালিগঞ্জ, সাতক্ষীরা'],
    ];
  } else if (type === 'results') {
    filename = 'result-sheet-template.xlsx';
    const classSubjects = getAcademicSubjectsForClass(portal, reqClassId, { activeOnly: true });
    const subHeaders = classSubjects.length > 0
      ? classSubjects.map((s) => `${s.name} (${s.resolvedFullMarks})${s.isOptional ? ' (ঐচ্ছিক)' : ''}`)
      : ['কুরআন মাজিদ ও তাজবিদ (100)', 'বাংলা (100)', 'ইংরেজি (100)', 'গণিত (100)'];
    const sampleMark = (fm, ratio) => String(Math.min(fm, Math.max(1, Math.round(fm * ratio))));
    const subFmList = classSubjects.length > 0
      ? classSubjects.map((s) => s.resolvedFullMarks || 100)
      : [100, 100, 100, 100];

    headers = ['রোল', 'শিক্ষার্থীর নাম', 'পিতার নাম', 'বিভাগ', ...subHeaders];
    rows = [
      ['1', 'মোঃ আব্দুল্লাহ আল মামুন', 'মোঃ আব্দুর রহমান', 'সাধারণ', ...subFmList.map((fm) => sampleMark(fm, 0.85))],
      ['2', 'মোছাঃ ফাতিমা তুজ জোহরা', 'মোঃ জাকারিয়া হোসেন', 'সাধারণ', ...subFmList.map((fm) => sampleMark(fm, 0.72))],
      ['3', 'মোঃ তানভীর আহমেদ', 'মোঃ সাইফুল ইসলাম', 'সাধারণ', ...subFmList.map((fm) => sampleMark(fm, 0.58))],
    ];
  } else {
    filename = 'documents-template.xlsx';
    headers = ['রোল', 'রেজিস্ট্রেশন নং', 'শিক্ষার্থীর নাম', 'পিতার নাম', 'মাতার নাম', 'শ্রেণি', 'শিক্ষাবর্ষ', 'জন্ম তারিখ', 'জিপিএ', 'মন্তব্য'];
    rows = [
      ['101', '202611877801', 'মোঃ রাশেদুল ইসলাম', 'মোঃ নজরুল ইসলাম', 'মোছাঃ সখিনা বেগম', sampleClsName, '২০২৫-২০২৬', '2010-03-14', '4.85', 'উত্তম চরিত্র ও নিয়মিত উপস্থিতি'],
      ['102', '202611877802', 'মোছাঃ খাদিজা খাতুন', 'মোঃ কামাল উদ্দিন', 'মোছাঃ সালমা আক্তার', activeClasses[1]?.name || sampleClsName, '২০২৫-২০২৬', '2008-11-04', '5.00', 'মেধাবী ও শৃঙ্খলাপরায়ণ'],
    ];
  }

  const buffer = buildExcelBuffer(headers, rows, type);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
});

app.post('/api/excel/export', requireAdminApi, verifySameOrigin, (req, res) => {
  try {
    let body = req.body || {};
    if (typeof body.payload === 'string') {
      body = JSON.parse(body.payload);
    }
    const { headers, rows, filename, sheetName } = body;
    if (!Array.isArray(headers) || !Array.isArray(rows)) {
      return res.status(400).json({ error: 'এক্সপোর্ট করার জন্য ডেটা পাওয়া যায়নি।' });
    }
    const safeFilename = String(filename || 'export.xlsx').replace(/[^a-zA-Z0-9._-]/g, '_');
    const buffer = buildExcelBuffer(headers, rows, String(sheetName || 'Sheet1'));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err.message || 'এক্সেল এক্সপোর্ট ব্যর্থ হয়েছে।' });
  }
});

app.post('/api/excel/results/export-all', requireAdminApi, verifySameOrigin, (req, res) => {
  try {
    let body = req.body || {};
    if (typeof body.payload === 'string') {
      body = JSON.parse(body.payload);
    }
    const store = loadExcelStore();
    const portal = loadPortalStore();
    const activeClassMap = buildDynamicClassMap(portal);
    const activeClasses = getActiveAcademicClasses(portal);
    const targetYear = normalizeExamMetaKey(body.year || '২০২৬', '২০২৬');
    const targetExam = normalizeExamMetaKey(body.examName || 'বার্ষিক পরীক্ষা', 'বার্ষিক পরীক্ষা');
    const classOrder = new Map(activeClasses.map((c, idx) => [String(c.id), idx]));

    const allExams = Object.values(store.results?.exams || {}).filter((ex) => {
      if (!ex || !Array.isArray(ex.rows) || ex.rows.length === 0) return false;
      if (body.scope === 'all_exams') return true;
      return normalizeExamMetaKey(ex.year || '২০২৬', '২০২৬') === targetYear
        && normalizeExamMetaKey(ex.examName || 'বার্ষিক পরীক্ষা', 'বার্ষিক পরীক্ষা') === targetExam;
    });

    allExams.sort((a, b) => {
      const oa = classOrder.has(String(a.classId || '')) ? classOrder.get(String(a.classId || '')) : 999;
      const ob = classOrder.has(String(b.classId || '')) ? classOrder.get(String(b.classId || '')) : 999;
      if (oa !== ob) return oa - ob;
      return String(a.className || '').localeCompare(String(b.className || ''), 'bn');
    });

    const summaryHeaders = ['শ্রেণি', 'পরীক্ষা', 'সাল', 'মোট শিক্ষার্থী', 'উত্তীর্ণ', 'প্রমোটেড', 'অকৃতকার্য', 'অনুপস্থিত', 'পাসের হার (%)', 'অবস্থা'];
    const summaryRows = [];
    const sheets = [];

    for (const ex of allExams) {
      const computed = computeResultSheet(ex, portal);
      const st = computed.stats || {};
      const clsLabel = formatClassLabel(ex.className || activeClassMap[ex.classId]?.name || 'শ্রেণি', ex.classId, activeClassMap);
      const isBoard = Boolean(st.isBoardExam);
      summaryRows.push([
        clsLabel,
        ex.examName || 'বার্ষিক পরীক্ষা',
        ex.year || '২০২৬',
        st.total || 0,
        st.passed || 0,
        st.promoted || 0,
        st.failed || 0,
        st.absent || 0,
        st.passRate || 0,
        ex.published !== false ? 'প্রকাশিত' : 'খসড়া',
      ]);

      const cols = Array.isArray(ex.columns) ? ex.columns : [];
      const headers = isBoard
        ? [...cols.map((c) => c.label), 'বিভাগ', 'মোট প্রাপ্ত নম্বর', 'পূর্ণমান', 'শতকরা (%)', 'GPA (৪র্থ ছাড়া)', 'চূড়ান্ত GPA', 'ফেল বিষয়', 'মেধাক্রম', 'ফলাফল']
        : [...cols.map((c) => c.label), 'বিভাগ', 'মোট প্রাপ্ত নম্বর', 'পূর্ণমান', 'শতকরা (%)', 'GPA', 'ফেল বিষয়', 'মেধাক্রম', 'ফলাফল'];
      const rows = computed.meritList.map((m) => [
        ...cols.map((c) => m.raw?.[c.key] ?? ''),
        m.groupLabel || 'সাধারণ',
        m.totalObtained,
        m.totalFullMarks,
        m.percentage,
        ...(isBoard ? [Number(m.gpaWithoutOptional ?? m.gpa).toFixed(2)] : []),
        m.gpa.toFixed(2),
        m.failCount,
        m.meritRank ?? '',
        m.statusBn,
      ]);

      sheets.push({
        name: body.scope === 'all_exams' ? `${clsLabel}_${ex.year || ''}` : clsLabel,
        headers,
        rows,
      });
    }

    const workbookSheets = [
      {
        name: 'সারসংক্ষেপ',
        headers: summaryHeaders,
        rows: summaryRows.length ? summaryRows : [['কোনো শ্রেণিতে এখনো ফলাফল এন্ট্রি নেই', '', '', 0, 0, 0, 0, 0, 0, '']],
      },
      ...sheets,
    ];

    const buffer = buildMultiSheetExcelBuffer(workbookSheets);
    const fname = `complete-result-${Date.now()}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err.message || 'কমপ্লিট রেজাল্ট ডাউনলোড ব্যর্থ হয়েছে।' });
  }
});

app.get('/api/excel/backups', requireAdminApi, (req, res) => {
  res.json({ backups: listBackups() });
});

app.post('/api/excel/backups/create', requireAdminApi, verifySameOrigin, (req, res) => {
  try {
    const store = loadExcelStore();
    const label = String(req.body?.label || '').trim();
    const { backup, backups } = createBackupSnapshot(store, { label });
    res.json({
      message: `ব্যাকআপ সফলভাবে সংরক্ষিত হয়েছে ("${backup.label}")।`,
      backup,
      backups,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'ব্যাকআপ তৈরি ব্যর্থ হয়েছে।' });
  }
});

app.post('/api/excel/backups/restore/:backupId', requireAdminApi, verifySameOrigin, (req, res) => {
  try {
    const { restoredLabel, store, backups } = restoreBackupSnapshot(req.params.backupId);
    res.json({
      message: `"${restoredLabel}" থেকে ডেটা সফলভাবে রিস্টোর করা হয়েছে।`,
      state: serializeExcelState(store),
      backups,
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'ব্যাকআপ রিস্টোর ব্যর্থ হয়েছে।' });
  }
});

app.delete('/api/excel/backups/:backupId', requireAdminApi, verifySameOrigin, (req, res) => {
  try {
    const backups = deleteBackupSnapshot(req.params.backupId);
    res.json({ message: 'ব্যাকআপ মুছে ফেলা হয়েছে।', backups });
  } catch (err) {
    res.status(400).json({ error: err.message || 'ব্যাকআপ মুছা যায়নি।' });
  }
});

app.get('/api/excel/backup/download', requireAdminApi, (req, res) => {
  try {
    const store = loadExcelStore();
    const payload = exportPortableBackupObject(store);
    const jsonStr = JSON.stringify(payload, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="nadufm-results-backup-${dateStamp}.json"`);
    res.send(jsonStr);
  } catch (err) {
    res.status(500).json({ error: err.message || 'ব্যাকআপ ফাইল ডাউনলোড ব্যর্থ হয়েছে।' });
  }
});

app.post('/api/excel/backup/restore-file', requireAdminApi, verifySameOrigin, (req, res) => {
  try {
    let parsedPayload = req.body?.data || req.body;
    if (typeof parsedPayload === 'string') {
      parsedPayload = JSON.parse(parsedPayload);
    }
    const { restoredLabel, store, backups } = restoreBackupFromData(parsedPayload);
    res.json({
      message: `"${restoredLabel}" থেকে সকল রেজাল্ট ও তথ্য রিস্টোর হয়েছে।`,
      state: serializeExcelState(store),
      backups,
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'ব্যাকআপ ফাইল রিস্টোর ব্যর্থ হয়েছে।' });
  }
});

app.post('/api/export/word', async (req, res) => {
  try {
    const html = String(req.body?.html || '');
    const rawPayload = req.body?.payload;
    let parsedPayload = null;
    if (typeof rawPayload === 'string' && rawPayload.trim()) {
      try {
        parsedPayload = JSON.parse(rawPayload);
      } catch {
        parsedPayload = null;
      }
    } else if (rawPayload && typeof rawPayload === 'object') {
      parsedPayload = rawPayload;
    }

    const pages = parsedPayload && Array.isArray(parsedPayload.pages) ? parsedPayload.pages : null;
    if ((!pages || !pages.length) && !html.trim()) {
      return res.status(400).send('ডকুমেন্টের কোনো কন্টেন্ট পাওয়া যায়নি।');
    }

    const orientation = (parsedPayload && parsedPayload.orientation) || req.body?.orientation || 'portrait';
    const title = (parsedPayload && parsedPayload.title) || req.body?.title || 'Document';
    const marginMm = (parsedPayload && parsedPayload.marginMm) || req.body?.marginMm || 14;
    const safeFilename = String(req.body?.filename || 'document.docx')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\.docx?$/i, '') + '.docx';

    const docBuffer = await buildDocxBuffer({
      pages,
      html,
      orientation,
      title,
      marginMm,
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Length', String(docBuffer.length));
    res.send(docBuffer);
  } catch (err) {
    res.status(500).send(err.message || 'Word (.docx) ফাইল তৈরি ব্যর্থ হয়েছে।');
  }
});

app.post('/api/export/pdf-relay', (req, res) => {
  try {
    let base64 = String(req.body?.data || '').trim();
    if (!base64) {
      return res.status(400).send('PDF ডেটা পাওয়া যায়নি।');
    }
    const commaIdx = base64.indexOf(',');
    if (commaIdx !== -1 && base64.slice(0, 30).includes('base64')) {
      base64 = base64.slice(commaIdx + 1);
    }
    const pdfBuffer = Buffer.from(base64, 'base64');
    if (!pdfBuffer.length) {
      return res.status(400).send('অবৈধ PDF ডেটা।');
    }
    const safeFilename = String(req.body?.filename || 'document.pdf')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\.pdf$/i, '') + '.pdf';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).send(err.message || 'PDF ডাউনলোড ব্যর্থ হয়েছে।');
  }
});

app.all(['/add_notice', '/add_notice.php'], requireAdminPage, verifySameOrigin, (req, res) => {
  let message = '';
  let messageType = 'green';
  const portal = loadPortalStore();
  let noticesList = portal.notices || [];
  let nextNoticeId = noticesList.reduce((max, n) => Math.max(max, Number(n.id) || 0), 0) + 1;

  if (req.query.delete) {
    const id = parseInt(String(req.query.delete), 10);
    noticesList = noticesList.filter((n) => n.id !== id);
    portal.notices = noticesList;
    savePortalStore(portal);
    message = 'মুছে ফেলা হয়েছে!';
    messageType = 'red';
  }

  if (req.method === 'POST' && req.body.notice_submit) {
    const date = String(req.body.notice_date || '').trim();
    const subject = String(req.body.subject || '').trim();
    const description = String(req.body.description || '').trim();
    const link = String(req.body.link || '').trim();
    const isNew = req.body.is_new ? 'yes' : 'no';
    const updateId = parseInt(String(req.body.update_id || ''), 10);

    if (updateId) {
      const idx = noticesList.findIndex((n) => n.id === updateId);
      if (idx !== -1) {
        noticesList[idx] = {
          ...noticesList[idx],
          notice_date: date,
          subject,
          description,
          link,
          is_new: isNew,
        };
      }
    } else {
      noticesList.push({
        id: nextNoticeId++,
        type: 'notice',
        notice_date: date,
        subject,
        description,
        link,
        is_new: isNew,
      });
    }
    portal.notices = noticesList;
    savePortalStore(portal);
    message = 'সফলভাবে সম্পন্ন হয়েছে!';
    messageType = 'green';
  }

  if (req.method === 'POST' && req.body.headline_submit) {
    const headlineText = String(req.body.headline_text || '').trim();
    if (headlineText) {
      noticesList.push({
        id: nextNoticeId++,
        type: 'headline',
        notice_date: new Date().toISOString().slice(0, 10),
        subject: headlineText,
        description: '',
        link: '',
        is_new: 'no',
      });
      portal.notices = noticesList;
      savePortalStore(portal);
      message = 'হেডলাইন আপডেট হয়েছে!';
      messageType = 'blue';
    }
  }

  let editData = { id: '', date: '', subject: '', description: '', link: '', isNew: '' };
  if (req.query.edit) {
    const editId = parseInt(String(req.query.edit), 10);
    const found = noticesList.find((n) => n.id === editId);
    if (found) {
      editData = {
        id: found.id,
        date: found.notice_date,
        subject: found.subject,
        description: found.description,
        link: found.link,
        isNew: found.is_new,
      };
    }
  }

  const notices = noticesList.filter((n) => n.type === 'notice').sort((a, b) => b.id - a.id);
  const headlines = noticesList.filter((n) => n.type === 'headline').sort((a, b) => b.id - a.id);

  res.render('add_notice', {
    message,
    messageType,
    editData,
    notices,
    currentHeadline: headlines[0] || null,
  });
});

app.post('/api/portal/notices', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  let noticesList = portal.notices || [];
  const nextNoticeId = noticesList.reduce((max, n) => Math.max(max, Number(n.id) || 0), 0) + 1;
  const body = req.body || {};
  const date = String(body.notice_date || '').trim();
  const subject = String(body.subject || '').trim();
  const description = String(body.description || '').trim();
  const link = String(body.link || '').trim();
  const isNew = body.is_new === true || body.is_new === 'yes' || body.is_new === 'on' || body.is_new === '1' ? 'yes' : 'no';
  const updateId = parseInt(String(body.update_id || ''), 10);

  if (!date || !subject) {
    return res.status(400).json({ error: 'তারিখ ও বিষয় আবশ্যক।' });
  }

  let savedId = updateId || nextNoticeId;
  if (updateId) {
    const idx = noticesList.findIndex((n) => n.id === updateId);
    if (idx !== -1) {
      noticesList[idx] = {
        ...noticesList[idx],
        notice_date: date,
        subject,
        description,
        link,
        is_new: isNew,
      };
    } else {
      noticesList.push({
        id: nextNoticeId,
        type: 'notice',
        notice_date: date,
        subject,
        description,
        link,
        is_new: isNew,
      });
      savedId = nextNoticeId;
    }
  } else {
    noticesList.push({
      id: nextNoticeId,
      type: 'notice',
      notice_date: date,
      subject,
      description,
      link,
      is_new: isNew,
    });
  }
  portal.notices = noticesList;
  savePortalStore(portal);
  res.json({
    ok: true,
    id: savedId,
    notices: noticesList.filter((n) => n.type === 'notice').sort((a, b) => b.id - a.id),
  });
});

app.delete('/api/portal/notices/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = parseInt(String(req.params.id || '0'), 10);
  const portal = loadPortalStore();
  portal.notices = (portal.notices || []).filter((n) => n.id !== id);
  savePortalStore(portal);
  res.json({
    ok: true,
    notices: (portal.notices || []).filter((n) => n.type === 'notice').sort((a, b) => b.id - a.id),
  });
});

app.post('/api/portal/headline', requireAdminApi, verifySameOrigin, (req, res) => {
  const headlineText = String(req.body?.headline_text || '').trim();
  if (!headlineText) {
    return res.status(400).json({ error: 'ঘোষণার লেখা আবশ্যক।' });
  }
  const portal = loadPortalStore();
  const noticesList = portal.notices || [];
  const nextNoticeId = noticesList.reduce((max, n) => Math.max(max, Number(n.id) || 0), 0) + 1;
  const newHeadline = {
    id: nextNoticeId,
    type: 'headline',
    notice_date: new Date().toISOString().slice(0, 10),
    subject: headlineText,
    description: '',
    link: '',
    is_new: 'no',
  };
  noticesList.push(newHeadline);
  portal.notices = noticesList;
  savePortalStore(portal);
  res.json({
    ok: true,
    currentHeadline: newHeadline,
    headlines: getHeadlines(),
  });
});

app.all(['/result', '/result.php', '/view_result.php'], async (req, res) => {
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  const activeClassMap = buildDynamicClassMap(portal);
  const allUploadedExams = getUploadedExamsSummary(excelStore, { activeClassMap, portal });
  const availableYears = getAvailableExamYears(excelStore, activeClassMap, allUploadedExams, portal);
  let studentResult = null;
  let selectedClassName = '';
  let selectedClassValue = String(req.query.class || '');
  let selectedClassKey = '';
  let searchedRoll = String(req.query.roll || '').trim();
  let selectedExamTitle = '';
  let selectedExamYear = '';
  let searchError = '';

  const hasPostSearch = req.method === 'POST' && Boolean(req.body.view_result);
  const hasQuerySearch = Boolean(req.query.class && req.query.roll);
  const selectedYear = normalizeYearKey(hasPostSearch ? (req.body.year || '') : (req.query.year || ''));
  const uploadedExams = selectedYear
    ? allUploadedExams.filter((ex) => normalizeYearKey(ex.year) === selectedYear)
    : allUploadedExams;

  if (hasPostSearch || hasQuerySearch) {
    const searchClass = hasPostSearch
      ? String(req.body.student_class || '')
      : String(req.query.class || '');
    const searchRollRaw = (hasPostSearch
      ? String(req.body.roll_number || '')
      : String(req.query.roll || '')).trim();
    searchedRoll = searchRollRaw;
    const searchRollNorm = normalizeRollKey(searchRollRaw);
    selectedClassValue = searchClass;
    const strippedClass = searchClass.replace(/^excel:(?:exam_class_)?/i, '');
    const normCls = normalizeClassInput(strippedClass, activeClassMap);
    selectedClassKey = normCls.key || '';

    // 1) Check uploaded published Excel result sheet first
    const viewerIsAdminResult = Boolean(getValidAdminSession(req));
    const activeExamIdRes = String(excelStore.results?.activeExamId || '');
    let candidateExams = [];

    if (searchClass.startsWith('excel:')) {
      const eid = searchClass.slice(6);
      const candidate = excelStore.results?.exams?.[eid] || null;
      const clsAllowed = !candidate?.classId || Object.prototype.hasOwnProperty.call(activeClassMap, String(candidate.classId));
      if (candidate && ((isExamPublished(candidate) && clsAllowed) || (viewerIsAdminResult && Array.isArray(candidate.rows) && candidate.rows.length > 0))) {
        if (selectedYear && normalizeYearKey(candidate.year || '২০২৬') !== selectedYear) {
          const clsTarget = candidate.classId || candidate.className || '';
          const normCand = normalizeClassInput(clsTarget, activeClassMap);
          candidateExams = Object.values(excelStore.results?.exams || {}).filter((ex) => {
            if (!isExamPublished(ex)) return false;
            if (ex.classId && Object.keys(activeClassMap).length > 0 && !Object.prototype.hasOwnProperty.call(activeClassMap, String(ex.classId))) return false;
            if (normalizeYearKey(ex.year || '২০২৬') !== selectedYear) return false;
            const exNorm = normalizeClassInput(ex.className || ex.classId || '', activeClassMap);
            return String(ex.classId) === String(clsTarget) || (normCand.key && exNorm.key === normCand.key);
          });
        } else {
          candidateExams = [candidate];
        }
      }
    } else {
      candidateExams = Object.values(excelStore.results?.exams || {}).filter((ex) => {
        if (!isExamPublished(ex)) return false;
        if (ex.classId && Object.keys(activeClassMap).length > 0 && !Object.prototype.hasOwnProperty.call(activeClassMap, String(ex.classId))) return false;
        if (selectedYear && normalizeYearKey(ex.year || '২০২৬') !== selectedYear) return false;
        if (String(ex.classId) === searchClass) return true;
        const exCls = normalizeClassInput(ex.className || ex.classId || '', activeClassMap);
        return Boolean(normCls.key && exCls.key && normCls.key === exCls.key);
      });
    }

    candidateExams.sort((a, b) => {
      if (a.id === activeExamIdRes) return -1;
      if (b.id === activeExamIdRes) return 1;
      const ya = parseInt(bnToEnNumber(a.year || ''), 10) || 0;
      const yb = parseInt(bnToEnNumber(b.year || ''), 10) || 0;
      if (yb !== ya) return yb - ya;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });

    for (const matchedExcelExam of candidateExams) {
      if (!matchedExcelExam || !Array.isArray(matchedExcelExam.rows) || matchedExcelExam.rows.length === 0) continue;
      const { evaluatedRows } = computeResultSheet(matchedExcelExam, portal);
      const found = evaluatedRows.find((r) => normalizeRollKey(r.roll) === searchRollNorm);
      if (!found) continue;

      selectedClassName = matchedExcelExam.className || (activeClassMap[matchedExcelExam.classId]?.name || '');
      selectedClassKey = String(matchedExcelExam.classId || selectedClassKey || '');
      selectedExamYear = normalizeYearKey(matchedExcelExam.year || '২০২৬');
      selectedExamTitle = matchedExcelExam.title || `${matchedExcelExam.examName || 'বার্ষিক পরীক্ষা'} (${matchedExcelExam.year || '২০২৬'})`;

      const unified = findUnifiedStudents(excelStore, portal, {
        classParam: selectedClassName || searchClass,
        rollParam: found.roll,
        yearParam: selectedExamYear,
      }).exact;

      studentResult = {
        name: found.name || unified?.name_bn || '—',
        displayName: found.displayName || formatStudentNameWithGroup(found.name || unified?.name_bn || '—', Boolean(found.isScience)),
        isScience: Boolean(found.isScience),
        groupLabel: found.groupLabel || (found.isScience ? 'বিজ্ঞান' : 'সাধারণ'),
        father: found.father || unified?.father_bn || '',
        mother: unified?.mother_bn || '',
        id: found.studentId || unified?.id || '',
        roll: found.roll,
        subs: found.subjects.map((s) => ({
          name: s.name,
          fm: s.fullMarks,
          obtained: s.obtained,
          display_avg: s.averageMark ?? s.numericMark,
          sum: s.numericMark,
          is_fail: s.isFail,
          grade: s.grade,
          gp: s.gp,
          isCombined: Boolean(s.isCombined),
          isOptional: Boolean(s.isOptional),
        })),
        total: found.totalObtained,
        tfm: found.totalFullMarks,
        fail: found.failCount,
        gpa: found.gpa,
        gpaWithoutOptional: found.gpaWithoutOptional ?? found.gpa,
        isBoardExam: Boolean(found.isBoardExam),
        boardType: found.boardType || '',
        hasOptionalSubject: Boolean(found.hasOptionalSubject),
        optionalSubjectName: found.optionalSubjectName || '',
        optionalBonus: found.optionalBonus || 0,
        optionalFailCount: found.optionalFailCount || 0,
        meritRank: found.meritRank,
        status: found.status,
        statusBn: found.statusBn,
        isPromoted: found.isPromoted,
        promotionNote: found.promotionNote,
        examName: matchedExcelExam.examName || 'বার্ষিক পরীক্ষা',
        year: matchedExcelExam.year || '২০২৬',
      };
      break;
    }

    // 2) Fallback to Google Sheets CSV if not found in uploaded Excel sheets (for default/current year only)
    const csvClassKey = Object.prototype.hasOwnProperty.call(activeClassMap, searchClass)
      ? searchClass
      : (Object.prototype.hasOwnProperty.call(activeClassMap, normCls.key) ? normCls.key : '');
    if (!studentResult && csvClassKey && (!selectedYear || selectedYear === '2026')) {
      selectedClassName = activeClassMap[csvClassKey].name;
      selectedExamTitle = 'বার্ষিক পরীক্ষা (২০২৬) - একাডেমিক ট্রান্সক্রিপ্ট';
      selectedExamYear = '2026';
      const gid = activeClassMap[csvClassKey].gid;
      if (gid) {
        const csvUrl = `https://docs.google.com/spreadsheets/d/e/2PACX-1vSYfZ7IOoN4gbjjSgT02E1ugUQvhPmL39Ch4gJns0GGbb9OrCO4Wm9hdmbpPaEerRC5m2S0-WOJQcV4/pub?output=csv&gid=${gid}`;

        try {
          const response = await fetch(csvUrl);
          if (response.ok) {
            const csvText = await response.text();
            const rows = parseCsv(csvText);
            if (rows.length > 1) {
              const syntheticExam = buildCsvSyntheticExam(csvClassKey, selectedClassName, rows);
              const { evaluatedRows } = computeResultSheet(syntheticExam, portal);
              const found = evaluatedRows.find((r) => normalizeRollKey(r.roll) === searchRollNorm);
              if (found) {
                const unifiedCsv = findUnifiedStudents(excelStore, portal, {
                  classParam: selectedClassName || csvClassKey,
                  rollParam: found.roll,
                  yearParam: '2026',
                }).exact;
                studentResult = {
                  name: found.name || unifiedCsv?.name_bn || '—',
                  displayName: found.displayName || formatStudentNameWithGroup(found.name || unifiedCsv?.name_bn || '—', Boolean(found.isScience)),
                  isScience: Boolean(found.isScience),
                  groupLabel: found.groupLabel || (found.isScience ? 'বিজ্ঞান' : 'সাধারণ'),
                  father: found.father || unifiedCsv?.father_bn || '',
                  mother: unifiedCsv?.mother_bn || '',
                  id: found.studentId || unifiedCsv?.id || unifiedCsv?.reg_no || '',
                  roll: found.roll,
                  subs: found.subjects.map((s) => ({
                    name: s.name,
                    fm: s.fullMarks,
                    obtained: s.obtained,
                    display_avg: s.averageMark ?? s.numericMark,
                    sum: s.numericMark,
                    is_fail: s.isFail,
                    grade: s.grade,
                    gp: s.gp,
                    isCombined: Boolean(s.isCombined),
                    isOptional: Boolean(s.isOptional),
                  })),
                  total: found.totalObtained,
                  tfm: found.totalFullMarks,
                  fail: found.failCount,
                  gpa: found.gpa,
                  gpaWithoutOptional: found.gpaWithoutOptional ?? found.gpa,
                  isBoardExam: Boolean(found.isBoardExam),
                  boardType: found.boardType || '',
                  hasOptionalSubject: Boolean(found.hasOptionalSubject),
                  optionalSubjectName: found.optionalSubjectName || '',
                  optionalBonus: found.optionalBonus || 0,
                  optionalFailCount: found.optionalFailCount || 0,
                  meritRank: found.meritRank,
                  status: found.status,
                  statusBn: found.statusBn,
                  isPromoted: found.isPromoted,
                  examName: 'বার্ষিক পরীক্ষা',
                  year: '২০২৬',
                };
              }
            }
          }
        } catch (err) {
          console.warn('Failed to fetch result CSV:', err.message);
        }
      }
    }

    if (!studentResult) {
      searchError = selectedYear
        ? `দুঃখিত! ${convertToBengali(selectedYear)} সালের এই শ্রেণি ও রোল নম্বরের কোনো ফলাফল পাওয়া যায়নি।`
        : 'দুঃখিত! এই রোল নম্বরের কোনো ফলাফল পাওয়া যায়নি।';
    }
    if (csvClassKey && !selectedClassKey) {
      selectedClassKey = csvClassKey;
    }
  } else if (selectedClassValue) {
    const preNorm = normalizeClassInput(selectedClassValue.replace(/^excel:(?:exam_class_)?/i, ''), activeClassMap);
    selectedClassKey = preNorm.key || '';
  }

  res.render('result', {
    pageTitle: 'অনলাইন ফলাফল - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    classMap: activeClassMap,
    uploadedExams,
    allUploadedExams,
    availableYears,
    selectedYear,
    selectedExamYear: selectedExamYear || selectedYear,
    studentResult,
    selectedClassName,
    selectedClassValue,
    selectedClassKey,
    searchedRoll,
    selectedExamTitle,
    searchError,
    convertToBengali,
    getGradeInfo,
  });
});

app.all(['/accounting_entry', '/accounting_entry.php'], requireAdminPage, (req, res) => {
  res.render('accounting_entry', {
    pageTitle: 'হিসাব এন্ট্রি - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    isEmbedded: req.query.embed === '1',
  });
});

app.all(['/accounting_report', '/accounting_report.php'], requireAdminPage, (req, res) => {
  res.render('accounting_report', {
    pageTitle: 'আয়-ব্যয় স্মার্ট রিপোর্ট - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
  });
});

app.all(['/admission', '/admission.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('admission', {
    pageTitle: 'অনলাইন ভর্তি ফরম - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    academicClasses: getActiveAcademicClasses(portal),
    academicYears: getActiveAcademicYears(portal),
    currentAcademicYear: getCurrentAcademicYear(portal),
  });
});

app.all(['/admit', '/admit.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('admit', {
    pageTitle: 'এডমিট কার্ড ডাউনলোড - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    classMap: buildDynamicClassMap(portal),
    convertToBengali,
  });
});

app.all(['/id-card', '/id-card.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  res.render('id-card', {
    pageTitle: 'শিক্ষার্থী আইডি কার্ড - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    classMap: buildDynamicClassMap(portal),
    convertToBengali,
  });
});

app.all(['/student-search', '/student-search.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('student-search', {
    pageTitle: 'শিক্ষার্থী তথ্য অনুসন্ধান - নলতা আহছানিয়া দারুল উলুম মাদ্রাসা',
    classMap: buildDynamicClassMap(portal),
    convertToBengali,
  });
});

// Teacher Portal Routes & APIs
app.get(['/teacher-portal', '/teacher-portal.php', '/teacher.php'], requireTeacherPage, (req, res) => {
  const sess = getValidTeacherSession(req);
  res.render('teacher-portal', {
    pageTitle: 'শিক্ষক পোর্টাল - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    teacherProfile: sanitizeTeacherPublicProfile(sess.teacher, sess.account),
  });
});

app.get('/api/teacher/bootstrap', requireTeacherApi, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const portal = loadPortalStore();
  const tStore = loadTeacherPortalStore();
  const excelStore = loadExcelStore();
  const activeClassMap = buildDynamicClassMap(portal);
  const activeClasses = getActiveAcademicClasses(portal);
  const activeSubjects = getActiveAcademicSubjects(portal);

  const students = getUnifiedStudents(excelStore, portal).map((s) => ({
    id: s.id || s.reg_no || '',
    name: s.name_bn || s.name_en || '',
    roll: s.roll || '',
    classId: s.classKey || '',
    className: s.class_name || '',
    father: s.father_bn || '',
    mother: s.mother_bn || '',
    mobile: s.mobile || '',
    dob: s.dob || '',
    address: s.address || '',
    photo: s.photo || '',
  }));

  const serializeTeacherExam = (ex, activeClassMapRef, portalRef) => {
    const classAllowed = isClassAllowedForTeacher(account, ex, teacher);
    const cols = Array.isArray(ex.columns) ? ex.columns : [];
    const editableColumnKeys = classAllowed
      ? cols.filter((c) => c.isSubject && isSubjectAllowedForTeacher(teacher, account, c.label, ex)).map((c) => c.key)
      : [];
    const yr = String(ex.year || '২০২৬').trim();
    return {
      id: ex.id,
      classId: ex.classId || '',
      className: ex.className || (activeClassMapRef[ex.classId]?.name || ''),
      examName: ex.examName || 'বার্ষিক পরীক্ষা',
      year: yr,
      yearKey: normalizeYearKey(yr),
      published: Boolean(ex.published),
      columns: cols,
      mapping: ex.mapping || {},
      rows: Array.isArray(ex.rows) ? ex.rows : [],
      computed: computeResultSheet(ex, portalRef),
      classAllowed,
      editableColumnKeys,
    };
  };

  const examsMap = (excelStore.results && excelStore.results.exams) || {};
  const exams = Object.values(examsMap)
    .filter((ex) => !ex.classId || Object.keys(activeClassMap).length === 0 || Object.prototype.hasOwnProperty.call(activeClassMap, String(ex.classId)))
    .map((ex) => serializeTeacherExam(ex, activeClassMap, portal));

  const yearKeySet = new Set(['2027', '2026', '2025']);
  for (const yr of getActiveAcademicYears(portal)) {
    if (yr && yr.key) yearKeySet.add(yr.key);
  }
  const curEnYear = new Date().getFullYear();
  if (curEnYear >= 2020 && curEnYear <= 2099) yearKeySet.add(String(curEnYear));
  for (const ex of exams) {
    if (ex.yearKey) yearKeySet.add(ex.yearKey);
  }
  for (const st of students) {
    const matches = bnToEnNumber(String(st.session || '')).match(/(?:19|20)\d{2}/g);
    if (matches) matches.forEach((y) => yearKeySet.add(y));
  }
  const availableExamYears = Array.from(yearKeySet)
    .filter((y) => /^\d{4}$/.test(y))
    .sort((a, b) => Number(b) - Number(a))
    .map((y) => ({ key: y, label: convertToBengali(y) }));

  const tid = String(teacher.id);
  const lessonPlans = (tStore.lessonPlans || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  const reminders = (tStore.reminders || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => `${a.remindDate || ''} ${a.remindTime || ''}`.localeCompare(`${b.remindDate || ''} ${b.remindTime || ''}`));
  const syllabusEntries = (tStore.syllabusEntries || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  const suggestions = (tStore.suggestions || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  const leaveRequests = (tStore.leaveRequests || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const notes = (tStore.notes || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
  const attendanceRecords = (tStore.attendanceRecords || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => `${b.date || ''} ${b.updatedAt || b.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  const todayRoutines = sortTodayRoutinesList(
    (tStore.todayRoutines || []).filter((x) => String(x.teacherId) === tid)
  );
  const homeworkLogs = (tStore.homeworkLogs || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => `${b.date || ''} ${b.updatedAt || b.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  const studentObservations = (tStore.studentObservations || [])
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b) => `${b.date || ''} ${b.updatedAt || b.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  const specialCareStudents = getVisibleSpecialCareForTeacher(tStore, teacher, account);
  const specialCareSuggestions = computeSpecialCareSuggestions(excelStore, portal, tStore, {
    teacher,
    account,
    studentsList: students,
  });

  const allowedNctbBooks = filterNctbBooksForTeacher(teacher, account, listNctbBooksPublic());
  const allowedNctbClasses = filterNctbClassesForTeacher(allowedNctbBooks, NCTB_CLASSES);

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    teacher: sanitizeTeacherPublicProfile(teacher, account),
    students,
    classMap: activeClassMap,
    academicClasses: activeClasses,
    academicSubjects: activeSubjects,
    availableExamYears,
    exams,
    notices: getNoticesForBoard(),
    headlines: getHeadlines(),
    routines: portal.routines || [],
    officialSyllabus: portal.syllabus || [],
    lessonPlans,
    reminders,
    syllabusEntries,
    suggestions,
    leaveRequests,
    leaveSummary: computeLeaveSummary(tStore.leaveRequests, tid, account),
    notes,
    attendanceRecords,
    todayRoutines,
    nctbBooks: allowedNctbBooks,
    nctbClasses: allowedNctbClasses,
    nctbLevelLabels: NCTB_LEVEL_LABELS,
    homeworkLogs,
    studentObservations,
    specialCareStudents,
    specialCareSuggestions,
  });
});

app.post('/api/teacher/results/prepare-sheet', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  if (!hasAllSubjectMarksPrivilege(teacher, account)) {
    return res.status(403).json({
      error: 'নতুন নম্বর শিট তৈরি বা শিক্ষার্থী লোড করার অনুমতি কেবল অধ্যক্ষ, উপাধ্যক্ষ ও অফিস স্টাফদের জন্য প্রযোজ্য।',
    });
  }

  const portal = loadPortalStore();
  const store = loadExcelStore();
  const activeClassMap = buildDynamicClassMap(portal);
  const activeClasses = getActiveAcademicClasses(portal);

  const rawClassInput = String(req.body?.classId || req.body?.className || '').trim();
  const matchedClass = activeClasses.find((c) => {
    if (String(c.id) === rawClassInput) return true;
    const normCls = normalizeClassInput(c.name, activeClassMap);
    const normInp = normalizeClassInput(rawClassInput, activeClassMap);
    return normCls.key && normCls.key === normInp.key;
  });
  if (!matchedClass) {
    return res.status(400).json({ error: 'সঠিক সক্রিয় শ্রেণি নির্বাচন করুন।' });
  }

  const rawYear = String(req.body?.year || '২০২৬').trim();
  const yearKey = normalizeYearKey(rawYear);
  const yearNum = Number.parseInt(yearKey, 10);
  if (!/^\d{4}$/.test(yearKey) || Number.isNaN(yearNum) || yearNum < 1990 || yearNum > 2099) {
    return res.status(400).json({ error: 'সঠিক শিক্ষাবর্ষ (সাল) প্রদান করুন।' });
  }
  const yearBn = convertToBengali(yearKey);
  const examName = String(req.body?.examName || 'বার্ষিক পরীক্ষা').trim().slice(0, 80) || 'বার্ষিক পরীক্ষা';
  const examIdReq = String(req.body?.examId || '').trim();
  const syncStudents = req.body?.syncStudents !== false;

  if (!store.results || typeof store.results !== 'object') {
    store.results = { activeExamId: '', exams: {} };
  }
  if (!store.results.exams || typeof store.results.exams !== 'object') {
    store.results.exams = {};
  }

  let exam = examIdReq ? store.results.exams[examIdReq] : null;
  if (!exam) {
    const targetExamKey = normalizeExamMetaKey(examName, 'বার্ষিক পরীক্ষা');
    exam = Object.values(store.results.exams).find((ex) => {
      const exClassKey = normalizeClassInput(ex.classId || ex.className || '', activeClassMap).key;
      const exYearKey = normalizeYearKey(ex.year || '২০২৬');
      const exNameKey = normalizeExamMetaKey(ex.examName, 'বার্ষিক পরীক্ষা');
      return exClassKey === matchedClass.id && exYearKey === yearKey && exNameKey === targetExamKey;
    }) || null;
  }

  let created = false;
  if (!exam) {
    const newId = `exam_${matchedClass.id}_${yearKey}_${Date.now()}`;
    const columns = buildResultColumnsFromCurriculum(portal, matchedClass.id);
    exam = {
      id: newId,
      title: `${formatClassLabel(matchedClass.name, matchedClass.id, activeClassMap)} — ${examName} (${yearBn})`,
      classId: matchedClass.id,
      className: matchedClass.name,
      examName,
      year: yearBn,
      published: false,
      publishedAt: null,
      passPercent: 33,
      maxPromoteFail: 0,
      promotionLabel: 'বিশেষ বিবেচনায় প্রমোটেড',
      columns,
      mapping: { roll: 'roll', name: 'name', father: 'father', id: '', group: 'group', optionalSubject: '' },
      rows: [],
      updatedAt: new Date().toISOString(),
    };
    created = true;
  }

  let addedStudents = 0;
  if (syncStudents) {
    const rollCol = exam.mapping?.roll || 'roll';
    const nameCol = exam.mapping?.name || 'name';
    const fatherCol = exam.mapping?.father || 'father';
    const groupCol = exam.mapping?.group || 'group';

    const existingRows = Array.isArray(exam.rows) ? exam.rows.map((r) => ({ ...r })) : [];
    const seenRolls = new Set(
      existingRows
        .map((r) => normalizeRollKey(r[rollCol] || r['রোল'] || ''))
        .filter(Boolean)
    );

    const allStudents = getUnifiedStudents(store, portal).filter((s) => s.classKey === matchedClass.id);
    const yearMatched = allStudents.filter((s) => {
      const sessMatches = bnToEnNumber(String(s.session || '')).match(/(?:19|20)\d{2}/g) || [];
      return sessMatches.includes(yearKey);
    });
    const activeRosterFallback = allStudents.filter((s) => s.source !== 'results');
    const candidates = yearMatched.length > 0 ? yearMatched : activeRosterFallback;
    const idCol = exam.mapping?.id || '';

    const toAppend = [];
    for (const stu of candidates) {
      const rKey = normalizeRollKey(stu.roll);
      if (!rKey || seenRolls.has(rKey)) continue;
      seenRolls.add(rKey);
      const rowObj = {
        _id: `row_${matchedClass.id}_${rKey}_${Date.now()}_${addedStudents}`,
      };
      rowObj[rollCol] = String(stu.roll || '');
      rowObj[nameCol] = String(stu.name_bn || stu.name_en || '');
      rowObj[fatherCol] = String(stu.father_bn || '');
      rowObj[groupCol] = String(stu.group || '');
      if (idCol) rowObj[idCol] = String(stu.id || stu.reg_no || '');
      toAppend.push(rowObj);
      addedStudents++;
    }

    if (toAppend.length > 0) {
      exam.rows = [...existingRows, ...toAppend].sort((a, b) => {
        const ra = Number(bnToEnNumber(String(a[rollCol] || a['রোল'] || '999999')));
        const rb = Number(bnToEnNumber(String(b[rollCol] || b['রোল'] || '999999')));
        return (Number.isFinite(ra) ? ra : 999999) - (Number.isFinite(rb) ? rb : 999999);
      });
    }
  }

  exam.updatedAt = new Date().toISOString();
  store.results.exams[exam.id] = exam;
  if (ensureAcademicYearInPortal(portal, yearKey)) savePortalStore(portal);
  saveExcelStore(store);

  const cols = Array.isArray(exam.columns) ? exam.columns : [];
  const editableColumnKeys = cols
    .filter((c) => c.isSubject && isSubjectAllowedForTeacher(teacher, account, c.label, exam))
    .map((c) => c.key);

  const nextAvailableYears = getActiveAcademicYears(portal).map((y) => ({
    key: y.key,
    label: y.label || convertToBengali(y.key),
  }));

  res.json({
    ok: true,
    created,
    addedStudents,
    availableExamYears: nextAvailableYears,
    message: created
      ? `${matchedClass.name} (${yearBn} - ${examName}) নম্বর শিট তৈরি হয়েছে (${convertToBengali(addedStudents)} জন শিক্ষার্থী)।`
      : addedStudents > 0
        ? `শিটে নতুন ${convertToBengali(addedStudents)} জন শিক্ষার্থী যুক্ত করা হয়েছে।`
        : 'নম্বর শিট প্রস্তুত রয়েছে।',
    exam: {
      id: exam.id,
      classId: exam.classId || '',
      className: exam.className || matchedClass.name,
      examName: exam.examName || examName,
      year: exam.year || yearBn,
      yearKey: normalizeYearKey(exam.year || yearBn),
      published: Boolean(exam.published),
      columns: cols,
      mapping: exam.mapping || {},
      rows: Array.isArray(exam.rows) ? exam.rows : [],
      computed: computeResultSheet(exam, portal),
      classAllowed: true,
      editableColumnKeys,
    },
  });
});

app.post('/api/teacher/results/update-marks', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const examId = String(req.body?.examId || '').trim();
  const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
  if (!examId || updates.length === 0) {
    return res.status(400).json({ error: 'পরীক্ষা ও পরিবর্তিত নম্বর প্রদান করুন।' });
  }

  const store = loadExcelStore();
  const exam = store.results?.exams?.[examId];
  if (!exam) {
    return res.status(404).json({ error: 'নির্বাচিত পরীক্ষার শিট পাওয়া যায়নি।' });
  }

  if (!isClassAllowedForTeacher(account, exam, teacher)) {
    return res.status(403).json({ error: 'আপনার জন্য নির্ধারিত শ্রেণি ব্যতীত অন্য শ্রেণির নম্বর পরিবর্তন করা যাবে না।' });
  }

  const cols = Array.isArray(exam.columns) ? exam.columns : [];
  const colByKey = new Map(cols.map((c) => [String(c.key), c]));
  const editableKeys = new Set(
    cols
      .filter((c) => c.isSubject && isSubjectAllowedForTeacher(teacher, account, c.label, exam))
      .map((c) => String(c.key))
  );

  if (editableKeys.size === 0) {
    return res.status(403).json({ error: 'এই পরীক্ষায় আপনার নির্ধারিত কোনো বিষয়ের কলাম পাওয়া যায়নি।' });
  }

  const rows = Array.isArray(exam.rows) ? exam.rows.map((r) => ({ ...r })) : [];

  for (const u of updates) {
    const colKey = String(u?.colKey || '');
    if (!editableKeys.has(colKey)) {
      return res.status(403).json({ error: 'অননুমোদিত বিষয়! আপনি শুধুমাত্র আপনার নিজ বিষয়ের নম্বর আপডেট করতে পারবেন।' });
    }
    const col = colByKey.get(colKey);
    const fullMarks = Number(col?.fullMarks) > 0 ? Number(col.fullMarks) : 100;

    let targetIdx = -1;
    if (u?.rowId) {
      targetIdx = rows.findIndex((r) => String(r._id || '') === String(u.rowId));
    }
    if (targetIdx === -1 && Number.isInteger(u?.rowIndex) && u.rowIndex >= 0 && u.rowIndex < rows.length) {
      targetIdx = u.rowIndex;
    }
    if (targetIdx === -1) {
      return res.status(400).json({ error: 'শিক্ষার্থীর সারি খুঁজে পাওয়া যায়নি।' });
    }

    const rawStr = String(u?.value ?? '').trim();
    if (rawStr === '') {
      rows[targetIdx][colKey] = '';
    } else if (/^(?:abs|absent|অনুপস্থিত|অনু)$/i.test(rawStr)) {
      rows[targetIdx][colKey] = 'Abs';
    } else {
      const enNum = Number(bnToEnNumber(rawStr));
      if (!Number.isFinite(enNum) || enNum < 0 || enNum > fullMarks) {
        return res.status(400).json({
          error: `"${col?.label || colKey}" বিষয়ের নম্বর ০ থেকে ${convertToBengali(fullMarks)} এর মধ্যে হতে হবে।`,
        });
      }
      rows[targetIdx][colKey] = String(Math.round(enNum * 100) / 100);
    }
  }

  exam.rows = rows;
  exam.updatedAt = new Date().toISOString();
  store.results.exams[examId] = exam;
  saveExcelStore(store);

  const portal = loadPortalStore();
  res.json({
    ok: true,
    message: 'নম্বর সফলভাবে সংরক্ষিত হয়েছে এবং ফলাফল পুনর্গণনা সম্পন্ন হয়েছে।',
    exam: {
      id: exam.id,
      classId: exam.classId || '',
      className: exam.className || '',
      examName: exam.examName || 'বার্ষিক পরীক্ষা',
      year: exam.year || '২০২৬',
      yearKey: normalizeYearKey(exam.year || '২০২৬'),
      published: Boolean(exam.published),
      columns: cols,
      mapping: exam.mapping || {},
      rows: exam.rows,
      computed: computeResultSheet(exam, portal),
      classAllowed: true,
      editableColumnKeys: Array.from(editableKeys),
    },
  });
});

// Teacher Lesson Plans
app.post('/api/teacher/lesson-plans', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher } = req.teacherSession;
  const tid = String(teacher.id);
  const b = req.body || {};
  const className = String(b.className || '').trim();
  const subject = String(b.subject || '').trim();
  const topic = String(b.topic || '').trim();
  if (!className || !subject || !topic) {
    return res.status(400).json({ error: 'শ্রেণি, বিষয় এবং পাঠের শিরোনাম আবশ্যক।' });
  }

  const tStore = loadTeacherPortalStore();
  const now = new Date().toISOString();
  const status = ['planned', 'in-progress', 'completed'].includes(String(b.status))
    ? String(b.status)
    : 'planned';
  const id = b.id ? String(b.id).trim() : '';

  if (id) {
    const idx = tStore.lessonPlans.findIndex((x) => String(x.id) === id);
    if (idx === -1 || String(tStore.lessonPlans[idx].teacherId) !== tid) {
      return res.status(404).json({ error: 'পাঠ পরিকল্পনা পাওয়া যায়নি।' });
    }
    tStore.lessonPlans[idx] = {
      ...tStore.lessonPlans[idx],
      className,
      subject,
      topic,
      targetDate: String(b.targetDate || '').trim(),
      method: String(b.method || '').trim(),
      homework: String(b.homework || '').trim(),
      status,
      updatedAt: now,
    };
  } else {
    tStore.lessonPlans.unshift({
      id: `lp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      className,
      subject,
      topic,
      targetDate: String(b.targetDate || '').trim(),
      method: String(b.method || '').trim(),
      homework: String(b.homework || '').trim(),
      status,
      createdAt: now,
      updatedAt: now,
    });
  }
  saveTeacherPortalStore(tStore);
  const lessonPlans = tStore.lessonPlans
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  res.json({ ok: true, lessonPlans });
});

app.patch('/api/teacher/lesson-plans/:id/status', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const status = String(req.body?.status || '').trim();
  if (!['planned', 'in-progress', 'completed'].includes(status)) {
    return res.status(400).json({ error: 'অবৈধ অবস্থা।' });
  }
  const tStore = loadTeacherPortalStore();
  const idx = tStore.lessonPlans.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (idx === -1) return res.status(404).json({ error: 'পাঠ পরিকল্পনা পাওয়া যায়নি।' });
  tStore.lessonPlans[idx].status = status;
  tStore.lessonPlans[idx].updatedAt = new Date().toISOString();
  saveTeacherPortalStore(tStore);
  const lessonPlans = tStore.lessonPlans
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  res.json({ ok: true, lessonPlans });
});

app.delete('/api/teacher/lesson-plans/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const exists = tStore.lessonPlans.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'পাঠ পরিকল্পনা পাওয়া যায়নি।' });
  tStore.lessonPlans = tStore.lessonPlans.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const lessonPlans = tStore.lessonPlans
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  res.json({ ok: true, lessonPlans });
});

// Teacher Class Reminders
app.post('/api/teacher/reminders', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const remindDate = String(b.remindDate || '').trim();
  if (!title || !remindDate) {
    return res.status(400).json({ error: 'রিমাইন্ডার শিরোনাম ও তারিখ দিন।' });
  }
  const tStore = loadTeacherPortalStore();
  tStore.reminders.unshift({
    id: `rem_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    teacherId: tid,
    title,
    className: String(b.className || '').trim(),
    subject: String(b.subject || '').trim(),
    remindDate,
    remindTime: String(b.remindTime || '09:00').trim(),
    note: String(b.note || '').trim(),
    done: false,
    createdAt: new Date().toISOString(),
  });
  saveTeacherPortalStore(tStore);
  const reminders = tStore.reminders
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${a.remindDate || ''} ${a.remindTime || ''}`.localeCompare(`${b2.remindDate || ''} ${b2.remindTime || ''}`));
  res.json({ ok: true, reminders });
});

app.patch('/api/teacher/reminders/:id/toggle', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const idx = tStore.reminders.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (idx === -1) return res.status(404).json({ error: 'রিমাইন্ডার পাওয়া যায়নি।' });
  tStore.reminders[idx].done = !tStore.reminders[idx].done;
  saveTeacherPortalStore(tStore);
  const reminders = tStore.reminders
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${a.remindDate || ''} ${a.remindTime || ''}`.localeCompare(`${b2.remindDate || ''} ${b2.remindTime || ''}`));
  res.json({ ok: true, reminders });
});

app.delete('/api/teacher/reminders/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const exists = tStore.reminders.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'রিমাইন্ডার পাওয়া যায়নি।' });
  tStore.reminders = tStore.reminders.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const reminders = tStore.reminders
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${a.remindDate || ''} ${a.remindTime || ''}`.localeCompare(`${b2.remindDate || ''} ${b2.remindTime || ''}`));
  res.json({ ok: true, reminders });
});

// Teacher Subject-wise Syllabus Entries
app.post('/api/teacher/syllabus', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const className = String(b.className || '').trim();
  const subject = String(b.subject || '').trim();
  const chapters = String(b.chapters || '').trim();
  if (!className || !subject || !chapters) {
    return res.status(400).json({ error: 'শ্রেণি, বিষয় এবং অধ্যায়/পাঠ্যসূচি লিখুন।' });
  }
  const pctRaw = Number.parseInt(bnToEnNumber(String(b.completionPercent ?? '0')), 10);
  const completionPercent = Number.isNaN(pctRaw) ? 0 : Math.max(0, Math.min(100, pctRaw));
  const tStore = loadTeacherPortalStore();
  const now = new Date().toISOString();
  const id = b.id ? String(b.id).trim() : '';

  if (id) {
    const idx = tStore.syllabusEntries.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
    if (idx === -1) return res.status(404).json({ error: 'সিলেবাস এন্ট্রি পাওয়া যায়নি।' });
    tStore.syllabusEntries[idx] = {
      ...tStore.syllabusEntries[idx],
      className,
      subject,
      examTerm: String(b.examTerm || 'বার্ষিক ২০২৬').trim(),
      chapters,
      pageRef: String(b.pageRef || '').trim(),
      completionPercent,
      updatedAt: now,
    };
  } else {
    tStore.syllabusEntries.unshift({
      id: `syl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      className,
      subject,
      examTerm: String(b.examTerm || 'বার্ষিক ২০২৬').trim(),
      chapters,
      pageRef: String(b.pageRef || '').trim(),
      completionPercent,
      createdAt: now,
      updatedAt: now,
    });
  }
  saveTeacherPortalStore(tStore);
  const syllabusEntries = tStore.syllabusEntries
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  res.json({ ok: true, syllabusEntries });
});

app.delete('/api/teacher/syllabus/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const exists = tStore.syllabusEntries.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'সিলেবাস এন্ট্রি পাওয়া যায়নি।' });
  tStore.syllabusEntries = tStore.syllabusEntries.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const syllabusEntries = tStore.syllabusEntries
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  res.json({ ok: true, syllabusEntries });
});

// Teacher Question Papers & Exam Suggestions
app.post('/api/teacher/suggestions', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const className = String(b.className || '').trim();
  const subject = String(b.subject || '').trim();
  const content = String(b.content || '').trim();
  const kind = b.kind === 'question' ? 'question' : 'suggestion';
  if (!title || !className || !subject || !content) {
    return res.status(400).json({ error: 'শিরোনাম, শ্রেণি, বিষয় এবং প্রশ্ন/সাজেশন বিবরণ লিখুন।' });
  }
  const tStore = loadTeacherPortalStore();
  const now = new Date().toISOString();
  const id = b.id ? String(b.id).trim() : '';

  if (id) {
    const idx = tStore.suggestions.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
    if (idx === -1) return res.status(404).json({ error: 'ডকুমেন্ট পাওয়া যায়নি।' });
    tStore.suggestions[idx] = {
      ...tStore.suggestions[idx],
      title,
      kind,
      className,
      subject,
      examTerm: String(b.examTerm || 'বার্ষিক পরীক্ষা ২০২৬').trim(),
      totalMarks: String(b.totalMarks || '১০০').trim(),
      duration: String(b.duration || '৩ ঘণ্টা').trim(),
      content,
      updatedAt: now,
    };
  } else {
    tStore.suggestions.unshift({
      id: `sug_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      title,
      kind,
      className,
      subject,
      examTerm: String(b.examTerm || 'বার্ষিক পরীক্ষা ২০২৬').trim(),
      totalMarks: String(b.totalMarks || '১০০').trim(),
      duration: String(b.duration || '৩ ঘণ্টা').trim(),
      content,
      createdAt: now,
      updatedAt: now,
    });
  }
  saveTeacherPortalStore(tStore);
  const suggestions = tStore.suggestions
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  res.json({ ok: true, suggestions });
});

app.delete('/api/teacher/suggestions/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const exists = tStore.suggestions.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'ডকুমেন্ট পাওয়া যায়নি।' });
  tStore.suggestions = tStore.suggestions.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const suggestions = tStore.suggestions
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  res.json({ ok: true, suggestions });
});

// Teacher Casual Leaves (CL)
app.post('/api/teacher/leaves', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const tid = String(teacher.id);
  const b = req.body || {};
  const startDate = String(b.startDate || '').trim();
  const endDate = String(b.endDate || startDate).trim();
  const reason = String(b.reason || '').trim();
  let days = Number.parseInt(bnToEnNumber(String(b.days || '')), 10);

  if (!startDate || !reason) {
    return res.status(400).json({ error: 'ছুটির তারিখ এবং কারণ লিখুন।' });
  }
  if (Number.isNaN(days) || days < 1) {
    const sTime = Date.parse(startDate);
    const eTime = Date.parse(endDate || startDate);
    if (!Number.isNaN(sTime) && !Number.isNaN(eTime) && eTime >= sTime) {
      days = Math.round((eTime - sTime) / (24 * 60 * 60 * 1000)) + 1;
    } else {
      days = 1;
    }
  }
  if (days < 1 || days > 20) {
    return res.status(400).json({ error: 'নৈমিত্তিক ছুটি ১ থেকে ২০ দিনের মধ্যে হতে হবে।' });
  }

  const tStore = loadTeacherPortalStore();
  const summary = computeLeaveSummary(tStore.leaveRequests, tid, account);
  if (days > summary.remainingDays) {
    return res.status(400).json({
      error: `আপনার অবশিষ্ট নৈমিত্তিক ছুটি (${convertToBengali(summary.remainingDays)} দিন) এর চেয়ে বেশি দিনের আবেদন করা যাবে না।`,
    });
  }

  tStore.leaveRequests.unshift({
    id: `cl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    teacherId: tid,
    teacherName: teacher.name || '',
    teacherIndex: teacher.index_no || '',
    startDate,
    endDate: endDate || startDate,
    days,
    reason,
    status: 'pending',
    adminNote: '',
    createdAt: new Date().toISOString(),
    decidedAt: null,
  });
  saveTeacherPortalStore(tStore);

  const leaveRequests = tStore.leaveRequests
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.createdAt || '').localeCompare(String(a.createdAt || '')));
  res.json({
    ok: true,
    leaveRequests,
    leaveSummary: computeLeaveSummary(tStore.leaveRequests, tid, account),
  });
});

app.delete('/api/teacher/leaves/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const tid = String(teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const target = tStore.leaveRequests.find((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!target) return res.status(404).json({ error: 'ছুটির আবেদন পাওয়া যায়নি।' });
  if (target.status !== 'pending') {
    return res.status(400).json({ error: 'সিদ্ধান্ত হয়ে যাওয়া আবেদন মুছে ফেলা যাবে না।' });
  }
  tStore.leaveRequests = tStore.leaveRequests.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);

  const leaveRequests = tStore.leaveRequests
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => String(b2.createdAt || '').localeCompare(String(a.createdAt || '')));
  res.json({
    ok: true,
    leaveRequests,
    leaveSummary: computeLeaveSummary(tStore.leaveRequests, tid, account),
  });
});

// Teacher Personal Notebook
app.post('/api/teacher/notes', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const content = String(b.content || '').trim();
  if (!title && !content) {
    return res.status(400).json({ error: 'নোটের শিরোনাম বা বিবরণ লিখুন।' });
  }
  const color = ['emerald', 'amber', 'sky', 'rose', 'violet'].includes(String(b.color))
    ? String(b.color)
    : 'emerald';
  const tStore = loadTeacherPortalStore();
  const now = new Date().toISOString();
  const id = b.id ? String(b.id).trim() : '';

  if (id) {
    const idx = tStore.notes.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
    if (idx === -1) return res.status(404).json({ error: 'নোট পাওয়া যায়নি।' });
    tStore.notes[idx] = {
      ...tStore.notes[idx],
      title: title || 'শিরোনামহীন নোট',
      category: String(b.category || 'সাধারণ').trim(),
      color,
      content,
      pinned: Boolean(b.pinned),
      updatedAt: now,
    };
  } else {
    tStore.notes.unshift({
      id: `note_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      title: title || 'শিরোনামহীন নোট',
      category: String(b.category || 'সাধারণ').trim(),
      color,
      content,
      pinned: Boolean(b.pinned),
      createdAt: now,
      updatedAt: now,
    });
  }
  saveTeacherPortalStore(tStore);
  const notes = tStore.notes
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => {
      if (Boolean(b2.pinned) !== Boolean(a.pinned)) return b2.pinned ? 1 : -1;
      return String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
  res.json({ ok: true, notes });
});

app.patch('/api/teacher/notes/:id/pin', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const idx = tStore.notes.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (idx === -1) return res.status(404).json({ error: 'নোট পাওয়া যায়নি।' });
  tStore.notes[idx].pinned = !tStore.notes[idx].pinned;
  tStore.notes[idx].updatedAt = new Date().toISOString();
  saveTeacherPortalStore(tStore);
  const notes = tStore.notes
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => {
      if (Boolean(b2.pinned) !== Boolean(a.pinned)) return b2.pinned ? 1 : -1;
      return String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
  res.json({ ok: true, notes });
});

app.delete('/api/teacher/notes/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  const exists = tStore.notes.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'নোট পাওয়া যায়নি।' });
  tStore.notes = tStore.notes.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const notes = tStore.notes
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => {
      if (Boolean(b2.pinned) !== Boolean(a.pinned)) return b2.pinned ? 1 : -1;
      return String(b2.updatedAt || b2.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
  res.json({ ok: true, notes });
});

// Teacher Daily Class Attendance
app.post('/api/teacher/attendance', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const date = String(b.date || '').trim();
  const className = String(b.className || '').trim().slice(0, 60);
  const subject = String(b.subject || '').trim().slice(0, 80);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'সঠিক তারিখ (YYYY-MM-DD) নির্বাচন করুন।' });
  }
  if (!className) {
    return res.status(400).json({ error: 'শ্রেণি নির্বাচন করুন।' });
  }
  if (!Array.isArray(b.records) || b.records.length === 0) {
    return res.status(400).json({ error: 'হাজিরা তালিকায় অন্তত একজন শিক্ষার্থী থাকতে হবে।' });
  }
  if (b.records.length > 500) {
    return res.status(400).json({ error: 'একটি শিটে সর্বোচ্চ ৫০০ জন শিক্ষার্থী সংরক্ষণ করা যাবে।' });
  }

  const normalizedRecords = b.records
    .map((r) => {
      const roll = String(r?.roll || '').trim().slice(0, 40);
      const name = String(r?.name || '').trim().slice(0, 120);
      const rawStatus = String(r?.status || 'present').trim().toLowerCase();
      const status = ['present', 'absent', 'late'].includes(rawStatus) ? rawStatus : 'present';
      return { roll, name, status };
    })
    .filter((r) => r.name || r.roll);

  if (normalizedRecords.length === 0) {
    return res.status(400).json({ error: 'বৈধ শিক্ষার্থীর তথ্য পাওয়া যায়নি।' });
  }

  const presentCount = normalizedRecords.filter((r) => r.status === 'present').length;
  const absentCount = normalizedRecords.filter((r) => r.status === 'absent').length;
  const lateCount = normalizedRecords.filter((r) => r.status === 'late').length;

  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.attendanceRecords)) tStore.attendanceRecords = [];
  const now = new Date().toISOString();
  const id = b.id ? String(b.id).trim() : '';

  let idx = -1;
  if (id) {
    idx = tStore.attendanceRecords.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
    if (idx === -1) {
      return res.status(404).json({ error: 'হাজিরা শিট পাওয়া যায়নি।' });
    }
  } else {
    idx = tStore.attendanceRecords.findIndex(
      (x) =>
        String(x.teacherId) === tid &&
        String(x.date) === date &&
        String(x.className) === className &&
        String(x.subject || '') === subject
    );
  }

  let savedRecord;
  if (idx !== -1) {
    tStore.attendanceRecords[idx] = {
      ...tStore.attendanceRecords[idx],
      date,
      className,
      subject,
      records: normalizedRecords,
      totalCount: normalizedRecords.length,
      presentCount,
      absentCount,
      lateCount,
      updatedAt: now,
    };
    savedRecord = tStore.attendanceRecords[idx];
  } else {
    savedRecord = {
      id: `att_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      date,
      className,
      subject,
      records: normalizedRecords,
      totalCount: normalizedRecords.length,
      presentCount,
      absentCount,
      lateCount,
      createdAt: now,
      updatedAt: now,
    };
    tStore.attendanceRecords.unshift(savedRecord);
  }

  saveTeacherPortalStore(tStore);
  const attendanceRecords = tStore.attendanceRecords
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${b2.date || ''} ${b2.updatedAt || b2.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  res.json({ ok: true, attendanceRecords, record: savedRecord });
});

app.delete('/api/teacher/attendance/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.attendanceRecords)) tStore.attendanceRecords = [];
  const exists = tStore.attendanceRecords.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'হাজিরা শিট পাওয়া যায়নি।' });
  tStore.attendanceRecords = tStore.attendanceRecords.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const attendanceRecords = tStore.attendanceRecords
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${b2.date || ''} ${b2.updatedAt || b2.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  res.json({ ok: true, attendanceRecords });
});

// Teacher Today's Class Routine (আজকের ক্লাস রুটিন)
function parseTodayRoutinePeriodOrder(periodText, timeSlotText) {
  const enP = bnToEnNumber(String(periodText || ''));
  const m = enP.match(/(\d+)/);
  if (m) return Number(m[1]);
  const enT = bnToEnNumber(String(timeSlotText || ''));
  const tm = enT.match(/(\d{1,2})[:.](\d{2})/);
  if (tm) return 100 + Number(tm[1]) * 60 + Number(tm[2]);
  return 9999;
}

function sortTodayRoutinesList(list) {
  return (Array.isArray(list) ? list : [])
    .slice()
    .sort((a, b) => {
      const pa = parseTodayRoutinePeriodOrder(a.period, a.timeSlot);
      const pb = parseTodayRoutinePeriodOrder(b.period, b.timeSlot);
      if (pa !== pb) return pa - pb;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
}

function getTodayBanglaWeekday() {
  const days = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  return days[new Date().getDay()] || 'শনিবার';
}

app.post('/api/teacher/today-routines', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const classNameInput = String(b.className || '').trim().slice(0, 60);
  const subjectInput = String(b.subject || '').trim().slice(0, 100);
  const period = String(b.period || '').trim().slice(0, 50);
  const timeSlot = String(b.timeSlot || '').trim().slice(0, 60);
  const room = String(b.room || '').trim().slice(0, 50);
  const day = String(b.day || getTodayBanglaWeekday()).trim().slice(0, 30);
  const note = String(b.note || '').trim().slice(0, 200);

  if (!classNameInput || !subjectInput || (!period && !timeSlot)) {
    return res.status(400).json({ error: 'শ্রেণি, বিষয় এবং সময় বা পিরিয়ড উল্লেখ করুন।' });
  }

  const portal = loadPortalStore();
  const activeClasses = getActiveAcademicClasses(portal);
  const activeClassMap = buildDynamicClassMap(portal);
  let resolvedClassName = classNameInput;
  let resolvedClassId = '';
  if (activeClasses.length > 0) {
    const clsNorm = normalizeClassInput(classNameInput, activeClassMap);
    const matchedClass = activeClasses.find(
      (c) => String(c.id) === classNameInput
        || String(c.name).trim() === classNameInput
        || (clsNorm.key && normalizeClassInput(c.name, activeClassMap).key === clsNorm.key)
    );
    if (!matchedClass) {
      return res.status(400).json({ error: 'ড্যাশবোর্ডের সক্রিয় শ্রেণি তালিকা থেকে বৈধ শ্রেণি নির্বাচন করুন।' });
    }
    resolvedClassName = matchedClass.name;
    resolvedClassId = matchedClass.id;
  }

  const classSubjects = getAcademicSubjectsForClass(portal, resolvedClassId, { activeOnly: true });
  let resolvedSubjectName = subjectInput;
  if (classSubjects.length > 0) {
    const matchedSub = resolveCurriculumSubjectMatch(portal, resolvedClassId, subjectInput);
    const inClass = matchedSub && classSubjects.some((s) => String(s.id) === String(matchedSub.id));
    if (!inClass) {
      return res.status(400).json({ error: 'উক্ত শ্রেণির নির্ধারিত বিষয় তালিকা থেকে বৈধ বিষয় নির্বাচন করুন।' });
    }
    resolvedSubjectName = matchedSub.name;
  }

  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.todayRoutines)) tStore.todayRoutines = [];
  const now = new Date().toISOString();
  const id = b.id ? String(b.id).trim() : '';

  if (id) {
    const idx = tStore.todayRoutines.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
    if (idx === -1) {
      return res.status(404).json({ error: 'রুটিন এন্ট্রি পাওয়া যায়নি।' });
    }
    tStore.todayRoutines[idx] = {
      ...tStore.todayRoutines[idx],
      className: resolvedClassName,
      subject: resolvedSubjectName,
      period: period || tStore.todayRoutines[idx].period || '',
      timeSlot: timeSlot || '',
      room,
      day,
      note,
      updatedAt: now,
    };
  } else {
    tStore.todayRoutines.push({
      id: `tr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      className: resolvedClassName,
      subject: resolvedSubjectName,
      period,
      timeSlot,
      room,
      day,
      note,
      completed: false,
      createdAt: now,
      updatedAt: now,
    });
  }

  saveTeacherPortalStore(tStore);
  const todayRoutines = sortTodayRoutinesList(
    tStore.todayRoutines.filter((x) => String(x.teacherId) === tid)
  );
  res.json({ ok: true, todayRoutines });
});

app.patch('/api/teacher/today-routines/:id/status', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '').trim();
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.todayRoutines)) tStore.todayRoutines = [];
  const idx = tStore.todayRoutines.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (idx === -1) {
    return res.status(404).json({ error: 'রুটিন এন্ট্রি পাওয়া যায়নি।' });
  }
  const current = tStore.todayRoutines[idx];
  const nextCompleted = typeof req.body?.completed === 'boolean' ? req.body.completed : !Boolean(current.completed);
  tStore.todayRoutines[idx] = {
    ...current,
    completed: nextCompleted,
    updatedAt: new Date().toISOString(),
  };
  saveTeacherPortalStore(tStore);
  const todayRoutines = sortTodayRoutinesList(
    tStore.todayRoutines.filter((x) => String(x.teacherId) === tid)
  );
  res.json({ ok: true, todayRoutines });
});

app.delete('/api/teacher/today-routines/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '').trim();
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.todayRoutines)) tStore.todayRoutines = [];
  const exists = tStore.todayRoutines.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) {
    return res.status(404).json({ error: 'রুটিন এন্ট্রি পাওয়া যায়নি।' });
  }
  tStore.todayRoutines = tStore.todayRoutines.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const todayRoutines = sortTodayRoutinesList(
    tStore.todayRoutines.filter((x) => String(x.teacherId) === tid)
  );
  res.json({ ok: true, todayRoutines });
});

// NCTB Madrasah Board Books Catalog & Zero-Disk SSRF-Safe PDF Streaming Proxy
const NCTB_LEGACY_CACHE_DIR = path.resolve(__dirname, 'data', 'nctb-cache');
try {
  if (fs.existsSync(NCTB_LEGACY_CACHE_DIR)) {
    fs.rmSync(NCTB_LEGACY_CACHE_DIR, { recursive: true, force: true });
  }
} catch (cleanupErr) {
  console.warn('NCTB legacy cache cleanup warning:', cleanupErr?.message || cleanupErr);
}

const NCTB_ALLOWED_HOSTS = new Set([
  'drive.google.com',
  'drive.usercontent.google.com',
  'docs.google.com',
  'drive.egovcloud.gov.bd',
]);
const NCTB_MAX_PDF_BYTES = 180 * 1024 * 1024;
const NCTB_MAX_HTML_BYTES = 512 * 1024;

function isAllowedNctbHost(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (!NCTB_ALLOWED_HOSTS.has(host)) return false;
    if (/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.0\.0\.0|localhost$|::1$)/i.test(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchAllowlistedStreamResponse(startUrl, signal, maxRedirects = 6) {
  let currentUrl = startUrl;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (!isAllowedNctbHost(currentUrl)) {
      throw new Error('অননুমোদিত ডাউনলোড উৎস।');
    }
    const res = await fetch(currentUrl, {
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'application/pdf,application/octet-stream,*/*;q=0.8',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      try { await res.body?.cancel(); } catch {}
      const loc = res.headers.get('location');
      if (!loc) throw new Error('অসম্পূর্ণ রিডাইরেক্ট পাওয়া গেছে।');
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }

    if (!res.ok) {
      try { await res.body?.cancel(); } catch {}
      throw new Error(`বই ডাউনলোডে সমস্যা (HTTP ${res.status})`);
    }

    const contentLen = Number(res.headers.get('content-length') || 0);
    if (contentLen > NCTB_MAX_PDF_BYTES) {
      try { await res.body?.cancel(); } catch {}
      throw new Error('পিডিএফ ফাইল নির্ধারিত সর্বোচ্চ সীমার চেয়ে বড়।');
    }

    return { res, finalUrl: currentUrl, contentLength: contentLen };
  }
  throw new Error('অতিরিক্ত রিডাইরেক্টের কারণে ডাউনলোড ব্যর্থ হয়েছে।');
}

async function readHeadChunks(reader, minBytes = 8) {
  const parts = [];
  let total = 0;
  let done = false;
  while (total < minBytes) {
    const step = await reader.read();
    if (step.done) {
      done = true;
      break;
    }
    if (step.value && step.value.byteLength > 0) {
      const buf = Buffer.from(step.value);
      parts.push(buf);
      total += buf.length;
    }
  }
  return { headBuf: Buffer.concat(parts), done };
}

async function resolveNctbPdfStream(book, signal) {
  const candidates = [];
  if (book.driveFileId) {
    candidates.push(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(book.driveFileId)}`);
  }
  if (book.mirrorUrl && /^https:\/\/drive\.egovcloud\.gov\.bd\//i.test(book.mirrorUrl)) {
    const cleanMirror = book.mirrorUrl.replace(/\/+$/, '');
    candidates.push(cleanMirror.endsWith('/download') ? cleanMirror : `${cleanMirror}/download`);
  }

  let lastError = null;
  for (const candidateUrl of candidates) {
    try {
      const opened = await fetchAllowlistedStreamResponse(candidateUrl, signal);
      if (!opened.res.body) continue;

      let reader = opened.res.body.getReader();
      let { headBuf, done } = await readHeadChunks(reader, 8);
      if (headBuf.length >= 5 && headBuf.subarray(0, 5).toString('utf8') === '%PDF-') {
        return {
          reader,
          headBuf,
          streamDone: done,
          contentLength: opened.contentLength,
        };
      }

      if (candidateUrl.includes('drive.google.com') && book.driveFileId) {
        const htmlChunks = [headBuf];
        let htmlBytes = headBuf.length;
        while (!done && htmlBytes < NCTB_MAX_HTML_BYTES) {
          const step = await reader.read();
          if (step.done) break;
          if (step.value) {
            const b = Buffer.from(step.value);
            htmlChunks.push(b);
            htmlBytes += b.length;
          }
        }
        try { await reader.cancel(); } catch {}

        const html = Buffer.concat(htmlChunks).toString('utf8');
        const confirmMatch = html.match(/confirm=([0-9A-Za-z_-]+)/) || html.match(/name="confirm"\s+value="([^"]+)"/i);
        const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);
        if (confirmMatch || uuidMatch) {
          const params = new URLSearchParams({
            id: book.driveFileId,
            export: 'download',
          });
          if (confirmMatch) params.set('confirm', confirmMatch[1]);
          if (uuidMatch) params.set('uuid', uuidMatch[1]);
          const retryOpened = await fetchAllowlistedStreamResponse(
            `https://drive.usercontent.google.com/download?${params.toString()}`,
            signal
          );
          if (retryOpened.res.body) {
            const retryReader = retryOpened.res.body.getReader();
            const retryHead = await readHeadChunks(retryReader, 8);
            if (retryHead.headBuf.length >= 5 && retryHead.headBuf.subarray(0, 5).toString('utf8') === '%PDF-') {
              return {
                reader: retryReader,
                headBuf: retryHead.headBuf,
                streamDone: retryHead.done,
                contentLength: retryOpened.contentLength,
              };
            }
            try { await retryReader.cancel(); } catch {}
          }
        }
      } else {
        try { await reader.cancel(); } catch {}
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error('NCTB সার্ভার থেকে বইয়ের পিডিএফ পাওয়া যায়নি।');
}

app.get('/api/teacher/nctb-books', requireTeacherApi, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const books = filterNctbBooksForTeacher(teacher, account, listNctbBooksPublic());
  const classes = filterNctbClassesForTeacher(books, NCTB_CLASSES);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    books,
    classes,
    levelLabels: NCTB_LEVEL_LABELS,
  });
});

app.get('/api/teacher/nctb-books/:bookId/download', requireTeacherApi, async (req, res) => {
  const { teacher, account } = req.teacherSession;
  const bookId = String(req.params.bookId || '').trim();
  const book = getNctbBookById(bookId);
  if (!book) {
    return res.status(404).json({ error: 'পাঠ্যবইটি তালিকায় পাওয়া যায়নি।' });
  }
  if (!isNctbBookAllowedForTeacher(teacher, account, book)) {
    return res.status(403).json({
      error: 'এই পাঠ্যবইটি আপনার নির্ধারিত শ্রেণি বা বিষয়ের অন্তর্ভুক্ত নয়।',
    });
  }

  const abortCtrl = new AbortController();
  const timeoutId = setTimeout(() => abortCtrl.abort(new Error('ডাউনলোড সময়সীমা শেষ হয়েছে।')), 180000);
  const onClientClose = () => {
    if (!res.writableEnded) {
      abortCtrl.abort(new Error('Client closed connection'));
    }
  };
  req.on('close', onClientClose);

  let activeReader = null;
  try {
    const streamInfo = await resolveNctbPdfStream(book, abortCtrl.signal);
    activeReader = streamInfo.reader;

    const asciiFallback = `${String(book.id || 'nctb-book').replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;
    const utf8Name = encodeURIComponent(`${book.title} - ${book.className}.pdf`);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${asciiFallback}"; filename*=UTF-8''${utf8Name}`);
    res.setHeader('Cache-Control', 'private, no-store');
    if (streamInfo.contentLength > 0 && streamInfo.contentLength <= NCTB_MAX_PDF_BYTES) {
      res.setHeader('Content-Length', String(streamInfo.contentLength));
    }

    let streamedBytes = streamInfo.headBuf.length;
    if (streamInfo.headBuf.length > 0 && !res.write(streamInfo.headBuf)) {
      await new Promise((resolve) => res.once('drain', resolve));
    }

    if (!streamInfo.streamDone) {
      while (!abortCtrl.signal.aborted && !res.destroyed) {
        const step = await activeReader.read();
        if (step.done) break;
        if (step.value && step.value.byteLength > 0) {
          streamedBytes += step.value.byteLength;
          if (streamedBytes > NCTB_MAX_PDF_BYTES) {
            throw new Error('পিডিএফ ফাইল নির্ধারিত সর্বোচ্চ সীমার চেয়ে বড়।');
          }
          if (!res.write(Buffer.from(step.value))) {
            await new Promise((resolve) => res.once('drain', resolve));
          }
        }
      }
    }

    if (!res.writableEnded && !res.destroyed) {
      res.end();
    }
  } catch (err) {
    try { await activeReader?.cancel(); } catch {}
    if (!res.headersSent) {
      res.status(502).json({ error: err?.message || 'বইটি ডাউনলোড করা যায়নি।' });
    } else if (!res.writableEnded && !res.destroyed) {
      res.destroy();
    }
  } finally {
    clearTimeout(timeoutId);
    req.off('close', onClientClose);
  }
});

// Teacher Homework & Class Diary
app.post('/api/teacher/homework', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const date = String(b.date || '').trim();
  const dueDate = String(b.dueDate || '').trim();
  const className = String(b.className || '').trim().slice(0, 60);
  const subject = String(b.subject || '').trim().slice(0, 80);
  const title = String(b.title || '').trim().slice(0, 150);
  const details = String(b.details || '').trim().slice(0, 2000);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'সঠিক তারিখ (YYYY-MM-DD) দিন।' });
  }
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return res.status(400).json({ error: 'জমা দেওয়ার সঠিক তারিখ (YYYY-MM-DD) দিন।' });
  }
  if (!className || !subject || !title) {
    return res.status(400).json({ error: 'শ্রেণি, বিষয় এবং হোমওয়ার্কের শিরোনাম লিখুন।' });
  }

  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.homeworkLogs)) tStore.homeworkLogs = [];
  const now = new Date().toISOString();
  const id = b.id ? String(b.id).trim() : '';

  if (id) {
    const idx = tStore.homeworkLogs.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
    if (idx === -1) return res.status(404).json({ error: 'ডায়েরি এন্ট্রি পাওয়া যায়নি।' });
    tStore.homeworkLogs[idx] = {
      ...tStore.homeworkLogs[idx],
      date,
      dueDate,
      className,
      subject,
      title,
      details,
      updatedAt: now,
    };
  } else {
    tStore.homeworkLogs.unshift({
      id: `hw_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      date,
      dueDate,
      className,
      subject,
      title,
      details,
      createdAt: now,
      updatedAt: now,
    });
  }

  saveTeacherPortalStore(tStore);
  const homeworkLogs = tStore.homeworkLogs
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${b2.date || ''} ${b2.updatedAt || b2.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  res.json({ ok: true, homeworkLogs });
});

app.delete('/api/teacher/homework/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.homeworkLogs)) tStore.homeworkLogs = [];
  const exists = tStore.homeworkLogs.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'ডায়েরি এন্ট্রি পাওয়া যায়নি।' });
  tStore.homeworkLogs = tStore.homeworkLogs.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const homeworkLogs = tStore.homeworkLogs
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${b2.date || ''} ${b2.updatedAt || b2.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  res.json({ ok: true, homeworkLogs });
});

// Teacher Student Conduct & Progress Observations
const ALLOWED_OBSERVATION_CATEGORIES = ['উৎসাহব্যঞ্জক', 'পড়াশোনা', 'আচরণ', 'অভিভাবক যোগাযোগ'];

app.post('/api/teacher/observations', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const b = req.body || {};
  const date = String(b.date || '').trim();
  const className = String(b.className || '').trim().slice(0, 60);
  const studentRoll = String(b.studentRoll || '').trim().slice(0, 40);
  const studentName = String(b.studentName || '').trim().slice(0, 100);
  const rawCategory = String(b.category || 'পড়াশোনা').trim();
  const category = ALLOWED_OBSERVATION_CATEGORIES.includes(rawCategory) ? rawCategory : 'পড়াশোনা';
  const note = String(b.note || '').trim().slice(0, 1000);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'সঠিক তারিখ (YYYY-MM-DD) দিন।' });
  }
  if (!className || !studentName || !note) {
    return res.status(400).json({ error: 'শ্রেণি, শিক্ষার্থীর নাম এবং পর্যবেক্ষণ বিবরণ লিখুন।' });
  }

  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.studentObservations)) tStore.studentObservations = [];
  const now = new Date().toISOString();
  const id = b.id ? String(b.id).trim() : '';

  if (id) {
    const idx = tStore.studentObservations.findIndex((x) => String(x.id) === id && String(x.teacherId) === tid);
    if (idx === -1) return res.status(404).json({ error: 'পর্যবেক্ষণ তথ্য পাওয়া যায়নি।' });
    tStore.studentObservations[idx] = {
      ...tStore.studentObservations[idx],
      date,
      className,
      studentRoll,
      studentName,
      category,
      note,
      updatedAt: now,
    };
  } else {
    tStore.studentObservations.unshift({
      id: `obs_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      date,
      className,
      studentRoll,
      studentName,
      category,
      note,
      createdAt: now,
      updatedAt: now,
    });
  }

  saveTeacherPortalStore(tStore);
  const studentObservations = tStore.studentObservations
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${b2.date || ''} ${b2.updatedAt || b2.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  res.json({ ok: true, studentObservations });
});

app.delete('/api/teacher/observations/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const tid = String(req.teacherSession.teacher.id);
  const id = String(req.params.id || '');
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.studentObservations)) tStore.studentObservations = [];
  const exists = tStore.studentObservations.some((x) => String(x.id) === id && String(x.teacherId) === tid);
  if (!exists) return res.status(404).json({ error: 'পর্যবেক্ষণ তথ্য পাওয়া যায়নি।' });
  tStore.studentObservations = tStore.studentObservations.filter((x) => !(String(x.id) === id && String(x.teacherId) === tid));
  saveTeacherPortalStore(tStore);
  const studentObservations = tStore.studentObservations
    .filter((x) => String(x.teacherId) === tid)
    .sort((a, b2) => `${b2.date || ''} ${b2.updatedAt || b2.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.updatedAt || a.createdAt || ''}`));
  res.json({ ok: true, studentObservations });
});

// Special Care Student Helpers & APIs (Teacher Portal & Admin Panel)
const ALLOWED_SPECIAL_CARE_TYPES = [
  'পড়াশোনায় দুর্বলতা',
  'নিয়মিত অনুপস্থিতি',
  'বিশেষ মেধা ও বৃত্তি প্রস্তুতি',
  'স্বাস্থ্য ও বিশেষ চাহিদা',
  'আচরণ ও মনোযোগ',
  'আর্থিক ও পারিবারিক সহায়তা',
];
const ALLOWED_SPECIAL_CARE_PRIORITIES = ['high', 'medium', 'normal'];
const ALLOWED_SPECIAL_CARE_STATUSES = ['active', 'improving', 'resolved'];

function sortSpecialCareList(list) {
  const rankStatus = { active: 0, improving: 1, resolved: 2 };
  const rankPrio = { high: 0, medium: 1, normal: 2 };
  return (Array.isArray(list) ? list : [])
    .slice()
    .sort((a, b) => {
      const sDiff = (rankStatus[a.status] ?? 9) - (rankStatus[b.status] ?? 9);
      if (sDiff !== 0) return sDiff;
      const pDiff = (rankPrio[a.priority] ?? 9) - (rankPrio[b.priority] ?? 9);
      if (pDiff !== 0) return pDiff;
      return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
}

function canAccessSpecialCareRecord(record, teacher, account) {
  if (!record || !teacher) return false;
  if (hasAllSubjectMarksPrivilege(teacher, account)) return true;
  if (String(record.teacherId) === String(teacher.id)) return true;
  const assignedClasses = getTeacherAssignedClasses(account);
  if (assignedClasses.length === 0) return true;
  const recCls = String(record.className || '').replace(/শ্রেণি|শ্রেণী/g, '').trim().toLowerCase();
  return assignedClasses.some((c) => {
    const cc = String(c || '').replace(/শ্রেণি|শ্রেণী/g, '').trim().toLowerCase();
    return cc && (cc === recCls || recCls.includes(cc) || cc.includes(recCls));
  });
}

function getVisibleSpecialCareForTeacher(tStore, teacher, account) {
  const list = Array.isArray(tStore?.specialCareStudents) ? tStore.specialCareStudents : [];
  return sortSpecialCareList(list.filter((rec) => canAccessSpecialCareRecord(rec, teacher, account)));
}

function computeSpecialCareSuggestions(excelStore, portal, tStore, opts = {}) {
  const teacher = opts.teacher || null;
  const account = opts.account || null;
  const studentsList = Array.isArray(opts.studentsList) ? opts.studentsList : getUnifiedStudents(excelStore, portal);
  const existingKeys = new Set(
    (tStore?.specialCareStudents || [])
      .filter((x) => x.status !== 'resolved')
      .map((x) => `${String(x.className || '').trim().toLowerCase()}__${normalizeRollKey(x.roll || '')}__${String(x.studentName || '').trim().toLowerCase()}`)
  );

  const studentPhoneMap = new Map();
  for (const s of studentsList) {
    const cn = String(s.className || s.class_name || '').trim().toLowerCase();
    const rk = normalizeRollKey(s.roll || '');
    if (cn && rk) studentPhoneMap.set(`${cn}__${rk}`, s.mobile || '');
  }

  const examsMap = (excelStore?.results && excelStore.results.exams) || {};
  const activeClassMap = buildDynamicClassMap(portal);
  const out = [];
  const seen = new Set();

  for (const ex of Object.values(examsMap)) {
    if (!ex || !Array.isArray(ex.rows) || ex.rows.length === 0) continue;
    if (ex.classId && Object.keys(activeClassMap).length > 0 && !Object.prototype.hasOwnProperty.call(activeClassMap, String(ex.classId))) {
      continue;
    }
    if (teacher && !isClassAllowedForTeacher(account, ex, teacher)) continue;
    const className = ex.className || activeClassMap[ex.classId]?.name || '';
    if (!className) continue;
    const computed = computeResultSheet(ex, portal);
    const records = Array.isArray(computed?.evaluatedRows) ? computed.evaluatedRows : [];
    for (const rec of records) {
      const gpaNum = Number(rec.gpa);
      const isFailed = rec.status === 'Failed' || rec.status === 'Promoted';
      const isLowGpa = Number.isFinite(gpaNum) && gpaNum > 0 && gpaNum < 2.25;
      const failCount = Number(rec.failCount || 0);
      if (!isFailed && !isLowGpa) continue;

      const roll = String(rec.roll || '').trim();
      const studentName = String(rec.name || '').trim();
      if (!studentName) continue;
      const key = `${className.trim().toLowerCase()}__${normalizeRollKey(roll)}__${studentName.toLowerCase()}`;
      if (existingKeys.has(key) || seen.has(key)) continue;
      seen.add(key);

      const failedSubs = Array.isArray(rec.failedSubjects) ? rec.failedSubjects.slice(0, 3).join(', ') : '';
      const reasonText = failCount > 0
        ? `${ex.examName || 'পরীক্ষা'}${ex.year ? ` (${ex.year})` : ''}: ${convertToBengali(failCount)} বিষয়ে অকৃতকার্য${failedSubs ? ` (${failedSubs})` : ''}`
        : `${ex.examName || 'পরীক্ষা'}${ex.year ? ` (${ex.year})` : ''}: নিম্ন GPA (${convertToBengali(rec.gpa || '০')})`;

      out.push({
        className,
        roll,
        studentName,
        guardianMobile: studentPhoneMap.get(`${className.trim().toLowerCase()}__${normalizeRollKey(roll)}`) || '',
        suggestedCareType: 'পড়াশোনায় দুর্বলতা',
        priority: failCount >= 2 || rec.status === 'Failed' ? 'high' : 'medium',
        targetSubject: failedSubs || '',
        reason: reasonText,
      });
    }
  }

  return out.slice(0, 24);
}

function buildValidatedSpecialCarePayload(rawBody) {
  const b = rawBody || {};
  const className = String(b.className || '').trim().slice(0, 60);
  const roll = String(b.roll || '').trim().slice(0, 40);
  const studentName = String(b.studentName || '').trim().slice(0, 100);
  const guardianMobile = String(b.guardianMobile || '').trim().slice(0, 30);
  const rawType = String(b.careType || ALLOWED_SPECIAL_CARE_TYPES[0]).trim();
  const careType = ALLOWED_SPECIAL_CARE_TYPES.includes(rawType) ? rawType : ALLOWED_SPECIAL_CARE_TYPES[0];
  const rawPriority = String(b.priority || 'high').trim();
  const priority = ALLOWED_SPECIAL_CARE_PRIORITIES.includes(rawPriority) ? rawPriority : 'medium';
  const rawStatus = String(b.status || 'active').trim();
  const status = ALLOWED_SPECIAL_CARE_STATUSES.includes(rawStatus) ? rawStatus : 'active';
  const targetSubject = String(b.targetSubject || '').trim().slice(0, 80);
  const actionPlan = String(b.actionPlan || '').trim().slice(0, 1000);
  const guardianContacted = Boolean(b.guardianContacted);
  return {
    className,
    roll,
    studentName,
    guardianMobile,
    careType,
    priority,
    status,
    targetSubject,
    actionPlan,
    guardianContacted,
  };
}

app.post('/api/teacher/special-care', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const tid = String(teacher.id);
  const payload = buildValidatedSpecialCarePayload(req.body);
  if (!payload.className || !payload.studentName || !payload.actionPlan) {
    return res.status(400).json({ error: 'শ্রেণি, শিক্ষার্থীর নাম এবং সহায়তা পরিকল্পনা লিখুন।' });
  }

  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.specialCareStudents)) tStore.specialCareStudents = [];
  const now = new Date().toISOString();
  const id = req.body?.id ? String(req.body.id).trim() : '';

  if (id) {
    const idx = tStore.specialCareStudents.findIndex((x) => String(x.id) === id);
    if (idx === -1) return res.status(404).json({ error: 'স্পেশাল কেয়ার তথ্য পাওয়া যায়নি।' });
    const existing = tStore.specialCareStudents[idx];
    if (String(existing.teacherId) !== tid && !hasAllSubjectMarksPrivilege(teacher, account)) {
      return res.status(403).json({ error: 'এই রেকর্ড সম্পাদনার অনুমতি কেবল তৈরি-কারী শিক্ষক বা অধ্যক্ষ/উপাধ্যক্ষের।' });
    }
    tStore.specialCareStudents[idx] = {
      ...existing,
      ...payload,
      updatedBy: teacher.name || 'শিক্ষক',
      updatedAt: now,
    };
  } else {
    tStore.specialCareStudents.unshift({
      id: `sc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: tid,
      teacherName: teacher.name || 'শিক্ষক',
      ...payload,
      followUps: [],
      createdAt: now,
      updatedAt: now,
    });
  }

  saveTeacherPortalStore(tStore);
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  res.json({
    ok: true,
    specialCareStudents: getVisibleSpecialCareForTeacher(tStore, teacher, account),
    specialCareSuggestions: computeSpecialCareSuggestions(excelStore, portal, tStore, { teacher, account }),
  });
});

app.post('/api/teacher/special-care/:id/follow-up', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const id = String(req.params.id || '').trim();
  const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).trim();
  const note = String(req.body?.note || '').trim().slice(0, 600);
  const nextStatusRaw = req.body?.status ? String(req.body.status).trim() : '';
  const guardianContacted = req.body?.guardianContacted;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'সঠিক তারিখ (YYYY-MM-DD) দিন।' });
  }
  if (!note) {
    return res.status(400).json({ error: 'ফলো-আপ অগ্রগতির নোট লিখুন।' });
  }

  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.specialCareStudents)) tStore.specialCareStudents = [];
  const idx = tStore.specialCareStudents.findIndex((x) => String(x.id) === id);
  if (idx === -1) return res.status(404).json({ error: 'স্পেশাল কেয়ার তথ্য পাওয়া যায়নি।' });
  const existing = tStore.specialCareStudents[idx];
  if (!canAccessSpecialCareRecord(existing, teacher, account)) {
    return res.status(403).json({ error: 'এই শিক্ষার্থীর ফলো-আপ যোগ করার অনুমতি নেই।' });
  }

  const followUps = Array.isArray(existing.followUps) ? existing.followUps.slice() : [];
  followUps.unshift({
    id: `fu_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    date,
    note,
    byName: teacher.name || 'শিক্ষক',
    createdAt: new Date().toISOString(),
  });
  const nextStatus = ALLOWED_SPECIAL_CARE_STATUSES.includes(nextStatusRaw) ? nextStatusRaw : existing.status;

  tStore.specialCareStudents[idx] = {
    ...existing,
    status: nextStatus,
    guardianContacted: typeof guardianContacted === 'boolean' ? guardianContacted : existing.guardianContacted,
    lastFollowUpDate: date,
    followUps: followUps.slice(0, 40),
    updatedAt: new Date().toISOString(),
  };

  saveTeacherPortalStore(tStore);
  res.json({
    ok: true,
    specialCareStudents: getVisibleSpecialCareForTeacher(tStore, teacher, account),
  });
});

app.delete('/api/teacher/special-care/:id', requireTeacherApi, verifySameOrigin, (req, res) => {
  const { teacher, account } = req.teacherSession;
  const tid = String(teacher.id);
  const id = String(req.params.id || '').trim();
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.specialCareStudents)) tStore.specialCareStudents = [];
  const existing = tStore.specialCareStudents.find((x) => String(x.id) === id);
  if (!existing) return res.status(404).json({ error: 'স্পেশাল কেয়ার তথ্য পাওয়া যায়নি।' });
  if (String(existing.teacherId) !== tid && !hasAllSubjectMarksPrivilege(teacher, account)) {
    return res.status(403).json({ error: 'এই রেকর্ড মুছে ফেলার অনুমতি নেই।' });
  }

  tStore.specialCareStudents = tStore.specialCareStudents.filter((x) => String(x.id) !== id);
  saveTeacherPortalStore(tStore);
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  res.json({
    ok: true,
    specialCareStudents: getVisibleSpecialCareForTeacher(tStore, teacher, account),
    specialCareSuggestions: computeSpecialCareSuggestions(excelStore, portal, tStore, { teacher, account }),
  });
});

// Admin Panel Special Care Student Routes & APIs
app.get(['/admin-special-care', '/admin-special-care.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  const excelStore = loadExcelStore();
  const tStore = loadTeacherPortalStore();
  const students = getUnifiedStudents(excelStore, portal).map((s) => ({
    name: s.name_bn || s.name_en || '',
    roll: s.roll || '',
    className: s.class_name || '',
    mobile: s.mobile || '',
  }));
  const activeClasses = getActiveAcademicClasses(portal);
  const activeSubjects = getActiveAcademicSubjects(portal);
  res.render('admin-special-care', {
    institutionName: res.locals.institutionName,
    specialCareStudents: sortSpecialCareList(tStore.specialCareStudents || []),
    specialCareSuggestions: computeSpecialCareSuggestions(excelStore, portal, tStore, { studentsList: students }),
    students,
    academicClasses: activeClasses,
    academicSubjects: activeSubjects,
  });
});

app.get('/api/admin/special-care', requireAdminApi, (req, res) => {
  const portal = loadPortalStore();
  const excelStore = loadExcelStore();
  const tStore = loadTeacherPortalStore();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    specialCareStudents: sortSpecialCareList(tStore.specialCareStudents || []),
    specialCareSuggestions: computeSpecialCareSuggestions(excelStore, portal, tStore),
  });
});

app.post('/api/admin/special-care', requireAdminApi, verifySameOrigin, (req, res) => {
  const payload = buildValidatedSpecialCarePayload(req.body);
  if (!payload.className || !payload.studentName || !payload.actionPlan) {
    return res.status(400).json({ error: 'শ্রেণি, শিক্ষার্থীর নাম এবং সহায়তা পরিকল্পনা লিখুন।' });
  }
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.specialCareStudents)) tStore.specialCareStudents = [];
  const now = new Date().toISOString();
  const id = req.body?.id ? String(req.body.id).trim() : '';

  if (id) {
    const idx = tStore.specialCareStudents.findIndex((x) => String(x.id) === id);
    if (idx === -1) return res.status(404).json({ error: 'স্পেশাল কেয়ার তথ্য পাওয়া যায়নি।' });
    tStore.specialCareStudents[idx] = {
      ...tStore.specialCareStudents[idx],
      ...payload,
      updatedBy: 'অ্যাডমিন প্যানেল',
      updatedAt: now,
    };
  } else {
    tStore.specialCareStudents.unshift({
      id: `sc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      teacherId: 'admin',
      teacherName: 'অ্যাডমিন প্যানেল',
      ...payload,
      followUps: [],
      createdAt: now,
      updatedAt: now,
    });
  }

  saveTeacherPortalStore(tStore);
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  res.json({
    ok: true,
    specialCareStudents: sortSpecialCareList(tStore.specialCareStudents),
    specialCareSuggestions: computeSpecialCareSuggestions(excelStore, portal, tStore),
  });
});

app.post('/api/admin/special-care/:id/follow-up', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).trim();
  const note = String(req.body?.note || '').trim().slice(0, 600);
  const nextStatusRaw = req.body?.status ? String(req.body.status).trim() : '';
  const guardianContacted = req.body?.guardianContacted;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'সঠিক তারিখ (YYYY-MM-DD) দিন।' });
  }
  if (!note) {
    return res.status(400).json({ error: 'ফলো-আপ অগ্রগতির নোট লিখুন।' });
  }

  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.specialCareStudents)) tStore.specialCareStudents = [];
  const idx = tStore.specialCareStudents.findIndex((x) => String(x.id) === id);
  if (idx === -1) return res.status(404).json({ error: 'স্পেশাল কেয়ার তথ্য পাওয়া যায়নি।' });

  const existing = tStore.specialCareStudents[idx];
  const followUps = Array.isArray(existing.followUps) ? existing.followUps.slice() : [];
  followUps.unshift({
    id: `fu_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    date,
    note,
    byName: 'অ্যাডমিন প্যানেল',
    createdAt: new Date().toISOString(),
  });
  const nextStatus = ALLOWED_SPECIAL_CARE_STATUSES.includes(nextStatusRaw) ? nextStatusRaw : existing.status;

  tStore.specialCareStudents[idx] = {
    ...existing,
    status: nextStatus,
    guardianContacted: typeof guardianContacted === 'boolean' ? guardianContacted : existing.guardianContacted,
    lastFollowUpDate: date,
    followUps: followUps.slice(0, 40),
    updatedAt: new Date().toISOString(),
  };

  saveTeacherPortalStore(tStore);
  res.json({
    ok: true,
    specialCareStudents: sortSpecialCareList(tStore.specialCareStudents),
  });
});

app.delete('/api/admin/special-care/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const tStore = loadTeacherPortalStore();
  if (!Array.isArray(tStore.specialCareStudents)) tStore.specialCareStudents = [];
  const exists = tStore.specialCareStudents.some((x) => String(x.id) === id);
  if (!exists) return res.status(404).json({ error: 'স্পেশাল কেয়ার তথ্য পাওয়া যায়নি।' });
  tStore.specialCareStudents = tStore.specialCareStudents.filter((x) => String(x.id) !== id);
  saveTeacherPortalStore(tStore);
  const excelStore = loadExcelStore();
  const portal = loadPortalStore();
  res.json({
    ok: true,
    specialCareStudents: sortSpecialCareList(tStore.specialCareStudents),
    specialCareSuggestions: computeSpecialCareSuggestions(excelStore, portal, tStore),
  });
});

// Public & Admin Co-Curricular Clubs, Scouts, Debate & Organizations Routes & APIs
app.get(['/clubs', '/clubs.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('clubs', {
    pageTitle: 'ক্লাব, স্কাউট, ডিবেট ও সহশিক্ষা কার্যক্রম - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    coCurricularClubs: getActiveCoCurricularClubs(portal),
    clubCategories: CLUB_CATEGORIES,
    clubLevels: CLUB_LEVELS,
  });
});

app.get('/api/clubs', (req, res) => {
  const portal = loadPortalStore();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    clubs: getActiveCoCurricularClubs(portal),
    categories: CLUB_CATEGORIES,
    levels: CLUB_LEVELS,
  });
});

function serializeAdminClubs(portal) {
  const list = Array.isArray(portal.coCurricularClubs) ? portal.coCurricularClubs : [];
  return list
    .map((item, idx) => normalizeCoCurricularClub(item, idx))
    .filter((item) => item.name)
    .sort((a, b) => a.order - b.order);
}

app.get(['/admin-clubs', '/admin-clubs.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  const excelStore = loadExcelStore();
  const students = getUnifiedStudents(excelStore, portal).map((s) => ({
    name: s.name_bn || s.name_en || '',
    roll: s.roll || '',
    className: s.class_name || '',
    mobile: s.mobile || '',
  })).filter((s) => s.name);

  res.render('admin-clubs', {
    institutionName: res.locals.institutionName,
    clubs: serializeAdminClubs(portal),
    categories: CLUB_CATEGORIES,
    levels: CLUB_LEVELS,
    academicClasses: getActiveAcademicClasses(portal),
    students,
    teachers: (portal.teachers || []).map((t) => ({
      id: t.id || '',
      name: t.name || '',
      designation: t.designation || '',
    })),
  });
});

app.get('/api/admin/clubs', requireAdminApi, (req, res) => {
  const portal = loadPortalStore();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    clubs: serializeAdminClubs(portal),
  });
});

app.post('/api/admin/clubs', requireAdminApi, verifySameOrigin, (req, res) => {
  const portal = loadPortalStore();
  if (!Array.isArray(portal.coCurricularClubs)) portal.coCurricularClubs = [];
  const rawBody = req.body || {};
  const id = rawBody.id ? String(rawBody.id).trim() : '';
  const name = String(rawBody.name || '').trim().slice(0, 120);
  if (!name) {
    return res.status(400).json({ error: 'ক্লাব বা সংগঠনের নাম লিখুন।' });
  }

  if (id) {
    const idx = portal.coCurricularClubs.findIndex((c) => String(c.id) === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'ক্লাব বা সংগঠনের তথ্য পাওয়া যায়নি।' });
    }
    const existing = normalizeCoCurricularClub(portal.coCurricularClubs[idx], idx);
    const normalized = normalizeCoCurricularClub(
      {
        ...existing,
        ...rawBody,
        id,
        name,
        icon: existing.icon,
        tone: existing.tone,
        order: existing.order,
        members: existing.members,
        memberCount: existing.members.length > 0 ? existing.members.length : existing.memberCount,
      },
      idx
    );
    portal.coCurricularClubs[idx] = normalized;
  } else {
    const visuals = inferClubVisuals(name, rawBody.category || '');
    const maxOrder = portal.coCurricularClubs.reduce((m, c) => Math.max(m, Number(c.order) || 0), 0);
    const normalized = normalizeCoCurricularClub(
      {
        ...rawBody,
        id: `club_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        name,
        icon: rawBody.icon || visuals.icon,
        tone: rawBody.tone || visuals.tone,
        order: maxOrder + 1,
        members: [],
        memberCount: 0,
      },
      portal.coCurricularClubs.length
    );
    portal.coCurricularClubs.push(normalized);
  }

  portal.coCurricularClubs = serializeAdminClubs(portal);
  savePortalStore(portal);
  res.json({
    ok: true,
    clubs: portal.coCurricularClubs,
  });
});

app.post('/api/admin/clubs/:id/members', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const portal = loadPortalStore();
  if (!Array.isArray(portal.coCurricularClubs)) portal.coCurricularClubs = [];
  const idx = portal.coCurricularClubs.findIndex((c) => String(c.id) === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'ক্লাব বা সংগঠনের তথ্য পাওয়া যায়নি।' });
  }

  const rawBody = req.body || {};
  const memberName = String(rawBody.name || '').trim().slice(0, 100);
  if (!memberName) {
    return res.status(400).json({ error: 'সদস্য শিক্ষার্থীর নাম লিখুন।' });
  }

  const existingClub = normalizeCoCurricularClub(portal.coCurricularClubs[idx], idx);
  const members = Array.isArray(existingClub.members) ? existingClub.members.slice() : [];
  const candidate = normalizeClubMember(
    {
      id: `cm_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      name: memberName,
      className: rawBody.className,
      roll: rawBody.roll,
      role: rawBody.role || 'সদস্য',
      mobile: rawBody.mobile,
      joinedAt: new Date().toISOString(),
    },
    members.length
  );

  const dup = members.some((m) =>
    String(m.name || '').trim().toLowerCase() === candidate.name.toLowerCase()
    && String(m.className || '').trim().toLowerCase() === candidate.className.toLowerCase()
    && normalizeRollKey(m.roll || '') === normalizeRollKey(candidate.roll || '')
  );
  if (dup) {
    return res.status(409).json({ error: 'এই শিক্ষার্থী ইতিমধ্যে এই সংগঠনের সদস্য তালিকায় যুক্ত আছেন।' });
  }

  members.unshift(candidate);
  existingClub.members = members;
  existingClub.memberCount = members.length;
  portal.coCurricularClubs[idx] = existingClub;
  portal.coCurricularClubs = serializeAdminClubs(portal);
  savePortalStore(portal);
  res.json({
    ok: true,
    clubs: portal.coCurricularClubs,
  });
});

app.delete('/api/admin/clubs/:id/members/:memberId', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const memberId = String(req.params.memberId || '').trim();
  const portal = loadPortalStore();
  if (!Array.isArray(portal.coCurricularClubs)) portal.coCurricularClubs = [];
  const idx = portal.coCurricularClubs.findIndex((c) => String(c.id) === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'ক্লাব বা সংগঠনের তথ্য পাওয়া যায়নি।' });
  }

  const existingClub = normalizeCoCurricularClub(portal.coCurricularClubs[idx], idx);
  const beforeLen = (existingClub.members || []).length;
  existingClub.members = (existingClub.members || []).filter((m) => String(m.id) !== memberId);
  if (existingClub.members.length === beforeLen) {
    return res.status(404).json({ error: 'সদস্যের তথ্য পাওয়া যায়নি।' });
  }

  existingClub.memberCount = existingClub.members.length;
  portal.coCurricularClubs[idx] = existingClub;
  portal.coCurricularClubs = serializeAdminClubs(portal);
  savePortalStore(portal);
  res.json({
    ok: true,
    clubs: portal.coCurricularClubs,
  });
});

app.patch('/api/admin/clubs/:id/toggle', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const portal = loadPortalStore();
  if (!Array.isArray(portal.coCurricularClubs)) portal.coCurricularClubs = [];
  const idx = portal.coCurricularClubs.findIndex((c) => String(c.id) === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'ক্লাব বা সংগঠনের তথ্য পাওয়া যায়নি।' });
  }
  const current = normalizeCoCurricularClub(portal.coCurricularClubs[idx], idx);
  current.active = !current.active;
  portal.coCurricularClubs[idx] = current;
  portal.coCurricularClubs = serializeAdminClubs(portal);
  savePortalStore(portal);
  res.json({
    ok: true,
    clubs: portal.coCurricularClubs,
  });
});

app.delete('/api/admin/clubs/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const portal = loadPortalStore();
  if (!Array.isArray(portal.coCurricularClubs)) portal.coCurricularClubs = [];
  const exists = portal.coCurricularClubs.some((c) => String(c.id) === id);
  if (!exists) {
    return res.status(404).json({ error: 'ক্লাব বা সংগঠনের তথ্য পাওয়া যায়নি।' });
  }
  portal.coCurricularClubs = portal.coCurricularClubs.filter((c) => String(c.id) !== id);
  portal.coCurricularClubs = serializeAdminClubs(portal);
  savePortalStore(portal);
  res.json({
    ok: true,
    clubs: portal.coCurricularClubs,
  });
});

const HIGHLIGHTS_UPLOAD_DIR = path.join(__dirname, 'public', 'uploads', 'highlights');

function serializeAdminHighlights(portal) {
  const list = Array.isArray(portal.institutionHighlights) ? portal.institutionHighlights : [];
  return list
    .map((item, idx) => normalizeInstitutionHighlight(item, idx))
    .filter((item) => item.title);
}

function deleteLocalHighlightFile(imageUrl) {
  if (typeof imageUrl === 'string' && imageUrl.startsWith('/uploads/highlights/')) {
    const fileName = path.basename(imageUrl);
    const fullPath = path.join(HIGHLIGHTS_UPLOAD_DIR, fileName);
    try {
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    } catch {
      // Ignore file unlink failure
    }
  }
}

app.get(['/highlights', '/highlights.php'], (req, res) => {
  const portal = loadPortalStore();
  res.render('highlights', {
    pageTitle: 'ইভেন্ট, বিদায়ী শিক্ষক, কৃতি শিক্ষার্থী ও সম্মাননা - নলতা আহছানিয়া দারুল উলুম ফাজিল মাদ্রাসা',
    institutionHighlights: getActiveInstitutionHighlights(portal),
    highlightTypes: HIGHLIGHT_TYPES,
  });
});

app.get('/api/highlights', (req, res) => {
  const portal = loadPortalStore();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    highlights: getActiveInstitutionHighlights(portal),
    types: HIGHLIGHT_TYPES,
  });
});

app.get(['/admin-highlights', '/admin-highlights.php'], requireAdminPage, (req, res) => {
  const portal = loadPortalStore();
  res.render('admin-highlights', {
    institutionName: res.locals.institutionName,
    highlights: serializeAdminHighlights(portal),
    highlightTypes: HIGHLIGHT_TYPES,
  });
});

app.get('/api/admin/highlights', requireAdminApi, (req, res) => {
  const portal = loadPortalStore();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    highlights: serializeAdminHighlights(portal),
    types: HIGHLIGHT_TYPES,
  });
});

app.post('/api/admin/highlights', requireAdminApi, verifySameOrigin, upload.single('image'), (req, res) => {
  try {
    const portal = loadPortalStore();
    if (!Array.isArray(portal.institutionHighlights)) portal.institutionHighlights = [];
    const rawBody = req.body || {};
    const id = rawBody.id ? String(rawBody.id).trim() : '';
    const title = String(rawBody.title || '').trim().slice(0, 140);
    if (!title) {
      return res.status(400).json({ error: 'শিরোনাম বা নাম লিখুন।' });
    }

    let uploadedImageUrl = '';
    if (req.file && req.file.buffer && req.file.buffer.length > 0) {
      const mime = String(req.file.mimetype || '').toLowerCase();
      let ext = SAFE_IMAGE_EXT_BY_MIME[mime] || '';
      if (!ext) {
        const origExt = path.extname(String(req.file.originalname || '')).toLowerCase();
        if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(origExt)) {
          ext = origExt === '.jpeg' ? '.jpg' : origExt;
        }
      }
      if (!ext || !isValidImageSignature(req.file.buffer, ext)) {
        return res.status(400).json({ error: 'সঠিক ছবি ফাইল (JPG, PNG, WEBP বা GIF) আপলোড করুন।' });
      }
      fs.mkdirSync(HIGHLIGHTS_UPLOAD_DIR, { recursive: true });
      const fileName = `hl_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(HIGHLIGHTS_UPLOAD_DIR, fileName), req.file.buffer);
      uploadedImageUrl = `/uploads/highlights/${fileName}`;
    }

    const activeFlag = rawBody.active === false || rawBody.active === 'false' || rawBody.active === '0' ? false : true;
    const removeImage = rawBody.removeImage === true || rawBody.removeImage === 'true' || rawBody.removeImage === '1';

    if (id) {
      const idx = portal.institutionHighlights.findIndex((h) => String(h.id) === id);
      if (idx === -1) {
        if (uploadedImageUrl) deleteLocalHighlightFile(uploadedImageUrl);
        return res.status(404).json({ error: 'তথ্যটি খুঁজে পাওয়া যায়নি।' });
      }
      const existing = normalizeInstitutionHighlight(portal.institutionHighlights[idx], idx);
      let finalImageUrl = existing.imageUrl;
      if (uploadedImageUrl) {
        deleteLocalHighlightFile(existing.imageUrl);
        finalImageUrl = uploadedImageUrl;
      } else if (removeImage) {
        deleteLocalHighlightFile(existing.imageUrl);
        finalImageUrl = '';
      } else if (typeof rawBody.imageUrl === 'string' && rawBody.imageUrl.trim()) {
        const sanitized = sanitizeHighlightImage(rawBody.imageUrl);
        if (sanitized) finalImageUrl = sanitized;
      }

      const normalized = normalizeInstitutionHighlight(
        {
          ...existing,
          type: rawBody.type || existing.type,
          title,
          subtitle: rawBody.subtitle !== undefined ? rawBody.subtitle : existing.subtitle,
          periodOrYear: rawBody.periodOrYear !== undefined ? rawBody.periodOrYear : existing.periodOrYear,
          badgeLine: rawBody.badgeLine !== undefined ? rawBody.badgeLine : existing.badgeLine,
          description: rawBody.description !== undefined ? rawBody.description : existing.description,
          imageUrl: finalImageUrl,
          active: activeFlag,
          id: existing.id,
          createdAt: existing.createdAt,
        },
        idx
      );
      portal.institutionHighlights[idx] = normalized;
    } else {
      let finalImageUrl = uploadedImageUrl;
      if (!finalImageUrl && typeof rawBody.imageUrl === 'string' && rawBody.imageUrl.trim()) {
        finalImageUrl = sanitizeHighlightImage(rawBody.imageUrl);
      }
      const normalized = normalizeInstitutionHighlight(
        {
          id: `hl_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          type: rawBody.type || 'event',
          title,
          subtitle: rawBody.subtitle || '',
          periodOrYear: rawBody.periodOrYear || '',
          badgeLine: rawBody.badgeLine || '',
          description: rawBody.description || '',
          imageUrl: finalImageUrl,
          active: activeFlag,
          createdAt: new Date().toISOString(),
        },
        0
      );
      portal.institutionHighlights.unshift(normalized);
    }

    portal.institutionHighlights = serializeAdminHighlights(portal);
    savePortalStore(portal);
    res.json({
      ok: true,
      highlights: portal.institutionHighlights,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'তথ্য সংরক্ষণ করা যায়নি।' });
  }
});

app.patch('/api/admin/highlights/:id/toggle', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const portal = loadPortalStore();
  if (!Array.isArray(portal.institutionHighlights)) portal.institutionHighlights = [];
  const idx = portal.institutionHighlights.findIndex((h) => String(h.id) === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'তথ্যটি খুঁজে পাওয়া যায়নি।' });
  }
  const current = normalizeInstitutionHighlight(portal.institutionHighlights[idx], idx);
  current.active = !current.active;
  portal.institutionHighlights[idx] = current;
  portal.institutionHighlights = serializeAdminHighlights(portal);
  savePortalStore(portal);
  res.json({
    ok: true,
    highlights: portal.institutionHighlights,
  });
});

app.delete('/api/admin/highlights/:id', requireAdminApi, verifySameOrigin, (req, res) => {
  const id = String(req.params.id || '').trim();
  const portal = loadPortalStore();
  if (!Array.isArray(portal.institutionHighlights)) portal.institutionHighlights = [];
  const existing = portal.institutionHighlights.find((h) => String(h.id) === id);
  if (!existing) {
    return res.status(404).json({ error: 'তথ্যটি খুঁজে পাওয়া যায়নি।' });
  }
  deleteLocalHighlightFile(existing.imageUrl);
  portal.institutionHighlights = portal.institutionHighlights.filter((h) => String(h.id) !== id);
  portal.institutionHighlights = serializeAdminHighlights(portal);
  savePortalStore(portal);
  res.json({
    ok: true,
    highlights: portal.institutionHighlights,
  });
});

const onServerReady = () => {
  const addrLabel = runtimeEnv.isSocket ? String(PORT) : `http://${HOST}:${PORT}`;
  console.log(`Madrasah portal server running at ${addrLabel} [${runtimeEnv.nodeEnv}]`);
  startExternalNoticeScheduler();
};

const server = runtimeEnv.isSocket
  ? app.listen(PORT, onServerReady)
  : app.listen(PORT, HOST, onServerReady);

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}, shutting down gracefully...`);
  const forceTimer = setTimeout(() => {
    process.exit(1);
  }, 5000);
  forceTimer.unref();
  if (typeof server.closeAllConnections === 'function') {
    server.closeAllConnections();
  }
  server.close(() => {
    clearTimeout(forceTimer);
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
