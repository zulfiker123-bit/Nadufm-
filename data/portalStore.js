import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initialNotices, allTeachersAndStaff, classMap as staticClassMap, bnToEnNumber, convertToBengali } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.join(__dirname, 'portal-store.json');

export function createDefaultAcademicYears() {
  const curEn = new Date().getFullYear();
  const baseKeys = new Set(['2026', '2027']);
  if (curEn >= 2024 && curEn <= 2099) {
    baseKeys.add(String(curEn));
    baseKeys.add(String(curEn + 1));
  }
  const currentKey = curEn >= 2026 && curEn <= 2099 ? String(curEn) : '2026';
  return Array.from(baseKeys)
    .sort((a, b) => Number(b) - Number(a))
    .map((key) => ({
      key,
      label: convertToBengali(key),
      active: true,
      isCurrent: key === currentKey,
    }));
}

export function normalizeCurriculumYear(raw) {
  const rawStr = typeof raw === 'object' && raw !== null
    ? (raw.key || raw.label || raw.year || '')
    : (raw ?? '');
  const digitsMatch = bnToEnNumber(String(rawStr).trim()).match(/(?:19|20)\d{2}/);
  if (!digitsMatch) return null;
  const key = digitsMatch[0];
  const num = Number.parseInt(key, 10);
  if (Number.isNaN(num) || num < 1990 || num > 2099) return null;
  return {
    key,
    label: convertToBengali(key),
    active: typeof raw === 'object' && raw !== null ? raw.active !== false : true,
    isCurrent: typeof raw === 'object' && raw !== null ? Boolean(raw.isCurrent) : false,
  };
}

export function getActiveAcademicYears(portal) {
  const list = Array.isArray(portal?.academicYears) && portal.academicYears.length > 0
    ? portal.academicYears
    : createDefaultAcademicYears();
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const norm = normalizeCurriculumYear(item);
    if (!norm || norm.active === false || seen.has(norm.key)) continue;
    seen.add(norm.key);
    out.push(norm);
  }
  if (out.length === 0) return createDefaultAcademicYears();
  return out.sort((a, b) => Number(b.key) - Number(a.key));
}

export function getCurrentAcademicYear(portal) {
  const active = getActiveAcademicYears(portal);
  return active.find((y) => y.isCurrent) || active.find((y) => y.key === '2026') || active[0];
}

export function ensureAcademicYearInPortal(portal, rawYear) {
  if (!portal || typeof portal !== 'object') return false;
  const norm = normalizeCurriculumYear(rawYear);
  if (!norm) return false;
  const list = Array.isArray(portal.academicYears) && portal.academicYears.length > 0
    ? portal.academicYears.map((y) => normalizeCurriculumYear(y)).filter(Boolean)
    : createDefaultAcademicYears();
  const existingIdx = list.findIndex((y) => y.key === norm.key);
  if (existingIdx !== -1) {
    if (list[existingIdx].active === false) {
      list[existingIdx] = { ...list[existingIdx], active: true };
      portal.academicYears = list.sort((a, b) => Number(b.key) - Number(a.key));
      return true;
    }
    portal.academicYears = list.sort((a, b) => Number(b.key) - Number(a.key));
    return false;
  }
  list.push({ key: norm.key, label: norm.label, active: true, isCurrent: false });
  portal.academicYears = list.sort((a, b) => Number(b.key) - Number(a.key));
  return true;
}

export function createDefaultAcademicClasses() {
  return Object.entries(staticClassMap).map(([id, info], idx) => ({
    id: String(id),
    name: String(info?.name || id),
    gid: String(info?.gid || ''),
    active: true,
    order: idx + 1,
  }));
}

export function createDefaultAcademicSubjects() {
  const defaults = [
    { id: 'sub_1', name: 'কুরআন মাজিদ ও তাজবিদ', code: '101', fullMarks: 100, passMarks: 33, isOptional: false, order: 1 },
    { id: 'sub_2', name: 'হাদিস শরিফ', code: '102', fullMarks: 100, passMarks: 33, isOptional: false, order: 2 },
    { id: 'sub_3', name: 'আকাইদ ও ফিকহ', code: '103', fullMarks: 100, passMarks: 33, isOptional: false, order: 3 },
    { id: 'sub_4', name: 'আরবি ১ম পত্র', code: '104', fullMarks: 100, passMarks: 33, isOptional: false, order: 4 },
    { id: 'sub_5', name: 'আরবি ২য় পত্র', code: '105', fullMarks: 100, passMarks: 33, isOptional: false, order: 5 },
    { id: 'sub_6', name: 'বাংলা ১ম পত্র', code: '106', fullMarks: 100, passMarks: 33, isOptional: false, order: 6 },
    { id: 'sub_7', name: 'বাংলা ২য় পত্র', code: '107', fullMarks: 100, passMarks: 33, isOptional: false, order: 7 },
    { id: 'sub_8', name: 'বাংলা', code: '108', fullMarks: 100, passMarks: 33, isOptional: false, order: 8 },
    { id: 'sub_9', name: 'ইংরেজি ১ম পত্র', code: '109', fullMarks: 100, passMarks: 33, isOptional: false, order: 9 },
    { id: 'sub_10', name: 'ইংরেজি ২য় পত্র', code: '110', fullMarks: 100, passMarks: 33, isOptional: false, order: 10 },
    { id: 'sub_11', name: 'ইংরেজি', code: '111', fullMarks: 100, passMarks: 33, isOptional: false, order: 11 },
    { id: 'sub_12', name: 'গণিত', code: '112', fullMarks: 100, passMarks: 33, isOptional: false, order: 12 },
    { id: 'sub_13', name: 'সাধারণ বিজ্ঞান', code: '113', fullMarks: 100, passMarks: 33, isOptional: false, order: 13 },
    { id: 'sub_14', name: 'ইসলামের ইতিহাস', code: '114', fullMarks: 100, passMarks: 33, isOptional: false, order: 14 },
    { id: 'sub_15', name: 'বাংলাদেশ ও বিশ্বপরিচয়', code: '115', fullMarks: 100, passMarks: 33, isOptional: false, order: 15 },
    { id: 'sub_16', name: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '116', fullMarks: 50, passMarks: 17, isOptional: false, order: 16 },
    { id: 'sub_17', name: 'কৃষিশিক্ষা', code: '117', fullMarks: 100, passMarks: 33, isOptional: true, order: 17 },
    { id: 'sub_18', name: 'গার্হস্থ্য অর্থনীতি', code: '118', fullMarks: 100, passMarks: 33, isOptional: true, order: 18 },
    { id: 'sub_19', name: 'পদার্থবিজ্ঞান', code: '119', fullMarks: 100, passMarks: 33, isOptional: false, order: 19 },
    { id: 'sub_20', name: 'রসায়ন', code: '120', fullMarks: 100, passMarks: 33, isOptional: false, order: 20 },
    { id: 'sub_21', name: 'জীববিজ্ঞান', code: '121', fullMarks: 100, passMarks: 33, isOptional: false, order: 21 },
    { id: 'sub_22', name: 'উচ্চতর গণিত', code: '122', fullMarks: 100, passMarks: 33, isOptional: true, order: 22 },
  ];
  return defaults.map((s) => ({
    ...s,
    classIds: [],
    classFullMarks: {},
    active: true,
  }));
}

export function normalizeCurriculumClass(raw, idx = 0) {
  const id = String(raw?.id ?? `cls_${idx + 1}`).trim();
  const name = String(raw?.name ?? id).trim();
  const order = Number(raw?.order);
  return {
    id,
    name,
    gid: String(raw?.gid ?? '').trim(),
    active: raw?.active !== false,
    order: Number.isFinite(order) && order > 0 ? order : idx + 1,
  };
}

