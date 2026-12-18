// ====================================================================
// MODULE PHÒNG NGHI THỨC THẮP & THỔI NẾN LIVE 25/12 (MEMBER CLIENT)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Kiến trúc Realtime Free Tier (30-50 máy đồng thời):
// - Kênh riêng biệt `bht-birthday-2512`, CHỈ mở khi vào modal, đóng là removeChannel() ngay.
// - KHÔNG dùng Presence. Sĩ số & nến tính trực tiếp từ Map<mssv, wish>.
// - Incremental patch từ postgres_changes + throttle render bánh kem 150ms.
// - Đồng bộ chuyển chặng qua system_configs + Broadcast (phase_change, blow_countdown_start).
// ====================================================================

import { callApi, getSupabaseClient, getSupabaseJwt, ensureValidSupabaseSession, isMockMode } from '../services/api.js';
import { normalizeBirthdayWishRow } from '../services/api/domains/membersGamificationApi.js';
import { pauseRealtimeSyncForLiveRoom, resumeRealtimeSyncAfterLiveRoom } from '../services/realtimeSync.js';
import { ensureStylesheetLoaded, registerViewCleanup } from '../services/viewLoader.js';
import { appState, showToast, setButtonLoading, showFormError, escapeHTML } from './ui.js';
import {
  playTing,
  playTick,
  playFanfare,
  playSoftClick,
  playCandleChime,
  playWindWhoosh,
  playEnvelopeSend,
  playEnvelopeOpen,
  playFireworkPop,
  isSoundEnabled,
  toggleSound
} from '../utils/sound.js';
import { renderCandleSvg } from './birthday2512Svg.js';
import {
  renderMemberLiveShellHtml,
  renderMemberCakePanelHtml,
  renderMemberPhaseStageHtml,
  renderBirthdayEnvelopeDetailHtml,
  renderMemberSpotlightPopHtml,
  renderMemberCandleWaveOverlayHtml
} from './templates/birthday2512Templates.js';

const CAMPAIGN_ID = 'BIRTHDAY_2512';
const CHANNEL_NAME = 'bht-birthday-2512';
const LIVE_GIFT_ID = 'BDAY_LIVE_X2_PACK';
const CAKE_RENDER_THROTTLE_MS = 150;
const LIGHT_HOLD_DURATION_MS = 850;
const BLOW_HOLD_DURATION_MS = 1100;
const APPLAUSE_COOLDOWN_MS = 9000;
const APPLAUSE_BATCH_DELAY_MS = 1500;
const RECONNECT_BACKOFF_MS = [2000, 4000, 8000, 16000, 30000];
const RESYNC_COOLDOWN_MS = 10000;
const FALLBACK_POLL_BASE_MS = 12000;

const liveState = {
  isOpen: false,
  wishesMap: new Map(),         // Map<UPPERCASE_MSSV, WishRow>
  openedMssvs: new Set(),       // Các phong bì đồng đội đã mở đọc
  openedWishMssv: null,         // Phong bì đang mở xem chi tiết
  roomStatus: 'closed',         // 'closed' | 'open_wishes' | 'lighting' | 'blow_countdown' | 'celebration'
  countdownEndsAt: null,
  liveRewardUnlocked: false,
  selectedColor: 'amber',
  draftWishText: '',
  countdownSec: 0,
  hasBlown: false,
  blowProgress: 0,
  claimedReward: null,
  secretWish: '',
  spotlightWish: null,
  spotlightPopDismissed: false,
  spotlightPopMinimized: false,
  windTilt: 0,
  revealImageUrl: '',
  connectionStatus: 'connected', // 'connected' | 'reconnecting' | 'polling'
  lastStateUpdatedAt: '',
  candleWaveOpen: false,
  cakeViewMode: null, // '2d' | '3d' (mặc định: mobile 2D, laptop >= 1024px 3D)
  guestSession: null,
  pendingWalkinVerify: null
};

const GUEST_SESSION_STORAGE_KEY = 'bht_birthday_guest_session';
const WALKIN_DEVICE_STORAGE_KEY = 'bht_guest_device_key';

function getOrCreateWalkinDeviceKey() {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = String(localStorage.getItem(WALKIN_DEVICE_STORAGE_KEY) || '').trim().toUpperCase();
      if (existing) return existing;
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const rand = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      const next = `DEV_${rand}`;
      localStorage.setItem(WALKIN_DEVICE_STORAGE_KEY, next);
      return next;
    }
  } catch (_) {}
  return 'DEV_GUEST';
}

function saveGuestSession(sess) {
  liveState.guestSession = sess || null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (sess) sessionStorage.setItem(GUEST_SESSION_STORAGE_KEY, JSON.stringify(sess));
      else sessionStorage.removeItem(GUEST_SESSION_STORAGE_KEY);
    }
  } catch (_) {}
}

function loadSavedGuestSession() {
  if (liveState.guestSession) return liveState.guestSession;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(GUEST_SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.invite_code && parsed.guest_session_key) {
          liveState.guestSession = parsed;
          return parsed;
        }
      }
    }
  } catch (_) {}
  return null;
}

let lastApplauseSentAt = 0;
let applauseBatchTimer = null;
let pendingApplausePayload = null;
let liveNoticeTimer = null;
let liveNoticeLeaveTimer = null;
let candleWakeLock = null;

let activeChannel = null;
let activeSupabaseClient = null;
let cakeThrottleTimer = null;
let countdownTimer = null;
let blowRafId = null;
let blowHoldStartTs = 0;
let isHoldingBlow = false;
let justCompletedBlowAt = 0;
let lightRafId = null;
let lightHoldStartTs = 0;
let isHoldingLight = false;
let isLightingInFlight = false;
let justCompletedLightAt = 0;
let memberTypewriterTimer = null;
let modalListenersAttached = false;
let unregisterCleanup = null;
let reconnectAttempts = 0;
let reconnectTimer = null;
let fallbackPollTimer = null;
let resyncJitterTimer = null;
let lastResyncAt = 0;
let lastHiddenAt = 0;
let liveOnlineHandler = null;
let liveOfflineHandler = null;
let liveVisibilityHandler = null;
let liveStage3dController = null;
let isMountingLiveStage3d = false;

function isReducedMotionPreferred() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getDefaultCakeViewMode() {
  if (isReducedMotionPreferred()) return '2d';
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) return '3d';
  return '2d';
}

function ensureLiveCakeViewMode() {
  if (liveState.cakeViewMode !== '2d' && liveState.cakeViewMode !== '3d') {
    liveState.cakeViewMode = getDefaultCakeViewMode();
  }
  return liveState.cakeViewMode;
}

function disposeLiveStage3D() {
  isMountingLiveStage3d = false;
  if (liveStage3dController) {
    try { liveStage3dController.dispose(); } catch (_) {}
    liveStage3dController = null;
  }
}

async function syncLiveCakeStage3D(snap) {
  if (!liveState.isOpen) return;
  const mode = ensureLiveCakeViewMode();
  if (mode !== '3d') {
    if (liveStage3dController && liveStage3dController.isReady()) {
      liveStage3dController.setPaused(true);
      liveStage3dController.detach();
    }
    return;
  }

  const hostEl = document.getElementById('bday-live-3d-stage');
  if (!hostEl) return;

  if (liveStage3dController && liveStage3dController.isReady()) {
    liveStage3dController.attachTo(hostEl);
    liveStage3dController.updateState(snap);
    liveStage3dController.setCameraPreset('full');
    liveStage3dController.setPaused(false);
    return;
  }

  if (isMountingLiveStage3d) return;
  isMountingLiveStage3d = true;
  try {
    const { createBirthdayStage3D } = await import('./birthday2512Stage3d.js');
    if (!liveState.isOpen || liveState.cakeViewMode !== '3d') {
      isMountingLiveStage3d = false;
      return;
    }

    const ctrl = createBirthdayStage3D({
      onContextLost: () => {
        if (!liveState.isOpen) return;
        liveState.cakeViewMode = '2d';
        disposeLiveStage3D();
        showToast('Trình duyệt tạm ngắt WebGL, đã chuyển sang bánh 2D dự phòng.', 'info');
        renderCakeAndWallOnly();
      }
    });

    const latestHost = document.getElementById('bday-live-3d-stage');
    if (!latestHost) {
      isMountingLiveStage3d = false;
      return;
    }

    await ctrl.init(latestHost);
    if (!liveState.isOpen || liveState.cakeViewMode !== '3d') {
      ctrl.dispose();
      isMountingLiveStage3d = false;
      return;
    }

    liveStage3dController = ctrl;
    isMountingLiveStage3d = false;
    const latestSnap = buildRenderSnapshot();
    ctrl.updateState(latestSnap);
    ctrl.setCameraPreset('full');
    ctrl.setPaused(false);
  } catch (_) {
    isMountingLiveStage3d = false;
    if (liveState.isOpen && liveState.cakeViewMode === '3d') {
      liveState.cakeViewMode = '2d';
      showToast('Không thể khởi tạo bánh 3D trên thiết bị này, đã chuyển sang 2D.', 'info');
      renderCakeAndWallOnly();
    }
  }
}

function normalizeMssv(mssv) {
  return String(mssv || '').trim().toUpperCase();
}

