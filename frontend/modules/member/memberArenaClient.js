/**
 * MODULE CLIENT ĐẤU TRƯỜNG REALTIME 2.5D (MEMBER ARENA CLIENT)
 * Tách từ frontend/modules/member/memberQuiz.js để giữ mỗi module gọn nhẹ.
 */

import { callApi, getSupabaseClient } from '../../services/api.js';
import { ensureStylesheetLoaded } from '../../services/viewLoader.js';
import { escapeHTML, isIdEqual } from '../../utils/dom.js';
import { showToast, showGlobalLoading, hideGlobalLoading } from '../ui.js';
import {
  ARENA_MASCOTS,
  getMemberArenaAvatar,
  getMemberArenaAvatarIcon,
  getMemberArenaAvatarLabel,
  renderRealtimeArenaLobbyCard
} from '../templates/quizTemplates.js';
import {
  ARENA_REACTIONS,
  renderClassroom2D,
  renderMascotSvg,
  normalizeMascotId,
  resolveArenaTheme,
  computeArenaTeamStandings
} from '../templates/arenaClassroomTemplates.js';
import {
  syncArenaCameraDom,
  resetArenaCamera,
  clearArenaQuestionPeek,
  toggleArenaQuestionPeek,
  getArenaCameraState,
  setArenaLeaderboardOpen
} from '../arenaCamera.js';
import { appState } from '../store.js';
import {
  playTing,
  playBuzz,
  playTick,
  playFanfare,
  playClassBell,
  playRaiseHand,
  playReminderChime,
  playSoftClick,
  playArenaReactionSound,
  playStreakChime,
  playDrumroll,
  isSoundEnabled,
  toggleSound
} from '../../utils/sound.js';

var _arenaMemberBridge = {
  getUser: () => appState.user,
  switchSubTab: () => {},
  getDetailSessionId: () => appState.activeDetailSessionId
};
export function setArenaMemberBridge(bridge = {}) {
  _arenaMemberBridge = { ..._arenaMemberBridge, ...bridge };
}
function getCurrentMemberUser() { return _arenaMemberBridge.getUser(); }
function switchMemberSessionSubTab(tab) { return _arenaMemberBridge.switchSubTab(tab); }
function getCurrentMemberDetailSessionId() { return _arenaMemberBridge.getDetailSessionId(); }

var _arenaActiveQuizRef = null;
export function setArenaActiveQuizRef(quiz) {
  _arenaActiveQuizRef = quiz || null;
}
export function getArenaActiveQuizRef() {
  return _arenaActiveQuizRef;
}

// ====================================================================
// PHÂN HỆ ĐẤU TRƯỜNG TRẮC NGHIỆM REALTIME (REALTIME QUIZ ARENA)
// Sử dụng Supabase Realtime Broadcast / Presence cho 30-50 thành viên
// Tuân thủ nghiêm ngặt ui-design-rule.md (Editorial Academic Studio)
// ====================================================================

export {
  ARENA_MASCOTS,
  getMemberArenaAvatar,
  getMemberArenaAvatarIcon,
  getMemberArenaAvatarLabel
};

/**
 * Chọn avatar linh vật mới (hỗ trợ cả trước trận và trong phòng chờ)
 * @param {string} avatarId
 */
export function setMemberArenaAvatar(avatarId) {
  const normalized = normalizeMascotId(avatarId);
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem('bht_arena_avatar', normalized);
  }

  // Cập nhật ngay avatar cục bộ trong participants & leaderboard để ghế ngồi 2D phản hồi tức thì
  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : 'GUEST';
  const name = (user && user.full_name) ? String(user.full_name).trim() : mssv;

  if (Array.isArray(realtimeArenaState.participants) && realtimeArenaState.participants.length > 0) {
    realtimeArenaState.participants = realtimeArenaState.participants.map((p) => (
      String(p && p.mssv || '').trim().toUpperCase() === mssv
        ? { ...p, avatar: normalized }
        : p
    ));
  }
  if (Array.isArray(realtimeArenaState.leaderboard) && realtimeArenaState.leaderboard.length > 0) {
    realtimeArenaState.leaderboard = realtimeArenaState.leaderboard.map((entry) => (
      String(entry && entry.mssv || '').trim().toUpperCase() === mssv
        ? { ...entry, avatar: normalized }
        : entry
    ));
  }

  // Nếu đang kết nối kênh Realtime Presence, phát cập nhật ngay lên máy chiếu Admin & lớp học 2D
  if (realtimeArenaChannel && realtimeArenaState.isConnected) {
    try {
      realtimeArenaChannel.track({
        mssv,
        name,
        avatar: normalized,
        seatIndex: Number.isInteger(realtimeArenaState.mySeatIndex) ? realtimeArenaState.mySeatIndex : 0,
        joinedAt: realtimeArenaState.joinedAt || new Date().toISOString()
      });
    } catch (e) {
      console.warn('Lỗi khi update presence avatar:', e);
    }
  }

  renderRealtimeArenaUI();
}

/**
 * Bật/tắt âm thanh Đấu trường phía Member
 */
export function memberToggleArenaSound() {
  const isEnabled = toggleSound();
  renderRealtimeArenaUI();
  showToast(`Âm thanh Đấu trường: ${isEnabled ? 'BẬT 🔔' : 'TẮT 🔇'}`, 'info');
}

/**
 * Phóng to khung bục chiếu (khi Member bấm trực tiếp vào bục chiếu 2D)
 */
export function memberOpenProjectorZoom() {
  if (!realtimeArenaState.isConnected) return;
  if (realtimeArenaState.revealedResult) {
    realtimeArenaState.revealHoldClosed = false;
    renderRealtimeArenaUI();
    return;
  }
  if (realtimeArenaState.currentQuestion) {
    clearArenaQuestionPeek('member');
  }
}

/**
 * Xử lý nút Xem lớp / Thu gọn trên khung phóng to phía Member
 */
export function memberHandleToggleQuestionPeek() {
  if (!realtimeArenaState.isConnected) return;
  if (realtimeArenaState.revealedResult) {
    realtimeArenaState.revealHoldClosed = true;
    renderRealtimeArenaUI();
    return;
  }
  toggleArenaQuestionPeek('member');
}

export let realtimeArenaChannel = null;
export let realtimeArenaState = {
  roomId: null,
  sessionId: null,
  quizId: null,
  isConnected: false,
  isPaused: false,
  currentQuestion: null,
  currentQuestionIndex: 0,
  totalQuestions: 0,
  durationSec: 20,
  questionEndsAt: null,
  enableStreakBonus: true,
  timeRemainingSec: 0,
  timerInterval: null,
  selectedAnswerIndex: null,
  answeredCount: 0,
  answeredParticipants: [],
  revealedResult: null,
  leaderboard: [],
  totalScore: 0,
  streak: 0,
  maxStreak: 0,
  lastPoints: 0,
  lastCorrect: null,
  isFinished: false,
  isShowingLeaderboard: false,
  rewardsSaved: false,
  correctCount: 0,
  totalTimeSpentMs: 0,
  rawSpeedPoints: 0,
  mySeatIndex: null,
  joinedAt: null,
  participants: [],
  answeredMap: {},
  revealedAnswersMap: {},
  reactionsMap: {},
  mcActionBanner: null,
  mcActionTimer: null,
  teacherMoodOverride: null,
  leaderboardOverlay: { visible: false, remainingSec: 12, totalSec: 12 },
  leaderboardOverlayTimer: null,
  leaderboardDelayTimer: null,
  revealHoldClosed: false,
  revealHoldTimer: null,
  lastAnimatedFocusKey: '',
  themeKey: 'auto',
  teamMode: 'off',
  podiumAwards: null
};

export function isMemberInRealtimeArena() {
  return Boolean(realtimeArenaState && realtimeArenaState.isConnected);
}

const arenaReactionTimeouts = new Map();
const arenaPendingRetryTimers = new Map();

function getPendingArenaAnswersKey(mssv) {
  return `bht_arena_pending_answers_${String(mssv || 'GUEST').trim().toUpperCase()}`;
}

function readPendingArenaAnswers(mssv) {
  if (typeof localStorage === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(getPendingArenaAnswersKey(mssv)) || '{}');
  } catch (e) {
    return {};
  }
}

export function savePendingArenaAnswerLocal(mssv, roomId, questionIndex, record) {
  if (typeof localStorage === 'undefined') return;
  try {
    const map = readPendingArenaAnswers(mssv);
    const key = `${roomId || 'local'}_${questionIndex}`;
    map[key] = { ...record, synced: false, updatedAt: Date.now() };
    localStorage.setItem(getPendingArenaAnswersKey(mssv), JSON.stringify(map));
  } catch (e) {}
}

function markPendingArenaAnswerSynced(mssv, roomId, questionIndex) {
  if (typeof localStorage === 'undefined') return;
  try {
    const map = readPendingArenaAnswers(mssv);
    const key = `${roomId || 'local'}_${questionIndex}`;
    if (map[key]) {
      map[key].synced = true;
      localStorage.setItem(getPendingArenaAnswersKey(mssv), JSON.stringify(map));
    }
  } catch (e) {}
}

/**
 * Xóa toàn bộ đáp án chờ gửi thuộc các phòng khác phòng hiện tại (phòng cũ đã bị xóa/reset)
 */
function purgeStaleArenaAnswers(mssv, keepRoomId) {
  if (typeof localStorage === 'undefined') return;
  try {
    const map = readPendingArenaAnswers(mssv);
    Object.keys(map).forEach((k) => {
      const item = map[k];
      if (!item || String(item.room_id) !== String(keepRoomId)) delete map[k];
    });
    localStorage.setItem(getPendingArenaAnswersKey(mssv), JSON.stringify(map));
  } catch (e) {}
}

/** Độ lệch đồng hồ thiết bị so với máy Host (ms): hostNow - Date.now() */
let arenaClockOffsetMs = 0;
function arenaNow() {
  return Date.now() + arenaClockOffsetMs;
}

/**
 * Tự phục hồi khi upsert bị từ chối do room_id cũ (23503) / RLS: lấy room_id mới và gửi lại 1 lần
 */
async function recoverArenaAnswerRoom(record, apiCaller) {
  if (!record || record._recovered) return false;
  const sid = realtimeArenaState.sessionId;
  if (!sid) return false;
  try {
    const res = await apiCaller('getArenaRoomState', { session_id: sid, mssv: record.mssv }, { skipCache: true });
    const room = res && res.room;
    if (!room || !room.id) return false;
    purgeStaleArenaAnswers(record.mssv, room.id);
    const phase = String(room.phase || '').toUpperCase();
    if (String(room.id) === String(record.room_id) || phase !== 'QUESTION') return false;
    realtimeArenaState.roomId = room.id;
    const retry = { ...record, room_id: room.id, _recovered: true };
    savePendingArenaAnswerLocal(record.mssv, room.id, retry.question_index, retry);
    return submitArenaAnswerWithRetry(retry, 3, apiCaller);
  } catch (e) {
    return false;
  }
}

export async function submitArenaAnswerWithRetry(record, attempt = 0, apiCaller = callApi) {
  if (!record || !record.room_id) return false;
  const endsAtMs = record.ends_at ? new Date(record.ends_at).getTime() : NaN;
  if (!Number.isNaN(endsAtMs) && arenaNow() > endsAtMs + 5000) {
    markPendingArenaAnswerSynced(record.mssv, record.room_id, record.question_index);
    return false;
  }

  try {
    const res = await apiCaller('submitArenaAnswer', record, { skipCache: true });
    if (res && res.success !== false) {
      markPendingArenaAnswerSynced(record.mssv, record.room_id, record.question_index);
      return true;
    }
    // Lỗi nghiệp vụ / RLS / room cũ: đánh dấu đã xử lý, thử tự phục hồi room_id mới 1 lần
    if (res && res.nonRetryable) {
      markPendingArenaAnswerSynced(record.mssv, record.room_id, record.question_index);
      if (res.errorCode !== 'ARENA_ANSWER_EXPIRED') {
        return recoverArenaAnswerRoom(record, apiCaller);
      }
      return false;
    }
  } catch (err) {
    const errMsg = String((err && err.message) || err || '');
    const errCode = String((err && err.code) || '');
    if (errCode === '42501' || errCode === 'P0001' || errCode === '23503' || /row-level security|policy|quá thời gian|foreign key/i.test(errMsg)) {
      markPendingArenaAnswerSynced(record.mssv, record.room_id, record.question_index);
      return recoverArenaAnswerRoom(record, apiCaller);
    }
    if (attempt >= 2) console.warn(`[Arena Upsert Retry #${attempt + 1}]:`, errMsg);
  }

  if (attempt < 3) {
    const delayMs = 1000 * Math.pow(2, attempt); // 1s, 2s, 4s
    const timerKey = `${record.room_id}_${record.question_index}_${record.mssv}`;
    if (arenaPendingRetryTimers.has(timerKey)) {
      clearTimeout(arenaPendingRetryTimers.get(timerKey));
    }
    const tid = setTimeout(() => {
      arenaPendingRetryTimers.delete(timerKey);
      submitArenaAnswerWithRetry(record, attempt + 1, apiCaller);
    }, delayMs);
    arenaPendingRetryTimers.set(timerKey, tid);
  }
  return false;
}

