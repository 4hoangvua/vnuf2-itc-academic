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
  hydrateCustomLessonsFromProblems,
  getVisibleCatalogLessons,
  classifyCatalogTopic
} from '../../services/visualLabLessons.js';
import { isMockMode, callApi, getSupabaseClient } from '../../services/api.js';
import { appState, syncTabGroupIndicator, animateFilterSwap } from '../ui.js';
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

function readSavedProgress(mssv, lessonId) {
  try {
    if (typeof localStorage === 'undefined') return { earnedCoins: 0, completedCount: 0 };
    const raw = localStorage.getItem(`bht_vlab_progress_${String(mssv || 'GUEST').toUpperCase()}_${lessonId}`);
    if (!raw) return { earnedCoins: 0, completedCount: 0 };
    const parsed = JSON.parse(raw);
    return {
      earnedCoins: Number(parsed && parsed.earned_coins) || 0,
      completedCount: Array.isArray(parsed && parsed.completed_step_ids) ? parsed.completed_step_ids.length : 0
    };
  } catch (_) {
    return { earnedCoins: 0, completedCount: 0 };
  }
}

function readSavedCoins(mssv, lessonId) {
  return readSavedProgress(mssv, lessonId).earnedCoins;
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
    panelEl.replaceChildren();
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
    hostEl.replaceChildren();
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

          <div class="pt-1 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-action="open-member-session-lab"
              data-lesson-id="${escapeHTML(activeLesson.lesson_id)}"
              class="bht-btn bht-btn-primary bht-btn-md"
            >
              <i class="fa-solid fa-play text-xs"></i>
              <span>Vào Phòng Lab ngay</span>
            </button>
            <button
              type="button"
              data-action="switch-member-tab"
              data-tab="labs"
              class="bht-btn bht-btn-secondary bht-btn-md"
            >
              <i class="fa-solid fa-table-cells-large text-xs"></i>
              <span>Xem tất cả chủ đề</span>
            </button>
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
  const labsTab = typeof document !== 'undefined' ? document.getElementById('member-tab-labs') : null;
  if (labsTab && !labsTab.classList.contains('hidden')) {
    renderMemberLabCatalogTab(false);
  }
}

export function getMemberVisualLabPlayer() {
  return memberPlayerInstance;
}

// ====================================================================
// TAB PHÒNG LAB TRỰC QUAN — XEM NHANH TOÀN BỘ CHỦ ĐỀ & BÀI HỌC
// ====================================================================

let currentLabCatalogTopic = 'all';
let currentLabCatalogQuery = '';

const LAB_TOPIC_META = {
  web: {
    label: 'Web & JS',
    icon: 'fa-globe',
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
  },
  gas: {
    label: 'Google Apps Script',
    icon: 'fa-table-cells',
    badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25'
  },
  sql: {
    label: 'CSDL & SQL',
    icon: 'fa-database',
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
  }
};

function resolveSessionForLesson(lesson) {
  const allSessions = Array.isArray(appState.attendance) ? appState.attendance : [];
  const meta = getLabProblemMeta(lesson && lesson.lesson_id);
  if (meta && meta.session_id !== undefined && meta.session_id !== null) {
    const byId = allSessions.find((s) => String(s.id) === String(meta.session_id));
    if (byId) return byId;
  }
  const order = Number(lesson && lesson.session_order);
  if (Number.isFinite(order) && order > 0) {
    const orderRegex = new RegExp(`bu[oổ]i\\s*0?${order}\\b`, 'i');
    const byTitle = allSessions.find((s) => orderRegex.test(String(s && s.title || '')));
    if (byTitle) return byTitle;
  }
  return null;
}

export function filterMemberLabCatalogTopic(topic = 'all') {
  const clean = ['all', 'web', 'gas', 'sql'].includes(String(topic || '').toLowerCase())
    ? String(topic).toLowerCase()
    : 'all';
  currentLabCatalogTopic = clean;
  renderMemberLabCatalogTab(true);
}

export function searchMemberLabCatalog(query = '') {
  currentLabCatalogQuery = String(query || '').trim().toLowerCase();
  renderMemberLabCatalogTab(false);
}

/**
 * Render Tab "Phòng Lab" hiển thị toàn bộ chủ đề & bài học xem nhanh (không fetch JSON trước khi mở bài)
 * @param {boolean} [animateSwap=false]
 */
