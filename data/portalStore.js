import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initialNotices, allTeachersAndStaff, classMap as defaultClassMap, bnToEnNumber } from './seed.js';
import { readDataJson, writeDataJson } from './storagePaths.js';

const PORTAL_STORE_FILE = 'portal-store.json';
let memoryPortalStore = null;

const DEFAULT_ACADEMIC_SUBJECT_LIST = [
  { name: 'কুরআন মাজিদ ও তাজবিদ', code: '101', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'হাদিস শরিফ', code: '102', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'আকাইদ ও ফিকহ', code: '103', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'আরবি ১ম পত্র', code: '104', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'আরবি ২য় পত্র', code: '105', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'বাংলা ১ম পত্র', code: '106', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'বাংলা ২য় পত্র', code: '107', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'বাংলা', code: '108', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'ইংরেজি ১ম পত্র', code: '109', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'ইংরেজি ২য় পত্র', code: '110', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'ইংরেজি', code: '111', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'গণিত', code: '112', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'সাধারণ বিজ্ঞান', code: '113', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'ইসলামের ইতিহাস', code: '114', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'বাংলাদেশ ও বিশ্বপরিচয়', code: '115', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '116', fullMarks: 50, passMarks: 17, isOptional: false },
  { name: 'কৃষিশিক্ষা', code: '117', fullMarks: 100, passMarks: 33, isOptional: true },
  { name: 'গার্হস্থ্য অর্থনীতি', code: '118', fullMarks: 100, passMarks: 33, isOptional: true },
  { name: 'পদার্থবিজ্ঞান', code: '119', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'রসায়ন', code: '120', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'জীববিজ্ঞান', code: '121', fullMarks: 100, passMarks: 33, isOptional: false },
  { name: 'উচ্চতর গণিত', code: '122', fullMarks: 100, passMarks: 33, isOptional: true },
];

export function createDefaultAcademicClasses() {
  return Object.entries(defaultClassMap).map(([id, info], idx) => ({
    id: String(id),
    name: String(info?.name || id),
    gid: String(info?.gid || ''),
    active: true,
    order: idx + 1,
  }));
}

export function createDefaultAcademicSubjects() {
  return DEFAULT_ACADEMIC_SUBJECT_LIST.map((s, idx) => ({
    id: `sub_${idx + 1}`,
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

export function getEffectiveClassMap(portal) {
  const list = Array.isArray(portal?.academicClasses)
    ? portal.academicClasses
    : createDefaultAcademicClasses();
  const sorted = list
    .filter((c) => c && c.active !== false && String(c.name || '').trim() !== '')
    .slice()
    .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
  const out = {};
  for (const c of sorted) {
    out[String(c.id)] = {
      name: String(c.name).trim(),
      gid: String(c.gid || '').trim(),
    };
  }
  return out;
}

export function getActiveAcademicSubjects(portal) {
  const list = Array.isArray(portal?.academicSubjects)
    ? portal.academicSubjects
    : createDefaultAcademicSubjects();
  return list
    .filter((s) => s && s.active !== false && String(s.name || '').trim() !== '')
    .slice()
    .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
    .map((s) => ({
      id: String(s.id),
      name: String(s.name).trim(),
      code: String(s.code || '').trim(),
      fullMarks: Number(s.fullMarks) >= 5 && Number(s.fullMarks) <= 500 ? Number(s.fullMarks) : 100,
      passMarks: Number(s.passMarks) >= 1 ? Number(s.passMarks) : Math.ceil(((Number(s.fullMarks) || 100) * 33) / 100),
      isOptional: Boolean(s.isOptional),
      classIds: Array.isArray(s.classIds) ? s.classIds.map(String) : [],
      classFullMarks: s.classFullMarks && typeof s.classFullMarks === 'object' ? s.classFullMarks : {},
      order: Number(s.order) || 999,
      active: true,
    }));
}

export function getSubjectsForClass(portal, classId = '', className = '') {
  const cid = String(classId || '').trim();
  const cNameLow = bnToEnNumber(String(className || '')).trim().toLowerCase();
  const classes = Array.isArray(portal?.academicClasses) ? portal.academicClasses : createDefaultAcademicClasses();
  let resolvedCid = cid;
  if (!resolvedCid && cNameLow) {
    const foundCls = classes.find((c) => bnToEnNumber(String(c.name || '')).trim().toLowerCase() === cNameLow);
    if (foundCls) resolvedCid = String(foundCls.id);
  }
  const activeSubs = getActiveAcademicSubjects(portal);
  return activeSubs
    .filter((s) => {
      if (!s.classIds || s.classIds.length === 0) return true;
      if (resolvedCid && s.classIds.includes(resolvedCid)) return true;
      if (cid && s.classIds.includes(cid)) return true;
      return false;
    })
    .map((s) => {
      const overrideFm = resolvedCid && s.classFullMarks ? Number(s.classFullMarks[resolvedCid]) : 0;
      const fullMarks = overrideFm >= 5 && overrideFm <= 500 ? overrideFm : s.fullMarks;
      const passMarks = Math.round((fullMarks * (s.passMarks / (s.fullMarks || 100)))) || Math.ceil((fullMarks * 33) / 100);
      return {
        ...s,
        fullMarks,
        passMarks,
      };
    });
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
  if (memoryPortalStore) return memoryPortalStore;
  const defaults = createDefaultPortalStore();
  try {
    const parsed = readDataJson(PORTAL_STORE_FILE);
    if (!parsed || typeof parsed !== 'object') {
      writeDataJson(PORTAL_STORE_FILE, defaults);
      memoryPortalStore = defaults;
      return memoryPortalStore;
    }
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
    memoryPortalStore = {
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
      academicClasses: Array.isArray(parsed.academicClasses) ? parsed.academicClasses : defaults.academicClasses,
      academicSubjects: Array.isArray(parsed.academicSubjects) ? parsed.academicSubjects : defaults.academicSubjects,
    };
    return memoryPortalStore;
  } catch (err) {
    console.warn('Could not read portal store, resetting defaults:', err.message);
    memoryPortalStore = defaults;
    return memoryPortalStore;
  }
}

export function savePortalStore(data) {
  memoryPortalStore = data;
  writeDataJson(PORTAL_STORE_FILE, data);
  return memoryPortalStore;
}