export function normalizeCurriculumSubject(raw, idx = 0) {
  const fullMarksNum = Number(raw?.fullMarks);
  const fullMarks = Number.isFinite(fullMarksNum) && fullMarksNum >= 5 && fullMarksNum <= 500 ? fullMarksNum : 100;
  const passNum = Number(raw?.passMarks);
  const passMarks = Number.isFinite(passNum) && passNum >= 1 && passNum <= fullMarks
    ? passNum
    : Math.ceil((fullMarks * 33) / 100);
  const orderNum = Number(raw?.order);
  const rawClassIds = Array.isArray(raw?.classIds) ? raw.classIds.map((x) => String(x).trim()).filter(Boolean) : [];
  const rawCfm = raw?.classFullMarks && typeof raw.classFullMarks === 'object' ? raw.classFullMarks : {};
  const classFullMarks = {};
  for (const [k, v] of Object.entries(rawCfm)) {
    const val = Number(v);
    if (String(k).trim() && Number.isFinite(val) && val >= 5 && val <= 500) {
      classFullMarks[String(k).trim()] = val;
    }
  }
  return {
    id: String(raw?.id ?? `sub_${idx + 1}`).trim(),
    name: String(raw?.name ?? '').trim(),
    code: String(raw?.code ?? '').trim(),
    fullMarks,
    passMarks,
    isOptional: Boolean(raw?.isOptional),
    classIds: Array.from(new Set(rawClassIds)),
    classFullMarks,
    active: raw?.active !== false,
    order: Number.isFinite(orderNum) && orderNum > 0 ? orderNum : idx + 1,
  };
}

export function getActiveAcademicClasses(portal) {
  const list = Array.isArray(portal?.academicClasses) ? portal.academicClasses : createDefaultAcademicClasses();
  return list
    .map((c, idx) => normalizeCurriculumClass(c, idx))
    .filter((c) => c.active !== false && c.id && c.name)
    .sort((a, b) => a.order - b.order);
}

export function getActiveAcademicSubjects(portal) {
  const list = Array.isArray(portal?.academicSubjects) ? portal.academicSubjects : createDefaultAcademicSubjects();
  return list
    .map((s, idx) => normalizeCurriculumSubject(s, idx))
    .filter((s) => s.active !== false && s.name)
    .sort((a, b) => a.order - b.order);
}

export function buildDynamicClassMap(portal) {
  const map = {};
  for (const cls of getActiveAcademicClasses(portal)) {
    map[cls.id] = {
      name: cls.name,
      gid: cls.gid || '',
      order: cls.order,
    };
  }
  return map;
}

function resolveSubjectPassMarksForFullMarks(sub, resolvedFm) {
  const baseFm = Number(sub.fullMarks) > 0 ? Number(sub.fullMarks) : 100;
  const basePm = Number(sub.passMarks) > 0 ? Number(sub.passMarks) : Math.ceil((baseFm * 33) / 100);
  if (resolvedFm === baseFm) {
    return Math.min(resolvedFm, basePm);
  }
  const defaultBasePm = Math.ceil((baseFm * 33) / 100);
  if (basePm === defaultBasePm) {
    return Math.ceil((resolvedFm * 33) / 100);
  }
  return Math.min(resolvedFm, Math.max(1, Math.round((basePm / baseFm) * resolvedFm)));
}

export function getAcademicSubjectsForClass(portal, classId = '', { activeOnly = true } = {}) {
  const cid = String(classId || '').trim();
  const baseList = activeOnly
    ? getActiveAcademicSubjects(portal)
    : (Array.isArray(portal?.academicSubjects) ? portal.academicSubjects : createDefaultAcademicSubjects())
        .map((s, idx) => normalizeCurriculumSubject(s, idx))
        .filter((s) => s.name)
        .sort((a, b) => a.order - b.order);

  return baseList
    .filter((sub) => {
      if (!cid) return true;
      const cids = Array.isArray(sub.classIds) ? sub.classIds.map(String) : [];
      return cids.length === 0 || cids.includes(cid);
    })
    .map((sub) => {
      const overrideFm = cid && sub.classFullMarks && Number(sub.classFullMarks[cid]) >= 5
        ? Number(sub.classFullMarks[cid])
        : 0;
      const resolvedFullMarks = overrideFm || sub.fullMarks || 100;
      const resolvedPassMarks = resolveSubjectPassMarksForFullMarks(sub, resolvedFullMarks);
      return {
        ...sub,
        baseFullMarks: sub.fullMarks,
        fullMarks: resolvedFullMarks,
        resolvedFullMarks,
        resolvedPassMarks,
        passMarks: resolvedPassMarks,
      };
    });
}

function normalizeSubjectComparableText(raw) {
  return bnToEnNumber(String(raw || ''))
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\+/g, ' ')
    .replace(/[য়য়]/g, 'য়')
    .replace(/ী/g, 'ি')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function resolveCurriculumSubjectMatch(portal, classId = '', subjectLabel = '') {
  if (!portal) return null;
  const cleanTarget = normalizeSubjectComparableText(subjectLabel);
  if (!cleanTarget) return null;

  const classSubs = getAcademicSubjectsForClass(portal, classId, { activeOnly: true });
  for (const sub of classSubs) {
    if (normalizeSubjectComparableText(sub.name) === cleanTarget) {
      return sub;
    }
  }
  const allActive = getAcademicSubjectsForClass(portal, '', { activeOnly: true });
  for (const sub of allActive) {
    if (normalizeSubjectComparableText(sub.name) === cleanTarget) {
      return sub;
    }
  }
  return null;
}

export const CLUB_CATEGORIES = [
  'স্বাস্থ্য ও স্কাউট সংগঠন',
  'সাহিত্য, ডিবেট ও বিজ্ঞান ক্লাব',
  'ইসলামিক সাংস্কৃতিক ও ক্বিরাত সংগঠন',
  'ক্রীড়া ও শারীরিক শিক্ষা ক্লাব',
];

export const CLUB_LEVELS = [
  'মাধ্যমিক ও উচ্চ মাধ্যমিক',
  'মাধ্যমিক',
  'উচ্চ মাধ্যমিক',
];

