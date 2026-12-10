// ====================================================================
// CONTROLLER: PHÒNG LAB TRÌNH CHIẾU CHO ADMIN (EMBEDDED IN SESSION + FULLSCREEN)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { ensureStylesheetLoaded, registerViewCleanup } from '../../services/viewLoader.js';
import {
  ensureVisualLabLessonLoaded,
  getLessonsForSession,
  getLessonModeCounts,
  getLessonModeSteps,
  getVisualLabLessons,
  getBoundLessonsForSession,
  getLabProblemMeta,
  updateLabProblemMeta,
  setSessionLabBinding,
  hydrateCustomLessonsFromProblems
} from '../../services/visualLabLessons.js';
import { callApi, getSupabaseClient, isMockMode } from '../../services/api.js';
import { appState } from '../ui.js';
import { escapeHTML, showToast } from '../../utils/dom.js';
import { createLessonPlayer, clearVisualLabPdfCache } from '../visualLab/lessonPlayer.js';
import { openAdminVisualLabBuilder, closeAdminVisualLabBuilder } from './adminVisualLabBuilder.js';

let adminPlayerInstance = null;
let currentAdminLessonId = 'html-01-co-ban';
let adminRealtimeChannel = null;
let adminRealtimeClient = null;
let lastBroadcastEnvelope = null;
let adminOverlayEl = null;
let lastAdminLabSession = null;
let customWebLessonsHydrated = false;

async function teardownAdminRealtime() {
  if (adminRealtimeChannel) {
    try {
      await adminRealtimeChannel.unsubscribe();
      if (adminRealtimeClient && typeof adminRealtimeClient.removeChannel === 'function') {
        await adminRealtimeClient.removeChannel(adminRealtimeChannel);
      }
    } catch (_) {}
    adminRealtimeChannel = null;
    adminRealtimeClient = null;
  }
}

async function setupAdminRealtime(lessonId, hookLogEl) {
  await teardownAdminRealtime();
  if (isMockMode() || typeof window === 'undefined') return;
  try {
    const client = await getSupabaseClient();
    if (!client || typeof client.channel !== 'function') return;

    const channelName = `bht_vlab_live_${lessonId}`;
    const channel = client.channel(channelName, {
      config: { broadcast: { self: false } }
    });

    channel
      .on('broadcast', { event: 'VLAB_REQUEST_STATE' }, () => {
        if (lastBroadcastEnvelope && adminRealtimeChannel) {
          adminRealtimeChannel.send({
            type: 'broadcast',
            event: 'VLAB_STATE',
            payload: lastBroadcastEnvelope
          }).catch(() => {});
        }
      })
      .subscribe((status) => {
        if (hookLogEl) {
          if (status === 'SUBSCRIBED') {
            hookLogEl.textContent = `Đã kết nối Realtime "${channelName}" — SV trên điện thoại sẽ đồng bộ tức thì`;
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            hookLogEl.textContent = `Kênh Realtime gián đoạn (${status}) — vẫn dùng BroadcastChannel cục bộ`;
          }
        }
      });

    adminRealtimeClient = client;
    adminRealtimeChannel = channel;
  } catch (err) {
    console.warn('[AdminVisualLab] Không thể kết nối Realtime Broadcast:', err);
  }
}

/**
 * Render khối Phòng Lab ngay trong tab "Nội dung & Slide bài giảng" của Admin
 * @param {Record<string, any>} session
 */
