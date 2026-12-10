// ====================================================================
// MODULE MÀN CHIẾU NGHI THỨC SINH NHẬT CLB 25/12 (ADMIN PROJECTOR & MC)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Kiến trúc Realtime Free Tier (30-50 máy đồng thời):
// - Kênh chuyên biệt `bht-birthday-2512`, CHỈ mở khi mở màn chiếu, đóng là removeChannel() ngay.
// - KHÔNG dùng Presence. Incremental patch Map<mssv, wish> + throttle 150ms.
// - MC điều khiển 4 chặng qua setBirthdayLiveState (DB) + Supabase Broadcast.
// ====================================================================

import { callApi, getSupabaseClient, getSupabaseJwt, ensureValidSupabaseSession, isMockMode } from '../services/api.js';
import { ensureStylesheetLoaded, registerViewCleanup } from '../services/viewLoader.js';
import { appState, showToast, setButtonLoading, escapeHTML } from './ui.js';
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
  playHappyBirthdayMelody,
  stopHappyBirthdayMelody,
  isSoundEnabled,
  toggleSound
} from '../utils/sound.js';
import { renderEnvelopeSvg } from './birthday2512Svg.js';
import { createBirthdayStage3D } from './birthday2512Stage3d.js';
import {
  getCandleColorMeta,
  renderProjectorShellHtml,
  renderProjectorCakeAreaHtml,
  renderProjectorWishWallHtml,
  renderProjectorCinemaReelShellHtml,
  renderProjectorCinemaSceneHtml
} from './templates/birthday2512Templates.js';

const CAMPAIGN_ID = 'BIRTHDAY_2512';
const CHANNEL_NAME = 'bht-birthday-2512';
const CAKE_RENDER_THROTTLE_MS = 150;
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
  cameraPreset: 'full'
};

let activeChannel = null;
let activeSupabaseClient = null;
let stage3dController = null;
let isMountingStage3d = false;
let liveWishCardTimer = null;
let projectorReconnectTimer = null;
let projectorReconnectAttempts = 0;
let projectorOnlineHandler = null;
let cakeThrottleTimer = null;
let carouselTimer = null;
let countdownTimer = null;
let autoReadTimer = null;
let reelTimers = [];
let dryRunTimers = [];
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
  if (typeof window === 'undefined' || !window.location) return '#birthday-2512';
  const origin = window.location.origin && window.location.origin !== 'null' ? window.location.origin : '';
  const pathname = window.location.pathname || '/';
  // Đảm bảo mã QR luôn sạch, không bao giờ dính query rác như ?_recover=...
  return `${origin}${pathname}#birthday-2512`;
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
  const target = Math.max(5, Math.min(20, Math.ceil(Math.max(litCount, visibleWishes.length, 6) * 0.6)));
  projectorState.blowTarget = target;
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
    dryRunActive: projectorState.dryRunActive,
    realtimeConnected: projectorState.realtimeConnected,
    revealImageUrl: projectorState.revealImageUrl,
    use3dStage: projectorState.use3dStage,
    cameraPreset: projectorState.cameraPreset
  };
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

function showProjectorLiveWishCard(wish) {
  if (!projectorState.isOpen || !projectorState.use3dStage || !wish) return;
  if (projectorState.spotlightMssv) return; // Không chồng chéo khi MC đang mở đọc thư Spotlight
  const card = document.getElementById('projector-live-wish-card');
  if (!card) return;

  const authorEl = document.getElementById('projector-live-wish-author');
  const textEl = document.getElementById('projector-live-wish-text');
  const dotEl = document.getElementById('projector-live-wish-dot');
  const colorMeta = getCandleColorMeta(wish.candle_color);

  if (authorEl) authorEl.textContent = wish.full_name || wish.mssv || 'Thành viên CLB';
  if (textEl) textEl.textContent = wish.wish_text || 'Vừa thắp sáng ngọn nến chúc mừng sinh nhật CLB!';
  if (dotEl) {
    dotEl.style.backgroundColor = colorMeta.wax;
    dotEl.style.boxShadow = `0 0 10px ${colorMeta.wax}`;
  }

  card.classList.remove('opacity-0', 'translate-y-2');
  card.classList.add('opacity-100', 'translate-y-0');

  if (liveWishCardTimer) clearTimeout(liveWishCardTimer);
  liveWishCardTimer = setTimeout(() => {
    const cur = document.getElementById('projector-live-wish-card');
    if (cur) {
      cur.classList.remove('opacity-100', 'translate-y-0');
      cur.classList.add('opacity-0', 'translate-y-2');
    }
  }, 3000);
}