export function createDefaultCoCurricularClubs() {
  return [
    {
      id: 'club_khude_doctor',
      name: 'ক্ষুদে ডাক্তার দল',
      category: 'স্বাস্থ্য ও স্কাউট সংগঠন',
      level: 'মাধ্যমিক',
      govtDirective: 'স্বাস্থ্য অধিদপ্তর ও মাউশি নির্দেশিত',
      advisorTeacher: 'সহকারী শিক্ষক (বিজ্ঞান ও স্বাস্থ্য)',
      studentLeader: 'শ্রেণি প্রতিনিধি দলনেতা',
      schedule: 'প্রতি সপ্তাহে স্বাস্থ্য পর্যবেক্ষণ · বৃহস্পতিবার',
      memberCount: 24,
      highlights: 'প্রাথমিক স্বাস্থ্য পরীক্ষা, ওজন ও উচ্চতা পরিমাপ, কৃমিনাশক ও ভিটামিন-এ সহায়তা, ফার্স্ট এইড ও পরিচ্ছন্নতা',
      activities: 'সরকার নির্দেশিত ক্ষুদে ডাক্তার কার্যক্রমের আওতায় শিক্ষার্থীদের নিয়মিত স্বাস্থ্য সচেতনতা, প্রাথমিক চিকিৎসা বক্স পরিচালনা, নিরাপদ পানি ও স্যানিটেশন পর্যবেক্ষণ।',
      icon: 'first-aid',
      tone: 'ic-rose',
      active: true,
      order: 1,
    },
    {
      id: 'club_bd_scouts',
      name: 'বাংলাদেশ স্কাউটস (বয়েজ ও রোভার স্কাউট)',
      category: 'স্বাস্থ্য ও স্কাউট সংগঠন',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'বাংলাদেশ স্কাউটস ও শিক্ষা বোর্ড নির্দেশিত',
      advisorTeacher: 'স্কাউট ইউনিট লিডার / রোভার লিডার',
      studentLeader: 'সিনিয়র পেট্রোল ও রোভার মেট',
      schedule: 'প্রতি বৃহস্পতিবার · দুপুর ১:৩০টা',
      memberCount: 36,
      highlights: 'বয়েজ স্কাউট, রোভার স্কাউট, শৃঙ্খলা ও প্যারেড, ক্যাম্পিং, সমাজসেবা, দুর্যোগ মোকাবেলা',
      activities: 'মাধ্যমিক পর্যায়ে বয়েজ স্কাউট ও উচ্চ মাধ্যমিক পর্যায়ে রোভার স্কাউটিংয়ের মাধ্যমে নৈতিক চরিত্র গঠন, শৃঙ্খলা, ক্যাম্পিং, প্রাথমিক উদ্ধার ও জাতীয় দিবস পরিচালনা।',
      icon: 'scout',
      tone: 'ic-green',
      active: true,
      order: 2,
    },
    {
      id: 'club_girls_guide',
      name: 'গার্লস গাইড ও রেঞ্জার দল',
      category: 'স্বাস্থ্য ও স্কাউট সংগঠন',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'বাংলাদেশ গার্ল গাইডস অ্যাসোসিয়েশন',
      advisorTeacher: 'মহিলা গাইডার ও সহকারী শিক্ষিকা',
      studentLeader: 'গাইড ও রেঞ্জার দলনেত্রী',
      schedule: 'প্রতি বৃহস্পতিবার · দুপুর ১:৩০টা',
      memberCount: 28,
      highlights: 'গার্লস গাইড, রেঞ্জার, আত্মরক্ষা ও নেতৃত্ব, হাতের কাজ, স্বাস্থ্য ও পুষ্টি সচেতনতা',
      activities: 'ছাত্রীদের আত্মবিশ্বাস, শৃঙ্খলা, সামাজিক সচেতনতা ও সেবাধর্মী কার্যক্রমে অংশগ্রহণের জন্য গাইড ও রেঞ্জার ইউনিটের নিয়মিত প্রশিক্ষণ ও ক্যাম্প।',
      icon: 'special-care',
      tone: 'ic-teal',
      active: true,
      order: 3,
    },
    {
      id: 'club_green_env',
      name: 'পরিবেশ ও বৃক্ষরোপণ ক্লাব',
      category: 'স্বাস্থ্য ও স্কাউট সংগঠন',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'শিক্ষা মন্ত্রণালয় পরিচ্ছন্ন ক্যাম্পাস নির্দেশনা',
      advisorTeacher: 'সহকারী শিক্ষক (কৃষি ও পরিবেশ)',
      studentLeader: 'ক্যাম্পাস সবুজায়ন টিম',
      schedule: 'মাসিক পরিচ্ছন্নতা ও বৃক্ষরোপণ অভিযান',
      memberCount: 22,
      highlights: 'বৃক্ষরোপণ, প্লাস্টিকমুক্ত ক্যাম্পাস, বাগান পরিচর্যা, জলবায়ু ও পানি সংরক্ষণ সচেতনতা',
      activities: 'প্রতিষ্ঠানের আঙিনায় ওষুধি ও ফলদ বৃক্ষরোপণ, বাগান সংরক্ষণ এবং নিয়মিত পরিষ্কার-পরিচ্ছন্নতা কর্মসূচি পরিচালনা।',
      icon: 'clubs-hub',
      tone: 'ic-green',
      active: true,
      order: 4,
    },
    {
      id: 'club_debate',
      name: 'ডিবেট ও বক্তৃতা ক্লাব (বিতর্ক সংসদ)',
      category: 'সাহিত্য, ডিবেট ও বিজ্ঞান ক্লাব',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'জাতীয় শিক্ষা সপ্তাহ ও বিতর্ক নির্দেশিকা',
      advisorTeacher: 'প্রভাষক / সহকারী শিক্ষক (বাংলা ও ইংরেজি)',
      studentLeader: 'স্পিকার ও বিতর্ক সম্পাদক',
      schedule: 'প্রতি বুধবার · টিফিন ও সহশিক্ষা পিরিয়ড',
      memberCount: 30,
      highlights: 'সংসদীয় বিতর্ক, উপস্থিত বক্তৃতা, বাংলা ও ইংরেজি ডিবেট, নির্ধারিত বক্তৃতা',
      activities: 'যুক্তিবাদী মানসিকতা ও বাগ্মিতা বিকাশে বাংলা ও ইংরেজি সংসদীয় বিতর্ক, আন্তঃশ্রেণি বিতর্ক প্রতিযোগিতা ও জাতীয় শিক্ষা সপ্তাহের বক্তৃতা অনুশীলন।',
      icon: 'debate',
      tone: 'ic-indigo',
      active: true,
      order: 5,
    },
    {
      id: 'club_science_ict',
      name: 'বিজ্ঞান, গণিত ও আইসিটি ক্লাব',
      category: 'সাহিত্য, ডিবেট ও বিজ্ঞান ক্লাব',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'জাতীয় বিজ্ঞান ও প্রযুক্তি মেলা নির্দেশিকা',
      advisorTeacher: 'প্রভাষক (পদার্থ / তথ্য ও যোগাযোগ প্রযুক্তি)',
      studentLeader: 'বিজ্ঞান প্রজেক্ট সমন্বয়ক',
      schedule: 'প্রতি মঙ্গলবার · বিজ্ঞান ল্যাব ও আইসিটি কক্ষ',
      memberCount: 26,
      highlights: 'বিজ্ঞান প্রজেক্ট, গণিত অলিম্পিয়াড, ডিজিটাল ও আইসিটি দক্ষতা, দেয়ালিকা প্রকাশ',
      activities: 'উপজেলা ও জেলা পর্যায়ের বিজ্ঞান মেলায় উদ্ভাবনী প্রজেক্ট উপস্থাপন, গণিত অলিম্পিয়াড ও কম্পিউটার ল্যাবভিত্তিক ব্যবহারিক অনুশীলন।',
      icon: 'atom',
      tone: 'ic-blue',
      active: true,
      order: 6,
    },
    {
      id: 'club_quran_qirat',
      name: 'কুরআন তেলাওয়াত ও ক্বিরাত সংসদ',
      category: 'ইসলামিক সাংস্কৃতিক ও ক্বিরাত সংগঠন',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড ও জাতীয় শিক্ষা সপ্তাহ',
      advisorTeacher: 'সিনিয়র কারী ও আরবি প্রভাষক',
      studentLeader: 'প্রধান ক্বিরাত সম্পাদক',
      schedule: 'প্রতি সোমবার ও বৃহস্পতিবার · জোহর পর',
      memberCount: 40,
      highlights: 'কুরআন তেলাওয়াত, তাজবিদ ও মাখরাজ, হিফজুল কুরআন, শুদ্ধ আযান প্রশিক্ষণ',
      activities: 'সহীহ তাজবিদসহ কুরআন তেলাওয়াত, ক্বিরাত, আযান এবং উপজেলা ও বিভাগীয় জাতীয় শিক্ষা সপ্তাহ প্রতিযোগিতার নিবিড় প্রস্তুতি।',
      icon: 'quran-culture',
      tone: 'ic-green',
      active: true,
      order: 7,
    },
    {
      id: 'club_hamd_naat',
      name: 'হামদ, নাত ও ইসলামী সংগীত ক্লাব',
      category: 'ইসলামিক সাংস্কৃতিক ও ক্বিরাত সংগঠন',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'জাতীয় শিক্ষা সপ্তাহ ও সাংস্কৃতিক কার্যক্রম',
      advisorTeacher: 'সাংস্কৃতিক ও ইসলামিক স্টাডিজ শিক্ষক',
      studentLeader: 'সাংস্কৃতিক সম্পাদক',
      schedule: 'প্রতি বুধবার · সহশিক্ষা ও সাংস্কৃতিক আসর',
      memberCount: 32,
      highlights: 'হামদ-ই-বারি তাআলা, নাতে রাসূল (সা.), গজল ও ইসলামী সংগীত, কবিতা আবৃত্তি',
      activities: 'সাপ্তাহিক সাংস্কৃতিক আসরে হামদ, নাত, ইসলামী গজল ও আবৃত্তি অনুশীলন এবং জাতীয় ও ধর্মীয় দিবস উপলক্ষে বিশেষ পরিবেশনা।',
      icon: 'mosque',
      tone: 'ic-amber',
      active: true,
      order: 8,
    },
    {
      id: 'club_football_cricket',
      name: 'ফুটবল ও ক্রিকেট একাডেমি দল',
      category: 'ক্রীড়া ও শারীরিক শিক্ষা ক্লাব',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'জাতীয় স্কুল, মাদ্রাসা ও কারিগরি ক্রীড়া সমিতি',
      advisorTeacher: 'শারীরিক শিক্ষা শিক্ষক',
      studentLeader: 'ফুটবল ও ক্রিকেট অধিনায়ক',
      schedule: 'প্রতি রবি ও মঙ্গলবার · বিকেল ৪:০০টা (মাদ্রাসা মাঠ)',
      memberCount: 38,
      highlights: 'ফুটবল, ক্রিকেট, আন্তঃশ্রেণি টুর্নামেন্ট, শারীরিক ফিটনেস ও টিমওয়ার্ক',
      activities: 'গ্রীষ্মকালীন ফুটবল ও শীতকালীন ক্রিকেট প্রতিযোগিতার জন্য নিয়মিত অনুশীলন, ম্যাচ আয়োজন ও শৃঙ্খলাবদ্ধ দলীয় ক্রীড়া চর্চা।',
      icon: 'sports',
      tone: 'ic-blue',
      active: true,
      order: 9,
    },
    {
      id: 'club_athletics_run',
      name: 'দৌড় ও অ্যাথলেটিক্স দল',
      category: 'ক্রীড়া ও শারীরিক শিক্ষা ক্লাব',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'জাতীয় শীতকালীন ও গ্রীষ্মকালীন ক্রীড়া',
      advisorTeacher: 'শারীরিক শিক্ষা শিক্ষক',
      studentLeader: 'অ্যাথলেটিক্স দলনেতা',
      schedule: 'প্রতি সোম ও বৃহস্পতিবার · বিকেল ৪:০০টা',
      memberCount: 25,
      highlights: '১০০ মি. ও ২০০ মি. দৌড়, ৪০০ মি. ও রিলে দৌড়, দীর্ঘ লম্ফ, উচ্চ লম্ফ, গোলক নিক্ষেপ',
      activities: 'বার্ষিক ক্রীড়া প্রতিযোগিতা এবং উপজেলা-জেলা পর্যায়ের অ্যাথলেটিক্স ইভেন্টের জন্য স্প্রিন্ট দৌড়, রিলে ও ফিল্ড ইভেন্টের অনুশীলন।',
      icon: 'trophy',
      tone: 'ic-amber',
      active: true,
      order: 10,
    },
    {
      id: 'club_swimming',
      name: 'সাঁতার ও জলক্রীড়া দল',
      category: 'ক্রীড়া ও শারীরিক শিক্ষা ক্লাব',
      level: 'মাধ্যমিক ও উচ্চ মাধ্যমিক',
      govtDirective: 'জাতীয় গ্রীষ্মকালীন ক্রীড়া ও জীবনরক্ষাকারী সাঁতার কর্মসূচি',
      advisorTeacher: 'শারীরিক শিক্ষা ও ক্রীড়া শিক্ষক',
      studentLeader: 'সাঁতার দলনেতা',
      schedule: 'সাপ্তাহিক তত্ত্বাবধানে সাঁতার অনুশীলন সেশন',
      memberCount: 18,
      highlights: 'ফ্রি-স্টাইল সাঁতার, ব্যাকস্ট্রোক, দূরপাল্লার সাঁতার, পানিতে নিরাপত্তা ও জীবনরক্ষা কৌশল',
      activities: 'জাতীয় গ্রীষ্মকালীন ক্রীড়া আসরের সাঁতার ইভেন্ট প্রস্তুতি এবং শিক্ষার্থীদের জীবনরক্ষাকারী নিরাপদ সাঁতার কৌশল প্রশিক্ষণ।',
      icon: 'swimming',
      tone: 'ic-teal',
      active: true,
      order: 11,
    },
  ];
}

