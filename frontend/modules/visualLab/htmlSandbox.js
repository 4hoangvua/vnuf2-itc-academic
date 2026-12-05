// ====================================================================
// CORE SANDBOX THỰC THI CODE WEB AN TOÀN (HTML / CSS / JS)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// - Cô lập hoàn toàn bằng <iframe sandbox="allow-scripts"> (CẤM allow-same-origin).
// - Giao tiếp qua window.postMessage kèm channelId riêng.
// - Hỗ trợ bắt lỗi runtime thân thiện và chấm testCases DOM bên trong iframe.
// ====================================================================

let sandboxSeq = 0;

function buildSandboxSrcdoc(userCode, channelId) {
  const safeChannel = JSON.stringify(String(channelId));
  const injectedBridge = `<script>
(function() {
  var CHANNEL_ID = ${safeChannel};
  function postToParent(payload) {
    try {
      window.parent.postMessage(Object.assign({ source: 'bht-vlab-sandbox', channelId: CHANNEL_ID }, payload), '*');
    } catch (_) {}
  }

  window.addEventListener('error', function(ev) {
    postToParent({
      type: 'runtime_error',
      message: (ev && ev.message) ? String(ev.message) : 'Lỗi JavaScript không xác định',
      line: ev && ev.lineno ? Number(ev.lineno) : null
    });
  });

  window.addEventListener('unhandledrejection', function(ev) {
    var reason = ev && ev.reason;
    postToParent({
      type: 'runtime_error',
      message: reason && reason.message ? String(reason.message) : String(reason || 'Promise rejection'),
      line: null
    });
  });

  function evaluateCase(tc) {
    var selector = tc && tc.selector ? String(tc.selector) : '';
    var desc = tc && tc.description ? String(tc.description) : selector;
    try {
      if (!selector) {
        return { description: desc, passed: false, detail: 'Thiếu selector kiểm tra' };
      }
      var nodes = Array.from(document.querySelectorAll(selector));
      if (nodes.length === 0) {
        return { description: desc, passed: false, detail: 'Chưa tìm thấy thẻ <' + selector + '>' };
      }
      if (tc.minCount && nodes.length < Number(tc.minCount)) {
        return { description: desc, passed: false, detail: 'Cần ít nhất ' + tc.minCount + ' thẻ <' + selector + '>' };
      }
      if (tc.requireText) {
        var hasText = nodes.some(function(n) { return String(n.textContent || '').trim().length > 0; });
        if (!hasText) {
          return { description: desc, passed: false, detail: 'Thẻ <' + selector + '> đang bị trống nội dung chữ' };
        }
      }
      if (tc.textIncludes) {
        var needle = String(tc.textIncludes).toLowerCase();
        var matchedText = nodes.some(function(n) { return String(n.textContent || '').toLowerCase().indexOf(needle) !== -1; });
        if (!matchedText) {
          return { description: desc, passed: false, detail: 'Nội dung chưa chứa "' + tc.textIncludes + '"' };
        }
      }
      return { description: desc, passed: true, detail: 'Đạt' };
    } catch (err) {
      return { description: desc, passed: false, detail: 'Lỗi kiểm tra: ' + (err && err.message ? err.message : String(err)) };
    }
  }

  window.addEventListener('message', function(ev) {
    var data = ev && ev.data;
    if (!data || data.source !== 'bht-vlab-host' || data.channelId !== CHANNEL_ID) return;
    if (data.type === 'run_tests') {
      var cases = Array.isArray(data.testCases) ? data.testCases : [];
      var results = cases.map(evaluateCase);
      postToParent({ type: 'test_results', requestId: data.requestId, results: results });
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() { postToParent({ type: 'ready' }); });
  } else {
    postToParent({ type: 'ready' });
  }
})();
<\/script>`;

  const baseStyles = `<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 14px;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    color: #0f172a;
    background: #ffffff;
    line-height: 1.5;
  }
  button {
    cursor: pointer;
    padding: 8px 14px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: #0f6256;
    color: #ffffff;
    font-weight: 600;
  }
</style>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${baseStyles}
</head>
<body>
${String(userCode || '')}
${injectedBridge}
</body>
</html>`;
}