export async function flushPendingArenaAnswers(mssv, apiCaller = callApi) {
  const map = readPendingArenaAnswers(mssv);
  const entries = Object.values(map).filter(item => item && !item.synced && item.room_id);
  for (const item of entries) {
    await submitArenaAnswerWithRetry(item, 0, apiCaller);
  }
}

/**
 * Đọc trạng thái phòng từ bảng realtime_quiz_rooms để nhảy đúng câu sau F5 / rớt mạng
 */
export async function syncMemberRoomFromDb(sessionId, mssv, apiCaller = callApi) {
  if (!sessionId) return null;
  try {
    const res = await apiCaller('getArenaRoomState', { session_id: sessionId, mssv }, { skipCache: true });
    const room = res && res.room;
    if (!room || !room.id) return null;

    realtimeArenaState.roomId = room.id;
    const phase = String(room.phase || 'LOBBY').toUpperCase();
    const roomStatus = String(room.status || '').toLowerCase();
    const qIdx = Number(room.current_question_index) || 0;

    // Không tự nhảy vào màn Xếp hạng/Podium từ bản ghi phòng cũ đã kết thúc trên DB;
    // giữ thí sinh ở LOBBY chờ tín hiệu live từ Host.
    if (roomStatus === 'completed' || phase === 'PODIUM' || room.rewards_finalized) {
      realtimeArenaState.isFinished = false;
      realtimeArenaState.isShowingLeaderboard = false;
      return room;
    }

    if (phase === 'QUESTION') {
      let questions = [];
      if (getArenaActiveQuizRef() && getArenaActiveQuizRef().questions_json) {
        questions = typeof getArenaActiveQuizRef().questions_json === 'string'
          ? JSON.parse(getArenaActiveQuizRef().questions_json)
          : getArenaActiveQuizRef().questions_json;
      } else {
        try {
          const quizRes = await apiCaller('getQuizBySession', { session_id: sessionId }, { skipCache: true });
          const qObj = quizRes && (quizRes.quiz || quizRes.data);
          if (qObj && qObj.questions_json) {
            questions = typeof qObj.questions_json === 'string'
              ? JSON.parse(qObj.questions_json)
              : qObj.questions_json;
          }
        } catch (e) {}
      }

      const activeQ = Array.isArray(questions) ? questions[qIdx] : null;
      if (activeQ) {
        const serverNowMs = res && res.server_now ? new Date(res.server_now).getTime() : NaN;
        handleArenaReceiveQuestion({
          roomId: room.id,
          question: activeQ,
          questionIndex: qIdx,
          totalQuestions: questions.length,
          durationSec: Number(room.duration_sec) || 20,
          endsAt: room.question_ends_at || null,
          hostNow: !Number.isNaN(serverNowMs) ? serverNowMs : undefined,
          fromDbSync: true
        });

        // Phục hồi lựa chọn từ DB hoặc localStorage nếu đã chọn trước khi F5
        const myDbAns = res && res.my_answer;
        const localMap = readPendingArenaAnswers(mssv);
        const localAns = localMap[`${room.id}_${qIdx}`];
        const restoredChoice = (myDbAns && myDbAns.choice_index !== undefined)
          ? Number(myDbAns.choice_index)
          : (localAns && localAns.choice_index !== undefined ? Number(localAns.choice_index) : null);

        if (restoredChoice !== null && !Number.isNaN(restoredChoice)) {
          realtimeArenaState.selectedAnswerIndex = restoredChoice;
          if (!realtimeArenaState.answeredMap) realtimeArenaState.answeredMap = {};
          realtimeArenaState.answeredMap[mssv] = { choiceIndex: restoredChoice };
          renderRealtimeArenaUI();
        }
      }
    }

    await flushPendingArenaAnswers(mssv, apiCaller);
    return room;
  } catch (e) {
    console.warn('[Arena Sync Room From DB Warning]:', e);
    return null;
  }
}

/**
 * Tìm chỉ số ghế trống nhỏ nhất trong lớp học 2D
 * @param {Array} participants
 * @param {string} excludeMssv
 * @returns {number}
 */
function findLowestAvailableSeat(participants = [], excludeMssv = '') {
  const myNorm = String(excludeMssv || '').trim().toUpperCase();
  const occupied = new Set();
  (participants || []).forEach((p) => {
    if (!p) return;
    const pMssv = String(p.mssv || '').trim().toUpperCase();
    if (myNorm && pMssv === myNorm) return;
    const idx = Number(p.seatIndex);
    if (Number.isInteger(idx) && idx >= 0) {
      occupied.add(idx);
    }
  });
  let cursor = 0;
  while (occupied.has(cursor) && cursor < 200) cursor++;
  return cursor;
}

/**
 * Đồng bộ điểm & chuỗi thắng từ bảng xếp hạng vào danh sách thí sinh trong lớp
 */
function syncLeaderboardToParticipants() {
  const board = realtimeArenaState.leaderboard || [];
  if (!board.length || !realtimeArenaState.participants.length) return;
  const byMssv = new Map();
  board.forEach((entry) => {
    if (entry && entry.mssv) {
      byMssv.set(String(entry.mssv).trim().toUpperCase(), entry);
    }
  });
  realtimeArenaState.participants = realtimeArenaState.participants.map((p) => {
    const entry = byMssv.get(String(p.mssv || '').trim().toUpperCase());
    if (!entry) return p;
    return {
      ...p,
      score: Number(entry.score) || 0,
      streak: Number(entry.streak) || 0
    };
  });
}

/**
 * Cập nhật đồng hồ đếm ngược trên DOM mà không cần render lại toàn bộ lớp học 2D
 */
function updateArenaTimerDOM() {
  if (typeof document === 'undefined') return;
  const remaining = Math.max(0, Number(realtimeArenaState.timeRemainingSec) || 0);
  const duration = Math.max(1, Number(realtimeArenaState.durationSec) || 20);
  const pct = Math.max(0, Math.min(100, Math.round((remaining / duration) * 100)));

  const timerEl = document.getElementById('arena-countdown-timer');
  if (timerEl) timerEl.textContent = `${remaining}s`;

  const board = document.querySelector('#realtime-arena-container .bht-classroom-blackboard');
  if (board) {
    const boardTimer = board.querySelector('.font-mono.font-black.text-sm');
    if (boardTimer) boardTimer.textContent = `${remaining}s`;
    const bar = board.querySelector('[style*="width:"]');
    if (bar) bar.style.width = `${pct}%`;
  }

  const focusTimer = document.querySelector('[data-arena-focus-timer="member"] span');
  if (focusTimer) focusTimer.textContent = `${remaining}s`;
  const focusBar = document.querySelector('[data-arena-focus-progress="member"]');
  if (focusBar) focusBar.style.width = `${pct}%`;
  const peekBtn = document.querySelector('#realtime-arena-container .bht-arena-peek-pill button');
  if (peekBtn) peekBtn.innerHTML = `<i class="fa-solid fa-expand mr-1.5"></i> Hiện Khung Câu Hỏi (${remaining}s)`;

  const isActiveQuestion = Boolean(
    realtimeArenaState.currentQuestion
    && !realtimeArenaState.revealedResult
    && !realtimeArenaState.isPaused
    && !realtimeArenaState.isFinished
    && !realtimeArenaState.isShowingLeaderboard
  );
  const isUrgent5s = isActiveQuestion && remaining > 0 && remaining <= 5;
  const arenaShell = document.querySelector(
    '#member-realtime-arena-container .bht-arena-shell, #realtime-arena-container .bht-arena-shell, [data-arena-shell="member"]'
  );
  if (arenaShell) {
    arenaShell.classList.toggle('is-urgent-5s', isUrgent5s);
  }
}

/**
 * Chọn chỗ ngồi trống trong phòng chờ lớp học 2D
 * @param {number|string} seatIndex
 */
export function selectMemberArenaSeat(seatIndex) {
  if (!realtimeArenaChannel || !realtimeArenaState.isConnected) return;
  if (realtimeArenaState.currentQuestion || realtimeArenaState.isFinished || realtimeArenaState.isShowingLeaderboard) {
    showToast('Chỉ có thể đổi chỗ ngồi khi đang ở phòng chờ!', 'info');
    return;
  }

  const idx = Number(seatIndex);
  if (!Number.isInteger(idx) || idx < 0) return;

  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : 'GUEST';
  const name = (user && user.full_name) ? String(user.full_name).trim() : mssv;
  const avatar = getMemberArenaAvatar();

  const takenByOther = (realtimeArenaState.participants || []).some((p) => {
    const pMssv = String(p.mssv || '').trim().toUpperCase();
    return pMssv !== mssv && Number(p.seatIndex) === idx;
  });

  if (takenByOther) {
    showToast('Chỗ ngồi này đã có bạn khác chọn rồi!', 'warn');
    return;
  }

  realtimeArenaState.mySeatIndex = idx;
  realtimeArenaState.participants = (realtimeArenaState.participants || []).map((p) => {
    if (String(p.mssv || '').trim().toUpperCase() === mssv) {
      return { ...p, seatIndex: idx };
    }
    return p;
  });

  try {
    realtimeArenaChannel.track({
      mssv,
      name,
      avatar,
      seatIndex: idx,
      joinedAt: realtimeArenaState.joinedAt || new Date().toISOString()
    });
  } catch (e) {
    console.warn('[Arena Select Seat Error]:', e);
  }

  renderRealtimeArenaUI();
}

let lastMemberReactionSentAt = 0;

const REACTION_COOLDOWN_MS = 5000;
let reactionCooldownTimer = null;
let arenaReactionRenderBatchTimer = null;

function scheduleMemberReactionRender() {
  if (arenaReactionRenderBatchTimer) return;
  arenaReactionRenderBatchTimer = setTimeout(() => {
    arenaReactionRenderBatchTimer = null;
    if (realtimeArenaState.isConnected) {
      renderRealtimeArenaUI();
    }
  }, 120);
}

function syncReactionButtonsCooldownDOM() {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  const remainingMs = Math.max(0, REACTION_COOLDOWN_MS - (Date.now() - lastMemberReactionSentAt));
  const remainingSec = Math.ceil(remainingMs / 1000);
  const progressPct = Math.max(0, Math.min(100, Math.round((remainingMs / REACTION_COOLDOWN_MS) * 100)));

  document.querySelectorAll('[data-action="member-send-arena-reaction"]').forEach((btn) => {
    const cooling = remainingMs > 0;
    btn.disabled = cooling;
    btn.classList.toggle('opacity-70', cooling);
    btn.classList.toggle('cursor-not-allowed', cooling);
    btn.style.setProperty('--cd-progress', `${progressPct}%`);

    const circleEl = btn.querySelector('.bht-reaction-circle');
    if (circleEl) {
      circleEl.classList.toggle('is-cooling', cooling);
    }
    const numEl = btn.querySelector('.bht-reaction-cd-num');
    if (numEl) {
      numEl.textContent = cooling ? String(remainingSec) : '';
    }
  });
}

function startReactionCooldownTimer() {
  if (reactionCooldownTimer) {
    clearInterval(reactionCooldownTimer);
    reactionCooldownTimer = null;
  }
  syncReactionButtonsCooldownDOM();
  reactionCooldownTimer = setInterval(() => {
    const remainingMs = REACTION_COOLDOWN_MS - (Date.now() - lastMemberReactionSentAt);
    syncReactionButtonsCooldownDOM();
    if (remainingMs <= 0) {
      clearInterval(reactionCooldownTimer);
      reactionCooldownTimer = null;
    }
  }, 100);
}

/**
 * Gửi cảm xúc tương tác (4 cảm xúc từ ARENA_REACTIONS) lên lớp học 2D
 * Giới hạn hồi chiêu 5 giây/lần để tránh spam gây quá hạn Supabase Realtime
 * @param {string} reaction
 */
export function sendMemberArenaReaction(reaction) {
  if (!realtimeArenaChannel || !realtimeArenaState.isConnected) return;
  const now = Date.now();
  const elapsed = now - lastMemberReactionSentAt;
  if (elapsed < REACTION_COOLDOWN_MS) {
    const waitSec = Math.max(1, Math.ceil((REACTION_COOLDOWN_MS - elapsed) / 1000));
    showToast(`Vui lòng đợi ${waitSec}s trước khi gửi cảm xúc tiếp nhé!`, 'info');
    return;
  }
  lastMemberReactionSentAt = now;
  startReactionCooldownTimer();

  const validReactions = Array.isArray(ARENA_REACTIONS) ? ARENA_REACTIONS.map(r => r.id) : ['🙋', '👏', '🔥', '💡'];
  const normalizedInput = reaction === '✋' ? '🙋' : String(reaction || '').trim();
  const cleanReaction = validReactions.includes(normalizedInput) ? normalizedInput : (validReactions[0] || '👏');

  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : 'GUEST';
  const name = (user && user.full_name) ? String(user.full_name).trim() : mssv;

  handleArenaReceiveReaction({ mssv, reaction: cleanReaction, sentAt: now });

  try {
    realtimeArenaChannel.send({
      type: 'broadcast',
      event: 'ARENA_REACTION',
      payload: {
        mssv,
        name,
        reaction: cleanReaction,
        sentAt: now
      }
    });
  } catch (e) {
    console.warn('[Arena Send Reaction Error]:', e);
  }
}

