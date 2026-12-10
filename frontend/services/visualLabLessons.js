// ====================================================================
// TẦNG 1: BỘ NẠP & DANH MỤC BÀI HỌC VISUAL LAB (LAZY-LOAD JSON)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Kiến trúc Cách B (GitHub Pages Static JSON + Lazy Load):
// - Danh mục nhẹ (~3 KB) chứa metadata các bài học để hiển thị tức thì.
// - Nội dung chi tiết mỗi bài (30–150 KB/bài) nằm tại:
//   ./data/visual-lab/<lesson_id>.json
//   và chỉ được fetch khi người dùng bấm mở đúng bài đó.
// ====================================================================

import { APP_VERSION } from './api/apiHelpers.js';

/**
 * @typedef {import('../types.js').VisualLabLesson} VisualLabLesson
 */

const DEFAULT_VISUAL_LAB_CATALOG = [
  {
    lesson_id: 'web-00-request-lifecycle',
    session_order: 4,
    chapter_title: 'Buổi 4: Web 1 — HTML5, CSS3 & GitHub Pages',
    title: 'Bài 1: Vòng Đời Của Một Yêu Cầu Web (Trình duyệt → DNS → Máy chủ)',
    subtitle: 'Hiểu trọn vẹn điều gì xảy ra trong 200ms khi bạn gõ một địa chỉ web và nhấn Enter.',
    topic: 'web',
    duration_label: '12 phút',
    level_label: 'Nhập môn',
    total_coins: 30,
    mode_counts: { learn: 6, practice: 2, design_lab: 1 },
    file: './data/visual-lab/web-00-request-lifecycle.json'
  },
  {
    lesson_id: 'html-01-co-ban',
    session_order: 4,
    chapter_title: 'Buổi 4: Web 1 — HTML5, CSS3 & GitHub Pages',
    title: 'Bài 2: Giải Mã HTML & Tạo Thẻ Profile Đầu Tiên',
    subtitle: 'Hiểu bản chất HTML qua mô hình trực quan, tự lắp ghép thẻ và kiểm chứng kết quả ngay trên trình duyệt.',
    topic: 'web',
    duration_label: '15 phút',
    level_label: 'Cơ bản',
    total_coins: 40,
    mode_counts: { learn: 6, practice: 4, design_lab: 1 },
    file: './data/visual-lab/html-01-co-ban.json'
  },
  {
    lesson_id: 'web-01-html-css-github-pages',
    session_order: 4,
    chapter_title: 'Buổi 4: Web 1 — HTML5, CSS3 & GitHub Pages',
    title: 'Bài 3: HTML5 Ngữ Nghĩa, CSS3 Box Model & GitHub Pages',
    subtitle: 'Tự tay hoàn thiện Trang Web Giới Thiệu Cá Nhân (index.html), đóng gói Box Model 4 lớp và xuất bản lên GitHub Pages.',
    topic: 'web',
    duration_label: '20 phút',
    level_label: 'Cơ bản',
    total_coins: 40,
    mode_counts: { learn: 5, practice: 4, design_lab: 1 },
    file: './data/visual-lab/web-01-html-css-github-pages.json'
  },
  {
    lesson_id: 'web-03-flexbox-responsive',
    session_order: 5,
    chapter_title: 'Buổi 5: Web 2 — Flexbox, JS Form & API',
    title: 'Bài 4: Bố Cục Flexbox & Responsive Di Động',
    subtitle: 'Sắp xếp các thẻ nội dung gọn gàng trên cả máy tính lẫn điện thoại bằng Display Flex, Gap và Media Query.',
    topic: 'web',
    duration_label: '15 phút',
    level_label: 'Cơ bản',
    total_coins: 30,
    mode_counts: { learn: 5, practice: 2, design_lab: 1 },
    file: './data/visual-lab/web-03-flexbox-responsive.json'
  },
  {
    lesson_id: 'web-04-js-form-fetch',
    session_order: 5,
    chapter_title: 'Buổi 5: Web 2 — Flexbox, JS Form & API',
    title: 'Bài 5: JavaScript DOM, Kiểm Tra Form & JSON Fetch',
    subtitle: 'Biến Trang Web Cá Nhân thành trang tương tác: bắt sự kiện Form bằng JS DOM, kiểm tra dữ liệu đầu vào và mô phỏng gửi JSON qua Fetch.',
    topic: 'web',
    duration_label: '20 phút',
    level_label: 'Cơ bản',
    total_coins: 40,
    mode_counts: { learn: 5, practice: 4, design_lab: 1 },
    file: './data/visual-lab/web-04-js-form-fetch.json'
  },
  {
    lesson_id: 'web-05-api-connect',
    session_order: 5,
    chapter_title: 'Buổi 5: Web 2 — Flexbox, JS Form & API',
    title: 'Bài 6: API Là Gì & Cách Web Kết Nối CSDL',
    subtitle: 'Hiểu vai trò của API làm cầu nối bảo mật giữa trình duyệt (Fetch JSON) và Cơ sở dữ liệu, chuẩn bị sẵn sàng cho Buổi 6 (SQL) và Buổi 7 (GAS).',
    topic: 'web',
    duration_label: '15 phút',
    level_label: 'Cơ bản',
    total_coins: 30,
    mode_counts: { learn: 5, practice: 2, design_lab: 1 },
    file: './data/visual-lab/web-05-api-connect.json'
  },
  {
    lesson_id: 'gas-01-sheets-webapp',
    session_order: 7,
    chapter_title: 'Buổi 7: Google Apps Script (GAS) & Nối Web Form',
    title: 'Bài 7: Google Apps Script — Biến Google Sheets Thành API',
    subtitle: 'Hiểu vai trò Google Apps Script làm cầu nối an toàn nhận dữ liệu từ Web và ghi thẳng vào bảng Google Sheets.',
    topic: 'web',
    duration_label: '15 phút',
    level_label: 'Cơ bản',
    total_coins: 30,
    mode_counts: { learn: 5, practice: 2, design_lab: 1 },
    file: './data/visual-lab/gas-01-sheets-webapp.json'
  },
  {
    lesson_id: 'gas-02-form-to-sheets',
    session_order: 7,
    chapter_title: 'Buổi 7: Google Apps Script (GAS) & Nối Web Form',
    title: 'Bài 8: Nối Web Form Với Google Sheets & Đọc Danh Sách',
    subtitle: 'Hoàn thiện quy trình 2 chiều: gửi biểu mẫu lưu thật vào Google Sheets (POST) và tải danh sách về trang web (GET).',
    topic: 'web',
    duration_label: '15 phút',
    level_label: 'Cơ bản',
    total_coins: 30,
    mode_counts: { learn: 5, practice: 2, design_lab: 1 },
    file: './data/visual-lab/gas-02-form-to-sheets.json'
  },
  {
    lesson_id: 'sql-00-excel-to-table',
    session_order: 6,
    chapter_title: 'Buổi 6: CSDL & SQL 1 — Từ Excel Đến Bảng Dữ Liệu',
    title: 'Bài 1: Từ Excel / Google Sheets Đến Bảng CSDL & Khóa Chính',
    subtitle: 'Hiểu vì sao bảng tính gộp ô dễ lỗi và cách tổ chức bảng chuẩn với Khóa chính (PK) trước khi nối Google Sheets.',
    topic: 'sql',
    duration_label: '15 phút',
    level_label: 'Cơ bản',
    total_coins: 30,
    mode_counts: { learn: 5, practice: 2, design_lab: 1 },
    file: './data/visual-lab/sql-00-excel-to-table.json'
  },
  {
    lesson_id: 'sql-01-select-where-insert',
    session_order: 6,
    chapter_title: 'Buổi 6: CSDL & SQL 1 — Từ Excel Đến Bảng Dữ Liệu',
    title: 'Bài 2: Đọc, Lọc & Ghi Dữ Liệu Cơ Bản (SELECT, WHERE, INSERT)',
    subtitle: 'Làm quen 3 câu lệnh SQL thiết yếu qua phép so sánh trực tiếp với bộ lọc Filter và thao tác thêm dòng trong Excel.',
    topic: 'sql',
    duration_label: '15 phút',
    level_label: 'Cơ bản',
    total_coins: 30,
    mode_counts: { learn: 5, practice: 3, design_lab: 1 },
    file: './data/visual-lab/sql-01-select-where-insert.json'
  },
  {
    lesson_id: 'sql-01-select-join',
    session_order: 6,
    chapter_title: 'Buổi 6: CSDL & SQL 1 — Từ Excel Đến Bảng Dữ Liệu',
    title: 'Bài 3: Khóa Ngoại & Ghép Bảng JOIN (Nâng cao)',
    subtitle: 'Quan sát cách 2 bảng Sinh viên và Điểm thi liên kết qua Khóa ngoại mssv và ghép dữ liệu bằng INNER JOIN.',
    topic: 'sql',
    duration_label: '12 phút',
    level_label: 'Nâng cao',
    total_coins: 30,
    mode_counts: { learn: 5, practice: 2, design_lab: 1 },
    file: './data/visual-lab/sql-01-select-join.json'
  }
];

