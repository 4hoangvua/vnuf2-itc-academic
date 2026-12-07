/**
 * 2.5D LECTURE HALL CAMERA, FULLSCREEN & HUD STATE CONTROLLER
 * Ban Học Thuật - CLB Tin Học VNUF2
 *
 * Quản lý:
 * - Trạng thái camera (Pan x/y, Zoom 0.6x–1.5x, Fit, 2.5D/2D phẳng) tách biệt theo vai trò ('admin' | 'member')
 * - Trạng thái HUD nổi (Thu gọn/Mở rộng Bảng Xếp Hạng, Thu gọn/Mở rộng Khung Câu hỏi để xem lớp)
 * - Phân biệt kéo bản đồ (>= 6px) với click chọn ghế ngồi (< 6px)
 * - Chế độ Toàn màn hình (requestFullscreen / exitFullscreen)
 */

export const ARENA_STAGE_WIDTH = 1400;
export const ARENA_STAGE_BASE_HEIGHT = 900;
export const ARENA_ZOOM_MIN = 0.6;
export const ARENA_ZOOM_MAX = 1.5;
const ARENA_DRAG_THRESHOLD_PX = 6;

const cameraStates = {
  admin: createInitialState(),
  member: createInitialState()
};

const boundViewports = new WeakSet();
const lastDragMeta = {
  admin: { dist: 0, ts: 0 },
  member: { dist: 0, ts: 0 }
};

const ARENA_SMOOTH_STORAGE_KEY = 'bht_arena_smooth_mode';

function isMobileArenaViewport() {
  return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < 768;
}

function isSmoothModePreferred() {
  try {
    return typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function'
      && localStorage.getItem(ARENA_SMOOTH_STORAGE_KEY) === '1';
  } catch (_) {
    return false;
  }
}

function saveSmoothModePreferred(isSmooth) {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(ARENA_SMOOTH_STORAGE_KEY, isSmooth ? '1' : '0');
    }
  } catch (_) {}
}

function createInitialState() {
  return {
    x: 0,
    y: 0,
    zoom: 1,
    is25D: !isSmoothModePreferred(),
    isLeaderboardOpen: null,
    isControlsOpen: null,
    isQuestionPeek: false,
    hasAutoFitted: false
  };
}

function getRoleKey(role) {
  return role === 'admin' ? 'admin' : 'member';
}

function getDefaultLeaderboardOpen() {
  if (typeof window !== 'undefined' && typeof window.innerWidth === 'number') {
    return window.innerWidth >= 1024;
  }
  return true;
}

function getEffectiveMinZoom(viewportEl) {
  const vw = (viewportEl && viewportEl.clientWidth)
    || (typeof window !== 'undefined' && window.innerWidth)
    || 1280;
  // Trên mobile hẹp (<768px) cho phép Fit thu nhỏ tới ~0.26x để thấy toàn cảnh 1400px,
  // trên desktop cho phép Fit tới 0.45x khi màn hình thấp để không bị thanh HUD trên/dưới che khuất.
  return vw < 768 ? 0.26 : 0.45;
}

function clampZoom(val, minZoom = ARENA_ZOOM_MIN) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1;
  return Math.max(minZoom, Math.min(ARENA_ZOOM_MAX, Math.round(num * 100) / 100));
}

function findViewportEl(role) {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return null;
  return document.querySelector(`[data-arena-viewport="${getRoleKey(role)}"]`);
}

function findStageEl(role) {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return null;
  return document.querySelector(`[data-arena-stage="${getRoleKey(role)}"]`);
}

function findShellEl(role) {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return null;
  return document.querySelector(`[data-arena-shell="${getRoleKey(role)}"]`);
}

function hideSeatInspector(role) {
  const shellEl = findShellEl(role);
  if (!shellEl) return;
  const inspector = shellEl.querySelector('[data-arena-inspector]');
  if (inspector) {
    inspector.classList.remove('is-visible');
  }
}

