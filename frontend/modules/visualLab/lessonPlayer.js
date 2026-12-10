// ====================================================================
// TẦNG 2: CORE LESSON PLAYER — DESIGNED-TO-SCALE STUDIO ARCHITECTURE
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// - Bố cục 3 cột Studio: Course Tree (Trái) | Isometric/Lab Stage + Timeline (Giữa) | Step Inspector (Phải)
// - Top Mode Switcher 3 chế độ: Learn · Practice · Design Lab (không có Cheatsheets)
// - Hỗ trợ 3 chế độ lớp (follow / local / free), Presenter Mode, localStorage & Realtime Hooks.
// - Giữ nguyên 2 method công khai: goToStep(index) và applyRemoteState(payload).
// ====================================================================

import { escapeHTML, showToast } from '../../utils/dom.js';
import { syncTabGroupIndicator, animateFilterSwap } from '../ui.js';
import { getRelatedLessonsForTopic, getLessonModeSteps, buildSessionCourseTree, getLabProblemMeta } from '../../services/visualLabLessons.js';
import { mountBlock } from './blockRegistry.js';

const PRIMM_META = {
  predict: { label: 'Dự đoán', cls: 'bht-vlab-primm-predict', icon: 'fa-eye' },
  investigate: { label: 'Khám phá', cls: 'bht-vlab-primm-investigate', icon: 'fa-sliders' },
  modify: { label: 'Sửa code', cls: 'bht-vlab-primm-modify', icon: 'fa-pen-to-square' },
  make: { label: 'Thực chiến', cls: 'bht-vlab-primm-make', icon: 'fa-trophy' }
};

const SYNC_MODE_META = {
  follow: {
    label: '🔒 Dẫn lớp',
    cls: 'is-follow',
    hint: 'Giảng viên đang dẫn lớp — bảng tương tác tạm khóa và đồng bộ theo máy chiếu.'
  },
  local: {
    label: '✋ Tự vọc tại bước',
    cls: 'is-local',
    hint: 'Bạn có thể tự thao tác mô hình ở bước hiện tại (chưa chuyển bước khác).'
  },
  free: {
    label: '🔓 Tự do',
    cls: 'is-free',
    hint: 'Chế độ tự do — bạn có thể tự chuyển qua lại mọi bước để ôn tập và làm bài.'
  }
};

function getStorageKey(mssv, lessonId) {
  const cleanMssv = String(mssv || 'GUEST').trim().toUpperCase() || 'GUEST';
  const cleanLesson = String(lessonId || 'default').trim();
  return `bht_vlab_progress_${cleanMssv}_${cleanLesson}`;
}

function readProgressFromStorage(key) {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    return null;
  }
}

function resolveSafeMediaUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|\.\/|\/)/i.test(s)) return s;
  return '';
}

const cachedPdfModals = new Map();

export function clearVisualLabPdfCache() {
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('bht-vlab-pdf-open');
  }
  cachedPdfModals.forEach((el) => {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  });
  cachedPdfModals.clear();
}

function resolveDrivePdfUrls(raw) {
  const safe = resolveSafeMediaUrl(raw);
  if (!safe) return null;
  const fileMatch = safe.match(/\/file\/d\/([-\w]{10,})/) || safe.match(/[?&]id=([-\w]{10,})/);
  if (fileMatch) {
    const id = fileMatch[1];
    return {
      previewUrl: `https://drive.google.com/file/d/${id}/preview`,
      openUrl: safe
    };
  }
  return { previewUrl: safe, openUrl: safe };
}

function formatAudioTime(sec) {
  const total = Math.max(0, Math.floor(Number(sec) || 0));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function writeProgressToStorage(key, data) {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') return;
    localStorage.setItem(key, JSON.stringify(data));
  } catch (_) {}
}

/**
 * Khởi tạo LessonPlayer phong cách Designed-to-Scale Studio
 * @param {HTMLElement} rootEl
 * @param {Object} options
 */
