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

function extractNctbGradeNumbers(refId, refName) {
  const idRaw = bnToEnNumber(String(refId || '')).trim().toLowerCase();
  const nameRaw = bnToEnNumber(String(refName || '')).trim().toLowerCase();
  const combined = `${idRaw} ${nameRaw}`.trim();
  if (!combined) return [];

  if (/ফাজিল|fazil|কামিল|kamil/i.test(combined)) {
    return [];
  }

  if (idRaw === 'dakhil-9-10') return [9, 10];
  if (idRaw === 'alim-11-12') return [11, 12];
  const nctbExact = idRaw.match(/^(?:ibtedayi|dakhil)-(\d{1,2})$/);
  if (nctbExact) {
    const g = Number.parseInt(nctbExact[1], 10);
    if (g >= 1 && g <= 12) return [g];
  }
  if (/^\d{1,2}$/.test(idRaw)) {
    const g = Number.parseInt(idRaw, 10);
    if (g >= 1 && g <= 12) return [g];
  }

  const out = new Set();
  if (/আলিম|alim/i.test(combined)) {
    const has11 = /১ম|1ম|প্রথম|\b1st\b|\b11\b/.test(combined);
    const has12 = /২য়|২য়|2য়|2য়|দ্বিতীয়|দ্বিতীয়|\b2nd\b|\b12\b/.test(combined);
    if (has11) out.add(11);
    if (has12) out.add(12);
    if (!has11 && !has12) {
      out.add(11);
      out.add(12);
    }
    return Array.from(out);
  }

  const checks = [
    [1, /প্রথম|১ম|1ম|\b1\b/],
    [2, /দ্বিতীয়|দ্বিতীয়|২য়|২য়|2য়|2য়|\b2\b/],
    [3, /তৃতীয়|তৃতীয়|৩য়|৩য়|3য়|3য়|\b3\b/],
    [4, /চতুর্থ|৪র্থ|4র্থ|\b4\b/],
    [5, /পঞ্চম|৫ম|5ম|\b5\b/],
    [6, /ষষ্ঠ|৬ষ্ঠ|6ষ্ঠ|\b6\b/],
    [7, /সপ্তম|৭ম|7ম|\b7\b/],
    [8, /অষ্টম|৮ম|8ম|\b8\b/],
    [9, /নবম|৯ম|9ম|\b9\b/],
    [10, /দশম|১০ম|10ম|\b10\b/],
    [11, /একাদশ|\b11\b/],
    [12, /দ্বাদশ|\b12\b/],
  ];
  for (const [grade, re] of checks) {
    if (re.test(combined)) out.add(grade);
  }
  return Array.from(out);
}

function doesNctbClassMatchRef(refId, refName, book) {
  const refGrades = extractNctbGradeNumbers(refId, refName);
  const bookGrades = extractNctbGradeNumbers(book?.classId, book?.className);
  if (refGrades.length === 0 || bookGrades.length === 0) return false;
  return bookGrades.some((g) => refGrades.includes(g));
}

