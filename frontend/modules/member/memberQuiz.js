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
import { escapeHTML } from '../../utils/dom.js';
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
  renderZenFooterDock 
} from '../templates/quizTemplates.js';
import { 
  getCurrentMemberUser, 
  switchMemberSessionSubTab, 
  getCurrentMemberDetailSessionId, 
  setCurrentMemberDetailSessionId 
} from '../member.js';
import { getClaimedGift } from '../gift2010.js';
import { playTing, playBuzz, playTick, playFanfare, isSoundEnabled, toggleSound } from '../../utils/sound.js';

// State Quản lý Trắc nghiệm Ôn tập cho Member (Single-Question Focus & Gamification)
export let currentMemberQuiz = null;
export let currentMemberQuizResult = null;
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
export let memberQuizProfile = { StreakDays: 0, WrongQuestionIds: [], BookmarkedQuestionIds: [] };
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
  const mssv = (user && (user.mssv || user.MSSV)) || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || 'GUEST';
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
  const isBookmarked = (memberQuizProfile.BookmarkedQuestionIds || []).includes(currentQ.id);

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
    headerTitle.textContent = currentMemberQuiz ? (currentMemberQuiz.TieuDe || 'Đề trắc nghiệm') : 'Ôn luyện câu hỏi';
  }

  // 2. Timer Container
  const timerContainer = document.getElementById('zen-quiz-timer-container');
  if (timerContainer) {
    if (!isPractice && memberQuizRemainingSeconds !== null) {
      timerContainer.classList.remove('hidden');
      timerContainer.classList.add('flex');
      const m = Math.floor(memberQuizRemainingSeconds / 60);
      const s = memberQuizRemainingSeconds % 60;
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
      currentMemberQuiz ? currentMemberQuiz.QuizID : ''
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

/**
 * Tải và hiển thị Dashboard Quản lý Trắc nghiệm của buổi học cho Thành viên
 * @param {string} sessionId
 */
export async function loadMemberQuiz(sessionId) {
  const container = document.getElementById('member-subtab-quiz-content');
  if (!container || !sessionId) return;

  const currentUser = getCurrentMemberUser();
  const currentMssv = currentUser.mssv || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || '';

  bindQuizKeyboardShortcuts();

  try {
    const res = await callApi('getQuizBySession', {
      sessionId,
      mssv: currentMssv,
      isAdmin: false
    }, { skipCache: true });

    try {
      const profRes = await callApi('getMemberQuizProfile', { mssv: currentMssv });
      if (profRes.success && profRes.data) {
        memberQuizProfile = profRes.data;
      }
    } catch (e) {
      console.warn('Không thể tải profile trắc nghiệm:', e);
    }

    if (res.success && res.data) {
      currentMemberQuiz = res.data.quiz;
      currentMemberQuizResult = res.data.userResult;
      currentQuizLeaderboard = res.data.leaderboard || [];
      if (!isTakingMemberQuiz) {
        memberQuizAnswers = {};
        memberQuizAnswerResults = {};
        quizCurrentIndex = 0;
        quizPoolType = 'session';
        currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.DanhSachCauHoi || []) : [];

        if (memberQuizTimerInterval) {
          clearInterval(memberQuizTimerInterval);
          memberQuizTimerInterval = null;
        }

        // Đảm bảo đóng Zen Arena nếu đang mở
        const zenModal = document.getElementById('modal-quiz-zen-arena');
        if (zenModal) zenModal.classList.add('hidden');
      }

      const claimedGift = getClaimedGift(currentUser);
      container.innerHTML = renderMemberQuizView(currentMemberQuiz, currentMemberQuizResult, {
        sessionId,
        memberProfile: memberQuizProfile,
        leaderboard: currentQuizLeaderboard,
        claimedGift: claimedGift,
        currentUser: currentUser,
        currentMssv: currentMssv
      });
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
  if (currentMemberQuizResult && currentMemberQuizResult.IsOfficial !== false) {
    showToast('Bạn đã hoàn thành bài thi chính thức! Đang mở phòng ôn luyện...', 'info');
    handleStartPracticeQuiz(sessionId, quizId);
    return;
  }

  if (currentMemberQuiz.TrangThai !== 'Open') {
    showToast('Đề thi tính giờ hiện đang đóng, không thể làm bài thi chính thức!', 'warning');
    return;
  }

  quizMode = 'exam';
  quizPoolType = 'session';
  isTakingMemberQuiz = true;
  const examLimit = Number(currentMemberQuiz.SoCauThi) || (currentMemberQuiz.DanhSachCauHoi || []).length;
  currentQuizPool = (currentMemberQuiz.DanhSachCauHoi || []).slice(0, examLimit);
  quizCurrentIndex = 0;
  memberQuizAnswers = {};
  memberQuizAnswerResults = {};
  memberQuizStartTime = Date.now();

  if (memberQuizTimerInterval) {
    clearInterval(memberQuizTimerInterval);
    memberQuizTimerInterval = null;
  }

  const durationMinutes = Number(currentMemberQuiz.ThoiGianPhut) || 10;
  memberQuizRemainingSeconds = durationMinutes * 60;

  memberQuizTimerInterval = setInterval(() => {
    memberQuizRemainingSeconds--;
    const timerEl = document.getElementById('zen-quiz-countdown-timer');
    if (timerEl) {
      const m = Math.floor(memberQuizRemainingSeconds / 60);
      const s = memberQuizRemainingSeconds % 60;
      timerEl.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }

    if (memberQuizRemainingSeconds <= 0) {
      clearInterval(memberQuizTimerInterval);
      memberQuizTimerInterval = null;
      showToast('Đã hết thời gian làm bài! Hệ thống đang tự động nộp bài...', 'info');
      handleSubmitMemberQuiz(sessionId, quizId);
    }
  }, 1000);

  renderActiveZenQuizView();
}

/**
 * Vào Phòng Ôn Luyện Toàn Màn Hình (Làm lại vô hạn lần, có giải thích tức thì & auto-next 1.2s)
 * @param {string} sessionId
 * @param {string} quizId
 * @param {string} [customPool] 'session' | 'wrong' | 'bookmark'
 */
export async function handleStartPracticeQuiz(sessionId, quizId, customPool) {
  if (sessionId) setCurrentMemberDetailSessionId(sessionId);
  quizMode = 'practice';
  quizPoolType = customPool || 'session';
  isTakingMemberQuiz = true;

  if (memberQuizTimerInterval) {
    clearInterval(memberQuizTimerInterval);
    memberQuizTimerInterval = null;
  }

  if (quizPoolType === 'wrong') {
    try {
      const res = await callApi('getPersonalQuizPool', { poolType: 'wrong' });
      if (res.success && res.data && res.data.questions && res.data.questions.length) {
        currentQuizPool = res.data.questions;
      } else {
        showToast('Bạn hiện không có câu hỏi nào trong danh sách sai!', 'info');
        quizPoolType = 'session';
        currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.DanhSachCauHoi || []) : [];
      }
    } catch (e) {
      console.warn('Lỗi tải pool câu sai:', e);
      currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.DanhSachCauHoi || []) : [];
    }
  } else if (quizPoolType === 'bookmark') {
    try {
      const res = await callApi('getPersonalQuizPool', { poolType: 'bookmark' });
      if (res.success && res.data && res.data.questions && res.data.questions.length) {
        currentQuizPool = res.data.questions;
      } else {
        showToast('Bạn chưa đánh dấu sao câu hỏi nào!', 'info');
        quizPoolType = 'session';
        currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.DanhSachCauHoi || []) : [];
      }
    } catch (e) {
      console.warn('Lỗi tải pool bookmark:', e);
      currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.DanhSachCauHoi || []) : [];
    }
  } else {
    currentQuizPool = currentMemberQuiz ? (currentMemberQuiz.DanhSachCauHoi || []) : [];
  }

  if (!currentQuizPool.length) {
    showToast('Không có câu hỏi nào để bắt đầu ôn tập!', 'warning');
    return;
  }

  quizCurrentIndex = 0;
  memberQuizAnswers = {};
  memberQuizAnswerResults = {};
  memberQuizStartTime = Date.now();
  memberQuizRemainingSeconds = null;

  // Khôi phục tiến trình ôn luyện đã lưu nếu có
  try {
    const draftKey = getPracticeDraftKey(sessionId, quizId || (currentMemberQuiz ? currentMemberQuiz.QuizID : ''), quizPoolType);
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
    memberQuizProfile.TotalQuestionsAnswered = (memberQuizProfile.TotalQuestionsAnswered || 0) + 1;
    const qGlobalKey = currentMemberQuiz ? `${currentMemberQuiz.QuizID}_${questionId}` : String(questionId);

    if (isCorrect) {
      memberQuizProfile.TotalCorrect = (memberQuizProfile.TotalCorrect || 0) + 1;
      memberQuizProfile.WrongQuestionIds = (memberQuizProfile.WrongQuestionIds || []).filter(
        id => id !== questionId && id !== qGlobalKey
      );
    } else {
      if (!memberQuizProfile.WrongQuestionIds) memberQuizProfile.WrongQuestionIds = [];
      if (!memberQuizProfile.WrongQuestionIds.includes(questionId) && !memberQuizProfile.WrongQuestionIds.includes(qGlobalKey)) {
        memberQuizProfile.WrongQuestionIds.push(questionId);
      }
    }

    // 3. Tự động lưu kho câu sai vào localStorage
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
        const mssv = (getCurrentMemberUser() && getCurrentMemberUser().mssv) || 'GUEST';
        localStorage.setItem(`bht_quiz_wrong_ids_${mssv}`, JSON.stringify(memberQuizProfile.WrongQuestionIds));
      }
    } catch (storageErr) {}

    renderActiveZenQuizView();

    // 4. Tự động lưu nháp tiến trình ôn luyện Nhánh 2
    savePracticeDraft(
      getCurrentMemberDetailSessionId(), 
      currentMemberQuiz ? currentMemberQuiz.QuizID : '', 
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
      savePracticeDraft(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.QuizID : '', quizPoolType);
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
      savePracticeDraft(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.QuizID : '', quizPoolType);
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
    savePracticeDraft(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.QuizID : '', quizPoolType);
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
 * @param {number|string} questionId
 */
export async function handleToggleQuizBookmark(questionId) {
  if (!questionId) return;
  try {
    const res = await callApi('toggleQuestionBookmark', { questionId });
    if (res && res.success) {
      const isBookmarked = res.data && res.data.bookmarked;
      if (isBookmarked) {
        if (!memberQuizProfile.BookmarkedQuestionIds.includes(questionId)) {
          memberQuizProfile.BookmarkedQuestionIds.push(questionId);
        }
        showToast('Đã đánh dấu sao câu hỏi này!', 'success');
      } else {
        memberQuizProfile.BookmarkedQuestionIds = memberQuizProfile.BookmarkedQuestionIds.filter(id => id !== questionId);
        showToast('Đã bỏ đánh dấu sao câu hỏi!', 'info');
      }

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
  await handleStartPracticeQuiz(getCurrentMemberDetailSessionId(), currentMemberQuiz ? currentMemberQuiz.QuizID : '', pool);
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
    memberQuizProfile.BookmarkedQuestionIds || []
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
      await handleSubmitMemberQuiz(currentSid, currentMemberQuiz ? currentMemberQuiz.QuizID : '', exitBtn);
    } finally {
      if (exitBtn) setButtonLoading(exitBtn, false);
    }
    return;
  }

  // Chế độ ôn luyện -> Lưu lại tiến trình nháp trước khi thoát
  savePracticeDraft(currentSid, currentMemberQuiz ? currentMemberQuiz.QuizID : '', quizPoolType);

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
  const hoTen = currentUser.hoTen || '';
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

  showGlobalLoading(isPractice ? 'Đang tổng kết bài ôn luyện...' : 'Đang chấm điểm bài thi chính thức...');
  try {
    const res = await callApi('submitQuiz', {
      quizId: quizId || (currentMemberQuiz ? currentMemberQuiz.QuizID : 'CUSTOM_POOL'),
      sessionId: currentSid,
      mssv,
      hoTen,
      chiTietTraLoi: memberQuizAnswers,
      thoiGianLamGiay: timeSpentSec,
      isPractice
    });

    // Sau khi đã nộp bài ôn luyện thành công, xóa bản nháp để lần sau làm mới
    if (isPractice) {
      clearPracticeDraft(currentSid, quizId || (currentMemberQuiz ? currentMemberQuiz.QuizID : ''), quizPoolType);
    }

    // Đóng Zen Arena và đưa người dùng về Sub-tab Trắc Nghiệm để xem kết quả & xếp hạng
    const zenModal = document.getElementById('modal-quiz-zen-arena');
    if (zenModal) zenModal.classList.add('hidden');
    isTakingMemberQuiz = false;

    switchMemberSessionSubTab('quiz');
    const quizSubtabBtn = document.getElementById('btn-member-subtab-quiz');
    if (quizSubtabBtn) quizSubtabBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });

    if (res.success && res.data) {
      if (!isPractice) {
        currentMemberQuizResult = res.data.result;
      }
      if (res.data.quiz) currentMemberQuiz = res.data.quiz;

      showToast(isPractice 
        ? `Hoàn thành ôn luyện! Bạn đạt ${res.data.result.DiemSo}/100 điểm.` 
        : `Nộp bài thi thành công! Bạn đạt ${res.data.result.DiemSo}/100 điểm và đã được ghi danh trên Bảng Xếp Hạng.`, 
        'success'
      );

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

  if (!confirm('Bạn có chắc chắn muốn áp dụng Voucher 20/10 (+10 điểm) vào kết quả bài thi trắc nghiệm này? Thao tác này sẽ cộng trực tiếp 10 điểm vào bảng xếp hạng của bạn.')) {
    return;
  }

  showToast('Đang áp dụng voucher 20/10...', 'info');

  try {
    const res = await callApi('applyQuizBonusVoucher', {
      sessionId: sessionId,
      mssv: user.mssv,
      giftCode: giftCode
    });

    if (res && res.success) {
      showToast(res.message || 'Đã áp dụng Voucher +10 điểm thành công!', 'success');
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

// ====================================================================
// PHÂN HỆ ĐẤU TRƯỜNG TRẮC NGHIỆM REALTIME (REALTIME QUIZ ARENA)
// Sử dụng Supabase Realtime Broadcast / Presence cho 30-50 thành viên
// Tuân thủ nghiêm ngặt ui-design-rule.md (Editorial Academic Studio)
// ====================================================================

export const ARENA_MASCOTS = [
  { id: 'owl', icon: '🦉', label: 'Cú Thông Thái' },
  { id: 'lion', icon: '🦁', label: 'Sư Tử Trí Tuệ' },
  { id: 'fox', icon: '🦊', label: 'Cáo Nhanh Trí' },
  { id: 'panda', icon: '🐼', label: 'Gấu Bền Bỉ' },
  { id: 'rocket', icon: '🚀', label: 'Tên Lửa Tốc Độ' },
  { id: 'lightning', icon: '⚡', label: 'Tia Chớp Năng Lượng' },
  { id: 'grad', icon: '🎓', label: 'Mũ Cử Nhân' },
  { id: 'coder', icon: '💻', label: 'Lập Trình Viên' }
];

/**
 * Lấy ID avatar linh vật hiện tại của sinh viên
 * @returns {string}
 */
export function getMemberArenaAvatar() {
  if (typeof sessionStorage !== 'undefined') {
    return sessionStorage.getItem('bht_arena_avatar') || 'owl';
  }
  return 'owl';
}

/**
 * Lấy biểu tượng emoji của avatar linh vật
 * @returns {string}
 */
export function getMemberArenaAvatarIcon() {
  const currentId = getMemberArenaAvatar();
  const m = ARENA_MASCOTS.find(x => x.id === currentId);
  return m ? m.icon : '🦉';
}

/**
 * Chọn avatar linh vật mới
 * @param {string} avatarId
 */
export function setMemberArenaAvatar(avatarId) {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem('bht_arena_avatar', avatarId);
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

export let realtimeArenaChannel = null;
export let realtimeArenaState = {
  sessionId: null,
  quizId: null,
  isConnected: false,
  isPaused: false,
  currentQuestion: null,
  currentQuestionIndex: 0,
  timeRemainingSec: 0,
  timerInterval: null,
  selectedAnswerIndex: null,
  answeredCount: 0,
  revealedResult: null,
  leaderboard: [],
  totalScore: 0,
  streak: 0,
  maxStreak: 0,
  lastPoints: 0,
  lastCorrect: null,
  isFinished: false,
  rewardsSaved: false
};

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
  if (!sessionId) return;
  const user = getCurrentMemberUser();
  const mssv = (user && (user.mssv || user.MSSV)) ? String(user.mssv || user.MSSV).trim().toUpperCase() : 'GUEST';
  const name = (user && (user.hoTen || user.HoTen)) ? String(user.hoTen || user.HoTen).trim() : mssv;
  const avatar = getMemberArenaAvatarIcon();

  // Kế thừa cơ chế cũ: Nếu sinh viên đã có kết quả thi chính thức rồi -> Khóa thi đấu lại, chuyển sang phòng ôn luyện
  if (!options.isReconnect && currentMemberQuizResult && currentMemberQuizResult.IsOfficial !== false) {
    showToast('Bạn đã hoàn thành Đấu trường của buổi học này! Đang chuyển sang phòng ôn luyện...', 'info');
    handleStartPracticeQuiz(sessionId, quizId);
    return;
  }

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

    // Rời phòng cũ nếu có
    if (!options.isReconnect) {
      leaveRealtimeQuizArena();
    } else if (realtimeArenaChannel) {
      try { realtimeArenaChannel.unsubscribe(); } catch (e) {}
      realtimeArenaChannel = null;
    }

    realtimeArenaState.sessionId = sessionId;
    realtimeArenaState.quizId = quizId;
    realtimeArenaState.isConnected = false;
    realtimeArenaState.isPaused = false;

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
            playTick();
          }
          if (realtimeArenaState.timeRemainingSec <= 0) {
            clearInterval(realtimeArenaState.timerInterval);
            realtimeArenaState.timerInterval = null;
          }
          const timerEl = document.getElementById('arena-countdown-timer');
          if (timerEl) timerEl.textContent = `${Math.max(0, realtimeArenaState.timeRemainingSec)}s`;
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
      })
      .on('broadcast', { event: 'STUDENT_ANSWER' }, ({ payload }) => {
        if (payload) {
          if (!realtimeArenaState.answeredParticipants) realtimeArenaState.answeredParticipants = [];
          if (!realtimeArenaState.answeredParticipants.some(p => p.mssv === payload.mssv)) {
            realtimeArenaState.answeredParticipants.push(payload);
          }
          const badge = document.getElementById('arena-answered-count-badge');
          if (badge) badge.textContent = `${realtimeArenaState.answeredParticipants.length} bạn đã chọn`;
        }
      })
      .on('broadcast', { event: 'ARENA_LEADERBOARD_UPDATE' }, ({ payload }) => {
        if (payload && payload.leaderboard) {
          realtimeArenaState.leaderboard = payload.leaderboard;
          realtimeArenaState.isShowingLeaderboard = true;
          renderRealtimeArenaUI();
        }
      })
      .on('broadcast', { event: 'ARENA_FINISH' }, ({ payload }) => {
        realtimeArenaState.isFinished = true;
        realtimeArenaState.isShowingLeaderboard = false;
        if (payload && payload.leaderboard) {
          realtimeArenaState.leaderboard = payload.leaderboard;
        }
        playFanfare();
        showToast('Trận đấu trắc nghiệm trực tiếp đã kết thúc!', 'success');
        renderRealtimeArenaUI();
      })
      .subscribe((status) => {
        if (!options.isReconnect) hideGlobalLoading();
        if (status === 'SUBSCRIBED') {
          realtimeArenaState.isConnected = true;
          realtimeArenaChannel = channel;
          if (!options.isReconnect) {
            showToast(`Đã tham gia phòng Đấu trường ${sessionId}!`, 'success');
          } else {
            showToast(`Đã tự động kết nối lại Đấu trường (${sessionId})!`, 'info');
          }
          channel.track({ mssv, name, avatar, joinedAt: new Date().toISOString() });
          renderRealtimeArenaUI();
        }
      });

  } catch (err) {
    if (!options.isReconnect) hideGlobalLoading();
    console.error('[Realtime Arena Join Error]:', err);
    showToast('Lỗi kết nối phòng đấu trường: ' + (err.message || err.toString()), 'error');
  }
}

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
      if (!realtimeArenaState.isConnected) {
        console.log('[Arena Auto-Reconnect]: Phục hồi kết nối phòng', active.sessionId);
        joinRealtimeQuizArena(active.sessionId, active.quizId, { isReconnect: true });
      }
    } else {
      sessionStorage.removeItem('bht_arena_active_session');
      sessionStorage.removeItem('bht_arena_player_state');
    }
  } catch (e) {
    console.warn('[Arena Auto-Reconnect Warning]:', e);
  }
}