function triggerStage3DCandleImpact(wish) {
  if (!projectorState.use3dStage || !stage3dController || !stage3dController.isReady() || !wish) return;
  const visible = getVisibleWishesSorted();
  const key = normalizeMssv(wish.mssv);
  const idx = visible.findIndex((w) => normalizeMssv(w.mssv) === key);
  stage3dController.triggerCandleImpact(idx >= 0 ? idx : Math.max(0, getLitCount(visible) - 1), wish.candle_color);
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

function spawnFlyingEnvelope(wish) {
  if (!projectorState.isOpen || !wish) return;
  const layer = document.getElementById('projector-flying-envelopes');
  if (!layer) return;

  const existing = layer.querySelectorAll('.bday-flying-letter');
  const laneSlot = existing.length % 3;
  const topPct = 14 + laneSlot * 24 + Math.floor(Math.random() * 6);

  const badge = document.createElement('div');
  badge.className = 'bday-flying-letter';
  badge.style.top = `${topPct}%`;

  const sender = escapeHTML(wish.full_name || wish.mssv || 'Thành viên CLB');
  const snippetRaw = String(wish.wish_text || '').trim();
  const snippet = escapeHTML(snippetRaw.length > 68 ? `${snippetRaw.slice(0, 65)}...` : snippetRaw);

  badge.innerHTML = `
    <div class="bday-flying-letter-card rounded-2xl px-4 py-3 flex items-start gap-3">
      <div class="relative shrink-0 mt-0.5">
        <span class="w-9 h-7 inline-flex items-center justify-center">${renderEnvelopeSvg(false)}</span>
        <span class="bday-wax-seal absolute -bottom-1.5 -right-1.5" style="width:18px;height:18px;font-size:8px;">
          <i class="fa-solid fa-stamp"></i>
        </span>
      </div>
      <div class="min-w-0 flex-1 text-left space-y-0.5">
        <div class="flex items-center gap-1.5">
          <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300">Thư mới gửi</span>
          <span class="text-white/40">·</span>
          <span class="text-xs font-bold text-white truncate">${sender}</span>
        </div>
        ${snippet ? `<p class="text-[11px] text-amber-100/90 italic leading-snug line-clamp-2">"${snippet}"</p>` : ''}
      </div>
    </div>
  `;

  layer.appendChild(badge);
  playEnvelopeSend();
  setTimeout(() => {
    if (badge.parentNode) badge.parentNode.removeChild(badge);
  }, 4900);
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
      if (nextSec > 0 && nextSec <= 5) {
        playTick(nextSec);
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
    const row = payload.new;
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
        showProjectorLiveWishCard(row);
      }
      scheduleThrottledRender();
    }
  } else if (eventType === 'DELETE') {
    const oldRow = payload.old;
    if (oldRow && oldRow.mssv) {
      projectorState.wishesMap.delete(normalizeMssv(oldRow.mssv));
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
        const target = Math.max(1, projectorState.blowTarget || 10);
        const pct = Math.min(100, Math.round((projectorState.blownMssvs.size / target) * 100));
        projectorState.windTilt = Math.min(1, 0.25 + (pct / 100) * 0.75);
        const txtEl = document.getElementById('projector-blow-power-text');
        const barEl = document.getElementById('projector-blow-power-bar');
        if (txtEl) txtEl.textContent = `${projectorState.blownMssvs.size} / ${target} người (${pct}%)`;
        if (barEl) barEl.style.width = `${pct}%`;
        scheduleThrottledRender();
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

function preloadBirthdayGalleryImages() {
  if (typeof Image !== 'function') return;
  ['mem-1.png', 'mem-2.png', 'mem-3.png', 'mem-4.png'].forEach((file) => {
    const img = new Image();
    img.src = `assets/images/birthday2512/${file}`;
  });
}

export async function openBirthdayProjector() {
  ensureStylesheetLoaded('css/birthday2512.css');
  preloadBirthdayGalleryImages();
  const modal = document.getElementById('modal-birthday-projector');
  if (!modal) {
    showToast('Không tìm thấy khung Màn Chiếu 25/12 trong giao diện Admin.', 'warning');
    return;
  }

  projectorState.isOpen = true;
  projectorState.pageIndex = 0;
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

  renderFullProjector();
  attachProjectorKeyboardShortcuts();
  await fetchInitialProjectorData();
  await subscribeProjectorChannel();
  startCarouselTimer();
}

export async function closeBirthdayProjector() {
  projectorState.isOpen = false;
  clearCountdownTimer();
  stopCarouselTimer();
  stopAutoReadTimer();
  clearReelTimers();
  stopDryRunSimulation(false);
  stopFireworksCanvas();
  stopProjectorTypewriter();
  stopHappyBirthdayMelody();
  detachProjectorKeyboardShortcuts();
  disposeStage3D();

  if (liveWishCardTimer) {
    clearTimeout(liveWishCardTimer);
    liveWishCardTimer = null;
  }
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
      if (phase === 'celebration') {
        projectorState.windTilt = 0;
        playWindWhoosh();
        setTimeout(() => {
          if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
          playFanfare();
          playHappyBirthdayMelody(projectorState.celebrationAudioUrl);
          launchProjectorFireworksCanvas();
        }, 800);
        setTimeout(() => {
          if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
          startProjectorReel();
        }, 4600);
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
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(url);
      showToast('Đã sao chép đường dẫn vào Phòng Nghi Thức 25/12!', 'success');
      return;
    }
  } catch (_) {}
  showToast(`Đường dẫn phòng: ${url}`, 'info');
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
    reelScene: snap.reelScene
  });
  if (snap.reelScene === 1 && topWishes && topWishes[0]) {
    startProjectorTypewriter('cinema-hero-letter-text', topWishes[0].wish_text || '', 38);
  }
}

