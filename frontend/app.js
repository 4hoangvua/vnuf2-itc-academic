// ====================================================================
// BOOTSTRAP ENTRY POINT (MAIN APP CONTROLLER)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// 1. Tuyệt đối KHÔNG gắn hàm vào global scope (window.*).
// 2. Sử dụng cơ chế Event Delegation tập trung qua Modular Action Registry.
// 3. Kết nối Reactive Store điều phối luồng dữ liệu một chiều.
// ====================================================================

import { APP_VERSION, isMockMode, isAllowedDevHost, migrateAppVersionIfNeeded, getSupabaseClient, callApi } from './services/api.js';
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
import { getBirthdayLive, getBirthdayProjector } from './modules/actions/loaders.js';

function getBirthdayInviteParam() {
  if (typeof window === 'undefined' || !window.location) return '';
  try {
    const searchParams = new URLSearchParams(window.location.search || '');
    const fromSearch = String(searchParams.get('invite') || '').trim().toUpperCase();
    if (fromSearch) return fromSearch;
    const rawHash = String(window.location.hash || '');
    const qIdx = rawHash.indexOf('?');
    if (qIdx >= 0) {
      const hashParams = new URLSearchParams(rawHash.slice(qIdx + 1));
      const fromHash = String(hashParams.get('invite') || '').trim().toUpperCase();
      if (fromHash) return fromHash;
    }
  } catch (_) {}
  return '';
}

