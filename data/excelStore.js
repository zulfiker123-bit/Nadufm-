import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import {
  bnToEnNumber,
  convertToBengali,
  getGradeInfo,
  isScienceGroupText,
  formatStudentNameWithGroup,
  getBoardExamType,
  parseSubjectPaperInfo,
  shouldAutoCombinePapers,
  pickOptionalSubjectIndex,
} from './seed.js';
import { getAcademicSubjectsForClass, resolveCurriculumSubjectMatch } from './portalStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.join(__dirname, 'excel-store.json');

function createDefaultStore() {
  return {
    students: {
      columns: [
        { key: 'roll', label: 'রোল' },
        { key: 'id', label: 'আইডি' },
        { key: 'name_bn', label: 'নাম (বাংলা)' },
        { key: 'name_en', label: 'নাম (ইংরেজি)' },
        { key: 'class_name', label: 'শ্রেণি' },
        { key: 'father_bn', label: 'পিতার নাম' },
        { key: 'mother_bn', label: 'মাতার নাম' },
        { key: 'dob', label: 'জন্ম তারিখ' },
        { key: 'mobile', label: 'মোবাইল' },
        { key: 'address', label: 'ঠিকানা' },
      ],
      mapping: {
        roll: 'roll',
        id: 'id',
        name_bn: 'name_bn',
        name_en: 'name_en',
        class_name: 'class_name',
        father_bn: 'father_bn',
        mother_bn: 'mother_bn',
        dob: 'dob',
        mobile: 'mobile',
        address: 'address',
      },
      rows: [],
      updatedAt: null,
    },
    results: {
      activeExamId: 'exam_class_6',
      exams: {
        exam_class_6: {
          id: 'exam_class_6',
          title: 'বার্ষিক পরীক্ষা - ষষ্ঠ শ্রেণি',
          classId: '6',
          className: 'ষষ্ঠ',
          examName: 'বার্ষিক পরীক্ষা',
          year: '২০২৬',
          passPercent: 33,
          maxPromoteFail: 0,
          promotionLabel: 'বিশেষ বিবেচনায় প্রমোটেড',
          columns: [
            { key: 'roll', label: 'রোল', isSubject: false, fullMarks: 0 },
            { key: 'name', label: 'শিক্ষার্থীর নাম', isSubject: false, fullMarks: 0 },
            { key: 'father', label: 'পিতার নাম', isSubject: false, fullMarks: 0 },
            { key: 'sub_quran', label: 'কুরআন মাজিদ (100)', isSubject: true, fullMarks: 100 },
            { key: 'sub_arabic', label: 'আরবি (100)', isSubject: true, fullMarks: 100 },
            { key: 'sub_bangla', label: 'বাংলা (100)', isSubject: true, fullMarks: 100 },
            { key: 'sub_english', label: 'ইংরেজি (100)', isSubject: true, fullMarks: 100 },
            { key: 'sub_math', label: 'গণিত (100)', isSubject: true, fullMarks: 100 },
          ],
          mapping: {
            roll: 'roll',
            name: 'name',
            father: 'father',
            id: '',
            group: '',
            optionalSubject: '',
          },
          rows: [],
          updatedAt: null,
        },
      },
    },
    documents: {
      title: 'সকল ডকুমেন্টস ডেটা শিট',
      columns: [
        { key: 'roll', label: 'রোল' },
        { key: 'reg_no', label: 'রেজিস্ট্রেশন নং' },
        { key: 'name_bn', label: 'শিক্ষার্থীর নাম' },
        { key: 'father_bn', label: 'পিতার নাম' },
        { key: 'mother_bn', label: 'মাতার নাম' },
        { key: 'class_name', label: 'শ্রেণি' },
        { key: 'session', label: 'শিক্ষাবর্ষ' },
        { key: 'dob', label: 'জন্ম তারিখ' },
        { key: 'gpa', label: 'জিপিএ' },
        { key: 'remark', label: 'মন্তব্য' },
      ],
      mapping: {
        roll: 'roll',
        reg_no: 'reg_no',
        name_bn: 'name_bn',
        father_bn: 'father_bn',
        mother_bn: 'mother_bn',
        class_name: 'class_name',
        session: 'session',
        dob: 'dob',
        gpa: 'gpa',
        remark: 'remark',
      },
      rows: [],
      updatedAt: null,
    },
  };
}

const BACKUPS_DIR = path.join(__dirname, 'backups');
const MAX_BACKUP_SNAPSHOTS = 30;
let memoryStore = null;
let backupsMetaCache = null;

function ensureBackupsDir() {
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

export function cleanRollValue(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const stripped = s.replace(/^[$৳€£¥]+\s*(?=[0-9০-৯])/, '');
  if (stripped !== s && /^[0-9০-৯]+\.[0০]{1,2}$/.test(stripped)) {
    return stripped.replace(/\.[0০]{1,2}$/, '');
  }
  return stripped;
}

function sanitizeTableRolls(table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return table;
  const cols = Array.isArray(table.columns) ? table.columns : [];
  const rollKey = table.mapping?.roll
    || cols.find((c) => !c.isSubject && /রোল|roll/i.test(`${c.label || ''} ${c.key || ''}`))?.key
    || '';
  const keys = new Set([rollKey, 'roll', 'রোল'].filter(Boolean));
  for (const row of table.rows) {
    if (!row || typeof row !== 'object') continue;
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
        row[k] = cleanRollValue(row[k]);
      }
    }
  }
  return table;
}

export function normalizeStoreShape(parsed) {
  const def = createDefaultStore();
  const parsedStudents = (parsed && typeof parsed.students === 'object' && parsed.students) || {};
  const parsedResults = (parsed && typeof parsed.results === 'object' && parsed.results) || {};
  const parsedDocs = (parsed && typeof parsed.documents === 'object' && parsed.documents) || {};
  const rawExams = (parsedResults.exams && typeof parsedResults.exams === 'object' && !Array.isArray(parsedResults.exams))
    ? parsedResults.exams
    : def.results.exams;
  const exams = {};
  for (const [k, ex] of Object.entries(rawExams)) {
    if (!ex || typeof ex !== 'object') continue;
    const id = String(ex.id || k);
    exams[id] = sanitizeTableRolls({
      ...ex,
      id,
      columns: Array.isArray(ex.columns) ? ex.columns : [],
      mapping: (ex.mapping && typeof ex.mapping === 'object') ? ex.mapping : {},
      rows: Array.isArray(ex.rows) ? ex.rows : [],
    });
  }
  const examIds = Object.keys(exams);
  const activeExamId = (parsedResults.activeExamId && exams[parsedResults.activeExamId])
    ? parsedResults.activeExamId
    : (examIds[0] || def.results.activeExamId);

  return {
    ...def,
    ...parsed,
    students: sanitizeTableRolls({
      ...def.students,
      ...parsedStudents,
      columns: Array.isArray(parsedStudents.columns) ? parsedStudents.columns : def.students.columns,
      mapping: { ...def.students.mapping, ...(parsedStudents.mapping || {}) },
      rows: Array.isArray(parsedStudents.rows) ? parsedStudents.rows : [],
    }),
    results: {
      ...def.results,
      ...parsedResults,
      activeExamId,
      exams: examIds.length ? exams : def.results.exams,
    },
    documents: sanitizeTableRolls({
      ...def.documents,
      ...parsedDocs,
      columns: Array.isArray(parsedDocs.columns) ? parsedDocs.columns : def.documents.columns,
      mapping: { ...def.documents.mapping, ...(parsedDocs.mapping || {}) },
      rows: Array.isArray(parsedDocs.rows) ? parsedDocs.rows : [],
    }),
  };
}