export function createLessonPlayer(rootEl, options = {}) {
  const lesson = options.lesson;
  if (!rootEl || !lesson || !Array.isArray(lesson.steps) || lesson.steps.length === 0) {
    if (rootEl) {
      rootEl.innerHTML = '<div class="bht-card p-6 text-center text-sm text-ink-muted">Không có dữ liệu bài học Phòng Lab.</div>';
    }
    return {
      goToStep() {},
      applyRemoteState() {},
      setSyncMode() {},
      setPresenterMode() {},
      getState() { return null; },
      destroy() {}
    };
  }

  const allLessons = getRelatedLessonsForTopic(lesson);
  const role = options.role === 'admin' ? 'admin' : 'member';
  const coinsUnlocked = role === 'admin' || options.coinsUnlocked !== false;
  const mssv = String(options.mssv || 'GUEST').trim().toUpperCase();
  const storageKey = getStorageKey(mssv, lesson.lesson_id);
  const saved = readProgressFromStorage(storageKey);

  let isDestroyed = false;
  let simulatedStudentView = false;
  let classroomActive = Boolean(options.classroomActive);
  let isCourseTreeOpenMobile = false;
  let activeMode = (saved?.active_mode === 'practice' || saved?.active_mode === 'design_lab') ? saved.active_mode : 'learn';
  let modeStepIndices = {
    learn: Number.isInteger(saved?.mode_indices?.learn) ? saved.mode_indices.learn : 0,
    practice: Number.isInteger(saved?.mode_indices?.practice) ? saved.mode_indices.practice : 0,
    design_lab: Number.isInteger(saved?.mode_indices?.design_lab) ? saved.mode_indices.design_lab : 0
  };
  const getActiveModeSteps = (m = activeMode) => {
    const arr = getLessonModeSteps(lesson, m);
    return arr.length > 0 ? arr : lesson.steps;
  };
  let currentStepIndex = Math.max(0, Math.min(getActiveModeSteps(activeMode).length - 1, modeStepIndices[activeMode] || 0));
  let syncMode = getActiveModeSteps(activeMode)[currentStepIndex]?.default_sync_mode || (role === 'admin' ? 'follow' : 'free');
  let manualSyncOverride = false;
  let completedStepIds = new Set(Array.isArray(saved?.completed_step_ids) ? saved.completed_step_ids : []);
  let earnedCoins = Number(saved?.earned_coins) || 0;
  let drafts = (saved?.drafts && typeof saved.drafts === 'object') ? { ...saved.drafts } : {};
  let activeBlock = null;
  let activeBlockType = null;
  let presenterMode = typeof document !== 'undefined' && document.body && document.body.classList.contains('presenter-mode');
  let broadcastChan = null;

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      broadcastChan = new BroadcastChannel(`bht_vlab_room_${lesson.lesson_id}`);
      broadcastChan.onmessage = (ev) => {
        if (isDestroyed) return;
        const payload = ev && ev.data;
        if (!payload || payload.senderRole === role) return;
        if (role === 'member') {
          applyRemoteState({ ...payload, classroomActive: true });
        }
      };
    } catch (_) {
      broadcastChan = null;
    }
  }

  const persistProgress = () => {
    modeStepIndices[activeMode] = currentStepIndex;
    writeProgressToStorage(storageKey, {
      lesson_id: lesson.lesson_id,
      active_mode: activeMode,
      mode_indices: modeStepIndices,
      current_step_index: currentStepIndex,
      completed_step_ids: Array.from(completedStepIds),
      earned_coins: earnedCoins,
      drafts,
      updated_at: new Date().toISOString()
    });
  };

  const computeEffectiveRole = () => (role === 'admin' && !simulatedStudentView ? 'admin' : 'member');

  const isBlockInteractiveNow = () => {
    if (computeEffectiveRole() === 'admin') return true;
    if (!classroomActive) return true;
    return syncMode !== 'follow';
  };

  const isStepperUnlockedNow = () => {
    if (computeEffectiveRole() === 'admin') return true;
    if (!classroomActive) return true;
    return syncMode === 'free';
  };

  const emitRemotePayload = (payload) => {
    if (computeEffectiveRole() !== 'admin') return;
    const isAutoNavEvent = payload && (payload.type === 'step_change' || payload.type === 'mode_change' || payload.type === 'block_state');
    if (syncMode === 'free' && isAutoNavEvent) {
      return;
    }
    const modeSteps = getActiveModeSteps();
    const envelope = {
      lessonId: lesson.lesson_id,
      mode: activeMode,
      stepIndex: currentStepIndex,
      stepId: modeSteps[currentStepIndex]?.id || '',
      syncMode,
      senderRole: 'admin',
      classroomActive: true,
      timestamp: Date.now(),
      ...payload
    };

    if (broadcastChan) {
      try { broadcastChan.postMessage(envelope); } catch (_) {}
    }
    if (typeof options.onEmitRemoteState === 'function') {
      options.onEmitRemoteState(envelope);
    }
  };

  const outcomesHtml = Array.isArray(lesson.learn_outcomes) && lesson.learn_outcomes.length > 0
    ? lesson.learn_outcomes
        .map((txt, idx) => `
          <li class="bht-dts-outcome-item js-dts-outcome" data-outcome-idx="${idx}">
            <span class="bht-dts-outcome-check"><i class="fa-solid fa-check"></i></span>
            <span>${escapeHTML(txt)}</span>
          </li>
        `)
        .join('')
    : '';

  const renderLessonItemHtml = (item, selectAction) => {
    const isActiveLesson = item.lesson_id === lesson.lesson_id;
    const isDoneLesson = isActiveLesson && completedStepIds.size >= lesson.steps.length;
    return `
      <div class="bht-dts-tree-item">
        <button
          type="button"
          data-action="${selectAction}"
          data-lesson-id="${escapeHTML(item.lesson_id)}"
          class="bht-dts-tree-lesson ${isActiveLesson ? 'is-active' : ''}"
        >
          <i class="fa-regular ${isDoneLesson ? 'fa-circle-check text-ok' : 'fa-circle-play text-accent'} text-xs shrink-0"></i>
          <span class="truncate">${escapeHTML(item.title)}</span>
        </button>
      </div>
    `;
  };

  const selectAction = role === 'admin' ? 'select-admin-lab-lesson' : 'select-member-lab-lesson';
  const hasRealSessions = Array.isArray(options.sessions) && options.sessions.length > 0;
  let treeLessonCount = allLessons.length;
  let courseTreeHtml = '';
  let sessionFallbackPdfRaw = '';

  if (hasRealSessions) {
    const topicKey = lesson.topic === 'sql' ? 'sql' : 'web';
    const sessionTree = buildSessionCourseTree(options.sessions, topicKey, { includeHidden: role === 'admin' });
    treeLessonCount = sessionTree.sessions.reduce((acc, s) => acc + s.lessons.length, 0);
    const sessionsHtml = sessionTree.sessions.length > 0
      ? sessionTree.sessions.map((sGroup) => {
          const isSessionActive = sGroup.lessons.some((item) => item.lesson_id === lesson.lesson_id)
            || (options.activeSessionId !== undefined && options.activeSessionId !== null && String(sGroup.sessionId) === String(options.activeSessionId));
          if (isSessionActive && !sessionFallbackPdfRaw) {
            const withPdf = sGroup.lessons.find((item) => {
              const meta = getLabProblemMeta(item.lesson_id);
              return Boolean(String(item.pdf_url || (meta && meta.pdf_url) || '').trim());
            });
            if (withPdf) {
              const meta = getLabProblemMeta(withPdf.lesson_id);
              sessionFallbackPdfRaw = String(withPdf.pdf_url || (meta && meta.pdf_url) || '').trim();
            }
          }
          const itemsHtml = sGroup.lessons.map((item) => renderLessonItemHtml(item, selectAction)).join('');
          return `
            <div class="bht-dts-tree-group ${isSessionActive ? '' : 'is-collapsed'}">
              <button type="button" class="bht-dts-tree-folder js-dts-tree-folder" aria-expanded="${isSessionActive ? 'true' : 'false'}">
                <span class="flex items-center gap-1.5 min-w-0">
                  <i class="fa-solid fa-chevron-down text-[10px] text-ink-muted shrink-0 js-dts-folder-chevron"></i>
                  <i class="fa-regular fa-calendar-check text-accent shrink-0"></i>
                  <span class="truncate">${escapeHTML(sGroup.sessionTitle)}</span>
                </span>
                <span class="text-[11px] font-mono text-ink-muted shrink-0">${sGroup.lessons.length}</span>
              </button>
              <div class="bht-dts-tree-children">
                ${itemsHtml}
              </div>
            </div>
          `;
        }).join('')
      : `<div class="text-xs text-ink-muted px-2 py-2">Chưa có buổi học nào được gắn bài Lab trong chuyên đề này.</div>`;

    courseTreeHtml = `
      <div class="bht-dts-tree-group">
        <button type="button" class="bht-dts-tree-folder js-dts-tree-folder" aria-expanded="true">
          <span class="flex items-center gap-1.5 min-w-0">
            <i class="fa-solid fa-chevron-down text-[10px] text-ink-muted shrink-0 js-dts-folder-chevron"></i>
            <i class="fa-solid fa-folder text-amber-500 shrink-0"></i>
            <span class="truncate">${escapeHTML(sessionTree.topicTitle)}</span>
          </span>
          <span class="text-[11px] font-mono text-ink-muted shrink-0">${treeLessonCount}</span>
        </button>
        <div class="bht-dts-tree-children">
          ${sessionsHtml}
        </div>
      </div>
    `;
  } else {
    const groupedMap = new Map();
    allLessons.forEach((item) => {
      const ch = item.chapter_title || '01. Chuyên đề';
      if (!groupedMap.has(ch)) groupedMap.set(ch, []);
      groupedMap.get(ch).push(item);
    });

    courseTreeHtml = Array.from(groupedMap.entries())
      .map(([chapterTitle, groupItems]) => {
        const isGroupActive = groupItems.some((item) => item.lesson_id === lesson.lesson_id);
        const itemsHtml = groupItems.map((item) => renderLessonItemHtml(item, selectAction)).join('');
        return `
          <div class="bht-dts-tree-group ${isGroupActive ? '' : 'is-collapsed'}">
            <button type="button" class="bht-dts-tree-folder js-dts-tree-folder" aria-expanded="${isGroupActive ? 'true' : 'false'}">
              <span class="flex items-center gap-1.5 min-w-0">
                <i class="fa-solid fa-chevron-down text-[10px] text-ink-muted shrink-0 js-dts-folder-chevron"></i>
                <i class="fa-solid fa-folder text-amber-500 shrink-0"></i>
                <span class="truncate">${escapeHTML(chapterTitle)}</span>
              </span>
              <span class="text-[11px] font-mono text-ink-muted shrink-0">${groupItems.length}</span>
            </button>
            <div class="bht-dts-tree-children">
              ${itemsHtml}
            </div>
          </div>
        `;
      })
      .join('');
  }

  const pdfUrls = resolveDrivePdfUrls(lesson.pdf_url || sessionFallbackPdfRaw);
  const audioTourUrl = resolveSafeMediaUrl(lesson.audio_tour && lesson.audio_tour.url);
  const audioTourCues = audioTourUrl && Array.isArray(lesson.audio_tour?.cues)
    ? [...lesson.audio_tour.cues]
        .filter((c) => c && typeof c === 'object')
        .sort((a, b) => (Number(a.time_sec) || 0) - (Number(b.time_sec) || 0))
    : [];

  rootEl.innerHTML = `
    <div class="bht-vlab-shell bht-dts-studio">
      <button type="button" class="bht-vlab-presenter-exit-fab js-vlab-exit-presenter">
        <i class="fa-solid fa-compress"></i>
        <span>Thoát Máy chiếu</span>
      </button>

      <!-- 1. Top Studio Bar (Học trực quan · Thực hành · Thử nghiệm) -->
      <header class="bht-dts-topbar bht-vlab-presenter-hide">
        <div class="bht-dts-brand-group">
          ${
            typeof options.onBack === 'function'
              ? `<button type="button" class="bht-btn bht-btn-secondary bht-btn-sm js-vlab-back-btn" title="Quay lại buổi học">
                  <i class="fa-solid fa-arrow-left text-xs"></i>
                  <span class="hidden sm:inline">Quay lại buổi học</span>
                </button>`
              : ''
          }
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs lg:hidden js-dts-toggle-tree" title="Mở danh sách bài học">
            <i class="fa-solid fa-bars"></i>
            <span>Bài học</span>
          </button>
          <span class="bht-dts-studio-name">
            <i class="fa-solid fa-diagram-project text-accent"></i>
            <span>Phòng Lab Trực Quan</span>
          </span>
        </div>

        <nav class="bht-dts-mode-bar bht-tab-group js-dts-mode-bar" aria-label="Chế độ phòng Lab">
          <button type="button" class="bht-dts-mode-btn bht-tab-btn js-dts-mode-btn" data-mode="learn">
            <i class="fa-solid fa-book-open"></i>
            <span>Học trực quan</span>
            <span class="bht-dts-mode-count">${getLessonModeSteps(lesson, 'learn').length}</span>
          </button>
          <button type="button" class="bht-dts-mode-btn bht-tab-btn js-dts-mode-btn" data-mode="practice">
            <i class="fa-solid fa-code"></i>
            <span>Thực hành</span>
            <span class="bht-dts-mode-count">${getLessonModeSteps(lesson, 'practice').length}</span>
          </button>
          <button type="button" class="bht-dts-mode-btn bht-tab-btn js-dts-mode-btn" data-mode="design_lab">
            <i class="fa-solid fa-sliders"></i>
            <span>Thử nghiệm</span>
            <span class="bht-dts-mode-count">${getLessonModeSteps(lesson, 'design_lab').length}</span>
          </button>
        </nav>

        <div class="bht-vlab-controls-cluster">
          <div class="bht-vlab-coin-pill js-vlab-coins-pill" title="Xu đạt được trong bài Lab">
            <i class="fa-solid fa-coins"></i>
            <span class="js-vlab-coins-text">${earnedCoins} / ${Number(lesson.total_coins) || 0} Xu</span>
          </div>

          ${
            pdfUrls
              ? `<button type="button" class="bht-btn bht-btn-secondary bht-btn-sm js-vlab-pdf-btn" title="Mở tài liệu PDF bài học">
                  <i class="fa-solid fa-file-pdf text-rose-500"></i>
                  <span class="hidden sm:inline">Tài liệu PDF</span>
                </button>`
              : ''
          }

          ${
            audioTourUrl
              ? `<button type="button" class="bht-btn bht-btn-secondary bht-btn-sm js-vlab-audio-btn" title="Nghe thuyết minh tự động chạy mô phỏng">
                  <i class="fa-solid fa-headphones text-accent"></i>
                  <span class="hidden sm:inline js-vlab-audio-btn-label">Nghe giới thiệu</span>
                </button>`
              : ''
          }

          <button type="button" class="bht-btn bht-btn-secondary bht-btn-sm js-vlab-presenter-btn" title="Bật/tắt chế độ Máy chiếu rõ nét">
            <i class="fa-solid fa-chalkboard"></i>
            <span class="hidden sm:inline js-vlab-presenter-label">Máy chiếu</span>
          </button>

          ${
            role === 'admin'
              ? `<div class="bht-vlab-admin-popover-wrap js-vlab-admin-popover-wrap">
                  <button
                    type="button"
                    class="bht-btn bht-btn-secondary bht-btn-sm js-vlab-admin-popover-btn"
                    title="Mở bảng điều khiển lớp học"
                    aria-expanded="false"
                  >
                    <i class="fa-solid fa-tower-broadcast text-accent"></i>
                    <span class="hidden md:inline">Điều khiển lớp</span>
                    <i class="fa-solid fa-chevron-down text-[10px] opacity-70"></i>
                  </button>
                  <div class="bht-vlab-admin-popover hidden js-vlab-admin-popover" role="dialog" aria-label="Điều khiển lớp học">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1.5">Chế độ đồng bộ lớp</div>
                    <div class="flex flex-col gap-1.5 mb-2.5" role="group" aria-label="Chế độ đồng bộ lớp học">
                      <button type="button" class="bht-tab-btn w-full justify-start js-vlab-sync-btn" data-sync-mode="follow">🔒 Dẫn lớp</button>
                      <button type="button" class="bht-tab-btn w-full justify-start js-vlab-sync-btn" data-sync-mode="local">✋ Tự vọc tại bước</button>
                      <button type="button" class="bht-tab-btn w-full justify-start js-vlab-sync-btn" data-sync-mode="free">🔓 Tự do</button>
                    </div>
                    <div class="flex flex-col gap-1.5 pt-2 border-t border-hairline">
                      <button type="button" class="bht-btn bht-btn-secondary bht-btn-sm w-full justify-center js-vlab-sim-student" title="Mô phỏng góc nhìn sinh viên">
                        <i class="fa-solid fa-user-graduate"></i>
                        <span class="js-vlab-sim-label">Thử góc nhìn SV</span>
                      </button>
                      <button type="button" class="bht-btn bht-btn-soft bht-btn-sm w-full justify-center js-vlab-broadcast-step" title="Phát tín hiệu đồng bộ ngay">
                        <i class="fa-solid fa-satellite-dish"></i>
                        <span>Đồng bộ ngay</span>
                      </button>
                    </div>
                  </div>
                </div>`
              : ''
          }

          ${
            role === 'member'
              ? `<button type="button" class="bht-btn bht-btn-ghost bht-btn-sm js-vlab-self-study-btn hidden" title="Thoát đồng bộ lớp để tự xem lại các bước">
                  <i class="fa-solid fa-unlock"></i>
                  <span>Tự học</span>
                </button>`
              : ''
          }
        </div>
      </header>

      <!-- 3. LƯỚI 3 CỘT DESIGNED-TO-SCALE STUDIO -->
      <div class="hidden px-4 py-2 border-b border-hairline bg-subtle flex flex-wrap items-center gap-3 bht-vlab-presenter-hide js-vlab-audio-bar">
        <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-vlab-audio-toggle">
          <i class="fa-solid fa-play text-[10px]"></i>
          <span>Phát</span>
        </button>
        <input type="range" min="0" max="100" value="0" class="flex-1 min-w-[140px] accent-emerald-600 cursor-pointer js-vlab-audio-seek" aria-label="Tiến độ thuyết minh" />
        <span class="text-xs font-mono text-ink-muted tabular-nums js-vlab-audio-time">00:00 / 00:00</span>
        <span class="text-xs text-ink-secondary truncate max-w-[240px] hidden md:inline js-vlab-audio-caption"></span>
        <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs js-vlab-audio-close" title="Đóng thanh thuyết minh">✕</button>
      </div>
      <div class="bht-dts-grid">
        <div class="bht-dts-sidebar-backdrop js-dts-sidebar-backdrop" aria-hidden="true"></div>
        <!-- CỘT TRÁI: COURSE TREE -->
        <aside class="bht-dts-sidebar bht-vlab-presenter-hide js-dts-sidebar">
          <div class="bht-dts-sidebar-head">
            <span class="font-bold text-ink text-sm js-dts-sidebar-title">Lộ trình Lab</span>
            <div class="bht-dts-sidebar-head-actions">
              <span class="text-xs text-ink-muted tabular-nums js-dts-sidebar-count">${treeLessonCount} bài</span>
              <button
                type="button"
                class="bht-dts-collapse-btn js-dts-collapse-sidebar"
                title="Thu gọn Lộ trình Lab"
                aria-label="Thu gọn Lộ trình Lab"
                aria-expanded="true"
              >
                <i class="fa-solid fa-angles-left text-xs"></i>
              </button>
              <button
                type="button"
                class="bht-dts-collapse-btn js-dts-close-sidebar-mobile"
                title="Đóng danh sách bài"
                aria-label="Đóng danh sách bài"
              >
                <i class="fa-solid fa-xmark text-xs"></i>
              </button>
            </div>
          </div>
          <div class="bht-dts-tree-list">
            ${courseTreeHtml}
          </div>
          <div class="bht-dts-sidebar-foot">
            <div class="flex items-center justify-between text-xs text-ink-secondary mb-1.5">
              <span>Tiến độ bài học</span>
              <span class="font-semibold tabular-nums js-vlab-progress-text">0/${lesson.steps.length} chặng</span>
            </div>
            <div class="bht-vlab-progress-rail">
              <div class="bht-vlab-progress-fill js-vlab-progress-fill" style="width: 20%;"></div>
            </div>
          </div>
        </aside>

        <!-- CỘT GIỮA: SÂN KHẤU TRỰC QUAN + TIMELINE BƯỚC -->
        <section class="bht-dts-center">
          <div class="bht-dts-lesson-header">
            <div class="min-w-0 flex-1">
              <h2 class="bht-heading-serif font-bold bht-vlab-lesson-title">${escapeHTML(lesson.title)}</h2>
              ${lesson.subtitle ? `<p class="text-sm text-ink-muted mt-0.5 bht-dts-lesson-subtitle">${escapeHTML(lesson.subtitle)}</p>` : ''}
            </div>
            <div class="bht-dts-meta-pills">
              ${lesson.duration_label ? `<span class="bht-dts-meta-pill"><i class="fa-regular fa-clock"></i> ${escapeHTML(lesson.duration_label)}</span>` : ''}
              ${lesson.level_label ? `<span class="bht-dts-meta-pill"><i class="fa-solid fa-signal"></i> ${escapeHTML(lesson.level_label)}</span>` : ''}
              <span class="bht-vlab-sync-pill js-vlab-sync-badge">🔓 Tự do</span>
            </div>
          </div>

          <div class="bht-vlab-lock-banner hidden js-vlab-lock-banner">
            <i class="fa-solid fa-lock"></i>
            <span class="js-vlab-lock-text"></span>
          </div>

          <!-- Sân khấu Block -->
          <div class="bht-dts-stage-card">
            <div class="bht-vlab-stage js-vlab-block-mount"></div>
          </div>

          <!-- Timeline "Trong bài học này" ngay dưới sân khấu -->
          <div class="bht-dts-timeline-card bht-vlab-presenter-hide js-dts-timeline-card">
            <div class="bht-dts-timeline-head">
              <span class="text-xs font-bold text-ink-secondary js-dts-timeline-title">Trong phần Learn</span>
              <div class="flex items-center gap-2">
                <span class="bht-vlab-step-counter js-vlab-step-counter">Bước 1 / ${getActiveModeSteps().length}</span>
                <button
                  type="button"
                  class="bht-dts-collapse-btn js-dts-collapse-timeline"
                  title="Thu gọn thanh bước"
                  aria-label="Thu gọn thanh bước"
                  aria-expanded="true"
                >
                  <i class="fa-solid fa-chevron-down text-xs"></i>
                </button>
              </div>
            </div>
            <div class="bht-dts-timeline-track js-vlab-stepper" role="tablist"></div>
          </div>
        </section>

        <!-- CỘT PHẢI: STEP INSPECTOR & MỤC TIÊU -->
        <aside class="bht-dts-inspector js-dts-inspector">
          <div class="bht-dts-inspector-card">
            <div class="bht-dts-inspector-anim-wrap js-vlab-inspector-anim">
              <div class="bht-vlab-primm-row mb-1.5">
                <span class="bht-vlab-primm-badge js-vlab-primm-badge"></span>
                <div class="flex items-center gap-1.5">
                  <span class="bht-dts-step-badge hidden js-vlab-step-badge"></span>
                  <span class="bht-badge bht-badge-ok hidden js-vlab-step-done-badge">
                    <i class="fa-solid fa-check"></i> Đã xong
                  </span>
                </div>
              </div>

              <h3 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink bht-vlab-step-title js-vlab-step-title"></h3>
              <p class="bht-vlab-prompt js-vlab-step-prompt mt-1.5"></p>

              <div class="bht-dts-key-idea js-dts-key-idea hidden">
                <div class="bht-dts-callout-head"><i class="fa-solid fa-sparkles"></i> Ý chính cốt lõi</div>
                <p class="text-sm text-ink js-dts-key-idea-text"></p>
              </div>

              <div class="bht-dts-what-changed js-dts-what-changed hidden">
                <div class="bht-dts-callout-head"><i class="fa-solid fa-arrow-trend-up"></i> Thay đổi ở bước này</div>
                <p class="text-sm text-ink js-dts-what-changed-text"></p>
              </div>
            </div>

            <div class="bht-vlab-footer-nav mt-4">
              <button type="button" class="bht-btn bht-btn-secondary bht-btn-md js-vlab-prev-btn">
                <i class="fa-solid fa-arrow-left text-xs"></i>
                <span class="hidden sm:inline">Quay lại</span>
              </button>
              <button type="button" class="bht-btn bht-btn-secondary bht-btn-md sm:hidden js-dts-mobile-inspector-toggle" aria-expanded="false">
                <i class="fa-solid fa-circle-info text-xs"></i>
                <span>Giải thích</span>
              </button>
              <button type="button" class="bht-btn bht-btn-primary bht-btn-md flex-1 js-vlab-next-btn">
                <span>Tiếp theo</span>
                <i class="fa-solid fa-arrow-right text-xs"></i>
              </button>
            </div>
            <div class="bht-dts-kbd-hints">
              <span>← → chuyển bước</span>
              <span>· R phát lại</span>
              <span>· Space tạm dừng</span>
            </div>
          </div>

          ${
            outcomesHtml
              ? `
            <div class="bht-dts-outcomes-card bht-vlab-presenter-hide">
              <div class="text-xs font-bold text-ink-secondary mb-2">Bạn sẽ học được</div>
              <ul class="bht-dts-outcomes-list">
                ${outcomesHtml}
              </ul>
            </div>
          `
              : ''
          }
        </aside>
      </div>
    </div>
  `;

  const stepperEl = rootEl.querySelector('.js-vlab-stepper');
  const progressFillEl = rootEl.querySelector('.js-vlab-progress-fill');
  const syncBadgeEl = rootEl.querySelector('.js-vlab-sync-badge');
  const progressTextEl = rootEl.querySelector('.js-vlab-progress-text');
  const coinsTextEl = rootEl.querySelector('.js-vlab-coins-text');
  const primmBadgeEl = rootEl.querySelector('.js-vlab-primm-badge');
  const inspectorAnimEl = rootEl.querySelector('.js-vlab-inspector-anim');
  const stepBadgeEl = rootEl.querySelector('.js-vlab-step-badge');
  const stepDoneBadgeEl = rootEl.querySelector('.js-vlab-step-done-badge');
  const stepTitleEl = rootEl.querySelector('.js-vlab-step-title');
  const stepPromptEl = rootEl.querySelector('.js-vlab-step-prompt');
  const keyIdeaBox = rootEl.querySelector('.js-dts-key-idea');
  const keyIdeaText = rootEl.querySelector('.js-dts-key-idea-text');
  const whatChangedBox = rootEl.querySelector('.js-dts-what-changed');
  const whatChangedText = rootEl.querySelector('.js-dts-what-changed-text');
  const timelineTitleEl = rootEl.querySelector('.js-dts-timeline-title');
  const lockBannerEl = rootEl.querySelector('.js-vlab-lock-banner');
  const lockTextEl = rootEl.querySelector('.js-vlab-lock-text');
  const mountEl = rootEl.querySelector('.js-vlab-block-mount');
  const prevBtn = rootEl.querySelector('.js-vlab-prev-btn');
  const nextBtn = rootEl.querySelector('.js-vlab-next-btn');
  const counterEl = rootEl.querySelector('.js-vlab-step-counter');
  const presenterBtn = rootEl.querySelector('.js-vlab-presenter-btn');
  const presenterLabelEl = rootEl.querySelector('.js-vlab-presenter-label');
  const pdfBtn = rootEl.querySelector('.js-vlab-pdf-btn');
  const audioBtn = rootEl.querySelector('.js-vlab-audio-btn');
  const audioBarEl = rootEl.querySelector('.js-vlab-audio-bar');
  const audioToggleBtn = rootEl.querySelector('.js-vlab-audio-toggle');
  const audioSeekEl = rootEl.querySelector('.js-vlab-audio-seek');
  const audioTimeEl = rootEl.querySelector('.js-vlab-audio-time');
  const audioCaptionEl = rootEl.querySelector('.js-vlab-audio-caption');
  const audioCloseBtn = rootEl.querySelector('.js-vlab-audio-close');
  const exitPresenterBtn = rootEl.querySelector('.js-vlab-exit-presenter');
  const selfStudyBtn = rootEl.querySelector('.js-vlab-self-study-btn');
  const adminPopoverWrapEl = rootEl.querySelector('.js-vlab-admin-popover-wrap');
  const adminPopoverBtn = rootEl.querySelector('.js-vlab-admin-popover-btn');
  const adminPopoverEl = rootEl.querySelector('.js-vlab-admin-popover');
  const simStudentBtn = rootEl.querySelector('.js-vlab-sim-student');
  const simLabelEl = rootEl.querySelector('.js-vlab-sim-label');
  const broadcastStepBtn = rootEl.querySelector('.js-vlab-broadcast-step');
  const syncBtns = Array.from(rootEl.querySelectorAll('.js-vlab-sync-btn'));
  const modeBarEl = rootEl.querySelector('.js-dts-mode-bar');
  const modeBtns = Array.from(rootEl.querySelectorAll('.js-dts-mode-btn'));
  const gridEl = rootEl.querySelector('.bht-dts-grid');
  const toggleTreeBtn = rootEl.querySelector('.js-dts-toggle-tree');
  const backBtn = rootEl.querySelector('.js-vlab-back-btn');
  const sidebarEl = rootEl.querySelector('.js-dts-sidebar');
  const sidebarBackdropEl = rootEl.querySelector('.js-dts-sidebar-backdrop');
  const closeSidebarMobileBtn = rootEl.querySelector('.js-dts-close-sidebar-mobile');
  const collapseSidebarBtn = rootEl.querySelector('.js-dts-collapse-sidebar');
  const timelineCardEl = rootEl.querySelector('.js-dts-timeline-card');
  const inspectorEl = rootEl.querySelector('.js-dts-inspector');
  const mobileInspectorToggleBtn = rootEl.querySelector('.js-dts-mobile-inspector-toggle');
  const collapseTimelineBtn = rootEl.querySelector('.js-dts-collapse-timeline');
  const outcomeEls = Array.from(rootEl.querySelectorAll('.js-dts-outcome'));
  let isSidebarCollapsed = false;
  let isTimelineCollapsed = false;

  const MODE_TITLES = {
    learn: 'Trong phần Học trực quan',
    practice: 'Trong phần Thực hành',
    design_lab: 'Trong phần Thử nghiệm'
  };

  const updateHeaderChrome = () => {
    const modeSteps = getActiveModeSteps();
    const step = modeSteps[currentStepIndex] || modeSteps[0];
    const primm = PRIMM_META[step.primm_stage] || PRIMM_META.investigate;
    const stepperUnlocked = isStepperUnlockedNow();
    const blockInteractive = isBlockInteractiveNow();
    const effectiveMode = classroomActive || computeEffectiveRole() === 'admin' ? syncMode : 'free';
    const syncMeta = SYNC_MODE_META[effectiveMode] || SYNC_MODE_META.free;

    if (progressTextEl) {
      progressTextEl.textContent = `${completedStepIds.size}/${lesson.steps.length} chặng`;
    }
    if (progressFillEl) {
      const pct = Math.round((completedStepIds.size / Math.max(1, lesson.steps.length)) * 100);
      progressFillEl.style.width = `${Math.max(8, pct)}%`;
    }
    if (coinsTextEl) {
      coinsTextEl.textContent = coinsUnlocked
        ? `${earnedCoins} / ${Number(lesson.total_coins) || 0} Xu`
        : `${earnedCoins} / ${Number(lesson.total_coins) || 0} Xu · Chưa mở`;
    }
    if (primmBadgeEl) {
      primmBadgeEl.className = `bht-vlab-primm-badge ${primm.cls} js-vlab-primm-badge`;
      primmBadgeEl.innerHTML = `<i class="fa-solid ${primm.icon}"></i><span>${escapeHTML(primm.label)}</span>`;
    }
    if (stepBadgeEl) {
      if (step.badge) {
        const tone = String(step.badge_tone || 'concept');
        stepBadgeEl.className = `bht-dts-step-badge is-${tone} js-vlab-step-badge`;
        stepBadgeEl.textContent = step.badge;
      } else {
        stepBadgeEl.className = 'bht-dts-step-badge hidden js-vlab-step-badge';
      }
    }
    if (stepDoneBadgeEl) {
      stepDoneBadgeEl.classList.toggle('hidden', !completedStepIds.has(step.id));
    }
    if (stepTitleEl) stepTitleEl.textContent = step.title || '';
    if (stepPromptEl) stepPromptEl.textContent = step.prompt || '';

    if (keyIdeaBox && keyIdeaText) {
      if (step.key_idea) {
        keyIdeaText.textContent = step.key_idea;
        keyIdeaBox.classList.remove('hidden');
      } else {
        keyIdeaBox.classList.add('hidden');
      }
    }

    if (whatChangedBox && whatChangedText) {
      if (step.what_changed) {
        whatChangedText.textContent = step.what_changed;
        whatChangedBox.classList.remove('hidden');
      } else {
        whatChangedBox.classList.add('hidden');
      }
    }

    if (timelineTitleEl) {
      timelineTitleEl.textContent = MODE_TITLES[activeMode] || 'Trong bài học này';
    }

    if (syncBadgeEl) {
      syncBadgeEl.className = `bht-vlab-sync-pill ${syncMeta.cls} js-vlab-sync-badge`;
      syncBadgeEl.textContent = syncMeta.label;
    }

    if (lockBannerEl && lockTextEl) {
      if (computeEffectiveRole() === 'member' && classroomActive && syncMode !== 'free') {
        lockTextEl.textContent = syncMeta.hint;
        lockBannerEl.classList.remove('hidden');
      } else {
        lockBannerEl.classList.add('hidden');
      }
    }

    if (selfStudyBtn) {
      selfStudyBtn.classList.toggle('hidden', !classroomActive);
    }

    modeBtns.forEach((btn) => {
      const isAct = btn.getAttribute('data-mode') === activeMode;
      btn.classList.toggle('is-active', isAct);
      btn.classList.toggle('active', isAct);
    });
    if (modeBarEl) {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => syncTabGroupIndicator(modeBarEl, { scrollActive: true }));
      } else {
        syncTabGroupIndicator(modeBarEl, { scrollActive: true });
      }
    }

    if (stepperEl) {
      const totalSteps = modeSteps.length;
      const modeKey = `${lesson.lesson_id}:${activeMode}:${totalSteps}`;
      if (stepperEl.getAttribute('data-mode-key') !== modeKey) {
        stepperEl.setAttribute('data-mode-key', modeKey);
        const railSidePct = totalSteps > 1 ? (50 / totalSteps).toFixed(3) : '0';
        const railHtml = totalSteps > 1
          ? `<div class="bht-dts-timeline-rail" style="left: ${railSidePct}%; right: ${railSidePct}%;">
               <div class="bht-dts-timeline-rail-fill js-timeline-fill" style="width: 0%;"></div>
             </div>`
          : '';
        const pillsHtml = modeSteps
          .map((s, idx) => `
            <button
              type="button"
              class="bht-dts-timeline-node js-vlab-step-pill"
              data-step-idx="${idx}"
            >
              <span class="bht-dts-node-dot">${idx + 1}</span>
              <span class="bht-dts-node-label">${escapeHTML(s.short_label || `Bước ${idx + 1}`)}</span>
            </button>
          `)
          .join('');
        stepperEl.innerHTML = `${railHtml}${pillsHtml}`;
      }

      const fillEl = stepperEl.querySelector('.js-timeline-fill');
      if (fillEl && totalSteps > 1) {
        const fillPct = Math.max(0, Math.min(100, (currentStepIndex / (totalSteps - 1)) * 100));
        fillEl.style.width = `${fillPct.toFixed(2)}%`;
      }

      const pills = Array.from(stepperEl.querySelectorAll('.js-vlab-step-pill'));
      pills.forEach((btn, idx) => {
        const s = modeSteps[idx];
        if (!s) return;
        const isActive = idx === currentStepIndex;
        const isDone = activeMode === 'learn' ? idx < currentStepIndex : completedStepIds.has(s.id);
        btn.classList.toggle('is-active', isActive);
        btn.classList.toggle('is-done', isDone);
        btn.disabled = !stepperUnlocked && !isActive;
        const dotEl = btn.querySelector('.bht-dts-node-dot');
        if (dotEl) dotEl.textContent = isDone && !isActive ? '✓' : String(idx + 1);
      });
    }

    const learnDoneCount = activeMode === 'learn' ? currentStepIndex + 1 : getLessonModeSteps(lesson, 'learn').length;
    const pracSteps = getLessonModeSteps(lesson, 'practice');
    const pracSolvedCount = pracSteps.filter((s) => completedStepIds.has(s.id)).length;
    outcomeEls.forEach((el, idx) => {
      let done = false;
      if (idx === 0) {
        done = learnDoneCount >= 2;
      } else if (idx === 1) {
        done = learnDoneCount >= 4;
      } else if (idx === 2) {
        done = pracSolvedCount >= 1 || (activeMode === 'practice' && currentStepIndex >= 1) || activeMode === 'design_lab';
      } else {
        done = pracSolvedCount >= Math.max(1, pracSteps.length) || activeMode === 'design_lab';
      }
      el.classList.toggle('is-done', done);
    });

    const isLastInMode = currentStepIndex >= modeSteps.length - 1;
    const hasPracticeNext = activeMode === 'learn' && getLessonModeSteps(lesson, 'practice').length > 0;
    const hasDesignNext = activeMode === 'practice' && getLessonModeSteps(lesson, 'design_lab').length > 0;
    const canCrossModeNext = isLastInMode && (hasPracticeNext || hasDesignNext);

    if (counterEl) counterEl.textContent = `Bước ${currentStepIndex + 1} / ${modeSteps.length}`;
    if (prevBtn) prevBtn.disabled = !stepperUnlocked || currentStepIndex <= 0;
    if (nextBtn) {
      nextBtn.disabled = !stepperUnlocked || (isLastInMode && !canCrossModeNext);
      const nextSpan = nextBtn.querySelector('span');
      if (nextSpan) {
        const nextStep = modeSteps[currentStepIndex + 1];
        if (nextStep) {
          nextSpan.textContent = `Tiếp: ${nextStep.short_label || `Bước ${currentStepIndex + 2}`}`;
        } else if (hasPracticeNext) {
          nextSpan.textContent = 'Sang Thực hành';
        } else if (hasDesignNext) {
          nextSpan.textContent = 'Sang Thử nghiệm';
        } else {
          nextSpan.textContent = 'Hoàn thành';
        }
      }
    }

    syncBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-sync-mode') === syncMode);
    });

    if (simLabelEl) {
      simLabelEl.textContent = simulatedStudentView ? 'Đang thử SV (Thoát)' : 'Thử góc nhìn SV';
    }

    if (activeBlock && typeof activeBlock.setInteractive === 'function') {
      activeBlock.setInteractive(blockInteractive);
    }

    if (audioBtn) {
      const audioLocked = computeEffectiveRole() === 'member' && classroomActive && syncMode === 'follow';
      audioBtn.disabled = audioLocked;
      if (audioLocked && audioEl && !audioEl.paused) {
        audioEl.pause();
      }
    }
  };

  const handleStepComplete = (step, result) => {
    if (!result || !result.passed) return;
    const alreadyDone = completedStepIds.has(step.id);
    const reward = Number(result.earnedCoins ?? step.coins ?? 0) || 0;

    completedStepIds.add(step.id);
    let newlyAwarded = 0;
    if (!alreadyDone && reward > 0) {
      if (coinsUnlocked) {
        newlyAwarded = reward;
        earnedCoins += reward;
        showToast(`Hoàn thành bước! Bạn nhận +${reward} Xu CLB.`, 'success');
      } else {
        showToast('Đã lưu tiến độ! Xu thưởng sẽ mở khi buổi học bắt đầu hoặc Admin mở lớp.', 'info');
      }
    } else if (!alreadyDone) {
      showToast('Đã hoàn thành bước thực hành!', 'success');
    }

    persistProgress();
    updateHeaderChrome();

    if (typeof options.onSyncProgress === 'function') {
      options.onSyncProgress({
        lesson_id: lesson.lesson_id,
        step_id: step.id,
        passed: true,
        newly_awarded_coins: newlyAwarded,
        total_earned_coins: earnedCoins,
        completed_step_ids: Array.from(completedStepIds)
      });
    }
  };

  let lastStepDirection = 'next';
  let cascadeTimer = null;
  let blockEmitTimer = null;
  const cancelCascade = () => {
    if (cascadeTimer) {
      clearTimeout(cascadeTimer);
      cascadeTimer = null;
    }
  };
  const animateElementTurn = (el) => {
    if (!el) return;
    el.classList.remove('is-animating-next', 'is-animating-prev');
    void el.offsetWidth;
    el.classList.add(lastStepDirection === 'prev' ? 'is-animating-prev' : 'is-animating-next');
  };
  const animateInspectorText = () => animateElementTurn(inspectorAnimEl);
  const animateStageMount = () => animateElementTurn(mountEl);

  const renderCurrentStep = () => {
    if (isDestroyed) return;
    const modeSteps = getActiveModeSteps();
    const step = modeSteps[currentStepIndex];
    if (!step) return;

    // Giữ nguyên sân khấu SVG khi chuyển bước trong scene_canvas (tiến hóa dần, không dựng lại DOM)
    if (
      activeBlockType === 'scene_canvas' &&
      step.type === 'scene_canvas' &&
      activeBlock &&
      typeof activeBlock.applyStep === 'function'
    ) {
      updateHeaderChrome();
      animateInspectorText();
      activeBlock.applyStep(step);
      return;
    }

    if (activeBlock) {
      try { activeBlock.destroy(); } catch (_) {}
      activeBlock = null;
      activeBlockType = null;
    }

    updateHeaderChrome();
    animateInspectorText();
    animateStageMount();

    activeBlockType = step.type;
    const blockConfig =
      step.type === 'scene_canvas' && !(step.config && step.config.scene) && lesson.modes && lesson.modes.learn && lesson.modes.learn.scene
        ? { ...(step.config || {}), scene: lesson.modes.learn.scene }
        : (step.config || {});
    activeBlock = mountBlock(step.type, mountEl, blockConfig, {
      step,
      stepIndex: currentStepIndex,
      role: computeEffectiveRole(),
      isInteractive: isBlockInteractiveNow(),
      lessonDeliverable: lesson.deliverable || null,
      getArtifact: (key) => (key && drafts.__artifacts && drafts.__artifacts[key] ? drafts.__artifacts[key] : null),
      saveArtifact: (key, value) => {
        if (!key) return;
        drafts.__artifacts = drafts.__artifacts || {};
        drafts.__artifacts[key] = value;
        persistProgress();
      },
      initialDraft: drafts[step.id] || null,
      onSaveDraft: (draftObj) => {
        drafts[step.id] = draftObj;
        persistProgress();
      },
      onEmitState: (blockState) => {
        if (computeEffectiveRole() !== 'admin') return;
        const isImmediate = blockState && typeof blockState.detailOpen === 'boolean';
        if (blockEmitTimer) {
          clearTimeout(blockEmitTimer);
          blockEmitTimer = null;
        }
        if (isImmediate) {
          emitRemotePayload({ type: 'block_state', blockState });
          return;
        }
        blockEmitTimer = setTimeout(() => {
          blockEmitTimer = null;
          if (!isDestroyed && computeEffectiveRole() === 'admin') {
            emitRemotePayload({ type: 'block_state', blockState });
          }
        }, 120);
      },
      onComplete: (res) => handleStepComplete(res?.step || step, res)
    });
  };

  function switchMode(nextMode, modeOptions = {}) {
    cancelCascade();
    const cleanMode = nextMode === 'practice' || nextMode === 'design_lab' ? nextMode : 'learn';
    const stepsForMode = getLessonModeSteps(lesson, cleanMode);
    if (stepsForMode.length === 0) return;
    if (!modeOptions.fromRemote && !isStepperUnlockedNow()) {
      showToast('Đang khóa bước theo giảng viên.', 'info');
      return;
    }

    const modeOrder = { learn: 0, practice: 1, design_lab: 2 };
    lastStepDirection = (modeOrder[cleanMode] ?? 0) < (modeOrder[activeMode] ?? 0) ? 'prev' : 'next';
    modeStepIndices[activeMode] = currentStepIndex;
    activeMode = cleanMode;
    const targetIdx = Number.isInteger(modeOptions.stepIndex)
      ? Math.max(0, Math.min(stepsForMode.length - 1, modeOptions.stepIndex))
      : Math.max(0, Math.min(stepsForMode.length - 1, modeStepIndices[cleanMode] || 0));
    currentStepIndex = targetIdx;

    if (!modeOptions.fromRemote && computeEffectiveRole() === 'admin' && !manualSyncOverride) {
      syncMode = stepsForMode[targetIdx]?.default_sync_mode || syncMode;
    }
    persistProgress();
    renderCurrentStep();
    animateFilterSwap(stageEl);

    if (!modeOptions.fromRemote && !modeOptions.silent && computeEffectiveRole() === 'admin') {
      emitRemotePayload({ type: 'mode_change' });
    }
  }

  function goToStep(index, navOptions = {}) {
    if (navOptions.mode && navOptions.mode !== activeMode) {
      switchMode(navOptions.mode, { ...navOptions, stepIndex: index });
      return;
    }
    const modeSteps = getActiveModeSteps();
    const nextIdx = Number(index);
    if (!Number.isInteger(nextIdx) || nextIdx < 0 || nextIdx >= modeSteps.length) return;
    if (!navOptions.fromRemote && !isStepperUnlockedNow()) return;

    cancelCascade();
    lastStepDirection = nextIdx < currentStepIndex ? 'prev' : 'next';

    const shouldCascade =
      !navOptions.instant &&
      activeBlockType === 'scene_canvas' &&
      modeSteps[nextIdx]?.type === 'scene_canvas' &&
      Math.abs(nextIdx - currentStepIndex) > 1;

    if (shouldCascade) {
      const startIdx = currentStepIndex;
      const delta = nextIdx > startIdx ? 1 : -1;
      currentStepIndex = nextIdx;
      if (!navOptions.fromRemote && computeEffectiveRole() === 'admin' && !manualSyncOverride) {
        syncMode = modeSteps[nextIdx]?.default_sync_mode || syncMode;
      }
      persistProgress();
      // Cột phải nhảy thẳng tới bước đích ngay lập tức, không chớp qua các bước giữa
      updateHeaderChrome();
      animateInspectorText();

      let sceneIdx = startIdx;
      const stepScene = () => {
        if (isDestroyed || !activeBlock || typeof activeBlock.applyStep !== 'function') return;
        sceneIdx += delta;
        const isTarget = sceneIdx === nextIdx;
        activeBlock.applyStep(modeSteps[sceneIdx], { fast: true, skipPackets: !isTarget });
        if (!isTarget) {
          cascadeTimer = setTimeout(stepScene, 420);
        } else {
          cascadeTimer = null;
          if (!navOptions.fromRemote && !navOptions.silent && computeEffectiveRole() === 'admin') {
            emitRemotePayload({ type: 'step_change' });
          }
        }
      };
      stepScene();
      return;
    }

    currentStepIndex = nextIdx;
    if (!navOptions.fromRemote && computeEffectiveRole() === 'admin' && !manualSyncOverride) {
      syncMode = modeSteps[nextIdx]?.default_sync_mode || syncMode;
    }
    persistProgress();
    renderCurrentStep();
    animateFilterSwap(stageEl);

    if (!navOptions.fromRemote && !navOptions.silent && computeEffectiveRole() === 'admin') {
      emitRemotePayload({ type: 'step_change' });
    }
  }

  function applyRemoteState(payload) {
    if (!payload || typeof payload !== 'object' || isDestroyed) return;
    if (payload.lessonId && payload.lessonId !== lesson.lesson_id) return;

    if (typeof payload.classroomActive === 'boolean') {
      classroomActive = payload.classroomActive;
    }
    if (payload.syncMode && SYNC_MODE_META[payload.syncMode]) {
      syncMode = payload.syncMode;
    }

    const isForceSync = payload.type === 'manual_sync';
    if (syncMode === 'free' && !isForceSync) {
      updateHeaderChrome();
      return;
    }

    const targetMode = payload.mode && (payload.mode === 'learn' || payload.mode === 'practice' || payload.mode === 'design_lab')
      ? payload.mode
      : activeMode;

    if (targetMode !== activeMode) {
      switchMode(targetMode, { fromRemote: true, silent: true, stepIndex: Number.isInteger(payload.stepIndex) ? payload.stepIndex : 0 });
    } else if (Number.isInteger(payload.stepIndex) && payload.stepIndex !== currentStepIndex) {
      goToStep(payload.stepIndex, { fromRemote: true, silent: true });
    } else {
      updateHeaderChrome();
    }

    if (payload.blockState && activeBlock && typeof activeBlock.applyRemoteState === 'function') {
      activeBlock.applyRemoteState(payload.blockState);
    }
  }

  function setSyncMode(mode) {
    if (!SYNC_MODE_META[mode]) return;
    manualSyncOverride = true;
    syncMode = mode;
    updateHeaderChrome();
    if (computeEffectiveRole() === 'admin') {
      emitRemotePayload({ type: 'sync_mode_change' });
    }
  }

  function setPresenterMode(enabled) {
    presenterMode = Boolean(enabled);
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('presenter-mode', presenterMode);
    }
    if (presenterLabelEl) {
      presenterLabelEl.textContent = presenterMode ? 'Tắt Máy chiếu' : 'Máy chiếu';
    }
  }

  const onStepperClick = (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('.js-vlab-step-pill') : null;
    if (!btn) return;
    const idx = Number(btn.getAttribute('data-step-idx'));
    goToStep(idx);
  };
  const onModeBtnClick = (ev) => {
    const mode = ev.currentTarget.getAttribute('data-mode');
    switchMode(mode);
  };
  const setCourseTreeOpenMobile = (open) => {
    isCourseTreeOpenMobile = Boolean(open);
    if (sidebarEl) sidebarEl.classList.toggle('is-open-mobile', isCourseTreeOpenMobile);
    if (sidebarBackdropEl) sidebarBackdropEl.classList.toggle('is-open', isCourseTreeOpenMobile);
  };
  const onToggleTreeClick = () => setCourseTreeOpenMobile(!isCourseTreeOpenMobile);
  const onCloseTreeMobileClick = () => setCourseTreeOpenMobile(false);
  const onMobileInspectorToggle = () => {
    if (!inspectorEl || !mobileInspectorToggleBtn) return;
    const expanded = inspectorEl.classList.toggle('is-mobile-expanded');
    mobileInspectorToggleBtn.setAttribute('aria-expanded', String(expanded));
    const spanEl = mobileInspectorToggleBtn.querySelector('span');
    if (spanEl) spanEl.textContent = expanded ? 'Ẩn' : 'Giải thích';
  };
  const onTreeFolderClick = (ev) => {
    const lessonBtn = ev.target && ev.target.closest ? ev.target.closest('.bht-dts-tree-lesson') : null;
    if (lessonBtn) {
      setCourseTreeOpenMobile(false);
      return;
    }
    const folderBtn = ev.target && ev.target.closest ? ev.target.closest('.js-dts-tree-folder') : null;
    if (!folderBtn) return;
    const group = folderBtn.closest('.bht-dts-tree-group');
    if (!group) return;
    const collapsed = group.classList.toggle('is-collapsed');
    folderBtn.setAttribute('aria-expanded', String(!collapsed));
  };
  const onCollapseSidebarClick = () => {
    isSidebarCollapsed = !isSidebarCollapsed;
    if (gridEl) gridEl.classList.toggle('is-sidebar-collapsed', isSidebarCollapsed);
    if (sidebarEl) sidebarEl.classList.toggle('is-collapsed', isSidebarCollapsed);
    if (collapseSidebarBtn) {
      collapseSidebarBtn.setAttribute('aria-expanded', String(!isSidebarCollapsed));
      collapseSidebarBtn.setAttribute('title', isSidebarCollapsed ? 'Mở rộng Lộ trình Lab' : 'Thu gọn Lộ trình Lab');
      collapseSidebarBtn.setAttribute('aria-label', isSidebarCollapsed ? 'Mở rộng Lộ trình Lab' : 'Thu gọn Lộ trình Lab');
    }
  };
  const onCollapseTimelineClick = () => {
    isTimelineCollapsed = !isTimelineCollapsed;
    if (timelineCardEl) timelineCardEl.classList.toggle('is-collapsed', isTimelineCollapsed);
    if (collapseTimelineBtn) {
      collapseTimelineBtn.setAttribute('aria-expanded', String(!isTimelineCollapsed));
      collapseTimelineBtn.setAttribute('title', isTimelineCollapsed ? 'Mở rộng thanh bước' : 'Thu gọn thanh bước');
      collapseTimelineBtn.setAttribute('aria-label', isTimelineCollapsed ? 'Mở rộng thanh bước' : 'Thu gọn thanh bước');
    }
  };
  const onBackClick = () => {
    if (typeof options.onBack === 'function') options.onBack();
  };
  const onPrevClick = () => goToStep(currentStepIndex - 1);
  const onNextClick = () => {
    const modeSteps = getActiveModeSteps();
    if (currentStepIndex < modeSteps.length - 1) {
      goToStep(currentStepIndex + 1);
      return;
    }
    if (activeMode === 'learn' && getLessonModeSteps(lesson, 'practice').length > 0) {
      switchMode('practice', { stepIndex: 0 });
    } else if (activeMode === 'practice' && getLessonModeSteps(lesson, 'design_lab').length > 0) {
      switchMode('design_lab', { stepIndex: 0 });
    }
  };
  const onKeyDown = (ev) => {
    if (isDestroyed) return;
    if (ev.key === 'Escape' && pdfModalEl && !pdfModalEl.classList.contains('hidden')) {
      closePdfModal();
      return;
    }
    if (ev.key === 'Escape' && isCourseTreeOpenMobile) {
      setCourseTreeOpenMobile(false);
      return;
    }
    const tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable)) {
      return;
    }
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      onNextClick();
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      onPrevClick();
    } else if ((ev.key === 'r' || ev.key === 'R') && activeBlock && typeof activeBlock.replay === 'function') {
      ev.preventDefault();
      activeBlock.replay();
    } else if (ev.key === ' ' && activeBlock && typeof activeBlock.togglePause === 'function') {
      ev.preventDefault();
      activeBlock.togglePause();
    }
  };
  const onPresenterClick = () => setPresenterMode(!presenterMode);
  const onExitPresenterClick = () => setPresenterMode(false);
  const onSelfStudyClick = () => {
    classroomActive = false;
    syncMode = 'free';
    updateHeaderChrome();
    showToast('Đã chuyển về chế độ Tự học cá nhân.', 'info');
  };
  const onSimStudentClick = () => {
    simulatedStudentView = !simulatedStudentView;
    classroomActive = simulatedStudentView;
    updateHeaderChrome();
  };
  const onBroadcastStepClick = () => {
    emitRemotePayload({ type: 'manual_sync' });
    showToast(`Đã phát đồng bộ Bước ${currentStepIndex + 1} (${SYNC_MODE_META[syncMode].label})!`, 'success');
  };
  const onSyncModeBtnClick = (ev) => {
    const mode = ev.currentTarget.getAttribute('data-sync-mode');
    setSyncMode(mode);
  };
  const closeAdminPopover = () => {
    if (adminPopoverEl) adminPopoverEl.classList.add('hidden');
    if (adminPopoverBtn) adminPopoverBtn.setAttribute('aria-expanded', 'false');
  };
  const onAdminPopoverToggleClick = (ev) => {
    ev.stopPropagation();
    if (!adminPopoverEl) return;
    const isHidden = adminPopoverEl.classList.toggle('hidden');
    if (adminPopoverBtn) adminPopoverBtn.setAttribute('aria-expanded', String(!isHidden));
  };
  const onDocClickAdminPopover = (ev) => {
    if (!adminPopoverEl || adminPopoverEl.classList.contains('hidden')) return;
    if (adminPopoverWrapEl && !adminPopoverWrapEl.contains(ev.target)) {
      closeAdminPopover();
    }
  };

  let pdfModalEl = null;
  const closePdfModal = () => {
    if (pdfModalEl) {
      pdfModalEl.classList.add('hidden');
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('bht-vlab-pdf-open');
    }
  };
  const onPdfBtnClick = () => {
    if (!pdfUrls || typeof document === 'undefined') return;
    const cached = cachedPdfModals.get(pdfUrls.previewUrl);
    if (cached && document.body.contains(cached)) {
      pdfModalEl = cached;
      const titleEl = pdfModalEl.querySelector('.js-vlab-pdf-title');
      if (titleEl) titleEl.textContent = `Tài liệu PDF — ${lesson.title || ''}`;
      pdfModalEl.classList.remove('hidden');
      document.body.classList.add('bht-vlab-pdf-open');
      return;
    }
    pdfModalEl = document.createElement('div');
    pdfModalEl.className = 'bht-vlab-pdf-backdrop';
    pdfModalEl.innerHTML = `
      <div class="bht-vlab-pdf-panel" role="dialog" aria-modal="true" aria-label="Tài liệu PDF bài học">
        <div class="bht-scene-detail-head shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid fa-file-pdf text-rose-500"></i>
            <span class="font-bold text-sm text-ink truncate js-vlab-pdf-title">Tài liệu PDF — ${escapeHTML(lesson.title || '')}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <a href="${escapeHTML(pdfUrls.openUrl)}" target="_blank" rel="noopener noreferrer" class="bht-btn bht-btn-secondary bht-btn-xs">
              <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
              <span>Mở tab mới</span>
            </a>
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs js-vlab-pdf-close" aria-label="Đóng tài liệu">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <iframe src="${escapeHTML(pdfUrls.previewUrl)}" class="w-full flex-1 border-0 bg-white" title="Tài liệu PDF bài học"></iframe>
      </div>
    `;
    pdfModalEl.addEventListener('click', (ev) => {
      if (ev.target === pdfModalEl || (ev.target && ev.target.closest && ev.target.closest('.js-vlab-pdf-close'))) {
        closePdfModal();
      }
    });
    cachedPdfModals.set(pdfUrls.previewUrl, pdfModalEl);
    document.body.appendChild(pdfModalEl);
    document.body.classList.add('bht-vlab-pdf-open');
  };

  let audioEl = null;
  let lastTriggeredCueIdx = -1;
  const updateAudioUi = () => {
    if (!audioBarEl) return;
    const dur = audioEl && Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
    const cur = audioEl ? audioEl.currentTime || 0 : 0;
    if (audioTimeEl) {
      audioTimeEl.textContent = `${formatAudioTime(cur)} / ${formatAudioTime(dur)}`;
    }
    if (audioSeekEl && dur > 0) {
      audioSeekEl.value = String(Math.min(100, Math.round((cur / dur) * 100)));
    }
    if (audioToggleBtn) {
      const playing = Boolean(audioEl && !audioEl.paused && !audioEl.ended);
      audioToggleBtn.innerHTML = playing
        ? '<i class="fa-solid fa-pause text-[10px]"></i><span>Tạm dừng</span>'
        : '<i class="fa-solid fa-play text-[10px]"></i><span>Phát</span>';
    }
  };
  const applyAudioCue = (cue) => {
    if (!cue || isDestroyed) return;
    const targetMode = cue.mode && (cue.mode === 'learn' || cue.mode === 'practice' || cue.mode === 'design_lab')
      ? cue.mode
      : activeMode;
    const targetIdx = Number.isInteger(cue.step_index) ? cue.step_index : currentStepIndex;
    if (targetMode !== activeMode) {
      switchMode(targetMode, { stepIndex: targetIdx });
    } else if (targetIdx !== currentStepIndex) {
      goToStep(targetIdx, { instant: true });
    }
    if (activeBlock && typeof activeBlock.applyRemoteState === 'function') {
      if (cue.detail_node_id) {
        activeBlock.applyRemoteState({
          detailOpen: true,
          detailNodeId: cue.detail_node_id,
          detailPageIdx: Number.isInteger(cue.detail_page_idx) ? cue.detail_page_idx : 0
        });
      } else if (cue.detail_open === false) {
        activeBlock.applyRemoteState({ detailOpen: false });
      }
    }
    if (audioCaptionEl) {
      audioCaptionEl.textContent = cue.caption || '';
    }
  };
  const ensureAudioInstance = () => {
    if (audioEl || !audioTourUrl || typeof Audio === 'undefined') return audioEl;
    audioEl = new Audio();
    audioEl.preload = 'none';
    audioEl.src = audioTourUrl;
    audioEl.addEventListener('loadedmetadata', updateAudioUi);
    audioEl.addEventListener('play', updateAudioUi);
    audioEl.addEventListener('pause', updateAudioUi);
    audioEl.addEventListener('ended', () => {
      lastTriggeredCueIdx = -1;
      updateAudioUi();
    });
    audioEl.addEventListener('timeupdate', () => {
      updateAudioUi();
      if (audioTourCues.length === 0) return;
      const cur = audioEl.currentTime || 0;
      let matchIdx = -1;
      for (let i = 0; i < audioTourCues.length; i += 1) {
        if (cur >= (Number(audioTourCues[i].time_sec) || 0)) matchIdx = i;
        else break;
      }
      if (matchIdx >= 0 && matchIdx !== lastTriggeredCueIdx) {
        lastTriggeredCueIdx = matchIdx;
        applyAudioCue(audioTourCues[matchIdx]);
      }
    });
    return audioEl;
  };
  const toggleAudioPlay = () => {
    const inst = ensureAudioInstance();
    if (!inst) return;
    if (audioBarEl) audioBarEl.classList.remove('hidden');
    if (inst.paused || inst.ended) {
      inst.play().catch(() => {
        showToast('Không thể phát file audio thuyết minh. Kiểm tra lại đường dẫn file.', 'error');
      });
    } else {
      inst.pause();
    }
    updateAudioUi();
  };
  const closeAudioTour = () => {
    if (audioEl) audioEl.pause();
    if (audioBarEl) audioBarEl.classList.add('hidden');
    updateAudioUi();
  };
  const onAudioSeekInput = () => {
    if (!audioEl || !audioSeekEl || !Number.isFinite(audioEl.duration) || audioEl.duration <= 0) return;
    lastTriggeredCueIdx = -1;
    audioEl.currentTime = (Number(audioSeekEl.value) / 100) * audioEl.duration;
    updateAudioUi();
  };

  if (pdfBtn) pdfBtn.addEventListener('click', onPdfBtnClick);
  if (audioBtn) audioBtn.addEventListener('click', toggleAudioPlay);
  if (audioToggleBtn) audioToggleBtn.addEventListener('click', toggleAudioPlay);
  if (audioCloseBtn) audioCloseBtn.addEventListener('click', closeAudioTour);
  if (audioSeekEl) audioSeekEl.addEventListener('input', onAudioSeekInput);

  if (stepperEl) stepperEl.addEventListener('click', onStepperClick);
  if (prevBtn) prevBtn.addEventListener('click', onPrevClick);
  if (nextBtn) nextBtn.addEventListener('click', onNextClick);
  if (presenterBtn) presenterBtn.addEventListener('click', onPresenterClick);
  if (exitPresenterBtn) exitPresenterBtn.addEventListener('click', onExitPresenterClick);
  if (selfStudyBtn) selfStudyBtn.addEventListener('click', onSelfStudyClick);
  if (adminPopoverBtn) adminPopoverBtn.addEventListener('click', onAdminPopoverToggleClick);
  const onDocClickSidebarOutside = (ev) => {
    if (!isCourseTreeOpenMobile || !sidebarEl) return;
    const target = ev.target;
    if (sidebarEl.contains(target)) return;
    if (toggleTreeBtn && toggleTreeBtn.contains(target)) return;
    setCourseTreeOpenMobile(false);
  };
  if (typeof document !== 'undefined') document.addEventListener('click', onDocClickSidebarOutside);
  if (typeof document !== 'undefined' && adminPopoverEl) document.addEventListener('click', onDocClickAdminPopover);
  if (simStudentBtn) simStudentBtn.addEventListener('click', onSimStudentClick);
  if (broadcastStepBtn) broadcastStepBtn.addEventListener('click', onBroadcastStepClick);
  if (toggleTreeBtn) toggleTreeBtn.addEventListener('click', onToggleTreeClick);
  if (sidebarBackdropEl) sidebarBackdropEl.addEventListener('click', onCloseTreeMobileClick);
  if (closeSidebarMobileBtn) closeSidebarMobileBtn.addEventListener('click', onCloseTreeMobileClick);
  if (mobileInspectorToggleBtn) mobileInspectorToggleBtn.addEventListener('click', onMobileInspectorToggle);
  if (sidebarEl) sidebarEl.addEventListener('click', onTreeFolderClick);
  if (collapseSidebarBtn) collapseSidebarBtn.addEventListener('click', onCollapseSidebarClick);
  if (collapseTimelineBtn) collapseTimelineBtn.addEventListener('click', onCollapseTimelineClick);
  if (backBtn) backBtn.addEventListener('click', onBackClick);
  modeBtns.forEach((b) => b.addEventListener('click', onModeBtnClick));
  syncBtns.forEach((b) => b.addEventListener('click', onSyncModeBtnClick));
  if (typeof document !== 'undefined') document.addEventListener('keydown', onKeyDown);

  renderCurrentStep();

  return {
    goToStep,
    switchMode,
    applyRemoteState,
    setSyncMode,
    setPresenterMode,
    hydrateProgress(remoteProgress) {
      if (isDestroyed || !remoteProgress || typeof remoteProgress !== 'object') return;
      const remoteSteps = Array.isArray(remoteProgress.completed_step_ids) ? remoteProgress.completed_step_ids : [];
      let changed = false;
      remoteSteps.forEach((id) => {
        if (!completedStepIds.has(id)) {
          completedStepIds.add(id);
          changed = true;
        }
      });
      const remoteCoins = Number(remoteProgress.earned_coins) || 0;
      if (remoteCoins > earnedCoins) {
        earnedCoins = remoteCoins;
        changed = true;
      }
      if (!changed) return;
      persistProgress();
      updateHeaderChrome();
      renderStepper();
    },
    getState() {
      return {
        lesson_id: lesson.lesson_id,
        activeMode,
        currentStepIndex,
        syncMode,
        presenterMode,
        classroomActive,
        earnedCoins,
        completedStepIds: Array.from(completedStepIds)
      };
    },
    destroy() {
      isDestroyed = true;
      cancelCascade();
      if (blockEmitTimer) {
        clearTimeout(blockEmitTimer);
        blockEmitTimer = null;
      }
      closePdfModal();
      if (audioEl) {
        try {
          audioEl.pause();
          audioEl.src = '';
        } catch (_) {}
        audioEl = null;
      }
      if (pdfBtn) pdfBtn.removeEventListener('click', onPdfBtnClick);
      if (audioBtn) audioBtn.removeEventListener('click', toggleAudioPlay);
      if (audioToggleBtn) audioToggleBtn.removeEventListener('click', toggleAudioPlay);
      if (audioCloseBtn) audioCloseBtn.removeEventListener('click', closeAudioTour);
      if (audioSeekEl) audioSeekEl.removeEventListener('input', onAudioSeekInput);
      setPresenterMode(false);
      if (collapseSidebarBtn) collapseSidebarBtn.removeEventListener('click', onCollapseSidebarClick);
      if (collapseTimelineBtn) collapseTimelineBtn.removeEventListener('click', onCollapseTimelineClick);
      if (typeof document !== 'undefined') {
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('click', onDocClickSidebarOutside);
        if (adminPopoverEl) document.removeEventListener('click', onDocClickAdminPopover);
      }
      if (activeBlock) {
        try { activeBlock.destroy(); } catch (_) {}
        activeBlock = null;
        activeBlockType = null;
      }
      if (broadcastChan) {
        try { broadcastChan.close(); } catch (_) {}
        broadcastChan = null;
      }
      if (stepperEl) stepperEl.removeEventListener('click', onStepperClick);
      if (prevBtn) prevBtn.removeEventListener('click', onPrevClick);
      if (nextBtn) nextBtn.removeEventListener('click', onNextClick);
      if (presenterBtn) presenterBtn.removeEventListener('click', onPresenterClick);
      if (exitPresenterBtn) exitPresenterBtn.removeEventListener('click', onExitPresenterClick);
      if (selfStudyBtn) selfStudyBtn.removeEventListener('click', onSelfStudyClick);
      if (simStudentBtn) simStudentBtn.removeEventListener('click', onSimStudentClick);
      if (broadcastStepBtn) broadcastStepBtn.removeEventListener('click', onBroadcastStepClick);
      if (toggleTreeBtn) toggleTreeBtn.removeEventListener('click', onToggleTreeClick);
      if (sidebarBackdropEl) sidebarBackdropEl.removeEventListener('click', onCloseTreeMobileClick);
      if (closeSidebarMobileBtn) closeSidebarMobileBtn.removeEventListener('click', onCloseTreeMobileClick);
      if (mobileInspectorToggleBtn) mobileInspectorToggleBtn.removeEventListener('click', onMobileInspectorToggle);
      if (backBtn) backBtn.removeEventListener('click', onBackClick);
      modeBtns.forEach((b) => b.removeEventListener('click', onModeBtnClick));
      syncBtns.forEach((b) => b.removeEventListener('click', onSyncModeBtnClick));
      rootEl.replaceChildren();
    }
  };
}
