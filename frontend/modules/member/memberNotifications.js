// ====================================================================
// TRUNG TÂM THÔNG BÁO & QUÀ TẶNG THÀNH VIÊN (MEMBER NOTIFICATIONS & GIFTS)
// Tách từ frontend/modules/member.js để giữ controller gọn nhẹ.
// ====================================================================

import { callApi } from '../../services/api.js';
import { appState } from '../store.js';
import { showToast, isIdEqual, escapeHtml as escapeHTML, syncTabGroupIndicator, animateFilterSwap } from '../ui.js';
import {
  renderGift2010Banner,
  renderGift2010ModalContent,
  claimGiftForUser,
  FEMALE_IT_WISHES_2010,
  MALE_IT_WISHES_2010,
  triggerCelebrationBurst,
  initVoucher3DTilt,
  startTypewriter,
  startGiftCardShuffleAnimation,
  stopGiftCardShuffleAnimation,
  getDeterministicGiftForUser,
  getClaimedGift,
  resetGiftForUser,
  switchGiftTypeForUser,
  openPrivilegeShopModal
} from '../gift2010.js';

var _resolveMemberUser = () => appState.user;
export function setNotificationUserResolver(fn) {
  if (typeof fn === 'function') _resolveMemberUser = fn;
}
function getCurrentMemberUser() {
  return _resolveMemberUser();
}

// ====================================================================
// PHÂN HỆ QUÀ TẶNG & EASTER EGG 20/10 (GIFT 20/10 HANDLERS)
// ====================================================================

/**
 * Hiển thị chiếc vé quà tặng hoàn chỉnh sau khi xáo thẻ xong
 */
function revealFinalGiftTicket(modal, body, giftData, user) {
  if (!modal || !body || !giftData) return;
  body.innerHTML = renderGift2010ModalContent(giftData, user);

  // Hiệu ứng 1: Pháo hoa bung nở 360 độ từ tâm Modal
  const modalInnerCard = modal.querySelector('.bht-card') || modal;
  triggerCelebrationBurst(modalInnerCard);

  // Hiệu ứng 2: Kích hoạt nghiêng 3D Holographic cho vé
  const voucherCard = modal.querySelector('.bht-voucher-holo');
  if (voucherCard) {
    initVoucher3DTilt(voucherCard);
  }

  // Hiệu ứng 4: Kích hoạt hiệu ứng gõ chữ Typewriter cho lời chúc
  const wishEl = document.getElementById('gift-2010-wish-text');
  if (wishEl) {
    const text = wishEl.textContent.trim().replace(/^"|"$/g, '');
    startTypewriter(wishEl, text, 20);
  }
}

/**
 * Mở modal hộp quà 20/10 cho nữ sinh viên (kèm hoạt cảnh xáo thẻ 3D chuyển động qua lại chậm rãi)
 */
export async function handleOpenGiftModal() {
  const user = getCurrentMemberUser();
  if (!user) return;

  // Tự động mở quà & đồng bộ nếu chưa nhận
  const giftData = await claimGiftForUser(user);
  if (!giftData) {
    showToast('Không thể mở quà tặng lúc này!', 'error');
    return;
  }

  const modal = document.getElementById('modal-gift-2010');
  const body = document.getElementById('gift-2010-modal-body');
  if (!modal || !body) return;

  modal.classList.remove('hidden');

  // Khởi chạy hoạt cảnh xáo thẻ 3D qua lại chậm rãi, sau đó mới lộ diện vé chính thức
  startGiftCardShuffleAnimation(body, giftData, user, () => {
    revealFinalGiftTicket(modal, body, giftData, user);
  });

  // Cập nhật lại banner trên dashboard
  const oct20Container = document.getElementById('member-oct20-banner-container');
  if (oct20Container) {
    oct20Container.innerHTML = renderGift2010Banner(user);
  }
}

// ====================================================================
// TRUNG TÂM THÔNG BÁO THÀNH VIÊN (NOTIFICATION BELL CENTER)
// ====================================================================

let memberNotifFilter = 'all';
let memberNotifLimit = 8;
let lastUnreadCount = null;
let notifBellAnimTimer = null;
let notifPopoverCloseTimer = null;
let notifOutsideClickHandler = null;
let notifEscapeKeyHandler = null;

