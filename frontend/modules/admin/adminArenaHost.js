// ====================================================================
// MODULE ĐIỀU KHIỂN ĐẤU TRƯỜNG MÁY CHIẾU DÀNH CHO ADMIN (ARENA HOST CONTROLLER)
// Ban Học Thuật - CLB Tin Học VNUF2
// Lấy cảm hứng từ Kahoot / Quizizz Live Game
// Tuân thủ nghiêm ngặt ui-design-rule.md (Editorial Academic Studio)
// ====================================================================

import { getSupabaseClient, callApi } from '../../services/api.js';
import { ensureStylesheetLoaded } from '../../services/viewLoader.js';
import { escapeHTML, setButtonLoading } from '../../utils/dom.js';
import { appState, showToast, showGlobalLoading, hideGlobalLoading } from '../ui.js';
import { currentAdminQuiz, loadAdminQuiz } from './adminQuiz.js';
import { playTing, playBuzz, playTick, playFanfare, playDrumroll, playClassBell, playRaiseHand, playReminderChime, playArenaReactionSound, isSoundEnabled, toggleSound } from '../../utils/sound.js';
import { ARENA_THEMES, resolveArenaTheme, renderClassroom2D, renderMascotSvg } from '../templates/arenaClassroomTemplates.js';
import { syncArenaCameraDom, resetArenaCamera, clearArenaQuestionPeek, toggleArenaQuestionPeek, getArenaCameraState, setArenaLeaderboardOpen } from '../arenaCamera.js';

export const arenaHostState = {
  roomId: null,
  sessionId: '',
  quizId: '',
  channel: null,
  status: 'LOBBY', // 'LOBBY' | 'QUESTION' | 'REVEAL' | 'LEADERBOARD' | 'PODIUM'
  questions: [],
  currentQuestionIndex: 0,
  questionEndsAt: null,
  timeRemainingSec: 20,
  isPaused: false,
  timerInterval: null,
  config: {
    durationSec: 20, // 10s, 15s, 20s, 30s
    enableStreakBonus: true,
    enableSound: true,
    teamMode: 'off' // 'off' | '2teams' | '3rows'
  },
  participants: new Map(), // mssv -> { mssv, name, avatar, seatIndex, score, streak, maxStreak, lastPoints, lastCorrect }
  currentQuestionAnswers: new Map(), // mssv -> { choiceIndex, timeSpentMs }
  revealedAnswersMap: {}, // { [mssv]: { choiceIndex, isCorrect, pointsEarned } }
  reactionsMap: {}, // { [mssv]: string }
  reactionTimers: new Map(), // mssv -> timeoutId
  mcActionBanner: null,
  mcActionTimer: null,
  teacherMoodOverride: null,
  leaderboardOverlay: { visible: false, remainingSec: 12, totalSec: 12 },
  leaderboardDelayTimer: null,
  leaderboardOverlayTimer: null,
  podiumFanfareTimer: null,
  isSaving: false,
  savePromise: null,
  rewardsSaved: false,
  isProjectorZoomed: false,
  lastAnimatedFocusKey: '',
  playedQuestionIndices: new Set(),
  themeKey: 'auto'
};

/**
 * Dọn sạch các timer overlay BXH và hành động MC
 */
function clearHostArenaOverlayAndMcTimers() {
  if (arenaHostState.leaderboardDelayTimer) {
    clearTimeout(arenaHostState.leaderboardDelayTimer);
    arenaHostState.leaderboardDelayTimer = null;
  }
  if (arenaHostState.leaderboardOverlayTimer) {
    clearInterval(arenaHostState.leaderboardOverlayTimer);
    arenaHostState.leaderboardOverlayTimer = null;
  }
  if (arenaHostState.mcActionTimer) {
    clearTimeout(arenaHostState.mcActionTimer);
    arenaHostState.mcActionTimer = null;
  }
  arenaHostState.leaderboardOverlay = { visible: false, remainingSec: 12, totalSec: 12 };
  arenaHostState.mcActionBanner = null;
  arenaHostState.teacherMoodOverride = null;
}

/**
 * Chuẩn hóa chỉ số đáp án đúng (hỗ trợ số 0..3, chuỗi '0'..'3' hoặc 'A'..'D')
 * @param {Object|null} q
 * @returns {number}
 */
function resolveQuestionCorrectIndex(q) {
  if (!q) return 0;
  const raw = q.dapAnDung !== undefined
    ? q.dapAnDung
    : (q.correctIndex !== undefined
      ? q.correctIndex
      : (q.correct_index !== undefined
        ? q.correct_index
        : (q.correctAnswer !== undefined
          ? q.correctAnswer
          : (q.correct_answer !== undefined
            ? q.correct_answer
            : (q.dapAn !== undefined ? q.dapAn : (q.answer !== undefined ? q.answer : 0))))));
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toUpperCase();
    if (['A', 'B', 'C', 'D'].includes(trimmed)) {
      return trimmed.charCodeAt(0) - 65;
    }
  }
  const num = Number(raw);
  return Number.isInteger(num) && num >= 0 ? num : 0;
}

/**
 * Tìm vị trí ghế trống hợp lệ (ưu tiên preferredSeatIndex nếu chưa có người ngồi)
 * @param {number|string|undefined} preferredSeatIndex
 * @param {string} [excludeMssv='']
 * @returns {number}
 */
function resolveAvailableSeatIndex(preferredSeatIndex, excludeMssv = '') {
  const taken = new Set();
  const normalizedExclude = String(excludeMssv || '').trim().toUpperCase();
  arenaHostState.participants.forEach((p, key) => {
    if (key === normalizedExclude) return;
    const idx = Number(p && p.seatIndex);
    if (Number.isInteger(idx) && idx >= 0) {
      taken.add(idx);
    }
  });

  const preferred = Number(preferredSeatIndex);
  if (preferredSeatIndex !== undefined && preferredSeatIndex !== null && preferredSeatIndex !== '' && Number.isInteger(preferred) && preferred >= 0 && !taken.has(preferred)) {
    return preferred;
  }

  let candidate = 0;
  while (taken.has(candidate)) {
    candidate++;
  }
  return candidate;
}

let hostReactionBatchRenderTimer = null;

function scheduleHostReactionRender() {
  // Khi đang hiện khung câu hỏi phóng to che lớp học, không re-render toàn bộ DOM để tránh giật/nhấp nháy
  if (arenaHostState.status === 'QUESTION' && !getArenaCameraState('admin').isQuestionPeek) {
    return;
  }
  if (hostReactionBatchRenderTimer) return;
  hostReactionBatchRenderTimer = setTimeout(() => {
    hostReactionBatchRenderTimer = null;
    if (arenaHostState.channel) {
      renderAdminArenaHostScreen();
    }
  }, 120);
}

/**
 * Cập nhật trực tiếp số lượng thí sinh đã khóa đáp án trên DOM (tránh re-render toàn bộ form câu hỏi khi 20+ người nộp bài)
 * @returns {boolean} true nếu đã cập nhật được trên DOM
 */
function updateArenaHostLockedCountDom() {
  if (typeof document === 'undefined') return false;
  const answeredCount = arenaHostState.currentQuestionAnswers.size;
  const totalPlayers = Math.max(1, arenaHostState.participants.size);
  const ratioText = `${answeredCount}/${totalPlayers}`;

  const focusLockedEl = document.querySelector('[data-arena-locked-count="admin"]');
  const topLockedEl = document.querySelector('[data-arena-host-top-locked]');
  const bottomLockedEl = document.querySelector('[data-arena-host-bottom-locked]');

  if (focusLockedEl) focusLockedEl.textContent = ratioText;
  if (topLockedEl) topLockedEl.textContent = ratioText;
  if (bottomLockedEl) bottomLockedEl.textContent = ratioText;

  return Boolean(focusLockedEl || topLockedEl || bottomLockedEl);
}

/**
 * Hiển thị bong bóng cảm xúc tạm thời (~3 giây) cho thí sinh trong lớp học 2D
 * @param {string} mssv
 * @param {string} reaction
 */
function triggerParticipantReaction(mssv, reaction) {
  const pMssv = String(mssv || '').trim().toUpperCase();
  const safeReaction = String(reaction || '').trim();
  if (!pMssv || !safeReaction) return;

  if (arenaHostState.reactionTimers.has(pMssv)) {
    clearTimeout(arenaHostState.reactionTimers.get(pMssv));
  }

  arenaHostState.reactionsMap[pMssv] = safeReaction;
  playArenaReactionSound(safeReaction);
  const participant = arenaHostState.participants.get(pMssv);
  if (participant) {
    participant.reaction = safeReaction;
  }

  const timerId = setTimeout(() => {
    delete arenaHostState.reactionsMap[pMssv];
    const current = arenaHostState.participants.get(pMssv);
    if (current) {
      delete current.reaction;
    }
    arenaHostState.reactionTimers.delete(pMssv);
    if (arenaHostState.channel) {
      scheduleHostReactionRender();
    }
  }, 3000);

  arenaHostState.reactionTimers.set(pMssv, timerId);
  scheduleHostReactionRender();
}

/**
 * Cập nhật đồng hồ đếm ngược trên DOM mà không render lại toàn bộ lớp học 2D
 */
function updateArenaHostTimerDom() {
  const sec = Math.max(0, Number(arenaHostState.timeRemainingSec) || 0);
  const dur = arenaHostState.config.durationSec || 20;
  const pct = dur > 0 ? Math.max(0, Math.min(100, Math.round((sec / dur) * 100))) : 0;

  const timerEl = document.getElementById('host-arena-timer');
  if (timerEl) timerEl.textContent = `${sec}s`;

  const bb = document.querySelector('#admin-arena-host-container .bht-classroom-blackboard');
  if (bb) {
    const bbTimer = bb.querySelector('.font-mono.font-black');
    if (bbTimer) bbTimer.textContent = `${sec}s`;
    const bar = bb.querySelector('.h-full');
    if (bar) bar.style.width = `${pct}%`;
  }

  const focusTimer = document.querySelector('[data-arena-focus-timer="admin"] span');
  if (focusTimer) focusTimer.textContent = `${sec}s`;
  const focusBar = document.querySelector('[data-arena-focus-progress="admin"]');
  if (focusBar) focusBar.style.width = `${pct}%`;
  const peekBtn = document.querySelector('#admin-arena-host-container .bht-arena-peek-pill button');
  if (peekBtn) peekBtn.innerHTML = `<i class="fa-solid fa-expand mr-1.5"></i> Hiện Khung Câu Hỏi (${sec}s)`;

  const shellEl = document.querySelector('#admin-arena-host-container .bht-arena-shell');
  if (shellEl) {
    const isUrgent5s = arenaHostState.status === 'QUESTION' && !arenaHostState.isPaused && sec > 0 && sec <= 5;
    shellEl.classList.toggle('is-urgent-5s', isUrgent5s);
  }
}

