/**
 * QUIZ & PRACTICE MODULE TEMPLATES (EDITORIAL ACADEMIC STYLE)
 * Tách từ frontend/modules/templates.js để module hóa hệ thống.
 * 
 * Chứa các thành phần giao diện phục vụ:
 * 1. Zen Question Grid (ma trận câu hỏi modal)
 * 2. Zen Question Card (thẻ câu hỏi toàn màn hình)
 * 3. Zen Footer Dock (thanh điều hướng đáy màn hình)
 * 4. Member Quiz View (Dashboard bài thi & kết quả thành viên)
 * 5. Admin Quiz Panel (Bảng điều khiển & phân tích tỷ lệ đúng cho Admin)
 */

import { escapeHTML } from '../../utils/dom.js';
import { getClaimedGift, getDeterministicGiftForUser } from '../gift2010.js';
import { formatSessionDateVN } from '../templates.js';
import {
  ARENA_MASCOTS as CLASSROOM_MASCOTS,
  renderMascotSvg,
  normalizeMascotId
} from './arenaClassroomTemplates.js';

// ====================================================================
// DANH MỤC LINH VẬT ĐẤU TRƯỜNG THỜI GIAN THỰC (ARENA MASCOTS)
// ====================================================================
export const ARENA_MASCOTS = CLASSROOM_MASCOTS;

/**
 * Lấy ID avatar linh vật hiện tại của sinh viên
 * @returns {string}
 */
