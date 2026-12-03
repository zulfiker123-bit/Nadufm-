import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initialNotices, allTeachersAndStaff, classMap, bnToEnNumber } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.join(__dirname, 'portal-store.json');

const DEFAULT_ACADEMIC_SUBJECTS_SEED = [
  { id: 'sub_quran', name: 'কুরআন মাজিদ ও তাজবিদ', code: '101', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_hadith', name: 'হাদিস শরিফ', code: '102', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_aqaid', name: 'আকাইদ ও ফিকহ', code: '103', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_arabic_1', name: 'আরবি ১ম পত্র', code: '104', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_arabic_2', name: 'আরবি ২য় পত্র', code: '105', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_bangla_1', name: 'বাংলা ১ম পত্র', code: '106', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_bangla_2', name: 'বাংলা ২য় পত্র', code: '107', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_english_1', name: 'ইংরেজি ১ম পত্র', code: '108', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_english_2', name: 'ইংরেজি ২য় পত্র', code: '109', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_math', name: 'গণিত', code: '110', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_science', name: 'সাধারণ বিজ্ঞান', code: '111', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_bgs', name: 'বাংলাদেশ ও বিশ্বপরিচয়', code: '112', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_islam_hist', name: 'ইসলামের ইতিহাস', code: '113', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_ict', name: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '114', fullMarks: 50, passMarks: 17, isOptional: false },
  { id: 'sub_physics', name: 'পদার্থবিজ্ঞান', code: '115', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_chemistry', name: 'রসায়ন', code: '116', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_biology', name: 'জীববিজ্ঞান', code: '117', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_agri', name: 'কৃষিশিক্ষা', code: '118', fullMarks: 100, passMarks: 33, isOptional: true },
  { id: 'sub_home', name: 'গার্হস্থ্য অর্থনীতি', code: '119', fullMarks: 100, passMarks: 33, isOptional: true },
  { id: 'sub_higher_math', name: 'উচ্চতর গণিত', code: '120', fullMarks: 100, passMarks: 33, isOptional: true },
  { id: 'sub_economics', name: 'অর্থনীতি', code: '121', fullMarks: 100, passMarks: 33, isOptional: false },
  { id: 'sub_civics', name: 'পৌরনীতি', code: '122', fullMarks: 100, passMarks: 33, isOptional: false },
];

export function createDefaultAcademicClasses() {
  return Object.entries(classMap).map(([id, info], idx) => ({
    id: String(id),
    name: String(info?.name || id),
    gid: String(info?.gid || ''),
    order: idx + 1,
    active: true,
  }));
}

export function createDefaultAcademicSubjects() {
  return DEFAULT_ACADEMIC_SUBJECTS_SEED.map((s, idx) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    fullMarks: s.fullMarks,
    passMarks: s.passMarks,
    isOptional: Boolean(s.isOptional),
    classIds: [],
    classFullMarks: {},
    active: true,
    order: idx + 1,
  }));
}

function normalizeAcademicClassesList(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return createDefaultAcademicClasses();
  }
  const seen = new Set();
  const list = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const id = String(item.id || '').trim();
    const name = String(item.name || '').trim();
    if (!id || !name || seen.has(id)) return;
    seen.add(id);
    const orderNum = Number(item.order);
    list.push({
      id,
      name,
      gid: String(item.gid || '').trim(),
      order: Number.isFinite(orderNum) && orderNum > 0 ? orderNum : idx + 1,
      active: item.active !== false,
    });
  });
  return (list.length ? list : createDefaultAcademicClasses())
    .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
}

function normalizeAcademicSubjectsList(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return createDefaultAcademicSubjects();
  }
  const seen = new Set();
  const list = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const name = String(item.name || '').trim();
    if (!name) return;
    let id = String(item.id || '').trim();
    if (!id || seen.has(id)) {
      id = `sub_${idx + 1}`;
    }
    seen.add(id);
    const fmRaw = Number(bnToEnNumber(String(item.fullMarks ?? '100')));
    const fullMarks = Number.isFinite(fmRaw) && fmRaw >= 5 && fmRaw <= 500 ? Math.round(fmRaw) : 100;
    const pmRaw = Number(bnToEnNumber(String(item.passMarks ?? Math.ceil((fullMarks * 33) / 100))));
    const passMarks = Number.isFinite(pmRaw) && pmRaw >= 1 && pmRaw <= fullMarks
      ? Math.round(pmRaw)
      : Math.ceil((fullMarks * 33) / 100);
    const classIds = Array.isArray(item.classIds)
      ? Array.from(new Set(item.classIds.map((c) => String(c || '').trim()).filter(Boolean)))
      : [];
    const rawCfm = item.classFullMarks && typeof item.classFullMarks === 'object' ? item.classFullMarks : {};
    const classFullMarks = {};
    for (const [cid, val] of Object.entries(rawCfm)) {
      const n = Number(bnToEnNumber(String(val)));
      if (Number.isFinite(n) && n >= 5 && n <= 500) {
        classFullMarks[String(cid).trim()] = Math.round(n);
      }
    }
    const orderNum = Number(item.order);
    list.push({
      id,
      name,
      code: String(item.code || '').trim().slice(0, 30),
      fullMarks,
      passMarks,
      isOptional: Boolean(item.isOptional),
      classIds,
      classFullMarks,
      active: item.active !== false,
      order: Number.isFinite(orderNum) && orderNum > 0 ? orderNum : idx + 1,
    });
  });
  return (list.length ? list : createDefaultAcademicSubjects())
    .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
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
      academicClasses: normalizeAcademicClassesList(parsed.academicClasses),
      academicSubjects: normalizeAcademicSubjectsList(parsed.academicSubjects),
    };
  } catch (err) {
    console.warn('Could not read portal store, resetting defaults:', err.message);
    return createDefaultPortalStore();
  }
}