const VALID_TEAM_MODES = ['off', '2teams', '3rows'];

/**
 * Tính phân bố tỷ lệ chọn đáp án A/B/C/D trong pha REVEAL
 * @param {Object} revealedAnswersMap
 * @param {Map} currentQuestionAnswers
 * @param {number|null} correctIdx
 * @returns {Array<{ label: string, count: number, pct: number, isCorrect: boolean }>}
 */
function computeArenaAnswerDistribution(revealedAnswersMap, currentQuestionAnswers, correctIdx) {
  const labels = ['A', 'B', 'C', 'D'];
  const counts = [0, 0, 0, 0];
  const revealedEntries = revealedAnswersMap && typeof revealedAnswersMap === 'object'
    ? Object.values(revealedAnswersMap)
    : [];

  if (revealedEntries.length > 0) {
    revealedEntries.forEach((entry) => {
      const idx = Number(entry && entry.choiceIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < 4) {
        counts[idx] += 1;
      }
    });
  } else if (currentQuestionAnswers && typeof currentQuestionAnswers.forEach === 'function') {
    currentQuestionAnswers.forEach((entry) => {
      const idx = Number(entry && entry.choiceIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < 4) {
        counts[idx] += 1;
      }
    });
  }

  const total = counts.reduce((sum, n) => sum + n, 0);
  return labels.map((label, idx) => ({
    label,
    count: counts[idx],
    pct: total > 0 ? Math.round((counts[idx] / total) * 100) : 0,
    isCorrect: Number.isInteger(correctIdx) && idx === correctIdx
  }));
}

/**
 * Tính 2 danh hiệu phụ cho bục trao giải Podium (Thần Tốc Nhất & Chuỗi Bất Bại)
 * @param {Array<Object>} participantsList
 * @returns {{ fastest: Object|null, bestStreak: Object|null }}
 */
function computeArenaPodiumAwards(participantsList) {
  let fastest = null;
  let bestAvgMs = Infinity;
  let bestStreak = null;
  let highestStreak = 1;

  (participantsList || []).forEach((p) => {
    if (!p) return;
    const correctCount = Number(p.correctCount) || 0;
    const totalMs = Number(p.totalTimeSpentMs) || 0;
    if (correctCount > 0 && totalMs >= 0) {
      const avgMs = totalMs / correctCount;
      if (avgMs < bestAvgMs) {
        bestAvgMs = avgMs;
        fastest = {
          mssv: p.mssv,
          name: p.name || p.mssv,
          avatar: p.avatar || 'owl',
          avgSec: Math.round((avgMs / 1000) * 10) / 10
        };
      }
    }

    const maxSt = Math.max(Number(p.maxStreak) || 0, Number(p.streak) || 0);
    if (maxSt >= 2 && maxSt > highestStreak) {
      highestStreak = maxSt;
      bestStreak = {
        mssv: p.mssv,
        name: p.name || p.mssv,
        avatar: p.avatar || 'owl',
        streak: maxSt
      };
    }
  });

  return { fastest, bestStreak };
}

let isHostKeydownBound = false;

/**
 * Phím tắt điều khiển trình chiếu cho Admin khi mở phòng Đấu trường
 * @param {KeyboardEvent} ev
 */
function handleAdminArenaHostKeydown(ev) {
  if (!ev || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  if (typeof document === 'undefined') return;
  const modalEl = document.getElementById('modal-admin-arena-host');
  if (!modalEl || modalEl.classList.contains('hidden')) return;

  const activeEl = document.activeElement;
  if (activeEl) {
    const tag = String(activeEl.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || activeEl.isContentEditable) {
      return;
    }
  }

  const code = ev.code || '';
  if (code === 'Space') {
    ev.preventDefault();
    if (arenaHostState.status === 'QUESTION') {
      adminRevealArenaAnswer();
    } else if (arenaHostState.status === 'LOBBY') {
      adminStartArenaQuestion(0);
    } else if (arenaHostState.status === 'REVEAL' || arenaHostState.status === 'LEADERBOARD') {
      adminStartArenaQuestion(null);
    }
    return;
  }

  if (code === 'KeyP') {
    if (arenaHostState.status === 'QUESTION') {
      ev.preventDefault();
      adminTogglePauseArena();
    }
    return;
  }

  if (code === 'KeyB') {
    ev.preventDefault();
    const cam = getArenaCameraState('admin');
    setArenaLeaderboardOpen('admin', !cam.isLeaderboardOpen);
    return;
  }

  if (code === 'KeyZ') {
    ev.preventDefault();
    adminToggleProjectorZoom();
    return;
  }

  if (code === 'Digit1') {
    if (arenaHostState.status === 'QUESTION') {
      ev.preventDefault();
      adminAnnounceArenaTime();
    }
    return;
  }

  if (code === 'Digit2') {
    ev.preventDefault();
    adminRemindArenaClass();
    return;
  }

  if (code === 'Digit3') {
    if (arenaHostState.status === 'REVEAL') {
      ev.preventDefault();
      adminExplainArenaAnswer();
    }
  }
}

function bindAdminArenaHostKeydown() {
  if (typeof document === 'undefined' || isHostKeydownBound) return;
  document.addEventListener('keydown', handleAdminArenaHostKeydown);
  isHostKeydownBound = true;
}

function unbindAdminArenaHostKeydown() {
  if (typeof document === 'undefined' || !isHostKeydownBound) return;
  document.removeEventListener('keydown', handleAdminArenaHostKeydown);
  isHostKeydownBound = false;
}

const KAHOOT_COLORS = [
  { bg: 'bg-rose-600', hover: 'hover:bg-rose-500', border: 'border-rose-500', shape: '▲', label: 'A' },
  { bg: 'bg-blue-600', hover: 'hover:bg-blue-500', border: 'border-blue-500', shape: '◆', label: 'B' },
  { bg: 'bg-amber-500', hover: 'hover:bg-amber-400', border: 'border-amber-400', shape: '●', label: 'C' },
  { bg: 'bg-emerald-600', hover: 'hover:bg-emerald-500', border: 'border-emerald-500', shape: '◼', label: 'D' }
];

/**
 * Mở Đấu Trường Máy Chiếu dành cho Host (Admin)
 * @param {string} sessionId
 * @param {string} quizId
 */
export async function openAdminArenaHost(sessionId, quizId) {
  if (!sessionId) return;
  ensureStylesheetLoaded('css/arena.css');

  const modalEl = document.getElementById('modal-admin-arena-host');
  if (!modalEl) return;

  showGlobalLoading('Đang khởi tạo kênh Đấu Trường Máy Chiếu...');

  try {
    const supabase = await getSupabaseClient();
    if (!supabase) {
      hideGlobalLoading();
      showToast('Đấu trường Realtime yêu cầu Supabase URL và Key đã cấu hình!', 'warn');
      return;
    }

    // Reset state
    arenaHostState.roomId = null;
    arenaHostState.questionEndsAt = null;
    arenaHostState.sessionId = sessionId;
    arenaHostState.quizId = quizId || (currentAdminQuiz && currentAdminQuiz.id) || '';
    arenaHostState.status = 'LOBBY';
    arenaHostState.currentQuestionIndex = 0;
    arenaHostState.isPaused = false;
    arenaHostState.rewardsSaved = false;
    arenaHostState.isProjectorZoomed = false;
    arenaHostState.lastAnimatedFocusKey = '';
    arenaHostState.playedQuestionIndices = new Set();
    arenaHostState.participants.clear();
    arenaHostState.currentQuestionAnswers.clear();
    arenaHostState.revealedAnswersMap = {};
    arenaHostState.reactionsMap = {};
    arenaHostState.reactionTimers.forEach(t => clearTimeout(t));
    arenaHostState.reactionTimers.clear();
    resetArenaCamera('admin');

    // Tự động mở trạng thái đề thi (open) để sinh viên đồng bộ thấy Đấu trường mở
    if (!currentAdminQuiz || String(currentAdminQuiz.status || '').toLowerCase() !== 'open') {
      if (currentAdminQuiz) currentAdminQuiz.status = 'open';
      try {
        await callApi('toggleQuizStatus', {
          quiz_id: arenaHostState.quizId || (currentAdminQuiz && currentAdminQuiz.id) || null,
          session_id: sessionId,
          status: 'open'
        }, { skipCache: true });
      } catch (e) {
        console.warn('[Open Arena] Không thể cập nhật trạng thái open cho quiz:', e);
      }
    }

    // Lấy câu hỏi từ quiz
    let questions = [];
    if (currentAdminQuiz && currentAdminQuiz.questions_json) {
      questions = typeof currentAdminQuiz.questions_json === 'string'
        ? JSON.parse(currentAdminQuiz.questions_json)
        : currentAdminQuiz.questions_json;
    }

    if (!questions || questions.length === 0) {
      questions = [
        {
          id: 1,
          cauHoi: 'Git commit có tác dụng chính là gì trong hệ thống quản lý mã nguồn Git?',
          luaChon: [
            'Gửi mã nguồn lên server từ xa (remote)',
            'Lưu lại một snapshot trạng thái của dự án vào local repository',
            'Xóa bỏ toàn bộ lịch sử chỉnh sửa mã nguồn',
            'Tải toàn bộ mã nguồn của người khác về máy'
          ],
          dapAnDung: 1,
          giaiThich: 'Commit trong Git giúp tạo một ảnh chụp (snapshot) các thay đổi tại thời điểm hiện tại và lưu vào lịch sử Git cục bộ.'
        },
        {
          id: 2,
          cauHoi: 'Trong kiến trúc Headless, vai trò chính của Frontend là gì?',
          luaChon: [
            'Quản lý trực tiếp các bảng dữ liệu vật lý trên ổ cứng',
            'Gửi mail thông báo OTP cho người dùng qua SMTP',
            'Tập trung vào giao diện hiển thị (UI/UX) và tương tác với Backend qua API',
            'Thực thi các cron job định kỳ hàng ngày'
          ],
          dapAnDung: 2,
          giaiThich: 'Headless tách biệt hoàn toàn tầng giao diện (Presentation Layer) với tầng nghiệp vụ/CSDL qua API Contract.'
        },
        {
          id: 3,
          cauHoi: 'Tính năng Row Level Security (RLS) của PostgreSQL / Supabase dùng để làm gì?',
          luaChon: [
            'Tăng tốc độ truy vấn SELECT lên 100 lần',
            'Kiểm soát quyền truy cập đến từng dòng dữ liệu dựa trên danh tính người dùng',
            'Nén dung lượng ổ cứng của database',
            'Tự động sao lưu dữ liệu mỗi giờ'
          ],
          dapAnDung: 1,
          giaiThich: 'RLS (Row Level Security) cho phép định nghĩa các chính sách bảo mật chi tiết đến từng bản ghi dựa trên vai trò hoặc ID người dùng.'
        }
      ];
    }
    const limit = Number(currentAdminQuiz && currentAdminQuiz.exam_question_limit) || 0;
    if (limit > 0 && questions.length > limit) {
      const shuffled = [...questions];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      questions = shuffled.slice(0, limit);
    }

    arenaHostState.questions = questions;
    try {
      const savedTheme = localStorage.getItem(`bht_arena_theme_${sessionId}`);
      arenaHostState.themeKey = savedTheme || 'auto';
    } catch (e) {
      arenaHostState.themeKey = 'auto';
    }

    // Tạo/đồng bộ bản ghi realtime_quiz_rooms trên Supabase để Member F5/rớt mạng tự đồng bộ được
    try {
      const roomRes = await callApi('syncArenaRoomState', {
        session_id: sessionId,
        quiz_id: arenaHostState.quizId || null,
        phase: 'LOBBY',
        status: 'waiting',
        current_question_index: 0,
        duration_sec: arenaHostState.config.durationSec || 20,
        question_ends_at: null,
        reset_room: true
      }, { skipCache: true });
      if (roomRes && roomRes.room && roomRes.room.id) {
        arenaHostState.roomId = roomRes.room.id;
      }
    } catch (roomErr) {
      console.warn('[Open Arena Room Sync Warning]:', roomErr);
    }

    // Hủy kênh cũ nếu có
    if (arenaHostState.channel) {
      try { arenaHostState.channel.unsubscribe(); } catch (e) { }
    }

    const channelName = `quiz_arena_${sessionId}`;
    const channel = supabase.channel(channelName, {
      config: { broadcast: { self: true }, presence: { key: 'HOST' } }
    });

    // Lắng nghe Thí sinh tham gia phòng & chọn ghế (Presence)
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const onlineMssvs = new Set();
        let changed = false;

        Object.keys(state).forEach(key => {
          if (key !== 'HOST') {
            const presences = state[key] || [];
            presences.forEach(p => {
              const pMssv = String(p.mssv || '').trim().toUpperCase();
              if (!pMssv) return;
              onlineMssvs.add(pMssv);
              const existing = arenaHostState.participants.get(pMssv);
              if (!existing) {
                changed = true;
                arenaHostState.participants.set(pMssv, {
                  mssv: pMssv,
                  name: p.name || pMssv,
                  avatar: p.avatar || 'owl',
                  seatIndex: resolveAvailableSeatIndex(p.seatIndex, pMssv),
                  isOffline: false,
                  score: 0,
                  streak: 0,
                  maxStreak: 0,
                  lastPoints: 0,
                  lastCorrect: false,
                  correctCount: 0,
                  totalTimeSpentMs: 0,
                  rawSpeedPoints: 0
                });
              } else {
                if (existing.isOffline) {
                  existing.isOffline = false;
                  changed = true;
                }
                if (p.name && existing.name !== p.name) {
                  existing.name = p.name;
                  changed = true;
                }
                if (p.avatar && existing.avatar !== p.avatar) {
                  existing.avatar = p.avatar;
                  changed = true;
                }
                if (p.seatIndex !== undefined && p.seatIndex !== null && p.seatIndex !== '') {
                  const nextSeat = resolveAvailableSeatIndex(p.seatIndex, pMssv);
                  if (existing.seatIndex !== nextSeat) {
                    existing.seatIndex = nextSeat;
                    changed = true;
                  }
                }
              }
            });
          }
        });

        // Xử lý thí sinh rời phòng / mất kết nối
        Array.from(arenaHostState.participants.keys()).forEach((pMssv) => {
          if (!onlineMssvs.has(pMssv)) {
            if (arenaHostState.status === 'LOBBY') {
              arenaHostState.participants.delete(pMssv);
              arenaHostState.currentQuestionAnswers.delete(pMssv);
              changed = true;
            } else {
              const student = arenaHostState.participants.get(pMssv);
              if (student && !student.isOffline) {
                student.isOffline = true;
                changed = true;
              }
            }
          }
        });

        if (arenaHostState.status === 'LOBBY' || changed) {
          renderAdminArenaHostScreen();
        }
      })
      // Lắng nghe Thí sinh gửi cảm xúc trong phòng học 2D
      .on('broadcast', { event: 'ARENA_REACTION' }, ({ payload }) => {
        if (!payload || !payload.mssv) return;
        const reaction = payload.reaction || payload.emoji || '';
        if (reaction) {
          triggerParticipantReaction(payload.mssv, reaction);
        }
      })
      // Lắng nghe Thí sinh gửi câu trả lời
      .on('broadcast', { event: 'STUDENT_ANSWER' }, ({ payload }) => {
        if (!payload || !payload.mssv) return;
        const pMssv = String(payload.mssv).trim().toUpperCase();
        if (!arenaHostState.participants.has(pMssv)) {
          arenaHostState.participants.set(pMssv, {
            mssv: pMssv,
            name: payload.name || pMssv,
            avatar: payload.avatar || 'owl',
            seatIndex: resolveAvailableSeatIndex(payload.seatIndex, pMssv),
            score: 0,
            streak: 0,
            maxStreak: 0,
            lastPoints: 0,
            lastCorrect: false,
            correctCount: 0,
            totalTimeSpentMs: 0,
            rawSpeedPoints: 0
          });
        }
        arenaHostState.currentQuestionAnswers.set(pMssv, {
          locked: true,
          choiceIndex: payload.choiceIndex !== undefined ? payload.choiceIndex : null,
          timeSpentMs: Number(payload.timeSpentMs) || 5000
        });

        // Nếu tất cả người chơi đang online trong phòng đã nộp bài: Chờ 850ms cho upsert DB hoàn tất rồi khóa câu hỏi
        const onlineCount = Array.from(arenaHostState.participants.values()).filter(p => !p.isOffline).length;
        if (arenaHostState.status === 'QUESTION' && onlineCount > 0 && arenaHostState.currentQuestionAnswers.size >= onlineCount) {
          updateArenaHostLockedCountDom();
          setTimeout(() => {
            if (arenaHostState.status === 'QUESTION') {
              adminRevealArenaAnswer();
            }
          }, 850);
        } else if (arenaHostState.status === 'QUESTION') {
          const updated = updateArenaHostLockedCountDom();
          if (!updated || getArenaCameraState('admin').isQuestionPeek) {
            // Nếu đang ở chế độ Xem lớp hoặc chưa có DOM bộ đếm, cập nhật nhẹ có debounce
            if (!updated) {
              renderAdminArenaHostScreen();
            } else {
              scheduleHostReactionRender();
            }
          }
        }
      })
      .subscribe((status) => {
        hideGlobalLoading();
        if (status === 'SUBSCRIBED') {
          arenaHostState.channel = channel;
          try {
            channel.track({ role: 'HOST', themeKey: arenaHostState.themeKey || 'auto' });
          } catch (e) { }
          modalEl.classList.remove('hidden');
          bindAdminArenaHostKeydown();
          renderAdminArenaHostScreen();
          showToast(`Đã mở phòng máy chiếu thành công (${sessionId})!`, 'success');
        }
      });

  } catch (err) {
    hideGlobalLoading();
    console.error('[Open Arena Host Error]:', err);
    showToast('Không thể mở phòng Đấu trường: ' + (err.message || err.toString()), 'error');
  }
}

