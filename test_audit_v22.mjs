/**
 * TEST SUITE: STATIC & ARCHITECTURAL AUDIT V2.2 (5 AUDIT LAYERS)
 * Dự án: Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2 (vnuf2-itc-academic)
 *
 * Tự động kiểm toán 5 tầng chống lệch hướng cho Developer & AI Subagents:
 * - Layer 1: Quét tĩnh toàn bộ frontend/ (chặn cột cũ, tiền tố ID cũ, PascalCase cấm, onclick/window.*)
 * - Layer 2: Đồ thị import/export ES Modules không lỗi ReferenceError & đồng bộ data-action
 * - Layer 3: 100% Mutation CRUD ghi thật lên Supabase SSOT, đủ Cache Invalidation, không fallback ngầm
 * - Layer 4: Chuẩn hóa múi giờ Việt Nam (+07:00) hai chiều
 * - Layer 5: Edge-case helpers V2.2 & kiểm toán cấu trúc PROJECT_MAP.md + .agents/rules/
 */

const memStore = new Map();
const storageMock = (prefix = '') => ({
  getItem: (k) => (memStore.has(prefix + k) ? memStore.get(prefix + k) : null),
  setItem: (k, v) => memStore.set(prefix + k, String(v)),
  removeItem: (k) => memStore.delete(prefix + k),
  clear: () => {
    for (const key of Array.from(memStore.keys())) {
      if (!prefix || key.startsWith(prefix)) memStore.delete(key);
    }
  }
});

try {
  Object.defineProperty(globalThis, 'localStorage', { value: storageMock(''), configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: storageMock('sess_'), configurable: true, writable: true });
} catch (_) {
  globalThis.localStorage = storageMock('');
  globalThis.sessionStorage = storageMock('sess_');
}

globalThis.window = {
  location: { search: '', hostname: 'localhost', pathname: '/', hash: '' },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => {}
};
globalThis.document = {
  body: { appendChild: () => {}, querySelector: () => null, querySelectorAll: () => [], style: {}, classList: { add: () => {}, remove: () => {} } },
  documentElement: { classList: { add: () => {}, remove: () => {} }, setAttribute: () => {} },
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {}
};

import fs from 'fs';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import {
  SUPABASE_CONFIG,
  MUTATION_INVALIDATION_MAP,
  extractDriveId,
  buildDriveFolderUrl,
  getSessionAttendeeMssvs,
  getMemberCoins,
  safePostgresId,
  normalizeDateTimeToVN
} from './frontend/services/api.js';

import {
  formatForDateTimeLocal,
  isIdEqual,
  escapeHTML
} from './frontend/utils/dom.js';

import { renderMemberSpotlightCard } from './frontend/modules/templates.js';

let passed = 0;
let failed = 0;
const failureReport = [];

function assert(desc, condition, details = '') {
  if (condition) {
    console.log('  ✓', desc);
    passed++;
  } else {
    console.error('  ✗ FAIL:', desc, details ? `(${details})` : '');
    failed++;
    failureReport.push({ desc, details });
  }
}

