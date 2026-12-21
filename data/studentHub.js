import { bnToEnNumber, convertToBengali, formatStudentNameWithGroup, isScienceGroupText } from './seed.js';
import { computeResultSheet, buildResultColumnsFromCurriculum, createBackupSnapshot } from './excelStore.js';
import { buildDynamicClassMap, getActiveAcademicClasses, ensureAcademicYearInPortal } from './portalStore.js';

const CLASS_ALIASES = [
  { key: '0', label: 'শিশু', aliases: ['0', 'শিশু', 'nursery', 'play', 'kg', 'shishu'] },
  { key: '1', label: 'প্রথম', aliases: ['1', '১', '১ম', 'প্রথম', '1st', 'one', 'first'] },
  { key: '2', label: 'দ্বিতীয়', aliases: ['2', '২', '২য়', '২য়', 'দ্বিতীয়', 'দ্বিতীয়', '2nd', 'two', 'second'] },
  { key: '3', label: 'তৃতীয়', aliases: ['3', '৩', '৩য়', '৩য়', 'তৃতীয়', 'তৃতীয়', '3rd', 'three', 'third'] },
  { key: '4', label: 'চতুর্থ', aliases: ['4', '৪', '৪র্থ', 'চতুর্থ', '4th', 'four', 'fourth'] },
  { key: '5', label: 'পঞ্চম', aliases: ['5', '৫', '৫ম', 'পঞ্চম', '5th', 'five', 'fifth', 'এবতেদায়ী সমাপনী'] },
  { key: '6', label: 'ষষ্ঠ', aliases: ['6', '৬', '৬ষ্ঠ', 'ষষ্ঠ', '6th', 'six', 'sixth'] },
  { key: '7', label: 'সপ্তম', aliases: ['7', '৭', '৭ম', 'সপ্তম', '7th', 'seven', 'seventh'] },
  { key: '8', label: 'অষ্টম', aliases: ['8', '৮', '৮ম', 'অষ্টম', '8th', 'eight', 'eighth', 'জেডিসি', 'jdc'] },
  { key: '9', label: 'নবম', aliases: ['9', '৯', '৯ম', 'নবম', '9th', 'nine', 'ninth'] },
  { key: '10', label: 'দশম', aliases: ['10', '১০', '১০ম', 'দশম', 'দাখিল', '10th', 'ten', 'tenth', 'dakhil', 'দাখিল (দশম)'] },
  { key: '11', label: 'আলিম ১ম বর্ষ', aliases: ['11', '১১', '১১শ', 'আলিম ১ম', 'আলিম ১ম বর্ষ', 'আলিম প্রথম বর্ষ', 'alim 1st', 'alim 1st year'] },
  { key: '12', label: 'আলিম ২য় বর্ষ', aliases: ['12', '১২', '১২শ', 'আলিম ২য়', 'আলিম ২য় বর্ষ', 'আলিম ২য় বর্ষ', 'আলিম ২য়', 'আলিম দ্বিতীয় বর্ষ', 'alim 2nd', 'alim 2nd year'] },
  { key: 'fazil_1', label: 'ফাজিল ১ম বর্ষ', aliases: ['ফাজিল ১ম', 'ফাজিল ১ম বর্ষ', 'fazil 1st', 'fazil 1st year'] },
  { key: 'fazil_2', label: 'ফাজিল ২য় বর্ষ', aliases: ['ফাজিল ২য়', 'ফাজিল ২য় বর্ষ', 'ফাজিল ২য় বর্ষ', 'fazil 2nd', 'fazil 2nd year'] },
  { key: 'fazil_3', label: 'ফাজিল ৩য় বর্ষ', aliases: ['ফাজিল ৩য়', 'ফাজিল ৩য় বর্ষ', 'ফাজিল ৩য় বর্ষ', 'fazil 3rd', 'fazil 3rd year'] },
];

