// ====================================================================
// MODULE MÀN CHIẾU NGHI THỨC SINH NHẬT CLB 25/12 (ADMIN PROJECTOR & MC)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Kiến trúc Realtime Free Tier (30-50 máy đồng thời):
// - Kênh chuyên biệt `bht-birthday-2512`, CHỈ mở khi mở màn chiếu, đóng là removeChannel() ngay.
// - KHÔNG dùng Presence. Incremental patch Map<mssv, wish> + throttle 150ms.
// - MC điều khiển 4 chặng qua setBirthdayLiveState (DB) + Supabase Broadcast.
// ====================================================================

import { callApi, getSupabaseClient, getSupabaseJwt, ensureValidSupabaseSession, isMockMode, isDevMode } from '../services/api.js';
import { normalizeBirthdayWishRow } from '../services/api/domains/membersGamificationApi.js';
import { ensureStylesheetLoaded, registerViewCleanup } from '../services/viewLoader.js';
import { appState, showToast, setButtonLoading, escapeHTML, copyTextToClipboard } from './ui.js';
import {
  playTing,
  playBirthdayCountdownTick,
  playFanfare,
  playSoftClick,
  playCandleChime,
  playWindWhoosh,
  playEnvelopeSend,
  playEnvelopeOpen,
  playFireworkPop,
  playHappyBirthdayMelody,
  stopHappyBirthdayMelody,
  isSoundEnabled,
  toggleSound
} from '../utils/sound.js';
import { renderEnvelopeSvg } from './birthday2512Svg.js';
import { createBirthdayStage3D } from './birthday2512Stage3d.js';
import {
  DEFAULT_BIRTHDAY_GALLERY,
  MAX_GALLERY_PHOTOS,
  loadBirthdayGallerySynced,
  saveBirthdayGallerySynced,
  clearCustomBirthdayGallery,
  uploadBirthdayPhotoToR2,
  deleteBirthdayPhotoFromR2
} from './birthday2512Gallery.js';
import {
  renderProjectorShellHtml,
  renderProjectorCakeAreaHtml,
  renderProjectorSpotlightHtml,
  renderProjectorWishWallHtml,
  renderProjectorCinemaReelShellHtml,
  renderProjectorCinemaSceneHtml
} from './templates/birthday2512Templates.js';

const CAMPAIGN_ID = 'BIRTHDAY_2512';
const CHANNEL_NAME = 'bht-birthday-2512';
const CAKE_RENDER_THROTTLE_MS = 300;
const WISH_WALL_ROTATE_MS = 6000;
const BLOW_COUNTDOWN_SECONDS = 25;

const projectorState = {
  isOpen: false,
  wishesMap: new Map(),      // Map<UPPERCASE_MSSV, WishRow>
  roomStatus: 'closed',
  countdownEndsAt: null,
  liveRewardUnlocked: false,
  countdownSec: 0,
  pageIndex: 0,
  wallCollapsed: false,
  qrZoomOpen: false,
  autoRead: false,
  spotlightMssv: null,
  spotlightCursor: 0,
  applauseCount: 0,
  applauseByMssv: new Map(),
  blownMssvs: new Set(),
  blowTarget: 10,
  windTilt: 0,
  reelScene: -1,
  dryRunActive: false,
  realtimeConnected: true,
  revealImageUrl: '',
  celebrationAudioUrl: '',
  use3dStage: true,
  cameraPreset: 'full',
  galleryPhotos: [...DEFAULT_BIRTHDAY_GALLERY],
  isCustomGallery: false,
  galleryModalOpen: false,
  reelPhotoBatch: 0
};

const MAX_VISIBLE_FLYING_NOTICES = 2;
const MAX_VISIBLE_APPLAUSE_SPARKS = 8;

let activeChannel = null;
let activeSupabaseClient = null;
let stage3dController = null;
let isMountingStage3d = false;
let projectorReconnectTimer = null;
let projectorReconnectAttempts = 0;
let projectorOnlineHandler = null;
let projectorModalChangeHandler = null;
let preloadedGalleryImages = [];
let cakeThrottleTimer = null;
let carouselTimer = null;
let countdownTimer = null;
let autoReadTimer = null;
let lastRenderedSpotlightKey = '';
let reelTimers = [];
let dryRunTimers = [];
let celebrationTimers = [];

function clearCelebrationTimers() {
  celebrationTimers.forEach((t) => clearTimeout(t));
  celebrationTimers = [];
}
let fireworksTimers = [];
let fireworksRafId = null;
let projectorTypewriterTimer = null;
let projectorKeyHandler = null;
let backupWishesBeforeDryRun = null;
let backupStatusBeforeDryRun = 'closed';
let unregisterCleanup = null;

function normalizeMssv(mssv) {
  return String(mssv || '').trim().toUpperCase();
}

function buildVnIsoFromDate(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = formatter.formatToParts(d);
  const get = (t) => (parts.find((p) => p.type === t) || {}).value || '00';
  let h = get('hour');
  if (h === '24') h = '00';
  return `${get('year')}-${get('month')}-${get('day')}T${h}:${get('minute')}:${get('second')}+07:00`;
}

function buildJoinUrl() {
  const params = new URLSearchParams();
  params.set('room', 'birthday-2512');
  if (isDevMode()) params.set('dev', '1');
  if (isMockMode()) params.set('mock', '1');
  if (typeof window === 'undefined' || !window.location) return `?${params.toString()}`;
  const origin = window.location.origin && window.location.origin !== 'null' ? window.location.origin : '';
  const pathname = window.location.pathname || '/';
  return `${origin}${pathname}?${params.toString()}`;
}