/** @type {any[]} */
const VISUAL_LAB_CATALOG = DEFAULT_VISUAL_LAB_CATALOG.map((item) => ({ ...item }));
/** @type {Map<string, VisualLabLesson>} */
const LESSON_CACHE = new Map();
/** @type {Map<string, Promise<VisualLabLesson|null>>} */
const PENDING_LOADS = new Map();
/** @type {Map<string, string[]>} */
const SESSION_LAB_BINDINGS = new Map();
/** @type {Map<string, any>} */
const LAB_PROBLEMS_BY_CODE = new Map();
/** @type {Set<string>} */
const HIDDEN_LESSON_IDS = new Set();
let catalogLoaded = false;

function readLocalSessionBindings() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem('bht_vlab_session_bindings');
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized = {};
    Object.keys(parsed).forEach((k) => {
      const val = parsed[k];
      if (Array.isArray(val)) normalized[k] = val.filter(Boolean).map(String);
      else if (typeof val === 'string' && val.trim()) normalized[k] = [val.trim()];
    });
    return normalized;
  } catch (_) {
    return {};
  }
}

function writeLocalSessionBinding(sessionId, lessonIds) {
  try {
    if (typeof localStorage === 'undefined') return;
    const map = readLocalSessionBindings();
    const list = Array.isArray(lessonIds) ? lessonIds.filter(Boolean).map(String) : [];
    if (list.length > 0) map[String(sessionId)] = list;
    else delete map[String(sessionId)];
    localStorage.setItem('bht_vlab_session_bindings', JSON.stringify(map));
  } catch (_) {}
}