function showSeatInspector(role, seatEl) {
  const shellEl = findShellEl(role);
  if (!shellEl || !seatEl) return;
  const inspector = shellEl.querySelector('[data-arena-inspector]');
  const tpl = seatEl.querySelector('.bht-seat-hover-tpl');
  if (!inspector || !tpl || !tpl.content) return;

  inspector.replaceChildren(tpl.content.cloneNode(true));
  inspector.classList.add('is-visible');

  const shellRect = shellEl.getBoundingClientRect();
  const seatRect = seatEl.getBoundingClientRect();
  const cardRect = inspector.getBoundingClientRect();

  const cardW = cardRect.width || 290;
  const cardH = cardRect.height || 110;
  const seatCenterX = (seatRect.left - shellRect.left) + (seatRect.width / 2);
  const minLeft = 12;
  const maxLeft = Math.max(minLeft, shellRect.width - cardW - 12);
  const left = Math.max(minLeft, Math.min(maxLeft, seatCenterX - (cardW / 2)));

  const aboveTop = (seatRect.top - shellRect.top) - cardH - 12;
  const belowTop = (seatRect.bottom - shellRect.top) + 12;
  const top = aboveTop >= 62
    ? aboveTop
    : Math.min(Math.max(62, belowTop), Math.max(62, shellRect.height - cardH - 16));

  inspector.style.left = `${Math.round(left)}px`;
  inspector.style.top = `${Math.round(top)}px`;
}

function clampPanBounds(state, viewportEl, stageEl) {
  if (!viewportEl) return;
  const vw = viewportEl.clientWidth || 1280;
  const vh = viewportEl.clientHeight || 720;
  const stageW = (stageEl && stageEl.offsetWidth) || ARENA_STAGE_WIDTH;
  const stageH = (stageEl && stageEl.offsetHeight) || ARENA_STAGE_BASE_HEIGHT;
  const scaledW = stageW * state.zoom;
  const scaledH = stageH * state.zoom;

  const marginX = Math.min(260, vw * 0.45);
  const marginY = Math.min(220, vh * 0.45);
  const minX = Math.min(marginX, vw - scaledW - marginX);
  const maxX = Math.max(vw - marginX, marginX) - Math.min(scaledW, marginX);
  const minY = Math.min(marginY, vh - scaledH - marginY);
  const maxY = Math.max(vh - marginY, marginY) - Math.min(scaledH, marginY);

  // Giữ luôn ít nhất một phần sàn giảng đường nằm trong khung nhìn
  const lowerX = Math.min(vw - 180 - scaledW, 40);
  const upperX = Math.max(180, vw - 180);
  const lowerY = Math.min(vh - 160 - scaledH, 40);
  const upperY = Math.max(120, vh - 140);

  state.x = Math.max(Math.min(lowerX, minX), Math.min(Math.max(upperX, maxX), state.x));
  state.y = Math.max(Math.min(lowerY, minY), Math.min(Math.max(upperY, maxY), state.y));
}

function applyCameraTransform(role) {
  const key = getRoleKey(role);
  const state = cameraStates[key];
  const stageEl = findStageEl(key);
  const shellEl = findShellEl(key);
  const mobileFixed = isMobileArenaViewport();
  const effective25D = !mobileFixed && Boolean(state.is25D);

  if (stageEl) {
    stageEl.style.transform = mobileFixed
      ? ''
      : `translate3d(${Math.round(state.x)}px, ${Math.round(state.y)}px, 0) scale(${state.zoom})`;
  }

  if (shellEl) {
    shellEl.classList.toggle('is-25d', effective25D);
    shellEl.classList.toggle('is-2d-flat', !effective25D);
    shellEl.classList.toggle('is-smooth-mode', !effective25D);
    shellEl.classList.toggle('is-mobile-fixed', mobileFixed);
    shellEl.classList.toggle('is-leaderboard-open', Boolean(state.isLeaderboardOpen));
    shellEl.classList.toggle('is-controls-open', Boolean(state.isControlsOpen));
    shellEl.classList.toggle('is-question-peek', Boolean(state.isQuestionPeek));
  }

  if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    const pct = `${Math.round(state.zoom * 100)}%`;
    document.querySelectorAll(`[data-arena-zoom-label="${key}"]`).forEach((el) => {
      el.textContent = pct;
    });
    document.querySelectorAll(`[data-arena-perspective-label="${key}"]`).forEach((el) => {
      el.textContent = effective25D ? '2.5D' : '2D Mượt';
    });
  }
}

