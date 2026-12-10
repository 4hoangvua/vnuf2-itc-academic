// ====================================================================
// ACTION REGISTRY: UI CHUNG, AUTH OTP, ZALO, DEV HELPER & PHÂN TRANG
// ====================================================================

import { isMockMode, toggleMockMode, clearToken, isAllowedDevHost } from '../../services/api.js';
import { store, showToast, hideToast, showView, toggleTheme, toggleSidebar } from '../ui.js';
import {
  handlePasswordLogin,
  handleRequestOtp,
  handleVerifyOtp,
  handleResendOtp,
  handleSetNewPassword,
  handleSkipSetPassword,
  handleChangePassword,
  showResetPasswordFlow,
  backToPasswordLogin,
  backToMssvStep,
  togglePasswordVisibility,
  openChangePasswordModal,
  closeChangePasswordModal,
  handleLogout
} from '../auth.js';
import { handleCopyZaloLink, handleDismissZaloBanner } from '../zaloHelper.js';
import { getPagination } from './loaders.js';

let _devBannerRenderer = () => {};
export function setDevBannerRenderer(fn) {
  if (typeof fn === 'function') _devBannerRenderer = fn;
}

export const UI_ACTIONS = {
  // --- UI CHUNG & THEME ---
  'toggle-theme': (el, ev) => toggleTheme(ev),
  'toggle-sidebar': () => toggleSidebar(),
  'hide-toast': (el) => hideToast(el),
  'show-view': (el, ev, ds) => showView(ds.view || ds.id),
  'reload-page': () => location.reload(),
  'logout': () => handleLogout(),

  // --- HỖ TRỢ TRÌNH DUYỆT ZALO IN-APP (MOBILE) ---
  'copy-zalo-link': () => handleCopyZaloLink(),
  'dismiss-zalo-banner': () => handleDismissZaloBanner(),

  // --- XÁC THỰC TÀI KHOẢN & OTP ---
  'show-reset-password-flow': () => showResetPasswordFlow(),
  'back-to-password-login': () => backToPasswordLogin(),
  'back-to-mssv-step': () => backToMssvStep(),
  'resend-otp': () => handleResendOtp(),
  'skip-set-password': () => handleSkipSetPassword(),
  'toggle-password-visibility': (el) => togglePasswordVisibility(el),
  'open-change-password-modal': () => openChangePasswordModal(),
  'close-change-password-modal': () => closeChangePasswordModal(),

  // --- DEV HELPER ACTIONS ---
  'toggle-dev-mock': () => {
    if (!isAllowedDevHost()) return;
    const next = toggleMockMode();
    showToast(`Đã chuyển sang chế độ: ${next ? 'Mock Data (Local)' : 'Live Google Apps Script'}`, 'info');
    setTimeout(() => location.reload(), 400);
  },
  'quick-switch-role': () => {
    if (!isAllowedDevHost()) return;
    const user = store.getState('user');
    const isAdmin = Boolean(user && user.role === 'admin');
    const targetMssv = isAdmin ? '2351120015' : '2251120001';
    localStorage.setItem('bht_mssv', targetMssv);
    localStorage.removeItem('bht_gender');
    localStorage.removeItem('bht_sex');
    clearToken();
    sessionStorage.clear();
    showToast(`Đang chuyển tài khoản sang ${targetMssv}...`, 'info');
    setTimeout(() => location.reload(), 300);
  },
  'toggle-dev-banner-collapse': () => {
    if (!isAllowedDevHost()) return;
    const isCollapsed = localStorage.getItem('bht_dev_collapsed') === 'true';
    localStorage.setItem('bht_dev_collapsed', (!isCollapsed).toString());
    _devBannerRenderer();
  },
  'copy-mock-data': async () => {
    if (!isAllowedDevHost()) return;
    try {
      const mockStr = localStorage.getItem('bht_mock_store') || '';
      await navigator.clipboard.writeText(mockStr);
      showToast('Đã copy dữ liệu Mock vào Clipboard!', 'success');
    } catch (err) {
      showToast('Không thể copy: ' + err.toString(), 'error');
    }
  },
  'paste-mock-data': async () => {
    if (!isAllowedDevHost()) return;
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.startsWith('{')) {
        showToast('Nội dung clipboard không phải JSON hợp lệ!', 'warning');
        return;
      }
      JSON.parse(text);
      localStorage.setItem('bht_mock_store', text);
      showToast('Đã dán dữ liệu Mock thành công! Đang tải lại...', 'success');
      setTimeout(() => location.reload(), 500);
    } catch (err) {
      showToast('Lỗi đọc clipboard: ' + err.toString(), 'error');
    }
  },

  // --- PHÂN TRANG DANH SÁCH (PAGINATION ACTIONS) ---
  'change-page': (el, ev, ds) => {
    const pid = ds.paginationId || el.getAttribute('data-pagination-id');
    const page = parseInt(ds.page || el.getAttribute('data-page'), 10);
    if (pid && !isNaN(page)) getPagination().then(p => p.setPaginationPage(pid, page));
  },
  'prev-page': (el, ev, ds) => {
    const pid = ds.paginationId || el.getAttribute('data-pagination-id');
    if (pid) getPagination().then(p => p.prevPaginationPage(pid));
  },
  'next-page': (el, ev, ds) => {
    const pid = ds.paginationId || el.getAttribute('data-pagination-id');
    if (pid) getPagination().then(p => p.nextPaginationPage(pid));
  }
};

export const UI_CHANGE_ACTIONS = {
  'change-page-size': (el, ev, ds) => {
    const pid = ds.paginationId || el.getAttribute('data-pagination-id');
    const size = parseInt(el.value, 10);
    if (pid && !isNaN(size)) {
      getPagination().then(p => p.setPaginationPageSize(pid, size));
    }
  },
  'change-page-select': (el, ev, ds) => {
    const pid = ds.paginationId || el.getAttribute('data-pagination-id');
    const page = parseInt(el.value, 10);
    if (pid && !isNaN(page)) {
      getPagination().then(p => p.setPaginationPage(pid, page));
    }
  }
};

export const UI_FORM_ACTIONS = {
  'login-password': (form, ev) => handlePasswordLogin(ev),
  'request-otp': (form, ev) => handleRequestOtp(ev),
  'verify-otp': (form, ev) => handleVerifyOtp(ev),
  'set-new-password': (form, ev) => handleSetNewPassword(ev),
  'change-password': (form, ev) => handleChangePassword(ev)
};