function getVisibleWishesSorted() {
  const arr = [];
  projectorState.wishesMap.forEach((row) => {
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

function getVisibleWishesByApplause() {
  const arr = getVisibleWishesSorted();
  if (!projectorState.applauseByMssv || projectorState.applauseByMssv.size === 0) {
    return arr;
  }
  return arr.toSorted((a, b) => {
    const ca = projectorState.applauseByMssv.get(normalizeMssv(a.mssv)) || 0;
    const cb = projectorState.applauseByMssv.get(normalizeMssv(b.mssv)) || 0;
    return cb - ca;
  });
}

function buildSnapshot() {
  const visibleWishes = getVisibleWishesSorted();
  const litCount = getLitCount(visibleWishes);
  const spotlightWish = projectorState.spotlightMssv
    ? (projectorState.wishesMap.get(normalizeMssv(projectorState.spotlightMssv)) || null)
    : null;
  const participantCount = Math.max(litCount, visibleWishes.length);
  const target = participantCount > 0
    ? Math.max(1, Math.min(25, Math.ceil(participantCount * 0.6)))
    : 5;
  projectorState.blowTarget = target;
  const activeGallery = (Array.isArray(projectorState.galleryPhotos) && projectorState.galleryPhotos.length)
    ? projectorState.galleryPhotos
    : DEFAULT_BIRTHDAY_GALLERY;
  const timing = getCinemaTiming(activeGallery.length);
  return {
    roomStatus: projectorState.roomStatus,
    visibleWishes,
    litCount,
    joinUrl: buildJoinUrl(),
    pageIndex: projectorState.pageIndex,
    countdownSec: projectorState.countdownSec,
    soundEnabled: isSoundEnabled(),
    wallCollapsed: projectorState.wallCollapsed,
    qrZoomOpen: projectorState.qrZoomOpen,
    autoRead: projectorState.autoRead,
    spotlightWish,
    applauseCount: projectorState.applauseCount,
    blownCount: projectorState.blownMssvs.size,
    blowTarget: target,
    windTilt: projectorState.windTilt,
    reelScene: projectorState.reelScene,
    reelPhotoBatch: projectorState.reelPhotoBatch,
    cinemaTotalSec: timing.totalSec,
    galleryPhotos: activeGallery,
    isCustomGallery: projectorState.isCustomGallery,
    galleryModalOpen: projectorState.galleryModalOpen,
    dryRunActive: projectorState.dryRunActive,
    realtimeConnected: projectorState.realtimeConnected,
    revealImageUrl: projectorState.revealImageUrl,
    use3dStage: projectorState.use3dStage,
    cameraPreset: projectorState.cameraPreset
  };
}

function getCinemaTiming(photoCount = 4) {
  const batches = Math.max(1, Math.ceil(Math.max(1, Number(photoCount) || 4) / 4));
  const batchDurMs = batches > 1 ? 4500 : 5800;
  const scene2StartMs = 12500;
  const scene3StartMs = scene2StartMs + batches * batchDurMs;
  const totalSec = Math.round((scene3StartMs + 7500) / 1000);
  return { batches, batchDurMs, scene2StartMs, scene3StartMs, totalSec };
}

function disposeStage3D() {
  if (stage3dController) {
    try { stage3dController.dispose(); } catch (_) {}
    stage3dController = null;
  }
  isMountingStage3d = false;
}

async function ensureStage3DMounted(snap) {
  if (!projectorState.isOpen || !projectorState.use3dStage) return;
  const layer = document.getElementById('projector-3d-stage-layer');
  if (!layer) return;

  if (stage3dController && stage3dController.isReady()) {
    stage3dController.attachTo(layer);
    stage3dController.updateState(snap);
    stage3dController.setCameraPreset(projectorState.cameraPreset);
    stage3dController.setPaused(projectorState.reelScene >= 0);
    return;
  }

  if (isMountingStage3d) return;
  isMountingStage3d = true;

  const ctrl = createBirthdayStage3D({
    onContextLost: () => {
      if (!projectorState.isOpen) return;
      projectorState.use3dStage = false;
      disposeStage3D();
      showToast('Trình duyệt tạm ngắt WebGL, đã chuyển sang chế độ SVG 2D dự phòng.', 'info');
      renderFullProjector();
    }
  });
  stage3dController = ctrl;

  const ok = await ctrl.init(layer);
  isMountingStage3d = false;

  if (!projectorState.isOpen || !projectorState.use3dStage) {
    disposeStage3D();
    return;
  }

  if (!ok) {
    projectorState.use3dStage = false;
    disposeStage3D();
    showToast('Thiết bị không hỗ trợ WebGL 3D, tự động dùng Bánh Kem SVG 2D.', 'info');
    renderFullProjector();
    return;
  }

  const latestSnap = buildSnapshot();
  ctrl.updateState(latestSnap);
  ctrl.setCameraPreset(projectorState.cameraPreset);
  ctrl.setPaused(projectorState.reelScene >= 0);
}

function updateProjectorBlowHud() {
  const snap = buildSnapshot();
  const target = Math.max(1, snap.blowTarget || 5);
  const pct = Math.min(100, Math.round((projectorState.blownMssvs.size / target) * 100));
  projectorState.windTilt = Math.min(1, 0.25 + (pct / 100) * 0.75);
  const txtEl = document.getElementById('projector-blow-power-text');
  const barEl = document.getElementById('projector-blow-power-bar');
  if (txtEl) txtEl.textContent = `${projectorState.blownMssvs.size} / ${target} người (${pct}%)`;
  if (barEl) barEl.style.width = `${pct}%`;
  if (projectorState.use3dStage && stage3dController && stage3dController.isReady()) {
    stage3dController.updateState({ ...snap, windTilt: projectorState.windTilt });
  } else if (!projectorState.use3dStage) {
    scheduleThrottledRender();
  }
}

function triggerStage3DCandleImpact(wish) {
  if (!projectorState.use3dStage || !stage3dController || !stage3dController.isReady() || !wish) return;
  const visible = getVisibleWishesSorted();
  const key = normalizeMssv(wish.mssv);
  const idx = visible.findIndex((w) => normalizeMssv(w.mssv) === key);
  stage3dController.triggerCandleImpact(idx >= 0 ? idx : Math.max(0, getLitCount(visible) - 1), wish.candle_color);
}

function getActiveSpotlightKey(snap) {
  return (snap && snap.spotlightWish && snap.roomStatus !== 'blow_countdown')
    ? normalizeMssv(snap.spotlightWish.mssv)
    : '';
}

function syncProjectorSpotlightSlot(snap, { force = false } = {}) {
  const nextKey = getActiveSpotlightKey(snap);
  if (!force && nextKey === lastRenderedSpotlightKey) return;
  const slot = document.getElementById('projector-spotlight-slot');
  if (!slot) return;
  slot.innerHTML = renderProjectorSpotlightHtml(snap);
  lastRenderedSpotlightKey = nextKey;
}

function renderFullProjector() {
  if (!projectorState.isOpen) return;
  const modal = document.getElementById('modal-birthday-projector');
  if (!modal) return;
  const snap = buildSnapshot();
  // Tạm tách DOM WebGL canvas trước khi thay shell HTML để giữ nguyên 1 WebGL context duy nhất
  if (stage3dController && stage3dController.isReady()) {
    stage3dController.detach();
  }
  modal.innerHTML = renderProjectorShellHtml(snap);
  lastRenderedSpotlightKey = getActiveSpotlightKey(snap);
  if (projectorState.use3dStage) {
    ensureStage3DMounted(snap);
  }
}

function renderCakeAndWallSlots() {
  if (!projectorState.isOpen) return;
  const snap = buildSnapshot();
  const cakeSlot = document.getElementById('projector-bday-cake-slot');
  if (cakeSlot) {
    cakeSlot.innerHTML = renderProjectorCakeAreaHtml(snap);
  }
  syncProjectorSpotlightSlot(snap);
  if (projectorState.use3dStage) {
    if (stage3dController && stage3dController.isReady()) {
      stage3dController.updateState(snap);
    } else {
      ensureStage3DMounted(snap);
    }
  }
  const wallSlot = document.getElementById('projector-wish-wall-slot');
  if (wallSlot) {
    wallSlot.innerHTML = renderProjectorWishWallHtml({
      visibleWishes: snap.visibleWishes,
      pageIndex: snap.pageIndex,
      autoRead: snap.autoRead,
      spotlightMssv: snap.spotlightWish ? snap.spotlightWish.mssv : ''
    });
  }
}

function scheduleThrottledRender() {
  if (cakeThrottleTimer) return;
  cakeThrottleTimer = setTimeout(() => {
    cakeThrottleTimer = null;
    renderCakeAndWallSlots();
  }, CAKE_RENDER_THROTTLE_MS);
}

function clearFlyingNoticeQueue() {
  const layer = document.getElementById('projector-flying-envelopes');
  if (layer) layer.replaceChildren();
}

function spawnFlyingEnvelope(wish, options = {}) {
  if (!projectorState.isOpen || !wish) return;
  const isLitMode = options.mode === 'lit';
  if (isLitMode && projectorState.spotlightMssv) return;
  const layer = document.getElementById('projector-flying-envelopes');
  if (!layer) return;

  // Hiện ngay lập tức không qua hàng đợi; nếu đã đủ 2 thẻ thì đẩy thẻ cũ nhất ra để không bao giờ đè nhau
  while (layer.children.length >= MAX_VISIBLE_FLYING_NOTICES && layer.firstElementChild) {
    layer.removeChild(layer.firstElementChild);
  }

  const badge = document.createElement('div');
  badge.className = isLitMode ? 'bday-flying-letter is-compact' : 'bday-flying-letter';

  const sender = escapeHTML(wish.full_name || wish.mssv || 'Thành viên CLB');
  const snippetRaw = String(wish.wish_text || '').trim();
  const maxLen = isLitMode ? 48 : 68;
  const snippet = escapeHTML(snippetRaw.length > maxLen ? `${snippetRaw.slice(0, maxLen - 3)}...` : snippetRaw);

  if (isLitMode) {
    badge.innerHTML = `
      <div class="bday-flying-letter-card is-compact rounded-xl px-3 py-2 flex items-center gap-2.5">
        <span class="w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 inline-flex items-center justify-center shrink-0 text-[11px]">
          <i class="fa-solid fa-fire-flame-curved"></i>
        </span>
        <div class="min-w-0 flex-1 text-left">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-mono font-semibold text-amber-300/90 shrink-0">Thắp nến</span>
            <span class="text-white/35">·</span>
            <span class="text-[11px] font-bold text-white truncate">${sender}</span>
          </div>
          ${snippet ? `<p class="text-[11px] text-white/75 truncate mt-0.5">"${snippet}"</p>` : ''}
        </div>
      </div>
    `;
  } else {
    badge.innerHTML = `
      <div class="bday-flying-letter-card rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5">
        <div class="relative shrink-0 mt-0.5">
          <span class="w-8 h-6 inline-flex items-center justify-center">${renderEnvelopeSvg(false)}</span>
          <span class="bday-wax-seal absolute -bottom-1 -right-1" style="width:16px;height:16px;font-size:7px;">
            <i class="fa-solid fa-stamp"></i>
          </span>
        </div>
        <div class="min-w-0 flex-1 text-left space-y-0.5">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300 shrink-0">Thư mới gửi</span>
            <span class="text-white/40">·</span>
            <span class="text-xs font-bold text-white truncate">${sender}</span>
          </div>
          ${snippet ? `<p class="text-[11px] text-amber-100/90 italic leading-snug line-clamp-2">"${snippet}"</p>` : ''}
        </div>
      </div>
    `;
    playEnvelopeSend();
  }

  layer.appendChild(badge);
  setTimeout(() => {
    if (badge.parentNode) badge.parentNode.removeChild(badge);
  }, isLitMode ? 3000 : 4800);
}

function clearCountdownTimer() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function startCarouselTimer() {
  stopCarouselTimer();
  carouselTimer = setInterval(() => {
    if (!projectorState.isOpen) return;
    const visible = getVisibleWishesSorted();
    if (visible.length <= 4) return;
    projectorState.pageIndex += 1;
    const wallSlot = document.getElementById('projector-wish-wall-slot');
    if (wallSlot) {
      wallSlot.innerHTML = renderProjectorWishWallHtml({
        visibleWishes: visible,
        pageIndex: projectorState.pageIndex
      });
    }
  }, WISH_WALL_ROTATE_MS);
}

function stopCarouselTimer() {
  if (carouselTimer) {
    clearInterval(carouselTimer);
    carouselTimer = null;
  }
}

function startProjectorCountdown(endsAtIso, autoPromoteCelebration = false) {
  clearCountdownTimer();
  const targetMs = endsAtIso ? new Date(endsAtIso).getTime() : (Date.now() + BLOW_COUNTDOWN_SECONDS * 1000);

  const tick = () => {
    const remainMs = Math.max(0, targetMs - Date.now());
    const nextSec = Math.ceil(remainMs / 1000);
    if (nextSec !== projectorState.countdownSec) {
      projectorState.countdownSec = nextSec;
      const numEl = document.getElementById('projector-countdown-number');
      if (numEl) {
        numEl.textContent = nextSec > 0 ? String(nextSec) : 'THỔI!';
      }
      if (nextSec > 0) {
        playBirthdayCountdownTick(nextSec);
      }
    }

    if (remainMs <= 0) {
      clearCountdownTimer();
      projectorState.countdownSec = 0;
      if (autoPromoteCelebration && projectorState.roomStatus === 'blow_countdown') {
        setBirthdayProjectorPhase('celebration', null);
      }
    }
  };

  tick();
  countdownTimer = setInterval(tick, 200);
}

function applyIncomingState(nextState) {
  if (!nextState || typeof nextState !== 'object') return;
  projectorState.roomStatus = nextState.room_status || projectorState.roomStatus || 'closed';
  projectorState.countdownEndsAt = nextState.countdown_ends_at || null;
  projectorState.liveRewardUnlocked = Boolean(nextState.live_reward_unlocked || projectorState.roomStatus === 'celebration');

  appState.birthdayLiveState = {
    room_status: projectorState.roomStatus,
    countdown_ends_at: projectorState.countdownEndsAt,
    live_reward_unlocked: projectorState.liveRewardUnlocked,
    updated_at: nextState.updated_at || buildVnIsoFromDate(new Date())
  };

  if (projectorState.roomStatus === 'blow_countdown') {
    if (!countdownTimer) {
      startProjectorCountdown(projectorState.countdownEndsAt, true);
    }
  } else {
    clearCountdownTimer();
  }

  renderFullProjector();
}

function handleWishRealtimeChange(payload) {
  if (!payload) return;
  const eventType = payload.eventType;
  if (eventType === 'INSERT' || eventType === 'UPDATE') {
    const row = payload.new ? normalizeBirthdayWishRow(payload.new) : null;
    if (row && row.mssv) {
      const key = normalizeMssv(row.mssv);
      const prevRow = projectorState.wishesMap.get(key);
      const existed = Boolean(prevRow);
      projectorState.wishesMap.set(key, row);
      if (eventType === 'INSERT' && !existed && !row.is_hidden) {
        spawnFlyingEnvelope(row);
      } else if (row.is_lit && !(prevRow && prevRow.is_lit)) {
        playCandleChime(getLitCount(getVisibleWishesSorted()));
        triggerStage3DCandleImpact(row);
        spawnFlyingEnvelope(row, { mode: 'lit' });
      }
      scheduleThrottledRender();
    }
  } else if (eventType === 'DELETE') {
    const oldRow = payload.old;
    const oldKey = oldRow && (oldRow.mssv || oldRow.guest_session_key);
    if (oldKey) {
      projectorState.wishesMap.delete(normalizeMssv(oldKey));
      scheduleThrottledRender();
    } else if (oldRow && oldRow.id !== undefined) {
      projectorState.wishesMap.forEach((v, k) => {
        if (String(v.id) === String(oldRow.id)) projectorState.wishesMap.delete(k);
      });
      scheduleThrottledRender();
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
    applyIncomingState(val);
  }
}

function syncProjectorRealtimeAuth(client) {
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

function scheduleProjectorReconnect() {
  if (!projectorState.isOpen || isMockMode() || projectorReconnectTimer) return;
  const delays = [1500, 3000, 6000, 12000];
  const delay = delays[Math.min(projectorReconnectAttempts, delays.length - 1)] + Math.floor(Math.random() * 600);
  projectorReconnectAttempts += 1;
  projectorReconnectTimer = setTimeout(async () => {
    projectorReconnectTimer = null;
    if (!projectorState.isOpen) return;
    await ensureValidSupabaseSession().catch(() => {});
    await subscribeProjectorChannel();
    await fetchInitialProjectorData().catch(() => {});
  }, delay);
}

async function subscribeProjectorChannel() {
  await unsubscribeProjectorChannel();
  if (isMockMode()) return;

  try {
    await ensureValidSupabaseSession().catch(() => {});
    const client = await getSupabaseClient();
    if (!client) {
      scheduleProjectorReconnect();
      return;
    }
    syncProjectorRealtimeAuth(client);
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
        if (payload) applyIncomingState(payload);
      })
      .on('broadcast', { event: 'blow_countdown_start' }, ({ payload }) => {
        const durMs = Number(payload && payload.duration_ms);
        const endsAt = (Number.isFinite(durMs) && durMs >= 1000 && durMs <= 60000)
          ? buildVnIsoFromDate(new Date(Date.now() + durMs))
          : ((payload && payload.ends_at) ? payload.ends_at : buildVnIsoFromDate(new Date(Date.now() + BLOW_COUNTDOWN_SECONDS * 1000)));
        applyIncomingState({
          room_status: 'blow_countdown',
          countdown_ends_at: endsAt,
          live_reward_unlocked: false
        });
      })
      .on('broadcast', { event: 'blow_pulse' }, ({ payload }) => {
        const key = normalizeMssv(payload && payload.mssv) || `P_${Date.now()}_${Math.random()}`;
        projectorState.blownMssvs.add(key);
        updateProjectorBlowHud();
      })
      .on('broadcast', { event: 'wish_applause' }, ({ payload }) => {
        const targetKey = normalizeMssv((payload && payload.target_mssv) || projectorState.spotlightMssv);
        if (targetKey) {
          const prev = projectorState.applauseByMssv.get(targetKey) || 0;
          projectorState.applauseByMssv.set(targetKey, prev + 1);
        }
        projectorState.applauseCount += 1;
        const cntEl = document.getElementById('projector-applause-count');
        if (cntEl) cntEl.textContent = String(projectorState.applauseCount);
        spawnApplauseSpark((payload && payload.name) || '');
        playCandleChime(projectorState.applauseCount);
      });

    let retriedAnon = false;
    channel.subscribe((status, err) => {
      if (!projectorState.isOpen) return;
      const wasConnected = projectorState.realtimeConnected;
      projectorState.realtimeConnected = status === 'SUBSCRIBED';
      if (status === 'SUBSCRIBED') {
        projectorReconnectAttempts = 0;
        if (!wasConnected) renderFullProjector();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        const errText = String((err && err.message) || err || '');
        if (status === 'CHANNEL_ERROR' && !retriedAnon && errText.includes('JwtSignerError')) {
          retriedAnon = true;
          if (client.realtime && typeof client.realtime.setAuth === 'function') {
            client.realtime.setAuth(null);
          }
        }
        if (wasConnected) renderFullProjector();
        scheduleProjectorReconnect();
      }
    });
    activeChannel = channel;
  } catch (err) {
    console.warn('[BirthdayProjector] Không thể mở kênh Realtime bht-birthday-2512:', err);
    scheduleProjectorReconnect();
  }
}

async function unsubscribeProjectorChannel() {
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

async function sendBroadcastEvent(eventName, payload) {
  if (!activeChannel) return;
  try {
    await activeChannel.send({
      type: 'broadcast',
      event: eventName,
      payload
    });
  } catch (err) {
    console.warn(`[BirthdayProjector] Lỗi gửi broadcast "${eventName}":`, err);
  }
}

async function fetchInitialProjectorData() {
  const [stateRes, wishesRes] = await Promise.all([
    callApi('getBirthdayLiveState', {}, { skipCache: true }).catch(() => null),
    callApi('getBirthdayWishes', { campaign_id: CAMPAIGN_ID, include_hidden: true }, { skipCache: true }).catch(() => null)
  ]);

  projectorState.wishesMap.clear();
  const list = (wishesRes && wishesRes.success && Array.isArray(wishesRes.data)) ? wishesRes.data : [];
  list.forEach((row) => {
    if (row && row.mssv) {
      projectorState.wishesMap.set(normalizeMssv(row.mssv), row);
    }
  });

  const stateData = (stateRes && stateRes.success && stateRes.data)
    ? stateRes.data
    : (appState.birthdayLiveState || { room_status: 'closed', countdown_ends_at: null, live_reward_unlocked: false });

  applyIncomingState(stateData);
}

function refreshAdminCampaignsUiIfPresent() {
  import('./admin/adminCampaigns.js')
    .then((mod) => {
      if (typeof mod.renderAdminCampaignsView === 'function') {
        mod.renderAdminCampaignsView();
      }
    })
    .catch(() => {});
}

// ====================================================================
// PUBLIC EXPORTS (CALLED BY ADMIN ACTION REGISTRY)
// ====================================================================

function isGalleryCustomized(photos = []) {
  if (!Array.isArray(photos) || photos.length !== DEFAULT_BIRTHDAY_GALLERY.length) return true;
  return photos.some((p, i) => !p || !p.isDefault || String(p.id) !== String(DEFAULT_BIRTHDAY_GALLERY[i].id));
}

function preloadBirthdayGalleryImages(photos = DEFAULT_BIRTHDAY_GALLERY) {
  if (typeof Image !== 'function') return;
  const list = Array.isArray(photos) && photos.length ? photos : DEFAULT_BIRTHDAY_GALLERY;
  preloadedGalleryImages = list.map((ph) => {
    if (!ph || !ph.src) return null;
    const img = new Image();
    const isExternal = typeof window !== 'undefined' && /^https?:\/\//i.test(ph.src) && !ph.src.startsWith(window.location.origin);
    if (isExternal) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.src = ph.src;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
    return img;
  }).filter(Boolean);
}

async function hydrateProjectorGallery() {
  const photos = await loadBirthdayGallerySynced();
  projectorState.galleryPhotos = Array.isArray(photos) && photos.length > 0
    ? photos
    : [...DEFAULT_BIRTHDAY_GALLERY];
  projectorState.isCustomGallery = isGalleryCustomized(projectorState.galleryPhotos);
  preloadBirthdayGalleryImages(projectorState.galleryPhotos);
}

function attachProjectorModalChangeListener(modal) {
  if (!modal || projectorModalChangeHandler) return;
  projectorModalChangeHandler = async (ev) => {
    const target = ev && ev.target;
    if (!target) return;

    if (target.id === 'projector-gallery-file-input' && target.files && target.files.length) {
      const files = Array.from(target.files);
      const baseList = Array.isArray(projectorState.galleryPhotos) && projectorState.galleryPhotos.length
        ? [...projectorState.galleryPhotos]
        : [...DEFAULT_BIRTHDAY_GALLERY];
      const slotsLeft = Math.max(0, MAX_GALLERY_PHOTOS - baseList.length);
      if (slotsLeft <= 0) {
        showToast(`Đã đạt tối đa ${MAX_GALLERY_PHOTOS} ảnh kỷ niệm. Hãy xóa bớt trước khi thêm mới.`, 'warning');
        target.value = '';
        return;
      }
      const picked = files.slice(0, slotsLeft);
      const uploaded = [];
      let r2Count = 0;
      for (let i = 0; i < picked.length; i++) {
        try {
          const item = await uploadBirthdayPhotoToR2(picked[i]);
          if (item && item.storage === 'r2') r2Count++;
          uploaded.push(item);
        } catch (_) {}
      }
      target.value = '';
      if (!uploaded.length) {
        showToast('Không xử lý được ảnh nào. Vui lòng chọn tệp JPG/PNG/WebP hợp lệ.', 'warning');
        return;
      }
      try {
        const saved = await saveBirthdayGallerySynced([...baseList, ...uploaded]);
        projectorState.galleryPhotos = saved;
        projectorState.isCustomGallery = isGalleryCustomized(saved);
        preloadBirthdayGalleryImages(saved);
        const totalKb = uploaded.reduce((s, p) => s + (p.sizeKb || 0), 0);
        const storageLabel = r2Count === uploaded.length
          ? 'đã lưu Cloudflare R2 & đồng bộ Supabase'
          : (r2Count > 0 ? `${r2Count} ảnh lên R2, còn lại lưu cục bộ` : 'lưu cục bộ máy MC');
        showToast(`Đã thêm ${uploaded.length} ảnh từ vị trí #${baseList.length + 1} (~${totalKb} KB, ${storageLabel}).`, 'success');
        renderFullProjector();
      } catch (err) {
        showToast('Không thể lưu danh sách ảnh kỷ niệm.', 'error');
      }
      return;
    }

    if (target.dataset && target.dataset.galleryCaptionId) {
      const pid = String(target.dataset.galleryCaptionId);
      const nextCaption = String(target.value || '').trim().slice(0, 80);
      const nextList = projectorState.galleryPhotos.map((p) => (
        String(p.id) === pid ? { ...p, caption: nextCaption } : p
      ));
      projectorState.galleryPhotos = nextList;
      try {
        const saved = await saveBirthdayGallerySynced(nextList);
        projectorState.galleryPhotos = saved;
        projectorState.isCustomGallery = isGalleryCustomized(saved);
      } catch (_) {}
    }
  };
  modal.addEventListener('change', projectorModalChangeHandler);
}

function detachProjectorModalChangeListener() {
  const modal = document.getElementById('modal-birthday-projector');
  if (modal && projectorModalChangeHandler) {
    modal.removeEventListener('change', projectorModalChangeHandler);
  }
  projectorModalChangeHandler = null;
}

export async function openBirthdayProjector() {
  ensureStylesheetLoaded('css/birthday2512.css');
  const modal = document.getElementById('modal-birthday-projector');
  if (!modal) {
    showToast('Không tìm thấy khung Màn Chiếu 25/12 trong giao diện Admin.', 'warning');
    return;
  }

  projectorState.isOpen = true;
  projectorState.pageIndex = 0;
  projectorState.galleryModalOpen = false;
  projectorReconnectAttempts = 0;
  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');

  if (typeof window !== 'undefined' && !projectorOnlineHandler) {
    projectorOnlineHandler = () => {
      if (!projectorState.isOpen) return;
      projectorReconnectAttempts = 0;
      scheduleProjectorReconnect();
    };
    window.addEventListener('online', projectorOnlineHandler);
  }

  if (!unregisterCleanup) {
    unregisterCleanup = registerViewCleanup(() => {
      closeBirthdayProjector();
    });
  }

  await hydrateProjectorGallery();
  renderFullProjector();
  attachProjectorModalChangeListener(modal);
  attachProjectorKeyboardShortcuts();
  await fetchInitialProjectorData();
  await subscribeProjectorChannel();
  startCarouselTimer();
}

export async function closeBirthdayProjector() {
  projectorState.isOpen = false;
  lastRenderedSpotlightKey = '';
  clearCountdownTimer();
  stopCarouselTimer();
  stopAutoReadTimer();
  clearReelTimers();
  clearCelebrationTimers();
  stopDryRunSimulation(false);
  stopFireworksCanvas();
  stopProjectorTypewriter();
  stopHappyBirthdayMelody();
  clearFlyingNoticeQueue();
  detachProjectorModalChangeListener();
  detachProjectorKeyboardShortcuts();
  disposeStage3D();

  if (projectorReconnectTimer) {
    clearTimeout(projectorReconnectTimer);
    projectorReconnectTimer = null;
  }
  if (typeof window !== 'undefined' && projectorOnlineHandler) {
    window.removeEventListener('online', projectorOnlineHandler);
    projectorOnlineHandler = null;
  }

  if (cakeThrottleTimer) {
    clearTimeout(cakeThrottleTimer);
    cakeThrottleTimer = null;
  }

  await unsubscribeProjectorChannel();

  if (unregisterCleanup) {
    unregisterCleanup();
    unregisterCleanup = null;
  }

  const modal = document.getElementById('modal-birthday-projector');
  if (modal) {
    modal.classList.add('hidden');
    modal.replaceChildren();
  }
  document.body.classList.remove('overflow-hidden');
}

export async function setBirthdayProjectorPhase(phase, btnEl) {
  const validPhases = ['closed', 'open_wishes', 'lighting', 'blow_countdown', 'celebration'];
  if (!validPhases.includes(phase)) return;

  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const nowVn = buildVnIsoFromDate(new Date());
    const countdownEndsAt = phase === 'blow_countdown'
      ? buildVnIsoFromDate(new Date(Date.now() + BLOW_COUNTDOWN_SECONDS * 1000))
      : null;
    const liveRewardUnlocked = phase === 'celebration';

    const nextLiveState = {
      room_status: phase,
      countdown_ends_at: countdownEndsAt,
      live_reward_unlocked: liveRewardUnlocked,
      updated_at: nowVn
    };

    const res = await callApi('setBirthdayLiveState', nextLiveState, { skipCache: true });
    if (!res || !res.success) {
      showToast((res && res.message) || 'Không thể cập nhật trạng thái Phòng Nghi Thức!', 'error');
      return;
    }

    const saved = (res.data && typeof res.data === 'object') ? res.data : nextLiveState;
    projectorState.roomStatus = saved.room_status || phase;
    projectorState.countdownEndsAt = saved.countdown_ends_at || countdownEndsAt;
    projectorState.liveRewardUnlocked = Boolean(saved.live_reward_unlocked || liveRewardUnlocked);
    appState.birthdayLiveState = saved;

    // Gửi Broadcast tức thời cho 30-50 máy trong phòng
    await sendBroadcastEvent('phase_change', {
      room_status: projectorState.roomStatus,
      countdown_ends_at: projectorState.countdownEndsAt,
      live_reward_unlocked: projectorState.liveRewardUnlocked
    });

    // Tự thu gọn cột thư khi sang Chặng Thắp / Thổi nến để bánh kem & bức tranh sáng trọn màn chiếu
    if (phase === 'lighting' || phase === 'blow_countdown') {
      projectorState.wallCollapsed = true;
      projectorState.spotlightMssv = null;
    } else if (phase === 'open_wishes') {
      projectorState.wallCollapsed = false;
      projectorState.reelScene = -1;
      stopHappyBirthdayMelody();
    }

    if (phase === 'blow_countdown') {
      projectorState.blownMssvs.clear();
      projectorState.windTilt = 0.2;
      await sendBroadcastEvent('blow_countdown_start', {
        ends_at: projectorState.countdownEndsAt,
        duration_ms: BLOW_COUNTDOWN_SECONDS * 1000
      });
      startProjectorCountdown(projectorState.countdownEndsAt, true);
      showToast('Đã bắt đầu đếm ngược 25 giây thổi nến đồng bộ!', 'info');
    } else {
      clearCountdownTimer();
      clearCelebrationTimers();
      if (phase === 'celebration') {
        projectorState.windTilt = 0;
        playWindWhoosh();
        celebrationTimers.push(setTimeout(() => {
          if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
          const timing = getCinemaTiming(projectorState.galleryPhotos.length);
          playFanfare();
          playHappyBirthdayMelody(projectorState.celebrationAudioUrl, { minDurationSec: timing.totalSec + 9 });
          launchProjectorFireworksCanvas();
        }, 800));
        celebrationTimers.push(setTimeout(() => {
          if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
          startProjectorReel();
        }, 8500));
        showToast('Đã chuyển sang Chúc Mừng · Thước phim sẽ mở sau khoảnh khắc pháo hoa!', 'success');
      } else if (phase === 'lighting') {
        playCandleChime(getLitCount(getVisibleWishesSorted()));
        showToast('Đã mở chặng Thắp Nến & tự thu gọn cột thư để xem trọn ánh nến!', 'info');
      } else if (phase === 'open_wishes') {
        playSoftClick();
        showToast('Đã mở Phòng Nghi Thức · Chặng 1 (Gửi Lời Chúc & Cắm Nến).', 'success');
      } else if (phase === 'closed') {
        stopHappyBirthdayMelody();
        showToast('Đã đóng Phòng Nghi Thức 25/12.', 'info');
      }
    }

    renderFullProjector();
    refreshAdminCampaignsUiIfPresent();
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export async function toggleBirthdayLiveRoom(btnEl) {
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    let currentStatus = (appState.birthdayLiveState && appState.birthdayLiveState.room_status) || 'closed';
    if (!appState.birthdayLiveState) {
      const stateRes = await callApi('getBirthdayLiveState', {}, { skipCache: true }).catch(() => null);
      if (stateRes && stateRes.success && stateRes.data && stateRes.data.room_status) {
        currentStatus = stateRes.data.room_status;
      }
    }

    const nextPhase = currentStatus === 'closed' ? 'open_wishes' : 'closed';
    await setBirthdayProjectorPhase(nextPhase, null);
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export async function handleProjectorToggleHideWish(wishId, btnEl) {
  if (!wishId) return;
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const parsedId = /^\d+$/.test(String(wishId)) ? Number(wishId) : wishId;
    const res = await callApi('toggleBirthdayWishVisibility', {
      id: parsedId,
      is_hidden: true
    }, { skipCache: true });

    if (!res || !res.success) {
      showToast((res && res.message) || 'Không thể ẩn lời chúc này!', 'error');
      return;
    }

    // Patch trực tiếp trong Map trên RAM
    projectorState.wishesMap.forEach((row, key) => {
      if (String(row.id) === String(wishId)) {
        projectorState.wishesMap.set(key, { ...row, is_hidden: true });
      }
    });

    showToast('Đã ẩn lời chúc khỏi màn chiếu.', 'info');
    renderCakeAndWallSlots();
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export function stepProjectorWishWall(delta) {
  projectorState.pageIndex += Number(delta) || 1;
  playSoftClick();
  const wallSlot = document.getElementById('projector-wish-wall-slot');
  if (wallSlot) {
    wallSlot.innerHTML = renderProjectorWishWallHtml({
      visibleWishes: getVisibleWishesSorted(),
      pageIndex: projectorState.pageIndex
    });
  }
}

export async function copyBirthdayJoinLink() {
  const url = buildJoinUrl();
  const ok = await copyTextToClipboard(url);
  if (ok) {
    showToast('Đã sao chép đường dẫn vào Phòng Nghi Thức 25/12!', 'success');
    return;
  }
  if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
    window.prompt('Sao chép đường dẫn vào Phòng Nghi Thức 25/12:', url);
  } else {
    showToast(`Đường dẫn phòng: ${url}`, 'info');
  }
}

export function toggleProjectorSound() {
  const next = toggleSound();
  renderFullProjector();
  showToast(`Âm thanh Màn Chiếu 25/12: ${next ? 'BẬT' : 'TẮT'}`, 'info');
}

export async function resetBirthdayLiveRoom(btnEl) {
  if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
    const ok = window.confirm('Reset Phòng Live 25/12 sẽ xóa toàn bộ lời chúc, nến đã cắm và gói quà Live đã nhận để test lại từ đầu. Bạn chắc chắn muốn tiếp tục?');
    if (!ok) return;
  }

  if (btnEl) setButtonLoading(btnEl, true);
  try {
    clearCountdownTimer();
    clearCelebrationTimers();
    stopDryRunSimulation(false);
    projectorState.countdownSec = 0;

    const res = await callApi('resetBirthdayLiveRoom', {
      campaign_id: CAMPAIGN_ID,
      next_status: 'open_wishes'
    }, { skipCache: true });

    if (!res || !res.success) {
      showToast((res && res.message) || 'Không thể reset Phòng Live 25/12!', 'error');
      return;
    }

    const nextLiveState = res.data || {
      room_status: 'open_wishes',
      countdown_ends_at: null,
      live_reward_unlocked: false,
      updated_at: new Date().toISOString()
    };

    projectorState.wishesMap.clear();
    projectorState.pageIndex = 0;
    projectorState.roomStatus = nextLiveState.room_status || 'open_wishes';
    projectorState.countdownEndsAt = nextLiveState.countdown_ends_at || null;
    projectorState.liveRewardUnlocked = Boolean(nextLiveState.live_reward_unlocked);
    projectorState.blownMssvs.clear();
    projectorState.spotlightMssv = null;
    projectorState.spotlightCursor = 0;
    projectorState.applauseCount = 0;
    projectorState.applauseByMssv.clear();
    projectorState.windTilt = 0;
    projectorState.reelScene = -1;
    projectorState.wallCollapsed = false;
    stopAutoReadTimer();
    clearReelTimers();
    clearFlyingNoticeQueue();
    stopFireworksCanvas();
    stopHappyBirthdayMelody();
    appState.birthdayLiveState = nextLiveState;

    await sendBroadcastEvent('wishes_reset', { live_state: nextLiveState });
    await sendBroadcastEvent('phase_change', nextLiveState);

    playSoftClick();
    showToast('Đã reset Phòng Live 25/12 về chặng Mở Lời Chúc!', 'success');

    if (projectorState.isOpen) {
      renderFullProjector();
    }
    refreshAdminCampaignsUiIfPresent();
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

// ====================================================================
// NÂNG CẤP PREMIUM PROJECTOR: QR ZOOM, THU CỘT THƯ, SPOTLIGHT 3D,
// PHÁO HOA CANVAS, THƯỚC PHIM KỶ NIỆM, DIỄN TẬP 25 SV, XUẤT POSTER PNG
// ====================================================================

function spawnApplauseSpark(senderName = '') {
  const layer = document.getElementById('projector-applause-layer');
  if (!layer) return;
  while (layer.children.length >= MAX_VISIBLE_APPLAUSE_SPARKS && layer.firstElementChild) {
    layer.removeChild(layer.firstElementChild);
  }
  const spark = document.createElement('span');
  spark.className = 'bday-applause-spark';
  spark.style.left = `${14 + Math.floor(Math.random() * 72)}%`;
  spark.style.setProperty('--ax', `${Math.floor(Math.random() * 50) - 25}px`);
  spark.innerHTML = `<i class="fa-solid fa-sparkles mr-1 text-amber-400"></i>${escapeHTML(senderName || 'Cổ vũ!')}`;
  layer.appendChild(spark);
  setTimeout(() => {
    if (spark.parentNode) spark.parentNode.removeChild(spark);
  }, 1650);
}

function stopFireworksCanvas() {
  fireworksTimers.forEach((t) => clearTimeout(t));
  fireworksTimers = [];
  if (fireworksRafId) {
    cancelAnimationFrame(fireworksRafId);
    fireworksRafId = null;
  }
  if (typeof document !== 'undefined') {
    ['projector-fireworks-canvas', 'projector-cinema-fireworks'].forEach((id) => {
      const c = document.getElementById(id);
      if (c && c.getContext) {
        const ctx = c.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, c.width, c.height);
      }
    });
  }
}

function launchProjectorFireworksCanvas() {
  stopFireworksCanvas();
  if (typeof window === 'undefined') return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  const canvas = document.getElementById('projector-cinema-fireworks') || document.getElementById('projector-fireworks-canvas');
  if (!canvas || !canvas.getContext) return;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(640, Math.floor(rect.width || window.innerWidth || 1280));
  canvas.height = Math.max(360, Math.floor(rect.height || window.innerHeight || 720));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const colors = ['#F59E0B', '#FDE68A', '#10B981', '#38BDF8', '#FB7185', '#A78BFA', '#FFFBEB'];
  const particles = [];
  const confetti = [];
  const embers = [];

  // 28 đom đóm lửa ấm bay chậm từ đáy màn hình lên (tàn lửa nến / đèn trời)
  for (let i = 0; i < 28; i++) {
    embers.push({
      x: Math.random() * canvas.width,
      y: canvas.height + Math.random() * canvas.height * 0.4,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(0.45 + Math.random() * 0.85),
      r: 1.5 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2
    });
  }

  const spawnBurst = (cx, cy, count = 48, withPop = true) => {
    if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
    if (withPop) playFireworkPop();
    const baseHue = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() * 0.14);
      const spd = 2.2 + Math.random() * 5.6;
      particles.push({
        x: cx,
        y: cy,
        px: cx,
        py: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.3,
        life: 1,
        decay: 0.011 + Math.random() * 0.011,
        r: 2.0 + Math.random() * 2.6,
        color: i % 3 === 0 ? baseHue : colors[i % colors.length]
      });
    }
  };

  // Hoa giấy ánh kim rơi nhẹ xuyên suốt 24 giây
  for (let i = 0; i < 48; i++) {
    confetti.push({
      x: Math.random() * canvas.width,
      y: -Math.random() * canvas.height * 0.6,
      vx: (Math.random() - 0.5) * 1.1,
      vy: 1.1 + Math.random() * 1.6,
      w: 5 + Math.random() * 5,
      h: 3 + Math.random() * 3,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.12,
      color: colors[i % colors.length]
    });
  }

  // Lịch 11 đợt pháo hoa bung toàn màn hình theo nhịp 4 Hồi & 24s nhạc
  const schedule = [
    [0, 0.22, 0.28, 50, true],
    [240, 0.78, 0.26, 50, false],
    [950, 0.50, 0.20, 60, true],
    [2600, 0.18, 0.34, 44, true],
    [4700, 0.82, 0.30, 44, true],
    [7600, 0.26, 0.24, 48, false],
    [10400, 0.74, 0.25, 48, true],
    [12700, 0.50, 0.22, 68, true],
    [14200, 0.24, 0.28, 52, true],
    [16400, 0.76, 0.26, 52, true],
    [19200, 0.50, 0.20, 62, true]
  ];

  schedule.forEach(([delayMs, rx, ry, cnt, withPop]) => {
    const t = setTimeout(() => {
      spawnBurst(canvas.width * rx, canvas.height * ry, cnt, withPop);
    }, delayMs);
    fireworksTimers.push(t);
  });

  const startTs = performance.now();
  const totalDurationMs = 24500;
  const tick = (now) => {
    const elapsed = now - startTs;
    if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration' || elapsed > totalDurationMs) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      stopFireworksCanvas();
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Vẽ pháo hoa có vệt đuôi sáng
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.055;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.r * 0.85;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vẽ hoa giấy ánh kim rơi nhẹ
    const confettiAlpha = elapsed > totalDurationMs - 2000
      ? Math.max(0, (totalDurationMs - elapsed) / 2000)
      : 0.78;
    ctx.globalAlpha = confettiAlpha;
    for (let i = 0; i < confetti.length; i++) {
      const c = confetti[i];
      c.x += c.vx + Math.sin(elapsed * 0.002 + i) * 0.35;
      c.y += c.vy;
      c.rot += c.vrot;
      if (c.y > canvas.height + 16) {
        c.y = -12;
        c.x = Math.random() * canvas.width;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    // Vẽ đom đóm lửa ấm bay chậm từ đáy lên
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.x += e.vx + Math.sin(elapsed * 0.0018 + e.phase) * 0.35;
      e.y += e.vy;
      if (e.y < -12) {
        e.y = canvas.height + 12;
        e.x = Math.random() * canvas.width;
      }
      const glowAlpha = (0.35 + 0.45 * Math.sin(elapsed * 0.004 + e.phase)) * confettiAlpha;
      ctx.globalAlpha = Math.max(0, glowAlpha);
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    fireworksRafId = requestAnimationFrame(tick);
  };
  fireworksRafId = requestAnimationFrame(tick);
}

function clearReelTimers() {
  reelTimers.forEach((t) => clearTimeout(t));
  reelTimers = [];
}

function stopProjectorTypewriter() {
  if (projectorTypewriterTimer) {
    clearInterval(projectorTypewriterTimer);
    projectorTypewriterTimer = null;
  }
}

function startProjectorTypewriter(elId, fullText, speedMs = 42) {
  stopProjectorTypewriter();
  const el = document.getElementById(elId);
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
  projectorTypewriterTimer = setInterval(() => {
    idx += 1;
    if (idx >= text.length) {
      stopProjectorTypewriter();
      el.textContent = `“${text}”`;
      return;
    }
    el.textContent = `“${text.slice(0, idx)}`;
    el.appendChild(cursor);
  }, speedMs);
}

function triggerCinemaLightLeak() {
  const slot = document.getElementById('projector-cinema-transition-slot');
  if (!slot) return;
  const flash = document.createElement('div');
  flash.className = 'bday-cinema-light-leak';
  slot.replaceChildren();
  slot.appendChild(flash);
  setTimeout(() => {
    if (flash.parentNode) flash.parentNode.removeChild(flash);
  }, 720);
}

function animateCinemaCounters() {
  const ids = ['cinema-count-wishes', 'cinema-count-lit'];
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const target = Math.max(0, Number(el.dataset.target) || 0);
    if (reduced || target <= 1) {
      el.textContent = String(target);
      return;
    }
    const start = performance.now();
    const duration = 1450;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function mountCinemaReelFullscreen() {
  const slot = document.getElementById('projector-cinema-reel-slot');
  if (!slot) return;
  slot.innerHTML = renderProjectorCinemaReelShellHtml(buildSnapshot());
  if (projectorState.reelScene === 0) {
    animateCinemaCounters();
  }
}

function updateCinemaSceneOnly() {
  const stage = document.getElementById('projector-cinema-stage');
  if (!stage) {
    mountCinemaReelFullscreen();
    return;
  }
  stopProjectorTypewriter();
  triggerCinemaLightLeak();
  const snap = buildSnapshot();
  const topWishes = snap.reelScene === 1 ? getVisibleWishesByApplause() : snap.visibleWishes;
  stage.innerHTML = renderProjectorCinemaSceneHtml({
    visibleWishes: topWishes,
    litCount: snap.litCount,
    reelScene: snap.reelScene,
    galleryPhotos: snap.galleryPhotos,
    reelPhotoBatch: snap.reelPhotoBatch
  });
  if (snap.reelScene === 1 && topWishes && topWishes[0]) {
    startProjectorTypewriter('cinema-hero-letter-text', topWishes[0].wish_text || '', 38);
  }
}

function startProjectorReel() {
  clearReelTimers();
  preloadBirthdayGalleryImages(projectorState.galleryPhotos);
  projectorState.reelScene = 0;
  projectorState.reelPhotoBatch = 0;
  if (stage3dController && stage3dController.isReady()) {
    stage3dController.setPaused(true);
  }
  mountCinemaReelFullscreen();

  const photoCount = (Array.isArray(projectorState.galleryPhotos) && projectorState.galleryPhotos.length)
    ? projectorState.galleryPhotos.length
    : DEFAULT_BIRTHDAY_GALLERY.length;
  const timing = getCinemaTiming(photoCount);

  // Hồi 1 (4.5s): Bầu trời Thư Tay giấy kem nghiêng ngả
  reelTimers.push(setTimeout(() => {
    if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
    projectorState.reelScene = 1;
    updateCinemaSceneOnly();
  }, 4500));

  // Hồi 2 (12.5s): Khải hoàn & các đợt 4 ảnh kỷ niệm ngang 4:3 nối tiếp
  for (let b = 0; b < timing.batches; b++) {
    reelTimers.push(setTimeout(() => {
      if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
      projectorState.reelScene = 2;
      projectorState.reelPhotoBatch = b;
      updateCinemaSceneOnly();
    }, timing.scene2StartMs + b * timing.batchDurMs));
  }

  // Hồi 3: End-Credits điện ảnh danh sách thành viên thắp nến
  reelTimers.push(setTimeout(() => {
    if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
    projectorState.reelScene = 3;
    updateCinemaSceneOnly();
  }, timing.scene3StartMs));
}

function stopAutoReadTimer() {
  if (autoReadTimer) {
    clearInterval(autoReadTimer);
    autoReadTimer = null;
  }
}

function attachProjectorKeyboardShortcuts() {
  if (typeof window === 'undefined' || projectorKeyHandler) return;
  projectorKeyHandler = (ev) => {
    if (!projectorState.isOpen) return;
    const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    const k = ev.key;
    if (k === 'Escape') {
      if (projectorState.reelScene >= 0) {
        closeProjectorReel();
      } else if (projectorState.galleryModalOpen) {
        toggleProjectorGalleryModal();
      } else if (projectorState.qrZoomOpen) {
        toggleProjectorQrZoom();
      } else if (projectorState.spotlightMssv) {
        closeProjectorSpotlight();
      } else {
        closeBirthdayProjector();
      }
    } else if (k === ' ') {
      ev.preventDefault();
      nextProjectorSpotlight();
    } else if (k === '1') {
      setBirthdayProjectorPhase('open_wishes', null);
    } else if (k === '2') {
      setBirthdayProjectorPhase('lighting', null);
    } else if (k === '3' || k === 'b' || k === 'B') {
      setBirthdayProjectorPhase('blow_countdown', null);
    } else if (k === '4') {
      setBirthdayProjectorPhase('celebration', null);
    } else if (k === 'm' || k === 'M') {
      toggleProjectorSound();
    } else if (k === 'r' || k === 'R') {
      if (projectorState.roomStatus === 'celebration') replayProjectorReel();
    }
  };
  window.addEventListener('keydown', projectorKeyHandler);
}

function detachProjectorKeyboardShortcuts() {
  if (typeof window !== 'undefined' && projectorKeyHandler) {
    window.removeEventListener('keydown', projectorKeyHandler);
    projectorKeyHandler = null;
  }
}

export function toggleProjectorQrZoom() {
  projectorState.qrZoomOpen = !projectorState.qrZoomOpen;
  playSoftClick();
  renderFullProjector();
}

export function toggleProjectorGalleryModal() {
  projectorState.galleryModalOpen = !projectorState.galleryModalOpen;
  playSoftClick();
  renderFullProjector();
}

export async function moveProjectorGalleryPhoto(photoId, dir) {
  const list = [...projectorState.galleryPhotos];
  const idx = list.findIndex((p) => String(p.id) === String(photoId));
  const targetIdx = idx + (Number(dir) || 0);
  if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return;
  const [moved] = list.splice(idx, 1);
  list.splice(targetIdx, 0, moved);
  try {
    const saved = await saveBirthdayGallerySynced(list);
    projectorState.galleryPhotos = saved;
    projectorState.isCustomGallery = isGalleryCustomized(saved);
  } catch (_) {
    projectorState.galleryPhotos = list;
  }
  playSoftClick();
  renderFullProjector();
}

export async function deleteProjectorGalleryPhoto(photoId) {
  const targetPhoto = projectorState.galleryPhotos.find((p) => String(p.id) === String(photoId));
  if (targetPhoto && targetPhoto.r2Key) {
    deleteBirthdayPhotoFromR2(targetPhoto.r2Key).catch(() => {});
  }
  const remaining = projectorState.galleryPhotos.filter((p) => String(p.id) !== String(photoId));
  if (!remaining.length) {
    await clearCustomBirthdayGallery();
    const defaults = [...DEFAULT_BIRTHDAY_GALLERY];
    await saveBirthdayGallerySynced(defaults).catch(() => {});
    projectorState.galleryPhotos = defaults;
    projectorState.isCustomGallery = false;
    showToast('Đã xóa hết ảnh, tự động khôi phục 4 ảnh mặc định CLB.', 'info');
  } else {
    try {
      const saved = await saveBirthdayGallerySynced(remaining);
      projectorState.galleryPhotos = saved;
      projectorState.isCustomGallery = isGalleryCustomized(saved);
    } catch (_) {
      projectorState.galleryPhotos = remaining;
    }
  }
  preloadBirthdayGalleryImages(projectorState.galleryPhotos);
  playSoftClick();
  renderFullProjector();
}

export async function resetProjectorGalleryToDefault() {
  const r2Keys = projectorState.galleryPhotos
    .map((p) => p && p.r2Key)
    .filter(Boolean);
  if (r2Keys.length) {
    Promise.allSettled(r2Keys.map((k) => deleteBirthdayPhotoFromR2(k))).catch(() => {});
  }
  await clearCustomBirthdayGallery();
  const defaults = [...DEFAULT_BIRTHDAY_GALLERY];
  await saveBirthdayGallerySynced(defaults).catch(() => {});
  projectorState.galleryPhotos = defaults;
  projectorState.isCustomGallery = false;
  preloadBirthdayGalleryImages(projectorState.galleryPhotos);
  playSoftClick();
  showToast('Đã khôi phục 4 ảnh kỷ niệm mặc định của CLB.', 'info');
  renderFullProjector();
}

export function toggleProjectorWall() {
  projectorState.wallCollapsed = !projectorState.wallCollapsed;
  playSoftClick();
  renderFullProjector();
}

export function toggleProjector3DMode() {
  projectorState.use3dStage = !projectorState.use3dStage;
  playSoftClick();
  if (!projectorState.use3dStage) {
    disposeStage3D();
    showToast('Đã chuyển sang chế độ Bánh Kem SVG 2D.', 'info');
  } else {
    showToast('Đã bật Sân Khấu Ánh Sáng 3D Premium.', 'success');
  }
  renderFullProjector();
}

export function setProjectorCameraPreset(preset) {
  const valid = ['full', 'text', 'cake'];
  const next = valid.includes(preset) ? preset : 'full';
  projectorState.cameraPreset = next;
  playSoftClick();
  if (stage3dController && stage3dController.isReady()) {
    stage3dController.setCameraPreset(next);
  }
  // Cập nhật highlight cho 3 nút góc máy mà không cần renderFullProjector
  const btns = document.querySelectorAll('#projector-bday-cake-slot [data-action="projector-set-cam"]');
  btns.forEach((btn) => {
    const isAct = btn.dataset.preset === next;
    btn.className = `px-2.5 py-1 rounded-lg text-[11px] font-semibold transition flex items-center gap-1.5 cursor-pointer ${isAct
      ? 'bg-amber-500 text-[#0E1110] shadow-sm'
      : 'text-white/75 hover:text-white hover:bg-white/10'}`;
  });
}

export function toggleProjectorAutoRead() {
  projectorState.autoRead = !projectorState.autoRead;
  stopAutoReadTimer();
  if (projectorState.autoRead) {
    nextProjectorSpotlight();
    autoReadTimer = setInterval(() => {
      if (!projectorState.isOpen || !projectorState.autoRead || projectorState.roomStatus === 'blow_countdown') return;
      nextProjectorSpotlight();
    }, 10000);
    showToast('Đã bật Tự động mở đọc từng lời chúc (10s/thư).', 'info');
  } else {
    showToast('Đã tắt Tự động đọc thư.', 'info');
  }
  renderCakeAndWallSlots();
}

export function spotlightProjectorWish(mssv) {
  const key = normalizeMssv(mssv);
  if (!key || !projectorState.wishesMap.has(key)) return;
  projectorState.spotlightMssv = key;
  projectorState.applauseCount = projectorState.applauseByMssv.get(key) || 0;
  const wish = projectorState.wishesMap.get(key);
  playEnvelopeOpen();
  if (!projectorState.dryRunActive) {
    sendBroadcastEvent('spotlight_wish', { wish });
  }
  renderCakeAndWallSlots();
  syncProjectorSpotlightSlot(buildSnapshot(), { force: true });
  if (wish) {
    startProjectorTypewriter('projector-spotlight-text', wish.wish_text || '', 40);
  }
}

export function prevProjectorSpotlight() {
  const list = getVisibleWishesSorted();
  if (!list.length) {
    showToast('Chưa có lời chúc nào để mở đọc.', 'info');
    return;
  }
  const curIdx = projectorState.spotlightMssv
    ? list.findIndex((w) => normalizeMssv(w.mssv) === normalizeMssv(projectorState.spotlightMssv))
    : 0;
  const baseIdx = curIdx >= 0 ? curIdx : 0;
  const prevIdx = (baseIdx - 1 + list.length) % list.length;
  projectorState.spotlightCursor = prevIdx + 1;
  spotlightProjectorWish(list[prevIdx].mssv);
}

export function nextProjectorSpotlight() {
  const list = getVisibleWishesSorted();
  if (!list.length) {
    showToast('Chưa có lời chúc nào để mở đọc.', 'info');
    return;
  }
  const curIdx = projectorState.spotlightMssv
    ? list.findIndex((w) => normalizeMssv(w.mssv) === normalizeMssv(projectorState.spotlightMssv))
    : -1;
  const nextIdx = curIdx >= 0 ? (curIdx + 1) % list.length : (projectorState.spotlightCursor % list.length);
  projectorState.spotlightCursor = nextIdx + 1;
  spotlightProjectorWish(list[nextIdx].mssv);
}

export function closeProjectorSpotlight() {
  stopProjectorTypewriter();
  projectorState.spotlightMssv = null;
  projectorState.autoRead = false;
  stopAutoReadTimer();
  if (!projectorState.dryRunActive) {
    sendBroadcastEvent('spotlight_wish', { wish: null });
  }
  renderCakeAndWallSlots();
}

export function replayProjectorReel() {
  if (projectorState.roomStatus !== 'celebration') return;
  const timing = getCinemaTiming(projectorState.galleryPhotos.length);
  playHappyBirthdayMelody(projectorState.celebrationAudioUrl, { minDurationSec: timing.totalSec + 2 });
  startProjectorReel();
  launchProjectorFireworksCanvas();
}

export function closeProjectorReel() {
  clearReelTimers();
  stopFireworksCanvas();
  stopProjectorTypewriter();
  projectorState.reelScene = -1;
  if (stage3dController && stage3dController.isReady()) {
    stage3dController.setPaused(false);
  }
  const slot = document.getElementById('projector-cinema-reel-slot');
  if (slot) slot.replaceChildren();
}

function stopDryRunSimulation(restoreAndRender = true) {
  dryRunTimers.forEach((t) => clearTimeout(t));
  dryRunTimers = [];
  if (!projectorState.dryRunActive) return;
  projectorState.dryRunActive = false;
  projectorState.blownMssvs.clear();
  projectorState.windTilt = 0;
  projectorState.reelScene = -1;
  projectorState.spotlightMssv = null;
  if (backupWishesBeforeDryRun) {
    projectorState.wishesMap = new Map(backupWishesBeforeDryRun);
    projectorState.roomStatus = backupStatusBeforeDryRun;
    backupWishesBeforeDryRun = null;
  }
  if (restoreAndRender && projectorState.isOpen) {
    renderFullProjector();
  }
}

/**
 * Chế độ Diễn Tập Ảo 1 Click (Giả lập 25 SV chạy trọn 4 chặng thuần client-side, 0 ghi DB)
 */
export function toggleProjectorDryRun() {
  if (projectorState.dryRunActive) {
    stopDryRunSimulation(true);
    stopHappyBirthdayMelody();
    showToast('Đã dừng Chế độ Diễn tập và khôi phục dữ liệu thật.', 'info');
    return;
  }

  backupWishesBeforeDryRun = new Map(projectorState.wishesMap);
  backupStatusBeforeDryRun = projectorState.roomStatus;
  projectorState.dryRunActive = true;
  projectorState.wishesMap = new Map();
  projectorState.blownMssvs.clear();
  projectorState.wallCollapsed = false;
  projectorState.spotlightMssv = null;
  projectorState.reelScene = -1;
  projectorState.roomStatus = 'open_wishes';
  renderFullProjector();
  showToast('Bắt đầu Diễn tập 25 SV (chạy cục bộ, không ghi vào CSDL)!', 'info');

  const colors = ['amber', 'rose', 'emerald', 'sky', 'violet'];
  const sampleTexts = [
    'Chúc mừng sinh nhật CLB Tin Học VNUF2 25/12 thật rực rỡ!',
    'Cảm ơn Ban Học Thuật đã đồng hành cùng tụi mình suốt học kỳ qua!',
    'Chúc đại gia đình ITC luôn bùng nổ đam mê lập trình và sáng tạo!',
    'Tuổi mới chúc CLB ngày càng lớn mạnh, thêm nhiều buổi Lab siêu cuốn!',
    'Chúc các anh chị em VNUF2-ITC luôn giữ lửa học thuật và đoàn kết!'
  ];

  // Giai đoạn 1 (0–5s): 25 SV gửi lời chúc & cắm nến (bánh hiện hình 3 tầng)
  for (let i = 0; i < 25; i++) {
    dryRunTimers.push(setTimeout(() => {
      if (!projectorState.dryRunActive) return;
      const mssv = `23511200${String(i + 1).padStart(2, '0')}`;
      const row = {
        id: `dry-${i + 1}`,
        mssv,
        full_name: `Thành viên ITC #${i + 1}`,
        wish_text: sampleTexts[i % sampleTexts.length],
        candle_color: colors[i % colors.length],
        is_lit: false,
        is_hidden: false,
        created_at: new Date().toISOString()
      };
      projectorState.wishesMap.set(mssv, row);
      if (i % 4 === 0) spawnFlyingEnvelope(row);
      scheduleThrottledRender();
    }, i * 180));
  }

  // Giai đoạn 2 (5.2s–11s): Tự thu gọn cột thư, tắt đèn & 25 nến thắp sáng giải mã bức tranh
  dryRunTimers.push(setTimeout(() => {
    if (!projectorState.dryRunActive) return;
    projectorState.roomStatus = 'lighting';
    projectorState.wallCollapsed = true;
    renderFullProjector();
    for (let i = 0; i < 25; i++) {
      dryRunTimers.push(setTimeout(() => {
        if (!projectorState.dryRunActive) return;
        const mssv = `23511200${String(i + 1).padStart(2, '0')}`;
        const prev = projectorState.wishesMap.get(mssv);
        if (prev) {
          const litRow = { ...prev, is_lit: true, lit_at: new Date().toISOString() };
          projectorState.wishesMap.set(mssv, litRow);
          playCandleChime(i);
          triggerStage3DCandleImpact(litRow);
          if (i % 3 === 0) spawnFlyingEnvelope(litRow, { mode: 'lit' });
          scheduleThrottledRender();
        }
      }, i * 210));
    }
  }, 5200));

  // Giai đoạn 3 (11.5s–15.5s): Đếm ngược thổi nến & Lực Thổi Cộng Đồng tăng 0→100%
  dryRunTimers.push(setTimeout(() => {
    if (!projectorState.dryRunActive) return;
    projectorState.roomStatus = 'blow_countdown';
    projectorState.countdownSec = 4;
    projectorState.blownMssvs.clear();
    renderFullProjector();
    for (let s = 3; s >= 0; s--) {
      dryRunTimers.push(setTimeout(() => {
        if (!projectorState.dryRunActive) return;
        projectorState.countdownSec = s;
        const numEl = document.getElementById('projector-countdown-number');
        if (numEl) numEl.textContent = s > 0 ? String(s) : 'THỔI!';
        if (s > 0) playBirthdayCountdownTick(s);
      }, (4 - s) * 900));
    }
    for (let b = 0; b < 18; b++) {
      dryRunTimers.push(setTimeout(() => {
        if (!projectorState.dryRunActive) return;
        projectorState.blownMssvs.add(`DRY_${b}`);
        updateProjectorBlowHud();
      }, 400 + b * 170));
    }
  }, 11500));

  // Giai đoạn 4 (15.5s): Thổi tắt → Khói → Pháo hoa + Happy Birthday + Thước phim 3 cảnh
  dryRunTimers.push(setTimeout(() => {
    if (!projectorState.dryRunActive) return;
    projectorState.roomStatus = 'celebration';
    projectorState.windTilt = 0;
    renderFullProjector();
    playWindWhoosh();
    dryRunTimers.push(setTimeout(() => {
      if (!projectorState.dryRunActive) return;
      const timing = getCinemaTiming(projectorState.galleryPhotos.length);
      playFanfare();
      playHappyBirthdayMelody(projectorState.celebrationAudioUrl, { minDurationSec: timing.totalSec + 9 });
      launchProjectorFireworksCanvas();
    }, 800));
    dryRunTimers.push(setTimeout(() => {
      if (!projectorState.dryRunActive) return;
      startProjectorReel();
    }, 8500));
  }, 15500));
}

/**
 * Xuất Poster Kỷ Yếu 25/12 Toàn CLB (.PNG 1200x1600) — lưới thư tay + dải ảnh Polaroid
 */
export async function exportProjectorPosterPng(btnEl) {
  if (typeof document === 'undefined') return;
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const visible = getVisibleWishesSorted();
    const activePhotos = (Array.isArray(projectorState.galleryPhotos) && projectorState.galleryPhotos.length)
      ? projectorState.galleryPhotos
      : DEFAULT_BIRTHDAY_GALLERY;
    const { renderClubPosterCanvas, downloadCanvasPng } = await import('./birthday2512Keepsake.js');
    const canvas = await renderClubPosterCanvas({
      wishes: visible,
      litCount: getLitCount(visible),
      photos: activePhotos.slice(0, 4)
    });
    await downloadCanvasPng(canvas, 'Ky-Yeu-Sinh-Nhat-CLB-2512.png');
    playTing();
    showToast('Đã xuất Poster Kỷ Yếu 25/12 (.PNG).', 'success');
  } catch (err) {
    console.error('[Birthday2512] Poster export error:', err);
    showToast('Không thể xuất Poster Kỷ Yếu lúc này.', 'warning');
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}
