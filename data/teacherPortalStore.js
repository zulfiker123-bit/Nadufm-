import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { bnToEnNumber } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.join(__dirname, 'teacher-portal-store.json');

export const DEFAULT_CASUAL_LEAVE_QUOTA = 20;

export const COMMON_MADRASAH_SUBJECTS = [
  'কুরআন মাজিদ ও তাজবিদ',
  'হাদিস শরিফ',
  'আকাইদ ও ফিকহ',
  'আরবি ১ম পত্র',
  'আরবি ২য় পত্র',
  'আরবি',
  'বাংলা ১ম পত্র',
  'বাংলা ২য় পত্র',
  'বাংলা',
  'ইংরেজি ১ম পত্র',
  'ইংরেজি ২য় পত্র',
  'ইংরেজি',
  'গণিত',
  'সাধারণ বিজ্ঞান',
  'পদার্থবিজ্ঞান',
  'রসায়ন',
  'জীববিজ্ঞান',
  'বাংলাদেশ ও বিশ্বপরিচয়',
  'ইসলামের ইতিহাস',
  'তথ্য ও যোগাযোগ প্রযুক্তি',
  'কৃষিশিক্ষা',
  'গার্হস্থ্য অর্থনীতি',
  'অর্থনীতি',
  'পৌরনীতি',
];

export const EXTENDED_PROFILE_FIELDS = [
  // Personal
  'nidNo',
  'dob',
  'bloodGroup',
  'gender',
  'religion',
  'email',
  'altMobile',
  'emergencyPhone',
  'presentAddress',
  'permanentAddress',
  // Family & Nominee
  'fatherName',
  'motherName',
  'maritalStatus',
  'spouseName',
  'spouseOccupation',
  'childrenInfo',
  'nomineeName',
  'nomineeRelation',
  'nomineeNid',
  // Academic
  'dakhilSsc',
  'alimHsc',
  'fazilBachelor',
  'kamilMasters',
  'trainingInfo',
  // Professional / Service
  'firstJoiningDate',
  'currentJoiningDate',
  'ntrcaRegNo',
  'ntrcaBatch',
  'previousWorkplace',
  // MPO & Higher Scale
  'mpoDate',
  'mpoSheetCode',
  'payGrade',
  'basicPay',
  'firstHigherScaleDate',
  'secondHigherScaleDate',
  'eftStatus',
  'retirementNote',
  // Bank Account
  'bankName',
  'branchName',
  'accountType',
  'accountNumber',
  'routingNumber',
];

export function sanitizeExtendedProfileInput(body = {}, existing = {}) {
  const clean = {};
  const src = body && typeof body === 'object' ? body : {};
  const prev = existing && typeof existing === 'object' ? existing : {};
  for (const key of EXTENDED_PROFILE_FIELDS) {
    const val = src[key] !== undefined ? src[key] : prev[key];
    clean[key] = String(val ?? '').trim().slice(0, 300);
  }
  if (src.updatedAt !== undefined) {
    clean.updatedAt = String(src.updatedAt || '');
  } else if (prev.updatedAt) {
    clean.updatedAt = String(prev.updatedAt || '');
  } else {
    clean.updatedAt = '';
  }
  return clean;
}

function createDefaultTeacherPortalStore() {
  return {
    accounts: {},
    teacherProfiles: {},
    lessonPlans: [],
    reminders: [],
    syllabusEntries: [],
    suggestions: [],
    leaveRequests: [],
    notes: [],
    markSubmissions: [],
  };
}

export function loadTeacherPortalStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const defaults = createDefaultTeacherPortalStore();
      saveTeacherPortalStore(defaults);
      return defaults;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    const rawProfiles = parsed?.teacherProfiles && typeof parsed.teacherProfiles === 'object'
      ? parsed.teacherProfiles
      : {};
    const teacherProfiles = {};
    for (const [tid, prof] of Object.entries(rawProfiles)) {
      if (prof && typeof prof === 'object') {
        teacherProfiles[tid] = sanitizeExtendedProfileInput(prof);
      }
    }
    return {
      accounts: parsed?.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
      teacherProfiles,
      lessonPlans: Array.isArray(parsed?.lessonPlans) ? parsed.lessonPlans : [],
      reminders: Array.isArray(parsed?.reminders) ? parsed.reminders : [],
      syllabusEntries: Array.isArray(parsed?.syllabusEntries) ? parsed.syllabusEntries : [],
      suggestions: Array.isArray(parsed?.suggestions) ? parsed.suggestions : [],
      leaveRequests: Array.isArray(parsed?.leaveRequests) ? parsed.leaveRequests : [],
      notes: Array.isArray(parsed?.notes) ? parsed.notes : [],
      markSubmissions: Array.isArray(parsed?.markSubmissions) ? parsed.markSubmissions : [],
    };
  } catch (err) {
    console.warn('Could not read teacher portal store, resetting defaults:', err.message);
    return createDefaultTeacherPortalStore();
  }
}

