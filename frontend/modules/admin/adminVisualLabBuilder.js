// ====================================================================
// ADMIN VISUAL LAB BUILDER — TẠO / SỬA / XEM THỬ BÀI LAB WEB
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { callApi } from '../../services/api.js';
import { appState } from '../ui.js';
import { getRegisteredBlockTypes } from '../visualLab/blockRegistry.js';
import {
  getVisualLabLessons,
  ensureVisualLabLessonLoaded,
  normalizeVisualLabLesson,
  upsertCustomVisualLabLesson,
  getBoundLessonsForSession,
  getLabProblemMeta,
  updateLabProblemMeta,
  setSessionLabBinding,
  validateVisualLabLesson
} from '../../services/visualLabLessons.js';
import { escapeHTML, showToast } from '../../utils/dom.js';

let builderModalEl = null;
let escHandler = null;

/**
 * Tạo mẫu bài Lab Web 3 chế độ hoàn chỉnh để Admin chỉnh nhanh và test ngay
 * @param {number} nextIndex
 */
export function createWebLessonTemplate(nextIndex = 2) {
  const num = String(nextIndex).padStart(2, '0');
  return {
    lesson_id: `html-${num}-moi`,
    chapter_title: '01. Nền tảng Web',
    title: `Bài ${nextIndex}: CSS Box Model & Trang trí thẻ Profile`,
    subtitle: 'Hiểu cách trình duyệt áp dụng CSS lên Cây DOM để định dạng màu sắc, khoảng cách và bố cục.',
    topic: 'web',
    duration_label: '12 phút',
    level_label: 'Cơ bản',
    total_coins: 30,
    learn_outcomes: [
      'Phân biệt nội dung (HTML) và giao diện (CSS)',
      'Hiểu 4 lớp của Box Model: Content, Padding, Border, Margin',
      'Tự viết CSS đổi màu nền, bo góc và căn lề cho thẻ Profile'
    ],
    modes: {
      learn: {
        scene: {
          nodes: [
            {
              id: 'html_node',
              label: 'File HTML',
              sub: 'Khung nội dung',
              badge: 'HTML',
              variant: 'file',
              x: 130,
              y: 235,
              detail: {
                en_term: 'HTML Document',
                concept: 'Tệp chứa cấu trúc các thẻ tiêu đề, đoạn văn và nút bấm.',
                purpose: 'Cung cấp khung xương nội dung trước khi tô màu bằng CSS.',
                input: 'Mã nguồn thẻ HTML (<h1>, <p>, <button>).',
                output: 'Cây phần tử DOM thô.',
                snippet: '<div class="card">Xin chào</div>',
                key_note: 'HTML chỉ lo cấu trúc, không nên nhồi style lộn xộn vào thẻ.'
              }
            },
            {
              id: 'css_node',
              label: 'Quy tắc CSS',
              sub: 'Màu sắc & Box Model',
              badge: 'CSS',
              variant: 'parser',
              x: 345,
              y: 120,
              detail: {
                en_term: 'CSSOM & Box Model',
                concept: 'Tập hợp các quy tắc màu sắc, font chữ, padding, border và margin.',
                purpose: 'Quyết định kích thước và diện mạo của từng khối trên màn hình.',
                input: 'Bộ chọn (selector) và thuộc tính (property: value).',
                output: 'Cây kiểu dáng CSSOM.',
                snippet: '.card { padding: 16px; border-radius: 12px; }',
                key_note: 'Padding là đệm bên trong viền, Margin là khoảng cách bên ngoài viền.'
              }
            },
            {
              id: 'render_node',
              label: 'Màn hình UI',
              sub: 'Hiển thị giao diện',
              badge: 'UI',
              variant: 'screen',
              x: 560,
              y: 235,
              detail: {
                en_term: 'Render Tree & Paint',
                concept: 'Kết quả trình duyệt ghép Cây DOM với Cây CSSOM rồi vẽ ra màn hình.',
                purpose: 'Hiển thị trang web đẹp, rõ ràng và dễ đọc cho người dùng.',
                input: 'DOM + CSSOM.',
                output: 'Các điểm ảnh (pixels) trên khung nhìn trình duyệt.',
                snippet: 'DOM + CSSOM → Render Tree → Paint',
                key_note: 'Thay đổi padding/border làm trình duyệt tính lại bố cục ngay lập tức.'
              }
            }
          ],
          edges: [
            { id: 'e1', from: 'html_node', to: 'css_node', direction: 'one_way', label: '1. Ghép CSS' },
            { id: 'e2', from: 'css_node', to: 'render_node', direction: 'one_way', label: '2. Vẽ giao diện' }
          ],
          legend: [
            { label: 'Cấu trúc HTML', cls: 'is-request' },
            { label: 'Quy tắc CSS', cls: 'is-parser' },
            { label: 'Hiển thị UI', cls: 'is-dom' }
          ]
        },
        steps: [
          {
            id: 'l1-html',
            mode_group: 'learn',
            type: 'scene_canvas',
            primm: 'investigate',
            badge: 'NỀN TẢNG',
            short_label: 'Khung HTML',
            title: '1. Khởi đầu với khung HTML thô',
            prompt: 'Trước khi có CSS, trình duyệt chỉ hiển thị chữ đen trên nền trắng theo thứ tự từ trên xuống.',
            what_changed: 'Khối File HTML xuất hiện làm nền tảng nội dung.',
            next_label: 'Tiếp: Áp dụng CSS',
            config: {
              visible_nodes: ['html_node'],
              visible_edges: [],
              active_edges: [],
              metrics: [
                { k: 'Đầu vào', v: 'HTML thô' },
                { k: 'CSS', v: 'Chưa áp dụng' }
              ]
            }
          },
          {
            id: 'l2-css',
            mode_group: 'learn',
            type: 'scene_canvas',
            primm: 'investigate',
            badge: 'CƠ CHẾ',
            short_label: 'Áp dụng CSS',
            title: '2. Trình duyệt ghép quy tắc CSS',
            prompt: 'Trình duyệt đọc bộ chọn CSS và gắn thông số padding, border, màu nền vào từng thẻ HTML.',
            what_changed: 'Luồng dữ liệu đi từ File HTML sang Quy tắc CSS.',
            next_label: 'Tiếp: Vẽ giao diện',
            config: {
              visible_nodes: ['html_node', 'css_node'],
              visible_edges: ['e1'],
              active_edges: ['e1'],
              metrics: [
                { k: 'Padding', v: '16 px' },
                { k: 'Bo góc', v: '12 px' }
              ]
            }
          },
          {
            id: 'l3-render',
            mode_group: 'learn',
            type: 'scene_canvas',
            primm: 'investigate',
            badge: 'TỔNG KẾT',
            short_label: 'Vẽ UI',
            title: '3. Hiển thị thẻ Profile hoàn chỉnh',
            prompt: 'DOM kết hợp CSSOM tạo thành Render Tree và vẽ giao diện hoàn chỉnh lên màn hình.',
            key_idea: 'HTML tạo cấu trúc, CSS tạo diện mạo — tách bạch hai phần giúp dự án web dễ bảo trì.',
            next_label: 'Sang Thực hành',
            config: {
              visible_nodes: ['html_node', 'css_node', 'render_node'],
              visible_edges: ['e1', 'e2'],
              active_edges: ['e2'],
              metrics: [
                { k: 'Trạng thái', v: 'Hoàn chỉnh' },
                { k: 'Render', v: '18 ms' }
              ]
            }
          }
        ]
      },
      practice: {
        steps: [
          {
            id: 'p1-puzzle',
            mode_group: 'practice',
            type: 'puzzle_block',
            primm: 'investigate',
            badge: 'GHÉP LỆNH',
            short_label: 'Ghép CSS',
            title: '1. Ghép quy tắc tạo khoảng đệm bên trong',
            prompt: 'Chạm vào các mảnh theo đúng thứ tự để viết thuộc tính tạo khoảng đệm 16px bên trong khối.',
            what_changed: 'Hoàn thành đúng để nhận ngay +10 Xu CLB.',
            coins: 10,
            next_label: 'Tiếp: Thử thách CSS',
            config: {
              tokens: ['padding', ':', '16px', ';', 'margin', '='],
              answer: ['padding', ':', '16px', ';'],
              preview_html: '<div style="padding:16px;border:2px solid #0f6256;border-radius:8px;font-weight:600;">Khối có padding: 16px</div>'
            }
          },
          {
            id: 'p2-challenge',
            mode_group: 'practice',
            type: 'challenge',
            primm: 'make',
            badge: 'THỬ THÁCH',
            short_label: 'Thử thách Xu',
            title: '2. Thử thách nhận Xu: Tạo thẻ Profile có CSS',
            prompt: 'Bổ sung thẻ <style> hoặc style nội tuyến để thẻ có tiêu đề <h2> và đoạn mô tả <p> đẹp mắt.',
            what_changed: 'Hệ thống tự chấm DOM trong iframe sandbox theo 2 tiêu chí.',
            coins: 20,
            next_label: 'Sang Thử nghiệm',
            config: {
              starter_code: '<div class="card">\n  <h2>CLB Tin Học VNUF2</h2>\n  <!-- Thêm thẻ <p> mô tả bên dưới -->\n</div>',
              snippets: [
                { label: '<p> ... </p>', code: '\n<p>Ban Học Thuật - Thực chiến Web</p>' },
                { label: '<style> ... </style>', code: '\n<style>.card { padding: 16px; border: 2px solid #0f6256; border-radius: 10px; }</style>' }
              ],
              test_cases: [
                { id: 'tc-h2', label: 'Có thẻ tiêu đề <h2> kèm chữ', selector: 'h2', requireText: true },
                { id: 'tc-p', label: 'Có thẻ đoạn văn <p> kèm mô tả', selector: 'p', requireText: true }
              ]
            }
          }
        ]
      },
      design_lab: {
        steps: [
          {
            id: 'd1-box',
            mode_group: 'design_lab',
            type: 'visual_web',
            primm: 'investigate',
            badge: 'TƯƠNG TÁC',
            short_label: 'Thử Box Model',
            title: 'Phòng thí nghiệm CSS Box Model',
            prompt: 'Bật/tắt từng thuộc tính CSS để quan sát khung hiển thị thay đổi tức thì.',
            what_changed: 'Mỗi công tắc thêm hoặc bớt một lớp trang trí cho thẻ.',
            config: {
              filename: 'card.html',
              takeaway: 'Kết hợp padding, border và border-radius giúp thẻ giao diện hiện đại ngay lập tức.',
              toggles: [
                { id: 't-title', label: 'Tiêu đề thẻ (h2)', html: '<h2>Thẻ Sinh Viên VNUF2</h2>', defaultOn: true },
                { id: 't-desc', label: 'Đoạn giới thiệu (p)', html: '<p>Đang thực hành CSS Box Model.</p>', defaultOn: true },
                { id: 't-btn', label: 'Nút hành động (button)', html: '<button>Xem hồ sơ</button>', defaultOn: false }
              ]
            }
          }
        ]
      }
    }
  };
}

