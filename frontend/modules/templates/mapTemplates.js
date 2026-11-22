// ====================================================================
// SUB-TEMPLATE BẢN ĐỒ LỘ TRÌNH HỌC TẬP 2D (2D ROADMAP MAP TEMPLATES)
// Ban Học Thuật - CLB Tin Học VNUF2
// Lấy cảm hứng từ Codédex & duaedu.net
// ====================================================================

import { escapeHTML } from '../../utils/dom.js';
import { formatSessionDateVN, uiTopicTagBadge } from '../templates.js';

/**
 * Render Bản đồ chuyên đề học thuật 2D (Interactive SVG Roadmap Canvas)
 * 
 * @param {Object} options
 * @param {Array} options.sessions Danh sách các buổi học/chuyên đề
 * @param {Object} options.user Người dùng hiện tại
 * @param {Array} options.tasks Danh sách bài tập
 * @param {Array} options.submissions Danh sách bài nộp
 * @returns {string} Chuỗi HTML của Bản đồ 2D
 */
export function renderRoadmapMapHtml(optionsOrSessions = {}, userOrMssv = null) {
  let sessions = [];
  let user = null;
  let tasks = [];
  let submissions = [];

  if (Array.isArray(optionsOrSessions)) {
    sessions = optionsOrSessions;
    user = typeof userOrMssv === 'string' ? { mssv: userOrMssv } : userOrMssv;
  } else if (optionsOrSessions && typeof optionsOrSessions === 'object') {
    sessions = optionsOrSessions.sessions || [];
    user = optionsOrSessions.user || null;
    tasks = optionsOrSessions.tasks || [];
    submissions = optionsOrSessions.submissions || [];
  }

  if (!sessions || sessions.length === 0) {
    return `
      <div class="bht-card p-8 text-center text-ink-muted">
        <i class="fa-solid fa-map-location-dot text-4xl mb-3 text-ink-faint"></i>
        <p class="text-sm">Chưa có dữ liệu chuyên đề để tạo Bản đồ học tập.</p>
      </div>
    `;
  }

  const cleanMssv = (user && (user.mssv || user.MSSV)) ? String(user.mssv || user.MSSV).trim().toUpperCase() : '';

  // Sắp xếp các buổi học theo thứ tự thời gian tăng dần để vẽ lộ trình từ đầu đến cuối
  const sortedSessions = [...sessions].sort((a, b) => {
    const dateA = a.session_date || a.NgayDienRa || '';
    const dateB = b.session_date || b.NgayDienRa || '';
    return String(dateA).localeCompare(String(dateB));
  });

  // Tính toán tọa độ (x, y) theo mô hình lượn sóng (Winding Path)
  // Mỗi hàng 3 hoặc 4 node, lượn zigzag trái -> phải -> trái
  const nodeWidth = 200;
  const nodeHeight = 160;
  const startX = 120;
  const startY = 100;
  const colSpacing = 220;
  const rowSpacing = 160;
  const colsPerRow = 4;

  const nodes = sortedSessions.map((s, index) => {
    const row = Math.floor(index / colsPerRow);
    const colInRow = index % colsPerRow;
    // Hàng chẵn: trái sang phải, hàng lẻ: phải sang trái (Zigzag)
    const isReverse = row % 2 === 1;
    const col = isReverse ? (colsPerRow - 1 - colInRow) : colInRow;

    const x = startX + col * colSpacing;
    const y = startY + row * rowSpacing;

    // Kiểm tra trạng thái tham gia
    let attendees = [];
    try {
      attendees = typeof s.DS_CoMat === 'string' ? JSON.parse(s.DS_CoMat || '[]') : (s.attendees_json || s.DS_CoMat || []);
    } catch (e) {
      attendees = [];
    }
    const isAttended = attendees.includes(cleanMssv);
    const isOpen = String(s.TrangThai || s.status || '').toLowerCase() === 'open';
    const isMilestone = (s.TagChuyenDe === 'OLYMPIC') || (s.category_tag === 'OLYMPIC') || (index === sortedSessions.length - 1);

    // Xác định icon và style của Node
    let nodeState = 'locked'; // 'completed' | 'active' | 'open' | 'locked'
    if (isAttended) {
      nodeState = 'completed';
    } else if (isOpen) {
      nodeState = 'active';
    } else if (index === 0 || isAttended) {
      nodeState = 'open';
    }

    return {
      session: s,
      index: index + 1,
      x,
      y,
      row,
      col,
      isAttended,
      isOpen,
      isMilestone,
      nodeState
    };
  });

  const totalRows = Math.ceil(nodes.length / colsPerRow);
  const canvasWidth = Math.max(960, startX * 2 + (colsPerRow - 1) * colSpacing + 60);
  const canvasHeight = Math.max(460, startY * 2 + (totalRows - 1) * rowSpacing + 80);

  // Xây dựng đường dẫn SVG Path uốn lượn mềm mại (Cubic Bezier Curves)
  let pathD = '';
  if (nodes.length > 0) {
    pathD = `M ${nodes[0].x} ${nodes[0].y}`;
    for (let i = 1; i < nodes.length; i++) {
      const prev = nodes[i - 1];
      const curr = nodes[i];

      if (prev.row === curr.row) {
        // Cùng hàng: đường thẳng ngang
        pathD += ` L ${curr.x} ${curr.y}`;
      } else {
        // Chuyển hàng: đường cong chữ S mượt mà
        const midY = (prev.y + curr.y) / 2;
        pathD += ` C ${prev.x} ${midY}, ${curr.x} ${midY}, ${curr.x} ${curr.y}`;
      }
    }
  }

  // Render các phần tử HTML node nằm đè lên SVG canvas
  const nodeElementsHtml = nodes.map(n => {
    const s = n.session;
    const title = escapeHTML(s.TenBuoiHop || s.title || `Chuyên đề ${n.index}`);
    const dateStr = formatSessionDateVN(s.NgayDienRa || s.session_date);
    const tagHtml = uiTopicTagBadge(s.TagChuyenDe || s.category_tag);

    let stateClass = '';
    let iconClass = 'fa-solid fa-lock text-ink-muted';
    let ringClass = 'border-hairline bg-surface';
    let badgeText = 'Chưa mở';
    let badgeClass = 'bg-subtle text-ink-muted';

    if (n.nodeState === 'completed') {
      stateClass = 'bht-node-completed';
      iconClass = 'fa-solid fa-check text-white';
      ringClass = 'border-accent bg-accent text-white shadow-md';
      badgeText = 'Đã hoàn thành';
      badgeClass = 'bg-accent-soft text-accent border border-accent/20 font-semibold';
    } else if (n.nodeState === 'active') {
      stateClass = 'bht-node-active';
      iconClass = 'fa-solid fa-bolt text-accent animate-bounce';
      ringClass = 'border-2 border-accent bg-surface ring-4 ring-accent/20 shadow-lg';
      badgeText = 'Đang diễn ra';
      badgeClass = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30';
    } else if (n.isMilestone) {
      stateClass = 'bht-node-milestone';
      iconClass = 'fa-solid fa-trophy text-amber-500';
      ringClass = 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/30';
      badgeText = 'Cột mốc';
      badgeClass = 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold';
    } else {
      stateClass = 'bht-node-locked';
      iconClass = 'fa-solid fa-book-open text-ink-faint';
      ringClass = 'border-hairline bg-surface/90 text-ink-muted';
      badgeText = dateStr || 'Sắp tới';
      badgeClass = 'bg-subtle text-ink-faint';
    }

    return `
      <div 
        class="bht-roadmap-node ${stateClass} absolute flex flex-col items-center group cursor-pointer transition-transform duration-200 hover:scale-105"
        style="left: ${n.x}px; top: ${n.y}px; transform: translate(-50%, -50%); width: 170px;"
        data-action="view-member-session-detail"
        data-id="${escapeHTML(s.SessionID || s.session_id)}"
        title="Nhấp để xem chi tiết ${title}"
      >
        <!-- Vòng tròn đại diện Node -->
        <div class="relative w-12 h-12 rounded-2xl ${ringClass} flex items-center justify-center transition-all duration-300 group-hover:shadow-xl">
          <i class="${iconClass} text-base"></i>
          
          <!-- Số thứ tự bài học nhỏ ở góc -->
          <span class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-surface border border-hairline font-mono text-[10px] font-bold text-ink flex items-center justify-center shadow-xs">
            ${n.index}
          </span>

          ${n.nodeState === 'active' ? '<span class="absolute -inset-1 rounded-2xl bg-accent/20 animate-ping pointer-events-none"></span>' : ''}
        </div>

        <!-- Thẻ thông tin rút gọn bên dưới Node -->
        <div class="mt-2.5 text-center px-2 py-1.5 rounded-xl bg-surface/95 border border-hairline shadow-xs w-full backdrop-blur-xs transition-colors group-hover:border-accent">
          <p class="text-xs font-semibold text-ink truncate leading-snug" title="${title}">
            ${title}
          </p>
          <div class="flex items-center justify-center gap-1 mt-1">
            <span class="text-[10px] px-1.5 py-0.5 rounded-full ${badgeClass} truncate max-w-[140px]">
              ${badgeText}
            </span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="bht-roadmap-wrapper relative rounded-2xl border border-hairline bg-surface overflow-hidden shadow-xs">
      <!-- Toolbar tiêu đề của Bản đồ -->
      <div class="p-3 sm:p-4 border-b border-hairline bg-subtle/40 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-accent animate-pulse"></span>
          <span class="font-bold text-ink uppercase tracking-wider text-[11px]">Bản đồ Hải trình Chuyên đề</span>
          <span class="text-ink-muted hidden sm:inline">• Kéo chuột để khám phá toàn cảnh</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="inline-flex items-center gap-1 text-[11px] text-ink-muted">
            <span class="w-3 h-3 rounded-full bg-accent inline-block"></span> Đã đạt
          </span>
          <span class="inline-flex items-center gap-1 text-[11px] text-ink-muted">
            <span class="w-3 h-3 rounded-full border-2 border-accent inline-block"></span> Đang mở
          </span>
          <span class="inline-flex items-center gap-1 text-[11px] text-ink-muted">
            <span class="w-3 h-3 rounded-full border border-hairline bg-surface inline-block"></span> Chưa học
          </span>
        </div>
      </div>

      <!-- Khung cuộn kéo Drag-Scroll Canvas -->
      <div 
        id="roadmap-drag-container" 
        class="bht-roadmap-viewport overflow-auto p-6 scrollbar-thin select-none relative"
        style="max-height: 540px; cursor: grab;"
      >
        <div 
          class="bht-roadmap-canvas relative" 
          style="width: ${canvasWidth}px; height: ${canvasHeight}px;"
        >
          <!-- SVG Path kết nối các mốc -->
          <svg 
            class="bht-roadmap-svg absolute inset-0 pointer-events-none" 
            width="${canvasWidth}" 
            height="${canvasHeight}"
            viewBox="0 0 ${canvasWidth} ${canvasHeight}"
          >
            <!-- Đường nền mờ -->
            <path 
              d="${pathD}" 
              fill="none" 
              stroke="currentColor" 
              stroke-width="5" 
              stroke-linecap="round" 
              stroke-linejoin="round"
              class="text-border-hairline"
            />
            <!-- Đường nét đứt màu Accent thương hiệu -->
            <path 
              d="${pathD}" 
              fill="none" 
              stroke="var(--accent-base)" 
              stroke-width="3" 
              stroke-dasharray="8,6" 
              stroke-linecap="round" 
              stroke-linejoin="round"
              class="opacity-70 animate-dash"
            />
          </svg>

          <!-- Danh sách các node mốc học tập -->
          ${nodeElementsHtml}
        </div>
      </div>
    </div>
  `;
}

/**
 * Render Widget Nhiệm Vụ Tuần & Xu CLB (Gamification Weekly Quests Bar)
 * 
 * @param {Object} options
 * @param {number} options.coins Số dư Xu hiện tại
 * @param {number} options.streakDays Số ngày streak
 * @param {Array} options.quests Danh sách nhiệm vụ
 * @param {boolean} options.canClaimAll Có nhiệm vụ nào để nhận thưởng không
 * @param {number} options.claimableAmount Số xu có thể nhận
 * @returns {string} Chuỗi HTML
 */
export function renderWeeklyQuestHubHtml({ coins = 0, streakDays = 0, quests = [], canClaimAll = false, claimableAmount = 0 }) {
  const questItemsHtml = (quests && quests.length > 0) ? quests.map(q => {
    const isDone = q.completed === true;
    const isClaimed = q.claimed === true;
    const iconClass = isDone ? (isClaimed ? 'fa-solid fa-circle-check text-accent' : 'fa-solid fa-gift text-amber-500 animate-bounce') : 'fa-regular fa-circle text-ink-faint';

    return `
      <div class="flex items-center justify-between p-2.5 rounded-xl border border-hairline bg-surface/80 text-xs">
        <div class="flex items-center gap-2.5 min-w-0">
          <i class="${iconClass} text-sm shrink-0"></i>
          <div class="min-w-0">
            <p class="font-semibold text-ink truncate">${escapeHTML(q.title)}</p>
            <p class="text-[11px] text-ink-muted truncate">${escapeHTML(q.desc)}</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0 ml-2">
          <span class="font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
            +${q.rewardCoins} Xu
          </span>
          <span class="text-[11px] font-medium ${isClaimed ? 'text-accent' : (isDone ? 'text-emerald-500 font-bold' : 'text-ink-faint')}">
            ${isClaimed ? 'Đã nhận' : (isDone ? 'Hoàn thành' : `${q.progress}/${q.target}`)}
          </span>
        </div>
      </div>
    `;
  }).join('') : `
    <div class="p-3 text-center text-xs text-ink-muted">Chưa có nhiệm vụ tuần mới.</div>
  `;

  return `
    <div class="bht-card p-4 sm:p-5 rounded-2xl border border-hairline bg-surface shadow-xs space-y-3.5 mb-4">
      <!-- Header Nhiệm Vụ Tuần & Xu CLB -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-hairline">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center text-lg shadow-xs">
            <i class="fa-solid fa-coins"></i>
          </div>
          <div>
            <h4 class="font-bold text-sm sm:text-base text-ink flex items-center gap-2">
              <span>Nhiệm vụ Tuần &amp; Tủ Đặc Quyền</span>
              <span class="font-mono text-xs px-2 py-0.5 rounded-full bg-accent-soft text-accent border border-accent/20">
                Chuỗi ${streakDays} ngày 🔥
              </span>
            </h4>
            <p class="text-xs text-ink-muted">Hoàn thành thử thách để tích lũy Xu và đổi thẻ gia hạn deadline hoặc điểm thưởng</p>
          </div>
        </div>

        <!-- Khối Số dư Xu & Nút Hành động -->
        <div class="flex items-center gap-2 self-start sm:self-auto">
          <div class="px-3 py-1.5 rounded-xl bg-subtle border border-hairline flex items-center gap-1.5">
            <i class="fa-solid fa-coins text-amber-500 text-sm"></i>
            <span class="font-mono font-bold text-ink text-sm sm:text-base" id="member-coins-badge">${coins}</span>
            <span class="text-xs text-ink-muted">Xu</span>
          </div>

          <button 
            data-action="open-privilege-shop" 
            class="bht-btn bht-btn-secondary bht-btn-sm text-xs font-semibold shadow-xs"
            title="Đổi thẻ đặc quyền học thuật"
          >
            <i class="fa-solid fa-store mr-1 text-accent"></i>
            <span>Tủ Đặc Quyền</span>
          </button>
        </div>
      </div>

      <!-- Danh sách nhiệm vụ dạng lưới -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
        ${questItemsHtml}
      </div>

      <!-- Thanh nút Gom Nhận Thưởng (Batch Claim) -->
      ${canClaimAll ? `
        <div class="pt-2 flex justify-end">
          <button 
            data-action="claim-weekly-quests" 
            class="bht-btn bht-btn-primary bht-btn-sm text-xs font-bold shadow-md animate-pulse"
          >
            <i class="fa-solid fa-wand-magic-sparkles mr-1.5"></i>
            <span>Nhận toàn bộ phần thưởng (+${claimableAmount} Xu)</span>
          </button>
        </div>
      ` : ''}
    </div>
  `;
}
