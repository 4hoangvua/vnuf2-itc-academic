// ====================================================================
// BLOCK: TRY_IT_HTML (SỬA CODE MẪU & XEM SANDBOX IFRAME TỨC THÌ)
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';
import { createHtmlSandboxRunner, insertSnippetAtCursor } from '../htmlSandbox.js';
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
  const starterCode = String(config.starterCode || config.starter_code || '<h1>Xin chào</h1>');
  const rawSnippets = Array.isArray(config.quickSnippets)
    ? config.quickSnippets
    : (Array.isArray(config.snippets) ? config.snippets : []);
  const snippets = rawSnippets.map((s) => ({
    label: s.label || '',
    insert: s.insert !== undefined ? s.insert : (s.code || '')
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

  const snippetsHtml = snippets
    .map(
      (s, idx) =>
        `<button type="button" class="bht-vlab-snippet-chip js-snippet-btn" data-snippet-idx="${idx}">${escapeHTML(s.label)}</button>`
    )
    .join('');

  container.innerHTML = `
    <div class="bht-vlab-workbench">
      <!-- Cột 1: Trình soạn thảo mobile-friendly + Snippet chạm nhanh -->
      <div class="bht-vlab-editor-pane">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-mono text-ink-muted">Trình soạn thảo mã HTML</span>
          <button type="button" class="bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-code" title="Phóng to khung gõ code">
            <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
          </button>
        </div>
        ${
          snippets.length > 0
            ? `
          <div class="bht-vlab-snippet-bar js-snippet-bar" aria-label="Chạm nhanh đoạn code">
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
          aria-label="Trình soạn thảo mã HTML"
        ></textarea>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-md js-reset-code">
            <i class="fa-solid fa-rotate-left text-xs"></i>
            <span>Khôi phục mẫu</span>
          </button>
          <button type="button" class="bht-btn bht-btn-primary bht-btn-md js-run-code">
            <i class="fa-solid fa-play text-xs"></i>
            <span>Chạy thử</span>
          </button>
        </div>
      </div>

      <!-- Cột 2: Khung xem trước sandbox an toàn -->
      <div class="flex flex-col gap-2">
        <div class="bht-vlab-iframe-wrap">
          <div class="bht-vlab-browser-chrome">
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="ml-1 truncate">Kết quả trực tiếp (Sandbox)</span>
            <button type="button" class="ml-auto bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-preview" title="Phóng to khung xem trước">
              <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
            </button>
          </div>
          <iframe class="bht-vlab-sandbox-iframe js-sandbox-iframe" title="Xem trước HTML an toàn" sandbox="allow-scripts allow-forms"></iframe>
        </div>

        <div class="hidden js-runtime-error p-2.5 rounded-lg bg-err-soft text-err border border-hairline text-xs flex items-start gap-2">
          <i class="fa-solid fa-triangle-exclamation mt-0.5 shrink-0"></i>
          <span class="js-runtime-error-msg"></span>
        </div>
      </div>
    </div>

    ${config.hint ? `<div class="bht-vlab-takeaway"><strong class="mr-1">Gợi ý:</strong>${escapeHTML(config.hint)}</div>` : ''}
  `;

  const editorEl = container.querySelector('.js-code-editor');
  const snippetBar = container.querySelector('.js-snippet-bar');
  const runBtn = container.querySelector('.js-run-code');
  const resetBtn = container.querySelector('.js-reset-code');
  const expandCodeBtn = container.querySelector('.js-vlab-expand-code');
  const expandPreviewBtn = container.querySelector('.js-vlab-expand-preview');
  const iframeEl = container.querySelector('.js-sandbox-iframe');
  const errBox = container.querySelector('.js-runtime-error');
  const errMsg = container.querySelector('.js-runtime-error-msg');

  if (editorEl) {
    editorEl.value = currentCode;
  }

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

  const executeCode = (emit = false) => {
    clearError();
    currentCode = editorEl ? editorEl.value : currentCode;
    sandbox.run(currentCode);
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode });
    }
    if (config.artifact_key && typeof context.saveArtifact === 'function') {
      context.saveArtifact(config.artifact_key, currentCode);
    }
    if (emit && typeof context.onEmitState === 'function') {
      context.onEmitState({ code: currentCode });
    }
  };

  const syncInteractive = () => {
    if (editorEl) editorEl.disabled = !interactive;
    if (runBtn) runBtn.disabled = !interactive;
    if (resetBtn) resetBtn.disabled = !interactive;
    container.querySelectorAll('.js-snippet-btn').forEach((b) => {
      b.disabled = !interactive;
    });
  };

  const handleInput = () => {
    currentCode = editorEl ? editorEl.value : currentCode;
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode });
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
      context.onSaveDraft({ code: currentCode });
    }
  };

  const handleReset = () => {
    if (!interactive || !editorEl) return;
    editorEl.value = starterCode;
    currentCode = starterCode;
    executeCode(true);
  };

  const handleRun = () => {
    if (!interactive) return;
    executeCode(true);
    if (typeof context.onComplete === 'function') {
      context.onComplete({
        passed: true,
        earnedCoins: Number(context.step && context.step.coins) || 0
      });
    }
  };

  const handleExpandCode = () => {
    openExpandCodeModal({
      title: 'Soạn thảo mã HTML (Phóng to)',
      value: editorEl ? editorEl.value : currentCode,
      readOnly: !interactive,
      actionLabel: interactive ? 'Chạy thử' : '',
      onChange: (val) => {
        currentCode = val;
        if (editorEl) editorEl.value = val;
        handleInput();
      },
      onApply: (val) => {
        currentCode = val;
        if (editorEl) editorEl.value = val;
        handleRun();
      }
    });
  };

  const handleExpandPreview = () => {
    openExpandPreviewModal({
      title: 'Xem trước kết quả (Phóng to)',
      html: iframeEl && iframeEl.srcdoc ? iframeEl.srcdoc : (editorEl ? editorEl.value : currentCode)
    });
  };

  if (editorEl) editorEl.addEventListener('input', handleInput);
  if (snippetBar) snippetBar.addEventListener('click', handleSnippetClick);
  if (resetBtn) resetBtn.addEventListener('click', handleReset);
  if (runBtn) runBtn.addEventListener('click', handleRun);
  if (expandCodeBtn) expandCodeBtn.addEventListener('click', handleExpandCode);
  if (expandPreviewBtn) expandPreviewBtn.addEventListener('click', handleExpandPreview);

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
      if (runBtn) runBtn.removeEventListener('click', handleRun);
      if (expandCodeBtn) expandCodeBtn.removeEventListener('click', handleExpandCode);
      if (expandPreviewBtn) expandPreviewBtn.removeEventListener('click', handleExpandPreview);
      container.replaceChildren();
    }
  };
}