function stripComputedFromStore(store) {
  const cleanExams = {};
  for (const [id, ex] of Object.entries(store?.results?.exams || {})) {
    if (!ex || typeof ex !== 'object') continue;
    const copy = { ...ex };
    delete copy.computed;
    cleanExams[id] = copy;
  }
  return {
    students: store.students,
    results: {
      activeExamId: store.results?.activeExamId || '',
      exams: cleanExams,
    },
    documents: store.documents,
  };
}

export function getStoreBackupStats(store) {
  const examsList = Object.values(store?.results?.exams || {});
  const nonEmptyExams = examsList.filter((ex) => Array.isArray(ex.rows) && ex.rows.length > 0);
  const totalResultRows = nonEmptyExams.reduce((acc, ex) => acc + ex.rows.length, 0);
  const studentCount = Array.isArray(store?.students?.rows) ? store.students.rows.length : 0;
  return {
    examCount: examsList.length,
    nonEmptyExamCount: nonEmptyExams.length,
    studentCount,
    totalResultRows,
  };
}

export function loadExcelStore() {
  if (memoryStore) return memoryStore;
  const def = createDefaultStore();
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      memoryStore = normalizeStoreShape(parsed);
      return memoryStore;
    }
  } catch (err) {
    console.warn('Could not read excel-store.json, initializing fresh store:', err.message);
  }
  memoryStore = def;
  return memoryStore;
}

export function saveExcelStore(store) {
  memoryStore = normalizeStoreShape(store);
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(stripComputedFromStore(memoryStore), null, 2), 'utf8');
  } catch (err) {
    console.warn('Failed to persist excel-store.json:', err.message);
  }
  return memoryStore;
}

function readBackupMetasFromDisk() {
  try {
    ensureBackupsDir();
    const files = fs.readdirSync(BACKUPS_DIR).filter((f) => f.endsWith('.json'));
    const metas = [];
    for (const f of files) {
      const fullPath = path.join(BACKUPS_DIR, f);
      try {
        const stat = fs.statSync(fullPath);
        const raw = fs.readFileSync(fullPath, 'utf8');
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || !parsed.store) continue;
        const id = String(parsed.id || f.replace(/\.json$/, ''));
        const stats = parsed.stats || getStoreBackupStats(parsed.store);
        metas.push({
          id,
          label: String(parsed.label || 'ম্যানুয়াল ব্যাকআপ'),
          createdAt: String(parsed.createdAt || stat.mtime.toISOString()),
          autoReason: String(parsed.autoReason || ''),
          examCount: Number(stats.examCount || 0),
          nonEmptyExamCount: Number(stats.nonEmptyExamCount || 0),
          studentCount: Number(stats.studentCount || 0),
          totalResultRows: Number(stats.totalResultRows || 0),
          sizeKb: Math.max(1, Math.round((stat.size / 1024) * 10) / 10),
        });
      } catch {
        // Skip malformed backup file
      }
    }
    metas.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return metas;
  } catch {
    return [];
  }
}

export function listBackups() {
  if (!backupsMetaCache) {
    backupsMetaCache = readBackupMetasFromDisk();
  }
  return backupsMetaCache.slice();
}

function validateBackupId(backupId) {
  const id = String(backupId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
    throw new Error('অবৈধ ব্যাকআপ আইডি।');
  }
  return id;
}

