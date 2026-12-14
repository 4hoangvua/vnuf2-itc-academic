// ====================================================================
// MODULE ĐIỀU KHIỂN GIAO DIỆN & TRẠNG THÁI (UI CONTROLLER)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

// Tái xuất (Re-export) từ Reactive Store
export { store, getState, setState, subscribe, appState } from './store.js';

// Tái xuất (Re-export) từ DOM Utils
export {
  escapeHTML,
  escapeHtml,
  isIdEqual,
  showToast,
  hideToast,
  showGlobalLoading,
  hideGlobalLoading,
  showFormError,
  clearFormError,
  setButtonLoading,
  withButtonLock,
  setFormDisabled,
  setFormDisabled as setFormControlsDisabled,
  attachEventDelegation,
  attachFormDelegation,
  diffRenderList,
  patchHTML,
  formatForDateTimeLocal,
  normalizeDateTimeToVN,
  initHorizontalDragScroll,
  copyTextToClipboard,
  $,
  $$
} from '../utils/dom.js';

export { registerViewCleanup, runViewCleanup } from '../services/viewLoader.js';
export {
  buildDriveFolderUrl,
  getSessionAttendeeMssvs,
  getMemberCoins
} from '../services/api/apiHelpers.js';
import { runViewCleanup } from '../services/viewLoader.js';
import { store } from './store.js';

// Khóa thao tác UI chống spam click (Liên kết với Store.uiLocks)
export const uiActionLocks = store.getState('uiLocks');

// Trạng thái nội bộ quản lý timer & listener (module-scoped, không dùng window.*)
let _themeIconTimer = null;
let _sidebarToggleTimer = null;
let _sidebarResizeTimer = null;
let _sidebarResizeBound = false;
const _modalCloseTimers = new WeakMap();

/**
 * Kiểm tra người dùng có bật chế độ giảm chuyển động (Reduced Motion) hay không
 */
function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Chuyển đổi màn hình chính (App Shell view routing)
 */
export function showView(viewId) {
  // Dọn dẹp tài nguyên (timers, listeners) của view trước đó
  runViewCleanup();

  const views = [
    'view-unauthenticated',
    'view-bind-account',
    'view-member',
    'view-admin'
  ];

  views.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === viewId) {
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });

  // Đồng bộ vị trí thanh chỉ báo sidebar & cuộn đầu trang trong rAF để tránh Forced Reflow sau khi đổi view
  const finalizeViewSwitch = () => {
    syncSidebarIndicator();
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function' && (window.scrollY || 0) > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(finalizeViewSwitch);
  } else {
    finalizeViewSwitch();
  }
}

/**
 * Đồng bộ thẻ <meta name="color-scheme"> theo theme hiện tại
 */
function syncColorSchemeMeta(value) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = value;
  }
}

/**
 * Áp dụng theme vào DOM và lưu vào localStorage
 */
function applyTheme(theme, persist = true) {
  if (typeof document === 'undefined') return;
  const normalized = theme === 'dark' ? 'dark' : 'light';
  if (normalized === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  document.documentElement.setAttribute('data-theme', normalized);
  syncColorSchemeMeta(normalized);
  if (persist && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem('bht_theme', normalized);
    } catch (_) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }
  updateThemeIcons(normalized);
}

/**
 * Kích hoạt hiệu ứng xoay mượt cho icon Mặt trăng/Mặt trời
 */
function triggerThemeIconRotation() {
  if (typeof document === 'undefined' || prefersReducedMotion()) return;
  const icons = document.querySelectorAll('.js-theme-icon');
  if (!icons.length) return;

  icons.forEach(icon => icon.classList.add('is-rotating'));
  if (_themeIconTimer) clearTimeout(_themeIconTimer);
  _themeIconTimer = setTimeout(() => {
    document.querySelectorAll('.js-theme-icon.is-rotating').forEach(icon => {
      icon.classList.remove('is-rotating');
    });
    _themeIconTimer = null;
  }, 260);
}

/**
 * Tính tọa độ tâm hiệu ứng View Transition khi chuyển theme
 */
