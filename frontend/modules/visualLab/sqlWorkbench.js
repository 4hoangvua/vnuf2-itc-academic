// ====================================================================
// SHARED SQL WORKBENCH UI HELPER (TRY_IT_SQL & CHALLENGE_SQL)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { escapeHTML } from '../../utils/dom.js';
import { insertSnippetAtCursor } from './htmlSandbox.js';
import { runSqlSession, evaluateSqlChallenge } from './sqlSandbox.js';
import {
  openExpandPreviewModal,
  openExpandCodeModal,
  closeActiveExpandModal
} from './expandModal.js';

/**
 * Render bảng HTML an toàn từ kết quả truy vấn SQL
 * @param {string[]} columns
 * @param {any[][]} rows
 * @param {string} [emptyText]
 */
export function renderSqlTableMarkup(columns = [], rows = [], emptyText = 'Chưa có dữ liệu trả về.') {
  if (!Array.isArray(columns) || columns.length === 0) {
    return `<div style="padding:16px;font-size:13px;color:#64748b;font-style:italic;">${escapeHTML(emptyText)}</div>`;
  }
  const headHtml = columns
    .map(
      (col) =>
        `<th style="border:1px solid #cbd5e1;padding:7px 10px;background:#f1f5f9;text-align:left;font-family:monospace;font-size:12px;font-weight:700;color:#0f172a;">${escapeHTML(col)}</th>`
    )
    .join('');

  const bodyHtml =
    Array.isArray(rows) && rows.length > 0
      ? rows
          .map(
            (row, rIdx) =>
              `<tr style="background:${rIdx % 2 === 1 ? '#f8fafc' : '#ffffff'};">${columns
                .map((_, idx) => {
                  const val = row[idx];
                  const isNull = val === null || val === undefined;
                  const cellText = isNull ? 'NULL' : String(val);
                  return `<td style="border:1px solid #cbd5e1;padding:6px 10px;font-size:12.5px;color:${isNull ? '#94a3b8' : '#0f172a'};${isNull ? 'font-style:italic;' : ''}">${escapeHTML(cellText)}</td>`;
                })
                .join('')}</tr>`
          )
          .join('')
      : `<tr><td colspan="${columns.length}" style="border:1px solid #cbd5e1;padding:12px;text-align:center;font-size:12px;color:#64748b;font-style:italic;background:#ffffff;">0 dòng khớp điều kiện</td></tr>`;

  return `
    <div style="overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;background:#ffffff;color:#0f172a;">
        <thead><tr>${headHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </div>
  `;
}

/**
 * Render toàn bộ các bảng dữ liệu gốc hiện có trong phiên SQL
 * @param {Array<{name: string, primaryKey: string[], columns: Array<{name: string, type: string, primaryKey: boolean}>, rows: Record<string, any>[]}>} tables
 */
export function renderSchemaTablesMarkup(tables = []) {
  if (!Array.isArray(tables) || tables.length === 0) {
    return '<div style="padding:16px;font-size:13px;color:#64748b;font-style:italic;">Chưa có bảng dữ liệu mẫu nào.</div>';
  }
  return tables
    .map((tbl) => {
      const cols = tbl.columns.map((c) => (c.primaryKey ? `${c.name} (PK)` : c.name));
      const rows = tbl.rows.map((r) => tbl.columns.map((c) => r[c.name]));
      return `
        <div style="margin-bottom:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <span style="font-family:monospace;font-size:12px;font-weight:700;color:#0f172a;">Bảng: ${escapeHTML(tbl.name)}</span>
            <span style="font-size:11px;color:#64748b;">${tbl.rows.length} dòng</span>
          </div>
          ${renderSqlTableMarkup(cols, rows, 'Bảng đang trống')}
        </div>
      `;
    })
    .join('');
}

/**
 * Mount workbench SQL dùng chung cho `try_it_sql` và `challenge_sql`
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 * @param {{ isChallenge?: boolean }} [opts]
 */
