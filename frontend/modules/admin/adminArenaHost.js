// ====================================================================
// MODULE ĐIỀU KHIỂN ĐẤU TRƯỜNG MÁY CHIẾU DÀNH CHO ADMIN (ARENA HOST CONTROLLER)
// Ban Học Thuật - CLB Tin Học VNUF2
// Lấy cảm hứng từ Kahoot / Quizizz Live Game
// Tuân thủ nghiêm ngặt ui-design-rule.md (Editorial Academic Studio)
// ====================================================================

import { getSupabaseClient, callApi } from '../../services/api.js';
import { escapeHTML, setButtonLoading } from '../../utils/dom.js';
import { showToast, showGlobalLoading, hideGlobalLoading } from '../ui.js';
import { currentAdminQuiz } from './adminQuiz.js';
import { playTing, playBuzz, playTick, playFanfare, isSoundEnabled, toggleSound } from '../../utils/sound.js';

export const arenaHostState = {
  sessionId: '',
  quizId: '',
  channel: null,
  status: 'LOBBY', // 'LOBBY' | 'QUESTION' | 'REVEAL' | 'LEADERBOARD' | 'PODIUM'
  questions: [],
  currentQuestionIndex: 0,
  timeRemainingSec: 20,
  isPaused: false,
  timerInterval: null,
  config: {
    durationSec: 20, // 10s, 15s, 20s, 30s
    enableStreakBonus: true,
    enableSound: true
  },
  participants: new Map(), // mssv -> { mssv, name, avatar, score: 0, streak: 0, lastPoints: 0, lastCorrect: false }
  currentQuestionAnswers: new Map(), // mssv -> { choiceIndex, timeSpentMs }
  rewardsSaved: false
};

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
    arenaHostState.sessionId = sessionId;
    arenaHostState.quizId = quizId;
    arenaHostState.status = 'LOBBY';
    arenaHostState.currentQuestionIndex = 0;
    arenaHostState.isPaused = false;
    arenaHostState.rewardsSaved = false;
    arenaHostState.participants.clear();
    arenaHostState.currentQuestionAnswers.clear();

    // Tự động mở trạng thái đề thi (Open) để sinh viên đồng bộ thấy Đấu trường mở
    if (currentAdminQuiz && currentAdminQuiz.TrangThai !== 'Open') {
      currentAdminQuiz.TrangThai = 'Open';
      try {
        callApi('toggleQuizStatus', { quizId: currentAdminQuiz.QuizID, status: 'Open', sessionId });
      } catch (e) {
        console.warn('[Open Arena] Không thể cập nhật trạng thái Open cho quiz:', e);
      }
    }

    // Lấy câu hỏi từ quiz
    let questions = [];
    if (currentAdminQuiz && currentAdminQuiz.DanhSachCauHoi) {
      questions = typeof currentAdminQuiz.DanhSachCauHoi === 'string'
        ? JSON.parse(currentAdminQuiz.DanhSachCauHoi)
        : currentAdminQuiz.DanhSachCauHoi;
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
    arenaHostState.questions = questions;

    // Hủy kênh cũ nếu có
    if (arenaHostState.channel) {
      try { arenaHostState.channel.unsubscribe(); } catch (e) { }
    }

    const channelName = `quiz_arena_${sessionId}`;
    const channel = supabase.channel(channelName, {
      config: { broadcast: { self: true }, presence: { key: 'HOST' } }
    });

    // Lắng nghe Thí sinh tham gia phòng (Presence)
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        Object.keys(state).forEach(key => {
          if (key !== 'HOST') {
            const presences = state[key] || [];
            presences.forEach(p => {
              if (p.mssv && !arenaHostState.participants.has(p.mssv)) {
                arenaHostState.participants.set(p.mssv, {
                  mssv: p.mssv,
                  name: p.name || p.mssv,
                  avatar: p.avatar || '🦉',
                  score: 0,
                  streak: 0,
                  lastPoints: 0,
                  lastCorrect: false
                });
              }
            });
          }
        });
        if (arenaHostState.status === 'LOBBY') {
          renderAdminArenaHostScreen();
        }
      })
      // Lắng nghe Thí sinh gửi câu trả lời
      .on('broadcast', { event: 'STUDENT_ANSWER' }, ({ payload }) => {
        if (!payload || !payload.mssv) return;
        arenaHostState.currentQuestionAnswers.set(payload.mssv, {
          choiceIndex: payload.choiceIndex,
          timeSpentMs: payload.timeSpentMs || 10000
        });

        // Nếu tất cả người chơi trong phòng đã nộp bài: Tự động khóa câu hỏi
        if (arenaHostState.status === 'QUESTION' && arenaHostState.participants.size > 0 && arenaHostState.currentQuestionAnswers.size >= arenaHostState.participants.size) {
          adminRevealArenaAnswer();
        } else if (arenaHostState.status === 'QUESTION') {
          renderAdminArenaHostScreen();
        }
      })
      .subscribe((status) => {
        hideGlobalLoading();
        if (status === 'SUBSCRIBED') {
          arenaHostState.channel = channel;
          modalEl.classList.remove('hidden');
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
 */
export function closeAdminArenaHost() {
  if (arenaHostState.timerInterval) {
    clearInterval(arenaHostState.timerInterval);
    arenaHostState.timerInterval = null;
  }
  if (arenaHostState.channel) {
    try {
      arenaHostState.channel.send({
        type: 'broadcast',
        event: 'ARENA_FINISH',
        payload: {}
      });
      arenaHostState.channel.unsubscribe();
    } catch (e) { }
    arenaHostState.channel = null;
  }
  const modalEl = document.getElementById('modal-admin-arena-host');
  if (modalEl) modalEl.classList.add('hidden');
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
      const timerEl = document.getElementById('host-arena-timer');
      if (timerEl) timerEl.textContent = `${arenaHostState.timeRemainingSec}s`;

      if (arenaHostState.timeRemainingSec <= 5 && arenaHostState.timeRemainingSec > 0) {
        playTick();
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
export function adminStartArenaQuestion(index = null) {
  if (!arenaHostState.channel) return;

  if (arenaHostState.timerInterval) {
    clearInterval(arenaHostState.timerInterval);
    arenaHostState.timerInterval = null;
  }

  const qIndex = index !== null ? index : arenaHostState.currentQuestionIndex;
  if (qIndex >= arenaHostState.questions.length) {
    adminShowPodium();
    return;
  }

  const duration = arenaHostState.config.durationSec || 20;

  arenaHostState.currentQuestionIndex = qIndex;
  arenaHostState.status = 'QUESTION';
  arenaHostState.isPaused = false;
  arenaHostState.timeRemainingSec = duration;
  arenaHostState.currentQuestionAnswers.clear();

  const q = arenaHostState.questions[qIndex];

  // Phát broadcast tới toàn bộ thí sinh
  arenaHostState.channel.send({
    type: 'broadcast',
    event: 'ARENA_START_QUESTION',
    payload: {
      question: q,
      questionIndex: qIndex,
      totalQuestions: arenaHostState.questions.length,
      durationSec: duration
    }
  });

  renderAdminArenaHostScreen();

  // Đếm ngược duration giây
  arenaHostState.timerInterval = setInterval(() => {
    arenaHostState.timeRemainingSec--;
    const timerEl = document.getElementById('host-arena-timer');
    if (timerEl) timerEl.textContent = `${arenaHostState.timeRemainingSec}s`;

    if (arenaHostState.timeRemainingSec <= 5 && arenaHostState.timeRemainingSec > 0) {
      playTick();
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
export function adminRevealArenaAnswer() {
  if (arenaHostState.timerInterval) {
    clearInterval(arenaHostState.timerInterval);
    arenaHostState.timerInterval = null;
  }

  arenaHostState.status = 'REVEAL';
  arenaHostState.isPaused = false;

  const q = arenaHostState.questions[arenaHostState.currentQuestionIndex];
  const correctIdx = q.dapAnDung !== undefined ? q.dapAnDung : (q.correctIndex || 0);
  const duration = arenaHostState.config.durationSec || 20;
  const maxMs = duration * 1000;

  // Tính điểm chuẩn Kahoot cho từng thí sinh:
  // Điểm tối đa 1000, điểm tối thiểu 500 nếu trả lời đúng vào giây cuối cùng
  const studentResults = {};

  arenaHostState.participants.forEach((student, mssv) => {
    const ans = arenaHostState.currentQuestionAnswers.get(mssv);
    if (ans && ans.choiceIndex === correctIdx) {
      const timeMs = Math.min(ans.timeSpentMs || (maxMs / 2), maxMs);
      let points = Math.max(500, Math.round(1000 * (1 - (timeMs / (maxMs * 2)))));

      // Bonus chuỗi
      if (arenaHostState.config.enableStreakBonus && student.streak > 0) {
        const streakBonus = Math.min(student.streak * 50, 250);
        points += streakBonus;
      }

      student.score += points;
      student.streak += 1;
      student.lastPoints = points;
      student.lastCorrect = true;
      studentResults[mssv] = { isCorrect: true, points, totalScore: student.score, streak: student.streak };
    } else {
      student.streak = 0;
      student.lastPoints = 0;
      student.lastCorrect = false;
      studentResults[mssv] = { isCorrect: false, points: 0, totalScore: student.score, streak: 0 };
    }
  });

  // Bảng xếp hạng hiện tại
  const sortedLeaderboard = Array.from(arenaHostState.participants.values())
    .sort((a, b) => b.score - a.score);

  // Gửi broadcast công bố kết quả cho thí sinh
  arenaHostState.channel.send({
    type: 'broadcast',
    event: 'ARENA_ANSWER_REVEAL',
    payload: {
      questionId: q.id,
      correctIndex: correctIdx,
      explanation: q.giaiThich || 'Đáp án chính xác được xác nhận bởi Ban Chuyên Môn.',
      studentResults,
      leaderboard: sortedLeaderboard
    }
  });

  playTing();
  renderAdminArenaHostScreen();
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
        totalQuestions: arenaHostState.questions.length
      }
    });
  }

  renderAdminArenaHostScreen();
}

/**
 * Vinh danh Podium Top 3 chung cuộc
 */
export function adminShowPodium() {
  arenaHostState.status = 'PODIUM';

  const sortedLeaderboard = Array.from(arenaHostState.participants.values())
    .sort((a, b) => b.score - a.score);

  if (arenaHostState.channel) {
    arenaHostState.channel.send({
      type: 'broadcast',
      event: 'ARENA_FINISH',
      payload: {
        leaderboard: sortedLeaderboard
      }
    });
  }

  playFanfare();
  renderAdminArenaHostScreen();
}

/**
 * Host bấm nút 'Lưu & Trao Thưởng' trên Podium
 * Gửi điểm số vào CSDL và cộng Xu/Điểm hoạt động cho các thí sinh
 * @param {HTMLElement} btnEl
 */
export async function adminSaveAndRewardArena(btnEl) {
  if (arenaHostState.rewardsSaved) {
    showToast('Kết quả trận đấu đã được lưu trước đó!', 'info');
    return;
  }

  const sorted = Array.from(arenaHostState.participants.values()).sort((a, b) => b.score - a.score);
  if (sorted.length === 0) {
    showToast('Không có dữ liệu thí sinh để lưu và trao thưởng!', 'warn');
    return;
  }

  if (btnEl) setButtonLoading(btnEl, true);

  try {
    const totalQ = arenaHostState.questions.length || 10;
    const mappedParticipants = sorted.map((p, idx) => ({
      mssv: p.mssv,
      name: p.name,
      hoTen: p.name,
      score: p.score,
      points: p.score,
      DiemSo: p.score,
      rank: idx + 1,
      correctCount: p.score > 0 ? Math.min(totalQ, Math.ceil(p.score / 1000 * totalQ)) : 0,
      totalCount: totalQ,
      timeSpentSeconds: 20
    }));

    const payload = {
      sessionId: arenaHostState.sessionId,
      quizId: arenaHostState.quizId,
      results: mappedParticipants,
      leaderboard: mappedParticipants
    };

    const res = await callApi('saveArenaResults', payload);
    if (res && res.success) {
      arenaHostState.rewardsSaved = true;
      showToast('Đã lưu kết quả Đấu trường và trao thưởng Xu/Điểm thành công!', 'success');

      // Báo cho tất cả Thí sinh biết phần thưởng đã được cập nhật
      if (arenaHostState.channel) {
        arenaHostState.channel.send({
          type: 'broadcast',
          event: 'ARENA_REWARDS_SAVED',
          payload: { message: 'Phần thưởng Đấu trường đã được lưu vào hồ sơ cá nhân của bạn!' }
        });
      }

      renderAdminArenaHostScreen();
    } else {
      showToast(res.message || 'Không thể lưu kết quả Đấu trường!', 'error');
    }
  } catch (err) {
    console.error('[Save Arena Results Error]:', err);
    showToast('Lỗi khi lưu kết quả: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

/**
 * Render giao diện máy chiếu chính dựa theo State
 */
export function renderAdminArenaHostScreen() {
  const container = document.getElementById('admin-arena-host-container');
  if (!container) return;

  const totalQ = arenaHostState.questions.length;
  const currentQNum = arenaHostState.currentQuestionIndex + 1;
  const participantsList = Array.from(arenaHostState.participants.values());
  const soundActive = isSoundEnabled();

  // ==================================================================
  // 1. MÀN HÌNH SẢNH CHỜ (LOBBY)
  // ==================================================================
  if (arenaHostState.status === 'LOBBY') {
    const currentDur = arenaHostState.config.durationSec || 20;

    container.innerHTML = `
      <!-- TOP BAR -->
      <div class="flex items-center justify-between border-b border-white/10 pb-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-accent text-canvas flex items-center justify-center font-bold text-lg shadow-md">
            <i class="fa-solid fa-tower-broadcast"></i>
          </div>
          <div>
            <h2 class="bht-heading-serif text-lg sm:text-xl font-bold text-white tracking-tight">Đấu Trường Trắc Nghiệm Trực Tiếp</h2>
            <p class="text-xs text-white/60 font-mono">Mã phòng: ARENA_${escapeHTML(arenaHostState.sessionId)} • ${totalQ} Câu hỏi</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <!-- NÚT BẬT/TẮT ÂM THANH HOST -->
          <button 
            type="button" 
            data-action="host-toggle-sound" 
            class="bht-btn bht-btn-ghost text-white/70 hover:text-white bht-btn-sm font-mono"
            title="Bật/Tắt Âm thanh"
          >
            <i class="fa-solid ${soundActive ? 'fa-volume-high text-emerald-400' : 'fa-volume-xmark text-white/40'} mr-1"></i>
            <span>${soundActive ? 'Bật' : 'Tắt'}</span>
          </button>

          <button type="button" data-action="close-admin-arena-host" class="bht-btn bht-btn-ghost text-white/70 hover:text-white bht-btn-sm">
            <i class="fa-solid fa-xmark mr-1"></i> Thoát
          </button>
        </div>
      </div>

      <!-- CENTER HERO: LOBBY & PARTICIPANTS -->
      <div class="text-center space-y-6 my-auto py-4">
        <div class="space-y-2">
          <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-mono font-bold animate-pulse border border-accent/30">
            <span class="w-2 h-2 rounded-full bg-accent"></span> SẴN SÀNG THI ĐẤU
          </span>
          <h1 class="bht-heading-serif text-3xl sm:text-5xl font-extrabold text-white">Hãy tham gia Đấu Trường trên thiết bị của bạn!</h1>
          <p class="text-sm text-white/70">Mở tab <strong>Trắc nghiệm</strong> và bấm <strong>"Vào Đấu Trường"</strong> để ghi danh lên màn hình lớn.</p>
        </div>

        <!-- CẤU HÌNH TRƯỚC TRẬN (DURATION & STREAK) -->
        <div class="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 max-w-xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-white/80">
          <div class="flex items-center gap-2 font-mono">
            <i class="fa-solid fa-stopwatch text-accent"></i>
            <span>Thời gian mỗi câu:</span>
            <div class="inline-flex rounded-lg bg-black/30 p-0.5 border border-white/10">
              ${[10, 15, 20, 30].map(sec => `
                <button 
                  type="button" 
                  data-action="host-set-duration" 
                  data-duration="${sec}"
                  class="px-2.5 py-1 rounded-md font-mono text-[11px] font-bold transition-all ${currentDur === sec ? 'bg-accent text-canvas shadow-xs' : 'text-white/60 hover:text-white'}"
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
        </div>

        <!-- DANH SÁCH THÍ SINH ĐANG KẾT NỐI (KÈM NÚT KICK MODERATION) -->
        <div class="p-6 rounded-2xl bg-white/[0.03] border border-white/10 max-w-3xl mx-auto space-y-4">
          <div class="flex items-center justify-between text-xs text-white/60 border-b border-white/10 pb-2">
            <span>Thí sinh đã vào phòng (${participantsList.length})</span>
            <span class="font-mono text-accent">Realtime Presence Online</span>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-2.5 max-h-56 overflow-y-auto p-2">
            ${participantsList.length === 0 ? `
              <div class="text-center py-6 text-white/40 text-xs">
                <i class="fa-solid fa-users text-2xl mb-2"></i>
                <p>Chưa có thí sinh nào kết nối. Hãy bảo sinh viên mở Đấu Trường...</p>
              </div>
            ` : participantsList.map(p => `
              <span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/10 text-white font-medium text-xs border border-white/10 shadow-sm animate-fade-in group">
                <span class="text-sm">${p.avatar || '🦉'}</span>
                <span>${escapeHTML(p.name)}</span>
                <button 
                  type="button" 
                  data-action="host-kick-member" 
                  data-mssv="${escapeHTML(p.mssv)}"
                  title="Mời thí sinh ${escapeHTML(p.mssv)} rời phòng"
                  class="text-white/30 hover:text-rose-400 ml-1 transition-colors"
                >
                  <i class="fa-solid fa-xmark text-[11px]"></i>
                </button>
              </span>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- BOTTOM ACTION -->
      <div class="flex items-center justify-between border-t border-white/10 pt-4">
        <div class="text-xs text-white/60 font-mono">
          <i class="fa-solid fa-wifi mr-1 text-emerald-400"></i> Supabase WebSocket Subscribed
        </div>
        <button 
          type="button" 
          data-action="host-start-first-question" 
          class="bht-btn bht-btn-primary bht-btn-lg px-8 font-bold text-sm bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white shadow-xl active:scale-95 transition-all"
        >
          <i class="fa-solid fa-play mr-2"></i> BẮT ĐẦU TRẬN ĐẤU (${currentDur}s/câu)
        </button>
      </div>
    `;
    return;
  }

  // ==================================================================
  // 2. MÀN HÌNH CÂU HỎI & CÔNG BỐ ĐÁP ÁN (QUESTION / REVEAL)
  // ==================================================================
  if (arenaHostState.status === 'QUESTION' || arenaHostState.status === 'REVEAL') {
    const q = arenaHostState.questions[arenaHostState.currentQuestionIndex];
    const isRevealed = arenaHostState.status === 'REVEAL';
    const isPaused = arenaHostState.isPaused;
    const correctIdx = q.dapAnDung !== undefined ? q.dapAnDung : (q.correctIndex || 0);
    const answeredCount = arenaHostState.currentQuestionAnswers.size;
    const totalPlayers = Math.max(participantsList.length, 1);

    // Đếm số người chọn từng phương án A, B, C, D
    const counts = [0, 0, 0, 0];
    arenaHostState.currentQuestionAnswers.forEach(ans => {
      if (ans.choiceIndex >= 0 && ans.choiceIndex < 4) counts[ans.choiceIndex]++;
    });

    const choicesGridHtml = (q.luaChon || []).map((choice, idx) => {
      const color = KAHOOT_COLORS[idx % KAHOOT_COLORS.length];
      const isCorrectChoice = idx === correctIdx;
      const count = counts[idx];
      const percent = answeredCount > 0 ? Math.round((count / answeredCount) * 100) : 0;

      let cardStyle = `${color.bg} text-white shadow-lg border-2 ${color.border}`;
      if (isRevealed && !isCorrectChoice) {
        cardStyle = 'bg-white/5 text-white/30 border border-white/10 opacity-40';
      } else if (isRevealed && isCorrectChoice) {
        cardStyle = 'bg-emerald-600 text-white border-4 border-white shadow-2xl scale-102 ring-4 ring-emerald-500/50';
      }

      return `
        <div class="p-4 sm:p-6 rounded-2xl ${cardStyle} transition-all duration-300 flex flex-col justify-between min-h-[110px] sm:min-h-[140px] relative overflow-hidden">
          <div class="flex items-center justify-between text-base sm:text-xl font-bold">
            <span class="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/20 text-white font-mono">${color.shape} ${color.label}</span>
            ${isRevealed ? `
              <span class="font-mono text-sm sm:text-base font-extrabold px-2.5 py-0.5 rounded-full bg-black/30">
                ${count} bạn (${percent}%)
              </span>
            ` : ''}
          </div>
          <p class="text-sm sm:text-lg font-semibold leading-snug mt-2 line-clamp-3">${escapeHTML(choice)}</p>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <!-- TOP BAR -->
      <div class="flex items-center justify-between border-b border-white/10 pb-3">
        <div class="flex items-center gap-3">
          <span class="px-3 py-1 rounded-full bg-accent/20 text-accent font-mono font-bold text-xs">
            CÂU ${currentQNum} / ${totalQ}
          </span>
          <span class="text-xs text-white/60 hidden sm:inline font-mono">Đấu trường Realtime</span>
          ${isPaused ? `
            <span class="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-mono font-bold animate-pulse">
              <i class="fa-solid fa-pause mr-1"></i> ĐANG TẠM DỪNG
            </span>
          ` : ''}
        </div>
        <div class="flex items-center gap-3">
          <span class="text-xs text-white/70 font-mono">
            <i class="fa-solid fa-check-double mr-1 text-accent"></i> ${answeredCount}/${totalPlayers} đã nộp
          </span>
          <button 
            type="button" 
            data-action="host-toggle-sound" 
            class="bht-btn bht-btn-ghost text-white/70 hover:text-white bht-btn-xs font-mono"
            title="Bật/Tắt Âm thanh"
          >
            <i class="fa-solid ${soundActive ? 'fa-volume-high text-emerald-400' : 'fa-volume-xmark text-white/40'}"></i>
          </button>
          <button type="button" data-action="close-admin-arena-host" class="bht-btn bht-btn-ghost text-white/60 hover:text-white bht-btn-xs">
            Thoát
          </button>
        </div>
      </div>

      <!-- CENTER: QUESTION & COUNTDOWN -->
      <div class="space-y-6 my-auto">
        <div class="flex items-center justify-between gap-4">
          <h2 class="bht-heading-serif text-xl sm:text-3xl font-extrabold text-white leading-relaxed flex-1">
            ${escapeHTML(q.cauHoi)}
          </h2>

          <!-- TIMER CIRCLE -->
          <div class="shrink-0">
            <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 border-2 ${isPaused ? 'border-amber-400 text-amber-400' : (arenaHostState.timeRemainingSec <= 5 ? 'border-rose-500 text-rose-500 animate-bounce' : 'border-accent text-accent')} flex items-center justify-center text-xl sm:text-2xl font-mono font-extrabold shadow-lg">
              <span id="host-arena-timer">${isRevealed ? '✓' : (isPaused ? 'PAUSE' : `${arenaHostState.timeRemainingSec}s`)}</span>
            </div>
          </div>
        </div>

        <!-- CHOICES GRID (KAHOOT 4-BLOCK) -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
          ${choicesGridHtml}
        </div>

        ${isRevealed && q.giaiThich ? `
          <div class="p-4 rounded-xl bg-white/5 border border-white/10 text-xs sm:text-sm text-white/90 space-y-1 animate-fade-in">
            <span class="text-accent font-bold"><i class="fa-solid fa-lightbulb mr-1.5"></i> Giải thích kiến thức:</span>
            <p class="leading-relaxed text-white/80">${escapeHTML(q.giaiThich)}</p>
          </div>
        ` : ''}
      </div>

      <!-- BOTTOM ACTION -->
      <div class="flex items-center justify-between border-t border-white/10 pt-4">
        <div>
          ${!isRevealed ? `
            <span class="text-xs text-white/50 italic">Hết giờ hoặc khi tất cả nộp bài hệ thống sẽ tự động khóa đáp án...</span>
          ` : `
            <span class="text-xs text-emerald-400 font-bold"><i class="fa-solid fa-circle-check mr-1"></i> Đã công bố kết quả câu ${currentQNum}</span>
          `}
        </div>

        <div class="flex items-center gap-2.5">
          ${!isRevealed ? `
            <!-- NÚT TẠM DỪNG / TIẾP TỤC (PAUSE / RESUME) -->
            <button 
              type="button" 
              data-action="host-toggle-pause" 
              class="bht-btn bht-btn-ghost bht-btn-md font-bold text-white border border-white/20 hover:bg-white/10"
            >
              <i class="fa-solid ${isPaused ? 'fa-play text-emerald-400' : 'fa-pause text-amber-400'} mr-1.5"></i>
              <span>${isPaused ? 'Tiếp tục' : 'Tạm dừng'}</span>
            </button>

            <!-- NÚT KHÓA & XEM ĐÁP ÁN -->
            <button 
              type="button" 
              data-action="host-lock-and-reveal" 
              class="bht-btn bht-btn-secondary bht-btn-md font-bold text-amber-400 border-amber-500/40"
            >
              <i class="fa-solid fa-lock mr-1.5"></i> Khóa & Xem Đáp Án
            </button>
          ` : `
            <button 
              type="button" 
              data-action="host-view-leaderboard" 
              class="bht-btn bht-btn-primary bht-btn-md font-bold bg-accent text-canvas hover:brightness-110 shadow-lg"
            >
              <i class="fa-solid fa-ranking-star mr-1.5"></i> Bảng Xếp Hạng
            </button>
          `}
        </div>
      </div>
    `;
    return;
  }

  // ==================================================================
  // 3. MÀN HÌNH BẢNG XẾP HẠNG TOP 5 REALTIME (LEADERBOARD)
  // ==================================================================
  if (arenaHostState.status === 'LEADERBOARD') {
    const sortedLeaderboard = Array.from(arenaHostState.participants.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const isLastQuestion = currentQNum >= totalQ;

    container.innerHTML = `
      <!-- TOP BAR -->
      <div class="flex items-center justify-between border-b border-white/10 pb-4">
        <div class="flex items-center gap-2 font-mono text-xs text-white/60">
          <i class="fa-solid fa-trophy text-amber-400"></i> BẢNG XẾP HẠNG SAU CÂU ${currentQNum}/${totalQ}
        </div>
        <div class="flex items-center gap-2">
          <button 
            type="button" 
            data-action="host-toggle-sound" 
            class="bht-btn bht-btn-ghost text-white/70 hover:text-white bht-btn-xs font-mono"
            title="Bật/Tắt Âm thanh"
          >
            <i class="fa-solid ${soundActive ? 'fa-volume-high text-emerald-400' : 'fa-volume-xmark text-white/40'}"></i>
          </button>
          <button type="button" data-action="close-admin-arena-host" class="bht-btn bht-btn-ghost text-white/60 hover:text-white bht-btn-xs">
            Thoát
          </button>
        </div>
      </div>

      <!-- CENTER: TOP 5 CARDS -->
      <div class="space-y-4 my-auto max-w-2xl mx-auto w-full py-4">
        <h2 class="bht-heading-serif text-2xl sm:text-4xl font-extrabold text-center text-white mb-6">
          🏆 Top 5 Cao Điểm Nhất
        </h2>

        <div class="space-y-2.5">
          ${sortedLeaderboard.map((player, idx) => {
      const rank = idx + 1;
      let rankBadge = `<span class="w-7 h-7 rounded-full bg-white/10 text-white font-mono font-bold text-xs flex items-center justify-center">#${rank}</span>`;
      if (rank === 1) rankBadge = `<span class="w-8 h-8 rounded-full bg-amber-400 text-canvas font-mono font-bold text-sm flex items-center justify-center shadow-lg">🥇</span>`;
      if (rank === 2) rankBadge = `<span class="w-8 h-8 rounded-full bg-slate-300 text-canvas font-mono font-bold text-sm flex items-center justify-center shadow-lg">🥈</span>`;
      if (rank === 3) rankBadge = `<span class="w-8 h-8 rounded-full bg-amber-700 text-white font-mono font-bold text-sm flex items-center justify-center shadow-lg">🥉</span>`;

      return `
              <div class="p-3.5 sm:p-4 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-between gap-3 shadow-sm hover:border-accent/40 transition-all animate-fade-in">
                <div class="flex items-center gap-3">
                  ${rankBadge}
                  <span class="text-xl">${player.avatar || '🦉'}</span>
                  <div>
                    <p class="font-bold text-sm sm:text-base text-white">${escapeHTML(player.name)}</p>
                    <p class="text-xs text-white/50 font-mono">${escapeHTML(player.mssv)} ${player.streak > 1 ? `• 🔥 Chuỗi ${player.streak}` : ''}</p>
                  </div>
                </div>
                <div class="text-right">
                  <p class="font-mono font-extrabold text-base sm:text-xl text-accent">${player.score.toLocaleString()} đ</p>
                  ${player.lastPoints > 0 ? `<p class="text-[11px] text-emerald-400 font-mono">+${player.lastPoints}</p>` : ''}
                </div>
              </div>
            `;
    }).join('')}
        </div>
      </div>

      <!-- BOTTOM ACTION -->
      <div class="flex items-center justify-between border-t border-white/10 pt-4">
        <span class="text-xs text-white/50 font-mono">Tính điểm dựa theo độ chính xác và tốc độ phản hồi</span>
        <button 
          type="button" 
          data-action="${isLastQuestion ? 'host-finish-game' : 'host-start-next-question'}" 
          class="bht-btn bht-btn-primary bht-btn-lg font-bold bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-xl"
        >
          <span>${isLastQuestion ? 'Vinh Danh Chung Cuộc 🏆' : 'Câu Hỏi Tiếp Theo ⏭'}</span>
        </button>
      </div>
    `;
    return;
  }

  // ==================================================================
  // 4. MÀN HÌNH PODIUM CHUNG CUỘC (PODIUM)
  // ==================================================================
  if (arenaHostState.status === 'PODIUM') {
    const sorted = Array.from(arenaHostState.participants.values()).sort((a, b) => b.score - a.score);
    const top1 = sorted[0] || { name: '--', score: 0, avatar: '👑' };
    const top2 = sorted[1] || { name: '--', score: 0, avatar: '🦉' };
    const top3 = sorted[2] || { name: '--', score: 0, avatar: '🚀' };

    container.innerHTML = `
      <div class="text-center my-auto space-y-8 py-8 animate-fade-in">
        <div class="space-y-2">
          <span class="px-4 py-1 rounded-full bg-amber-400/20 text-amber-400 text-xs font-mono font-bold border border-amber-400/30">
            🎉 TRẬN ĐẤU KẾT THÚC
          </span>
          <h1 class="bht-heading-serif text-3xl sm:text-6xl font-extrabold text-white tracking-tight">
            Vinh Danh Nhà Vô Địch
          </h1>
        </div>

        <!-- PODIUM 3 BẬC -->
        <div class="flex items-end justify-center gap-3 sm:gap-6 max-w-xl mx-auto pt-6">
          <!-- HẠNG 2 -->
          <div class="flex-1 flex flex-col items-center space-y-2">
            <span class="text-2xl sm:text-3xl">${top2.avatar || '🥈'}</span>
            <p class="font-bold text-xs sm:text-sm text-white truncate max-w-[120px]">${escapeHTML(top2.name)}</p>
            <p class="font-mono text-xs text-white/60">${top2.score}đ</p>
            <div class="w-full bg-slate-400/20 border border-slate-400/40 rounded-t-2xl h-28 sm:h-36 flex items-center justify-center font-bold text-xl text-slate-300">
              #2
            </div>
          </div>

          <!-- HẠNG 1 (CAO NHẤT) -->
          <div class="flex-1 flex flex-col items-center space-y-2 -mt-6">
            <span class="text-4xl sm:text-5xl animate-bounce">${top1.avatar || '👑'}</span>
            <p class="font-extrabold text-sm sm:text-base text-amber-400 truncate max-w-[140px]">${escapeHTML(top1.name)}</p>
            <p class="font-mono text-sm font-bold text-accent">${top1.score}đ</p>
            <div class="w-full bg-gradient-to-t from-amber-500/30 to-amber-500/10 border-2 border-amber-400 rounded-t-2xl h-40 sm:h-52 flex items-center justify-center font-extrabold text-3xl text-amber-400 shadow-2xl">
              #1
            </div>
          </div>

          <!-- HẠNG 3 -->
          <div class="flex-1 flex flex-col items-center space-y-2">
            <span class="text-2xl sm:text-3xl">${top3.avatar || '🥉'}</span>
            <p class="font-bold text-xs sm:text-sm text-white truncate max-w-[120px]">${escapeHTML(top3.name)}</p>
            <p class="font-mono text-xs text-white/60">${top3.score}đ</p>
            <div class="w-full bg-amber-800/20 border border-amber-800/40 rounded-t-2xl h-20 sm:h-28 flex items-center justify-center font-bold text-xl text-amber-600">
              #3
            </div>
          </div>
        </div>

        <!-- ACTIONS ON PODIUM: LƯU & TRAO THƯỞNG + ĐÓNG -->
        <div class="pt-6 flex flex-wrap items-center justify-center gap-3">
          <button 
            type="button" 
            data-action="host-save-arena-rewards" 
            class="bht-btn bht-btn-primary bht-btn-lg font-bold px-8 shadow-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-canvas active:scale-95 transition-all"
            ${arenaHostState.rewardsSaved ? 'disabled' : ''}
          >
            <i class="fa-solid ${arenaHostState.rewardsSaved ? 'fa-circle-check text-emerald-800' : 'fa-gift'} mr-2"></i>
            <span>${arenaHostState.rewardsSaved ? 'Đã Trao Thưởng' : 'Lưu & Trao Thưởng'}</span>
          </button>

          <button 
            type="button" 
            data-action="close-admin-arena-host" 
            class="bht-btn bht-btn-secondary bht-btn-lg font-bold px-8 text-white/80 hover:text-white"
          >
            <i class="fa-solid fa-xmark mr-1.5"></i> Đóng Phòng
          </button>
        </div>
      </div>
    `;
    return;
  }
}