export function renderAdminSessionLabPanel(session) {
  lastAdminLabSession = session || null;
  const panelEl = document.getElementById('admin-session-lab-panel');
  const introColEl = document.getElementById('admin-info-intro-col');
  if (!panelEl) return;

  if (!customWebLessonsHydrated) {
    customWebLessonsHydrated = true;
    callApi('getLabProblems', {})
      .then((res) => {
        if (res && res.success && Array.isArray(res.data)) {
          hydrateCustomLessonsFromProblems(res.data);
          if (lastAdminLabSession) {
            renderAdminSessionLabPanel(lastAdminLabSession);
          }
        }
      })
      .catch(() => {});
  }

  const { topic, lessons } = getLessonsForSession(session);
  const topicLessons = getVisualLabLessons();
  if (topic === 'none' || (topicLessons.length === 0 && lessons.length === 0)) {
    panelEl.replaceChildren();
    panelEl.classList.add('hidden');
    if (introColEl) {
      introColEl.classList.remove('lg:col-span-8');
      introColEl.classList.add('lg:col-span-12');
    }
    return;
  }

  panelEl.classList.remove('hidden');
  if (introColEl) {
    introColEl.classList.remove('lg:col-span-12');
    introColEl.classList.add('lg:col-span-8');
  }

  const boundLessons = getBoundLessonsForSession(session, { includeHidden: true });
  const boundIds = new Set(boundLessons.map((l) => l.lesson_id));
  const unassignedLessons = topicLessons.filter((l) => !boundIds.has(l.lesson_id));
  const activeLesson = boundLessons[0] || lessons[0] || topicLessons[0];
  const { learn: learnCount, practice: pracCount, design_lab: dlabCount } = getLessonModeCounts(activeLesson);
  const topicLabel = topic === 'sql' ? 'Lab Dẫn Lớp CSDL (SQL)' : 'Lab Dẫn Lớp Website';

  const assignedListHtml = boundLessons.length > 0
    ? boundLessons.map((l, idx) => `
      <div class="flex items-center justify-between gap-1 py-1.5 px-2 rounded-lg border border-hairline bg-bg-canvas">
        <div class="flex items-center gap-1.5 min-w-0 flex-1 text-xs text-ink">
          <span class="font-mono text-[11px] text-ink-muted shrink-0">${idx + 1}.</span>
          <span class="truncate font-medium">${escapeHTML(l.title)}</span>
        </div>
        <div class="flex items-center gap-0.5 shrink-0">
          <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1 js-admin-lab-op" data-op="up" data-idx="${idx}" data-lesson-id="${escapeHTML(l.lesson_id)}" ${idx === 0 ? 'disabled' : ''} title="Đưa lên">↑</button>
          <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1 js-admin-lab-op" data-op="down" data-idx="${idx}" data-lesson-id="${escapeHTML(l.lesson_id)}" ${idx === boundLessons.length - 1 ? 'disabled' : ''} title="Đưa xuống">↓</button>
          <button type="button" data-action="open-admin-lab-builder" data-lesson-id="${escapeHTML(l.lesson_id)}" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 text-ink-muted hover:text-accent" title="Sửa trực quan">
            <i class="fa-solid fa-pen-to-square text-[11px]"></i>
          </button>
          <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 text-err js-admin-lab-op" data-op="remove" data-idx="${idx}" data-lesson-id="${escapeHTML(l.lesson_id)}" title="Gỡ khỏi buổi">✕</button>
        </div>
      </div>
    `).join('')
    : `<div class="text-xs text-ink-muted text-center py-3 border border-dashed border-hairline rounded-xl">Chưa có bài Lab nào được gắn cho buổi này.</div>`;

  const pickerListHtml = unassignedLessons.length > 0
    ? unassignedLessons.map((l) => {
        const tag = l.topic === 'sql' ? 'SQL' : 'Web';
        return `
      <button type="button" class="w-full text-left text-xs px-2.5 py-1.5 rounded-lg hover:bg-subtle text-ink flex items-center justify-between gap-2 js-admin-lab-op" data-op="add" data-lesson-id="${escapeHTML(l.lesson_id)}">
        <span class="truncate"><i class="fa-solid fa-plus text-[10px] text-accent mr-1.5"></i><span class="font-mono text-[10px] px-1 py-0.5 rounded bg-subtle border border-hairline mr-1.5">${tag}</span>${escapeHTML(l.title)}</span>
      </button>
    `;
      }).join('')
    : `<div class="text-[11px] text-ink-muted px-2 py-1.5">Tất cả bài trong Phòng Lab đã được gắn vào buổi này.</div>`;

  panelEl.innerHTML = `
    <div class="bht-card p-5 bg-surface border border-hairline h-full flex flex-col justify-between gap-4">
      <div class="space-y-2.5">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
          <h4 class="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
            <i class="fa-solid fa-chalkboard-user text-accent"></i>
            <span>${escapeHTML(topicLabel)}</span>
          </h4>
          <button type="button" id="admin-session-lab-add-toggle" class="bht-btn bht-btn-secondary bht-btn-xs">
            <i class="fa-solid fa-plus text-[10px]"></i>
            <span>Chọn bài (${boundLessons.length})</span>
          </button>
        </div>

        <div class="font-semibold text-sm text-ink leading-snug">${escapeHTML((session && session.title) || activeLesson.title)}</div>
        <div class="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <span><i class="fa-solid fa-layer-group mr-1 text-accent"></i>${learnCount} Học · ${pracCount} Thực hành · ${dlabCount} Thử nghiệm</span>
          <span><i class="fa-solid fa-coins mr-1 text-amber-500"></i>Tối đa ${Number(activeLesson.total_coins) || 0} Xu</span>
        </div>

        <div id="admin-session-lab-picker" class="hidden max-h-36 overflow-y-auto border border-accent/40 rounded-xl p-1.5 space-y-0.5 bg-bg-canvas">
          <div class="text-[10px] font-bold uppercase tracking-wider text-accent px-2 py-0.5">Chọn thêm bài Lab từ kho:</div>
          ${pickerListHtml}
        </div>

        <div id="admin-session-lab-assigned" class="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
          ${assignedListHtml}
        </div>
      </div>

      <div class="space-y-2">
        <button
          type="button"
          data-action="open-admin-session-lab"
          data-lesson-id="${escapeHTML(activeLesson.lesson_id)}"
          class="bht-btn bht-btn-primary bht-btn-md w-full justify-center"
          ${boundLessons.length === 0 ? 'disabled title="Hãy bấm Chọn bài để gắn ít nhất 1 bài Lab"' : ''}
        >
          <i class="fa-solid fa-expand text-xs"></i>
          <span>Mở Phòng Lab Dẫn Lớp</span>
        </button>
        ${
          topic === 'web'
            ? `<button
                type="button"
                data-action="open-admin-lab-builder"
                data-lesson-id=""
                class="bht-btn bht-btn-secondary bht-btn-sm w-full justify-center"
              >
                <i class="fa-solid fa-wand-magic-sparkles text-xs"></i>
                <span>Tạo bài Lab Web mới</span>
              </button>`
            : ''
        }
      </div>
    </div>
  `;

  const addToggleBtn = document.getElementById('admin-session-lab-add-toggle');
  const pickerEl = document.getElementById('admin-session-lab-picker');
  if (addToggleBtn && pickerEl) {
    addToggleBtn.addEventListener('click', () => {
      pickerEl.classList.toggle('hidden');
    });
  }

  const persistOrderForIds = async (orderedIds, targetSessionId) => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      const code = orderedIds[i];
      const meta = getLabProblemMeta(code);
      const picked = topicLessons.find((l) => l.lesson_id === code);
      const nextStarter = { ...((meta && meta.starter_code) || {}), sort_order: i + 1 };
      updateLabProblemMeta(code, { session_id: targetSessionId, starter_code: nextStarter });
      await callApi('saveLabProblem', {
        ...(meta || {}),
        lesson_code: code,
        session_id: targetSessionId,
        lab_type: picked && picked.topic === 'sql' ? 'sql' : 'web',
        title: (picked && picked.title) || (meta && meta.title) || code,
        description_md: (picked && picked.subtitle) || (meta && meta.description_md) || '',
        starter_code: nextStarter,
        coins_reward: Number((picked && picked.total_coins) || (meta && meta.coins_reward) || 30),
        is_open: true
      });
    }
  };

  if (session && session.id !== undefined && session.id !== null) {
    panelEl.querySelectorAll('.js-admin-lab-op').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const op = btn.getAttribute('data-op');
        const idx = Number(btn.getAttribute('data-idx'));
        const lessonId = String(btn.getAttribute('data-lesson-id') || '').trim();
        const currentIds = boundLessons.map((l) => l.lesson_id);

        if (op === 'add' && lessonId && !currentIds.includes(lessonId)) {
          const nextIds = [...currentIds, lessonId];
          setSessionLabBinding(session.id, nextIds);
          renderAdminSessionLabPanel(session);
          try {
            await persistOrderForIds([lessonId], session.id);
            const meta = getLabProblemMeta(lessonId);
            const nextStarter = { ...((meta && meta.starter_code) || {}), sort_order: nextIds.length };
            updateLabProblemMeta(lessonId, { session_id: session.id, starter_code: nextStarter });
            await callApi('saveLabProblem', { ...(meta || {}), lesson_code: lessonId, session_id: session.id, starter_code: nextStarter });
            showToast('Đã thêm bài Lab vào buổi học!', 'success');
          } catch (err) {
            console.warn('[AdminVisualLab] Lỗi thêm bài Lab:', err);
          }
          return;
        }

        if (op === 'remove' && lessonId) {
          const nextIds = currentIds.filter((id) => id !== lessonId);
          setSessionLabBinding(session.id, nextIds);
          renderAdminSessionLabPanel(session);
          try {
            const meta = getLabProblemMeta(lessonId);
            if (meta) {
              updateLabProblemMeta(lessonId, { session_id: null });
              await callApi('saveLabProblem', { ...meta, lesson_code: lessonId, session_id: null });
            }
            await persistOrderForIds(nextIds, session.id);
            showToast('Đã gỡ bài Lab khỏi buổi học.', 'info');
          } catch (err) {
            console.warn('[AdminVisualLab] Lỗi gỡ bài Lab:', err);
          }
          return;
        }

        if ((op === 'up' && idx > 0) || (op === 'down' && idx < currentIds.length - 1)) {
          const swapIdx = op === 'up' ? idx - 1 : idx + 1;
          const nextIds = [...currentIds];
          [nextIds[idx], nextIds[swapIdx]] = [nextIds[swapIdx], nextIds[idx]];
          setSessionLabBinding(session.id, nextIds);
          renderAdminSessionLabPanel(session);
          try {
            await persistOrderForIds(nextIds, session.id);
          } catch (err) {
            console.warn('[AdminVisualLab] Lỗi lưu thứ tự bài Lab:', err);
          }
        }
      });
    });
  }
}