/**
 * Lấy bản sao đọc được của trạng thái camera & HUD hiện tại
 * @param {'admin'|'member'} [role='member']
 */
export function getArenaCameraState(role = 'member') {
  const key = getRoleKey(role);
  const state = cameraStates[key];
  if (state.isLeaderboardOpen === null) {
    state.isLeaderboardOpen = getDefaultLeaderboardOpen();
  }
  if (state.isControlsOpen === null) {
    state.isControlsOpen = getDefaultLeaderboardOpen();
  }
  return { ...state };
}

/**
 * Đặt lại camera & HUD về mặc định khi rời/đóng phòng
 * @param {'admin'|'member'} [role='member']
 */
export function resetArenaCamera(role = 'member') {
  const key = getRoleKey(role);
  cameraStates[key] = createInitialState();
  lastDragMeta[key] = { dist: 0, ts: 0 };
}

/**
 * Tính toán vị trí & tỷ lệ để giảng đường 2.5D vừa khít màn hình hiện tại
 * @param {'admin'|'member'} [role='member']
 */
export function fitArenaCamera(role = 'member') {
  const key = getRoleKey(role);
  const state = cameraStates[key];
  if (isMobileArenaViewport()) {
    state.hasAutoFitted = true;
    applyCameraTransform(key);
    return;
  }
  const viewportEl = findViewportEl(key);
  const stageEl = findStageEl(key);
  if (!viewportEl || !stageEl) return;

  const vw = viewportEl.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280;
  const vh = viewportEl.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720) || 720;
  const stageW = stageEl.offsetWidth || ARENA_STAGE_WIDTH;
  const stageH = stageEl.offsetHeight || ARENA_STAGE_BASE_HEIGHT;

  if (state.isLeaderboardOpen === null) {
    state.isLeaderboardOpen = getDefaultLeaderboardOpen();
  }
  if (state.isControlsOpen === null) {
    state.isControlsOpen = getDefaultLeaderboardOpen();
  }

  const shellEl = findShellEl(key);
  const isDesktop = vw >= 1024;
  const hasControlsRail = isDesktop && Boolean(state.isControlsOpen) && Boolean(shellEl && shellEl.querySelector('.bht-arena-hud-controls'));
  const hasLeaderboardRail = isDesktop && (Boolean(state.isLeaderboardOpen) || Boolean(shellEl && shellEl.classList.contains('is-leaderboard-open')));

  const topPad = vw < 640 ? 64 : 66;
  const bottomPad = isDesktop ? 22 : (vw < 640 ? 118 : 112);
  const leftPad = hasControlsRail ? 312 : (vw < 640 ? 8 : 24);
  const rightPad = hasLeaderboardRail ? 312 : (vw < 640 ? 8 : 24);

  const availW = Math.max(240, vw - leftPad - rightPad);
  const availH = Math.max(260, vh - topPad - bottomPad);

  const rawZoom = Math.min(availW / stageW, availH / stageH);
  const minZ = getEffectiveMinZoom(viewportEl);
  state.zoom = clampZoom(rawZoom, minZ);

  const scaledW = stageW * state.zoom;
  const scaledH = stageH * state.zoom;
  const leftOffset = leftPad + Math.max(0, (availW - scaledW) / 2);

  state.x = Math.round(leftOffset);
  state.y = Math.round(topPad + Math.max(0, (availH - scaledH) / 2));
  state.hasAutoFitted = true;

  applyCameraTransform(key);
}