export function getMemberArenaAvatar() {
  if (typeof sessionStorage !== 'undefined') {
    return normalizeMascotId(sessionStorage.getItem('bht_arena_avatar') || 'owl');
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
 * Lấy tên gọi tiếng Việt của avatar linh vật
 * @returns {string}
 */
export function getMemberArenaAvatarLabel() {
  const currentId = getMemberArenaAvatar();
  const m = ARENA_MASCOTS.find(x => x.id === currentId);
  return m ? m.label : 'Cú Thông Thái';
}

/**
 * Render Thẻ Đấu Trường Trực Tiếp kèm Bộ Chọn Linh Vật SVG cho Member (Lobby Card)
 * Đảm bảo sinh viên luôn thấy và chọn linh vật trước khi bấm tham gia phòng đấu
 * @param {Object} options
 * @returns {string} Chuỗi HTML
 */
export function renderRealtimeArenaLobbyCard(options = {}) {
  const {
    sessionId = '',
    quizId = '',
    currentAvatar = getMemberArenaAvatar(),
    currentAvatarLabel = getMemberArenaAvatarLabel(),
    soundActive = (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('bht_sound_enabled') !== 'false' : true)
  } = options;
  const normalizedAvatar = normalizeMascotId(currentAvatar);
  const sid = escapeHTML(sessionId);
  const qid = escapeHTML(quizId);
  const currentMascotSvg = renderMascotSvg(normalizedAvatar, { size: 28, sitting: false });
  const ctaMascotSvg = renderMascotSvg(normalizedAvatar, { size: 22, sitting: false });

  return `
    <div class="bht-card p-5 sm:p-7 bg-surface border-2 border-accent/40 shadow-lg transition-all flex flex-col justify-between text-left space-y-4 relative overflow-hidden group">
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <div class="w-12 h-12 rounded-2xl bg-accent text-accent-fg flex items-center justify-center text-xl font-bold shadow-xs">
            <i class="fa-solid fa-tower-broadcast animate-pulse"></i>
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
            <span class="bht-badge bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-xs px-2.5 py-1 border border-rose-500/20">
              <i class="fa-solid fa-circle text-[8px] mr-1.5 text-rose-500 animate-ping"></i> Đang Mở Thi Đấu Trực Tiếp
            </span>
          </div>
        </div>
        <div>
          <h4 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink">Đấu Trường Lớp Học 2D</h4>
          <p class="text-xs sm:text-sm text-ink-muted leading-relaxed mt-1.5">
            Phòng thi đấu trực tiếp đang mở! Hãy chọn linh vật đại diện của bạn dưới đây, sau đó bấm <strong>Tham Gia Đấu Trường</strong> để vào chỗ ngồi và tranh tài cùng cả lớp.
          </p>
        </div>
      </div>

      <!-- BỘ CHỌN AVATAR LINH VẬT SVG TRỰC TIẾP TRƯỚC KHI VÀO TRẬN -->
      <div class="p-3.5 sm:p-4 rounded-2xl bg-subtle/50 border border-hairline space-y-2.5">
        <div class="flex items-center justify-between text-xs text-ink-muted flex-wrap gap-2">
          <div class="font-semibold flex items-center gap-2">
            <span class="text-ink">1. Chọn Linh Vật Thi Đấu:</span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-accent-soft text-accent font-bold border border-accent/20">
              <span class="inline-flex items-center justify-center shrink-0">${currentMascotSvg}</span>
              <span class="font-mono">${escapeHTML(currentAvatarLabel)}</span>
            </span>
          </div>
          <span class="text-[11px] font-mono text-ink-faint">Linh vật sẽ ngồi tại bàn học 2D trên máy chiếu</span>
        </div>

        <div class="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
          ${ARENA_MASCOTS.map(m => {
            const isSelected = normalizedAvatar === m.id;
            const mSvg = renderMascotSvg(m.id, { size: 32, sitting: false, isMe: isSelected });
            return `
              <button 
                type="button" 
                data-action="member-select-arena-avatar" 
                data-avatar-id="${escapeHTML(m.id)}"
                class="px-2.5 py-2 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${isSelected ? 'bg-accent text-accent-fg font-bold shadow-sm ring-2 ring-accent/30 border-accent' : 'bg-surface border-hairline text-ink-muted hover:border-accent/40 hover:bg-subtle'}"
              >
                <span class="inline-flex items-center justify-center shrink-0">${mSvg}</span>
                <span class="truncate w-full text-[11px]">${escapeHTML(m.label)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- NÚT THAM GIA ĐẤU TRƯỜNG -->
      <div class="pt-1 space-y-2.5">
        <div class="text-xs text-ink-muted font-medium flex items-center gap-1.5">
          <span>2. Sẵn sàng vào thi:</span>
        </div>
        <button 
          type="button"
          data-action="join-realtime-arena"
          data-session-id="${sid}"
          data-quiz-id="${qid}"
          class="bht-btn bht-btn-primary bht-btn-md sm:bht-btn-lg font-bold shadow-md w-full justify-center group-hover:scale-[1.01] transition-transform text-sm sm:text-base py-3 cursor-pointer"
        >
          <i class="fa-solid fa-right-to-bracket text-sm mr-2"></i>
          <span>Tham Gia Đấu Trường Với Linh Vật</span>
          <span class="inline-flex items-center justify-center ml-1.5 shrink-0">${ctaMascotSvg}</span>
        </button>
        <button type="button" data-action="start-official-quiz" data-session-id="${sid}" data-quiz-id="${qid}" class="hidden" aria-hidden="true" style="display:none"></button>
        <div class="flex items-center justify-center gap-4 text-xs text-ink-muted font-mono pt-1">
          <span><i class="fa-solid fa-coins text-amber-500 mr-1"></i>Thưởng Xu CLB</span>
          <span>•</span>
          <span><i class="fa-solid fa-trophy text-accent mr-1"></i>Đua Top 1-2-3</span>
          <span>•</span>
          <span><i class="fa-solid fa-bolt text-rose-500 mr-1"></i>Thời gian thực</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render ma trận câu hỏi cho modal chuyển câu nhanh (Question Grid)
 * @param {Array} questions Danh sách câu hỏi
 * @param {Object} currentAnswers Đáp án người dùng đã chọn
 * @param {Object} answerResults Kết quả đúng/sai (trong Practice Mode)
 * @param {number} currentIndex Câu đang hiển thị
 * @param {Array} bookmarkedIds Mảng ID câu hỏi đã bookmark
 * @returns {string} Chuỗi HTML
 */
export function renderQuizQuestionGridContent(questions = [], currentAnswers = {}, answerResults = {}, currentIndex = 0, bookmarkedIds = []) {
  if (!questions || !questions.length) {
    return '<p class="text-xs text-ink-muted text-center py-4">Không có câu hỏi trong danh sách này.</p>';
  }

  const itemsHtml = questions.map((q, idx) => {
    const isCurrent = idx === currentIndex;
    const isAnswered = currentAnswers[q.id] !== undefined;
    const res = answerResults[q.id];
    const isBookmarked = (bookmarkedIds || []).includes(q.id);

    let statusClass = 'border-hairline bg-surface text-ink hover:border-strong';
    let iconExtra = '';

    if (res) {
      if (res.isCorrect) {
        statusClass = 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold';
      } else {
        statusClass = 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold';
      }
    } else if (isAnswered) {
      statusClass = 'border-accent bg-accent-soft text-accent font-semibold';
    }

    if (isCurrent) {
      statusClass += ' ring-2 ring-accent ring-offset-1 sm:ring-offset-2 ring-offset-canvas';
    }

    if (isBookmarked) {
      iconExtra = '<i class="fa-solid fa-star text-[8px] sm:text-[9px] text-amber-500 absolute -top-1 -right-1"></i>';
    }

    return `
      <button 
        type="button"
        data-action="jump-quiz-question" 
        data-index="${idx}"
        class="relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg border text-xs font-mono flex items-center justify-center transition-all ${statusClass} active:scale-95"
        title="Câu ${idx + 1}${isBookmarked ? ' (Đã đánh dấu)' : ''}"
      >
        <span>${idx + 1}</span>
        ${iconExtra}
      </button>
    `;
  }).join('');

  return `
    <div class="space-y-3.5">
      <div class="flex flex-wrap items-center justify-between text-[11px] sm:text-xs text-ink-muted border-b border-hairline pb-2.5 gap-2">
        <div class="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-emerald-500/20 border border-emerald-500 inline-block"></span> Đúng</span>
          <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-rose-500/20 border border-rose-500 inline-block"></span> Sai</span>
          <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-accent-soft border border-accent inline-block"></span> Đã làm</span>
          <span class="flex items-center gap-1"><i class="fa-solid fa-star text-amber-500 text-[9px]"></i> Đã lưu</span>
        </div>
      </div>
      <div class="grid grid-cols-5 xs:grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-2 sm:gap-2.5 max-h-[340px] sm:max-h-[380px] overflow-y-auto p-0.5">
        ${itemsHtml}
      </div>
    </div>
  `;
}

/**
 * Render thẻ câu hỏi lớn trong Zen Focus Arena (Toàn màn hình)
 * Tối ưu responsive: Không cố định min-height quá cao trên mobile, thu nhỏ touch padding, ẩn shortcut bàn phím trên cảm ứng.
 * @param {Object} currentQ Câu hỏi hiện tại
 * @param {number} safeIndex Chỉ số câu hỏi (0-based)
 * @param {number} totalCount Tổng số câu hỏi
 * @param {number|undefined} selectedOpt Đáp án người dùng chọn
 * @param {Object|undefined} qResult Kết quả đúng/sai (trong Practice Mode)
 * @param {boolean} isPractice Đang ở chế độ ôn luyện (có Instant Feedback)
 * @param {boolean} isBookmarked Câu hỏi đã được bookmark hay chưa
 * @param {boolean} autoNext Trạng thái tự động chuyển câu 1.2s
 * @returns {string} Chuỗi HTML
 */
export function renderZenQuestionCard(currentQ, safeIndex, totalCount, selectedOpt, qResult, isPractice, isBookmarked, autoNext) {
  if (!currentQ) return '<p class="text-center text-xs text-ink-muted py-6">Không có câu hỏi.</p>';

  const optionsHtml = (currentQ.luaChon || []).map((optText, optIdx) => {
    const isSelected = Number(selectedOpt) === optIdx;
    const optLetter = String.fromCharCode(65 + optIdx);
    const numKey = optIdx + 1;

    let cardClass = 'border-hairline bg-surface hover:border-strong hover:bg-subtle/50 text-ink cursor-pointer';
    let iconBadge = '';

    if (isPractice && qResult) {
      const isRight = Number(qResult.correctIndex) === optIdx;
      if (isRight) {
        cardClass = 'border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100 font-semibold ring-1 ring-emerald-500';
        iconBadge = '<i class="fa-solid fa-check text-emerald-500 ml-auto text-sm shrink-0"></i>';
      } else if (isSelected && !qResult.isCorrect) {
        cardClass = 'border-rose-500 bg-rose-500/10 text-rose-900 dark:text-rose-100 font-semibold ring-1 ring-rose-500';
        iconBadge = '<i class="fa-solid fa-xmark text-rose-500 ml-auto text-sm shrink-0"></i>';
      } else {
        cardClass = 'border-hairline bg-surface/60 text-ink-faint opacity-50';
      }
    } else if (isSelected) {
      cardClass = 'border-accent bg-accent-soft text-accent font-semibold ring-1 ring-accent';
      iconBadge = '<i class="fa-solid fa-check text-accent ml-auto text-xs shrink-0"></i>';
    }

    return `
      <button
        type="button"
        data-action="select-quiz-option"
        data-question-id="${currentQ.id}"
        data-option-index="${optIdx}"
        class="w-full text-left p-3 sm:p-4 rounded-xl sm:rounded-2xl border transition-all flex items-start gap-2.5 sm:gap-3.5 relative group ${cardClass} active:scale-[0.99]"
        ${(isPractice && qResult) ? 'disabled' : ''}
      >
        <div class="flex items-center gap-1 sm:gap-1.5 shrink-0 pt-0.5">
          <span class="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-subtle text-ink font-mono font-bold flex items-center justify-center text-xs group-hover:bg-accent group-hover:text-white transition-colors">
            ${optLetter}
          </span>
          <span class="hidden sm:inline-block text-[10px] text-ink-faint font-mono">(${numKey})</span>
        </div>
        <span class="text-xs sm:text-sm md:text-base leading-relaxed grow min-w-0 break-words pt-0.5">${escapeHTML(optText)}</span>
        ${iconBadge}
      </button>
    `;
  }).join('');

  // Smart Explanation Box trong chế độ ôn luyện
  let explanationBoxHtml = '';
  if (isPractice && qResult) {
    if (qResult.isCorrect) {
      explanationBoxHtml = `
        <div class="bht-card p-3 sm:p-4.5 bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-ink space-y-1 animate-fade-in rounded-xl sm:rounded-2xl">
          <div class="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
            <i class="fa-solid fa-circle-check text-sm sm:text-base"></i>
            <span>Chính xác tuyệt đối!</span>
          </div>
          ${qResult.explanation ? `
            <p class="text-ink-muted leading-relaxed pl-5 sm:pl-6 text-[11px] sm:text-xs">${escapeHTML(qResult.explanation)}</p>
          ` : '<p class="text-ink-muted pl-5 sm:pl-6 text-[11px] sm:text-xs">Bạn đã nắm rất vững kiến thức này.</p>'}
        </div>
      `;
    } else {
      explanationBoxHtml = `
        <div class="bht-card p-3 sm:p-4.5 bg-rose-500/10 border border-rose-500/30 text-xs sm:text-sm text-ink space-y-1.5 animate-fade-in rounded-xl sm:rounded-2xl">
          <div class="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
            <i class="fa-solid fa-circle-xmark text-sm sm:text-base"></i>
            <span>Chưa đúng! Đáp án: <strong class="font-mono">${String.fromCharCode(65 + Number(qResult.correctIndex))}</strong></span>
          </div>
          ${qResult.explanation ? `
            <p class="text-ink-muted leading-relaxed pl-5 sm:pl-6 text-[11px] sm:text-xs">${escapeHTML(qResult.explanation)}</p>
          ` : ''}
          <div class="text-[10px] sm:text-[11px] text-rose-500 pl-5 sm:pl-6 flex items-center gap-1.5 font-mono">
            <i class="fa-solid fa-bullseye"></i> Đã lưu vào nhóm "Ôn câu sai" để bạn luyện lại.
          </div>
        </div>
      `;
    }
  }

  return `
    <div class="bht-card p-4 sm:p-6 md:p-8 bg-surface border border-hairline space-y-4 sm:space-y-5 shadow-sm rounded-2xl sm:rounded-3xl min-h-0 sm:min-h-[380px] min-w-0 w-full flex flex-col justify-between transition-all duration-200">
      <div class="space-y-3.5 sm:space-y-4 min-w-0">
        <!-- Question Badge & Question Content -->
        <div class="flex items-start gap-2.5 sm:gap-3.5 min-w-0">
          <span class="text-accent font-mono font-black text-xs sm:text-sm px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-accent-soft shrink-0 mt-0.5">
            #${safeIndex + 1}
          </span>
          <h2 class="bht-heading-serif text-base sm:text-xl md:text-2xl font-bold text-ink leading-snug sm:leading-relaxed min-w-0 flex-1 break-words">
            ${escapeHTML(currentQ.cauHoi)}
          </h2>
        </div>

        <!-- Options Grid -->
        <div class="grid grid-cols-1 gap-2 sm:gap-3 pt-0.5">
          ${optionsHtml}
        </div>

        <!-- Explanation -->
        ${explanationBoxHtml}
      </div>

      <!-- Footer Shortcut Hint (Ẩn phím tắt trên mobile, giữ auto-next) -->
      <div class="pt-3 sm:pt-4 border-t border-hairline flex items-center justify-between text-xs text-ink-faint gap-2">
        <span class="hidden sm:inline-block font-mono text-[11px] text-ink-muted">
          Phím tắt: <strong>1-4</strong>/<strong>A-D</strong> (Chọn) • <strong>← / →</strong> (Chuyển câu) • <strong>S</strong> (Lưu)
        </span>
        <div class="flex items-center gap-2 ${isPractice ? 'w-full sm:w-auto justify-between sm:justify-end' : 'hidden sm:flex'}">
          ${isPractice ? `
            <div class="flex items-center gap-1.5 ml-auto">
              <input 
                type="checkbox" 
                id="chk-quiz-auto-next" 
                data-action="toggle-quiz-auto-next" 
                ${autoNext ? 'checked' : ''} 
                class="rounded border-hairline text-accent focus:ring-accent cursor-pointer"
              >
              <label for="chk-quiz-auto-next" class="text-[11px] sm:text-xs text-ink-muted cursor-pointer select-none">
                Tự chuyển câu (1.2s)
              </label>
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

/**
 * Render thanh điều hướng dưới đáy trong Zen Focus Arena
 * Tối ưu responsive: 3 nút Câu trước - Ma trận - Tiếp/Nộp luôn nằm gọn trên 1 dòng đơn trên mọi kích thước màn hình điện thoại (320px - 414px)
 * @param {number} safeIndex
 * @param {number} totalCount
 * @param {number} answeredCount
 * @param {boolean} isPractice
 * @param {string} sessionId
 * @param {string} quizId
 * @returns {string} Chuỗi HTML
 */
export function renderZenFooterDock(safeIndex, totalCount, answeredCount, isPractice, sessionId, quizId) {
  return `
    <div class="w-full flex items-center justify-between gap-1.5 sm:gap-3">
      <!-- Prev Button -->
      <button 
        type="button" 
        data-action="prev-quiz-question"
        ${safeIndex === 0 ? 'disabled' : ''}
        class="bht-btn bht-btn-secondary bht-btn-xs sm:bht-btn-md px-2.5 sm:px-4 shrink-0 ${safeIndex === 0 ? 'opacity-35 cursor-not-allowed' : ''}"
        title="Câu trước (Phím Z hoặc ←)"
      >
        <i class="fa-solid fa-arrow-left text-xs sm:mr-1.5"></i>
        <span class="hidden xs:inline sm:inline">Trước</span>
      </button>

      <!-- Middle Question Grid Trigger -->
      <button 
        type="button" 
        data-action="open-quiz-grid-modal" 
        class="bht-btn bht-btn-ghost bht-btn-xs sm:bht-btn-sm text-ink-muted font-mono px-2 sm:px-3 text-center truncate"
        title="Bấm để xem danh sách câu hỏi"
      >
        <i class="fa-solid fa-list-check mr-1 text-accent text-xs"></i>
        <span class="text-xs font-bold text-ink">${answeredCount}/${totalCount}</span>
        <span class="hidden sm:inline text-xs text-ink-muted ml-1">Đã làm</span>
      </button>

      <!-- Next or Submit Button -->
      ${safeIndex < totalCount - 1 ? `
        <button 
          type="button" 
          data-action="next-quiz-question" 
          class="bht-btn bht-btn-primary bht-btn-xs sm:bht-btn-md font-semibold px-3 sm:px-5 shrink-0 shadow-xs"
          title="Câu tiếp theo (Phím X hoặc →)"
        >
          <span>Tiếp</span>
          <i class="fa-solid fa-arrow-right text-xs ml-1 sm:ml-1.5"></i>
        </button>
      ` : `
        <button 
          type="button" 
          data-action="submit-member-quiz" 
          data-session-id="${escapeHTML(sessionId || '')}" 
          data-quiz-id="${escapeHTML(quizId || '')}" 
          class="bht-btn bht-btn-primary bht-btn-xs sm:bht-btn-md font-semibold px-2.5 sm:px-5 shrink-0 shadow-sm"
          title="Hoàn tất bài ôn tập"
        >
          <i class="fa-solid fa-paper-plane text-xs mr-1 sm:mr-1.5"></i>
          <span class="sm:hidden">${isPractice ? 'Xong' : 'Nộp bài'}</span>
          <span class="hidden sm:inline">${isPractice ? 'Hoàn thành Ôn luyện' : 'Nộp Bài Thi'}</span>
        </button>
      `}
    </div>
  `;
}

/**
 * Render Dashboard Quản lý Trắc nghiệm Buổi Sinh Hoạt cho Thành viên (Member View)
 * Hiển thị Tình trạng đề thi, Điểm số chính thức (đã chốt), Bảng xếp hạng và Nút mở Zen Focus Arena.
 * @param {Object} quiz Thông tin bộ đề thi
 * @param {Object|null} userResult Kết quả thi chính thức của thành viên (nếu có)
 * @param {Object} [options={}]
 * @returns {string} Chuỗi HTML
 */
export function renderMemberQuizView(quiz, userResult, options = {}) {
  const {
    sessionId = '',
    memberProfile = {},
    leaderboard = [],
    claimedGift = null
  } = options;

  if (!quiz) {
    return `
      <div class="bht-card p-8 sm:p-10 text-center bg-surface border border-dashed border-hairline space-y-3">
        <div class="w-14 h-14 rounded-2xl bg-accent-soft text-accent mx-auto flex items-center justify-center text-2xl shadow-sm">
          <i class="fa-solid fa-circle-question"></i>
        </div>
        <h3 class="bht-heading-serif text-lg font-bold text-ink">Chưa có đề trắc nghiệm cho buổi học này</h3>
        <p class="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
          Ban Học Thuật đang chuẩn bị bộ câu hỏi củng cố kiến thức cho chuyên đề này. Vui lòng quay lại sau!
        </p>
      </div>
    `.trim();
  }

  const qid = escapeHTML(quiz.id || '');
  const sid = escapeHTML(sessionId || quiz.session_id || '');
  const tieuDe = escapeHTML(quiz.title || 'Trắc nghiệm củng cố kiến thức');
  const moTa = escapeHTML(quiz.description || '');
  const thoiGianPhut = Number(quiz.duration_minutes) || 10;
  const questions = quiz.questions_json || [];
  const statusRaw = String(quiz.status || 'draft').toLowerCase();
  const isOpen = statusRaw === 'open';
  const isClosed = statusRaw === 'closed';
  const isDraft = statusRaw === 'draft';

  const streakDays = Number(memberProfile.streak_days) || 0;
  const wrongIds = memberProfile.wrong_q_ids || [];
  const bookmarkIds = memberProfile.bookmarked_q_ids || [];

  const practiceResult = options.practiceResult || null;
  const effectiveResult = userResult || practiceResult || null;
  const hasOfficialResult = Boolean(userResult && userResult.is_official !== false);
  const activeArenaRoom = options.activeArenaRoom || null;
  const isArenaRoomActive = Boolean(
    isOpen &&
    activeArenaRoom &&
    activeArenaRoom.id &&
    String(activeArenaRoom.status || '').toLowerCase() !== 'completed' &&
    String(activeArenaRoom.phase || '').toUpperCase() !== 'PODIUM'
  );
  const canShowReview = Boolean(effectiveResult || isClosed || (questions.length > 0 && questions[0].dapAnDung !== undefined));

  const myMssv = String(
    options.currentMssv || 
    (options.currentUser && options.currentUser.mssv) || 
    (userResult && userResult.mssv) || 
    (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function' ? localStorage.getItem('bht_mssv') : '') || 
    ''
  ).trim().toUpperCase();

  let myRank = -1;
  let myRowInLeaderboard = null;
  if (leaderboard && leaderboard.length > 0 && myMssv) {
    const idx = leaderboard.findIndex(r => String(r.mssv || '').trim().toUpperCase() === myMssv);
    if (idx !== -1) {
      myRank = idx + 1;
      myRowInLeaderboard = leaderboard[idx];
    }
  }

  const mySeconds = myRowInLeaderboard ? (myRowInLeaderboard.time_spent_seconds || 0) : (userResult ? (userResult.time_spent_seconds || 0) : 0);
  const myM = Math.floor(mySeconds / 60);
  const myS = mySeconds % 60;
  const myTimeStr = `${myM}m ${myS < 10 ? '0' : ''}${myS}s`;

  // 1. Render Bảng Xếp Hạng Mini (Leaderboard)
  let leaderboardHtml = '';
  if (leaderboard && leaderboard.length > 0) {
    const renderLeaderboardRow = (r, rankNumber, isCurrentUser) => {
      let rankBadge = '';
      if (rankNumber === 1) rankBadge = '<span class="text-amber-500 font-bold">🥇 #1</span>';
      else if (rankNumber === 2) rankBadge = '<span class="text-slate-400 font-bold">🥈 #2</span>';
      else if (rankNumber === 3) rankBadge = '<span class="text-amber-700 dark:text-amber-600 font-bold">🥉 #3</span>';
      else rankBadge = `<span class="${isCurrentUser ? 'text-accent font-bold' : 'text-ink-muted'} font-mono">#${rankNumber}</span>`;

      const m = Math.floor((r.time_spent_seconds || 0) / 60);
      const s = (r.time_spent_seconds || 0) % 60;
      const timeStr = `${m}m ${s < 10 ? '0' : ''}${s}s`;

      const rowClass = isCurrentUser
        ? 'border-b border-accent/40 bg-accent-soft/40 font-semibold border-l-4 border-accent transition-colors'
        : 'border-b border-hairline/60 hover:bg-subtle/40 transition-colors';

      return `
        <tr class="${rowClass}">
          <td class="py-2.5 px-3 text-center text-xs">${rankBadge}</td>
          <td class="py-2.5 px-3 text-xs font-semibold text-ink">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span>${escapeHTML(r.student_name || r.mssv)}</span>
              ${isCurrentUser ? '<span class="bht-badge bht-badge-ok text-[10px] py-0 px-1.5 font-bold shadow-xs">Bạn</span>' : ''}
            </div>
          </td>
          <td class="py-2.5 px-3 text-xs text-ink-muted font-mono hidden sm:table-cell">${escapeHTML(r.mssv)}</td>
          <td class="py-2.5 px-3 text-right font-mono font-bold text-accent text-sm">
            <span>${r.score}</span>
            ${r.appliedGift2010 ? '<span class="inline-flex items-center text-[10px] text-rose-500 font-bold ml-1" title="Đã dùng Voucher (+10đ)">🌸</span>' : ''}
            ${(r.answers_json && r.answers_json.arena_points) ? `<div class="text-[10px] text-ink-muted/80 font-normal font-mono">${r.answers_json.arena_points} pts</div>` : ''}
          </td>
          <td class="py-2.5 px-3 text-right text-[11px] text-ink-faint font-mono hidden sm:table-cell">${timeStr}</td>
        </tr>
      `;
    };

    const topRows = leaderboard.slice(0, 5).map((r, idx) => {
      const isCurrentUser = Boolean(myMssv && String(r.mssv || '').trim().toUpperCase() === myMssv);
      return renderLeaderboardRow(r, idx + 1, isCurrentUser);
    }).join('');

    let myOutOfTop5Row = '';
    if (myRank > 5 && myRowInLeaderboard) {
      myOutOfTop5Row = `
        <tr class="border-b border-hairline/40 text-center text-ink-faint text-xs">
          <td colspan="5" class="py-1 tracking-widest bg-subtle/20">• • •</td>
        </tr>
        ${renderLeaderboardRow(myRowInLeaderboard, myRank, true)}
      `;
    }

    leaderboardHtml = `
      <div class="bht-card p-4 sm:p-5 bg-surface border border-hairline space-y-3.5">
        <div class="flex items-center justify-between pb-2 border-b border-hairline">
          <div class="flex items-center gap-2">
            <i class="fa-solid fa-trophy text-amber-500"></i>
            <h4 class="font-bold text-xs sm:text-sm text-ink uppercase tracking-wider">Bảng Xếp Hạng Buổi Sinh Hoạt</h4>
          </div>
          <span class="text-xs text-ink-muted font-mono">${leaderboard.length} thí sinh đã nộp</span>
        </div>

        <!-- SPOTLIGHT VỊ TRÍ XẾP HẠNG CỦA CHÍNH TÀI KHOẢN -->
        ${myRank > 0 ? `
          <div class="p-3 sm:p-3.5 rounded-xl bg-accent-soft/70 border border-accent/30 flex items-center justify-between gap-3 shadow-xs">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-accent text-accent-fg flex items-center justify-center text-sm font-black font-mono shrink-0 shadow-xs">
                #${myRank}
              </div>
              <div class="min-w-0">
                <div class="text-xs font-bold text-ink flex items-center gap-1.5 flex-wrap">
                  <span>Vị trí của bạn:</span>
                  <span class="text-accent font-extrabold font-mono text-sm">Hạng #${myRank}</span>
                  <span class="text-ink-muted text-[11px] font-normal hidden sm:inline">/ ${leaderboard.length} thí sinh</span>
                </div>
                <div class="text-[11px] text-ink-muted flex items-center gap-2 mt-0.5">
                  <span>Điểm: <strong class="text-ink font-mono font-bold">${myRowInLeaderboard ? myRowInLeaderboard.score : (userResult ? userResult.score : 0)}đ</strong></span>
                  <span>•</span>
                  <span>Thời gian: <span class="font-mono">${myTimeStr}</span></span>
                </div>
              </div>
            </div>
            <div class="shrink-0">
              <span class="bht-badge bht-badge-ok text-[11px] font-bold px-2 py-0.5">
                <i class="fa-solid fa-user mr-1 text-[10px]"></i>Bạn
              </span>
            </div>
          </div>
        ` : (hasOfficialResult ? '' : `
          <div class="p-2.5 rounded-xl bg-subtle/60 border border-hairline text-center text-xs text-ink-muted flex items-center justify-center gap-2">
            <i class="fa-solid fa-circle-info text-ink-faint"></i>
            <span>Bạn chưa có kết quả xếp hạng. ${isOpen ? 'Hãy làm bài thi chính thức để ghi danh!' : 'Đề thi hiện đang đóng.'}</span>
          </div>
        `)}

        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="text-[11px] text-ink-muted uppercase border-b border-hairline">
                <th class="py-2 px-3 text-center">Hạng</th>
                <th class="py-2 px-3">Họ Tên</th>
                <th class="py-2 px-3 hidden sm:table-cell">MSSV</th>
                <th class="py-2 px-3 text-right">Điểm</th>
                <th class="py-2 px-3 text-right hidden sm:table-cell">Thời Gian</th>
              </tr>
            </thead>
            <tbody>
              ${topRows}
              ${myOutOfTop5Row}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  return `
    <div class="space-y-4 sm:space-y-5 max-w-3xl mx-auto">
      <!-- 1. HEADER CARD: TỔNG QUAN ĐỀ THI & KẾT QUẢ CÁ NHÂN -->
      <div class="bht-card p-4 sm:p-6 md:p-7 bg-surface border border-hairline space-y-4 sm:space-y-5 relative overflow-hidden">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
          <div class="space-y-1.5">
            <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              ${hasOfficialResult ? `
                <span class="bht-badge bht-badge-ok text-[11px] sm:text-xs">
                  <i class="fa-solid fa-circle-check mr-1"></i> <span class="hidden sm:inline">Đã hoàn thành bài thi chính thức</span><span class="sm:hidden">Đã hoàn thành bài thi</span>
                </span>
              ` : (
                isOpen ? `
                  <span class="bht-badge bht-badge-ok text-[11px] sm:text-xs">
                    <i class="fa-solid fa-bolt mr-1"></i> Đang mở thi
                  </span>
                ` : isClosed ? `
                  <span class="bht-badge bht-badge-ok text-[11px] sm:text-xs">
                    <i class="fa-solid fa-flag-checkered mr-1"></i> Đã kết thúc thi đấu
                  </span>
                ` : `
                  <span class="bht-badge bg-subtle text-ink-muted text-[11px] sm:text-xs">
                    <i class="fa-solid fa-lock mr-1"></i> Đang chuẩn bị đề
                  </span>
                `
              )}
              <span class="bht-badge bg-subtle text-ink font-mono text-[11px] sm:text-xs">${thoiGianPhut} Phút</span>
              <span class="bht-badge bg-subtle text-ink font-mono text-[11px] sm:text-xs">${questions.length} Câu</span>
            </div>
            <h3 class="bht-heading-serif text-lg sm:text-2xl font-bold text-ink leading-snug">${tieuDe}</h3>
            ${moTa ? `<p class="text-xs text-ink-muted leading-relaxed line-clamp-3 sm:line-clamp-none">${moTa}</p>` : ''}
          </div>

          <!-- Official Result Badge (if submitted) -->
          ${hasOfficialResult ? `
            <div class="flex items-center gap-3 shrink-0 sm:border-l sm:border-hairline sm:pl-6 text-center justify-center sm:justify-start pt-2 sm:pt-0 border-t sm:border-t-0 border-hairline">
              <div>
                <div class="text-3xl sm:text-4xl font-extrabold text-accent font-mono flex items-center justify-center gap-1.5">
                  <span>${userResult.score}</span>
                  ${userResult.appliedGift2010 ? `<span class="text-xs px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 font-sans font-bold" title="Điểm đã được cộng +10 theo Voucher 20/10">🌸 +10đ</span>` : ''}
                </div>
                <div class="text-[11px] text-ink-muted font-medium mt-0.5">Điểm chính thức (${userResult.correct_count}/${userResult.total_count} câu)</div>
                <div class="text-[10px] text-ink-faint font-mono mt-0.5">Đã chốt xếp hạng</div>

                <!-- Thứ hạng của chính account -->
                <div class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-soft text-accent border border-accent/25 text-xs font-bold font-mono">
                  <i class="fa-solid fa-ranking-star text-[11px]"></i>
                  <span>${myRank > 0 ? `Hạng #${myRank} / ${leaderboard.length}` : 'Đã ghi nhận kết quả'}</span>
                </div>

                ${(() => {
                  const targetMssv = String(
                    (userResult && userResult.mssv) || 
                    options.currentMssv || 
                    (options.currentUser && options.currentUser.mssv) || 
                    myMssv || 
                    ''
                  ).trim().toUpperCase();

                  const rawEffectiveGift = claimedGift
                    || (options.currentUser ? getClaimedGift(options.currentUser) : null)
                    || (targetMssv ? getClaimedGift({ mssv: targetMssv }) : null);
                  const effectiveGift = (rawEffectiveGift && !String(rawEffectiveGift.claim_code || '').startsWith('COINS_'))
                    ? rawEffectiveGift
                    : null;

                  const effectiveGiftId = effectiveGift ? (effectiveGift.gift_id || effectiveGift.id || '') : '';
                  const effectiveGiftName = effectiveGift ? (effectiveGift.gift_name || effectiveGift.title || effectiveGift.shortTitle || '') : '';
                  const isOct20Gift = Boolean(effectiveGift && String(effectiveGift.campaign_id || '').toUpperCase() === 'OCT20');
                  const isBonusVoucher = effectiveGiftId === 'BONUS_10PT'
                    || effectiveGiftId === 'BONUS_15PT'
                    || effectiveGiftId === 'BONUS_10PT_ANNI'
                    || effectiveGiftName.includes('Điểm');

                  const isGiftAlreadyUsed = Boolean(
                    userResult.appliedGift2010
                    || (effectiveGift && (String(effectiveGift.status || '').toLowerCase() === 'used' || Boolean(effectiveGift.used_at)))
                  );

                  if (!isGiftAlreadyUsed && isBonusVoucher) {
                    const claimCode = (effectiveGift && effectiveGift.claim_code) || '';
                    return `
                      <button
                        type="button"
                        data-action="apply-quiz-bonus-voucher"
                        data-session-id="${escapeHTML(sessionId)}"
                        data-gift-code="${escapeHTML(claimCode)}"
                        class="mt-2.5 bht-btn bht-btn-xs bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-bold shadow-xs active:scale-95 transition-all w-full justify-center py-1 px-2.5"
                        title="${isOct20Gift ? 'Áp dụng Voucher 20/10 để cộng trực tiếp +10 điểm vào bài thi này' : 'Áp dụng Thẻ Điểm Thưởng để cộng trực tiếp +10 điểm vào bài thi này'}"
                      >
                        <i class="fa-solid fa-wand-magic-sparkles mr-1 text-[10px]"></i>
                        <span>Dùng Voucher (+10đ)</span>
                      </button>
                    `;
                  }

                  if (isGiftAlreadyUsed) {
                    return `
                      <div class="mt-1.5">
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/20">
                          <i class="fa-solid fa-check text-[9px]"></i>
                          <span>${isOct20Gift ? 'Đã áp dụng Voucher 20/10' : 'Đã áp dụng Thẻ (+10đ)'}</span>
                        </span>
                      </div>
                    `;
                  }

                  return '';
                })()}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- 2. STREAK & PERSONAL POOLS -->
        <div class="pt-3 sm:pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs">
          <div class="flex items-center gap-2">
            <span class="bht-badge bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-bold text-xs shrink-0">
              🔥 ${streakDays} Ngày Streak
            </span>
            <span class="text-ink-muted text-[11px] sm:text-xs">Giữ streak mỗi ngày để nâng hạng</span>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            ${wrongIds.length > 0 ? `
              <div class="inline-flex items-center rounded-lg bg-rose-500/10 border border-rose-500/20 p-0.5">
                <button 
                  type="button" 
                  data-action="switch-quiz-pool" 
                  data-pool="wrong" 
                  class="bht-btn bht-btn-ghost bht-btn-xs text-rose-500 hover:text-rose-600 font-mono px-2 py-1"
                  title="Ôn tập các câu bạn đã từng trả lời sai"
                >
                  <i class="fa-solid fa-bullseye text-[10px] mr-1"></i>
                  <span>${wrongIds.length} Câu sai</span>
                </button>
                <button
                  type="button"
                  data-action="clear-wrong-history"
                  class="bht-btn bht-btn-ghost bht-btn-xs text-rose-400 hover:text-rose-600 px-1.5 py-1"
                  title="Làm sạch kho câu hỏi làm sai"
                >
                  <i class="fa-solid fa-trash-can text-[10px]"></i>
                </button>
              </div>
            ` : ''}
            ${bookmarkIds.length > 0 ? `
              <button 
                type="button" 
                data-action="switch-quiz-pool" 
                data-pool="bookmark" 
                class="bht-btn bht-btn-secondary bht-btn-xs text-amber-500 hover:text-amber-600 font-mono"
                title="Xem các câu đã đánh dấu sao"
              >
                <i class="fa-solid fa-star text-[10px]"></i>
                <span>${bookmarkIds.length} Đã lưu</span>
              </button>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- 3. ACTION HUB: CHỈ HIỂN THỊ ĐÚNG 1 TRONG 3 TRẠNG THÁI CHUẨN CỦA MEMBER -->
      <!-- Trạng thái 1: Khi Admin chưa mở đề -> Hiện thông báo đề thi đang đóng, chờ hiệu lệnh mở đề -->
      <!-- Trạng thái 2: Khi Admin mở đề -> Vào Đấu trường trực tiếp thi đấu tính điểm -->
      <!-- Trạng thái 3: Nếu đã thi xong -> Mở Phòng Ôn Luyện Tự Do vô hạn lần & Xem Lời Giải -->
      <div id="realtime-arena-container" class="w-full">
        ${isArenaRoomActive ? `
          <!-- TRẠNG THÁI 2 (ƯU TIÊN KHI PHÒNG ĐẤU TRƯỜNG ĐANG HOẠT ĐỘNG): VÀO ĐẤU TRƯỜNG THI ĐẤU TÍNH ĐIỂM -->
          ${renderRealtimeArenaLobbyCard({ sessionId: sid, quizId: qid })}
        ` : hasOfficialResult ? `
          <!-- TRẠNG THÁI 3: ĐÃ THI XONG -> MỞ PHÒNG ÔN LUYỆN TOÀN MÀN HÌNH & XEM LỜI GIẢI -->
          <div class="bht-card p-5 sm:p-7 bg-surface border-2 border-accent shadow-md transition-all flex flex-col justify-between text-left space-y-4">
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <div class="w-12 h-12 rounded-2xl bg-accent text-accent-fg flex items-center justify-center text-xl shadow-xs">
                  <i class="fa-solid fa-book-open-reader"></i>
                </div>
                <span class="bht-badge bht-badge-ok font-semibold text-xs px-2.5 py-1">
                  Đã Hoàn Thành Thi Đấu • Ôn Luyện Tự Do
                </span>
              </div>
              <div>
                <h4 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink">Phòng Ôn Luyện Toàn Màn Hình</h4>
                <p class="text-xs sm:text-sm text-ink-muted leading-relaxed mt-1.5">
                  Bạn đã hoàn thành phần thi Đấu trường và điểm số đã được chốt trên bảng xếp hạng (<strong>${userResult.score}/100đ</strong>). Bạn có thể tự do vào phòng ôn luyện làm lại vô hạn lần, xem đáp án giải thích chi tiết để củng cố kiến thức mà <strong>không ảnh hưởng đến điểm thi chính thức</strong>.
                </p>
              </div>
            </div>

            <div class="pt-3 space-y-2.5">
              <div class="flex flex-col sm:flex-row gap-2.5">
                <button 
                  type="button"
                  data-action="start-practice-quiz"
                  data-session-id="${sid}"
                  data-quiz-id="${qid}"
                  class="bht-btn bht-btn-primary bht-btn-md sm:bht-btn-lg font-bold w-full justify-center text-sm sm:text-base py-3 shadow-sm"
                >
                  <i class="fa-solid fa-expand text-sm mr-2"></i>
                  <span>Vào Phòng Ôn Luyện Toàn Màn Hình</span>
                </button>
                <button type="button" data-action="start-official-quiz" data-session-id="${sid}" data-quiz-id="${qid}" class="hidden" aria-hidden="true" style="display:none"></button>
                <button 
                  type="button" 
                  data-action="open-quiz-review-drawer" 
                  class="bht-btn bht-btn-secondary bht-btn-md sm:bht-btn-lg text-ink-muted hover:text-ink shrink-0 justify-center font-semibold px-4"
                  title="Xem lời giải chi tiết"
                >
                  <i class="fa-solid fa-clipboard-check text-xs mr-1.5 text-accent"></i>
                  <span>Xem Lời Giải</span>
                </button>
              </div>
             
            </div>
          </div>
        ` : isOpen ? `
          <!-- TRẠNG THÁI 2: ADMIN ĐANG MỞ ĐỀ -> VÀO ĐẤU TRƯỜNG THI ĐẤU TÍNH ĐIỂM -->
          ${renderRealtimeArenaLobbyCard({ sessionId: sid, quizId: qid })}
        ` : (isClosed || (leaderboard && leaderboard.length > 0)) ? `
          <!-- TRẠNG THÁI 4: ĐẤU TRƯỜNG ĐÃ KẾT THÚC -> MỞ PHÒNG ÔN LUYỆN TỰ DO CHO THÀNH VIÊN CHƯA THI -->
          <div class="bht-card p-5 sm:p-7 bg-surface border-2 border-accent/60 shadow-md transition-all flex flex-col justify-between text-left space-y-4">
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <div class="w-12 h-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center text-xl shadow-xs">
                  <i class="fa-solid fa-book-open-reader"></i>
                </div>
                <span class="bht-badge bht-badge-ok font-semibold text-xs px-2.5 py-1">
                  Đấu Trường Đã Kết Thúc • Ôn Luyện Tự Do
                </span>
              </div>
              <div>
                <h4 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink">Phòng Ôn Luyện Tự Do Toàn Màn Hình</h4>
                <p class="text-xs sm:text-sm text-ink-muted leading-relaxed mt-1.5">
                  Phần thi Đấu trường trực tiếp trên lớp đã kết thúc và bảng xếp hạng đã chốt. Bạn chưa tham gia đợt thi đấu này, nhưng bạn hoàn toàn có thể <strong>vào phòng ôn luyện tự do để làm toàn bộ câu hỏi</strong>, xem giải thích chi tiết từng câu và củng cố kiến thức mà không ảnh hưởng đến bảng xếp hạng lớp.
                </p>
              </div>
            </div>

            <div class="pt-3 space-y-2.5">
              <div class="flex flex-col sm:flex-row gap-2.5">
                <button 
                  type="button"
                  data-action="start-practice-quiz"
                  data-session-id="${sid}"
                  data-quiz-id="${qid}"
                  class="bht-btn bht-btn-primary bht-btn-md sm:bht-btn-lg font-bold w-full justify-center text-sm sm:text-base py-3 shadow-sm"
                >
                  <i class="fa-solid fa-expand text-sm mr-2"></i>
                  <span>Vào Phòng Ôn Luyện Tự Do</span>
                </button>
                ${canShowReview ? `
                  <button 
                    type="button" 
                    data-action="open-quiz-review-drawer" 
                    class="bht-btn bht-btn-secondary bht-btn-md sm:bht-btn-lg text-ink-muted hover:text-ink shrink-0 justify-center font-semibold px-4"
                    title="Xem lời giải chi tiết"
                  >
                    <i class="fa-solid fa-clipboard-check text-xs mr-1.5 text-accent"></i>
                    <span>Xem Lời Giải</span>
                  </button>
                ` : ''}
              </div>
              ${practiceResult ? `
                <div class="p-2.5 sm:p-3 rounded-xl bg-accent-soft/60 border border-hairline text-xs text-ink flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <i class="fa-solid fa-award text-accent text-sm"></i>
                    <span>Lần ôn luyện gần nhất: <strong>${practiceResult.score}/100đ</strong> (${practiceResult.correct_count}/${practiceResult.total_count} câu đúng)</span>
                  </div>
                  <span class="text-[11px] text-ink-muted font-mono">Tự luyện</span>
                </div>
              ` : ''}
              ${wrongIds.length > 0 ? `
                <button 
                  type="button" 
                  data-action="switch-quiz-pool" 
                  data-pool="wrong" 
                  class="bht-btn bht-btn-ghost bht-btn-xs text-rose-500 hover:text-rose-600 w-full justify-center font-mono"
                >
                  <i class="fa-solid fa-bullseye text-[10px] mr-1.5"></i>
                  <span>Ôn lại ${wrongIds.length} câu bạn đã từng làm sai</span>
                </button>
              ` : ''}
            </div>
          </div>
        ` : `
          <!-- TRẠNG THÁI 1: ADMIN CHƯA MỞ ĐỀ (BẢN NHÁP/DRAFT) -> HIỆN CHỜ ADMIN MỞ ĐỀ (KHÓA ÔN LUYỆN) -->
          <div class="bht-card p-5 sm:p-7 bg-surface border border-hairline transition-all flex flex-col justify-between text-left space-y-4 bg-subtle/20">
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <div class="w-12 h-12 rounded-2xl bg-subtle text-ink-muted flex items-center justify-center text-xl shadow-xs">
                  <i class="fa-solid fa-lock"></i>
                </div>
                <span class="bht-badge bg-subtle text-ink-muted font-semibold text-xs px-2.5 py-1">
                  Đang Khóa Đề • Chưa Mở Thi
                </span>
              </div>
              <div>
                <h4 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink">Đề Thi Trắc Nghiệm Đang Chuẩn Bị</h4>
                <p class="text-xs sm:text-sm text-ink-muted leading-relaxed mt-1.5">
                  Bộ đề trắc nghiệm củng cố kiến thức (${thoiGianPhut} phút • ${questions.length} câu) hiện đang được chuẩn bị (bản nháp). Bạn vui lòng chờ hiệu lệnh mở đề từ Admin trong buổi sinh hoạt để tham gia Đấu trường. Sau khi thi xong, phòng ôn luyện tự do sẽ được mở!
                </p>
              </div>
            </div>

            <div class="pt-3">
              <button 
                type="button"
                disabled
                class="bht-btn bht-btn-secondary opacity-60 cursor-not-allowed bht-btn-md sm:bht-btn-lg font-bold w-full justify-center text-sm sm:text-base py-3"
              >
                <i class="fa-solid fa-hourglass-half text-sm mr-2 text-ink-muted"></i>
                <span>Chờ Admin Mở Đề Thi...</span>
              </button>
            </div>
          </div>
        `}
      </div>

      <!-- 4. LEADERBOARD BUỔI HỌC -->
      ${leaderboardHtml}

      <!-- 5. DANH SÁCH CHI TIẾT LỜI GIẢI (NẾU ĐÃ THI, ĐÃ ÔN HOẶC ĐỀ ĐÃ ĐÓNG) -->
      ${canShowReview ? `
        <div id="member-quiz-review-section" class="space-y-3 pt-2">
          <div class="flex items-center justify-between px-1">
            <h4 class="font-semibold text-xs text-ink uppercase tracking-wider">Chi Tiết Từng Câu & Giải Thích Học Thuật</h4>
            <span class="text-xs text-ink-muted font-mono">${questions.length} câu</span>
          </div>

          ${questions.map((q, idx) => {
            const userAns = effectiveResult ? (effectiveResult.answers_json || {})[q.id] : undefined;
            const hasAns = userAns !== undefined;
            const isCorrect = hasAns && Number(userAns) === Number(q.dapAnDung);
            const isBookmarked = bookmarkIds.includes(q.id);

            return `
              <div class="bht-card p-3.5 sm:p-5 bg-surface border border-hairline space-y-2.5 sm:space-y-3">
                <div class="flex items-start justify-between gap-2.5 sm:gap-3">
                  <h4 class="font-semibold text-xs sm:text-sm text-ink flex items-start gap-1.5 sm:gap-2 grow">
                    <span class="text-accent font-mono font-bold shrink-0">#${idx + 1}</span>
                    <span class="leading-snug">${escapeHTML(q.cauHoi)}</span>
                  </h4>
                  <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <button 
                      type="button"
                      data-action="toggle-quiz-bookmark" 
                      data-question-id="${q.id}" 
                      class="text-xs ${isBookmarked ? 'text-amber-500' : 'text-ink-faint hover:text-amber-500'} p-1 active:scale-95"
                      title="${isBookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu sao'}"
                    >
                      <i class="fa-solid fa-star"></i>
                    </button>
                    ${hasAns ? `
                      <span class="${isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'} font-semibold text-[11px] sm:text-xs flex items-center gap-1 shrink-0">
                        <i class="fa-solid ${isCorrect ? 'fa-circle-check' : 'fa-circle-xmark'}"></i>
                        <span class="hidden xs:inline">${isCorrect ? '+ Đúng' : 'Chưa đúng'}</span>
                      </span>
                    ` : ''}
                  </div>
                </div>

                <div class="space-y-1.5 sm:space-y-2 pt-1">
                  ${(q.luaChon || []).map((optText, optIdx) => {
                    const isUserChoice = hasAns && Number(userAns) === optIdx;
                    const isRightAnswer = q.dapAnDung !== undefined && Number(q.dapAnDung) === optIdx;

                    let optClass = 'border-hairline bg-surface text-ink-muted';
                    let badgeIcon = '';

                    if (isRightAnswer) {
                      optClass = 'border-teal-500/60 bg-teal-500/10 text-ink font-medium';
                      badgeIcon = '<span class="text-[11px] sm:text-xs text-accent font-semibold flex items-center gap-1 shrink-0"><i class="fa-solid fa-check"></i> Đáp án đúng</span>';
                    } else if (isUserChoice && !isCorrect) {
                      optClass = 'border-rose-500/60 bg-rose-500/10 text-ink font-medium';
                      badgeIcon = '<span class="text-[11px] sm:text-xs text-rose-500 font-semibold flex items-center gap-1 shrink-0"><i class="fa-solid fa-xmark"></i> Bạn chọn</span>';
                    }

                    return `
                      <div class="p-2.5 sm:p-3 rounded-xl border text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 ${optClass}">
                        <div class="flex items-start gap-2">
                          <span class="w-5 h-5 rounded-md bg-subtle text-ink font-mono font-bold flex items-center justify-center shrink-0 text-xs">
                            ${String.fromCharCode(65 + optIdx)}
                          </span>
                          <span class="leading-relaxed">${escapeHTML(optText)}</span>
                        </div>
                        ${badgeIcon}
                      </div>
                    `;
                  }).join('')}
                </div>

                ${q.giaiThich ? `
                  <div class="p-3 rounded-xl bg-accent-soft/60 border border-hairline text-xs text-ink space-y-1">
                    <div class="font-semibold text-accent flex items-center gap-1.5">
                      <i class="fa-solid fa-lightbulb"></i>
                      <span>Giải thích học thuật:</span>
                    </div>
                    <p class="text-ink-muted leading-relaxed pl-4 text-[11px] sm:text-xs">${escapeHTML(q.giaiThich)}</p>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
    </div>
  `.trim();
}

/**
 * Render bảng điều khiển Trắc nghiệm & Phân tích cho Quản Trị Viên (Admin Panel)
 * Tối ưu responsive: Bảng bài nộp co gọn các cột phụ trên mobile, card phân tích tỷ lệ đúng linh hoạt.
 * @param {Object|null} quiz Thông tin bộ đề
 * @param {Array} results Danh sách kết quả nộp bài của sinh viên
 * @param {Object|null} stats Thống kê câu hỏi & tỷ lệ đúng
 * @param {string} sessionId Mã buổi học
 * @returns {string} Chuỗi HTML
 */
export function renderAdminQuizPanel(quiz, results = [], stats = null, sessionId = '') {
  const sid = escapeHTML(sessionId || (quiz && quiz.session_id) || '');

  // 1. Nếu chưa có đề trắc nghiệm cho buổi này
  if (!quiz) {
    return `
      <div class="bht-card p-6 sm:p-8 text-center bg-surface border border-dashed border-hairline space-y-3">
        <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-accent-soft text-accent mx-auto flex items-center justify-center text-xl sm:text-2xl shadow-sm">
          <i class="fa-solid fa-circle-question"></i>
        </div>
        <h3 class="bht-heading-serif text-base sm:text-lg font-bold text-ink">Chưa khởi tạo đề trắc nghiệm cho buổi học này</h3>
        <p class="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
          Tạo ngân hàng câu hỏi trắc nghiệm kiểm tra nhanh 10 phút cuối buổi hoặc đề ôn tập củng cố kiến thức cho thành viên.
        </p>
        <div class="pt-2">
          <button 
            data-action="open-create-quiz-modal"
            data-session-id="${sid}"
            class="bht-btn bht-btn-primary bht-btn-sm"
          >
            <i class="fa-solid fa-plus text-xs mr-1"></i>
            <span>Soạn đề trắc nghiệm mới</span>
          </button>
        </div>
      </div>
    `.trim();
  }

  const qid = escapeHTML(quiz.id || '');
  const tieuDe = escapeHTML(quiz.title || 'Đề trắc nghiệm');
  const moTa = escapeHTML(quiz.description || '');
  const thoiGianPhut = Number(quiz.duration_minutes) || 10;
  const questions = quiz.questions_json || [];
  const statusRaw = String(quiz.status || 'draft').toLowerCase();
  const isOpen = statusRaw === 'open';
  const isClosed = statusRaw === 'closed';
  const isDraft = statusRaw === 'draft';

  const totalSubs = results.length;
  const avgScore = stats ? stats.avgScore : (totalSubs ? Math.round(results.reduce((s, r) => s + Number(r.score || 0), 0) / totalSubs) : 0);
  const passSubs = results.filter(r => Number(r.score) >= 60).length;
  const passRate = totalSubs ? Math.round((passSubs / totalSubs) * 100) : 0;

  // Bảng phân tích tỷ lệ làm đúng từng câu
  const questionStatsList = (stats && stats.questionStats) ? stats.questionStats : questions.map((q, i) => {
    const correctCount = results.filter(r => r.answers_json && Number(r.answers_json[q.id]) === Number(q.dapAnDung)).length;
    return {
      id: q.id,
      questionNumber: i + 1,
      cauHoi: q.cauHoi,
      correctCount,
      totalCount: totalSubs,
      accuracyRate: totalSubs ? Math.round((correctCount / totalSubs) * 100) : 0
    };
  });

  const questionAnalyticsHtml = questionStatsList.map((qs, idx) => {
    const qNum = qs.questionNumber || (idx + 1);
    const rate = qs.accuracyRate;
    let rateColor = 'bg-accent text-white';
    if (rate < 50) rateColor = 'bg-rose-500 text-white';
    else if (rate < 75) rateColor = 'bg-amber-500 text-white';

    return `
      <div class="p-2.5 sm:p-3 rounded-lg border border-hairline bg-surface space-y-1.5 sm:space-y-2">
        <div class="flex items-start justify-between gap-2.5 text-xs">
          <div class="font-medium text-ink flex items-start gap-1.5 grow">
            <span class="text-accent font-mono font-bold shrink-0">#${qNum}</span>
            <span class="line-clamp-2 sm:line-clamp-none">${escapeHTML(qs.cauHoi)}</span>
          </div>
          <span class="bht-badge ${rate >= 70 ? 'bht-badge-ok' : 'bht-badge-warn'} text-[10px] shrink-0 font-mono">
            ${qs.correctCount}/${qs.totalCount} đúng (${rate}%)
          </span>
        </div>
        <div class="w-full bg-subtle h-1.5 rounded-full overflow-hidden">
          <div class="${rateColor} h-full rounded-full transition-all duration-300" style="width: ${rate}%;"></div>
        </div>
      </div>
    `;
  }).join('');

  // Bảng kết quả nộp bài của sinh viên (Sắp xếp theo Điểm giảm dần, sau đó Thời gian làm bài tăng dần)
  const sortedResults = [...results].sort((a, b) => {
    const scoreDiff = (Number(b.score) || 0) - (Number(a.score) || 0);
    if (scoreDiff !== 0) return scoreDiff;
    return (Number(a.time_spent_seconds) || 0) - (Number(b.time_spent_seconds) || 0);
  });

  const resultsTableRows = sortedResults.map((r, idx) => {
    const mssv = escapeHTML(r.mssv || '');
    const hoTen = escapeHTML(r.student_name || '');
    const diem = Number(r.score) || 0;
    const soDung = Number(r.correct_count) || 0;
    const tongCau = Number(r.total_count) || questions.length || 1;
    const thoiGianNop = r.submitted_at ? escapeHTML(formatSessionDateVN(r.submitted_at)) : '---';

    return `
      <tr class="hover:bg-subtle/40 border-b border-hairline transition-colors">
        <td class="p-2.5 sm:p-3 text-center text-xs font-mono font-bold text-ink-muted">#${idx + 1}</td>
        <td class="p-2.5 sm:p-3 font-mono text-xs font-semibold text-accent">${mssv}</td>
        <td class="p-2.5 sm:p-3 text-xs font-medium text-ink truncate max-w-[120px] sm:max-w-none">${hoTen}</td>
        <td class="p-2.5 sm:p-3 text-center">
          <div class="inline-flex items-center gap-1">
            <span class="bht-badge ${diem >= 80 ? 'bht-badge-ok' : diem >= 60 ? 'bg-accent-soft text-accent' : 'bht-badge-err'} text-[11px] sm:text-xs font-mono font-bold">
              ${diem}/100
            </span>
            ${r.appliedGift2010 ? `<span class="inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30" title="Đã cộng +10đ theo Voucher 20/10">🌸 +10đ</span>` : ''}
          </div>
        </td>
        <td class="p-2.5 sm:p-3 text-center text-xs font-mono text-ink-muted hidden md:table-cell">${soDung}/${tongCau}</td>
        <td class="p-2.5 sm:p-3 text-right text-xs font-mono text-ink-muted hidden lg:table-cell">${thoiGianNop}</td>
        <td class="p-2.5 sm:p-3 text-center">
          <button 
            type="button"
            data-action="reset-member-quiz-submission"
            data-session-id="${sid}"
            data-quiz-id="${qid}"
            data-mssv="${mssv}"
            class="bht-btn bht-btn-ghost bht-btn-xs text-amber-500 hover:text-amber-600 hover:bg-amber-500/10 font-mono"
            title="Cho sinh viên ${mssv} thi lại"
          >
            <i class="fa-solid fa-rotate-left mr-1 text-[10px]"></i>
            <span class="hidden xs:inline">Thi lại</span>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div class="space-y-4">
      <!-- HEADER CONTROLS -->
      <div class="bht-card p-4 sm:p-5 bg-surface border border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="bht-badge ${isOpen ? 'bht-badge-ok' : 'bg-subtle text-ink-faint'} text-[11px]">
              ${isOpen ? 'Đang mở cho làm bài' : 'Đang đóng'}
            </span>
            <span class="bht-badge bg-subtle text-ink font-mono text-[11px]">${questions.length} câu • ${thoiGianPhut} phút</span>
          </div>
          <h3 class="bht-heading-serif text-base sm:text-lg font-bold text-ink">${tieuDe}</h3>
          ${moTa ? `<p class="text-xs text-ink-muted line-clamp-2">${moTa}</p>` : ''}
        </div>

        <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-hairline">
          <button 
            type="button"
            data-action="open-admin-arena-host"
            data-session-id="${sid}"
            data-quiz-id="${qid}"
            class="bht-btn bht-btn-primary bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold bht-btn-xs sm:bht-btn-sm shadow-md"
            title="Chiếu màn hình Đấu trường trực tiếp kiểu Kahoot lên máy chiếu phòng học"
          >
            <i class="fa-solid fa-tower-broadcast mr-1 text-xs animate-pulse"></i>
            <span>Đấu Trường Máy Chiếu</span>
          </button>

          ${isOpen ? `
            <button 
              data-action="toggle-admin-quiz-status"
              data-session-id="${sid}"
              data-quiz-id="${qid}"
              data-status="closed"
              class="bht-btn bht-btn-secondary text-amber-600 dark:text-amber-400 bht-btn-xs sm:bht-btn-sm"
              title="Kết thúc bài thi sớm hơn thời gian đếm ngược và chốt bảng điểm"
            >
              <i class="fa-solid fa-flag-checkered mr-1 text-xs"></i>
              <span>Khóa điểm</span>
            </button>
          ` : `
            <button 
              data-action="toggle-admin-quiz-status"
              data-session-id="${sid}"
              data-quiz-id="${qid}"
              data-status="open"
              class="bht-btn bht-btn-primary bht-btn-xs sm:bht-btn-sm"
            >
              <i class="fa-solid fa-lock-open mr-1 text-xs"></i>
              <span>Mở đề</span>
            </button>
          `}

          ${totalSubs > 0 ? `
            <button 
              data-action="reset-all-quiz-submissions"
              data-session-id="${sid}"
              data-quiz-id="${qid}"
              class="bht-btn bht-btn-ghost text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 bht-btn-xs sm:bht-btn-sm font-medium"
              title="Reset toàn bộ kết quả để cho cả lớp thi lại từ đầu"
            >
              <i class="fa-solid fa-rotate mr-1 text-xs"></i>
              <span>Thi lại cả lớp</span>
            </button>
          ` : ''}

          <button 
            data-action="open-edit-quiz-modal"
            data-session-id="${sid}"
            data-quiz-id="${qid}"
            class="bht-btn bht-btn-secondary bht-btn-xs sm:bht-btn-sm"
          >
            <i class="fa-solid fa-pen-to-square mr-1 text-xs"></i>
            <span>Sửa đề</span>
          </button>
          <button 
            data-action="delete-admin-quiz"
            data-session-id="${sid}"
            data-quiz-id="${qid}"
            class="bht-btn bht-btn-danger bht-btn-xs sm:bht-btn-sm"
            title="Xóa đề trắc nghiệm này"
          >
            <i class="fa-solid fa-trash text-xs"></i>
          </button>
        </div>
      </div>

      <!-- ANALYTICS KPI CARDS -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div class="bht-card p-3.5 sm:p-4 bg-surface border border-hairline text-center">
          <div class="text-xs text-ink-muted mb-0.5">Số lượng đã làm bài</div>
          <div class="text-xl sm:text-2xl font-bold font-mono text-ink">${totalSubs} <span class="text-xs font-normal text-ink-muted">bài nộp</span></div>
        </div>
        <div class="bht-card p-3.5 sm:p-4 bg-surface border border-hairline text-center">
          <div class="text-xs text-ink-muted mb-0.5">Điểm trung bình lớp</div>
          <div class="text-xl sm:text-2xl font-bold font-mono text-accent">${avgScore}<span class="text-xs font-normal text-ink-muted">/100</span></div>
        </div>
        <div class="bht-card p-3.5 sm:p-4 bg-surface border border-hairline text-center">
          <div class="text-xs text-ink-muted mb-0.5">Tỷ lệ đạt (≥60đ)</div>
          <div class="text-xl sm:text-2xl font-bold font-mono ${passRate >= 70 ? 'text-accent' : 'text-amber-500'}">${passRate}%</div>
        </div>
      </div>

      <!-- TWO COLUMNS: QUESTION BREAKDOWN & LEADERBOARD -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
        <!-- Question Breakdown -->
        <div class="bht-card p-3.5 sm:p-5 bg-surface border border-hairline space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-hairline">
            <h4 class="font-semibold text-xs sm:text-sm text-ink flex items-center gap-1.5 sm:gap-2">
              <i class="fa-solid fa-chart-simple text-accent"></i>
              <span>Phân tích mức độ hiểu bài theo câu</span>
            </h4>
            <span class="text-[11px] text-ink-muted font-mono">
              ${questionStatsList.length < questions.length
                ? `${questionStatsList.length}/${questions.length} câu (Đấu trường)`
                : `${questionStatsList.length} câu`}
            </span>
          </div>
          <div class="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            ${questionAnalyticsHtml || '<p class="text-xs text-ink-muted text-center py-4">Chưa có dữ liệu bài nộp</p>'}
          </div>
        </div>

        <!-- Leaderboard Table -->
        <div class="bht-card p-3.5 sm:p-5 bg-surface border border-hairline space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-hairline">
            <h4 class="font-semibold text-xs sm:text-sm text-ink flex items-center gap-1.5 sm:gap-2">
              <i class="fa-solid fa-ranking-star text-accent"></i>
              <span>Bảng điểm bài nộp (${totalSubs})</span>
            </h4>
          </div>
          <div class="overflow-x-auto max-h-[360px] overflow-y-auto -mx-1 sm:mx-0">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-hairline text-[11px] uppercase tracking-wider text-ink-muted bg-subtle/50">
                  <th class="p-2 sm:p-2.5 text-center">Hạng</th>
                  <th class="p-2 sm:p-2.5">MSSV</th>
                  <th class="p-2 sm:p-2.5">Họ tên</th>
                  <th class="p-2 sm:p-2.5 text-center">Điểm</th>
                  <th class="p-2 sm:p-2.5 text-center hidden md:table-cell">Đúng</th>
                  <th class="p-2 sm:p-2.5 text-right hidden lg:table-cell">Thời gian</th>
                  <th class="p-2 sm:p-2.5 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                ${resultsTableRows || '<tr><td colspan="7" class="p-6 text-center text-xs text-ink-muted">Chưa có sinh viên nào nộp bài</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `.trim();
}