function getCurrentUser() {
  const guest = loadSavedGuestSession();
  if (guest && !(appState.user && appState.user.mssv)) {
    return {
      mssv: guest.guest_session_key,
      full_name: guest.full_name || guest.guest_title || 'Khách mời',
      is_guest: true,
      guest_title: guest.guest_title || 'Khách mời',
      organization: guest.organization || '',
      participant_role: guest.participant_role || 'guest',
      invite_code: guest.invite_code,
      member_gifts: []
    };
  }
  if (appState.user && appState.user.mssv) return appState.user;
  try {
    const raw = sessionStorage.getItem('bht_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.mssv) return parsed;
    }
  } catch (_) {}
  return {
    mssv: localStorage.getItem('bht_mssv') || '',
    full_name: localStorage.getItem('bht_hoten') || 'Thành Viên',
    member_gifts: []
  };
}

function getVisibleWishesSorted() {
  const arr = [];
  liveState.wishesMap.forEach((row) => {
    if (row && !row.is_hidden) arr.push(row);
  });
  arr.sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    return tb - ta;
  });
  return arr;
}

function getLitCount(visibleWishes) {
  let count = 0;
  for (let i = 0; i < visibleWishes.length; i++) {
    if (visibleWishes[i] && visibleWishes[i].is_lit) count++;
  }
  return count;
}

function findExistingLiveClaim(user) {
  if (liveState.claimedReward) return liveState.claimedReward;
  const gifts = (user && Array.isArray(user.member_gifts)) ? user.member_gifts : [];
  const found = gifts.find((g) => String(g && g.gift_id || '').toUpperCase() === LIVE_GIFT_ID);
  if (found) {
    return {
      claim_code: found.claim_code || 'BDAY-LIVE',
      coins_awarded: Number(found.bonus_value || 250)
    };
  }
  return null;
}

function getSecretWishStorageKey(mssv) {
  return `bht_bday2512_secret_${normalizeMssv(mssv || 'GUEST')}`;
}

function loadSavedSecretWish(mssv) {
  try {
    if (typeof localStorage === 'undefined') return '';
    return String(localStorage.getItem(getSecretWishStorageKey(mssv)) || '').slice(0, 90);
  } catch (_) {
    return '';
  }
}

function buildRenderSnapshot() {
  const user = getCurrentUser();
  const myMssv = normalizeMssv(user && user.mssv);
  const visibleWishes = getVisibleWishesSorted();
  const litCount = getLitCount(visibleWishes);
  const myWish = myMssv ? (liveState.wishesMap.get(myMssv) || null) : null;
  const openedWishDetail = liveState.openedWishMssv
    ? (liveState.wishesMap.get(liveState.openedWishMssv) || null)
    : null;
  if (!liveState.secretWish && myMssv) {
    liveState.secretWish = loadSavedSecretWish(myMssv);
  }

  return {
    roomStatus: liveState.roomStatus,
    visibleWishes,
    litCount,
    myWish,
    myMssv,
    isGuest: Boolean(user && user.is_guest),
    guestTitle: (user && user.guest_title) || '',
    guestOrganization: (user && user.organization) || '',
    myFullName: (user && user.full_name) || 'Thành Viên',
    selectedColor: liveState.selectedColor,
    draftWishText: liveState.draftWishText,
    secretWish: liveState.secretWish,
    spotlightWish: liveState.spotlightWish,
    spotlightPopDismissed: liveState.spotlightPopDismissed,
    spotlightPopMinimized: liveState.spotlightPopMinimized,
    windTilt: liveState.windTilt,
    revealImageUrl: liveState.revealImageUrl,
    openedMssvs: liveState.openedMssvs,
    openedWishDetail,
    countdownSec: liveState.countdownSec,
    hasBlown: liveState.hasBlown,
    blowProgress: liveState.blowProgress,
    claimedReward: findExistingLiveClaim(user),
    soundEnabled: isSoundEnabled(),
    connectionStatus: liveState.connectionStatus,
    candleWaveOpen: liveState.candleWaveOpen,
    cakeViewMode: ensureLiveCakeViewMode()
  };
}