export function saveTeacherPortalStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export function normalizeIndexNo(raw) {
  return bnToEnNumber(String(raw || '').trim())
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function normalizeMobileDigits(raw) {
  return bnToEnNumber(String(raw || ''))
    .replace(/\D/g, '');
}

export function hashTeacherPassword(password) {
  const pw = String(password || '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyTeacherPassword(candidate, storedHash) {
  const pw = String(candidate || '');
  const hash = String(storedHash || '');
  if (!pw || !hash.includes(':')) return false;
  const [salt, expectedHex] = hash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(pw, salt, expectedBuf.length);
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function parseSubjectTokens(rawText) {
  return String(rawText || '')
    .split(/[,/|+\n]+|(?:\s+ও\s+)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getTeacherAssignedSubjects(teacher, account) {
  const explicit = Array.isArray(account?.assignedSubjects) ? account.assignedSubjects : [];
  const cleanExplicit = explicit.map((s) => String(s || '').trim()).filter(Boolean);
  if (cleanExplicit.length > 0) return cleanExplicit;
  const fromProfile = parseSubjectTokens(teacher?.subject || '');
  if (fromProfile.length > 0) return fromProfile;
  const desgMatch = String(teacher?.designation || '').match(/\(([^)]+)\)/);
  if (desgMatch && desgMatch[1]) {
    return parseSubjectTokens(desgMatch[1]);
  }
  return [];
}

export function getTeacherAssignedClasses(account) {
  const list = Array.isArray(account?.assignedClasses) ? account.assignedClasses : [];
  return list.map((s) => String(s || '').trim()).filter(Boolean);
}

function normalizeSubjectComparable(raw) {
  return bnToEnNumber(String(raw || ''))
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(?:১ম|২য়|২য়|৩য়|৩য়|প্রথম|দ্বিতীয়|দ্বিতীয়|1st|2nd)\s*(?:পত্র|paper)?/gi, ' ')
    .replace(/পত্র|বিষয়|বিষয়|paper|subject/gi, ' ')
    .replace(/[০-৯0-9]/g, ' ')
    .replace(/[_\-.:;'"`~!?@#$%^&*()+=\[\]{}|\\/<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSubjectAllowedForTeacher(teacher, account, columnLabel) {
  const assigned = getTeacherAssignedSubjects(teacher, account);
  if (assigned.length === 0) return false;

  const colNorm = normalizeSubjectComparable(columnLabel);
  if (!colNorm) return false;

  for (const sub of assigned) {
    const subNorm = normalizeSubjectComparable(sub);
    if (!subNorm) continue;
    if (subNorm === 'all' || subNorm === 'সব' || subNorm === 'সকল') return true;
    if (colNorm === subNorm) return true;
    if (subNorm.length >= 2 && (colNorm.includes(subNorm) || subNorm.includes(colNorm))) {
      return true;
    }
    // Special common Bangla/madrasah aliases
    if (
      (/কুরআন|কোরআন|তাজবিদ|quran/i.test(subNorm) && /কুরআন|কোরআন|তাজবিদ|quran/i.test(colNorm)) ||
      (/আরবি|arabic/i.test(subNorm) && /আরবি|arabic/i.test(colNorm)) ||
      (/বাংলা|bangla|bengali/i.test(subNorm) && /বাংলা|bangla|bengali/i.test(colNorm)) ||
      (/ইংরেজি|english/i.test(subNorm) && /ইংরেজি|english/i.test(colNorm)) ||
      (/গণিত|math/i.test(subNorm) && /গণিত|math/i.test(colNorm)) ||
      (/তথ্য|আইসিটি|ict|computer|কম্পিউটার/i.test(subNorm) && /তথ্য|আইসিটি|ict|computer|কম্পিউটার/i.test(colNorm)) ||
      (/ইসলাম|আকাইদ|ফিকহ|হাদিস|তাফসির|islamic/i.test(subNorm) && /ইসলাম|আকাইদ|ফিকহ|হাদিস|তাফসির|islamic/i.test(colNorm)) ||
      (/সমাজ|ইতিহাস|পৌরনীতি|social/i.test(subNorm) && /সমাজ|ইতিহাস|পৌরনীতি|social/i.test(colNorm)) ||
      (/কৃষি|agri/i.test(subNorm) && /কৃষি|agri/i.test(colNorm)) ||
      (/গার্হস্থ্য|home/i.test(subNorm) && /গার্হস্থ্য|home/i.test(colNorm)) ||
      (/শারীরিক|physical/i.test(subNorm) && /শারীরিক|physical/i.test(colNorm)) ||
      (/বিজ্ঞান|পদার্থ|রসায়ন|জীব|science/i.test(subNorm) && /বিজ্ঞান|পদার্থ|রসায়ন|জীব|science/i.test(colNorm)) ||
      (/অর্থনীতি|economics/i.test(subNorm) && /অর্থনীতি|economics/i.test(colNorm))
    ) {
      return true;
    }
  }
  return false;
}

function extractPaperNumber(raw) {
  const txt = bnToEnNumber(String(raw || '')).toLowerCase();
  if (/(?:1|১ম|প্রথম|1st)\s*(?:পত্র|paper)?/.test(txt) && /পত্র|paper|1st|১ম|প্রথম/.test(txt)) return '1';
  if (/(?:2|২য়|২য়|দ্বিতীয়|দ্বিতীয়|2nd)\s*(?:পত্র|paper)?/.test(txt) && /পত্র|paper|2nd|২য়|২য়|দ্বিতীয়|দ্বিতীয়/.test(txt)) return '2';
  return '';
}

export function findMatchingSubjectColumn(columns, subjectName) {
  const list = (Array.isArray(columns) ? columns : []).filter((c) => c && c.isSubject);
  if (!list.length || !subjectName) return null;

  const targetExact = bnToEnNumber(String(subjectName).replace(/\([^)]*\)/g, '')).trim().toLowerCase();
  const targetNorm = normalizeSubjectComparable(subjectName);
  const targetPaper = extractPaperNumber(subjectName);

  // 1) Exact label match (ignoring full marks parentheses)
  for (const col of list) {
    const colExact = bnToEnNumber(String(col.label || '').replace(/\([^)]*\)/g, '')).trim().toLowerCase();
    if (colExact && colExact === targetExact) return col;
  }

  // 2) Normalized match respecting paper number (1st/2nd paper) if specified
  for (const col of list) {
    const colNorm = normalizeSubjectComparable(col.label);
    const colPaper = extractPaperNumber(col.label);
    if (!colNorm || !targetNorm) continue;
    const sameBase = colNorm === targetNorm || (targetNorm.length >= 2 && (colNorm.includes(targetNorm) || targetNorm.includes(colNorm)));
    if (!sameBase) continue;
    if (targetPaper && colPaper && targetPaper !== colPaper) continue;
    if (!targetPaper || colPaper === targetPaper) return col;
  }

  // 3) Alias match via fake teacher subject check
  const fakeTeacher = { subject: subjectName };
  for (const col of list) {
    const colPaper = extractPaperNumber(col.label);
    if (targetPaper && colPaper && targetPaper !== colPaper) continue;
    if (isSubjectAllowedForTeacher(fakeTeacher, {}, col.label)) return col;
  }

  return null;
}

export function isClassAllowedForTeacher(account, exam) {
  const assignedClasses = getTeacherAssignedClasses(account);
  if (assignedClasses.length === 0) return true;
  const exId = String(exam?.classId || '').trim().toLowerCase();
  const exName = String(exam?.className || '').trim().toLowerCase();
  return assignedClasses.some((c) => {
    const lc = c.toLowerCase();
    return lc === exId || (exName && (exName.includes(lc) || lc.includes(exName)));
  });
}

export function sanitizeTeacherPublicProfile(teacher, account, extendedProfile = {}) {
  return {
    id: teacher.id,
    name: teacher.name || '',
    designation: teacher.designation || '',
    index_no: teacher.index_no || '',
    subject: teacher.subject || '',
    mpo_date: teacher.mpo_date || '',
    mobile: teacher.mobile || '',
    photo: teacher.photo || 'logo.png',
    assignedSubjects: getTeacherAssignedSubjects(teacher, account),
    assignedClasses: getTeacherAssignedClasses(account),
    casualLeaveQuota: Number(account?.casualLeaveQuota) > 0
      ? Number(account.casualLeaveQuota)
      : DEFAULT_CASUAL_LEAVE_QUOTA,
    hasPassword: Boolean(account?.passwordHash),
    isActive: account?.isActive !== false,
    extendedProfile: sanitizeExtendedProfileInput(extendedProfile || {}),
  };
}
