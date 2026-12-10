// ====================================================================
// BLOCK: FLEXBOX_LAB — Thí nghiệm trực quan Flexbox và Responsive
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';
import {
  openExpandPreviewModal,
  openExpandCodeModal,
  closeActiveExpandModal
} from '../expandModal.js';

const DIRECTION_OPTIONS = [
  { value: 'row', label: 'row (Hàng ngang)' },
  { value: 'column', label: 'column (Cột dọc)' }
];

const JUSTIFY_OPTIONS = [
  { value: 'flex-start', label: 'flex-start (Sát trái)' },
  { value: 'center', label: 'center (Căn giữa)' },
  { value: 'space-between', label: 'space-between (Dãn đều)' }
];

const VIEWPORT_OPTIONS = [
  { value: 'desktop', label: 'Desktop rộng' },
  { value: 'mobile', label: 'Điện thoại 320px' }
];

const ALLOWED_DIRECTIONS = new Set(DIRECTION_OPTIONS.map((o) => o.value));
const ALLOWED_JUSTIFY = new Set(JUSTIFY_OPTIONS.map((o) => o.value));
const ALLOWED_VIEWPORTS = new Set(VIEWPORT_OPTIONS.map((o) => o.value));

const CARD_ITEMS = [
  { id: 1, title: 'Thẻ 1', accent: '#0f6256' },
  { id: 2, title: 'Thẻ 2', accent: '#2563eb' },
  { id: 3, title: 'Thẻ 3', accent: '#d97706' }
];