/**
 * Phóng to / thu nhỏ camera theo bước delta (neo quanh tâm viewport)
 * @param {'admin'|'member'} role
 * @param {number} delta
 * @param {number} [anchorClientX]
 * @param {number} [anchorClientY]
 */
export function zoomArenaCamera(role = 'member', delta = 0.15, anchorClientX = null, anchorClientY = null) {
  const key = getRoleKey(role);
  if (isMobileArenaViewport()) {
    applyCameraTransform(key);
    return;
  }
  const state = cameraStates[key];
  const viewportEl = findViewportEl(key);
  const stageEl = findStageEl(key);
  if (!viewportEl) return;

  const rect = viewportEl.getBoundingClientRect ? viewportEl.getBoundingClientRect() : { left: 0, top: 0, width: 1280, height: 720 };
  const cx = Number.isFinite(anchorClientX) ? (anchorClientX - rect.left) : (rect.width / 2);
  const cy = Number.isFinite(anchorClientY) ? (anchorClientY - rect.top) : (rect.height / 2);

  const prevZoom = state.zoom || 1;
  const minZ = Math.min(ARENA_ZOOM_MIN, state.zoom || ARENA_ZOOM_MIN);
  const nextZoom = clampZoom(prevZoom + delta, delta > 0 ? minZ : getEffectiveMinZoom(viewportEl));
  // Nếu đang ở zoom nhỏ do Fit trên mobile và bấm "+", nhảy lên tối thiểu 0.6x để thao tác rõ ràng
  const resolvedZoom = (delta > 0 && prevZoom < ARENA_ZOOM_MIN && nextZoom < ARENA_ZOOM_MIN)
    ? ARENA_ZOOM_MIN
    : nextZoom;

  if (resolvedZoom === prevZoom) return;

  const scaleRatio = resolvedZoom / prevZoom;
  state.x = cx - (cx - state.x) * scaleRatio;
  state.y = cy - (cy - state.y) * scaleRatio;
  state.zoom = resolvedZoom;
  state.hasAutoFitted = true;

  clampPanBounds(state, viewportEl, stageEl);
  applyCameraTransform(key);
}

/**
 * Chuyển đổi chế độ chiều sâu 2.5D ↔ 2D phẳng
 * @param {'admin'|'member'} [role='member']
 */
export function toggleArenaPerspective(role = 'member') {
  const key = getRoleKey(role);
  cameraStates[key].is25D = !cameraStates[key].is25D;
  saveSmoothModePreferred(!cameraStates[key].is25D);
  applyCameraTransform(key);
}

/**
 * Thu gọn / Mở rộng Bảng Xếp Hạng nổi
 * @param {'admin'|'member'} [role='member']
 */
export function toggleArenaLeaderboard(role = 'member') {
  const key = getRoleKey(role);
  const state = cameraStates[key];
  if (state.isLeaderboardOpen === null) {
    state.isLeaderboardOpen = getDefaultLeaderboardOpen();
  }
  state.isLeaderboardOpen = !state.isLeaderboardOpen;
  applyCameraTransform(key);
}

/**
 * Đặt trực tiếp trạng thái mở/đóng Sidebar Bảng Xếp Hạng (0 re-render DOM)
 * @param {'admin'|'member'} [role='member']
 * @param {boolean} isOpen
 */
export function setArenaLeaderboardOpen(role = 'member', isOpen = true) {
  const key = getRoleKey(role);
  cameraStates[key].isLeaderboardOpen = Boolean(isOpen);
  applyCameraTransform(key);
}

/**
 * Thu gọn / Mở rộng Bảng điều khiển & kết quả bên trái (Desktop)
 * @param {'admin'|'member'} [role='member']
 */
export function toggleArenaControls(role = 'member') {
  const key = getRoleKey(role);
  const state = cameraStates[key];
  if (state.isControlsOpen === null) {
    state.isControlsOpen = getDefaultLeaderboardOpen();
  }
  state.isControlsOpen = !state.isControlsOpen;
  applyCameraTransform(key);
}