function updateLiveConnectionBadge(status) {
  liveState.connectionStatus = status;
  const badge = document.getElementById('bday-live-conn-badge');
  if (!badge) return;
  const meta = status === 'reconnecting'
    ? { cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35', dot: 'bg-amber-400 animate-pulse', label: 'Đang nối lại...' }
    : status === 'polling'
      ? { cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35', dot: 'bg-sky-400 animate-pulse', label: 'Dự phòng' }
      : { cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', dot: 'bg-emerald-400', label: 'LIVE' };
  badge.className = `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${meta.cls} shrink-0`;
  badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${meta.dot}"></span><span>${meta.label}</span>`;
}

function renderFullModal() {
  if (!liveState.isOpen) return;
  const modal = document.getElementById('modal-birthday-2512-live');
  if (!modal) return;
  if (liveStage3dController && liveStage3dController.isReady()) {
    liveStage3dController.detach();
  }
  const snap = buildRenderSnapshot();
  modal.innerHTML = renderMemberLiveShellHtml(snap);
  syncLiveCakeStage3D(snap);
}

function renderCakeAndWallOnly() {
  if (!liveState.isOpen) return;
  const snap = buildRenderSnapshot();
  const cakeSlot = document.getElementById('bday-live-cake-slot');
  if (cakeSlot) {
    if (liveStage3dController && liveStage3dController.isReady()) {
      liveStage3dController.detach();
    }
    cakeSlot.innerHTML = renderMemberCakePanelHtml({
      visibleWishes: snap.visibleWishes,
      litCount: snap.litCount,
      roomStatus: snap.roomStatus,
      windTilt: snap.windTilt,
      revealImageUrl: snap.revealImageUrl,
      cakeViewMode: snap.cakeViewMode
    });
    syncLiveCakeStage3D(snap);
  }

  // Không ghi đè stage khi người dùng đang gõ lời chúc hoặc đang nhấn giữ nút thắp/thổi nến
  const activeEl = document.activeElement;
  const isTypingWish = activeEl && (activeEl.id === 'bday-wish-input' || activeEl.id === 'bday-secret-wish-input');
  if (!isTypingWish && !isHoldingBlow && !isHoldingLight) {
    const stageSlot = document.getElementById('bday-live-stage-slot');
    if (stageSlot) {
      stageSlot.innerHTML = renderMemberPhaseStageHtml(snap);
    }
  }
}

function scheduleThrottledCakeRender() {
  if (cakeThrottleTimer) return;
  cakeThrottleTimer = setTimeout(() => {
    cakeThrottleTimer = null;
    renderCakeAndWallOnly();
  }, CAKE_RENDER_THROTTLE_MS);
}

function renderEnvelopeOverlayOnly() {
  if (!liveState.isOpen) return;
  const slot = document.getElementById('bday-envelope-detail-slot');
  if (!slot) return;
  const wish = liveState.openedWishMssv ? (liveState.wishesMap.get(liveState.openedWishMssv) || null) : null;
  slot.innerHTML = wish ? renderBirthdayEnvelopeDetailHtml(wish) : '';
}

function clearCountdownTimer() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function stopBlowHold() {
  isHoldingBlow = false;
  if (blowRafId) {
    cancelAnimationFrame(blowRafId);
    blowRafId = null;
  }
}

function stopLightHold() {
  isHoldingLight = false;
  if (lightRafId) {
    cancelAnimationFrame(lightRafId);
    lightRafId = null;
  }
}

function stopMemberTypewriter() {
  if (memberTypewriterTimer) {
    clearInterval(memberTypewriterTimer);
    memberTypewriterTimer = null;
  }
}

function startMemberLetterTypewriter(fullText) {
  stopMemberTypewriter();
  const el = document.getElementById('bday-member-letter-text');
  if (!el) return;
  const text = String(fullText || '');
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !text) {
    el.textContent = `“${text}”`;
    return;
  }
  let idx = 0;
  el.textContent = '“';
  const cursor = document.createElement('span');
  cursor.className = 'bday-ink-cursor';
  el.appendChild(cursor);
  memberTypewriterTimer = setInterval(() => {
    idx += 1;
    if (idx >= text.length) {
      stopMemberTypewriter();
      el.textContent = `“${text}”`;
      return;
    }
    el.textContent = `“${text.slice(0, idx)}`;
    el.appendChild(cursor);
  }, 36);
}

function showBirthdayLiveNotice(title, subtitle = '', tone = 'info', durationMs = 2800) {
  const slot = document.getElementById('bday-live-notice-slot');
  if (!slot || !liveState.isOpen) return;

  if (liveNoticeTimer) {
    clearTimeout(liveNoticeTimer);
    liveNoticeTimer = null;
  }
  if (liveNoticeLeaveTimer) {
    clearTimeout(liveNoticeLeaveTimer);
    liveNoticeLeaveTimer = null;
  }

  const iconMap = {
    success: 'fa-circle-check text-emerald-400',
    warning: 'fa-triangle-exclamation text-amber-300',
    error: 'fa-circle-exclamation text-rose-400',
    info: 'fa-sparkles text-amber-300'
  };
  const iconCls = iconMap[tone] || iconMap.info;

  slot.innerHTML = `
    <div class="bday-live-notice-card is-${escapeHTML(tone)} flex items-center gap-3">
      <span class="bday-wax-seal shrink-0"><i class="fa-solid ${iconCls}"></i></span>
      <div class="min-w-0 text-left flex-1">
        <p class="text-xs font-bold text-amber-200 leading-snug">${escapeHTML(title)}</p>
        ${subtitle ? `<p class="text-[11px] text-white/85 leading-snug mt-0.5">${escapeHTML(subtitle)}</p>` : ''}
      </div>
    </div>
  `;

  liveNoticeTimer = setTimeout(() => {
    const card = slot.querySelector('.bday-live-notice-card');
    if (card) card.classList.add('is-leaving');
    liveNoticeLeaveTimer = setTimeout(() => {
      slot.replaceChildren();
    }, 270);
  }, durationMs);
}

function renderSpotlightPopOnly() {
  if (!liveState.isOpen) return;
  const slot = document.getElementById('bday-spotlight-pop-slot');
  if (!slot) return;
  slot.innerHTML = renderMemberSpotlightPopHtml(
    liveState.spotlightWish,
    liveState.roomStatus,
    liveState.spotlightPopDismissed,
    liveState.spotlightPopMinimized
  );
}

function triggerHoldHintShake(btnEl) {
  if (btnEl && btnEl.classList) {
    btnEl.classList.remove('bday-hold-shake');
    void btnEl.offsetWidth;
    btnEl.classList.add('bday-hold-shake');
  }
  playSoftClick();
}

function startSyncedCountdown(endsAtIso) {
  clearCountdownTimer();
  const targetMs = endsAtIso ? new Date(endsAtIso).getTime() : (Date.now() + 25000);

  const updateTick = () => {
    const remainMs = Math.max(0, targetMs - Date.now());
    const nextSec = Math.ceil(remainMs / 1000);
    if (nextSec !== liveState.countdownSec) {
      liveState.countdownSec = nextSec;
      const displayEl = document.getElementById('bday-countdown-display');
      if (displayEl) {
        displayEl.textContent = nextSec > 0 ? String(nextSec) : 'THỔI NẾN!';
      }
    }

    if (remainMs <= 0) {
      clearCountdownTimer();
      liveState.countdownSec = 0;
      if (!liveState.hasBlown) {
        liveState.hasBlown = true;
        liveState.blowProgress = 100;
      }
      if (liveState.roomStatus === 'blow_countdown') {
        renderFullModal();
        // Tự kiểm tra lại trạng thái DB với jitter ngẫu nhiên 1.2s–3.5s để tránh 50 máy gọi REST cùng lúc
        const jitterMs = 1200 + Math.floor(Math.random() * 2300);
        setTimeout(async () => {
          if (!liveState.isOpen || liveState.roomStatus !== 'blow_countdown') return;
          try {
            const res = await callApi('getBirthdayLiveState', {}, { skipCache: true });
            if (res && res.success && res.data && res.data.room_status === 'celebration') {
              applyIncomingLiveState(res.data, true);
            }
          } catch (_) {}
        }, jitterMs);
      }
    }
  };

  updateTick();
  countdownTimer = setInterval(updateTick, 200);
}

function applyIncomingLiveState(nextState, fromRealtime = false) {
  if (!nextState || typeof nextState !== 'object') return;
  const prevStatus = liveState.roomStatus;
  const prevEndsAt = liveState.countdownEndsAt;
  const nextStatus = nextState.room_status || liveState.roomStatus || 'closed';

  liveState.roomStatus = nextStatus;
  liveState.countdownEndsAt = nextState.countdown_ends_at || null;
  liveState.liveRewardUnlocked = Boolean(nextState.live_reward_unlocked || nextStatus === 'celebration');
  if (nextState.updated_at) liveState.lastStateUpdatedAt = String(nextState.updated_at);

  appState.birthdayLiveState = {
    room_status: liveState.roomStatus,
    countdown_ends_at: liveState.countdownEndsAt,
    live_reward_unlocked: liveState.liveRewardUnlocked,
    updated_at: nextState.updated_at || new Date().toISOString()
  };

  if (nextStatus === 'blow_countdown') {
    const prevMs = prevEndsAt ? Date.parse(prevEndsAt) : NaN;
    const nextMs = liveState.countdownEndsAt ? Date.parse(liveState.countdownEndsAt) : NaN;
    const endsAtShiftedSignificantly = Number.isFinite(prevMs) && Number.isFinite(nextMs)
      ? Math.abs(nextMs - prevMs) > 5000
      : false;
    const isNewBlowRound = prevStatus !== 'blow_countdown' || endsAtShiftedSignificantly;
    if (isNewBlowRound) {
      liveState.hasBlown = false;
      liveState.blowProgress = 0;
    }
    startSyncedCountdown(liveState.countdownEndsAt || new Date(Date.now() + 25000).toISOString());
  } else {
    clearCountdownTimer();
    stopBlowHold();
  }

  if (fromRealtime && prevStatus !== nextStatus) {
    if (nextStatus === 'lighting') {
      playTing();
    } else if (nextStatus === 'celebration') {
      playFireworkPop();
      playFanfare();
      showBirthdayLiveNotice('Chúc Mừng Sinh Nhật CLB 25/12!', 'Quà Phòng Live & Thiệp Kỷ Niệm đã mở khóa.', 'success');
    }
  }

  renderFullModal();
}

function handleWishRealtimeChange(payload) {
  if (!payload) return;
  const eventType = payload.eventType;
  if (eventType === 'INSERT' || eventType === 'UPDATE') {
    const row = payload.new ? normalizeBirthdayWishRow(payload.new) : null;
    if (row && row.mssv) {
      liveState.wishesMap.set(normalizeMssv(row.mssv), row);
      scheduleThrottledCakeRender();
    }
  } else if (eventType === 'DELETE') {
    const oldRow = payload.old;
    const oldKey = oldRow && (oldRow.mssv || oldRow.guest_session_key);
    if (oldKey) {
      liveState.wishesMap.delete(normalizeMssv(oldKey));
      scheduleThrottledCakeRender();
    } else if (oldRow && oldRow.id !== undefined) {
      liveState.wishesMap.forEach((v, k) => {
        if (String(v.id) === String(oldRow.id)) liveState.wishesMap.delete(k);
      });
      scheduleThrottledCakeRender();
    }
  }
}

function handleConfigRealtimeChange(payload) {
  const row = payload && payload.new;
  if (!row || row.config_key !== 'birthday_2512_live_state') return;
  let val = row.config_value;
  if (typeof val === 'string') {
    try { val = JSON.parse(val); } catch (_) { val = null; }
  }
  if (val && typeof val === 'object') {
    applyIncomingLiveState(val, true);
  }
}

function clearLiveReconnectTimers() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (fallbackPollTimer) {
    clearTimeout(fallbackPollTimer);
    fallbackPollTimer = null;
  }
  if (resyncJitterTimer) {
    clearTimeout(resyncJitterTimer);
    resyncJitterTimer = null;
  }
}

function syncRealtimeClientAuth(client) {
  if (!client || !client.realtime || typeof client.realtime.setAuth !== 'function') return;
  const jwt = getSupabaseJwt();
  const activeUrl = String(client.supabaseUrl || '').replace(/\/+$/, '');
  let isJwtForProject = false;
  if (jwt && activeUrl) {
    try {
      const parts = jwt.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        isJwtForProject = String((payload && payload.iss) || '').startsWith(activeUrl);
      }
    } catch (_) {
      isJwtForProject = false;
    }
  }
  client.realtime.setAuth(isJwtForProject ? jwt : null);
}

function startLiveFallbackPolling() {
  if (fallbackPollTimer || !liveState.isOpen || isMockMode()) return;
  updateLiveConnectionBadge('polling');
  const scheduleNext = () => {
    if (!liveState.isOpen || liveState.connectionStatus === 'connected') {
      fallbackPollTimer = null;
      return;
    }
    const delay = FALLBACK_POLL_BASE_MS + Math.floor(Math.random() * 3000);
    fallbackPollTimer = setTimeout(async () => {
      fallbackPollTimer = null;
      if (!liveState.isOpen || liveState.connectionStatus === 'connected') return;
      try {
        const res = await callApi('getBirthdayLiveState', {}, { skipCache: true });
        if (res && res.success && res.data) {
          const nextUpdated = String(res.data.updated_at || '');
          const statusChanged = res.data.room_status !== liveState.roomStatus;
          if (statusChanged || (nextUpdated && nextUpdated !== liveState.lastStateUpdatedAt)) {
            applyIncomingLiveState(res.data, statusChanged);
            await fetchInitialRoomData();
          }
        }
      } catch (_) {}
      if (liveState.isOpen && liveState.connectionStatus !== 'connected') {
        scheduleNext();
      }
    }, delay);
  };
  scheduleNext();
}

function scheduleLiveReconnect() {
  if (!liveState.isOpen || isMockMode() || reconnectTimer) return;
  const idx = Math.min(reconnectAttempts, RECONNECT_BACKOFF_MS.length - 1);
  const jitter = 500 + Math.floor(Math.random() * 1300);
  const delay = RECONNECT_BACKOFF_MS[idx] + jitter;
  reconnectAttempts += 1;

  if (reconnectAttempts >= 3) {
    startLiveFallbackPolling();
  } else {
    updateLiveConnectionBadge('reconnecting');
  }

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (!liveState.isOpen) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      scheduleLiveReconnect();
      return;
    }
    await ensureValidSupabaseSession().catch(() => {});
    await subscribeBirthdayChannel();
    if (liveState.isOpen && Date.now() - lastResyncAt > RESYNC_COOLDOWN_MS) {
      lastResyncAt = Date.now();
      await fetchInitialRoomData().catch(() => {});
    }
  }, delay);
}