/**
 * Hiển thị bong bóng cảm xúc trên đầu thành viên trong ~3 giây và phát âm thanh cho cả phòng
 * @param {Object} payload
 */
function handleArenaReceiveReaction(payload) {
  if (!payload || !payload.mssv || !payload.reaction) return;
  const pMssv = String(payload.mssv).trim().toUpperCase();
  const reaction = String(payload.reaction).trim();
  if (!pMssv || !reaction) return;

  playArenaReactionSound(reaction);

  if (!realtimeArenaState.reactionsMap) realtimeArenaState.reactionsMap = {};
  realtimeArenaState.reactionsMap[pMssv] = reaction;

  if (arenaReactionTimeouts.has(pMssv)) {
    clearTimeout(arenaReactionTimeouts.get(pMssv));
  }
  const timerId = setTimeout(() => {
    if (realtimeArenaState.reactionsMap) {
      delete realtimeArenaState.reactionsMap[pMssv];
    }
    arenaReactionTimeouts.delete(pMssv);
    scheduleMemberReactionRender();
  }, 3000);
  arenaReactionTimeouts.set(pMssv, timerId);

  scheduleMemberReactionRender();
}

const KAHOOT_STYLES = [
  { bg: 'bg-rose-600', active: 'active:bg-rose-700', shape: '▲', label: 'A' },
  { bg: 'bg-blue-600', active: 'active:bg-blue-700', shape: '◆', label: 'B' },
  { bg: 'bg-amber-500', active: 'active:bg-amber-600', shape: '●', label: 'C' },
  { bg: 'bg-emerald-600', active: 'active:bg-emerald-700', shape: '◼', label: 'D' }
];

/**
 * Tham gia phòng đấu trường trắc nghiệm trực tiếp của buổi sinh hoạt
 * @param {string} sessionId Mã buổi sinh hoạt
 * @param {string} quizId Mã đề trắc nghiệm
 * @param {object} options Các tùy chọn (isReconnect: boolean)
 */
export async function joinRealtimeQuizArena(sessionId, quizId, options = {}) {
  ensureStylesheetLoaded('css/arena.css');
  if (!sessionId) return;
  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : 'GUEST';
  const name = (user && user.full_name) ? String(user.full_name).trim() : mssv;
  const avatar = getMemberArenaAvatar();

  if (!options.isReconnect) {
    showGlobalLoading('Đang kết nối vào Đấu Trường Trắc Nghiệm Trực Tiếp...');
  }

  try {
    const supabase = await getSupabaseClient();
    if (!supabase) {
      if (!options.isReconnect) hideGlobalLoading();
      showToast('Đấu trường trực tiếp yêu cầu kết nối Supabase Client!', 'info');
      return;
    }

    // Rời phòng cũ nếu có (không reload lại tab quiz để tránh ghi đè DOM khi đang kết nối)
    if (!options.isReconnect) {
      leaveRealtimeQuizArena({ skipReload: true });
    } else if (realtimeArenaChannel) {
      try { realtimeArenaChannel.unsubscribe(); } catch (e) {}
      realtimeArenaChannel = null;
    }

    realtimeArenaState.sessionId = sessionId;
    realtimeArenaState.quizId = quizId;
    realtimeArenaState.isConnected = false;
    realtimeArenaState.isPaused = false;
    realtimeArenaState.isShowingLeaderboard = false;
    realtimeArenaState.leaderboard = [];
    realtimeArenaState.currentQuestion = null;
    realtimeArenaState.selectedAnswerIndex = null;
    realtimeArenaState.revealedResult = null;
    realtimeArenaState.revealHoldClosed = false;
    realtimeArenaState.lastAnimatedFocusKey = '';
    realtimeArenaState.answeredMap = {};
    realtimeArenaState.revealedAnswersMap = {};
    realtimeArenaState.reactionsMap = {};
    realtimeArenaState.participants = [];
    realtimeArenaState.mySeatIndex = null;
    realtimeArenaState.joinedAt = null;
    realtimeArenaState.teamMode = 'off';
    realtimeArenaState.podiumAwards = null;

    // Phục hồi điểm số nếu là lượt Reconnect
    if (options.isReconnect && typeof sessionStorage !== 'undefined') {
      try {
        const savedPlayerState = JSON.parse(sessionStorage.getItem('bht_arena_player_state') || '{}');
        if (savedPlayerState.totalScore !== undefined) realtimeArenaState.totalScore = savedPlayerState.totalScore;
        if (savedPlayerState.streak !== undefined) realtimeArenaState.streak = savedPlayerState.streak;
        if (savedPlayerState.maxStreak !== undefined) realtimeArenaState.maxStreak = savedPlayerState.maxStreak;
      } catch (e) {}
    } else {
      realtimeArenaState.totalScore = 0;
      realtimeArenaState.streak = 0;
      realtimeArenaState.maxStreak = 0;
      realtimeArenaState.lastPoints = 0;
      realtimeArenaState.lastCorrect = null;
      realtimeArenaState.isFinished = false;
      realtimeArenaState.rewardsSaved = false;
    }

    // Lưu session ID vào sessionStorage để hỗ trợ Auto-Reconnect
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('bht_arena_active_session', JSON.stringify({
        sessionId,
        quizId,
        joinedAt: Date.now()
      }));
    }

    const channelName = `quiz_arena_${sessionId}`;
    const channel = supabase.channel(channelName, {
      config: { broadcast: { self: true }, presence: { key: mssv } }
    });

    channel
      .on('broadcast', { event: 'ARENA_START_QUESTION' }, ({ payload }) => {
        handleArenaReceiveQuestion(payload);
      })
      .on('broadcast', { event: 'ARENA_ANSWER_REVEAL' }, ({ payload }) => {
        handleArenaReceiveReveal(payload);
      })
      .on('broadcast', { event: 'ARENA_PAUSE' }, ({ payload }) => {
        if (realtimeArenaState.timerInterval) {
          clearInterval(realtimeArenaState.timerInterval);
          realtimeArenaState.timerInterval = null;
        }
        realtimeArenaState.isPaused = true;
        if (payload && payload.timeRemainingSec !== undefined) {
          realtimeArenaState.timeRemainingSec = payload.timeRemainingSec;
        }
        renderRealtimeArenaUI();
      })
      .on('broadcast', { event: 'ARENA_RESUME' }, ({ payload }) => {
        realtimeArenaState.isPaused = false;
        if (payload && payload.timeRemainingSec !== undefined) {
          realtimeArenaState.timeRemainingSec = payload.timeRemainingSec;
        }
        if (realtimeArenaState.timerInterval) {
          clearInterval(realtimeArenaState.timerInterval);
        }
        realtimeArenaState.timerInterval = setInterval(() => {
          realtimeArenaState.timeRemainingSec--;
          if (realtimeArenaState.timeRemainingSec <= 5 && realtimeArenaState.timeRemainingSec > 0) {
            playTick(realtimeArenaState.timeRemainingSec);
          }
          if (realtimeArenaState.timeRemainingSec <= 0) {
            clearInterval(realtimeArenaState.timerInterval);
            realtimeArenaState.timerInterval = null;
          }
          updateArenaTimerDOM();
        }, 1000);
        renderRealtimeArenaUI();
      })
      .on('broadcast', { event: 'ARENA_KICK_MEMBER' }, ({ payload }) => {
        if (payload && payload.mssv && payload.mssv.toUpperCase() === mssv) {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem('bht_arena_active_session');
            sessionStorage.removeItem('bht_arena_player_state');
          }
          leaveRealtimeQuizArena();
          showToast('Bạn đã bị Host mời ra khỏi phòng Đấu trường!', 'warn');
        }
      })
      .on('broadcast', { event: 'ARENA_REWARDS_SAVED' }, () => {
        realtimeArenaState.rewardsSaved = true;
        showToast('🎉 Phần thưởng Đấu trường đã được lưu vào hồ sơ cá nhân của bạn!', 'success');
        playFanfare();
        renderRealtimeArenaUI();
        const myMssv = (appState.user && appState.user.mssv) || '';
        if (myMssv) {
          Promise.all([
            callApi('getCoinTransactions', { mssv: myMssv }, { skipCache: true }).catch(() => null),
            callApi('getMemberQuizProfile', { mssv: myMssv }, { skipCache: true }).catch(() => null)
          ]).then(([txRes, profRes]) => {
            if (txRes && txRes.success && Array.isArray(txRes.data)) {
              appState.coinTransactions = txRes.data;
            }
            if (profRes && profRes.success && profRes.data) {
              appState.quizProfile = profRes.data;
              if (appState.user && Number.isFinite(Number(profRes.data.coins_balance))) {
                appState.user.coins_balance = Number(profRes.data.coins_balance);
              }
            }
            import('../member.js').then(m => m.renderMemberNotificationsUI()).catch(() => {});
          }).catch(() => {});
        }
      })
      .on('broadcast', { event: 'ARENA_CLOSED' }, () => {
        showToast('Đấu trường đã được Host đóng lại và chuyển sang chế độ Ôn Luyện Tự Do.', 'info');
        leaveRealtimeQuizArena();
      })
      .on('broadcast', { event: 'STUDENT_ANSWER' }, ({ payload }) => {
        if (payload && payload.mssv) {
          const pMssv = String(payload.mssv).trim().toUpperCase();
          if (!realtimeArenaState.answeredParticipants) realtimeArenaState.answeredParticipants = [];
          if (!realtimeArenaState.answeredParticipants.some(p => String(p.mssv || '').toUpperCase() === pMssv)) {
            realtimeArenaState.answeredParticipants.push(payload);
          }
          if (!realtimeArenaState.answeredMap) realtimeArenaState.answeredMap = {};
          realtimeArenaState.answeredMap[pMssv] = { choiceIndex: payload.choiceIndex };
          const lockedEl = typeof document !== 'undefined'
            ? document.querySelector('[data-arena-locked-count="member"]')
            : null;
          if (lockedEl && realtimeArenaState.currentQuestion && !realtimeArenaState.revealedResult) {
            const totalP = Math.max(1, (realtimeArenaState.participants || []).length);
            lockedEl.textContent = `${Object.keys(realtimeArenaState.answeredMap).length}/${totalP}`;
          } else {
            renderRealtimeArenaUI();
          }
        }
      })
      .on('broadcast', { event: 'ARENA_REACTION' }, ({ payload }) => {
        if (payload && String(payload.mssv || '').trim().toUpperCase() === mssv) return;
        handleArenaReceiveReaction(payload);
      })
      .on('broadcast', { event: 'ARENA_SHOW_LEADERBOARD_OVERLAY' }, ({ payload }) => {
        handleArenaShowLeaderboardOverlay(payload);
      })
      .on('broadcast', { event: 'ARENA_CLOSE_LEADERBOARD_OVERLAY' }, () => {
        memberCloseLeaderboardOverlay();
      })
      .on('broadcast', { event: 'ARENA_MC_ACTION' }, ({ payload }) => {
        handleArenaMcAction(payload);
      })
      .on('broadcast', { event: 'ARENA_LEADERBOARD_UPDATE' }, ({ payload }) => {
        if (payload && payload.teamMode) {
          realtimeArenaState.teamMode = payload.teamMode;
        }
        if (payload && payload.leaderboard) {
          realtimeArenaState.leaderboard = payload.leaderboard;
          realtimeArenaState.isShowingLeaderboard = true;
          syncLeaderboardToParticipants();
          renderRealtimeArenaUI();
        }
      })
      .on('broadcast', { event: 'ARENA_THEME_CHANGE' }, ({ payload }) => {
        if (payload && payload.themeKey) {
          realtimeArenaState.themeKey = payload.themeKey;
          renderRealtimeArenaUI();
        }
      })
      .on('broadcast', { event: 'ARENA_FINISH' }, ({ payload }) => {
        realtimeArenaState.isFinished = true;
        realtimeArenaState.isShowingLeaderboard = false;
        if (payload && payload.teamMode) {
          realtimeArenaState.teamMode = payload.teamMode;
        }
        if (payload && payload.podiumAwards) {
          realtimeArenaState.podiumAwards = payload.podiumAwards;
        }
        if (payload && payload.leaderboard) {
          realtimeArenaState.leaderboard = payload.leaderboard;
          syncLeaderboardToParticipants();
        }
        playDrumroll();
        setTimeout(() => {
          if (realtimeArenaState.isConnected && realtimeArenaState.isFinished) {
            playFanfare();
          }
        }, 900);
        showToast('Trận đấu trắc nghiệm trực tiếp đã kết thúc!', 'success');
        renderRealtimeArenaUI();
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const hostEntries = state && Array.isArray(state.HOST) ? state.HOST : [];
        if (hostEntries.length > 0 && hostEntries[0]) {
          if (hostEntries[0].themeKey) {
            realtimeArenaState.themeKey = hostEntries[0].themeKey;
          }
          if (hostEntries[0].teamMode) {
            realtimeArenaState.teamMode = hostEntries[0].teamMode;
          }
        }
        const lbMap = new Map();
        (realtimeArenaState.leaderboard || []).forEach((l) => {
          if (l && l.mssv) lbMap.set(String(l.mssv).trim().toUpperCase(), l);
        });

        const list = [];
        Object.keys(state || {}).forEach((key) => {
          const entries = state[key];
          if (Array.isArray(entries) && entries.length > 0) {
            const p = entries[entries.length - 1] || entries[0];
            if (p && p.mssv) {
              const pMssv = String(p.mssv).trim().toUpperCase();
              const lbEntry = lbMap.get(pMssv);
              const resolvedAvatar = (pMssv === mssv && realtimeArenaState.isConnected)
                ? getMemberArenaAvatar()
                : normalizeMascotId(p.avatar);
              list.push({
                mssv: pMssv,
                name: p.name || pMssv,
                avatar: resolvedAvatar,
                seatIndex: Number.isInteger(Number(p.seatIndex)) ? Number(p.seatIndex) : null,
                joinedAt: p.joinedAt || '',
                score: lbEntry ? (Number(lbEntry.score) || 0) : 0,
                streak: lbEntry ? (Number(lbEntry.streak) || 0) : 0
              });
            }
          }
        });

        const prevSig = (realtimeArenaState.participants || [])
          .map(p => `${p.mssv}:${p.seatIndex}:${p.avatar || ''}:${p.isOffline ? 1 : 0}`)
          .sort()
          .join(',');
        const nextSig = list
          .map(p => `${p.mssv}:${p.seatIndex}:${p.avatar || ''}:${p.isOffline ? 1 : 0}`)
          .sort()
          .join(',');

        realtimeArenaState.participants = list;

        // Xử lý tự động cấp ghế hoặc giải quyết xung đột trùng ghế khi vào lớp đồng thời
        if (realtimeArenaState.isConnected) {
          const mySeat = realtimeArenaState.mySeatIndex;
          const myJoinedAt = realtimeArenaState.joinedAt || '';
          const hasCollision = Number.isInteger(mySeat) && list.some((p) => {
            if (p.mssv === mssv || Number(p.seatIndex) !== mySeat) return false;
            if (p.joinedAt && myJoinedAt && p.joinedAt !== myJoinedAt) {
              return p.joinedAt < myJoinedAt;
            }
            return p.mssv < mssv;
          });

          if (!Number.isInteger(mySeat) || hasCollision) {
            const nextSeat = findLowestAvailableSeat(list, mssv);
            realtimeArenaState.mySeatIndex = nextSeat;
            try {
              channel.track({
                mssv,
                name,
                avatar: getMemberArenaAvatar(),
                seatIndex: nextSeat,
                joinedAt: myJoinedAt || new Date().toISOString()
              });
            } catch (e) {}
          }
        }

        // Chỉ re-render nếu danh sách/ghế ngồi thực sự thay đổi (tránh reload bảng câu hỏi khi presence sync nền)
        if (prevSig !== nextSig) {
          renderRealtimeArenaUI();
        }
      })
      .subscribe((status) => {
        if (!options.isReconnect) hideGlobalLoading();
        if (status === 'SUBSCRIBED') {
          realtimeArenaState.isConnected = true;
          realtimeArenaChannel = channel;
          if (!realtimeArenaState.joinedAt) {
            realtimeArenaState.joinedAt = new Date().toISOString();
          }
          if (!Number.isInteger(realtimeArenaState.mySeatIndex)) {
            realtimeArenaState.mySeatIndex = findLowestAvailableSeat(realtimeArenaState.participants, mssv);
          }
          if (!options.isReconnect) {
            showToast(`Đã tham gia phòng Đấu trường ${sessionId}!`, 'success');
          } else {
            showToast(`Đã tự động kết nối lại Đấu trường (${sessionId})!`, 'info');
          }
          channel.track({
            mssv,
            name,
            avatar: getMemberArenaAvatar(),
            seatIndex: realtimeArenaState.mySeatIndex,
            joinedAt: realtimeArenaState.joinedAt
          });
          syncMemberRoomFromDb(sessionId, mssv);
          renderRealtimeArenaUI();
        }
      });

  } catch (err) {
    if (!options.isReconnect) hideGlobalLoading();
    console.error('[Realtime Arena Join Error]:', err);
    showToast('Lỗi kết nối phòng đấu trường: ' + (err.message || err.toString()), 'error');
  }
}