/**
 * Đặt trực tiếp trạng thái mở/đóng Bảng điều khiển bên trái
 * @param {'admin'|'member'} [role='member']
 * @param {boolean} isOpen
 */
export function setArenaControlsOpen(role = 'member', isOpen = true) {
  const key = getRoleKey(role);
  cameraStates[key].isControlsOpen = Boolean(isOpen);
  applyCameraTransform(key);
}

/**
 * Chuyển đổi xem lớp học nền khi đang ở pha câu hỏi (Peek mode)
 * @param {'admin'|'member'} [role='member']
 */
export function toggleArenaQuestionPeek(role = 'member') {
  const key = getRoleKey(role);
  cameraStates[key].isQuestionPeek = !cameraStates[key].isQuestionPeek;
  applyCameraTransform(key);
}

/**
 * Đặt lại chế độ Peek về mặc định (hiện khung câu hỏi) khi sang câu hỏi mới
 * @param {'admin'|'member'} [role='member']
 */
export function clearArenaQuestionPeek(role = 'member') {
  const key = getRoleKey(role);
  cameraStates[key].isQuestionPeek = false;
  applyCameraTransform(key);
}

/**
 * Đồng bộ biểu tượng nút Toàn màn hình theo document.fullscreenElement
 */
function syncFullscreenButtonUi() {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  const isFs = Boolean(document.fullscreenElement);
  document.querySelectorAll('[data-action="arena-toggle-fullscreen"]').forEach((btn) => {
    const icon = btn.querySelector('i');
    if (icon) {
      icon.className = `fa-solid ${isFs ? 'fa-compress' : 'fa-expand'}`;
    }
    const label = btn.querySelector('span');
    if (label) {
      label.textContent = isFs ? 'Thu nhỏ' : 'Toàn màn hình';
    }
  });
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('fullscreenchange', () => {
    syncFullscreenButtonUi();
    // Tự động Fit nhẹ nếu vừa vào/ra fullscreen và đang mở phòng
    ['admin', 'member'].forEach((r) => {
      if (findViewportEl(r)) {
        fitArenaCamera(r);
      }
    });
  });
}

/**
 * Bật / Tắt chế độ toàn màn hình trình duyệt (Fullscreen API)
 * @param {'admin'|'member'} [role='member']
 * @returns {Promise<boolean>}
 */
export async function toggleArenaFullscreen(role = 'member') {
  if (typeof document === 'undefined') return false;
  const key = getRoleKey(role);
  const shellEl = findShellEl(key) || document.documentElement;

  try {
    if (document.fullscreenElement) {
      if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      }
      syncFullscreenButtonUi();
      return false;
    }
    if (shellEl && typeof shellEl.requestFullscreen === 'function') {
      await shellEl.requestFullscreen();
      syncFullscreenButtonUi();
      return true;
    }
  } catch (e) {
    console.warn('[Arena Fullscreen]:', e);
  }
  return false;
}

/**
 * Gắn listener Pan/Zoom idempotent vào viewport hiện tại và đồng bộ transform sau mỗi lần re-render
 * @param {'admin'|'member'} [role='member']
 */