function startProjectorReel() {
  clearReelTimers();
  projectorState.reelScene = 0;
  if (stage3dController && stage3dController.isReady()) {
    stage3dController.setPaused(true);
  }
  mountCinemaReelFullscreen();

  // Hồi 1 (4.5s): Bầu trời Thư Tay giấy kem nghiêng ngả
  reelTimers.push(setTimeout(() => {
    if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
    projectorState.reelScene = 1;
    updateCinemaSceneOnly();
  }, 4500));

  // Hồi 2 (12.5s): Đỉnh điểm Khải hoàn Happy Birthday VNUF2-ITC
  reelTimers.push(setTimeout(() => {
    if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
    projectorState.reelScene = 2;
    updateCinemaSceneOnly();
  }, 12500));

  // Hồi 3 (18.5s): End-Credits điện ảnh danh sách thành viên thắp nến
  reelTimers.push(setTimeout(() => {
    if (!projectorState.isOpen || projectorState.roomStatus !== 'celebration') return;
    projectorState.reelScene = 3;
    updateCinemaSceneOnly();
  }, 18500));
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
    }, 6000);
    showToast('Đã bật Tự động mở đọc từng lời chúc (6s/thư).', 'info');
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
  playHappyBirthdayMelody(projectorState.celebrationAudioUrl);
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
          if (i % 3 === 0) showProjectorLiveWishCard(litRow);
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
        if (s > 0) playTick(s);
      }, (4 - s) * 900));
    }
    for (let b = 0; b < 18; b++) {
      dryRunTimers.push(setTimeout(() => {
        if (!projectorState.dryRunActive) return;
        projectorState.blownMssvs.add(`DRY_${b}`);
        const target = Math.max(1, projectorState.blowTarget || 15);
        const pct = Math.min(100, Math.round((projectorState.blownMssvs.size / target) * 100));
        projectorState.windTilt = Math.min(1, 0.25 + (pct / 100) * 0.75);
        const txtEl = document.getElementById('projector-blow-power-text');
        const barEl = document.getElementById('projector-blow-power-bar');
        if (txtEl) txtEl.textContent = `${projectorState.blownMssvs.size} / ${target} người (${pct}%)`;
        if (barEl) barEl.style.width = `${pct}%`;
        scheduleThrottledRender();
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
      playFanfare();
      playHappyBirthdayMelody(projectorState.celebrationAudioUrl);
      launchProjectorFireworksCanvas();
    }, 800));
    dryRunTimers.push(setTimeout(() => {
      if (!projectorState.dryRunActive) return;
      startProjectorReel();
    }, 4600));
  }, 15500));
}