function isNodeRuntime() {
  return typeof window === 'undefined' && typeof process !== 'undefined' && Boolean(process.versions && process.versions.node);
}

function withCacheVersion(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl || !APP_VERSION) return cleanUrl;
  const sep = cleanUrl.includes('?') ? '&' : '?';
  return `${cleanUrl}${sep}v=${encodeURIComponent(APP_VERSION)}`;
}

async function readJsonFromLocalOrFetch(relativePath) {
  if (isNodeRuntime()) {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { fileURLToPath } = await import('node:url');
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const cleanRel = String(relativePath || '').replace(/^\.\//, '');
    const fullPath = path.resolve(dir, '..', cleanRel);
    return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  }
  const res = await fetch(withCacheVersion(relativePath));
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} khi tải ${relativePath}`);
  }
  return res.json();
}

function buildCatalogEntry(lesson, fileHint = '', existingMeta = null) {
  const existingChapter = existingMeta && existingMeta.chapter_title ? existingMeta.chapter_title : '';
  const hasSessionChapter = /^Buổi\s+\d+/i.test(existingChapter);
  return {
    lesson_id: lesson.lesson_id,
    session_order: Number(existingMeta?.session_order ?? lesson.session_order) || 99,
    chapter_title: hasSessionChapter ? existingChapter : (lesson.chapter_title || existingChapter || '01. Nền tảng Web'),
    title: lesson.title || lesson.lesson_id,
    subtitle: lesson.subtitle || '',
    topic: lesson.topic || 'web',
    duration_label: lesson.duration_label || '15 phút',
    level_label: lesson.level_label || 'Cơ bản',
    total_coins: Number(lesson.total_coins) || 0,
    mode_counts: {
      learn: getLessonModeSteps(lesson, 'learn').length,
      practice: getLessonModeSteps(lesson, 'practice').length,
      design_lab: getLessonModeSteps(lesson, 'design_lab').length
    },
    file: fileHint || `./data/visual-lab/${lesson.lesson_id}.json`
  };
}

/**
 * Nạp danh mục nhẹ `index.json` từ thư mục tĩnh (chạy 1 lần, an toàn khi offline)
 * @returns {Promise<any[]>}
 */
export async function loadVisualLabCatalog() {
  if (catalogLoaded) return VISUAL_LAB_CATALOG;
  try {
    const data = await readJsonFromLocalOrFetch('./data/visual-lab/index.json');
    if (Array.isArray(data)) {
      data.forEach((entry) => {
        if (!entry || !entry.lesson_id) return;
        const idx = VISUAL_LAB_CATALOG.findIndex((c) => c.lesson_id === entry.lesson_id);
        if (idx >= 0) {
          VISUAL_LAB_CATALOG[idx] = { ...VISUAL_LAB_CATALOG[idx], ...entry };
        } else {
          VISUAL_LAB_CATALOG.push(entry);
        }
      });
    }
    catalogLoaded = true;
  } catch (err) {
    console.warn('[VisualLab] Dùng danh mục mặc định do không đọc được index.json:', err?.message || err);
  }
  return VISUAL_LAB_CATALOG;
}

/**
 * Nạp lười (lazy-load) đầy đủ JSON của một bài học theo `lesson_id`
 * @param {string} lessonId
 * @returns {Promise<VisualLabLesson|null>}
 */
export async function ensureVisualLabLessonLoaded(lessonId) {
  await loadVisualLabCatalog();
  const cleanId = String(lessonId || '').trim() || VISUAL_LAB_CATALOG[0]?.lesson_id || 'web-00-request-lifecycle';

  const dbRow = LAB_PROBLEMS_BY_CODE.get(cleanId);
  const dbOverride = dbRow && dbRow.starter_code && dbRow.starter_code.visual_lab_lesson;
  if (dbOverride && typeof dbOverride === 'object') {
    const normalizedDb = normalizeVisualLabLesson({ ...dbOverride, lesson_id: dbOverride.lesson_id || cleanId });
    if (normalizedDb && validateVisualLabLesson(normalizedDb).valid) {
      if (!normalizedDb.audio_tour || !normalizedDb.pdf_url) {
        const entry = VISUAL_LAB_CATALOG.find((item) => item.lesson_id === cleanId);
        if (entry && entry.file) {
          try {
            const staticRaw = await readJsonFromLocalOrFetch(entry.file);
            if (!normalizedDb.audio_tour && staticRaw && staticRaw.audio_tour) {
              normalizedDb.audio_tour = staticRaw.audio_tour;
            }
            if (!normalizedDb.pdf_url && staticRaw && staticRaw.pdf_url) {
              normalizedDb.pdf_url = String(staticRaw.pdf_url).trim();
            }
          } catch (_) {}
        }
      }
      LESSON_CACHE.set(cleanId, normalizedDb);
      return normalizedDb;
    }
  }

  if (LESSON_CACHE.has(cleanId)) {
    return LESSON_CACHE.get(cleanId) || null;
  }
  if (PENDING_LOADS.has(cleanId)) {
    return PENDING_LOADS.get(cleanId);
  }

  const entry = VISUAL_LAB_CATALOG.find((item) => item.lesson_id === cleanId);
  const fileUrl = (entry && entry.file) ? entry.file : `./data/visual-lab/${cleanId}.json`;

  const loadPromise = (async () => {
    try {
      const raw = await readJsonFromLocalOrFetch(fileUrl);
      const normalized = normalizeVisualLabLesson(raw);
      if (!normalized || !validateVisualLabLesson(normalized).valid) {
        return null;
      }
      const existingIdx = VISUAL_LAB_CATALOG.findIndex((c) => c.lesson_id === normalized.lesson_id);
      const existingMeta = existingIdx >= 0 ? VISUAL_LAB_CATALOG[existingIdx] : null;
      const meta = buildCatalogEntry(normalized, fileUrl, existingMeta);
      const syncedLesson = {
        ...normalized,
        session_order: meta.session_order,
        chapter_title: meta.chapter_title
      };
      LESSON_CACHE.set(normalized.lesson_id, syncedLesson);
      if (existingIdx >= 0) {
        VISUAL_LAB_CATALOG[existingIdx] = { ...VISUAL_LAB_CATALOG[existingIdx], ...meta };
      } else {
        VISUAL_LAB_CATALOG.push(meta);
      }
      return syncedLesson;
    } catch (err) {
      console.warn(`[VisualLab] Không thể tải bài học "${cleanId}":`, err?.message || err);
      return null;
    } finally {
      PENDING_LOADS.delete(cleanId);
    }
  })();

  PENDING_LOADS.set(cleanId, loadPromise);
  return loadPromise;
}

/**
 * Lấy danh sách bước của một chế độ cụ thể ('learn' | 'practice' | 'design_lab')
 * @param {VisualLabLesson|null} lesson
 * @param {'learn'|'practice'|'design_lab'} mode
 * @returns {any[]}
 */
export function getLessonModeSteps(lesson, mode = 'learn') {
  if (!lesson || typeof lesson !== 'object') return [];
  const cleanMode = mode === 'practice' || mode === 'design_lab' ? mode : 'learn';
  if (lesson.modes && lesson.modes[cleanMode] && Array.isArray(lesson.modes[cleanMode].steps)) {
    return lesson.modes[cleanMode].steps;
  }
  const all = Array.isArray(lesson.steps) ? lesson.steps : [];
  return all.filter((s) => (s.mode_group || 'learn') === cleanMode);
}

/**
 * Đếm số bước của 3 chế độ (hoạt động cả khi bài học mới chỉ nạp metadata từ index.json)
 * @param {any} lesson
 * @returns {{ learn: number, practice: number, design_lab: number }}
 */
export function getLessonModeCounts(lesson) {
  if (!lesson || typeof lesson !== 'object') return { learn: 0, practice: 0, design_lab: 0 };
  if (lesson.modes || (Array.isArray(lesson.steps) && lesson.steps.length > 0)) {
    return {
      learn: getLessonModeSteps(lesson, 'learn').length,
      practice: getLessonModeSteps(lesson, 'practice').length,
      design_lab: getLessonModeSteps(lesson, 'design_lab').length
    };
  }
  const counts = lesson.mode_counts || {};
  return {
    learn: Number(counts.learn) || 0,
    practice: Number(counts.practice) || 0,
    design_lab: Number(counts.design_lab) || 0
  };
}

/**
 * Lấy danh sách bài học cùng nhóm chuyên đề (không trộn lẫn Web và CSDL trên cây bài học)
 * @param {VisualLabLesson|null} lesson
 * @returns {any[]}
 */
export function getRelatedLessonsForTopic(lesson) {
  const list = getVisualLabLessons();
  const filtered = (!lesson || !lesson.topic)
    ? list
    : list.filter((item) => (lesson.topic === 'sql' ? item.topic === 'sql' : item.topic === 'html' || item.topic === 'web'));
  return filtered.toSorted((a, b) => (Number(a.session_order) || 99) - (Number(b.session_order) || 99));
}

/**
 * Lấy danh sách tất cả bài học Visual Lab (ưu tiên bản đầy đủ đã cache, fallback metadata nhẹ)
 * @returns {any[]}
 */
export function getVisualLabLessons() {
  return VISUAL_LAB_CATALOG.map((item) => LESSON_CACHE.get(item.lesson_id) || item);
}

/**
 * Phân loại bài học Lab về 1 trong 3 nhóm chủ đề hiển thị ('web' | 'gas' | 'sql')
 * @param {any} lesson
 * @returns {'web'|'gas'|'sql'}
 */
export function classifyCatalogTopic(lesson) {
  if (!lesson || typeof lesson !== 'object') return 'web';
  const id = String(lesson.lesson_id || '').toLowerCase();
  const topic = String(lesson.topic || '').toLowerCase();
  const text = `${lesson.chapter_title || ''} ${lesson.title || ''}`.toLowerCase();
  if (topic === 'sql' || id.startsWith('sql-')) return 'sql';
  if (id.startsWith('gas-') || /apps\s*script|\bgas\b/.test(text)) return 'gas';
  return 'web';
}

/**
 * Lấy toàn bộ bài học Lab công khai (đã loại bỏ các bài bị ẩn) sắp xếp theo thứ tự buổi học
 * @returns {any[]}
 */
export function getVisibleCatalogLessons() {
  return VISUAL_LAB_CATALOG
    .filter((item) => item && !HIDDEN_LESSON_IDS.has(item.lesson_id))
    .map((item) => LESSON_CACHE.get(item.lesson_id) || item)
    .sort((a, b) => (Number(a.session_order) || 99) - (Number(b.session_order) || 99));
}

/**
 * Tìm bài học theo lesson_id (trả về bản đầy đủ nếu đã cache, hoặc metadata từ catalog)
 * @param {string} lessonId
 * @returns {any|null}
 */
export function getVisualLabLessonById(lessonId) {
  const cleanId = String(lessonId || '').trim();
  if (cleanId && LESSON_CACHE.has(cleanId)) {
    return LESSON_CACHE.get(cleanId) || null;
  }
  const catalogMatch = VISUAL_LAB_CATALOG.find((l) => l.lesson_id === cleanId);
  if (catalogMatch) return catalogMatch;
  const first = VISUAL_LAB_CATALOG[0];
  return first ? (LESSON_CACHE.get(first.lesson_id) || first) : null;
}

/**
 * Xác định chuyên đề Lab phù hợp từ thông tin buổi học hiện tại (không cần đổi schema DB cũ)
 * @param {Record<string, any>} session
 * @returns {'web' | 'sql' | 'all'}
 */
export function resolveSessionLabTopic(session) {
  if (!session || typeof session !== 'object') return 'all';
  const haystack = `${session.category_tag || ''} ${session.title || ''} ${session.description || ''}`.toLowerCase();
  if (/(sql|csdl|cơ sở dữ liệu|database|postgres|sqlite|truy vấn)/i.test(haystack)) {
    return 'sql';
  }
  if (/(web|html|css|javascript|frontend|giao diện|profile)/i.test(haystack)) {
    return 'web';
  }
  return 'all';
}

/**
 * Lấy bài Lab gắn đúng với chuyên đề buổi học (ưu tiên bài được Admin gắn đích danh cho session)
 * @param {Record<string, any>} session
 * @returns {{ topic: 'web' | 'sql' | 'none', lessons: any[], pinnedLessonId?: string }}
 */
export function getLessonsForSession(session) {
  const all = getVisualLabLessons();
  if (session && session.lab_lesson_id) {
    const matched = all.find((l) => l.lesson_id === String(session.lab_lesson_id).trim());
    if (matched) {
      return { topic: matched.topic === 'sql' ? 'sql' : 'web', lessons: [matched], pinnedLessonId: matched.lesson_id };
    }
  }

  const sessionKey = session && session.id !== undefined && session.id !== null ? String(session.id).trim() : '';
  if (sessionKey) {
    const localMap = readLocalSessionBindings();
    const pinnedIds = SESSION_LAB_BINDINGS.get(sessionKey) || (localMap[sessionKey] ? [localMap[sessionKey]] : []);
    if (Array.isArray(pinnedIds) && pinnedIds.length > 0) {
      const pinnedLessons = pinnedIds
        .map((id) => all.find((l) => l.lesson_id === id))
        .filter(Boolean);
      if (pinnedLessons.length > 0) {
        const primary = pinnedLessons[0];
        return {
          topic: primary.topic === 'sql' ? 'sql' : 'web',
          lessons: pinnedLessons,
          pinnedLessonId: primary.lesson_id
        };
      }
    }
  }

  const topic = resolveSessionLabTopic(session);
  if (topic === 'sql') {
    return {
      topic,
      lessons: all.filter((l) => l.topic === 'sql')
    };
  }
  if (topic === 'web') {
    const webAll = all.filter((l) => l.topic === 'html' || l.topic === 'web');
    const haystack = `${session?.title || ''} ${session?.description || ''}`.toLowerCase();
    let targetOrder = null;
    if (/(buổi\s*5|web\s*2|flexbox|responsive|javascript|form|dom|fetch|\bapi\b)/i.test(haystack)) {
      targetOrder = 5;
    } else if (/(buổi\s*4|web\s*1|html5|css3|github\s*pages|html)/i.test(haystack)) {
      targetOrder = 4;
    }
    const orderMatched = targetOrder ? webAll.filter((l) => Number(l.session_order) === targetOrder) : [];
    return {
      topic,
      lessons: orderMatched.length > 0 ? orderMatched : webAll
    };
  }
  return {
    topic: 'none',
    lessons: []
  };
}

/**
 * Lấy danh sách bài Lab đã được Admin gắn đích danh vào một buổi học cụ thể
 * @param {Record<string, any>} session
 * @param {{ includeHidden?: boolean }} [opts]
 * @returns {any[]}
 */
export function getBoundLessonsForSession(session, opts = {}) {
  if (!session || session.id === undefined || session.id === null) return [];
  const all = getVisualLabLessons();
  const sessionKey = String(session.id).trim();
  const localMap = readLocalSessionBindings();
  const boundIds = SESSION_LAB_BINDINGS.get(sessionKey) || localMap[sessionKey] || [];
  if (!Array.isArray(boundIds) || boundIds.length === 0) return [];
  const includeHidden = Boolean(opts && opts.includeHidden);
  return boundIds
    .filter((id) => includeHidden || !HIDDEN_LESSON_IDS.has(id))
    .map((id) => all.find((l) => l.lesson_id === id))
    .filter(Boolean);
}

/**
 * Cập nhật danh sách bài Lab gắn với một Buổi học trong bộ nhớ runtime & localStorage
 * @param {string|number} sessionId
 * @param {string|string[]} lessonIds
 */
export function setSessionLabBinding(sessionId, lessonIds) {
  const sKey = sessionId !== undefined && sessionId !== null ? String(sessionId).trim() : '';
  if (!sKey) return;
  const list = Array.isArray(lessonIds)
    ? Array.from(new Set(lessonIds.map((x) => String(x || '').trim()).filter(Boolean)))
    : (String(lessonIds || '').trim() ? [String(lessonIds).trim()] : []);
  if (list.length > 0) {
    SESSION_LAB_BINDINGS.set(sKey, list);
  } else {
    SESSION_LAB_BINDINGS.delete(sKey);
  }
  writeLocalSessionBinding(sKey, list);
}

/**
 * Xây dựng cây 3 tầng cho Phòng Lab: Chuyên đề lớn -> Buổi học thật (sắp theo ngày) -> Các bài Lab trong buổi
 * Chỉ hiển thị các buổi học thật đã được gắn bài trong DB.
 * @param {Record<string, any>[]} sessions
 * @param {'web'|'sql'} topic
 * @param {{ includeHidden?: boolean }} [opts]
 * @returns {{ topicTitle: string, sessions: Array<{ sessionId: any, sessionTitle: string, sessionDate: string, lessons: any[] }> }}
 */
export function buildSessionCourseTree(sessions, topic = 'web', opts = {}) {
  const isSql = topic === 'sql';
  const topicTitle = isSql ? '02. CSDL & SQL' : '01. Nền tảng Web';
  if (!Array.isArray(sessions) || sessions.length === 0) {
    return { topicTitle, sessions: [] };
  }

  const sortedSessions = sessions.toSorted((a, b) => {
    const ta = a && a.session_date ? new Date(a.session_date).getTime() : 0;
    const tb = b && b.session_date ? new Date(b.session_date).getTime() : 0;
    if (ta !== tb) return ta - tb;
    return (Number(a?.id) || 0) - (Number(b?.id) || 0);
  });

  const treeSessions = [];
  sortedSessions.forEach((s) => {
    if (!s || s.id === undefined || s.id === null) return;
    const bound = getBoundLessonsForSession(s, opts).filter((l) =>
      isSql ? l.topic === 'sql' : (l.topic === 'web' || l.topic === 'html')
    );
    if (bound.length > 0) {
      treeSessions.push({
        sessionId: s.id,
        sessionTitle: s.title || `Buổi ${s.id}`,
        sessionDate: s.session_date || '',
        lessons: bound
      });
    }
  });

  return { topicTitle, sessions: treeSessions };
}

/**
 * Lấy metadata row trong bảng `lab_problems` theo mã bài học (nếu đã từng lưu DB)
 * @param {string} lessonCode
 * @returns {any|null}
 */
export function getLabProblemMeta(lessonCode) {
  const key = String(lessonCode || '').trim();
  return key ? (LAB_PROBLEMS_BY_CODE.get(key) || null) : null;
}

/**
 * Cập nhật nhanh metadata của bài Lab trong cache runtime (ví dụ sort_order, session_id)
 * @param {string} lessonCode
 * @param {Record<string, any>} patch
 */
export function updateLabProblemMeta(lessonCode, patch = {}) {
  const key = String(lessonCode || '').trim();
  if (!key) return;
  const prev = LAB_PROBLEMS_BY_CODE.get(key) || { lesson_code: key };
  const next = { ...prev, ...patch };
  LAB_PROBLEMS_BY_CODE.set(key, next);
  if (next.is_open === false) HIDDEN_LESSON_IDS.add(key);
  else if (next.is_open === true) HIDDEN_LESSON_IDS.delete(key);
}

/**
 * Chuẩn hóa một object bài học Visual Lab (tự đồng bộ mảng `steps` từ `modes`)
 * @param {any} rawLesson
 * @returns {VisualLabLesson|null}
 */
export function normalizeVisualLabLesson(rawLesson) {
  if (!rawLesson || typeof rawLesson !== 'object') return null;
  const learnSteps = Array.isArray(rawLesson.modes?.learn?.steps) ? rawLesson.modes.learn.steps : [];
  const pracSteps = Array.isArray(rawLesson.modes?.practice?.steps) ? rawLesson.modes.practice.steps : [];
  const dlabSteps = Array.isArray(rawLesson.modes?.design_lab?.steps) ? rawLesson.modes.design_lab.steps : [];
  const mergedSteps = (learnSteps.length || pracSteps.length || dlabSteps.length)
    ? [...learnSteps, ...pracSteps, ...dlabSteps]
    : (Array.isArray(rawLesson.steps) ? rawLesson.steps : []);

  return {
    ...rawLesson,
    lesson_id: String(rawLesson.lesson_id || '').trim(),
    chapter_title: String(rawLesson.chapter_title || '01. Nền tảng Web').trim(),
    title: String(rawLesson.title || '').trim(),
    subtitle: String(rawLesson.subtitle || '').trim(),
    topic: String(rawLesson.topic || 'web').trim().toLowerCase(),
    duration_label: String(rawLesson.duration_label || '10 phút').trim(),
    level_label: String(rawLesson.level_label || 'Cơ bản').trim(),
    total_coins: Number(rawLesson.total_coins) || 0,
    pdf_url: String(rawLesson.pdf_url || '').trim(),
    audio_tour: rawLesson.audio_tour && typeof rawLesson.audio_tour === 'object' ? rawLesson.audio_tour : null,
    learn_outcomes: Array.isArray(rawLesson.learn_outcomes) ? rawLesson.learn_outcomes : [],
    steps: mergedSteps
  };
}

/**
 * Thêm hoặc cập nhật một bài Lab tùy chỉnh vào bộ nhớ runtime (hiện ngay trên Cây bài học)
 * @param {any} rawLesson
 * @returns {{ ok: boolean, lesson?: VisualLabLesson, errors?: string[] }}
 */
export function upsertCustomVisualLabLesson(rawLesson) {
  const normalized = normalizeVisualLabLesson(rawLesson);
  const check = validateVisualLabLesson(normalized);
  if (!check.valid || !normalized) {
    return { ok: false, errors: check.errors || ['Dữ liệu bài học không hợp lệ'] };
  }
  LESSON_CACHE.set(normalized.lesson_id, normalized);
  const meta = buildCatalogEntry(normalized);
  const idx = VISUAL_LAB_CATALOG.findIndex((item) => item.lesson_id === normalized.lesson_id);
  if (idx >= 0) {
    VISUAL_LAB_CATALOG[idx] = { ...VISUAL_LAB_CATALOG[idx], ...meta };
  } else {
    VISUAL_LAB_CATALOG.push(meta);
  }
  return { ok: true, lesson: normalized };
}

/**
 * Nạp các bài Visual Lab đã lưu trong bảng `lab_problems` (starter_code.visual_lab_lesson)
 * @param {any[]} problemRows
 * @returns {number}
 */
export function hydrateCustomLessonsFromProblems(problemRows) {
  if (!Array.isArray(problemRows)) return 0;
  let count = 0;
  SESSION_LAB_BINDINGS.clear();
  LAB_PROBLEMS_BY_CODE.clear();
  HIDDEN_LESSON_IDS.clear();

  const tempBindings = new Map();
  problemRows.forEach((row) => {
    if (!row || typeof row !== 'object') return;
    const code = String(row.lesson_code || '').trim();
    if (code) {
      LAB_PROBLEMS_BY_CODE.set(code, row);
      if (row.is_open === false) HIDDEN_LESSON_IDS.add(code);
    }
    if (row.session_id !== undefined && row.session_id !== null && code) {
      const sKey = String(row.session_id).trim();
      if (sKey) {
        const list = tempBindings.get(sKey) || [];
        if (!list.some((item) => item.code === code)) {
          const sortOrder = Number(row.starter_code && row.starter_code.sort_order);
          const catalogIdx = VISUAL_LAB_CATALOG.findIndex((c) => c.lesson_id === code);
          list.push({
            code,
            sortOrder: Number.isFinite(sortOrder) ? sortOrder : 9999,
            catalogIdx: catalogIdx >= 0 ? catalogIdx : 9999,
            rowId: Number(row.id) || 999999
          });
          tempBindings.set(sKey, list);
        }
      }
    }
    const customLesson = row.starter_code && row.starter_code.visual_lab_lesson;
    if (customLesson && typeof customLesson === 'object') {
      const res = upsertCustomVisualLabLesson({
        ...customLesson,
        lesson_id: customLesson.lesson_id || code
      });
      if (res.ok) count += 1;
    }
  });

  tempBindings.forEach((list, sKey) => {
    list.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      if (a.catalogIdx !== b.catalogIdx) return a.catalogIdx - b.catalogIdx;
      return a.rowId - b.rowId;
    });
    SESSION_LAB_BINDINGS.set(sKey, list.map((item) => item.code));
  });
  return count;
}

/**
 * Kiểm tra cấu trúc cơ bản của một bài học JSON
 * @param {any} lesson
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateVisualLabLesson(lesson) {
  const errors = [];
  if (!lesson || typeof lesson !== 'object') {
    return { valid: false, errors: ['Bài học phải là object'] };
  }
  if (!lesson.lesson_id || typeof lesson.lesson_id !== 'string') errors.push('Thiếu lesson_id');
  if (!lesson.title || typeof lesson.title !== 'string') errors.push('Thiếu title');
  if (!Array.isArray(lesson.steps) || lesson.steps.length === 0) {
    errors.push('steps phải là mảng không rỗng');
  } else {
    lesson.steps.forEach((step, idx) => {
      if (!step || !step.id) errors.push(`Step[${idx}] thiếu id`);
      if (!step.type) errors.push(`Step[${idx}] thiếu type`);
      if (!step.title) errors.push(`Step[${idx}] thiếu title`);
    });
  }
  if (lesson.modes && typeof lesson.modes === 'object') {
    ['learn', 'practice', 'design_lab'].forEach((m) => {
      if (lesson.modes[m] && !Array.isArray(lesson.modes[m].steps)) {
        errors.push(`modes.${m}.steps phải là mảng`);
      }
    });
  }
  return { valid: errors.length === 0, errors };
}
