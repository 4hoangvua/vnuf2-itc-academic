/**
 * MODULE TRẮC NGHIỆM & ÔN TẬP THÀNH VIÊN (MEMBER QUIZ & ZEN ARENA)
 * Tách từ frontend/modules/member.js để tinh giản kích thước và module hóa hệ thống.
 * 
 * Phụ trách:
 * 1. State máy trạng thái phòng thi / ôn luyện (Zen Focus Arena)
 * 2. Timer đếm ngược, bàn phím tắt (Keyboard shortcuts 1-4, Z, X, S, M)
 * 3. Tự động chuyển câu 1.2s, bookmark câu hỏi, lọc câu sai
 * 4. Chấm điểm & ghi danh Leaderboard thời gian thực
 */

import { callApi, getSupabaseClient } from '../../services/api.js';
import { escapeHTML, isIdEqual } from '../../utils/dom.js';
import { 
  showToast, 
  showGlobalLoading, 
  hideGlobalLoading,
  setButtonLoading
} from '../ui.js';
import { 
  renderMemberQuizView, 
  renderQuizQuestionGridContent, 
  renderZenQuestionCard, 
  renderZenFooterDock,
  renderRealtimeArenaLobbyCard,
  ARENA_MASCOTS,
  getMemberArenaAvatar,
  getMemberArenaAvatarIcon,
  getMemberArenaAvatarLabel
} from '../templates/quizTemplates.js';
import {
  renderClassroom2D,
  renderMascotSvg,
  normalizeMascotId
} from '../templates/arenaClassroomTemplates.js';
import {
  syncArenaCameraDom,
  resetArenaCamera,
  clearArenaQuestionPeek,
  getArenaCameraState,
  setArenaLeaderboardOpen
} from '../arenaCamera.js';
import {
  getCurrentMemberUser,
  switchMemberSessionSubTab,
  getCurrentMemberDetailSessionId,
  setCurrentMemberDetailSessionId,
  openMemberSessionDetail
} from '../member.js';
import { appState } from '../store.js';
import { getClaimedGift } from '../gift2010.js';
import { playTing, playBuzz, playTick, playFanfare, playSoftClick, isSoundEnabled, toggleSound } from '../../utils/sound.js';
import { realtimeArenaState, renderRealtimeArenaUI, setArenaActiveQuizRef } from './memberArenaClient.js';

// State Quản lý Trắc nghiệm Ôn tập cho Member (Single-Question Focus & Gamification)
export let currentMemberQuiz = null;
export let currentMemberQuizResult = null;
export let lastPracticeResult = null;
export let currentQuizLeaderboard = [];
export let isTakingMemberQuiz = false;
export let currentQuizPool = [];
export let quizCurrentIndex = 0;
export let quizMode = 'practice'; // 'practice' (Instant Feedback) | 'exam' (Bấm giờ)
export let quizPoolType = 'session'; // 'session' | 'wrong' | 'bookmark'
export let quizAutoNext = typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function'
  ? (localStorage.getItem('bht_quiz_autonext') !== '0')
  : true;
export let memberQuizAnswers = {};
export let memberQuizAnswerResults = {}; // { [qId]: { isCorrect, correctIndex, explanation } }
export let memberQuizProfile = { streak_days: 0, coins_balance: 0, total_answered: 0, total_correct: 0, badges: [], wrong_q_ids: [], bookmarked_q_ids: [] };
export let memberQuizRemainingSeconds = null;
export let memberQuizTimerInterval = null;
export let memberQuizStartTime = null;
export let quizAutoNextTimeout = null;
export let isQuizKeydownBound = false;

/**
 * Lấy storage key để lưu tạm tiến trình ôn luyện Nhánh 2 (Ôn luyện tự do)
 * @param {string} sessionId
 * @param {string} quizId
 * @param {string} poolType
 * @returns {string}
 */
export function getPracticeDraftKey(sessionId, quizId, poolType = 'session') {
  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || 'GUEST';
  const targetId = poolType === 'session' ? (quizId || sessionId || 'session') : poolType;
  return `bht_quiz_practice_draft_${mssv}_${targetId}`;
}

/**
 * Lưu tiến trình ôn luyện Nhánh 2 vào localStorage
 * @param {string} sessionId
 * @param {string} quizId
 * @param {string} poolType
 */
export function savePracticeDraft(sessionId, quizId, poolType = 'session') {
  if (quizMode !== 'practice') return;
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') return;
    const key = getPracticeDraftKey(sessionId, quizId, poolType);
    const draftData = {
      answers: memberQuizAnswers || {},
      results: memberQuizAnswerResults || {},
      lastIndex: quizCurrentIndex || 0,
      timestamp: Date.now()
    };
    localStorage.setItem(key, JSON.stringify(draftData));
  } catch (e) {
    console.warn('Không thể lưu nháp tiến trình ôn luyện:', e);
  }
}

/**
 * Xóa tiến trình ôn luyện đã lưu khi hoàn thành hoặc làm lại
 * @param {string} sessionId
 * @param {string} quizId
 * @param {string} poolType
 */
export function clearPracticeDraft(sessionId, quizId, poolType = 'session') {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.removeItem !== 'function') return;
    const key = getPracticeDraftKey(sessionId, quizId, poolType);
    localStorage.removeItem(key);
  } catch (e) {}
}

/**
 * Cập nhật giao diện trong Zen Focus Arena (Phòng thi & Ôn luyện cao toàn màn hình)
 */