/**
 * Đóng màn hình Đấu trường Host
 * Tự động khóa đề thi (chuyển sang Closed) để các thí sinh chuyển sang Ôn Luyện Tự Do
 */
export async function closeAdminArenaHost() {
  unbindAdminArenaHostKeydown();
  if (arenaHostState.timerInterval) {
    clearInterval(arenaHostState.timerInterval);
    arenaHostState.timerInterval = null;
  }
  if (arenaHostState.podiumFanfareTimer) {
    clearTimeout(arenaHostState.podiumFanfareTimer);
    arenaHostState.podiumFanfareTimer = null;
  }
  clearHostArenaOverlayAndMcTimers();
  if (hostReactionBatchRenderTimer) {
    clearTimeout(hostReactionBatchRenderTimer);
    hostReactionBatchRenderTimer = null;
  }
  arenaHostState.reactionTimers.forEach(t => clearTimeout(t));
  arenaHostState.reactionTimers.clear();
  arenaHostState.reactionsMap = {};

  const sid = arenaHostState.sessionId;
  const qid = arenaHostState.quizId;

  // 1. ĐẢM BẢO CHẮC CHẮN KẾT QUẢ ĐÃ ĐƯỢC LƯU VÀO CSDL TRƯỚC TIÊN (AWAIT)
  if (arenaHostState.savePromise) {
    try { await arenaHostState.savePromise; } catch (e) {}
  }
  if (sid && arenaHostState.participants.size > 0 && !arenaHostState.rewardsSaved) {
    try {
      await adminSaveAndRewardArena(null, true);
    } catch (e) {
      console.warn('[Close Arena Host Auto-Save Error]:', e);
    }
  }

  // 2. CHUYỂN TRẠNG THÁI QUIZ SANG CLOSED (AWAIT) ĐỂ BẢO VỆ DỮ LIỆU VÀ CHỐT ĐIỂM
  if (sid) {
    try {
      await callApi('toggleQuizStatus', {
        session_id: sid,
        quiz_id: qid,
        status: 'closed'
      }, { skipCache: true });
      if (currentAdminQuiz) {
        currentAdminQuiz.status = 'closed';
      }
    } catch (e) {
      console.warn('[Close Arena Host Auto-Close Quiz Error]:', e);
    }
  }

  // 3. SAU KHI DỮ LIỆU ĐÃ ĐƯỢC LƯU XONG VÀ QUIZ ĐÃ ĐÓNG: PHÁT BROADCAST ARENA_CLOSED CHO TẤT CẢ MEMBER
  // Nhờ đó khi Member nhận được ARENA_CLOSED và loadMemberQuiz, kết quả đã có sẵn trong CSDL!
  const hostChannelToRelease = arenaHostState.channel;
  arenaHostState.channel = null;
  if (hostChannelToRelease) {
    try {
      hostChannelToRelease.send({
        type: 'broadcast',
        event: 'ARENA_CLOSED',
        payload: {
          session_id: sid,
          quiz_id: qid
        }
      });
      await hostChannelToRelease.unsubscribe();
      const client = await getSupabaseClient();
      if (client && typeof client.removeChannel === 'function') {
        await client.removeChannel(hostChannelToRelease);
      }
    } catch (e) { }
  }

  // 4. ĐÓNG MODAL HOST TRÊN MÀN HÌNH ADMIN & THOÁT TOÀN MÀN HÌNH NẾU ĐANG BẬT
  resetArenaCamera('admin');
  if (typeof document !== 'undefined' && document.fullscreenElement && typeof document.exitFullscreen === 'function') {
    document.exitFullscreen().catch(() => {});
  }
  const modalEl = document.getElementById('modal-admin-arena-host');
  if (modalEl) modalEl.classList.add('hidden');

  // 5. CẬP NHẬT LẠI GIAO DIỆN PANEL TRẮC NGHIỆM CỦA ADMIN ĐỂ HIỂN THỊ KẾT QUẢ VÀ TRẠNG THÁI ĐÓNG
  if (sid) {
    try {
      await loadAdminQuiz(sid);
    } catch (e) {
      console.warn('[Close Arena Host loadAdminQuiz Error]:', e);
    }
  }
}