function getThemeTransitionOrigin(event) {
  const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1024;
  if (
    event
    && typeof event.clientX === 'number'
    && typeof event.clientY === 'number'
    && (event.clientX !== 0 || event.clientY !== 0)
  ) {
    return { x: event.clientX, y: event.clientY };
  }

  const targetEl = event && (event.currentTarget || event.target);
  if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
    const rect = targetEl.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
    }
  }

  return { x: Math.max(0, vw - 32), y: 28 };
}

/**
 * Bật/tắt Giao diện Sáng/Tối (Dark/Light Theme) có hỗ trợ View Transitions API
 * @param {Event|null} [event=null]
 */
export function toggleTheme(event = null) {
  if (typeof document === 'undefined') return;
  const isDark = document.documentElement.classList.contains('dark');
  const nextTheme = isDark ? 'light' : 'dark';

  const canUseViewTransition = typeof document.startViewTransition === 'function'
    && !prefersReducedMotion();

  if (canUseViewTransition) {
    const { x, y } = getThemeTransitionOrigin(event);
    const vw = typeof window !== 'undefined' ? window.innerWidth : 0;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 0;
    const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));

    try {
      const transition = document.startViewTransition(() => {
        applyTheme(nextTheme);
        triggerThemeIconRotation();
      });

      if (transition && transition.ready && typeof transition.ready.then === 'function') {
        transition.ready.then(() => {
          try {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`
                ]
              },
              {
                duration: 420,
                easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
                pseudoElement: '::view-transition-new(root)'
              }
            );
          } catch (_) {
            // Bỏ qua nếu trình duyệt không hỗ trợ pseudoElement animation
          }
        }).catch(() => {});
      }
      return;
    } catch (_) {
      // Fallback an toàn phía dưới
    }
  }

  applyTheme(nextTheme);
  triggerThemeIconRotation();
}

let _themeStorageListenerBound = false;

/**
 * Khởi tạo Theme theo thiết lập đã lưu hoặc System Preference
 */
export function initTheme() {
  if (typeof document === 'undefined') return;
  let saved = null;
  if (typeof localStorage !== 'undefined') {
    try {
      saved = localStorage.getItem('bht_theme');
    } catch (_) {
      saved = null;
    }
  }
  const prefersDark = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved ? saved : (prefersDark ? 'dark' : 'light');

  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  document.documentElement.setAttribute('data-theme', theme);
  syncColorSchemeMeta(saved === 'dark' || saved === 'light' ? saved : 'light dark');
  updateThemeIcons(theme);

  if (!_themeStorageListenerBound && typeof window !== 'undefined') {
    _themeStorageListenerBound = true;
    window.addEventListener('storage', (ev) => {
      if (ev.key !== 'bht_theme') return;
      if (ev.newValue === 'dark' || ev.newValue === 'light') {
        applyTheme(ev.newValue, false);
      } else {
        const osDark = typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-color-scheme: dark)').matches;
        applyTheme(osDark ? 'dark' : 'light', false);
        syncColorSchemeMeta('light dark');
      }
    });
  }
}

/**
 * Cập nhật biểu tượng và nhãn theme trên thanh điều hướng
 */
function updateThemeIcons(theme) {
  const icons = document.querySelectorAll('.js-theme-icon');
  const labels = document.querySelectorAll('.js-theme-label');

  icons.forEach(icon => {
    if (theme === 'dark') {
      icon.className = 'fa-solid fa-sun js-theme-icon text-amber-400';
    } else {
      icon.className = 'fa-solid fa-moon js-theme-icon';
    }
  });

  labels.forEach(label => {
    label.textContent = theme === 'dark' ? 'Sáng' : 'Tối';
  });
}

/**
 * Đảm bảo mọi `.bht-sidebar nav` đều có 1 phần tử `.bht-sidebar-indicator` duy nhất
 */
function ensureSidebarIndicators(scope = document) {
  if (!scope || typeof scope.querySelectorAll !== 'function') return [];
  const navs = scope.querySelectorAll('.bht-sidebar nav');
  navs.forEach(nav => {
    if (!nav.querySelector('.bht-sidebar-indicator')) {
      const indicator = document.createElement('div');
      indicator.className = 'bht-sidebar-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      indicator.style.opacity = '0';
      nav.prepend(indicator);
    }
  });
  return Array.from(navs);
}

/**
 * Đồng bộ vị trí & chiều cao của thanh chỉ báo trượt (`.bht-sidebar-indicator`) theo mục đang active
 * @param {Document|HTMLElement} [scope=document]
 */
export function syncSidebarIndicator(scope = typeof document !== 'undefined' ? document : null) {
  if (!scope || typeof scope.querySelectorAll !== 'function') return;
  const navs = ensureSidebarIndicators(scope);
  if (!navs.length) return;

  // Pha 1 (Read): đo toàn bộ kích thước trước để tránh layout thrashing
  const measurements = navs.map(nav => {
    const indicator = nav.querySelector('.bht-sidebar-indicator');
    if (!indicator) return null;

    const activeItem = nav.querySelector('.bht-nav-item.active');
    const isVisible = Boolean(
      activeItem
      && activeItem.offsetHeight > 0
      && (typeof nav.getClientRects !== 'function' || nav.getClientRects().length > 0)
    );

    if (!isVisible) {
      return { indicator, isVisible: false, top: 0, height: 0 };
    }

    return {
      indicator,
      isVisible: true,
      top: activeItem.offsetTop,
      height: activeItem.offsetHeight
    };
  });

  // Pha 2 (Write): áp dụng style hàng loạt
  measurements.forEach(item => {
    if (!item) return;
    if (!item.isVisible) {
      item.indicator.style.opacity = '0';
      return;
    }
    item.indicator.style.transform = `translateY(${item.top}px)`;
    item.indicator.style.height = `${item.height}px`;
    item.indicator.style.opacity = '1';
  });
}

/**
 * Thu nhỏ hoặc mở rộng Sidebar trên Desktop
 */
export function toggleSidebar() {
  if (typeof document === 'undefined') return;
  const sidebars = document.querySelectorAll('.bht-sidebar');
  if (!sidebars.length) return;
  const isCurrentlyCollapsed = sidebars[0].classList.contains('is-collapsed');
  const nextCollapsed = !isCurrentlyCollapsed;

  sidebars.forEach(sb => {
    if (nextCollapsed) {
      sb.classList.add('is-collapsed');
    } else {
      sb.classList.remove('is-collapsed');
    }
  });

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('bht_sidebar_collapsed', nextCollapsed ? 'true' : 'false');
  }
  updateSidebarToggleIcons(nextCollapsed);
  syncSidebarIndicator();

  if (_sidebarToggleTimer) clearTimeout(_sidebarToggleTimer);
  _sidebarToggleTimer = setTimeout(() => {
    syncSidebarIndicator();
    _sidebarToggleTimer = null;
  }, 240);
}

/**
 * Khởi tạo trạng thái Sidebar theo thiết lập lưu trong LocalStorage
 */
export function initSidebar() {
  if (typeof document === 'undefined') return;
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem('bht_sidebar_collapsed') === 'true';
  const sidebars = document.querySelectorAll('.bht-sidebar');
  sidebars.forEach(sb => {
    if (saved) {
      sb.classList.add('is-collapsed');
    } else {
      sb.classList.remove('is-collapsed');
    }
  });
  updateSidebarToggleIcons(saved);

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      syncSidebarIndicator();
      syncAllTabGroupIndicators(document, { instant: true });
    });
  } else {
    syncSidebarIndicator();
  }

  if (!_sidebarResizeBound && typeof window !== 'undefined') {
    _sidebarResizeBound = true;
    window.addEventListener('resize', () => {
      if (_sidebarResizeTimer) clearTimeout(_sidebarResizeTimer);
      _sidebarResizeTimer = setTimeout(() => {
        syncSidebarIndicator();
        syncMobileNavIndicator();
        syncAllTabGroupIndicators(document, { instant: true });
        _sidebarResizeTimer = null;
      }, 120);
    }, { passive: true });
  }
}

/**
 * Đồng bộ thanh trượt chỉ báo active trên Mobile Bottom Tab Bar (`.bht-mobile-nav`)
 * @param {Document|HTMLElement} [scope=document]
 */
export function syncMobileNavIndicator(scope = typeof document !== 'undefined' ? document : null) {
  if (!scope || typeof scope.querySelectorAll !== 'function') return;
  const navs = scope.querySelectorAll('.bht-mobile-nav');
  navs.forEach(nav => {
    let indicator = nav.querySelector('.bht-mobile-nav-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'bht-mobile-nav-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      indicator.style.opacity = '0';
      nav.prepend(indicator);
    }

    const activeBtn = nav.querySelector('.is-active, [aria-current="page"]');
    const isVisible = Boolean(
      activeBtn
      && activeBtn.offsetWidth > 0
      && (typeof nav.getClientRects !== 'function' || nav.getClientRects().length > 0)
    );

    if (!isVisible) {
      indicator.style.opacity = '0';
      return;
    }

    const pad = Math.min(18, Math.max(8, activeBtn.offsetWidth * 0.22));
    const width = Math.max(24, activeBtn.offsetWidth - pad * 2);
    const left = activeBtn.offsetLeft + (activeBtn.offsetWidth - width) / 2;
    indicator.style.width = `${width}px`;
    indicator.style.transform = `translateX(${left}px)`;
    indicator.style.opacity = '1';
  });
}

/**
 * Cuộn êm nút sub-tab đang chọn vào giữa khung nhìn ngang (CHỈ cuộn khi thanh tab thực sự tràn ngang, tuyệt đối không làm nhảy scroll trang dọc)
 * @param {HTMLElement|null} btnEl
 */
export function scrollSubTabIntoView(btnEl) {
  if (!btnEl || !btnEl.parentElement) return;
  const container = btnEl.closest('.bht-tab-group, [data-drag-scroll]') || btnEl.parentElement;
  if (!container || typeof container.scrollTo !== 'function') return;
  // Nếu thanh tab không bị tràn ngang thì không cuộn để tránh giật layout
  if (container.scrollWidth <= container.clientWidth + 4) return;
  const targetLeft = Math.max(
    0,
    Math.min(
      container.scrollWidth - container.clientWidth,
      btnEl.offsetLeft - (container.clientWidth - btnEl.offsetWidth) / 2
    )
  );
  if (Math.abs(container.scrollLeft - targetLeft) < 2) return;
  try {
    container.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth'
    });
  } catch (_) {
    container.scrollLeft = targetLeft;
  }
}

/**
 * Đồng bộ thanh trượt pill (`.bht-tab-indicator`) cho một `.bht-tab-group`
 * @param {HTMLElement|null} groupEl
 * @param {{ instant?: boolean, scrollActive?: boolean }} [options={}]
 */
export function syncTabGroupIndicator(groupEl, options = {}) {
  if (!groupEl || typeof groupEl.querySelector !== 'function') return;
  const activeBtn = groupEl.querySelector('.bht-tab-btn.active');

  let indicator = groupEl.querySelector(':scope > .bht-tab-indicator');
  if (!indicator) {
    indicator = document.createElement('div');
    indicator.className = 'bht-tab-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    indicator.style.opacity = '0';
    groupEl.prepend(indicator);
  }

  const isVisible = Boolean(
    activeBtn
    && activeBtn.offsetWidth > 0
    && (typeof groupEl.getClientRects !== 'function' || groupEl.getClientRects().length > 0)
  );

  if (!isVisible) {
    indicator.style.opacity = '0';
    groupEl.classList.remove('has-tab-indicator');
    return;
  }

  const isFirstReveal = indicator.style.opacity === '0' || !groupEl.classList.contains('has-tab-indicator');
  const shouldBeInstant = Boolean(options.instant) || isFirstReveal || prefersReducedMotion();

  if (shouldBeInstant) {
    groupEl.classList.add('is-indicator-instant');
  }

  const left = activeBtn.offsetLeft;
  const width = activeBtn.offsetWidth;
  indicator.style.width = `${width}px`;
  indicator.style.transform = `translate3d(${left}px, 0, 0)`;
  indicator.style.opacity = '1';
  groupEl.classList.add('has-tab-indicator');

  if (shouldBeInstant) {
    void indicator.offsetWidth;
    groupEl.classList.remove('is-indicator-instant');
  }

  if (options.scrollActive) {
    scrollSubTabIntoView(activeBtn);
  }
}

/**
 * Đồng bộ tất cả `.bht-tab-group` đang hiển thị trong một vùng DOM
 * @param {Document|HTMLElement|null} [scope=document]
 * @param {{ instant?: boolean, scrollActive?: boolean }} [options={}]
 */
export function syncAllTabGroupIndicators(scope = typeof document !== 'undefined' ? document : null, options = {}) {
  if (!scope || typeof scope.querySelectorAll !== 'function') return;
  const groups = scope.querySelectorAll('.bht-tab-group');
  groups.forEach(group => syncTabGroupIndicator(group, options));
}

/**
 * Hiệu ứng fade-slide nhẹ khi nội dung danh sách/bảng thay đổi do chọn bộ lọc
 * @param {HTMLElement|null} targetEl
 */
export function animateFilterSwap(targetEl) {
  if (!targetEl || !targetEl.classList) return;
  targetEl.classList.remove('bht-filter-swap-in');
  if (prefersReducedMotion()) return;
  void targetEl.offsetWidth;
  targetEl.classList.add('bht-filter-swap-in');
}

/**
 * Cập nhật icon cho các nút toggle sidebar
 */
function updateSidebarToggleIcons(isCollapsed) {
  const icons = document.querySelectorAll('.sidebar-toggle-icon');
  const btns = document.querySelectorAll('.sidebar-toggle-btn');

  icons.forEach(icon => {
    if (isCollapsed) {
      icon.className = 'fa-solid fa-angles-right text-xs sidebar-toggle-icon';
    } else {
      icon.className = 'fa-solid fa-angles-left text-xs sidebar-toggle-icon';
    }
  });

  btns.forEach(btn => {
    btn.setAttribute('title', isCollapsed ? 'Mở rộng menu' : 'Thu nhỏ menu');
  });
}

/**
 * Kích hoạt hiệu ứng xuất hiện mượt, gọn (1 pha duy nhất, không stagger chồng gây nháy) cho tab panel
 * @param {HTMLElement|null} panelEl
 * @param {'up'|'left'|'right'} [direction='up']
 */
export function animateTabEnter(panelEl, direction = 'up') {
  if (!panelEl || !panelEl.classList) return;
  const enterClasses = ['bht-tab-panel-enter', 'bht-tab-enter-left', 'bht-tab-enter-right'];
  panelEl.classList.remove(...enterClasses);

  if (prefersReducedMotion()) return;

  const targetClass = direction === 'right'
    ? 'bht-tab-enter-right'
    : (direction === 'left' ? 'bht-tab-enter-left' : 'bht-tab-panel-enter');

  void panelEl.offsetWidth;
  panelEl.classList.add(targetClass);

  // Gỡ class sau khi animation kết thúc để tránh giữ transform gây ảnh hưởng position: sticky/fixed
  if (typeof panelEl.addEventListener === 'function') {
    panelEl.addEventListener('animationend', (ev) => {
      if (ev.target === panelEl) {
        panelEl.classList.remove(targetClass);
      }
    }, { once: true });
  }
}

/**
 * Đóng modal mượt mà với trạng thái `.is-closing` trước khi thêm `.hidden`
 * @param {HTMLElement|null} modalEl
 * @param {number} [duration=180]
 */
export function closeModalSmooth(modalEl, duration = 180) {
  if (!modalEl || !modalEl.classList || modalEl.classList.contains('hidden')) return;

  const prevTimer = _modalCloseTimers.get(modalEl);
  if (prevTimer) {
    clearTimeout(prevTimer);
    _modalCloseTimers.delete(modalEl);
  }

  if (prefersReducedMotion() || duration <= 0) {
    modalEl.classList.remove('is-closing');
    modalEl.classList.add('hidden');
    return;
  }

  modalEl.classList.add('is-closing');
  const timer = setTimeout(() => {
    modalEl.classList.add('hidden');
    modalEl.classList.remove('is-closing');
    _modalCloseTimers.delete(modalEl);
  }, duration);
  _modalCloseTimers.set(modalEl, timer);
}