export function getReadNotificationIds(mssv) {
  if (typeof localStorage === 'undefined' || !mssv) return new Set();
  try {
    const raw = localStorage.getItem(`bht_read_notifs_${String(mssv).trim().toUpperCase()}`);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function saveReadNotificationIds(mssv, idSet, syncServer = true) {
  if (!mssv) return;
  const cleanMssv = String(mssv).trim().toUpperCase();
  const list = Array.from(idSet).slice(-150);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`bht_read_notifs_${cleanMssv}`, JSON.stringify(list));
    } catch {}
  }
  if (syncServer) {
    callApi('saveMemberNotificationReads', { mssv: cleanMssv, read_ids: list }).catch(() => {});
  }
}

/**
 * Tổng hợp danh sách thông báo cho thành viên từ absences, submissions, member_gifts và announcements
 */
export function buildMemberNotifications(user = getCurrentMemberUser()) {
  if (!user || !user.mssv) return [];
  const cleanMssv = String(user.mssv || '').trim().toUpperCase();
  const sessions = appState.attendance || [];
  const tasks = appState.tasks || [];
  const items = [];

  // 1. Kết quả duyệt Thư xin nghỉ (kèm lời nhắn feedback)
  (appState.absences || [])
    .filter(a => String(a.mssv || '').trim().toUpperCase() === cleanMssv)
    .forEach(a => {
      const st = String(a.status || '').toLowerCase();
      if (st !== 'approved' && st !== 'rejected') return;
      const ses = sessions.find(s => isIdEqual(s.id, a.session_id));
      const sesTitle = ses ? ses.title : `Buổi #${a.session_id}`;
      const isOk = st === 'approved';
      items.push({
        id: `abs_${a.id}_${st}`,
        type: 'absence',
        icon: isOk ? 'fa-envelope-circle-check text-emerald-500' : 'fa-circle-xmark text-rose-500',
        title: `${isOk ? 'Đã duyệt' : 'Từ chối'} đơn xin vắng: ${sesTitle}`,
        body: a.feedback ? `Lời nhắn BCN: "${a.feedback}"` : (isOk ? 'Bạn được ghi nhận vắng có phép.' : 'Đơn xin vắng không được chấp nhận.'),
        time: a.reviewed_at || a.submitted_at || '',
        sessionId: a.session_id,
        subTab: 'info'
      });
    });

  // 2. Kết quả chấm Bài tập
  (appState.submissions || [])
    .filter(sub => String(sub.mssv || '').trim().toUpperCase() === cleanMssv)
    .forEach(sub => {
      const st = String(sub.status || '').toLowerCase();
      if (st !== 'approved' && st !== 'rejected') return;
      const task = tasks.find(t => isIdEqual(t.id, sub.task_id));
      const taskTitle = task ? task.title : `Bài tập #${sub.task_id}`;
      const isOk = st === 'approved';
      items.push({
        id: `sub_${sub.id}_${st}`,
        type: 'submission',
        icon: isOk ? 'fa-circle-check text-emerald-500' : 'fa-triangle-exclamation text-amber-500',
        title: `${isOk ? 'Đạt bài tập' : 'Cần sửa bài'}: ${taskTitle}`,
        body: sub.feedback ? `Nhận xét: "${sub.feedback}"` : (isOk ? 'Bài nộp của bạn đã đạt yêu cầu.' : 'Vui lòng kiểm tra và nộp lại bài.'),
        time: sub.reviewed_at || sub.submitted_at || '',
        sessionId: task ? task.session_id : null,
        subTab: 'task'
      });
    });

  // 3. Quà tặng / Voucher đặc quyền đang sẵn sàng
  (Array.isArray(user.member_gifts) ? user.member_gifts : [])
    .filter(g => g && String(g.status || 'active').toLowerCase() === 'active')
    .forEach(g => {
      items.push({
        id: `gift_${g.claim_code || g.id}`,
        type: 'gift',
        icon: 'fa-gift text-amber-500',
        title: `Đặc quyền: ${g.gift_name || g.gift_id}`,
        body: g.claim_code ? `Mã voucher: ${g.claim_code} (Sẵn sàng sử dụng)` : 'Sẵn sàng sử dụng trên Cổng Học Thuật',
        time: g.claimed_at || '',
        actionName: 'open-gift-modal'
      });
    });

  // 4. Thông báo chung từ system_configs (member_announcements)
  (Array.isArray(appState.memberAnnouncements) ? appState.memberAnnouncements : []).forEach((ann, idx) => {
    items.push({
      id: `ann_${ann.id || idx}`,
      type: 'announcement',
      icon: 'fa-bullhorn text-accent',
      title: ann.title || 'Thông báo từ Ban Học Thuật',
      body: ann.message || ann.content || '',
      time: ann.created_at || ''
    });
  });

  // 5. Thông báo Mở Đấu trường Trắc nghiệm (kèm lịch sử đã kết thúc)
  (Array.isArray(appState.arenaRooms) ? appState.arenaRooms : []).forEach(room => {
    const st = String(room.status || '').toLowerCase();
    const isLive = st === 'waiting' || st === 'in_progress';
    if (!isLive && st !== 'completed') return;
    const ses = sessions.find(s => isIdEqual(s.id, room.session_id));
    const sesTitle = ses ? ses.title : (room.session_id ? `Buổi #${room.session_id}` : 'Đấu trường CLB');
    const quizTitle = room.quiz_title || 'Đấu trường Giảng đường';
    items.push({
      id: `arena_${room.id}`,
      type: 'arena',
      icon: isLive ? 'fa-gamepad text-teal-500' : 'fa-flag-checkered text-ink-muted',
      title: isLive ? `Đấu trường đang mở: ${quizTitle}` : `Đấu trường đã kết thúc: ${quizTitle}`,
      body: isLive ? `${sesTitle} • Nhấn để vào thẳng phòng thi Đấu trường.` : `${sesTitle} • Trận đấu đã kết thúc.`,
      time: room.started_at || room.created_at || '',
      sessionId: room.session_id,
      subTab: 'quiz',
      quizId: room.quiz_id || '',
      arenaLive: isLive ? '1' : '0'
    });
  });

  // 6. Thông báo Phần thưởng Đấu trường (ARENA_REWARD) -> nhấn vô mở thẳng Tủ Quà & Túi Đặc Quyền
  (Array.isArray(appState.coinTransactions) ? appState.coinTransactions : [])
    .filter(tx => tx && String(tx.transaction_type || '').toUpperCase() === 'ARENA_REWARD' && Number(tx.amount) > 0)
    .forEach(tx => {
      items.push({
        id: `arena_reward_${tx.id || tx.reference_id || tx.created_at}`,
        type: 'arena_reward',
        icon: 'fa-trophy text-amber-500',
        title: `Phần thưởng Đấu trường: +${Number(tx.amount)} Xu CLB`,
        body: tx.note || 'Chúc mừng bạn đạt thứ hạng cao trong Đấu trường! Nhấn để mở Tủ Quà & Túi Đặc Quyền.',
        time: tx.created_at || '',
        actionName: 'open-privilege-shop'
      });
    });

  return items.sort((a, b) => {
    const ta = a.time ? new Date(a.time).getTime() : 0;
    const tb = b.time ? new Date(b.time).getTime() : 0;
    return tb - ta;
  });
}