function attachLiveResilienceListeners() {
  if (typeof window === 'undefined' || liveOnlineHandler) return;
  const triggerJitteredResync = (forceReconnect = false) => {
    if (!liveState.isOpen || isMockMode()) return;
    if (resyncJitterTimer) return;
    const jitter = 800 + Math.floor(Math.random() * 1800);
    resyncJitterTimer = setTimeout(async () => {
      resyncJitterTimer = null;
      if (!liveState.isOpen) return;
      const now = Date.now();
      if (forceReconnect || liveState.connectionStatus !== 'connected') {
        reconnectAttempts = 0;
        await ensureValidSupabaseSession().catch(() => {});
        await subscribeBirthdayChannel();
      }
      if (now - lastResyncAt >= RESYNC_COOLDOWN_MS) {
        lastResyncAt = now;
        await fetchInitialRoomData().catch(() => {});
      }
    }, jitter);
  };

  liveOnlineHandler = () => {
    updateLiveConnectionBadge('reconnecting');
    triggerJitteredResync(true);
  };
  liveOfflineHandler = () => {
    updateLiveConnectionBadge('reconnecting');
  };
  liveVisibilityHandler = () => {
    if (document.visibilityState === 'hidden') {
      lastHiddenAt = Date.now();
      return;
    }
    if (document.visibilityState === 'visible') {
      const hiddenDur = lastHiddenAt ? (Date.now() - lastHiddenAt) : 0;
      if (hiddenDur >= 5000 || liveState.connectionStatus !== 'connected') {
        triggerJitteredResync(liveState.connectionStatus !== 'connected');
      }
    }
  };

  window.addEventListener('online', liveOnlineHandler);
  window.addEventListener('offline', liveOfflineHandler);
  document.addEventListener('visibilitychange', liveVisibilityHandler);
}

function detachLiveResilienceListeners() {
  if (typeof window !== 'undefined') {
    if (liveOnlineHandler) window.removeEventListener('online', liveOnlineHandler);
    if (liveOfflineHandler) window.removeEventListener('offline', liveOfflineHandler);
  }
  if (typeof document !== 'undefined' && liveVisibilityHandler) {
    document.removeEventListener('visibilitychange', liveVisibilityHandler);
  }
  liveOnlineHandler = null;
  liveOfflineHandler = null;
  liveVisibilityHandler = null;
}

async function subscribeBirthdayChannel() {
  await unsubscribeBirthdayChannel();
  if (isMockMode()) {
    updateLiveConnectionBadge('connected');
    return;
  }

  try {
    await ensureValidSupabaseSession().catch(() => {});
    const client = await getSupabaseClient();
    if (!client) {
      scheduleLiveReconnect();
      return;
    }
    syncRealtimeClientAuth(client);
    activeSupabaseClient = client;

    const channel = client.channel(CHANNEL_NAME, {
      config: { broadcast: { self: false } }
    });

    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'campaign_wishes', filter: `campaign_id=eq.${CAMPAIGN_ID}` },
        handleWishRealtimeChange
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'system_configs', filter: 'config_key=eq.birthday_2512_live_state' },
        handleConfigRealtimeChange
      )
      .on('broadcast', { event: 'phase_change' }, ({ payload }) => {
        if (payload) applyIncomingLiveState(payload, true);
      })
      .on('broadcast', { event: 'blow_countdown_start' }, ({ payload }) => {
        const durMs = Number(payload && payload.duration_ms);
        const endsAt = (payload && payload.ends_at)
          ? payload.ends_at
          : ((Number.isFinite(durMs) && durMs >= 1000 && durMs <= 60000)
            ? new Date(Date.now() + durMs).toISOString()
            : new Date(Date.now() + 25000).toISOString());
        liveState.windTilt = 0.25;
        applyIncomingLiveState({
          room_status: 'blow_countdown',
          countdown_ends_at: endsAt,
          live_reward_unlocked: false
        }, true);
      })
      .on('broadcast', { event: 'spotlight_wish' }, ({ payload }) => {
        liveState.spotlightWish = (payload && payload.wish) ? payload.wish : null;
        liveState.spotlightPopDismissed = false;
        if (liveState.spotlightWish) {
          playEnvelopeOpen();
        }
        renderSpotlightPopOnly();
      })
      .on('broadcast', { event: 'wishes_reset' }, ({ payload }) => {
        liveState.wishesMap.clear();
        liveState.openedMssvs.clear();
        liveState.openedWishMssv = null;
        liveState.spotlightWish = null;
        liveState.spotlightPopDismissed = false;
        liveState.claimedReward = null;
        if (appState.user && Array.isArray(appState.user.member_gifts)) {
          appState.user.member_gifts = appState.user.member_gifts.filter(
            (g) => !(String(g.gift_id || '').toUpperCase() === LIVE_GIFT_ID
              && (!g.campaign_id || String(g.campaign_id).toUpperCase() === CAMPAIGN_ID))
          );
        }
        liveState.hasBlown = false;
        liveState.blowProgress = 0;
        liveState.windTilt = 0;
        const nextLive = (payload && payload.live_state) || {
          room_status: 'open_wishes',
          countdown_ends_at: null,
          live_reward_unlocked: false
        };
        applyIncomingLiveState(nextLive, false);
        showBirthdayLiveNotice('Phòng Live đã làm mới', 'MC vừa mở lượt nghi thức mới!', 'info');
      });

    let retriedAnon = false;
    channel.subscribe((status, err) => {
      if (!liveState.isOpen) return;
      if (status === 'SUBSCRIBED') {
        reconnectAttempts = 0;
        if (fallbackPollTimer) {
          clearTimeout(fallbackPollTimer);
          fallbackPollTimer = null;
        }
        updateLiveConnectionBadge('connected');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        const errText = String((err && err.message) || err || '');
        if (status === 'CHANNEL_ERROR' && !retriedAnon && errText.includes('JwtSignerError')) {
          retriedAnon = true;
          if (client.realtime && typeof client.realtime.setAuth === 'function') {
            client.realtime.setAuth(null);
          }
          scheduleLiveReconnect();
          return;
        }
        if (liveState.isOpen) {
          scheduleLiveReconnect();
        }
      }
    });
    activeChannel = channel;
  } catch (err) {
    console.warn('[BirthdayLive] Không thể mở kênh Realtime bht-birthday-2512:', err);
    scheduleLiveReconnect();
  }
}

async function unsubscribeBirthdayChannel() {
  if (activeChannel) {
    try {
      await activeChannel.unsubscribe();
    } catch (_) {}
    if (activeSupabaseClient && typeof activeSupabaseClient.removeChannel === 'function') {
      try {
        activeSupabaseClient.removeChannel(activeChannel);
      } catch (_) {}
    }
    activeChannel = null;
  }
}

function handleModalInput(ev) {
  const target = ev && ev.target;
  if (!target) return;
  if (target.id === 'bday-wish-input') {
    liveState.draftWishText = String(target.value || '').slice(0, 120);
    const counterEl = document.getElementById('bday-wish-char-count');
    if (counterEl) {
      counterEl.textContent = `${liveState.draftWishText.length}/120`;
    }
  } else if (target.id === 'bday-secret-wish-input') {
    liveState.secretWish = String(target.value || '').slice(0, 90);
    try {
      const user = getCurrentUser();
      if (typeof localStorage !== 'undefined' && user && user.mssv) {
        localStorage.setItem(getSecretWishStorageKey(user.mssv), liveState.secretWish);
      }
    } catch (_) {}
  }
}

function updatePersonalCandleVisual(mode, pct) {
  const stage = document.getElementById('bday-personal-candle-stage');
  if (!stage) return;
  const ratio = Math.max(0, Math.min(1, Number(pct) / 100));
  const user = getCurrentUser();
  const myWish = user && user.mssv ? liveState.wishesMap.get(normalizeMssv(user.mssv)) : null;
  const candleColor = (myWish && myWish.candle_color) ? myWish.candle_color : liveState.selectedColor;

  if (mode === 'light') {
    const isIgniting = ratio >= 0.08;
    const prevIgniting = stage.dataset.igniting === '1';
    if (isIgniting !== prevIgniting) {
      stage.dataset.igniting = isIgniting ? '1' : '0';
      stage.innerHTML = renderCandleSvg(candleColor, isIgniting, false);
    }
    const scale = 0.94 + ratio * 0.14;
    const glowPx = Math.round(ratio * 26);
    const bright = 0.85 + ratio * 0.55;
    stage.style.transform = `scale(${scale.toFixed(3)})`;
    stage.style.opacity = '1';
    stage.style.filter = isIgniting
      ? `brightness(${bright.toFixed(2)}) drop-shadow(0 0 ${glowPx}px rgba(245, 158, 11, ${(0.25 + ratio * 0.65).toFixed(2)}))`
      : '';
    return;
  }

  if (mode === 'blow') {
    const tiltDeg = (ratio * 22).toFixed(1);
    const scale = (1 - ratio * 0.16).toFixed(3);
    const opacity = Math.max(0.28, 1 - ratio * 0.72).toFixed(2);
    stage.style.transform = `rotate(${tiltDeg}deg) scale(${scale})`;
    stage.style.opacity = opacity;
    stage.style.filter = `brightness(${(1.1 - ratio * 0.45).toFixed(2)})`;
  }
}