/**
 * Host thiết lập thời gian mỗi câu hỏi (10s, 15s, 20s, 30s)
 * @param {number} durationSec
 */
export function adminSetArenaDuration(durationSec) {
  const d = Number(durationSec);
  if ([10, 15, 20, 30].includes(d)) {
    arenaHostState.config.durationSec = d;
    renderAdminArenaHostScreen();
    showToast(`Đã cập nhật thời gian câu hỏi: ${d} giây`, 'info');
  }
}

/**
 * Host thiết lập chế độ Đấu Đội ('off' | '2teams' | '3rows')
 * @param {string} mode
 */
export function adminSetArenaTeamMode(mode) {
  const cleanMode = VALID_TEAM_MODES.includes(mode) ? mode : 'off';
  arenaHostState.config.teamMode = cleanMode;
  renderAdminArenaHostScreen();
  const labelMap = { off: 'Tắt', '2teams': '2 Đội', '3rows': '3 Dãy bàn' };
  showToast(`Chế độ Đấu Đội: ${labelMap[cleanMode]}`, 'info');
}

/**
 * Host bật/tắt tính điểm chuỗi (Streak Bonus)
 */
export function adminToggleStreakBonus() {
  arenaHostState.config.enableStreakBonus = !arenaHostState.config.enableStreakBonus;
  renderAdminArenaHostScreen();
  showToast(`Điểm thưởng chuỗi: ${arenaHostState.config.enableStreakBonus ? 'BẬT' : 'TẮT'}`, 'info');
}

/**
 * Host bật/tắt âm thanh Đấu trường
 */
export function adminToggleHostSound() {
  const isEnabled = toggleSound();
  renderAdminArenaHostScreen();
  showToast(`Âm thanh Đấu trường: ${isEnabled ? 'BẬT 🔔' : 'TẮT 🔇'}`, 'info');
}

/**
 * Host Kick / Mời một thí sinh ra khỏi phòng
 * @param {string} mssv
 */
export function adminKickArenaMember(mssv) {
  if (!mssv) return;
  const targetMssv = String(mssv).trim().toUpperCase();

  if (arenaHostState.channel) {
    try {
      arenaHostState.channel.send({
        type: 'broadcast',
        event: 'ARENA_KICK_MEMBER',
        payload: { mssv: targetMssv }
      });
    } catch (e) { }
  }

  arenaHostState.participants.delete(targetMssv);
  arenaHostState.currentQuestionAnswers.delete(targetMssv);

  renderAdminArenaHostScreen();
  showToast(`Đã mời thí sinh ${targetMssv} ra khỏi phòng!`, 'warn');
}

/**
 * Host Tạm dừng / Tiếp tục đếm ngược câu hỏi (Pause/Resume)
 */
export function adminTogglePauseArena() {
  if (arenaHostState.status !== 'QUESTION') return;

  if (!arenaHostState.isPaused) {
    // TẠM DỪNG
    arenaHostState.isPaused = true;
    if (arenaHostState.timerInterval) {
      clearInterval(arenaHostState.timerInterval);
      arenaHostState.timerInterval = null;
    }

    if (arenaHostState.channel) {
      arenaHostState.channel.send({
        type: 'broadcast',
        event: 'ARENA_PAUSE',
        payload: { timeRemainingSec: arenaHostState.timeRemainingSec }
      });
    }

    renderAdminArenaHostScreen();
    showToast('Đã tạm dừng câu hỏi!', 'info');
  } else {
    // TIẾP TỤC
    arenaHostState.isPaused = false;

    if (arenaHostState.channel) {
      arenaHostState.channel.send({
        type: 'broadcast',
        event: 'ARENA_RESUME',
        payload: { timeRemainingSec: arenaHostState.timeRemainingSec }
      });
    }

    // Tiếp tục đếm ngược
    arenaHostState.timerInterval = setInterval(() => {
      arenaHostState.timeRemainingSec--;
      updateArenaHostTimerDom();

      if (arenaHostState.timeRemainingSec <= 5 && arenaHostState.timeRemainingSec > 0) {
        playTick(arenaHostState.timeRemainingSec);
      }

      if (arenaHostState.timeRemainingSec <= 0) {
        clearInterval(arenaHostState.timerInterval);
        arenaHostState.timerInterval = null;
        adminRevealArenaAnswer();
      }
    }, 1000);

    renderAdminArenaHostScreen();
    showToast('Đã tiếp tục câu hỏi!', 'info');
  }
}

/**
 * Host bấm phát câu hỏi (Bắt đầu câu hỏi mới)
 */
export async function adminStartArenaQuestion(index = null) {
  if (!arenaHostState.channel) return;

  if (arenaHostState.timerInterval) {
    clearInterval(arenaHostState.timerInterval);
    arenaHostState.timerInterval = null;
  }
  if (arenaHostState.podiumFanfareTimer) {
    clearTimeout(arenaHostState.podiumFanfareTimer);
    arenaHostState.podiumFanfareTimer = null;
  }
  clearHostArenaOverlayAndMcTimers();
  if (hostReactionBatchRenderTimer) {
    clearTimeout(hostReactionBatchRenderTimer);
    hostReactionBatchRenderTimer = null;
  }
  arenaHostState.reactionTimers.forEach(t => clearTimeout(t));
  arenaHostState.reactionTimers.clear();
  arenaHostState.reactionsMap = {};

  const qIndex = (index !== null) 
    ? Number(index) 
    : (arenaHostState.status === 'LOBBY' ? 0 : arenaHostState.currentQuestionIndex + 1);

  if (qIndex >= arenaHostState.questions.length) {
    adminShowPodium();
    return;
  }

  const duration = arenaHostState.config.durationSec || 20;
  const endsAtIso = new Date(Date.now() + duration * 1000).toISOString();

  arenaHostState.currentQuestionIndex = qIndex;
  if (!arenaHostState.playedQuestionIndices) arenaHostState.playedQuestionIndices = new Set();
  arenaHostState.playedQuestionIndices.add(qIndex);
  arenaHostState.status = 'QUESTION';
  arenaHostState.isPaused = false;
  arenaHostState.questionEndsAt = endsAtIso;
  arenaHostState.timeRemainingSec = duration;
  arenaHostState.currentQuestionAnswers.clear();
  arenaHostState.revealedAnswersMap = {};
  arenaHostState.isProjectorZoomed = false;
  clearArenaQuestionPeek('admin');

  const q = arenaHostState.questions[qIndex];

  // Ghi trạng thái câu hiện tại & question_ends_at lên realtime_quiz_rooms trước khi phát câu hỏi
  try {
    const syncRes = await callApi('syncArenaRoomState', {
      room_id: arenaHostState.roomId,
      session_id: arenaHostState.sessionId,
      quiz_id: arenaHostState.quizId || null,
      phase: 'QUESTION',
      status: 'in_progress',
      current_question_index: qIndex,
      duration_sec: duration,
      question_ends_at: endsAtIso
    }, { skipCache: true });
    if (syncRes && syncRes.room && syncRes.room.id) {
      arenaHostState.roomId = syncRes.room.id;
    }
  } catch (err) {
    console.warn('[Start Question Room Sync Error]:', err);
  }

  // Phát broadcast tới toàn bộ thí sinh kèm mốc thời gian kết thúc ends_at (UTC)
  arenaHostState.channel.send({
    type: 'broadcast',
    event: 'ARENA_START_QUESTION',
    payload: {
      roomId: arenaHostState.roomId,
      question: q,
      questionIndex: qIndex,
      totalQuestions: arenaHostState.questions.length,
      durationSec: duration,
      endsAt: endsAtIso,
      hostNow: Date.now(),
      enableStreakBonus: Boolean(arenaHostState.config.enableStreakBonus),
      themeKey: arenaHostState.themeKey || 'auto',
      teamMode: arenaHostState.config.teamMode || 'off'
    }
  });

  playClassBell();
  renderAdminArenaHostScreen();

  // Đếm ngược duration giây
  arenaHostState.timerInterval = setInterval(() => {
    arenaHostState.timeRemainingSec--;
    updateArenaHostTimerDom();

    if (arenaHostState.timeRemainingSec <= 5 && arenaHostState.timeRemainingSec > 0) {
      playTick(arenaHostState.timeRemainingSec);
    }

    if (arenaHostState.timeRemainingSec <= 0) {
      clearInterval(arenaHostState.timerInterval);
      arenaHostState.timerInterval = null;
      adminRevealArenaAnswer();
    }
  }, 1000);
}

/**
 * Host khóa câu hỏi và công bố đáp án & điểm số (Kahoot Scoring Logic)
 */