export function renderMemberNotificationsUI() {
  const user = getCurrentMemberUser();
  const mssv = user && user.mssv;
  const items = buildMemberNotifications(user);
  const readSet = getReadNotificationIds(mssv);
  const unreadCount = items.filter(i => !readSet.has(i.id)).length;
  const shouldRingBell = lastUnreadCount !== null && unreadCount > lastUnreadCount;
  lastUnreadCount = unreadCount;

  const badges = document.querySelectorAll('.js-member-notif-badge');
  badges.forEach(badge => {
    badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
    if (unreadCount > 0) badge.classList.remove('hidden');
    else badge.classList.add('hidden');
  });

  if (shouldRingBell) {
    if (notifBellAnimTimer) clearTimeout(notifBellAnimTimer);
    const bells = document.querySelectorAll('[data-action="toggle-member-notifications"] .fa-bell');
    bells.forEach(bell => {
      bell.classList.remove('bht-bell-ring');
      void bell.offsetWidth;
      bell.classList.add('bht-bell-ring');
    });
    badges.forEach(badge => {
      badge.classList.remove('bht-badge-pop');
      void badge.offsetWidth;
      badge.classList.add('bht-badge-pop');
    });
    notifBellAnimTimer = setTimeout(() => {
      document.querySelectorAll('[data-action="toggle-member-notifications"] .fa-bell').forEach(bell => {
        bell.classList.remove('bht-bell-ring');
      });
      document.querySelectorAll('.js-member-notif-badge').forEach(badge => {
        badge.classList.remove('bht-badge-pop');
      });
      notifBellAnimTimer = null;
    }, 650);
  }

  const listEl = document.getElementById('member-notifications-list');
  const footerEl = document.getElementById('member-notifications-footer');
  if (!listEl) return;

  // Cập nhật trạng thái active cho nút lọc Tất cả / Chưa đọc
  let notifTabGroup = null;
  document.querySelectorAll('.js-notif-filter-btn').forEach(btn => {
    const active = btn.dataset.filter === memberNotifFilter;
    btn.className = `js-notif-filter-btn bht-tab-btn text-[11px]${active ? ' active' : ''}`;
    if (!notifTabGroup && typeof btn.closest === 'function') {
      notifTabGroup = btn.closest('.bht-tab-group');
    }
  });
  if (notifTabGroup) {
    syncTabGroupIndicator(notifTabGroup, { scrollActive: true });
  }

  const filtered = memberNotifFilter === 'unread' ? items.filter(i => !readSet.has(i.id)) : items;
  const visibleItems = filtered.slice(0, memberNotifLimit);

  if (footerEl) {
    if (filtered.length > memberNotifLimit) footerEl.classList.remove('hidden');
    else footerEl.classList.add('hidden');
  }

  if (visibleItems.length === 0) {
    listEl.innerHTML = `<div class="p-6 text-center text-xs text-ink-muted">${memberNotifFilter === 'unread' ? 'Bạn đã đọc hết tất cả thông báo.' : 'Chưa có thông báo mới.'}</div>`;
    return;
  }

  listEl.innerHTML = visibleItems.map(item => {
    const isUnread = !readSet.has(item.id);
    const timeText = item.time ? new Date(item.time).toLocaleString('vi-VN') : '';
    return `
      <button
        type="button"
        data-action="click-member-notification"
        data-notif-id="${escapeHTML(item.id)}"
        data-session-id="${item.sessionId !== undefined && item.sessionId !== null ? escapeHTML(String(item.sessionId)) : ''}"
        data-sub-tab="${escapeHTML(item.subTab || 'info')}"
        data-quiz-id="${escapeHTML(String(item.quizId || ''))}"
        data-arena-live="${escapeHTML(String(item.arenaLive || ''))}"
        data-target-action="${escapeHTML(item.actionName || '')}"
        class="w-full text-left p-3.5 hover:bg-subtle/60 transition-all flex items-start gap-3 ${isUnread ? 'bg-accent-soft/20' : 'opacity-65 hover:opacity-100'}"
      >
        <div class="w-8 h-8 rounded-lg bg-subtle border border-hairline flex items-center justify-center shrink-0 mt-0.5 text-sm">
          <i class="fa-solid ${item.icon}"></i>
        </div>
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-start justify-between gap-2">
            <span class="text-xs leading-snug ${isUnread ? 'font-bold text-ink' : 'font-medium text-ink-muted'}">${escapeHTML(item.title)}</span>
            ${isUnread ? '<span class="w-2 h-2 rounded-full bg-rose-500 shrink-0 mt-1"></span>' : ''}
          </div>
          <p class="text-[11px] leading-relaxed line-clamp-2 ${isUnread ? 'text-ink-muted' : 'text-ink-faint'}">${escapeHTML(item.body)}</p>
          ${timeText ? `<div class="text-[10px] font-mono text-ink-faint">${escapeHTML(timeText)}</div>` : ''}
        </div>
      </button>
    `;
  }).join('');
}