export function renderActiveZenQuizView() {
  const modal = document.getElementById('modal-quiz-zen-arena');
  if (!modal) return;

  modal.classList.remove('hidden');

  const totalCount = currentQuizPool.length;
  const safeIndex = Math.max(0, Math.min(quizCurrentIndex, totalCount - 1));
  const currentQ = currentQuizPool[safeIndex];
  if (!currentQ) return;

  const answeredCount = Object.keys(memberQuizAnswers).length;
  const progressPercent = totalCount ? Math.round(((safeIndex + 1) / totalCount) * 100) : 0;
  const isPractice = (quizMode === 'practice');
  const qidStr = String(currentQ.id).trim();
  const activeQuizId = currentMemberQuiz ? String(currentMemberQuiz.id || '').trim() : String(currentQ.quiz_id || '').trim();
  const isBookmarked = (memberQuizProfile.bookmarked_q_ids || []).some(id => {
    const s = String(id).trim();
    if (s === qidStr) return true;
    if (activeQuizId) return s === `${activeQuizId}_${qidStr}` || s === `${activeQuizId}:${qidStr}`;
    return s.endsWith('_' + qidStr) || s.endsWith(':' + qidStr);
  });

  // 1. Header Badges & Title
  const modeBadge = document.getElementById('zen-quiz-mode-badge');
  if (modeBadge) {
    if (isPractice) {
      modeBadge.className = 'bht-badge bg-accent-soft text-accent text-xs font-semibold';
      modeBadge.textContent = 'Phòng Ôn Luyện Tự Do';
    } else {
      modeBadge.className = 'bht-badge bht-badge-warn text-xs font-semibold';
      modeBadge.textContent = 'Bài Thi Chính Thức';
    }
  }

  const poolBadge = document.getElementById('zen-quiz-pool-badge');
  if (poolBadge) {
    if (quizPoolType === 'wrong') {
      poolBadge.classList.remove('hidden');
      poolBadge.className = 'bht-badge bht-badge-err text-[10px] font-mono';
      poolBadge.textContent = 'Đang ôn câu sai';
    } else if (quizPoolType === 'bookmark') {
      poolBadge.classList.remove('hidden');
      poolBadge.className = 'bht-badge bg-amber-500/10 text-amber-500 text-[10px] font-mono';
      poolBadge.textContent = 'Đang ôn câu đã lưu';
    } else {
      poolBadge.classList.add('hidden');
    }
  }

  const headerTitle = document.getElementById('zen-quiz-header-title');
  if (headerTitle) {
    headerTitle.textContent = currentMemberQuiz ? (currentMemberQuiz.title || 'Đề trắc nghiệm') : 'Ôn luyện câu hỏi';
  }

  // 2. Timer Container (hiển thị cho cả Nhánh 1 Thi chính thức & Nhánh 2 Ôn luyện tự do khi có cài thời gian)
  const timerContainer = document.getElementById('zen-quiz-timer-container');
  if (timerContainer) {
    if (memberQuizRemainingSeconds !== null) {
      timerContainer.classList.remove('hidden');
      timerContainer.classList.add('flex');
      const safeSecs = Math.max(0, Number(memberQuizRemainingSeconds) || 0);
      const m = Math.floor(safeSecs / 60);
      const s = safeSecs % 60;
      const timerEl = document.getElementById('zen-quiz-countdown-timer');
      if (timerEl) timerEl.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    } else {
      timerContainer.classList.add('hidden');
      timerContainer.classList.remove('flex');
    }
  }

  // 3. Bookmark Button
  const btnBookmark = document.getElementById('zen-btn-bookmark');
  if (btnBookmark) {
    btnBookmark.dataset.questionId = currentQ.id;
    if (isBookmarked) {
      btnBookmark.className = 'bht-btn bht-btn-ghost bht-btn-sm text-amber-500 p-2';
      btnBookmark.title = 'Bỏ đánh dấu sao (Phím S)';
    } else {
      btnBookmark.className = 'bht-btn bht-btn-ghost bht-btn-sm text-ink-muted hover:text-amber-500 p-2';
      btnBookmark.title = 'Đánh dấu sao câu này (Phím S)';
    }
  }

  // 4. Counter & Progress Bar
  const counterEl = document.getElementById('zen-quiz-counter');
  if (counterEl) counterEl.textContent = `${safeIndex + 1}/${totalCount}`;

  const progressBar = document.getElementById('zen-quiz-progress-bar');
  if (progressBar) progressBar.style.width = `${progressPercent}%`;

  // 5. Render Question Card
  const questionContainer = document.getElementById('zen-quiz-question-container');
  if (questionContainer) {
    questionContainer.innerHTML = renderZenQuestionCard(
      currentQ,
      safeIndex,
      totalCount,
      memberQuizAnswers[currentQ.id],
      memberQuizAnswerResults[currentQ.id],
      isPractice,
      isBookmarked,
      quizAutoNext
    );
  }

  // 6. Render Footer Navigation Dock
  const footerDock = document.getElementById('zen-quiz-footer-dock');
  if (footerDock) {
    footerDock.innerHTML = renderZenFooterDock(
      safeIndex,
      totalCount,
      answeredCount,
      isPractice,
      getCurrentMemberDetailSessionId(),
      currentMemberQuiz ? currentMemberQuiz.id : ''
    );
  }
}

/**
 * Đăng ký lắng nghe phím tắt toàn cục cho màn hình Trắc nghiệm (1 lần duy nhất)
 */
export function bindQuizKeyboardShortcuts() {
  if (isQuizKeydownBound) return;
  isQuizKeydownBound = true;

  window.addEventListener('keydown', (e) => {
    if (!isTakingMemberQuiz || !currentQuizPool || !currentQuizPool.length) return;

    const targetTag = (e.target && e.target.tagName) || '';
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;

    const currentQ = currentQuizPool[quizCurrentIndex];
    if (!currentQ) return;

    const optionMap = {
      '1': 0, 'a': 0, 'A': 0,
      '2': 1, 'b': 1, 'B': 1,
      '3': 2, 'c': 2, 'C': 2,
      '4': 3, 'd': 3, 'D': 3
    };

    if (optionMap[e.key] !== undefined) {
      const optIdx = optionMap[e.key];
      if (currentQ.luaChon && currentQ.luaChon[optIdx] !== undefined) {
        if (quizMode === 'exam' || !memberQuizAnswerResults[currentQ.id]) {
          handleSelectQuizOption(currentQ.id, optIdx);
        }
      }
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'z' || e.key === 'Z') {
      handlePrevQuizQuestion();
      return;
    }

    if (e.key === 'ArrowRight' || e.key === 'x' || e.key === 'X') {
      handleNextQuizQuestion();
      return;
    }

    if (e.key === 's' || e.key === 'S') {
      handleToggleQuizBookmark(currentQ.id);
      return;
    }

    if (e.key === 'm' || e.key === 'M' || e.key === 'g' || e.key === 'G') {
      handleOpenQuizGridModal();
      return;
    }

    if (e.key === 'Escape') {
      handleCloseQuizGridModal();
      return;
    }
  });
}

let activeQuizLoadPromise = null;
let lastQuizLoadedSid = '';
let lastQuizLoadedAt = 0;

/**
 * Tải và hiển thị Dashboard Quản lý Trắc nghiệm của buổi học cho Thành viên
 * @param {string} sessionId
 */