export async function adminRevealArenaAnswer(apiCaller = callApi) {
  if (arenaHostState.timerInterval) {
    clearInterval(arenaHostState.timerInterval);
    arenaHostState.timerInterval = null;
  }
  if (arenaHostState.podiumFanfareTimer) {
    clearTimeout(arenaHostState.podiumFanfareTimer);
    arenaHostState.podiumFanfareTimer = null;
  }
  clearHostArenaOverlayAndMcTimers();
  if (hostReactionBatchRenderTimer) {
    clearTimeout(hostReactionBatchRenderTimer);
    hostReactionBatchRenderTimer = null;
  }
  arenaHostState.reactionTimers.forEach(t => clearTimeout(t));
  arenaHostState.reactionTimers.clear();
  arenaHostState.reactionsMap = {};

  arenaHostState.status = 'REVEAL';
  arenaHostState.isPaused = false;
  arenaHostState.isProjectorZoomed = false;

  const q = arenaHostState.questions[arenaHostState.currentQuestionIndex];
  const qKey = q && q.id !== undefined && q.id !== null ? String(q.id) : String(arenaHostState.currentQuestionIndex + 1);
  const correctIdx = resolveQuestionCorrectIndex(q);
  const duration = arenaHostState.config.durationSec || 20;
  const maxMs = duration * 1000;

  // Cập nhật pha REVEAL trên Supabase
  if (arenaHostState.roomId || arenaHostState.sessionId) {
    apiCaller('syncArenaRoomState', {
      room_id: arenaHostState.roomId,
      session_id: arenaHostState.sessionId,
      quiz_id: arenaHostState.quizId || null,
      phase: 'REVEAL',
      status: 'in_progress',
      current_question_index: arenaHostState.currentQuestionIndex,
      duration_sec: duration,
      question_ends_at: arenaHostState.questionEndsAt
    }, { skipCache: true }).catch(() => {});
  }

  // Đọc đáp án trực tiếp từ bảng realtime_quiz_answers trên Supabase (1 query, không phụ thuộc RAM Admin)
  const dbAnswerByMssv = new Map();
  let dbTotalsByMssv = {};
  if (arenaHostState.roomId) {
    try {
      const dbRes = await apiCaller('getArenaQuestionAnswers', {
        room_id: arenaHostState.roomId,
        question_index: arenaHostState.currentQuestionIndex
      }, { skipCache: true });
      if (dbRes && Array.isArray(dbRes.answers)) {
        dbRes.answers.forEach((row) => {
          const m = String(row.mssv || '').trim().toUpperCase();
          if (m) dbAnswerByMssv.set(m, row);
        });
      }
      if (dbRes && dbRes.totals_by_mssv) {
        dbTotalsByMssv = dbRes.totals_by_mssv;
      }
    } catch (dbErr) {
      console.warn('[Reveal Fetch DB Answers Error]:', dbErr);
    }
  }

  const studentResults = {};
  const answersByMssv = {};

  // Đảm bảo thí sinh có đáp án trong DB đều có mặt trong danh sách participants
  dbAnswerByMssv.forEach((row, mssv) => {
    if (!arenaHostState.participants.has(mssv)) {
      arenaHostState.participants.set(mssv, {
        mssv,
        name: mssv,
        avatar: 'owl',
        seatIndex: resolveAvailableSeatIndex(undefined, mssv),
        score: 0,
        streak: 0,
        maxStreak: 0,
        lastPoints: 0,
        lastCorrect: false,
        correctCount: 0,
        totalTimeSpentMs: 0,
        rawSpeedPoints: 0
      });
    }
  });

  arenaHostState.participants.forEach((student, mssv) => {
    const dbRow = dbAnswerByMssv.get(mssv);
    const localAns = arenaHostState.currentQuestionAnswers.get(mssv);
    const dbTotal = dbTotalsByMssv[mssv];

    if (dbRow) {
      const choiceIdx = Number(dbRow.choice_index);
      // Host luôn chấm chuẩn xác theo correctIdx của đề thi (không phụ thuộc cờ is_correct từ client)
      const isRight = Number.isInteger(choiceIdx) && choiceIdx === correctIdx;
      const timeMs = Math.min(Number(dbRow.time_spent_ms) || (maxMs / 2), maxMs);
      let pts = Number(dbRow.points_earned) || 0;
      if (isRight && pts <= 0) {
        pts = Math.max(500, Math.round(1000 * (1 - (timeMs / (maxMs * 2)))));
        if (arenaHostState.config.enableStreakBonus && student.streak > 0) {
          pts += Math.min(student.streak * 50, 250);
        }
      } else if (!isRight) {
        pts = 0;
      }

      if (dbTotal && Number(dbTotal.score) > 0) {
        student.score = Math.max(Number(dbTotal.score) || 0, (student.score || 0) + pts);
        student.correctCount = Math.max(Number(dbTotal.correctCount) || 0, (student.correctCount || 0) + (isRight ? 1 : 0));
        student.totalTimeSpentMs = Number(dbTotal.totalTimeSpentMs) || ((student.totalTimeSpentMs || 0) + timeMs);
      } else {
        student.score += pts;
        if (isRight) student.correctCount = (student.correctCount || 0) + 1;
        student.totalTimeSpentMs = (student.totalTimeSpentMs || 0) + timeMs;
      }
      student.streak = isRight ? (student.streak || 0) + 1 : 0;
      student.maxStreak = Math.max(Number(student.maxStreak) || 0, student.streak);
      student.lastPoints = pts;
      student.lastCorrect = isRight;
      if (Number.isInteger(choiceIdx)) {
        if (!student.answersHistory) student.answersHistory = {};
        student.answersHistory[qKey] = choiceIdx;
      }

      studentResults[mssv] = { choiceIndex: choiceIdx, isCorrect: isRight, points: pts, totalScore: student.score, streak: student.streak };
      answersByMssv[mssv] = { choiceIndex: choiceIdx, isCorrect: isRight, pointsEarned: pts };
      return;
    }

    // Fallback nếu chưa có roomId (unit test cũ hoặc offline không có DB)
    const timeMs = localAns ? Math.min(Number(localAns.timeSpentMs) || (maxMs / 2), maxMs) : maxMs;
    student.totalTimeSpentMs = (student.totalTimeSpentMs || 0) + timeMs;
    const hasChoice = localAns && localAns.choiceIndex !== undefined && localAns.choiceIndex !== null;

    if (hasChoice && Number(localAns.choiceIndex) === correctIdx) {
      if (!student.answersHistory) student.answersHistory = {};
      student.answersHistory[qKey] = Number(localAns.choiceIndex);
      let speedPoints = Math.max(500, Math.round(1000 * (1 - (timeMs / (maxMs * 2)))));
      student.rawSpeedPoints = (student.rawSpeedPoints || 0) + speedPoints;
      student.correctCount = (student.correctCount || 0) + 1;

      let points = speedPoints;
      if (arenaHostState.config.enableStreakBonus && student.streak > 0) {
        points += Math.min(student.streak * 50, 250);
      }

      student.score += points;
      student.streak = (student.streak || 0) + 1;
      student.maxStreak = Math.max(Number(student.maxStreak) || 0, student.streak);
      student.lastPoints = points;
      student.lastCorrect = true;
      studentResults[mssv] = { choiceIndex: Number(localAns.choiceIndex), isCorrect: true, points, totalScore: student.score, streak: student.streak };
      answersByMssv[mssv] = { choiceIndex: Number(localAns.choiceIndex), isCorrect: true, pointsEarned: points };
    } else {
      student.streak = 0;
      student.lastPoints = 0;
      student.lastCorrect = false;
      studentResults[mssv] = { choiceIndex: hasChoice ? Number(localAns.choiceIndex) : undefined, isCorrect: false, points: 0, totalScore: student.score, streak: 0 };
      if (hasChoice) {
        answersByMssv[mssv] = { choiceIndex: Number(localAns.choiceIndex), isCorrect: false, pointsEarned: 0 };
      }
    }
  });

  arenaHostState.revealedAnswersMap = answersByMssv;

  // Nén payload leaderboard để tiết kiệm băng thông Supabase Free Realtime
  const sortedLeaderboard = Array.from(arenaHostState.participants.values())
    .sort((a, b) => b.score - a.score)
    .map((p, idx) => ({
      mssv: p.mssv,
      name: p.name,
      avatar: p.avatar,
      score: Number(p.score) || 0,
      streak: Number(p.streak) || 0,
      seatIndex: p.seatIndex,
      rank: idx + 1
    }));

  const autoLeaderboardSec = 12;

  if (arenaHostState.channel) {
    arenaHostState.channel.send({
      type: 'broadcast',
      event: 'ARENA_ANSWER_REVEAL',
      payload: {
        roomId: arenaHostState.roomId,
        questionIndex: arenaHostState.currentQuestionIndex,
        questionId: q.id,
        correctIndex: correctIdx,
        explanation: q.giaiThich || 'Đáp án chính xác được xác nhận bởi Ban Chuyên Môn.',
        studentResults,
        answersByMssv,
        leaderboard: sortedLeaderboard,
        autoLeaderboardSec,
        themeKey: arenaHostState.themeKey || 'auto',
        teamMode: arenaHostState.config.teamMode || 'off'
      }
    });
  }

  playTing();
  renderAdminArenaHostScreen();

  // Tự mở chính Sidebar BXH bên phải trong 12s sau khi chốt đáp án (0 re-render mỗi giây, không gửi broadcast thừa)
  arenaHostState.leaderboardDelayTimer = setTimeout(() => {
    arenaHostState.leaderboardDelayTimer = null;
    if (arenaHostState.status !== 'REVEAL' || !arenaHostState.channel) return;

    let remaining = autoLeaderboardSec;
    arenaHostState.leaderboardOverlay = { visible: true, remainingSec: remaining, totalSec: autoLeaderboardSec };
    setArenaLeaderboardOpen('admin', true);

    const updateSidebarCountdownDom = (secVal, show) => {
      if (typeof document === 'undefined') return;
      const badge = document.querySelector('[data-arena-lb-countdown="admin"]');
      if (!badge) return;
      if (show && secVal > 0) {
        badge.textContent = `${secVal}s`;
        badge.classList.remove('hidden');
      } else {
        badge.textContent = '';
        badge.classList.add('hidden');
      }
    };
    updateSidebarCountdownDom(remaining, true);

    if (arenaHostState.leaderboardOverlayTimer) {
      clearInterval(arenaHostState.leaderboardOverlayTimer);
    }
    arenaHostState.leaderboardOverlayTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        adminCloseLeaderboardOverlay();
      } else {
        arenaHostState.leaderboardOverlay = { visible: true, remainingSec: remaining, totalSec: autoLeaderboardSec };
        updateSidebarCountdownDom(remaining, true);
      }
    }, 1000);
  }, 5000);
}

/**
 * Đóng Sidebar Bảng Xếp Hạng tự động trên Host (0 broadcast thừa)
 */
export function adminCloseLeaderboardOverlay() {
  if (arenaHostState.leaderboardDelayTimer) {
    clearTimeout(arenaHostState.leaderboardDelayTimer);
    arenaHostState.leaderboardDelayTimer = null;
  }
  if (arenaHostState.leaderboardOverlayTimer) {
    clearInterval(arenaHostState.leaderboardOverlayTimer);
    arenaHostState.leaderboardOverlayTimer = null;
  }
  arenaHostState.leaderboardOverlay = { visible: false, remainingSec: 0, totalSec: 12 };
  setArenaLeaderboardOpen('admin', false);
  if (typeof document !== 'undefined') {
    const badge = document.querySelector('[data-arena-lb-countdown="admin"]');
    if (badge) {
      badge.textContent = '';
      badge.classList.add('hidden');
    }
  }
}

function getHostResolvedTheme() {
  return resolveArenaTheme(arenaHostState.themeKey || 'auto', appState.campaigns || []);
}

let lastHostMcActionAt = 0;

/**
 * Hành động MC Admin: Thầy Gấu hô giờ khi đang ở pha QUESTION (có cooldown 3s bảo vệ Realtime)
 */