export function setMemberNotifFilter(filter) {
  memberNotifFilter = filter === 'unread' ? 'unread' : 'all';
  memberNotifLimit = 8;
  renderMemberNotificationsUI();
  animateFilterSwap(document.getElementById('member-notifications-list'));
}

export function loadMoreMemberNotifications() {
  memberNotifLimit += 8;
  renderMemberNotificationsUI();
}

function detachMemberNotifPopoverListeners() {
  if (typeof document === 'undefined') return;
  if (notifOutsideClickHandler) {
    document.removeEventListener('click', notifOutsideClickHandler);
    notifOutsideClickHandler = null;
  }
  if (notifEscapeKeyHandler) {
    document.removeEventListener('keydown', notifEscapeKeyHandler);
    notifEscapeKeyHandler = null;
  }
}

export function closeMemberNotificationsPopover() {
  const popover = document.getElementById('member-notifications-popover');
  detachMemberNotifPopoverListeners();
  if (!popover || popover.classList.contains('hidden') || popover.classList.contains('is-closing')) return;

  popover.classList.remove('is-open');
  popover.classList.add('is-closing');
  if (notifPopoverCloseTimer) clearTimeout(notifPopoverCloseTimer);
  notifPopoverCloseTimer = setTimeout(() => {
    popover.classList.add('hidden');
    popover.classList.remove('is-closing');
    notifPopoverCloseTimer = null;
  }, 160);
}

