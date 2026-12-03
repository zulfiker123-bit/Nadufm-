import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const BUNDLED_DATA_DIR = path.dirname(__filename);

let cachedWritableDir = null;

function isDirWritable(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const probe = path.join(dirPath, `.write-probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probe, 'ok', 'utf8');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function areExistingJsonFilesWritable(dirPath) {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith('.json')) {
        fs.accessSync(path.join(dirPath, entry.name), fs.constants.R_OK | fs.constants.W_OK);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function getWritableDataDir() {
  if (cachedWritableDir) return cachedWritableDir;

  const envDir = String(process.env.DATA_DIR || '').trim();
  const candidates = [
    envDir ? path.resolve(envDir) : '',
    BUNDLED_DATA_DIR,
    path.join(os.tmpdir(), 'nadufm-madrasah-data'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (isDirWritable(candidate) && (candidate !== BUNDLED_DATA_DIR || areExistingJsonFilesWritable(candidate))) {
      cachedWritableDir = candidate;
      return cachedWritableDir;
    }
  }

  cachedWritableDir = path.join(os.tmpdir(), 'nadufm-madrasah-data');
  try {
    fs.mkdirSync(cachedWritableDir, { recursive: true });
  } catch {
    // Ignore if even tmpdir cannot be created; callers handle memory-only fallback
  }
  return cachedWritableDir;
}

export function getBundledDataPath(filename) {
  return path.join(BUNDLED_DATA_DIR, filename);
}

export function getWritableDataPath(filename) {
  return path.join(getWritableDataDir(), filename);
}

export function getWritableSubDir(subdirName) {
  const target = path.join(getWritableDataDir(), subdirName);
  try {
    fs.mkdirSync(target, { recursive: true });
    return target;
  } catch {
    const fallback = path.join(os.tmpdir(), 'nadufm-madrasah-data', subdirName);
    try {
      fs.mkdirSync(fallback, { recursive: true });
    } catch {
      // Ignore
    }
    return fallback;
  }
}

export function readDataJson(filename) {
  const writablePath = getWritableDataPath(filename);
  const bundledPath = getBundledDataPath(filename);
  const pathsToTry = writablePath === bundledPath ? [writablePath] : [writablePath, bundledPath];

  for (const filePath of pathsToTry) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const raw = fs.readFileSync(filePath, 'utf8');
      if (!raw || !raw.trim()) continue;
      return JSON.parse(raw);
    } catch {
      // Try next fallback path
    }
  }
  return null;
}

export function writeDataJson(filename, payload) {
  const targetPath = getWritableDataPath(filename);
  const jsonText = JSON.stringify(payload, null, 2);
  try {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, jsonText, 'utf8');
    return true;
  } catch (err) {
    console.warn(`Failed to write ${filename} to ${targetPath}:`, err?.message || err);
    return false;
  }
}