let arenaReconnectInFlight = false;

/**
 * Tự động kết nối lại Đấu trường nếu có phiên làm việc dở dang trong sessionStorage
 */
export function checkAutoReconnectArena() {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const activeStr = sessionStorage.getItem('bht_arena_active_session');
    if (!activeStr) return;
    const active = JSON.parse(activeStr);
    const now = Date.now();
    // Tự động khôi phục nếu tham gia trong vòng 2 giờ
    if (active.sessionId && (now - (active.joinedAt || 0) < 2 * 3600 * 1000)) {
      const sessions = appState && Array.isArray(appState.attendance) ? appState.attendance : [];
      // Đợi loadMemberData() nạp xong danh sách buổi học trước khi mở tab Trắc nghiệm & kết nối lại
      if (sessions.length === 0) return;

      const hasSession = sessions.some(s => isIdEqual(s.id, active.sessionId));
      if (hasSession) {
        const currentSid = getCurrentMemberDetailSessionId();
        const quizSubTab = typeof document !== 'undefined' ? document.getElementById('member-subtab-quiz-content') : null;
        const isQuizTabVisible = Boolean(quizSubTab && !quizSubTab.classList.contains('hidden'));
        if (!isIdEqual(currentSid, active.sessionId) || !isQuizTabVisible) {
          openMemberSessionDetail(active.sessionId, true, 'quiz');
        }
      }

      if (!realtimeArenaState.isConnected && !arenaReconnectInFlight) {
        arenaReconnectInFlight = true;
        console.log('[Arena Auto-Reconnect]: Phục hồi kết nối phòng', active.sessionId);
        Promise.resolve(joinRealtimeQuizArena(active.sessionId, active.quizId, { isReconnect: true }))
          .finally(() => { arenaReconnectInFlight = false; });
      }
    } else {
      sessionStorage.removeItem('bht_arena_active_session');
      sessionStorage.removeItem('bht_arena_player_state');
    }
  } catch (e) {
    arenaReconnectInFlight = false;
    console.warn('[Arena Auto-Reconnect Warning]:', e);
  }
}

/**
 * Rời phòng đấu trường trắc nghiệm trực tiếp
 * Nếu trận đấu đã kết thúc hoặc có kết quả chính thức: tự động nạp lại dữ liệu bài thi để chuyển sang Trạng thái 3 (Ôn Luyện Tự Do & Xem Lời Giải)
 */
export async function leaveRealtimeQuizArena(leaveConfig = {}) {
  const skipReload = Boolean(leaveConfig && leaveConfig.skipReload);
  const currentSid = realtimeArenaState.sessionId || getCurrentMemberDetailSessionId();
  const wasFinished = realtimeArenaState.isFinished || realtimeArenaState.rewardsSaved;

  // Nếu thí sinh rời phòng khi đã kết thúc trận và điểm chưa được lưu:
  // Tự động lưu kết quả cá nhân của thí sinh lên CSDL để đảm bảo luôn chuyển sang Trạng thái 3
  if (wasFinished && !realtimeArenaState.rewardsSaved && currentSid) {
    try {
      const user = getCurrentMemberUser();
      const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : '';
      const name = (user && user.full_name) ? String(user.full_name).trim() : mssv;
      if (mssv) {
        const totalQ = (getArenaActiveQuizRef() && getArenaActiveQuizRef().questions_json) ? getArenaActiveQuizRef().questions_json.length : 10;
        const correctCount = realtimeArenaState.correctCount || (realtimeArenaState.totalScore > 0 ? Math.min(totalQ, Math.ceil(realtimeArenaState.totalScore / 1000 * totalQ)) : 0);
        const totalTimeSpentMs = realtimeArenaState.totalTimeSpentMs || 5000;
        const timeSpentSeconds = Math.max(1, Math.round(totalTimeSpentMs / 1000));

        // Thang 100 học thuật: 80% Độ chính xác + 20% Tốc độ
        const maxSpeed = totalQ * 1000;
        const speedPts = Math.min(maxSpeed, realtimeArenaState.rawSpeedPoints || realtimeArenaState.totalScore || 0);
        const accuracyScore = (correctCount / totalQ) * 80;
        const speedScore = maxSpeed > 0 ? (speedPts / maxSpeed) * 20 : 0;
        const academicScore = Math.min(100, Math.round((accuracyScore + speedScore) * 100) / 100);

        await callApi('saveArenaResults', {
          session_id: currentSid,
          quiz_id: realtimeArenaState.quizId,
          mssv,
          student_name: name,
          score: academicScore,
          points: realtimeArenaState.totalScore || 0,
          correct_count: correctCount,
          total_count: totalQ,
          time_spent_seconds: timeSpentSeconds
        });
        realtimeArenaState.rewardsSaved = true;
      }
    } catch (e) {
      console.warn('[Member Auto-Save Arena Result Error]:', e);
    }
  }

  if (realtimeArenaState.timerInterval) {
    clearInterval(realtimeArenaState.timerInterval);
    realtimeArenaState.timerInterval = null;
  }
  const channelToRelease = realtimeArenaChannel;
  realtimeArenaChannel = null;
  if (channelToRelease) {
    try {
      await channelToRelease.unsubscribe();
    } catch (e) {}
    try {
      const client = await getSupabaseClient();
      if (client && typeof client.removeChannel === 'function') {
        await client.removeChannel(channelToRelease);
      }
    } catch (e) {}
  }
  if (arenaReactionRenderBatchTimer) {
    clearTimeout(arenaReactionRenderBatchTimer);
    arenaReactionRenderBatchTimer = null;
  }
  if (reactionCooldownTimer) {
    clearInterval(reactionCooldownTimer);
    reactionCooldownTimer = null;
  }
  lastMemberReactionSentAt = 0;
  arenaReactionTimeouts.forEach((tId) => clearTimeout(tId));
  arenaReactionTimeouts.clear();
  arenaPendingRetryTimers.forEach((tId) => clearTimeout(tId));
  arenaPendingRetryTimers.clear();
  resetArenaCamera('member');
  if (typeof document !== 'undefined' && document.fullscreenElement && typeof document.exitFullscreen === 'function') {
    document.exitFullscreen().catch(() => {});
  }

  realtimeArenaState.roomId = null;
  realtimeArenaState.questionEndsAt = null;
  realtimeArenaState.isConnected = false;
  realtimeArenaState.isPaused = false;
  realtimeArenaState.currentQuestion = null;
  realtimeArenaState.selectedAnswerIndex = null;
  realtimeArenaState.revealedResult = null;
  realtimeArenaState.isFinished = false;
  realtimeArenaState.isShowingLeaderboard = false;
  realtimeArenaState.mySeatIndex = null;
  realtimeArenaState.joinedAt = null;
  realtimeArenaState.participants = [];
  realtimeArenaState.answeredMap = {};
  realtimeArenaState.revealedAnswersMap = {};
  realtimeArenaState.revealHoldClosed = false;
  realtimeArenaState.lastAnimatedFocusKey = '';
  clearArenaQuestionPeek('member');
  clearMemberArenaOverlayTimers();
  realtimeArenaState.reactionsMap = {};
  realtimeArenaState.teamMode = 'off';
  realtimeArenaState.podiumAwards = null;
  clearMemberArenaOverlayTimers();

  // Xóa session storage
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('bht_arena_active_session');
    sessionStorage.removeItem('bht_arena_player_state');
  }

  if (!skipReload) {
    showToast('Đã rời khỏi phòng Đấu trường.', 'info');
    if (currentSid) {
      // Tự động tải lại tab trắc nghiệm để chuyển ngay sang Trạng thái 3 (Ôn luyện toàn màn hình Zen Arena)
      const { loadMemberQuiz } = await import('./memberQuiz.js'); await loadMemberQuiz(currentSid, true);
    } else {
      renderRealtimeArenaUI();
    }
  }
}

/**
 * Xử lý khi nhận được câu hỏi từ Host
 */