export function inferClubVisuals(name = '', category = '') {
  const txt = `${name} ${category}`.toLowerCase();
  if (/ডাক্তার|স্বাস্থ্য|চিকিৎসা|ফার্স্ট/.test(txt)) return { icon: 'first-aid', tone: 'ic-rose' };
  if (/গার্লস|গাইড|রেঞ্জার/.test(txt)) return { icon: 'special-care', tone: 'ic-teal' };
  if (/স্কাউট|রোভার|ক্যাম্প/.test(txt)) return { icon: 'scout', tone: 'ic-green' };
  if (/পরিবেশ|বৃক্ষ|বাগান/.test(txt)) return { icon: 'clubs-hub', tone: 'ic-green' };
  if (/ডিবেট|বিতর্ক|বক্তৃতা/.test(txt)) return { icon: 'debate', tone: 'ic-indigo' };
  if (/বিজ্ঞান|গণিত|আইসিটি|কম্পিউটার|প্রযুক্তি/.test(txt)) return { icon: 'atom', tone: 'ic-blue' };
  if (/কুরআন|ক্বিরাত|হিফজ|আযান/.test(txt)) return { icon: 'quran-culture', tone: 'ic-green' };
  if (/হামদ|নাত|গজল|সংগীত|সাংস্কৃতিক/.test(txt)) return { icon: 'mosque', tone: 'ic-amber' };
  if (/সাঁতার|জলক্রীড়া|পানি/.test(txt)) return { icon: 'swimming', tone: 'ic-teal' };
  if (/দৌড়|অ্যাথলেটিক্স|লম্ফ/.test(txt)) return { icon: 'trophy', tone: 'ic-amber' };
  if (/ফুটবল|ক্রিকেট|ক্রীড়া|খেলা/.test(txt)) return { icon: 'sports', tone: 'ic-blue' };
  if (category === 'স্বাস্থ্য ও স্কাউট সংগঠন') return { icon: 'scout', tone: 'ic-green' };
  if (category === 'সাহিত্য, ডিবেট ও বিজ্ঞান ক্লাব') return { icon: 'debate', tone: 'ic-indigo' };
  if (category === 'ইসলামিক সাংস্কৃতিক ও ক্বিরাত সংগঠন') return { icon: 'quran-culture', tone: 'ic-green' };
  if (category === 'ক্রীড়া ও শারীরিক শিক্ষা ক্লাব') return { icon: 'sports', tone: 'ic-blue' };
  return { icon: 'clubs-hub', tone: 'ic-teal' };
}

export function normalizeClubMember(raw, idx = 0) {
  const name = String(raw?.name ?? '').trim().slice(0, 100);
  const className = String(raw?.className ?? '').trim().slice(0, 60);
  const roll = String(raw?.roll ?? '').trim().slice(0, 40);
  const role = String(raw?.role ?? 'সদস্য').trim().slice(0, 60) || 'সদস্য';
  const mobile = String(raw?.mobile ?? '').trim().slice(0, 30);
  const joinedAt = String(raw?.joinedAt ?? '').trim().slice(0, 40) || new Date().toISOString();
  const id = String(raw?.id ?? `cm_${Date.now()}_${idx + 1}`).trim().slice(0, 60);
  return { id, name, className, roll, role, mobile, joinedAt };
}

