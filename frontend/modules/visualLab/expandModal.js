// ====================================================================
// SHARED EXPAND MODAL (PHÓNG TO KHUNG GÕ CODE & KHUNG XEM TRƯỚC)
// Dùng chung cho mọi block có trình soạn thảo hoặc khung hiển thị HTML.
// ====================================================================

import { escapeHTML } from '../../utils/dom.js';

let activeModalCleanup = null;
let modalSeq = 0;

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

function isPointerOutsideDialog(ev, dialogEl) {
  const rect = dialogEl.getBoundingClientRect();
  return (
    ev.clientX < rect.left
    || ev.clientX > rect.right
    || ev.clientY < rect.top
    || ev.clientY > rect.bottom
  );
}

function createModalShell(title, headerExtraHtml = '') {
  closeActiveExpandModal();

  const titleId = `bht-vlab-expand-title-${++modalSeq}`;
  const modal = document.createElement('dialog');
  modal.className = 'bht-vlab-expand-dialog';
  modal.setAttribute('closedby', 'any');
  modal.setAttribute('aria-labelledby', titleId);
  modal.innerHTML = `
    <div class="w-full h-full bg-surface border border-hairline rounded-xl shadow-2xl flex flex-col overflow-hidden bht-vlab-modal-card">
      <div class="px-4 py-2.5 bg-subtle border-b border-hairline flex items-center justify-between gap-2 shrink-0">
        <h1 id="${titleId}" class="text-xs sm:text-sm font-bold text-ink truncate m-0">
          <i class="fa-solid fa-up-right-and-down-left-from-center text-accent mr-1.5"></i>
          ${escapeHTML(title)}
        </h1>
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

  let cleaned = false;
  let pressedOutside = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (activeModalCleanup === cleanup) {
      activeModalCleanup = null;
    }
    if (modal.open && typeof modal.close === 'function') {
      modal.close();
    }
    if (modal.parentNode) {
      modal.parentNode.removeChild(modal);
    }
  };

  const close = () => {
    if (modal.open && typeof modal.close === 'function') {
      modal.close();
    } else {
      cleanup();
    }
  };

  modal.addEventListener('close', cleanup);

  // Fallback light-dismiss cho trình duyệt chưa hỗ trợ thuộc tính closedby (ví dụ Safari)
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    modal.addEventListener('pointerdown', (ev) => {
      pressedOutside = isPointerOutsideDialog(ev, modal);
    });
    modal.addEventListener('pointerup', (ev) => {
      if (pressedOutside && isPointerOutsideDialog(ev, modal)) {
        close();
      }
      pressedOutside = false;
    });
  }

  const closeBtn = modal.querySelector('.js-vlab-modal-close');
  if (closeBtn) closeBtn.addEventListener('click', close);

  document.body.appendChild(modal);
  if (typeof modal.showModal === 'function') {
    modal.showModal();
  } else {
    modal.setAttribute('open', '');
  }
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