export async function loadMemberQuiz(sessionId) {
  const container = document.getElementById('member-subtab-quiz-content');
  if (!container || !sessionId) return;

  const sidKey = String(sessionId);
  if (activeQuizLoadPromise && lastQuizLoadedSid === sidKey) {
    return activeQuizLoadPromise;
  }
  if (lastQuizLoadedSid === sidKey && (Date.now() - lastQuizLoadedAt) < 800) {
    return;
  }
  lastQuizLoadedSid = sidKey;
  lastQuizLoadedAt = Date.now();

  const runLoad = async () => {
  const currentUser = getCurrentMemberUser();
  const currentMssv = currentUser.mssv || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || '';

  bindQuizKeyboardShortcuts();

  try {
    const res = await callApi('getQuizBySession', {
      session_id: sessionId,
      mssv: currentMssv,
      is_admin: false
    }, { skipCache: true });

    try {
      const profRes = await callApi('getMemberQuizProfile', { mssv: currentMssv });
      if (profRes.success && profRes.data) {
        const serverWrongIds = Array.isArray(profRes.data.wrong_q_ids) ? profRes.data.wrong_q_ids : [];
        const serverBookmarkedIds = Array.isArray(profRes.data.bookmarked_q_ids) ? profRes.data.bookmarked_q_ids : [];
        memberQuizProfile = {
          ...profRes.data,
          streak_days: Number(profRes.data.streak_days) || 0,
          coins_balance: Number(profRes.data.coins_balance) || 0,
          total_answered: Number(profRes.data.total_answered) || 0,
          total_correct: Number(profRes.data.total_correct) || 0,
          badges: Array.isArray(profRes.data.badges) ? profRes.data.badges : [],
          wrong_q_ids: serverWrongIds,
          bookmarked_q_ids: serverBookmarkedIds
        };

        // Lưu đồng bộ vào localStorage để cache local luôn khớp với Supabase SSOT
        try {
          if (typeof localStorage !== 'undefined' && currentMssv) {
            localStorage.setItem(`bht_quiz_wrong_ids_${currentMssv}`, JSON.stringify(serverWrongIds));
          }
        } catch (syncErr) {}
      }
    } catch (e) {
      console.warn('Không thể tải profile trắc nghiệm:', e);
    }

    if (res.success && res.data) {
      currentMemberQuiz = res.data.quiz || (res.data.id ? res.data : null);
      setArenaActiveQuizRef(currentMemberQuiz);
      currentMemberQuizResult = res.data.userResult || null;
      currentQuizLeaderboard = res.data.leaderboard || [];
      if (!isTakingMemberQuiz) {
        memberQuizAnswers = {};
        memberQuizAnswerResults = {};
        quizCurrentIndex = 0;
        quizPoolType = 'session';
        currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.questions_json || []) : [];

        if (memberQuizTimerInterval) {
          clearInterval(memberQuizTimerInterval);
          memberQuizTimerInterval = null;
        }

        // Đảm bảo đóng Zen Arena nếu đang mở
        const zenModal = document.getElementById('modal-quiz-zen-arena');
        if (zenModal) zenModal.classList.add('hidden');
      }

      const activeArenaRoom = res.data.activeArenaRoom || null;
      const claimedGift = getClaimedGift(currentUser);
      container.innerHTML = renderMemberQuizView(currentMemberQuiz, currentMemberQuizResult, {
        sessionId,
        memberProfile: memberQuizProfile,
        leaderboard: currentQuizLeaderboard,
        claimedGift: claimedGift,
        currentUser: currentUser,
        currentMssv: currentMssv,
        practiceResult: lastPracticeResult,
        activeArenaRoom
      });

      if (realtimeArenaState.isConnected) {
        renderRealtimeArenaUI();
      }
    } else {
      const claimedGift = getClaimedGift(currentUser);
      container.innerHTML = renderMemberQuizView(null, null, { sessionId, memberProfile: memberQuizProfile, claimedGift, currentUser, currentMssv });
    }
  } catch (err) {
    console.error('Lỗi khi tải đề trắc nghiệm:', err);
    container.innerHTML = `
      <div class="bht-card p-6 text-center text-xs text-ink-muted">
        <i class="fa-solid fa-triangle-exclamation text-amber-500 text-lg mb-2"></i>
        <p>Không thể tải đề trắc nghiệm. Vui lòng thử lại sau.</p>
      </div>
    `;
  }
  };
  activeQuizLoadPromise = runLoad().finally(() => {
    activeQuizLoadPromise = null;
  });
  return activeQuizLoadPromise;
}

/**
 * Bắt đầu làm Bài Thi Chính Thức (Tính giờ đếm ngược, nộp 1 lần duy nhất cho xếp hạng)
 * @param {string} sessionId
 * @param {string} quizId
 */
export async function handleStartOfficialQuiz(sessionId, quizId) {
  if (sessionId) setCurrentMemberDetailSessionId(sessionId);
  if (!currentMemberQuiz) return;

  // Nếu sinh viên đã có kết quả thi chính thức rồi -> Không cho thi lại để ghi đè điểm
  if (currentMemberQuizResult && currentMemberQuizResult.is_official !== false) {
    showToast('Bạn đã hoàn thành bài thi chính thức! Đang mở phòng ôn luyện...', 'info');
    handleStartPracticeQuiz(sessionId, quizId);
    return;
  }

  if (String(currentMemberQuiz.status || '').toLowerCase() !== 'open') {
    showToast('Đề thi tính giờ hiện đang đóng, không thể làm bài thi chính thức!', 'warning');
    return;
  }

  quizMode = 'exam';
  quizPoolType = 'session';
  isTakingMemberQuiz = true;

  const examLimit = Number(currentMemberQuiz.exam_question_limit) || (currentMemberQuiz.questions_json || []).length;
  currentQuizPool = (currentMemberQuiz.questions_json || []).slice(0, examLimit);
  quizCurrentIndex = 0;
  memberQuizAnswers = {};
  memberQuizAnswerResults = {};
  memberQuizStartTime = Date.now();

  const durationMinutes = Number(currentMemberQuiz.duration_minutes) || 10;
  startMemberQuizCountdown(sessionId, quizId, durationMinutes);

  renderActiveZenQuizView();
}

/**
 * Khởi chạy đồng hồ đếm ngược dùng chung cho cả phòng Thi chính thức & phòng Ôn luyện tự do
 * @param {string} sessionId
 * @param {string} quizId
 * @param {number} durationMinutes
 */