export function normalizeCoCurricularClub(raw, idx = 0) {
  const allowedCategories = new Set(CLUB_CATEGORIES);
  const allowedLevels = new Set(CLUB_LEVELS);
  const allowedIcons = new Set([
    'first-aid', 'scout', 'special-care', 'clubs-hub', 'debate', 'atom',
    'quran-culture', 'mosque', 'sports', 'trophy', 'swimming', 'book-open',
    'users', 'award', 'grad-cap', 'globe',
  ]);
  const allowedTones = new Set(['ic-green', 'ic-blue', 'ic-amber', 'ic-teal', 'ic-indigo', 'ic-rose', 'ic-slate']);

  const name = String(raw?.name ?? '').trim().slice(0, 120);
  const category = allowedCategories.has(String(raw?.category || '').trim())
    ? String(raw.category).trim()
    : CLUB_CATEGORIES[0];
  const level = allowedLevels.has(String(raw?.level || '').trim())
    ? String(raw.level).trim()
    : CLUB_LEVELS[0];

  const inferred = inferClubVisuals(name, category);
  const icon = allowedIcons.has(String(raw?.icon || '').trim())
    ? String(raw.icon).trim()
    : inferred.icon;
  const tone = allowedTones.has(String(raw?.tone || '').trim())
    ? String(raw.tone).trim()
    : inferred.tone;

  const members = Array.isArray(raw?.members)
    ? raw.members.map((m, mIdx) => normalizeClubMember(m, mIdx)).filter((m) => m.name)
    : [];

  const rawMemberNum = Number(raw?.memberCount);
  const memberCount = members.length > 0
    ? members.length
    : (Number.isFinite(rawMemberNum) && rawMemberNum >= 0 && rawMemberNum <= 5000 ? Math.round(rawMemberNum) : 0);

  const orderNum = Number(raw?.order);

  return {
    id: String(raw?.id ?? `club_${idx + 1}`).trim(),
    name,
    category,
    level,
    govtDirective: String(raw?.govtDirective ?? '').trim().slice(0, 140),
    advisorTeacher: String(raw?.advisorTeacher ?? '').trim().slice(0, 120),
    studentLeader: String(raw?.studentLeader ?? '').trim().slice(0, 120),
    schedule: String(raw?.schedule ?? '').trim().slice(0, 140),
    memberCount,
    members,
    highlights: String(raw?.highlights ?? '').trim().slice(0, 260),
    activities: String(raw?.activities ?? '').trim().slice(0, 800),
    icon,
    tone,
    active: raw?.active !== false,
    order: Number.isFinite(orderNum) && orderNum > 0 ? Math.round(orderNum) : idx + 1,
  };
}

export function getActiveCoCurricularClubs(portal) {
  const list = Array.isArray(portal?.coCurricularClubs)
    ? portal.coCurricularClubs
    : createDefaultCoCurricularClubs();
  return list
    .map((item, idx) => normalizeCoCurricularClub(item, idx))
    .filter((item) => item.active !== false && item.name)
    .sort((a, b) => a.order - b.order)
    .map((item) => ({
      ...item,
      members: (item.members || []).map((m) => ({
        name: m.name,
        className: m.className,
        roll: m.roll,
        role: m.role,
      })),
    }));
}

export const HIGHLIGHT_TYPES = [
  {
    key: 'event',
    label: 'বিভিন্ন ইভেন্ট সমূহ',
    shortLabel: 'ইভেন্ট',
    subtitle: 'বার্ষিক ক্রীড়া, সাংস্কৃতিক, শিক্ষা সপ্তাহ ও দোয়া মাহফিল',
    icon: 'calendar',
    tone: 'ic-blue',
  },
  {
    key: 'retired_teacher',
    label: 'বিদায়ী শিক্ষকবৃন্দ',
    shortLabel: 'বিদায়ী শিক্ষক',
    subtitle: 'প্রতিষ্ঠানের শ্রদ্ধেয় অবসরপ্রাপ্ত অধ্যক্ষ ও শিক্ষকমণ্ডলী',
    icon: 'tie-user',
    tone: 'ic-teal',
  },
  {
    key: 'merit_student',
    label: 'কৃতি শিক্ষার্থী',
    shortLabel: 'কৃতি শিক্ষার্থী',
    subtitle: 'বোর্ড ও বিশ্ববিদ্যালয়ে অসাধারণ সাফল্য অর্জনকারী শিক্ষার্থী',
    icon: 'grad-cap',
    tone: 'ic-green',
  },
  {
    key: 'award',
    label: 'পুরস্কার ও সম্মাননা',
    shortLabel: 'পুরস্কার ও সম্মাননা',
    subtitle: 'জাতীয়, বিভাগীয় ও জেলা পর্যায়ে প্রতিষ্ঠানের স্বীকৃতি ও ট্রফি',
    icon: 'trophy',
    tone: 'ic-amber',
  },
];

const HIGHLIGHT_TYPE_MAP = new Map(HIGHLIGHT_TYPES.map((t) => [t.key, t]));

export function inferHighlightVisuals(type) {
  const meta = HIGHLIGHT_TYPE_MAP.get(String(type || '').trim()) || HIGHLIGHT_TYPES[0];
  return { icon: meta.icon, tone: meta.tone, typeLabel: meta.label };
}

