// ====================================================================
// TEMPLATES PHÒNG NGHI THỨC & MÀN CHIẾU SINH NHẬT CLB 25/12
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Quy chuẩn bắt buộc:
// - ZERO EMOJI (100% Font Awesome 6 + SVG vector từ birthday2512Svg.js)
// - 100% escapeHTML() cho mọi dữ liệu người dùng (full_name, mssv, wish_text...)
// - 100% data-action (cấm onclick inline và window.*)
// ====================================================================

import { escapeHTML } from '../../utils/dom.js';
import {
  CANDLE_COLORS,
  renderBirthdayCakeSvg,
  renderCandleSvg,
  renderEnvelopeSvg,
  renderQrCodeSvg
} from '../birthday2512Svg.js';

export const X2_CANDLE_THRESHOLD = 20;

export const PHASE_META = {
  closed: {
    id: 'closed',
    label: 'Chưa mở phòng',
    shortLabel: 'Đang đóng',
    icon: 'fa-solid fa-lock',
    badgeClass: 'bg-subtle text-ink-muted border-hairline',
    description: 'Phòng Nghi Thức Thắp & Thổi Nến 25/12 đang chuẩn bị mở cửa. Hãy chờ hiệu lệnh từ MC!'
  },
  open_wishes: {
    id: 'open_wishes',
    label: 'Chặng 1 · Gửi Lời Chúc & Cắm Nến',
    shortLabel: 'Gửi lời chúc',
    icon: 'fa-solid fa-envelope-open-text',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    description: 'Viết lời chúc mừng sinh nhật CLB, chọn màu nến yêu thích và cắm lên chiếc bánh chung.'
  },
  lighting: {
    id: 'lighting',
    label: 'Chặng 2 · Thắp Sáng Ngọn Nến',
    shortLabel: 'Thắp nến',
    icon: 'fa-solid fa-fire-flame-curved',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
    description: 'Chạm vào bấc nến hoặc nhấn nút Châm Lửa để cùng thắp sáng chiếc bánh sinh nhật CLB.'
  },
  blow_countdown: {
    id: 'blow_countdown',
    label: 'Chặng 3 · Đếm Ngược Thổi Nến',
    shortLabel: 'Thổi nến',
    icon: 'fa-solid fa-wind',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    description: 'Sẵn sàng giữ nút Thổi Nến theo nhịp đếm ngược 3-2-1 của MC!'
  },
  celebration: {
    id: 'celebration',
    label: 'Chặng 4 · Chúc Mừng & Mở Quà Live',
    shortLabel: 'Chúc mừng',
    icon: 'fa-solid fa-wand-magic-sparkles',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    description: 'Chúc mừng sinh nhật CLB Tin Học VNUF2 25/12! Quà Độc Quyền Phòng Live đã được mở khóa.'
  }
};

const PHASE_STEPS = ['open_wishes', 'lighting', 'blow_countdown', 'celebration'];

/**
 * Tìm thông tin màu nến an toàn từ CANDLE_COLORS
 * @param {string} colorId
 */
export function getCandleColorMeta(colorId) {
  const list = Array.isArray(CANDLE_COLORS) && CANDLE_COLORS.length > 0
    ? CANDLE_COLORS
    : [{ id: 'amber', label: 'Hổ phách', wax: '#F59E0B', waxDark: '#B45309', glow: '#FDE68A' }];
  return list.find(c => c.id === colorId) || list[0];
}

/**
 * Render khối pháo hoa CSS nhẹ (GPU-only, dùng class từ birthday2512.css, tôn trọng prefers-reduced-motion)
 */
function renderFireworksLayerHtml() {
  const sparks = [
    { fx: '-120px', fy: '-95px', bg: '#F59E0B', delay: '0s' },
    { fx: '115px', fy: '-105px', bg: '#E11D48', delay: '0.1s' },
    { fx: '-75px', fy: '-140px', bg: '#10B981', delay: '0.18s' },
    { fx: '85px', fy: '-130px', bg: '#0EA5E9', delay: '0.24s' },
    { fx: '0px', fy: '-155px', bg: '#FDE68A', delay: '0.06s' },
    { fx: '-145px', fy: '-35px', bg: '#8B5CF6', delay: '0.14s' },
    { fx: '145px', fy: '-40px', bg: '#F59E0B', delay: '0.22s' },
    { fx: '-95px', fy: '45px', bg: '#FB7185', delay: '0.12s' },
    { fx: '95px', fy: '50px', bg: '#34D399', delay: '0.2s' },
    { fx: '-40px', fy: '-115px', bg: '#38BDF8', delay: '0.28s' },
    { fx: '45px', fy: '-110px', bg: '#FBBF24', delay: '0.08s' },
    { fx: '0px', fy: '75px', bg: '#A78BFA', delay: '0.16s' }
  ];
  const particlesHtml = sparks.map((s) => (
    `<span class="bday-firework-particle" style="--fx:${s.fx};--fy:${s.fy};background:${s.bg};animation-delay:${s.delay};animation-iteration-count:infinite;"></span>`
  )).join('');

  return `
    <div class="bday-firework-burst" aria-hidden="true">
      ${particlesHtml}
    </div>
  `;
}

/**
 * Render thanh tiến trình mốc 20 nến X2 Xu
 */
function renderMilestoneBarHtml(litCount, darkSurface = false) {
  const safeLit = Math.max(0, Number(litCount) || 0);
  const pct = Math.min(100, Math.round((safeLit / X2_CANDLE_THRESHOLD) * 100));
  const reached = safeLit >= X2_CANDLE_THRESHOLD;
  const trackCls = darkSurface ? 'bg-white/10' : 'bg-subtle';
  const textCls = darkSurface ? 'text-amber-200' : 'text-ink-muted';

  return `
    <div class="space-y-1.5">
      <div class="flex items-center justify-between text-[11px] font-medium ${textCls}">
        <span class="flex items-center gap-1.5">
          <i class="fa-solid ${reached ? 'fa-award text-amber-400' : 'fa-fire-flame-curved text-amber-500'}"></i>
          <span>${reached ? 'Đạt mốc 20+ nến thắp sáng · Kích hoạt X2 Quà Live (+500 Xu)' : `Mốc X2 Quà Live: ${safeLit}/${X2_CANDLE_THRESHOLD} nến đã thắp`}</span>
        </span>
        <span class="font-mono font-bold ${reached ? 'text-emerald-400' : 'text-amber-500'}">${pct}%</span>
      </div>
      <div class="w-full h-2 rounded-full ${trackCls} overflow-hidden">
        <div class="h-full rounded-full transition-all duration-300 ${reached ? 'bg-emerald-500' : 'bg-amber-500'}" style="width: ${pct}%;"></div>
      </div>
    </div>
  `;
}

/**
 * Render khu vực chiếc bánh kem chung của Member Live Room
 */
export function renderMemberCakePanelHtml({
  visibleWishes = [],
  litCount = 0,
  roomStatus = 'open_wishes',
  windTilt = 0,
  revealImageUrl = '',
  cakeViewMode = '2d'
}) {
  const totalPlanted = visibleWishes.length;
  const extinguished = roomStatus === 'celebration';
  const is3d = cakeViewMode === '3d';
  const cakeSvg = is3d
    ? ''
    : renderBirthdayCakeSvg(visibleWishes, {
        maxCandles: 36,
        extinguished,
        compact: false,
        roomStatus,
        goal: X2_CANDLE_THRESHOLD,
        windTilt,
        revealImageUrl
      });

  return `
    <div class="bht-card p-4 sm:p-5 bg-surface border border-hairline relative overflow-hidden space-y-3">
      ${extinguished && !is3d ? renderFireworksLayerHtml() : ''}
      <div class="flex flex-wrap items-center justify-between gap-2 relative z-10">
        <div class="flex items-center gap-2">
          <span class="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center text-sm">
            <i class="fa-solid fa-cake-candles"></i>
          </span>
          <div>
            <h3 class="bht-heading-serif text-sm sm:text-base font-bold text-ink">Chiếc Bánh Sinh Nhật Chung CLB</h3>
            <p class="text-[11px] text-ink-muted">Đồng bộ trực tiếp từng ngọn nến của thành viên</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span class="bht-badge bg-subtle text-ink border border-hairline px-2.5 py-1">
            <i class="fa-solid fa-cake-candles text-amber-500 mr-1"></i>
            <strong id="bday-live-planted-count">${totalPlanted}</strong> đã cắm
          </span>
          <span class="bht-badge bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2.5 py-1">
            <i class="fa-solid fa-fire-flame-curved text-orange-500 mr-1"></i>
            <strong id="bday-live-lit-count">${litCount}</strong> đã thắp
          </span>
          <div class="inline-flex items-center rounded-lg bg-subtle p-0.5 border border-hairline font-sans" role="group" aria-label="Chế độ hiển thị bánh">
            <button type="button" data-action="birthday-set-cake-mode" data-mode="2d"
              class="px-2 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${!is3d ? 'bg-surface text-ink shadow-sm border border-hairline/70' : 'text-ink-muted hover:text-ink'}">
              2D
            </button>
            <button type="button" data-action="birthday-set-cake-mode" data-mode="3d"
              class="px-2 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${is3d ? 'bg-amber-500 text-[#0E1110] shadow-sm' : 'text-ink-muted hover:text-ink'}">
              3D
            </button>
          </div>
        </div>
      </div>

      <div class="bday-cake-stage relative z-10 flex items-center justify-center py-2">
        ${is3d
          ? `<div id="bday-live-3d-stage" class="bday-live-3d-stage rounded-xl bg-[#060D1A] border border-hairline flex items-center justify-center">
              <div class="text-xs text-slate-300/80 flex items-center gap-2">
                <i class="fa-solid fa-spinner fa-spin text-amber-400"></i>
                <span>Đang khởi tạo sân khấu bánh 3D...</span>
              </div>
            </div>`
          : `<div class="w-full max-w-[440px] mx-auto">${cakeSvg}</div>`}
      </div>

      <div class="relative z-10 pt-1">
        ${renderMilestoneBarHtml(litCount, false)}
      </div>
    </div>
  `;
}

/**
 * Render danh sách phong bì lời chúc đồng đội (Chặng 1 & Chặng 4)
 */
export function renderMemberWishWallHtml({ visibleWishes = [], openedMssvs = new Set(), myMssv = '' }) {
  const normMyMssv = String(myMssv || '').trim().toUpperCase();
  if (!visibleWishes.length) {
    return `
      <div class="bht-card p-6 text-center bg-surface border border-dashed border-hairline space-y-2">
        <div class="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center text-lg">
          <i class="fa-solid fa-envelope-open-text"></i>
        </div>
        <p class="text-xs font-semibold text-ink">Chưa có phong bì lời chúc nào</p>
        <p class="text-[11px] text-ink-muted">Hãy là người đầu tiên gửi lời chúc và cắm ngọn nến mở màn!</p>
      </div>
    `;
  }

  const cardsHtml = visibleWishes.map((w) => {
    const mssvKey = String(w.mssv || '').trim().toUpperCase();
    const isMine = normMyMssv && mssvKey === normMyMssv;
    const isOpened = openedMssvs.has(mssvKey);
    const colorMeta = getCandleColorMeta(w.candle_color);
    return `
      <button
        type="button"
        data-action="open-birthday-envelope"
        data-mssv="${escapeHTML(mssvKey)}"
        class="bday-envelope-tile group text-left p-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${isMine ? 'border-amber-500/50 bg-amber-500/5' : 'border-hairline bg-surface hover:border-amber-500/40 hover:bg-subtle/60'}"
      >
        <div class="w-12 h-10 shrink-0 flex items-center justify-center">
          ${renderEnvelopeSvg(isOpened)}
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10" style="background-color: ${escapeHTML(colorMeta.wax)};"></span>
            <span class="text-xs font-semibold text-ink truncate">${escapeHTML(w.full_name || mssvKey)}</span>
            ${isMine ? '<span class="bht-badge text-[9px] bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0">Của bạn</span>' : ''}
          </div>
          <p class="text-[11px] text-ink-muted truncate mt-0.5">
            ${isOpened ? escapeHTML(w.wish_text || '') : 'Chạm để mở phong bì đọc lời chúc'}
          </p>
        </div>
        <span class="text-[11px] shrink-0 ${w.is_lit ? 'text-orange-500' : 'text-ink-faint'}">
          <i class="fa-solid ${w.is_lit ? 'fa-fire-flame-curved' : 'fa-envelope-open-text'}"></i>
        </span>
      </button>
    `;
  }).join('');

  return `
    <div class="space-y-2.5">
      <div class="flex items-center justify-between">
        <h4 class="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
          <i class="fa-solid fa-envelope-open-text text-amber-500"></i>
          <span>Phong Bì Lời Chúc Đồng Đội (${visibleWishes.length})</span>
        </h4>
        <span class="text-[11px] text-ink-faint">Chạm để mở thư</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
        ${cardsHtml}
      </div>
    </div>
  `;
}

