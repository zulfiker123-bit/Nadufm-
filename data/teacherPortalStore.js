import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { bnToEnNumber } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.join(__dirname, 'teacher-portal-store.json');

export const DEFAULT_CASUAL_LEAVE_QUOTA = 20;

function createDefaultTeacherPortalStore() {
  return {
    accounts: {},
    lessonPlans: [],
    reminders: [],
    syllabusEntries: [],
    suggestions: [],
    leaveRequests: [],
    notes: [],
    attendanceRecords: [],
    todayRoutines: [],
    homeworkLogs: [],
    studentObservations: [],
    specialCareStudents: [],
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
    return {
      accounts: parsed?.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
      lessonPlans: Array.isArray(parsed?.lessonPlans) ? parsed.lessonPlans : [],
      reminders: Array.isArray(parsed?.reminders) ? parsed.reminders : [],
      syllabusEntries: Array.isArray(parsed?.syllabusEntries) ? parsed.syllabusEntries : [],
      suggestions: Array.isArray(parsed?.suggestions) ? parsed.suggestions : [],
      leaveRequests: Array.isArray(parsed?.leaveRequests) ? parsed.leaveRequests : [],
      notes: Array.isArray(parsed?.notes) ? parsed.notes : [],
      attendanceRecords: Array.isArray(parsed?.attendanceRecords) ? parsed.attendanceRecords : [],
      todayRoutines: Array.isArray(parsed?.todayRoutines) ? parsed.todayRoutines : [],
      homeworkLogs: Array.isArray(parsed?.homeworkLogs) ? parsed.homeworkLogs : [],
      studentObservations: Array.isArray(parsed?.studentObservations) ? parsed.studentObservations : [],
      specialCareStudents: Array.isArray(parsed?.specialCareStudents) ? parsed.specialCareStudents : [],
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

function normalizeClassComparable(raw) {
  return bnToEnNumber(String(raw || ''))
    .replace(/শ্রেণি|শ্রেণী|class/gi, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function normalizeClassSubjectRules(rawList) {
  if (!Array.isArray(rawList)) return [];
  const merged = [];
  const byKey = new Map();
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const classId = String(entry.classId || '').trim();
    const className = String(entry.className || '').trim();
    const rawSubs = Array.isArray(entry.subjects)
      ? entry.subjects
      : parseSubjectTokens(entry.subjects || '');
    const cleanSubs = [];
    const seenSub = new Set();
    for (const s of rawSubs) {
      const txt = String(s || '').trim();
      const key = txt.toLowerCase();
      if (!txt || seenSub.has(key)) continue;
      seenSub.add(key);
      cleanSubs.push(txt);
    }
    if ((!classId && !className) || cleanSubs.length === 0) continue;
    const mapKey = classId
      ? `id:${classId.toLowerCase()}`
      : `name:${normalizeClassComparable(className)}`;
    if (byKey.has(mapKey)) {
      const existing = byKey.get(mapKey);
      if (!existing.classId && classId) existing.classId = classId;
      if (!existing.className && className) existing.className = className;
      const existSet = new Set(existing.subjects.map((x) => x.toLowerCase()));
      for (const s of cleanSubs) {
        if (!existSet.has(s.toLowerCase())) {
          existSet.add(s.toLowerCase());
          existing.subjects.push(s);
        }
      }
    } else {
      const obj = { classId, className, subjects: cleanSubs };
      byKey.set(mapKey, obj);
      merged.push(obj);
    }
  }
  return merged;
}

export function getTeacherClassSubjectRules(account) {
  return normalizeClassSubjectRules(account?.assignedClassSubjects);
}

export function getTeacherAssignedSubjects(teacher, account) {
  const rules = getTeacherClassSubjectRules(account);
  if (rules.length > 0) {
    const out = [];
    const seen = new Set();
    for (const r of rules) {
      for (const s of r.subjects) {
        const k = s.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          out.push(s);
        }
      }
    }
    return out;
  }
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
  const rules = getTeacherClassSubjectRules(account);
  if (rules.length > 0) {
    return rules.map((r) => r.className || r.classId).filter(Boolean);
  }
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

const PRINCIPAL_ADMIN_DESIGNATION_RE = /অধ্যক্ষ|উপাধ্যক্ষ|principal|vice[\s-]*principal/i;
const OFFICE_STAFF_DESIGNATION_RE = /অফিস\s*(?:সহকারী|সহকারি|স্টাফ|কর্মকর্তা)|হিসাব\s*(?:সহকারী|সহকারি|রক্ষক)|কম্পিউটার\s*অপারেটর|কেরানি|নিম্নমান\s*সহকারী|সাঁটলিপিকার|সাঁটমুদ্রাক্ষরিক|প্রশাসন|হিসাব\s*শাখা|কম্পিউটার\s*শাখা|office\s*(?:assistant|staff|admin|clerk)|accountant|computer\s*operator|\bclerk\b/i;
const SUPPORT_EXCLUDE_RE = /পরিচ্ছন্নতা|আয়া|আয়া|নিরাপত্তা|নৈশ\s*প্রহরী|দপ্তরী|পিয়ন|পিয়ন|মালী|ল্যাব\s*(?:অপারেটর|এসিসটেন্ট|সহকারী)/i;

export function hasAllSubjectMarksPrivilege(teacher, account) {
  const mode = String(account?.marksAccess || 'auto').trim().toLowerCase();
  if (mode === 'all' || account?.allSubjectsAccess === true) return true;
  if (mode === 'assigned') return false;

  const explicit = Array.isArray(account?.assignedSubjects) ? account.assignedSubjects : [];
  for (const s of explicit) {
    const token = normalizeSubjectComparable(s);
    if (token === 'all' || token === 'সব' || token === 'সকল') return true;
  }

  const desg = String(teacher?.designation || '').trim();
  const subj = String(teacher?.subject || '').trim();
  if (PRINCIPAL_ADMIN_DESIGNATION_RE.test(desg)) return true;
  if (SUPPORT_EXCLUDE_RE.test(desg)) return false;
  if (OFFICE_STAFF_DESIGNATION_RE.test(desg) || OFFICE_STAFF_DESIGNATION_RE.test(subj)) {
    return true;
  }
  return false;
}

export function getTeacherMarksRoleLabel(teacher, account) {
  if (!hasAllSubjectMarksPrivilege(teacher, account)) {
    return 'বিষয়ভিত্তিক শিক্ষক (নির্ধারিত শ্রেণি ও বিষয়)';
  }
  const desg = String(teacher?.designation || '').trim();
  if (PRINCIPAL_ADMIN_DESIGNATION_RE.test(desg)) {
    return 'অধ্যক্ষ / উপাধ্যক্ষ (সকল শ্রেণি ও সকল বিষয়)';
  }
  if (OFFICE_STAFF_DESIGNATION_RE.test(desg) || OFFICE_STAFF_DESIGNATION_RE.test(teacher?.subject || '')) {
    return 'অফিস স্টাফ (সকল শ্রেণি ও সকল বিষয়)';
  }
  return 'বিশেষ অনুমোদন (সকল শ্রেণি ও সকল বিষয়)';
}

function doesAssignedSubjectMatchLabel(sub, colNorm) {
  const subNorm = normalizeSubjectComparable(sub);
  if (!subNorm) return false;
  if (subNorm === 'all' || subNorm === 'সব' || subNorm === 'সকল') return true;
  if (colNorm === subNorm) return true;
  if (subNorm.length >= 2 && (colNorm.includes(subNorm) || subNorm.includes(colNorm))) {
    return true;
  }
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
  return false;
}

function doesExamMatchClassRef(refId, refName, exam) {
  const exObj = typeof exam === 'string' ? { classId: exam, className: exam } : (exam || {});
  const rId = normalizeClassComparable(refId);
  const rName = normalizeClassComparable(refName);
  const exId = normalizeClassComparable(exObj.classId || '');
  const exName = normalizeClassComparable(exObj.className || '');
  if (rId && exId && rId === exId) return true;
  if (rName && exName && rName === exName) return true;
  if (rId && exName && rId === exName) return true;
  if (rName && exId && rName === exId) return true;
  if (rName && exName && rName.length >= 3 && exName.length >= 3) {
    const levelRe = /আলিম|ফাজিল|কামিল|দাখিল|ইবতেদায়ী|ইবতেদায়ী/;
    const rLvl = rName.match(levelRe)?.[0] || '';
    const exLvl = exName.match(levelRe)?.[0] || '';
    if (rLvl === exLvl && (exName.includes(rName) || rName.includes(exName))) {
      return true;
    }
  }
  return false;
}

export function isSubjectAllowedForTeacher(teacher, account, columnLabel, exam = null) {
  if (hasAllSubjectMarksPrivilege(teacher, account)) {
    return Boolean(String(columnLabel || '').trim());
  }
  const colNorm = normalizeSubjectComparable(columnLabel);
  if (!colNorm) return false;

  const rules = getTeacherClassSubjectRules(account);
  if (rules.length > 0) {
    const hasExamContext = Boolean(
      typeof exam === 'string'
        ? exam.trim()
        : (exam && (exam.classId || exam.className))
    );
    const relevantRules = hasExamContext
      ? rules.filter((r) => doesExamMatchClassRef(r.classId, r.className, exam))
      : rules;
    if (relevantRules.length === 0) return false;
    return relevantRules.some((r) =>
      r.subjects.some((sub) => doesAssignedSubjectMatchLabel(sub, colNorm))
    );
  }

  const assigned = getTeacherAssignedSubjects(teacher, account);
  if (assigned.length === 0) return false;
  return assigned.some((sub) => doesAssignedSubjectMatchLabel(sub, colNorm));
}

export function isClassAllowedForTeacher(account, exam, teacher = null) {
  if (teacher && hasAllSubjectMarksPrivilege(teacher, account)) return true;
  const rules = getTeacherClassSubjectRules(account);
  if (rules.length > 0) {
    return rules.some((r) => doesExamMatchClassRef(r.classId, r.className, exam));
  }
  const assignedClasses = getTeacherAssignedClasses(account);
  if (assignedClasses.length === 0) return true;
  return assignedClasses.some((c) => doesExamMatchClassRef(c, c, exam));
}

export function sanitizeTeacherPublicProfile(teacher, account) {
  const hasAllMarksAccess = hasAllSubjectMarksPrivilege(teacher, account);
  return {
    id: teacher.id,
    name: teacher.name || '',
    designation: teacher.designation || '',
    index_no: teacher.index_no || '',
    subject: teacher.subject || '',
    mpo_date: teacher.mpo_date || '',
    mobile: teacher.mobile || '',
    photo: teacher.photo || 'logo.png',
    assignedClassSubjects: getTeacherClassSubjectRules(account),
    assignedSubjects: getTeacherAssignedSubjects(teacher, account),
    assignedClasses: getTeacherAssignedClasses(account),
    marksAccess: ['all', 'assigned'].includes(String(account?.marksAccess || '').toLowerCase())
      ? String(account.marksAccess).toLowerCase()
      : 'auto',
    hasAllMarksAccess,
    marksRoleLabel: getTeacherMarksRoleLabel(teacher, account),
    casualLeaveQuota: Number(account?.casualLeaveQuota) > 0
      ? Number(account.casualLeaveQuota)
      : DEFAULT_CASUAL_LEAVE_QUOTA,
    hasPassword: Boolean(account?.passwordHash),
    isActive: account?.isActive !== false,
  };
}