function resetPersonalCandleVisual(mode) {
  const stage = document.getElementById('bday-personal-candle-stage');
  if (!stage) return;
  stage.style.transform = '';
  stage.style.opacity = '';
  stage.style.filter = '';
  if (mode === 'light' && stage.dataset.igniting === '1') {
    stage.dataset.igniting = '0';
    const user = getCurrentUser();
    const myWish = user && user.mssv ? liveState.wishesMap.get(normalizeMssv(user.mssv)) : null;
    const candleColor = (myWish && myWish.candle_color) ? myWish.candle_color : liveState.selectedColor;
    stage.innerHTML = renderCandleSvg(candleColor, false, false);
  }
}

function handleModalPointerDown(ev) {
  const target = ev && ev.target && ev.target.closest ? ev.target : null;
  if (!target) return;

  // 1. Nhấn giữ nút THỔI NẾN (1.1 giây) — hiển thị % trong nút & ngọn lửa nghiêng/mờ theo %
  const blowBtn = target.closest('#bday-blow-btn');
  if (blowBtn && !blowBtn.disabled && !liveState.hasBlown) {
    isHoldingBlow = true;
    blowHoldStartTs = performance.now();
    let vibratedHalf = false;
    playSoftClick();

    const stepBlow = (now) => {
      if (!isHoldingBlow || liveState.hasBlown) return;
      const elapsed = now - blowHoldStartTs;
      const pct = Math.min(100, (elapsed / BLOW_HOLD_DURATION_MS) * 100);
      liveState.blowProgress = pct;
      const rounded = Math.round(pct);
      const fillEl = document.getElementById('bday-blow-btn-fill');
      const txtEl = document.getElementById('bday-blow-btn-text');
      if (fillEl) fillEl.style.width = `${rounded}%`;
      if (txtEl) txtEl.textContent = `Đang thổi nến... ${rounded}%`;
      updatePersonalCandleVisual('blow', pct);
      if (!vibratedHalf && pct >= 50) {
        vibratedHalf = true;
        try { if (navigator.vibrate) navigator.vibrate(14); } catch (_) {}
      }

      if (pct >= 100) {
        stopBlowHold();
        justCompletedBlowAt = Date.now();
        completeBlowCandle();
        return;
      }
      blowRafId = requestAnimationFrame(stepBlow);
    };
    blowRafId = requestAnimationFrame(stepBlow);
    return;
  }

  // 2. Nhấn giữ nút THẮP NẾN (0.85 giây) — hiển thị % trong nút & lửa sáng dần theo %
  const lightBtn = target.closest('[data-hold-light="1"]');
  if (lightBtn && !lightBtn.disabled && !isLightingInFlight) {
    const user = getCurrentUser();
    const myWish = user && user.mssv ? liveState.wishesMap.get(normalizeMssv(user.mssv)) : null;
    if (!myWish || myWish.is_lit) return;

    isHoldingLight = true;
    lightHoldStartTs = performance.now();
    let vibratedHalf = false;
    playSoftClick();

    const stepLight = (now) => {
      if (!isHoldingLight || isLightingInFlight) return;
      const elapsed = now - lightHoldStartTs;
      const pct = Math.min(100, (elapsed / LIGHT_HOLD_DURATION_MS) * 100);
      const rounded = Math.round(pct);
      const fillEl = document.getElementById('bday-light-btn-fill');
      const txtEl = document.getElementById('bday-light-btn-text');
      if (fillEl) fillEl.style.width = `${rounded}%`;
      if (txtEl) txtEl.textContent = `Đang châm lửa... ${rounded}%`;
      updatePersonalCandleVisual('light', pct);
      if (!vibratedHalf && pct >= 50) {
        vibratedHalf = true;
        try { if (navigator.vibrate) navigator.vibrate(14); } catch (_) {}
      }

      if (pct >= 100) {
        stopLightHold();
        justCompletedLightAt = Date.now();
        executeLightBirthdayCandle(lightBtn);
        return;
      }
      lightRafId = requestAnimationFrame(stepLight);
    };
    lightRafId = requestAnimationFrame(stepLight);
  }
}

function handleModalPointerUp() {
  if (isHoldingBlow) {
    stopBlowHold();
    if (!liveState.hasBlown && liveState.blowProgress < 100) {
      liveState.blowProgress = 0;
      const fillEl = document.getElementById('bday-blow-btn-fill');
      const txtEl = document.getElementById('bday-blow-btn-text');
      if (fillEl) fillEl.style.width = '0%';
      if (txtEl) txtEl.textContent = 'Nhấn & Giữ Để Thổi Nến';
      resetPersonalCandleVisual('blow');
    }
  }
  if (isHoldingLight) {
    stopLightHold();
    if (!isLightingInFlight) {
      const fillEl = document.getElementById('bday-light-btn-fill');
      const txtEl = document.getElementById('bday-light-btn-text');
      if (fillEl) fillEl.style.width = '0%';
      if (txtEl) txtEl.textContent = 'Giữ Để Châm Lửa Thắp Nến';
      resetPersonalCandleVisual('light');
    }
  }
}

function completeBlowCandle() {
  if (liveState.hasBlown) return;
  liveState.hasBlown = true;
  liveState.blowProgress = 100;
  liveState.windTilt = 1;
  playWindWhoosh();
  playCandleChime(liveState.wishesMap.size);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([20, 40, 80]);
    }
  } catch (_) {}
  if (activeChannel) {
    const user = getCurrentUser();
    const mssv = normalizeMssv(user && user.mssv) || `GUEST_${Date.now()}`;
    const pulseJitterMs = Math.floor(Math.random() * 1800);
    setTimeout(() => {
      if (!liveState.isOpen || !activeChannel) return;
      activeChannel.send({
        type: 'broadcast',
        event: 'blow_pulse',
        payload: { mssv }
      }).catch(() => {});
    }, pulseJitterMs);
  }
  showBirthdayLiveNotice('Đã thổi tắt ngọn nến!', 'Bạn đã góp hơi cùng toàn thể CLB!', 'success');
  renderCakeAndWallOnly();
}

function attachModalInteractions(modal) {
  if (!modal || modalListenersAttached) return;
  modalListenersAttached = true;
  modal.addEventListener('input', handleModalInput);
  modal.addEventListener('pointerdown', handleModalPointerDown);
  window.addEventListener('pointerup', handleModalPointerUp);
  window.addEventListener('pointercancel', handleModalPointerUp);
}

function detachModalInteractions() {
  const modal = document.getElementById('modal-birthday-2512-live');
  if (modal && modalListenersAttached) {
    modal.removeEventListener('input', handleModalInput);
    modal.removeEventListener('pointerdown', handleModalPointerDown);
  }
  window.removeEventListener('pointerup', handleModalPointerUp);
  window.removeEventListener('pointercancel', handleModalPointerUp);
  modalListenersAttached = false;
}

async function fetchInitialRoomData() {
  const guest = loadSavedGuestSession();
  let stateData = null;
  let list = [];

  if (guest && guest.invite_code && !(appState.user && appState.user.mssv)) {
    const snapRes = await callApi('guestGetBirthdayRoomSnapshot', { invite_code: guest.invite_code }, { skipCache: true }).catch(() => null);
    if (snapRes && snapRes.success && snapRes.data) {
      stateData = snapRes.data.live_state || null;
      list = Array.isArray(snapRes.data.wishes) ? snapRes.data.wishes : [];
    }
  } else {
    const [stateRes, wishesRes] = await Promise.all([
      callApi('getBirthdayLiveState', {}, { skipCache: true }).catch(() => null),
      callApi('getBirthdayWishes', { campaign_id: CAMPAIGN_ID, include_hidden: false }, { skipCache: true }).catch(() => null)
    ]);
    stateData = (stateRes && stateRes.success && stateRes.data) ? stateRes.data : null;
    list = (wishesRes && wishesRes.success && Array.isArray(wishesRes.data)) ? wishesRes.data : [];
  }

  liveState.wishesMap.clear();
  list.forEach((row) => {
    if (row && row.mssv) {
      liveState.wishesMap.set(normalizeMssv(row.mssv), row);
    }
  });

  const user = getCurrentUser();
  const myWish = user && user.mssv ? liveState.wishesMap.get(normalizeMssv(user.mssv)) : null;
  if (myWish) {
    liveState.selectedColor = myWish.candle_color || 'amber';
    liveState.draftWishText = myWish.wish_text || '';
  }

  const finalState = stateData
    || appState.birthdayLiveState
    || { room_status: 'closed', countdown_ends_at: null, live_reward_unlocked: false };

  applyIncomingLiveState(finalState, false);
}

// ====================================================================
// PUBLIC EXPORTS (CALLED BY ACTION REGISTRY & APP.JS)
// ====================================================================

