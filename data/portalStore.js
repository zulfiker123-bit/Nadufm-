import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initialNotices, allTeachersAndStaff, classMap as seedClassMap, bnToEnNumber, stripSubjectDecorations } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.join(__dirname, 'portal-store.json');

export const DEFAULT_ACADEMIC_CLASSES = Object.entries(seedClassMap).map(([id, info], idx) => ({
  id: String(id),
  name: String(info?.name || '').trim(),
  gid: String(info?.gid || '').trim(),
  sortOrder: idx + 1,
  active: true,
}));

export const DEFAULT_ACADEMIC_SUBJECTS = [
  { id: 'sub_quran_pri', name: 'কুরআন মাজিদ', code: '101', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 1, active: true, classIds: ['1', '2', '3', '4', '5', '11', '12'], classFullMarks: {} },
  { id: 'sub_quran_tajwid', name: 'কুরআন মাজিদ ও তাজবিদ', code: '101', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 2, active: true, classIds: ['6', '7', '8', '9', '10'], classFullMarks: {} },
  { id: 'sub_hadith', name: 'হাদিস শরিফ', code: '102', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 3, active: true, classIds: ['9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_aqaid_fiqh', name: 'আকাইদ ও ফিকহ', code: '103', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 4, active: true, classIds: ['3', '4', '5', '6', '7', '8', '9', '10'], classFullMarks: {} },
  { id: 'sub_fiqh_1', name: 'আল-ফিকহ ১ম পত্র', code: '203', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 5, active: true, classIds: ['11', '12'], classFullMarks: {} },
  { id: 'sub_fiqh_2', name: 'আল-ফিকহ ২য় পত্র', code: '204', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 6, active: true, classIds: ['11', '12'], classFullMarks: {} },
  { id: 'sub_arabic', name: 'আরবি', code: '104', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 7, active: true, classIds: ['1', '2', '3', '4', '5', 'fazil_1', 'fazil_2', 'fazil_3'], classFullMarks: {} },
  { id: 'sub_arabic_1', name: 'আরবি ১ম পত্র', code: '104', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 8, active: true, classIds: ['6', '7', '8', '9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_arabic_2', name: 'আরবি ২য় পত্র', code: '105', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 9, active: true, classIds: ['6', '7', '8', '9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_bangla', name: 'বাংলা', code: '106', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 10, active: true, classIds: ['1', '2', '3', '4', '5', 'fazil_1', 'fazil_2', 'fazil_3'], classFullMarks: {} },
  { id: 'sub_bangla_1', name: 'বাংলা ১ম পত্র', code: '106', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 11, active: true, classIds: ['6', '7', '8', '9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_bangla_2', name: 'বাংলা ২য় পত্র', code: '107', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 12, active: true, classIds: ['6', '7', '8', '9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_english', name: 'ইংরেজি', code: '108', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 13, active: true, classIds: ['1', '2', '3', '4', '5', 'fazil_1', 'fazil_2', 'fazil_3'], classFullMarks: {} },
  { id: 'sub_english_1', name: 'ইংরেজি ১ম পত্র', code: '108', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 14, active: true, classIds: ['6', '7', '8', '9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_english_2', name: 'ইংরেজি ২য় পত্র', code: '109', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 15, active: true, classIds: ['6', '7', '8', '9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_math', name: 'গণিত', code: '110', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 16, active: true, classIds: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], classFullMarks: {} },
  { id: 'sub_science', name: 'সাধারণ বিজ্ঞান', code: '111', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 17, active: true, classIds: ['6', '7', '8'], classFullMarks: {} },
  { id: 'sub_bgs', name: 'বাংলাদেশ ও বিশ্বপরিচয়', code: '112', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 18, active: true, classIds: ['6', '7', '8'], classFullMarks: {} },
  { id: 'sub_ict', name: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '140', fullMarks: 50, passMarks: 17, isOptional: false, sortOrder: 19, active: true, classIds: ['6', '7', '8', '9', '10', '11', '12'], classFullMarks: { '11': 100, '12': 100 } },
  { id: 'sub_history', name: 'ইসলামের ইতিহাস', code: '113', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 20, active: true, classIds: ['9', '10', '11', '12', 'fazil_1', 'fazil_2', 'fazil_3'], classFullMarks: {} },
  { id: 'sub_physics', name: 'পদার্থবিজ্ঞান', code: '130', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 21, active: true, classIds: ['9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_chemistry', name: 'রসায়ন', code: '131', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 22, active: true, classIds: ['9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_biology', name: 'জীববিজ্ঞান', code: '132', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 23, active: true, classIds: ['9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_higher_math', name: 'উচ্চতর গণিত', code: '133', fullMarks: 100, passMarks: 33, isOptional: true, sortOrder: 24, active: true, classIds: ['9', '10', '11', '12'], classFullMarks: {} },
  { id: 'sub_agri', name: 'কৃষিশিক্ষা', code: '114', fullMarks: 100, passMarks: 33, isOptional: true, sortOrder: 25, active: true, classIds: ['6', '7', '8', '9', '10'], classFullMarks: { '6': 100, '7': 100, '8': 100 } },
  { id: 'sub_economics', name: 'অর্থনীতি', code: '211', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 26, active: true, classIds: ['11', '12'], classFullMarks: {} },
  { id: 'sub_civics', name: 'পৌরনীতি', code: '212', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 27, active: true, classIds: ['11', '12'], classFullMarks: {} },
  { id: 'sub_tafsir_fazil', name: 'উলুমুল কুরআন ও তাফসির', code: '301', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 28, active: true, classIds: ['fazil_1', 'fazil_2', 'fazil_3'], classFullMarks: {} },
  { id: 'sub_hadith_fazil', name: 'উলুমুল হাদিস ও ফিকহ', code: '302', fullMarks: 100, passMarks: 33, isOptional: false, sortOrder: 29, active: true, classIds: ['fazil_1', 'fazil_2', 'fazil_3'], classFullMarks: {} },
];

export function normalizeCurriculumSubjectKey(raw) {
  return bnToEnNumber(stripSubjectDecorations(String(raw || '')))
    .normalize('NFC')
    .toLowerCase()
    .replace(/য়/g, 'য়')
    .replace(/ী/g, 'ি')
    .replace(/ূ/g, 'ু')
    .replace(/[-–—_:.,/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeAcademicClassItem(raw, fallbackIdx = 0) {
  const idRaw = String(raw?.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const id = idRaw || `cls_${Date.now()}_${fallbackIdx + 1}`;
  const name = String(raw?.name || '').trim();
  const gid = String(raw?.gid || '').trim();
  const sortNum = Number(raw?.sortOrder);
  const sortOrder = Number.isFinite(sortNum) && sortNum > 0 ? Math.round(sortNum) : fallbackIdx + 1;
  return {
    id,
    name: name || id,
    gid,
    sortOrder,
    active: raw?.active !== false,
  };
}

export function sanitizeAcademicSubjectItem(raw, fallbackIdx = 0) {
  const idRaw = String(raw?.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const id = idRaw || `sub_${Date.now()}_${fallbackIdx + 1}`;
  const name = String(raw?.name || '').trim();
  const code = String(raw?.code || '').trim();
  const fmNum = Number(bnToEnNumber(String(raw?.fullMarks ?? '100')));
  const fullMarks = Number.isFinite(fmNum) && fmNum > 0 ? Math.round(fmNum * 100) / 100 : 100;
  const pmRaw = Number(bnToEnNumber(String(raw?.passMarks ?? '')));
  const passMarks = Number.isFinite(pmRaw) && pmRaw > 0
    ? Math.min(fullMarks, Math.round(pmRaw * 100) / 100)
    : Math.max(1, Math.round((fullMarks * 33) / 100));
  const sortNum = Number(raw?.sortOrder);
  const sortOrder = Number.isFinite(sortNum) && sortNum > 0 ? Math.round(sortNum) : fallbackIdx + 1;
  const classIds = Array.isArray(raw?.classIds)
    ? Array.from(new Set(raw.classIds.map((c) => String(c || '').trim()).filter(Boolean)))
    : [];
  const rawOverrides = raw?.classFullMarks && typeof raw.classFullMarks === 'object' ? raw.classFullMarks : {};
  const classFullMarks = {};
  for (const [cid, val] of Object.entries(rawOverrides)) {
    const cleanCid = String(cid || '').trim();
    const num = Number(bnToEnNumber(String(val ?? '')));
    if (cleanCid && Number.isFinite(num) && num > 0) {
      classFullMarks[cleanCid] = Math.round(num * 100) / 100;
    }
  }
  return {
    id,
    name: name || id,
    code,
    fullMarks,
    passMarks,
    isOptional: Boolean(raw?.isOptional),
    sortOrder,
    active: raw?.active !== false,
    classIds,
    classFullMarks,
  };
}

export function getAllAcademicClasses(portalStore) {
  const list = Array.isArray(portalStore?.academicClasses) && portalStore.academicClasses.length > 0
    ? portalStore.academicClasses
    : DEFAULT_ACADEMIC_CLASSES;
  return list
    .map((c, idx) => sanitizeAcademicClassItem(c, idx))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getActiveAcademicClasses(portalStore) {
  return getAllAcademicClasses(portalStore).filter((c) => c.active !== false);
}

export function getEffectiveClassMap(portalStore) {
  const map = {};
  for (const cls of getActiveAcademicClasses(portalStore)) {
    map[cls.id] = {
      name: cls.name,
      gid: cls.gid || '',
      sortOrder: cls.sortOrder,
    };
  }
  return map;
}

export function resolveAcademicClass(portalStore, classIdOrName, { includeInactive = false } = {}) {
  const raw = String(classIdOrName ?? '').trim();
  if (!raw) return null;
  const list = includeInactive ? getAllAcademicClasses(portalStore) : getActiveAcademicClasses(portalStore);
  const directId = list.find((c) => c.id === raw);
  if (directId) return directId;

  const cleaned = bnToEnNumber(
    raw
      .replace(/শ্রেণি|শ্রেণী|class/gi, '')
      .replace(/[()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  ).toLowerCase();

  for (const c of list) {
    const cname = bnToEnNumber(
      String(c.name || '')
        .replace(/শ্রেণি|শ্রেণী|class/gi, '')
        .replace(/[()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    ).toLowerCase();
    if (c.id.toLowerCase() === cleaned || cname === cleaned) {
      return c;
    }
  }
  return null;
}

export function getAllAcademicSubjects(portalStore) {
  const list = Array.isArray(portalStore?.academicSubjects)
    ? portalStore.academicSubjects
    : DEFAULT_ACADEMIC_SUBJECTS;
  return list
    .map((s, idx) => sanitizeAcademicSubjectItem(s, idx))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getActiveAcademicSubjects(portalStore) {
  return getAllAcademicSubjects(portalStore).filter((s) => s.active !== false);
}

export function getEffectiveSubjectMarksForClass(subject, classId = '') {
  const baseFm = Number(subject?.fullMarks) > 0 ? Number(subject.fullMarks) : 100;
  const cid = String(classId || '').trim();
  const overrideFm = cid && Number(subject?.classFullMarks?.[cid]) > 0
    ? Number(subject.classFullMarks[cid])
    : 0;
  const fullMarks = overrideFm > 0 ? overrideFm : baseFm;
  const basePass = Number(subject?.passMarks) > 0 ? Number(subject.passMarks) : Math.max(1, Math.round((baseFm * 33) / 100));
  const passMarks = overrideFm > 0 && baseFm > 0
    ? Math.max(1, Math.min(fullMarks, Math.round((basePass / baseFm) * fullMarks)))
    : Math.min(fullMarks, basePass);
  return { fullMarks, passMarks };
}

export function getSubjectsForClass(portalStore, classIdOrName = '') {
  const activeSubjects = getActiveAcademicSubjects(portalStore);
  const resolvedCls = classIdOrName ? resolveAcademicClass(portalStore, classIdOrName) : null;
  const cid = resolvedCls ? resolvedCls.id : String(classIdOrName || '').trim();

  if (classIdOrName && !resolvedCls) {
    // Unknown or inactive class has no active curriculum subjects if classes exist
    return [];
  }

  return activeSubjects
    .filter((sub) => !cid || !sub.classIds.length || sub.classIds.includes(cid))
    .map((sub) => {
      const { fullMarks, passMarks } = getEffectiveSubjectMarksForClass(sub, cid);
      return {
        ...sub,
        fullMarks,
        passMarks,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function findCurriculumSubject(portalStore, rawNameOrId, classIdOrName = '') {
  const targetRaw = String(rawNameOrId || '').trim();
  if (!targetRaw) return null;
  const pool = classIdOrName
    ? getSubjectsForClass(portalStore, classIdOrName)
    : getActiveAcademicSubjects(portalStore);

  const byId = pool.find((s) => s.id === targetRaw);
  if (byId) return byId;

  const targetNorm = normalizeCurriculumSubjectKey(targetRaw);
  if (!targetNorm) return null;

  return pool.find((s) => normalizeCurriculumSubjectKey(s.name) === targetNorm) || null;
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
    academicClasses: DEFAULT_ACADEMIC_CLASSES.map((c) => ({ ...c })),
    academicSubjects: DEFAULT_ACADEMIC_SUBJECTS.map((s) => ({
      ...s,
      classIds: [...s.classIds],
      classFullMarks: { ...s.classFullMarks },
    })),
    routines: [
      { id: 'r_1', className: 'প্রথম', day: 'রবিবার - বৃহস্পতিবার', time: '১০:০০ - ১০:৪৫', subject: 'কুরআন মাজিদ', teacher: 'মাও: গোলাম রব্বানী', room: 'ভবন-১' },
      { id: 'r_2', className: 'ষষ্ঠ', day: 'রবিবার - বৃহস্পতিবার', time: '১০:৪৫ - ১১:৩০', subject: 'আরবি ১ম পত্র', teacher: 'মাও: রফিকুল ইসলাম', room: 'কক্ষ-১০৪' },
      { id: 'r_3', className: 'আলিম ১ম বর্ষ', day: 'রবিবার - বৃহস্পতিবার', time: '১১:৩০ - ১২:১৫', subject: 'বাংলা ১ম পত্র', teacher: 'শিরিনা আক্তার', room: 'কক্ষ-২০২' },
      { id: 'r_4', className: 'ফাজিল ১ম বর্ষ', day: 'রবিবার - বৃহস্পতিবার', time: '১২:১৫ - ০১:০০', subject: 'উলুমুল হাদিস ও ফিকহ', teacher: 'অধ্যক্ষ মোহাম্মদ রমিজ উদ্দীন', room: 'ফাজিল হল' },
    ],
    syllabus: [
      { id: 's_1', className: 'পঞ্চম', examTerm: 'বার্ষিক পরীক্ষা ২০২৬', subject: 'কুরআন মাজিদ, আরবি, বাংলা, ইংরেজি, গণিত', topics: 'বোর্ড নির্ধারিত সম্পূর্ণ পাঠ্যবই (১ম থেকে শেষ অধ্যায়)', note: 'মৌখিক ও লিখিত মূল্যায়ন' },
      { id: 's_2', className: 'দশম', examTerm: 'বার্ষিক / নির্বাচনী ২০২৬', subject: 'কুরআন মাজিদ ও তাজবিদ, হাদিস শরিফ, আকাইদ ও ফিকহ, আরবি ১ম পত্র, বাংলা ১ম পত্র, ইংরেজি ১ম পত্র, গণিত', topics: 'বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড (BMEB) ও NCTB নির্ধারিত সিলেবাস', note: 'সৃজনশীল ও বহুনির্বাচনি' },
      { id: 's_3', className: 'আলিম ১ম বর্ষ', examTerm: 'বোর্ড ও বিশ্ববিদ্যালয় ২০২৬', subject: 'সকল আবশ্যিক ও ঐচ্ছিক বিষয়', topics: 'BMEB এবং ইসলামি আরবি বিশ্ববিদ্যালয় (IAU) অনুমোদিত পাঠ্যক্রম', note: 'ব্যবহারিক ও ইনকোর্সসহ' },
    ],
    fees: [
      { id: 'f_1', className: 'প্রথম', feeTitle: 'মাসিক বেতন ও সেশন ফি', amount: '৩০০', period: 'মাসিক', note: 'অফিস কক্ষ / নির্ধারিত রশিদে পরিশোধযোগ্য' },
      { id: 'f_2', className: 'ষষ্ঠ', feeTitle: 'মাসিক টিউশন ফি', amount: '৪০০', period: 'মাসিক', note: 'মাসের ১০ তারিখের মধ্যে পরিশোধযোগ্য' },
      { id: 'f_3', className: 'নবম', feeTitle: 'টিউশন ও পরীক্ষা ফি', amount: '৫০০', period: 'মাসিক', note: 'বোর্ড রেজিস্ট্রেশন ও ফরম ফিলাপ পৃথক' },
      { id: 'f_4', className: 'আলিম ১ম বর্ষ', feeTitle: 'টিউশন ও সেশন ফি', amount: '৬০০', period: 'মাসিক', note: 'উপবৃত্তিপ্রাপ্ত শিক্ষার্থীদের নিয়ম অনুযায়ী ছাড় প্রযোজ্য' },
    ],
    registrations: [
      { id: 'reg_1', className: 'নবম', examYear: '২০২৬', deadline: 'চলমান (অফিস নোটিশ অনুযায়ী)', feeAmount: 'বোর্ড নির্ধারিত ফি', instructions: 'জন্ম নিবন্ধন, পূর্ববর্তী পাসের নম্বরপত্র ও ২ কপি পাসপোর্ট ছবি অফিস কক্ষে জমা দিন।' },
      { id: 'reg_2', className: 'আলিম ১ম বর্ষ', examYear: '২০২৬-২০২৭', deadline: 'চলমান', feeAmount: 'বোর্ড নির্ধারিত ফি', instructions: 'দাখিল মূল নম্বরপত্র, প্রশংসাপত্র ও অনলাইন e-SIF ফরম জমা দিতে হবে।' },
    ],
    studentStats: [
      { id: 'st_1', className: 'প্রথম', boys: 45, girls: 40 },
      { id: 'st_2', className: 'ষষ্ঠ', boys: 68, girls: 62 },
      { id: 'st_3', className: 'নবম', boys: 52, girls: 48 },
      { id: 'st_4', className: 'আলিম ১ম বর্ষ', boys: 44, girls: 36 },
      { id: 'st_5', className: 'ফাজিল ১ম বর্ষ', boys: 32, girls: 28 },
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
    const academicClasses = Array.isArray(parsed.academicClasses) && parsed.academicClasses.length > 0
      ? parsed.academicClasses.map((c, i) => sanitizeAcademicClassItem(c, i))
      : defaults.academicClasses;
    const academicSubjects = Array.isArray(parsed.academicSubjects)
      ? parsed.academicSubjects.map((s, i) => sanitizeAcademicSubjectItem(s, i))
      : defaults.academicSubjects;
    return {
      notices: Array.isArray(parsed.notices) ? parsed.notices : defaults.notices,
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : defaults.teachers,
      admissions: Array.isArray(parsed.admissions) ? parsed.admissions : defaults.admissions,
      academicClasses,
      academicSubjects,
      routines: Array.isArray(parsed.routines) ? parsed.routines : defaults.routines,
      syllabus: Array.isArray(parsed.syllabus) ? parsed.syllabus : defaults.syllabus,
      fees: Array.isArray(parsed.fees) ? parsed.fees : defaults.fees,
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : defaults.registrations,
      studentStats: Array.isArray(parsed.studentStats) ? parsed.studentStats : defaults.studentStats,
      governingBody,
      galleryIntervalSec,
      gallery: Array.isArray(parsed.gallery) && parsed.gallery.length > 0 ? parsed.gallery : defaults.gallery,
    };
  } catch (err) {
    console.warn('Could not read portal store, resetting defaults:', err.message);
    return createDefaultPortalStore();
  }
}

export function savePortalStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}