/**
 * Tạo runner điều khiển 1 thẻ <iframe sandbox="allow-scripts">
 * @param {HTMLIFrameElement} iframeEl
 * @param {{ onRuntimeError?: (err: { message: string, line: number|null }) => void }} [options]
 */
export function createHtmlSandboxRunner(iframeEl, options = {}) {
  sandboxSeq += 1;
  const channelId = `vlab_${Date.now()}_${sandboxSeq}`;
  const pendingTests = new Map();
  let readyResolvers = [];
  let isReady = false;
  let testReqSeq = 0;

  // Đảm bảo sandbox an toàn tuyệt đối (cho phép script + form, cấm allow-same-origin)
  if (iframeEl && typeof iframeEl.setAttribute === 'function') {
    iframeEl.setAttribute('sandbox', 'allow-scripts allow-forms');
  }

  const handleMessage = (ev) => {
    const data = ev && ev.data;
    if (!data || data.source !== 'bht-vlab-sandbox' || data.channelId !== channelId) return;

    if (data.type === 'ready') {
      isReady = true;
      const resolvers = readyResolvers.slice();
      readyResolvers = [];
      resolvers.forEach((fn) => fn());
      return;
    }

    if (data.type === 'runtime_error') {
      if (typeof options.onRuntimeError === 'function') {
        options.onRuntimeError({
          message: data.message || 'Lỗi khi chạy code trong khung xem trước.',
          line: data.line ?? null
        });
      }
      return;
    }

    if (data.type === 'test_results' && data.requestId) {
      const pending = pendingTests.get(data.requestId);
      if (pending) {
        clearTimeout(pending.timer);
        pendingTests.delete(data.requestId);
        pending.resolve(Array.isArray(data.results) ? data.results : []);
      }
    }
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('message', handleMessage);
  }

  const waitUntilReady = () => {
    if (isReady) return Promise.resolve();
    return new Promise((resolve) => {
      const fallback = setTimeout(resolve, 600);
      readyResolvers.push(() => {
        clearTimeout(fallback);
        resolve();
      });
    });
  };

  const run = (code) => {
    if (!iframeEl) return;
    isReady = false;
    iframeEl.srcdoc = buildSandboxSrcdoc(code, channelId);
  };

  const evaluateTests = async (code, testCases = []) => {
    run(code);
    await waitUntilReady();

    if (!iframeEl || !iframeEl.contentWindow) {
      return testCases.map((tc) => ({
        description: tc.description || tc.selector || 'Test case',
        passed: false,
        detail: 'Không khởi tạo được khung xem trước'
      }));
    }

    testReqSeq += 1;
    const requestId = `tc_${testReqSeq}`;

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pendingTests.delete(requestId);
        resolve(
          testCases.map((tc) => ({
            description: tc.description || tc.selector || 'Test case',
            passed: false,
            detail: 'Quá thời gian phản hồi từ sandbox'
          }))
        );
      }, 1500);

      pendingTests.set(requestId, { resolve, timer });
      iframeEl.contentWindow.postMessage(
        {
          source: 'bht-vlab-host',
          channelId,
          type: 'run_tests',
          requestId,
          testCases
        },
        '*'
      );
    });
  };

  const destroy = () => {
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('message', handleMessage);
    }
    pendingTests.forEach((p) => clearTimeout(p.timer));
    pendingTests.clear();
    readyResolvers = [];
  };

  return { run, evaluateTests, destroy };
}

/**
 * Hàm tiện ích chèn snippet vào vị trí con trỏ của textarea trên mobile/desktop
 * @param {HTMLTextAreaElement} textarea
 * @param {string} snippet
 */