function startMemberQuizCountdown(sessionId, quizId, durationMinutes) {
  if (memberQuizTimerInterval) {
    clearInterval(memberQuizTimerInterval);
    memberQuizTimerInterval = null;
  }

  const mins = Number(durationMinutes) || 0;
  if (mins <= 0) {
    memberQuizRemainingSeconds = null;
    return;
  }

  memberQuizRemainingSeconds = Math.round(mins * 60);
  memberQuizTimerInterval = setInterval(() => {
    memberQuizRemainingSeconds--;
    const timerEl = document.getElementById('zen-quiz-countdown-timer');
    if (timerEl) {
      const safeSecs = Math.max(0, Number(memberQuizRemainingSeconds) || 0);
      const m = Math.floor(safeSecs / 60);
      const s = safeSecs % 60;
      timerEl.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }

    if (memberQuizRemainingSeconds <= 0) {
      clearInterval(memberQuizTimerInterval);
      memberQuizTimerInterval = null;
      showToast('Đã hết thời gian làm bài! Hệ thống đang tự động nộp bài...', 'info');
      handleSubmitMemberQuiz(sessionId, quizId);
    }
  }, 1000);
}

/**
 * Vào Phòng Ôn Luyện Toàn Màn Hình (Làm lại vô hạn lần, có giải thích tức thì & auto-next 1.2s)
 * @param {string} sessionId
 * @param {string} quizId
 * @param {string} [customPool] 'session' | 'wrong' | 'bookmark'
 */
export async function handleStartPracticeQuiz(sessionId, quizId, customPool) {
  const targetSid = sessionId || getCurrentMemberDetailSessionId();
  if (targetSid) setCurrentMemberDetailSessionId(targetSid);
  const pool = customPool || 'session';

  // Nếu currentMemberQuiz chưa có trong bộ nhớ, tự động nạp ngay trước khi kiểm tra
  if ((!currentMemberQuiz || (targetSid && String(currentMemberQuiz.session_id) !== String(targetSid))) && targetSid) {
    try {
      await loadMemberQuiz(targetSid);
    } catch (e) {
      console.warn('Lỗi tự động nạp đề trắc nghiệm trước khi ôn tập:', e);
    }
  }

  const hasOfficialResult = Boolean(currentMemberQuizResult && currentMemberQuizResult.is_official !== false);
  const quizStatus = String((currentMemberQuiz && currentMemberQuiz.status) || '').toLowerCase();
  const isOpen = Boolean(currentMemberQuiz && quizStatus === 'open');
  const hasLeaderboard = Boolean(currentQuizLeaderboard && currentQuizLeaderboard.length > 0);
  const isClosed = Boolean(currentMemberQuiz && quizStatus === 'closed');

  if (pool === 'session' && !hasOfficialResult && !isOpen && !hasLeaderboard && !isClosed) {
    showToast('Đề thi đang ở trạng thái chuẩn bị (bản nháp)! Vui lòng chờ Admin mở đề.', 'warning');
    return;
  }

  quizMode = 'practice';
  quizPoolType = pool;
  isTakingMemberQuiz = true;

  if (memberQuizTimerInterval) {
    clearInterval(memberQuizTimerInterval);
    memberQuizTimerInterval = null;
  }

  if (quizPoolType === 'wrong') {
    try {
      const res = await callApi('getPersonalQuizPool', { pool_type: 'wrong' });
      if (res.success && res.data && res.data.questions && res.data.questions.length) {
        currentQuizPool = res.data.questions;
      } else {
        showToast('Bạn hiện không có câu hỏi nào trong danh sách sai!', 'info');
        quizPoolType = 'session';
        currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.questions_json || []) : [];
      }
    } catch (e) {
      console.warn('Lỗi tải pool câu sai:', e);
      currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.questions_json || []) : [];
    }
  } else if (quizPoolType === 'bookmark') {
    try {
      const res = await callApi('getPersonalQuizPool', { pool_type: 'bookmark' });
      if (res.success && res.data && res.data.questions && res.data.questions.length) {
        currentQuizPool = res.data.questions;
      } else {
        showToast('Bạn chưa đánh dấu sao câu hỏi nào!', 'info');
        quizPoolType = 'session';
        currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.questions_json || []) : [];
      }
    } catch (e) {
      console.warn('Lỗi tải pool bookmark:', e);
      currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.questions_json || []) : [];
    }
  } else {
    currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.questions_json || []) : [];
  }

  if (!currentQuizPool.length) {
    showToast('Không có câu hỏi nào để bắt đầu ôn tập!', 'warning');
    return;
  }

  quizCurrentIndex = 0;
  memberQuizAnswers = {};
  memberQuizAnswerResults = {};
  memberQuizStartTime = Date.now();

  const practiceMinutes = currentMemberQuiz ? (Number(currentMemberQuiz.duration_minutes) || 0) : 0;
  startMemberQuizCountdown(sessionId, quizId || (currentMemberQuiz ? currentMemberQuiz.id : ''), practiceMinutes);

  // Khôi phục tiến trình ôn luyện đã lưu nếu có
  try {
    const draftKey = getPracticeDraftKey(sessionId, quizId || (currentMemberQuiz ? currentMemberQuiz.id : ''), quizPoolType);
    const savedDraftRaw = (typeof localStorage !== 'undefined') ? localStorage.getItem(draftKey) : null;
    if (savedDraftRaw) {
      const savedDraft = JSON.parse(savedDraftRaw);
      if (savedDraft && typeof savedDraft.answers === 'object' && Object.keys(savedDraft.answers).length > 0) {
        memberQuizAnswers = savedDraft.answers || {};
        memberQuizAnswerResults = savedDraft.results || {};
        const restoredIdx = Number(savedDraft.lastIndex);
        if (!isNaN(restoredIdx) && restoredIdx >= 0 && restoredIdx < currentQuizPool.length) {
          quizCurrentIndex = restoredIdx;
        }
        showToast(`Đã khôi phục tiến trình ôn luyện (${Object.keys(memberQuizAnswers).length}/${currentQuizPool.length} câu đã làm)!`, 'info');
      }
    }
  } catch (draftErr) {
    console.warn('Lỗi khôi phục nháp ôn luyện:', draftErr);
  }

  renderActiveZenQuizView();
}

/**
 * Hàm wrapper tương thích ngược cho start-member-quiz
 */
export function handleStartMemberQuiz(sessionId, quizId, customMode) {
  if (customMode === 'exam') {
    handleStartOfficialQuiz(sessionId, quizId);
  } else {
    handleStartPracticeQuiz(sessionId, quizId);
  }
}

/**
 * Chọn phương án trắc nghiệm trong Zen Arena
 * @param {number|string} questionId
 * @param {number|string} optionIndex
 */
