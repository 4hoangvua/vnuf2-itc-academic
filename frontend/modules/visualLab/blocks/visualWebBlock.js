// ====================================================================
// BLOCK: VISUAL_WEB (MÔ HÌNH TƯƠNG TÁC CÔNG TẮC + CODE PHỤ ĐỀ REALTIME)
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';
import { showToast } from '../../ui.js';
import {
  formatDeliverableContent,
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
  const toggles = Array.isArray(config.toggles) ? config.toggles : [];
  const savedState = (context.initialDraft && context.initialDraft.toggleState) || {};
  const toggleState = {};
  let lastChangedKey = null;

  const inheritedCode =
    config.inherits_from && typeof context.getArtifact === 'function'
      ? context.getArtifact(config.inherits_from)
      : null;
  const hasInherited = typeof inheritedCode === 'string' && inheritedCode.trim().length > 0;
  // viewMode: 'inherited' | 'toggles' | 'custom'
  let viewMode = hasInherited ? 'inherited' : 'toggles';
  let isCodeExpanded = false;

  const deliverable = context.lessonDeliverable || (config.exportable ? { filename: config.filename || 'index.html', mime_type: 'text/html' } : null);
  const displayFilename = String(config.filename || (deliverable && deliverable.filename) || 'index.html');

  toggles.forEach((t) => {
    toggleState[t.key] = savedState[t.key] !== undefined ? Boolean(savedState[t.key]) : Boolean(t.default);
  });

  const buildTogglesDocument = () => {
    const active = toggles.filter((t) => Boolean(toggleState[t.key]));
    const bodyInner = active.map((t) => t.codeSnippet || '').join('\n');
    const baseCss = typeof config.baseCss === 'string' ? config.baseCss.trim() : '';
    const docTitle = String(config.documentTitle || (deliverable && deliverable.title) || displayFilename);
    const wrapClass = typeof config.wrapperClass === 'string' ? config.wrapperClass.trim() : '';
    const wrappedBody = wrapClass ? `  <article class="${escapeHTML(wrapClass)}">\n${bodyInner.split('\n').map((l) => `    ${l}`).join('\n')}\n  </article>` : bodyInner.split('\n').map((l) => `  ${l}`).join('\n');
    return `<!DOCTYPE html>\n<html lang="vi">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${escapeHTML(docTitle)}</title>${baseCss ? `\n  <style>\n${baseCss}\n  </style>` : ''}\n</head>\n<body>\n${wrappedBody}\n</body>\n</html>`;
  };

  let customCode =
    typeof context.initialDraft?.customCode === 'string' && context.initialDraft.customCode.trim()
      ? context.initialDraft.customCode
      : (hasInherited ? inheritedCode : buildTogglesDocument());

  container.innerHTML = `
    <div class="bht-vlab-visual-grid">
      <!-- Cột sân khấu trực quan + Code phụ đề đồng bộ cặp đôi -->
      <div class="bht-vlab-visual-preview-col min-w-0">
        <div class="bht-vlab-browser-frame flex-1 min-h-0 flex flex-col">
          <div class="bht-vlab-browser-chrome shrink-0">
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="ml-1 truncate">${escapeHTML(displayFilename)}</span>
            ${hasInherited ? '<span class="ml-2 bht-badge bht-badge-ok text-[10px] font-mono">Kế thừa bài làm</span>' : ''}
            <button type="button" class="ml-auto bht-btn bht-btn-outline bht-btn-xs js-vlab-expand-preview" title="Phóng to khung xem trước">
              <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
            </button>
          </div>
          <div class="bht-vlab-browser-body js-vlab-visual-preview flex-1 min-h-[240px] overflow-auto flex flex-col"></div>
        </div>

        <div class="shrink-0 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <div class="bht-vlab-section-label js-vlab-code-label mb-0">Mã nguồn sản phẩm tương ứng</div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" class="bht-btn bht-btn-outline bht-btn-xs js-vlab-expand-code" title="Phóng to mã nguồn">
                <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
              </button>
              <button type="button" class="bht-btn bht-btn-outline bht-btn-xs js-vlab-toggle-code">
                <i class="fa-solid fa-code mr-1"></i> <span class="js-vlab-toggle-code-text">Xem mã nguồn</span>
              </button>
            </div>
          </div>
          <pre class="bht-vlab-code-subtitle js-vlab-code-subtitle hidden" style="max-height:180px;overflow-y:auto;"></pre>
          <div class="hidden space-y-2 js-vlab-custom-pane">
            <textarea
              class="bht-vlab-code-textarea js-vlab-custom-editor"
              style="height:160px;min-height:140px;max-height:220px;overflow-y:auto;"
              autocapitalize="off"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              aria-label="Dán mã HTML vào để chạy thử"
              placeholder="Dán mã HTML từ AI hoặc Notepad vào đây rồi bấm Chạy thử..."
            ></textarea>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-custom-reset">
                <i class="fa-solid fa-rotate-left mr-1"></i> Lấy mẫu chuẩn
              </button>
              <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-vlab-custom-run">
                <i class="fa-solid fa-play mr-1"></i> Chạy thử
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Bảng công tắc tương tác 1 chạm + Xuất sản phẩm -->
      <div class="flex flex-col gap-3 min-w-0">
        <div class="bht-card p-2.5 bg-subtle border border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="font-medium text-ink">Chế độ xem:</span>
          <div class="inline-flex flex-wrap gap-1">
            ${hasInherited ? '<button type="button" class="bht-btn bht-btn-xs js-vlab-src-btn" data-src="inherited">Bài của bạn</button>' : ''}
            <button type="button" class="bht-btn bht-btn-xs js-vlab-src-btn" data-src="toggles">Mẫu lắp ghép</button>
            <button type="button" class="bht-btn bht-btn-xs js-vlab-src-btn" data-src="custom">Dán code chạy thử</button>
          </div>
        </div>

        <div>
          <div class="bht-vlab-section-label">Bật / tắt từng thành phần</div>
          <div class="bht-vlab-toggles-list js-vlab-toggles-list"></div>
        </div>

        ${
          deliverable
            ? `
          <div class="bht-card p-3 bg-subtle border border-hairline space-y-2 mt-auto">
            <div class="text-xs font-bold text-ink flex items-center gap-1.5">
              <i class="fa-solid fa-box-archive text-accent"></i>
              <span>Sản phẩm cuối bài: ${escapeHTML(deliverable.title || displayFilename)}</span>
            </div>
            ${deliverable.description ? `<p class="text-[11px] text-ink-secondary">${escapeHTML(deliverable.description)}</p>` : ''}
            <div class="flex flex-wrap gap-2">
              <button type="button" class="bht-btn bht-btn-outline bht-btn-xs js-vlab-copy-deliverable">
                <i class="fa-regular fa-copy mr-1"></i> Sao chép mã nguồn
              </button>
              <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-vlab-download-deliverable">
                <i class="fa-solid fa-download mr-1"></i> Tải ${escapeHTML(displayFilename)}
              </button>
            </div>
            ${
              Array.isArray(config.run_guide) && config.run_guide.length > 0
                ? `
              <div class="border-t border-hairline pt-2 mt-2 space-y-1 text-[11px] text-ink-secondary">
                <div class="font-semibold text-ink flex items-center gap-1.5">
                  <i class="fa-solid fa-circle-play text-accent"></i>
                  <span>Cách chạy tệp ${escapeHTML(displayFilename)} trên máy bạn</span>
                </div>
                <ul class="space-y-1 pl-4 list-disc">
                  ${config.run_guide.map((step) => `<li>${escapeHTML(step)}</li>`).join('')}
                </ul>
              </div>
            `
                : ''
            }
            ${
              typeof config.ai_prompt === 'string' && config.ai_prompt.trim()
                ? `
              <div class="border-t border-hairline pt-2 mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                <span class="font-semibold text-ink flex items-center gap-1.5">
                  <i class="fa-solid fa-wand-magic-sparkles text-accent"></i>
                  <span>Prompt tùy biến thiệp với AI Agent</span>
                </span>
                <button type="button" class="bht-btn bht-btn-outline bht-btn-xs js-vlab-copy-prompt shrink-0">
                  <i class="fa-regular fa-copy mr-1"></i> Sao chép Prompt
                </button>
              </div>
            `
                : ''
            }
          </div>
        `
            : ''
        }
      </div>
    </div>

    ${config.highlightRule ? `<div class="bht-vlab-takeaway">${escapeHTML(config.highlightRule)}</div>` : ''}
  `;

  const previewEl = container.querySelector('.js-vlab-visual-preview');
  const listEl = container.querySelector('.js-vlab-toggles-list');
  const codeEl = container.querySelector('.js-vlab-code-subtitle');
  const codeLabelEl = container.querySelector('.js-vlab-code-label');
  const toggleCodeBtn = container.querySelector('.js-vlab-toggle-code');
  const toggleCodeTextEl = container.querySelector('.js-vlab-toggle-code-text');
  const expandCodeBtn = container.querySelector('.js-vlab-expand-code');
  const expandPreviewBtn = container.querySelector('.js-vlab-expand-preview');
  const customPaneEl = container.querySelector('.js-vlab-custom-pane');
  const customEditorEl = container.querySelector('.js-vlab-custom-editor');
  const customRunBtn = container.querySelector('.js-vlab-custom-run');
  const customResetBtn = container.querySelector('.js-vlab-custom-reset');
  const srcBtns = Array.from(container.querySelectorAll('.js-vlab-src-btn'));
  const copyBtn = container.querySelector('.js-vlab-copy-deliverable');
  const copyPromptBtn = container.querySelector('.js-vlab-copy-prompt');
  const downloadBtn = container.querySelector('.js-vlab-download-deliverable');

  const getCurrentExportCode = () => {
    if (viewMode === 'custom') return customEditorEl ? customEditorEl.value : customCode;
    if (viewMode === 'inherited' && hasInherited) return inheritedCode;
    return buildTogglesDocument();
  };

  const renderPreviewFrame = (htmlSource, titleText) => {
    if (!previewEl) return;
    previewEl.innerHTML = `<iframe class="w-full border-0 rounded js-vlab-inherited-frame" style="flex:1;min-height:240px;height:100%;" title="${escapeHTML(titleText)}" sandbox="allow-scripts allow-forms"></iframe>`;
    const frame = previewEl.querySelector('.js-vlab-inherited-frame');
    if (frame) frame.srcdoc = formatDeliverableContent(htmlSource, deliverable || { filename: displayFilename, mime_type: 'text/html' });
  };

  const openExpandModal = () => {
    openExpandPreviewModal({
      title: `Xem trước phóng to: ${displayFilename}`,
      html: formatDeliverableContent(getCurrentExportCode(), deliverable || { filename: displayFilename, mime_type: 'text/html' })
    });
  };

  const openExpandCode = () => {
    const isCustom = viewMode === 'custom';
    openExpandCodeModal({
      title: isCustom ? `Chỉnh sửa mã nguồn: ${displayFilename}` : `Mã nguồn: ${displayFilename}`,
      value: getCurrentExportCode(),
      readOnly: !isCustom || !interactive,
      placeholder: 'Dán mã HTML từ AI hoặc Notepad vào đây rồi bấm Chạy thử...',
      actionLabel: isCustom && interactive ? 'Chạy thử' : '',
      onChange: (val) => {
        customCode = val;
        if (customEditorEl) customEditorEl.value = val;
      },
      onApply: (val) => {
        customCode = val;
        if (customEditorEl) customEditorEl.value = val;
        handleCustomRun();
      }
    });
  };

  if (listEl) {
    listEl.innerHTML = toggles
      .map((t) => {
        const isOn = Boolean(toggleState[t.key]);
        return `
          <button
            type="button"
            class="bht-vlab-toggle-btn ${isOn ? 'is-on' : ''} js-visual-toggle-btn"
            data-toggle-key="${escapeHTML(t.key)}"
            aria-pressed="${isOn ? 'true' : 'false'}"
            ${interactive ? '' : 'disabled'}
          >
            <span class="truncate">${escapeHTML(t.label)}</span>
            <span class="bht-vlab-switch-track" aria-hidden="true">
              <span class="bht-vlab-switch-thumb"></span>
            </span>
          </button>
        `;
      })
      .join('');
  }

  const renderAll = () => {
    srcBtns.forEach((btn) => {
      const isAct = btn.getAttribute('data-src') === viewMode;
      btn.classList.toggle('bht-btn-primary', isAct);
      btn.classList.toggle('bht-btn-outline', !isAct);
    });

    if (listEl) {
      listEl.querySelectorAll('.js-visual-toggle-btn').forEach((btn) => {
        const key = btn.getAttribute('data-toggle-key');
        const isOn = Boolean(toggleState[key]);
        btn.classList.toggle('is-on', isOn);
        btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        btn.disabled = !interactive;
      });
    }

    const activeToggles = toggles.filter((t) => Boolean(toggleState[t.key]));

    if (previewEl) {
      if (viewMode === 'custom') {
        renderPreviewFrame(customCode, 'Xem trước mã bạn vừa dán');
      } else if (viewMode === 'inherited' && hasInherited) {
        renderPreviewFrame(inheritedCode, 'Xem trước sản phẩm của bạn');
      } else if (activeToggles.length === 0) {
        previewEl.innerHTML = '<div class="text-sm text-slate-400 italic">Hãy bật ít nhất 1 công tắc để hiển thị thẻ HTML...</div>';
      } else {
        previewEl.innerHTML = activeToggles.map((t) => t.renderHtml || '').join('');
      }
    }

    if (codeLabelEl) {
      codeLabelEl.textContent = viewMode === 'custom' ? 'Dán mã HTML vào đây để chạy & kiểm thử trực tiếp' : 'Mã nguồn sản phẩm tương ứng';
    }
    if (toggleCodeBtn) {
      toggleCodeBtn.classList.toggle('hidden', viewMode === 'custom');
    }
    if (toggleCodeTextEl) {
      toggleCodeTextEl.textContent = isCodeExpanded ? 'Thu gọn mã' : 'Xem mã nguồn';
    }
    if (customPaneEl && codeEl) {
      const isCustom = viewMode === 'custom';
      customPaneEl.classList.toggle('hidden', !isCustom);
      codeEl.classList.toggle('hidden', isCustom || !isCodeExpanded);
      if (isCustom && customEditorEl && customEditorEl.value !== customCode) {
        customEditorEl.value = customCode;
      }
    }

    if (codeEl && viewMode !== 'custom') {
      if (viewMode === 'inherited' && hasInherited) {
        codeEl.innerHTML = `<span class="bht-vlab-code-line">${escapeHTML(inheritedCode)}</span>`;
      } else if (activeToggles.length === 0) {
        codeEl.innerHTML = '<span class="bht-vlab-code-line opacity-60">&lt;!-- Chưa có thẻ nào được bật --&gt;</span>';
      } else {
        codeEl.innerHTML = `<span class="bht-vlab-code-line">${escapeHTML(buildTogglesDocument())}</span>`;
      }
    }
  };

  const handleListClick = (ev) => {
    if (!interactive) return;
    const btn = ev.target && ev.target.closest ? ev.target.closest('.js-visual-toggle-btn') : null;
    if (!btn) return;
    const key = btn.getAttribute('data-toggle-key');
    if (!key || !(key in toggleState)) return;

    viewMode = 'toggles';
    toggleState[key] = !toggleState[key];
    lastChangedKey = key;
    renderAll();

    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ toggleState: { ...toggleState }, customCode });
    }
    if (typeof context.onEmitState === 'function') {
      context.onEmitState({ toggleState: { ...toggleState }, lastChangedKey });
    }
    if (toggles.every((t) => toggleState[t.key]) && typeof context.onComplete === 'function') {
      context.onComplete({
        passed: true,
        earnedCoins: Number(context.step && context.step.coins) || 0
      });
    }
  };

  const handleSrcClick = (ev) => {
    const mode = ev.currentTarget.getAttribute('data-src');
    if (mode === 'inherited' || mode === 'toggles' || mode === 'custom') {
      viewMode = mode;
      renderAll();
    }
  };

  const handleCustomRun = () => {
    if (!customEditorEl) return;
    customCode = customEditorEl.value;
    viewMode = 'custom';
    renderPreviewFrame(customCode, 'Xem trước mã bạn vừa dán');
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ toggleState: { ...toggleState }, customCode });
    }
  };

  const handleCustomReset = () => {
    customCode = hasInherited ? inheritedCode : buildTogglesDocument();
    if (customEditorEl) customEditorEl.value = customCode;
    renderPreviewFrame(customCode, 'Xem trước mã bạn vừa dán');
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ toggleState: { ...toggleState }, customCode });
    }
  };

  const handleCopy = async () => {
    const ok = await copyDeliverableCode(getCurrentExportCode(), deliverable || { filename: displayFilename });
    if (ok) {
      showToast('Đã sao chép mã nguồn vào bộ nhớ tạm!', 'success');
      if (copyBtn) {
        const oldHtml = copyBtn.innerHTML;
        copyBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Đã sao chép!';
        setTimeout(() => { copyBtn.innerHTML = oldHtml; }, 1600);
      }
    } else {
      showToast('Trình duyệt chặn sao chép tự động, vui lòng tải file về máy.', 'warning');
    }
  };

  const handleCopyPrompt = async () => {
    const ok = await copyDeliverableCode(String(config.ai_prompt || ''), { filename: 'AI Prompt', mime_type: 'text/plain' });
    if (ok) {
      showToast('Đã sao chép Prompt vào bộ nhớ tạm!', 'success');
      if (copyPromptBtn) {
        const oldHtml = copyPromptBtn.innerHTML;
        copyPromptBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Đã sao chép Prompt!';
        setTimeout(() => { copyPromptBtn.innerHTML = oldHtml; }, 1600);
      }
    } else {
      showToast('Không thể sao chép tự động trên kết nối HTTP hiện tại.', 'warning');
    }
  };

  const handleDownload = () => {
    downloadDeliverableFile(getCurrentExportCode(), deliverable || { filename: displayFilename });
  };

  if (listEl) listEl.addEventListener('click', handleListClick);
  srcBtns.forEach((b) => b.addEventListener('click', handleSrcClick));
  if (toggleCodeBtn) {
    toggleCodeBtn.addEventListener('click', () => {
      isCodeExpanded = !isCodeExpanded;
      renderAll();
    });
  }
  if (expandCodeBtn) expandCodeBtn.addEventListener('click', openExpandCode);
  if (expandPreviewBtn) expandPreviewBtn.addEventListener('click', openExpandModal);
  if (customRunBtn) customRunBtn.addEventListener('click', handleCustomRun);
  if (customResetBtn) customResetBtn.addEventListener('click', handleCustomReset);
  if (copyBtn) copyBtn.addEventListener('click', handleCopy);
  if (copyPromptBtn) copyPromptBtn.addEventListener('click', handleCopyPrompt);
  if (downloadBtn) downloadBtn.addEventListener('click', handleDownload);
  renderAll();

  return {
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      if (state.toggleState && typeof state.toggleState === 'object') {
        Object.keys(toggleState).forEach((k) => {
          if (k in state.toggleState) {
            toggleState[k] = Boolean(state.toggleState[k]);
          }
        });
      }
      lastChangedKey = state.lastChangedKey || null;
      renderAll();
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      renderAll();
    },
    destroy() {
      closeActiveExpandModal();
      if (listEl) listEl.removeEventListener('click', handleListClick);
      container.replaceChildren();
    }
  };
}