export function renderMemberLabCatalogTab(animateSwap = false) {
  if (typeof document === 'undefined') return;
  const gridEl = document.getElementById('member-labs-catalog-grid');
  const summaryEl = document.getElementById('member-labs-summary-pill');
  const topicTabsEl = document.getElementById('member-labs-topic-tabs');
  if (!gridEl) return;

  if (!memberCustomLessonsHydrated) {
    memberCustomLessonsHydrated = true;
    callApi('getLabProblems', {})
      .then((res) => {
        if (res && res.success && Array.isArray(res.data)) {
          hydrateCustomLessonsFromProblems(res.data);
          renderMemberLabCatalogTab(false);
        }
      })
      .catch(() => {});
  }

  const allLessons = getVisibleCatalogLessons();
  const user = getCurrentMemberUser() || {};
  const mssv = String(user.mssv || 'GUEST').trim().toUpperCase();

  // Cập nhật active state & sliding pill cho bộ lọc chủ đề
  if (topicTabsEl) {
    topicTabsEl.querySelectorAll('button[data-topic]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-topic') === currentLabCatalogTopic;
      btn.className = isMatch ? 'bht-tab-btn active' : 'bht-tab-btn';
    });
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => syncTabGroupIndicator(topicTabsEl, { scrollActive: animateSwap }));
    } else {
      syncTabGroupIndicator(topicTabsEl, { scrollActive: animateSwap });
    }
  }

  // Tổng hợp tiến độ toàn khóa
  let totalCoinsEarned = 0;
  let totalCoinsMax = 0;
  allLessons.forEach((l) => {
    const p = readSavedProgress(mssv, l.lesson_id);
    totalCoinsEarned += p.earnedCoins;
    totalCoinsMax += Number(l.total_coins) || 0;
  });

  // Lọc theo chủ đề & từ khóa
  const filtered = allLessons.filter((l) => {
    const t = classifyCatalogTopic(l);
    if (currentLabCatalogTopic !== 'all' && t !== currentLabCatalogTopic) return false;
    if (currentLabCatalogQuery) {
      const hay = `${l.title || ''} ${l.subtitle || ''} ${l.chapter_title || ''} ${l.level_label || ''} ${t}`.toLowerCase();
      if (!hay.includes(currentLabCatalogQuery)) return false;
    }
    return true;
  });

  if (summaryEl) {
    summaryEl.innerHTML = `
      <span class="px-2.5 py-1 rounded-full bg-subtle border border-hairline text-ink">
        <i class="fa-solid fa-book-open text-accent mr-1"></i>${filtered.length} / ${allLessons.length} bài
      </span>
      <span class="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
        <i class="fa-solid fa-coins mr-1"></i>${totalCoinsEarned} / ${totalCoinsMax} Xu
      </span>
    `;
  }

  if (filtered.length === 0) {
    gridEl.innerHTML = `
      <div class="bht-card p-8 text-center bg-surface border border-hairline">
        <div class="w-11 h-11 rounded-2xl bg-subtle border border-hairline text-ink-faint flex items-center justify-center mx-auto mb-3 text-lg">
          <i class="fa-solid fa-flask-vial"></i>
        </div>
        <p class="text-sm font-semibold text-ink">Không tìm thấy bài học Lab phù hợp</p>
        <p class="text-xs text-ink-muted mt-1">Thử đổi từ khóa tìm kiếm hoặc chọn lại chủ đề "Tất cả".</p>
      </div>
    `;
    if (animateSwap) animateFilterSwap(gridEl);
    return;
  }

  // Gom nhóm theo chapter_title giữ nguyên thứ tự buổi học
  const chapterGroups = [];
  const chapterMap = new Map();
  filtered.forEach((lesson) => {
    const chTitle = String(lesson.chapter_title || 'Chuyên đề Thực hành').trim();
    if (!chapterMap.has(chTitle)) {
      const grp = {
        title: chTitle,
        topic: classifyCatalogTopic(lesson),
        order: Number(lesson.session_order) || 99,
        lessons: []
      };
      chapterMap.set(chTitle, grp);
      chapterGroups.push(grp);
    }
    chapterMap.get(chTitle).lessons.push(lesson);
  });

  gridEl.innerHTML = chapterGroups.map((group) => {
    const topicMeta = LAB_TOPIC_META[group.topic] || LAB_TOPIC_META.web;
    const cardsHtml = group.lessons.map((lesson) => {
      const { learn, practice, design_lab } = getLessonModeCounts(lesson);
      const progress = readSavedProgress(mssv, lesson.lesson_id);
      const maxCoins = Number(lesson.total_coins) || 0;
      const pct = maxCoins > 0 ? Math.min(100, Math.round((progress.earnedCoins / maxCoins) * 100)) : 0;
      const matchedSession = resolveSessionForLesson(lesson);
      const coinsUnlocked = isLessonUnlockedForCoins(lesson.lesson_id, matchedSession);
      const isCompleted = maxCoins > 0 && progress.earnedCoins >= maxCoins;
      const hasStarted = progress.earnedCoins > 0 || progress.completedCount > 0;
      const ctaLabel = isCompleted ? 'Ôn lại' : (hasStarted ? 'Học tiếp' : 'Vào Lab');
      const ctaIcon = isCompleted ? 'fa-rotate-left' : 'fa-play';

      return `
        <article class="bht-card p-4 sm:p-5 bg-surface border border-hairline hover:border-accent/40 transition-all flex flex-col justify-between gap-3.5 group">
          <div class="space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${topicMeta.badgeClass}">
                  <i class="fa-solid ${topicMeta.icon}"></i>
                  <span>${escapeHTML(topicMeta.label)}</span>
                </span>
                ${lesson.level_label ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-subtle border border-hairline text-ink-muted">${escapeHTML(lesson.level_label)}</span>` : ''}
              </div>
              <span class="text-[11px] font-mono text-ink-faint inline-flex items-center gap-1 shrink-0">
                <i class="fa-regular fa-clock"></i>
                <span>${escapeHTML(lesson.duration_label || '15 phút')}</span>
              </span>
            </div>

            <div>
              <h4 class="text-sm font-bold text-ink leading-snug group-hover:text-accent transition-colors">
                ${escapeHTML(lesson.title || lesson.lesson_id)}
              </h4>
              ${lesson.subtitle ? `<p class="text-xs text-ink-muted mt-1 leading-relaxed line-clamp-2">${escapeHTML(lesson.subtitle)}</p>` : ''}
            </div>

            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
              <span><i class="fa-solid fa-layer-group text-accent mr-1"></i>${learn} Học · ${practice} Thực hành · ${design_lab} Thử nghiệm</span>
            </div>
          </div>

          <div class="pt-3 border-t border-hairline space-y-2.5">
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="inline-flex items-center gap-1 font-mono font-semibold ${isCompleted ? 'text-ok' : 'text-amber-600 dark:text-amber-400'}">
                <i class="fa-solid ${isCompleted ? 'fa-circle-check' : 'fa-coins'}"></i>
                <span>${progress.earnedCoins} / ${maxCoins} Xu</span>
              </span>
              ${coinsUnlocked
                ? `<span class="text-[10px] font-mono text-ink-faint">${pct}%</span>`
                : `<span class="px-1.5 py-0.5 rounded bg-subtle border border-hairline text-[10px] text-ink-muted">Chưa mở tính Xu</span>`
              }
            </div>

            <div class="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
              <div class="h-full rounded-full ${isCompleted ? 'bg-ok' : 'bg-accent'} transition-all duration-300" style="width: ${pct}%"></div>
            </div>

            <button
              type="button"
              data-action="open-member-session-lab"
              data-lesson-id="${escapeHTML(lesson.lesson_id)}"
              class="bht-btn ${isCompleted ? 'bht-btn-secondary' : 'bht-btn-primary'} bht-btn-sm w-full justify-center"
            >
              <i class="fa-solid ${ctaIcon} text-[11px]"></i>
              <span>${ctaLabel}</span>
            </button>
          </div>
        </article>
      `;
    }).join('');

    return `
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-lg border flex items-center justify-center text-xs shrink-0 ${topicMeta.badgeClass}">
              <i class="fa-solid ${topicMeta.icon}"></i>
            </span>
            <h4 class="text-sm font-bold text-ink truncate">${escapeHTML(group.title)}</h4>
          </div>
          <span class="text-[11px] font-mono text-ink-muted shrink-0">${group.lessons.length} bài</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${cardsHtml}
        </div>
      </div>
    `;
  }).join('');

  if (animateSwap) {
    animateFilterSwap(gridEl);
  }
}