function classifyNctbBook(book) {
  const title = bnToEnNumber(String(book?.title || '')).trim().toLowerCase();
  const level = String(book?.level || '').trim().toLowerCase();
  if (!title) return { category: '', paper: null };

  if (/আমার\s*বাংলা\s*বই/.test(title)) {
    return { category: 'bangla', paper: null };
  }
  if (/চারুপাঠ|সপ্তবর্ণা|সাহিত্য[\s-]*কণিকা|বাংলা\s*সাহিত্য|সাহিত্যপাঠ|সহপাঠ/.test(title)) {
    return { category: 'bangla', paper: 1 };
  }
  if (/বাংলা.*ব্যাকরণ.*নির্মিতি/.test(title)) {
    return { category: 'bangla', paper: 2 };
  }

  if (/english\s+for\s+today/.test(title)) {
    return { category: 'english', paper: level === 'ebtedayi' ? null : 1 };
  }
  if (/english\s+grammar/.test(title)) {
    return { category: 'english', paper: 2 };
  }

  if (/আদদুরুসুল\s*আরাবিয়/.test(title)) {
    return { category: 'arabic', paper: null };
  }
  if (/আললুগাতুল\s*আরাবিয়/.test(title)) {
    return { category: 'arabic', paper: 1 };
  }
  if (/কাওয়াইদুল\s*লুগাতিল/.test(title)) {
    return { category: 'arabic', paper: 2 };
  }

  if (/উচ্চতর\s*গণিত/.test(title)) return { category: 'higher_math', paper: null };
  if (/গণিত/.test(title)) return { category: 'math', paper: null };
  if (/কুরআন|কোরআন/.test(title)) return { category: 'quran', paper: null };
  if (/আকাইদ|ফিকহ/.test(title)) return { category: 'fiqh', paper: null };
  if (/হাদিস|হাদীস/.test(title)) return { category: 'hadith', paper: null };
  if (/ইসলামের\s*ইতিহাস/.test(title)) return { category: 'islamic_history', paper: null };
  if (/পদার্থবিজ্ঞান/.test(title)) return { category: 'physics', paper: null };
  if (/রসায়ন|রসায়ন/.test(title)) return { category: 'chemistry', paper: null };
  if (/জীববিজ্ঞান/.test(title)) return { category: 'biology', paper: null };
  if (/গার্হস্থ্য/.test(title)) return { category: 'home_science', paper: null };
  if (/বাংলাদেশ\s*ও\s*বিশ্ব/.test(title)) return { category: 'bgs', paper: null };
  if (/পৌরনীতি/.test(title)) return { category: 'civics', paper: null };
  if (/তথ্য\s*ও\s*যোগাযোগ/.test(title)) return { category: 'ict', paper: null };
  if (/কৃষিশিক্ষা/.test(title)) return { category: 'agriculture', paper: null };
  if (/শারীরিক\s*শিক্ষা/.test(title)) return { category: 'physical_ed', paper: null };
  if (/কর্ম\s*ও\s*জীবনমুখী/.test(title)) return { category: 'life_work', paper: null };
  if (/ক্যারিয়ার\s*শিক্ষা|ক্যারিয়ার\s*শিক্ষা/.test(title)) return { category: 'career', paper: null };
  if (/বিজ্ঞান/.test(title)) return { category: 'science', paper: null };

  return { category: '', paper: null };
}

function classifyAssignedSubjectForNctb(rawSubject) {
  const txt = bnToEnNumber(String(rawSubject || '')).trim().toLowerCase();
  if (!txt) return { categories: [], paper: null };

  let paper = null;
  if (/(?:^|\s|[a-z০-৯0-9-])?(?:১ম|1ম|প্রথম|\b1st\b)/i.test(txt)) {
    paper = 1;
  } else if (/(?:^|\s|[a-z০-৯0-9-])?(?:২য়|২য়|2য়|2য়|দ্বিতীয়|দ্বিতীয়|\b2nd\b)/i.test(txt)) {
    paper = 2;
  }

  const normToken = normalizeSubjectComparable(txt);
  if (normToken === 'all' || normToken === 'সব' || normToken === 'সকল') {
    return { categories: ['*'], paper: null };
  }

  const categories = new Set();
  if (/গার্হস্থ্য|home\s*(?:economics|science)?/.test(txt)) categories.add('home_science');
  if (/তথ্য|যোগাযোগ\s*প্রযুক্তি|আইসিটি|\bict\b|কম্পিউটার|computer/.test(txt)) categories.add('ict');
  if (/বাংলাদেশ(?:\s*ও\s*বিশ্ব)?|বিশ্ব\s*পরিচয়|বিশ্বপরিচয়|\bbgs\b/.test(txt)) categories.add('bgs');
  if (/পৌরনীতি|নাগরিকতা|civics/.test(txt)) categories.add('civics');
  if (/সমাজ|সামাজিক|social/.test(txt)) {
    categories.add('bgs');
    categories.add('civics');
  }
  if (/ইসলামের\s*ইতিহাস|ইতিহাস|history/.test(txt)) categories.add('islamic_history');
  if (/উচ্চতর\s*গণিত|higher\s*math/.test(txt)) {
    categories.add('higher_math');
  } else if (/গণিত|math/.test(txt)) {
    categories.add('math');
  }
  if (/পদার্থ|physics/.test(txt)) categories.add('physics');
  if (/রসায়ন|রসায়ন|chemistry/.test(txt)) categories.add('chemistry');
  if (/জীব\s*বিজ্ঞান|জীববিজ্ঞান|biology/.test(txt)) categories.add('biology');
  if (
    /সাধারণ\s*বিজ্ঞান|science/.test(txt)
    || (/বিজ্ঞান/.test(txt) && !/গার্হস্থ্য|সামাজিক|পদার্থ|জীব/.test(txt))
  ) {
    categories.add('science');
  }
  if (/কৃষি|agri/.test(txt)) categories.add('agriculture');
  if (/শারীরিক|স্বাস্থ্য|খেলাধুলা|physical/.test(txt)) categories.add('physical_ed');
  if (/কর্ম\s*ও\s*জীবন|জীবনমুখী/.test(txt) || txt === 'কর্ম') categories.add('life_work');
  if (/ক্যারিয়ার|ক্যারিয়ার|career/.test(txt)) categories.add('career');
  if (/কুরআন|কোরআন|তাজবিদ|তাজভিদ|quran/.test(txt)) categories.add('quran');
  if (/হাদিস|হাদীস|hadith/.test(txt)) categories.add('hadith');
  if (/আকাইদ|আকায়েদ|ফিকহ|fiqh|aqaid/.test(txt)) categories.add('fiqh');
  if (/ইসলাম\s*শিক্ষা|ইসলাম\s*ও\s*নৈতিক|দ্বীনিয়াত|islamic\s*studies/.test(txt)) {
    categories.add('quran');
    categories.add('fiqh');
    categories.add('hadith');
  }
  if (/আরবি|আরাবি|arabic|কাওয়াইদ|লুগাত/.test(txt)) categories.add('arabic');
  if (/বাংলা(?!দেশ)|bangla|bengali|সাহিত্য|ব্যাকরণ/.test(txt)) categories.add('bangla');
  if (/ইংরেজি|ইংলিশ|english/.test(txt) && !/ভার্সন/.test(txt)) categories.add('english');

  return { categories: Array.from(categories), paper };
}