export async function handleSelectQuizOption(questionId, optionIndex) {
  if (!isTakingMemberQuiz) return;
  const optIdx = Number(optionIndex);
  memberQuizAnswers[questionId] = optIdx;

  if (quizMode === 'practice') {
    if (memberQuizAnswerResults[questionId]) return;

    // 1. Chấm điểm tại chỗ tức thì (Local-First: 0ms latency, 0 API call, bảo toàn quota GAS 100%)
    const currentQ = currentQuizPool[quizCurrentIndex] || currentQuizPool.find(q => String(q.id) === String(questionId));
    const hasAnswerKey = currentQ && currentQ.dapAnDung !== undefined;
    const isCorrect = hasAnswerKey ? (optIdx === Number(currentQ.dapAnDung)) : false;

    memberQuizAnswerResults[questionId] = {
      isCorrect: isCorrect,
      correctIndex: hasAnswerKey ? Number(currentQ.dapAnDung) : optIdx,
      explanation: (currentQ && currentQ.giaiThich) || ''
    };

    // 2. Cập nhật hồ sơ học tập & kho câu sai cục bộ
    memberQuizProfile.total_answered = (memberQuizProfile.total_answered || 0) + 1;
    const strQid = String(questionId).trim();
    const qQuizId = String((currentQ && currentQ.quiz_id) || (currentMemberQuiz && currentMemberQuiz.id) || '').trim();
    const qGlobalKey = qQuizId ? `${qQuizId}_${strQid}` : strQid;

    if (isCorrect) {
      memberQuizProfile.total_correct = (memberQuizProfile.total_correct || 0) + 1;
      memberQuizProfile.wrong_q_ids = (memberQuizProfile.wrong_q_ids || []).filter(id => {
        const s = String(id).trim();
        if (s === strQid) return false;
        if (qQuizId && (s === `${qQuizId}:${strQid}` || s === `${qQuizId}_${strQid}`)) return false;
        if (s.endsWith(':' + strQid) || s.endsWith('_' + strQid)) return false;
        return true;
      });
    } else {
      if (!Array.isArray(memberQuizProfile.wrong_q_ids)) memberQuizProfile.wrong_q_ids = [];
      const alreadyHas = memberQuizProfile.wrong_q_ids.some(id => {
        const s = String(id).trim();
        return s === strQid || s === qGlobalKey || (qQuizId && s === `${qQuizId}:${strQid}`) || s.endsWith(':' + strQid) || s.endsWith('_' + strQid);
      });
      if (!alreadyHas) {
        memberQuizProfile.wrong_q_ids.push(qQuizId ? `${qQuizId}:${strQid}` : strQid);
      }
    }

    // 3. Tự động lưu kho câu sai vào localStorage & đồng bộ
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
        const currentUser = getCurrentMemberUser();
        const mssv = (currentUser && currentUser.mssv) || 'GUEST';
        localStorage.setItem(`bht_quiz_wrong_ids_${mssv}`, JSON.stringify(memberQuizProfile.wrong_q_ids));
        if (mssv && mssv !== 'GUEST') {
          callApi('updateWrongQuestions', { mssv, wrong_q_ids: memberQuizProfile.wrong_q_ids }).catch(() => {});
        }
      }
    } catch (storageErr) {}

    renderActiveZenQuizView();

    // 4. Tự động lưu nháp tiến trình ôn luyện Nhánh 2
    savePracticeDraft(
      getCurrentMemberDetailSessionId(),
      currentMemberQuiz ? currentMemberQuiz.id : '',
      quizPoolType
    );

    // Tự động chuyển câu sau 1.2s nếu chọn đúng
    if (quizAutoNext && memberQuizAnswerResults[questionId]?.isCorrect) {
      if (quizAutoNextTimeout) clearTimeout(quizAutoNextTimeout);
      quizAutoNextTimeout = setTimeout(() => {
        if (isTakingMemberQuiz && quizCurrentIndex < currentQuizPool.length - 1) {
          handleNextQuizQuestion();
        }
      }, 1200);
    }
  } else {
    // Exam mode
    renderActiveZenQuizView();
  }
}

/**
 * Chuyển sang câu hỏi tiếp theo
 */
export function handleNextQuizQuestion() {
  if (!isTakingMemberQuiz || !currentQuizPool.length) return;
  if (quizCurrentIndex < currentQuizPool.length - 1) {
    quizCurrentIndex++;
    if (quizMode === 'practice') {
      savePracticeDraft(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.id : '', quizPoolType);
    }
    renderActiveZenQuizView();
  }
}

/**
 * Lùi về câu hỏi trước đó
 */
export function handlePrevQuizQuestion() {
  if (!isTakingMemberQuiz || !currentQuizPool.length) return;
  if (quizCurrentIndex > 0) {
    quizCurrentIndex--;
    if (quizMode === 'practice') {
      savePracticeDraft(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.id : '', quizPoolType);
    }
    renderActiveZenQuizView();
  }
}

/**
 * Nhảy trực tiếp đến câu hỏi chỉ định (từ Modal Ma trận câu hỏi)
 * @param {number|string} index
 */
export function handleJumpQuizQuestion(index) {
  const idx = Number(index);
  if (!currentQuizPool.length || isNaN(idx)) return;
  quizCurrentIndex = Math.max(0, Math.min(idx, currentQuizPool.length - 1));
  if (quizMode === 'practice') {
    savePracticeDraft(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.id : '', quizPoolType);
  }
  handleCloseQuizGridModal();
  renderActiveZenQuizView();
}

/**
 * Bật/tắt tùy chọn tự động chuyển câu (1.2s)
 * @param {Event} e
 */
export function handleToggleQuizAutoNext(e) {
  const isChecked = e && e.target ? !!e.target.checked : !quizAutoNext;
  quizAutoNext = isChecked;
  if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
    localStorage.setItem('bht_quiz_autonext', isChecked ? '1' : '0');
  }
  showToast(isChecked ? 'Đã bật tự động chuyển câu sau 1.2s' : 'Đã tắt tự động chuyển câu', 'info');
}

/**
 * Đánh dấu sao câu hỏi để ôn tập lại sau
 * @param {number|string} [questionId]
 */
