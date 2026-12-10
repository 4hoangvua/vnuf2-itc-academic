// ====================================================================
// BLOCK: CONCEPT (KHÁI NIỆM SIÊU NGẮN, CHỮ LỚN)
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  let interactive = context.isInteractive !== false;
  let acknowledged = Boolean(context.initialDraft && context.initialDraft.acknowledged);

  const lines = Array.isArray(config.lines)
    ? config.lines
    : String(config.summary || config.text || 'Quan sát mô hình trước khi viết code.')
        .split('\n')
        .filter(Boolean);

  const exampleHtml = config.exampleCode
    ? `<pre class="bht-vlab-code-subtitle mt-3">${escapeHTML(config.exampleCode)}</pre>`
    : '';

  const pointsHtml = lines
    .slice(0, 4)
    .map((line) => `<p class="mb-2 last:mb-0">${escapeHTML(line)}</p>`)
    .join('');

  container.innerHTML = `
    <div class="bht-vlab-concept-box">
      ${pointsHtml}
      ${exampleHtml}
    </div>
    ${config.takeaway ? `<div class="bht-vlab-takeaway">${escapeHTML(config.takeaway)}</div>` : ''}
    <div class="flex items-center justify-end">
      <button type="button" class="bht-btn ${acknowledged ? 'bht-btn-success' : 'bht-btn-primary'} bht-btn-md js-concept-ack">
        <i class="fa-solid ${acknowledged ? 'fa-circle-check' : 'fa-lightbulb'}"></i>
        <span>${acknowledged ? 'Đã nắm khái niệm' : escapeHTML(config.ackLabel || 'Đã hiểu')}</span>
      </button>
    </div>
  `;

  const ackBtn = container.querySelector('.js-concept-ack');

  const syncUi = () => {
    if (!ackBtn) return;
    ackBtn.disabled = !interactive;
    ackBtn.className = `bht-btn ${acknowledged ? 'bht-btn-success' : 'bht-btn-primary'} bht-btn-md js-concept-ack`;
    ackBtn.innerHTML = `
      <i class="fa-solid ${acknowledged ? 'fa-circle-check' : 'fa-lightbulb'}"></i>
      <span>${acknowledged ? 'Đã nắm khái niệm' : escapeHTML(config.ackLabel || 'Đã hiểu')}</span>
    `;
  };

  const handleAck = () => {
    if (!interactive) return;
    acknowledged = true;
    syncUi();
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ acknowledged: true });
    }
    if (typeof context.onEmitState === 'function') {
      context.onEmitState({ acknowledged: true });
    }
    if (typeof context.onComplete === 'function') {
      context.onComplete({
        passed: true,
        earnedCoins: Number(context.step && context.step.coins) || 0
      });
    }
  };

  if (ackBtn) {
    ackBtn.addEventListener('click', handleAck);
  }
  syncUi();

  return {
    applyRemoteState(state) {
      if (state && typeof state.acknowledged === 'boolean') {
        acknowledged = state.acknowledged;
        syncUi();
      }
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      syncUi();
    },
    destroy() {
      if (ackBtn) ackBtn.removeEventListener('click', handleAck);
      container.replaceChildren();
    }
  };
}