function renderOptionButtons(group, options, disabledAttr) {
  return options
    .map(
      (opt) => `
        <button
          type="button"
          class="bht-btn bht-btn-sm bht-btn-secondary font-mono text-xs js-flab-btn"
          data-group="${escapeHTML(group)}"
          data-value="${escapeHTML(opt.value)}"
          aria-pressed="false"
          ${disabledAttr}
        >${escapeHTML(opt.label)}</button>
      `
    )
    .join('');
}

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  let isDestroyed = false;
  let interactive = context.isInteractive !== false;

  const draft = context.initialDraft && typeof context.initialDraft === 'object' ? context.initialDraft : {};
  const rawDefDir = config.default_direction ?? config.defaultDirection;
  const rawDefJustify = config.default_justify ?? config.defaultJustify;
  const rawDefVp = config.default_viewport ?? config.defaultViewport;
  let flexDirection = ALLOWED_DIRECTIONS.has(draft.flexDirection)
    ? draft.flexDirection
    : (ALLOWED_DIRECTIONS.has(rawDefDir) ? rawDefDir : 'row');
  let justifyContent = ALLOWED_JUSTIFY.has(draft.justifyContent)
    ? draft.justifyContent
    : (ALLOWED_JUSTIFY.has(rawDefJustify) ? rawDefJustify : 'flex-start');
  let viewport = ALLOWED_VIEWPORTS.has(draft.viewport)
    ? draft.viewport
    : (ALLOWED_VIEWPORTS.has(rawDefVp) ? rawDefVp : 'desktop');

  const disabledAttr = interactive ? '' : 'disabled';
  const cardsData = Array.isArray(config.cards) && config.cards.length === 3
    ? config.cards.map((label, idx) => ({
      id: idx + 1,
      title: String(label || `Thẻ ${idx + 1}`),
      accent: CARD_ITEMS[idx].accent
    }))
    : CARD_ITEMS;

  container.innerHTML = `
    <div class="bht-vlab-workbench">
      <!-- Cột trái: Bảng điều khiển nút chọn nhanh -->
      <div class="bht-vlab-editor-pane justify-between">
        <div class="space-y-2">
          <div class="bht-card p-2.5 bg-subtle border border-hairline space-y-1.5">
            <div class="text-[11px] font-bold uppercase tracking-wide text-ink-secondary font-mono">
              1. flex-direction (Hướng xếp)
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${renderOptionButtons('direction', DIRECTION_OPTIONS, disabledAttr)}
            </div>
          </div>

          <div class="bht-card p-2.5 bg-subtle border border-hairline space-y-1.5">
            <div class="text-[11px] font-bold uppercase tracking-wide text-ink-secondary font-mono">
              2. justify-content (Căn trục chính)
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${renderOptionButtons('justify', JUSTIFY_OPTIONS, disabledAttr)}
            </div>
          </div>

          <div class="bht-card p-2.5 bg-subtle border border-hairline space-y-1.5">
            <div class="text-[11px] font-bold uppercase tracking-wide text-ink-secondary font-mono">
              3. Khung màn hình (Responsive)
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${renderOptionButtons('viewport', VIEWPORT_OPTIONS, disabledAttr)}
            </div>
          </div>
        </div>

        <div class="px-2.5 py-1.5 rounded-lg bg-subtle border border-hairline text-[11px] text-ink-secondary js-flab-hint"></div>
      </div>

      <!-- Cột phải: Khung mô phỏng trực tiếp 3 thẻ + code CSS tương ứng -->
      <div class="flex flex-col gap-2 min-w-0 min-h-0">
        <div class="bht-vlab-browser-frame flex-1 min-h-0 flex flex-col">
          <div class="bht-vlab-browser-chrome justify-between">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="bht-vlab-browser-dot"></span>
              <span class="bht-vlab-browser-dot"></span>
              <span class="bht-vlab-browser-dot"></span>
              <span class="ml-1 truncate font-mono">flexbox-responsive.html</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="bht-badge bht-badge-ok text-[10px] font-mono shrink-0 js-flab-vp-badge">Desktop</span>
              <button type="button" class="bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-preview" title="Phóng to khung mô phỏng">
                <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
              </button>
            </div>
          </div>

          <div class="p-2 bg-surface flex-1 min-h-0 flex items-center justify-center overflow-hidden">
            <div class="w-full h-full transition-all duration-200 rounded-lg border border-dashed border-hairline bg-subtle p-2 flex flex-col js-flab-viewport-box" style="min-height: 132px;">
              <div class="flex-1 min-h-0 w-full flex gap-1.5 js-flab-stage" style="display: flex;">
                ${cardsData
                  .map(
                    (c) => `
                  <div
                    class="rounded-md px-2.5 py-1.5 text-white font-semibold text-xs flex items-center justify-center shadow-sm shrink-0 js-flab-card"
                    style="background-color: ${escapeHTML(c.accent)}; min-width: 64px; min-height: 30px;"
                  >${escapeHTML(c.title)}</div>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 shrink-0">
          <span class="text-[11px] font-mono text-ink-muted">Mã CSS đang áp dụng</span>
          <button type="button" class="bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-code" title="Phóng to mã CSS">
            <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
          </button>
        </div>
        <pre class="bht-vlab-code-subtitle shrink-0 m-0 js-flab-css-code" style="font-size: 0.75rem; line-height: 1.4; padding: 0.45rem 0.65rem;"></pre>
      </div>
    </div>
  `;

  const optionBtns = Array.from(container.querySelectorAll('.js-flab-btn'));
  const viewportBox = container.querySelector('.js-flab-viewport-box');
  const stageEl = container.querySelector('.js-flab-stage');
  const vpBadgeEl = container.querySelector('.js-flab-vp-badge');
  const cssCodeEl = container.querySelector('.js-flab-css-code');
  const hintEl = container.querySelector('.js-flab-hint');
  const expandPreviewBtn = container.querySelector('.js-vlab-expand-preview');
  const expandCodeBtn = container.querySelector('.js-vlab-expand-code');

  function render() {
    if (isDestroyed) return;

    const isMobile = viewport === 'mobile';
    const effectiveDirection = isMobile ? 'column' : flexDirection;

    optionBtns.forEach((btn) => {
      const group = btn.getAttribute('data-group');
      const val = btn.getAttribute('data-value');
      const isActive =
        (group === 'direction' && val === flexDirection) ||
        (group === 'justify' && val === justifyContent) ||
        (group === 'viewport' && val === viewport);
      btn.classList.toggle('bht-btn-primary', isActive);
      btn.classList.toggle('bht-btn-secondary', !isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    if (viewportBox) {
      viewportBox.style.maxWidth = isMobile ? '320px' : '100%';
      viewportBox.style.margin = isMobile ? '0 auto' : '0';
      viewportBox.style.borderStyle = isMobile ? 'solid' : 'dashed';
    }

    if (stageEl) {
      stageEl.style.display = 'flex';
      stageEl.style.flexDirection = effectiveDirection;
      stageEl.style.justifyContent = justifyContent;
      stageEl.style.alignItems = effectiveDirection === 'column' ? 'stretch' : 'center';
      stageEl.style.flexWrap = isMobile ? 'wrap' : 'nowrap';
    }

    if (vpBadgeEl) {
      vpBadgeEl.textContent = isMobile ? 'Mobile 320px (tự ép dọc)' : 'Desktop rộng';
    }

    if (cssCodeEl) {
      const lines = [
        '.container {',
        '  display: flex;',
        `  flex-direction: ${flexDirection};`,
        `  justify-content: ${justifyContent};`,
        '  gap: 8px;',
        '}'
      ];
      if (isMobile) {
        lines.push('@media (max-width: 480px) {');
        lines.push('  .container { flex-direction: column; }');
        lines.push('}');
      }
      cssCodeEl.textContent = lines.join('\n');
    }

    if (hintEl) {
      if (isMobile) {
        hintEl.textContent = 'Màn hình 320px: Media Query tự ép các thẻ xếp dọc để không tràn ngang.';
      } else if (flexDirection === 'column') {
        hintEl.textContent = `Trục chính đang là chiều dọc: justify-content (${justifyContent}) căn theo chiều dọc.`;
      } else {
        hintEl.textContent = `Trục chính đang là hàng ngang: justify-content (${justifyContent}) căn theo chiều ngang.`;
      }
    }
  }

  function persistAndEmit() {
    const state = { flexDirection, justifyContent, viewport };
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft(state);
    }
    if (typeof context.onEmitState === 'function') {
      context.onEmitState(state);
    }
  }

  const onButtonClick = (ev) => {
    if (!interactive || isDestroyed) return;
    const btn = ev.currentTarget;
    const group = btn.getAttribute('data-group');
    const value = btn.getAttribute('data-value');

    if (group === 'direction' && ALLOWED_DIRECTIONS.has(value)) {
      flexDirection = value;
    } else if (group === 'justify' && ALLOWED_JUSTIFY.has(value)) {
      justifyContent = value;
    } else if (group === 'viewport' && ALLOWED_VIEWPORTS.has(value)) {
      viewport = value;
    } else {
      return;
    }

    render();
    persistAndEmit();
  };

  const handleExpandPreview = () => {
    const isMobile = viewport === 'mobile';
    const effectiveDirection = isMobile ? 'column' : flexDirection;
    const cardsHtml = cardsData
      .map(
        (c) =>
          `<div style="background:${escapeHTML(c.accent)};color:#fff;font-weight:600;font-size:14px;padding:12px 18px;border-radius:8px;min-width:96px;text-align:center;">${escapeHTML(c.title)}</div>`
      )
      .join('');
    const boxStyle = isMobile ? 'max-width:320px;margin:0 auto;border:2px solid #94a3b8;' : 'width:100%;border:2px dashed #cbd5e1;';
    openExpandPreviewModal({
      title: `Mô phỏng Flexbox (${isMobile ? 'Mobile 320px' : 'Desktop rộng'})`,
      html: `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>body{font-family:system-ui,-apple-system,sans-serif;padding:24px;margin:0;background:#f8fafc;}</style></head><body><div style="${boxStyle}border-radius:12px;padding:20px;background:#fff;min-height:240px;display:flex;flex-direction:${effectiveDirection};justify-content:${justifyContent};align-items:${effectiveDirection === 'column' ? 'stretch' : 'center'};gap:10px;">${cardsHtml}</div></body></html>`
    });
  };

  const handleExpandCode = () => {
    openExpandCodeModal({
      title: 'Mã CSS Flexbox hiện tại',
      value: cssCodeEl ? cssCodeEl.textContent : '',
      readOnly: true
    });
  };

  optionBtns.forEach((btn) => btn.addEventListener('click', onButtonClick));
  if (expandPreviewBtn) expandPreviewBtn.addEventListener('click', handleExpandPreview);
  if (expandCodeBtn) expandCodeBtn.addEventListener('click', handleExpandCode);
  render();

  return {
    applyRemoteState(state) {
      if (isDestroyed || !state || typeof state !== 'object') return;
      if (ALLOWED_DIRECTIONS.has(state.flexDirection)) {
        flexDirection = state.flexDirection;
      }
      if (ALLOWED_JUSTIFY.has(state.justifyContent)) {
        justifyContent = state.justifyContent;
      }
      if (ALLOWED_VIEWPORTS.has(state.viewport)) {
        viewport = state.viewport;
      }
      render();
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      optionBtns.forEach((btn) => {
        btn.disabled = !interactive;
      });
    },
    destroy() {
      isDestroyed = true;
      closeActiveExpandModal();
      optionBtns.forEach((btn) => btn.removeEventListener('click', onButtonClick));
      if (expandPreviewBtn) expandPreviewBtn.removeEventListener('click', handleExpandPreview);
      if (expandCodeBtn) expandCodeBtn.removeEventListener('click', handleExpandCode);
      container.replaceChildren();
    }
  };
}