export async function handleToggleQuizBookmark(questionId) {
  const currentQ = currentQuizPool && currentQuizPool[quizCurrentIndex];
  const targetQid = questionId || (currentQ ? currentQ.id : null);
  if (!targetQid) return;
  const currentQzId = currentMemberQuiz ? (currentMemberQuiz.id || '') : (currentQ ? (currentQ.quiz_id || '') : '');

  try {
    const res = await callApi('toggleQuestionBookmark', {
      question_id: targetQid,
      quiz_id: currentQzId
    });
    if (res && res.success) {
      const isBookmarked = (res.data && res.data.bookmarked !== undefined)
        ? res.data.bookmarked
        : (res.bookmarked !== undefined ? res.bookmarked : Boolean(res.is_bookmarked));

      const strId = String(targetQid);
      const fullKey = currentQzId ? `${currentQzId}_${strId}` : strId;

      if (res.data && Array.isArray(res.data.bookmarked_q_ids)) {
        memberQuizProfile.bookmarked_q_ids = res.data.bookmarked_q_ids;
      } else {
        if (!Array.isArray(memberQuizProfile.bookmarked_q_ids)) memberQuizProfile.bookmarked_q_ids = [];
        if (isBookmarked) {
          if (!memberQuizProfile.bookmarked_q_ids.includes(strId) && !memberQuizProfile.bookmarked_q_ids.includes(fullKey)) {
            memberQuizProfile.bookmarked_q_ids.push(fullKey);
          }
        } else {
          memberQuizProfile.bookmarked_q_ids = memberQuizProfile.bookmarked_q_ids.filter(
            id => id !== strId && id !== fullKey && !String(id).endsWith('_' + strId)
          );
        }
      }
      showToast(isBookmarked ? 'Đã đánh dấu sao câu hỏi này!' : 'Đã bỏ đánh dấu sao câu hỏi!', isBookmarked ? 'success' : 'info');

      if (isTakingMemberQuiz) {
        renderActiveZenQuizView();
      } else {
        loadMemberQuiz(getCurrentMemberDetailSessionId());
      }
    }
  } catch (e) {
    console.error('Lỗi khi đánh dấu câu hỏi:', e);
  }
}

/**
 * Chuyển đổi nguồn câu hỏi ôn tập (Đề thi, Câu làm sai, hoặc Câu đã đánh dấu sao)
 * @param {string} pool 'session' | 'wrong' | 'bookmark'
 */
export async function handleSwitchQuizPool(pool) {
  quizPoolType = pool || 'session';
  if (pool === 'wrong') {
    showToast('Đang mở phòng ôn luyện các câu làm sai...', 'info');
  } else if (pool === 'bookmark') {
    showToast('Đang mở phòng ôn luyện các câu đã đánh dấu sao...', 'info');
  }
  await handleStartPracticeQuiz(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.id : '', pool);
}

/**
 * Mở Modal ma trận câu hỏi (Question Grid)
 */
export function handleOpenQuizGridModal() {
  const modal = document.getElementById('modal-quiz-question-grid');
  const container = document.getElementById('modal-quiz-grid-container');
  if (!modal || !container) return;

  container.innerHTML = renderQuizQuestionGridContent(
    currentQuizPool,
    memberQuizAnswers,
    memberQuizAnswerResults,
    quizCurrentIndex,
    memberQuizProfile.bookmarked_q_ids || []
  );

  modal.classList.remove('hidden');
}

/**
 * Đóng Modal ma trận câu hỏi
 */
export function handleCloseQuizGridModal() {
  const modal = document.getElementById('modal-quiz-question-grid');
  if (modal) modal.classList.add('hidden');
}

/**
 * Thoát khỏi Zen Focus Arena quay lại Dashboard
 */
export async function handleExitTakingQuiz() {
  const currentSid = getCurrentMemberDetailSessionId();
  if (quizMode === 'exam') {
    const isConfirmed = confirm('Bạn đang trong bài thi tính giờ chính thức. Nếu thoát ra, hệ thống sẽ tự động nộp kết quả theo các câu bạn đã chọn. Bạn có chắc chắn muốn nộp bài và thoát?');
    if (!isConfirmed) return;
    const exitBtn = document.querySelector('[data-action="exit-taking-quiz"]');
    if (exitBtn) setButtonLoading(exitBtn, true);
    try {
      await handleSubmitMemberQuiz(currentSid, currentMemberQuiz ? currentMemberQuiz.id : '', exitBtn);
    } finally {
      if (exitBtn) setButtonLoading(exitBtn, false);
    }
    return;
  }

  // Chế độ ôn luyện -> Lưu lại tiến trình nháp trước khi thoát
  savePracticeDraft(currentSid, currentMemberQuiz ? currentMemberQuiz.id : '', quizPoolType);

  if (memberQuizTimerInterval) {
    clearInterval(memberQuizTimerInterval);
    memberQuizTimerInterval = null;
  }
  isTakingMemberQuiz = false;
  const zenModal = document.getElementById('modal-quiz-zen-arena');
  if (zenModal) zenModal.classList.add('hidden');

  switchMemberSessionSubTab('quiz');
  loadMemberQuiz(currentSid);
  const quizSubtabBtn = document.getElementById('btn-member-subtab-quiz');
  if (quizSubtabBtn) quizSubtabBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/**
 * Cuộn tới phần xem lại chi tiết bài thi
 */
export function handleOpenQuizReviewDrawer() {
  const el = document.getElementById('member-quiz-review-section');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    showToast('Chưa có chi tiết bài làm để xem lại.', 'info');
  }
}

/**
 * Nộp bài trắc nghiệm
 * @param {string} sessionId
 * @param {string} quizId
 * @param {HTMLElement|null} [triggerBtn] Nút bấm trigger để xoay đồng bộ spinner loading
 */