const NODE_VARIANTS = ['client', 'browser', 'dns', 'server', 'database', 'file', 'parser', 'screen', 'api', 'form', 'css'];

function getWebLessonsList() {
  return getVisualLabLessons().filter((l) => l.topic === 'html' || l.topic === 'web');
}

function difficultyFromLevel(levelLabel) {
  const s = String(levelLabel || '').toLowerCase();
  if (s.includes('nâng cao') || s.includes('khó')) return 'hard';
  if (s.includes('trung bình')) return 'medium';
  return 'easy';
}

function ensureDraftModes(lessonObj) {
  if (!lessonObj || typeof lessonObj !== 'object') return;
  lessonObj.modes = lessonObj.modes && typeof lessonObj.modes === 'object' ? lessonObj.modes : {};
  lessonObj.modes.learn = lessonObj.modes.learn && typeof lessonObj.modes.learn === 'object'
    ? lessonObj.modes.learn
    : { scene: { nodes: [], edges: [] }, steps: [] };
  lessonObj.modes.learn.scene = lessonObj.modes.learn.scene && typeof lessonObj.modes.learn.scene === 'object'
    ? lessonObj.modes.learn.scene
    : { nodes: [], edges: [] };
  if (!Array.isArray(lessonObj.modes.learn.scene.nodes)) lessonObj.modes.learn.scene.nodes = [];
  if (!Array.isArray(lessonObj.modes.learn.scene.edges)) lessonObj.modes.learn.scene.edges = [];
  if (!Array.isArray(lessonObj.modes.learn.steps)) lessonObj.modes.learn.steps = [];
  lessonObj.modes.practice = lessonObj.modes.practice && typeof lessonObj.modes.practice === 'object'
    ? lessonObj.modes.practice
    : { steps: [] };
  if (!Array.isArray(lessonObj.modes.practice.steps)) lessonObj.modes.practice.steps = [];
  lessonObj.modes.design_lab = lessonObj.modes.design_lab && typeof lessonObj.modes.design_lab === 'object'
    ? lessonObj.modes.design_lab
    : { steps: [] };
  if (!Array.isArray(lessonObj.modes.design_lab.steps)) lessonObj.modes.design_lab.steps = [];
}

function createEmptyStep(mode, idx) {
  const prefix = mode === 'practice' ? 'p' : mode === 'design_lab' ? 'd' : 'l';
  const defaultType = mode === 'practice' ? 'puzzle_block' : mode === 'design_lab' ? 'visual_web' : 'scene_canvas';
  return {
    id: `${prefix}-${idx + 1}-${Date.now().toString(36).slice(-4)}`,
    mode_group: mode,
    type: defaultType,
    primm: mode === 'practice' ? 'modify' : mode === 'design_lab' ? 'make' : 'investigate',
    badge: mode === 'practice' ? 'THỰC HÀNH' : mode === 'design_lab' ? 'THỬ NGHIỆM' : 'KHÁM PHÁ',
    short_label: `Bước ${idx + 1}`,
    title: `Bước ${idx + 1}: Nội dung mới`,
    prompt: '',
    key_idea: '',
    what_changed: '',
    coins: mode === 'practice' ? 10 : 0,
    config: {}
  };
}

function resolveJsonErrorLocation(rawText, err) {
  const msg = err && err.message ? err.message : String(err);
  const posMatch = msg.match(/position\s+(\d+)/i);
  if (!posMatch) return msg;
  const pos = Number(posMatch[1]);
  const upTo = String(rawText || '').slice(0, pos);
  const lines = upTo.split('\n');
  const line = lines.length;
  const col = lines[lines.length - 1].length + 1;
  return `Dòng ${line}, cột ${col}: ${msg}`;
}

export function closeAdminVisualLabBuilder() {
  if (escHandler && typeof document !== 'undefined') {
    document.removeEventListener('keydown', escHandler);
    escHandler = null;
  }
  if (builderModalEl && builderModalEl.parentNode) {
    builderModalEl.parentNode.removeChild(builderModalEl);
    builderModalEl = null;
  }
}