export function toggleMemberNotificationsPopover() {
  const popover = document.getElementById('member-notifications-popover');
  if (!popover) return;
  const isClosed = popover.classList.contains('hidden') || popover.classList.contains('is-closing');
  if (isClosed) {
    if (notifPopoverCloseTimer) {
      clearTimeout(notifPopoverCloseTimer);
      notifPopoverCloseTimer = null;
    }
    renderMemberNotificationsUI();
    popover.classList.remove('hidden', 'is-closing');
    void popover.offsetWidth;
    popover.classList.add('is-open');
    const tabGroup = popover.querySelector('.bht-tab-group');
    if (tabGroup) {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => syncTabGroupIndicator(tabGroup, { instant: true }));
      } else {
        syncTabGroupIndicator(tabGroup, { instant: true });
      }
    }

    detachMemberNotifPopoverListeners();
    notifOutsideClickHandler = (event) => {
      const target = event && event.target;
      if (!target) return;
      if (popover.contains(target)) return;
      if (typeof target.closest === 'function' && target.closest('[data-action="toggle-member-notifications"]')) return;
      closeMemberNotificationsPopover();
    };
    notifEscapeKeyHandler = (event) => {
      if (event && event.key === 'Escape') {
        closeMemberNotificationsPopover();
      }
    };
    setTimeout(() => {
      if (notifOutsideClickHandler) {
        document.addEventListener('click', notifOutsideClickHandler);
      }
      if (notifEscapeKeyHandler) {
        document.addEventListener('keydown', notifEscapeKeyHandler);
      }
    }, 0);
  } else {
    closeMemberNotificationsPopover();
  }
}

export function markAllMemberNotificationsRead() {
  const user = getCurrentMemberUser();
  if (!user || !user.mssv) return;
  const items = buildMemberNotifications(user);
  const readSet = getReadNotificationIds(user.mssv);
  items.forEach(i => readSet.add(i.id));
  saveReadNotificationIds(user.mssv, readSet);
  renderMemberNotificationsUI();
}

export async function handleClickMemberNotification(ds = {}) {
  const user = getCurrentMemberUser();
  if (user && user.mssv && ds.notifId) {
    const readSet = getReadNotificationIds(user.mssv);
    readSet.add(ds.notifId);
    saveReadNotificationIds(user.mssv, readSet);
    renderMemberNotificationsUI();
  }
  closeMemberNotificationsPopover();

  if (ds.sessionId) {
    const { openMemberSessionDetail } = await import('./memberSessions.js');
    openMemberSessionDetail(ds.sessionId, true, ds.subTab || 'info');
    if (ds.arenaLive === '1' && ds.quizId) {
      try {
        const { loadMemberQuiz } = await import('./memberQuiz.js');
        await loadMemberQuiz(ds.sessionId);
      } catch {}
      const { joinRealtimeQuizArena } = await import('./memberArenaClient.js');
      joinRealtimeQuizArena(ds.sessionId, ds.quizId);
    }
  } else if (ds.targetAction === 'open-privilege-shop') {
    openPrivilegeShopModal();
  } else if (ds.targetAction === 'open-gift-modal') {
    const btn = document.querySelector('[data-action="open-gift-modal"]');
    if (btn) btn.click();
    else openPrivilegeShopModal();
  }
}

/**
 * Xáo thẻ lại để thưởng thức hoạt cảnh 3D
 */
export function handleReplayGiftUnboxing() {
  const user = getCurrentMemberUser();
  if (!user) return;
  const giftData = getClaimedGift(user) || getDeterministicGiftForUser(user);
  const modal = document.getElementById('modal-gift-2010');
  const body = document.getElementById('gift-2010-modal-body');
  if (!modal || !body) return;

  modal.classList.remove('hidden');
  startGiftCardShuffleAnimation(body, giftData, user, () => {
    revealFinalGiftTicket(modal, body, giftData, user);
  });
}

/**
 * Bỏ qua hoạt cảnh xáo thẻ và hiển thị ngay vé quà tặng
 */
export function handleSkipGiftShuffle() {
  stopGiftCardShuffleAnimation();
  const user = getCurrentMemberUser();
  if (!user) return;
  const giftData = getClaimedGift(user) || getDeterministicGiftForUser(user);
  const modal = document.getElementById('modal-gift-2010');
  const body = document.getElementById('gift-2010-modal-body');
  if (!modal || !body) return;

  revealFinalGiftTicket(modal, body, giftData, user);
}

