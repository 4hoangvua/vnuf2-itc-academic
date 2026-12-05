// ====================================================================
// SHARED EXPAND MODAL (PHÓNG TO KHUNG GÕ CODE & KHUNG XEM TRƯỚC)
// Dùng chung cho mọi block có trình soạn thảo hoặc khung hiển thị HTML.
// ====================================================================

import { escapeHTML } from '../../utils/dom.js';

let activeModalCleanup = null;

/**
 * Đóng modal phóng to đang mở (nếu có).
 */
export function closeActiveExpandModal() {
  if (typeof activeModalCleanup === 'function') {
    const cleanup = activeModalCleanup;
    activeModalCleanup = null;
    cleanup();
  }
}

function createModalShell(title, headerExtraHtml = '') {
  closeActiveExpandModal();

  const modal = document.createElement('div');
  modal.className = 'fixed inset-0 z-50 bg-black/75 p-3 sm:p-6 flex items-center justify-center';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = `
    <div class="w-full max-w-5xl bg-surface border border-hairline rounded-xl shadow-2xl flex flex-col overflow-hidden bht-vlab-modal-card" style="height:88vh;">
      <div class="px-4 py-2.5 bg-subtle border-b border-hairline flex items-center justify-between gap-2 shrink-0">
        <span class="text-xs sm:text-sm font-bold text-ink truncate">
          <i class="fa-solid fa-up-right-and-down-left-from-center text-accent mr-1.5"></i>
          ${escapeHTML(title)}
        </span>
        <div class="flex items-center gap-2 shrink-0">
          ${headerExtraHtml}
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-modal-close">
            <i class="fa-solid fa-xmark mr-1"></i> Đóng
          </button>
        </div>
      </div>
      <div class="flex-1 min-h-0 flex flex-col js-vlab-modal-body"></div>
    </div>
  `;

  const close = () => {
    if (activeModalCleanup === cleanup) {
      activeModalCleanup = null;
    }
    cleanup();
  };

  const onKeyDown = (ev) => {
    if (ev.key === 'Escape') close();
  };

  const onBackdropClick = (ev) => {
    if (ev.target === modal) close();
  };

  const cleanup = () => {
    document.removeEventListener('keydown', onKeyDown);
    modal.removeEventListener('click', onBackdropClick);
    if (modal.parentNode) modal.parentNode.removeChild(modal);
  };

  const closeBtn = modal.querySelector('.js-vlab-modal-close');
  if (closeBtn) closeBtn.addEventListener('click', close);
  modal.addEventListener('click', onBackdropClick);
  document.addEventListener('keydown', onKeyDown);

  document.body.appendChild(modal);
  activeModalCleanup = cleanup;

  return {
    modal,
    bodyEl: modal.querySelector('.js-vlab-modal-body'),
    close
  };
}

/**
 * Phóng to khung hiển thị giao diện HTML (sandboxed iframe).
 * @param {Object} options
 * @param {string} [options.title]
 * @param {string} [options.html]
 * @param {string} [options.sandbox]
 */
export function openExpandPreviewModal(options = {}) {
  const title = options.title || 'Xem trước phóng to';
  const sandbox = options.sandbox || 'allow-scripts allow-forms';
  const { bodyEl, close } = createModalShell(title);

  if (bodyEl) {
    bodyEl.innerHTML = `<iframe class="w-full h-full border-0 bg-white flex-1 js-vlab-modal-frame" title="${escapeHTML(title)}" sandbox="${escapeHTML(sandbox)}"></iframe>`;
    const frame = bodyEl.querySelector('.js-vlab-modal-frame');
    if (frame) {
      frame.srcdoc = String(options.html || '');
    }
  }

  return { close };
}

/**
 * Phóng to khung gõ / xem mã nguồn.
 * @param {Object} options
 * @param {string} [options.title]
 * @param {string} [options.value]
 * @param {boolean} [options.readOnly]
 * @param {string} [options.placeholder]
 * @param {string} [options.actionLabel]
 * @param {(val: string) => void} [options.onChange]
 * @param {(val: string) => void} [options.onApply]
 */
export function openExpandCodeModal(options = {}) {
  const title = options.title || 'Trình soạn thảo mã nguồn';
  const readOnly = Boolean(options.readOnly);
  const hasApply = !readOnly && typeof options.onApply === 'function' && options.actionLabel;
  const actionBtnHtml = hasApply
    ? `<button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-vlab-modal-apply">
        <i class="fa-solid fa-play mr-1"></i> ${escapeHTML(options.actionLabel)}
      </button>`
    : '';

  const { modal, bodyEl, close } = createModalShell(title, actionBtnHtml);
  let editorEl = null;

  if (bodyEl) {
    bodyEl.className = 'flex-1 min-h-0 flex flex-col p-3 bg-surface';
    bodyEl.innerHTML = `
      <textarea
        class="bht-vlab-code-textarea flex-1 w-full h-full resize-none js-vlab-modal-editor"
        style="min-height:0;max-height:none;font-size:0.9375rem;line-height:1.6;"
        autocapitalize="off"
        autocomplete="off"
        autocorrect="off"
        spellcheck="false"
        placeholder="${escapeHTML(options.placeholder || '')}"
        ${readOnly ? 'readonly' : ''}
      ></textarea>
    `;
    editorEl = bodyEl.querySelector('.js-vlab-modal-editor');
    if (editorEl) {
      editorEl.value = String(options.value || '');
      if (!readOnly && typeof options.onChange === 'function') {
        editorEl.addEventListener('input', () => {
          options.onChange(editorEl.value);
        });
      }
      setTimeout(() => {
        if (editorEl && typeof editorEl.focus === 'function') editorEl.focus();
      }, 20);
    }
  }

  const applyBtn = modal.querySelector('.js-vlab-modal-apply');
  if (applyBtn && hasApply) {
    applyBtn.addEventListener('click', () => {
      const nextVal = editorEl ? editorEl.value : String(options.value || '');
      close();
      options.onApply(nextVal);
    });
  }

  return { close };
}