/**
 * Xuất Poster Kỷ Yếu 25/12 Toàn CLB (.PNG 1200x1600) thuần HTML5 Canvas để đăng Fanpage
 */
export function exportProjectorPosterPng() {
  if (typeof document === 'undefined') return;
  try {
    const visible = getVisibleWishesSorted();
    const litCount = getLitCount(visible);
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, 1200, 1600);
    bg.addColorStop(0, '#092420');
    bg.addColorStop(0.5, '#0E1513');
    bg.addColorStop(1, '#1C130A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 1600);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.48)';
    ctx.lineWidth = 4;
    ctx.strokeRect(44, 44, 1112, 1512);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FCD34D';
    ctx.font = 'bold 26px ui-monospace, Menlo, monospace';
    ctx.fillText('CLB TIN HỌC VNUF2 · KỶ YẾU ĐÊM ÁNH SÁNG 25/12', 600, 128);

    ctx.fillStyle = '#FEF3C7';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('HAPPY BIRTHDAY VNUF2-ITC', 600, 212);

    ctx.fillStyle = '#34D399';
    ctx.font = 'bold 28px ui-monospace, Menlo, monospace';
    ctx.fillText(`${visible.length} LỜI CHÚC · ${litCount} NGỌN NẾN THẮP SÁNG`, 600, 272);

    // Lưới 2 cột các lời chúc nổi bật (tối đa 12 thẻ)
    const items = visible.slice(0, 12);
    ctx.textAlign = 'left';
    const colW = 510;
    const cardH = 175;
    items.forEach((w, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 72 + col * (colW + 36);
      const y = 326 + row * (cardH + 20);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(x, y, colW, cardH);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, colW, cardH);

      ctx.fillStyle = '#FCD34D';
      ctx.font = 'bold 21px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(String(w.full_name || w.mssv || 'Thành viên').slice(0, 32), x + 20, y + 38);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'italic 19px Georgia, serif';
      const words = `"${String(w.wish_text || '')}"`.split(/\s+/);
      let line = '';
      let ly = y + 76;
      let lines = 0;
      for (let i = 0; i < words.length; i++) {
        const test = line ? `${line} ${words[i]}` : words[i];
        if (ctx.measureText(test).width > colW - 40 && line) {
          ctx.fillText(line, x + 20, ly);
          line = words[i];
          ly += 28;
          lines++;
          if (lines >= 3) break;
        } else {
          line = test;
        }
      }
      if (line && lines < 3) ctx.fillText(line, x + 20, ly);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 22px ui-monospace, Menlo, monospace';
    ctx.fillText('VNUF2-ITC · 25/12 · CÙNG THẮP SÁNG ĐAM MÊ CÔNG NGHỆ', 600, 1525);

    const link = document.createElement('a');
    link.download = `Ky-Yeu-Sinh-Nhat-CLB-2512.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    playTing();
    showToast('Đã xuất Poster Kỷ Yếu 25/12 (.PNG) thành công!', 'success');
  } catch (err) {
    showToast('Không thể xuất Poster Kỷ Yếu lúc này.', 'warning');
  }
}