export function savePortalStore(data) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export function getEffectiveClassMap(portal) {
  const classes = Array.isArray(portal?.academicClasses) && portal.academicClasses.length > 0
    ? portal.academicClasses
    : createDefaultAcademicClasses();
  const sorted = classes
    .filter((c) => c && c.active !== false && String(c.id || '').trim() && String(c.name || '').trim())
    .slice()
    .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
  const map = {};
  for (const c of sorted) {
    const cname = String(c.name);
    map[String(c.id)] = {
      name: cname,
      label: /(?:শ্রেণি|শ্রেণী|বর্ষ)$/.test(cname) ? cname : `${cname} শ্রেণি`,
      gid: String(c.gid || ''),
      order: Number(c.order) || 999,
    };
  }
  return map;
}

export function getActiveAcademicSubjects(portal) {
  const subjects = Array.isArray(portal?.academicSubjects) && portal.academicSubjects.length > 0
    ? portal.academicSubjects
    : createDefaultAcademicSubjects();
  return subjects
    .filter((s) => s && s.active !== false && String(s.name || '').trim())
    .slice()
    .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
}

function normClassNameToken(raw) {
  return bnToEnNumber(String(raw || ''))
    .normalize('NFC')
    .replace(/য়/g, 'য়')
    .replace(/শ্রেণি|শ্রেণী/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function normalizeCurriculumSubjectKey(raw) {
  return bnToEnNumber(String(raw || ''))
    .normalize('NFC')
    .replace(/য়/g, 'য়')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function resolveAcademicClass(portal, classIdOrName) {
  const q = String(classIdOrName || '').trim();
  if (!q) return null;
  const classes = (Array.isArray(portal?.academicClasses) && portal.academicClasses.length > 0
    ? portal.academicClasses
    : createDefaultAcademicClasses())
    .filter((c) => c && c.active !== false && String(c.id || '').trim() && String(c.name || '').trim());

  const exact = classes.find((c) => String(c.id) === q);
  if (exact) return exact;

  const qNorm = normClassNameToken(q);
  if (!qNorm) return null;
  return classes.find((c) => normClassNameToken(c.id) === qNorm || normClassNameToken(c.name) === qNorm) || null;
}

export function getSubjectsForClass(portal, classId, className = '') {
  const classes = Array.isArray(portal?.academicClasses) && portal.academicClasses.length > 0
    ? portal.academicClasses
    : createDefaultAcademicClasses();
  let cid = String(classId || '').trim();
  if (!cid || !classes.some((c) => String(c.id) === cid)) {
    const resolved = resolveAcademicClass(portal, className || classId);
    if (resolved) cid = String(resolved.id);
  }

  const activeSubjects = getActiveAcademicSubjects(portal);
  return activeSubjects
    .filter((s) => {
      const cids = Array.isArray(s.classIds) ? s.classIds.map((x) => String(x || '').trim()).filter(Boolean) : [];
      if (!cid || cid === 'auto' || cids.length === 0) return true;
      return cids.includes(cid);
    })
    .map((s) => {
      const overrideFm = (cid && s.classFullMarks && Number(s.classFullMarks[cid]) >= 5)
        ? Math.round(Number(s.classFullMarks[cid]))
        : null;
      const baseFm = Number(s.fullMarks) >= 5 ? Math.round(Number(s.fullMarks)) : 100;
      const fullMarks = overrideFm || baseFm;
      const passMarks = overrideFm
        ? Math.max(1, Math.min(fullMarks, Math.ceil((fullMarks * 33) / 100)))
        : (Number(s.passMarks) >= 1 && Number(s.passMarks) <= fullMarks
            ? Math.round(Number(s.passMarks))
            : Math.ceil((fullMarks * 33) / 100));
      return {
        ...s,
        fullMarks,
        passMarks,
      };
    });
}
