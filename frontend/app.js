// ====================================================================
// BOOTSTRAP ENTRY POINT (MAIN APP CONTROLLER)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// 1. Tuyệt đối KHÔNG gắn hàm vào global scope (window.*).
// 2. Sử dụng cơ chế Event Delegation tập trung qua Modular Action Registry.
// 3. Kết nối Reactive Store điều phối luồng dữ liệu một chiều.
// ====================================================================

import { APP_VERSION, isMockMode, isAllowedDevHost, migrateAppVersionIfNeeded, getSupabaseClient } from './services/api.js';
import { ensureViewLoaded } from './services/viewLoader.js';
import {
  store,
  showToast,
  showView,
  initTheme,
  initSidebar,
  attachEventDelegation,
  attachFormDelegation,
  initHorizontalDragScroll
} from './modules/ui.js';
import { checkAuthSession } from './modules/auth.js';
import { initZaloInAppNotice } from './modules/zaloHelper.js';
import {
  CENTRAL_ACTION_MAP,
  CENTRAL_CHANGE_MAP,
  CENTRAL_FORM_MAP,
  setDevBannerRenderer,
  getMember,
  getAdmin,
  getGift
} from './modules/actions/index.js';

// ====================================================================
// KHỞI ĐỘNG ỨNG DỤNG BẤT ĐỒNG BỘ (APP INITIALIZATION)
// ====================================================================
async function bootstrapApp() {
  console.log('%c[Ban Học Thuật - CLB Tin Học VNUF2] Khởi động ứng dụng (Lazy Route Boot)...', 'color: #0F6256; font-weight: bold; font-size: 14px;');

  // 0. Tự động dọn cache cũ khi lên phiên bản mới (giữ nguyên phiên Supabase JWT)
  migrateAppVersionIfNeeded();

  // 1. Khởi tạo theme Dark / Light & Zalo In-App notice
  initTheme();
  initZaloInAppNotice();

  // 2. Gắn kết hệ thống Event Delegation tập trung trên toàn trang (document.body)
  setDevBannerRenderer(renderDevHelperBanner);
  attachEventDelegation(document.body, CENTRAL_ACTION_MAP, 'click');
  attachEventDelegation(document.body, CENTRAL_CHANGE_MAP, 'change');
  attachFormDelegation(document.body, CENTRAL_FORM_MAP);

  // 2b. Tự động đóng Popover Thông báo khi click ra bên ngoài
  document.addEventListener('click', (ev) => {
    const popover = document.getElementById('member-notifications-popover');
    if (!popover || popover.classList.contains('hidden')) return;
    if (popover.contains(ev.target)) return;
    if (ev.target && ev.target.closest && ev.target.closest('[data-action="toggle-member-notifications"]')) return;
    popover.classList.add('hidden');
  });

  // 2c. Đóng modal đang mở gần nhất khi nhấn phím Escape
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    const modals = Array.from(document.querySelectorAll('[id*="modal"]:not(.hidden), [role="dialog"]:not(.hidden)'));
    if (modals.length === 0) return;
    const topModal = modals[modals.length - 1];
    const closeBtn = topModal.querySelector('[data-action^="close-"]');
    if (closeBtn && typeof closeBtn.click === 'function') {
      closeBtn.click();
    } else {
      topModal.classList.add('hidden');
    }
  });

  // 3. Lắng nghe sự kiện token hết hạn từ api.js để tự động điều hướng về login
  window.addEventListener('bht_auth_expired', async () => {
    await ensureViewLoaded('auth');
    showToast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!', 'warning');
    showView('view-bind-account');
  });

  // 4. Lắng nghe sự kiện nạp file & lọc chỉ số cho các ô input[inputmode="numeric"]
  document.body.addEventListener('change', (ev) => {
    if (ev.target && (ev.target.id === 'file-upload-input' || ev.target.id === 'submit-file-input')) {
      getMember().then(m => m.handleFileSelected(ev.target));
    }
  });

  document.body.addEventListener('input', (ev) => {
    const target = ev.target;
    if (!target) return;
    if (target.matches('input[inputmode="numeric"]')) {
      const cleaned = target.value.replace(/\D/g, '');
      if (target.value !== cleaned) {
        target.value = cleaned;
      }
    }
  });

  // 5. Nạp lười duy nhất View cần thiết theo vai trò hiện có (trang Login chỉ nạp auth.html)
  const cachedRole = String(localStorage.getItem('bht_role') || '').trim().toLowerCase();
  const isViewingAsMember = Boolean(sessionStorage.getItem('bht_viewing_as_member'));
  const initialView = (cachedRole === 'admin' && !isViewingAsMember)
    ? 'admin'
    : (cachedRole === 'member' || (cachedRole === 'admin' && isViewingAsMember))
      ? 'member'
      : 'auth';

  const viewLoadPromise = ensureViewLoaded(initialView);
  getSupabaseClient().catch(() => {});
  const authPromise = checkAuthSession();

  await viewLoadPromise;
  initSidebar();
  initHorizontalDragScroll();

  // 6. Hiển thị thanh Dev Helper ở góc phải màn hình phục vụ kiểm thử
  renderDevHelperBanner();

  // 7. Chờ kiểm tra phiên đăng nhập & tự nối lại Đấu trường Realtime hoặc hiệu ứng lễ hội khi rảnh
  await authPromise;
  if (cachedRole) {
    setTimeout(() => {
      getGift().then(g => g.syncCornerFlower()).catch(() => {});
    }, 1200);
  }
  if (cachedRole || sessionStorage.getItem('bht_arena_reconnect')) {
    getMember().then(m => m.checkAutoReconnectArena()).catch(() => {});
  }

  // 7b. Đăng ký Service Worker PWA (bỏ qua trên file://)
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol !== 'file:') {
    navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(APP_VERSION)}`).catch(() => {});
  }

  // 8. Lắng nghe thay đổi URL Hash cho điều hướng SPA mượt mà
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace('#', '');
    const user = store.getState('user');
    if (!hash || !user) return;

    const viewingAsMember = sessionStorage.getItem('bht_viewing_as_member');

    if (user.role === 'admin' && !viewingAsMember) {
      const adminTabs = ['submissions', 'attendance', 'members', 'docs', 'campaigns'];
      if (hash.startsWith('attendance/')) {
        const sid = hash.replace('attendance/', '').trim();
        if (sid) getAdmin().then(a => a.openAdminSessionDetail(sid, false));
      } else if (hash === 'tasks') {
        getAdmin().then(a => a.switchAdminTab('attendance', false));
      } else if (adminTabs.includes(hash)) {
        getAdmin().then(a => a.switchAdminTab(hash, false));
      }
    } else {
      const memberTabs = ['dashboard', 'sessions', 'docs'];
      if (hash.startsWith('sessions/') || hash.startsWith('session/')) {
        const parts = hash.split('/');
        const sid = parts[1];
        const subTab = ['info', 'task', 'quiz'].includes(parts[2]) ? parts[2] : null;
        if (sid) getMember().then(m => m.openMemberSessionDetail(sid, false, subTab));
      } else if (hash === 'tasks') {
        getMember().then(m => m.switchMemberTab('sessions', false));
      } else if (memberTabs.includes(hash)) {
        getMember().then(m => m.switchMemberTab(hash, false));
      }
    }
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapApp);
  } else {
    bootstrapApp();
  }
}

/**
 * Hiển thị thanh Dev Helper nhỏ dưới góc phải màn hình (không che Sidebar và Logout)
 * CHỈ HIỂN THỊ KHI CHẠY Ở MÔI TRƯỜNG DEV ĐƯỢC PHÉP (localhost, 127.0.0.1, file://, anshin28.drayddns.com)
 */
export function renderDevHelperBanner() {
  const isLocal = isAllowedDevHost();

  if (!isLocal) {
    const existing = document.getElementById('dev-mode-indicator');
    if (existing) existing.remove();
    return;
  }

  const isMock = isMockMode();
  const user = store.getState('user');
  const currentMssv = localStorage.getItem('bht_mssv') || (user ? user.mssv : '');
  const isAdmin = currentMssv === '2251120001' || currentMssv === '2251120002' || Boolean(user && user.role === 'admin');
  const isCollapsed = localStorage.getItem('bht_dev_collapsed') === 'true';

  const existingBanner = document.getElementById('dev-mode-indicator');
  if (existingBanner) existingBanner.remove();

  const banner = document.createElement('div');
  banner.id = 'dev-mode-indicator';
  banner.className = 'fixed bottom-20 md:bottom-3 right-3 z-30 text-[11px] bg-surface/95 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-hairline shadow-[var(--shadow-float)] flex items-center gap-2 select-none';

  if (isCollapsed) {
    banner.innerHTML = `
      <div class="flex items-center gap-1.5 cursor-pointer" data-action="toggle-dev-banner-collapse" title="Mở rộng công cụ kiểm thử Dev">
        <span class="w-2 h-2 rounded-full ${isMock ? 'bg-amber-500' : 'bg-emerald-500'} animate-pulse"></span>
        <span class="font-mono text-ink font-semibold">${isMock ? 'Mock' : 'API'}</span>
        <i class="fa-solid fa-up-right-and-down-left-from-center text-[9px] text-ink-muted ml-0.5"></i>
      </div>
    `;
  } else {
    const roleSwitchBtnHtml = `
      <span class="text-hairline">|</span>
      <button data-action="quick-switch-role" class="text-accent hover:underline font-semibold flex items-center gap-1 cursor-pointer" title="Chuyển đổi vai trò kiểm thử tức thì trên cùng cửa sổ này">
        <i class="fa-solid fa-repeat text-[10px]"></i>
        <span>${isAdmin ? 'Xem Member' : 'Xem Admin'}</span>
      </button>
    `;

    const syncClipboardBtnHtml = isMock ? `
      <span class="text-hairline">|</span>
      <button data-action="copy-mock-data" class="text-ink-muted hover:text-ink font-medium text-[10px] flex items-center gap-1" title="Sao chép dữ liệu Mock để dán sang Cửa sổ Ẩn danh">
        <i class="fa-regular fa-copy"></i>
        <span>Copy</span>
      </button>
      <button data-action="paste-mock-data" class="text-ink-muted hover:text-ink font-medium text-[10px] flex items-center gap-1" title="Dán dữ liệu Mock từ Clipboard vào trình duyệt này">
        <i class="fa-solid fa-paste"></i>
        <span>Dán</span>
      </button>
    ` : '';

    banner.innerHTML = `
      <div class="flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full ${isMock ? 'bg-amber-500' : 'bg-emerald-500'} animate-pulse"></span>
        <span class="font-mono text-ink font-semibold">${isMock ? 'Mock' : 'GAS'}</span>
        <button data-action="toggle-dev-mock" class="text-ink-muted hover:text-accent underline text-[10px] ml-0.5 cursor-pointer">
          [${isMock ? 'API' : 'Mock'}]
        </button>
      </div>
      ${roleSwitchBtnHtml}
      ${syncClipboardBtnHtml}
      ${!isAdmin ? `
        <span class="text-hairline">|</span>
        <button data-action="reset-gift-2010" class="text-rose-600 dark:text-rose-400 hover:underline font-semibold text-[10px] flex items-center gap-1 cursor-pointer" title="Đặt lại hộp quà 20/10 để thử mở quà lại từ đầu">
          <span>🎁 Reset Quà</span>
        </button>
      ` : ''}
      <span class="text-hairline">|</span>
      <button data-action="toggle-dev-banner-collapse" class="text-ink-muted hover:text-ink text-[10px] p-0.5" title="Thu nhỏ thanh công cụ">
        <i class="fa-solid fa-minus text-[9px]"></i>
      </button>
    `;
  }

  document.body.appendChild(banner);
}
