// ====================================================================
// CONTROLLER: PHÒNG LAB THỰC HÀNH CHO THÀNH VIÊN (EMBEDDED IN SESSION + FULLSCREEN)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { ensureStylesheetLoaded, registerViewCleanup } from '../../services/viewLoader.js';
import {
  ensureVisualLabLessonLoaded,
  getLessonsForSession,
  getBoundLessonsForSession,
  getLabProblemMeta,
  getLessonModeCounts,
  hydrateCustomLessonsFromProblems
} from '../../services/visualLabLessons.js';
import { isMockMode, callApi, getSupabaseClient } from '../../services/api.js';
import { appState } from '../ui.js';
import { escapeHTML } from '../../utils/dom.js';
import { getCurrentMemberUser } from '../member.js';

let memberPlayerInstance = null;
let currentMemberLessonId = 'html-01-co-ban';
let memberRealtimeChannel = null;
let memberRealtimeClient = null;
let memberOverlayEl = null;
let lastMemberLabSession = null;
let memberCustomLessonsHydrated = false;
let cachedMemberPlayerModule = null;
const fetchedMemberProgressKeys = new Set();

async function teardownMemberRealtime() {
  if (memberRealtimeChannel) {
    try {
      await memberRealtimeChannel.unsubscribe();
      if (memberRealtimeClient && typeof memberRealtimeClient.removeChannel === 'function') {
        await memberRealtimeClient.removeChannel(memberRealtimeChannel);
      }
    } catch (_) {}
    memberRealtimeChannel = null;
    memberRealtimeClient = null;
  }
}

async function setupMemberRealtime(lessonId) {
  await teardownMemberRealtime();
  if (isMockMode() || typeof window === 'undefined') return;
  try {
    const client = await getSupabaseClient();
    if (!client || typeof client.channel !== 'function') return;

    const channelName = `bht_vlab_live_${lessonId}`;
    const channel = client.channel(channelName, {
      config: { broadcast: { self: false } }
    });

    channel
      .on('broadcast', { event: 'VLAB_STATE' }, ({ payload }) => {
        if (memberPlayerInstance && payload && typeof payload === 'object') {
          memberPlayerInstance.applyRemoteState({ ...payload, classroomActive: true });
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          channel.send({
            type: 'broadcast',
            event: 'VLAB_REQUEST_STATE',
            payload: { lessonId }
          }).catch(() => {});
        }
      });

    memberRealtimeClient = client;
    memberRealtimeChannel = channel;
  } catch (err) {
    console.warn('[MemberVisualLab] Không thể kết nối Realtime Broadcast:', err);
  }
}

function isSessionUnlockedForCoins(session) {
  if (!session || typeof session !== 'object') return false;
  if (session.is_open === true) return true;
  if (session.session_date) {
    const ts = new Date(session.session_date).getTime();
    if (Number.isFinite(ts) && Date.now() >= ts) return true;
  }
  return false;
}

function isLessonUnlockedForCoins(lessonId, fallbackSession) {
  const meta = getLabProblemMeta(lessonId);
  const allSessions = Array.isArray(appState.attendance) ? appState.attendance : [];
  if (meta && meta.session_id !== undefined && meta.session_id !== null) {
    const matched = allSessions.find((s) => String(s.id) === String(meta.session_id));
    if (matched) return isSessionUnlockedForCoins(matched);
  }
  return isSessionUnlockedForCoins(fallbackSession);
}

function readSavedCoins(mssv, lessonId) {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(`bht_vlab_progress_${String(mssv || 'GUEST').toUpperCase()}_${lessonId}`);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Number(parsed && parsed.earned_coins) || 0;
  } catch (_) {
    return 0;
  }
}

/**
 * Render khối Phòng Lab ngay trong tab "Bài học & Học liệu" (info) của buổi học
 * (Không thay đổi hay làm mất dữ liệu tóm tắt/slide cũ)
 * @param {Record<string, any>} session
 */