export async function handleSubmitMemberQuiz(sessionId, quizId, triggerBtn = null) {
  const currentUser = getCurrentMemberUser();
  const mssv = currentUser.mssv || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || '';
  const fullName = currentUser.full_name || '';
  const currentSid = sessionId || getCurrentMemberDetailSessionId();

  if (memberQuizTimerInterval) {
    clearInterval(memberQuizTimerInterval);
    memberQuizTimerInterval = null;
  }

  const timeSpentSec = memberQuizStartTime ? Math.round((Date.now() - memberQuizStartTime) / 1000) : 0;
  const isPractice = (quizMode === 'practice');

  // Khóa và hiển thị spinner xoay đồng bộ trên nút Submit (Cả nhánh 1 và nhánh 2)
  const submitBtn = triggerBtn || document.querySelector('[data-action="submit-member-quiz"]');
  if (submitBtn) setButtonLoading(submitBtn, true);

  // Nhánh 2: Ôn luyện tự do (Hoàn toàn Local-First: 0ms, không gửi API lên Supabase, không thay đổi BXH)
  if (isPractice) {
    let correctCount = 0;
    const questions = currentQuizPool || [];
    const totalCount = questions.length || 1;

    questions.forEach(q => {
      const ans = memberQuizAnswers[q.id];
      const isAnsCorrect = ans !== undefined && Number(ans) === Number(q.dapAnDung);
      if (isAnsCorrect) {
        correctCount++;
        const strQid = String(q.id).trim();
        const qQuizId = String(q.quiz_id || (currentMemberQuiz && currentMemberQuiz.id) || '').trim();
        memberQuizProfile.wrong_q_ids = (memberQuizProfile.wrong_q_ids || []).filter(id => {
          const s = String(id).trim();
          if (s === strQid) return false;
          if (qQuizId && (s === `${qQuizId}:${strQid}` || s === `${qQuizId}_${strQid}`)) return false;
          if (s.endsWith(':' + strQid) || s.endsWith('_' + strQid)) return false;
          return true;
        });
      }
    });

    const mssvKey = mssv || 'GUEST';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`bht_quiz_wrong_ids_${mssvKey}`, JSON.stringify(memberQuizProfile.wrong_q_ids));
        if (mssvKey !== 'GUEST') {
          callApi('updateWrongQuestions', { mssv: mssvKey, wrong_q_ids: memberQuizProfile.wrong_q_ids }).catch(() => {});
        }
      }
    } catch (e) {}
    const score = Math.round((correctCount / totalCount) * 100);

    // Lưu kết quả ôn luyện cục bộ để phục vụ phần Xem Lời Giải & Đối chiếu đáp án
    lastPracticeResult = {
      id: 'PRACTICE_' + Date.now(),
      quiz_id: quizId || (currentMemberQuiz ? currentMemberQuiz.id : ''),
      session_id: currentSid,
      mssv: mssv,
      student_name: fullName || mssv,
      score: score,
      correct_count: correctCount,
      total_count: totalCount,
      answers_json: { ...memberQuizAnswers },
      submitted_at: new Date().toLocaleString('vi-VN'),
      time_spent_seconds: timeSpentSec,
      is_official: false
    };

    // Xóa bản nháp tiến trình ôn luyện
    clearPracticeDraft(currentSid, quizId || (currentMemberQuiz ? currentMemberQuiz.id : ''), quizPoolType);

    // Đóng Zen Arena và đưa người dùng về Sub-tab Trắc Nghiệm
    const zenModal = document.getElementById('modal-quiz-zen-arena');
    if (zenModal) zenModal.classList.add('hidden');
    isTakingMemberQuiz = false;

    switchMemberSessionSubTab('quiz');

    // Cập nhật lại giao diện Dashboard để kích hoạt ngay phần Xem Lời Giải Chi Tiết
    const container = document.getElementById('member-subtab-quiz-content');
    if (container && currentMemberQuiz) {
      const claimedGift = getClaimedGift(currentUser);
      container.innerHTML = renderMemberQuizView(currentMemberQuiz, currentMemberQuizResult, {
        sessionId: currentSid,
        memberProfile: memberQuizProfile,
        leaderboard: currentQuizLeaderboard,
        claimedGift: claimedGift,
        currentUser: currentUser,
        currentMssv: mssv,
        practiceResult: lastPracticeResult
      });
    }

    showToast(`Hoàn thành ôn luyện! Bạn đạt ${score}/100 điểm (${correctCount}/${totalCount} câu đúng). Điểm thi và Bảng xếp hạng được bảo lưu nguyên vẹn.`, 'success');

    // Tự động cuộn xuống phần Xem Lời Giải để thành viên xem chi tiết từng câu
    setTimeout(() => {
      const reviewSection = document.getElementById('member-quiz-review-section');
      if (reviewSection) {
        reviewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 250);

    if (submitBtn) setButtonLoading(submitBtn, false);
    return;
  }

  // Nhánh 1: Nộp bài thi chính thức (Gửi lên Supabase, tính điểm vào Bảng Xếp Hạng)
  showGlobalLoading('Đang chấm điểm bài thi chính thức...');
  try {
    const res = await callApi('submitQuiz', {
      quiz_id: quizId || (currentMemberQuiz ? currentMemberQuiz.id : ''),
      session_id: currentSid,
      mssv,
      student_name: fullName,
      answers_json: memberQuizAnswers,
      time_spent_seconds: timeSpentSec,
      is_official: true,
      is_practice: false
    });

    // Sau khi đã nộp bài ôn luyện thành công, xóa bản nháp để lần sau làm mới
    if (isPractice) {
      clearPracticeDraft(currentSid, quizId || (currentMemberQuiz ? currentMemberQuiz.id : ''), quizPoolType);
    }

    // Đóng Zen Arena và đưa người dùng về Sub-tab Trắc Nghiệm để xem kết quả & xếp hạng
    const zenModal = document.getElementById('modal-quiz-zen-arena');
    if (zenModal) zenModal.classList.add('hidden');
    isTakingMemberQuiz = false;

    switchMemberSessionSubTab('quiz');
    const quizSubtabBtn = document.getElementById('btn-member-subtab-quiz');
    if (quizSubtabBtn) quizSubtabBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });

    if (res.success && res.data) {
      const score = (res.data.result && res.data.result.score !== undefined)
        ? res.data.result.score
        : (res.data.score !== undefined ? res.data.score : 0);

      if (!isPractice) {
        currentMemberQuizResult = res.data.result || res.data;
        try {
          if (typeof localStorage !== 'undefined' && currentMemberQuizResult) {
            localStorage.setItem('bht_quiz_user_result', JSON.stringify(currentMemberQuizResult));
          }
        } catch (e) {}
      }
      if (res.data.quiz) currentMemberQuiz = res.data.quiz;

      showToast(isPractice 
        ? `Hoàn thành ôn luyện! Bạn đạt ${score}/100 điểm.` 
        : `Nộp bài thi thành công! Bạn đạt ${score}/100 điểm và đã được ghi danh trên Bảng Xếp Hạng.`, 
        'success'
      );

      // Cập nhật kho câu sai theo kết quả bài thi chính thức vừa nộp
      try {
        const questions = (currentMemberQuiz && currentMemberQuiz.questions_json) || currentQuizPool || [];
        const qQuizId = String(quizId || (currentMemberQuiz && currentMemberQuiz.id) || '').trim();
        let wrongList = [...(memberQuizProfile.wrong_q_ids || [])];

        questions.forEach(q => {
          const ans = memberQuizAnswers[q.id];
          if (ans === undefined) return;
          const isAnsCorrect = Number(ans) === Number(q.dapAnDung);
          const strQid = String(q.id).trim();

          if (isAnsCorrect) {
            wrongList = wrongList.filter(id => {
              const s = String(id).trim();
              if (s === strQid) return false;
              if (qQuizId && (s === `${qQuizId}:${strQid}` || s === `${qQuizId}_${strQid}`)) return false;
              if (s.endsWith(':' + strQid) || s.endsWith('_' + strQid)) return false;
              return true;
            });
          } else {
            const hasIt = wrongList.some(id => {
              const s = String(id).trim();
              return s === strQid || (qQuizId && s === `${qQuizId}:${strQid}`) || s.endsWith(':' + strQid) || s.endsWith('_' + strQid);
            });
            if (!hasIt) {
              wrongList.push(qQuizId ? `${qQuizId}:${strQid}` : strQid);
            }
          }
        });

        memberQuizProfile.wrong_q_ids = wrongList;
        if (typeof localStorage !== 'undefined' && mssv) {
          localStorage.setItem(`bht_quiz_wrong_ids_${mssv}`, JSON.stringify(wrongList));
        }
        if (mssv && mssv !== 'GUEST') {
          await callApi('updateWrongQuestions', { mssv, wrong_q_ids: wrongList }).catch(() => {});
        }
      } catch (syncWrongErr) {}

      // Tải lại Dashboard để cập nhật Leaderboard và Thẻ điểm
      await loadMemberQuiz(currentSid);
    } else {
      showToast(res.message || 'Không thể nộp bài trắc nghiệm!', 'error');
      await loadMemberQuiz(currentSid);
    }
  } catch (err) {
    console.error('Lỗi khi nộp bài trắc nghiệm:', err);
    showToast('Đã xảy ra lỗi khi nộp bài. Vui lòng thử lại!', 'error');
    const zenModal = document.getElementById('modal-quiz-zen-arena');
    if (zenModal) zenModal.classList.add('hidden');
    isTakingMemberQuiz = false;
    switchMemberSessionSubTab('quiz');
    const quizSubtabBtn = document.getElementById('btn-member-subtab-quiz');
    if (quizSubtabBtn) quizSubtabBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    loadMemberQuiz(currentSid);
  } finally {
    hideGlobalLoading();
    if (submitBtn) setButtonLoading(submitBtn, false);
  }
}