export function adminAnnounceArenaTime() {
  if (arenaHostState.status !== 'QUESTION') return;
  const now = Date.now();
  if (now - lastHostMcActionAt < 3000) return;
  lastHostMcActionAt = now;

  if (arenaHostState.mcActionTimer) {
    clearTimeout(arenaHostState.mcActionTimer);
    arenaHostState.mcActionTimer = null;
  }

  const sec = Math.max(0, Number(arenaHostState.timeRemainingSec) || 0);
  const theme = getHostResolvedTheme();
  const title = 'Thầy Gấu hô giờ!';
  let text = sec <= 5
    ? `Chỉ còn ${sec} giây cuối! Nhanh tay chốt đáp án nào!`
    : `Còn ${sec} giây nữa thôi, các bạn tập trung suy nghĩ nhé!`;
  if (theme === 'birthday_2512') {
    text = sec <= 5
      ? `Chỉ còn ${sec} giây cuối! Chốt nhanh rinh quà sinh nhật nào!`
      : `Còn ${sec} giây nữa thôi, cố lên mừng sinh nhật CLB nào!`;
  } else if (theme === 'esport') {
    text = sec <= 5
      ? `Còn ${sec} giây cuối! Lock đáp án ngay trước khi hết giờ!`
      : `Còn ${sec} giây! Các tuyển thủ giữ nhịp độ và phản xạ chuẩn xác nhé!`;
  }

  arenaHostState.teacherMoodOverride = 'announce';
  arenaHostState.mcActionBanner = { type: 'announce_time', title, text };
  playReminderChime();

  if (arenaHostState.channel) {
    try {
      arenaHostState.channel.send({
        type: 'broadcast',
        event: 'ARENA_MC_ACTION',
        payload: { type: 'announce_time', title, text, durationMs: 4000 }
      });
    } catch (e) { }
  }

  renderAdminArenaHostScreen();

  arenaHostState.mcActionTimer = setTimeout(() => {
    arenaHostState.mcActionBanner = null;
    arenaHostState.teacherMoodOverride = null;
    arenaHostState.mcActionTimer = null;
    if (arenaHostState.channel) {
      renderAdminArenaHostScreen();
    }
  }, 4000);
}

/**
 * Hành động MC Admin: Thầy Gấu nhắc nhở tập trung trong buổi học (cooldown 3s)
 */
export function adminRemindArenaClass() {
  if (!arenaHostState.channel) return;
  const now = Date.now();
  if (now - lastHostMcActionAt < 3000) return;
  lastHostMcActionAt = now;

  if (arenaHostState.mcActionTimer) {
    clearTimeout(arenaHostState.mcActionTimer);
    arenaHostState.mcActionTimer = null;
  }

  const theme = getHostResolvedTheme();
  const title = 'Thầy Gấu nhắc cả lớp!';
  let text = arenaHostState.status === 'LOBBY'
    ? 'Các bạn ổn định chỗ ngồi trên sơ đồ lớp để chuẩn bị bắt đầu nhé!'
    : 'Cả lớp giữ trật tự và tập trung theo dõi màn hình máy chiếu nhé!';
  if (theme === 'birthday_2512') {
    text = arenaHostState.status === 'LOBBY'
      ? 'Các bạn nhanh tay chọn chỗ ngồi và đội mũ tiệc để chuẩn bị khai màn sinh nhật CLB nhé!'
      : 'Cả lớp cùng giữ nhiệt và tập trung theo dõi màn hình tiệc sinh nhật nhé!';
  } else if (theme === 'esport') {
    text = arenaHostState.status === 'LOBBY'
      ? 'Các tuyển thủ ổn định vị trí trên sàn đấu để chuẩn bị bấm giờ xuất phát!'
      : 'Tập trung cao độ vào màn hình chính — từng giây đều quyết định thứ hạng!';
  }

  arenaHostState.teacherMoodOverride = 'announce';
  arenaHostState.mcActionBanner = { type: 'remind', title, text };
  playReminderChime();

  try {
    arenaHostState.channel.send({
      type: 'broadcast',
      event: 'ARENA_MC_ACTION',
      payload: { type: 'remind', title, text, durationMs: 4000 }
    });
  } catch (e) { }

  renderAdminArenaHostScreen();

  arenaHostState.mcActionTimer = setTimeout(() => {
    arenaHostState.mcActionBanner = null;
    arenaHostState.teacherMoodOverride = null;
    arenaHostState.mcActionTimer = null;
    if (arenaHostState.channel) {
      renderAdminArenaHostScreen();
    }
  }, 4000);
}

/**
 * Hành động MC Admin: Thầy Gấu giải thích đáp án khi đang ở pha REVEAL
 */
export function adminExplainArenaAnswer() {
  if (arenaHostState.status !== 'REVEAL') return;

  if (arenaHostState.mcActionTimer) {
    clearTimeout(arenaHostState.mcActionTimer);
    arenaHostState.mcActionTimer = null;
  }

  const q = arenaHostState.questions[arenaHostState.currentQuestionIndex] || null;
  const rawExp = q && (q.giaiThich || q.explanation);
  const theme = getHostResolvedTheme();
  const fallbackExplain = theme === 'birthday_2512'
    ? 'Ghi nhớ bí kíp này để bứt phá trong chặng đua sinh nhật CLB hôm nay nhé!'
    : theme === 'esport'
      ? 'Nắm chắc logic câu này để giữ vững chuỗi combo ở các round tiếp theo nhé!'
      : 'Hãy chú ý từ khóa trọng tâm của câu hỏi để ghi nhớ kiến thức thật chắc nhé!';
  const text = (rawExp && String(rawExp).trim())
    ? String(rawExp).trim()
    : fallbackExplain;
  const title = 'Thầy Gấu giải thích đáp án';

  arenaHostState.teacherMoodOverride = 'explain';
  arenaHostState.mcActionBanner = { type: 'explain', title, text };

  if (arenaHostState.channel) {
    try {
      arenaHostState.channel.send({
        type: 'broadcast',
        event: 'ARENA_MC_ACTION',
        payload: { type: 'explain', title, text, durationMs: 8000 }
      });
    } catch (e) { }
  }

  renderAdminArenaHostScreen();

  arenaHostState.mcActionTimer = setTimeout(() => {
    arenaHostState.mcActionBanner = null;
    arenaHostState.teacherMoodOverride = null;
    arenaHostState.mcActionTimer = null;
    if (arenaHostState.channel) {
      renderAdminArenaHostScreen();
    }
  }, 8000);
}

/**
 * Hiển thị Bảng Xếp Hạng Top 5 trên màn hình lớn và đồng bộ tới tất cả Thí sinh
 */
export function adminShowLeaderboard() {
  arenaHostState.status = 'LEADERBOARD';

  const sortedLeaderboard = Array.from(arenaHostState.participants.values())
    .sort((a, b) => b.score - a.score);

  if (arenaHostState.channel) {
    arenaHostState.channel.send({
      type: 'broadcast',
      event: 'ARENA_LEADERBOARD_UPDATE',
      payload: {
        leaderboard: sortedLeaderboard,
        questionIndex: arenaHostState.currentQuestionIndex,
        totalQuestions: arenaHostState.questions.length,
        teamMode: arenaHostState.config.teamMode || 'off'
      }
    });
  }

  renderAdminArenaHostScreen();
}

/**
 * Vinh danh Podium Top 3 chung cuộc
 */
export function adminShowPodium() {
  clearHostArenaOverlayAndMcTimers();
  arenaHostState.status = 'PODIUM';

  const sortedLeaderboard = Array.from(arenaHostState.participants.values())
    .sort((a, b) => b.score - a.score);
  const podiumAwards = computeArenaPodiumAwards(sortedLeaderboard);

  if (arenaHostState.channel) {
    arenaHostState.channel.send({
      type: 'broadcast',
      event: 'ARENA_FINISH',
      payload: {
        leaderboard: sortedLeaderboard,
        teamMode: arenaHostState.config.teamMode || 'off',
        podiumAwards
      }
    });
  }

  playDrumroll();
  if (arenaHostState.podiumFanfareTimer) {
    clearTimeout(arenaHostState.podiumFanfareTimer);
  }
  arenaHostState.podiumFanfareTimer = setTimeout(() => {
    arenaHostState.podiumFanfareTimer = null;
    if (arenaHostState.status === 'PODIUM') {
      playFanfare();
    }
  }, 900);
  renderAdminArenaHostScreen();

  // TỰ ĐỘNG LƯU KẾT QUẢ ĐẤU TRƯỜNG VÀO CSDL NGAY KHI VÀO BỤC PODIUM
  // Giúp toàn bộ thí sinh được chốt điểm chính thức ngay lập tức, không bắt buộc Admin phải bấm nút mới có điểm
  if (!arenaHostState.rewardsSaved && sortedLeaderboard.length > 0) {
    setTimeout(() => {
      adminSaveAndRewardArena(null, true);
    }, 1800);
  }
}

/**
 * Host bấm nút 'Lưu & Trao Thưởng' trên Podium
 * Gửi điểm số vào CSDL và cộng Xu/Điểm hoạt động cho các thí sinh
 * @param {HTMLElement} btnEl
 * @param {boolean} isAutoSilent Tự động ngầm lưu hay do admin bấm
 */
