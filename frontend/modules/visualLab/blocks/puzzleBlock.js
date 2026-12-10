// ====================================================================
// BLOCK: PUZZLE_BLOCK (CHẠM-GHÉP MẢNH KHÔNG NHÁY, KHÔNG LAG)
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';
import { openExpandPreviewModal, closeActiveExpandModal } from '../expandModal.js';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  let interactive = context.isInteractive !== false;
  let isDestroyed = false;

  const rawTokens = Array.isArray(config.tokens) ? config.tokens : [];
  const expected = Array.isArray(config.expected)
    ? config.expected
    : (Array.isArray(config.answer) ? config.answer : []);
  const previewHtml = config.previewHtml || config.preview_html || '';

  // Mỗi mảnh mang 1 index duy nhất để hỗ trợ trường hợp token trùng chữ
  const allTokenItems = rawTokens.map((text, idx) => ({ idx, text: String(text) }));
  const savedOrder = Array.isArray(context.initialDraft && context.initialDraft.selectedIndices)
    ? context.initialDraft.selectedIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < allTokenItems.length)
    : [];

  let selectedIndices = [...savedOrder];
  let status = context.initialDraft && context.initialDraft.passed ? 'correct' : 'idle';

  container.innerHTML = `
    <div class="space-y-3">
      <div>
        <div class="bht-vlab-section-label flex items-center justify-between gap-2">
          <span>Khung ghép đáp án (chạm vào mảnh để gỡ)</span>
          <span class="font-mono text-[11px] text-ink-muted js-puzzle-count"></span>
        </div>
        <div class="bht-vlab-puzzle-zone js-puzzle-tray">
          <span class="text-xs sm:text-sm text-ink-faint italic js-tray-placeholder">Chạm các mảnh ở dưới để ghép vào đây...</span>
        </div>
      </div>

      <div>
        <div class="bht-vlab-section-label">
          Các mảnh gợi ý (chạm theo đúng thứ tự)
        </div>
        <div class="bht-vlab-puzzle-bank js-puzzle-bank">
          <span class="text-xs text-ink-faint italic js-bank-placeholder hidden">Đã chọn hết các mảnh</span>
        </div>
      </div>

      <div class="js-puzzle-feedback hidden"></div>

      <div class="js-puzzle-preview hidden bht-vlab-browser-frame">
        <div class="bht-vlab-browser-chrome">
          <span class="bht-vlab-browser-dot"></span>
          <span class="bht-vlab-browser-dot"></span>
          <span class="bht-vlab-browser-dot"></span>
          <span class="ml-1 truncate">Kết quả hiển thị</span>
          <button type="button" class="ml-auto bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-preview" title="Phóng to kết quả hiển thị">
            <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
          </button>
        </div>
        <div class="bht-vlab-browser-body js-puzzle-preview-body"></div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button type="button" class="bht-btn bht-btn-secondary bht-btn-md js-puzzle-reset">
          <i class="fa-solid fa-rotate-left text-xs"></i>
          <span>Xếp lại</span>
        </button>
        <button type="button" class="bht-btn bht-btn-primary bht-btn-md js-puzzle-check">
          <i class="fa-solid fa-check text-xs"></i>
          <span>Kiểm tra đáp án</span>
        </button>
      </div>
    </div>
  `;

  const trayEl = container.querySelector('.js-puzzle-tray');
  const bankEl = container.querySelector('.js-puzzle-bank');
  const trayPlaceholderEl = container.querySelector('.js-tray-placeholder');
  const bankPlaceholderEl = container.querySelector('.js-bank-placeholder');
  const countEl = container.querySelector('.js-puzzle-count');
  const feedbackEl = container.querySelector('.js-puzzle-feedback');
  const previewWrapEl = container.querySelector('.js-puzzle-preview');
  const previewBodyEl = container.querySelector('.js-puzzle-preview-body');
  const expandPreviewBtn = container.querySelector('.js-vlab-expand-preview');
  const resetBtn = container.querySelector('.js-puzzle-reset');
  const checkBtn = container.querySelector('.js-puzzle-check');

  // Tạo sẵn nút 1 lần duy nhất và tái sử dụng DOM node khi chuyển giữa Khung đáp án <-> Kho gợi ý (0ms lag, không nháy)
  const tokenBtnByIdx = new Map();
  allTokenItems.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bht-vlab-token-chip js-bank-chip';
    btn.setAttribute('data-token-idx', String(item.idx));
    btn.textContent = item.text;
    tokenBtnByIdx.set(item.idx, btn);
  });

  const saveDraft = () => {
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({
        selectedIndices: [...selectedIndices],
        passed: status === 'correct'
      });
    }
  };

  const renderTokens = () => {
    if (isDestroyed) return;
    const selectedSet = new Set(selectedIndices);

    if (countEl && expected.length > 0) {
      countEl.textContent = `Đã chọn ${selectedIndices.length}/${expected.length} mảnh`;
    }

    if (trayEl) {
      trayEl.classList.remove('is-correct', 'is-wrong');
      if (status === 'correct') trayEl.classList.add('is-correct');
      if (status === 'wrong') trayEl.classList.add('is-wrong');
      if (trayPlaceholderEl) {
        trayPlaceholderEl.classList.toggle('hidden', selectedIndices.length > 0);
      }
      selectedIndices.forEach((tokenIdx) => {
        const btn = tokenBtnByIdx.get(tokenIdx);
        if (!btn) return;
        btn.classList.add('is-in-tray', 'js-tray-chip');
        btn.classList.remove('js-bank-chip');
        btn.disabled = !interactive;
        trayEl.appendChild(btn);
      });
    }

    if (bankEl) {
      let remainingCount = 0;
      allTokenItems.forEach((item) => {
        if (selectedSet.has(item.idx)) return;
        remainingCount += 1;
        const btn = tokenBtnByIdx.get(item.idx);
        if (!btn) return;
        btn.classList.remove('is-in-tray', 'js-tray-chip');
        btn.classList.add('js-bank-chip');
        btn.disabled = !interactive;
        bankEl.appendChild(btn);
      });
      if (bankPlaceholderEl) {
        bankPlaceholderEl.classList.toggle('hidden', remainingCount > 0);
      }
    }

    if (feedbackEl) {
      if (status === 'correct') {
        const coins = Number(context.step && context.step.coins) || 0;
        feedbackEl.className = 'js-puzzle-feedback p-3 rounded-xl bg-ok-soft text-ok border border-hairline text-xs sm:text-sm font-semibold flex items-center gap-2';
        feedbackEl.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>Chính xác! ${coins > 0 ? `Bạn đã hoàn thành và nhận +${coins} Xu.` : 'Đáp án hoàn toàn chính xác.'}</span>`;
      } else if (status === 'wrong') {
        feedbackEl.className = 'js-puzzle-feedback p-3 rounded-xl bg-err-soft text-err border border-hairline text-xs sm:text-sm font-medium flex items-start gap-2';
        feedbackEl.innerHTML = `<i class="fa-solid fa-circle-info mt-0.5 shrink-0"></i><span>${escapeHTML(config.hintWrong || 'Thứ tự hoặc mảnh ghép chưa đúng. Hãy thử lại nhé!')}</span>`;
      } else {
        feedbackEl.className = 'js-puzzle-feedback hidden';
        feedbackEl.replaceChildren();
      }
    }

    if (previewWrapEl && previewBodyEl) {
      if (status === 'correct' && previewHtml) {
        previewBodyEl.innerHTML = previewHtml;
        previewWrapEl.classList.remove('hidden');
      } else {
        previewWrapEl.classList.add('hidden');
      }
    }

    if (resetBtn) resetBtn.disabled = !interactive;
    if (checkBtn) checkBtn.disabled = !interactive || selectedIndices.length === 0;
  };

  const handleBankClick = (ev) => {
    if (!interactive) return;
    const chip = ev.target && ev.target.closest ? ev.target.closest('.js-bank-chip') : null;
    if (!chip) return;
    const idx = Number(chip.getAttribute('data-token-idx'));
    if (!Number.isInteger(idx) || selectedIndices.includes(idx)) return;
    selectedIndices.push(idx);
    status = 'idle';
    renderTokens();
    saveDraft();
  };

  const handleTrayClick = (ev) => {
    if (!interactive) return;
    const chip = ev.target && ev.target.closest ? ev.target.closest('.js-tray-chip') : null;
    if (!chip) return;
    const idx = Number(chip.getAttribute('data-token-idx'));
    selectedIndices = selectedIndices.filter((i) => i !== idx);
    status = 'idle';
    renderTokens();
    saveDraft();
  };

  const handleReset = () => {
    if (!interactive) return;
    selectedIndices = [];
    status = 'idle';
    renderTokens();
    saveDraft();
  };

  const handleCheck = () => {
    if (!interactive) return;
    const assembled = selectedIndices.map((i) => (allTokenItems[i] ? allTokenItems[i].text : ''));
    const isExact =
      assembled.length === expected.length &&
      assembled.every((val, idx) => val === expected[idx]);

    status = isExact ? 'correct' : 'wrong';
    renderTokens();
    saveDraft();

    if (typeof context.onEmitState === 'function') {
      context.onEmitState({ selectedIndices: [...selectedIndices], status });
    }

    if (isExact && typeof context.onComplete === 'function') {
      context.onComplete({
        passed: true,
        earnedCoins: Number(context.step && context.step.coins) || 0
      });
    }
  };

  const handleExpandPreview = () => {
    if (!previewHtml) return;
    openExpandPreviewModal({
      title: 'Kết quả hiển thị (Phóng to)',
      html: `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><style>body{font-family:system-ui,-apple-system,sans-serif;padding:24px;margin:0;color:#0f172a;background:#fff;}</style></head><body>${previewHtml}</body></html>`
    });
  };

  if (bankEl) bankEl.addEventListener('click', handleBankClick);
  if (trayEl) trayEl.addEventListener('click', handleTrayClick);
  if (resetBtn) resetBtn.addEventListener('click', handleReset);
  if (checkBtn) checkBtn.addEventListener('click', handleCheck);
  if (expandPreviewBtn) expandPreviewBtn.addEventListener('click', handleExpandPreview);

  renderTokens();

  return {
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      if (Array.isArray(state.selectedIndices)) {
        selectedIndices = state.selectedIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < allTokenItems.length);
      }
      if (state.status) status = state.status;
      renderTokens();
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      renderTokens();
    },
    destroy() {
      isDestroyed = true;
      closeActiveExpandModal();
      if (bankEl) bankEl.removeEventListener('click', handleBankClick);
      if (trayEl) trayEl.removeEventListener('click', handleTrayClick);
      if (resetBtn) resetBtn.removeEventListener('click', handleReset);
      if (checkBtn) checkBtn.removeEventListener('click', handleCheck);
      if (expandPreviewBtn) expandPreviewBtn.removeEventListener('click', handleExpandPreview);
      container.replaceChildren();
    }
  };
}