function doesAssignedSubjectMatchNctbBook(rawSubject, book) {
  const bookInfo = classifyNctbBook(book);
  const subInfo = classifyAssignedSubjectForNctb(rawSubject);
  if (subInfo.categories.includes('*')) return true;

  if (bookInfo.category && subInfo.categories.length > 0) {
    if (!subInfo.categories.includes(bookInfo.category)) return false;
    if (subInfo.paper !== null && bookInfo.paper !== null && subInfo.paper !== bookInfo.paper) {
      return false;
    }
    return true;
  }

  const bookNorm = normalizeSubjectComparable(book?.title || '');
  const subNorm = normalizeSubjectComparable(rawSubject || '');
  return Boolean(bookNorm && subNorm && (bookNorm === subNorm || bookNorm.includes(subNorm)));
}

export function isNctbBookAllowedForTeacher(teacher, account, book) {
  if (!book || !book.id) return false;
  if (hasAllSubjectMarksPrivilege(teacher, account)) return true;

  const rules = getTeacherClassSubjectRules(account);
  if (rules.length > 0) {
    const relevantRules = rules.filter((r) => doesNctbClassMatchRef(r.classId, r.className, book));
    if (relevantRules.length === 0) return false;
    return relevantRules.some((r) =>
      r.subjects.some((sub) => doesAssignedSubjectMatchNctbBook(sub, book))
    );
  }

  const assignedClasses = getTeacherAssignedClasses(account);
  if (assignedClasses.length > 0) {
    const classMatched = assignedClasses.some((c) => doesNctbClassMatchRef(c, c, book));
    if (!classMatched) return false;
  }

  const assignedSubjects = getTeacherAssignedSubjects(teacher, account);
  if (assignedSubjects.length === 0) return false;
  return assignedSubjects.some((sub) => doesAssignedSubjectMatchNctbBook(sub, book));
}

export function filterNctbBooksForTeacher(teacher, account, books) {
  const list = Array.isArray(books) ? books : [];
  return list.filter((book) => isNctbBookAllowedForTeacher(teacher, account, book));
}

export function filterNctbClassesForTeacher(filteredBooks, allClasses) {
  const allowedClassIds = new Set((Array.isArray(filteredBooks) ? filteredBooks : []).map((b) => b.classId));
  return (Array.isArray(allClasses) ? allClasses : []).filter((c) => allowedClassIds.has(c.id));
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