/**
 * Mở Modal Admin Visual Lab Builder 3 Tab (Thông tin chung · Sửa trực quan · JSON nâng cao)
 * @param {Object} options
 * @param {Record<string, any>|null} [options.session]
 * @param {string} [options.initialLessonId]
 * @param {(lesson: any) => void} [options.onSaved]
 * @param {(lessonId: string) => void} [options.onPreview]
 */
export async function openAdminVisualLabBuilder(options = {}) {
  if (typeof document === 'undefined' || !document.body) return;
  closeAdminVisualLabBuilder();

  const session = options.session || null;
  const webLessons = getWebLessonsList();
  const initialLoaded = options.initialLessonId
    ? await ensureVisualLabLessonLoaded(options.initialLessonId)
    : null;
  let draftLesson = initialLoaded
    ? JSON.parse(JSON.stringify(initialLoaded))
    : createWebLessonTemplate(webLessons.length + 1);
  ensureDraftModes(draftLesson);

  const initialMeta = getLabProblemMeta(draftLesson.lesson_id);
  const state = {
    activeTab: 'meta',
    selectedSessionId: session && session.id ? String(session.id) : (initialMeta && initialMeta.session_id ? String(initialMeta.session_id) : ''),
    isOpen: initialMeta ? initialMeta.is_open !== false : true,
    visualMode: 'learn',
    selection: { kind: 'step', index: 0 }
  };

  builderModalEl = document.createElement('div');
  builderModalEl.id = 'bht-vlab-builder-modal';
  builderModalEl.className = 'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-sm';

  const renderLessonOptions = (selectedId) => {
    const list = getVisualLabLessons();
    return [
      `<option value="__new__">+ Tạo bài Lab mới (từ mẫu chuẩn 3 chế độ)</option>`,
      ...list.map((l) => `<option value="${escapeHTML(l.lesson_id)}" ${l.lesson_id === selectedId ? 'selected' : ''}>${escapeHTML(l.lesson_id)} — ${escapeHTML(l.title)}</option>`)
    ].join('');
  };

  const renderSessionOptions = (selectedSessionId) => {
    const sessions = Array.isArray(appState.attendance) ? appState.attendance : [];
    return [
      `<option value="">-- Chưa gắn buổi học --</option>`,
      ...sessions.map((s) => {
        const sid = String(s.id);
        const sel = sid === String(selectedSessionId || '') ? 'selected' : '';
        return `<option value="${escapeHTML(sid)}" ${sel}>${escapeHTML(s.title || `Buổi #${sid}`)}</option>`;
      })
    ].join('');
  };

  builderModalEl.innerHTML = `
    <div class="bht-card bg-surface border border-hairline w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden shadow-2xl">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-hairline bg-subtle shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-8 h-8 rounded-lg bg-accent/15 text-accent flex items-center justify-center shrink-0">
            <i class="fa-solid fa-wand-magic-sparkles"></i>
          </span>
          <div class="min-w-0">
            <h3 class="font-bold text-sm sm:text-base text-ink truncate">Admin Lab Builder — Soạn &amp; Sửa Trực Quan</h3>
            <p class="text-xs text-ink-muted truncate">Đồng bộ 2 chiều giữa Form trực quan, JSON và Supabase/GitHub.</p>
          </div>
        </div>
        <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-builder-close" aria-label="Đóng">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- Toolbar chọn bài + 3 Tab -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-hairline bg-surface shrink-0">
        <div class="flex items-center gap-2 flex-1 min-w-[240px]">
          <select class="bht-input text-xs py-1.5 flex-1 js-vlab-builder-select">
            ${renderLessonOptions(options.initialLessonId ? draftLesson.lesson_id : '__new__')}
          </select>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs shrink-0 js-vlab-builder-new" title="Khởi tạo mẫu bài Web mới">
            <i class="fa-solid fa-plus text-[11px]"></i>
            <span>Mẫu mới</span>
          </button>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-vlab-builder-tab" data-tab="meta">1. Thông tin chung</button>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-builder-tab" data-tab="visual">2. Sửa trực quan</button>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-builder-tab" data-tab="json">3. JSON nâng cao</button>
        </div>
      </div>

      <!-- Status Banner -->
      <div class="px-5 pt-2.5 shrink-0 hidden js-vlab-builder-status-wrap">
        <div class="rounded-lg p-2.5 text-xs border js-vlab-builder-status"></div>
      </div>

      <!-- Body -->
      <div class="flex-1 min-h-0 overflow-hidden p-5">
        <!-- TAB 1: THÔNG TIN CHUNG -->
        <div class="h-full overflow-y-auto pr-1 space-y-3 js-vlab-builder-pane" data-pane="meta">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Mã bài Lab (lesson_id) *</label>
              <input type="text" class="bht-input text-xs font-mono js-vb-id" placeholder="vd: html-02-css-box" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Nhóm chương trên Cây bài học *</label>
              <input type="text" class="bht-input text-xs js-vb-chapter" placeholder="vd: Buổi 4: Web 1 — HTML5, CSS3" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Tiêu đề bài học *</label>
            <input type="text" class="bht-input text-xs js-vb-title" placeholder="vd: Bài 2: CSS Box Model &amp; Trang trí thẻ Profile" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Mô tả ngắn (hiển thị ngay dưới tiêu đề)</label>
            <input type="text" class="bht-input text-xs js-vb-subtitle" placeholder="Mô tả 1 dòng ngắn gọn..." />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Thời lượng</label>
              <input type="text" class="bht-input text-xs js-vb-duration" placeholder="12 phút" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Mức độ</label>
              <select class="bht-input text-xs js-vb-level">
                <option value="Cơ bản">Cơ bản</option>
                <option value="Trung bình">Trung bình</option>
                <option value="Nâng cao">Nâng cao</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Tổng Xu tối đa</label>
              <input type="number" min="0" max="200" class="bht-input text-xs font-mono js-vb-coins" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Gắn vào Buổi học (session_id)</label>
              <select class="bht-input text-xs js-vb-session">
                ${renderSessionOptions(state.selectedSessionId)}
              </select>
            </div>
            <label class="flex items-center gap-2 text-xs font-medium text-ink p-2.5 rounded-lg border border-hairline bg-bg-canvas cursor-pointer">
              <input type="checkbox" class="accent-emerald-600 js-vb-is-open" ${state.isOpen ? 'checked' : ''} />
              <span>Mở hiển thị bài Lab cho thành viên (is_open)</span>
            </label>
          </div>

          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Link Tài liệu PDF (Google Drive)</label>
            <input type="url" class="bht-input text-xs font-mono js-vb-pdf-url" placeholder="https://drive.google.com/file/d/.../view" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Mục tiêu "Bạn sẽ học được" (mỗi dòng 1 ý)</label>
            <textarea rows="4" class="bht-input text-xs js-vb-outcomes" placeholder="Mỗi dòng 1 mục tiêu..."></textarea>
          </div>
        </div>

        <!-- TAB 2: SỬA TRỰC QUAN (2 CỘT ĐỘC LẬP) -->
        <div class="hidden h-full grid grid-cols-1 lg:grid-cols-12 gap-4 js-vlab-builder-pane" data-pane="visual">
          <aside class="lg:col-span-4 h-full min-h-0 overflow-y-auto pr-1 space-y-3 border-b lg:border-b-0 lg:border-r border-hairline pb-3 lg:pb-0 lg:pr-3 js-vb-visual-left"></aside>
          <section class="lg:col-span-8 h-full min-h-0 overflow-y-auto pr-1 space-y-3 js-vb-visual-right"></section>
        </div>

        <!-- TAB 3: JSON NÂNG CAO -->
        <div class="hidden h-full flex flex-col gap-2.5 js-vlab-builder-pane" data-pane="json">
          <div class="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span class="text-xs text-ink-muted">Chỉnh sửa toàn bộ JSON bài học (tự đồng bộ 2 chiều với Tab 1 &amp; Tab 2):</span>
            <div class="flex items-center gap-1.5 flex-wrap">
              <label class="bht-btn bht-btn-secondary bht-btn-xs cursor-pointer mb-0" title="Nạp bài từ file .json">
                <i class="fa-solid fa-file-import text-[11px]"></i> Nạp JSON
                <input type="file" accept=".json,application/json" class="hidden js-vb-import-file" />
              </label>
              <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vb-format">
                <i class="fa-solid fa-align-left text-[11px]"></i> Format JSON
              </button>
              <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vb-validate">
                <i class="fa-solid fa-check-double text-[11px]"></i> Kiểm tra hợp lệ
              </button>
              <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-vb-apply-json">
                <i class="fa-solid fa-rotate text-[11px]"></i> Áp dụng JSON
              </button>
            </div>
          </div>
          <textarea class="bht-input text-xs font-mono flex-1 min-h-0 resize-none js-vb-full-json" spellcheck="false"></textarea>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-hairline bg-subtle shrink-0">
        <span class="text-[11px] text-ink-muted js-vb-footer-session">
          ${session ? `Buổi học đang mở: <strong class="text-ink">${escapeHTML(session.title || `#${session.id}`)}</strong>` : 'Chế độ quản trị Phòng Lab'}
        </span>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-sm js-vlab-builder-close">Đóng</button>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-sm js-vb-export">
            <i class="fa-solid fa-download text-xs"></i>
            <span>Xuất JSON</span>
          </button>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-sm js-vb-preview">
            <i class="fa-solid fa-play text-xs"></i>
            <span>Xem thử ngay</span>
          </button>
          <button type="button" class="bht-btn bht-btn-primary bht-btn-sm js-vb-save">
            <i class="fa-solid fa-floppy-disk text-xs"></i>
            <span>Lưu bài Lab</span>
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(builderModalEl);

  const selectEl = builderModalEl.querySelector('.js-vlab-builder-select');
  const statusWrapEl = builderModalEl.querySelector('.js-vlab-builder-status-wrap');
  const statusEl = builderModalEl.querySelector('.js-vlab-builder-status');
  const idInput = builderModalEl.querySelector('.js-vb-id');
  const chapterInput = builderModalEl.querySelector('.js-vb-chapter');
  const titleInput = builderModalEl.querySelector('.js-vb-title');
  const subtitleInput = builderModalEl.querySelector('.js-vb-subtitle');
  const durationInput = builderModalEl.querySelector('.js-vb-duration');
  const levelSelect = builderModalEl.querySelector('.js-vb-level');
  const coinsInput = builderModalEl.querySelector('.js-vb-coins');
  const sessionSelect = builderModalEl.querySelector('.js-vb-session');
  const isOpenCheckbox = builderModalEl.querySelector('.js-vb-is-open');
  const pdfUrlInput = builderModalEl.querySelector('.js-vb-pdf-url');
  const outcomesInput = builderModalEl.querySelector('.js-vb-outcomes');
  const visualLeftEl = builderModalEl.querySelector('.js-vb-visual-left');
  const visualRightEl = builderModalEl.querySelector('.js-vb-visual-right');
  const fullJsonInput = builderModalEl.querySelector('.js-vb-full-json');
  const importFileInput = builderModalEl.querySelector('.js-vb-import-file');
  const tabBtns = Array.from(builderModalEl.querySelectorAll('.js-vlab-builder-tab'));
  const panes = Array.from(builderModalEl.querySelectorAll('.js-vlab-builder-pane'));
  const saveBtn = builderModalEl.querySelector('.js-vb-save');

  const showStatus = (ok, msg) => {
    if (!statusEl || !statusWrapEl) return;
    statusWrapEl.classList.remove('hidden');
    statusEl.classList.remove('border-ok', 'text-ok', 'border-err', 'text-err');
    statusEl.classList.add(ok ? 'border-ok' : 'border-err', ok ? 'text-ok' : 'text-err');
    statusEl.textContent = msg;
  };

  const hideStatus = () => {
    if (statusWrapEl) statusWrapEl.classList.add('hidden');
  };

  const populateMetaInputs = () => {
    idInput.value = draftLesson.lesson_id || '';
    chapterInput.value = draftLesson.chapter_title || '01. Nền tảng Web';
    titleInput.value = draftLesson.title || '';
    subtitleInput.value = draftLesson.subtitle || '';
    durationInput.value = draftLesson.duration_label || '12 phút';
    levelSelect.value = draftLesson.level_label || 'Cơ bản';
    coinsInput.value = String(Number(draftLesson.total_coins) || 0);
    outcomesInput.value = Array.isArray(draftLesson.learn_outcomes) ? draftLesson.learn_outcomes.join('\n') : '';
    if (sessionSelect) sessionSelect.value = state.selectedSessionId || '';
    if (isOpenCheckbox) isOpenCheckbox.checked = Boolean(state.isOpen);
    if (pdfUrlInput) pdfUrlInput.value = draftLesson.pdf_url || '';
  };

  const getModeSteps = (mode) => {
    ensureDraftModes(draftLesson);
    if (mode === 'practice') return draftLesson.modes.practice.steps;
    if (mode === 'design_lab') return draftLesson.modes.design_lab.steps;
    return draftLesson.modes.learn.steps;
  };

  const ensureValidSelection = () => {
    const steps = getModeSteps(state.visualMode);
    const nodes = draftLesson.modes.learn.scene.nodes;
    if (state.selection.kind === 'node') {
      if (state.visualMode !== 'learn' || nodes.length === 0) {
        state.selection = { kind: 'step', index: 0 };
      } else if (state.selection.index >= nodes.length) {
        state.selection.index = Math.max(0, nodes.length - 1);
      }
      return;
    }
    if (steps.length === 0) {
      state.selection.index = 0;
    } else if (state.selection.index >= steps.length) {
      state.selection.index = steps.length - 1;
    }
  };

  const renderVisualLeft = () => {
    if (!visualLeftEl) return;
    ensureDraftModes(draftLesson);
    ensureValidSelection();
    const steps = getModeSteps(state.visualMode);
    const nodes = draftLesson.modes.learn.scene.nodes;
    const modeTabs = [
      { id: 'learn', label: 'Học trực quan' },
      { id: 'practice', label: 'Thực hành' },
      { id: 'design_lab', label: 'Thử nghiệm' }
    ];

    const stepsHtml = steps.length > 0
      ? steps.map((st, idx) => {
          const active = state.selection.kind === 'step' && state.selection.index === idx;
          return `
            <div class="flex items-center gap-1 rounded-lg border p-1.5 ${active ? 'border-accent bg-accent/10' : 'border-hairline bg-bg-canvas'}">
              <button type="button" class="flex-1 min-w-0 text-left px-1.5 py-0.5 text-xs ${active ? 'font-semibold text-ink' : 'text-ink-secondary'}" data-vb-action="select-step" data-idx="${idx}">
                <span class="block truncate js-vb-step-label" data-idx="${idx}">${idx + 1}. ${escapeHTML(st.title || '(Chưa đặt tên)')}</span>
                <span class="text-[10px] font-mono text-ink-muted">${escapeHTML(st.type || 'concept')}</span>
              </button>
              <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5" data-vb-action="move-step-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Lên">↑</button>
              <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5" data-vb-action="move-step-down" data-idx="${idx}" ${idx === steps.length - 1 ? 'disabled' : ''} title="Xuống">↓</button>
              <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 text-err" data-vb-action="delete-step" data-idx="${idx}" title="Xóa bước">
                <i class="fa-solid fa-trash-can text-[10px]"></i>
              </button>
            </div>
          `;
        }).join('')
      : `<div class="text-xs text-ink-muted p-2 border border-dashed border-hairline rounded-lg">Chưa có bước nào trong chế độ này.</div>`;

    const nodesHtml = state.visualMode === 'learn' && nodes.length > 0
      ? `
        <div class="pt-2 border-t border-hairline space-y-1.5">
          <div class="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Các khối sơ đồ (${nodes.length} Nodes)</div>
          <div class="space-y-1">
            ${nodes.map((n, idx) => {
              const active = state.selection.kind === 'node' && state.selection.index === idx;
              return `
                <button type="button" class="w-full text-left px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${active ? 'border-accent bg-accent/10 font-semibold text-ink' : 'border-hairline bg-bg-canvas text-ink-secondary hover:bg-subtle'}" data-vb-action="select-node" data-idx="${idx}">
                  <span class="truncate js-vb-node-label" data-idx="${idx}"><i class="fa-solid fa-cube text-accent mr-1.5"></i>${escapeHTML(n.label || n.id)}</span>
                  <span class="text-[10px] font-mono text-ink-muted shrink-0">${escapeHTML(n.variant || 'node')}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `
      : '';

    visualLeftEl.innerHTML = `
      <div class="grid grid-cols-3 gap-1 bg-bg-canvas p-1 rounded-lg border border-hairline">
        ${modeTabs.map((m) => `
          <button type="button" class="text-[11px] font-medium py-1.5 px-1 rounded-md transition ${state.visualMode === m.id ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'}" data-vb-action="switch-visual-mode" data-mode="${m.id}">
            ${escapeHTML(m.label)}
          </button>
        `).join('')}
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Danh sách bước (${steps.length})</span>
        <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs" data-vb-action="add-step">
          <i class="fa-solid fa-plus text-[10px]"></i> Thêm bước
        </button>
      </div>
      <div class="space-y-1.5">${stepsHtml}</div>
      ${nodesHtml}
    `;
  };

  const renderStepSpecificFields = (step) => {
    const cfg = step.config && typeof step.config === 'object' ? step.config : {};
    if (step.type === 'puzzle_block') {
      const tokensText = Array.isArray(cfg.tokens) ? cfg.tokens.join('\n') : '';
      const expectedText = Array.isArray(cfg.expected) ? cfg.expected.join('\n') : String(cfg.expected || '');
      return `
        <div class="pt-2 border-t border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Danh sách mảnh ghép (<code>tokens</code>, mỗi dòng 1 mảnh)</label>
            <textarea rows="5" class="bht-input text-xs font-mono js-vb-step-tokens" spellcheck="false">${escapeHTML(tokensText)}</textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Thứ tự đáp án đúng (<code>expected</code>, mỗi dòng 1 mảnh)</label>
            <textarea rows="5" class="bht-input text-xs font-mono js-vb-step-expected" spellcheck="false">${escapeHTML(expectedText)}</textarea>
          </div>
        </div>
      `;
    }
    if (step.type === 'challenge' || step.type === 'try_it_html') {
      const starter = cfg.starter_code ?? cfg.starter_html ?? '';
      const hint = cfg.hint ?? '';
      return `
        <div class="pt-2 border-t border-hairline space-y-2.5">
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Mã khởi tạo (<code>starter_code</code>)</label>
            <textarea rows="6" class="bht-input text-xs font-mono js-vb-step-starter" spellcheck="false">${escapeHTML(String(starter))}</textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Gợi ý cho sinh viên (<code>hint</code>)</label>
            <input type="text" class="bht-input text-xs js-vb-step-hint" value="${escapeHTML(String(hint))}" />
          </div>
        </div>
      `;
    }
    if (step.type === 'visual_web') {
      const toggles = Array.isArray(cfg.toggles) ? cfg.toggles : [];
      return `
        <div class="pt-2 border-t border-hairline space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-ink-secondary">Công tắc thử nghiệm (<code>toggles</code>)</span>
            <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs" data-vb-action="add-toggle">
              <i class="fa-solid fa-plus text-[10px]"></i> Thêm công tắc
            </button>
          </div>
          <div class="space-y-1.5">
            ${toggles.length > 0 ? toggles.map((tg, tIdx) => `
              <div class="grid grid-cols-12 gap-2 items-center bg-bg-canvas p-2 rounded-lg border border-hairline">
                <input type="text" class="col-span-5 bht-input text-xs js-vb-toggle-label" data-tidx="${tIdx}" value="${escapeHTML(tg.label || '')}" placeholder="Nhãn hiển thị" />
                <input type="text" class="col-span-4 bht-input text-xs font-mono js-vb-toggle-key" data-tidx="${tIdx}" value="${escapeHTML(tg.key || '')}" placeholder="key_css" />
                <label class="col-span-2 flex items-center gap-1 text-[11px] text-ink-secondary cursor-pointer">
                  <input type="checkbox" class="accent-emerald-600 js-vb-toggle-default" data-tidx="${tIdx}" ${tg.default ? 'checked' : ''} /> Bật
                </label>
                <button type="button" class="col-span-1 bht-btn bht-btn-ghost bht-btn-xs text-err" data-vb-action="delete-toggle" data-tidx="${tIdx}" title="Xóa">✕</button>
              </div>
            `).join('') : '<div class="text-xs text-ink-muted">Chưa có công tắc nào.</div>'}
          </div>
        </div>
      `;
    }
    return '';
  };

  const renderVisualRight = () => {
    if (!visualRightEl) return;
    ensureDraftModes(draftLesson);
    ensureValidSelection();

    if (state.selection.kind === 'node') {
      const node = draftLesson.modes.learn.scene.nodes[state.selection.index];
      if (!node) {
        visualRightEl.innerHTML = `<div class="text-xs text-ink-muted p-4">Chưa chọn khối sơ đồ nào.</div>`;
        return;
      }
      node.detail = node.detail && typeof node.detail === 'object' ? node.detail : {};
      const d = node.detail;
      const xVal = Number(node.x) || 0;
      const yVal = Number(node.y) || 0;
      const outOfBounds = xVal < 90 || xVal > 560 || yVal < 80 || yVal > 275;
      const variantChoices = Array.from(new Set([...NODE_VARIANTS, node.variant || 'client']));

      visualRightEl.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-hairline">
            <h4 class="text-sm font-bold text-ink">Chỉnh sửa Khối sơ đồ: <code class="font-mono text-accent">${escapeHTML(node.id || '')}</code></h4>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Nhãn khối (<code>label</code>)</label>
              <input type="text" class="bht-input text-xs js-vb-node-label-input" value="${escapeHTML(node.label || '')}" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Loại hình khối (<code>variant</code>)</label>
              <select class="bht-input text-xs js-vb-node-variant">
                ${variantChoices.map((v) => `<option value="${escapeHTML(v)}" ${v === node.variant ? 'selected' : ''}>${escapeHTML(v)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Tọa độ X (90..560)</label>
              <input type="number" class="bht-input text-xs font-mono js-vb-node-x" value="${xVal}" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">Tọa độ Y (80..275)</label>
              <input type="number" class="bht-input text-xs font-mono js-vb-node-y" value="${yVal}" />
            </div>
          </div>
          <div class="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2 js-vb-coord-warn ${outOfBounds ? '' : 'hidden'}">
            Cảnh báo: Tọa độ vượt khung an toàn (X: 90..560, Y: 80..275), khối có thể bị cắt mép trên sân khấu 2.5D.
          </div>
          <div class="pt-2 border-t border-hairline space-y-2.5">
            <div class="text-xs font-bold uppercase tracking-wider text-ink-muted">Sổ tay chi tiết (7 trường)</div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">1. Thuật ngữ tiếng Anh (<code>en_term</code>)</label>
              <input type="text" class="bht-input text-xs js-vb-nd" data-field="en_term" value="${escapeHTML(d.en_term || '')}" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">2. Bản chất là gì? (<code>concept</code>)</label>
              <textarea rows="2" class="bht-input text-xs js-vb-nd" data-field="concept">${escapeHTML(d.concept || '')}</textarea>
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">3. Vai trò trong hệ thống (<code>purpose</code>)</label>
              <textarea rows="2" class="bht-input text-xs js-vb-nd" data-field="purpose">${escapeHTML(d.purpose || '')}</textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-ink-secondary mb-1">4. Đầu vào (<code>input</code>)</label>
                <input type="text" class="bht-input text-xs js-vb-nd" data-field="input" value="${escapeHTML(d.input || '')}" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-ink-secondary mb-1">5. Đầu ra (<code>output</code>)</label>
                <input type="text" class="bht-input text-xs js-vb-nd" data-field="output" value="${escapeHTML(d.output || '')}" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">6. Đoạn mã minh họa (<code>snippet</code>)</label>
              <textarea rows="2" class="bht-input text-xs font-mono js-vb-nd" data-field="snippet" spellcheck="false">${escapeHTML(d.snippet || '')}</textarea>
            </div>
            <div>
              <label class="block text-xs font-semibold text-ink-secondary mb-1">7. Lưu ý cốt lõi (<code>key_note</code>)</label>
              <textarea rows="2" class="bht-input text-xs js-vb-nd" data-field="key_note">${escapeHTML(d.key_note || '')}</textarea>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const steps = getModeSteps(state.visualMode);
    const step = steps[state.selection.index];
    if (!step) {
      visualRightEl.innerHTML = `<div class="text-xs text-ink-muted p-4">Bấm "+ Thêm bước" ở cột trái để tạo bước mới.</div>`;
      return;
    }
    const blockTypes = Array.from(new Set([...getRegisteredBlockTypes(), step.type || 'scene_canvas']));
    visualRightEl.innerHTML = `
      <div class="space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-hairline">
          <h4 class="text-sm font-bold text-ink">Chỉnh sửa Bước ${state.selection.index + 1}</h4>
          <span class="text-[11px] font-mono text-ink-muted">${escapeHTML(step.id || '')}</span>
        </div>
        <div>
          <label class="block text-xs font-semibold text-ink-secondary mb-1">Tiêu đề bước (<code>title</code>)</label>
          <input type="text" class="bht-input text-xs js-vb-step-title" value="${escapeHTML(step.title || '')}" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Loại khối tương tác (<code>type</code>)</label>
            <select class="bht-input text-xs font-mono js-vb-step-type">
              ${blockTypes.map((bt) => `<option value="${escapeHTML(bt)}" ${bt === step.type ? 'selected' : ''}>${escapeHTML(bt)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Xu thưởng (<code>coins</code>)</label>
            <input type="number" min="0" max="100" class="bht-input text-xs font-mono js-vb-step-coins" value="${Number(step.coins) || 0}" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold text-ink-secondary mb-1">Mô tả / Yêu cầu bước (<code>prompt</code>)</label>
          <textarea rows="2" class="bht-input text-xs js-vb-step-prompt">${escapeHTML(step.prompt || '')}</textarea>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Ý chính cốt lõi (<code>key_idea</code>)</label>
            <textarea rows="2" class="bht-input text-xs js-vb-step-key-idea">${escapeHTML(step.key_idea || '')}</textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-ink-secondary mb-1">Thay đổi ở bước này (<code>what_changed</code>)</label>
            <textarea rows="2" class="bht-input text-xs js-vb-step-what-changed">${escapeHTML(step.what_changed || '')}</textarea>
          </div>
        </div>
        ${renderStepSpecificFields(step)}
      </div>
    `;
  };

  const renderVisualEditor = () => {
    renderVisualLeft();
    renderVisualRight();
  };

  const syncMetaInputsToDraft = () => {
    draftLesson.lesson_id = String(idInput.value || '').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-') || draftLesson.lesson_id;
    draftLesson.chapter_title = String(chapterInput.value || '01. Nền tảng Web').trim();
    draftLesson.title = String(titleInput.value || '').trim();
    draftLesson.subtitle = String(subtitleInput.value || '').trim();
    draftLesson.duration_label = String(durationInput.value || '12 phút').trim();
    draftLesson.level_label = String(levelSelect.value || 'Cơ bản').trim();
    draftLesson.total_coins = Number(coinsInput.value) || 0;
    draftLesson.learn_outcomes = String(outcomesInput.value || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (sessionSelect) state.selectedSessionId = String(sessionSelect.value || '').trim();
    if (isOpenCheckbox) state.isOpen = Boolean(isOpenCheckbox.checked);
    if (pdfUrlInput) draftLesson.pdf_url = String(pdfUrlInput.value || '').trim();
  };

  const syncDraftToJsonTextarea = () => {
    const normalized = normalizeVisualLabLesson(draftLesson);
    if (fullJsonInput) {
      fullJsonInput.value = JSON.stringify(normalized || draftLesson, null, 2);
    }
  };

  const applyJsonTextareaToDraft = () => {
    const rawText = fullJsonInput ? fullJsonInput.value : '';
    let parsed;
    try {
      parsed = JSON.parse(rawText || '{}');
    } catch (err) {
      showStatus(false, `Lỗi cú pháp JSON — ${resolveJsonErrorLocation(rawText, err)}`);
      return false;
    }
    const normalized = normalizeVisualLabLesson(parsed);
    const chk = validateVisualLabLesson(normalized);
    if (!chk.valid || !normalized) {
      showStatus(false, `JSON chưa đạt chuẩn: ${(chk.errors || []).join(', ')}`);
      return false;
    }
    draftLesson = normalized;
    ensureDraftModes(draftLesson);
    populateMetaInputs();
    renderVisualEditor();
    hideStatus();
    return true;
  };

  const validateCurrentDraft = () => {
    if (state.activeTab === 'json') {
      if (!applyJsonTextareaToDraft()) return { ok: false };
    } else {
      syncMetaInputsToDraft();
    }
    const normalized = normalizeVisualLabLesson(draftLesson);
    const check = validateVisualLabLesson(normalized);
    if (!check.valid || !normalized) {
      const errMsg = `Bài học chưa hợp lệ: ${(check.errors || []).join(', ')}`;
      showStatus(false, errMsg);
      return { ok: false, error: errMsg };
    }
    draftLesson = normalized;
    ensureDraftModes(draftLesson);
    return { ok: true, lesson: normalized };
  };

  const switchBuilderTab = (targetTab) => {
    if (targetTab === state.activeTab) return;
    if (state.activeTab === 'json') {
      if (!applyJsonTextareaToDraft()) return;
    } else {
      syncMetaInputsToDraft();
    }
    state.activeTab = targetTab;
    if (targetTab === 'json') {
      syncDraftToJsonTextarea();
    } else if (targetTab === 'visual') {
      renderVisualEditor();
    } else if (targetTab === 'meta') {
      populateMetaInputs();
    }
    tabBtns.forEach((b) => {
      const active = b.getAttribute('data-tab') === targetTab;
      b.classList.toggle('bht-btn-primary', active);
      b.classList.toggle('bht-btn-secondary', !active);
    });
    panes.forEach((p) => p.classList.toggle('hidden', p.getAttribute('data-pane') !== targetTab));
  };

  populateMetaInputs();
  renderVisualEditor();

  // Tab 1 live 2-way binding
  [idInput, chapterInput, titleInput, subtitleInput, durationInput, levelSelect, coinsInput, outcomesInput, sessionSelect, isOpenCheckbox, pdfUrlInput]
    .filter(Boolean)
    .forEach((el) => {
      el.addEventListener('input', syncMetaInputsToDraft);
      el.addEventListener('change', syncMetaInputsToDraft);
    });

  // Tab 2 left-column actions via delegation
  visualLeftEl.addEventListener('click', (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-vb-action]') : null;
    if (!btn) return;
    const action = btn.getAttribute('data-vb-action');
    const idx = Number(btn.getAttribute('data-idx'));
    const steps = getModeSteps(state.visualMode);

    if (action === 'switch-visual-mode') {
      const nextMode = btn.getAttribute('data-mode');
      if (nextMode === 'learn' || nextMode === 'practice' || nextMode === 'design_lab') {
        state.visualMode = nextMode;
        state.selection = { kind: 'step', index: 0 };
        renderVisualEditor();
      }
      return;
    }
    if (action === 'select-step') {
      state.selection = { kind: 'step', index: idx };
      renderVisualEditor();
      return;
    }
    if (action === 'select-node') {
      state.selection = { kind: 'node', index: idx };
      renderVisualEditor();
      return;
    }
    if (action === 'add-step') {
      steps.push(createEmptyStep(state.visualMode, steps.length));
      state.selection = { kind: 'step', index: steps.length - 1 };
      renderVisualEditor();
      return;
    }
    if (action === 'delete-step' && steps[idx]) {
      steps.splice(idx, 1);
      state.selection = { kind: 'step', index: Math.max(0, Math.min(idx, steps.length - 1)) };
      renderVisualEditor();
      return;
    }
    if (action === 'move-step-up' && idx > 0) {
      [steps[idx - 1], steps[idx]] = [steps[idx], steps[idx - 1]];
      state.selection = { kind: 'step', index: idx - 1 };
      renderVisualEditor();
      return;
    }
    if (action === 'move-step-down' && idx < steps.length - 1) {
      [steps[idx], steps[idx + 1]] = [steps[idx + 1], steps[idx]];
      state.selection = { kind: 'step', index: idx + 1 };
      renderVisualEditor();
    }
  });

  // Tab 2 right-column non-rerendering live input updates
  visualRightEl.addEventListener('input', (ev) => {
    const target = ev.target;
    if (!target) return;

    if (state.selection.kind === 'node') {
      const node = draftLesson.modes.learn.scene.nodes[state.selection.index];
      if (!node) return;
      if (target.classList.contains('js-vb-node-label-input')) {
        node.label = target.value;
        const leftLbl = visualLeftEl.querySelector(`.js-vb-node-label[data-idx="${state.selection.index}"]`);
        if (leftLbl) leftLbl.innerHTML = `<i class="fa-solid fa-cube text-accent mr-1.5"></i>${escapeHTML(node.label || node.id)}`;
      } else if (target.classList.contains('js-vb-node-x') || target.classList.contains('js-vb-node-y')) {
        if (target.classList.contains('js-vb-node-x')) node.x = Number(target.value) || 0;
        else node.y = Number(target.value) || 0;
        const warnEl = visualRightEl.querySelector('.js-vb-coord-warn');
        const out = Number(node.x) < 90 || Number(node.x) > 560 || Number(node.y) < 80 || Number(node.y) > 275;
        if (warnEl) warnEl.classList.toggle('hidden', !out);
      } else if (target.classList.contains('js-vb-nd')) {
        const field = target.getAttribute('data-field');
        node.detail = node.detail && typeof node.detail === 'object' ? node.detail : {};
        if (field) node.detail[field] = target.value;
      }
      return;
    }

    const steps = getModeSteps(state.visualMode);
    const step = steps[state.selection.index];
    if (!step) return;
    step.config = step.config && typeof step.config === 'object' ? step.config : {};

    if (target.classList.contains('js-vb-step-title')) {
      step.title = target.value;
      const leftLbl = visualLeftEl.querySelector(`.js-vb-step-label[data-idx="${state.selection.index}"]`);
      if (leftLbl) leftLbl.textContent = `${state.selection.index + 1}. ${step.title || '(Chưa đặt tên)'}`;
    } else if (target.classList.contains('js-vb-step-coins')) {
      step.coins = Number(target.value) || 0;
    } else if (target.classList.contains('js-vb-step-prompt')) {
      step.prompt = target.value;
    } else if (target.classList.contains('js-vb-step-key-idea')) {
      step.key_idea = target.value;
    } else if (target.classList.contains('js-vb-step-what-changed')) {
      step.what_changed = target.value;
    } else if (target.classList.contains('js-vb-step-tokens')) {
      step.config.tokens = target.value.split('\n').map((s) => s.trim()).filter(Boolean);
    } else if (target.classList.contains('js-vb-step-expected')) {
      const lines = target.value.split('\n').map((s) => s.trim()).filter(Boolean);
      step.config.expected = Array.isArray(step.config.expected) ? lines : target.value;
    } else if (target.classList.contains('js-vb-step-starter')) {
      if ('starter_html' in step.config && !('starter_code' in step.config)) {
        step.config.starter_html = target.value;
      } else {
        step.config.starter_code = target.value;
      }
    } else if (target.classList.contains('js-vb-step-hint')) {
      step.config.hint = target.value;
    } else if (target.classList.contains('js-vb-toggle-label') || target.classList.contains('js-vb-toggle-key')) {
      const tIdx = Number(target.getAttribute('data-tidx'));
      const toggles = Array.isArray(step.config.toggles) ? step.config.toggles : [];
      if (toggles[tIdx]) {
        if (target.classList.contains('js-vb-toggle-label')) toggles[tIdx].label = target.value;
        else toggles[tIdx].key = target.value;
      }
    }
  });

  visualRightEl.addEventListener('change', (ev) => {
    const target = ev.target;
    if (!target) return;
    if (state.selection.kind === 'node' && target.classList.contains('js-vb-node-variant')) {
      const node = draftLesson.modes.learn.scene.nodes[state.selection.index];
      if (node) {
        node.variant = target.value;
        renderVisualLeft();
      }
      return;
    }
    const steps = getModeSteps(state.visualMode);
    const step = steps[state.selection.index];
    if (!step) return;
    if (target.classList.contains('js-vb-step-type')) {
      step.type = target.value;
      renderVisualLeft();
      renderVisualRight();
    } else if (target.classList.contains('js-vb-toggle-default')) {
      const tIdx = Number(target.getAttribute('data-tidx'));
      const toggles = Array.isArray(step.config?.toggles) ? step.config.toggles : [];
      if (toggles[tIdx]) toggles[tIdx].default = Boolean(target.checked);
    }
  });

  visualRightEl.addEventListener('click', (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-vb-action]') : null;
    if (!btn || state.selection.kind !== 'step') return;
    const step = getModeSteps(state.visualMode)[state.selection.index];
    if (!step) return;
    step.config = step.config && typeof step.config === 'object' ? step.config : {};
    step.config.toggles = Array.isArray(step.config.toggles) ? step.config.toggles : [];
    const action = btn.getAttribute('data-vb-action');
    if (action === 'add-toggle') {
      step.config.toggles.push({ key: `toggle_${step.config.toggles.length + 1}`, label: 'Tùy chọn mới', default: false });
      renderVisualRight();
    } else if (action === 'delete-toggle') {
      const tIdx = Number(btn.getAttribute('data-tidx'));
      step.config.toggles.splice(tIdx, 1);
      renderVisualRight();
    }
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchBuilderTab(btn.getAttribute('data-tab')));
  });

  selectEl.addEventListener('change', async () => {
    const val = selectEl.value;
    if (val === '__new__') {
      draftLesson = createWebLessonTemplate(getWebLessonsList().length + 1);
      state.selectedSessionId = session && session.id ? String(session.id) : '';
      state.isOpen = true;
    } else {
      const found = await ensureVisualLabLessonLoaded(val);
      if (found) {
        draftLesson = JSON.parse(JSON.stringify(found));
        const meta = getLabProblemMeta(draftLesson.lesson_id);
        state.selectedSessionId = session && session.id ? String(session.id) : (meta && meta.session_id ? String(meta.session_id) : '');
        state.isOpen = meta ? meta.is_open !== false : true;
      }
    }
    ensureDraftModes(draftLesson);
    state.selection = { kind: 'step', index: 0 };
    populateMetaInputs();
    renderVisualEditor();
    if (state.activeTab === 'json') syncDraftToJsonTextarea();
    hideStatus();
  });

  builderModalEl.querySelector('.js-vlab-builder-new').addEventListener('click', () => {
    draftLesson = createWebLessonTemplate(getWebLessonsList().length + 1);
    ensureDraftModes(draftLesson);
    state.selectedSessionId = session && session.id ? String(session.id) : '';
    state.isOpen = true;
    state.selection = { kind: 'step', index: 0 };
    selectEl.value = '__new__';
    populateMetaInputs();
    renderVisualEditor();
    if (state.activeTab === 'json') syncDraftToJsonTextarea();
    showStatus(true, 'Đã nạp mẫu bài Web 3 chế độ mới. Bạn có thể sửa ở Tab 1/Tab 2 rồi Xem thử hoặc Lưu.');
  });

  builderModalEl.querySelector('.js-vb-format').addEventListener('click', () => {
    if (applyJsonTextareaToDraft()) {
      syncDraftToJsonTextarea();
      showStatus(true, 'Đã định dạng lại JSON gọn đẹp.');
    }
  });

  builderModalEl.querySelector('.js-vb-apply-json').addEventListener('click', () => {
    if (applyJsonTextareaToDraft()) {
      showStatus(true, 'Đã áp dụng JSON vào trình sửa trực quan.');
    }
  });

  if (importFileInput) {
    importFileInput.addEventListener('change', (ev) => {
      const file = ev.target && ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          const normalized = normalizeVisualLabLesson(parsed);
          const chk = validateVisualLabLesson(normalized);
          if (!chk.valid || !normalized) {
            showStatus(false, `File JSON chưa hợp lệ: ${(chk.errors || []).join(', ')}`);
            return;
          }
          draftLesson = normalized;
          ensureDraftModes(draftLesson);
          populateMetaInputs();
          renderVisualEditor();
          syncDraftToJsonTextarea();
          showStatus(true, `Đã nạp bài "${normalized.title}" từ file ${file.name}.`);
        } catch (err) {
          showStatus(false, `Không đọc được JSON: ${resolveJsonErrorLocation(String(reader.result || ''), err)}`);
        }
      };
      reader.readAsText(file, 'utf-8');
      importFileInput.value = '';
    });
  }

  builderModalEl.querySelector('.js-vb-validate').addEventListener('click', () => {
    const built = validateCurrentDraft();
    if (!built.ok) return;
    const lCount = built.lesson.modes.learn.steps.length;
    const pCount = built.lesson.modes.practice.steps.length;
    const dCount = built.lesson.modes.design_lab.steps.length;
    showStatus(true, `Hợp lệ! Mã "${built.lesson.lesson_id}" gồm ${lCount} Học · ${pCount} Thực hành · ${dCount} Thử nghiệm.`);
  });

  builderModalEl.querySelector('.js-vb-export').addEventListener('click', () => {
    const built = validateCurrentDraft();
    if (!built.ok) return;
    try {
      const blob = new Blob([JSON.stringify(built.lesson, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${built.lesson.lesson_id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Đã xuất file ${built.lesson.lesson_id}.json`, 'success');
    } catch (_) {}
  });

  builderModalEl.querySelector('.js-vb-preview').addEventListener('click', () => {
    const built = validateCurrentDraft();
    if (!built.ok) return;
    const up = upsertCustomVisualLabLesson(built.lesson);
    if (!up.ok) {
      showStatus(false, (up.errors || []).join(', '));
      return;
    }
    closeAdminVisualLabBuilder();
    if (typeof options.onPreview === 'function') {
      options.onPreview(built.lesson.lesson_id);
    }
  });

  saveBtn.addEventListener('click', async () => {
    const built = validateCurrentDraft();
    if (!built.ok) return;
    const lesson = built.lesson;
    const targetSessionId = state.selectedSessionId ? Number(state.selectedSessionId) || state.selectedSessionId : null;
    const existingMeta = getLabProblemMeta(lesson.lesson_id);
    const preservedStarter = {
      ...(existingMeta && existingMeta.starter_code && typeof existingMeta.starter_code === 'object' ? existingMeta.starter_code : {}),
      visual_lab_lesson: lesson
    };
    saveBtn.disabled = true;
    try {
      const res = await callApi('saveLabProblem', {
        lesson_code: lesson.lesson_id,
        session_id: targetSessionId,
        lab_type: lesson.topic === 'sql' ? 'sql' : 'web',
        title: lesson.title,
        description_md: lesson.subtitle || '',
        difficulty: difficultyFromLevel(lesson.level_label),
        starter_code: preservedStarter,
        test_cases: [],
        coins_reward: Number(lesson.total_coins) || 15,
        is_open: Boolean(state.isOpen)
      });
      if (!res || !res.success) {
        showStatus(false, (res && res.message) || 'Lưu bài Lab thất bại.');
        return;
      }
      updateLabProblemMeta(lesson.lesson_id, {
        session_id: targetSessionId,
        starter_code: preservedStarter,
        is_open: Boolean(state.isOpen)
      });
      upsertCustomVisualLabLesson(lesson);
      if (targetSessionId) {
        const currentIds = getBoundLessonsForSession({ id: targetSessionId }, { includeHidden: true }).map((l) => l.lesson_id);
        setSessionLabBinding(targetSessionId, [...currentIds, lesson.lesson_id]);
      }
      showToast(`Đã lưu bài Lab "${lesson.title}" thành công!`, 'success');
      if (typeof options.onSaved === 'function') options.onSaved(lesson);
      closeAdminVisualLabBuilder();
    } catch (err) {
      showStatus(false, `Lỗi lưu bài Lab: ${err && err.message ? err.message : String(err)}`);
    } finally {
      saveBtn.disabled = false;
    }
  });

  builderModalEl.querySelectorAll('.js-vlab-builder-close').forEach((btn) => {
    btn.addEventListener('click', closeAdminVisualLabBuilder);
  });

  builderModalEl.addEventListener('click', (ev) => {
    if (ev.target === builderModalEl) closeAdminVisualLabBuilder();
  });

  escHandler = (ev) => {
    if (ev.key === 'Escape') closeAdminVisualLabBuilder();
  };
  document.addEventListener('keydown', escHandler);
}