function getAllFiles(dir, exts = ['.js']) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  for (const item of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, exts));
    } else if (exts.some(ext => item.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Loại bỏ comment (block & line) khỏi mã JS để tránh bắt nhầm ví dụ lịch sử trong JSDoc,
 * giữ nguyên chuỗi ký tự để quét chính xác code thực thi.
 */
function stripJsComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

console.log('===========================================================================');
console.log('🔍 KIỂM TOÁN TĨNH & KIẾN TRÚC CHUẨN SUPABASE V2.2 (test_audit_v22.mjs)');
console.log('===========================================================================');

// Tất cả file JS chạy thật trong frontend/ (loại trừ kho dữ liệu lịch sử seedSupabaseV2.js)
const allFrontendJsFiles = getAllFiles(path.join(__dirname, 'frontend'), ['.js']);
const liveFrontendJsFiles = allFrontendJsFiles.filter(f => path.basename(f) !== 'seedSupabaseV2.js');

// ============================================================================
// LAYER 1: QUÉT TĨNH CHỐNG SÓT CỘT CŨ, TIỀN TỐ CŨ, PASCALCASE & INLINE EVENTS
// ============================================================================
console.log('\n--- LAYER 1: Static Scan (Deprecated Columns, Legacy IDs, PascalCase & XSS Guards) ---');

// 1.1 Không còn apiMappers.js hoặc mapPgToSheetContract
const mapperFilePath = path.join(__dirname, 'frontend/services/api/apiMappers.js');
assert('frontend/services/api/apiMappers.js has been permanently removed', !fs.existsSync(mapperFilePath));

let mapperRefs = [];
for (const f of liveFrontendJsFiles) {
  const code = stripJsComments(fs.readFileSync(f, 'utf-8'));
  if (/\b(apiMappers|mapPgToSheetContract)\b/.test(code)) {
    mapperRefs.push(path.relative(__dirname, f).replace(/\\/g, '/'));
  }
}
assert('Zero live frontend files reference apiMappers or mapPgToSheetContract',
  mapperRefs.length === 0,
  mapperRefs.join(', ')
);

// 1.2 Không còn cột cũ đã bị loại bỏ trong Schema V2.2 (review_status, approval_status, drive_link, ...)
const deprecatedColumns = [
  'review_status',
  'approval_status',
  'drive_link',
  'drive_url',
  'document_url',
  'attendees_json',
  'gift_data',
  'badges_json',
  'wrong_ids_json',
  'bookmarked_ids_json'
];
const deprecatedHits = [];
for (const f of liveFrontendJsFiles) {
  const rel = path.relative(__dirname, f).replace(/\\/g, '/');
  const code = stripJsComments(fs.readFileSync(f, 'utf-8'));
  for (const col of deprecatedColumns) {
    if (new RegExp(`\\b${col}\\b`).test(code)) {
      deprecatedHits.push(`${rel} (${col})`);
    }
  }
}
assert('Zero live frontend files use deprecated V1 columns (review_status, approval_status, drive_link, ...)',
  deprecatedHits.length === 0,
  deprecatedHits.join(', ')
);

// 1.3 Không sinh hoặc so sánh tiền tố ID chuỗi kiểu Sheets cũ (MEET_01, 'MEET_' + ..., TASK_01, ...)
const legacyPrefixHits = [];
const legacyPrefixRegex = /['"`](MEET_|TASK_|SUB_|QUIZ_|ABS_)(?:\d|['"`]\s*\+|\$\{)/;
for (const f of liveFrontendJsFiles) {
  const rel = path.relative(__dirname, f).replace(/\\/g, '/');
  const code = stripJsComments(fs.readFileSync(f, 'utf-8'));
  if (legacyPrefixRegex.test(code)) {
    legacyPrefixHits.push(rel);
  }
}
assert('Zero live frontend files use legacy Sheet ID prefixes (MEET_, TASK_, SUB_, QUIZ_, ABS_)',
  legacyPrefixHits.length === 0,
  legacyPrefixHits.join(', ')
);

// 1.4 Không truy cập thuộc tính PascalCase Google Sheets trong UI/Controllers/Templates/API Facade
// (Ngoại lệ duy nhất: hàm biên normalizeUserProfile trong auth.js chuẩn hóa dữ liệu từ GAS)
const uiAndControllerFiles = [
  path.join(__dirname, 'frontend/app.js'),
  path.join(__dirname, 'frontend/services/api.js'),
  path.join(__dirname, 'frontend/services/api/apiHelpers.js'),
  ...getAllFiles(path.join(__dirname, 'frontend/modules'), ['.js'])
];
const bannedPascalProps = /\.(SessionID|TenBuoiHop|MaPin|DS_CoMat|NgayDienRa|NoiDungChuyenDe|LinkTaiLieu|TagChuyenDe|PhongHoc|AbsenceID|RequestID|LyDo|ChiTiet|MinhChung|ThoiGianGui|TaskID|TieuDe|MoTa|NguoiNhan|FolderID|SubID|SubmissionID|TenFile|DriveLink|ThoiGianNop|TrangThaiDuyet|DocID|TenTaiLieu|PhanLoai|LinkDrive|QuizID|ThoiGianPhut|DanhSachCauHoi|SoCauThi|ResultID|DiemSo|SoCauDung|TongSoCau|ChiTietTraLoi|ThoiGianLamGiay|IsOfficial|StreakDays|LastActiveDate|TotalQuestionsAnswered|TotalCorrect|WrongQuestionIds|BookmarkedQuestionIds|HoTen|TrangThai|NgayThamGia|Gift2010)\b/;
const pascalHits = [];
for (const f of uiAndControllerFiles) {
  const rel = path.relative(__dirname, f).replace(/\\/g, '/');
  let code = stripJsComments(fs.readFileSync(f, 'utf-8'));
  if (rel === 'frontend/modules/auth.js') {
    // Bỏ qua phần thân hàm biên normalizeUserProfile ở đầu auth.js
    code = code.replace(/export function normalizeUserProfile\([\s\S]*?\n\}/, '');
  }
  const m = code.match(bannedPascalProps);
  if (m) {
    pascalHits.push(`${rel} (${m[0]})`);
  }
}
assert('Zero UI/Controller/Template files read legacy Google Sheets PascalCase properties',
  pascalHits.length === 0,
  pascalHits.join(', ')
);

// 1.5 Không dùng inline event handlers (onclick=, onchange=, onsubmit=) trong HTML & Templates
const htmlAndTemplateFiles = [
  path.join(__dirname, 'frontend/index.html'),
  ...getAllFiles(path.join(__dirname, 'frontend/views'), ['.html']),
  path.join(__dirname, 'frontend/modules/templates.js'),
  ...getAllFiles(path.join(__dirname, 'frontend/modules/templates'), ['.js'])
];
const inlineEventHits = [];
for (const f of htmlAndTemplateFiles) {
  if (!fs.existsSync(f)) continue;
  const rel = path.relative(__dirname, f).replace(/\\/g, '/');
  const content = fs.readFileSync(f, 'utf-8');
  // Cho phép duy nhất onerror fallback của thẻ <link> CDN FontAwesome trong index.html
  if (/\bon(click|change|submit|keyup|keydown|input)\s*=/i.test(content)) {
    inlineEventHits.push(rel);
  }
}
assert('Zero HTML views or template modules contain inline DOM event handlers (onclick/onchange/onsubmit)',
  inlineEventHits.length === 0,
  inlineEventHits.join(', ')
);

// 1.6 Không so sánh cột boolean với chuỗi "TRUE"/"FALSE"
const uppercaseBoolHits = [];
for (const f of liveFrontendJsFiles) {
  const content = stripJsComments(fs.readFileSync(f, 'utf-8'));
  if (/\.(is_open|is_active)\s*===?\s*['"](TRUE|FALSE)['"]/i.test(content)) {
    uppercaseBoolHits.push(path.relative(__dirname, f).replace(/\\/g, '/'));
  }
}
assert('Zero files compare boolean columns (is_open, is_active) with string "TRUE"/"FALSE"',
  uppercaseBoolHits.length === 0,
  uppercaseBoolHits.join(', ')
);

// ============================================================================
// LAYER 2: KIỂM TOÁN ĐỒ THỊ IMPORT/EXPORT ES MODULES & EVENT DELEGATION
// ============================================================================
console.log('\n--- LAYER 2: ES Module Import/Export Graph & Event Delegation Audit ---');

// 2.1 Nạp thật toàn bộ module JS để xác nhận không có lỗi cú pháp hoặc liên kết
const loadedModules = new Map();
const failedImports = [];
for (const f of allFrontendJsFiles) {
  try {
    const mod = await import(pathToFileURL(f).href);
    loadedModules.set(path.resolve(f), mod);
  } catch (e) {
    failedImports.push(`${path.relative(__dirname, f).replace(/\\/g, '/')}: ${e.message}`);
  }
}
assert(`All ${allFrontendJsFiles.length} frontend ES modules import cleanly without SyntaxError or ReferenceError`,
  failedImports.length === 0,
  failedImports.join('; ')
);

// 2.2 Đối soát tĩnh từng named import `{ symbol } from './target.js'` phải tồn tại thật trong export của target
const brokenNamedImports = [];
const namedImportRegex = /import\s*\{([^}]+)\}\s*from\s*['"](\.[^'"]+)['"]/g;
for (const f of liveFrontendJsFiles) {
  const code = stripJsComments(fs.readFileSync(f, 'utf-8'));
  const rel = path.relative(__dirname, f).replace(/\\/g, '/');
  let m;
  while ((m = namedImportRegex.exec(code)) !== null) {
    const rawSpecifiers = m[1];
    const relTarget = m[2].split('?')[0];
    const absTarget = path.resolve(path.dirname(f), relTarget);
    const targetMod = loadedModules.get(absTarget);
    if (!targetMod) {
      brokenNamedImports.push(`${rel} -> missing target ${relTarget}`);
      continue;
    }
    const specs = rawSpecifiers.split(',').map(s => s.trim()).filter(Boolean);
    for (const spec of specs) {
      const exportedName = spec.split(/\s+as\s+/)[0].trim();
      if (exportedName && !(exportedName in targetMod)) {
        brokenNamedImports.push(`${rel}: "${exportedName}" not exported by ${relTarget}`);
      }
    }
  }
}
assert('Every named import across all frontend modules resolves to an existing export',
  brokenNamedImports.length === 0,
  brokenNamedImports.join('; ')
);

// 2.3 Kiểm tra các helper quan trọng luôn được khai báo/import tại mọi file có gọi
const criticalHelpers = [
  'isIdEqual',
  'formatForDateTimeLocal',
  'normalizeDateTimeToVN',
  'escapeHTML',
  'buildDriveFolderUrl',
  'getSessionAttendeeMssvs',
  'getMemberCoins'
];
const undeclaredHelpers = [];
for (const f of liveFrontendJsFiles) {
  const code = stripJsComments(fs.readFileSync(f, 'utf-8'));
  const rel = path.relative(__dirname, f).replace(/\\/g, '/');
  for (const helper of criticalHelpers) {
    if (new RegExp(`\\b${helper}\\s*\\(`).test(code)) {
      const declared = new RegExp(`(?:function\\s+${helper}\\b|(?:const|let|var)\\s+${helper}\\b|import[\\s\\S]*?\\b${helper}\\b[\\s\\S]*?from)`).test(code);
      if (!declared) {
        undeclaredHelpers.push(`${rel}: ${helper}`);
      }
    }
  }
}
assert('All critical helpers (isIdEqual, timezone, XSS, Drive/Wallet helpers) are declared/imported where called',
  undeclaredHelpers.length === 0,
  undeclaredHelpers.join(', ')
);

// 2.4 Đối soát mọi data-action trong HTML/Templates đều có handler xử lý
const dataActionsInMarkup = new Set();
for (const f of htmlAndTemplateFiles) {
  if (!fs.existsSync(f)) continue;
  const content = fs.readFileSync(f, 'utf-8');
  const re = /data-action=["']([^"']+)["']/g;
  let rm;
  while ((rm = re.exec(content)) !== null) {
    const act = rm[1].trim();
    if (act && !act.includes('$') && act !== '...') {
      dataActionsInMarkup.add(act);
    }
  }
}
const allLiveJsCombined = liveFrontendJsFiles.map(f => fs.readFileSync(f, 'utf-8')).join('\n');
const unhandledActions = [];
for (const act of dataActionsInMarkup) {
  const esc = act.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const handled = new RegExp(`['"]${esc}['"]\\s*:`).test(allLiveJsCombined) ||
                  new RegExp(`case\\s+['"]${esc}['"]`).test(allLiveJsCombined) ||
                  new RegExp(`action\\s*===?\\s*['"]${esc}['"]`).test(allLiveJsCombined);
  if (!handled) unhandledActions.push(act);
}
assert(`All ${dataActionsInMarkup.size} markup data-action attributes have registered handlers`,
  unhandledActions.length === 0,
  `Unhandled: ${unhandledActions.join(', ')}`
);

// ============================================================================
// LAYER 3: KIỂM TOÁN LUỒNG GHI THẬT SUPABASE/GAS & ZERO CRUD FALLBACK
// ============================================================================
console.log('\n--- LAYER 3: 100% Real Supabase/GAS Write Routing & Cache Invalidation Audit ---');

const CORE_DOMAINS = {
  AttendanceSessions: ['createAttendanceSession', 'updateAttendanceSession', 'deleteAttendanceSession', 'toggleAttendanceSession', 'updateAttendanceTopic'],
  AttendanceCheckin: ['checkInAttendance', 'adminManualCheckIn', 'record_session_checkin', 'recordSessionCheckin'],
  AbsenceRequests: ['submitAbsenceRequest', 'cancelAbsenceRequest', 'reviewAbsenceRequest'],
  Tasks: ['createTask', 'updateTask', 'deleteTask', 'toggleTaskStatus'],
  Submissions: ['submitTaskAssignment', 'reviewSubmission'],
  Documents: ['addDocument', 'createDocument', 'updateDocument', 'deleteDocument'],
  Quizzes: ['saveQuiz', 'deleteQuiz', 'submitQuiz', 'toggleQuizStatus', 'resetQuizSubmission', 'resetAllQuizSubmissions', 'recordQuizAnswer', 'updateWrongQuestions', 'clearWrongHistory', 'toggleQuestionBookmark', 'saveArenaResults'],
  Members: ['addMember', 'updateMember', 'toggleMemberStatus', 'resetMemberEmail'],
  GamificationAndCampaigns: ['saveMemberGift', 'claimMemberGift', 'applyQuizBonusVoucher', 'redeemPrivilegeVoucher', 'claimWeeklyQuests', 'adjustMemberCoins', 'saveCampaignConfig', 'setActiveCampaign']
};

const writeActionsList = SUPABASE_CONFIG.WRITE_ACTIONS || [];
const missingFromWriteConfig = [];
for (const [domain, actions] of Object.entries(CORE_DOMAINS)) {
  for (const act of actions) {
    if (!writeActionsList.includes(act)) {
      missingFromWriteConfig.push(`${domain}.${act}`);
    }
  }
}
assert('SUPABASE_CONFIG.WRITE_ACTIONS registers 100% of CRUD mutations across all 9 domains',
  missingFromWriteConfig.length === 0,
  missingFromWriteConfig.join(', ')
);

const domainFiles = getAllFiles(path.join(__dirname, 'frontend/services/api/domains'), ['.js']);
const domainsCombined = domainFiles.map(f => fs.readFileSync(f, 'utf-8')).join('\n');

const missingDomainHandlers = [];
const nonRealClientWriters = [];
for (const act of writeActionsList) {
  const re = new RegExp(`action\\s*===?\\s*['"]${act}['"]`);
  const match = re.exec(domainsCombined);
  if (!match) {
    missingDomainHandlers.push(act);
    continue;
  }
  const snippet = domainsCombined.slice(match.index, match.index + 2500);
  if (!/client\s*\.\s*(from|rpc)\s*\(/.test(snippet)) {
    nonRealClientWriters.push(act);
  }
}
assert('Every action in WRITE_ACTIONS has a dedicated handler in frontend/services/api/domains/',
  missingDomainHandlers.length === 0,
  missingDomainHandlers.join(', ')
);
assert('Every write handler executes real queries via Supabase client (client.from or client.rpc)',
  nonRealClientWriters.length === 0,
  nonRealClientWriters.join(', ')
);

const missingInvalidation = writeActionsList.filter(act => !MUTATION_INVALIDATION_MAP[act]);
assert('Every action in WRITE_ACTIONS is registered in MUTATION_INVALIDATION_MAP',
  missingInvalidation.length === 0,
  missingInvalidation.join(', ')
);

const apiFacadeCode = stripJsComments(fs.readFileSync(path.join(__dirname, 'frontend/services/api.js'), 'utf-8'));
assert('api.js enforces zero silent fallback to GAS on Supabase CRUD read/write failures',
  apiFacadeCode.includes("errorCode: 'SUPABASE_READ_ERROR'") &&
  apiFacadeCode.includes("errorCode: 'SUPABASE_WRITE_ERROR'") &&
  !apiFacadeCode.includes('Supabase Fallback Activated')
);

// ============================================================================
// LAYER 4: KIỂM TOÁN MÚI GIỜ VIỆT NAM (+07:00)
// ============================================================================
console.log('\n--- LAYER 4: Vietnam Timezone (+07:00) Bi-directional Audit ---');

assert('normalizeDateTimeToVN appends +07:00 to naive datetime-local (YYYY-MM-DDTHH:mm)',
  normalizeDateTimeToVN('2026-11-25T18:30') === '2026-11-25T18:30:00+07:00'
);
assert('normalizeDateTimeToVN appends +07:00 to space-separated datetime',
  normalizeDateTimeToVN('2026-11-25 18:30:00') === '2026-11-25T18:30:00+07:00'
);
assert('normalizeDateTimeToVN converts date-only (YYYY-MM-DD) to 18:30:00+07:00',
  normalizeDateTimeToVN('2026-11-25') === '2026-11-25T18:30:00+07:00'
);
assert('normalizeDateTimeToVN preserves existing +07:00 offset without duplication',
  normalizeDateTimeToVN('2026-11-25T18:30:00+07:00') === '2026-11-25T18:30:00+07:00'
);
assert('formatForDateTimeLocal converts UTC Z timestamp accurately to UTC+7',
  formatForDateTimeLocal('2026-11-24T17:00:00Z') === '2026-11-25T00:00'
);
assert('Roundtrip formatForDateTimeLocal(normalizeDateTimeToVN(x)) === x',
  formatForDateTimeLocal(normalizeDateTimeToVN('2026-11-25T18:30')) === '2026-11-25T18:30'
);

// ============================================================================
// LAYER 5: HELPERS V2.2, SPOTLIGHT EDGE-CASES & QUY TẮC AI GOVERNANCE
// ============================================================================
console.log('\n--- LAYER 5: V2.2 Helpers, UI Edge-Cases & AI Rule Governance Audit ---');

assert('isIdEqual matches int and string safely & rejects null/mismatch',
  isIdEqual(11, '11') && isIdEqual(' 11 ', 11) && !isIdEqual(11, 12) && !isIdEqual(null, 11)
);
assert('safePostgresId parses integer strings to numbers and preserves non-int IDs',
  safePostgresId('25') === 25 && safePostgresId('CAMP_OCT20') === 'CAMP_OCT20'
);
assert('extractDriveId & buildDriveFolderUrl convert raw folder IDs and full URLs cleanly',
  extractDriveId('https://drive.google.com/drive/folders/1l7m7nOLZWezMev7ZZ0NR0wmZIHu9l0hJ?usp=sharing') === '1l7m7nOLZWezMev7ZZ0NR0wmZIHu9l0hJ' &&
  buildDriveFolderUrl('1l7m7nOLZWezMev7ZZ0NR0wmZIHu9l0hJ') === 'https://drive.google.com/drive/folders/1l7m7nOLZWezMev7ZZ0NR0wmZIHu9l0hJ'
);
assert('getSessionAttendeeMssvs & getMemberCoins extract relational V2.2 data accurately',
  getSessionAttendeeMssvs({ session_attendees: [{ mssv: '2251120001' }, { mssv: '2251120001' }] }).length === 1 &&
  getMemberCoins({ member_wallets: [{ coins_balance: 150 }] }) === 150
);

const openSpotlightHtml = renderMemberSpotlightCard({
  id: 12,
  title: 'Chuyên đề Kiểm thử V2.2',
  session_date: '2099-12-31T18:30:00+07:00',
  is_open: true,
  category_tag: 'GENERAL',
  location: 'Phòng Lab 02'
}, false, null);
assert('renderMemberSpotlightCard renders quick PIN check-in button when is_open = true',
  openSpotlightHtml.includes('open-quick-pin-modal')
);

const closedSpotlightHtml = renderMemberSpotlightCard({
  id: 13,
  title: 'Chuyên đề Đã đóng',
  session_date: '2020-01-01T18:30:00+07:00',
  is_open: false
}, false, null);
assert('renderMemberSpotlightCard hides quick PIN button when is_open = false',
  closedSpotlightHtml.includes('Điểm danh đã đóng') && !closedSpotlightHtml.includes('open-quick-pin-modal')
);

// Kiểm toán kiến trúc AI Rules & PROJECT_MAP.md chống phình ngữ cảnh
const projectMapPath = path.join(__dirname, 'PROJECT_MAP.md');
assert('PROJECT_MAP.md exists at repository root and stays concise (40-85 lines)',
  fs.existsSync(projectMapPath) && (() => {
    const lines = fs.readFileSync(projectMapPath, 'utf-8').trim().split(/\r?\n/).length;
    return lines >= 40 && lines <= 85;
  })()
);

const globalRulePath = path.join(__dirname, '.agents/rules/global.md');
assert('.agents/rules/global.md is always_on, <= 15 body lines, and enforces npm run verify',
  fs.existsSync(globalRulePath) && (() => {
    const raw = fs.readFileSync(globalRulePath, 'utf-8');
    const body = raw.replace(/^---[\s\S]*?---\s*/, '').trim();
    const bodyLines = body.split(/\r?\n/).length;
    return raw.includes('trigger: always_on') && bodyLines <= 15 && body.includes('npm run verify');
  })()
);

const uiRuleRaw = fs.readFileSync(path.join(__dirname, '.agents/rules/ui-design-rule.md'), 'utf-8');
const apiRuleRaw = fs.readFileSync(path.join(__dirname, '.agents/rules/api-mock-sync-rule.md'), 'utf-8');
assert('.agents/rules/ui-design-rule.md and api-mock-sync-rule.md are scoped via trigger: glob',
  uiRuleRaw.includes('trigger: glob') && uiRuleRaw.includes('globs:') &&
  apiRuleRaw.includes('trigger: glob') && apiRuleRaw.includes('globs:')
);

console.log('\n===========================================================================');
console.log(`📊 KẾT QUẢ KIỂM TOÁN V2.2: ${passed} PASSED | ${failed} FAILED`);
console.log('===========================================================================');

if (failed > 0) {
  failureReport.forEach((f, idx) => {
    console.error(`  ${idx + 1}. [FAIL] ${f.desc}${f.details ? ` -> ${f.details}` : ''}`);
  });
  process.exit(1);
}

console.log('🎉 TOÀN BỘ 5 TẦNG KIỂM TOÁN TĨNH & KIẾN TRÚC V2.2 ĐẠT 100%!');
process.exit(0);