/**
 * Render overlay chi tiết 1 phong bì lời chúc khi Member bấm mở
 */
export function renderBirthdayEnvelopeDetailHtml(wish) {
  if (!wish) return '';
  const colorMeta = getCandleColorMeta(wish.candle_color);
  return `
    <div class="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
      <div class="bday-envelope-modal-card bday-handwritten-paper rounded-2xl max-w-md w-full p-6 sm:p-7 relative space-y-4">
        <span class="bday-washi-tape" aria-hidden="true"></span>
        <button
          type="button"
          data-action="close-birthday-envelope"
          class="absolute top-3 right-3 w-8 h-8 rounded-full bg-amber-900/10 hover:bg-amber-900/20 text-amber-950/70 flex items-center justify-center cursor-pointer z-10"
          title="Đóng phong bì"
        >
          <i class="fa-solid fa-xmark text-sm"></i>
        </button>

        <div class="relative z-10 flex items-center gap-3 pt-1">
          <div class="relative w-12 h-10 shrink-0 flex items-center justify-center">
            ${renderEnvelopeSvg(true)}
            <span class="bday-wax-seal absolute -bottom-1 -right-1" style="width:20px;height:20px;font-size:9px;" aria-hidden="true">
              <i class="fa-solid fa-stamp"></i>
            </span>
          </div>
          <div class="min-w-0">
            <p class="text-[10px] font-bold uppercase tracking-widest text-amber-800/80">Thư Tay Kỷ Niệm · 25/12</p>
            <div class="flex items-center gap-1.5 text-[11px] text-amber-950/70">
              <span class="w-2.5 h-2.5 rounded-full inline-block" style="background-color: ${escapeHTML(colorMeta.wax)};"></span>
              <span>Ngọn nến ${escapeHTML(colorMeta.label)}</span>
            </div>
          </div>
        </div>

        <div class="bday-letter-quote-reveal relative z-10 py-3 px-1">
          <p id="bday-member-letter-text" class="bday-font-hand text-xl sm:text-2xl text-[#2B2118] leading-[30px] whitespace-pre-line min-h-[60px]">
            “${escapeHTML(wish.wish_text || '')}”
          </p>
          <div class="mt-4 flex justify-end">
            <span class="bday-sender-ribbon">
              <span class="text-[10px] uppercase tracking-wider font-bold text-amber-900/70">Gửi từ</span>
              <span class="bday-font-signature text-2xl sm:text-3xl font-bold text-[#881337]">
                ${escapeHTML(wish.full_name || 'Thành viên CLB')}
              </span>
            </span>
          </div>
        </div>

        <div class="relative z-10 flex items-center justify-between text-xs text-amber-950/70 pt-2 border-t border-amber-900/15">
          <span class="flex items-center gap-1.5">
            <i class="fa-solid ${wish.is_lit ? 'fa-fire-flame-curved text-orange-600' : 'fa-cake-candles text-amber-700'}"></i>
            <span>${wish.is_lit ? 'Ngọn nến đã thắp sáng' : 'Đã cắm nến lên bánh chung'}</span>
          </span>
          <button type="button" data-action="close-birthday-envelope" class="px-3 py-1 rounded-lg bg-amber-900/10 hover:bg-amber-900/20 text-amber-950 font-semibold cursor-pointer">
            Đóng thư
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render khu vực tương tác theo từng chặng của Member Live Room
 */
function renderParticipantRoleBadge(wish) {
  if (!wish || (!wish.is_guest && wish.participant_role !== 'teacher' && wish.participant_role !== 'guest')) {
    return '';
  }
  const isTeacher = wish.participant_role === 'teacher';
  const label = wish.guest_title || (isTeacher ? 'Thầy Cô' : 'Khách mời');
  const cls = isTeacher
    ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
    : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40';
  return `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${cls} shrink-0">${escapeHTML(label)}</span>`;
}

