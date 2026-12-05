import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const indexPath = path.join(ROOT, 'frontend', 'index.html');
const apiHelpersPath = path.join(ROOT, 'frontend', 'services', 'api', 'apiHelpers.js');
const testCorePath = path.join(ROOT, 'test_core.mjs');

function getTodayCompact() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function resolveVersion() {
  const args = process.argv.slice(2);
  const helpersSrc = fs.readFileSync(apiHelpersPath, 'utf-8');
  const currentMatch = helpersSrc.match(/export const APP_VERSION = '([^']+)'/);
  const currentVer = currentMatch ? currentMatch[1] : `${getTodayCompact()}_v1`;

  if (args.includes('--ci') && process.env.CF_PAGES_COMMIT_SHA) {
    const shortSha = String(process.env.CF_PAGES_COMMIT_SHA).trim().slice(0, 7);
    return `${getTodayCompact()}_${shortSha}`;
  }

  const explicit = args.find(a => !a.startsWith('--'));
  if (explicit) return explicit.trim();

  if (args.includes('--bump') || args.length === 0) {
    const m = currentVer.match(/^(\d{8})_v(\d+)$/);
    const today = getTodayCompact();
    if (m) {
      const nextNum = parseInt(m[2], 10) + 1;
      return `${today}_v${nextNum}`;
    }
    return `${today}_v1`;
  }

  return currentVer;
}

const nextVersion = resolveVersion();

// 1. Update frontend/index.html
let indexSrc = fs.readFileSync(indexPath, 'utf-8');
indexSrc = indexSrc
  .replace(/(var TARGET_VER = ')[^']+(';)/, `$1${nextVersion}$2`)
  .replace(/(\|\|\s*')[0-9]{8}_[a-zA-Z0-9_-]+(')/, `$1${nextVersion}$2`)
  .replace(/(app\.js\?v=)[^'"]+(['"])/g, `$1${nextVersion}$2`)
  .replace(/(css\/(?:tailwind|tokens|styles|campaigns|arena|visualLab)\.css\?v=)[^'"]+(['"])/g, `$1${nextVersion}$2`)
  .replace(/(assets\/images\/[^'"]+\?v=)[^'"]+(['"])/g, `$1${nextVersion}$2`);
fs.writeFileSync(indexPath, indexSrc, 'utf-8');

// 1b. Update frontend/lab-dev.html (if present)
const labDevPath = path.join(ROOT, 'frontend', 'lab-dev.html');
if (fs.existsSync(labDevPath)) {
  let labDevSrc = fs.readFileSync(labDevPath, 'utf-8');
  labDevSrc = labDevSrc.replace(/(\?v=)[0-9]{8}_[a-zA-Z0-9_-]+/g, `$1${nextVersion}`);
  fs.writeFileSync(labDevPath, labDevSrc, 'utf-8');
}

// 2. Update frontend/services/api/apiHelpers.js
let helpersSrc = fs.readFileSync(apiHelpersPath, 'utf-8');
helpersSrc = helpersSrc.replace(
  /export const APP_VERSION = '[^']+';/,
  `export const APP_VERSION = '${nextVersion}';`
);
fs.writeFileSync(apiHelpersPath, helpersSrc, 'utf-8');

// 2b. Update frontend/sw.js (if present)
const swPath = path.join(ROOT, 'frontend', 'sw.js');
if (fs.existsSync(swPath)) {
  let swSrc = fs.readFileSync(swPath, 'utf-8');
  swSrc = swSrc.replace(/const APP_VERSION = '[^']+';/, `const APP_VERSION = '${nextVersion}';`);
  fs.writeFileSync(swPath, swSrc, 'utf-8');
}

// 3. Update test_core.mjs assertion
let testCoreSrc = fs.readFileSync(testCorePath, 'utf-8');
testCoreSrc = testCoreSrc.replace(
  /assert\('APP_VERSION is synced to [^']+', curAppVer === '[^']+'\);/,
  `assert('APP_VERSION is synced to ${nextVersion}', curAppVer === '${nextVersion}');`
);
fs.writeFileSync(testCorePath, testCoreSrc, 'utf-8');

console.log(`[stamp-version] Synced version -> ${nextVersion}`);