export function sanitizeImageUrl(rawUrl) {
  const val = String(rawUrl || '').trim();
  if (!val) return '/logo.png';
  if (val.startsWith('/') && !val.startsWith('//')) return val;
  if (/^https?:\/\//i.test(val)) return val;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(val)) return val;
  return '/logo.png';
}

export function normalizeRollKey(raw) {
  const s = bnToEnNumber(String(raw ?? '').trim()).replace(/^[$৳€£¥]+\s*(?=\d)/, '').toLowerCase();
  if (!s) return '';
  return s.replace(/^0+(?=\d)/, '');
}

export function normalizeYearKey(raw) {
  const s = bnToEnNumber(String(raw ?? '').trim());
  if (!s) return '';
  const m = s.match(/(?:19|20)\d{2}/);
  if (m) return m[0];
  return s.replace(/\s+/g, '');
}

export function normalizeClassInput(raw, classMapOrPortal = null) {
  const cleaned = String(raw ?? '')
    .replace(/শ্রেণি|শ্রেণী|class/gi, '')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const enLower = bnToEnNumber(cleaned).toLowerCase();
  if (!cleaned) return { key: '', label: '' };

  const dynMap = classMapOrPortal
    ? (Array.isArray(classMapOrPortal.academicClasses) ? buildDynamicClassMap(classMapOrPortal) : classMapOrPortal)
    : {};
  const rawStr = String(raw ?? '').trim();

  if (dynMap && Object.prototype.hasOwnProperty.call(dynMap, rawStr)) {
    return { key: rawStr, label: String(dynMap[rawStr]?.name || rawStr).trim() };
  }
  if (dynMap) {
    for (const [k, info] of Object.entries(dynMap)) {
      const cName = String(info?.name || '').replace(/শ্রেণি|শ্রেণী|class/gi, '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
      const cEnLower = bnToEnNumber(cName).toLowerCase();
      if (enLower && (enLower === k.toLowerCase() || (cEnLower && (enLower === cEnLower || cleaned.toLowerCase() === String(info?.name || '').trim().toLowerCase())))) {
        return { key: k, label: String(info?.name || k).trim() };
      }
    }
  }

  for (const entry of CLASS_ALIASES) {
    if (
      entry.aliases.some((alias) => {
        const al = bnToEnNumber(alias).toLowerCase().trim();
        return enLower === al || cleaned.toLowerCase() === alias.toLowerCase();
      })
    ) {
      if (dynMap && Object.keys(dynMap).length > 0 && Object.prototype.hasOwnProperty.call(dynMap, entry.key)) {
        return { key: entry.key, label: String(dynMap[entry.key]?.name || entry.label).trim() };
      }
      return { key: entry.key, label: entry.label };
    }
  }

  for (const entry of CLASS_ALIASES) {
    if (
      entry.aliases.some((alias) => {
        const al = bnToEnNumber(alias).toLowerCase().trim();
        return al.length >= 2 && (enLower.includes(al) || al.includes(enLower));
      })
    ) {
      if (dynMap && Object.keys(dynMap).length > 0 && Object.prototype.hasOwnProperty.call(dynMap, entry.key)) {
        return { key: entry.key, label: String(dynMap[entry.key]?.name || entry.label).trim() };
      }
      return { key: entry.key, label: entry.label };
    }
  }

  return { key: enLower, label: cleaned };
}

function getRowField(row, mapping, candidateKeys = [], fallbackLabels = []) {
  for (const mk of candidateKeys) {
    const colKey = mapping?.[mk];
    if (colKey && row[colKey] !== undefined && String(row[colKey]).trim() !== '') {
      return String(row[colKey]).trim();
    }
  }
  for (const fb of fallbackLabels) {
    if (row[fb] !== undefined && String(row[fb]).trim() !== '') {
      return String(row[fb]).trim();
    }
  }
  return '';
}

function mergeFields(target, incoming) {
  for (const [k, v] of Object.entries(incoming)) {
    if (v === undefined || v === null || v === '') continue;
    if (k === 'photo') {
      if (!target.photo || target.photo === '/logo.png') {
        target.photo = v;
      }
      continue;
    }
    if (k === 'resultSummary') {
      if (!target.resultSummary) target.resultSummary = v;
      continue;
    }
    if (k === 'resultSummaries') {
      if (!Array.isArray(target.resultSummaries)) target.resultSummaries = [];
      for (const item of Array.isArray(v) ? v : []) {
        if (!item) continue;
        const exists = target.resultSummaries.some((x) => x.examId && item.examId && x.examId === item.examId);
        if (!exists) target.resultSummaries.push(item);
      }
      continue;
    }
    if (!target[k]) {
      target[k] = v;
    }
  }
}

export function getUnifiedStudents(excelStore, portalStore) {
  const byKey = new Map();
  const byAdmId = new Map();
  const byPermId = new Map();
  const promotedFromClassRoll = new Map();
  const activeClassMap = buildDynamicClassMap(portalStore);

  const registerIdentity = (rec, rawRow = null) => {
    if (!rec) return;
    const idNorm = String(rec.id || '').trim().toLowerCase();
    const regNorm = String(rec.reg_no || '').trim().toLowerCase();
    if (idNorm) byPermId.set(idNorm, rec);
    if (regNorm) byPermId.set(regNorm, rec);
    if (rawRow && rawRow._admId) {
      byAdmId.set(String(rawRow._admId).trim(), rec);
    }
    const histList = [];
    if (rawRow && Array.isArray(rawRow._promotionHistory)) {
      histList.push(...rawRow._promotionHistory);
    }
    if (rawRow && rawRow._promotedFrom && typeof rawRow._promotedFrom === 'object') {
      histList.push(rawRow._promotedFrom);
    }
    for (const h of histList) {
      if (!h) continue;
      const oldCls = normalizeClassInput(h.fromClassId || h.fromClassName || '', activeClassMap);
      const oldRoll = normalizeRollKey(h.fromRoll);
      if (oldCls.key && oldRoll) {
        promotedFromClassRoll.set(`${oldCls.key}::${oldRoll}`, rec);
      }
    }
  };

  const upsert = (record, rawRow = null) => {
    const cls = normalizeClassInput(record.class_name || record.classKey || '', activeClassMap);
    const rollNorm = normalizeRollKey(record.roll);
    const idNorm = String(record.id || '').trim().toLowerCase();
    const composite = rollNorm
      ? `${cls.key || 'unknown'}::${rollNorm}`
      : idNorm
        ? `id::${idNorm}`
        : `uniq::${byKey.size}`;

    const normalized = {
      roll: String(record.roll || '').trim(),
      rollBn: record.roll ? convertToBengali(record.roll) : '',
      id: String(record.id || '').trim(),
      reg_no: String(record.reg_no || '').trim(),
      name_bn: String(record.name_bn || '').trim(),
      name_en: String(record.name_en || '').trim(),
      class_name: cls.label || String(record.class_name || '').trim(),
      classKey: cls.key,
      group: String(record.group || '').trim(),
      isScience: Boolean(record.isScience || isScienceGroupText(record.group) || isScienceGroupText(record.name_bn)),
      displayName: formatStudentNameWithGroup(
        record.name_bn || record.name_en || '',
        Boolean(record.isScience || isScienceGroupText(record.group) || isScienceGroupText(record.name_bn))
      ),
      father_bn: String(record.father_bn || '').trim(),
      mother_bn: String(record.mother_bn || '').trim(),
      dob: String(record.dob || '').trim(),
      mobile: String(record.mobile || '').trim(),
      address: String(record.address || '').trim(),
      session: String(record.session || '').trim(),
      blood: String(record.blood || '').trim(),
      gpa: String(record.gpa || '').trim(),
      meritRank: record.meritRank ?? null,
      remark: String(record.remark || '').trim(),
      photo: sanitizeImageUrl(record.photo),
      source: record.source || 'students',
      resultSummary: record.resultSummary || null,
      resultSummaries: record.resultSummary ? [record.resultSummary] : [],
    };

    let targetRec;
    if (byKey.has(composite)) {
      targetRec = byKey.get(composite);
      mergeFields(targetRec, normalized);
    } else {
      targetRec = normalized;
      byKey.set(composite, targetRec);
    }
    if (rawRow !== null) {
      registerIdentity(targetRec, rawRow);
    }
    return targetRec;
  };

  // 1) Students Excel sheet (primary active student registry)
  const stuSheet = excelStore?.students || {};
  const sMap = stuSheet.mapping || {};
  for (const row of stuSheet.rows || []) {
    const clsRaw = getRowField(row, sMap, ['class_name'], ['class_name', 'class', 'শ্রেণি', 'শ্রেণী']);
    const rollRaw = getRowField(row, sMap, ['roll'], ['roll', 'roll_no', 'রোল']);
    const idRaw = getRowField(row, sMap, ['id', 'reg_no'], ['id', 'id_no', 'reg_no', 'আইডি']);
    const nameBn = getRowField(row, sMap, ['name_bn', 'name_en'], ['name_bn', 'name', 'নাম', 'শিক্ষার্থীর নাম']);
    if (!nameBn && !rollRaw && !idRaw) continue;

    upsert({
      roll: rollRaw,
      id: idRaw,
      reg_no: getRowField(row, sMap, ['reg_no', 'id'], ['reg_no', 'রেজিস্ট্রেশন_নং']),
      name_bn: nameBn,
      name_en: getRowField(row, sMap, ['name_en'], ['name_en']),
      class_name: clsRaw,
      group: getRowField(row, sMap, ['group'], ['group', 'বিভাগ', 'গ্রুপ']),
      father_bn: getRowField(row, sMap, ['father_bn'], ['father_bn', 'father', 'পিতার_নাম', 'পিতার নাম']),
      mother_bn: getRowField(row, sMap, ['mother_bn'], ['mother_bn', 'mother', 'মাতার_নাম', 'মাতার নাম']),
      dob: getRowField(row, sMap, ['dob'], ['dob', 'জন্ম_তারিখ', 'জন্ম তারিখ']),
      mobile: getRowField(row, sMap, ['mobile'], ['mobile', 'phone', 'মোবাইল']),
      address: getRowField(row, sMap, ['address'], ['address', 'ঠিকানা']),
      session: getRowField(row, sMap, ['session'], ['session', 'শিক্ষাবর্ষ']) || '২০২৫-২০২৬',
      blood: getRowField(row, sMap, ['blood'], ['blood', 'রক্তের গ্রুপ']),
      gpa: getRowField(row, sMap, ['gpa'], ['gpa']),
      remark: getRowField(row, sMap, ['remark'], ['remark']),
      photo: getRowField(row, sMap, ['photo'], ['photo', 'ছবি', 'image']),
      source: 'students',
    }, row);
  }

  // 2) Approved Online Admissions (portalStore.admissions)
  // If already synced/promoted in Step 1 (students sheet), merge only missing personal details without duplicating in the old admission class!
  for (const adm of portalStore?.admissions || []) {
    if (adm.status !== 'approved') continue;
    const admIdStr = String(adm.id || '').trim();
    const admIdNoNorm = String(adm.id_no || '').trim().toLowerCase();
    const admBirthNorm = String(adm.birth_reg || '').trim().toLowerCase();

    const matchedExisting = (admIdStr && byAdmId.get(admIdStr))
      || (admIdNoNorm && byPermId.get(admIdNoNorm))
      || (admBirthNorm && byPermId.get(admBirthNorm))
      || null;

    const personalPayload = {
      id: adm.id_no || adm.id,
      reg_no: adm.birth_reg || adm.id_no || '',
      name_bn: adm.name_bn || adm.name_en,
      name_en: adm.name_en,
      father_bn: adm.father_bn,
      mother_bn: adm.mother_bn,
      dob: adm.dob || '',
      blood: adm.blood_group || adm.blood || '',
      address: adm.address || '',
      mobile: adm.mobile,
      photo: sanitizeImageUrl(adm.photo),
    };

    if (matchedExisting) {
      mergeFields(matchedExisting, personalPayload);
      continue;
    }

    const rec = upsert({
      ...personalPayload,
      roll: adm.roll_no,
      class_name: adm.student_class,
      session: adm.session || '২০২৬',
      source: 'admission',
    });
    if (admIdStr) byAdmId.set(admIdStr, rec);
    if (admIdNoNorm) byPermId.set(admIdNoNorm, rec);
    if (admBirthNorm) byPermId.set(admBirthNorm, rec);
  }

  // 3) Documents Excel sheet (certificates / attestation / testimonial records)
  const docSheet = excelStore?.documents || {};
  const dMap = docSheet.mapping || {};
  for (const row of docSheet.rows || []) {
    const clsRaw = getRowField(row, dMap, ['class_name'], ['class_name', 'class']);
    const rollRaw = getRowField(row, dMap, ['roll'], ['roll']);
    const idRaw = getRowField(row, dMap, ['id', 'reg_no'], ['id', 'reg_no']);
    const regRaw = getRowField(row, dMap, ['reg_no', 'id'], ['reg_no']);
    const nameBn = getRowField(row, dMap, ['name_bn', 'name_en'], ['name_bn', 'name']);
    if (!nameBn && !rollRaw) continue;

    const docCls = normalizeClassInput(clsRaw, activeClassMap);
    const idNorm = idRaw.toLowerCase();
    const regNorm = regRaw.toLowerCase();
    const existingPerm = (idNorm && byPermId.get(idNorm)) || (regNorm && byPermId.get(regNorm)) || null;

    const docFields = {
      id: idRaw,
      reg_no: regRaw,
      name_bn: nameBn,
      name_en: getRowField(row, dMap, ['name_en'], ['name_en']),
      father_bn: getRowField(row, dMap, ['father_bn'], ['father_bn']),
      mother_bn: getRowField(row, dMap, ['mother_bn'], ['mother_bn']),
      dob: getRowField(row, dMap, ['dob'], ['dob']),
      mobile: getRowField(row, dMap, ['mobile'], ['mobile']),
      address: getRowField(row, dMap, ['address'], ['address']),
      gpa: getRowField(row, dMap, ['gpa'], ['gpa']),
      remark: getRowField(row, dMap, ['remark'], ['remark']),
    };

    if (existingPerm && docCls.key && existingPerm.classKey && docCls.key !== existingPerm.classKey) {
      mergeFields(existingPerm, docFields);
      continue;
    }

    upsert({
      ...docFields,
      roll: rollRaw,
      class_name: clsRaw,
      session: getRowField(row, dMap, ['session'], ['session']),
      source: 'documents',
    });
  }

  // 4) Uploaded Excel Result Sheets (attach marksheets + GPA + meritRank to students; prioritize active/latest exam)
  const activeExamId = excelStore?.results?.activeExamId || '';
  const exams = Object.values(excelStore?.results?.exams || {}).slice().sort((a, b) => {
    if (a.id === activeExamId) return -1;
    if (b.id === activeExamId) return 1;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
  for (const exam of exams) {
    if (!Array.isArray(exam.rows) || exam.rows.length === 0) continue;
    if (exam.published === false) continue;
    const computed = computeResultSheet(exam, portalStore);
    const examClassNorm = normalizeClassInput(exam.className || exam.classId || '', activeClassMap);
    const examClassName = exam.className || (activeClassMap[exam.classId]?.name || examClassNorm.label || '');
    const examTitle = exam.title || `${exam.examName || 'বার্ষিক পরীক্ষা'} (${exam.year || '২০২৬'})`;

    for (const ev of computed.evaluatedRows) {
      const evRollNorm = normalizeRollKey(ev.roll);
      const evIdNorm = String(ev.studentId || '').trim().toLowerCase();
      const summary = {
        examId: exam.id,
        examTitle,
        examName: exam.examName || 'বার্ষিক পরীক্ষা',
        year: exam.year || '২০২৬',
        yearKey: normalizeYearKey(exam.year || '২০২৬'),
        classId: exam.classId || '',
        classKey: examClassNorm.key || String(exam.classId || ''),
        className: examClassName,
        roll: ev.roll,
        isScience: ev.isScience,
        groupLabel: ev.groupLabel || 'সাধারণ',
        displayName: ev.displayName || ev.name,
        totalObtained: ev.totalObtained,
        totalFullMarks: ev.totalFullMarks,
        percentage: ev.percentage,
        failCount: ev.failCount,
        gpa: ev.gpa,
        isBoardExam: ev.isBoardExam,
        boardType: ev.boardType,
        hasOptionalSubject: ev.hasOptionalSubject,
        optionalSubjectName: ev.optionalSubjectName,
        optionalBonus: ev.optionalBonus,
        optionalFailCount: ev.optionalFailCount,
        gpaWithoutOptional: ev.gpaWithoutOptional,
        meritRank: ev.meritRank,
        status: ev.status,
        statusBn: ev.statusBn,
        isPromoted: ev.isPromoted,
        subjects: ev.subjects,
      };

      const promotedTarget = (evIdNorm && byPermId.get(evIdNorm))
        || (examClassNorm.key && evRollNorm && promotedFromClassRoll.get(`${examClassNorm.key}::${evRollNorm}`))
        || null;

      if (promotedTarget && examClassNorm.key && promotedTarget.classKey !== examClassNorm.key) {
        mergeFields(promotedTarget, {
          father_bn: ev.father,
          resultSummaries: [summary],
        });
        continue;
      }

      upsert({
        roll: ev.roll,
        id: ev.studentId,
        name_bn: ev.name,
        class_name: examClassName || exam.classId,
        group: ev.groupLabel || '',
        isScience: ev.isScience,
        father_bn: ev.father,
        session: exam.year || '২০২৬',
        gpa: ev.gpa ? ev.gpa.toFixed(2) : '',
        meritRank: ev.meritRank,
        source: 'results',
        resultSummary: summary,
      });
    }
  }

  return Array.from(byKey.values());
}

export function getClassesAndRolls(excelStore, portalStore, classParam = '', yearParam = '') {
  const students = getUnifiedStudents(excelStore, portalStore);
  const activeClasses = getActiveAcademicClasses(portalStore);
  const activeClassMap = buildDynamicClassMap(portalStore);
  const targetYear = normalizeYearKey(yearParam);
  const classCounts = new Map();

  for (const st of students) {
    const key = st.classKey || st.class_name;
    if (!key) continue;
    classCounts.set(key, (classCounts.get(key) || 0) + 1);
  }

  const classes = activeClasses.map((clsObj) => {
    const k = String(clsObj.id);
    const label = String(clsObj.name || '').trim();
    return {
      value: k,
      label: label.includes('বর্ষ') || label.includes('শ্রেণি') || label.includes('শ্রেণী') ? label : `${label} শ্রেণি`,
      shortLabel: label,
      count: classCounts.get(k) || 0,
    };
  });

  let rolls = [];
  const rawClass = String(classParam || '').trim();
  if (rawClass) {
    if (rawClass.startsWith('excel:')) {
      const eid = rawClass.slice(6);
      const ex = excelStore?.results?.exams?.[eid];
      if (ex && Array.isArray(ex.rows) && ex.published !== false && (!targetYear || normalizeYearKey(ex.year) === targetYear)) {
        const { evaluatedRows } = computeResultSheet(ex, portalStore);
        rolls = evaluatedRows
          .filter((r) => String(r.roll || '').trim() !== '')
          .map((r) => ({
            roll: r.roll,
            rollBn: convertToBengali(r.roll),
            name: r.name || 'নাম উল্লেখ নেই',
            father: r.father || '',
            id: r.studentId || '',
            className: ex.className || (activeClassMap[ex.classId]?.name || ''),
            hasResult: true,
            source: 'results',
          }));
      }
    } else {
      const targetCls = normalizeClassInput(rawClass, activeClassMap);
      const matchingYearExams = targetYear
        ? Object.values(excelStore?.results?.exams || {}).filter((ex) => {
            if (!ex || !Array.isArray(ex.rows) || ex.rows.length === 0 || ex.published === false) return false;
            if (targetYear && normalizeYearKey(ex.year) !== targetYear) return false;
            if (ex.classId && Object.keys(activeClassMap).length > 0 && !Object.prototype.hasOwnProperty.call(activeClassMap, String(ex.classId))) return false;
            const exNorm = normalizeClassInput(ex.className || ex.classId || '', activeClassMap);
            return String(ex.classId) === targetCls.key || (targetCls.key && exNorm.key === targetCls.key);
          })
        : [];

      if (matchingYearExams.length > 0) {
        const seenRoll = new Set();
        for (const ex of matchingYearExams) {
          const { evaluatedRows } = computeResultSheet(ex, portalStore);
          for (const r of evaluatedRows) {
            const rk = normalizeRollKey(r.roll);
            if (!rk || seenRoll.has(rk)) continue;
            seenRoll.add(rk);
            rolls.push({
              roll: r.roll,
              rollBn: convertToBengali(r.roll),
              name: r.name || 'নাম উল্লেখ নেই',
              father: r.father || '',
              id: r.studentId || '',
              className: ex.className || (activeClassMap[ex.classId]?.name || ''),
              hasResult: true,
              source: 'results',
            });
          }
        }
      } else {
        rolls = students
          .filter((st) => {
            if (!st.roll) return false;
            const classMatches = (targetCls.key && st.classKey)
              ? st.classKey === targetCls.key
              : st.class_name.toLowerCase() === targetCls.label.toLowerCase();
            if (!classMatches) return false;
            if (targetYear) {
              const hasYearSummary = Array.isArray(st.resultSummaries) && st.resultSummaries.some((rs) => normalizeYearKey(rs.year) === targetYear);
              const sessionMatches = normalizeYearKey(st.session) === targetYear || String(st.session || '').includes(targetYear);
              return hasYearSummary || sessionMatches || (!st.resultSummary && targetYear === '2026');
            }
            return true;
          })
          .map((st) => ({
            roll: st.roll,
            rollBn: st.rollBn || convertToBengali(st.roll),
            name: st.name_bn || st.name_en || 'নাম উল্লেখ নেই',
            father: st.father_bn || '',
            id: st.id || st.reg_no || '',
            className: st.class_name,
            hasResult: Boolean(st.resultSummary),
            source: st.source,
          }));
      }
    }

    rolls.sort((a, b) => {
      const na = parseInt(bnToEnNumber(a.roll), 10);
      const nb = parseInt(bnToEnNumber(b.roll), 10);
      if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
      return String(a.roll).localeCompare(String(b.roll), 'bn');
    });
  }

  return {
    classes,
    rolls,
    totalStudents: students.length,
  };
}

export function findUnifiedStudents(excelStore, portalStore, { classParam = '', rollParam = '', query = '', yearParam = '' } = {}) {
  const students = getUnifiedStudents(excelStore, portalStore);
  const activeClassMap = buildDynamicClassMap(portalStore);
  const targetYear = normalizeYearKey(yearParam);
  let resolvedClassParam = String(classParam || '').trim();
  if (resolvedClassParam.startsWith('excel:')) {
    const eid = resolvedClassParam.slice(6);
    const ex = excelStore?.results?.exams?.[eid];
    if (ex) {
      resolvedClassParam = ex.classId || ex.className || '';
    }
  }
  const targetCls = normalizeClassInput(resolvedClassParam, activeClassMap);
  const targetRoll = normalizeRollKey(rollParam);
  const q = String(query || '').trim().toLowerCase();
  const qEn = bnToEnNumber(q);

  if (!targetCls.key && !targetRoll && !q) {
    return { matches: [], exact: null };
  }

  let matches = students.filter((st) => {
    if (targetRoll) {
      const stRoll = normalizeRollKey(st.roll);
      if (stRoll !== targetRoll) return false;
      if (targetCls.key) {
        return st.classKey === targetCls.key || st.class_name.toLowerCase() === targetCls.label.toLowerCase();
      }
      return true;
    }

    if (targetCls.key && !q) {
      return st.classKey === targetCls.key || st.class_name.toLowerCase() === targetCls.label.toLowerCase();
    }

    if (q) {
      const classOk = !targetCls.key || st.classKey === targetCls.key || st.class_name.toLowerCase() === targetCls.label.toLowerCase();
      if (!classOk) return false;
      const hay = [
        st.roll,
        bnToEnNumber(st.roll),
        st.id,
        st.reg_no,
        st.name_bn,
        st.name_en,
        st.father_bn,
        st.mother_bn,
        st.mobile,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q) || hay.includes(qEn);
    }

    return false;
  });

  // Historical fallback for promoted students: if searching a past class+roll (e.g. from /result marksheet), locate via resultSummaries
  if (matches.length === 0 && targetRoll && targetCls.key) {
    matches = students
      .map((st) => {
        const histMatch = Array.isArray(st.resultSummaries)
          ? st.resultSummaries.find((rs) => {
              const rsCls = normalizeClassInput(rs.classKey || rs.className || '', activeClassMap).key;
              const rsRoll = normalizeRollKey(rs.roll);
              const yearOk = !targetYear || rs.yearKey === targetYear;
              return rsCls === targetCls.key && rsRoll === targetRoll && yearOk;
            })
          : null;
        if (!histMatch) return null;
        return {
          ...st,
          roll: histMatch.roll || st.roll,
          class_name: histMatch.className || targetCls.label,
          classKey: targetCls.key,
          resultSummary: histMatch,
        };
      })
      .filter(Boolean);
  }

  if (targetYear) {
    matches = matches.map((st) => {
      const sumMatch = Array.isArray(st.resultSummaries)
        ? st.resultSummaries.find((rs) => {
            if (rs.yearKey !== targetYear) return false;
            if (!targetCls.key) return true;
            const rsCls = normalizeClassInput(rs.classKey || rs.className || '', activeClassMap).key;
            return rsCls === targetCls.key;
          })
        : null;
      if (!sumMatch) return st;
      return {
        ...st,
        resultSummary: sumMatch,
      };
    });
  }

  matches.sort((a, b) => {
    const na = parseInt(bnToEnNumber(a.roll), 10);
    const nb = parseInt(bnToEnNumber(b.roll), 10);
    if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
    return String(a.roll).localeCompare(String(b.roll), 'bn');
  });

  return {
    matches,
    exact: matches.length === 1 ? matches[0] : targetRoll && matches.length > 0 ? matches[0] : null,
  };
}

function normExamKeyLocal(val, fallback = '') {
  return bnToEnNumber(String(val || fallback || '').trim())
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function promoteStudentsInStore(excelStore, portalStore, payload = {}, { createBackup = true } = {}) {
  const activeClasses = getActiveAcademicClasses(portalStore);
  const activeClassMap = buildDynamicClassMap(portalStore);

  const rawTargetClassId = String(payload.targetClassId || '').trim();
  const targetNorm = normalizeClassInput(rawTargetClassId, activeClassMap);
  const targetClass = activeClasses.find((c) => {
    if (String(c.id) === rawTargetClassId) return true;
    const cNorm = normalizeClassInput(c.name, activeClassMap);
    return Boolean(targetNorm.key && (cNorm.key === targetNorm.key || String(c.id) === targetNorm.key));
  });
  if (!targetClass) {
    throw new Error('সঠিক পরবর্তী (টার্গেট) শ্রেণি নির্বাচন করুন।');
  }

  const rawSession = String(payload.targetSessionYear || '').trim();
  const yearKey = normalizeYearKey(rawSession || '2026');
  const yearNum = Number.parseInt(yearKey, 10);
  if (!/^\d{4}$/.test(yearKey) || Number.isNaN(yearNum) || yearNum < 1990 || yearNum > 2099) {
    throw new Error('সঠিক নতুন শিক্ষাবর্ষ (সাল) প্রদান করুন।');
  }
  const targetSessionLabel = rawSession
    ? convertToBengali(rawSession.slice(0, 30))
    : convertToBengali(yearKey);

  const rawSourceClass = String(payload.sourceClassId || payload.sourceClassName || '').trim();
  const sourceClassKey = normalizeClassInput(rawSourceClass, activeClassMap).key;
  const sourceClassName = String(
    payload.sourceClassName || activeClassMap[sourceClassKey]?.name || rawSourceClass || ''
  ).trim();
  const sourceExamId = String(payload.sourceExamId || '').trim();
  const sourceExam = sourceExamId ? excelStore?.results?.exams?.[sourceExamId] : null;
  const sourceExamName = String(payload.sourceExamName || sourceExam?.examName || '').trim();
  const sourceYearLabel = String(payload.sourceYear || sourceExam?.year || '').trim();

  const rawCandidates = Array.isArray(payload.candidates) ? payload.candidates : [];
  const selectedCandidates = rawCandidates.filter((c) => c && c.promote !== false);
  if (selectedCandidates.length === 0) {
    throw new Error('প্রমোশনের জন্য অন্তত ১ জন শিক্ষার্থী নির্বাচন করুন।');
  }

  for (const cand of selectedCandidates) {
    const nr = String(cand.newRoll ?? cand.oldRoll ?? '').trim();
    if (!nr) {
      throw new Error(`"${String(cand.name || 'শিক্ষার্থী')}"-এর নতুন রোল নম্বর লিখুন।`);
    }
  }

  if (createBackup) {
    createBackupSnapshot(excelStore, {
      label: `প্রমোশন পূর্ববর্তী ব্যাকআপ (${sourceClassName || 'পূর্বের শ্রেণি'} → ${targetClass.name})`,
      autoReason: 'pre-promotion',
    });
  }

  if (!excelStore.students || typeof excelStore.students !== 'object') {
    excelStore.students = { columns: [], mapping: {}, rows: [], updatedAt: null };
  }
  if (!Array.isArray(excelStore.students.columns)) excelStore.students.columns = [];
  if (!excelStore.students.mapping || typeof excelStore.students.mapping !== 'object') excelStore.students.mapping = {};
  if (!Array.isArray(excelStore.students.rows)) excelStore.students.rows = [];

  const sCols = excelStore.students.columns;
  const sMap = excelStore.students.mapping;
  const ensureStudentCol = (mapKey, defaultKey, defaultLabel) => {
    const mapped = sMap[mapKey];
    if (mapped && sCols.some((c) => c.key === mapped)) return mapped;
    const byDefault = sCols.find((c) => c.key === defaultKey || c.key === mapKey);
    if (byDefault) {
      sMap[mapKey] = byDefault.key;
      return byDefault.key;
    }
    sCols.push({ key: defaultKey, label: defaultLabel });
    sMap[mapKey] = defaultKey;
    return defaultKey;
  };

  const rollCol = ensureStudentCol('roll', 'roll', 'রোল');
  const classCol = ensureStudentCol('class_name', 'class_name', 'শ্রেণি');
  const nameCol = ensureStudentCol('name_bn', 'name_bn', 'নাম (বাংলা)');
  const fatherCol = ensureStudentCol('father_bn', 'father_bn', 'পিতার নাম');
  const idCol = ensureStudentCol('id', 'id', 'আইডি');
  const sessionCol = ensureStudentCol('session', 'session', 'শিক্ষাবর্ষ');
  const hasAnyGroup = selectedCandidates.some((c) => String(c.group || '').trim() !== '');
  const groupCol = (sMap.group && sCols.some((c) => c.key === sMap.group))
    ? sMap.group
    : (hasAnyGroup ? ensureStudentCol('group', 'group', 'বিভাগ') : '');

  const rows = excelStore.students.rows;
  const idxByRowId = new Map();
  const idxByUid = new Map();
  const idxByAdmId = new Map();
  const idxByPermId = new Map();
  const idxByClassRoll = new Map();

  rows.forEach((r, idx) => {
    if (!r || typeof r !== 'object') return;
    if (r._id) idxByRowId.set(String(r._id), idx);
    if (r._uid) idxByUid.set(String(r._uid), idx);
    if (r._admId) idxByAdmId.set(String(r._admId).trim(), idx);
    const rId = getRowField(r, sMap, ['id'], ['id', 'id_no', 'আইডি']).toLowerCase();
    const rReg = getRowField(r, sMap, ['reg_no'], ['reg_no', 'রেজিস্ট্রেশন_নং']).toLowerCase();
    if (rId) idxByPermId.set(rId, idx);
    if (rReg) idxByPermId.set(rReg, idx);
    const rCls = normalizeClassInput(getRowField(r, sMap, ['class_name'], ['class_name', 'class', 'শ্রেণি', 'শ্রেণী']), activeClassMap);
    const rRoll = normalizeRollKey(getRowField(r, sMap, ['roll'], ['roll', 'roll_no', 'রোল']));
    if (rCls.key && rRoll) {
      idxByClassRoll.set(`${rCls.key}::${rRoll}`, idx);
    }
  });

  // Lookup approved online admissions to backfill personal data if student originated from an Exam Result Sheet
  const admById = new Map();
  const admByPermId = new Map();
  const admByClassRoll = new Map();
  for (const adm of portalStore?.admissions || []) {
    if (!adm || adm.status !== 'approved') continue;
    if (adm.id) admById.set(String(adm.id).trim(), adm);
    if (adm.id_no) admByPermId.set(String(adm.id_no).trim().toLowerCase(), adm);
    if (adm.birth_reg) admByPermId.set(String(adm.birth_reg).trim().toLowerCase(), adm);
    const aCls = normalizeClassInput(adm.student_class || '', activeClassMap);
    const aRoll = normalizeRollKey(adm.roll_no);
    if (aCls.key && aRoll) {
      admByClassRoll.set(`${aCls.key}::${aRoll}`, adm);
    }
  }

  const now = new Date().toISOString();
  const mutatedIndices = new Set();
  let updatedCount = 0;
  let addedCount = 0;
  const promotedEntries = [];

  const fillColIfBlank = (rowObj, colKey, val) => {
    if (!colKey || !val) return;
    if (!String(rowObj[colKey] || '').trim()) {
      rowObj[colKey] = val;
    }
  };

  selectedCandidates.forEach((cand, seqIdx) => {
    const newRollVal = String(cand.newRoll ?? cand.oldRoll ?? '').trim().slice(0, 30);
    const oldRollVal = String(cand.oldRoll ?? '').trim();
    const oldRollNorm = normalizeRollKey(oldRollVal);
    const candRowId = String(cand.sourceRowId || '').trim();
    const candAdmId = String(cand.admId || '').trim();
    const candPermId = String(cand.studentId || cand.id || '').trim().toLowerCase();
    const candRegNo = String(cand.reg_no || '').trim().toLowerCase();

    const lookupIdxCandidates = [
      candRowId ? idxByRowId.get(candRowId) : undefined,
      candRowId ? idxByUid.get(candRowId) : undefined,
      candAdmId ? idxByAdmId.get(candAdmId) : undefined,
      candPermId ? idxByPermId.get(candPermId) : undefined,
      candRegNo ? idxByPermId.get(candRegNo) : undefined,
      (sourceClassKey && oldRollNorm) ? idxByClassRoll.get(`${sourceClassKey}::${oldRollNorm}`) : undefined,
    ];
    const matchedIdx = lookupIdxCandidates.find((idx) => idx !== undefined && !mutatedIndices.has(idx));

    const matchedAdm = (candAdmId && admById.get(candAdmId))
      || (candPermId && admByPermId.get(candPermId))
      || (candRegNo && admByPermId.get(candRegNo))
      || (sourceClassKey && oldRollNorm && admByClassRoll.get(`${sourceClassKey}::${oldRollNorm}`))
      || null;

    const histEntry = {
      fromClassId: sourceClassKey || rawSourceClass,
      fromClassName: sourceClassName || rawSourceClass,
      fromRoll: oldRollVal,
      fromYear: sourceYearLabel,
      fromExamId: sourceExamId,
      fromExamName: sourceExamName,
      gpa: cand.gpa ? String(cand.gpa) : '',
      meritRank: cand.meritRank ?? null,
      toClassId: targetClass.id,
      toClassName: targetClass.name,
      toRoll: newRollVal,
      toYear: targetSessionLabel,
      promotedAt: now,
    };

    const candName = String(cand.name || matchedAdm?.name_bn || matchedAdm?.name_en || '').trim();
    const candFather = String(cand.father || matchedAdm?.father_bn || '').trim();
    const candId = String(cand.studentId || cand.id || matchedAdm?.id_no || matchedAdm?.id || '').trim();
    const candGroup = String(cand.group || '').trim();

    if (matchedIdx !== undefined) {
      mutatedIndices.add(matchedIdx);
      const row = rows[matchedIdx];
      if (!row._uid) {
        row._uid = `stu_${Date.now()}_${seqIdx}_${Math.random().toString(36).slice(2, 5)}`;
      }
      row[classCol] = targetClass.name;
      if (classCol !== 'class_name' && row.class_name !== undefined) row.class_name = targetClass.name;
      row[rollCol] = newRollVal;
      if (rollCol !== 'roll' && row.roll !== undefined) row.roll = newRollVal;
      row[sessionCol] = targetSessionLabel;
      if (sessionCol !== 'session' && row.session !== undefined) row.session = targetSessionLabel;

      fillColIfBlank(row, nameCol, candName);
      fillColIfBlank(row, fatherCol, candFather);
      fillColIfBlank(row, idCol, candId);
      if (groupCol) fillColIfBlank(row, groupCol, candGroup);

      if (matchedAdm) {
        if (!row._admId && matchedAdm.id) row._admId = String(matchedAdm.id);
        fillColIfBlank(row, sMap.name_en || 'name_en', matchedAdm.name_en || '');
        fillColIfBlank(row, sMap.mother_bn || 'mother_bn', matchedAdm.mother_bn || '');
        fillColIfBlank(row, sMap.dob || 'dob', matchedAdm.dob || '');
        fillColIfBlank(row, sMap.mobile || 'mobile', matchedAdm.mobile || '');
        fillColIfBlank(row, sMap.address || 'address', matchedAdm.address || '');
        fillColIfBlank(row, sMap.blood || 'blood', matchedAdm.blood_group || '');
        fillColIfBlank(row, sMap.reg_no || 'reg_no', matchedAdm.birth_reg || '');
        if (matchedAdm.photo && !String(row[sMap.photo || 'photo'] || row.photo || '').trim()) {
          const pKey = sMap.photo || 'photo';
          row[pKey] = sanitizeImageUrl(matchedAdm.photo);
        }
      }

      row._promotedFrom = histEntry;
      row._promotionHistory = Array.isArray(row._promotionHistory) ? [...row._promotionHistory, histEntry] : [histEntry];
      row._updatedAt = now;
      updatedCount++;

      promotedEntries.push({
        roll: newRollVal,
        name: String(row[nameCol] || candName).trim(),
        father: String(row[fatherCol] || candFather).trim(),
        id: String(row[idCol] || candId).trim(),
        group: String((groupCol && row[groupCol]) || candGroup).trim(),
      });
    } else {
      const newRow = {
        _id: `row_${Date.now()}_${seqIdx}_${Math.random().toString(36).slice(2, 5)}`,
        _uid: `stu_${Date.now()}_${seqIdx}_${Math.random().toString(36).slice(2, 6)}`,
        _promotedFrom: histEntry,
        _promotionHistory: [histEntry],
        _updatedAt: now,
      };
      sCols.forEach((c) => { newRow[c.key] = ''; });
      newRow[rollCol] = newRollVal;
      newRow[classCol] = targetClass.name;
      newRow[sessionCol] = targetSessionLabel;
      newRow[nameCol] = candName;
      newRow[fatherCol] = candFather;
      newRow[idCol] = candId;
      if (groupCol) newRow[groupCol] = candGroup;

      if (matchedAdm) {
        if (matchedAdm.id) newRow._admId = String(matchedAdm.id);
        if (matchedAdm.name_en) newRow[sMap.name_en || 'name_en'] = matchedAdm.name_en;
        if (matchedAdm.mother_bn) newRow[sMap.mother_bn || 'mother_bn'] = matchedAdm.mother_bn;
        if (matchedAdm.dob) newRow[sMap.dob || 'dob'] = matchedAdm.dob;
        if (matchedAdm.mobile) newRow[sMap.mobile || 'mobile'] = matchedAdm.mobile;
        if (matchedAdm.address) newRow[sMap.address || 'address'] = matchedAdm.address;
        if (matchedAdm.blood_group) newRow[sMap.blood || 'blood'] = matchedAdm.blood_group;
        if (matchedAdm.birth_reg) newRow[sMap.reg_no || 'reg_no'] = matchedAdm.birth_reg;
        if (matchedAdm.photo) newRow[sMap.photo || 'photo'] = sanitizeImageUrl(matchedAdm.photo);
      }

      rows.push(newRow);
      addedCount++;

      promotedEntries.push({
        roll: newRollVal,
        name: candName,
        father: candFather,
        id: candId,
        group: candGroup,
      });
    }
  });

  excelStore.students.updatedAt = now;
  const portalChanged = ensureAcademicYearInPortal(portalStore, yearKey);

  let targetExamId = '';
  let targetExamAdded = 0;
  if (payload.syncToTargetExam) {
    const targetExamName = String(payload.targetExamName || 'অর্ধ-বার্ষিক পরীক্ষা').trim().slice(0, 80) || 'অর্ধ-বার্ষিক পরীক্ষা';
    const targetExamMetaKey = normExamKeyLocal(targetExamName, 'অর্ধ-বার্ষিক পরীক্ষা');
    if (!excelStore.results || typeof excelStore.results !== 'object') {
      excelStore.results = { activeExamId: '', exams: {} };
    }
    if (!excelStore.results.exams || typeof excelStore.results.exams !== 'object') {
      excelStore.results.exams = {};
    }

    let targetExam = Object.values(excelStore.results.exams).find((ex) => {
      const exClassKey = normalizeClassInput(ex.classId || ex.className || '', activeClassMap).key;
      const exYearKey = normalizeYearKey(ex.year || '');
      const exNameKey = normExamKeyLocal(ex.examName, 'বার্ষিক পরীক্ষা');
      return exClassKey === targetClass.id && exYearKey === yearKey && exNameKey === targetExamMetaKey;
    }) || null;

    if (!targetExam) {
      const newExamId = `exam_${targetClass.id}_${yearKey}_${Date.now()}`;
      targetExam = {
        id: newExamId,
        title: `${targetClass.name} শ্রেণি — ${targetExamName} (${targetSessionLabel})`,
        classId: targetClass.id,
        className: targetClass.name,
        examName: targetExamName,
        year: targetSessionLabel,
        published: false,
        publishedAt: null,
        passPercent: 33,
        maxPromoteFail: 0,
        promotionLabel: 'বিশেষ বিবেচনায় প্রমোটেড',
        columns: buildResultColumnsFromCurriculum(portalStore, targetClass.id),
        mapping: { roll: 'roll', name: 'name', father: 'father', id: '', group: 'group', optionalSubject: '' },
        rows: [],
        updatedAt: now,
      };
      excelStore.results.exams[newExamId] = targetExam;
    }

    const exMap = targetExam.mapping || {};
    const exRollKey = exMap.roll || 'roll';
    const exNameKey = exMap.name || 'name';
    const exFatherKey = exMap.father || 'father';
    const exGroupKey = exMap.group || 'group';
    const exIdKey = exMap.id || '';

    const existingRolls = new Set(
      (targetExam.rows || []).map((r) => normalizeRollKey(r[exRollKey] || r['রোল'] || '')).filter(Boolean)
    );

    for (const pe of promotedEntries) {
      const rk = normalizeRollKey(pe.roll);
      if (!rk || existingRolls.has(rk)) continue;
      existingRolls.add(rk);
      const rObj = {
        _id: `r_${targetClass.id}_${rk}_${Date.now()}_${targetExamAdded}`,
      };
      (targetExam.columns || []).forEach((c) => { rObj[c.key] = ''; });
      rObj[exRollKey] = pe.roll;
      if (exNameKey) rObj[exNameKey] = pe.name;
      if (exFatherKey) rObj[exFatherKey] = pe.father;
      if (exGroupKey) rObj[exGroupKey] = pe.group;
      if (exIdKey) rObj[exIdKey] = pe.id;
      targetExam.rows.push(rObj);
      targetExamAdded++;
    }

    targetExam.rows.sort((a, b) => {
      const ra = parseInt(bnToEnNumber(String(a[exRollKey] || '0')), 10);
      const rb = parseInt(bnToEnNumber(String(b[exRollKey] || '0')), 10);
      if (!Number.isNaN(ra) && !Number.isNaN(rb) && ra !== rb) return ra - rb;
      return String(a[exRollKey] || '').localeCompare(String(b[exRollKey] || ''), 'bn');
    });
    targetExam.updatedAt = now;
    excelStore.results.activeExamId = targetExam.id;
    targetExamId = targetExam.id;
  }

  return {
    promotedCount: updatedCount + addedCount,
    updatedCount,
    addedCount,
    targetClassId: targetClass.id,
    targetClassName: targetClass.name,
    targetSessionLabel,
    targetYearKey: yearKey,
    targetExamId,
    targetExamAdded,
    portalChanged,
  };
}