export function renderMemberPhaseStageHtml(state) {
  const {
    roomStatus = 'closed',
    myWish = null,
    selectedColor = 'amber',
    draftWishText = '',
    visibleWishes = [],
    openedMssvs = new Set(),
    myMssv = '',
    isGuest = false,
    litCount = 0,
    countdownSec = 0,
    hasBlown = false,
    blowProgress = 0,
    claimedReward = null
  } = state;

  // 0. Phòng đang đóng
  if (roomStatus === 'closed') {
    return `
      <div class="bht-card p-6 sm:p-8 text-center bg-surface border border-hairline space-y-4">
        <div class="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center text-2xl">
          <i class="fa-solid fa-cake-candles"></i>
        </div>
        <div class="space-y-1.5 max-w-md mx-auto">
          <h3 class="bht-heading-serif text-lg font-bold text-ink">Phòng Nghi Thức 25/12 Chưa Mở</h3>
          <p class="text-xs text-ink-muted leading-relaxed">
            MC sẽ mở phòng trong ít phút nữa. Bạn có thể giữ nguyên màn hình này — giao diện sẽ tự động chuyển ngay khi nghi thức bắt đầu!
          </p>
        </div>
        <div class="flex items-center justify-center gap-2 pt-1">
          <button type="button" data-action="birthday-refresh-room" class="bht-btn bht-btn-secondary bht-btn-sm">
            <i class="fa-solid fa-rotate-right text-xs"></i>
            <span>Kiểm tra lại trạng thái</span>
          </button>
        </div>
      </div>
    `;
  }

  // 1. Chặng open_wishes: Gửi lời chúc & cắm nến + mở phong bì đồng đội
  if (roomStatus === 'open_wishes') {
    const activeColor = (myWish && myWish.candle_color) ? myWish.candle_color : selectedColor;
    const currentText = draftWishText !== '' ? draftWishText : (myWish ? myWish.wish_text : '');
    const charLen = String(currentText || '').length;

    const colorButtons = (CANDLE_COLORS || []).map((c) => {
      const isSelected = c.id === activeColor;
      return `
        <button
          type="button"
          data-action="select-birthday-candle-color"
          data-color="${escapeHTML(c.id)}"
          class="flex items-center justify-center sm:justify-start gap-2 px-3 py-2 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-xl sm:rounded-lg border text-xs font-semibold transition-all cursor-pointer ${isSelected ? 'border-amber-500 bg-amber-500/15 text-ink shadow-xs ring-1 ring-amber-500/40' : 'border-hairline bg-canvas text-ink-muted hover:text-ink'}"
        >
          <span class="w-4 h-4 sm:w-3.5 sm:h-3.5 rounded-full border border-black/15 shrink-0" style="background-color: ${escapeHTML(c.wax)};"></span>
          <span class="truncate">${escapeHTML(c.label)}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <!-- Cột trái: Form viết lời chúc & chọn màu nến -->
        <div class="lg:col-span-5 bht-card p-4 sm:p-5 bg-surface border border-hairline space-y-4">
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
            <h4 class="text-sm font-bold text-ink flex items-center gap-2">
              <i class="fa-solid fa-cake-candles text-amber-500"></i>
              <span>${myWish ? 'Cập nhật lời chúc & nến của bạn' : 'Cắm nến gửi lời chúc 25/12'}</span>
            </h4>
            ${myWish ? '<span class="bht-badge bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]"><i class="fa-solid fa-check mr-1"></i>Đã cắm</span>' : ''}
          </div>

          <form id="form-birthday-wish" data-action="submit-birthday-wish" class="space-y-3.5" novalidate>
            <input type="hidden" id="bday-candle-color-input" name="candle_color" value="${escapeHTML(activeColor)}">

            <div>
              <div class="flex items-center justify-between mb-1">
                <label for="bday-wish-input" class="bht-label mb-0">Lời chúc gửi CLB (tối đa 120 ký tự)</label>
                <span id="bday-wish-char-count" class="text-[11px] font-mono ${charLen > 110 ? 'text-amber-600 font-bold' : 'text-ink-faint'}">${charLen}/120</span>
              </div>
              <textarea
                id="bday-wish-input"
                name="wish_text"
                rows="3"
                maxlength="120"
                placeholder="VD: Chúc CLB Tin Học VNUF2 tuổi mới thật nhiều dự án bùng nổ và gắn kết!"
                class="bht-textarea bday-mobile-textarea text-sm w-full"
                required
              >${escapeHTML(currentText)}</textarea>
            </div>

            <div>
              <label class="bht-label mb-2">Chọn màu cây nến của bạn</label>
              <div class="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-1.5">
                ${colorButtons}
              </div>
            </div>

            <div class="flex items-center justify-between gap-3 pt-3 border-t border-hairline">
              <div class="w-12 h-14 flex items-center justify-center shrink-0">
                ${renderCandleSvg(activeColor, Boolean(myWish && myWish.is_lit), false)}
              </div>
              <button type="submit" id="btn-submit-birthday-wish" class="bht-btn bht-btn-primary min-h-[46px] sm:min-h-0 py-2.5 sm:py-2 px-4 text-sm font-bold flex-1 justify-center rounded-xl">
                <i class="fa-solid fa-paper-plane text-xs"></i>
                <span>${myWish ? 'Lưu thay đổi lời chúc' : 'Cắm Nến Lên Bánh Chung'}</span>
              </button>
            </div>
          </form>
        </div>

        <!-- Cột phải: Tường phong bì lời chúc đồng đội -->
        <div class="lg:col-span-7 bht-card p-4 sm:p-5 bg-surface border border-hairline">
          ${renderMemberWishWallHtml({ visibleWishes, openedMssvs, myMssv })}
        </div>
      </div>
    `;
  }

  // 2. Chặng lighting: Châm lửa thắp nến SVG
  if (roomStatus === 'lighting') {
    const isLit = Boolean(myWish && myWish.is_lit);
    const candleColor = (myWish && myWish.candle_color) ? myWish.candle_color : selectedColor;

    return `
      <div class="bht-card p-5 sm:p-7 bg-surface border border-amber-500/30 text-center space-y-4">
        <div class="space-y-1">
          <span class="bht-badge bg-orange-500/15 text-orange-700 dark:text-orange-300 text-[11px] font-semibold">
            <i class="fa-solid fa-fire-flame-curved mr-1"></i> Nghi Thức Thắp Nến Đồng Loạt
          </span>
          <h3 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink">
            ${isLit ? 'Ngọn nến của bạn đang rực sáng!' : 'Chạm vào bấc nến để châm lửa'}
          </h3>
          <p class="text-xs text-ink-muted max-w-md mx-auto">
            ${isLit
              ? 'Cảm ơn bạn đã góp ánh sáng cho sinh nhật CLB. Hãy chờ hiệu lệnh đếm ngược thổi nến từ MC!'
              : (myWish
                ? 'Nhấn nút Châm Lửa hoặc chạm trực tiếp vào cây nến bên dưới để thắp sáng trên chiếc bánh chung.'
                : 'Bạn chưa cắm nến ở chặng 1 — hệ thống sẽ tự động cắm nến kèm lời chúc mặc định khi bạn bấm Châm Lửa.')}
          </p>
        </div>

        <div class="flex flex-col items-center justify-center py-2">
          <button
            type="button"
            id="bday-light-candle-btn"
            data-action="${myWish ? 'light-birthday-candle' : 'birthday-quick-plant-wish'}"
            ${myWish && !isLit ? 'data-hold-light="1"' : ''}
            ${isLit ? 'disabled' : ''}
            class="bday-personal-candle-btn relative w-32 h-44 rounded-2xl border transition-all flex items-center justify-center select-none touch-none ${isLit ? 'border-amber-500/40 bg-amber-500/10 cursor-default' : 'border-dashed border-orange-500/50 bg-orange-500/5 hover:bg-orange-500/10 hover:scale-105 cursor-pointer'}"
            title="${isLit ? 'Nến đã được thắp sáng' : 'Nhấn và giữ ~1 giây để châm lửa thắp nến'}"
          >
            <div id="bday-personal-candle-stage" class="bday-candle-stage-glow w-24 h-36 flex items-center justify-center pointer-events-none">
              ${renderCandleSvg(candleColor, isLit, false)}
            </div>
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-2.5">
          ${isLit
            ? `
              <span class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
                <i class="fa-solid fa-circle-check"></i>
                <span>Đã thắp sáng · Đang chờ đếm ngược thổi nến</span>
              </span>
              <button
                type="button"
                data-action="birthday-open-candle-wave"
                class="bht-btn bht-btn-secondary bht-btn-sm border-amber-500/40 text-amber-700 dark:text-amber-300"
                title="Biến màn hình điện thoại thành ngọn nến lớn toàn màn hình để giơ cao cùng hội trường"
              >
                <i class="fa-solid fa-fire-flame-curved text-orange-500"></i>
                <span>Giơ Nến Hội Trường</span>
              </button>
            `
            : `
              <button
                type="button"
                id="bday-light-action-btn"
                data-action="${myWish ? 'light-birthday-candle' : 'birthday-quick-plant-wish'}"
                ${myWish ? 'data-hold-light="1"' : ''}
                class="bday-hold-btn bht-btn bht-btn-primary px-6 py-3 text-sm font-bold shadow-sm select-none touch-none min-w-[240px] justify-center"
              >
                <span id="bday-light-btn-fill" class="bday-hold-btn-fill" aria-hidden="true"></span>
                <span class="bday-hold-btn-label">
                  <i class="fa-solid fa-fire-flame-curved"></i>
                  <span id="bday-light-btn-text">${myWish ? 'Giữ Để Châm Lửa Thắp Nến' : 'Cắm Nến & Thắp Sáng Ngay'}</span>
                </span>
              </button>
            `
          }
        </div>
      </div>
    `;
  }

  // 3. Chặng blow_countdown: Đếm ngược 25s, Điều ước bí mật (local + gợi ý nhanh) & nhấn giữ thổi nến
  if (roomStatus === 'blow_countdown') {
    const candleColor = (myWish && myWish.candle_color) ? myWish.candle_color : selectedColor;
    const isLit = !hasBlown;
    const safeProgress = Math.max(0, Math.min(100, Math.round(blowProgress)));
    const secretWish = String(state.secretWish || '');
    const presetWishes = [
      'Năm mới đạt GPA 3.6+ và bứt phá kỹ năng IT!',
      'Chúc CLB VNUF2-ITC ngày càng lớn mạnh & gắn kết!',
      'Chúc bản thân thật nhiều sức khỏe và niềm vui!'
    ];

    return `
      <div class="bht-card p-4 sm:p-7 bg-surface border border-sky-500/40 text-center space-y-3.5 sm:space-y-4">
        <div class="space-y-1">
          <span class="bht-badge bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
            <i class="fa-solid fa-wind mr-1"></i> Đếm Ngược Thổi Nến Đồng Bộ (25s)
          </span>
          <div id="bday-countdown-display" class="bht-heading-serif text-4xl sm:text-5xl font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight py-0.5">
            ${countdownSec > 0 ? escapeHTML(String(countdownSec)) : 'THỔI NẾN!'}
          </div>
          <p class="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
            ${hasBlown
              ? 'Bạn đã góp hơi thổi tắt ngọn nến cùng CLB! Chờ khoảnh khắc bùng nổ pháo hoa!'
              : 'Giữ một điều ước nhỏ (hoặc chọn nhanh gợi ý), rồi nhấn giữ nút Thổi Nến bên dưới.'}
          </p>
        </div>

        <div class="flex justify-center">
          <div id="bday-personal-candle-stage" class="bday-candle-stage-glow w-20 h-28 sm:w-24 sm:h-36 flex items-center justify-center">
            ${renderCandleSvg(candleColor, isLit, hasBlown)}
          </div>
        </div>

        <div class="max-w-sm mx-auto text-left space-y-2">
          <label for="bday-secret-wish-input" class="block text-xs sm:text-[11px] font-semibold text-ink-muted">
            <i class="fa-solid fa-lock text-amber-500 mr-1"></i>Điều ước bí mật (lưu riêng trên Thiệp của bạn)
          </label>
          <input
            type="text"
            id="bday-secret-wish-input"
            maxlength="90"
            value="${escapeHTML(secretWish)}"
            placeholder="Gõ điều ước năm mới (tuỳ chọn)..."
            class="bht-input bday-mobile-input text-sm sm:text-xs h-11 sm:h-9"
          >
          <div class="bday-mobile-preset-row sm:flex sm:flex-wrap gap-1.5">
            ${presetWishes.map((pw) => `
              <button
                type="button"
                data-action="select-secret-wish-preset"
                data-wish="${escapeHTML(pw)}"
                class="bday-mobile-preset-chip px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-xs sm:text-[10px] font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/25 cursor-pointer transition-colors"
              >
                + ${escapeHTML(pw.slice(0, 28))}...
              </button>
            `).join('')}
          </div>
        </div>

        <div class="max-w-sm mx-auto space-y-2.5 pt-1">
          <button
            type="button"
            id="bday-blow-btn"
            data-action="birthday-blow-candle"
            ${hasBlown ? 'disabled' : ''}
            class="bday-hold-btn bday-mobile-blow-btn bht-btn ${hasBlown ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 cursor-default' : 'bht-btn-primary'} w-full justify-center py-4 sm:py-3.5 text-base sm:text-sm font-bold select-none touch-none"
          >
            ${hasBlown ? '' : `<span id="bday-blow-btn-fill" class="bday-hold-btn-fill is-blow" style="width: ${safeProgress}%;" aria-hidden="true"></span>`}
            <span class="bday-hold-btn-label">
              <i class="fa-solid ${hasBlown ? 'fa-circle-check text-emerald-500' : 'fa-wind'}"></i>
              <span id="bday-blow-btn-text">${hasBlown ? 'Đã Góp Lực Thổi Nến (100%)' : 'Nhấn & Giữ Để Thổi Nến'}</span>
            </span>
          </button>

          ${!myWish ? `
            <button
              type="button"
              data-action="birthday-quick-plant-wish"
              class="w-full py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
            >
              <i class="fa-solid fa-cake-candles mr-1"></i>Lỡ chưa cắm nến? Bấm để cắm nến nhanh lên bánh
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  // 4. Chặng celebration: Pháo hoa + Mở khóa Quà Độc Quyền Phòng Live + Thiệp Kỷ Niệm PNG + Xem lời chúc
  const isX2 = litCount >= X2_CANDLE_THRESHOLD;
  const rewardCoins = isX2 ? 500 : 250;
  const myCandleRank = myWish
    ? Math.max(1, visibleWishes.findIndex((w) => String(w && w.mssv || '').toUpperCase() === String(myMssv || '').toUpperCase()) + 1)
    : null;
  const secretWish = String(state.secretWish || '').trim();
  const keepsakeHtml = `
    <div class="bday-keepsake-card rounded-2xl p-5 sm:p-6 text-[#F3F1EC] relative overflow-hidden">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="space-y-2 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-400/35">
              <i class="fa-solid fa-sparkles mr-1"></i>Thiệp Kỷ Niệm Độc Bản · 25/12
            </span>
            ${myCandleRank ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">Ngọn nến #${myCandleRank} / ${Math.max(1, visibleWishes.length)}</span>` : ''}
          </div>
          <h4 class="bht-heading-serif text-base sm:text-lg font-bold text-white">
            ${escapeHTML((myWish && myWish.full_name) || state.myFullName || 'Thành Viên CLB Tin Học VNUF2')}
            ${!isGuest && myMssv ? `<span class="font-mono text-xs text-amber-300/80 font-normal ml-1.5">${escapeHTML(myMssv)}</span>` : ''}
            ${isGuest && state.guestTitle ? `<span class="font-mono text-xs text-amber-300/85 font-normal ml-1.5">${escapeHTML(state.guestTitle)}</span>` : ''}
          </h4>
          ${myWish && myWish.wish_text ? `<p class="text-xs text-white/85 italic leading-relaxed">"${escapeHTML(myWish.wish_text)}"</p>` : ''}
          ${secretWish ? `<p class="text-[11px] text-amber-200/90"><i class="fa-solid fa-lock mr-1 text-amber-400"></i>Điều ước riêng: ${escapeHTML(secretWish)}</p>` : ''}
        </div>
        <div class="shrink-0 grid grid-cols-2 sm:flex sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            data-action="birthday-open-candle-wave"
            class="px-3.5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/35 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            title="Bật ngọn nến toàn màn hình để giơ cao khi hát Happy Birthday"
          >
            <i class="fa-solid fa-fire-flame-curved text-amber-400"></i>
            <span>Giơ Nến</span>
          </button>
          <button
            type="button"
            data-action="birthday-download-keepsake"
            class="bht-btn bht-btn-primary bht-btn-md w-full sm:w-auto justify-center"
          >
            <i class="fa-solid fa-download text-xs"></i>
            <span>Lưu Thiệp (.PNG)</span>
          </button>
        </div>
      </div>
    </div>
  `;

  return `
    <div class="space-y-4">
      ${keepsakeHtml}

      ${isGuest ? `
        <div class="bht-card p-5 bg-surface border border-amber-500/35 flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
            <i class="fa-solid fa-heart text-lg"></i>
          </div>
          <div class="min-w-0">
            <h4 class="bht-heading-serif text-base font-bold text-ink">Trân trọng cảm ơn sự hiện diện của Quý Thầy Cô &amp; Khách mời</h4>
            <p class="text-xs text-ink-muted mt-0.5">Hãy bấm <strong>Tải Thiệp Thư Tay (.PNG)</strong> ở trên để lưu giữ kỷ niệm Đêm Ánh Sáng 25/12 cùng CLB Tin Học VNUF2.</p>
          </div>
        </div>
      ` : `
        <div class="bht-card p-5 sm:p-6 bg-surface border border-emerald-500/40 relative overflow-hidden space-y-4">
          ${renderFireworksLayerHtml()}
          <div class="relative z-10 flex flex-col sm:flex-row items-center gap-4">
            <div class="w-16 h-16 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center text-3xl shrink-0 border border-amber-500/30">
              <i class="fa-solid fa-gift"></i>
            </div>
            <div class="flex-1 text-center sm:text-left space-y-1">
              <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span class="bht-badge bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                  <i class="fa-solid fa-wand-magic-sparkles mr-1"></i> Quà Độc Quyền Phòng Live
                </span>
                ${isX2
                  ? '<span class="bht-badge bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold"><i class="fa-solid fa-award mr-1"></i>X2 Đạt Mốc 20+ Nến</span>'
                  : ''}
              </div>
              <h3 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink">
                Gói Quà Sinh Nhật Live 25/12 (+${rewardCoins} Xu)
              </h3>
              <p class="text-xs text-ink-muted">
                ${claimedReward
                  ? `Bạn đã nhận thành công +${Number(claimedReward.coins_awarded || rewardCoins)} Xu vào Ví Thành Viên! Mã nhận quà: ${escapeHTML(claimedReward.claim_code || 'BDAY-LIVE')}.`
                  : `Tổng cộng ${litCount} ngọn nến đã được thắp sáng. Bấm nhận ngay để cộng trực tiếp +${rewardCoins} Xu vào Ví Thành Viên!`}
              </p>
              ${claimedReward ? `
                <div class="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  <i class="fa-solid fa-coins text-amber-500"></i>
                  <span>+${Number(claimedReward.coins_awarded || rewardCoins)} Xu đã cộng vào ví${claimedReward.new_balance !== undefined && claimedReward.new_balance !== null ? ` · Số dư mới: ${Number(claimedReward.new_balance)} Xu` : ''}</span>
                </div>
              ` : ''}
            </div>
            <div class="shrink-0">
              ${claimedReward
                ? `
                  <div class="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                    <i class="fa-solid fa-circle-check text-sm"></i>
                    <span>Đã nhận +${Number(claimedReward.coins_awarded || rewardCoins)} Xu</span>
                  </div>
                `
                : `
                  <button
                    type="button"
                    id="btn-claim-birthday-live-reward"
                    data-action="claim-birthday-live-reward"
                    class="bht-btn bht-btn-primary px-5 py-2.5 text-sm font-bold shadow-sm"
                  >
                    <i class="fa-solid fa-gift"></i>
                    <span>Nhận Quà +${rewardCoins} Xu</span>
                  </button>
                `
              }
            </div>
          </div>
        </div>
      `}

      <div class="bht-card p-4 sm:p-5 bg-surface border border-hairline">
        ${renderMemberWishWallHtml({ visibleWishes, openedMssvs, myMssv })}
      </div>
    </div>
  `;
}

/**
 * Render toàn bộ khung Modal Phòng Live phía Member (#modal-birthday-2512-live)
 */
export function renderMemberLiveShellHtml(state) {
  const {
    roomStatus = 'closed',
    visibleWishes = [],
    litCount = 0,
    soundEnabled = true,
    openedWishDetail = null,
    connectionStatus = 'connected'
  } = state;

  const connBadgeMeta = connectionStatus === 'reconnecting'
    ? { cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35', dot: 'bg-amber-400 animate-pulse', label: 'Đang nối lại...' }
    : connectionStatus === 'polling'
      ? { cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35', dot: 'bg-sky-400 animate-pulse', label: 'Dự phòng' }
      : { cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', dot: 'bg-emerald-400', label: 'LIVE' };

  const meta = PHASE_META[roomStatus] || PHASE_META.closed;
  const activeStepIdx = PHASE_STEPS.indexOf(roomStatus);

  const stepperHtml = PHASE_STEPS.map((stepId, idx) => {
    const stepMeta = PHASE_META[stepId];
    const isCurrent = stepId === roomStatus;
    const isDone = activeStepIdx > idx;
    return `
      <div class="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium shrink-0 ${isCurrent ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold border border-amber-500/30' : isDone ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink-faint'}">
        <i class="${isDone ? 'fa-solid fa-circle-check' : stepMeta.icon} text-[10px]"></i>
        <span>${escapeHTML(stepMeta.shortLabel)}</span>
      </div>
    `;
  }).join('<i class="fa-solid fa-chevron-right text-[9px] text-ink-faint shrink-0"></i>');

  return `
    <!-- TOP STICKY HEADER -->
    <header class="sticky top-0 z-30 bg-surface border-b border-hairline px-3 sm:px-6 py-2.5 flex flex-col gap-2 shadow-sm w-full">
      <div class="flex items-center justify-between gap-2 min-w-0">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-action="close-birthday-live"
            class="bht-btn bht-btn-ghost bht-btn-xs sm:bht-btn-sm text-ink-muted hover:text-ink flex items-center gap-1.5 px-2 sm:px-3 shrink-0"
            title="Rời phòng nghi thức"
          >
            <i class="fa-solid fa-arrow-left text-xs"></i>
            <span class="hidden sm:inline">Thoát phòng</span>
          </button>

          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeClass} shrink-0">
            ${roomStatus !== 'closed' ? '<span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>' : ''}
            <i class="${meta.icon} text-[10px]"></i>
            <span>${escapeHTML(meta.shortLabel)}</span>
          </span>

          <span id="bday-live-conn-badge" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${connBadgeMeta.cls} shrink-0" title="Trạng thái kết nối trực tiếp">
            <span class="w-1.5 h-1.5 rounded-full ${connBadgeMeta.dot}"></span>
            <span>${connBadgeMeta.label}</span>
          </span>
        </div>

        <div class="hidden md:flex items-center gap-2 truncate">
          <i class="fa-solid fa-cake-candles text-amber-500 text-sm"></i>
          <h2 class="bht-heading-serif text-sm font-bold text-ink truncate">Phòng Nghi Thức Sinh Nhật CLB · 25/12</h2>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-action="birthday-toggle-sound"
            class="bht-btn bht-btn-ghost bht-btn-xs sm:bht-btn-sm text-ink-muted hover:text-ink"
            title="${soundEnabled ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'}"
          >
            <i class="fa-solid ${soundEnabled ? 'fa-volume-high text-amber-500' : 'fa-volume-xmark'} text-xs"></i>
          </button>
          <button
            type="button"
            data-action="close-birthday-live"
            class="bht-btn bht-btn-ghost bht-btn-icon text-ink-muted hover:text-ink"
            title="Đóng"
          >
            <i class="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>
      </div>

      <!-- Stepper 4 chặng -->
      <div class="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
        ${stepperHtml}
      </div>
    </header>

    <!-- MAIN CONTENT -->
    <main class="grow w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">
      <div id="bday-live-cake-slot">
        ${renderMemberCakePanelHtml({
          visibleWishes,
          litCount,
          roomStatus,
          windTilt: state.windTilt || 0,
          revealImageUrl: state.revealImageUrl || '',
          cakeViewMode: state.cakeViewMode || '2d'
        })}
      </div>

      <div id="bday-live-stage-slot">
        ${renderMemberPhaseStageHtml(state)}
      </div>
    </main>

    <!-- SPOTLIGHT POP-UP NỔI (CHỈ BƯỚC 1, KHÔNG CHẶN VIỆC SOẠN THƯ) -->
    <div id="bday-spotlight-pop-slot" class="pointer-events-none">
      ${renderMemberSpotlightPopHtml(state.spotlightWish, roomStatus, state.spotlightPopDismissed, state.spotlightPopMinimized)}
    </div>

    <!-- KHE THÔNG BÁO CHÍNH PHÒNG LIVE (1 THÔNG BÁO DUY NHẤT) -->
    <div id="bday-live-notice-slot" class="bday-live-notice-wrap" aria-live="polite"></div>

    <!-- ENVELOPE DETAIL OVERLAY -->
    <div id="bday-envelope-detail-slot">
      ${openedWishDetail ? renderBirthdayEnvelopeDetailHtml(openedWishDetail) : ''}
    </div>

    <!-- CHẾ ĐỘ GIƠ NẾN HỘI TRƯỜNG TOÀN MÀN HÌNH (FULL-SCREEN CANDLE WAVE) -->
    <div id="bday-candle-wave-slot">
      ${renderMemberCandleWaveOverlayHtml(state)}
    </div>
  `;
}

/**
 * Render overlay toàn màn hình "Giơ Nến Hội Trường" cho điện thoại Member
 */
export function renderMemberCandleWaveOverlayHtml(state) {
  if (!state || !state.candleWaveOpen) return '';
  const colorId = (state.myWish && state.myWish.candle_color) ? state.myWish.candle_color : (state.selectedColor || 'amber');
  const cMeta = getCandleColorMeta(colorId);
  const memberName = (state.myWish && state.myWish.full_name) || state.myFullName || 'Thành viên CLB';

  return `
    <div
      id="bday-candle-wave-overlay"
      class="bday-candle-wave-screen fixed inset-0 z-[95] flex flex-col items-center justify-between p-6 select-none"
      style="--wave-wax:${escapeHTML(cMeta.wax)};--wave-glow:${escapeHTML(cMeta.glow)};"
      role="dialog"
      aria-label="Chế độ Giơ Nến Hội Trường"
    >
      <div class="bday-candle-wave-halo" aria-hidden="true"></div>

      <div class="relative z-10 w-full flex items-center justify-between">
        <span class="px-3 py-1 rounded-full bg-black/35 border border-white/15 text-[11px] font-mono text-amber-200/90">
          VNUF2-ITC · 25/12
        </span>
        <button
          type="button"
          data-action="birthday-close-candle-wave"
          class="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 border border-white/20 text-white flex items-center justify-center cursor-pointer"
          title="Thoát chế độ Giơ Nến"
        >
          <i class="fa-solid fa-xmark text-base"></i>
        </button>
      </div>

      <div class="relative z-10 flex flex-col items-center justify-center flex-1 w-full">
        <div class="w-44 h-64 sm:w-52 sm:h-72 flex items-center justify-center scale-110">
          ${renderCandleSvg(colorId, true, false)}
        </div>
      </div>

      <div class="relative z-10 text-center space-y-1 pb-2">
        <p class="bht-heading-serif text-lg sm:text-xl font-bold text-amber-100 drop-shadow">
          ${escapeHTML(memberName)}
        </p>
        <p class="text-[11px] text-white/65">
          Giơ cao điện thoại hòa cùng ánh sáng hội trường · Chạm X để thoát
        </p>
      </div>
    </div>
  `;
}

/**
 * Render Pop-up Thư Tay Spotlight trên máy Member (chỉ hiện ở Bước 1 open_wishes, không chặn soạn thư)
 */
export function renderMemberSpotlightPopHtml(spotlightWish, roomStatus, isDismissed = false, isMinimized = false) {
  if (!spotlightWish || isDismissed || roomStatus === 'closed' || roomStatus === 'blow_countdown') return '';
  const cMeta = getCandleColorMeta(spotlightWish.candle_color);
  if (isMinimized) {
    return `
      <div class="bday-member-spotlight-pop bday-member-spotlight-pop-mini pointer-events-auto" role="status" aria-label="Thư đang trình chiếu trên Màn Chiếu">
        <span class="bday-mini-pill-dot animate-pulse" aria-hidden="true"></span>
        <button
          type="button"
          data-action="toggle-birthday-spotlight-minimize"
          class="bday-mini-pill-text"
          title="Nhấn để mở rộng thư đang trình chiếu"
        >
          ${escapeHTML(spotlightWish.full_name || 'Đang chiếu thư')}
        </button>
        <button
          type="button"
          id="bday-send-applause-btn"
          data-action="birthday-send-applause"
          class="bday-mini-pill-btn"
          title="Gửi cổ vũ"
        >
          <i class="fa-solid fa-hands-clapping"></i>
        </button>
        <button
          type="button"
          data-action="toggle-birthday-spotlight-minimize"
          class="bday-mini-pill-btn is-expand"
          title="Mở rộng thông báo"
        >
          <i class="fa-solid fa-chevron-down"></i>
        </button>
      </div>
    `;
  }
  return `
    <aside class="bday-member-spotlight-pop bday-handwritten-paper rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xl" role="status" aria-label="Thư đang trình chiếu trên Màn Chiếu">
      <span class="bday-washi-tape" style="width:58px;height:15px;top:-7px;" aria-hidden="true"></span>
      <div class="flex items-center justify-between gap-2 pt-0.5">
        <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 text-[#881337] border border-rose-500/25 text-[10px] font-bold uppercase tracking-wider">
          <span class="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse"></span>
          <span>Đang chiếu trên Màn Chiếu</span>
        </span>
        <button
          type="button"
          data-action="dismiss-birthday-spotlight-pop"
          class="w-6 h-6 rounded-full bg-amber-900/10 hover:bg-amber-900/20 text-amber-950/70 flex items-center justify-center cursor-pointer shrink-0"
          title="Thu nhỏ thông báo vào góc phải"
        >
          <i class="fa-solid fa-xmark text-xs"></i>
        </button>
      </div>

      <p class="bday-font-hand text-lg sm:text-xl text-[#2B2118] leading-[26px] line-clamp-3">
        “${escapeHTML(spotlightWish.wish_text || '')}”
      </p>

      <div class="flex items-center justify-between gap-2 pt-1 border-t border-amber-900/15">
        <span class="inline-flex items-center gap-1.5 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${escapeHTML(cMeta.wax)};"></span>
          <span class="bday-font-signature text-xl font-bold text-[#881337] truncate">
            ${escapeHTML(spotlightWish.full_name || 'Thành viên CLB')}
          </span>
        </span>
        <button
          type="button"
          id="bday-send-applause-btn"
          data-action="birthday-send-applause"
          class="bday-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md"
        >
          <i class="fa-solid fa-hands-clapping text-[11px]"></i>
          <span>Cổ vũ</span>
        </button>
      </div>
    </aside>
  `;
}

// ====================================================================
// ADMIN PROJECTOR TEMPLATES (#modal-birthday-projector)
// ====================================================================

/**
 * Render khu vực Bánh Kem trên Màn Chiếu Admin
 */
/**
 * Render Spotlight Đọc Thư Tay 3D gọn 1 bên sân khấu (tách riêng khỏi cake-slot để không bị chặn hoặc nháy khi re-render bánh)
 */
export function renderProjectorSpotlightHtml({
  spotlightWish = null,
  roomStatus = 'open_wishes',
  applauseCount = 0
} = {}) {
  if (!spotlightWish || roomStatus === 'blow_countdown') return '';
  const cMeta = getCandleColorMeta(spotlightWish.candle_color);
  return `
      <div class="bday-spotlight-side-panel pointer-events-none absolute inset-0 z-40 flex items-center justify-end p-4 sm:p-6 overflow-hidden">
        <div class="bday-spotlight-card pointer-events-auto relative z-10 w-full max-w-md sm:max-w-lg rounded-2xl p-6 sm:p-8 space-y-5 text-left">
          <span class="bday-washi-tape" aria-hidden="true"></span>
          <div id="projector-applause-layer" class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true"></div>
          <button
            type="button"
            data-action="projector-close-spotlight"
            class="absolute top-3 right-3 z-20 w-7 h-7 rounded-full bg-amber-900/10 hover:bg-amber-900/20 text-amber-950/75 flex items-center justify-center cursor-pointer transition-colors"
            title="Đóng thư (ESC)"
          >
            <i class="fa-solid fa-xmark text-xs"></i>
          </button>
          <div class="relative z-10 flex items-center justify-between gap-2 text-xs pr-7">
            <span class="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-900/10 text-amber-950 border border-amber-900/20 font-bold uppercase tracking-wider text-[10px]">
              <span class="bday-wax-seal" style="width:18px;height:18px;font-size:8px;" aria-hidden="true">
                <i class="fa-solid fa-stamp"></i>
              </span>
              <span>Thư Tay VNUF2-ITC · 25/12</span>
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-900/10 border border-amber-900/20 text-amber-950 font-mono text-[11px]">
              <i class="fa-solid fa-hands-clapping text-amber-700"></i>
              <strong id="projector-applause-count">${Number(applauseCount) || 0}</strong> cổ vũ
            </span>
          </div>

          <div class="bday-letter-quote-reveal relative z-10 pt-1 pb-1">
            <blockquote id="projector-spotlight-text" class="bday-font-hand text-2xl sm:text-3xl text-[#29211A] leading-[1.48] break-words min-h-[100px]">
              “${escapeHTML(spotlightWish.wish_text || '')}”
            </blockquote>
            <div class="mt-5 flex items-center justify-end">
              <span class="bday-sender-ribbon px-4 py-1.5">
                <span class="w-3 h-3 rounded-full ring-2 ring-amber-900/20 shrink-0" style="background-color:${escapeHTML(cMeta.wax)};"></span>
                <span class="text-[11px] font-bold uppercase tracking-wider text-amber-900/75">Gửi từ</span>
                <span class="bday-font-signature text-2xl sm:text-3xl font-bold text-[#881337]">
                  ${escapeHTML(spotlightWish.full_name || 'Thành viên CLB')}
                </span>
                ${spotlightWish.guest_title ? `<span class="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-900/10 text-amber-950">${escapeHTML(spotlightWish.guest_title)}</span>` : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
    `;
}

export function renderProjectorCakeAreaHtml({
  visibleWishes = [],
  litCount = 0,
  roomStatus = 'open_wishes',
  countdownSec = 0,
  blownCount = 0,
  blowTarget = 10,
  windTilt = 0,
  spotlightWish = null,
  applauseCount = 0,
  reelScene = -1,
  revealImageUrl = '',
  dryRunActive = false,
  use3dStage = true,
  cameraPreset = 'full'
}) {
  const extinguished = roomStatus === 'celebration';
  const safeTarget = Math.max(1, Number(blowTarget) || 10);
  const blowPct = Math.min(100, Math.round((Math.max(0, Number(blownCount) || 0) / safeTarget) * 100));
  const cakeSvg = use3dStage
    ? ''
    : renderBirthdayCakeSvg(visibleWishes, {
        maxCandles: 36,
        extinguished,
        compact: false,
        roomStatus,
        goal: X2_CANDLE_THRESHOLD,
        windTilt,
        revealImageUrl
      });

  const camPresets = [
    { id: 'full', label: 'Toàn cảnh', icon: 'fa-solid fa-expand' },
    { id: 'text', label: 'Chữ Hạt 3D', icon: 'fa-solid fa-sparkles' },
    { id: 'cake', label: 'Cận Bánh', icon: 'fa-solid fa-cake-candles' }
  ];
  const camHudHtml = use3dStage
    ? `
      <div class="bday-projector-cam-hud pointer-events-auto inline-flex items-center gap-1 p-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/15 shadow-lg">
        ${camPresets.map((p) => {
          const active = cameraPreset === p.id;
          return `
            <button
              type="button"
              data-action="projector-set-cam"
              data-preset="${p.id}"
              class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition flex items-center gap-1.5 cursor-pointer ${active
                ? 'bg-amber-500 text-[#0E1110] shadow-sm'
                : 'text-white/75 hover:text-white hover:bg-white/10'}"
            >
              <i class="${p.icon} text-[10px]"></i>
              <span>${p.label}</span>
            </button>
          `;
        }).join('')}
      </div>
    `
    : '';

  return `
    <div class="relative w-full h-full flex flex-col justify-between p-4 sm:p-5 rounded-2xl border border-amber-500/20 overflow-hidden ${use3dStage ? 'bg-transparent pointer-events-none' : 'bg-[#161B19]'} ${roomStatus === 'lighting' && !use3dStage ? 'bday-projector-lighting-stage' : ''}">
      ${extinguished && !use3dStage ? renderFireworksLayerHtml() : ''}

      <!-- HUD Đếm Ngược & Lực Thổi Cộng Đồng (Tách khỏi tâm bánh — TUYỆT ĐỐI KHÔNG CHE BÁNH SINH NHẬT) -->
      <div id="projector-countdown-overlay" class="${roomStatus === 'blow_countdown' ? 'flex' : 'hidden'} pointer-events-none absolute inset-0 z-30 flex-col justify-between p-4 sm:p-5">
        <div class="self-center mt-1 px-4 py-2 rounded-xl bg-black/75 border border-amber-400/35 backdrop-blur-sm text-center shadow-lg">
          <div class="flex items-center justify-center gap-3">
            <span class="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
              <i class="fa-solid fa-wind mr-1.5"></i>Đếm ngược thổi nến
            </span>
            <span id="projector-countdown-number" class="bday-countdown-number-pop font-mono font-black text-3xl sm:text-4xl text-amber-400 leading-none">
              ${countdownSec > 0 ? escapeHTML(String(countdownSec)) : 'THỔI!'}
            </span>
          </div>
          <p class="text-[11px] text-white/75 mt-0.5">Nhấn &amp; giữ nút Thổi Nến trên điện thoại</p>
        </div>

        <div class="self-start w-64 sm:w-72 max-w-full px-3.5 py-2.5 rounded-xl bg-black/75 border border-white/15 backdrop-blur-sm space-y-1.5 shadow-lg">
          <div class="flex items-center justify-between text-[11px] font-mono">
            <span class="text-white/85 font-semibold"><i class="fa-solid fa-wind text-amber-400 mr-1.5"></i>Lực thổi</span>
            <span id="projector-blow-power-text" class="text-amber-300 font-bold">${Number(blownCount) || 0} / ${safeTarget} người (${blowPct}%)</span>
          </div>
          <div class="w-full h-2 rounded-full bg-white/15 overflow-hidden">
            <div id="projector-blow-power-bar" class="h-full rounded-full bg-amber-400 transition-all duration-200" style="width:${blowPct}%;"></div>
          </div>
        </div>
      </div>

      ${use3dStage
        ? `
          <div class="relative z-10 flex items-center justify-between gap-2">
            <div class="px-3 py-1.5 rounded-xl bg-black/50 backdrop-blur-sm border border-white/10">
              <div class="text-[10px] font-bold uppercase tracking-widest text-amber-400/90">
                <i class="fa-solid fa-cake-candles mr-1"></i>3D Stage${dryRunActive ? ' · DIỄN TẬP' : ''}
              </div>
              <h3 class="bht-heading-serif text-sm sm:text-base font-bold text-[#F3F1EC] leading-tight">
                ${escapeHTML((PHASE_META[roomStatus] || PHASE_META.closed).label)}
              </h3>
            </div>
            <div class="flex items-center gap-1.5 font-mono text-xs">
              <div class="px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-sm border border-white/15 text-[#F3F1EC]" title="Số thành viên đã tham gia cắm nến">
                <i class="fa-solid fa-users text-amber-400 mr-1"></i>
                <strong id="projector-planted-count">${visibleWishes.length}</strong>
                <span class="text-white/60 ml-0.5 text-[10px]">tham gia</span>
              </div>
              <div class="px-2.5 py-1 rounded-lg bg-amber-500/20 backdrop-blur-sm border border-amber-500/40 text-amber-200" title="Số ngọn nến đã thắp sáng">
                <i class="fa-solid fa-fire-flame-curved text-orange-400 mr-1"></i>
                <strong id="projector-lit-count">${litCount}</strong><span class="text-amber-200/70 text-[10px]">/${visibleWishes.length}</span>
              </div>
            </div>
          </div>

          <div class="relative z-10 flex-1 flex flex-col justify-start pt-2 min-h-[220px]">
            <div>${camHudHtml}</div>
          </div>
        `
        : `
          <div class="relative z-10 flex flex-wrap items-start justify-between gap-2.5">
            <div>
              <span class="text-[11px] font-bold uppercase tracking-widest text-amber-400/90">
                <i class="fa-solid fa-cake-candles mr-1.5"></i>Bánh Sinh Nhật Tập Thể${dryRunActive ? ' · CHẾ ĐỘ DIỄN TẬP' : ''}
              </span>
              <h3 class="bht-heading-serif text-lg sm:text-2xl font-bold text-[#F3F1EC] mt-0.5">
                ${escapeHTML((PHASE_META[roomStatus] || PHASE_META.closed).label)}
              </h3>
            </div>
            <div class="flex flex-wrap items-center gap-2 font-mono text-xs sm:text-sm">
              <div class="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[#F3F1EC]">
                <i class="fa-solid fa-users text-amber-400 mr-1.5"></i>
                <strong id="projector-planted-count">${visibleWishes.length}</strong> tham gia
              </div>
              <div class="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200">
                <i class="fa-solid fa-fire-flame-curved text-orange-400 mr-1.5"></i>
                <strong id="projector-lit-count">${litCount}</strong>/${visibleWishes.length} đã thắp
              </div>
            </div>
          </div>

          <div class="relative z-10 flex-1 flex items-center justify-center py-2 min-h-[260px]">
            <div class="w-full max-w-[640px] mx-auto">
              ${cakeSvg}
            </div>
          </div>
        `}
    </div>
  `;
}

/**
 * Render Tường Thiệp Xoay Vòng trên Màn Chiếu Admin (Click đọc Spotlight + Tự động đọc + Ẩn nhanh)
 */
export function renderProjectorWishWallHtml({ visibleWishes = [], pageIndex = 0, pageSize = 4, autoRead = false, spotlightMssv = '' }) {
  if (!visibleWishes.length) {
    return `
      <div class="h-full flex flex-col items-center justify-center text-center p-6 text-white/60 space-y-2">
        <i class="fa-solid fa-envelope-open-text text-2xl text-amber-400/70"></i>
        <p class="text-sm font-medium text-white/80">Đang chờ những lời chúc đầu tiên...</p>
        <p class="text-xs text-white/50">Thành viên quét mã QR bên trên để gửi lời chúc và cắm nến.</p>
      </div>
    `;
  }

  const totalPages = Math.max(1, Math.ceil(visibleWishes.length / pageSize));
  const safePage = ((pageIndex % totalPages) + totalPages) % totalPages;
  const start = safePage * pageSize;
  const slice = visibleWishes.slice(start, start + pageSize);

  const cardsHtml = slice.map((w) => {
    const colorMeta = getCandleColorMeta(w.candle_color);
    const isSpot = spotlightMssv && String(w.mssv || '').toUpperCase() === String(spotlightMssv).toUpperCase();
    return `
      <div class="p-3 rounded-xl ${isSpot ? 'bg-amber-500/15 border-amber-400/60' : 'bg-white/[0.04] border-white/10 hover:border-amber-400/35'} border transition-colors flex items-start justify-between gap-2.5">
        <button
          type="button"
          data-action="projector-spotlight-wish"
          data-mssv="${escapeHTML(String(w.mssv || ''))}"
          class="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
          title="Bấm để mở đọc lá thư này giữa màn chiếu"
        >
          <div class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${escapeHTML(colorMeta.wax)};"></span>
            <span class="text-xs font-bold text-[#F3F1EC] truncate">${escapeHTML(w.full_name || 'Thành viên CLB')}</span>
            ${renderParticipantRoleBadge(w)}
            ${w.is_lit ? '<i class="fa-solid fa-fire-flame-curved text-[10px] text-orange-400 shrink-0" title="Đã thắp nến"></i>' : ''}
          </div>
          <p class="text-xs text-white/85 leading-relaxed break-words">"${escapeHTML(w.wish_text || '')}"</p>
        </button>
        <button
          type="button"
          data-action="projector-hide-wish"
          data-id="${escapeHTML(String(w.id ?? ''))}"
          class="p-1.5 rounded-lg text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
          title="Ẩn lời chúc này khỏi màn chiếu"
        >
          <i class="fa-solid fa-eye-slash text-xs"></i>
        </button>
      </div>
    `;
  }).join('');

  return `
    <div class="flex flex-col h-full gap-2.5">
      <div class="flex flex-wrap items-center justify-between gap-1.5 text-xs text-white/70">
        <span class="font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
          <i class="fa-solid fa-envelope-open-text"></i>
          <span>Tường Lời Chúc (${visibleWishes.length})</span>
        </span>
        <div class="flex items-center gap-1">
          <button
            type="button"
            data-action="projector-toggle-auto-read"
            class="px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer ${autoRead ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' : 'bg-white/5 text-white/65 border-white/10 hover:text-white'}"
            title="Tự động mở đọc từng thư mới mỗi 10 giây"
          >
            <i class="fa-solid fa-wand-sparkles mr-1"></i>${autoRead ? 'Tự đọc: Bật' : 'Tự đọc'}
          </button>
          <button
            type="button"
            data-action="projector-next-spotlight"
            class="px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/35 text-[10px] font-semibold cursor-pointer"
            title="Mở đọc lá thư tiếp theo (Phím Space)"
          >
            Đọc thư
          </button>
          <span class="font-mono text-[11px] text-white/50 ml-1">${safePage + 1}/${totalPages}</span>
          <button type="button" data-action="projector-wish-prev" class="w-6 h-6 rounded-md bg-white/5 hover:bg-white/15 text-white/80 flex items-center justify-center cursor-pointer" title="Trang trước">
            <i class="fa-solid fa-chevron-left text-[10px]"></i>
          </button>
          <button type="button" data-action="projector-wish-next" class="w-6 h-6 rounded-md bg-white/5 hover:bg-white/15 text-white/80 flex items-center justify-center cursor-pointer" title="Trang tiếp">
            <i class="fa-solid fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      </div>
      ${spotlightMssv ? `
        <div class="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span class="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
            <i class="fa-solid fa-envelope-open-text text-amber-400"></i>
            <span>Đang trình chiếu thư</span>
          </span>
          <div class="flex items-center gap-1.5">
            <button type="button" data-action="projector-prev-spotlight" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold cursor-pointer" title="Thư trước">
              <i class="fa-solid fa-backward-step mr-1"></i>Trước
            </button>
            <button type="button" data-action="projector-next-spotlight" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0E1110] text-[11px] font-bold cursor-pointer" title="Thư tiếp theo (Phím Space)">
              Tiếp<i class="fa-solid fa-forward-step ml-1"></i>
            </button>
            <button type="button" data-action="projector-close-spotlight" class="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/35 text-[11px] font-semibold cursor-pointer" title="Đóng thư (ESC)">
              <i class="fa-solid fa-xmark mr-1"></i>Đóng
            </button>
          </div>
        </div>
      ` : ''}
      <div class="space-y-2 flex-1 overflow-y-auto pr-1">
        ${cardsHtml}
      </div>
    </div>
  `;
}

/**
 * Render toàn bộ khung Màn Chiếu Admin (#modal-birthday-projector)
 * Hỗ trợ: Phóng to QR, Thu gọn cột thư xem trọn bánh kem, Diễn tập 25 SV, Xuất Kỷ Yếu PNG, Phím tắt MC
 */
export function renderProjectorShellHtml(state) {
  const {
    roomStatus = 'closed',
    visibleWishes = [],
    litCount = 0,
    joinUrl = '',
    pageIndex = 0,
    countdownSec = 0,
    soundEnabled = true,
    wallCollapsed = false,
    qrZoomOpen = false,
    dryRunActive = false,
    realtimeConnected = true,
    autoRead = false,
    spotlightWish = null,
    use3dStage = true,
    galleryPhotos = [],
    galleryModalOpen = false,
    isCustomGallery = false
  } = state;

  const qrSvg = renderQrCodeSvg(joinUrl || '#birthday-2512', 142);
  const qrZoomSvg = qrZoomOpen ? renderQrCodeSvg(joinUrl || '#birthday-2512', 300) : '';

  const mcControls = [
    { phase: 'open_wishes', label: '1. Mở Lời Chúc', icon: 'fa-solid fa-envelope-open-text' },
    { phase: 'lighting', label: '2. Thắp Nến', icon: 'fa-solid fa-fire-flame-curved' },
    { phase: 'blow_countdown', label: '3. Thổi Nến (25s)', icon: 'fa-solid fa-wind' },
    { phase: 'celebration', label: '4. Chúc Mừng & Quà', icon: 'fa-solid fa-wand-magic-sparkles' }
  ];

  const mcButtonsHtml = mcControls.map((ctrl) => {
    const isActive = roomStatus === ctrl.phase;
    return `
      <button
        type="button"
        data-action="projector-set-phase"
        data-phase="${ctrl.phase}"
        class="px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer border ${isActive
          ? 'bg-amber-500 text-[#0E1110] border-amber-400 shadow-sm'
          : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10 hover:text-white'}"
      >
        <i class="${ctrl.icon}"></i>
        <span>${escapeHTML(ctrl.label)}</span>
      </button>
    `;
  }).join('');

  const isFocusMode = roomStatus === 'lighting' || roomStatus === 'blow_countdown' || roomStatus === 'celebration';

  return `
    <div class="w-full h-full flex flex-col bg-[#0E1110] text-[#F3F1EC] overflow-hidden relative ${isFocusMode ? 'bday-projector-focus-mode' : ''}">
      <!-- TOP BAR -->
      <header class="bday-projector-topbar px-4 sm:px-6 py-2.5 border-b border-white/10 bg-[#141917] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center text-base shrink-0">
            <i class="fa-solid fa-display"></i>
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h2 class="bht-heading-serif text-sm sm:text-lg font-bold text-[#F3F1EC] truncate">
                Màn Chiếu Sinh Nhật CLB Tin Học VNUF2 · 25/12
              </h2>
              <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${dryRunActive ? 'bg-sky-500/20 text-sky-300 border-sky-400/40' : (realtimeConnected ? 'bg-rose-500/20 text-rose-300 border-rose-500/35' : 'bg-amber-500/20 text-amber-300 border-amber-400/40')} border shrink-0">
                <span class="w-1.5 h-1.5 rounded-full ${dryRunActive ? 'bg-sky-400' : (realtimeConnected ? 'bg-rose-400' : 'bg-amber-400')} animate-pulse"></span>
                <span>${dryRunActive ? 'DIỄN TẬP' : (realtimeConnected ? 'LIVE' : 'ĐANG NỐI LẠI')}</span>
              </span>
            </div>
            <p class="text-[11px] text-white/50 truncate hidden sm:block">Phím tắt MC: 1–4 Chuyển chặng · Space Đọc thư · B Thổi nến · M Âm thanh · R Thước phim</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-action="projector-toggle-3d"
            class="px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${use3dStage ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45' : 'bg-white/5 hover:bg-white/10 text-white/80 border-white/10'}"
            title="Chuyển đổi giữa Sân khấu 3D Premium và SVG 2D dự phòng"
          >
            <i class="fa-solid ${use3dStage ? 'fa-cube text-emerald-300' : 'fa-layer-group'}"></i>
            <span class="hidden sm:inline">${use3dStage ? '3D: Bật' : '2D SVG'}</span>
          </button>

          <button
            type="button"
            data-action="projector-toggle-qr-zoom"
            class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 text-xs text-amber-200 flex items-center gap-1.5 cursor-pointer"
            title="Phóng to mã QR toàn màn hình cho cuối hội trường quét"
          >
            <i class="fa-solid fa-qrcode"></i>
            <span class="hidden md:inline">Phóng to QR</span>
          </button>

          <button
            type="button"
            data-action="projector-toggle-wall"
            class="px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${wallCollapsed ? 'bg-amber-500/20 text-amber-200 border-amber-400/45' : 'bg-white/5 hover:bg-white/10 text-white/80 border-white/10'}"
            title="${wallCollapsed ? 'Mở lại cột QR & Tường lời chúc' : 'Thu gọn cột thư để xem trọn bánh kem & ánh nến'}"
          >
            <i class="fa-solid ${wallCollapsed ? 'fa-table-columns' : 'fa-expand'}"></i>
            <span class="hidden sm:inline">${wallCollapsed ? 'Hiện cột thư' : 'Thu gọn cột thư'}</span>
          </button>

          <button
            type="button"
            data-action="projector-toggle-dry-run"
            class="px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${dryRunActive ? 'bg-sky-500/25 text-sky-200 border-sky-400/50' : 'bg-white/5 hover:bg-white/10 text-white/80 border-white/10'}"
            title="Giả lập 25 thành viên chạy thử kịch bản trên máy MC (không ghi vào DB)"
          >
            <i class="fa-solid fa-flask"></i>
            <span class="hidden lg:inline">${dryRunActive ? 'Dừng diễn tập' : 'Diễn tập 25 SV'}</span>
          </button>

          <button
            type="button"
            data-action="projector-toggle-gallery"
            class="px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${galleryModalOpen ? 'bg-amber-500/25 text-amber-200 border-amber-400/50' : 'bg-white/5 hover:bg-amber-500/15 text-amber-200 border-white/10 hover:border-amber-400/35'}"
            title="Quản lý bộ ảnh kỷ niệm chiếu trong Thước phim & Poster (lưu cục bộ máy MC)"
          >
            <i class="fa-solid fa-images"></i>
            <span class="hidden lg:inline">Ảnh (${galleryPhotos.length || 4})</span>
          </button>

          <button
            type="button"
            data-action="projector-export-poster"
            class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-1.5 cursor-pointer"
            title="Xuất Poster Kỷ Yếu 25/12 (.PNG) kèm ảnh CLB để đăng Fanpage"
          >
            <i class="fa-solid fa-image"></i>
            <span class="hidden lg:inline">Kỷ yếu PNG</span>
          </button>

          <button
            type="button"
            data-action="projector-birthday-toggle-sound"
            class="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 flex items-center gap-1.5 cursor-pointer"
            title="${soundEnabled ? 'Tắt âm thanh (M)' : 'Bật âm thanh (M)'}"
          >
            <i class="fa-solid ${soundEnabled ? 'fa-volume-high text-amber-400' : 'fa-volume-xmark'}"></i>
          </button>
          <button
            type="button"
            data-action="close-birthday-projector"
            class="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-rose-500/25 border border-white/15 hover:border-rose-500/40 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            title="Đóng màn chiếu (ESC)"
          >
            <i class="fa-solid fa-xmark"></i>
            <span>Thoát</span>
          </button>
        </div>
      </header>

      <!-- MAIN 12-COL STAGE (Tự mở rộng full 12 cột khi thu gọn cột thư) -->
      <main class="flex-1 min-h-0 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-y-auto lg:overflow-hidden">
        <!-- Cake & Fireworks Stage (Tách lớp 3D Stage, Fireworks Canvas & Flying Envelopes khỏi cake-slot để không bị xóa khi re-render) -->
        <div id="projector-stage-column" class="${wallCollapsed ? 'lg:col-span-12' : 'lg:col-span-7'} relative min-h-[360px] lg:h-full transition-all rounded-2xl overflow-hidden bg-[#060B14]">
          <div id="projector-3d-stage-layer" class="${use3dStage ? 'block' : 'hidden'} absolute inset-0 z-0"></div>
          <div id="projector-bday-cake-slot" class="relative z-10 w-full h-full ${use3dStage ? 'pointer-events-none' : ''}">
            ${renderProjectorCakeAreaHtml(state)}
          </div>
          <div id="projector-spotlight-slot" class="pointer-events-none absolute inset-0 z-40">
            ${renderProjectorSpotlightHtml(state)}
          </div>
          <canvas id="projector-fireworks-canvas" class="bday-fireworks-canvas-layer" aria-hidden="true"></canvas>
          <div id="projector-flying-envelopes" class="bday-flying-stack pointer-events-none" aria-hidden="true"></div>
        </div>

        <!-- Right 5 cols: QR Join + Rotating Wish Wall (Ẩn gọn khi thu gọn cột thư) -->
        <div class="${wallCollapsed ? 'hidden' : 'lg:col-span-5 flex'} flex-col gap-4 min-h-0 lg:h-full">
          <!-- QR Join Card (Click để phóng to QR) -->
          <div class="p-4 rounded-2xl bg-[#161B19] border border-white/10 flex items-center gap-4 shrink-0">
            <button
              type="button"
              data-action="projector-toggle-qr-zoom"
              class="p-2 rounded-xl bg-white shrink-0 shadow-sm hover:scale-[1.03] transition-transform cursor-pointer"
              title="Bấm để phóng to mã QR"
            >
              ${qrSvg}
            </button>
            <div class="min-w-0 flex-1 space-y-2">
              <div class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                <i class="fa-solid fa-qrcode"></i>
                <span>Quét QR Vào Phòng Ngay</span>
              </div>
              <p class="text-xs text-white/75 leading-relaxed">
                Quét mã để gửi lời chúc, thắp nến giải mã bức tranh và nhận Quà Live 25/12.
              </p>
              <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  data-action="projector-toggle-qr-zoom"
                  class="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-white border border-white/15 text-[11px] font-semibold cursor-pointer shrink-0"
                >
                  <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i>Phóng to QR
                </button>
                <button
                  type="button"
                  data-action="projector-copy-birthday-link"
                  class="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-semibold cursor-pointer shrink-0"
                >
                  <i class="fa-regular fa-copy mr-1"></i>Copy Link
                </button>
              </div>
            </div>
          </div>

          <!-- Rotating Wish Wall -->
          <div id="projector-wish-wall-slot" class="flex-1 min-h-[220px] p-4 rounded-2xl bg-[#161B19] border border-white/10 overflow-hidden">
            ${renderProjectorWishWallHtml({
              visibleWishes,
              pageIndex,
              autoRead,
              spotlightMssv: spotlightWish ? spotlightWish.mssv : ''
            })}
          </div>
        </div>
      </main>

      <!-- QR ZOOM OVERLAY (Cho cuối hội trường quét rõ nét) -->
      ${qrZoomOpen ? `
        <div class="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4">
          <div class="absolute inset-0" data-action="projector-toggle-qr-zoom" aria-hidden="true"></div>
          <div class="bday-spotlight-card relative z-10 bg-white text-slate-900 rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-widest text-amber-700">
                <i class="fa-solid fa-qrcode mr-1.5"></i>Quét Mã Tham Gia 25/12
              </span>
              <button type="button" data-action="projector-toggle-qr-zoom" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer" title="Đóng">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div class="flex justify-center p-3 bg-white rounded-2xl border border-slate-200">
              ${qrZoomSvg}
            </div>
            <div class="space-y-1">
              <p class="text-sm font-bold text-slate-900">Phòng Nghi Thức Thắp &amp; Thổi Nến CLB VNUF2</p>
              <p class="text-xs font-mono text-slate-600 break-all">${escapeHTML(joinUrl || '#birthday-2512')}</p>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- GALLERY MANAGER OVERLAY (Lưu cục bộ IndexedDB trên máy MC, tự nén WebP/JPEG max 1280px) -->
      ${galleryModalOpen ? renderProjectorGalleryModalHtml(galleryPhotos, isCustomGallery) : ''}

      <!-- CINEMA SHORT FILM FULLSCREEN OVERLAY (100% toàn màn hình, không nút thừa) -->
      <div id="projector-cinema-reel-slot">
        ${renderProjectorCinemaReelShellHtml(state)}
      </div>

      <!-- BOTTOM MC CONTROL BAR -->
      <footer class="bday-projector-bottombar px-4 sm:px-6 py-2.5 border-t border-white/10 bg-[#141917] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div class="flex flex-wrap items-center gap-2" id="projector-mc-controls">
          ${mcButtonsHtml}
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${roomStatus === 'celebration' ? `
            <button
              type="button"
              data-action="projector-replay-reel"
              class="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border bg-emerald-500/20 text-emerald-200 border-emerald-400/40 hover:bg-emerald-500/30"
              title="Phát lại Thước phim Kỷ niệm 3 cảnh (Phím R)"
            >
              <i class="fa-solid fa-film"></i>
              <span>Thước phim</span>
            </button>
          ` : ''}
          <button
            type="button"
            data-action="reset-birthday-live-room"
            class="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border bg-white/5 text-amber-200 border-amber-400/30 hover:bg-amber-500/20"
            title="Xóa hết nến/lời chúc và đưa phòng về chặng 1 để test lại"
          >
            <i class="fa-solid fa-rotate-left"></i>
            <span>Reset Phòng</span>
          </button>
          <button
            type="button"
            data-action="projector-set-phase"
            data-phase="closed"
            class="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${roomStatus === 'closed'
              ? 'bg-rose-500/25 text-rose-200 border-rose-500/50'
              : 'bg-white/5 text-white/65 border-white/10 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/35'}"
          >
            <i class="fa-solid fa-lock"></i>
            <span>Đóng Phòng</span>
          </button>
        </div>
      </footer>
    </div>
  `;
}

/**
 * Render nội dung từng Hồi (0..3) bên trong Thước Phim Kỷ Niệm Toàn Màn Hình
 * - Hồi 0: Title Card với quỹ đạo ánh sáng rộng ôm ngoài chữ (không đè cắt chữ)
 * - Hồi 1: Bầu trời Thư Tay giấy kem nghiêng ngả (Patrick Hand + Dancing Script)
 * - Hồi 2: Khải hoàn Happy Birthday VNUF2-ITC · 25/12
 * - Hồi 3: End-Credits điện ảnh vinh danh tất cả thành viên đã thắp nến
 */
export function renderProjectorCinemaSceneHtml({
  visibleWishes = [],
  litCount = 0,
  reelScene = 0,
  galleryPhotos = [],
  reelPhotoBatch = 0
}) {
  if (reelScene === 0) {
    return `
      <div class="bday-reel-scene relative w-full h-full flex flex-col items-center justify-center text-center px-6 sm:px-14">
        <div class="bday-cinema-orbit-outer" aria-hidden="true"></div>
        <div class="bday-cinema-orbit-inner" aria-hidden="true"></div>
        <div class="relative z-10 flex flex-col items-center gap-4 max-w-3xl">
          <span class="text-xs sm:text-sm font-mono uppercase tracking-[0.36em] text-amber-300/90">
            CHƯƠNG I · CLB TIN HỌC VNUF2 · 25 / 12
          </span>
          <h2 class="bht-heading-serif text-5xl sm:text-7xl lg:text-8xl font-black bday-shimmer-gold leading-[1.1] py-1">
            Đêm Ánh Sáng
          </h2>
          <div class="bday-anamorphic-flare my-1" aria-hidden="true"></div>
          <div class="flex items-center justify-center gap-5 sm:gap-8 text-base sm:text-2xl font-mono text-amber-100/90 pt-1">
            <span><strong id="cinema-count-wishes" data-target="${visibleWishes.length}" class="text-amber-300 text-2xl sm:text-3xl">${visibleWishes.length}</strong> Lời Chúc</span>
            <span class="text-amber-400/50">·</span>
            <span><strong id="cinema-count-lit" data-target="${litCount}" class="text-emerald-300 text-2xl sm:text-3xl">${litCount}</strong> Ngọn Nến</span>
          </div>
        </div>
      </div>
    `;
  }

  if (reelScene === 1) {
    const heroWish = visibleWishes[0] || null;
    const sideWishes = visibleWishes.slice(1, 5);
    const tilts = ['-4.2deg', '3.4deg', '-3.1deg', '3.8deg'];
    const heroMeta = heroWish ? getCandleColorMeta(heroWish.candle_color) : getCandleColorMeta('amber');

    return `
      <div class="bday-reel-scene w-full max-w-6xl mx-auto px-6 sm:px-12 flex flex-col items-center gap-5">
        <div class="text-center space-y-1">
          <span class="text-[11px] sm:text-xs font-mono uppercase tracking-[0.34em] text-amber-300/85">
            CHƯƠNG II · LỜI CHÚC TỪ TRÁI TIM
          </span>
          <h3 class="bday-font-signature text-3xl sm:text-5xl text-amber-100 font-bold">
            Những dòng thư tay gửi VNUF2-ITC...
          </h3>
        </div>

        ${heroWish ? `
          <article class="bday-postcard-item bday-handwritten-paper rounded-2xl p-6 sm:p-8 w-full max-w-3xl text-left space-y-4" style="--tilt:-1.3deg;--stagger-idx:0;">
            <span class="bday-washi-tape" aria-hidden="true"></span>
            <p id="cinema-hero-letter-text" class="bday-font-hand text-2xl sm:text-4xl text-[#2B2118] leading-[1.42] min-h-[72px]">
              “${escapeHTML(heroWish.wish_text || '')}”
            </p>
            <div class="flex items-center justify-end">
              <span class="bday-sender-ribbon px-4 py-1.5">
                <span class="w-3 h-3 rounded-full shrink-0" style="background-color:${escapeHTML(heroMeta.wax)};"></span>
                <span class="text-[11px] font-bold uppercase tracking-wider text-amber-900/75">Gửi từ</span>
                <span class="bday-font-signature text-2xl sm:text-3xl font-bold text-[#881337]">
                  ${escapeHTML(heroWish.full_name || 'Thành viên CLB')}
                </span>
              </span>
            </div>
          </article>
        ` : ''}

        ${sideWishes.length ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 w-full pt-1">
            ${sideWishes.map((w, idx) => {
              const cMeta = getCandleColorMeta(w.candle_color);
              const tilt = tilts[idx % tilts.length];
              return `
                <article class="bday-postcard-item bday-handwritten-paper rounded-xl p-4 sm:p-5 text-left flex flex-col justify-between gap-3" style="--tilt:${tilt};--stagger-idx:${idx + 1};">
                  <span class="bday-washi-tape" style="width:56px;height:15px;" aria-hidden="true"></span>
                  <p class="bday-font-hand text-lg sm:text-xl text-[#2B2118] leading-[26px] line-clamp-3 pt-1">
                    “${escapeHTML(w.wish_text || '')}”
                  </p>
                  <div class="flex items-center justify-end gap-1.5 pt-1">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${escapeHTML(cMeta.wax)};"></span>
                    <span class="bday-font-signature text-xl font-bold text-[#881337] leading-snug break-words text-right">
                      ${escapeHTML(w.full_name || 'Thành viên CLB')}
                    </span>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  if (reelScene === 2) {
    const defaultPhotos = [
      { src: 'assets/images/birthday2512/mem-1.png', caption: '3 Ban 1 Nhà · Đoàn kết bứt phá' },
      { src: 'assets/images/birthday2512/mem-2.png', caption: 'Đại Hội Thành Viên VNUF2-ITC' },
      { src: 'assets/images/birthday2512/mem-3.png', caption: 'Ban Điều Hành Nhiệm Kỳ 2026–2027' },
      { src: 'assets/images/birthday2512/mem-4.png', caption: 'Những buổi sinh hoạt rộn rã tiếng cười' }
    ];
    const allPhotos = Array.isArray(galleryPhotos) && galleryPhotos.length ? galleryPhotos : defaultPhotos;
    const batchSize = 4;
    const totalBatches = Math.max(1, Math.ceil(allPhotos.length / batchSize));
    const safeBatch = ((Number(reelPhotoBatch) || 0) % totalBatches + totalBatches) % totalBatches;
    const batchPhotos = allPhotos.slice(safeBatch * batchSize, safeBatch * batchSize + batchSize);
    const tilts = ['-3.2deg', '2.4deg', '-2.2deg', '3.0deg'];
    const gridCols = batchPhotos.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl'
      : batchPhotos.length === 3
        ? 'grid-cols-1 sm:grid-cols-3 max-w-5xl'
        : 'grid-cols-2 lg:grid-cols-4 max-w-6xl';

    return `
      <div class="bday-reel-scene relative w-full h-full flex flex-col items-center justify-center text-center px-6 sm:px-10 gap-5">
        <div class="bday-cinema-orbit-outer" aria-hidden="true"></div>
        <div class="relative z-10 flex flex-col items-center gap-2.5 max-w-4xl">
          <span class="text-xs sm:text-sm font-mono uppercase tracking-[0.34em] text-amber-300/90">
            CHƯƠNG III · KHẢI HOÀN &amp; KHOẢNH KHẮC 25 / 12${totalBatches > 1 ? ` · ĐỢT ${safeBatch + 1}/${totalBatches}` : ''}
          </span>
          <h2 class="bht-heading-serif text-4xl sm:text-6xl lg:text-7xl font-black bday-shimmer-gold leading-[1.12] py-1">
            Chúc Mừng Sinh Nhật CLB!
          </h2>
          <div class="bday-anamorphic-flare" aria-hidden="true"></div>
        </div>

        <div class="relative z-10 grid ${gridCols} gap-4 sm:gap-5 w-full pt-1">
          ${batchPhotos.map((ph, idx) => `
            <figure class="bday-cinema-polaroid text-center" style="--ptilt:${tilts[idx % tilts.length]};--pidx:${idx};">
              <div class="aspect-[4/3] w-full overflow-hidden rounded-md bg-slate-900">
                <img src="${escapeHTML(ph.src)}" alt="${escapeHTML(ph.caption || 'Khoảnh khắc CLB')}" loading="eager" decoding="sync" fetchpriority="high" class="w-full h-full object-cover" />
              </div>
              <figcaption class="bday-font-hand text-sm sm:text-base text-[#2B2118] mt-2 leading-tight px-1 line-clamp-2">
                ${escapeHTML(ph.caption || 'Khoảnh khắc VNUF2-ITC')}
              </figcaption>
            </figure>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Hồi 3: End-Credits điện ảnh 2 cột vinh danh tất cả người thắp nến (Zero MSSV)
  const names = visibleWishes.map((w) => w.full_name || 'Thành viên CLB');
  return `
    <div class="bday-reel-scene relative w-full h-full flex flex-col items-center justify-center text-center px-6">
      <div class="bday-credits-window relative z-10">
        <div class="bday-credits-track space-y-6 py-8">
          <p class="text-xs font-mono uppercase tracking-[0.36em] text-amber-300/85">
            CHƯƠNG IV · NHỮNG NGƯỜI ĐÃ THẮP SÁNG ĐÊM 25/12
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-4 w-full max-w-5xl mx-auto px-6">
            ${names.length
              ? names.map((name) => `<span class="bday-font-hand text-xl sm:text-2xl lg:text-[26px] text-amber-100/95 leading-snug break-words">${escapeHTML(name)}</span>`).join('')
              : '<span class="col-span-full bday-font-hand text-2xl text-amber-100/80">Đại gia đình CLB Tin Học VNUF2</span>'}
          </div>
          <div class="pt-12 space-y-3">
            <div class="bday-anamorphic-flare mx-auto" style="width:240px;" aria-hidden="true"></div>
            <p class="bday-font-signature text-4xl sm:text-5xl text-amber-300 font-bold">
              Cảm ơn vì đã đồng hành cùng nhau
            </p>
            <p class="text-xs font-mono uppercase tracking-[0.34em] text-white/55">
              THE END · VNUF2-ITC · HẸN GẶP LẠI MÙA SINH NHẬT TIẾP THEO
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render khung Thước Phim Kỷ Niệm Phóng To Toàn Màn Hình (100% Fullscreen, không nút lộ thiên)
 */
export function renderProjectorCinemaReelShellHtml(state) {
  const {
    roomStatus = 'closed',
    reelScene = -1,
    visibleWishes = [],
    litCount = 0,
    soundEnabled = true,
    galleryPhotos = [],
    reelPhotoBatch = 0,
    cinemaTotalSec = 24
  } = state || {};
  if (roomStatus !== 'celebration' || reelScene < 0 || reelScene > 3) return '';

  const bokehDots = [
    { top: '14%', left: '12%', size: 90, bx: '26px', dur: '10s', delay: '0s' },
    { top: '72%', left: '18%', size: 120, bx: '-22px', dur: '13s', delay: '1.2s' },
    { top: '20%', left: '82%', size: 105, bx: '-28px', dur: '11s', delay: '0.6s' },
    { top: '76%', left: '84%', size: 85, bx: '20px', dur: '9.5s', delay: '1.8s' },
    { top: '48%', left: '6%', size: 65, bx: '18px', dur: '12s', delay: '2.1s' },
    { top: '46%', left: '92%', size: 70, bx: '-18px', dur: '10.5s', delay: '0.9s' }
  ];

  const eqBars = [
    { dur: '0.72s', delay: '0.0s' },
    { dur: '0.58s', delay: '0.15s' },
    { dur: '0.84s', delay: '0.08s' },
    { dur: '0.64s', delay: '0.22s' },
    { dur: '0.78s', delay: '0.04s' },
    { dur: '0.60s', delay: '0.18s' },
    { dur: '0.88s', delay: '0.11s' }
  ];

  return `
    <div id="projector-cinema-fullscreen" class="bday-cinema-fullscreen">
      <div class="bday-cinema-bar-top" aria-hidden="true"></div>
      <div class="bday-cinema-bar-bottom" aria-hidden="true"></div>
      <div class="bday-cinema-vignette" aria-hidden="true"></div>

      ${bokehDots.map((d) => `
        <span class="bday-bokeh-dot" style="top:${d.top};left:${d.left};width:${d.size}px;height:${d.size}px;--bx:${d.bx};--bdur:${d.dur};--bdelay:${d.delay};" aria-hidden="true"></span>
      `).join('')}

      <!-- Pháo hoa, hoa giấy & đom đóm lửa toàn màn hình 100% -->
      <canvas id="projector-cinema-fireworks" class="bday-fireworks-canvas-layer" style="z-index:97;" aria-hidden="true"></canvas>

      <!-- Lớp vệt sáng chuyển Hồi (Light Leak) -->
      <div id="projector-cinema-transition-slot" class="pointer-events-none absolute inset-0 z-[101] overflow-hidden" aria-hidden="true"></div>

      <!-- Sân khấu chuyển cảnh mượt giữa 4 Hồi -->
      <div id="projector-cinema-stage" class="relative z-[98] w-full h-full flex items-center justify-center py-12">
        ${renderProjectorCinemaSceneHtml({ visibleWishes, litCount, reelScene, galleryPhotos, reelPhotoBatch })}
      </div>

      <!-- Sóng nhạc nhấp nhô siêu mảnh góc dưới phải -->
      ${soundEnabled ? `
        <div class="bday-cinema-eq" aria-hidden="true">
          ${eqBars.map((b) => `<span class="bday-cinema-eq-bar" style="--eq-dur:${b.dur};--eq-delay:${b.delay};"></span>`).join('')}
        </div>
      ` : ''}

      <!-- Thanh tiến trình video siêu mảnh tự giãn theo số đợt ảnh -->
      <div class="bday-cinema-progress-track" aria-hidden="true">
        <div class="bday-cinema-progress-fill" style="animation-duration:${Math.max(18, Number(cinemaTotalSec) || 24)}s;"></div>
      </div>

      <!-- Điều khiển ẩn hoàn toàn, chỉ hiện mờ ở góc trên phải khi rê chuột -->
      <div class="bday-cinema-hover-controls">
        <button type="button" data-action="projector-replay-reel" class="w-9 h-9 rounded-full bg-white/10 hover:bg-amber-500/30 border border-white/15 text-amber-200 flex items-center justify-center cursor-pointer" title="Phát lại thước phim (R)">
          <i class="fa-solid fa-rotate-right text-xs"></i>
        </button>
        <button type="button" data-action="projector-close-reel" class="w-9 h-9 rounded-full bg-white/10 hover:bg-rose-500/30 border border-white/15 text-white flex items-center justify-center cursor-pointer" title="Thoát chế độ toàn màn hình (ESC)">
          <i class="fa-solid fa-xmark text-sm"></i>
        </button>
      </div>
    </div>
  `;
}


/**
 * Render Modal Quản lý Ảnh Kỷ Niệm (Lưu cục bộ IndexedDB trên máy MC, tự nén WebP/JPEG max 1280px)
 */
export function renderProjectorGalleryModalHtml(galleryPhotos = [], isCustomGallery = false) {
  const list = Array.isArray(galleryPhotos) ? galleryPhotos : [];
  const totalKb = list.reduce((sum, p) => sum + (Number(p && p.sizeKb) || 0), 0);

  const itemsHtml = list.map((ph, idx) => `
    <div class="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col gap-2">
      <div class="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-slate-900">
        <img src="${escapeHTML(ph.src)}" alt="${escapeHTML(ph.caption || '')}" class="w-full h-full object-cover" />
        <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-mono text-amber-300 font-bold">#${idx + 1}</span>
        ${ph.sizeKb ? `<span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-mono text-white/80">${Number(ph.sizeKb)} KB</span>` : ''}
      </div>
      <input
        type="text"
        value="${escapeHTML(ph.caption || '')}"
        maxlength="80"
        data-gallery-caption-id="${escapeHTML(String(ph.id || idx))}"
        placeholder="Nhập chú thích ảnh..."
        class="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-amber-400"
      />
      <div class="flex items-center justify-between gap-1">
        <div class="flex items-center gap-1">
          <button
            type="button"
            data-action="projector-gallery-move"
            data-id="${escapeHTML(String(ph.id || idx))}"
            data-dir="-1"
            ${idx === 0 ? 'disabled' : ''}
            class="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-30 text-white/80 flex items-center justify-center cursor-pointer"
            title="Đưa lên trước"
          >
            <i class="fa-solid fa-arrow-left text-[10px]"></i>
          </button>
          <button
            type="button"
            data-action="projector-gallery-move"
            data-id="${escapeHTML(String(ph.id || idx))}"
            data-dir="1"
            ${idx === list.length - 1 ? 'disabled' : ''}
            class="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 disabled:opacity-30 text-white/80 flex items-center justify-center cursor-pointer"
            title="Đưa xuống sau"
          >
            <i class="fa-solid fa-arrow-right text-[10px]"></i>
          </button>
        </div>
        <button
          type="button"
          data-action="projector-gallery-delete"
          data-id="${escapeHTML(String(ph.id || idx))}"
          class="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-400/30 text-[11px] font-semibold cursor-pointer"
          title="Xóa ảnh này"
        >
          <i class="fa-solid fa-trash text-[10px] mr-1"></i>Xóa
        </button>
      </div>
    </div>
  `).join('');

  return `
    <div class="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="absolute inset-0" data-action="projector-toggle-gallery" aria-hidden="true"></div>
      <div class="relative z-10 w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#131917] border border-amber-500/35 text-[#F3F1EC] shadow-2xl overflow-hidden">
        <div class="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 class="bht-heading-serif text-base sm:text-lg font-bold text-amber-300 flex items-center gap-2">
              <i class="fa-solid fa-images"></i>
              <span>Bộ Ảnh Kỷ Niệm 25/12 (${list.length}/20 ảnh)</span>
            </h3>
            <p class="text-[11px] text-white/60 mt-0.5">
              Lưu trên Cloudflare R2 & đồng bộ thứ tự qua Supabase · Giữ nguyên 4 ảnh mặc định, ảnh mới thêm từ vị trí #5 · 4 ảnh đầu lên Poster Kỷ Yếu, toàn bộ chiếu theo lượt 4 ảnh trong Thước phim.${totalKb > 0 ? ` (~${totalKb} KB)` : ''}
            </p>
          </div>
          <button type="button" data-action="projector-toggle-gallery" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer" title="Đóng">
            <i class="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        <div class="px-5 py-3 border-b border-white/10 bg-black/25 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div class="flex flex-wrap items-center gap-2">
            <label for="projector-gallery-file-input" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0E1110] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors">
              <i class="fa-solid fa-upload"></i>
              <span>Chọn nhiều ảnh (tự nén)</span>
            </label>
            <input id="projector-gallery-file-input" type="file" accept="image/*" multiple class="hidden" />
            <span class="text-[11px] text-white/55">${isCustomGallery ? 'Đang dùng ảnh bạn tải lên' : 'Đang dùng 4 ảnh mặc định của CLB'}</span>
          </div>
          ${isCustomGallery ? `
            <button type="button" data-action="projector-gallery-reset" class="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/75 hover:text-rose-200 border border-white/10 text-xs font-semibold cursor-pointer">
              <i class="fa-solid fa-rotate-left mr-1"></i>Về 4 ảnh mặc định
            </button>
          ` : ''}
        </div>

        <div class="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          ${itemsHtml}
        </div>
      </div>
    </div>
  `;
}