function handleArenaReceiveQuestion(payload) {
  if (!payload || !payload.question) return;

  if (realtimeArenaState.timerInterval) {
    clearInterval(realtimeArenaState.timerInterval);
    realtimeArenaState.timerInterval = null;
  }

  if (payload.roomId) {
    if (realtimeArenaState.roomId && String(realtimeArenaState.roomId) !== String(payload.roomId)) {
      const u = getCurrentMemberUser();
      purgeStaleArenaAnswers(u && u.mssv ? String(u.mssv).trim().toUpperCase() : 'GUEST', payload.roomId);
    }
    realtimeArenaState.roomId = payload.roomId;
  }
  if (payload.themeKey) {
    realtimeArenaState.themeKey = payload.themeKey;
  }
  if (payload.teamMode) {
    realtimeArenaState.teamMode = payload.teamMode;
  }
  realtimeArenaState.podiumAwards = null;
  const durSec = Number(payload.durationSec) || 20;
  // Hiệu chỉnh lệch đồng hồ thiết bị theo đồng hồ Host/Server
  if (Number.isFinite(Number(payload.hostNow))) {
    arenaClockOffsetMs = Number(payload.hostNow) - Date.now();
  } else if (!payload.fromDbSync && payload.endsAt) {
    // Fallback khi Host chưa gửi hostNow (vd trình duyệt Host cache cũ):
    // vì ARENA_START_QUESTION vừa phát trực tiếp ngay lúc câu bắt đầu, suy ra độ lệch từ endsAt - durSec
    const rawEndsAtMs = new Date(payload.endsAt).getTime();
    if (!Number.isNaN(rawEndsAtMs)) {
      const inferredOffset = (rawEndsAtMs - durSec * 1000) - Date.now();
      if (Math.abs(inferredOffset) > 3000) {
        arenaClockOffsetMs = inferredOffset;
      }
    }
  }
  let remaining = durSec;
  if (payload.endsAt) {
    const endsAtMs = new Date(payload.endsAt).getTime();
    if (!Number.isNaN(endsAtMs)) {
      remaining = Math.max(0, Math.min(durSec, Math.ceil((endsAtMs - arenaNow()) / 1000)));
    }
  }

  realtimeArenaState.currentQuestion = payload.question;
  realtimeArenaState.currentQuestionIndex = payload.questionIndex || 0;
  realtimeArenaState.totalQuestions = payload.totalQuestions || realtimeArenaState.totalQuestions || (getArenaActiveQuizRef() && Array.isArray(getArenaActiveQuizRef().questions_json) ? getArenaActiveQuizRef().questions_json.length : 1);
  realtimeArenaState.durationSec = durSec;
  realtimeArenaState.questionEndsAt = payload.endsAt || new Date(Date.now() + durSec * 1000).toISOString();
  realtimeArenaState.enableStreakBonus = payload.enableStreakBonus !== false;
  realtimeArenaState.timeRemainingSec = remaining;
  realtimeArenaState.isPaused = false;
  realtimeArenaState.selectedAnswerIndex = null;
  realtimeArenaState.revealedResult = null;
  realtimeArenaState.isFinished = false;
  realtimeArenaState.isShowingLeaderboard = false;
  realtimeArenaState.answeredParticipants = [];
  realtimeArenaState.answeredMap = {};
  realtimeArenaState.revealedAnswersMap = {};
  realtimeArenaState.revealHoldClosed = false;
  realtimeArenaState.lastAnimatedFocusKey = '';
  clearArenaQuestionPeek('member');
  clearMemberArenaOverlayTimers();

  realtimeArenaState.timerInterval = setInterval(() => {
    realtimeArenaState.timeRemainingSec--;

    if (realtimeArenaState.timeRemainingSec <= 5 && realtimeArenaState.timeRemainingSec > 0) {
      playTick(realtimeArenaState.timeRemainingSec);
    }

    if (realtimeArenaState.timeRemainingSec <= 0) {
      clearInterval(realtimeArenaState.timerInterval);
      realtimeArenaState.timerInterval = null;
    }
    updateArenaTimerDOM();
  }, 1000);

  renderRealtimeArenaUI();
}

/**
 * Xử lý khi nhận được đáp án đúng từ Host
 */
function handleArenaReceiveReveal(payload) {
  if (realtimeArenaState.timerInterval) {
    clearInterval(realtimeArenaState.timerInterval);
    realtimeArenaState.timerInterval = null;
  }

  realtimeArenaState.revealedResult = payload;
  realtimeArenaState.isPaused = false;
  if (payload && payload.themeKey) {
    realtimeArenaState.themeKey = payload.themeKey;
  }
  if (payload && payload.teamMode) {
    realtimeArenaState.teamMode = payload.teamMode;
  }

  // Xây dựng bản đồ đáp án của từng thành viên để lật bong bóng trên lớp học 2D
  const revealedMap = {};
  if (payload && payload.answersByMssv && typeof payload.answersByMssv === 'object') {
    Object.keys(payload.answersByMssv).forEach((k) => {
      const normKey = String(k).trim().toUpperCase();
      revealedMap[normKey] = payload.answersByMssv[k];
    });
  } else if (payload && payload.studentResults && typeof payload.studentResults === 'object') {
    Object.keys(payload.studentResults).forEach((k) => {
      const normKey = String(k).trim().toUpperCase();
      const r = payload.studentResults[k] || {};
      revealedMap[normKey] = {
        choiceIndex: r.choiceIndex,
        isCorrect: Boolean(r.isCorrect),
        pointsEarned: Number(r.pointsEarned !== undefined ? r.pointsEarned : r.points) || 0
      };
    });
  }
  realtimeArenaState.revealedAnswersMap = revealedMap;

  const user = getCurrentMemberUser();
  const myMssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : '';

  if (myMssv && !revealedMap[myMssv] && realtimeArenaState.selectedAnswerIndex !== null) {
    const cIdx = Number(payload && payload.correctIndex);
    const isRightLocal = Number.isInteger(cIdx) && Number(realtimeArenaState.selectedAnswerIndex) === cIdx;
    const localPts = (payload && payload.studentResults && payload.studentResults[myMssv])
      ? (Number(payload.studentResults[myMssv].points) || 0)
      : 0;
    revealedMap[myMssv] = {
      choiceIndex: Number(realtimeArenaState.selectedAnswerIndex),
      isCorrect: isRightLocal,
      pointsEarned: localPts
    };
    realtimeArenaState.revealedAnswersMap = revealedMap;
  }

  if (payload && Array.isArray(payload.leaderboard)) {
    const prevStats = realtimeArenaState.prevLeaderboardStats || {};
    if (Object.keys(prevStats).length === 0 && Array.isArray(realtimeArenaState.leaderboard)) {
      realtimeArenaState.leaderboard.forEach((oldEntry, idx) => {
        const om = oldEntry && oldEntry.mssv ? String(oldEntry.mssv).trim().toUpperCase() : '';
        if (om) {
          prevStats[om] = {
            score: Number(oldEntry.score) || 0,
            rank: Number(oldEntry.rank) || (idx + 1)
          };
        }
      });
    }

    const nextStats = {};
    realtimeArenaState.leaderboard = payload.leaderboard.map((entry, idx) => {
      const eMssv = entry && entry.mssv ? String(entry.mssv).trim().toUpperCase() : '';
      const newScore = Number(entry && entry.score) || 0;
      const newRank = Number(entry && entry.rank) || (idx + 1);
      const prev = eMssv ? prevStats[eMssv] : null;
      const prevScore = prev ? prev.score : 0;
      const scoreDelta = prev ? Math.max(0, newScore - prevScore) : (newScore > 0 ? newScore : 0);
      const rankDelta = prev && prev.rank > 0 ? (prev.rank - newRank) : 0;
      if (eMssv) {
        nextStats[eMssv] = { score: newScore, rank: newRank };
      }
      return {
        ...entry,
        prevScore,
        scoreDelta,
        rankDelta
      };
    });
    realtimeArenaState.prevLeaderboardStats = nextStats;

    payload.leaderboard.forEach((entry) => {
      const eMssv = entry && entry.mssv ? String(entry.mssv).trim().toUpperCase() : '';
      if (eMssv && !realtimeArenaState.participants.some(p => String(p.mssv || '').trim().toUpperCase() === eMssv)) {
        realtimeArenaState.participants.push({
          mssv: eMssv,
          name: entry.name || eMssv,
          avatar: normalizeMascotId(entry.avatar),
          seatIndex: Number.isInteger(Number(entry.seatIndex)) ? Number(entry.seatIndex) : null,
          score: Number(entry.score) || 0,
          streak: Number(entry.streak) || 0
        });
      }
    });
    syncLeaderboardToParticipants();
  }

  if (payload && payload.studentResults && myMssv && payload.studentResults[myMssv]) {
    const myRes = payload.studentResults[myMssv];
    realtimeArenaState.lastPoints = myRes.points || 0;
    realtimeArenaState.totalScore = myRes.totalScore || 0;
    realtimeArenaState.streak = myRes.streak || 0;
    realtimeArenaState.maxStreak = Math.max(realtimeArenaState.maxStreak || 0, myRes.streak || 0);
    realtimeArenaState.lastCorrect = myRes.isCorrect;
    if (myRes.isCorrect) {
      realtimeArenaState.correctCount = (realtimeArenaState.correctCount || 0) + 1;
      realtimeArenaState.rawSpeedPoints = (realtimeArenaState.rawSpeedPoints || 0) + (myRes.points || 0);
    }

    // Phát âm thanh phản hồi (chime chuỗi thắng khi streak >= 2)
    if (myRes.isCorrect) {
      if ((realtimeArenaState.streak || 0) >= 2) {
        playStreakChime(realtimeArenaState.streak);
      } else {
        playTing();
      }
    } else {
      playBuzz();
    }

    // Lưu state người chơi vào sessionStorage để phòng F5 / rớt mạng
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('bht_arena_player_state', JSON.stringify({
        totalScore: realtimeArenaState.totalScore,
        streak: realtimeArenaState.streak,
        maxStreak: realtimeArenaState.maxStreak,
        lastPoints: realtimeArenaState.lastPoints,
        lastCorrect: realtimeArenaState.lastCorrect
      }));
    }
  }

  // Giữ khung câu hỏi hiển thị kết quả xanh/đỏ đủ 5 giây (không đóng ngay khi vừa Reveal),
  // sau 5s tự tắt khung câu hỏi để xem lớp 2.5D và mở Sidebar BXH 12s
  realtimeArenaState.revealHoldClosed = false;
  if (realtimeArenaState.revealHoldTimer) {
    clearTimeout(realtimeArenaState.revealHoldTimer);
    realtimeArenaState.revealHoldTimer = null;
  }
  if (realtimeArenaState.leaderboardDelayTimer) {
    clearTimeout(realtimeArenaState.leaderboardDelayTimer);
    realtimeArenaState.leaderboardDelayTimer = null;
  }
  const autoLbSec = Number(payload && payload.autoLeaderboardSec) || 12;
  realtimeArenaState.revealHoldTimer = setTimeout(() => {
    realtimeArenaState.revealHoldTimer = null;
    if (!realtimeArenaState.revealedResult || realtimeArenaState.isFinished) return;
    realtimeArenaState.revealHoldClosed = true;
    renderRealtimeArenaUI();
    if (autoLbSec > 0) {
      handleArenaShowLeaderboardOverlay({ durationSec: autoLbSec });
    }
  }, 5000);

  renderRealtimeArenaUI();
}

/**
 * Sinh viên bấm chọn đáp án trong Đấu trường trực tiếp
 */
export function submitRealtimeArenaAnswer(answerIndex) {
  const channel = realtimeArenaChannel || (typeof globalThis !== 'undefined' ? globalThis.realtimeArenaChannel : null);
  if (!channel || !realtimeArenaState.currentQuestion) return;
  if (realtimeArenaState.selectedAnswerIndex !== null) return;
  if (realtimeArenaState.revealedResult) return; // Đã hết giờ / công bố

  // Khi câu hỏi đang ở pha QUESTION (chưa nhận ARENA_ANSWER_REVEAL từ Host),
  // luôn cho phép thí sinh bấm chọn và để Supabase RLS/trigger kiểm tra hạn nộp thực tế
  // (tránh chặn nhầm do lệch đồng hồ trên điện thoại).
  const idx = Number(answerIndex);
  if (isNaN(idx)) return;

  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : 'GUEST';
  const name = (user && user.full_name) ? String(user.full_name).trim() : mssv;
  const avatar = getMemberArenaAvatar();

  // Khóa nút ngay lập tức trên máy Member
  realtimeArenaState.selectedAnswerIndex = idx;
  if (!realtimeArenaState.answeredMap) realtimeArenaState.answeredMap = {};
  realtimeArenaState.answeredMap[mssv] = { choiceIndex: idx };

  const durSec = realtimeArenaState.durationSec || 20;
  const maxMs = durSec * 1000;
  let timeSpentMs = Math.max(0, durSec - Math.max(0, realtimeArenaState.timeRemainingSec || 0)) * 1000;
  if (realtimeArenaState.questionEndsAt) {
    const endsAtMs = new Date(realtimeArenaState.questionEndsAt).getTime();
    if (!Number.isNaN(endsAtMs)) {
      timeSpentMs = Math.max(200, Math.min(maxMs, maxMs - (endsAtMs - arenaNow())));
    }
  }
  realtimeArenaState.totalTimeSpentMs = (realtimeArenaState.totalTimeSpentMs || 0) + timeSpentMs;

  const q = realtimeArenaState.currentQuestion;
  const rawCorrect = q.dapAnDung !== undefined
    ? q.dapAnDung
    : (q.correctIndex !== undefined ? q.correctIndex : (q.correct_index !== undefined ? q.correct_index : 0));
  const correctIdx = (typeof rawCorrect === 'string' && ['A', 'B', 'C', 'D'].includes(rawCorrect.trim().toUpperCase()))
    ? rawCorrect.trim().toUpperCase().charCodeAt(0) - 65
    : (Number.isInteger(Number(rawCorrect)) ? Number(rawCorrect) : 0);
  const isCorrect = idx === correctIdx;
  let pointsEarned = 0;
  if (isCorrect) {
    pointsEarned = Math.max(500, Math.round(1000 * (1 - (timeSpentMs / (maxMs * 2)))));
    if (realtimeArenaState.enableStreakBonus && (realtimeArenaState.streak || 0) > 0) {
      pointsEarned += Math.min(realtimeArenaState.streak * 50, 250);
    }
  }

  const answerRecord = {
    room_id: realtimeArenaState.roomId,
    question_index: Number(realtimeArenaState.currentQuestionIndex) || 0,
    mssv,
    choice_index: idx,
    is_correct: isCorrect,
    points_earned: pointsEarned,
    time_spent_ms: Math.round(timeSpentMs),
    ends_at: realtimeArenaState.questionEndsAt || null,
    clock_offset_ms: arenaClockOffsetMs
  };

  // Lưu tạm vào localStorage để chống mất đáp án khi rớt Wi-Fi
  savePendingArenaAnswerLocal(mssv, realtimeArenaState.roomId, answerRecord.question_index, answerRecord);

  // Tự động upsert trực tiếp lên Supabase (không dồn về RAM Admin) và retry nếu lỗi mạng
  if (realtimeArenaState.roomId) {
    submitArenaAnswerWithRetry(answerRecord, 0);
  }

  // Phát tín hiệu Broadcast kèm choiceIndex dự phòng (chỉ Host chấm fallback nếu DB chưa có bảng, Member vẫn chỉ hiện "Đã chọn ✓")
  try {
    channel.send({
      type: 'broadcast',
      event: 'STUDENT_ANSWER',
      payload: {
        mssv,
        name,
        avatar,
        questionId: q.id,
        questionIndex: answerRecord.question_index,
        choiceIndex: idx,
        timeSpentMs: timeSpentMs
      }
    });
  } catch (e) {
    console.warn('[Arena submit answer error]:', e);
  }

  playTing();
  renderRealtimeArenaUI();
}