function isBirthday2512Route() {
  if (typeof window === 'undefined' || !window.location) return false;
  const rawHash = String(window.location.hash || '').split('?')[0].trim().toLowerCase().replace(/^#\/?/, '').replace(/\/+$/, '');
  if (rawHash === 'birthday-2512') return true;
  if (getBirthdayInviteParam()) return true;
  try {
    const params = new URLSearchParams(window.location.search || '');
    const roomParam = String(params.get('room') || '').trim().toLowerCase();
    if (roomParam === 'birthday-2512' || roomParam === 'birthday_2512') return true;
  } catch (_) {}
  return false;
}

// ====================================================================
// KHỞI ĐỘNG ỨNG DỤNG BẤT ĐỒNG BỘ (APP INITIALIZATION)
// ====================================================================
async function bootstrapApp() {
  console.log('%c[Ban Học Thuật - CLB Tin Học VNUF2] Khởi động ứng dụng (Lazy Route Boot)...', 'color: #0F6256; font-weight: bold; font-size: 14px;');

  // Lưu ngay ý định vào Phòng 25/12 trước mọi thao tác boot/auth để chống mất hash khi redirect hoặc re-render
  if (isBirthday2512Route()) {
    try {
      sessionStorage.setItem('bht_pending_hash', '#birthday-2512');
    } catch (_) {}
  }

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

  // 3. Lắng nghe sự kiện token hết hạn từ api.js để tự động điều hướng về login (bảo toàn #birthday-2512 & đóng modal)
  window.addEventListener('bht_auth_expired', async () => {
    const bdayLiveModal = document.getElementById('modal-birthday-2512-live');
    const bdayProjModal = document.getElementById('modal-birthday-projector');
    const wasInBirthdayRoom = isBirthday2512Route()
      || Boolean(bdayLiveModal && !bdayLiveModal.classList.contains('hidden'))
      || Boolean(bdayProjModal && !bdayProjModal.classList.contains('hidden'));

    if (wasInBirthdayRoom) {
      try { sessionStorage.setItem('bht_pending_hash', '#birthday-2512'); } catch (_) {}
      getBirthdayLive().then((m) => m.closeBirthdayLiveRoom && m.closeBirthdayLiveRoom({ preserveHash: true })).catch(() => {});
      getBirthdayProjector().then((p) => p.closeBirthdayProjector && p.closeBirthdayProjector()).catch(() => {});
    }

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

  // Xử lý mở Phòng Nghi Thức 25/12 từ URL (#birthday-2512 / ?room=birthday-2512) hoặc bht_pending_hash
  let isOpeningBirthdayFromHash = false;
  const tryOpenBirthday2512FromHash = async (userOverride = null) => {
    if (isOpeningBirthdayFromHash) return;
    const user = userOverride || store.getState('user');
    const pendingHash = (() => {
      try { return sessionStorage.getItem('bht_pending_hash') || ''; } catch (_) { return ''; }
    })();
    const isBirthdayHash = isBirthday2512Route() || pendingHash === '#birthday-2512';
    if (!isBirthdayHash) return;

    if (!user) {
      try { sessionStorage.setItem('bht_pending_hash', '#birthday-2512'); } catch (_) {}
      return;
    }

    isOpeningBirthdayFromHash = true;
    try {
      try { sessionStorage.removeItem('bht_pending_hash'); } catch (_) {}
      const viewingAs = Boolean(sessionStorage.getItem('bht_viewing_as_member'));
      if (user.role === 'admin' && !viewingAs) {
        await ensureViewLoaded('admin');
        const p = await getBirthdayProjector();
        if (p && typeof p.openBirthdayProjector === 'function') {
          await p.openBirthdayProjector();
        }
      } else {
        await ensureViewLoaded('member');
        const m = await getBirthdayLive();
        if (m && typeof m.openBirthdayLiveRoom === 'function') {
          await m.openBirthdayLiveRoom();
        }
      }
    } catch (_) {
    } finally {
      setTimeout(() => { isOpeningBirthdayFromHash = false; }, 400);
    }
  };

  // Đăng ký subscribe TRƯỚC authPromise để không bao giờ bỏ lỡ sự kiện user vừa đăng nhập / khôi phục phiên
  store.subscribe('user', (newUser) => {
    if (newUser) {
      setTimeout(() => {
        tryOpenBirthday2512FromHash(newUser);
      }, 150);
    }
  });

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

  // 7a. Đồng bộ chiến dịch sự kiện toàn cục (áp dụng theme cho cả Login, Admin & Member ngay khi boot)
  let birthdayLiveStateFetched = false;
  const syncBirthdayLiveStateOnce = async (campaign) => {
    if (birthdayLiveStateFetched) return;
    const cid = String((campaign && (campaign.campaign_id || campaign.id)) || '').trim().toUpperCase();
    if (cid !== 'BIRTHDAY_2512') return;
    birthdayLiveStateFetched = true;
    try {
      const res = await callApi('getBirthdayLiveState', {}, { skipCache: false });
      if (res && res.success && res.data) {
        store.setState({ birthdayLiveState: res.data });
        const curUser = store.getState('user');
        if (curUser) {
          getGift().then(g => {
            const targetEl = document.getElementById('member-oct20-banner-container');
            if (targetEl && typeof g.renderGift2010Banner === 'function') {
              targetEl.innerHTML = g.renderGift2010Banner(curUser);
            }
          }).catch(() => {});
        }
      }
    } catch (_) {}
  };

  const syncCornerFlowerIfNeeded = (campaign) => {
    const cid = String((campaign && (campaign.campaign_id || campaign.id)) || '').trim().toUpperCase();
    const hasFlower = Boolean(document.getElementById('bht-corner-flower'));
    if (!cid && !hasFlower) return Promise.resolve();
    return getGift().then(g => g.syncCornerFlower()).catch(() => {});
  };

  const syncSnowfallIfNeeded = (campaign) => {
    const cid = String((campaign && (campaign.campaign_id || campaign.id)) || '').trim().toUpperCase();
    const hasSnow = Boolean(document.getElementById('bht-snowfall-2512'));
    if (cid !== 'BIRTHDAY_2512' && !hasSnow) return Promise.resolve();
    return import('./modules/snowfall2512.js')
      .then((m) => m && typeof m.syncSnowfall2512 === 'function' && m.syncSnowfall2512(campaign))
      .catch(() => {});
  };

  store.subscribe('activeCampaign', (campaign) => {
    syncCornerFlowerIfNeeded(campaign);
    syncSnowfallIfNeeded(campaign);
    syncBirthdayLiveStateOnce(campaign);
  });

  // Nếu chưa có activeCampaign (Login / Admin Fast Path), tự tải nhẹ 1 lần từ server để đổi theme ngay
  if (store.getState('activeCampaign') === undefined) {
    callApi('getActiveCampaign', {}, { skipCache: false })
      .then((campRes) => {
        if (campRes && campRes.success) {
          const activeCamp = campRes.data || null;
          store.setState({ activeCampaign: activeCamp });
          const cid = activeCamp ? String(activeCamp.campaign_id || activeCamp.id || 'NONE').trim().toUpperCase() : 'NONE';
          try { localStorage.setItem('bht_active_campaign', cid); } catch (_) {}
          return Promise.all([syncCornerFlowerIfNeeded(activeCamp), syncSnowfallIfNeeded(activeCamp)]);
        }
        return null;
      })
      .catch(() => {});
  } else {
    syncCornerFlowerIfNeeded(store.getState('activeCampaign'));
    syncSnowfallIfNeeded(store.getState('activeCampaign'));
    syncBirthdayLiveStateOnce(store.getState('activeCampaign'));
  }

  // Xử lý mở Phòng Nghi Thức 25/12 cho Thầy Cô / Khách mời qua ?invite=CODE hoặc session khách đã lưu
  const inviteCodeOnUrl = getBirthdayInviteParam();
  if (inviteCodeOnUrl) {
    ensureViewLoaded('member')
      .then(() => getBirthdayLive())
      .then((m) => m && typeof m.openBirthdayLiveAsGuest === 'function' && m.openBirthdayLiveAsGuest(inviteCodeOnUrl))
      .catch(() => {});
  } else if (!cachedRole) {
    try {
      const savedGuestRaw = sessionStorage.getItem('bht_birthday_guest_session');
      if (savedGuestRaw && isBirthday2512Route()) {
        const savedGuest = JSON.parse(savedGuestRaw);
        if (savedGuest && savedGuest.invite_code) {
          ensureViewLoaded('member')
            .then(() => getBirthdayLive())
            .then((m) => m && typeof m.openBirthdayLiveAsGuest === 'function' && m.openBirthdayLiveAsGuest(savedGuest.invite_code))
            .catch(() => {});
        }
      }
    } catch (_) {}
  }

  // Kiểm tra mở Phòng 25/12 ngay sau khi authPromise xong (dự phòng trường hợp user đã có sẵn trong store)
  tryOpenBirthday2512FromHash();

  if (cachedRole || sessionStorage.getItem('bht_arena_reconnect')) {
    getMember().then(m => m.checkAutoReconnectArena()).catch(() => {});
  }

  // 7b. Đăng ký Service Worker PWA (bỏ qua trên file://)
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol !== 'file:') {
    navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(APP_VERSION)}`).catch(() => {});
  }

  // 8. Lắng nghe thay đổi URL Hash cho điều hướng SPA mượt mà
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace(/^#\/?/, '').replace(/\/+$/, '');
    const user = store.getState('user');
    if (hash.toLowerCase() === 'birthday-2512') {
      tryOpenBirthday2512FromHash(user);
      return;
    }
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
      const memberTabs = ['dashboard', 'sessions', 'labs', 'docs'];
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