export function createBackupSnapshot(store, { label = '', autoReason = '' } = {}) {
  ensureBackupsDir();
  const now = new Date().toISOString();
  const id = `bak_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanStore = stripComputedFromStore(normalizeStoreShape(store));
  const stats = getStoreBackupStats(cleanStore);
  const resolvedLabel = String(label || '').trim()
    || (autoReason === 'pre-restore'
      ? 'রিস্টোরের আগের অটো-ব্যাকআপ'
      : `পূর্ণ রেজাল্ট ও ডেটা ব্যাকআপ (${stats.nonEmptyExamCount} শ্রেণি)`);

  const payload = {
    version: 1,
    id,
    label: resolvedLabel,
    createdAt: now,
    autoReason: String(autoReason || ''),
    stats,
    store: cleanStore,
  };
  const jsonStr = JSON.stringify(payload, null, 2);
  const filePath = path.join(BACKUPS_DIR, `${id}.json`);
  fs.writeFileSync(filePath, jsonStr, 'utf8');

  const meta = {
    id,
    label: resolvedLabel,
    createdAt: now,
    autoReason: payload.autoReason,
    ...stats,
    sizeKb: Math.max(1, Math.round((Buffer.byteLength(jsonStr, 'utf8') / 1024) * 10) / 10),
  };

  const current = listBackups();
  current.unshift(meta);
  while (current.length > MAX_BACKUP_SNAPSHOTS) {
    const removed = current.pop();
    if (removed && removed.id) {
      try {
        const rmPath = path.join(BACKUPS_DIR, `${validateBackupId(removed.id)}.json`);
        if (fs.existsSync(rmPath)) fs.unlinkSync(rmPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
  backupsMetaCache = current;
  return { backup: meta, backups: listBackups() };
}

export function restoreBackupSnapshot(backupId) {
  const id = validateBackupId(backupId);
  ensureBackupsDir();
  const filePath = path.join(BACKUPS_DIR, `${id}.json`);
  if (!fs.existsSync(filePath)) {
    throw new Error('নির্বাচিত ব্যাকআপটি পাওয়া যায়নি।');
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!parsed || !parsed.store || typeof parsed.store !== 'object') {
    throw new Error('ব্যাকআপ ফাইলের গঠন সঠিক নয়।');
  }
  const currentStore = loadExcelStore();
  createBackupSnapshot(currentStore, {
    label: 'রিস্টোরের আগের অটো-ব্যাকআপ',
    autoReason: 'pre-restore',
  });
  const saved = saveExcelStore(parsed.store);
  return {
    restoredLabel: String(parsed.label || id),
    store: saved,
    backups: listBackups(),
  };
}

export function restoreBackupFromData(parsedPayload) {
  if (!parsedPayload || typeof parsedPayload !== 'object') {
    throw new Error('অবৈধ ব্যাকআপ ফাইল।');
  }
  const candidateStore = (parsedPayload.store && typeof parsedPayload.store === 'object')
    ? parsedPayload.store
    : parsedPayload;
  if (!candidateStore.results || typeof candidateStore.results !== 'object' || !candidateStore.results.exams) {
    throw new Error('ব্যাকআপ ফাইলে পরীক্ষার রেজাল্ট ডেটা পাওয়া যায়নি।');
  }
  const currentStore = loadExcelStore();
  createBackupSnapshot(currentStore, {
    label: 'ফাইল রিস্টোরের আগের অটো-ব্যাকআপ',
    autoReason: 'pre-restore',
  });
  const saved = saveExcelStore(candidateStore);
  return {
    restoredLabel: String(parsedPayload.label || 'আপলোডকৃত ব্যাকআপ ফাইল'),
    store: saved,
    backups: listBackups(),
  };
}

export function deleteBackupSnapshot(backupId) {
  const id = validateBackupId(backupId);
  ensureBackupsDir();
  const filePath = path.join(BACKUPS_DIR, `${id}.json`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  backupsMetaCache = listBackups().filter((b) => b.id !== id);
  return listBackups();
}

export function exportPortableBackupObject(store) {
  const cleanStore = stripComputedFromStore(normalizeStoreShape(store));
  const stats = getStoreBackupStats(cleanStore);
  return {
    app: 'NADUFM Result & Student Backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    stats,
    store: cleanStore,
  };
}

function makeColumnKey(label, index, usedKeys) {
  const base = String(label || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || `col_${index + 1}`;
  let key = base;
  let n = 2;
  while (usedKeys.has(key)) {
    key = `${base}_${n++}`;
  }
  usedKeys.add(key);
  return key;
}

function decodeTextBuffer(buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.slice(2).toString('utf16le');
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = Buffer.allocUnsafe(buffer.length - 2);
    for (let i = 2; i + 1 < buffer.length; i += 2) {
      swapped[i - 2] = buffer[i + 1];
      swapped[i - 1] = buffer[i];
    }
    return swapped.toString('utf16le');
  }
  let text = buffer.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  return text;
}

function isBinarySpreadsheetBuffer(buffer, filename = '') {
  if (!buffer || buffer.length < 4) return false;
  // ZIP (.xlsx, .xlsm, .ods) starts with PK\x03\x04
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return true;
  }
  // Legacy OLE2 (.xls) starts with D0 CF 11 E0
  if (buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0) {
    return true;
  }
  const ext = String(filename || '').toLowerCase();
  if (ext.endsWith('.csv') || ext.endsWith('.tsv') || ext.endsWith('.txt')) {
    return false;
  }
  return false;
}

function findHeaderRowIndex(nonEmptyRows) {
  if (nonEmptyRows.length <= 1) return 0;
  const countFilled = (row) => row.filter((c) => String(c ?? '').trim() !== '').length;
  const maxCheck = Math.min(8, nonEmptyRows.length - 1);
  const firstCount = countFilled(nonEmptyRows[0]);
  const headerKeywords = /রোল|নাম|roll|name|id|আইডি|শ্রেণি|class|subject|বিষয়|পিতা|father|reg|gpa/i;

  if (firstCount <= 1) {
    for (let i = 1; i <= maxCheck; i++) {
      if (countFilled(nonEmptyRows[i]) >= 2) {
        return i;
      }
    }
  }

  // Also check if row 0 has far fewer columns than a multi-column header row right below it
  let bestIdx = 0;
  let bestScore = firstCount + (nonEmptyRows[0].some((c) => headerKeywords.test(String(c || ''))) ? 3 : 0);
  for (let i = 1; i <= Math.min(4, nonEmptyRows.length - 1); i++) {
    const filled = countFilled(nonEmptyRows[i]);
    const kwBonus = nonEmptyRows[i].some((c) => headerKeywords.test(String(c || ''))) ? 3 : 0;
    const score = filled + kwBonus;
    if (filled >= 3 && firstCount <= 2 && score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function parseExcelBuffer(buffer, filename = '', options = {}) {
  if (!buffer || buffer.length === 0) {
    throw new Error('আপলোডকৃত ফাইলটি খালি।');
  }

  let wb;
  if (isBinarySpreadsheetBuffer(buffer, filename)) {
    wb = XLSX.read(buffer, { type: 'buffer', cellDates: false, cellStyles: true });
  } else {
    const text = decodeTextBuffer(buffer);
    wb = XLSX.read(text, { type: 'string', cellDates: false });
  }

  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('এক্সেল ফাইলে কোনো শিট পাওয়া যায়নি।');
  }
  const ws = wb.Sheets[sheetName];
  const wsCols = Array.isArray(ws['!cols']) ? ws['!cols'] : [];
  const startCol = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.c : 0;
  const isHiddenCol = (matrixColIdx) => {
    const meta = wsCols[startCol + matrixColIdx];
    if (!meta) return false;
    return meta.hidden === true || meta.wpx === 0 || meta.wch === 0 || meta.width === 0;
  };
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });

  // Trim rows that have no non-empty values in visible columns
  const nonEmpty = matrix.filter(
    (row) => Array.isArray(row) && row.some((cell, cIdx) => !isHiddenCol(cIdx) && String(cell ?? '').trim() !== '')
  );

  if (nonEmpty.length === 0) {
    throw new Error('এক্সেল শিটে কোনো তথ্য পাওয়া যায়নি।');
  }

  const visibleNonEmpty = nonEmpty.map((row) => row.filter((_, cIdx) => !isHiddenCol(cIdx)));
  const headerIdx = findHeaderRowIndex(visibleNonEmpty);
  const headerRow = nonEmpty[headerIdx];
  const dataSlice = nonEmpty.slice(headerIdx + 1);

  // Determine rightmost visible column index that actually contains any non-empty cell
  let lastUsedCol = -1;
  for (const r of [headerRow, ...dataSlice]) {
    for (let c = r.length - 1; c > lastUsedCol; c--) {
      if (isHiddenCol(c)) continue;
      if (String(r[c] ?? '').trim() !== '') {
        lastUsedCol = c;
        break;
      }
    }
  }
  const maxCols = Math.max(0, lastUsedCol + 1);

  const usedKeys = new Set();
  const columns = [];
  const sourceColIndices = [];
  const skipEmptyHeaders = Boolean(options.skipEmptyHeaderColumns);

  for (let i = 0; i < maxCols; i++) {
    if (isHiddenCol(i)) continue;
    const rawLabel = String(headerRow[i] ?? '').trim();
    if (skipEmptyHeaders && !rawLabel) continue;
    if (!rawLabel && !dataSlice.some((r) => String(r[i] ?? '').trim() !== '')) continue;
    const label = rawLabel || `কলাম ${columns.length + 1}`;
    const key = makeColumnKey(label, columns.length, usedKeys);
    sourceColIndices.push(i);
    columns.push({ key, label });
  }

  if (columns.length === 0) {
    throw new Error('এক্সেল শিটে কোনো দৃশ্যমান হেডার কলাম পাওয়া যায়নি।');
  }

  const rows = dataSlice.map((r, rowIdx) => {
    const obj = { _id: `row_${Date.now()}_${rowIdx}` };
    columns.forEach((col, colIdx) => {
      const sourceIdx = sourceColIndices[colIdx];
      const rawCell = String(r[sourceIdx] ?? '').trim();
      const isRollCol = /রোল|roll/i.test(`${col.label || ''} ${col.key || ''}`);
      obj[col.key] = isRollCol ? cleanRollValue(rawCell) : rawCell;
    });
    return obj;
  });

  return { sheetName, columns, rows };
}

export function autoDetectStudentMapping(columns) {
  const nonMarkCols = columns.filter(
    (c) => !/\(\s*[0-9০-৯]+(?:\.[0-9০-৯]+)?\s*\)/.test(String(c.label || ''))
  );
  const pool = nonMarkCols.length > 0 ? nonMarkCols : columns;
  const findKey = (patterns, exclude = []) => {
    const found = pool.find((c) => {
      const text = `${c.label} ${c.key}`.toLowerCase();
      if (exclude.some((ex) => text.includes(ex))) return false;
      return patterns.some((p) => text.includes(p));
    });
    return found ? found.key : '';
  };

  return {
    roll: findKey(['রোল', 'roll']),
    id: findKey(['আইডি', 'uid', 'student id', 'student_id']),
    name_bn: findKey(['নাম (বাংলা)', 'শিক্ষার্থীর নাম', 'বাংলা নাম', 'name_bn', 'student name', 'নাম', 'name'], ['পিতা', 'মাতা', 'father', 'mother', 'ইংরেজি', 'english']),
    name_en: findKey(['নাম (ইংরেজি)', 'english name', 'name_en']),
    class_name: findKey(['শ্রেণি', 'শ্রেণী', 'class']),
    group: findKey(['বিভাগ', 'গ্রুপ', 'group', 'department', 'dept', 'stream', 'division', 'শাখা', 'branch']),
    optionalSubject: findKey(['৪র্থ বিষয়', '৪র্থ বিষয়', 'ঐচ্ছিক বিষয়', 'ঐচ্ছিক বিষয়', 'optional subject', '4th subject', 'অতিরিক্ত বিষয়']),
    father_bn: findKey(['পিতা', 'বাবা', 'father']),
    mother_bn: findKey(['মাতা', 'মা', 'mother']),
    dob: findKey(['জন্ম তারিখ', 'dob', 'birth']),
    reg_no: findKey(['রেজিস্ট্রেশন', 'রেজি নং', 'নিবন্ধন', 'reg_no', 'registration'], ['ইংরেজি']),
    session: findKey(['শিক্ষাবর্ষ', 'সেশন', 'session', 'year']),
    mobile: findKey(['মোবাইল', 'ফোন', 'mobile', 'phone']),
    address: findKey(['ঠিকানা', 'গ্রাম', 'address', 'village']),
    blood: findKey(['রক্ত', 'blood']),
    photo: findKey(['ছবি', 'photo', 'image', 'pic']),
    gpa: findKey(['gpa', 'জিপিএ']),
    remark: findKey(['মন্তব্য', 'remark', 'character']),
  };
}

export function extractFullMarksFromLabel(label) {
  const withoutOpt = String(label || '').replace(/\(\s*(?:4th|৪র্থ|ঐচ্ছিক|optional|opt|অতিরিক্ত|extra)\s*\)/gi, '');
  const normalized = bnToEnNumber(withoutOpt);
  const match = normalized.match(/\((\d+(?:\.\d+)?)\)/);
  if (match) return parseFloat(match[1]);
  return 100;
}

export function detectResultColumns(columns) {
  const exactInfoWords = new Set([
    'roll', 'রোল', 'রোল নং', 'রোল নম্বর',
    'name', 'নাম', 'শিক্ষার্থীর নাম', 'নাম (বাংলা)', 'নাম (ইংরেজি)', 'student name',
    'id', 'আইডি', 'স্টুডেন্ট আইডি', 'student id', 'uid',
    'father', 'পিতা', 'পিতার নাম', 'father name',
    'mother', 'মাতা', 'মাতার নাম', 'mother name',
    'class', 'শ্রেণি', 'শ্রেণী', 'section', 'শাখা',
    'group', 'বিভাগ', 'গ্রুপ', 'department', 'dept', 'division', 'stream', 'branch',
    '4th subject', 'optional subject', '৪র্থ বিষয়', '৪র্থ বিষয়', 'ঐচ্ছিক বিষয়', 'ঐচ্ছিক বিষয়', 'অতিরিক্ত বিষয়', 'অতিরিক্ত বিষয়',
    'mobile', 'মোবাইল', 'ফোন', 'phone',
    'reg', 'reg no', 'registration', 'রেজি', 'রেজি নং', 'রেজিস্ট্রেশন', 'রেজিস্ট্রেশন নং',
    'sl', 'serial', 'ক্রম', 'ক্রমিক', 'ক্রমিক নং', 'মন্তব্য', 'remark', 'remarks', 'note',
    'মোট', 'মোট নম্বর', 'মোট প্রাপ্ত নম্বর', 'প্রাপ্ত নম্বর', 'পূর্ণমান', 'শতকরা', 'গড়', 'গড়',
    'total', 'total marks', 'obtained', 'full marks', 'percentage', 'pct',
    'gpa', 'জিপিএ', 'চূড়ান্ত gpa', 'চূড়ান্ত gpa', 'gpa (৪র্থ ছাড়া)',
    'grade', 'গ্রেড', 'letter grade', 'lg', 'gp',
    'merit', 'merit rank', 'মেধাক্রম', 'মেধা', 'স্থান', 'rank', 'position',
    'result', 'ফলাফল', 'status', 'ফেল বিষয়', 'ফেল বিষয়', 'fail count',
    'dob', 'জন্ম তারিখ', 'birth', 'blood', 'রক্ত', 'রক্তের গ্রুপ',
    'address', 'ঠিকানা', 'session', 'শিক্ষাবর্ষ', 'year', 'সাল', 'বর্ষ', 'photo', 'ছবি',
  ]);
  return columns.map((col) => {
    const rawLabel = String(col.label || '');
    const cleanLower = cleanSubjectTitle(rawLabel).toLowerCase();
    const keyLower = String(col.key || '').toLowerCase();
    const withoutOpt = rawLabel.replace(/\(\s*(?:4th|৪র্থ|ঐচ্ছিক|optional|opt|অতিরিক্ত|extra)\s*\)/gi, '');
    const hasMarksInParens = /\(\s*[0-9০-৯]+(?:\.[0-9০-৯]+)?\s*\)/.test(withoutOpt);
    const isAutoPlaceholder = /^(?:কলাম|column|col)\s*[0-9০-৯]+$/i.test(cleanLower);
    const isInfo = !hasMarksInParens && (
      isAutoPlaceholder ||
      exactInfoWords.has(cleanLower) ||
      exactInfoWords.has(keyLower) ||
      cleanLower.includes('পিতার নাম') ||
      cleanLower.includes('মাতার নাম') ||
      cleanLower.includes('শিক্ষার্থীর নাম') ||
      cleanLower.includes('রোল') ||
      cleanLower.includes('রেজিস্ট্রেশন') ||
      cleanLower.includes('মোবাইল') ||
      cleanLower.includes('বিভাগ') ||
      cleanLower.includes('গ্রুপ') ||
      cleanLower.includes('৪র্থ বিষয়') ||
      cleanLower.includes('৪র্থ বিষয়') ||
      cleanLower.includes('ঐচ্ছিক বিষয়') ||
      cleanLower.includes('ঐচ্ছিক বিষয়') ||
      cleanLower.includes('optional subject') ||
      cleanLower.includes('4th subject') ||
      cleanLower.includes('মোট প্রাপ্ত') ||
      cleanLower.includes('মোট নম্বর') ||
      cleanLower.includes('পূর্ণমান') ||
      cleanLower.includes('শতকরা') ||
      cleanLower.includes('মেধাক্রম') ||
      cleanLower.includes('ফেল বিষয়') ||
      cleanLower.includes('ফেল বিষয়') ||
      cleanLower.includes('ফলাফল') ||
      cleanLower.includes('চূড়ান্ত gpa') ||
      cleanLower.includes('চূড়ান্ত gpa') ||
      cleanLower.includes('জন্ম তারিখ') ||
      cleanLower.includes('শিক্ষাবর্ষ') ||
      cleanLower.includes('রক্তের গ্রুপ') ||
      cleanLower.includes('ঠিকানা') ||
      /(?:^|\b)(roll|name|father|mother|class|section|group|department|dept|division|stream|mobile|phone|reg_no|registration|total|obtained|full_marks|percentage|pct|gpa|grade|merit|rank|position|result|status|fail_count|dob|blood|address|session|year|photo)(?:\b|$)/i.test(cleanLower)
    );
    const fullMarks = isInfo ? 0 : extractFullMarksFromLabel(rawLabel);
    const isOptional = !isInfo && /\(\s*(?:4th|৪র্থ|ঐচ্ছিক|optional|opt|অতিরিক্ত|extra)\s*\)/i.test(rawLabel);
    const existingPassMarks = Number(col.passMarks) > 0 ? Number(col.passMarks) : 0;
    return {
      key: col.key,
      label: col.label,
      isSubject: !isInfo,
      fullMarks: fullMarks > 0 ? fullMarks : 100,
      passMarks: isInfo ? 0 : existingPassMarks,
      isOptional,
    };
  });
}

export function buildResultColumnsFromCurriculum(portal, classId = '') {
  const baseCols = [
    { key: 'roll', label: 'রোল', isSubject: false, fullMarks: 0, passMarks: 0, isOptional: false },
    { key: 'name', label: 'শিক্ষার্থীর নাম', isSubject: false, fullMarks: 0, passMarks: 0, isOptional: false },
    { key: 'father', label: 'পিতার নাম', isSubject: false, fullMarks: 0, passMarks: 0, isOptional: false },
    { key: 'group', label: 'বিভাগ', isSubject: false, fullMarks: 0, passMarks: 0, isOptional: false },
  ];
  const subjects = getAcademicSubjectsForClass(portal, classId, { activeOnly: true });
  const usedKeys = new Set(baseCols.map((c) => c.key));
  const subCols = subjects.map((sub, idx) => {
    let key = String(sub.id || `sub_${idx + 1}`).replace(/[^a-zA-Z0-9_]/g, '_') || `sub_${idx + 1}`;
    while (usedKeys.has(key)) key = `${key}_${idx + 1}`;
    usedKeys.add(key);
    const fm = Number(sub.resolvedFullMarks || sub.fullMarks) || 100;
    const pm = Number(sub.resolvedPassMarks || sub.passMarks) || Math.ceil((fm * 33) / 100);
    const optTag = sub.isOptional ? ' (ঐচ্ছিক)' : '';
    return {
      key,
      label: `${sub.name} (${fm})${optTag}`,
      isSubject: true,
      fullMarks: fm,
      passMarks: pm,
      isOptional: Boolean(sub.isOptional),
      curriculumId: sub.id,
    };
  });
  return [...baseCols, ...subCols];
}

export function cleanSubjectTitle(label) {
  return String(label || '').replace(/\s*\([^)]*\)/g, '').replace(/\+/g, '').trim();
}

const SCIENCE_SUBJECT_RE = /পদার্থ|রসায়ন|রসায়ন|জীব\s*বিজ্ঞান|জীববিজ্ঞান|উচ্চতর\s*গণিত|physics|chemistry|biology|higher\s*math/i;
const EXPLICIT_NON_SCIENCE_RE = /সাধারণ|মানবিক|ব্যবসায়|ব্যবসায়|বাণিজ্য|arts|humanities|commerce|general|মুজাব্বিদ|হিফজ/i;

export function buildCombinedSubjectUnits(subjectCols, boardType = '') {
  const infos = subjectCols.map((sub) => ({
    sub,
    info: parseSubjectPaperInfo(sub.label),
  }));
  const used = new Set();
  const units = [];

  for (let i = 0; i < infos.length; i++) {
    if (used.has(i)) continue;
    const cur = infos[i];
    let partnerIdx = -1;
    let isQuranHadithPair = false;

    if (cur.info.hasPlus && i + 1 < infos.length && !used.has(i + 1)) {
      partnerIdx = i + 1;
    } else if (boardType && (cur.info.paper === 1 || cur.info.paper === 2)) {
      for (let j = i + 1; j < infos.length; j++) {
        if (used.has(j)) continue;
        const cand = infos[j];
        if (cur.info.paper === 1 && cand.info.paper === 2 && shouldAutoCombinePapers(boardType, cur.info, cand.info)) {
          partnerIdx = j;
          break;
        }
        if (cur.info.paper === 2 && cand.info.paper === 1 && shouldAutoCombinePapers(boardType, cand.info, cur.info)) {
          partnerIdx = j;
          break;
        }
      }
    }

    if (partnerIdx < 0 && boardType === 'dakhil' && (cur.info.isQuranOnly || cur.info.isHadithOnly)) {
      for (let j = i + 1; j < infos.length; j++) {
        if (used.has(j)) continue;
        const cand = infos[j];
        if ((cur.info.isQuranOnly && cand.info.isHadithOnly) || (cur.info.isHadithOnly && cand.info.isQuranOnly)) {
          partnerIdx = j;
          isQuranHadithPair = true;
          break;
        }
      }
    }

    if (partnerIdx >= 0) {
      used.add(i);
      used.add(partnerIdx);
      const partner = infos[partnerIdx];
      let first;
      let second;
      if (isQuranHadithPair) {
        first = cur.info.isQuranOnly ? cur : partner;
        second = first === cur ? partner : cur;
      } else {
        first = (cur.info.paper === 2 && partner.info.paper === 1) ? partner : cur;
        second = first === cur ? partner : cur;
      }
      const baseTitle = first.info.baseTitle || cleanSubjectTitle(first.sub.label);
      units.push({
        type: 'combined',
        first: first.sub,
        second: second.sub,
        combinedName: isQuranHadithPair ? 'কুরআন ও হাদীস শরীফ' : `${baseTitle} (১ম ও ২য় পত্র)`,
        single1Name: cleanSubjectTitle(first.sub.label),
        single2Name: cleanSubjectTitle(second.sub.label),
        isOptionalTagged: Boolean(first.sub.isOptional || second.sub.isOptional || first.info.isOptionalTagged || second.info.isOptionalTagged),
      });
    } else {
      used.add(i);
      units.push({
        type: 'single',
        sub: cur.sub,
        name: cleanSubjectTitle(cur.sub.label),
        isOptionalTagged: Boolean(cur.sub.isOptional || cur.info.isOptionalTagged),
      });
    }
  }

  return units;
}

function evaluateSinglePaperValue(rawVal, fm, passPercent, customPassMarks = 0) {
  const upper = rawVal.toUpperCase();
  const isAbsent = upper === 'A' || upper === 'ABS' || upper === 'ABSENT' || rawVal === 'অনুপস্থিত';
  let mark = 0;
  let isFail = false;

  if (isAbsent) {
    isFail = true;
  } else {
    const parsed = parseFloat(bnToEnNumber(rawVal));
    mark = Number.isNaN(parsed) ? 0 : parsed;
    if (Number(customPassMarks) > 0) {
      if (Math.round(mark * 10000) < Math.round(Number(customPassMarks) * 10000)) {
        isFail = true;
      }
    } else if (Math.round(mark * 10000) < Math.round(fm * passPercent * 100)) {
      isFail = true;
    }
  }
  return { isAbsent, mark, isFail };
}

function getColumnEffectivePassMarks(subCol, exam, portalOrSubjects, fm) {
  const colFm = Number(fm) > 0 ? Number(fm) : (Number(subCol?.fullMarks) > 0 ? Number(subCol.fullMarks) : 100);
  const colPm = Number(subCol?.passMarks);
  let match = null;
  if (portalOrSubjects) {
    const portalLike = Array.isArray(portalOrSubjects)
      ? { academicSubjects: portalOrSubjects }
      : portalOrSubjects;
    match = resolveCurriculumSubjectMatch(portalLike, exam?.classId || '', subCol?.label || '');
  }
  const matchFm = Number(match?.resolvedFullMarks) > 0 ? Number(match.resolvedFullMarks) : 0;
  const matchPm = Number(match?.resolvedPassMarks) > 0 ? Number(match.resolvedPassMarks) : 0;
  const matchesCurrExact = Boolean(match && matchFm === colFm && matchPm === colPm);

  if (Number.isFinite(colPm) && colPm > 0) {
    if (colPm > colFm) return 0;
    if (!matchesCurrExact && matchFm > 0 && colFm !== matchFm && colPm === matchPm) return 0;
    if (!matchesCurrExact && colPm === 33 && colFm < 100) return 0;
    return colPm;
  }
  if (match && matchPm > 0 && matchFm === colFm) {
    return matchPm;
  }
  return 0;
}

export function computeResultSheet(exam, portalOrSubjects = null) {
  const passPercent = Number(exam.passPercent) > 0 ? Number(exam.passPercent) : 33;
  const maxPromoteFail = Number(exam.maxPromoteFail) || 0;
  const promotionLabel = String(exam.promotionLabel || 'বিশেষ বিবেচনায় প্রমোটেড');
  const boardType = getBoardExamType(exam.classId, exam.className);
  const isBoardExam = boardType === 'dakhil' || boardType === 'alim';
  const columns = Array.isArray(exam.columns) ? exam.columns : [];
  const subjectCols = columns.filter((c) => c.isSubject);
  const subjectUnits = buildCombinedSubjectUnits(subjectCols, boardType);
  const mapping = exam.mapping || {};
  const rows = Array.isArray(exam.rows) ? exam.rows : [];
  const fallbackGroupCol = mapping.group
    || columns.find((c) => !c.isSubject && /বিভাগ|গ্রুপ|group|department|dept|stream|division/i.test(`${c.label} ${c.key}`))?.key
    || '';
  const fallbackOptionalCol = mapping.optionalSubject
    || columns.find((c) => !c.isSubject && /৪র্থ\s*বিষয়|৪র্থ\s*বিষয়|ঐচ্ছিক\s*বিষয়|ঐচ্ছিক\s*বিষয়|4th\s*subject|optional\s*subject/i.test(`${c.label} ${c.key}`))?.key
    || '';

  const evaluated = rows.map((row, idx) => {
    const roll = cleanRollValue(
      (mapping.roll ? row[mapping.roll] : undefined) ?? row.roll ?? row['রোল'] ?? ''
    ) || String(idx + 1);
    const name = String(
      (mapping.name ? row[mapping.name] : undefined) ?? row.name ?? row.name_bn ?? row['নাম'] ?? row['শিক্ষার্থীর নাম'] ?? ''
    ).trim();
    const father = String(
      (mapping.father ? row[mapping.father] : undefined) ?? row.father ?? row.father_bn ?? row['পিতার নাম'] ?? row['পিতা'] ?? ''
    ).trim();
    const studentId = String(
      (mapping.id ? row[mapping.id] : undefined) ?? row.id ?? row.reg_no ?? row['আইডি'] ?? ''
    ).trim();
    const rawGroup = fallbackGroupCol
      ? String(row[fallbackGroupCol] ?? '').trim()
      : String(row.group || row['বিভাগ'] || '').trim();
    const explicitOptionalText = fallbackOptionalCol
      ? String(row[fallbackOptionalCol] ?? '').trim()
      : String(row.optionalSubject || row['৪র্থ বিষয়'] || '').trim();

    let totalObtained = 0;
    let totalFullMarks = 0;
    let absentSubjects = 0;
    let hasScienceSubject = false;
    const subjects = [];

    const pushSingleSubject = (subCol, subName, rawVal, isOptTag) => {
      const fm = Number(subCol.fullMarks) > 0 ? Number(subCol.fullMarks) : 100;
      const customPm = getColumnEffectivePassMarks(subCol, exam, portalOrSubjects, fm);
      if (SCIENCE_SUBJECT_RE.test(String(subCol.label || ''))) {
        hasScienceSubject = true;
      }
      const { isAbsent, mark, isFail } = evaluateSinglePaperValue(rawVal, fm, passPercent, customPm);
      if (isAbsent) absentSubjects++;
      const [lg, gp] = getGradeInfo(mark, fm, isFail);
      totalObtained += mark;
      totalFullMarks += fm;

      subjects.push({
        key: subCol.key,
        keys: [subCol.key],
        name: subName,
        fullMarks: fm,
        passMarks: customPm > 0 ? customPm : Math.ceil((fm * passPercent) / 100),
        rawVal,
        obtained: isAbsent ? 'Abs' : convertToBengali(mark),
        numericMark: Math.round(mark * 100) / 100,
        averageMark: Math.round(mark * 100) / 100,
        isAbsent,
        isFail,
        grade: lg,
        gp,
        isCombined: false,
        isOptionalTagged: Boolean(isOptTag),
        isOptional: false,
      });
    };

    for (const unit of subjectUnits) {
      if (unit.type === 'single') {
        const rawVal = String(row[unit.sub.key] ?? '').trim();
        if (rawVal === '') continue; // Blank cell: skip subject completely
        pushSingleSubject(unit.sub, unit.name, rawVal, unit.isOptionalTagged);
      } else {
        const v1 = String(row[unit.first.key] ?? '').trim();
        const v2 = String(row[unit.second.key] ?? '').trim();
        if (v1 === '' && v2 === '') continue; // Both papers blank: skip combined subject
        if (v1 !== '' && v2 === '') {
          pushSingleSubject(unit.first, unit.single1Name, v1, unit.isOptionalTagged);
          continue;
        }
        if (v1 === '' && v2 !== '') {
          pushSingleSubject(unit.second, unit.single2Name, v2, unit.isOptionalTagged);
          continue;
        }

        const f1 = Number(unit.first.fullMarks) > 0 ? Number(unit.first.fullMarks) : 100;
        const f2 = Number(unit.second.fullMarks) > 0 ? Number(unit.second.fullMarks) : 100;
        const pm1 = getColumnEffectivePassMarks(unit.first, exam, portalOrSubjects, f1);
        const pm2 = getColumnEffectivePassMarks(unit.second, exam, portalOrSubjects, f2);
        if (SCIENCE_SUBJECT_RE.test(`${unit.first.label} ${unit.second.label}`)) {
          hasScienceSubject = true;
        }

        const p1 = evaluateSinglePaperValue(v1, f1, passPercent, pm1);
        const p2 = evaluateSinglePaperValue(v2, f2, passPercent, pm2);
        const combinedAbsent = p1.isAbsent && p2.isAbsent;
        if (combinedAbsent) absentSubjects++;

        const sumMark = Math.round((p1.mark + p2.mark) * 100) / 100;
        const sumFm = f1 + f2;
        const avgMark = Math.round((sumMark / 2) * 100) / 100;
        const combinedPassSum = (pm1 > 0 && pm2 > 0) ? (pm1 + pm2) : 0;
        const combinedTotalFail = combinedPassSum > 0
          ? Math.round(sumMark * 10000) < Math.round(combinedPassSum * 10000)
          : Math.round(sumMark * 10000) < Math.round(sumFm * passPercent * 100);
        const isFail = p1.isFail || p2.isFail || combinedTotalFail;

        const [lg, gp] = getGradeInfo(sumMark, sumFm, isFail);
        totalObtained += sumMark;
        totalFullMarks += sumFm;

        const disp1 = p1.isAbsent ? 'Abs' : convertToBengali(p1.mark);
        const disp2 = p2.isAbsent ? 'Abs' : convertToBengali(p2.mark);
        const obtainedDisplay = combinedAbsent
          ? 'Abs'
          : `${disp1} + ${disp2} = ${convertToBengali(sumMark)}`;

        subjects.push({
          key: `${unit.first.key}__${unit.second.key}`,
          keys: [unit.first.key, unit.second.key],
          name: unit.combinedName,
          fullMarks: sumFm,
          passMarks: combinedPassSum > 0 ? combinedPassSum : Math.ceil((sumFm * passPercent) / 100),
          rawVal: `${v1} + ${v2}`,
          obtained: obtainedDisplay,
          paperBreakdown: `${disp1} + ${disp2}`,
          numericMark: sumMark,
          averageMark: avgMark,
          paper1Fail: p1.isFail,
          paper2Fail: p2.isFail,
          isAbsent: combinedAbsent,
          isFail,
          grade: lg,
          gp,
          isCombined: true,
          isOptionalTagged: unit.isOptionalTagged,
          isOptional: false,
        });
      }
    }

    let isScience = false;
    if (rawGroup) {
      if (isScienceGroupText(rawGroup)) {
        isScience = true;
      } else if (!EXPLICIT_NON_SCIENCE_RE.test(rawGroup)) {
        isScience = isScienceGroupText(name) || hasScienceSubject;
      }
    } else {
      isScience = isScienceGroupText(name) || hasScienceSubject;
    }

    const groupLabel = isScience ? 'বিজ্ঞান' : (rawGroup || 'সাধারণ');
    const displayName = formatStudentNameWithGroup(name, isScience);

    // Optional (4th) subject & Bangladesh Madrasah Board GPA calculation
    const optIdx = pickOptionalSubjectIndex(subjects, {
      boardType,
      isScience,
      explicitOptionalText,
    });
    if (optIdx >= 0) {
      subjects[optIdx].isOptional = true;
    }
    const optSubject = optIdx >= 0 ? subjects[optIdx] : null;
    const mainSubjects = optIdx >= 0 ? subjects.filter((_, i) => i !== optIdx) : subjects;

    const failedSubjects = mainSubjects.filter((s) => s.isFail).map((s) => s.name);
    const failCount = failedSubjects.length;
    const optionalFailCount = optSubject && optSubject.isFail ? 1 : 0;

    const attemptedCount = subjects.length;
    const allAbsent = attemptedCount > 0 && absentSubjects === attemptedCount;
    const noSubjects = attemptedCount === 0;
    const percentage = totalFullMarks > 0 ? (totalObtained / totalFullMarks) * 100 : 0;

    const mainGpSum = mainSubjects.reduce((acc, s) => acc + parseFloat(s.gp), 0);
    const mainCount = mainSubjects.length;
    const gpaWithoutOptional = (failCount === 0 && mainCount > 0)
      ? Math.min(5, mainGpSum / mainCount)
      : 0;
    const optionalBonus = (optSubject && !optSubject.isFail)
      ? Math.max(0, parseFloat(optSubject.gp) - 2)
      : 0;
    const rawGpa = mainCount > 0
      ? Math.min(5, (mainGpSum + optionalBonus) / mainCount)
      : 0;
    const gpa = (failCount === 0 && mainCount > 0) ? rawGpa : 0;

    const manualPromoted = row._promoted === true;
    const manualDemoted = row._promoted === false;
    const autoPromoted = !manualDemoted && maxPromoteFail > 0 && failCount > 0 && failCount <= maxPromoteFail && !allAbsent && !noSubjects;
    const isPromoted = failCount > 0 && !allAbsent && !noSubjects && (manualPromoted || autoPromoted);

    let status = 'Passed';
    let statusBn = 'উত্তীর্ণ';
    if (noSubjects) {
      status = 'Absent';
      statusBn = 'নম্বর নেই';
    } else if (allAbsent) {
      status = 'Absent';
      statusBn = 'অনুপস্থিত';
    } else if (isPromoted) {
      status = 'Promoted';
      statusBn = row._promotionNote || promotionLabel;
    } else if (failCount > 0) {
      status = 'Failed';
      statusBn = 'অকৃতকার্য';
    }

    return {
      _id: row._id || `r_${idx}`,
      raw: row,
      roll,
      name,
      displayName,
      isScience,
      groupLabel,
      father,
      studentId,
      subjects,
      isBoardExam,
      boardType,
      hasOptionalSubject: Boolean(optSubject),
      optionalSubjectName: optSubject ? optSubject.name : '',
      optionalBonus: Math.round(optionalBonus * 100) / 100,
      optionalFailCount,
      gpaWithoutOptional: Number(gpaWithoutOptional.toFixed(2)),
      totalObtained: Math.round(totalObtained * 100) / 100,
      totalFullMarks,
      percentage: Math.round(percentage * 100) / 100,
      failCount,
      failedSubjects,
      allAbsent: allAbsent || noSubjects,
      gpa: Number(gpa.toFixed(2)),
      rawGpa: Number(rawGpa.toFixed(2)),
      isPromoted,
      promotionNote: row._promotionNote || promotionLabel,
      status,
      statusBn,
    };
  });

  // Merit ranking: Science group and Other groups are ranked separately!
  const rankOrder = { Passed: 0, Promoted: 1, Failed: 2, Absent: 3 };
  const sortAndRankGroup = (groupItems) => groupItems
    .slice()
    .sort((a, b) => {
      if (rankOrder[a.status] !== rankOrder[b.status]) {
        return rankOrder[a.status] - rankOrder[b.status];
      }
      if (a.status === 'Passed') {
        if (b.gpa !== a.gpa) return b.gpa - a.gpa;
        if (b.gpaWithoutOptional !== a.gpaWithoutOptional) return b.gpaWithoutOptional - a.gpaWithoutOptional;
        if (b.totalObtained !== a.totalObtained) return b.totalObtained - a.totalObtained;
        return b.percentage - a.percentage;
      }
      if (a.failCount !== b.failCount) return a.failCount - b.failCount;
      if (b.totalObtained !== a.totalObtained) return b.totalObtained - a.totalObtained;
      return b.percentage - a.percentage;
    })
    .map((item, idx) => ({
      ...item,
      meritRank: (item.status === 'Absent' || item.subjects.length === 0) ? null : idx + 1,
    }));

  const scienceMeritList = sortAndRankGroup(evaluated.filter((r) => r.isScience));
  const otherMeritList = sortAndRankGroup(evaluated.filter((r) => !r.isScience));
  const meritList = [...otherMeritList, ...scienceMeritList];

  // Map merit rank back to evaluatedRows
  const rankById = new Map(meritList.map((m) => [m._id, m.meritRank]));
  const evaluatedRows = evaluated.map((item) => ({
    ...item,
    meritRank: rankById.get(item._id) ?? null,
  }));

  const total = evaluatedRows.length;
  const passed = evaluatedRows.filter((r) => r.status === 'Passed').length;
  const promoted = evaluatedRows.filter((r) => r.status === 'Promoted').length;
  const failed = evaluatedRows.filter((r) => r.status === 'Failed').length;
  const absent = evaluatedRows.filter((r) => r.status === 'Absent').length;

  return {
    evaluatedRows,
    meritList,
    scienceMeritList,
    otherMeritList,
    stats: {
      total,
      passed,
      promoted,
      failed,
      absent,
      isBoardExam,
      boardType,
      scienceCount: scienceMeritList.length,
      otherCount: otherMeritList.length,
      passRate: total > 0 ? Math.round(((passed + promoted) / total) * 1000) / 10 : 0,
    },
  };
}

export function buildExcelBuffer(headers, dataRows, sheetName = 'Sheet1') {
  const aoa = [headers, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

export function buildMultiSheetExcelBuffer(sheets = []) {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set();
  const safeList = Array.isArray(sheets) && sheets.length > 0
    ? sheets
    : [{ name: 'Sheet1', headers: ['তথ্য'], rows: [['কোনো ডেটা পাওয়া যায়নি']] }];

  for (let i = 0; i < safeList.length; i++) {
    const s = safeList[i] || {};
    const rawBase = String(s.name || `Sheet_${i + 1}`)
      .replace(/[\\/*?:[\]]/g, ' ')
      .trim() || `Sheet_${i + 1}`;
    let tabName = rawBase.slice(0, 31);
    let n = 2;
    while (usedNames.has(tabName.toLowerCase())) {
      const suffix = `_${n++}`;
      tabName = rawBase.slice(0, 31 - suffix.length) + suffix;
    }
    usedNames.add(tabName.toLowerCase());
    const headers = Array.isArray(s.headers) ? s.headers : [];
    const rows = Array.isArray(s.rows) ? s.rows : [];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, tabName);
  }
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