export function renderMemberSessionLabPanel(session) {
  lastMemberLabSession = session || lastMemberLabSession;
  const panelEl = document.getElementById('member-session-lab-panel');
  const introColEl = document.getElementById('member-info-intro-col');
  if (!panelEl) return;

  if (!memberCustomLessonsHydrated) {
    memberCustomLessonsHydrated = true;
    callApi('getLabProblems', {})
      .then((res) => {
        if (res && res.success && Array.isArray(res.data)) {
          hydrateCustomLessonsFromProblems(res.data);
          if (lastMemberLabSession) {
            renderMemberSessionLabPanel(lastMemberLabSession);
          }
        }
      })
      .catch(() => {});
  }

  const { topic } = getLessonsForSession(session);
  if (topic === 'none') {
    panelEl.innerHTML = '';
    panelEl.classList.add('hidden');
    if (introColEl) {
      introColEl.classList.remove('lg:col-span-8');
      introColEl.classList.add('lg:col-span-12');
    }
    return;
  }

  const boundLessons = getBoundLessonsForSession(session);
  const activeLesson = boundLessons[0] || null;
  if (!activeLesson) {
    panelEl.classList.remove('hidden');
    if (introColEl) {
      introColEl.classList.remove('lg:col-span-12');
      introColEl.classList.add('lg:col-span-8');
    }
    const topicLabel = topic === 'sql' ? 'Phòng Lab CSDL (SQL)' : 'Phòng Lab Website';
    panelEl.innerHTML = `
      <div class="bht-card p-5 bg-surface border border-hairline h-full flex flex-col justify-between gap-3">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
          <h4 class="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
            <i class="fa-solid fa-flask-vial text-accent"></i>
            <span>${escapeHTML(topicLabel)}</span>
          </h4>
          <span class="bht-badge text-[10px]">Chưa gắn bài</span>
        </div>
        <div class="text-xs text-ink-muted leading-relaxed">
          Buổi học này chưa được Admin gắn bài Lab thực hành.
        </div>
      </div>
    `;
    return;
  }

  panelEl.classList.remove('hidden');
  if (introColEl) {
    introColEl.classList.remove('lg:col-span-12');
    introColEl.classList.add('lg:col-span-8');
  }

  const user = getCurrentMemberUser() || {};
  const mssv = String(user.mssv || 'GUEST').trim().toUpperCase();
  const savedCoins = readSavedCoins(mssv, activeLesson.lesson_id);
  const coinsUnlocked = isSessionUnlockedForCoins(session);
  const { learn: learnCount, practice: pracCount, design_lab: dlabCount } = getLessonModeCounts(activeLesson);
  const topicLabel = topic === 'sql' ? 'Phòng Lab CSDL (SQL)' : 'Phòng Lab Website';
  const sessionGroupTitle = (session && session.title) || activeLesson.title;
  const sessionLessonsHtml = boundLessons.length > 0
    ? `<div class="space-y-1 pt-1">
        ${boundLessons.map((l) => `
          <button
            type="button"
            data-action="open-member-session-lab"
            data-lesson-id="${escapeHTML(l.lesson_id)}"
            class="w-full text-left text-xs px-2.5 py-1.5 rounded-lg bg-bg-subtle hover:bg-accent-soft text-ink flex items-center justify-between gap-2 transition"
          >
            <span class="truncate"><i class="fa-regular fa-circle-play text-accent mr-1.5"></i>${escapeHTML(l.title)}</span>
            <i class="fa-solid fa-chevron-right text-[10px] text-ink-muted shrink-0"></i>
          </button>
        `).join('')}
      </div>`
    : '';

  panelEl.innerHTML = `
    <div class="bht-card p-5 bg-surface border border-hairline h-full flex flex-col justify-between gap-4">
      <div class="space-y-2.5">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
          <h4 class="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
            <i class="fa-solid fa-flask-vial text-accent"></i>
            <span>${escapeHTML(topicLabel)}</span>
          </h4>
          <span class="bht-badge bht-badge-ok text-[10px]">${boundLessons.length} bài · Toàn màn hình</span>
        </div>

        <div class="font-semibold text-sm text-ink leading-snug">${escapeHTML(sessionGroupTitle)}</div>
        ${sessionLessonsHtml}
        <div class="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <span><i class="fa-solid fa-layer-group mr-1 text-accent"></i>${learnCount} Học · ${pracCount} Thực hành · ${dlabCount} Thử nghiệm</span>
          <span><i class="fa-solid fa-coins mr-1 text-amber-500"></i>${savedCoins} / ${Number(activeLesson.total_coins) || 0} Xu${coinsUnlocked ? '' : ' (Chưa mở)'}</span>
        </div>
      </div>

      <button
        type="button"
        data-action="open-member-session-lab"
        data-lesson-id="${escapeHTML(activeLesson.lesson_id)}"
        class="bht-btn bht-btn-primary bht-btn-md w-full justify-center"
      >
        <i class="fa-solid fa-play text-xs"></i>
        <span>Vào Phòng Lab</span>
      </button>
    </div>
  `;
}