export function syncArenaCameraDom(role = 'member') {
  const key = getRoleKey(role);
  const state = cameraStates[key];
  if (state.isLeaderboardOpen === null) {
    state.isLeaderboardOpen = getDefaultLeaderboardOpen();
  }

  const viewportEl = findViewportEl(key);
  if (!viewportEl) return;

  if (!boundViewports.has(viewportEl)) {
    boundViewports.add(viewportEl);

    let pointerActive = false;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startCamX = 0;
    let startCamY = 0;
    let maxDist = 0;

    viewportEl.addEventListener('click', (ev) => {
      if (!isMobileArenaViewport()) return;
      if (ev.target && ev.target.closest && ev.target.closest('[data-arena-no-pan]')) return;
      if (state.isControlsOpen) {
        setArenaControlsOpen(key, false);
      }
    });

    viewportEl.addEventListener('pointerdown', (ev) => {
      if (isMobileArenaViewport()) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      if (ev.target && ev.target.closest && ev.target.closest('[data-arena-no-pan], input, select, textarea')) return;

      pointerActive = true;
      pointerId = ev.pointerId;
      startX = ev.clientX;
      startY = ev.clientY;
      startCamX = state.x;
      startCamY = state.y;
      maxDist = 0;
    });

    viewportEl.addEventListener('pointermove', (ev) => {
      if (!pointerActive || (pointerId !== null && ev.pointerId !== pointerId)) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist) maxDist = dist;

      if (maxDist >= ARENA_DRAG_THRESHOLD_PX) {
        if (!viewportEl.classList.contains('is-panning') && typeof viewportEl.setPointerCapture === 'function' && pointerId !== null) {
          try {
            viewportEl.setPointerCapture(pointerId);
          } catch (_) {}
        }
        viewportEl.classList.add('is-panning');
        state.x = startCamX + dx;
        state.y = startCamY + dy;
        clampPanBounds(state, viewportEl, findStageEl(key));
        applyCameraTransform(key);
      }
    });

    const endPointer = (ev) => {
      if (!pointerActive) return;
      if (pointerId !== null && ev.pointerId !== undefined && ev.pointerId !== pointerId) return;
      pointerActive = false;
      viewportEl.classList.remove('is-panning');

      if (maxDist >= ARENA_DRAG_THRESHOLD_PX) {
        lastDragMeta[key] = { dist: maxDist, ts: Date.now() };
      }

      if (typeof viewportEl.releasePointerCapture === 'function' && pointerId !== null) {
        try {
          viewportEl.releasePointerCapture(pointerId);
        } catch (_) {}
      }
      pointerId = null;
    };

    viewportEl.addEventListener('pointerup', endPointer);
    viewportEl.addEventListener('pointercancel', endPointer);

    // Chặn click chọn ghế nếu vừa kéo bản đồ (>= 6px)
    viewportEl.addEventListener('click', (ev) => {
      const recentDrag = lastDragMeta[key];
      if (recentDrag && recentDrag.dist >= ARENA_DRAG_THRESHOLD_PX && (Date.now() - recentDrag.ts) < 280) {
        ev.preventDefault();
        ev.stopPropagation();
        lastDragMeta[key] = { dist: 0, ts: 0 };
      }
    }, true);

    // Cuộn chuột để thu phóng quanh vị trí con trỏ
    viewportEl.addEventListener('wheel', (ev) => {
      if (isMobileArenaViewport()) return;
      ev.preventDefault();
      hideSeatInspector(key);
      const step = ev.deltaY < 0 ? 0.1 : -0.1;
      zoomArenaCamera(key, step, ev.clientX, ev.clientY);
    }, { passive: false });

    // Hover phóng to thông tin & avatar thí sinh ở tỉ lệ 1:1 (ngoài vùng scale camera)
    let activeHoverSeat = null;
    viewportEl.addEventListener('mouseover', (ev) => {
      if (isMobileArenaViewport() || viewportEl.classList.contains('is-panning')) return;
      const seatEl = ev.target && ev.target.closest ? ev.target.closest('.bht-desk-seat.is-occupied') : null;
      if (!seatEl || seatEl === activeHoverSeat) return;
      activeHoverSeat = seatEl;
      showSeatInspector(key, seatEl);
    });

    viewportEl.addEventListener('mouseout', (ev) => {
      if (!activeHoverSeat) return;
      const related = ev.relatedTarget;
      if (!related || !activeHoverSeat.contains(related)) {
        activeHoverSeat = null;
        hideSeatInspector(key);
      }
    });

    viewportEl.addEventListener('pointerdown', () => {
      activeHoverSeat = null;
      hideSeatInspector(key);
    });
  }

  if (!state.hasAutoFitted) {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => fitArenaCamera(key));
    } else {
      fitArenaCamera(key);
    }
  } else {
    applyCameraTransform(key);
  }
}