export function mountSqlWorkbench(container, config = {}, context = {}, opts = {}) {
  const isChallenge = Boolean(opts.isChallenge);
  let interactive = context.isInteractive !== false;
  const seedSql = String(config.seed_sql || config.seedSql || '');
  const starterCode = String(config.starter_sql || config.starterCode || config.starter_code || 'SELECT * FROM SinhVien;');
  const rawSnippets = Array.isArray(config.quickSnippets)
    ? config.quickSnippets
    : (Array.isArray(config.snippets) ? config.snippets : []);
  const snippets = rawSnippets.map((s) => ({
    label: s.label || '',
    insert: s.insert !== undefined ? s.insert : (s.code || '')
  }));

  const rawCases = Array.isArray(config.test_cases)
    ? config.test_cases
    : (Array.isArray(config.testCases) ? config.testCases : []);
  const testCases = rawCases.length > 0
    ? rawCases.map((tc) => ({ ...tc, description: tc.description || tc.label || 'Kiểm tra SQL' }))
    : (config.expected_sql || config.expectedSql
        ? [{ type: 'result_match', expected_sql: config.expected_sql || config.expectedSql, description: 'Kết quả truy vấn khớp đáp án chuẩn' }]
        : []);

  let currentCode =
    typeof context.initialDraft?.code === 'string'
      ? context.initialDraft.code
      : starterCode;
  let activeRightTab = 'result';
  let lastExec = runSqlSession(seedSql, currentCode);
  let lastResults = Array.isArray(context.initialDraft?.results) ? context.initialDraft.results : null;

  const snippetsHtml = snippets
    .map(
      (s, idx) =>
        `<button type="button" class="bht-vlab-snippet-chip js-snippet-btn" data-snippet-idx="${idx}">${escapeHTML(s.label)}</button>`
    )
    .join('');

  container.innerHTML = `
    <div class="bht-vlab-workbench">
      <div class="bht-vlab-editor-pane">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-mono text-ink-muted">${isChallenge ? 'Trình soạn thảo thử thách SQL' : 'Trình soạn thảo lệnh SQL'}</span>
          <button type="button" class="bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-code" title="Phóng to khung gõ SQL">
            <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
          </button>
        </div>
        ${
          snippets.length > 0
            ? `
          <div class="bht-vlab-snippet-bar js-snippet-bar" aria-label="Chèn nhanh từ khóa SQL">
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
          aria-label="Trình soạn thảo lệnh SQL"
        ></textarea>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-md js-reset-code">
            <i class="fa-solid fa-rotate-left text-xs"></i>
            <span>Khôi phục mẫu</span>
          </button>
          <button type="button" class="bht-btn bht-btn-primary bht-btn-md js-run-sql">
            <i class="fa-solid ${isChallenge ? 'fa-flask-vial' : 'fa-play'} text-xs"></i>
            <span>${isChallenge ? 'Chạy &amp; Chấm điểm' : 'Chạy SQL'}</span>
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-2 min-w-0 min-h-0">
        <div class="bht-vlab-iframe-wrap flex flex-col min-h-0">
          <div class="bht-vlab-browser-chrome shrink-0 flex items-center gap-1.5">
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <span class="bht-vlab-browser-dot"></span>
            <div class="inline-flex items-center gap-1 ml-1">
              <button type="button" class="bht-btn bht-btn-xs bht-btn-primary js-sql-tab-btn" data-sqltab="result">Kết quả SQL</button>
              <button type="button" class="bht-btn bht-btn-xs bht-btn-outline js-sql-tab-btn" data-sqltab="schema">Bảng dữ liệu gốc</button>
            </div>
            <button type="button" class="ml-auto bht-btn bht-btn-outline bht-btn-xs shrink-0 js-vlab-expand-preview" title="Phóng to bảng kết quả">
              <i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i> Phóng to
            </button>
          </div>
          <div class="bht-vlab-browser-body js-sql-output-body flex-1 min-h-[150px] max-h-[260px] overflow-auto bg-white text-slate-900"></div>
        </div>

        <div class="hidden js-sql-status p-2 rounded-lg border border-hairline text-xs flex items-start gap-2">
          <i class="js-sql-status-icon fa-solid fa-circle-info mt-0.5 shrink-0"></i>
          <span class="js-sql-status-msg"></span>
        </div>
      </div>
    </div>

    ${
      isChallenge && testCases.length > 0
        ? `
      <div class="bht-vlab-testcases-wrap space-y-1.5">
        <div class="bht-vlab-section-label">Tiêu chí chấm điểm (${testCases.length} yêu cầu)</div>
        <div class="bht-vlab-testcases js-testcases-list"></div>
        <div class="hidden js-challenge-summary"></div>
      </div>
    `
        : ''
    }

    ${config.hint ? `<div class="bht-vlab-takeaway"><strong class="mr-1">Gợi ý:</strong>${escapeHTML(config.hint)}</div>` : ''}
  `;

  const editorEl = container.querySelector('.js-code-editor');
  const snippetBar = container.querySelector('.js-snippet-bar');
  const resetBtn = container.querySelector('.js-reset-code');
  const runBtn = container.querySelector('.js-run-sql');
  const expandCodeBtn = container.querySelector('.js-vlab-expand-code');
  const expandPreviewBtn = container.querySelector('.js-vlab-expand-preview');
  const tabBtns = Array.from(container.querySelectorAll('.js-sql-tab-btn'));
  const outputEl = container.querySelector('.js-sql-output-body');
  const statusEl = container.querySelector('.js-sql-status');
  const statusIconEl = container.querySelector('.js-sql-status-icon');
  const statusMsgEl = container.querySelector('.js-sql-status-msg');
  const listEl = container.querySelector('.js-testcases-list');
  const summaryEl = container.querySelector('.js-challenge-summary');

  if (editorEl) editorEl.value = currentCode;

  const getActivePaneMarkup = () => {
    if (activeRightTab === 'schema') {
      return renderSchemaTablesMarkup(lastExec.tables || []);
    }
    if (!lastExec.ok) {
      return `<div style="padding:14px;border-radius:10px;background:#fef2f2;color:#991b1b;font-size:13px;border:1px solid #fecaca;"><strong>Chưa chạy được SQL:</strong> ${escapeHTML(lastExec.error || 'Lỗi cú pháp')}</div>`;
    }
    if (lastExec.columns && lastExec.columns.length > 0) {
      return renderSqlTableMarkup(lastExec.columns, lastExec.rows);
    }
    return `<div style="padding:14px;border-radius:10px;background:#ecfdf5;color:#065f46;font-size:13px;border:1px solid #a7f3d0;">${escapeHTML(lastExec.message || 'Thực thi thành công.')}</div>`;
  };

  const renderOutput = () => {
    tabBtns.forEach((btn) => {
      const isAct = btn.getAttribute('data-sqltab') === activeRightTab;
      btn.classList.toggle('bht-btn-primary', isAct);
      btn.classList.toggle('bht-btn-outline', !isAct);
    });
    if (outputEl) {
      outputEl.innerHTML = getActivePaneMarkup();
    }
    if (statusEl && statusIconEl && statusMsgEl) {
      if (!lastExec.ok) {
        statusEl.className = 'js-sql-status p-2.5 rounded-lg bg-err-soft text-err border border-hairline text-xs flex items-start gap-2';
        statusIconEl.className = 'js-sql-status-icon fa-solid fa-triangle-exclamation mt-0.5 shrink-0';
        statusMsgEl.textContent = lastExec.error;
      } else {
        statusEl.className = 'js-sql-status p-2.5 rounded-lg bg-ok-soft text-ok border border-hairline text-xs flex items-start gap-2';
        statusIconEl.className = 'js-sql-status-icon fa-solid fa-circle-check mt-0.5 shrink-0';
        statusMsgEl.textContent = lastExec.message || 'Câu lệnh SQL hợp lệ.';
      }
    }
  };

  const renderTestCases = () => {
    if (!isChallenge || !listEl) return;
    listEl.innerHTML = testCases
      .map((tc, idx) => {
        const res = lastResults && lastResults[idx] ? lastResults[idx] : null;
        const stateClass = res ? (res.passed ? 'is-pass' : 'is-fail') : '';
        const iconClass = res
          ? res.passed
            ? 'fa-circle-check'
            : 'fa-circle-xmark'
          : 'fa-regular fa-circle';
        const detailText = res ? res.detail : 'Chờ chấm điểm';

        return `
          <div class="bht-vlab-testcase-item ${stateClass} overflow-hidden">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <i class="fa-solid ${iconClass} shrink-0"></i>
              <span class="font-medium truncate" title="${escapeHTML(tc.description)}">${escapeHTML(tc.description)}</span>
            </div>
            <span class="text-xs font-mono truncate max-w-[46%] shrink-0 text-right" title="${escapeHTML(detailText)}">${escapeHTML(detailText)}</span>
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
          summaryEl.innerHTML = `<i class="fa-solid fa-trophy"></i><span>Chính xác! Đạt ${passCount}/${testCases.length} tiêu chí.${coins > 0 ? ` Bạn nhận được +${coins} Xu!` : ''}</span>`;
        } else {
          summaryEl.className =
            'js-challenge-summary p-3 rounded-xl bg-warn-soft text-warn border border-hairline text-xs sm:text-sm font-medium flex items-center gap-2';
          summaryEl.innerHTML = `<i class="fa-solid fa-circle-info"></i><span>Đạt ${passCount}/${testCases.length} tiêu chí. Hãy chỉnh lại câu lệnh SQL rồi bấm Chạy &amp; Chấm điểm nhé!</span>`;
        }
      } else {
        summaryEl.className = 'hidden js-challenge-summary';
        summaryEl.replaceChildren();
      }
    }
  };

  const executeSql = (emit = false) => {
    currentCode = editorEl ? editorEl.value : currentCode;
    if (isChallenge) {
      const evaluation = evaluateSqlChallenge(seedSql, currentCode, { ...config, test_cases: testCases });
      lastExec = evaluation.execResult;
      lastResults = evaluation.results;
      renderOutput();
      renderTestCases();
      if (typeof context.onSaveDraft === 'function') {
        context.onSaveDraft({ code: currentCode, results: lastResults });
      }
      if (emit && typeof context.onEmitState === 'function') {
        context.onEmitState({ code: currentCode, results: lastResults });
      }
      if (evaluation.allPassed && typeof context.onComplete === 'function') {
        context.onComplete({
          passed: true,
          earnedCoins: Number(context.step && context.step.coins) || 0
        });
      }
      return;
    }

    lastExec = runSqlSession(seedSql, currentCode);
    renderOutput();
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode });
    }
    if (emit && typeof context.onEmitState === 'function') {
      context.onEmitState({ code: currentCode });
    }
    if (lastExec.ok && typeof context.onComplete === 'function') {
      context.onComplete({
        passed: true,
        earnedCoins: Number(context.step && context.step.coins) || 0
      });
    }
  };

  const syncInteractive = () => {
    if (editorEl) editorEl.disabled = !interactive;
    if (resetBtn) resetBtn.disabled = !interactive;
    if (runBtn) runBtn.disabled = !interactive;
    container.querySelectorAll('.js-snippet-btn').forEach((b) => {
      b.disabled = !interactive;
    });
  };

  const handleInput = () => {
    currentCode = editorEl ? editorEl.value : currentCode;
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode, results: lastResults });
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

  const handleTabClick = (ev) => {
    const btn = ev.currentTarget;
    const tab = btn.getAttribute('data-sqltab');
    if (!tab || tab === activeRightTab) return;
    activeRightTab = tab;
    renderOutput();
  };

  const handleReset = () => {
    if (!interactive || !editorEl) return;
    editorEl.value = starterCode;
    currentCode = starterCode;
    lastResults = null;
    activeRightTab = 'result';
    lastExec = runSqlSession(seedSql, currentCode);
    renderOutput();
    renderTestCases();
    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ code: currentCode, results: null });
    }
  };

  const handleRun = () => {
    if (!interactive) return;
    activeRightTab = 'result';
    executeSql(true);
  };

  const handleExpandCode = () => {
    openExpandCodeModal({
      title: isChallenge ? 'Soạn thảo thử thách SQL (Phóng to)' : 'Soạn thảo lệnh SQL (Phóng to)',
      value: editorEl ? editorEl.value : currentCode,
      readOnly: !interactive,
      actionLabel: interactive ? (isChallenge ? 'Chạy & Chấm điểm' : 'Chạy SQL') : '',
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
    const htmlDoc = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><style>body{font-family:system-ui,sans-serif;padding:18px;color:#0f172a;background:#fff;}</style></head><body>${getActivePaneMarkup()}</body></html>`;
    openExpandPreviewModal({
      title: activeRightTab === 'schema' ? 'Bảng dữ liệu gốc (Phóng to)' : 'Kết quả SQL (Phóng to)',
      html: htmlDoc
    });
  };

  if (editorEl) editorEl.addEventListener('input', handleInput);
  if (snippetBar) snippetBar.addEventListener('click', handleSnippetClick);
  if (resetBtn) resetBtn.addEventListener('click', handleReset);
  if (runBtn) runBtn.addEventListener('click', handleRun);
  if (expandCodeBtn) expandCodeBtn.addEventListener('click', handleExpandCode);
  if (expandPreviewBtn) expandPreviewBtn.addEventListener('click', handleExpandPreview);
  tabBtns.forEach((btn) => btn.addEventListener('click', handleTabClick));

  syncInteractive();
  renderOutput();
  renderTestCases();

  return {
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      if (typeof state.code === 'string') {
        currentCode = state.code;
        if (editorEl) editorEl.value = currentCode;
        lastExec = runSqlSession(seedSql, currentCode);
        if (Array.isArray(state.results)) lastResults = state.results;
        renderOutput();
        renderTestCases();
      }
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      syncInteractive();
    },
    destroy() {
      closeActiveExpandModal();
      if (editorEl) editorEl.removeEventListener('input', handleInput);
      if (snippetBar) snippetBar.removeEventListener('click', handleSnippetClick);
      if (resetBtn) resetBtn.removeEventListener('click', handleReset);
      if (runBtn) runBtn.removeEventListener('click', handleRun);
      if (expandCodeBtn) expandCodeBtn.removeEventListener('click', handleExpandCode);
      if (expandPreviewBtn) expandPreviewBtn.removeEventListener('click', handleExpandPreview);
      tabBtns.forEach((btn) => btn.removeEventListener('click', handleTabClick));
      container.replaceChildren();
    }
  };
}