let lastOverviewLabSession = null;

function buildMiniStageSvg(topic) {
  const isSql = topic === 'sql';
  const nodes = isSql
    ? [
        { x: 24, y: 58, w: 96, h: 64, label: 'Web App', sub: 'Gửi SELECT', accent: '#10b981' },
        { x: 156, y: 58, w: 96, h: 64, label: 'SQL Engine', sub: 'Phân tích JOIN', accent: '#38bdf8' },
        { x: 296, y: 24, w: 96, h: 56, label: 'Bảng SV', sub: 'id, ho_ten', accent: '#f59e0b' },
        { x: 296, y: 106, w: 96, h: 56, label: 'Bảng Điểm', sub: 'sv_id, diem', accent: '#a855f7' },
        { x: 424, y: 58, w: 76, h: 64, label: 'Kết quả', sub: 'Bảng ghép', accent: '#22c55e' }
      ]
    : [
        { x: 22, y: 58, w: 96, h: 64, label: 'Trình duyệt', sub: 'GET /index', accent: '#10b981' },
        { x: 152, y: 58, w: 92, h: 64, label: 'DNS', sub: 'Tìm IP', accent: '#38bdf8' },
        { x: 278, y: 58, w: 96, h: 64, label: 'Máy chủ', sub: 'Render HTML', accent: '#f59e0b' },
        { x: 406, y: 58, w: 92, h: 64, label: 'CSDL', sub: 'Lấy dữ liệu', accent: '#a855f7' }
      ];

  const paths = isSql
    ? [
        { d: 'M120 90 L156 90', dur: '1.8s', color: '#10b981' },
        { d: 'M252 80 L296 52', dur: '2.0s', color: '#38bdf8' },
        { d: 'M252 100 L296 134', dur: '2.2s', color: '#a855f7' },
        { d: 'M392 52 L424 80', dur: '2.1s', color: '#f59e0b' },
        { d: 'M392 134 L424 100', dur: '2.1s', color: '#22c55e' }
      ]
    : [
        { d: 'M118 90 L152 90', dur: '1.6s', color: '#10b981' },
        { d: 'M244 90 L278 90', dur: '1.8s', color: '#38bdf8' },
        { d: 'M374 90 L406 90', dur: '2.0s', color: '#f59e0b' }
      ];

  const pathsSvg = paths.map((p) => `
    <path d="${p.d}" fill="none" stroke="${p.color}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="5 5" class="animate-dash" />
    <circle r="3.5" fill="${p.color}" class="bht-mini-stage-pulse">
      <animateMotion dur="${p.dur}" repeatCount="indefinite" path="${p.d}" />
    </circle>
  `).join('');

  const nodesSvg = nodes.map((n) => `
    <g>
      <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="10" fill="rgba(17, 25, 22, 0.9)" stroke="${n.accent}" stroke-opacity="0.55" stroke-width="1.25" />
      <circle cx="${n.x + 12}" cy="${n.y + 15}" r="3.5" fill="${n.accent}" />
      <text x="${n.x + n.w / 2}" y="${n.y + (n.h / 2) - 2}" text-anchor="middle" fill="#f3f6f4" font-size="11" font-weight="700" font-family="system-ui, sans-serif">${escapeHTML(n.label)}</text>
      <text x="${n.x + n.w / 2}" y="${n.y + (n.h / 2) + 14}" text-anchor="middle" fill="#9ca8a1" font-size="9.5" font-family="system-ui, sans-serif">${escapeHTML(n.sub)}</text>
    </g>
  `).join('');

  const aria = isSql
    ? 'Sơ đồ mô phỏng luồng truy vấn SQL qua Web App, SQL Engine và các bảng dữ liệu'
    : 'Sơ đồ mô phỏng luồng Web từ Trình duyệt qua DNS, Máy chủ đến Cơ sở dữ liệu';

  return `
    <svg viewBox="0 0 520 185" class="w-full h-auto block" role="img" aria-label="${escapeHTML(aria)}">
      <defs>
        <pattern id="bht-mini-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(16, 185, 129, 0.08)" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="520" height="185" fill="url(#bht-mini-grid)" />
      ${pathsSvg}
      ${nodesSvg}
    </svg>
  `;
}