/**
 * Đóng modal hộp quà 20/10
 */
export function handleCloseGiftModal() {
  stopGiftCardShuffleAnimation();
  const modal = document.getElementById('modal-gift-2010');
  if (modal) modal.classList.add('hidden');
}

/**
 * Sao chép mã nhận quà 20/10 vào Clipboard (hỗ trợ sao chép toàn bộ thông điệp kèm mã)
 * @param {string} code Mã voucher
 * @param {string} [fullShare] Toàn bộ chuỗi thông điệp chia sẻ
 */
export function handleCopyGiftCode(code, fullShare) {
  const textToCopy = fullShare || code || (document.getElementById('gift-2010-code-text') ? document.getElementById('gift-2010-code-text').textContent.trim() : '');
  if (!textToCopy) return;

  const successMsg = fullShare
    ? 'Đã sao chép trọn vẹn thông điệp nhận quà & mã xác nhận!'
    : `Đã sao chép mã quà 20/10: ${textToCopy}`;

  if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy).then(() => {
      showToast(successMsg, 'success');
    }).catch(() => {
      fallbackCopyText(textToCopy, successMsg);
    });
  } else {
    fallbackCopyText(textToCopy, successMsg);
  }
}

/**
 * Tạo câu chúc 20/10 ấm áp cho thành viên Nam và sao chép vào Clipboard
 */
export function handleRandomMaleWish() {
  const wish = MALE_IT_WISHES_2010[Math.floor(Math.random() * MALE_IT_WISHES_2010.length)];
  const msg = 'Đã sao chép lời chúc 20/10! Hãy dán gửi vào nhóm chat CLB nhé 💐';
  if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(wish).then(() => {
      showToast(msg, 'success');
    }).catch(() => {
      fallbackCopyText(wish, msg);
    });
  } else {
    fallbackCopyText(wish, msg);
  }
}

/**
 * Đổi câu chúc trên Modal quà 20/10 kèm hiệu ứng Typewriter
 */
export function handleShuffle2010Wish() {
  const wishEl = document.getElementById('gift-2010-wish-text');
  if (!wishEl) return;
  const currentWish = wishEl.textContent.trim().replace(/^"|"$/g, '');
  const available = FEMALE_IT_WISHES_2010.filter(w => w !== currentWish);
  const nextWish = available[Math.floor(Math.random() * available.length)] || FEMALE_IT_WISHES_2010[0];

  startTypewriter(wishEl, nextWish, 20);
}

function fallbackCopyText(text, successMsg) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(successMsg || `Đã sao chép: ${text}`, 'success');
  } catch (e) {
    showToast(`Nội dung của bạn: ${text}`, 'info');
  }
}

export * from '../gift2010.js';

/**
 * Xử lý reset quà 20/10 để kiểm thử lại từ đầu
 */
export async function handleResetGift() {
  const user = getCurrentMemberUser();
  if (!user) return;

  await resetGiftForUser(user);
  handleCloseGiftModal();

  // Cập nhật lại banner trên dashboard thành nút mở quà màu đỏ
  const oct20Container = document.getElementById('member-oct20-banner-container');
  if (oct20Container) {
    oct20Container.innerHTML = renderGift2010Banner(user);
  }

  showToast('Đã reset quà! Bạn có thể bấm "🎁 Mở Hộp Quà 20/10" để thử lại hiệu ứng mở quà.', 'success');
}

/**
 * Xử lý chuyển đổi loại quà để kiểm thử cả 3 trường hợp
 * @param {string} giftId DEADLINE_24H | BONUS_10PT | VIP_DEBUG
 */
export async function handlePreviewGift(giftId) {
  const user = getCurrentMemberUser();
  if (!user || !giftId) return;

  const newGift = await switchGiftTypeForUser(user, giftId);
  if (!newGift) return;

  // Cập nhật ngay modal
  const body = document.getElementById('gift-2010-modal-body');
  if (body) {
    body.innerHTML = renderGift2010ModalContent(newGift, user);
  }

  // Cập nhật lại banner
  const oct20Container = document.getElementById('member-oct20-banner-container');
  if (oct20Container) {
    oct20Container.innerHTML = renderGift2010Banner(user);
  }

  showToast(`Đã chuyển sang quà: ${newGift.short_title || newGift.gift_name}`, 'info');
}
