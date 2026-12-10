// ====================================================================
// BLOCK: CHALLENGE (THỬ THÁCH THỰC CHIẾN HTML + CHẤM DOM TESTCASES)
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';
import {
  createHtmlSandboxRunner,
  insertSnippetAtCursor,
  downloadDeliverableFile,
  copyDeliverableCode
} from '../htmlSandbox.js';
import {
  openExpandPreviewModal,
  openExpandCodeModal,
  closeActiveExpandModal
} from '../expandModal.js';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  let interactive = context.isInteractive !== false;
  let isChecking = false;
  const starterCode = String(config.starterCode || config.starter_code || '');
  const rawSnippets = Array.isArray(config.quickSnippets)
    ? config.quickSnippets
    : (Array.isArray(config.snippets) ? config.snippets : []);
  const snippets = rawSnippets.map((s) => ({
    label: s.label || '',
    insert: s.insert !== undefined ? s.insert : (s.code || '')
  }));
  const rawCases = Array.isArray(config.testCases)
    ? config.testCases
    : (Array.isArray(config.test_cases) ? config.test_cases : []);
  const testCases = rawCases.map((tc) => ({
    ...tc,
    description: tc.description || tc.label || tc.selector || ''
  }));
  const inheritedCode =
    config.inherits_from && typeof context.getArtifact === 'function'
      ? context.getArtifact(config.inherits_from)
      : null;
  const usedInherited = typeof context.initialDraft?.code !== 'string' && typeof inheritedCode === 'string' && inheritedCode.trim().length > 0;
  let currentCode =
    typeof context.initialDraft?.code === 'string'
      ? context.initialDraft.code
      : (usedInherited ? inheritedCode : starterCode);
  let lastResults = Array.isArray(context.initialDraft?.results) ? context.initialDraft.results : null;
  const deliverable = config.exportable ? (context.lessonDeliverable || { filename: 'index.html', mime_type: 'text/html' }) : null;

  const snippetsHtml = snippets
    .map(
      (s, idx) =>
        `<button type="button" class="bht-vlab-snippet-chip js-snippet-btn" data-snippet-idx="${idx}">${escapeHTML(s.label)}</button>`
    )
    .join('');

  container.innerHTML = `
    <div class="bht-vlab-workbench">
      <!-- Cột 1: Editor & Snippets -->
      <div class="bht-vlab-editor-pane">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-mono text-ink-muted">Trình soạn thảo thử thách HTML</span>
          <button type="button" class="bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-code" title="Phóng to khung gõ code">
            <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
          </button>
        </div>
        ${
          snippets.length > 0
            ? `
          <div class="bht-vlab-snippet-bar js-snippet-bar" aria-label="Chèn nhanh thẻ">
            <span class="text-[11px] font-mono text-ink-muted shrink-0 mr-1">Chèn nhanh:</span>
            ${snippetsHtml}
          </div>
        `
            : ''
        }

        <textarea
          class="bht-vlab-code-textarea js-code-editor"
          autocapitalize="off"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          aria-label="Trình soạn thảo thử thách HTML"
        ></textarea>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-md js-reset-code">
            <i class="fa-solid fa-rotate-left text-xs"></i>
            <span>Khôi phục mẫu</span>
          </button>
          <button type="button" class="bht-btn bht-btn-primary bht-btn-md js-check-challenge">
            <i class="fa-solid fa-flask-vial text-xs"></i>
            <span>Chạy &amp; Chấm điểm</span>
          </button>
        </div>
      </div>

      <!-- Cột 2: Sandbox Preview & Bảng tiêu chí -->
      <div class="flex flex-col gap-2.5">
        <div class="bht-vlab-iframe-wrap">
          <div class="bht-vlab-browser-chrome">
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="ml-1 truncate">Xem trước bài làm (Sandbox)</span>
            <button type="button" class="ml-auto bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-preview" title="Phóng to khung xem trước">
              <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
            </button>
          </div>
          <iframe class="bht-vlab-sandbox-iframe js-sandbox-iframe" title="Xem trước thử thách HTML" sandbox="allow-scripts allow-forms"></iframe>
        </div>

        <div class="hidden js-runtime-error p-2.5 rounded-lg bg-err-soft text-err border border-hairline text-xs flex items-start gap-2">
          <i class="fa-solid fa-triangle-exclamation mt-0.5 shrink-0"></i>
          <span class="js-runtime-error-msg"></span>
        </div>
      </div>
    </div>

    <!-- Danh sách Test Cases tự động -->
    <div class="bht-vlab-testcases-wrap space-y-1.5">
      <div class="bht-vlab-section-label">
        Tiêu chí chấm điểm (${testCases.length} yêu cầu)
      </div>
      <div class="bht-vlab-testcases js-testcases-list"></div>
      <div class="hidden js-challenge-summary"></div>
    </div>
  `;

  const editorEl = container.querySelector('.js-code-editor');
  const snippetBar = container.querySelector('.js-snippet-bar');
  const resetBtn = container.querySelector('.js-reset-code');
  const checkBtn = container.querySelector('.js-check-challenge');
  const expandCodeBtn = container.querySelector('.js-vlab-expand-code');
  const expandPreviewBtn = container.querySelector('.js-vlab-expand-preview');
  const iframeEl = container.querySelector('.js-sandbox-iframe');
  const errBox = container.querySelector('.js-runtime-error');
  const errMsg = container.querySelector('.js-runtime-error-msg');
  const listEl = container.querySelector('.js-testcases-list');
  const summaryEl = container.querySelector('.js-challenge-summary');

  if (editorEl) editorEl.value = currentCode;

  const clearError = () => {
    if (errBox) errBox.classList.add('hidden');
    if (errMsg) errMsg.textContent = '';
  };

  const sandbox = createHtmlSandboxRunner(iframeEl, {
    onRuntimeError(err) {
      if (errBox && errMsg) {
        const lineInfo = err.line ? ` (dòng ${err.line})` : '';
        errMsg.textContent = `Có lỗi nhỏ${lineInfo}: ${err.message}`;
        errBox.classList.remove('hidden');
      }
    }
  });

  const renderTestCases = () => {
    if (!listEl) return;
    listEl.innerHTML = testCases
      .map((tc, idx) => {
        const res = lastResults && lastResults[idx] ? lastResults[idx] : null;
        const stateClass = res ? (res.passed ? 'is-pass' : 'is-fail') : '';
        const iconClass = res
          ? res.passed
            ? 'fa-circle-check'
            : 'fa-circle-xmark'
          : 'fa-regular fa-circle';
        const detailText = res ? res.detail : 'Chờ kiểm tra';

        return `
          <div class="bht-vlab-testcase-item ${stateClass}">
            <div class="flex items-center gap-2 min-w-0">
              <i class="fa-solid ${iconClass} shrink-0"></i>
              <span class="font-medium truncate">${escapeHTML(tc.description || tc.selector)}</span>
            </div>
            <span class="text-xs font-mono shrink-0">${escapeHTML(detailText)}</span>
          </div>
        `;
      })
      .join('');

    if (summaryEl) {
      if (lastResults && lastResults.length > 0) {
        const passCount = lastResults.filter((r) => r.passed).length;
        const allPassed = passCount === testCases.length;
        const coins = Number(context.step && context.step.coins) || 0;
        if (allPassed) {
          summaryEl.className =
            'js-challenge-summary p-3 rounded-xl bg-ok-soft text-ok border border-hairline text-xs sm:text-sm font-semibold flex items-center gap-2';
          summaryEl.innerHTML = `<i class="fa-solid fa-trophy"></i><span>Xuất sắc! Đạt ${passCount}/${testCases.length} tiêu chí.${coins > 0 ? ` Bạn nhận được +${coins} Xu!` : ''}</span>`;
        } else {
          summaryEl.className =
            'js-challenge-summary p-3 rounded-xl bg-warn-soft text-warn border border-hairline text-xs sm:text-sm font-medium flex items-center gap-2';
          summaryEl.innerHTML = `<i class="fa-solid fa-circle-info"></i><span>Đạt ${passCount}/${testCases.length} tiêu chí. Hãy bổ sung các thẻ còn thiếu rồi bấm chấm lại nhé!</span>`;
        }
      } else {
        summaryEl.className = 'hidden js-challenge-summary';
        summaryEl.replaceChildren();
      }
    }
  };

  const syncInteractive = () => {
    if (editorEl) editorEl.disabled = !interactive;
    if (resetBtn) resetBtn.disabled = !interactive;
    if (checkBtn) checkBtn.disabled = !interactive || isChecking;
    container.querySelectorAll('.js-snippet-btn').forEach((b) => {
      b.disabled = !interactive;
    });
  };

  const handleInput = () => {
    currentCode = editorEl ? editorEl.value : currentCode;
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode, results: lastResults });
    }
    if (config.artifact_key && typeof context.saveArtifact === 'function') {
      context.saveArtifact(config.artifact_key, currentCode);
    }
  };

  const handleSnippetClick = (ev) => {
    if (!interactive) return;
    const btn = ev.target && ev.target.closest ? ev.target.closest('.js-snippet-btn') : null;
    if (!btn) return;
    const idx = Number(btn.getAttribute('data-snippet-idx'));
    const item = snippets[idx];
    if (!item || !editorEl) return;
    currentCode = insertSnippetAtCursor(editorEl, String(item.insert || ''));
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode, results: lastResults });
    }
  };

  const handleReset = () => {
    if (!interactive || !editorEl) return;
    editorEl.value = starterCode;
    currentCode = starterCode;
    lastResults = null;
    clearError();
    sandbox.run(currentCode);
    renderTestCases();
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode, results: null });
    }
  };

  const handleCheck = async () => {
    if (!interactive || isChecking) return;
    isChecking = true;
    syncInteractive();
    clearError();
    currentCode = editorEl ? editorEl.value : currentCode;

    try {
      const results = await sandbox.evaluateTests(currentCode, testCases);
      lastResults = results;
      renderTestCases();

      if (typeof context.onSaveDraft === 'function') {
        context.onSaveDraft({ code: currentCode, results: lastResults });
      }
      if (config.artifact_key && typeof context.saveArtifact === 'function') {
        context.saveArtifact(config.artifact_key, currentCode);
      }
      if (typeof context.onEmitState === 'function') {
        context.onEmitState({ code: currentCode, results: lastResults });
      }

      const allPassed = results.length === testCases.length && results.every((r) => r.passed);
      if (allPassed && typeof context.onComplete === 'function') {
        context.onComplete({
          passed: true,
          earnedCoins: Number(context.step && context.step.coins) || 0
        });
      }
    } finally {
      isChecking = false;
      syncInteractive();
    }
  };

  const handleExpandCode = () => {
    openExpandCodeModal({
      title: 'Soạn thảo thử thách HTML (Phóng to)',
      value: editorEl ? editorEl.value : currentCode,
      readOnly: !interactive || isChecking,
      actionLabel: interactive && !isChecking ? 'Chạy & Chấm điểm' : '',
      onChange: (val) => {
        currentCode = val;
        if (editorEl) editorEl.value = val;
        handleInput();
      },
      onApply: (val) => {
        currentCode = val;
        if (editorEl) editorEl.value = val;
        handleCheck();
      }
    });
  };

  const handleExpandPreview = () => {
    openExpandPreviewModal({
      title: 'Xem trước bài làm (Phóng to)',
      html: iframeEl && iframeEl.srcdoc ? iframeEl.srcdoc : (editorEl ? editorEl.value : currentCode)
    });
  };

  if (editorEl) editorEl.addEventListener('input', handleInput);
  if (snippetBar) snippetBar.addEventListener('click', handleSnippetClick);
  if (resetBtn) resetBtn.addEventListener('click', handleReset);
  if (checkBtn) checkBtn.addEventListener('click', handleCheck);
  if (expandCodeBtn) expandCodeBtn.addEventListener('click', handleExpandCode);
  if (expandPreviewBtn) expandPreviewBtn.addEventListener('click', handleExpandPreview);

  renderTestCases();
  syncInteractive();
  sandbox.run(currentCode);

  return {
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      if (typeof state.code === 'string') {
        currentCode = state.code;
        if (editorEl) editorEl.value = currentCode;
        clearError();
        sandbox.run(currentCode);
      }
      if (Array.isArray(state.results)) {
        lastResults = state.results;
        renderTestCases();
      }
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      syncInteractive();
    },
    destroy() {
      closeActiveExpandModal();
      sandbox.destroy();
      if (editorEl) editorEl.removeEventListener('input', handleInput);
      if (snippetBar) snippetBar.removeEventListener('click', handleSnippetClick);
      if (resetBtn) resetBtn.removeEventListener('click', handleReset);
      if (checkBtn) checkBtn.removeEventListener('click', handleCheck);
      if (expandCodeBtn) expandCodeBtn.removeEventListener('click', handleExpandCode);
      if (expandPreviewBtn) expandPreviewBtn.removeEventListener('click', handleExpandPreview);
      container.replaceChildren();
    }
  };
}