/**
 * Tính phân bố đáp án A/B/C/D trong pha REVEAL từ revealedAnswersMap
 * @param {Object|null} question
 * @param {Object} revealedAnswersMap
 * @param {number|null} correctIdx
 * @returns {Array<{ label: string, count: number, pct: number, isCorrect: boolean }>}
 */
function computeAnswerDistribution(question, revealedAnswersMap, correctIdx) {
  const choices = (question && Array.isArray(question.luaChon)) ? question.luaChon : [];
  const optionCount = Math.max(2, Math.min(4, choices.length || 4));
  const labels = ['A', 'B', 'C', 'D'].slice(0, optionCount);
  const counts = new Array(optionCount).fill(0);
  const entries = Object.values(revealedAnswersMap || {});
  let total = 0;

  entries.forEach((ans) => {
    const ci = ans && ans.choiceIndex !== undefined ? Number(ans.choiceIndex) : -1;
    if (Number.isInteger(ci) && ci >= 0 && ci < optionCount) {
      counts[ci] += 1;
      total += 1;
    }
  });

  return labels.map((label, idx) => ({
    label,
    count: counts[idx],
    pct: total > 0 ? Math.round((counts[idx] / total) * 100) : 0,
    isCorrect: Number.isInteger(Number(correctIdx)) && Number(correctIdx) === idx
  }));
}

/**
 * Xác định đội hiện tại của Member khi teamMode !== 'off'
 * @param {Array} participants
 * @param {string} teamMode
 * @param {string} myMssv
 * @param {number|null} mySeatIndex
 * @returns {{ id?: string, label: string, color?: string, avgScore?: number }|null}
 */
function findMyArenaTeam(participants, teamMode, myMssv, mySeatIndex) {
  if (!teamMode || teamMode === 'off') return null;
  const standings = typeof computeArenaTeamStandings === 'function'
    ? computeArenaTeamStandings(participants, teamMode)
    : [];
  if (!Array.isArray(standings) || standings.length === 0) return null;

  const normMssv = String(myMssv || '').trim().toUpperCase();
  for (const team of standings) {
    if (!team) continue;
    const memberList = Array.isArray(team.members)
      ? team.members
      : (Array.isArray(team.participants) ? team.participants : null);
    if (memberList && memberList.some((m) => {
      const id = typeof m === 'string' ? m : (m && m.mssv);
      return String(id || '').trim().toUpperCase() === normMssv;
    })) {
      return team;
    }
  }

  const seat = Number.isInteger(Number(mySeatIndex)) ? Number(mySeatIndex) : 0;
  const idx = teamMode === '3rows'
    ? Math.floor((Math.max(0, seat) % 6) / 2)
    : (Math.max(0, seat) % 2);
  return standings[idx] || standings[0] || null;
}

/**
 * Render giao diện Đấu Trường Trực Tiếp (Lớp Học 2D) dành cho Thí sinh (Member Device)
 */