/**
 * Render khối Mini Sân Khấu Phòng Lab trên trang Tổng quan Thành viên.
 * Giữ nhẹ (~3 KB), lazy-load lessonPlayer.js chỉ khi người dùng bấm vào Lab.
 * @param {Record<string, any> | null} targetSession
 */
export function renderMemberOverviewLabShowcase(targetSession) {
  lastOverviewLabSession = targetSession || lastOverviewLabSession;
  const hostEl = document.getElementById('member-overview-lab-showcase');
  if (!hostEl) return;

  if (!memberCustomLessonsHydrated) {
    memberCustomLessonsHydrated = true;
    callApi('getLabProblems', {})
      .then((res) => {
        if (res && res.success && Array.isArray(res.data)) {
          hydrateCustomLessonsFromProblems(res.data);
          renderMemberOverviewLabShowcase(lastOverviewLabSession);
        }
      })
      .catch(() => {});
  }

  const allSessions = Array.isArray(appState.attendance) ? appState.attendance : [];
  let chosenSession = null;
  let boundLessons = [];

  if (lastOverviewLabSession) {
    const direct = getBoundLessonsForSession(lastOverviewLabSession);
    if (direct.length > 0) {
      chosenSession = lastOverviewLabSession;
      boundLessons = direct;
    }
  }

  if (!chosenSession) {
    for (const s of allSessions) {
      const bound = getBoundLessonsForSession(s);
      if (bound.length > 0) {
        chosenSession = s;
        boundLessons = bound;
        break;
      }
    }
  }

  if (!chosenSession && lastOverviewLabSession) {
    const fallback = getLessonsForSession(lastOverviewLabSession);
    if (fallback.lessons.length > 0) {
      chosenSession = lastOverviewLabSession;
      boundLessons = fallback.lessons;
    }
  }

  const activeLesson = boundLessons[0] || null;
  if (!chosenSession || !activeLesson) {
    hostEl.innerHTML = '';
    return;
  }

  const { topic } = getLessonsForSession(chosenSession);
  const resolvedTopic = topic !== 'none' ? topic : (String(activeLesson.topic || '').toLowerCase().includes('sql') ? 'sql' : 'web');
  const topicBadge = resolvedTopic === 'sql' ? 'CSDL / SQL' : 'Web / HTML';
  const user = getCurrentMemberUser() || {};
  const mssv = String(user.mssv || 'GUEST').trim().toUpperCase();
  const savedCoins = readSavedCoins(mssv, activeLesson.lesson_id);
  const coinsUnlocked = isSessionUnlockedForCoins(chosenSession);
  const { learn: learnCount, practice: pracCount, design_lab: dlabCount } = getLessonModeCounts(activeLesson);
  const chipsHtml = boundLessons.slice(0, 3).map((l, idx) => `
    <button
      type="button"
      data-action="open-member-session-lab"
      data-lesson-id="${escapeHTML(l.lesson_id)}"
      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition ${idx === 0 ? 'bg-accent-soft border-accent/30 text-accent font-medium' : 'bg-bg-subtle border-hairline text-ink-muted hover:text-ink hover:border-accent/30'}"
    >
      <i class="fa-regular fa-circle-play text-[11px]"></i>
      <span class="truncate max-w-[180px]">${escapeHTML(l.title)}</span>
    </button>
  `).join('');

  hostEl.innerHTML = `
    <div class="bht-card p-5 lg:p-6 bg-surface border border-hairline">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div class="lg:col-span-7 space-y-3.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="bht-badge bht-badge-ok text-[11px]">
              <i class="fa-solid fa-flask-vial mr-1"></i>Phòng Lab Trực Quan
            </span>
            <span class="bht-badge text-[11px]">${escapeHTML(topicBadge)}</span>
            <span class="text-xs text-ink-muted inline-flex items-center gap-1 ml-auto">
              <i class="fa-solid fa-coins text-amber-500"></i>
              <span>${savedCoins} / ${Number(activeLesson.total_coins) || 0} Xu${coinsUnlocked ? '' : ' (Chưa mở tính điểm)'}</span>
            </span>
          </div>

          <div>
            <h3 class="text-base lg:text-lg font-bold text-ink leading-snug">${escapeHTML(chosenSession.title || activeLesson.title)}</h3>
            <p class="text-xs text-ink-muted mt-1 leading-relaxed">
              Mô phỏng trực quan luồng dữ liệu &amp; thực hành tương tác trực tiếp (${learnCount} Học · ${pracCount} Thực hành · ${dlabCount} Thử nghiệm).
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${chipsHtml}
          </div>

          <div class="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-action="open-member-session-lab"
              data-lesson-id="${escapeHTML(activeLesson.lesson_id)}"
              class="bht-btn bht-btn-primary bht-btn-md"
            >
              <i class="fa-solid fa-play text-xs"></i>
              <span>Vào Phòng Lab ngay</span>
            </button>
            <span class="text-[11px] text-ink-muted">Mở toàn màn hình · Không ảnh hưởng tiến độ học</span>
          </div>
        </div>

        <div class="lg:col-span-5">
          <button
            type="button"
            data-action="open-member-session-lab"
            data-lesson-id="${escapeHTML(activeLesson.lesson_id)}"
            class="bht-mini-stage w-full text-left block cursor-pointer"
            title="Nhấn để mở Phòng Lab Trực Quan"
          >
            ${buildMiniStageSvg(resolvedTopic)}
            <div class="px-3 py-2 border-t border-hairline flex items-center justify-between text-[11px] text-ink-muted bg-black/20">
              <span><i class="fa-solid fa-circle-nodes text-accent mr-1.5"></i>Xem trước luồng mô phỏng</span>
              <span class="text-accent font-medium">Mở Lab <i class="fa-solid fa-arrow-up-right-from-square ml-1 text-[10px]"></i></span>
            </div>
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Mở Phòng Lab ở chế độ Toàn màn hình (ẩn Sidebar chính để tối ưu không gian)
 * @param {string} [lessonId]
 */
export async function initMemberVisualLab(lessonId) {
  ensureStylesheetLoaded('css/visualLab.css');
  if (typeof document === 'undefined' || !document.body) return;

  if (lessonId) currentMemberLessonId = String(lessonId).trim();

  const canReuseOverlay = Boolean(memberOverlayEl && document.body.contains(memberOverlayEl));
  if (!canReuseOverlay) {
    destroyMemberVisualLab();
    memberOverlayEl = document.createElement('div');
    memberOverlayEl.id = 'bht-vlab-fullscreen-overlay';
    memberOverlayEl.className = 'bht-vlab-fullscreen-overlay';
    memberOverlayEl.innerHTML = '<div class="bht-vlab-fullscreen-inner js-vlab-overlay-mount"><div class="bht-card p-6 text-center text-sm text-ink-muted">Đang tải dữ liệu bài học Phòng Lab...</div></div>';
    document.body.appendChild(memberOverlayEl);
  }

  const user = getCurrentMemberUser() || {};
  const mssv = String(user.mssv || 'GUEST').trim().toUpperCase();
  const progressCacheKey = `${mssv}:${currentMemberLessonId}`;
  const shouldFetchRemoteProgress = Boolean(mssv && mssv !== 'GUEST' && !fetchedMemberProgressKeys.has(progressCacheKey));

  const [activeLesson, remoteProgressRes, playerMod] = await Promise.all([
    ensureVisualLabLessonLoaded(currentMemberLessonId),
    shouldFetchRemoteProgress
      ? callApi('getVisualLabProgress', { mssv, lesson_id: currentMemberLessonId }).catch(() => null)
      : Promise.resolve(null),
    import('../visualLab/lessonPlayer.js')
  ]);

  if (shouldFetchRemoteProgress && remoteProgressRes && remoteProgressRes.success) {
    fetchedMemberProgressKeys.add(progressCacheKey);
  }

  if (!activeLesson || !memberOverlayEl) {
    if (memberOverlayEl) {
      const mount = memberOverlayEl.querySelector('.js-vlab-overlay-mount');
      if (mount) mount.innerHTML = '<div class="bht-card p-6 text-center text-sm text-danger">Không tải được dữ liệu bài học Phòng Lab. Vui lòng thử lại.</div>';
    }
    return;
  }

  let savedTreeScroll = 0;
  if (canReuseOverlay) {
    savedTreeScroll = memberOverlayEl.querySelector('.bht-dts-tree-list')?.scrollTop || 0;
    teardownMemberRealtime();
    if (memberPlayerInstance) {
      memberPlayerInstance.destroy();
      memberPlayerInstance = null;
    }
  }

  const stageEl = memberOverlayEl.querySelector('.js-vlab-overlay-mount');
  cachedMemberPlayerModule = playerMod;
  const { createLessonPlayer } = playerMod;

  memberPlayerInstance = createLessonPlayer(stageEl, {
    lesson: activeLesson,
    role: 'member',
    mssv,
    coinsUnlocked: isLessonUnlockedForCoins(activeLesson.lesson_id, lastMemberLabSession),
    sessions: appState.attendance || [],
    activeSessionId: lastMemberLabSession ? lastMemberLabSession.id : null,
    onBack: () => {
      destroyMemberVisualLab();
      if (lastMemberLabSession) renderMemberSessionLabPanel(lastMemberLabSession);
    },
    onSyncProgress: async (progressPayload) => {
      if (!mssv || mssv === 'GUEST' || !progressPayload) return;
      const added = Number(progressPayload.newly_awarded_coins) || 0;
      try {
        const res = await callApi('syncVisualLabProgress', {
          mssv,
          lesson_id: progressPayload.lesson_id,
          step_id: progressPayload.step_id,
          completed_step_ids: progressPayload.completed_step_ids,
          award_coins: added
        });
        if (res && res.success && res.data) {
          const newBal = Number(res.data.new_balance ?? res.data.coins_balance);
          if (Number.isFinite(newBal)) {
            if (appState.user) appState.user.coins_balance = newBal;
            if (appState.quizProfile) appState.quizProfile.coins_balance = newBal;
          }
        }
      } catch (_) {}
    }
  });

  if (remoteProgressRes && remoteProgressRes.success && Array.isArray(remoteProgressRes.data) && remoteProgressRes.data[0] && memberPlayerInstance) {
    memberPlayerInstance.hydrateProgress(remoteProgressRes.data[0]);
  }

  setupMemberRealtime(activeLesson.lesson_id);

  if (savedTreeScroll > 0) {
    const nextTree = memberOverlayEl.querySelector('.bht-dts-tree-list');
    if (nextTree) nextTree.scrollTop = savedTreeScroll;
  }

  registerViewCleanup(() => {
    destroyMemberVisualLab();
  });
}

export function destroyMemberVisualLab() {
  teardownMemberRealtime();
  if (cachedMemberPlayerModule && typeof cachedMemberPlayerModule.clearVisualLabPdfCache === 'function') {
    cachedMemberPlayerModule.clearVisualLabPdfCache();
  }
  if (memberPlayerInstance) {
    memberPlayerInstance.destroy();
    memberPlayerInstance = null;
  }
  if (memberOverlayEl && memberOverlayEl.parentNode) {
    memberOverlayEl.parentNode.removeChild(memberOverlayEl);
    memberOverlayEl = null;
  }
}

export function getMemberVisualLabPlayer() {
  return memberPlayerInstance;
}
