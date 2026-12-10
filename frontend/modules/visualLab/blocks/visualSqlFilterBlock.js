// ====================================================================
// BLOCK: VISUAL_SQL_FILTER (THỬ NGHIỆM TRỰC QUAN KIỂU EXCEL <-> SQL)
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';
import { runSqlSession } from '../sqlSandbox.js';
import { renderSqlTableMarkup } from '../sqlWorkbench.js';
import { openExpandPreviewModal, closeActiveExpandModal } from '../expandModal.js';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  let interactive = context.isInteractive !== false;
  const seedSql = String(config.seed_sql || config.seedSql || '');
  const tableName = String(config.table_name || 'SinhVien');
  const presets = Array.isArray(config.presets) ? config.presets : [];
  const columnsCfg = Array.isArray(config.columns) ? config.columns : [];
  const filtersCfg = Array.isArray(config.filters) ? config.filters : [];
  const sortsCfg = Array.isArray(config.sorts) ? config.sorts : [];

  const saved = context.initialDraft || {};
  let selectedPresetKey = saved.presetKey || (presets[0] ? presets[0].key : '');
  const selectedCols = {};
  columnsCfg.forEach((c) => {
    selectedCols[c.key] = saved.selectedCols && saved.selectedCols[c.key] !== undefined ? Boolean(saved.selectedCols[c.key]) : c.default !== false;
  });
  let selectedFilterKey = saved.filterKey || (filtersCfg.find((f) => f.default)?.key || filtersCfg[0]?.key || '');
  let selectedSortKey = saved.sortKey || (sortsCfg.find((s) => s.default)?.key || sortsCfg[0]?.key || '');

  const buildGeneratedQuery = () => {
    if (presets.length > 0) {
      const p = presets.find((item) => item.key === selectedPresetKey) || presets[0];
      return {
        sql: String(p?.sql || `SELECT * FROM ${tableName};`),
        note: String(p?.note || '')
      };
    }

    const activeColKeys = columnsCfg.filter((c) => selectedCols[c.key]).map((c) => c.key);
    const selectClause = activeColKeys.length > 0 ? activeColKeys.join(', ') : '*';
    const filterObj = filtersCfg.find((f) => f.key === selectedFilterKey);
    const sortObj = sortsCfg.find((s) => s.key === selectedSortKey);

    const lines = [`SELECT ${selectClause}`, `FROM ${tableName}`];
    if (filterObj && filterObj.where_sql) lines.push(`WHERE ${filterObj.where_sql}`);
    if (sortObj && sortObj.order_sql) lines.push(`ORDER BY ${sortObj.order_sql}`);
    return {
      sql: `${lines.join('\n')};`,
      note: String(filterObj?.note || sortObj?.note || '')
    };
  };

  container.innerHTML = `
    <div class="bht-vlab-visual-grid">
      <div class="bht-vlab-visual-preview-col min-w-0">
        <div class="bht-vlab-browser-frame flex-1 min-h-0 flex flex-col">
          <div class="bht-vlab-browser-chrome shrink-0 flex items-center gap-1.5">
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="ml-1 truncate">Câu lệnh SQL &amp; Bảng kết quả tức thì</span>
            <button type="button" class="ml-auto bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-preview" title="Phóng to bảng kết quả">
              <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
            </button>
          </div>
          <div class="p-3 border-b border-hairline bg-bg-canvas shrink-0">
            <pre class="bht-vlab-code-subtitle js-vsql-code" style="margin:0;max-height:110px;overflow-y:auto;"></pre>
          </div>
          <div class="bht-vlab-browser-body js-vsql-table-wrap flex-1 min-h-[200px] overflow-auto"></div>
        </div>
        <div class="hidden js-vsql-note p-2.5 rounded-lg border border-hairline text-xs flex items-start gap-2">
          <i class="js-vsql-note-icon fa-solid fa-circle-info mt-0.5 shrink-0"></i>
          <span class="js-vsql-note-text"></span>
        </div>
      </div>

      <div class="flex flex-col gap-3 min-w-0">
        ${
          presets.length > 0
            ? `
          <div>
            <div class="bht-vlab-section-label">Chọn kịch bản thử nghiệm</div>
            <div class="flex flex-col gap-2 js-vsql-presets">
              ${presets
                .map(
                  (p) => `
                <button type="button" class="bht-btn bht-btn-sm justify-start text-left js-vsql-preset-btn" style="white-space:normal;line-height:1.35;height:auto;padding-top:0.5rem;padding-bottom:0.5rem;" data-preset="${escapeHTML(p.key)}">
                  <i class="fa-solid fa-flask mr-1.5 text-xs shrink-0"></i>
                  <span>${escapeHTML(p.label)}</span>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : `
          ${
            columnsCfg.length > 0
              ? `
            <div>
              <div class="bht-vlab-section-label">1. Chọn cột hiển thị (SELECT)</div>
              <div class="flex flex-wrap gap-1.5 js-vsql-cols">
                ${columnsCfg
                  .map(
                    (c) => `
                  <button type="button" class="bht-btn bht-btn-xs js-vsql-col-btn" data-col="${escapeHTML(c.key)}" aria-pressed="${selectedCols[c.key] ? 'true' : 'false'}">
                    ${escapeHTML(c.label || c.key)}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
              : ''
          }
          ${
            filtersCfg.length > 0
              ? `
            <div>
              <div class="bht-vlab-section-label">2. Lọc điều kiện (WHERE ~ Filter Excel)</div>
              <div class="flex flex-col gap-1.5 js-vsql-filters">
                ${filtersCfg
                  .map(
                    (f) => `
                  <button type="button" class="bht-btn bht-btn-xs justify-start text-left js-vsql-filter-btn" style="white-space:normal;line-height:1.35;height:auto;padding-top:0.45rem;padding-bottom:0.45rem;" data-filter="${escapeHTML(f.key)}">
                    ${escapeHTML(f.label)}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
              : ''
          }
          ${
            sortsCfg.length > 0
              ? `
            <div>
              <div class="bht-vlab-section-label">3. Sắp xếp (ORDER BY ~ Sort Excel)</div>
              <div class="flex flex-col gap-1.5 js-vsql-sorts">
                ${sortsCfg
                  .map(
                    (s) => `
                  <button type="button" class="bht-btn bht-btn-xs justify-start text-left js-vsql-sort-btn" style="white-space:normal;line-height:1.35;height:auto;padding-top:0.45rem;padding-bottom:0.45rem;" data-sort="${escapeHTML(s.key)}">
                    ${escapeHTML(s.label)}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
              : ''
          }
        `
        }
      </div>
    </div>

    ${config.highlightRule ? `<div class="bht-vlab-takeaway">${escapeHTML(config.highlightRule)}</div>` : ''}
  `;

  const codeEl = container.querySelector('.js-vsql-code');
  const tableWrapEl = container.querySelector('.js-vsql-table-wrap');
  const noteBoxEl = container.querySelector('.js-vsql-note');
  const noteIconEl = container.querySelector('.js-vsql-note-icon');
  const noteTextEl = container.querySelector('.js-vsql-note-text');
  const expandPreviewBtn = container.querySelector('.js-vlab-expand-preview');

  const presetBtns = Array.from(container.querySelectorAll('.js-vsql-preset-btn'));
  const colBtns = Array.from(container.querySelectorAll('.js-vsql-col-btn'));
  const filterBtns = Array.from(container.querySelectorAll('.js-vsql-filter-btn'));
  const sortBtns = Array.from(container.querySelectorAll('.js-vsql-sort-btn'));

  let lastRenderedMarkup = '';

  const renderAll = () => {
    presetBtns.forEach((b) => {
      const act = b.getAttribute('data-preset') === selectedPresetKey;
      b.classList.toggle('bht-btn-primary', act);
      b.classList.toggle('bht-btn-outline', !act);
      b.disabled = !interactive;
    });
    colBtns.forEach((b) => {
      const k = b.getAttribute('data-col');
      const act = Boolean(selectedCols[k]);
      b.classList.toggle('bht-btn-primary', act);
      b.classList.toggle('bht-btn-outline', !act);
      b.setAttribute('aria-pressed', act ? 'true' : 'false');
      b.disabled = !interactive;
    });
    filterBtns.forEach((b) => {
      const act = b.getAttribute('data-filter') === selectedFilterKey;
      b.classList.toggle('bht-btn-primary', act);
      b.classList.toggle('bht-btn-outline', !act);
      b.disabled = !interactive;
    });
    sortBtns.forEach((b) => {
      const act = b.getAttribute('data-sort') === selectedSortKey;
      b.classList.toggle('bht-btn-primary', act);
      b.classList.toggle('bht-btn-outline', !act);
      b.disabled = !interactive;
    });

    const { sql, note } = buildGeneratedQuery();
    if (codeEl) codeEl.textContent = sql;
    const res = runSqlSession(seedSql, sql);

    if (tableWrapEl) {
      if (!res.ok) {
        lastRenderedMarkup = `<div style="padding:14px;border-radius:10px;background:#fef2f2;color:#991b1b;font-size:13px;border:1px solid #fecaca;"><strong>Phát hiện lỗi CSDL:</strong> ${escapeHTML(res.error)}</div>`;
      } else if (res.columns && res.columns.length > 0) {
        lastRenderedMarkup = renderSqlTableMarkup(res.columns, res.rows);
      } else {
        lastRenderedMarkup = `<div style="padding:14px;border-radius:10px;background:#ecfdf5;color:#065f46;font-size:13px;border:1px solid #a7f3d0;">${escapeHTML(res.message)}</div>`;
      }
      tableWrapEl.innerHTML = lastRenderedMarkup;
    }

    if (noteBoxEl && noteIconEl && noteTextEl) {
      const msg = !res.ok ? res.error : (note || res.message);
      if (msg) {
        noteBoxEl.className = !res.ok
          ? 'js-vsql-note p-2.5 rounded-lg bg-err-soft text-err border border-hairline text-xs flex items-start gap-2'
          : 'js-vsql-note p-2.5 rounded-lg bg-ok-soft text-ok border border-hairline text-xs flex items-start gap-2';
        noteIconEl.className = !res.ok
          ? 'js-vsql-note-icon fa-solid fa-triangle-exclamation mt-0.5 shrink-0'
          : 'js-vsql-note-icon fa-solid fa-circle-check mt-0.5 shrink-0';
        noteTextEl.textContent = msg;
      } else {
        noteBoxEl.className = 'hidden js-vsql-note';
      }
    }
  };

  const emitAndSave = () => {
    const state = {
      presetKey: selectedPresetKey,
      selectedCols: { ...selectedCols },
      filterKey: selectedFilterKey,
      sortKey: selectedSortKey
    };
    if (typeof context.onSaveDraft === 'function') context.onSaveDraft(state);
    if (typeof context.onEmitState === 'function') context.onEmitState(state);
    if (typeof context.onComplete === 'function') {
      context.onComplete({
        passed: true,
        earnedCoins: Number(context.step && context.step.coins) || 0
      });
    }
  };

  const handlePresetClick = (ev) => {
    if (!interactive) return;
    selectedPresetKey = ev.currentTarget.getAttribute('data-preset') || '';
    renderAll();
    emitAndSave();
  };
  const handleColClick = (ev) => {
    if (!interactive) return;
    const k = ev.currentTarget.getAttribute('data-col');
    if (!k) return;
    selectedCols[k] = !selectedCols[k];
    renderAll();
    emitAndSave();
  };
  const handleFilterClick = (ev) => {
    if (!interactive) return;
    selectedFilterKey = ev.currentTarget.getAttribute('data-filter') || '';
    renderAll();
    emitAndSave();
  };
  const handleSortClick = (ev) => {
    if (!interactive) return;
    selectedSortKey = ev.currentTarget.getAttribute('data-sort') || '';
    renderAll();
    emitAndSave();
  };
  const handleExpandPreview = () => {
    const { sql } = buildGeneratedQuery();
    const htmlDoc = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>body{font-family:system-ui,sans-serif;padding:18px;color:#0f172a;background:#fff;}pre{background:#0f172a;color:#e2e8f0;padding:12px;border-radius:8px;overflow-x:auto;font-size:13px;}</style></head><body><pre><code>${escapeHTML(sql)}</code></pre>${lastRenderedMarkup}</body></html>`;
    openExpandPreviewModal({
      title: 'Thử nghiệm SQL trực quan (Phóng to)',
      html: htmlDoc
    });
  };

  presetBtns.forEach((b) => b.addEventListener('click', handlePresetClick));
  colBtns.forEach((b) => b.addEventListener('click', handleColClick));
  filterBtns.forEach((b) => b.addEventListener('click', handleFilterClick));
  sortBtns.forEach((b) => b.addEventListener('click', handleSortClick));
  if (expandPreviewBtn) expandPreviewBtn.addEventListener('click', handleExpandPreview);

  renderAll();

  return {
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      if (typeof state.presetKey === 'string') selectedPresetKey = state.presetKey;
      if (state.selectedCols && typeof state.selectedCols === 'object') {
        Object.keys(selectedCols).forEach((k) => {
          if (state.selectedCols[k] !== undefined) selectedCols[k] = Boolean(state.selectedCols[k]);
        });
      }
      if (typeof state.filterKey === 'string') selectedFilterKey = state.filterKey;
      if (typeof state.sortKey === 'string') selectedSortKey = state.sortKey;
      renderAll();
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      renderAll();
    },
    destroy() {
      closeActiveExpandModal();
      presetBtns.forEach((b) => b.removeEventListener('click', handlePresetClick));
      colBtns.forEach((b) => b.removeEventListener('click', handleColClick));
      filterBtns.forEach((b) => b.removeEventListener('click', handleFilterClick));
      sortBtns.forEach((b) => b.removeEventListener('click', handleSortClick));
      if (expandPreviewBtn) expandPreviewBtn.removeEventListener('click', handleExpandPreview);
      container.replaceChildren();
    }
  };
}