export async function openBirthdayLiveRoom() {
  ensureStylesheetLoaded('css/birthday2512.css');
  const modal = document.getElementById('modal-birthday-2512-live');
  if (!modal) {
    showToast('Không tìm thấy khung Phòng Nghi Thức 25/12 trong giao diện hiện tại.', 'warning');
    return;
  }

  // Đồng bộ URL Hash lên #birthday-2512 để khi F5/Reload tự quay lại đúng phòng
  if (typeof window !== 'undefined' && window.history && window.location.hash !== '#birthday-2512') {
    try { window.history.replaceState(null, '', '#birthday-2512'); } catch (_) {}
  }

  if (liveState.isOpen) {
    await fetchInitialRoomData().catch(() => {});
    return;
  }

  liveState.isOpen = true;
  liveState.openedWishMssv = null;
  liveState.cakeViewMode = getDefaultCakeViewMode();
  liveState.connectionStatus = 'connected';
  reconnectAttempts = 0;
  lastResyncAt = Date.now();
  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');

  attachModalInteractions(modal);
  attachLiveResilienceListeners();
  if (!unregisterCleanup) {
    unregisterCleanup = registerViewCleanup(() => {
      closeBirthdayLiveRoom({ preserveHash: true });
    });
  }

  // Tạm dừng kênh nền để mỗi máy Member chỉ giữ đúng 1 kết nối WebSocket (bảo vệ Free Tier)
  pauseRealtimeSyncForLiveRoom().catch(() => {});

  renderFullModal();
  await fetchInitialRoomData();
  await subscribeBirthdayChannel();
}