/**
 * Rời phòng đấu trường trắc nghiệm trực tiếp
 */
export function leaveRealtimeQuizArena() {
  if (realtimeArenaState.timerInterval) {
    clearInterval(realtimeArenaState.timerInterval);
    realtimeArenaState.timerInterval = null;
  }
  if (realtimeArenaChannel) {
    try {
      realtimeArenaChannel.unsubscribe();
    } catch (e) {}
    realtimeArenaChannel = null;
  }
  realtimeArenaState.isConnected = false;
  realtimeArenaState.isPaused = false;
  realtimeArenaState.currentQuestion = null;
  realtimeArenaState.selectedAnswerIndex = null;
  realtimeArenaState.revealedResult = null;
  realtimeArenaState.isFinished = false;
  realtimeArenaState.isShowingLeaderboard = false;

  // Xóa session storage
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('bht_arena_active_session');
    sessionStorage.removeItem('bht_arena_player_state');
  }

  renderRealtimeArenaUI();
  showToast('Đã rời khỏi phòng Đấu trường.', 'info');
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

  realtimeArenaState.currentQuestion = payload.question;
  realtimeArenaState.currentQuestionIndex = payload.questionIndex || 0;
  realtimeArenaState.timeRemainingSec = payload.durationSec || 20;
  realtimeArenaState.isPaused = false;
  realtimeArenaState.selectedAnswerIndex = null;
  realtimeArenaState.revealedResult = null;
  realtimeArenaState.isFinished = false;
  realtimeArenaState.isShowingLeaderboard = false;

  realtimeArenaState.timerInterval = setInterval(() => {
    realtimeArenaState.timeRemainingSec--;

    if (realtimeArenaState.timeRemainingSec <= 5 && realtimeArenaState.timeRemainingSec > 0) {
      playTick();
    }

    if (realtimeArenaState.timeRemainingSec <= 0) {
      clearInterval(realtimeArenaState.timerInterval);
      realtimeArenaState.timerInterval = null;
    }
    const timerEl = document.getElementById('arena-countdown-timer');
    if (timerEl) timerEl.textContent = `${Math.max(0, realtimeArenaState.timeRemainingSec)}s`;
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

  const user = getCurrentMemberUser();
  const myMssv = (user && (user.mssv || user.MSSV)) ? String(user.mssv || user.MSSV).trim().toUpperCase() : '';

  if (payload && payload.studentResults && myMssv && payload.studentResults[myMssv]) {
    const myRes = payload.studentResults[myMssv];
    realtimeArenaState.lastPoints = myRes.points || 0;
    realtimeArenaState.totalScore = myRes.totalScore || 0;
    realtimeArenaState.streak = myRes.streak || 0;
    realtimeArenaState.maxStreak = Math.max(realtimeArenaState.maxStreak || 0, myRes.streak || 0);
    realtimeArenaState.lastCorrect = myRes.isCorrect;

    // Phát âm thanh phản hồi
    if (myRes.isCorrect) {
      playTing();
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

  renderRealtimeArenaUI();
}

/**
 * Sinh viên bấm chọn đáp án trong Đấu trường trực tiếp
 */
export function submitRealtimeArenaAnswer(answerIndex) {
  if (!realtimeArenaChannel || !realtimeArenaState.currentQuestion) return;
  if (realtimeArenaState.selectedAnswerIndex !== null) return;
  if (realtimeArenaState.revealedResult) return; // Đã hết giờ / công bố

  const user = getCurrentMemberUser();
  const mssv = (user && (user.mssv || user.MSSV)) ? String(user.mssv || user.MSSV).trim().toUpperCase() : 'GUEST';
  const name = (user && (user.hoTen || user.HoTen)) ? String(user.hoTen || user.HoTen).trim() : mssv;
  const avatar = getMemberArenaAvatarIcon();

  // Kế thừa cơ chế cũ: Nếu sinh viên đã có kết quả thi chính thức rồi -> Khóa thi đấu lại, chuyển sang phòng ôn luyện
  if (!options.isReconnect && currentMemberQuizResult && currentMemberQuizResult.IsOfficial !== false) {
    showToast('Bạn đã hoàn thành Đấu trường của buổi học này! Đang chuyển sang phòng ôn luyện...', 'info');
    handleStartPracticeQuiz(sessionId, quizId);
    return;
  }

  realtimeArenaState.selectedAnswerIndex = answerIndex;

  realtimeArenaChannel.send({
    type: 'broadcast',
    event: 'STUDENT_ANSWER',
    payload: {
      mssv,
      name,
      avatar,
      questionId: realtimeArenaState.currentQuestion.id,
      choiceIndex: answerIndex,
      timeSpentMs: (20 - Math.max(0, realtimeArenaState.timeRemainingSec)) * 1000
    }
  });

  renderRealtimeArenaUI();
}

/**
 * Render giao diện Đấu Trường Trực Tiếp dành cho Thí sinh (Member Device)
 */
export function renderRealtimeArenaUI() {
  const container = document.getElementById('realtime-arena-container');
  if (!container) return;

  const user = getCurrentMemberUser();
  const myMssv = (user && (user.mssv || user.MSSV)) ? String(user.mssv || user.MSSV).trim().toUpperCase() : '';
  const currentSessionId = realtimeArenaState.sessionId || getCurrentMemberDetailSessionId() || '';
  const soundActive = isSoundEnabled();
  const currentAvatar = getMemberArenaAvatar();
  const currentAvatarIcon = getMemberArenaAvatarIcon();

  // ==================================================================
  // 1. KHI CHƯA THAM GIA HOẶC ĐÃ THOÁT KHỎI PHÒNG
  // ==================================================================
  if (!realtimeArenaState.isConnected) {
    container.innerHTML = `
      <div class="bht-card p-4 sm:p-5 bg-surface border border-hairline flex flex-col space-y-4 shadow-xs">
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center text-lg shrink-0">
              <i class="fa-solid fa-tower-broadcast"></i>
            </div>
            <div>
              <h4 class="font-bold text-sm text-ink flex items-center gap-2">
                <span>Đấu Trường Trắc Nghiệm Realtime</span>
                <span class="bht-badge bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] py-0 px-1.5 font-bold animate-pulse">Trực tiếp</span>
              </h4>
              <p class="text-xs text-ink-muted">Thi đấu đồng thời với các thành viên khác trong phòng học qua Supabase Realtime</p>
            </div>
          </div>

          <div class="flex items-center gap-2 w-full sm:w-auto">
            <button 
              type="button" 
              data-action="member-toggle-arena-sound" 
              class="bht-btn bht-btn-ghost bht-btn-sm font-mono text-xs text-ink-muted"
              title="Bật/Tắt Âm thanh"
            >
              <i class="fa-solid ${soundActive ? 'fa-volume-high text-accent' : 'fa-volume-xmark text-ink-faint'}"></i>
            </button>
            <button 
              type="button" 
              data-action="join-realtime-arena" 
              data-session-id="${escapeHTML(currentSessionId)}"
              class="bht-btn bht-btn-secondary bht-btn-sm shrink-0 flex-1 sm:flex-none justify-center font-bold"
            >
              <i class="fa-solid fa-right-to-bracket text-xs mr-1.5 text-accent"></i>
              <span>Vào Đấu Trường</span>
            </button>
          </div>
        </div>

        <!-- BỘ CHỌN AVATAR LINH VẬT TRƯỚC KHI VÀO TRẬN -->
        <div class="pt-3 border-t border-hairline space-y-2">
          <div class="flex items-center justify-between text-xs text-ink-muted">
            <span class="font-semibold flex items-center gap-1.5">
              <span>Chọn Linh Vật Thi Đấu:</span>
              <strong class="text-accent font-bold">${currentAvatarIcon}</strong>
            </span>
            <span class="text-[11px] font-mono text-ink-faint">Linh vật sẽ hiển thị trên máy chiếu hội trường</span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${ARENA_MASCOTS.map(m => `
              <button 
                type="button" 
                data-action="member-select-arena-avatar" 
                data-avatar-id="${m.id}"
                class="px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all ${currentAvatar === m.id ? 'bg-accent-soft border-accent text-accent font-bold ring-2 ring-accent/30' : 'bg-subtle/40 border-hairline text-ink-muted hover:border-accent/40'}"
              >
                <span class="text-base">${m.icon}</span>
                <span class="hidden sm:inline">${m.label}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    return;
  }

  // ==================================================================
  // 2. KHI ĐANG HIỂN THỊ BẢNG XẾP HẠNG TỪ HOST
  // ==================================================================
  if (realtimeArenaState.isShowingLeaderboard) {
    const list = realtimeArenaState.leaderboard || [];
    const myRankIdx = list.findIndex(p => String(p.mssv || '').toUpperCase() === myMssv);
    const myRank = myRankIdx !== -1 ? myRankIdx + 1 : '--';
    const top5 = list.slice(0, 5);

    container.innerHTML = `
      <div class="bht-card p-5 sm:p-6 rounded-2xl border border-hairline bg-surface shadow-md space-y-4 animate-fade-in">
        <div class="flex items-center justify-between pb-3 border-b border-hairline">
          <div class="flex items-center gap-2 font-mono text-xs font-bold text-accent">
            <i class="fa-solid fa-trophy text-amber-500"></i> BẢNG XẾP HẠNG HIỆN TẠI
          </div>
          <div class="flex items-center gap-2">
            <button 
              type="button" 
              data-action="member-toggle-arena-sound" 
              class="bht-btn bht-btn-ghost bht-btn-xs font-mono text-ink-muted"
              title="Bật/Tắt Âm thanh"
            >
              <i class="fa-solid ${soundActive ? 'fa-volume-high text-accent' : 'fa-volume-xmark text-ink-faint'}"></i>
            </button>
            <button type="button" data-action="leave-realtime-arena" class="bht-btn bht-btn-ghost bht-btn-xs text-ink-muted">
              Thoát
            </button>
          </div>
        </div>

        <!-- THỨ HẠNG CỦA CHÍNH BẠN -->
        <div class="p-3.5 rounded-xl bg-accent-soft border border-accent/25 flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="w-7 h-7 rounded-lg bg-accent text-canvas font-mono font-bold text-xs flex items-center justify-center">#${myRank}</span>
            <div>
              <p class="font-bold text-xs sm:text-sm text-ink flex items-center gap-1.5">
                <span>Thứ hạng của bạn</span>
                <span>${currentAvatarIcon}</span>
              </p>
              <p class="text-[11px] text-ink-muted">Điểm tích lũy: <strong class="font-mono text-accent">${realtimeArenaState.totalScore.toLocaleString()}đ</strong></p>
            </div>
          </div>
          <span class="text-xs text-ink-muted italic">Chờ Host qua câu tiếp theo...</span>
        </div>

        <!-- TOP 5 THÍ SINH DẪN ĐẦU -->
        <div class="space-y-2 pt-1">
          <p class="text-xs font-bold text-ink-muted uppercase tracking-wider font-mono">Top 5 Dẫn Đầu</p>
          ${top5.map((p, idx) => `
            <div class="p-2.5 rounded-xl bg-subtle/50 border border-hairline flex items-center justify-between text-xs">
              <div class="flex items-center gap-2">
                <span class="w-5 h-5 rounded-md bg-canvas font-mono font-bold text-[11px] flex items-center justify-center">${idx + 1}</span>
                <span class="text-base">${p.avatar || '🦉'}</span>
                <span class="font-semibold text-ink">${escapeHTML(p.name)}</span>
                ${String(p.mssv).toUpperCase() === myMssv ? '<span class="bht-badge bht-badge-ok text-[9px] py-0 px-1 font-bold">Bạn</span>' : ''}
              </div>
              <span class="font-mono font-bold text-accent">${p.score.toLocaleString()}đ</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    return;
  }

  // ==================================================================
  // 3. THẺ VINH DANH CÁ NHÂN CUỐI TRẬN (PERSONAL VICTORY / CERTIFICATE CARD)
  // ==================================================================
  if (realtimeArenaState.isFinished) {
    const list = realtimeArenaState.leaderboard || [];
    const myRankIdx = list.findIndex(p => String(p.mssv || '').toUpperCase() === myMssv);
    const myRank = myRankIdx !== -1 ? myRankIdx + 1 : '--';
    const totalPlayers = Math.max(list.length, 1);

    let titleText = 'CHIẾN BINH TRI THỨC';
    let badgeBg = 'bg-accent/15 text-accent border-accent/30';
    let rankBadge = `#${myRank}`;
    let medalEmoji = '🎖️';

    if (myRank === 1) {
      titleText = 'QUÁN QUÂN ĐẤU TRƯỜNG';
      badgeBg = 'bg-amber-400/20 text-amber-500 border-amber-400/40';
      medalEmoji = '👑';
    } else if (myRank === 2) {
      titleText = 'Á QUÂN XUẤT SẮC';
      badgeBg = 'bg-slate-300/20 text-slate-700 dark:text-slate-200 border-slate-300/40';
      medalEmoji = '🥈';
    } else if (myRank === 3) {
      titleText = 'QUÝ QUÂN TÀI NĂNG';
      badgeBg = 'bg-amber-700/20 text-amber-600 border-amber-700/40';
      medalEmoji = '🥉';
    } else if (typeof myRank === 'number' && myRank <= 5) {
      titleText = 'TOP 5 KIỆN TƯỚNG';
      badgeBg = 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30';
      medalEmoji = '🌟';
    }

    container.innerHTML = `
      <div class="bht-card p-6 sm:p-8 text-center border-2 border-hairline bg-surface shadow-xl space-y-6 animate-fade-in relative overflow-hidden">
        <!-- BACKGROUND GLOW -->
        <div class="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-48 bg-accent/10 rounded-full blur-3xl pointer-events-none"></div>

        <div class="space-y-2">
          <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-accent-soft text-accent flex items-center justify-center text-3xl sm:text-4xl mx-auto shadow-sm border border-accent/20">
            ${medalEmoji}
          </div>
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-extrabold uppercase border ${badgeBg}">
            ${titleText}
          </span>
          <h3 class="bht-heading-serif text-2xl sm:text-3xl font-extrabold text-ink">
            Vinh Danh Thành Tích Đấu Trường
          </h3>
          <p class="text-xs sm:text-sm text-ink-muted">
            Thí sinh: <strong class="text-ink">${escapeHTML(user ? (user.hoTen || user.HoTen || myMssv) : myMssv)}</strong> (${escapeHTML(myMssv)}) • Linh vật ${currentAvatarIcon}
          </p>
        </div>

        <!-- 3 KHỐI METRICS THỐNG KÊ KHOA HỌC -->
        <div class="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-lg mx-auto">
          <div class="p-3 sm:p-4 rounded-2xl bg-subtle/60 border border-hairline text-center">
            <span class="text-[11px] font-mono text-ink-muted uppercase">Thứ hạng</span>
            <p class="text-xl sm:text-2xl font-extrabold font-mono text-accent mt-0.5">${rankBadge}</p>
            <span class="text-[10px] text-ink-faint">/${totalPlayers} bạn</span>
          </div>

          <div class="p-3 sm:p-4 rounded-2xl bg-subtle/60 border border-hairline text-center">
            <span class="text-[11px] font-mono text-ink-muted uppercase">Tổng Điểm</span>
            <p class="text-xl sm:text-2xl font-extrabold font-mono text-amber-500 mt-0.5">${realtimeArenaState.totalScore.toLocaleString()}</p>
            <span class="text-[10px] text-ink-faint">điểm Kahoot</span>
          </div>

          <div class="p-3 sm:p-4 rounded-2xl bg-subtle/60 border border-hairline text-center">
            <span class="text-[11px] font-mono text-ink-muted uppercase">Chuỗi Max</span>
            <p class="text-xl sm:text-2xl font-extrabold font-mono text-rose-500 mt-0.5">🔥 ${realtimeArenaState.maxStreak || 0}</p>
            <span class="text-[10px] text-ink-faint">câu liên tiếp</span>
          </div>
        </div>

        <!-- THÔNG BÁO TRAO THƯỞNG -->
        <div class="p-3.5 rounded-xl bg-accent-soft/70 border border-accent/20 text-xs text-ink space-y-1 max-w-lg mx-auto">
          <div class="font-bold flex items-center justify-center gap-1.5 text-accent">
            <i class="fa-solid fa-gift"></i>
            <span>${realtimeArenaState.rewardsSaved ? 'Đã ghi nhận phần thưởng vào hồ sơ cá nhân' : 'Phần thưởng đang được Host tổng kết'}</span>
          </div>
          <p class="text-ink-muted text-[11px]">
            Điểm số và thành tích được đồng bộ tự động lên Bảng Vinh Danh CLB Tin Học VNUF2.
          </p>
        </div>

        <div class="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button 
            type="button" 
            data-action="leave-realtime-arena" 
            class="bht-btn bht-btn-primary bht-btn-md font-bold px-6 shadow-md"
          >
            <i class="fa-solid fa-arrow-left mr-1.5 text-xs"></i> Trở về bài học
          </button>
        </div>
      </div>
    `;
    return;
  }

  // ==================================================================
  // 4. KHI ĐANG Ở SẢNH CHỜ PHÒNG (CHỜ HOST PHÁT CÂU HỎI)
  // ==================================================================
  const q = realtimeArenaState.currentQuestion;
  if (!q) {
    container.innerHTML = `
      <div class="bht-card p-6 sm:p-8 text-center border border-hairline bg-surface space-y-4 animate-fade-in">
        <div class="w-14 h-14 rounded-2xl bg-accent-soft text-accent flex items-center justify-center text-2xl mx-auto shadow-sm animate-pulse">
          <i class="fa-solid fa-satellite-dish"></i>
        </div>
        <div class="space-y-1">
          <h4 class="font-bold text-base sm:text-lg text-ink flex items-center justify-center gap-2">
            <span>Bạn Đang Ở Trong Phòng Đấu Trực Tiếp</span>
            <span>${currentAvatarIcon}</span>
          </h4>
          <p class="text-xs sm:text-sm text-ink-muted">Tên và linh vật của bạn đã xuất hiện trên máy chiếu hội trường. Hãy quan sát màn hình lớn để chờ Host phát câu hỏi!</p>
        </div>

        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono font-semibold text-xs border border-emerald-500/20">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
          <span>Đang kết nối Realtime Presence</span>
        </div>

        <div class="pt-2 border-t border-hairline/60 flex items-center justify-center gap-3">
          <button 
            type="button" 
            data-action="member-toggle-arena-sound" 
            class="bht-btn bht-btn-ghost bht-btn-sm font-mono text-xs text-ink-muted"
            title="Bật/Tắt Âm thanh"
          >
            <i class="fa-solid ${soundActive ? 'fa-volume-high text-accent' : 'fa-volume-xmark text-ink-faint'} mr-1"></i>
            <span>${soundActive ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}</span>
          </button>
          <button type="button" data-action="leave-realtime-arena" class="bht-btn bht-btn-ghost bht-btn-sm text-ink-muted">
            <i class="fa-solid fa-arrow-left mr-1 text-xs"></i> Rời Phòng
          </button>
        </div>
      </div>
    `;
    return;
  }

  // ==================================================================
  // 5. MÀN HÌNH CÂU HỎI & CHỌN ĐÁP ÁN (QUESTION / REVEAL)
  // ==================================================================
  const isRevealed = Boolean(realtimeArenaState.revealedResult);
  const isPaused = realtimeArenaState.isPaused;
  const correctIdx = isRevealed ? (realtimeArenaState.revealedResult.correctIndex) : null;
  const isSelected = realtimeArenaState.selectedAnswerIndex !== null;

  // 4 KHỐI ĐÁP ÁN KAHOOT LỚN DÀNH CHO THIẾT BỊ SINH VIÊN
  const choicesHtml = (q.luaChon || []).map((choice, idx) => {
    const style = KAHOOT_STYLES[idx % KAHOOT_STYLES.length];
    const isThisSelected = realtimeArenaState.selectedAnswerIndex === idx;
    const isThisCorrect = idx === correctIdx;

    let btnClass = `${style.bg} text-white shadow-md border-2 border-transparent`;
    if (isRevealed) {
      if (isThisCorrect) {
        btnClass = 'bg-emerald-600 text-white border-4 border-white shadow-xl scale-102 ring-4 ring-emerald-500/40';
      } else if (isThisSelected) {
        btnClass = 'bg-rose-600 text-white opacity-60 border-2 border-white/50';
      } else {
        btnClass = 'bg-subtle text-ink-muted opacity-40 border border-hairline';
      }
    } else if (isSelected) {
      if (isThisSelected) {
        btnClass = `${style.bg} text-white ring-4 ring-accent shadow-2xl scale-102 font-bold`;
      } else {
        btnClass = `${style.bg} text-white opacity-40 grayscale-[30%]`;
      }
    }

    return `
      <button 
        type="button"
        data-action="select-arena-choice"
        data-choice-index="${idx}"
        class="w-full p-4 sm:p-5 rounded-2xl transition-all duration-200 text-left flex items-start gap-3 min-h-[76px] sm:min-h-[90px] ${btnClass} ${style.active}"
        ${isRevealed || isSelected ? 'disabled' : ''}
      >
        <span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-black/25 text-white font-mono font-bold text-xs shrink-0 mt-0.5">
          ${style.shape} ${style.label}
        </span>
        <span class="font-semibold text-xs sm:text-sm leading-snug line-clamp-3">${escapeHTML(choice)}</span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="bht-card p-4 sm:p-6 rounded-2xl border border-hairline bg-surface shadow-md space-y-4 animate-fade-in">
      <!-- HEADER THÍ SINH -->
      <div class="flex items-center justify-between pb-3 border-b border-hairline">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-1 rounded-full bg-accent-soft text-accent font-mono font-bold text-xs">
            CÂU ${realtimeArenaState.currentQuestionIndex + 1}
          </span>
          <span class="font-mono text-xs font-bold text-ink">
            Điểm: <span class="text-accent">${realtimeArenaState.totalScore.toLocaleString()}đ</span>
            ${realtimeArenaState.streak > 1 ? `<span class="text-amber-500 ml-1">🔥 ${realtimeArenaState.streak}</span>` : ''}
          </span>
          ${isPaused ? `
            <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-mono text-[11px] font-bold animate-pulse">
              Tạm dừng
            </span>
          ` : ''}
        </div>

        <div class="flex items-center gap-2">
          <button 
            type="button" 
            data-action="member-toggle-arena-sound" 
            class="bht-btn bht-btn-ghost bht-btn-xs font-mono text-ink-muted"
            title="Bật/Tắt Âm thanh"
          >
            <i class="fa-solid ${soundActive ? 'fa-volume-high text-accent' : 'fa-volume-xmark text-ink-faint'}"></i>
          </button>

          <div class="px-3 py-1 rounded-full bg-accent-soft text-accent font-mono font-bold text-xs flex items-center gap-1.5 shadow-xs">
            <i class="fa-solid fa-stopwatch text-xs"></i>
            <span id="arena-countdown-timer">${isRevealed ? '0s' : (isPaused ? 'Pause' : `${realtimeArenaState.timeRemainingSec}s`)}</span>
          </div>
        </div>
      </div>

      <!-- NỘI DUNG CÂU HỎI -->
      <div class="text-sm sm:text-base font-bold text-ink leading-relaxed">
        ${escapeHTML(q.cauHoi)}
      </div>

      <!-- 4 KHỐI ĐÁP ÁN KAHOOT -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        ${choicesHtml}
      </div>

      <!-- PHẢN HỒI KẾT QUẢ KHI HOST CÔNG BỐ -->
      ${isRevealed ? `
        <div class="p-4 rounded-xl border ${realtimeArenaState.lastCorrect ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'} space-y-1.5 animate-fade-in">
          <div class="flex items-center justify-between font-bold text-sm">
            <span>${realtimeArenaState.lastCorrect ? `🎉 CHÍNH XÁC! +${realtimeArenaState.lastPoints} điểm` : '❌ RẤT TIẾC, CHƯA CHÍNH XÁC!'}</span>
            <span class="font-mono text-xs">${realtimeArenaState.lastCorrect ? `🔥 Chuỗi đúng: ${realtimeArenaState.streak}` : ''}</span>
          </div>
          ${realtimeArenaState.revealedResult && realtimeArenaState.revealedResult.explanation ? `
            <p class="text-xs opacity-90 leading-relaxed">${escapeHTML(realtimeArenaState.revealedResult.explanation)}</p>
          ` : ''}
        </div>
      ` : (isSelected ? `
        <div class="p-3 rounded-xl bg-subtle/80 border border-hairline text-center text-xs text-ink-muted flex items-center justify-center gap-2">
          <i class="fa-solid fa-circle-check text-accent"></i>
          <span>Đã ghi nhận câu trả lời! Hãy nhìn lên màn hình lớn chờ Host công bố...</span>
        </div>
      ` : '')}

      <!-- FOOTER -->
      <div class="flex items-center justify-between pt-2 border-t border-hairline text-xs text-ink-faint">
        <span class="flex items-center gap-1.5">
          <span>Đấu trường CLB Tin Học</span>
          <span>${currentAvatarIcon}</span>
        </span>
        <button type="button" data-action="leave-realtime-arena" class="text-ink-muted hover:text-ink">
          Rời phòng
        </button>
      </div>
    </div>
  `;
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
    if (currentMemberQuiz && currentMemberQuiz.DanhSachCauHoi) {
      questions = typeof currentMemberQuiz.DanhSachCauHoi === 'string'
        ? JSON.parse(currentMemberQuiz.DanhSachCauHoi)
        : currentMemberQuiz.DanhSachCauHoi;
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

