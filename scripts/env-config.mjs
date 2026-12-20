import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');

function stripMatchingQuotes(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }
  return value;
}

export function loadLocalEnvFile(envPath = path.join(ROOT_DIR, '.env')) {
  const loadedKeys = [];
  if (!fs.existsSync(envPath)) {
    return { envFilePresent: false, loadedKeys };
  }
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const cleanLine = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIndex = cleanLine.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = cleanLine.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    const rawVal = cleanLine.slice(eqIndex + 1).trim();
    const val = stripMatchingQuotes(rawVal);
    if (process.env[key] === undefined) {
      process.env[key] = val;
      loadedKeys.push(key);
    }
  }
  return { envFilePresent: true, loadedKeys };
}

function parseListenTarget(rawValue, fallbackPort = 3000) {
  if (rawValue === undefined || rawValue === null) {
    return { valid: true, isSocket: false, target: fallbackPort, sourceValue: '' };
  }
  const trimmed = String(rawValue).trim();
  if (!trimmed) {
    return { valid: true, isSocket: false, target: fallbackPort, sourceValue: '' };
  }
  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isInteger(num) && num >= 1 && num <= 65535) {
      return { valid: true, isSocket: false, target: num, sourceValue: trimmed };
    }
    return { valid: false, isSocket: false, target: fallbackPort, sourceValue: trimmed };
  }
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.startsWith('\\\\.\\pipe\\')) {
    return { valid: true, isSocket: true, target: trimmed, sourceValue: trimmed };
  }
  return { valid: false, isSocket: false, target: fallbackPort, sourceValue: trimmed };
}

export function resolveRuntimeEnv({ defaultNodeEnv } = {}) {
  const envLoad = loadLocalEnvFile();
  if (!process.env.NODE_ENV && defaultNodeEnv) {
    process.env.NODE_ENV = defaultNodeEnv;
  }

  const errors = [];
  const warnings = [];

  const rawNodeEnv = String(process.env.NODE_ENV || 'development').trim();
  const nodeEnv = rawNodeEnv || 'development';
  const isProduction = nodeEnv === 'production';

  const hasNginxPort = Boolean(String(process.env.NGINX_PORT || '').trim());
  const hasDefaultAppPort = Boolean(String(process.env.DEFAULT_APP_PORT || '').trim());
  const portVarName = hasNginxPort && hasDefaultAppPort ? 'DEFAULT_APP_PORT' : 'PORT';
  const parsedPort = parseListenTarget(process.env[portVarName], 3000);
  if (!parsedPort.valid) {
    errors.push(`${portVarName}="${parsedPort.sourceValue}" is invalid; expected a port between 1 and 65535 or a socket path.`);
  }

  const host = String(process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';
  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  const hasCustomAdminPassword = adminPassword.trim().length > 0;
  if (!hasCustomAdminPassword) {
    warnings.push('ADMIN_PASSWORD is not set; using built-in default admin credential hash.');
  } else if (adminPassword.trim().length < 8) {
    warnings.push('ADMIN_PASSWORD is shorter than 8 characters; consider using a stronger password in production.');
  }

  const requiredDirs = [
    path.join(ROOT_DIR, 'data'),
    path.join(ROOT_DIR, 'data', 'backups'),
    path.join(ROOT_DIR, 'public'),
    path.join(ROOT_DIR, 'public', 'uploads'),
    path.join(ROOT_DIR, 'views'),
  ];
  for (const dirPath of requiredDirs) {
    if (!fs.existsSync(dirPath)) {
      if (dirPath.endsWith('backups') || dirPath.endsWith('uploads')) {
        fs.mkdirSync(dirPath, { recursive: true });
      } else {
        errors.push(`Missing required directory: ${path.relative(ROOT_DIR, dirPath)}`);
      }
    }
  }

  const vendorPdfPath = path.join(ROOT_DIR, 'public', 'vendor', 'html2pdf.bundle.min.js');
  if (!fs.existsSync(vendorPdfPath)) {
    warnings.push('public/vendor/html2pdf.bundle.min.js is missing; PDF export fallback may fail.');
  }

  const nodeMajor = Number(process.versions.node.split('.')[0] || 0);
  if (nodeMajor < 20) {
    errors.push(`Node.js >= 20 is required (detected v${process.versions.node}).`);
  }

  return {
    rootDir: ROOT_DIR,
    nodeVersion: process.versions.node,
    nodeEnv,
    isProduction,
    host,
    listenTarget: parsedPort.target,
    isSocket: parsedPort.isSocket,
    portVarName,
    hasCustomAdminPassword,
    envFilePresent: envLoad.envFilePresent,
    loadedFromEnvFile: envLoad.loadedKeys,
    errors,
    warnings,
  };
}