export async function adminSaveAndRewardArena(btnEl, isAutoSilent = false) {
  if (arenaHostState.rewardsSaved) {
    if (!isAutoSilent) showToast('Kết quả trận đấu đã được lưu trước đó!', 'info');
    return;
  }
  if (arenaHostState.isSaving && arenaHostState.savePromise) {
    return arenaHostState.savePromise;
  }

  const sorted = Array.from(arenaHostState.participants.values()).sort((a, b) => b.score - a.score);
  if (sorted.length === 0) {
    if (!isAutoSilent) showToast('Không có dữ liệu thí sinh để lưu và trao thưởng!', 'warn');
    return;
  }

  arenaHostState.isSaving = true;
  if (btnEl) setButtonLoading(btnEl, true);

  const runSave = async () => {
    try {
      let res = null;
      if (arenaHostState.roomId) {
        // Thử chốt điểm nguyên tử từ realtime_quiz_answers -> quiz_results + cộng Xu
        try {
          res = await callApi('finalizeArenaRoom', {
            room_id: arenaHostState.roomId,
            session_id: arenaHostState.sessionId,
            quiz_id: arenaHostState.quizId
          });
        } catch (rpcErr) {
          console.warn('[finalizeArenaRoom Fallback]:', rpcErr);
          res = null;
        }
      }

      // Nếu chưa có roomId hoặc finalizeArenaRoom trả saved_count === 0 (do đáp án realtime bị lỡ RLS/mạng),
      // tự động fallback lưu trực tiếp từ RAM Host qua saveArenaResults để đảm bảo 100% có bảng xếp hạng!
      const needFallbackSave = !res || !res.success || (!res.already_finalized && Number(res.saved_count || 0) === 0);
      if (needFallbackSave) {
        const playedCount = arenaHostState.playedQuestionIndices ? arenaHostState.playedQuestionIndices.size : 0;
        const totalQ = playedCount > 0 ? playedCount : (arenaHostState.questions.length || 10);
        const maxPossibleSpeedPoints = totalQ * 1000;

        const mappedParticipants = sorted.map((p, idx) => {
          const correctCount = p.correctCount !== undefined ? p.correctCount : (p.score > 0 ? Math.min(totalQ, Math.ceil(p.score / 1000 * totalQ)) : 0);
          const totalTimeSpentMs = p.totalTimeSpentMs || 0;
          const timeSpentSeconds = Math.max(1, Math.round(totalTimeSpentMs / 1000));

          const studentSpeedPoints = Math.min(maxPossibleSpeedPoints, p.rawSpeedPoints || p.score || 0);
          const accuracyScore = (correctCount / totalQ) * 80;
          const speedScore = maxPossibleSpeedPoints > 0 ? (studentSpeedPoints / maxPossibleSpeedPoints) * 20 : 0;
          const academicScore = Math.min(100, Math.round((accuracyScore + speedScore) * 100) / 100);

          return {
            mssv: p.mssv,
            student_name: p.name,
            score: academicScore,
            arena_points: p.score,
            rank: idx + 1,
            correct_count: correctCount,
            total_count: totalQ,
            time_spent_seconds: timeSpentSeconds,
            answers_json: p.answersHistory || {},
            is_official: true
          };
        });

        res = await callApi('saveArenaResults', {
          session_id: arenaHostState.sessionId,
          quiz_id: arenaHostState.quizId,
          results: mappedParticipants
        });
      }

      if (res && res.success) {
        arenaHostState.rewardsSaved = true;
        if (!isAutoSilent) {
          showToast('Đã chốt điểm và trao thưởng Xu/Điểm thành công!', 'success');
        }

        if (arenaHostState.channel) {
          arenaHostState.channel.send({
            type: 'broadcast',
            event: 'ARENA_REWARDS_SAVED',
            payload: {
              message: 'Phần thưởng Đấu trường đã được lưu vào hồ sơ cá nhân của bạn!',
              leaderboard: res.leaderboard || sorted
            }
          });
        }

        renderAdminArenaHostScreen();
      } else {
        if (!isAutoSilent) showToast((res && res.message) || 'Không thể chốt điểm Đấu trường!', 'error');
      }
    } catch (err) {
      console.error('[Save Arena Results Error]:', err);
      if (!isAutoSilent) showToast('Lỗi khi lưu kết quả: ' + (err.message || err.toString()), 'error');
    } finally {
      arenaHostState.isSaving = false;
      arenaHostState.savePromise = null;
      if (btnEl) setButtonLoading(btnEl, false);
    }
  };

  arenaHostState.savePromise = runSave();
  return arenaHostState.savePromise;
}

/**
 * Phóng to / thu gọn khung bục chiếu dành cho Admin (tương đương khung focus của Member)
 * @param {boolean|null} [forceOpen=null]
 */
export function adminToggleProjectorZoom(forceOpen = null) {
  if (!arenaHostState.channel) return;
  if (arenaHostState.status === 'QUESTION') {
    if (forceOpen === true) {
      clearArenaQuestionPeek('admin');
    } else if (forceOpen === false) {
      if (!getArenaCameraState('admin').isQuestionPeek) {
        toggleArenaQuestionPeek('admin');
      }
    } else {
      toggleArenaQuestionPeek('admin');
    }
    return;
  }

  arenaHostState.isProjectorZoomed = (forceOpen !== null)
    ? Boolean(forceOpen)
    : !arenaHostState.isProjectorZoomed;
  renderAdminArenaHostScreen();
}

/**
 * Xử lý nút Thu gọn / Xem lớp trên khung phóng to của Admin
 */
export function adminHandleToggleQuestionPeek() {
  if (arenaHostState.status === 'QUESTION') {
    toggleArenaQuestionPeek('admin');
    return;
  }
  arenaHostState.isProjectorZoomed = false;
  renderAdminArenaHostScreen();
}

/**
 * Render giao diện máy chiếu chính (Lớp Học 2D) dựa theo State cho tất cả các pha
 */
/**
 * Admin đổi phong cách (theme) của phòng Đấu trường và phát Broadcast cho cả lớp
 * @param {string} themeKey
 */
export function adminSetArenaTheme(themeKey) {
  const cleanKey = ARENA_THEMES.some((t) => t.id === themeKey) ? themeKey : 'auto';
  arenaHostState.themeKey = cleanKey;
  if (arenaHostState.sessionId) {
    try {
      localStorage.setItem(`bht_arena_theme_${arenaHostState.sessionId}`, cleanKey);
    } catch (e) { }
  }
  if (arenaHostState.channel) {
    try {
      arenaHostState.channel.track({ role: 'HOST', themeKey: cleanKey });
      arenaHostState.channel.send({
        type: 'broadcast',
        event: 'ARENA_THEME_CHANGE',
        payload: { themeKey: cleanKey }
      });
    } catch (e) { }
  }
  renderAdminArenaHostScreen();
}

