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
    };
  } catch (err) {
    console.warn('Could not read portal store, resetting defaults:', err.message);
    return createDefaultPortalStore();
  }
}

export function savePortalStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}