export function insertSnippetAtCursor(textarea, snippet) {
  if (!textarea) return '';
  const value = textarea.value || '';
  const cleanSnippet = String(snippet || '');
  const trimmed = cleanSnippet.trim();

  // Nếu đang ở tài liệu HTML đầy đủ và con trỏ chưa chọn vùng cụ thể, tự chèn <style> trước </head> hoặc thẻ HTML trước </body>
  const atBoundary =
    !Number.isFinite(textarea.selectionStart) ||
    textarea.selectionStart === textarea.selectionEnd &&
    (textarea.selectionStart === 0 || textarea.selectionStart === value.length);

  if (atBoundary) {
    if (/^<style[\s>]/i.test(trimmed)) {
      const headClose = value.search(/<\/head>/i);
      if (headClose !== -1) {
        const insertStr = `  ${trimmed}\n`;
        const nextVal = value.slice(0, headClose) + insertStr + value.slice(headClose);
        textarea.value = nextVal;
        const nextPos = headClose + insertStr.length;
        if (typeof textarea.setSelectionRange === 'function') {
          textarea.focus();
          textarea.setSelectionRange(nextPos, nextPos);
        }
        return nextVal;
      }
    } else if (/^<[a-z]/i.test(trimmed)) {
      const bodyClose = value.search(/<\/body>/i);
      if (bodyClose !== -1) {
        const insertStr = `  ${trimmed}\n`;
        const nextVal = value.slice(0, bodyClose) + insertStr + value.slice(bodyClose);
        textarea.value = nextVal;
        const nextPos = bodyClose + insertStr.length;
        if (typeof textarea.setSelectionRange === 'function') {
          textarea.focus();
          textarea.setSelectionRange(nextPos, nextPos);
        }
        return nextVal;
      }
    }
  }

  const start = Number.isFinite(textarea.selectionStart) ? textarea.selectionStart : value.length;
  const end = Number.isFinite(textarea.selectionEnd) ? textarea.selectionEnd : value.length;
  const nextVal = value.slice(0, start) + cleanSnippet + value.slice(end);
  textarea.value = nextVal;
  const nextPos = start + cleanSnippet.length;
  if (typeof textarea.setSelectionRange === 'function') {
    textarea.focus();
    textarea.setSelectionRange(nextPos, nextPos);
  }
  return nextVal;
}

/**
 * Chuẩn hóa nội dung xuất file sản phẩm cuối bài theo deliverable của bài học
 * @param {string} rawCode
 * @param {{ filename?: string, mime_type?: string, title?: string }} [deliverable]
 */
export function formatDeliverableContent(rawCode, deliverable = {}) {
  const code = String(rawCode || '').trim();
  const mime = String(deliverable.mime_type || 'text/html').toLowerCase();
  if (mime === 'text/html' && !/<!doctype\s+html/i.test(code)) {
    const title = String(deliverable.title || 'Sản phẩm Phòng Lab VNUF2').replace(/</g, '&lt;');
    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body>
${code}
</body>
</html>
`;
  }
  return code;
}

/**
 * Tải xuống file sản phẩm cuối bài từ trình duyệt
 * @param {string} rawCode
 * @param {{ filename?: string, mime_type?: string, title?: string }} [deliverable]
 */
export function downloadDeliverableFile(rawCode, deliverable = {}) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
  const filename = String(deliverable.filename || 'index.html').trim() || 'index.html';
  const mime = String(deliverable.mime_type || 'text/html').trim() || 'text/plain';
  const content = formatDeliverableContent(rawCode, deliverable);
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * Sao chép mã nguồn sản phẩm cuối bài vào clipboard
 * @param {string} rawCode
 * @param {{ filename?: string, mime_type?: string, title?: string }} [deliverable]
 */
export async function copyDeliverableCode(rawCode, deliverable = {}) {
  const content = formatDeliverableContent(rawCode, deliverable);
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(content);
      return true;
    } catch (_) {}
  }

  // Fallback cho môi trường HTTP (vd: LAN / DDNS) nơi navigator.clipboard bị trình duyệt khóa
  if (typeof document !== 'undefined' && document.body) {
    try {
      const ta = document.createElement('textarea');
      ta.value = content;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const copied = typeof document.execCommand === 'function' && document.execCommand('copy');
      ta.remove();
      if (copied) return true;
    } catch (_) {}
  }
  return false;
}
