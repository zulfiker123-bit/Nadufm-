import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function curlBuffer(url) {
  return execFileSync('curl', ['-4', '-fsSL', '--connect-timeout', '10', '--max-time', '60', url], {
    maxBuffer: 64 * 1024 * 1024,
  });
}

function curlJson(url) {
  const buf = execFileSync(
    'curl',
    ['-4', '-fsSL', '-H', 'Accept: application/vnd.npm.install-v1+json', '--connect-timeout', '10', '--max-time', '30', url],
    { maxBuffer: 32 * 1024 * 1024 }
  );
  return JSON.parse(buf.toString('utf8'));
}

function parseVer(v) {
  const m = String(v || '').trim().match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return m ? [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)] : null;
}

function cmpVer(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function satisfiesClause(verStr, clause) {
  const v = parseVer(verStr);
  if (!v) return false;
  const c = clause.trim();
  if (!c || c === '*' || c.toLowerCase() === 'latest') return true;
  if (c.startsWith('^')) {
    const base = parseVer(c.slice(1));
    if (!base) return false;
    const upper = base[0] > 0
      ? [base[0] + 1, 0, 0]
      : base[1] > 0
        ? [0, base[1] + 1, 0]
        : [0, 0, base[2] + 1];
    return cmpVer(v, base) >= 0 && cmpVer(v, upper) < 0;
  }
  if (c.startsWith('~')) {
    const base = parseVer(c.slice(1));
    if (!base) return false;
    const upper = [base[0], base[1] + 1, 0];
    return cmpVer(v, base) >= 0 && cmpVer(v, upper) < 0;
  }
  const tokens = c.replace(/([<>]=?|=)\s+/g, '$1').split(/\s+/);
  for (const tok of tokens) {
    if (tok.startsWith('>=')) {
      const base = parseVer(tok.slice(2));
      if (!base || cmpVer(v, base) < 0) return false;
    } else if (tok.startsWith('<=')) {
      const base = parseVer(tok.slice(2));
      if (!base || cmpVer(v, base) > 0) return false;
    } else if (tok.startsWith('>')) {
      const base = parseVer(tok.slice(1));
      if (!base || cmpVer(v, base) <= 0) return false;
    } else if (tok.startsWith('<')) {
      const base = parseVer(tok.slice(1));
      if (!base || cmpVer(v, base) >= 0) return false;
    } else {
      const exact = parseVer(tok.replace(/^=/, ''));
      if (!exact || cmpVer(v, exact) !== 0) return false;
    }
  }
  return true;
}

function satisfies(verStr, rangeStr) {
  if (/^\d+\.\d+\.\d+-/.test(verStr)) return false;
  return String(rangeStr || '*').split('||').some((part) => satisfiesClause(verStr, part));
}

function extractTarball(tarballUrl, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const tgz = curlBuffer(tarballUrl);
  execFileSync('tar', ['-xzf', '-', '--strip-components=1', '-C', destDir], { input: tgz });
}

function installFromLock(lockPath) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  const entries = Object.entries(lock.packages || {}).filter(
    ([key, val]) => key.startsWith('node_modules/') && !val.dev && typeof val.resolved === 'string' && val.resolved.startsWith('https://')
  );
  if (entries.length === 0) return false;

  console.log(`Installing ${entries.length} packages via curl + tar from package-lock.json...`);
  entries.sort(([a], [b]) => a.length - b.length);
  for (const [relPath, meta] of entries) {
    const targetDir = path.join(ROOT_DIR, relPath);
    if (fs.existsSync(path.join(targetDir, 'package.json'))) continue;
    process.stdout.write(`+ ${relPath.replace(/^node_modules\//, '')}\n`);
    extractTarball(meta.resolved, targetDir);
  }
  return true;
}

function installFromManifest(pkgPath) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const deps = pkg.dependencies || {};
  const metadataCache = new Map();
  const placedTopLevel = new Map();
  const queue = Object.entries(deps).map(([name, range]) => ({ name, range, parentDir: null }));

  console.log('Resolving dependencies via curl + tar from registry.npmjs.org...');
  while (queue.length > 0) {
    const { name, range, parentDir } = queue.shift();
    let meta = metadataCache.get(name);
    if (!meta) {
      meta = curlJson(`https://registry.npmjs.org/${encodeURIComponent(name)}`);
      metadataCache.set(name, meta);
    }

    const existing = placedTopLevel.get(name);
    if (existing && satisfies(existing.version, range)) {
      continue;
    }

    const versions = Object.keys(meta.versions || {})
      .filter((v) => satisfies(v, range))
      .sort((a, b) => cmpVer(parseVer(b), parseVer(a)));
    const chosen = versions[0];
    if (!chosen) {
      throw new Error(`No matching version found for ${name}@${range}`);
    }
    const verInfo = meta.versions[chosen];
    const tarball = verInfo?.dist?.tarball;
    if (!tarball) {
      throw new Error(`Missing tarball URL for ${name}@${chosen}`);
    }

    let targetDir;
    if (!existing) {
      targetDir = path.join(ROOT_DIR, 'node_modules', name);
      placedTopLevel.set(name, { version: chosen });
    } else if (parentDir) {
      targetDir = path.join(parentDir, 'node_modules', name);
    } else {
      continue;
    }

    if (!fs.existsSync(path.join(targetDir, 'package.json'))) {
      process.stdout.write(`+ ${name}@${chosen}\n`);
      extractTarball(tarball, targetDir);
    }

    for (const [subName, subRange] of Object.entries(verInfo.dependencies || {})) {
      queue.push({ name: subName, range: subRange, parentDir: targetDir });
    }
  }
}

const lockPath = path.join(ROOT_DIR, 'package-lock.json');
const pkgPath = path.join(ROOT_DIR, 'package.json');

if (!fs.existsSync(pkgPath)) {
  console.error('package.json not found');
  process.exit(1);
}

const usedLock = fs.existsSync(lockPath) ? installFromLock(lockPath) : false;
if (!usedLock) {
  installFromManifest(pkgPath);
}

console.log('Done! Verifying core packages...');
for (const dep of Object.keys(JSON.parse(fs.readFileSync(pkgPath, 'utf8')).dependencies || {})) {
  const p = path.join(ROOT_DIR, 'node_modules', dep, 'package.json');
  if (!fs.existsSync(p)) {
    throw new Error(`Missing installed package: ${dep}`);
  }
}
console.log('All runtime dependencies installed cleanly.');