export async function closeBirthdayLiveRoom(options = {}) {
  const preserveHash = Boolean(options && options.preserveHash);
  liveState.isOpen = false;
  liveState.openedWishMssv = null;
  liveState.candleWaveOpen = false;
  liveState.cakeViewMode = null;
  disposeLiveStage3D();
  releaseCandleWakeLock();
  clearCountdownTimer();
  clearLiveReconnectTimers();
  detachLiveResilienceListeners();
  stopBlowHold();
  stopLightHold();
  stopMemberTypewriter();
  if (applauseBatchTimer) {
    clearTimeout(applauseBatchTimer);
    applauseBatchTimer = null;
    pendingApplausePayload = null;
  }
  if (liveNoticeTimer) {
    clearTimeout(liveNoticeTimer);
    liveNoticeTimer = null;
  }
  if (liveNoticeLeaveTimer) {
    clearTimeout(liveNoticeLeaveTimer);
    liveNoticeLeaveTimer = null;
  }

  if (cakeThrottleTimer) {
    clearTimeout(cakeThrottleTimer);
    cakeThrottleTimer = null;
  }

  detachModalInteractions();
  await unsubscribeBirthdayChannel();

  if (unregisterCleanup) {
    unregisterCleanup();
    unregisterCleanup = null;
  }

  const modal = document.getElementById('modal-birthday-2512-live');
  if (modal) {
    modal.classList.add('hidden');
    modal.replaceChildren();
  }
  document.body.classList.remove('overflow-hidden');

  // Trả URL về #dashboard khi người dùng chủ động đóng phòng
  if (!preserveHash && typeof window !== 'undefined' && window.history) {
    const rawHash = String(window.location.hash || '').trim().toLowerCase().replace(/^#\/?/, '').replace(/\/+$/, '');
    if (rawHash === 'birthday-2512') {
      try { window.history.replaceState(null, '', '#dashboard'); } catch (_) {}
    }
  }

  // Khôi phục kênh đồng bộ nền khi rời Phòng 25/12
  resumeRealtimeSyncAfterLiveRoom().catch(() => {});
}

export async function refreshBirthdayLiveRoom(btnEl) {
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    await fetchInitialRoomData();
    showBirthdayLiveNotice('Đã làm mới Phòng Live', 'Trạng thái và danh sách nến đã đồng bộ.', 'info', 2200);
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export function toggleBirthdaySound() {
  const next = toggleSound();
  renderFullModal();
  showBirthdayLiveNotice(`Âm thanh Phòng Sinh Nhật: ${next ? 'BẬT' : 'TẮT'}`, '', 'info', 2000);
}

export function setBirthdayCakeMode(mode) {
  if (!liveState.isOpen) return;
  const nextMode = String(mode || '').trim().toLowerCase() === '3d' ? '3d' : '2d';
  if (nextMode === '3d' && isReducedMotionPreferred()) {
    showToast('Thiết bị đang bật Giảm chuyển động (Reduced Motion), giữ chế độ bánh 2D.', 'info');
    return;
  }
  if (liveState.cakeViewMode === nextMode) return;
  playSoftClick();
  liveState.cakeViewMode = nextMode;
  if (nextMode === '2d' && liveStage3dController && liveStage3dController.isReady()) {
    liveStage3dController.setPaused(true);
    liveStage3dController.detach();
  }
  renderCakeAndWallOnly();
}

export function selectBirthdayCandleColor(colorId) {
  if (!colorId) return;
  liveState.selectedColor = String(colorId).trim();
  const textarea = document.getElementById('bday-wish-input');
  if (textarea) {
    liveState.draftWishText = textarea.value;
  }
  playSoftClick();
  const stageSlot = document.getElementById('bday-live-stage-slot');
  if (stageSlot) {
    stageSlot.innerHTML = renderMemberPhaseStageHtml(buildRenderSnapshot());
  }
}

export function openBirthdayEnvelope(mssv) {
  const key = normalizeMssv(mssv);
  if (!key || !liveState.wishesMap.has(key)) return;
  liveState.openedMssvs.add(key);
  liveState.openedWishMssv = key;
  playEnvelopeOpen();
  renderEnvelopeOverlayOnly();
  renderCakeAndWallOnly();
  const wish = liveState.wishesMap.get(key);
  if (wish) {
    startMemberLetterTypewriter(wish.wish_text || '');
  }
}

function spawnMemberSendFlight() {
  if (typeof document === 'undefined') return;
  const host = document.createElement('div');
  host.className = 'bday-member-send-flight';
  host.setAttribute('aria-hidden', 'true');
  host.innerHTML = `
    <div class="bday-member-send-envelope px-5 py-3.5 rounded-2xl bg-[#1C2420]/95 border border-amber-400/70 shadow-2xl flex items-center gap-3 text-amber-100">
      <span class="bday-wax-seal"><i class="fa-solid fa-paper-plane"></i></span>
      <div class="text-left">
        <p class="text-xs font-bold text-amber-300 uppercase tracking-wider">Đang bay lên Màn Chiếu...</p>
        <p class="text-[11px] text-white/85">Lời chúc &amp; ngọn nến của bạn đã được gửi đi!</p>
      </div>
    </div>
  `;
  document.body.appendChild(host);
  setTimeout(() => {
    if (host.parentNode) host.parentNode.removeChild(host);
  }, 1300);
}

export function closeBirthdayEnvelope() {
  stopMemberTypewriter();
  liveState.openedWishMssv = null;
  renderEnvelopeOverlayOnly();
}

export async function handleSubmitBirthdayWish(formEl) {
  const inputEl = formEl ? formEl.querySelector('#bday-wish-input') : document.getElementById('bday-wish-input');
  const wishText = String((inputEl && inputEl.value) || liveState.draftWishText || '').trim();

  if (!wishText) {
    showFormError(formEl || 'form-birthday-wish', 'Vui lòng nhập lời chúc mừng sinh nhật CLB trước khi cắm nến!', inputEl);
    return;
  }
  if (wishText.length > 120) {
    showFormError(formEl || 'form-birthday-wish', 'Lời chúc tối đa 120 ký tự.', inputEl);
    return;
  }

  const user = getCurrentUser();
  const guest = loadSavedGuestSession();
  const isGuestMode = Boolean(guest && user && user.is_guest);
  const payload = isGuestMode
    ? {
        invite_code: guest.invite_code,
        device_key: getOrCreateWalkinDeviceKey(),
        wish_text: wishText,
        candle_color: liveState.selectedColor || 'amber',
        full_name: guest.full_name,
        guest_title: guest.guest_title,
        organization: guest.organization
      }
    : {
        campaign_id: CAMPAIGN_ID,
        wish_text: wishText,
        candle_color: liveState.selectedColor || 'amber',
        full_name: user.full_name || user.mssv || 'Thành viên CLB'
      };

  const res = await callApi(isGuestMode ? 'guestUpsertBirthdayWish' : 'upsertBirthdayWish', payload, { skipCache: true });
  if (!res || !res.success) {
    showBirthdayLiveNotice('Chưa gửi được lời chúc', (res && res.message) || 'Vui lòng thử lại!', 'error');
    return;
  }

  const savedRow = res.data || {
    ...payload,
    mssv: normalizeMssv(user.mssv),
    is_lit: false,
    is_hidden: false,
    created_at: new Date().toISOString()
  };

  liveState.wishesMap.set(normalizeMssv(savedRow.mssv || user.mssv), savedRow);
  liveState.draftWishText = savedRow.wish_text || wishText;
  playEnvelopeSend();
  spawnMemberSendFlight();
  renderFullModal();
}

async function executeLightBirthdayCandle(btnEl) {
  if (isLightingInFlight) return;
  isLightingInFlight = true;
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const user = getCurrentUser();
    const guest = loadSavedGuestSession();
    const isGuestMode = Boolean(guest && user && user.is_guest);
    const res = await callApi(
      isGuestMode ? 'guestLightBirthdayCandle' : 'lightBirthdayCandle',
      isGuestMode
        ? { invite_code: guest.invite_code, device_key: getOrCreateWalkinDeviceKey() }
        : { campaign_id: CAMPAIGN_ID },
      { skipCache: true }
    );
    if (!res || !res.success) {
      showBirthdayLiveNotice('Chưa thể thắp nến', (res && res.message) || 'Vui lòng thử lại!', 'error');
      return;
    }
    const myKey = normalizeMssv(user && user.mssv);
    const existing = liveState.wishesMap.get(myKey) || {};
    const updatedRow = res.data || { ...existing, mssv: myKey, is_lit: true, lit_at: new Date().toISOString() };
    liveState.wishesMap.set(normalizeMssv(updatedRow.mssv || myKey), updatedRow);
    playCandleChime(liveState.wishesMap.size);
    showBirthdayLiveNotice('Ngọn nến đã bừng sáng!', 'Ánh sáng của bạn đã lên chiếc bánh chung.', 'success');
    renderFullModal();
  } finally {
    isLightingInFlight = false;
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export async function handleLightBirthdayCandle(btnEl, forceImmediate = false) {
  if (forceImmediate) {
    return executeLightBirthdayCandle(btnEl);
  }
  // Nếu vừa hoàn tất nhấn giữ (< 650ms) thì bỏ qua sự kiện click theo sau
  if (Date.now() - justCompletedLightAt < 650) return;
  // Bắt buộc nhấn giữ khi bấm trên nút có data-hold-light="1"
  if (btnEl && btnEl.dataset && btnEl.dataset.holdLight === '1') {
    return;
  }
  return executeLightBirthdayCandle(btnEl);
}

export async function handleQuickPlantWish(btnEl) {
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const user = getCurrentUser();
    const guest = loadSavedGuestSession();
    const isGuestMode = Boolean(guest && user && user.is_guest);
    const upsertRes = await callApi(
      isGuestMode ? 'guestUpsertBirthdayWish' : 'upsertBirthdayWish',
      isGuestMode
        ? {
            invite_code: guest.invite_code,
            device_key: getOrCreateWalkinDeviceKey(),
            wish_text: 'Chúc mừng sinh nhật CLB Tin Học VNUF2 25/12 rực rỡ!',
            candle_color: liveState.selectedColor || 'amber',
            full_name: guest.full_name,
            guest_title: guest.guest_title,
            organization: guest.organization
          }
        : {
            campaign_id: CAMPAIGN_ID,
            wish_text: 'Chúc mừng sinh nhật CLB Tin Học VNUF2 25/12 rực rỡ!',
            candle_color: liveState.selectedColor || 'amber',
            full_name: user.full_name || user.mssv || 'Thành viên CLB'
          },
      { skipCache: true }
    );

    if (!upsertRes || !upsertRes.success) {
      showBirthdayLiveNotice('Chưa thể cắm nến nhanh', (upsertRes && upsertRes.message) || 'Vui lòng thử lại!', 'error');
      return;
    }
    if (upsertRes.data && upsertRes.data.mssv) {
      liveState.wishesMap.set(normalizeMssv(upsertRes.data.mssv), upsertRes.data);
    }
    await handleLightBirthdayCandle(null, true);
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export function selectSecretWishPreset(wishText) {
  const clean = String(wishText || '').trim().slice(0, 90);
  if (!clean) return;
  liveState.secretWish = clean;
  const inputEl = document.getElementById('bday-secret-wish-input');
  if (inputEl) inputEl.value = clean;
  try {
    const user = getCurrentUser();
    if (typeof localStorage !== 'undefined' && user && user.mssv) {
      localStorage.setItem(getSecretWishStorageKey(user.mssv), clean);
    }
  } catch (_) {}
  playSoftClick();
}

export function handleBlowBirthdayCandle() {
  if (liveState.hasBlown) return;
  if (Date.now() - justCompletedBlowAt < 650) return;
}

export async function handleClaimBirthdayLiveReward(btnEl) {
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const res = await callApi('claimBirthdayReward', {
      campaign_id: CAMPAIGN_ID,
      gift_id: LIVE_GIFT_ID,
      is_live_reward: true
    }, { skipCache: true });

    if (!res || !res.success) {
      showBirthdayLiveNotice('Chưa thể nhận Quà Live', (res && res.message) || 'Vui lòng thử lại sau!', 'warning');
      return;
    }

    const data = res.data || res;
    liveState.claimedReward = {
      claim_code: data.claim_code || 'BDAY-LIVE',
      coins_awarded: Number(data.coins_awarded || 250),
      is_x2: Boolean(data.is_x2),
      lit_count: Number(data.lit_count || 0),
      new_balance: data.new_balance !== undefined && data.new_balance !== null ? Number(data.new_balance) : null
    };

    // Đồng bộ số dư xu & danh sách quà vào appState.user ngay lập tức
    if (appState.user) {
      const nextGifts = Array.isArray(appState.user.member_gifts) ? [...appState.user.member_gifts] : [];
      if (!nextGifts.some((g) => String(g && g.gift_id || '').toUpperCase() === LIVE_GIFT_ID)) {
        nextGifts.push({
          mssv: appState.user.mssv,
          gift_id: LIVE_GIFT_ID,
          gift_name: data.gift_name || 'Quà Độc Quyền Phòng Live 25/12',
          gift_type: 'live_coins',
          bonus_value: liveState.claimedReward.coins_awarded,
          campaign_id: CAMPAIGN_ID,
          claim_code: liveState.claimedReward.claim_code,
          status: 'active',
          claimed_at: new Date().toISOString()
        });
      }
      const nextUser = {
        ...appState.user,
        member_gifts: nextGifts
      };
      if (data.new_balance !== undefined && data.new_balance !== null) {
        nextUser.coins_balance = Number(data.new_balance);
      }
      appState.user = nextUser;
    }

    playFanfare();
    renderFullModal();
    showBirthdayLiveNotice(
      `+${liveState.claimedReward.coins_awarded} Xu đã vào ví!`,
      liveState.claimedReward.is_x2 ? 'Đạt mốc 20+ nến (X2 Xu thưởng Live 25/12)' : 'Cảm ơn bạn đã tham gia Đêm Sinh Nhật CLB!',
      'success',
      3600
    );
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

/**
 * Gửi tia sáng / vỗ tay cổ vũ khi MC đang đọc thư Spotlight
 * - Cooldown 9s/lần + gom nhịp 1.5s trước khi phát Broadcast để chống quá tải Free Tier
 * - Gửi kèm target_mssv để Projector xếp hạng Top thư lên Thước Phim Kỷ Niệm
 */
export function handleSendBirthdayApplause() {
  if (liveState.roomStatus === 'blow_countdown') {
    showBirthdayLiveNotice('Đang thổi nến đồng bộ', 'Hãy tập trung giữ nút Thổi Nến trước nhé!', 'info', 1800);
    return;
  }
  const now = Date.now();
  const remainMs = APPLAUSE_COOLDOWN_MS - (now - lastApplauseSentAt);
  if (remainMs > 0) {
    const sec = Math.ceil(remainMs / 1000);
    showBirthdayLiveNotice(`Đợi ${sec} giây nữa nhé`, 'Tránh nghẽn mạng khi cả phòng cùng cổ vũ.', 'info', 1800);
    return;
  }
  lastApplauseSentAt = now;
  playSoftClick();

  const user = getCurrentUser();
  const targetMssv = normalizeMssv(liveState.spotlightWish && liveState.spotlightWish.mssv);
  pendingApplausePayload = {
    name: (user && user.full_name) || 'Thành viên CLB',
    target_mssv: targetMssv || ''
  };

  if (!applauseBatchTimer) {
    applauseBatchTimer = setTimeout(() => {
      applauseBatchTimer = null;
      const payloadToSend = pendingApplausePayload;
      pendingApplausePayload = null;
      if (activeChannel && payloadToSend) {
        activeChannel.send({
          type: 'broadcast',
          event: 'wish_applause',
          payload: payloadToSend
        }).catch(() => {});
      }
    }, APPLAUSE_BATCH_DELAY_MS);
  }

  const btn = document.getElementById('bday-send-applause-btn');
  if (btn) {
    btn.classList.add('opacity-80');
    setTimeout(() => {
      const b = document.getElementById('bday-send-applause-btn');
      if (b) b.classList.remove('opacity-80');
    }, APPLAUSE_COOLDOWN_MS);
  }

  showBirthdayLiveNotice(
    'Đã gửi lời cổ vũ!',
    liveState.spotlightWish && liveState.spotlightWish.full_name
      ? `Tia sáng cổ vũ đã bay tới thư của ${liveState.spotlightWish.full_name}.`
      : 'Tia sáng cổ vũ đã bay lên Màn Chiếu!',
    'success',
    2400
  );
}

export function dismissBirthdaySpotlightPop() {
  liveState.spotlightPopMinimized = true;
  liveState.spotlightPopDismissed = false;
  playSoftClick();
  renderSpotlightPopOnly();
}

export function toggleBirthdaySpotlightMinimize() {
  liveState.spotlightPopMinimized = !liveState.spotlightPopMinimized;
  liveState.spotlightPopDismissed = false;
  playSoftClick();
  renderSpotlightPopOnly();
}

async function acquireCandleWakeLock() {
  try {
    if (typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
      candleWakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (_) {
    candleWakeLock = null;
  }
}

function releaseCandleWakeLock() {
  if (candleWakeLock && typeof candleWakeLock.release === 'function') {
    candleWakeLock.release().catch(() => {});
  }
  candleWakeLock = null;
}

function renderCandleWaveSlotOnly() {
  const slot = document.getElementById('bday-candle-wave-slot');
  if (!slot) return;
  slot.innerHTML = renderMemberCandleWaveOverlayHtml(buildRenderSnapshot());
}

export function openBirthdayCandleWave() {
  if (!liveState.isOpen) return;
  liveState.candleWaveOpen = true;
  playSoftClick();
  acquireCandleWakeLock();
  renderCandleWaveSlotOnly();
}

export function closeBirthdayCandleWave() {
  liveState.candleWaveOpen = false;
  releaseCandleWakeLock();
  renderCandleWaveSlotOnly();
}

/**
 * Tải Thiệp Thư Tay Lưu Niệm 25/12 (.PNG 1080x1350) — dùng chung ngôn ngữ thư tay của Phòng 25/12
 */
export async function handleDownloadBirthdayKeepsake(btnEl) {
  if (typeof document === 'undefined') return;
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const snap = buildRenderSnapshot();
    const myRank = snap.myWish
      ? Math.max(1, snap.visibleWishes.findIndex((w) => normalizeMssv(w.mssv) === snap.myMssv) + 1)
      : null;
    const guestLabel = snap.isGuest
      ? [snap.guestTitle, snap.guestOrganization].filter(Boolean).join(' · ') || 'Khách mời danh dự'
      : '';
    const { renderMemberKeepsakeCanvas, downloadCanvasPng } = await import('./birthday2512Keepsake.js');
    const canvas = await renderMemberKeepsakeCanvas({
      memberName: (snap.myWish && snap.myWish.full_name) || snap.myFullName,
      mssv: snap.isGuest ? '' : snap.myMssv,
      guestLabel,
      wishText: snap.myWish && snap.myWish.wish_text,
      secretWish: snap.secretWish,
      candleColor: (snap.myWish && snap.myWish.candle_color) || snap.selectedColor,
      rank: myRank,
      total: snap.visibleWishes.length,
      claimCode: snap.claimedReward && snap.claimedReward.claim_code
    });
    await downloadCanvasPng(canvas, `Thiep-Ky-Niem-2512-${snap.isGuest ? 'KhachMoi' : (snap.myMssv || 'VNUF2')}.png`);
    playTing();
    showBirthdayLiveNotice('Đã tải Thiệp Kỷ Niệm (.PNG)', 'Bạn có thể chia sẻ hoặc lưu giữ kỷ niệm 25/12.', 'success');
  } catch (err) {
    console.error('[Birthday2512] Keepsake export error:', err);
    showBirthdayLiveNotice('Không thể tạo ảnh Thiệp', `Chi tiết: ${(err && err.message) || 'Trình duyệt chưa hỗ trợ xuất ảnh.'}`, 'warning');
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

// ====================================================================
// LUỒNG KHÁCH MỜI & THẦY CÔ (MÃ MỜI CÁ NHÂN + KHÁCH PHÁT SINH)
// ====================================================================

export function openBirthdayGuestModal(prefillCode = '') {
  const modal = document.getElementById('modal-birthday-guest-login');
  if (!modal) return;
  modal.classList.remove('hidden');
  const step1 = document.getElementById('form-guest-invite-verify');
  const step2 = document.getElementById('form-walkin-guest-profile');
  const errEl = document.getElementById('guest-invite-error');
  const err2El = document.getElementById('walkin-profile-error');
  if (step1) step1.classList.remove('hidden');
  if (step2) step2.classList.add('hidden');
  if (errEl) errEl.classList.add('hidden');
  if (err2El) err2El.classList.add('hidden');
  const input = document.getElementById('input-guest-invite-code');
  if (input) {
    if (prefillCode) input.value = String(prefillCode).trim().toUpperCase();
    setTimeout(() => input.focus(), 60);
  }
}

export function closeBirthdayGuestModal() {
  const modal = document.getElementById('modal-birthday-guest-login');
  if (modal) modal.classList.add('hidden');
  liveState.pendingWalkinVerify = null;
}

export function backGuestInviteStep() {
  const step1 = document.getElementById('form-guest-invite-verify');
  const step2 = document.getElementById('form-walkin-guest-profile');
  if (step1) step1.classList.remove('hidden');
  if (step2) step2.classList.add('hidden');
  liveState.pendingWalkinVerify = null;
}

function showGuestModalError(elId, msg) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
}

export async function handleVerifyGuestInviteForm(formEl) {
  const input = (formEl && formEl.querySelector('#input-guest-invite-code')) || document.getElementById('input-guest-invite-code');
  const code = String((input && input.value) || '').trim().toUpperCase();
  if (!code) {
    showGuestModalError('guest-invite-error', 'Vui lòng nhập mã mời 25/12.');
    return;
  }
  const errEl = document.getElementById('guest-invite-error');
  if (errEl) errEl.classList.add('hidden');
  const btn = document.getElementById('btn-verify-guest-invite');
  if (btn) setButtonLoading(btn, true);
  try {
    const res = await callApi('verifyBirthdayGuestInvite', {
      invite_code: code,
      device_key: getOrCreateWalkinDeviceKey()
    }, { skipCache: true });

    if (!res || !res.valid || !res.invite) {
      showGuestModalError('guest-invite-error', (res && res.message) || 'Mã mời không hợp lệ hoặc đã bị thu hồi.');
      return;
    }

    if (res.requires_profile) {
      liveState.pendingWalkinVerify = res;
      const step1 = document.getElementById('form-guest-invite-verify');
      const step2 = document.getElementById('form-walkin-guest-profile');
      if (step1) step1.classList.add('hidden');
      if (step2) step2.classList.remove('hidden');
      const nameInput = document.getElementById('input-walkin-full-name');
      if (nameInput) setTimeout(() => nameInput.focus(), 60);
      return;
    }

    const inv = res.invite;
    saveGuestSession({
      invite_code: inv.invite_code,
      guest_session_key: res.guest_session_key,
      full_name: inv.full_name,
      guest_title: inv.guest_title || 'Khách mời',
      organization: inv.organization || '',
      participant_role: inv.participant_role || 'guest',
      is_multi_use: Boolean(inv.is_multi_use)
    });
    closeBirthdayGuestModal();
    await openBirthdayLiveRoom();
  } catch (err) {
    showGuestModalError('guest-invite-error', (err && err.message) || 'Không thể kiểm tra mã mời lúc này.');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

export async function handleConfirmWalkinGuestForm() {
  const pending = liveState.pendingWalkinVerify;
  if (!pending || !pending.invite) {
    backGuestInviteStep();
    return;
  }
  const nameEl = document.getElementById('input-walkin-full-name');
  const titleEl = document.getElementById('select-walkin-title');
  const orgEl = document.getElementById('input-walkin-org');
  const fullName = String((nameEl && nameEl.value) || '').trim();
  const guestTitle = String((titleEl && titleEl.value) || 'Khách mời').trim();
  const organization = String((orgEl && orgEl.value) || '').trim();

  if (!fullName || fullName.length < 2) {
    showGuestModalError('walkin-profile-error', 'Vui lòng nhập họ tên đầy đủ.');
    return;
  }

  const role = /thầy|cô|giảng viên/i.test(guestTitle) ? 'teacher' : 'guest';
  saveGuestSession({
    invite_code: pending.invite.invite_code,
    guest_session_key: pending.guest_session_key,
    full_name: fullName,
    guest_title: guestTitle,
    organization,
    participant_role: role,
    is_multi_use: true
  });
  liveState.pendingWalkinVerify = null;
  closeBirthdayGuestModal();
  await openBirthdayLiveRoom();
}

export async function openBirthdayLiveAsGuest(inviteCode) {
  const code = String(inviteCode || '').trim().toUpperCase();
  if (!code) return;
  try {
    const res = await callApi('verifyBirthdayGuestInvite', {
      invite_code: code,
      device_key: getOrCreateWalkinDeviceKey()
    }, { skipCache: true });

    if (!res || !res.valid || !res.invite) {
      showToast((res && res.message) || 'Mã mời 25/12 không hợp lệ hoặc đã bị thu hồi.', 'warning');
      openBirthdayGuestModal(code);
      return;
    }

    if (res.requires_profile) {
      liveState.pendingWalkinVerify = res;
      openBirthdayGuestModal(code);
      const step1 = document.getElementById('form-guest-invite-verify');
      const step2 = document.getElementById('form-walkin-guest-profile');
      if (step1) step1.classList.add('hidden');
      if (step2) step2.classList.remove('hidden');
      return;
    }

    const inv = res.invite;
    saveGuestSession({
      invite_code: inv.invite_code,
      guest_session_key: res.guest_session_key,
      full_name: inv.full_name,
      guest_title: inv.guest_title || 'Khách mời',
      organization: inv.organization || '',
      participant_role: inv.participant_role || 'guest',
      is_multi_use: Boolean(inv.is_multi_use)
    });
    await openBirthdayLiveRoom();
  } catch (err) {
    showToast((err && err.message) || 'Không thể mở Phòng 25/12 bằng mã mời.', 'warning');
  }
}
