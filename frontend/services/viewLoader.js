// ====================================================================
// BỘ TẢI GIAO DIỆN CON ĐỘNG (DYNAMIC VIEW PARTIAL LOADER)
// ====================================================================
// Tự động nạp các file view HTML độc lập từ thư mục views/ vào App Shell.
// Cho phép các thành viên CLB cùng lúc sửa từng file HTML riêng biệt
// mà không bao giờ bị merge conflict trên index.html.
// ====================================================================

import { APP_VERSION } from './api.js';

const VIEW_PATHS = {
  auth: 'views/auth.html',
  member: 'views/member.html',
  admin: 'views/admin.html'
};

const viewCache = new Map();
const inFlightViewRequests = new Map();
const mountedViews = new Set();
const loadedStylesheets = new Set();

/**
 * Nạp lười (Lazy Load) một file CSS chuyên biệt vào <head> một lần duy nhất (chống FOUC & nhẹ trang đầu)
 * @param {string} cssPath Đường dẫn tương đối từ frontend/ (vd: 'css/arena.css')
 */
export function ensureStylesheetLoaded(cssPath) {
  if (!cssPath || typeof document === 'undefined' || !document.head) return;
  const cleanPath = String(cssPath).split('?')[0].trim();
  if (!cleanPath || loadedStylesheets.has(cleanPath)) return;

  const existing = document.querySelector(`link[rel="stylesheet"][href^="${cleanPath}"]`);
  if (existing) {
    loadedStylesheets.add(cleanPath);
    return;
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  const versionSuffix = encodeURIComponent(APP_VERSION || 'v1');
  link.href = `${cleanPath}?v=${versionSuffix}`;
  document.head.appendChild(link);
  loadedStylesheets.add(cleanPath);
}

/**
 * Tải nội dung một file HTML view từ thư mục views/ (có cache trình duyệt theo APP_VERSION)
 * @param {string} viewKey Tên view ('auth' | 'member' | 'admin')
 * @returns {Promise<string>}
 */
export async function fetchViewHtml(viewKey) {
  if (viewCache.has(viewKey)) {
    return viewCache.get(viewKey);
  }
  if (inFlightViewRequests.has(viewKey)) {
    return inFlightViewRequests.get(viewKey);
  }

  const path = VIEW_PATHS[viewKey];
  if (!path) {
    throw new Error(`Đường dẫn view không hợp lệ: "${viewKey}"`);
  }

  const reqPromise = (async () => {
    try {
      const versionSuffix = encodeURIComponent(APP_VERSION || 'v1');
      const response = await fetch(`${path}?v=${versionSuffix}`, { cache: 'default' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} khi tải view "${path}"`);
      }
      const html = await response.text();
      viewCache.set(viewKey, html);
      return html;
    } catch (err) {
      console.error(`Lỗi khi tải view partial [${viewKey}]:`, err);
      throw err;
    } finally {
      inFlightViewRequests.delete(viewKey);
    }
  })();

  inFlightViewRequests.set(viewKey, reqPromise);
  return reqPromise;
}

/**
 * Nạp lười (Lazy Load) duy nhất view được yêu cầu vào #app-root nếu chưa gắn vào DOM
 * @param {'auth'|'member'|'admin'} viewKey
 */
export async function ensureViewLoaded(viewKey) {
  if (viewKey === 'member' || viewKey === 'admin') {
    ensureStylesheetLoaded('css/campaigns.css');
  }
  if (mountedViews.has(viewKey)) return;
  const root = document.getElementById('app-root');
  if (!root) {
    console.error('Không tìm thấy phần tử #app-root trong index.html!');
    return;
  }
  const html = await fetchViewHtml(viewKey);
  if (!mountedViews.has(viewKey)) {
    root.insertAdjacentHTML('beforeend', html);
    mountedViews.add(viewKey);
  }
}

/**
 * Tải tất cả các Views vào container #app-root
 */
export async function loadAllViews() {
  const root = document.getElementById('app-root');
  if (!root) {
    console.error('Không tìm thấy phần tử #app-root trong index.html!');
    return;
  }

  try {
    // Tải song song tất cả các views để tối ưu hóa thời gian mở trang (chỉ tốn ~20ms trên local)
    const [authHtml, memberHtml, adminHtml] = await Promise.all([
      fetchViewHtml('auth'),
      fetchViewHtml('member'),
      fetchViewHtml('admin')
    ]);

    // Chèn vào app-root
    root.innerHTML = `
      <!-- 1. GIAO DIỆN XÁC THỰC MSSV & OTP GMAIL -->
      ${authHtml}

      <!-- 2. CỔNG THÀNH VIÊN BAN HỌC THUẬT -->
      ${memberHtml}

      <!-- 3. CỔNG QUẢN TRỊ VIÊN ADMIN -->
      ${adminHtml}
    `;
    mountedViews.add('auth');
    mountedViews.add('member');
    mountedViews.add('admin');

    console.log('[ViewLoader] Đã nạp thành công 3 view modules vào App Shell.');
  } catch (err) {
    console.error('[ViewLoader] Thất bại khi nạp views:', err);
    root.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-6 text-center">
        <div class="bht-card p-8 max-w-md border-hairline">
          <i class="fa-solid fa-triangle-exclamation text-warn text-3xl mb-3"></i>
          <h3 class="bht-heading-serif text-lg font-bold text-ink">Lỗi nạp thành phần giao diện</h3>
          <p class="text-xs text-ink-muted mt-2">
            Không thể tải các file giao diện con từ thư mục views/. Vui lòng kiểm tra lại Live Server hoặc đường dẫn.
          </p>
          <button data-action="reload-page" class="bht-btn bht-btn-primary bht-btn-sm mt-4">
            <i class="fa-solid fa-rotate-right mr-1"></i> Thử lại
          </button>
        </div>
      </div>
    `;
  }
}

// ====================================================================
// VIEW LIFECYCLE & CLEANUP REGISTRY (CHỐNG MEMORY LEAKS & TIMER LƯU HÀNH)
// ====================================================================

const viewCleanupFns = [];

/**
 * Đăng ký hàm dọn dẹp khi chuyển đổi view (Cleanup Registry)
 * @param {Function} fn Hàm cleanup được gọi khi unmount view hoặc logout
 * @returns {Function} Hàm hủy đăng ký thủ công nếu cần
 */
export function registerViewCleanup(fn) {
  if (typeof fn === 'function') {
    viewCleanupFns.push(fn);
    return () => {
      const idx = viewCleanupFns.indexOf(fn);
      if (idx !== -1) viewCleanupFns.splice(idx, 1);
    };
  }
  return () => {};
}

/**
 * Thực thi toàn bộ các hàm dọn dẹp đã đăng ký
 */
export function runViewCleanup() {
  while (viewCleanupFns.length > 0) {
    const fn = viewCleanupFns.pop();
    try {
      fn();
    } catch (err) {
      console.warn('[ViewLoader] Lỗi khi thực thi cleanup function:', err);
    }
  }
}