/**
 * Làm lại bài trắc nghiệm (vào thẳng phòng ôn luyện và xóa nháp cũ)
 * @param {string} sessionId
 * @param {string} quizId
 */
export function handleRetakeMemberQuiz(sessionId, quizId) {
  clearPracticeDraft(sessionId, quizId, 'session');
  handleStartPracticeQuiz(sessionId, quizId, 'session');
}

/**
 * Xử lý khi sinh viên bấm áp dụng Voucher 20/10 (+10 điểm) vào kết quả bài thi trắc nghiệm
 * @param {string} sessionId Mã buổi học
 * @param {string} giftCode Mã voucher 20/10
 */
export async function handleApplyQuizBonusVoucher(sessionId, giftCode) {
  if (!sessionId) return;
  const user = getCurrentMemberUser();
  if (!user || !user.mssv) return;

  // 1. Kiểm tra trạng thái Voucher: Chỉ cho phép áp dụng khi trạng thái là 'active'
  const gift = getClaimedGift(user);
  const status = String((gift && gift.status) || 'active').toLowerCase();
  const isUsed = status === 'used' || Boolean(gift && (gift.used_at || gift.applied_session_id));

  if (isUsed) {
    showToast('Voucher này đã được sử dụng trước đó, không thể áp dụng lại!', 'warning');
    return;
  }

  if (status !== 'active') {
    showToast(`Voucher không ở trạng thái sẵn sàng sử dụng (Trạng thái: ${status})!`, 'warning');
    return;
  }

  const isOct20Voucher = gift && String(gift.campaign_id || '').toUpperCase() === 'OCT20';
  const voucherLabel = isOct20Voucher
    ? 'Voucher 20/10 (+10 điểm)'
    : ((gift && gift.gift_name) || 'Thẻ Điểm Thưởng Học Thuật (+10 điểm)');

  if (!confirm(`Bạn có chắc chắn muốn áp dụng ${voucherLabel} vào kết quả bài thi trắc nghiệm này? Thao tác này sẽ cộng trực tiếp 10 điểm vào bảng xếp hạng của bạn.`)) {
    return;
  }

  showToast(`Đang áp dụng ${voucherLabel}...`, 'info');

  try {
    const resolvedClaimCode = giftCode || (gift && gift.claim_code) || '';
    const res = await callApi('applyQuizBonusVoucher', {
      session_id: sessionId,
      sessionId: sessionId,
      mssv: user.mssv,
      claim_code: resolvedClaimCode,
      giftCode: resolvedClaimCode
    });

    if (res && res.success) {
      // Đánh dấu voucher đã sử dụng trong state cục bộ & localStorage
      if (gift) {
        gift.status = 'used';
        gift.used_at = new Date().toISOString();
        gift.applied_session_id = sessionId;
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(`bht_claimed_gift_${String(user.mssv).trim().toUpperCase()}`, JSON.stringify(gift));
          }
        } catch (_) {}
      }
      showToast(res.message || 'Đã áp dụng Thẻ +10 điểm thành công!', 'success');
      // Tải lại giao diện quiz để cập nhật điểm mới và bảng xếp hạng
      await loadMemberQuiz(sessionId);
    } else {
      showToast((res && res.message) ? res.message : 'Không thể áp dụng voucher lúc này!', 'error');
    }
  } catch (err) {
    console.error('Lỗi khi áp dụng voucher quiz:', err);
    showToast('Lỗi áp dụng voucher: ' + (err.message || err.toString()), 'error');
  }
}

// Alias tương thích
export const applyQuizBonusVoucher = handleApplyQuizBonusVoucher;


/**
 * Xóa sạch kho câu hỏi làm sai (cho phép người dùng xóa nhanh kho câu sai)
 */
export async function handleClearWrongHistory() {
  const currentUser = getCurrentMemberUser();
  const mssv = (currentUser && currentUser.mssv) || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || 'GUEST';
  memberQuizProfile.wrong_q_ids = [];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`bht_quiz_wrong_ids_${mssv}`, JSON.stringify([]));
    }
    if (mssv && mssv !== 'GUEST') {
      await callApi('clearWrongHistory', { mssv });
    }
  } catch (e) {}
  showToast('Đã làm sạch kho câu làm sai!', 'success');
  const currentSid = getCurrentMemberDetailSessionId();
  if (currentSid) {
    loadMemberQuiz(currentSid);
  }
}



export * from './memberArenaClient.js';