export function sanitizeHighlightImage(rawUrl) {
  const val = String(rawUrl ?? '').trim();
  if (!val) return '';
  if (val.startsWith('/') && !val.startsWith('//')) return val.slice(0, 400);
  if (/^https?:\/\//i.test(val)) return val.slice(0, 400);
  return '';
}

export function createDefaultInstitutionHighlights() {
  return [
    {
      id: 'hl_event_1',
      type: 'event',
      title: 'বার্ষিক ক্রীড়া, সাংস্কৃতিক ও হামদ-নাত প্রতিযোগিতা',
      subtitle: 'নলতা মাদ্রাসা কেন্দ্রীয় মাঠ',
      periodOrYear: 'মার্চ ২০২৬',
      badgeLine: 'ক্বিরাত, দৌড়, ফুটবল, ক্রিকেট ও পুরস্কার বিতরণ',
      description: 'ইবতেদায়ী থেকে ফাজিল পর্যায়ের শিক্ষার্থীদের অংশগ্রহণে দিনব্যাপী বার্ষিক ক্রীড়া, হামদ-নাত, কুরআন তেলাওয়াত ও সাংস্কৃতিক প্রতিযোগিতা এবং বিজয়ীদের মাঝে পুরস্কার বিতরণ।',
      imageUrl: '/g1.jpg',
      active: true,
    },
    {
      id: 'hl_event_2',
      type: 'event',
      title: 'দাখিল ও আলিম পরীক্ষার্থীদের বিদায় ও দোয়া মাহফিল',
      subtitle: 'মাদ্রাসা কেন্দ্রীয় অডিটোরিয়াম',
      periodOrYear: 'ফেব্রুয়ারি ২০২৬',
      badgeLine: 'অধ্যক্ষ ও শিক্ষকমণ্ডলীর দিকনির্দেশনা ও বিশেষ মোনাজাত',
      description: 'পাবলিক পরীক্ষায় অংশগ্রহণকারী দাখিল ও আলিম পরীক্ষার্থীদের সফলতা কামনায় পবিত্র কুরআন খতম, মিলাদ-মাহফিল, নসিহত ও বিশেষ দোয়া অনুষ্ঠান।',
      imageUrl: '/header.jpg',
      active: true,
    },
    {
      id: 'hl_event_3',
      type: 'event',
      title: 'জাতীয় শিক্ষা সপ্তাহ ও বিজ্ঞান-প্রযুক্তি মেলা',
      subtitle: 'কালিগঞ্জ উপজেলা পরিষদ ও মাদ্রাসা প্রাঙ্গণ',
      periodOrYear: 'জানুয়ারি ২০২৬',
      badgeLine: 'বিজ্ঞান প্রকল্প প্রদর্শনী, বিতর্ক ও উপস্থিত বক্তৃতা',
      description: 'উপজেলা মাধ্যমিক শিক্ষা অফিসের তত্ত্বাবধানে আয়োজিত জাতীয় শিক্ষা সপ্তাহ এবং বিজ্ঞান ও প্রযুক্তি মেলায় মাদ্রাসার শিক্ষার্থীদের উদ্ভাবনী প্রজেক্ট ও সাংস্কৃতিক অংশগ্রহণ।',
      imageUrl: '/g1.jpg',
      active: true,
    },
    {
      id: 'hl_ret_1',
      type: 'retired_teacher',
      title: 'অধ্যক্ষ আলহাজ্ব মাওলানা মুহা. আব্দুল বারী (অব.)',
      subtitle: 'প্রাক্তন অধ্যক্ষ · আল-হাদিস ও ইসলামী শিক্ষা',
      periodOrYear: 'কর্মকাল: ১৯৮৬ – ২০২১ খ্রি.',
      badgeLine: 'ফাজিল পর্যায় উন্নীতকরণ ও প্রাতিষ্ঠানিক ভিত্তি সুদৃঢ়করণ',
      description: 'দীর্ঘ ৩৫ বছরের নিবেদিতপ্রাণ শিক্ষকতা ও দক্ষ প্রশাসনিক নেতৃত্বে নলতা মাদ্রাসাকে ফাজিল (স্নাতক) পর্যায়ে উন্নীত করা এবং একাডেমিক ভবন সম্প্রসারণে ঐতিহাসিক অবদান রাখেন।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_ret_2',
      type: 'retired_teacher',
      title: 'উপাধ্যক্ষ মাওলানা মোঃ আবুল কালাম আজাদ (অব.)',
      subtitle: 'প্রাক্তন উপাধ্যক্ষ · আল-ফিকহ',
      periodOrYear: 'কর্মকাল: ১৯৯০ – ২০২৩ খ্রি.',
      badgeLine: 'বোর্ড পরীক্ষার ফলাফল উন্নয়ন ও শৃঙ্খলা প্রতিষ্ঠা',
      description: '৩৩ বছরের কর্মজীবনে আরবি ও ফিকহ শাস্ত্রের পাঠদান এবং বোর্ড পরীক্ষায় ধারাবাহিক শতভাগ সাফল্য অর্জনে শিক্ষার্থীদের নিবিড় তত্ত্বাবধান করেছেন।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_ret_3',
      type: 'retired_teacher',
      title: 'জনাব মোঃ শামসুর রহমান (অব.)',
      subtitle: 'প্রাক্তন সহকারী অধ্যাপক · বাংলা ও ইতিহাস',
      periodOrYear: 'কর্মকাল: ১৯৯২ – ২০২৪ খ্রি.',
      badgeLine: 'সাহিত্য-সংস্কৃতি ও বিতর্ক চর্চার পথিকৃৎ',
      description: 'মাদ্রাসার শিক্ষার্থীদের বাংলা সাহিত্যচর্চা, শুদ্ধ উচ্চারণ, বিতর্ক ও দেয়ালিকা প্রকাশনায় দীর্ঘ তিন দশক ধরে অনুপ্রেরণা জুগিয়েছেন।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_merit_1',
      type: 'merit_student',
      title: 'হাফেজ মোঃ সাদিকুর রহমান',
      subtitle: 'দাখিল ২০২৫ ব্যাচ · বিজ্ঞান বিভাগ',
      periodOrYear: 'GPA-5.00 ও ট্যালেন্টপুল বৃত্তি',
      badgeLine: 'বর্তমানে ঢাকা বিশ্ববিদ্যালয়ে ইসলামিক স্টাডিজে অধ্যয়নরত',
      description: 'মাদ্রাসা শিক্ষা বোর্ডের অধীনে দাখিল পরীক্ষায় বিজ্ঞান বিভাগ থেকে জিপিএ-৫ ও মেধাবৃত্তি অর্জন করে উচ্চশিক্ষা পর্যায়ে কৃতিত্বের স্বাক্ষর রেখেছেন।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_merit_2',
      type: 'merit_student',
      title: 'মোছাঃ তাসনিম জান্নাত',
      subtitle: 'আলিম ২০২৫ ব্যাচ · সাধারণ বিভাগ',
      periodOrYear: 'GPA-5.00 ও জেলা শ্রেষ্ঠ ক্বারী',
      badgeLine: 'ইসলামি আরবি বিশ্ববিদ্যালয়ে অনার্স পর্যায়ে অধ্যয়নরত',
      description: 'আলিম পরীক্ষায় জিপিএ-৫ প্রাপ্তির পাশাপাশি জাতীয় শিক্ষা সপ্তাহে জেলা পর্যায়ে কুরআন তেলাওয়াত ও হামদ-নাত প্রতিযোগিতায় প্রথম স্থান অর্জন করেন।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_merit_3',
      type: 'merit_student',
      title: 'মোঃ মাহফুজুল হক',
      subtitle: 'ফাজিল (স্নাতক) ২০২৪ ব্যাচ',
      periodOrYear: 'প্রথম শ্রেণি · মেধা তালিকায় শীর্ষ স্থান',
      badgeLine: 'বিভাগীয় রচনা ও বিতর্ক প্রতিযোগিতায় পুরস্কৃত',
      description: 'ইসলামি আরবি বিশ্ববিদ্যালয়ের ফাজিল স্নাতক পরীক্ষায় প্রথম শ্রেণি অর্জন এবং খুলনা বিভাগীয় পর্যায়ে রচনা ও বিতর্ক প্রতিযোগিতায় মাদ্রাসার সুনাম বৃদ্ধি করেছেন।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_award_1',
      type: 'award',
      title: 'জাতীয় শিক্ষা সপ্তাহ — শ্রেষ্ঠ মাদ্রাসা সম্মাননা',
      subtitle: 'উপজেলা ও জেলা শিক্ষা অফিস, সাতক্ষীরা',
      periodOrYear: '২০২৫ খ্রি.',
      badgeLine: 'শ্রেণি শৃঙ্খলা, স্কাউটিং ও পাবলিক পরীক্ষার কৃতিত্ব',
      description: 'ধারাবাহিক ভালো ফলাফল, সহশিক্ষা কার্যক্রম, স্কাউটিং এবং পরিচ্ছন্ন ক্যাম্পাস ব্যবস্থাপনার স্বীকৃতিস্বরূপ উপজেলা ও জেলা পর্যায়ে শ্রেষ্ঠ শিক্ষাপ্রতিষ্ঠান সম্মাননা লাভ।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_award_2',
      type: 'award',
      title: 'শ্রেষ্ঠ প্রতিষ্ঠান প্রধান ও আদর্শ শিক্ষক স্বীকৃতি',
      subtitle: 'মাধ্যমিক ও মাদ্রাসা শিক্ষা প্রশাসন',
      periodOrYear: '২০২৪ খ্রি.',
      badgeLine: 'একাডেমিক নেতৃত্ব ও ডিজিটাল শিক্ষাব্যবস্থা প্রবর্তন',
      description: 'আধুনিক ও ইসলামী শিক্ষার সমন্বিত পরিচালনা, ডিজিটাল হাজিরা-ফলাফল ব্যবস্থা এবং শিক্ষার্থী কল্যাণ কার্যক্রমে নেতৃত্বের জন্য বিশেষ সম্মাননা স্মারক।',
      imageUrl: '',
      active: true,
    },
    {
      id: 'hl_award_3',
      type: 'award',
      title: 'ক্রীড়া, স্কাউট ও সাংস্কৃতিক চ্যাম্পিয়ন ট্রফি',
      subtitle: 'কালিগঞ্জ উপজেলা ক্রীড়া ও শিক্ষা পরিষদ',
      periodOrYear: '২০২৫ খ্রি.',
      badgeLine: 'ফুটবল, ক্বিরাত, হামদ-নাত ও বিতর্কে প্রথম স্থান',
      description: 'আন্তঃমাদ্রাসা ও আন্তঃস্কুল ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতায় ফুটবল রানার্সআপ এবং ক্বিরাত, হামদ-নাত ও উপস্থিত বক্তৃতায় প্রথম স্থানসহ চ্যাম্পিয়ন ট্রফি অর্জন।',
      imageUrl: '',
      active: true,
    },
  ];
}

export function normalizeInstitutionHighlight(raw, idx = 0) {
  const rawType = String(raw?.type || '').trim();
  const type = HIGHLIGHT_TYPE_MAP.has(rawType) ? rawType : 'event';
  const visuals = inferHighlightVisuals(type);
  return {
    id: String(raw?.id ?? `hl_${idx + 1}`).trim(),
    type,
    typeLabel: visuals.typeLabel,
    icon: visuals.icon,
    tone: visuals.tone,
    title: String(raw?.title ?? '').trim().slice(0, 140),
    subtitle: String(raw?.subtitle ?? '').trim().slice(0, 140),
    periodOrYear: String(raw?.periodOrYear ?? '').trim().slice(0, 80),
    badgeLine: String(raw?.badgeLine ?? '').trim().slice(0, 160),
    description: String(raw?.description ?? '').trim().slice(0, 900),
    imageUrl: sanitizeHighlightImage(raw?.imageUrl),
    active: raw?.active !== false,
    createdAt: String(raw?.createdAt || '').trim() || new Date().toISOString(),
  };
}

export function getActiveInstitutionHighlights(portal) {
  const list = Array.isArray(portal?.institutionHighlights)
    ? portal.institutionHighlights
    : createDefaultInstitutionHighlights();
  return list
    .map((item, idx) => normalizeInstitutionHighlight(item, idx))
    .filter((item) => item.active !== false && item.title);
}

function createDefaultPortalStore() {
  return {
    notices: initialNotices.map((n) => ({ ...n })),
    teachers: allTeachersAndStaff.map((t, idx) => ({
      id: `t_${idx + 1}`,
      name: t.name || '',
      designation: t.designation || '',
      index_no: t.index_no || '',
      subject: t.subject || '',
      mpo_date: t.mpo_date || '',
      mobile: t.mobile || '',
      photo: t.photo || 'logo.png',
      showInCarousel: true,
    })),
    admissions: [],
    routines: [
      { id: 'r_1', className: 'ইবতেদায়ী (১ম - ৫ম)', day: 'রবিবার - বৃহস্পতিবার', time: '১০:০০ - ১০:৪৫', subject: 'কুরআন মাজিদ ও তাজবিদ', teacher: 'মাও: গোলাম রব্বানী', room: 'ভবন-১' },
      { id: 'r_2', className: 'দাখিল (৬ষ্ঠ - ১০ম)', day: 'রবিবার - বৃহস্পতিবার', time: '১০:৪৫ - ১১:৩০', subject: 'আরবি ১ম ও ২য় পত্র', teacher: 'মাও: রফিকুল ইসলাম', room: 'কক্ষ-১০৪' },
      { id: 'r_3', className: 'আলিম (১ম ও ২য় বর্ষ)', day: 'রবিবার - বৃহস্পতিবার', time: '১১:৩০ - ১২:১৫', subject: 'বাংলা ও ইংরেজি', teacher: 'শিরিনা আক্তার / শুভ্র রেজা', room: 'কক্ষ-২০২' },
      { id: 'r_4', className: 'ফাজিল (স্নাতক)', day: 'রবিবার - বৃহস্পতিবার', time: '১২:১৫ - ০১:০০', subject: 'আল-ফিকহ ও উসুলুল ফিকহ', teacher: 'অধ্যক্ষ মোহাম্মদ রমিজ উদ্দীন', room: 'ফাজিল হল' },
    ],
    syllabus: [
      { id: 's_1', className: 'ইবতেদায়ী (১ম - ৫ম)', examTerm: 'বার্ষিক পরীক্ষা ২০২৬', subject: 'কুরআন, আরবি, বাংলা, ইংরেজি, গণিত', topics: 'বোর্ড নির্ধারিত সম্পূর্ণ পাঠ্যবই (১ম থেকে শেষ অধ্যায়)', note: 'মৌখিক ও লিখিত মূল্যায়ন' },
      { id: 's_2', className: 'দাখিল (ষষ্ঠ - দশম)', examTerm: 'বার্ষিক / নির্বাচনী ২০২৬', subject: 'কুরআন, হাদিস, আকাইদ, আরবি, বাংলা, ইংরেজি, গণিত, বিজ্ঞান', topics: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড (BMEB) ও NCTB নির্ধারিত সিলেবাস', note: 'সৃজনশীল ও বহুনির্বাচনি' },
      { id: 's_3', className: 'আলিম ও ফাজিল', examTerm: 'বোর্ড ও বিশ্ববিদ্যালয় ২০২৬', subject: 'সকল আবশ্যিক ও ঐচ্ছিক বিষয়', topics: 'BMED এবং ইসলামি আরবি বিশ্ববিদ্যালয় (IAU) অনুমোদিত পাঠ্যক্রম', note: 'ব্যবহারিক ও ইনকোর্সসহ' },
    ],
    fees: [
      { id: 'f_1', className: 'ইবতেদায়ী (১ম - ৫ম)', feeTitle: 'মাসিক বেতন ও সেশন ফি', amount: '৩০০', period: 'মাসিক', note: 'অফিস কক্ষ / নির্ধারিত রশিদে পরিশোধযোগ্য' },
      { id: 'f_2', className: 'দাখিল (৬ষ্ঠ - ৮ম)', feeTitle: 'মাসিক টিউশন ফি', amount: '৪০০', period: 'মাসিক', note: 'মাসের ১০ তারিখের মধ্যে পরিশোধযোগ্য' },
      { id: 'f_3', className: 'দাখিল (৯ম - ১০ম)', feeTitle: 'টিউশন ও পরীক্ষা ফি', amount: '৫০০', period: 'মাসিক', note: 'বোর্ড রেজিস্ট্রেশন ও ফরম ফিলাপ পৃথক' },
      { id: 'f_4', className: 'আলিম ও ফাজিল', feeTitle: 'টিউশন ও সেশন ফি', amount: '৬০০', period: 'মাসিক', note: 'উপবৃত্তিপ্রাপ্ত শিক্ষার্থীদের নিয়ম অনুযায়ী ছাড় প্রযোজ্য' },
    ],
    registrations: [
      { id: 'reg_1', className: 'দাখিল (অষ্টম ও নবম শ্রেণি)', examYear: '২০২৬', deadline: 'চলমান (অফিস নোটিশ অনুযায়ী)', feeAmount: 'বোর্ড নির্ধারিত ফি', instructions: 'জন্ম নিবন্ধন, পূর্ববর্তী পাসের নম্বরপত্র ও ২ কপি পাসপোর্ট ছবি অফিস কক্ষে জমা দিন।' },
      { id: 'reg_2', className: 'আলিম ১ম বর্ষ', examYear: '২০২৬-২০২৭', deadline: 'চলমান', feeAmount: 'বোর্ড নির্ধারিত ফি', instructions: 'দাখিল মূল নম্বরপত্র, প্রশংসাপত্র ও অনলাইন e-SIF ফরম জমা দিতে হবে।' },
    ],
    studentStats: [
      { id: 'st_1', className: 'ইবতেদায়ী (১ম - ৫ম)', boys: 145, girls: 130 },
      { id: 'st_2', className: 'দাখিল (৬ষ্ঠ - ৮ম)', boys: 168, girls: 152 },
      { id: 'st_3', className: 'দাখিল (৯ম - ১০ম)', boys: 112, girls: 98 },
      { id: 'st_4', className: 'আলিম (১ম ও ২য় বর্ষ)', boys: 84, girls: 76 },
      { id: 'st_5', className: 'ফাজিল (স্নাতক)', boys: 62, girls: 48 },
    ],
    governingBody: {
      institutionName: 'নলতা আহ্ছানিয়া দারুল উলূম ফাযিল মাদ্রাসা, সাতক্ষীরা।',
      tenure: '২৫.০৪.২০২৫ হতে ২৪.০৪.২০২৮ খ্রি: পর্যন্ত (০৩ বছর)।',
      members: [
        { id: 'gb_1', name: 'আলহাজ্ব মোঃ রফিকুল ইসলাম', designation: 'সভাপতি (ভাইস চ্যান্সেলর মহোদয় কর্তৃক মনোনীত)' },
        { id: 'gb_2', name: 'জনাব মোঃ নজরুল ইসলাম', designation: 'সহ-সভাপতি' },
        { id: 'gb_3', name: 'জনাব মোঃ নজরুল ইসলাম', designation: 'বিদ্যোৎসাহী প্রতিনিধি (ভাইস চ্যান্সেলর মহোদয় কর্তৃক মনোনীত)' },
        { id: 'gb_4', name: 'আলহাজ্ব এ, এফ, এম শামছুল হক', designation: 'বিদ্যোৎসাহী প্রতিনিধি (বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড কর্তৃক মনোনীত)' },
        { id: 'gb_5', name: 'আলহাজ্ব মোঃ ইউনুস', designation: 'বিদ্যোৎসাহী প্রতিনিধি (ডি.জি. কর্তৃক মনোনীত)' },
        { id: 'gb_6', name: 'জনাব মোঃ রমজান আলী', designation: 'সদস্য (অভিভাবক প্রতিনিধি)' },
        { id: 'gb_7', name: 'জনাব মোঃ হাবিবুর রহমান', designation: 'সদস্য (অভিভাবক প্রতিনিধি)' },
        { id: 'gb_8', name: 'জনাব মোঃ আব্দুর রাজ্জাক', designation: 'সদস্য (অভিভাবক প্রতিনিধি)' },
        { id: 'gb_9', name: 'আলহাজ মো: সাইদুর রহমান', designation: 'প্রতিষ্ঠাতা সদস্য' },
        { id: 'gb_10', name: 'আলহাজ্ব মো: আব্দুর রাজ্জাক', designation: 'দাতা সদস্য' },
        { id: 'gb_11', name: 'জনাব মো: ইলিয়াস হোসেন', designation: 'সদস্য (শিক্ষক প্রতিনিধি)' },
        { id: 'gb_12', name: 'জনাব শুভ্র রেজা', designation: 'সদস্য (শিক্ষক প্রতিনিধি)' },
        { id: 'gb_13', name: 'জনাব মোঃ মারুফ হোসেন', designation: 'সদস্য (শিক্ষক প্রতিনিধি)' },
        { id: 'gb_14', name: 'জনাব ডাঃ মোঃ হাবিবুর রহমান', designation: 'সদস্য (চিকিৎসক)' },
        { id: 'gb_15', name: 'অধ্যক্ষ, নলতা আহছানিয়া দারুল উলূম ফাযিল মাদরাসা', designation: 'সদস্য সচিব (পদাধিকারবলে)' },
      ],
    },
    galleryIntervalSec: 12,
    gallery: [
      { id: 'gal_1', imageUrl: '/header.jpg', caption: 'নলতা আহছানিয়া দারুল উলুম ফাজিল (ডিগ্রী) মাদ্রাসা' },
      { id: 'gal_2', imageUrl: '/g1.jpg', caption: 'মাদ্রাসা একাডেমিক ভবন ও প্রাঙ্গণ' },
    ],
    academicClasses: createDefaultAcademicClasses(),
    academicSubjects: createDefaultAcademicSubjects(),
    academicYears: createDefaultAcademicYears(),
    coCurricularClubs: createDefaultCoCurricularClubs(),
    institutionHighlights: createDefaultInstitutionHighlights(),
  };
}

export function loadPortalStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const defaults = createDefaultPortalStore();
      savePortalStore(defaults);
      return defaults;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    const defaults = createDefaultPortalStore();
    const rawGb = parsed.governingBody && typeof parsed.governingBody === 'object' ? parsed.governingBody : null;
    const governingBody = rawGb
      ? {
          institutionName: typeof rawGb.institutionName === 'string' && rawGb.institutionName.trim()
            ? rawGb.institutionName
            : defaults.governingBody.institutionName,
          tenure: typeof rawGb.tenure === 'string' && rawGb.tenure.trim()
            ? rawGb.tenure
            : defaults.governingBody.tenure,
          members: Array.isArray(rawGb.members) ? rawGb.members : defaults.governingBody.members,
        }
      : defaults.governingBody;
    const parsedInterval = Number(parsed.galleryIntervalSec);
    const galleryIntervalSec = Number.isFinite(parsedInterval) && parsedInterval >= 10 && parsedInterval <= 20
      ? parsedInterval
      : defaults.galleryIntervalSec;
    return {
      notices: Array.isArray(parsed.notices) ? parsed.notices : defaults.notices,
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : defaults.teachers,
      admissions: Array.isArray(parsed.admissions) ? parsed.admissions : defaults.admissions,
      routines: Array.isArray(parsed.routines) ? parsed.routines : defaults.routines,
      syllabus: Array.isArray(parsed.syllabus) ? parsed.syllabus : defaults.syllabus,
      fees: Array.isArray(parsed.fees) ? parsed.fees : defaults.fees,
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : defaults.registrations,
      studentStats: Array.isArray(parsed.studentStats) ? parsed.studentStats : defaults.studentStats,
      governingBody,
      galleryIntervalSec,
      gallery: Array.isArray(parsed.gallery) && parsed.gallery.length > 0 ? parsed.gallery : defaults.gallery,
      academicClasses: Array.isArray(parsed.academicClasses)
        ? parsed.academicClasses.map((c, idx) => normalizeCurriculumClass(c, idx))
        : defaults.academicClasses,
      academicSubjects: Array.isArray(parsed.academicSubjects)
        ? parsed.academicSubjects.map((s, idx) => normalizeCurriculumSubject(s, idx))
        : defaults.academicSubjects,
      academicYears: Array.isArray(parsed.academicYears) && parsed.academicYears.length > 0
        ? parsed.academicYears.map((y) => normalizeCurriculumYear(y)).filter(Boolean).sort((a, b) => Number(b.key) - Number(a.key))
        : defaults.academicYears,
      coCurricularClubs: Array.isArray(parsed.coCurricularClubs)
        ? parsed.coCurricularClubs.map((cl, idx) => normalizeCoCurricularClub(cl, idx)).filter((cl) => cl.name).sort((a, b) => a.order - b.order)
        : defaults.coCurricularClubs,
      institutionHighlights: Array.isArray(parsed.institutionHighlights)
        ? parsed.institutionHighlights.map((hl, idx) => normalizeInstitutionHighlight(hl, idx)).filter((hl) => hl.title)
        : defaults.institutionHighlights,
    };
  } catch (err) {
    console.warn('Could not read portal store, resetting defaults:', err.message);
    return createDefaultPortalStore();
  }
}

export function savePortalStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}