/**
 * Mở giao diện Admin Lab Builder để tạo / sửa / xem thử bài Lab Web
 * @param {string} [lessonId]
 */
export function openAdminLabBuilderModal(lessonId) {
  openAdminVisualLabBuilder({
    session: lastAdminLabSession,
    initialLessonId: lessonId || '',
    onSaved: (savedLesson) => {
      if (savedLesson && savedLesson.lesson_id) {
        currentAdminLessonId = savedLesson.lesson_id;
      }
      if (lastAdminLabSession) renderAdminSessionLabPanel(lastAdminLabSession);
    },
    onPreview: (previewLessonId) => {
      initAdminVisualLab(previewLessonId);
    }
  });
}

/**
 * Mở Phòng Lab Trình Chiếu & Dẫn lớp toàn màn hình cho Admin
 * @param {string} [lessonId]
 */
export async function initAdminVisualLab(lessonId) {
  ensureStylesheetLoaded('css/visualLab.css');
  if (typeof document === 'undefined' || !document.body) return;

  if (lessonId) currentAdminLessonId = String(lessonId).trim();

  const canReuseOverlay = Boolean(adminOverlayEl && document.body.contains(adminOverlayEl));
  if (!canReuseOverlay) {
    destroyAdminVisualLab();
    adminOverlayEl = document.createElement('div');
    adminOverlayEl.id = 'bht-vlab-fullscreen-overlay';
    adminOverlayEl.className = 'bht-vlab-fullscreen-overlay';
    adminOverlayEl.innerHTML = '<div class="bht-vlab-fullscreen-inner js-vlab-overlay-mount"><div class="bht-card p-6 text-center text-sm text-ink-muted">Đang tải dữ liệu bài học Phòng Lab...</div></div>';
    document.body.appendChild(adminOverlayEl);
  }

  const activeLesson = await ensureVisualLabLessonLoaded(currentAdminLessonId);
  if (!activeLesson || !adminOverlayEl) {
    if (adminOverlayEl) {
      const mount = adminOverlayEl.querySelector('.js-vlab-overlay-mount');
      if (mount) mount.innerHTML = '<div class="bht-card p-6 text-center text-sm text-danger">Không tải được dữ liệu bài học Phòng Lab. Vui lòng thử lại.</div>';
    }
    return;
  }

  let savedTreeScroll = 0;
  if (canReuseOverlay) {
    savedTreeScroll = adminOverlayEl.querySelector('.bht-dts-tree-list')?.scrollTop || 0;
    teardownAdminRealtime();
    if (adminPlayerInstance) {
      adminPlayerInstance.destroy();
      adminPlayerInstance = null;
    }
  }

  const stageEl = adminOverlayEl.querySelector('.js-vlab-overlay-mount');
  const hookLogEl = null;
  const mssv = String((appState.user && appState.user.mssv) || 'ADMIN').trim().toUpperCase();
  lastBroadcastEnvelope = null;

  adminPlayerInstance = createLessonPlayer(stageEl, {
    lesson: activeLesson,
    role: 'admin',
    mssv,
    sessions: appState.attendance || [],
    activeSessionId: lastAdminLabSession ? lastAdminLabSession.id : null,
    onBack: () => {
      destroyAdminVisualLab();
    },
    onEmitRemoteState: (payload) => {
      lastBroadcastEnvelope = payload;
      if (adminRealtimeChannel) {
        adminRealtimeChannel.send({
          type: 'broadcast',
          event: 'VLAB_STATE',
          payload
        }).catch(() => {});
      }
      if (hookLogEl) {
        const timeStr = new Date().toLocaleTimeString('vi-VN', { hour12: false });
        hookLogEl.textContent = `[${timeStr}] Realtime Emit → bước ${payload.stepIndex + 1} (${payload.stepId}) | mode=${payload.syncMode}${payload.blockState ? ' | +blockState' : ''}`;
      }
    }
  });

  const initState = adminPlayerInstance.getState();
  if (initState) {
    const modeSteps = getLessonModeSteps(activeLesson, initState.activeMode);
    lastBroadcastEnvelope = {
      lessonId: activeLesson.lesson_id,
      mode: initState.activeMode,
      stepIndex: initState.currentStepIndex,
      stepId: modeSteps[initState.currentStepIndex]?.id || '',
      syncMode: initState.syncMode,
      senderRole: 'admin',
      classroomActive: true,
      timestamp: Date.now(),
      type: 'init_sync'
    };
  }

  setupAdminRealtime(activeLesson.lesson_id, hookLogEl);

  if (savedTreeScroll > 0) {
    const nextTree = adminOverlayEl.querySelector('.bht-dts-tree-list');
    if (nextTree) nextTree.scrollTop = savedTreeScroll;
  }

  registerViewCleanup(() => {
    destroyAdminVisualLab();
  });
}

export function destroyAdminVisualLab() {
  closeAdminVisualLabBuilder();
  teardownAdminRealtime();
  clearVisualLabPdfCache();
  if (adminPlayerInstance) {
    adminPlayerInstance.destroy();
    adminPlayerInstance = null;
  }
  if (adminOverlayEl && adminOverlayEl.parentNode) {
    adminOverlayEl.parentNode.removeChild(adminOverlayEl);
    adminOverlayEl = null;
  }
}

export function getAdminVisualLabPlayer() {
  return adminPlayerInstance;
}