export function renderAdminArenaHostScreen() {
  if (typeof document === 'undefined') return;
  const container = document.getElementById('admin-arena-host-container');
  if (!container) return;

  const totalQ = arenaHostState.questions.length;
  const currentQNum = arenaHostState.currentQuestionIndex + 1;
  const isLastQuestion = currentQNum >= totalQ;
  const participantsList = Array.from(arenaHostState.participants.values());
  const sortedLeaderboard = [...participantsList].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
  const soundActive = isSoundEnabled();
  const status = arenaHostState.status || 'LOBBY';
  const currentDur = arenaHostState.config.durationSec || 20;
  const currentTeamMode = arenaHostState.config.teamMode || 'off';
  const isPaused = arenaHostState.isPaused;

  const q = arenaHostState.questions[arenaHostState.currentQuestionIndex] || null;
  const correctIdx = q ? resolveQuestionCorrectIndex(q) : null;
  const questionForBoard = q
    ? { ...q, explanation: q.explanation || q.giaiThich || '' }
    : null;

  const answeredMap = {};
  arenaHostState.currentQuestionAnswers.forEach((val, key) => {
    answeredMap[key] = { choiceIndex: val.choiceIndex };
  });

  const answeredCount = arenaHostState.currentQuestionAnswers.size;
  const totalPlayers = participantsList.length;

  // TOP BAR CHUNG CHO MÁY CHIẾU ADMIN (NẰM TRONG FLOATING GLASS HUD)
  const topActionsHtml = `
    <div class="flex items-center gap-2.5 min-w-0">
      <div class="w-8 h-8 rounded-xl bg-accent text-canvas flex items-center justify-center font-bold text-sm shadow-md shrink-0">
        <i class="fa-solid fa-chalkboard-user"></i>
      </div>
      <div class="min-w-0">
        <h2 class="bht-heading-serif text-sm sm:text-base font-bold text-white tracking-tight truncate">
          Đấu Trường Giảng Đường 2.5D
        </h2>
        <p class="text-[10px] sm:text-[11px] text-white/65 font-mono truncate">
          ARENA_${escapeHTML(arenaHostState.sessionId)} • ${totalQ} Câu • ${totalPlayers} SV
        </p>
      </div>
      ${status === 'QUESTION' && isPaused ? `
        <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-mono font-bold animate-pulse shrink-0">
          <i class="fa-solid fa-pause mr-1"></i>TẠM DỪNG
        </span>
      ` : ''}
    </div>

    <div class="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-mono text-white/60 shrink-0" title="Phím tắt trình chiếu Host">
      <span><kbd class="px-1 py-0.5 rounded bg-white/10 text-white/90">Space</kbd> Tiếp/Chốt</span>
      <span class="text-white/25">•</span>
      <span><kbd class="px-1 py-0.5 rounded bg-white/10 text-white/90">P</kbd> Dừng</span>
      <span class="text-white/25">•</span>
      <span><kbd class="px-1 py-0.5 rounded bg-white/10 text-white/90">B</kbd> BXH</span>
      <span class="text-white/25">•</span>
      <span><kbd class="px-1 py-0.5 rounded bg-white/10 text-white/90">Z</kbd> Phóng</span>
      <span class="text-white/25">•</span>
      <span><kbd class="px-1 py-0.5 rounded bg-white/10 text-white/90">1-3</kbd> MC</span>
    </div>

    <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
      ${(status === 'QUESTION' || status === 'REVEAL') ? `
        <span class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-white/80 font-mono">
          <i class="fa-solid fa-check-double text-accent"></i> <span data-arena-host-top-locked>${answeredCount}/${Math.max(totalPlayers, 1)}</span> đã khóa
        </span>
      ` : ''}
      ${status === 'QUESTION' ? `
        <span id="host-arena-timer" class="px-2.5 py-1 rounded-lg bg-accent/15 border border-accent/40 text-accent font-mono font-extrabold text-xs">
          ${isPaused ? 'PAUSE' : `${arenaHostState.timeRemainingSec}s`}
        </span>
      ` : ''}
      <select
        data-action="host-set-arena-theme"
        aria-label="Chọn phong cách Đấu trường"
        title="Đổi phong cách Đấu trường"
        class="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-medium text-white/90 focus:outline-none cursor-pointer"
      >
        ${ARENA_THEMES.map((t) => `<option value="${escapeHTML(t.id)}" class="bg-[#0e1418] text-white" ${arenaHostState.themeKey === t.id ? 'selected' : ''}>${escapeHTML(t.icon)} ${escapeHTML(t.label)}</option>`).join('')}
      </select>
      <button
        type="button"
        data-action="host-toggle-sound"
        class="bht-btn bht-btn-ghost text-white/75 hover:text-white bht-btn-xs font-mono px-2 py-1.5"
        title="Bật/Tắt Âm thanh"
      >
        <i class="fa-solid ${soundActive ? 'fa-volume-high text-emerald-400' : 'fa-volume-xmark text-white/40'}"></i>
      </button>
      <button
        type="button"
        data-action="close-admin-arena-host"
        class="bht-btn bht-btn-ghost text-white/75 hover:text-white bht-btn-xs px-2 py-1.5"
      >
        <i class="fa-solid fa-xmark mr-1"></i><span class="hidden sm:inline">Thoát</span>
      </button>
    </div>
  `;

  // BOTTOM CONTROLS THEO TỪNG PHA
  let bottomSlotHtml = '';

  if (status === 'LOBBY') {
    const kickChipsHtml = participantsList.length > 0
      ? `
        <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10 max-h-20 overflow-y-auto">
          <span class="text-[11px] font-mono text-white/50 mr-1">Trong lớp (${participantsList.length}):</span>
          ${participantsList.map(p => `
            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/10 text-white text-[11px] border border-white/10">
              <span>${renderMascotSvg(p.avatar, { size: 16, sitting: false })}</span>
              <span class="truncate max-w-[110px]">${escapeHTML(p.name)}</span>
              <button
                type="button"
                data-action="host-kick-member"
                data-mssv="${escapeHTML(p.mssv)}"
                title="Mời thí sinh ${escapeHTML(p.mssv)} rời phòng"
                class="text-white/40 hover:text-rose-400 ml-0.5 transition-colors"
              >
                <i class="fa-solid fa-xmark text-[10px]"></i>
              </button>
            </span>
          `).join('')}
        </div>
      `
      : '';

    bottomSlotHtml = `
      <div class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2.5">
          <div class="flex flex-wrap items-center gap-2.5 text-xs text-white/80">
            <div class="flex items-center gap-1.5 font-mono">
              <i class="fa-solid fa-stopwatch text-accent"></i>
              <span class="hidden sm:inline">Thời gian:</span>
              <div class="inline-flex rounded-lg bg-black/30 p-0.5 border border-white/10">
                ${[10, 15, 20, 30].map(sec => `
                  <button
                    type="button"
                    data-action="host-set-duration"
                    data-duration="${sec}"
                    class="px-2 py-1 rounded-md font-mono text-[11px] font-bold transition-all ${currentDur === sec ? 'bg-accent text-canvas shadow-xs' : 'text-white/60 hover:text-white'}"
                  >
                    ${sec}s
                  </button>
                `).join('')}
              </div>
            </div>

            <button
              type="button"
              data-action="host-toggle-streak-bonus"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${arenaHostState.config.enableStreakBonus ? 'border-amber-400/40 text-amber-300 bg-amber-400/10' : 'border-white/10 text-white/40'} font-mono text-[11px]"
            >
              <i class="fa-solid fa-fire"></i>
              <span>Chuỗi: ${arenaHostState.config.enableStreakBonus ? 'Bật' : 'Tắt'}</span>
            </button>

            <div class="flex items-center gap-1.5 font-mono">
              <i class="fa-solid fa-people-group text-emerald-400"></i>
              <span class="hidden sm:inline">Đội:</span>
              <div class="inline-flex rounded-lg bg-black/30 p-0.5 border border-white/10">
                ${[
                  { id: 'off', label: 'Tắt' },
                  { id: '2teams', label: '2 Đội' },
                  { id: '3rows', label: '3 Dãy bàn' }
                ].map(tm => `
                  <button
                    type="button"
                    data-action="admin-set-arena-team-mode"
                    data-team-mode="${tm.id}"
                    class="px-2 py-1 rounded-md font-mono text-[11px] font-bold transition-all ${currentTeamMode === tm.id ? 'bg-emerald-500 text-canvas shadow-xs' : 'text-white/60 hover:text-white'}"
                  >
                    ${tm.label}
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <button
            type="button"
            data-action="host-start-first-question"
            class="bht-btn bht-btn-primary bht-btn-sm sm:bht-btn-md px-5 font-bold text-xs sm:text-sm bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white shadow-xl active:scale-95 transition-all"
          >
            <i class="fa-solid fa-play mr-1.5"></i> BẮT ĐẦU (${currentDur}s/câu)
          </button>
        </div>
        ${kickChipsHtml}
      </div>
    `;
  } else if (status === 'QUESTION') {
    bottomSlotHtml = `
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <span class="text-xs text-white/75 font-mono">
          <i class="fa-solid fa-lock text-accent mr-1"></i> <span data-arena-host-bottom-locked>${answeredCount}/${Math.max(totalPlayers, 1)}</span> thí sinh đã khóa đáp án
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            data-action="arena-host-remind"
            class="bht-btn bht-btn-ghost bht-btn-sm font-bold text-amber-300 border border-amber-400/30 hover:bg-amber-500/15"
            title="Nhắc cả lớp tập trung"
          >
            <i class="fa-solid fa-bell mr-1.5"></i> Nhắc lớp
          </button>
          <button
            type="button"
            data-action="arena-host-announce-time"
            class="bht-btn bht-btn-ghost bht-btn-sm font-bold text-sky-300 border border-sky-400/30 hover:bg-sky-500/15"
          >
            <i class="fa-solid fa-bullhorn mr-1.5"></i> Hô giờ
          </button>
          <button
            type="button"
            data-action="host-toggle-pause"
            class="bht-btn bht-btn-ghost bht-btn-sm font-bold text-white border border-white/20 hover:bg-white/10"
          >
            <i class="fa-solid ${isPaused ? 'fa-play text-emerald-400' : 'fa-pause text-amber-400'} mr-1.5"></i>
            <span>${isPaused ? 'Tiếp tục' : 'Tạm dừng'}</span>
          </button>
          <button
            type="button"
            data-action="host-lock-and-reveal"
            class="bht-btn bht-btn-ghost bht-btn-sm font-bold text-amber-300 border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/30"
          >
            <i class="fa-solid fa-lock mr-1.5"></i> Khóa & Mở Đáp Án
          </button>
        </div>
      </div>
    `;
  } else if (status === 'REVEAL') {
    bottomSlotHtml = `
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <span class="text-xs text-emerald-400 font-bold">
          <i class="fa-solid fa-circle-check mr-1"></i> Đã công bố kết quả câu ${currentQNum}/${totalQ} — Xem đáp án lật ngửa trên bàn học
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            data-action="arena-host-explain"
            class="bht-btn bht-btn-ghost bht-btn-sm font-bold text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/15"
          >
            <i class="fa-solid fa-lightbulb mr-1.5"></i> Giải thích
          </button>
          <button
            type="button"
            data-action="host-view-leaderboard"
            class="bht-btn bht-btn-ghost bht-btn-sm font-bold text-white border border-white/25 bg-white/10 hover:bg-white/20"
          >
            <i class="fa-solid fa-ranking-star mr-1.5"></i> Bảng Xếp Hạng
          </button>
          <button
            type="button"
            data-action="${(currentQNum >= totalQ) ? 'host-finish-game' : 'host-start-next-question'}"
            class="bht-btn bht-btn-primary bht-btn-sm font-bold bg-accent text-canvas hover:brightness-110 shadow-lg"
          >
            <i class="fa-solid ${isLastQuestion ? 'fa-trophy' : 'fa-forward-step'} mr-1.5"></i>
            <span>${isLastQuestion ? 'Vinh Danh Chung Cuộc 🏆' : 'Câu Tiếp Theo ⏭'}</span>
          </button>
        </div>
      </div>
    `;
  } else if (status === 'LEADERBOARD') {
    bottomSlotHtml = `
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <span class="text-xs text-white/75 font-mono">
          Bảng xếp hạng sau câu ${currentQNum}/${totalQ} • Chính xác & tốc độ
        </span>
        <button
          type="button"
          data-action="${isLastQuestion ? 'host-finish-game' : 'host-start-next-question'}"
          class="bht-btn bht-btn-primary bht-btn-sm font-bold bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-xl"
        >
          <i class="fa-solid ${isLastQuestion ? 'fa-trophy' : 'fa-forward-step'} mr-1.5"></i>
          <span>${isLastQuestion ? 'Vinh Danh Chung Cuộc 🏆' : 'Câu Hỏi Tiếp Theo ⏭'}</span>
        </button>
      </div>
    `;
  } else if (status === 'PODIUM') {
    bottomSlotHtml = `
      <div class="flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex items-center gap-2 text-xs sm:text-sm text-amber-200 font-semibold">
          <i class="fa-solid fa-trophy text-amber-400"></i>
          <span>Trận đấu đã kết thúc! Kiểm tra bảng vàng và lưu thưởng cho cả lớp.</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-action="host-save-arena-rewards"
            class="bht-btn bht-btn-primary bht-btn-sm font-bold px-4 shadow-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-canvas active:scale-95 transition-all"
            ${arenaHostState.rewardsSaved ? 'disabled' : ''}
          >
            <i class="fa-solid ${arenaHostState.rewardsSaved ? 'fa-circle-check text-emerald-800' : 'fa-gift'} mr-1.5"></i>
            <span>${arenaHostState.rewardsSaved ? 'Đã Trao Thưởng' : 'Lưu & Trao Thưởng'}</span>
          </button>
          <button
            type="button"
            data-action="close-admin-arena-host"
            class="bht-btn bht-btn-ghost bht-btn-sm font-bold px-4 text-white border border-white/25 bg-white/10 hover:bg-white/20"
          >
            <i class="fa-solid fa-xmark mr-1.5"></i> Đóng Phòng
          </button>
        </div>
      </div>
    `;
  }

  const focusKey = `${arenaHostState.roomId || arenaHostState.sessionId || ''}_${arenaHostState.currentQuestionIndex || 0}_${status}`;
  const isFocusVisible = status === 'QUESTION' || Boolean(arenaHostState.isProjectorZoomed);
  const skipFocusAnimation = Boolean(isFocusVisible && arenaHostState.lastAnimatedFocusKey === focusKey);
  if (isFocusVisible) {
    arenaHostState.lastAnimatedFocusKey = focusKey;
  }

  const answerDistribution = status === 'REVEAL'
    ? computeArenaAnswerDistribution(arenaHostState.revealedAnswersMap, arenaHostState.currentQuestionAnswers, correctIdx)
    : null;
  const podiumAwards = status === 'PODIUM'
    ? computeArenaPodiumAwards(participantsList)
    : null;

  container.innerHTML = renderClassroom2D({
    status,
    role: 'admin',
    roomTitle: `Đấu Trường • ${arenaHostState.sessionId || 'LIVE'}`,
    questionIndex: arenaHostState.currentQuestionIndex,
    totalQuestions: totalQ,
    question: questionForBoard,
    timeRemainingSec: arenaHostState.timeRemainingSec,
    durationSec: currentDur,
    isPaused,
    correctIndex: status === 'REVEAL' ? correctIdx : null,
    participants: participantsList,
    answeredMap,
    answeredCount,
    revealedAnswersMap: arenaHostState.revealedAnswersMap,
    reactionsMap: arenaHostState.reactionsMap,
    leaderboard: sortedLeaderboard,
    currentMssv: '',
    allowSeatSelect: false,
    teacherMood: arenaHostState.teacherMoodOverride,
    mcActionBanner: arenaHostState.mcActionBanner,
    leaderboardOverlay: arenaHostState.leaderboardOverlay,
    cameraState: getArenaCameraState('admin'),
    showQuestionFocusInReveal: status === 'REVEAL' && Boolean(arenaHostState.isProjectorZoomed),
    isProjectorZoomed: Boolean(arenaHostState.isProjectorZoomed),
    skipFocusAnimation,
    topActionsHtml,
    bottomSlotHtml,
    themeKey: arenaHostState.themeKey || 'auto',
    teamMode: currentTeamMode,
    answerDistribution,
    podiumAwards,
    campaigns: appState.campaigns || []
  });

  syncArenaCameraDom('admin');

  const shellEl = container.querySelector('.bht-arena-shell');
  if (shellEl) {
    const sec = Math.max(0, Number(arenaHostState.timeRemainingSec) || 0);
    const isUrgent5s = status === 'QUESTION' && !isPaused && sec > 0 && sec <= 5;
    shellEl.classList.toggle('is-urgent-5s', isUrgent5s);
  }
}