export function renderRealtimeArenaUI() {
  ensureStylesheetLoaded('css/arena.css');
  if (typeof document === 'undefined') return;
  const container = document.getElementById('realtime-arena-container');
  if (!container) return;

  const user = getCurrentMemberUser();
  const myMssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : '';
  const currentSessionId = realtimeArenaState.sessionId || getCurrentMemberDetailSessionId() || '';
  const soundActive = isSoundEnabled();
  const currentAvatar = getMemberArenaAvatar();
  const currentAvatarIcon = getMemberArenaAvatarIcon();
  const activeTheme = resolveArenaTheme(realtimeArenaState.themeKey || 'auto', appState.campaigns || []);
  const teamMode = realtimeArenaState.teamMode || 'off';

  // ==================================================================
  // 1. KHI CHƯA THAM GIA HOẶC ĐÃ THOÁT KHỎI PHÒNG
  // ==================================================================
  if (!realtimeArenaState.isConnected) {
    const currentQuizId = realtimeArenaState.quizId || (getArenaActiveQuizRef() ? getArenaActiveQuizRef().id : '') || '';
    container.innerHTML = renderRealtimeArenaLobbyCard({
      sessionId: currentSessionId,
      quizId: currentQuizId,
      currentAvatar,
      currentAvatarIcon,
      currentAvatarLabel: getMemberArenaAvatarLabel(),
      soundActive
    });
    return;
  }

  // ==================================================================
  // 2. XÁC ĐỊNH PHA HIỆN TẠI TRONG LỚP HỌC 2D
  // ==================================================================
  let status = 'LOBBY';
  if (realtimeArenaState.isFinished) {
    status = 'PODIUM';
  } else if (realtimeArenaState.isShowingLeaderboard) {
    status = 'LEADERBOARD';
  } else if (realtimeArenaState.currentQuestion && realtimeArenaState.revealedResult) {
    status = 'REVEAL';
  } else if (realtimeArenaState.currentQuestion) {
    status = 'QUESTION';
  }

  const q = realtimeArenaState.currentQuestion;
  const isRevealed = status === 'REVEAL';
  const isPaused = Boolean(realtimeArenaState.isPaused);
  const correctIdx = isRevealed && realtimeArenaState.revealedResult
    ? realtimeArenaState.revealedResult.correctIndex
    : null;
  const isSelected = realtimeArenaState.selectedAnswerIndex !== null;

  const participantsForRender = Array.isArray(realtimeArenaState.participants) ? [...realtimeArenaState.participants] : [];
  if (myMssv && !participantsForRender.some(p => String(p && p.mssv || '').trim().toUpperCase() === myMssv)) {
    participantsForRender.push({
      mssv: myMssv,
      name: (user && user.full_name) ? String(user.full_name).trim() : myMssv,
      avatar: currentAvatar,
      seatIndex: Number.isInteger(realtimeArenaState.mySeatIndex) ? realtimeArenaState.mySeatIndex : 0,
      score: Number(realtimeArenaState.totalScore) || 0,
      streak: Number(realtimeArenaState.streak) || 0
    });
  }

  const myTeam = findMyArenaTeam(participantsForRender, teamMode, myMssv, realtimeArenaState.mySeatIndex);
  const myTeamLabel = myTeam ? String(myTeam.label || myTeam.name || '').trim() : '';
  const myTeamBadgeHtml = myTeamLabel
    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 font-mono font-bold text-[11px] border border-sky-500/30" title="Đội của bạn"><i class="fa-solid fa-users text-[9px]"></i><span>Đội của bạn: ${escapeHTML(myTeamLabel)}</span></span>`
    : '';
  const myTeamCompactBadgeHtml = myTeamLabel
    ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 font-mono font-bold text-[11px] border border-sky-500/30" title="Đội của bạn: ${escapeHTML(myTeamLabel)}"><i class="fa-solid fa-users text-[9px]"></i><span>${escapeHTML(myTeamLabel)}</span></span>`
    : '';

  // Thanh cảm xúc 4 nút (ARENA_REACTIONS) tối ưu 1 hàng trên Mobile kèm hồi chiêu 5s
  const cdRemainingMs = Math.max(0, REACTION_COOLDOWN_MS - (Date.now() - lastMemberReactionSentAt));
  const cdSec = Math.ceil(cdRemainingMs / 1000);
  const cdPct = Math.max(0, Math.min(100, Math.round((cdRemainingMs / REACTION_COOLDOWN_MS) * 100)));
  const isCooling = cdRemainingMs > 0;
  const cdAttr = isCooling ? 'disabled' : '';
  const cdCls = isCooling ? 'opacity-70 cursor-not-allowed' : '';
  const cdNum = isCooling ? String(cdSec) : '';
  const reactionList = Array.isArray(ARENA_REACTIONS) && ARENA_REACTIONS.length > 0
    ? ARENA_REACTIONS
    : [
        { id: '🙋', label: 'Giơ tay' },
        { id: '👏', label: 'Vỗ tay' },
        { id: '🔥', label: 'Cháy quá' },
        { id: '💡', label: 'À há!' }
      ];
  const reactionBarHtml = `
    <div class="bht-arena-reaction-bar grid grid-cols-4 sm:flex sm:flex-wrap items-center justify-center gap-1.5 sm:gap-2 w-full sm:w-auto">
      ${reactionList.map((item) => `
        <button
          type="button"
          data-action="member-send-arena-reaction"
          data-reaction="${escapeHTML(item.id)}"
          class="bht-btn bht-btn-secondary bht-btn-sm bht-reaction-btn text-xs font-semibold gap-1 sm:gap-1.5 shadow-xs hover:border-accent/50 justify-center px-1.5 sm:px-2.5 min-h-[38px] ${cdCls}"
          style="--cd-progress: ${cdPct}%;"
          title="${escapeHTML(item.label)}"
          aria-label="${escapeHTML(item.label)}"
          ${cdAttr}
        >
          <span class="bht-reaction-circle ${isCooling ? 'is-cooling' : ''}">
            <span class="bht-reaction-emoji">${escapeHTML(item.id)}</span>
            <span class="bht-reaction-cd-ring" aria-hidden="true"></span>
            <span class="bht-reaction-cd-num">${cdNum}</span>
          </span>
          <span class="hidden sm:inline">${escapeHTML(item.label)}</span>
        </button>
      `).join('')}
    </div>
  `;

  // Top Actions Bar (hiển thị trong Floating Glass HUD trên cùng)
  const topActionsHtml = `
    <div class="flex items-center gap-1 sm:gap-2 flex-nowrap min-w-0 overflow-hidden">
      <span class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-emerald-500/15 text-emerald-500 font-mono font-semibold text-[11px] sm:text-xs border border-emerald-500/25 whitespace-nowrap shrink-0">
        <span class="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-ping"></span>
        <span>Trực tiếp</span>
      </span>
      <span class="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-accent/15 text-accent font-mono font-bold text-[11px] sm:text-xs border border-accent/25 whitespace-nowrap shrink-0">
        ${realtimeArenaState.totalScore.toLocaleString()}đ
        ${realtimeArenaState.streak >= 2 ? ` • 🔥 x${realtimeArenaState.streak}` : ''}
      </span>
      ${myTeamCompactBadgeHtml}
      ${status === 'QUESTION' ? `
        <span class="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-subtle/80 border border-hairline font-mono font-bold text-[11px] sm:text-xs text-ink flex items-center gap-1 whitespace-nowrap shrink-0">
          <i class="fa-solid fa-stopwatch text-accent"></i>
          <span id="arena-countdown-timer">${isPaused ? 'Pause' : `${Math.max(0, Number(realtimeArenaState.timeRemainingSec) || 0)}s`}</span>
        </span>
      ` : ''}
    </div>
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        data-action="member-toggle-arena-sound"
        class="bht-btn bht-btn-ghost bht-btn-xs font-mono"
        title="Bật/Tắt Âm thanh"
      >
        <i class="fa-solid ${soundActive ? 'fa-volume-high text-accent' : 'fa-volume-xmark opacity-50'}"></i>
      </button>
      <button
        type="button"
        data-action="leave-realtime-arena"
        class="bht-btn bht-btn-ghost bht-btn-xs hover:text-err"
      >
        <i class="fa-solid fa-arrow-left mr-1 text-[10px]"></i><span class="hidden sm:inline">Rời phòng</span>
      </button>
    </div>
  `;

  // ==================================================================
  // 3. XÂY DỰNG KHUNG CÂU HỎI NỔI & BOTTOM DOCK THEO TỪNG PHA
  // ==================================================================
  let bottomSlotHtml = '';
  let questionFocusChoicesHtml = '';

  if (status === 'LOBBY') {
    const seatLabel = Number.isInteger(realtimeArenaState.mySeatIndex)
      ? `Bàn #${realtimeArenaState.mySeatIndex + 1}`
      : 'Đang xếp chỗ';

    bottomSlotHtml = `
      <div class="space-y-2">
        <div class="bht-arena-dock-collapsible space-y-2">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-hairline/40">
            <div class="text-xs flex items-center flex-wrap gap-1.5">
              <span class="px-2 py-0.5 rounded-md bg-accent/15 text-accent font-mono font-bold">${escapeHTML(seatLabel)}</span>
              ${myTeamBadgeHtml}
              <span class="opacity-80">Chạm vào bàn trống để đổi chỗ ngồi</span>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="text-xs font-medium flex items-center gap-1.5 shrink-0">
              <span class="opacity-80">Linh vật:</span>
              <strong class="text-accent font-bold">${escapeHTML(getMemberArenaAvatarLabel())}</strong>
            </div>
            <div class="bht-arena-mascot-grid w-full sm:w-auto">
              ${ARENA_MASCOTS.map(m => `
                <button
                  type="button"
                  data-action="member-select-arena-avatar"
                  data-avatar-id="${escapeHTML(m.id)}"
                  class="px-1 sm:px-2 py-1.5 sm:py-1 min-h-[58px] sm:min-h-0 rounded-xl border text-xs font-medium flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer ${currentAvatar === m.id ? 'bg-accent text-accent-fg font-bold shadow-xs border-accent ring-2 ring-accent/40' : 'bg-white/5 border-hairline/50 hover:border-accent/50'}"
                  title="${escapeHTML(m.label)}"
                  aria-label="${escapeHTML(m.label)}"
                >
                  ${renderMascotSvg(m.id, { size: 22, sitting: false, theme: activeTheme })}
                  <span class="text-[10px] sm:text-[11px] leading-tight text-center break-words line-clamp-2 max-w-full">${escapeHTML(m.label)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="pt-0.5 flex items-center justify-end">
          ${reactionBarHtml}
        </div>
      </div>
    `;
  } else if (status === 'QUESTION' || status === 'REVEAL') {
    const choicesHtml = (q && Array.isArray(q.luaChon) ? q.luaChon : []).map((choice, idx) => {
      const style = KAHOOT_STYLES[idx % KAHOOT_STYLES.length];
      const isThisSelected = realtimeArenaState.selectedAnswerIndex === idx;
      const isThisCorrect = idx === correctIdx;

      let btnClass = `${style.bg} text-white shadow-md border-2 border-transparent`;
      let statusBadgeHtml = '';
      if (isRevealed) {
        if (isThisCorrect) {
          btnClass = 'bg-emerald-600 text-white border-2 border-white shadow-xl ring-4 ring-emerald-400/50';
          statusBadgeHtml = '<span class="ml-auto inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/25 text-white text-[10px] font-bold shrink-0" aria-label="Đáp án đúng">✓</span>';
        } else if (isThisSelected) {
          btnClass = 'bg-rose-600 text-white opacity-80 border-2 border-white/60';
          statusBadgeHtml = '<span class="ml-auto inline-flex items-center justify-center w-5 h-5 rounded-full bg-black/25 text-white text-[10px] font-bold shrink-0" aria-label="Bạn chọn sai">✕</span>';
        } else {
          btnClass = 'bg-subtle text-ink-muted opacity-45 border-2 border-hairline';
        }
      } else if (isSelected) {
        if (isThisSelected) {
          btnClass = `${style.bg} text-white border-2 border-white ring-4 ring-accent shadow-2xl`;
          statusBadgeHtml = '<span class="ml-auto inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/25 text-white text-[10px] font-mono font-bold shrink-0"><i class="fa-solid fa-lock text-[9px]"></i></span>';
        } else {
          btnClass = `${style.bg} text-white opacity-40 grayscale-[30%] border-2 border-transparent`;
        }
      }

      const choiceTextStr = String(choice || '');
      const choiceTextSize = choiceTextStr.length > 75 ? 'text-[11px] sm:text-sm' : 'text-xs sm:text-sm md:text-base';

      return `
        <button
          type="button"
          data-action="select-arena-choice"
          data-choice-index="${idx}"
          class="bht-arena-choice-btn w-full p-2.5 sm:p-4 rounded-2xl transition-[opacity,transform,box-shadow,background-color] duration-200 text-left flex items-start gap-2 sm:gap-3 min-h-[68px] sm:min-h-[76px] ${btnClass} ${style.active}"
          ${isRevealed || isSelected ? 'disabled' : ''}
        >
          <span class="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-black/25 text-white font-mono font-bold text-[11px] sm:text-xs shrink-0 mt-0.5">
            ${style.shape} ${style.label}
          </span>
          <span class="font-semibold ${choiceTextSize} leading-snug break-words flex-1 min-w-0">${escapeHTML(choice)}</span>
          ${statusBadgeHtml}
        </button>
      `;
    }).join('');

    // Giữ nguyên lưới 2x2 và thanh đáy 1 dòng cố định suốt QUESTION và REVEAL để form không bị giật nhảy
    questionFocusChoicesHtml = `
      <div class="bht-arena-choices-grid grid grid-cols-2 gap-2 sm:gap-3">
        ${choicesHtml}
      </div>
    `;

    if (status === 'QUESTION') {
      bottomSlotHtml = `
        <div class="min-h-[36px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div class="flex items-center flex-wrap gap-1.5 font-mono">
            <span class="opacity-85">
              <i class="fa-solid fa-chair text-accent mr-1"></i>
              ${Number.isInteger(realtimeArenaState.mySeatIndex) ? `Bàn #${realtimeArenaState.mySeatIndex + 1}` : 'Đã vào lớp'}
            </span>
            ${isSelected
              ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold border border-emerald-500/30"><i class="fa-solid fa-lock text-[10px]"></i> Đã khóa đáp án ✓</span>'
              : '<span class="opacity-80">• Chạm đáp án để khóa</span>'}
            ${myTeamCompactBadgeHtml}
          </div>
          ${reactionBarHtml}
        </div>
      `;
    } else {
      const streakBadgeHtml = realtimeArenaState.lastCorrect && (realtimeArenaState.streak || 0) >= 2
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 font-mono text-[11px] font-extrabold border border-amber-500/30">🔥 x${realtimeArenaState.streak}</span>`
        : '';
      const statusLineHtml = realtimeArenaState.lastCorrect
        ? `<div class="flex items-center flex-wrap gap-1.5"><span class="font-bold text-emerald-500">🎉 CHÍNH XÁC! +${realtimeArenaState.lastPoints}đ</span>${streakBadgeHtml}${myTeamCompactBadgeHtml}</div>`
        : (realtimeArenaState.selectedAnswerIndex === null
          ? `<div class="flex items-center flex-wrap gap-1.5"><span class="font-bold text-amber-500">⏱️ Hết giờ • Xem đáp án đúng trên bảng</span>${myTeamCompactBadgeHtml}</div>`
          : `<div class="flex items-center flex-wrap gap-1.5"><span class="font-bold text-rose-500">❌ Chưa chính xác • Xem đáp án đúng</span>${myTeamCompactBadgeHtml}</div>`);

      bottomSlotHtml = `
        <div class="min-h-[36px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          ${statusLineHtml}
          ${reactionBarHtml}
        </div>
      `;
    }
  } else if (status === 'LEADERBOARD') {
    const list = realtimeArenaState.leaderboard || [];
    const myRankIdx = list.findIndex(p => String(p.mssv || '').trim().toUpperCase() === myMssv);
    const myRank = myRankIdx !== -1 ? myRankIdx + 1 : '--';

    bottomSlotHtml = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex items-center gap-2.5">
          <span class="w-9 h-9 rounded-xl bg-accent text-accent-fg font-mono font-extrabold text-sm flex items-center justify-center shrink-0">#${escapeHTML(String(myRank))}</span>
          <div>
            <p class="font-bold text-xs sm:text-sm">Thứ hạng hiện tại của bạn</p>
            <p class="text-[11px] opacity-80">Điểm tích lũy: <strong class="font-mono text-accent">${realtimeArenaState.totalScore.toLocaleString()}đ</strong> • Chờ Host qua câu tiếp theo...</p>
          </div>
        </div>
        ${reactionBarHtml}
      </div>
    `;
  } else {
    // PODIUM
    const list = realtimeArenaState.leaderboard || [];
    const myRankIdx = list.findIndex(p => String(p.mssv || '').trim().toUpperCase() === myMssv);
    const myRank = myRankIdx !== -1 ? myRankIdx + 1 : '--';
    const totalPlayers = Math.max(list.length, 1);

    let titleText = 'CHIẾN BINH TRI THỨC';
    let medalEmoji = '🎖️';
    if (myRank === 1) {
      titleText = 'QUÁN QUÂN ĐẤU TRƯỜNG';
      medalEmoji = '👑';
    } else if (myRank === 2) {
      titleText = 'Á QUÂN XUẤT SẮC';
      medalEmoji = '🥈';
    } else if (myRank === 3) {
      titleText = 'QUÝ QUÂN TÀI NĂNG';
      medalEmoji = '🥉';
    } else if (typeof myRank === 'number' && myRank <= 5) {
      titleText = 'TOP 5 KIỆN TƯỚNG';
      medalEmoji = '🌟';
    }

    bottomSlotHtml = `
      <div class="space-y-2.5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5">
            <div class="w-11 h-11 rounded-2xl bg-accent/15 text-accent flex items-center justify-center text-2xl shrink-0 border border-accent/25">
              ${medalEmoji}
            </div>
            <div>
              <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-extrabold uppercase bg-accent/15 text-accent mb-0.5">${escapeHTML(titleText)}</span>
              <h4 class="font-bold text-xs sm:text-sm">${escapeHTML(user ? (user.full_name || 'Thí sinh') : 'Thí sinh')}</h4>
              <p class="text-[11px] opacity-80">
                Hạng <strong class="font-mono text-accent">#${escapeHTML(String(myRank))}/${totalPlayers}</strong> •
                Tổng: <strong class="font-mono text-amber-400">${realtimeArenaState.totalScore.toLocaleString()}</strong> •
                Chuỗi Max: <strong class="font-mono text-rose-400">🔥 ${realtimeArenaState.maxStreak || 0}</strong>
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${reactionBarHtml}
            <button
              type="button"
              data-action="leave-realtime-arena"
              class="bht-btn bht-btn-primary bht-btn-sm font-bold px-4 shadow-sm"
            >
              <i class="fa-solid fa-arrow-left mr-1 text-xs"></i> Trở về bài học
            </button>
          </div>
        </div>

        <div class="bht-arena-dock-collapsible px-3 py-1.5 rounded-xl bg-accent/10 border border-accent/20 text-[11px] opacity-85 flex items-center gap-2">
          <i class="fa-solid fa-gift text-accent"></i>
          <span>${realtimeArenaState.rewardsSaved ? 'Đã ghi nhận phần thưởng vào hồ sơ cá nhân.' : 'Phần thưởng đang được Host tổng kết và đồng bộ.'}</span>
        </div>
      </div>
    `;
  }

  // Merge explanation into question for Blackboard display during REVEAL
  const questionForBoard = q
    ? {
        ...q,
        explanation: (isRevealed && realtimeArenaState.revealedResult && realtimeArenaState.revealedResult.explanation)
          ? realtimeArenaState.revealedResult.explanation
          : (q.giaiThich || q.explanation || '')
      }
    : null;

  const roomTitle = (getArenaActiveQuizRef() && getArenaActiveQuizRef().title)
    ? getArenaActiveQuizRef().title
    : 'Đấu Trường Giảng Đường 2.5D';

  const totalQuestions = realtimeArenaState.totalQuestions
    || (getArenaActiveQuizRef() && Array.isArray(getArenaActiveQuizRef().questions_json) ? getArenaActiveQuizRef().questions_json.length : 1);

  const answeredCount = Object.keys(realtimeArenaState.answeredMap || {}).length;
  const answerDistribution = status === 'REVEAL'
    ? computeAnswerDistribution(q, realtimeArenaState.revealedAnswersMap || {}, correctIdx)
    : null;

  const focusKey = `${realtimeArenaState.roomId || ''}_${realtimeArenaState.currentQuestionIndex || 0}`;
  const isFocusVisible = status === 'QUESTION' || (status === 'REVEAL' && !realtimeArenaState.revealHoldClosed);
  const skipFocusAnimation = Boolean(isFocusVisible && realtimeArenaState.lastAnimatedFocusKey === focusKey);
  if (isFocusVisible) {
    realtimeArenaState.lastAnimatedFocusKey = focusKey;
  }

  // Ghi nhớ vị trí cuộn trước khi thay thế innerHTML để tránh giật cuộn lên đầu trang trên Mobile
  const prevViewportEl = container.querySelector('.bht-arena-viewport');
  const prevDockEl = container.querySelector('.bht-arena-dock');
  const prevLbListEl = container.querySelector('.bht-arena-lb-list');
  const hasPrevArenaDom = Boolean(prevViewportEl || prevDockEl || prevLbListEl);
  const scrollSnapshot = hasPrevArenaDom
    ? {
        winX: typeof window !== 'undefined' ? (window.scrollX || window.pageXOffset || 0) : 0,
        winY: typeof window !== 'undefined'
          ? (window.scrollY || window.pageYOffset || (document.documentElement ? document.documentElement.scrollTop : 0) || 0)
          : 0,
        viewportTop: prevViewportEl ? prevViewportEl.scrollTop : 0,
        viewportLeft: prevViewportEl ? prevViewportEl.scrollLeft : 0,
        dockTop: prevDockEl ? prevDockEl.scrollTop : 0,
        dockLeft: prevDockEl ? prevDockEl.scrollLeft : 0,
        lbTop: prevLbListEl ? prevLbListEl.scrollTop : 0
      }
    : null;
  const prevMinHeight = container.style ? container.style.minHeight : '';
  const prevHeight = hasPrevArenaDom ? (container.offsetHeight || 0) : 0;
  if (prevHeight > 0 && container.style) {
    container.style.minHeight = `${prevHeight}px`;
  }

  container.innerHTML = renderClassroom2D({
    status,
    role: 'member',
    roomTitle,
    questionIndex: realtimeArenaState.currentQuestionIndex || 0,
    totalQuestions,
    question: questionForBoard,
    timeRemainingSec: realtimeArenaState.timeRemainingSec,
    durationSec: realtimeArenaState.durationSec || 20,
    isPaused,
    correctIndex: correctIdx,
    participants: participantsForRender,
    answeredMap: realtimeArenaState.answeredMap || {},
    answeredCount,
    revealedAnswersMap: realtimeArenaState.revealedAnswersMap || {},
    reactionsMap: realtimeArenaState.reactionsMap || {},
    leaderboard: realtimeArenaState.leaderboard || [],
    currentMssv: myMssv,
    allowSeatSelect: true,
    cameraState: getArenaCameraState('member'),
    teacherMood: realtimeArenaState.teacherMoodOverride,
    mcActionBanner: realtimeArenaState.mcActionBanner,
    leaderboardOverlay: realtimeArenaState.leaderboardOverlay,
    questionFocusChoicesHtml,
    showQuestionFocusInReveal: status === 'REVEAL' && !realtimeArenaState.revealHoldClosed,
    skipFocusAnimation,
    topActionsHtml,
    bottomSlotHtml,
    themeKey: realtimeArenaState.themeKey || 'auto',
    theme: activeTheme,
    campaigns: appState.campaigns || [],
    teamMode,
    answerDistribution,
    podiumAwards: status === 'PODIUM' ? (realtimeArenaState.podiumAwards || null) : null
  });

  syncArenaCameraDom('member');

  if (scrollSnapshot) {
    const restoreScrollPositions = () => {
      const nextViewportEl = container.querySelector('.bht-arena-viewport');
      if (nextViewportEl) {
        nextViewportEl.scrollTop = scrollSnapshot.viewportTop;
        nextViewportEl.scrollLeft = scrollSnapshot.viewportLeft;
      }
      const nextDockEl = container.querySelector('.bht-arena-dock');
      if (nextDockEl) {
        nextDockEl.scrollTop = scrollSnapshot.dockTop;
        nextDockEl.scrollLeft = scrollSnapshot.dockLeft;
      }
      const nextLbListEl = container.querySelector('.bht-arena-lb-list');
      if (nextLbListEl) {
        nextLbListEl.scrollTop = scrollSnapshot.lbTop;
      }
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function' && (scrollSnapshot.winY > 0 || scrollSnapshot.winX > 0)) {
        window.scrollTo(scrollSnapshot.winX, scrollSnapshot.winY);
      }
    };
    restoreScrollPositions();
    if (container.style) {
      container.style.minHeight = prevMinHeight;
    }
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(restoreScrollPositions);
    }
  } else if (container.style && prevHeight > 0) {
    container.style.minHeight = prevMinHeight;
  }

  const remaining = Math.max(0, Number(realtimeArenaState.timeRemainingSec) || 0);
  const isUrgent5s = status === 'QUESTION' && !isPaused && remaining > 0 && remaining <= 5;
  const arenaShell = container.querySelector('.bht-arena-shell')
    || document.querySelector('#member-realtime-arena-container .bht-arena-shell, [data-arena-shell="member"]');
  if (arenaShell) {
    arenaShell.classList.toggle('is-urgent-5s', isUrgent5s);
  }
}

/**
 * Dọn sạch các timer overlay BXH và hành động MC phía Member
 */
function clearMemberArenaOverlayTimers() {
  if (realtimeArenaState.revealHoldTimer) {
    clearTimeout(realtimeArenaState.revealHoldTimer);
    realtimeArenaState.revealHoldTimer = null;
  }
  if (realtimeArenaState.leaderboardDelayTimer) {
    clearTimeout(realtimeArenaState.leaderboardDelayTimer);
    realtimeArenaState.leaderboardDelayTimer = null;
  }
  if (realtimeArenaState.mcActionTimer) {
    clearTimeout(realtimeArenaState.mcActionTimer);
    realtimeArenaState.mcActionTimer = null;
  }
  if (realtimeArenaState.leaderboardOverlayTimer) {
    clearInterval(realtimeArenaState.leaderboardOverlayTimer);
    realtimeArenaState.leaderboardOverlayTimer = null;
  }
  realtimeArenaState.mcActionBanner = null;
  realtimeArenaState.teacherMoodOverride = null;
  realtimeArenaState.leaderboardOverlay = { visible: false, remainingSec: 12, totalSec: 12 };
}

/**
 * Tự mở chính Sidebar BXH bên phải trong 10–15s (mặc định 12s) rồi tự đóng
 * Chỉ cập nhật text đếm ngược trên DOM, tuyệt đối không re-render toàn sân khấu mỗi giây (0 lag)
 * @param {Object} payload
 */
function animateArenaScoreCounters() {
  if (typeof document === 'undefined' || typeof requestAnimationFrame !== 'function') return;
  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const els = document.querySelectorAll('[data-arena-count-to]');
  if (!els || els.length === 0) return;

  const duration = 520;
  const start = performance.now();
  const items = Array.from(els).map(el => ({
    el,
    from: Number(el.getAttribute('data-arena-count-from')) || 0,
    to: Number(el.getAttribute('data-arena-count-to')) || 0
  })).filter(it => it.to > it.from);

  if (items.length === 0) return;
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    items.forEach(({ el, from, to }) => {
      el.textContent = String(Math.round(from + (to - from) * eased));
    });
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function handleArenaShowLeaderboardOverlay(payload) {
  if (realtimeArenaState.leaderboardOverlayTimer) {
    clearInterval(realtimeArenaState.leaderboardOverlayTimer);
    realtimeArenaState.leaderboardOverlayTimer = null;
  }
  if (payload && Array.isArray(payload.leaderboard)) {
    realtimeArenaState.leaderboard = payload.leaderboard;
    syncLeaderboardToParticipants();
    renderRealtimeArenaUI();
  }
  animateArenaScoreCounters();
  const totalSec = Math.max(1, Number(payload && payload.durationSec) || 12);
  let remaining = totalSec;
  realtimeArenaState.leaderboardOverlay = {
    visible: true,
    remainingSec: remaining,
    totalSec
  };
  setArenaLeaderboardOpen('member', true);

  const updateMemberLbCountdown = (secVal, show) => {
    if (typeof document === 'undefined') return;
    const badge = document.querySelector('[data-arena-lb-countdown="member"]');
    if (!badge) return;
    if (show && secVal > 0) {
      badge.textContent = `${secVal}s`;
      badge.classList.remove('hidden');
    } else {
      badge.textContent = '';
      badge.classList.add('hidden');
    }
  };
  updateMemberLbCountdown(remaining, true);

  realtimeArenaState.leaderboardOverlayTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      memberCloseLeaderboardOverlay();
      return;
    }
    realtimeArenaState.leaderboardOverlay = { visible: true, remainingSec: remaining, totalSec };
    updateMemberLbCountdown(remaining, true);
  }, 1000);
}

/**
 * Member chủ động đóng sớm Sidebar BXH trên thiết bị của mình (0 re-render)
 */
export function memberCloseLeaderboardOverlay() {
  if (realtimeArenaState.leaderboardOverlayTimer) {
    clearInterval(realtimeArenaState.leaderboardOverlayTimer);
    realtimeArenaState.leaderboardOverlayTimer = null;
  }
  const totalSec = (realtimeArenaState.leaderboardOverlay && realtimeArenaState.leaderboardOverlay.totalSec) || 12;
  realtimeArenaState.leaderboardOverlay = {
    visible: false,
    remainingSec: 0,
    totalSec
  };
  setArenaLeaderboardOpen('member', false);
  if (typeof document !== 'undefined') {
    const badge = document.querySelector('[data-arena-lb-countdown="member"]');
    if (badge) {
      badge.textContent = '';
      badge.classList.add('hidden');
    }
  }
}

/**
 * Hiển thị hành động MC Thầy Gấu (hô giờ / nhắc lớp / giải thích đáp án)
 * @param {Object} payload
 */
function handleArenaMcAction(payload) {
  if (realtimeArenaState.mcActionTimer) {
    clearTimeout(realtimeArenaState.mcActionTimer);
    realtimeArenaState.mcActionTimer = null;
  }
  const type = (payload && payload.type) ? String(payload.type) : '';
  const mood = (type === 'announce_time' || type === 'remind')
    ? 'announce'
    : (type === 'explain' ? 'explain' : null);

  if (type === 'announce_time' || type === 'remind') {
    playReminderChime();
  }

  realtimeArenaState.teacherMoodOverride = mood;
  realtimeArenaState.mcActionBanner = {
    type,
    title: (payload && payload.title) ? String(payload.title) : '',
    text: (payload && payload.text) ? String(payload.text) : ''
  };

  const durationMs = Math.max(1000, Number(payload && payload.durationMs) || 5000);
  realtimeArenaState.mcActionTimer = setTimeout(() => {
    realtimeArenaState.mcActionBanner = null;
    realtimeArenaState.teacherMoodOverride = null;
    realtimeArenaState.mcActionTimer = null;
    renderRealtimeArenaUI();
  }, durationMs);

  renderRealtimeArenaUI();
}

/**
 * Host phát câu hỏi tiếp theo lên kênh Realtime Broadcast
 */
export function hostBroadcastNextQuestion() {
  if (!realtimeArenaChannel) {
    showToast('Chưa kết nối vào kênh Đấu trường Realtime!', 'warn');
    return;
  }

  let questions = [];
  try {
    if (getArenaActiveQuizRef() && getArenaActiveQuizRef().questions_json) {
      questions = typeof getArenaActiveQuizRef().questions_json === 'string'
        ? JSON.parse(getArenaActiveQuizRef().questions_json)
        : getArenaActiveQuizRef().questions_json;
    }
  } catch (e) { questions = []; }

  if (!questions || questions.length === 0) {
    questions = [
      {
        id: 1,
        cauHoi: 'Git commit có tác dụng chính là gì trong hệ thống Git?',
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

  const nextIndex = (realtimeArenaState.currentQuestionIndex !== null && realtimeArenaState.currentQuestion)
    ? (realtimeArenaState.currentQuestionIndex + 1) % questions.length
    : 0;

  const q = questions[nextIndex];
  realtimeArenaState.answeredParticipants = [];

  realtimeArenaChannel.send({
    type: 'broadcast',
    event: 'ARENA_START_QUESTION',
    payload: {
      question: q,
      questionIndex: nextIndex,
      totalQuestions: questions.length,
      durationSec: 20
    }
  });

  showToast(`Host đã phát Câu hỏi #${nextIndex + 1}!`, 'success');
}

/**
 * Host công bố đáp án chính xác và điểm số
 */
export function hostBroadcastReveal() {
  if (!realtimeArenaChannel || !realtimeArenaState.currentQuestion) return;
  const q = realtimeArenaState.currentQuestion;
  const correctIdx = q.dapAnDung !== undefined ? q.dapAnDung : (q.correctIndex !== undefined ? q.correctIndex : 0);

  realtimeArenaChannel.send({
    type: 'broadcast',
    event: 'ARENA_ANSWER_REVEAL',
    payload: {
      questionId: q.id,
      correctIndex: correctIdx,
      explanation: q.giaiThich || q.explanation || 'Đáp án chính xác đã được hệ thống xác nhận!'
    }
  });

  showToast('Host đã công bố đáp án chính xác!', 'info');
}

/**
 * Host kết thúc trận đấu trực tiếp
 */
export function hostBroadcastFinish() {
  if (!realtimeArenaChannel) return;

  realtimeArenaChannel.send({
    type: 'broadcast',
    event: 'ARENA_FINISH',
    payload: {}
  });

  showToast('Đã kết thúc trận đấu trực tiếp!', 'info');
}

