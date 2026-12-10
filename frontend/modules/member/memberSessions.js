// ====================================================================
// MODULE QUẢN LÝ BUỔI SINH HOẠT & ĐIỂM DANH THÀNH VIÊN
// (MEMBER SESSIONS & ATTENDANCE CONTROLLER)
// ====================================================================

import { callApi } from '../../services/api.js';
import {
  appState,
  showToast,
  escapeHtml,
  setButtonLoading,
  showFormError,
  clearFormError,
  buildDriveFolderUrl,
  getSessionAttendeeMssvs,
  animateTabEnter,
  scrollSubTabIntoView,
  syncTabGroupIndicator,
  animateFilterSwap
} from '../ui.js';
import { 
  memberSessionCardTemplate, 
  emptyStateTemplate, 
  uiTopicTagBadge, 
  formatSessionDateVN, 
  renderTopicFilterBarHtml, 
  matchesTopicCategory, 
  renderRoadmapMapHtml, 
  renderWeeklyQuestHubHtml 
} from '../templates.js';
import { initDragScroll, isIdEqual, escapeHTML } from '../../utils/dom.js';
import { paginate, renderPagination, resetPagination } from '../pagination.js';
import { getCurrentMemberUser, switchMemberTab, loadMemberData, refreshMemberData } from '../member.js';

/**
 * Kiểm tra thành viên đã có mặt/điểm danh trong buổi học (chuẩn Supabase v2.2 session_attendees)
 * @param {Object} session Buổi học
 * @param {string} mssv Mã số sinh viên
 * @returns {boolean}
 */
export function isMemberAttendedSession(session, mssv) {
  if (!session || !mssv) return false;
  const cleanMssv = String(mssv).trim().toUpperCase();
  return getSessionAttendeeMssvs(session).includes(cleanMssv);
}

/**
 * Cập nhật phản hồi điểm danh relational vào state cục bộ
 */
function applyCheckinResponseToAppState(res, userMssv, fallbackSessionId) {
  if (!res || !res.success) return;
  const data = res.data || {};
  const targetSid = data.session_id || res.session_id || fallbackSessionId;
  const mssv = String(data.mssv || userMssv || '').trim().toUpperCase();
  if (!targetSid || !mssv || !Array.isArray(appState.attendance)) return;

  const session = appState.attendance.find(s => isIdEqual(s.id, targetSid));
  if (session) {
    if (!Array.isArray(session.session_attendees)) session.session_attendees = [];
    if (!getSessionAttendeeMssvs(session).includes(mssv)) {
      session.session_attendees.push({
        session_id: session.id,
        mssv: mssv,
        checkin_at: data.checkin_at || new Date().toISOString(),
        method: data.method || 'pin'
      });
    }
  }
}

export let currentMemberDetailSessionId = null;
export let currentMemberSessionSubTab = 'info';

export function getCurrentMemberDetailSessionId() {
  return currentMemberDetailSessionId;
}

export function setCurrentMemberDetailSessionId(id) {
  currentMemberDetailSessionId = id;
}

export let currentSessionCategory = 'ALL';
export let lastMemberFilteredSessions = null;

/**
 * Lọc danh sách chuyên đề theo danh mục (Pill Buttons)
 */
export function filterSessionsByCategory(category) {
  currentSessionCategory = category || 'ALL';
  applySessionsFilter();
  const activePill = document.querySelector('#member-sessions-categories .bht-category-pill.active');
  if (activePill) scrollSubTabIntoView(activePill);
  const targetView = memberSessionViewMode === 'map'
    ? document.getElementById('member-session-map-view')
    : document.getElementById('member-session-feed');
  animateFilterSwap(targetView);
}

/**
 * Áp dụng kết hợp cả Danh mục và Từ khóa tìm kiếm cho Chuyên đề
 */
export function applySessionsFilter() {
  const searchInput = document.getElementById('input-search-sessions');
  const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
  const allSessions = appState.attendance || [];

  // Đồng bộ thanh filter pills động
  const container = document.getElementById('member-sessions-categories');
  if (container) {
    container.innerHTML = renderTopicFilterBarHtml({
      activeCat: currentSessionCategory,
      items: allSessions,
      tagField: 'category_tag',
      actionName: 'filter-sessions-category'
    });
  }

  const filtered = allSessions.filter(s => {
    // 1. Lọc theo Danh mục
    if (currentSessionCategory && currentSessionCategory !== 'ALL') {
      if (!matchesTopicCategory(s.category_tag, currentSessionCategory)) return false;
    }

    // 2. Lọc theo Từ khóa tìm kiếm
    if (query) {
      const matchText = (
        (s.title || '') + ' ' +
        (s.location || '') + ' ' +
        (s.description || '') + ' ' +
        (s.category_tag || '') + ' ' +
        (s.id || '')
      ).toLowerCase();
      if (!matchText.includes(query)) return false;
    }

    return true;
  });

  lastMemberFilteredSessions = filtered;
  resetPagination('member-sessions');
  renderMemberSessions(filtered);
}

// Chế độ xem Chuyên đề: 'feed' (Danh sách thẻ) hoặc 'map' (Bản đồ Lộ trình 2D)
export let memberSessionViewMode = (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function' && localStorage.getItem('bht_sessions_view_mode')) || 'feed';

/**
 * Chuyển đổi giữa chế độ xem Danh sách thẻ và Bản đồ 2D
 * @param {'feed'|'map'} mode
 */
export function setMemberSessionViewMode(mode) {
  memberSessionViewMode = mode === 'map' ? 'map' : 'feed';
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem('bht_sessions_view_mode', memberSessionViewMode);
    }
  } catch (e) {}

  if (typeof document === 'undefined') return;

  const feedContainer = document.getElementById('member-session-feed');
  const pagEl = document.getElementById('member-sessions-pagination');
  const mapContainer = document.getElementById('member-session-map-view');
  const btnFeed = document.getElementById('btn-session-mode-feed');
  const btnMap = document.getElementById('btn-session-mode-map');

  const modeTabsGroup = document.getElementById('member-session-mode-tabs');
  if (memberSessionViewMode === 'map') {
    if (feedContainer) feedContainer.classList.add('hidden');
    if (pagEl) pagEl.classList.add('hidden');
    if (mapContainer) mapContainer.classList.remove('hidden');
    if (btnFeed) btnFeed.className = 'bht-tab-btn';
    if (btnMap) btnMap.className = 'bht-tab-btn active';
    if (modeTabsGroup) syncTabGroupIndicator(modeTabsGroup, { scrollActive: true });
    renderMemberSessionMap();
    animateFilterSwap(mapContainer);
  } else {
    if (feedContainer) feedContainer.classList.remove('hidden');
    if (pagEl) pagEl.classList.remove('hidden');
    if (mapContainer) mapContainer.classList.add('hidden');
    if (btnMap) btnMap.className = 'bht-tab-btn';
    if (btnFeed) btnFeed.className = 'bht-tab-btn active';
    if (modeTabsGroup) syncTabGroupIndicator(modeTabsGroup, { scrollActive: true });
    animateFilterSwap(feedContainer);
  }
}

/**
 * Render Bản đồ Chuyên đề Học thuật 2D kết hợp Drag Scroll
 */
export function renderMemberSessionMap() {
  const mapContainer = document.getElementById('member-session-map-view');
  if (!mapContainer) return;

  const sessions = lastMemberFilteredSessions || appState.attendance || [];
  const user = getCurrentMemberUser();
  const tasks = appState.tasks || [];
  const submissions = appState.submissions || [];

  mapContainer.innerHTML = renderRoadmapMapHtml({ sessions, user, tasks, submissions });

  const dragScrollEl = document.getElementById('roadmap-drag-container');
  if (dragScrollEl) {
    initDragScroll(dragScrollEl);
  }
}

/**
/**
 * Xác định chu kỳ Nhiệm Vụ Tuần (ưu tiên theo buổi sinh hoạt đang mở / mới nhất để tự reset khi qua buổi mới)
 */
function getCurrentQuestCycle(sessions = []) {
  const list = Array.isArray(sessions) ? sessions.filter(Boolean) : [];
  if (list.length > 0) {
    const openSessions = list.filter(s => s.is_open === true);
    const pool = openSessions.length > 0 ? openSessions : list;
    const sorted = pool.toSorted((a, b) => {
      const ta = a.session_date ? new Date(a.session_date).getTime() : 0;
      const tb = b.session_date ? new Date(b.session_date).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
    const activeSession = sorted[0];
    if (activeSession && activeSession.id !== undefined && activeSession.id !== null) {
      return { cycleKey: `S${activeSession.id}`, activeSession };
    }
  }
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((now - startOfYear) / 86400000) + startOfYear.getDay() + 1) / 7);
  return { cycleKey: `W${now.getFullYear()}_${weekNo}`, activeSession: null };
}

/**
 * Tổng hợp các nhiệm vụ đã nhận thưởng trong chu kỳ hiện tại từ coin_transactions (SSOT) + cache theo chu kỳ
 */
function getClaimedQuestIdsForCycle(mssv, cycleKey) {
  const claimed = new Set();
  const questIds = ['Q_CHECKIN', 'Q_SUBMIT', 'Q_QUIZ', 'Q_STREAK'];

  const txs = Array.isArray(appState.coinTransactions) ? appState.coinTransactions : [];
  txs.forEach(tx => {
    if (!tx || String(tx.transaction_type || '').toUpperCase() !== 'WEEKLY_QUEST_REWARD') return;
    const txMssv = String(tx.mssv || '').trim().toUpperCase();
    if (mssv && txMssv && txMssv !== mssv) return;
    const ref = String(tx.reference_id || '');
    questIds.forEach(qid => {
      if (ref.includes(`${cycleKey}:${qid}`)) {
        claimed.add(qid);
      }
    });
  });

  if (typeof localStorage !== 'undefined' && mssv) {
    try {
      const localArr = JSON.parse(localStorage.getItem(`bht_quests_${mssv}_${cycleKey}`) || '[]');
      if (Array.isArray(localArr)) {
        localArr.forEach(id => claimed.add(id));
      }
    } catch (_) {}
  }
  return claimed;
}

/**
 * Render Widget Nhiệm Vụ Tuần & Xu CLB
 */
export function renderMemberWeeklyQuests() {
  const hubEl = document.getElementById('member-weekly-quest-hub');
  if (!hubEl) return;

  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : '';
  const sessions = appState.attendance || [];
  const tasks = appState.tasks || [];
  const submissions = appState.submissions || [];

  const { cycleKey, activeSession } = getCurrentQuestCycle(sessions);
  const claimedSet = getClaimedQuestIdsForCycle(mssv, cycleKey);

  // 1. Điểm danh (kiểm tra theo buổi hiện tại / mới nhất để tự reset khi sang buổi sau)
  const hasAttended = activeSession
    ? isMemberAttendedSession(activeSession, mssv)
    : sessions.some(s => isMemberAttendedSession(s, mssv));

  // 2. Nộp bài (kiểm tra theo bài tập của buổi hiện tại nếu buổi đó có giao task)
  const memberSubs = submissions.filter(sub => String(sub.mssv || '').trim().toUpperCase() === mssv);
  const activeSessionTaskIds = activeSession
    ? tasks.filter(t => isIdEqual(t.session_id, activeSession.id)).map(t => t.id)
    : [];
  const relevantSubs = activeSessionTaskIds.length > 0
    ? memberSubs.filter(sub => activeSessionTaskIds.some(tid => isIdEqual(tid, sub.task_id)))
    : memberSubs;
  const hasSubmitted = relevantSubs.length > 0;

  // 3. Quiz >= 80 điểm
  let hasGoodQuiz = false;
  try {
    const qRes = JSON.parse(localStorage.getItem('bht_quiz_user_result') || '{}');
    if (qRes && Number(qRes.score) >= 80) hasGoodQuiz = true;
  } catch (e) {}

  // 4. Streak (SSOT từ member_wallets)
  const quizProfile = appState.quizProfile || null;
  const rawStreak = quizProfile?.streak_days ?? user?.streak_days ?? 0;
  const streakDays = Math.max(0, Number(rawStreak) || 0);

  const quests = [
    {
      id: 'Q_CHECKIN',
      title: 'Điểm danh chuyên đề',
      desc: activeSession
        ? `Tham gia và điểm danh mã PIN buổi: ${activeSession.title || `#${activeSession.id}`}`
        : 'Tham gia và điểm danh mã PIN ít nhất 1 buổi sinh hoạt',
      rewardCoins: 50,
      completed: hasAttended,
      claimed: claimedSet.has('Q_CHECKIN'),
      progress: hasAttended ? 1 : 0,
      target: 1
    },
    {
      id: 'Q_SUBMIT',
      title: 'Hoàn thành bài tập thực hành',
      desc: 'Nộp ít nhất 1 bài lab hoặc bài tập chuyên đề lên hệ thống',
      rewardCoins: 100,
      completed: hasSubmitted,
      claimed: claimedSet.has('Q_SUBMIT'),
      progress: relevantSubs.length,
      target: 1
    },
    {
      id: 'Q_QUIZ',
      title: 'Thử thách Trắc nghiệm Xuất sắc',
      desc: 'Đạt điểm số từ 80/100 điểm trở lên trong bài thi trắc nghiệm',
      rewardCoins: 50,
      completed: hasGoodQuiz,
      claimed: claimedSet.has('Q_QUIZ'),
      progress: hasGoodQuiz ? 1 : 0,
      target: 1
    },
    {
      id: 'Q_STREAK',
      title: 'Kỷ luật Học thuật',
      desc: 'Duy trì chuỗi ngày streak ôn tập liên tục từ 3 ngày trở lên',
      rewardCoins: 30,
      completed: streakDays >= 3,
      claimed: claimedSet.has('Q_STREAK'),
      progress: Math.min(streakDays, 3),
      target: 3
    }
  ];

  const claimableQuests = quests.filter(q => q.completed && !q.claimed);
  const claimableAmount = claimableQuests.reduce((sum, q) => sum + q.rewardCoins, 0);
  const canClaimAll = claimableQuests.length > 0;

  // SSOT từ Supabase (appState.quizProfile / appState.user), không dùng Math.max với localStorage
  const rawCoins = quizProfile?.coins_balance ?? user?.coins_balance ?? 0;
  const coins = Math.max(0, Number(rawCoins) || 0);

  hubEl.innerHTML = renderWeeklyQuestHubHtml({
    coins_balance: coins,
    streak_days: streakDays,
    quests,
    canClaimAll,
    claimableAmount
  });
}

/**
 * Gom nhận thưởng toàn bộ nhiệm vụ tuần (Batch Claim Optimization)
 * @param {HTMLElement} [btnEl] Nút bấm nhận thưởng
 */
export async function handleClaimWeeklyQuests(btnEl) {
  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) ? String(user.mssv).trim().toUpperCase() : '';
  if (!mssv) return;

  const sessions = appState.attendance || [];
  const tasks = appState.tasks || [];
  const submissions = appState.submissions || [];
  const { cycleKey, activeSession } = getCurrentQuestCycle(sessions);
  const claimedSet = getClaimedQuestIdsForCycle(mssv, cycleKey);

  const hasAttended = activeSession
    ? isMemberAttendedSession(activeSession, mssv)
    : sessions.some(s => isMemberAttendedSession(s, mssv));

  const memberSubs = submissions.filter(sub => String(sub.mssv || '').trim().toUpperCase() === mssv);
  const activeSessionTaskIds = activeSession
    ? tasks.filter(t => isIdEqual(t.session_id, activeSession.id)).map(t => t.id)
    : [];
  const relevantSubs = activeSessionTaskIds.length > 0
    ? memberSubs.filter(sub => activeSessionTaskIds.some(tid => isIdEqual(tid, sub.task_id)))
    : memberSubs;
  const hasSubmitted = relevantSubs.length > 0;

  const quizProfile = appState.quizProfile || null;
  const streakDays = Math.max(0, Number(quizProfile?.streak_days ?? user?.streak_days ?? 0) || 0);

  const newlyClaimed = [];
  let addedCoins = 0;
  if (hasAttended && !claimedSet.has('Q_CHECKIN')) {
    newlyClaimed.push('Q_CHECKIN');
    addedCoins += 50;
  }
  if (hasSubmitted && !claimedSet.has('Q_SUBMIT')) {
    newlyClaimed.push('Q_SUBMIT');
    addedCoins += 100;
  }
  if (!claimedSet.has('Q_QUIZ')) {
    let hasGoodQuiz = false;
    try {
      const qRes = JSON.parse(localStorage.getItem('bht_quiz_user_result') || '{}');
      if (qRes && Number(qRes.score) >= 80) hasGoodQuiz = true;
    } catch (e) {}
    if (hasGoodQuiz) {
      newlyClaimed.push('Q_QUIZ');
      addedCoins += 50;
    }
  }
  if (streakDays >= 3 && !claimedSet.has('Q_STREAK')) {
    newlyClaimed.push('Q_STREAK');
    addedCoins += 30;
  }

  if (addedCoins === 0) {
    showToast('Bạn chưa có nhiệm vụ nào đủ điều kiện nhận thưởng!', 'info');
    return;
  }

  try {
    if (btnEl) setButtonLoading(btnEl, true);

    const claimTokens = newlyClaimed.map(qid => `${cycleKey}:${qid}`);
    // Gửi yêu cầu ghi gom duy nhất lên backend (lưu reference_id kèm cycleKey vào coin_transactions)
    const apiRes = await callApi('claimWeeklyQuests', { mssv, claimedQuests: claimTokens, addedCoins });
    if (apiRes && apiRes.success === false) {
      throw new Error(apiRes.message || 'Không thể nhận thưởng lúc này!');
    }

    const updatedCycleList = Array.from(new Set([...claimedSet, ...newlyClaimed]));
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`bht_quests_${mssv}_${cycleKey}`, JSON.stringify(updatedCycleList));
    }

    const serverData = (apiRes && apiRes.data && typeof apiRes.data === 'object') ? apiRes.data : null;
    const serverBalance = Number(serverData?.new_balance ?? serverData?.coins_balance ?? apiRes?.newBalance);
    const currentCoins = Math.max(0, Number(quizProfile?.coins_balance ?? user?.coins_balance ?? 0) || 0);
    const newTotal = Number.isFinite(serverBalance) ? serverBalance : (currentCoins + addedCoins);

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`bht_coins_${mssv}`, String(newTotal));
    }
    if (appState.quizProfile) appState.quizProfile.coins_balance = newTotal;
    if (user) user.coins_balance = newTotal;
    if (appState.user && String(appState.user.mssv || '').trim().toUpperCase() === mssv) {
      appState.user.coins_balance = newTotal;
    }

    if (!Array.isArray(appState.coinTransactions)) appState.coinTransactions = [];
    appState.coinTransactions.unshift({
      mssv,
      amount: addedCoins,
      transaction_type: 'WEEKLY_QUEST_REWARD',
      reference_id: claimTokens.join(','),
      note: `Nhận thưởng nhiệm vụ tuần (+${addedCoins} xu)`,
      created_at: new Date().toISOString()
    });

    showToast(`Chúc mừng! Bạn đã nhận thành công +${addedCoins} Xu CLB!`, 'success');
    renderMemberWeeklyQuests();
  } catch (err) {
    showToast('Lỗi khi nhận thưởng: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

/**
 * Render dòng thời gian các buổi sinh hoạt chuyên đề (Giao diện thẻ gọn gàng - Compact Clean Cards)
 */
export function renderMemberSessions(filteredSessions) {
  const container = document.getElementById('member-session-feed') || document.getElementById('member-sessions-grid');
  const pagEl = document.getElementById('member-sessions-pagination');
  if (!container) return;

  // Luôn cập nhật Widget Nhiệm Vụ Tuần & Xu CLB
  renderMemberWeeklyQuests();

  if (memberSessionViewMode === 'map') {
    renderMemberSessionMap();
  }

  const allSessions = appState.attendance || [];

  // Luôn cập nhật thanh filter pills động nếu container tồn tại
  const filterContainer = document.getElementById('member-sessions-categories');
  if (filterContainer) {
    filterContainer.innerHTML = renderTopicFilterBarHtml({
      activeCat: currentSessionCategory,
      items: allSessions,
      tagField: 'category_tag',
      actionName: 'filter-sessions-category'
    });
  }

  const sessions = filteredSessions !== undefined ? filteredSessions : (lastMemberFilteredSessions || appState.attendance || []);
  lastMemberFilteredSessions = sessions;
  const user = getCurrentMemberUser();

  if (sessions.length === 0) {
    const isFiltered = (currentSessionCategory !== 'ALL' || (document.getElementById('input-search-sessions')?.value.trim()));
    const msg = isFiltered 
      ? 'Không tìm thấy buổi sinh hoạt nào phù hợp với từ khóa hoặc bộ lọc đã chọn!' 
      : 'Chưa có buổi sinh hoạt nào được lên lịch!';
    container.innerHTML = emptyStateTemplate(msg, 'fa-calendar-xmark');
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const { pagedItems } = paginate('member-sessions', sessions, {
    pageSize: 6,
    pageSizeOptions: [4, 6, 10, 20],
    onPageChange: () => renderMemberSessions()
  });

  const allTasks = appState.tasks || [];
  const subs = appState.submissions || [];

  container.innerHTML = pagedItems.map(s => {
    const hasAttended = isMemberAttendedSession(s, user.mssv);
    const isOpen = Boolean(s.is_open);

    const absences = appState.absences || [];
    const cleanUserMssv = String(user.mssv || '').trim().toUpperCase();
    const userAbsence = absences.find(a =>
      isIdEqual(a.session_id, s.id) &&
      String(a.mssv || '').trim().toUpperCase() === cleanUserMssv &&
      String(a.status || '').toLowerCase() !== 'cancelled'
    ) || null;

    // Tìm bài tập gắn với buổi học này
    const embeddedTask = Array.isArray(s.tasks) && s.tasks[0] ? s.tasks[0] : null;
    const task = allTasks.find(t => isIdEqual(t.session_id, s.id)) || (embeddedTask ? { ...embeddedTask, session_id: s.id } : null);
    let taskStatusLabel = 'Không có bài tập';
    let taskBadgeClass = 'bg-subtle text-ink-faint';

    if (task) {
      const sub = subs.find(item => isIdEqual(item.task_id, task.id));
      if (sub) {
        const subStatus = String(sub.status || '').toLowerCase();
        if (subStatus === 'approved') {
          taskStatusLabel = 'Đạt bài tập';
          taskBadgeClass = 'bht-badge-ok';
        } else if (subStatus === 'rejected') {
          taskStatusLabel = 'Cần sửa bài';
          taskBadgeClass = 'bht-badge-err';
        } else {
          taskStatusLabel = 'Đã nộp bài';
          taskBadgeClass = 'bht-badge-warn';
        }
      } else {
        taskStatusLabel = 'Chưa nộp bài';
        taskBadgeClass = 'bht-badge-warn';
      }
    }

    return memberSessionCardTemplate(s, { hasAttended, userAbsence, taskStatusLabel, taskBadgeClass, isOpen });
  }).join('');

  if (pagEl) {
    pagEl.innerHTML = renderPagination('member-sessions');
  }
}

// Lưu lại tab trước đó để khi bấm "Quay lại" sẽ trả về chính xác
export let previousMemberTab = 'dashboard';

/**
 * Mở màn hình Sub-view Chi tiết Chuyên đề cho Thành viên (Full Master-Detail View)
 * @param {string} sessionId
 */
export function openMemberSessionDetail(sessionId, updateHash = true, targetSubTab = null) {
  const sessions = appState.attendance || [];
  const s = sessions.find(item => isIdEqual(item.id, sessionId));
  if (!s) {
    showToast('Không tìm thấy thông tin buổi học!', 'error');
    return;
  }

  if (targetSubTab) {
    currentMemberSessionSubTab = targetSubTab;
  } else if (!isIdEqual(s.id, currentMemberDetailSessionId)) {
    currentMemberSessionSubTab = 'info';
  }

  currentMemberDetailSessionId = s.id;
  const user = getCurrentMemberUser();
  const allTasks = appState.tasks || [];
  const subs = appState.submissions || [];

  // Xác định tab đang đứng để quay lại chính xác
  const visibleTab = ['dashboard', 'sessions', 'docs'].find(t => {
    const sec = document.getElementById('member-tab-' + t);
    return sec && !sec.classList.contains('hidden');
  });
  if (visibleTab) previousMemberTab = visibleTab;

  // Chuyển view: Ẩn TẤT CẢ các tab chính, hiện trang sub-view chi tiết
  ['dashboard', 'sessions', 'docs'].forEach(t => {
    const sec = document.getElementById('member-tab-' + t);
    if (sec) sec.classList.add('hidden');
  });
  const detailSection = document.getElementById('member-tab-session-detail');
  if (detailSection) {
    detailSection.classList.remove('hidden');
    animateTabEnter(detailSection);
  }

  // Cập nhật nhãn nút quay lại trên breadcrumb
  const backBtnText = document.querySelector('[data-action="back-to-member-sessions"] span');
  if (backBtnText) {
    backBtnText.textContent = previousMemberTab === 'dashboard' ? 'Quay lại Tổng quan' : 'Quay lại danh sách buổi học';
  }

  // Cập nhật URL Hash trên thanh địa chỉ trình duyệt (giữ cả sub-tab: #sessions/ID, #sessions/ID/task, #sessions/ID/quiz)
  const subSuffix = (currentMemberSessionSubTab && currentMemberSessionSubTab !== 'info')
    ? `/${currentMemberSessionSubTab}`
    : '';
  const targetHash = `#sessions/${s.id}${subSuffix}`;
  if (updateHash && window.location.hash !== targetHash) {
    history.pushState(null, '', targetHash);
  }

  // Cuộn trang lên đầu mượt mà
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // 1. Thông tin header
  const idEl = document.getElementById('member-detail-session-id');
  const tagEl = document.getElementById('member-detail-session-tag');
  const roomEl = document.getElementById('member-detail-session-room');
  const badgeEl = document.getElementById('member-detail-attendance-badge');
  const bannerPinBtn = document.getElementById('member-detail-banner-pin-btn');
  const titleEl = document.getElementById('member-detail-session-title');
  const dateEl = document.getElementById('member-detail-session-date');
  const slideLink = document.getElementById('member-detail-slide-link');
  const descEl = document.getElementById('member-detail-desc');

  if (idEl) idEl.textContent = s.id;
  if (tagEl) tagEl.innerHTML = uiTopicTagBadge(s.category_tag || 'GENERAL');
  if (roomEl) roomEl.textContent = s.location || 'Phòng Lab 02 - Tầng 3 Nhà A3';
  if (titleEl) titleEl.textContent = s.title || 'Chuyên đề học thuật';
  if (dateEl) dateEl.textContent = formatSessionDateVN(s.session_date);

  // Điểm danh & Trạng thái nút PIN
  const hasAttended = isMemberAttendedSession(s, user.mssv);
  const isOpen = Boolean(s.is_open);

  const absences = appState.absences || [];
  const cleanMssv = String(user.mssv || '').trim().toUpperCase();
  const userAbsence = absences.find(a =>
    isIdEqual(a.session_id, s.id) &&
    String(a.mssv || '').trim().toUpperCase() === cleanMssv &&
    String(a.status || '').toLowerCase() !== 'cancelled'
  ) || null;

  const bannerAbsenceBtn = document.getElementById('member-detail-banner-absence-btn');
  if (bannerAbsenceBtn) {
    if (!hasAttended && !userAbsence) {
      bannerAbsenceBtn.setAttribute('data-id', s.id);
      bannerAbsenceBtn.classList.remove('hidden');
    } else {
      bannerAbsenceBtn.classList.add('hidden');
    }
  }

  if (hasAttended) {
    if (badgeEl) {
      badgeEl.className = 'bht-badge bht-badge-ok text-xs';
      badgeEl.innerHTML = '<i class="fa-solid fa-circle-check mr-1 text-[11px]"></i>Đã có mặt';
      badgeEl.classList.remove('hidden');
    }
    if (bannerPinBtn) bannerPinBtn.classList.add('hidden');
  } else if (userAbsence) {
    if (badgeEl) {
      const absStatus = String(userAbsence.status || '').toLowerCase();
      const isAppr = absStatus === 'approved';
      const isRej = absStatus === 'rejected';
      badgeEl.className = isAppr ? 'bht-badge bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 text-xs' : (isRej ? 'bht-badge bht-badge-err text-xs' : 'bht-badge bht-badge-warn text-xs');
      badgeEl.innerHTML = `<i class="fa-solid ${isAppr ? 'fa-envelope-circle-check' : (isRej ? 'fa-circle-xmark' : 'fa-clock')} mr-1 text-[11px]"></i>${isAppr ? 'Đã duyệt nghỉ có phép' : (isRej ? 'Không phép' : 'Chờ duyệt vắng')}`;
      badgeEl.classList.remove('hidden');
    }
    if (bannerPinBtn) bannerPinBtn.classList.add('hidden');
  } else if (isOpen) {
    if (badgeEl) {
      badgeEl.className = 'bht-badge bht-badge-ok text-xs';
      badgeEl.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse mr-1.5"></span>Đang mở điểm danh';
      badgeEl.classList.remove('hidden');
    }
    if (bannerPinBtn) {
      bannerPinBtn.setAttribute('data-id', s.id);
      bannerPinBtn.classList.remove('hidden');
    }
  } else {
    if (badgeEl) {
      badgeEl.className = 'bht-badge bg-subtle text-ink-faint text-xs';
      badgeEl.innerHTML = '<i class="fa-solid fa-clock mr-1 text-[11px]"></i>Đã kết thúc';
      badgeEl.classList.remove('hidden');
    }
    if (bannerPinBtn) bannerPinBtn.classList.add('hidden');
  }

  const absenceFeedbackBox = document.getElementById('member-detail-absence-feedback-box');
  if (absenceFeedbackBox) {
    if (!hasAttended && userAbsence) {
      const absStatus = String(userAbsence.status || '').toLowerCase();
      const isAppr = absStatus === 'approved';
      const isRej = absStatus === 'rejected';
      const boxCls = isAppr
        ? 'bg-emerald-500/10 border-emerald-500/25 text-ink'
        : (isRej ? 'bg-rose-500/10 border-rose-500/25 text-ink' : 'bg-amber-500/10 border-amber-500/25 text-ink');
      const statusLabel = isAppr ? 'Đã duyệt nghỉ có phép' : (isRej ? 'Từ chối đơn xin vắng (Không phép)' : 'Đơn xin vắng đang chờ duyệt');
      const reviewedTime = userAbsence.reviewed_at ? formatSessionDateVN(userAbsence.reviewed_at) : '';
      const feedbackHtml = userAbsence.feedback
        ? `<div class="mt-1.5 p-2 rounded-lg bg-surface/80 border border-hairline text-xs text-ink"><span class="font-semibold text-accent">💬 Lời nhắn từ Ban Chủ nhiệm:</span> ${escapeHTML(userAbsence.feedback)}</div>`
        : `<div class="text-[11px] text-ink-muted italic">Chưa có lời nhắn phản hồi thêm từ Ban Chủ nhiệm.</div>`;
      absenceFeedbackBox.className = `mt-3 p-3 rounded-xl border text-xs space-y-1 ${boxCls}`;
      absenceFeedbackBox.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-bold">${statusLabel}</span>
          ${reviewedTime ? `<span class="text-[10px] font-mono text-ink-muted">Duyệt lúc: ${escapeHTML(reviewedTime)}</span>` : ''}
        </div>
        ${userAbsence.reason ? `<div class="text-[11px] text-ink-muted">Lý do: <span class="text-ink font-medium">${escapeHTML(userAbsence.reason)}</span>${userAbsence.details ? ` — ${escapeHTML(userAbsence.details)}` : ''}</div>` : ''}
        ${feedbackHtml}
      `;
      absenceFeedbackBox.classList.remove('hidden');
    } else {
      absenceFeedbackBox.classList.add('hidden');
      absenceFeedbackBox.replaceChildren();
    }
  }

  // Slide link
  if (slideLink) {
    const driveUrl = buildDriveFolderUrl(s.drive_folder_id);
    if (driveUrl) {
      slideLink.href = driveUrl;
      slideLink.classList.remove('hidden');
    } else {
      slideLink.classList.add('hidden');
    }
  }

  // Nội dung chuyên đề
  if (descEl) {
    descEl.textContent = s.description || 'Chưa có tóm tắt nội dung chi tiết cho chuyên đề này.';
  }

  // Khối Phòng Lab tương tác gắn ngay trong tab Bài học & Học liệu (info)
  import('./memberVisualLab.js')
    .then((m) => m.renderMemberSessionLabPanel(s))
    .catch((err) => console.warn('[MemberSessions] Lỗi render Lab panel:', err));

  // 2. Điểm danh tab cũ (nếu còn tồn tại phần tử)
  const checkinStatusEl = document.getElementById('member-detail-checkin-status');
  const pinBoxEl = document.getElementById('member-detail-pin-box');
  const pinInput = document.getElementById('member-detail-pin-input');

  if (hasAttended) {
    if (checkinStatusEl) {
      checkinStatusEl.innerHTML = '<span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-ok-soft text-ok font-semibold text-xs"><i class="fa-solid fa-check"></i> Bạn đã hoàn tất điểm danh có mặt cho buổi này</span>';
    }
    if (pinBoxEl) pinBoxEl.classList.add('hidden');
  } else if (userAbsence) {
    if (checkinStatusEl) {
      const absStatus = String(userAbsence.status || '').toLowerCase();
      const isAppr = absStatus === 'approved';
      const isRej = absStatus === 'rejected';
      const reasonMap = {
        'TRUNG_LICH_HOC': 'Trùng lịch học / Lịch thi trên lớp',
        'LY_DO_SUC_KHOE': 'Lý do sức khỏe / Bị ốm, sốt',
        'VIEC_GIA_DINH': 'Gia đình có việc đột xuất / Về quê',
        'THI_CU_DU_AN': 'Tham gia kỳ thi học thuật / Dự án',
        'LY_DO_KHAC': 'Lý do cá nhân khác'
      };
      const reasonLabel = reasonMap[userAbsence.reason] || userAbsence.reason || 'Khác';

      checkinStatusEl.innerHTML = `
        <div class="p-4 rounded-xl border ${isAppr ? 'border-teal-500/30 bg-teal-500/5' : (isRej ? 'border-err/30 bg-err-soft/50' : 'border-warn/30 bg-warn-soft/50')} text-xs space-y-2 text-left">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <span class="font-bold flex items-center gap-1.5 ${isAppr ? 'text-teal-600 dark:text-teal-400' : (isRej ? 'text-err' : 'text-warn')}">
              <i class="fa-solid ${isAppr ? 'fa-envelope-circle-check' : (isRej ? 'fa-circle-xmark' : 'fa-clock-rotate-left')}"></i>
              <span>${isAppr ? 'Đã duyệt nghỉ có phép' : (isRej ? 'Đơn xin vắng bị từ chối' : 'Đơn xin vắng đang chờ BCN duyệt')}</span>
            </span>
            ${absStatus === 'pending' ? `
              <button 
                type="button" 
                data-action="cancel-absence-request" 
                data-id="${userAbsence.id}" 
                class="text-[11px] text-err hover:underline font-mono"
              >
                <i class="fa-solid fa-trash-can mr-1"></i>Hủy đơn
              </button>
            ` : ''}
          </div>
          <div class="text-ink-muted leading-relaxed">
            <strong class="text-ink">Lý do:</strong> ${escapeHtml(reasonLabel)}
          </div>
          ${userAbsence.details ? `
            <div class="text-ink-muted leading-relaxed">
              <strong class="text-ink">Giải trình:</strong> ${escapeHtml(userAbsence.details)}
            </div>
          ` : ''}
          ${userAbsence.feedback ? `
            <div class="pt-2 border-t border-hairline text-accent font-sans">
              <strong>Phản hồi từ Mentor:</strong> ${escapeHtml(userAbsence.feedback)}
            </div>
          ` : ''}
        </div>
      `;
    }
    if (pinBoxEl) pinBoxEl.classList.add('hidden');
  } else if (isOpen) {
    if (checkinStatusEl) {
      checkinStatusEl.innerHTML = `
        <div class="space-y-2 text-left">
          <span class="text-ink-muted block">Buổi học đang mở điểm danh. Vui lòng nhập mã PIN gồm 6 số hiển thị trên máy chiếu:</span>
          <button 
            type="button" 
            data-action="open-quick-absence-modal" 
            data-id="${s.id}"
            class="text-xs text-amber-600 dark:text-amber-400 hover:underline font-medium inline-flex items-center gap-1"
          >
            <i class="fa-regular fa-paper-plane text-[10px]"></i>
            <span>Không thể tham gia? Gửi thư xin vắng mặt tại đây</span>
          </button>
        </div>
      `;
    }
    if (pinBoxEl) {
      pinBoxEl.classList.remove('hidden');
      if (pinInput) {
        pinInput.value = '';
        pinInput.disabled = false;
      }
    }
  } else {
    if (checkinStatusEl) {
      checkinStatusEl.innerHTML = '<span class="text-ink-muted italic">Buổi sinh hoạt này đã kết thúc hoặc đóng cổng điểm danh.</span>';
    }
    if (pinBoxEl) pinBoxEl.classList.add('hidden');
  }

  // 3. Khối Bài tập thực hành
  const taskBadgeEl = document.getElementById('member-detail-task-badge');
  const taskContentEl = document.getElementById('member-detail-task-content');

  const embeddedTask = Array.isArray(s.tasks) && s.tasks[0] ? s.tasks[0] : null;
  const task = allTasks.find(t => isIdEqual(t.session_id, s.id)) || (embeddedTask ? { ...embeddedTask, session_id: s.id } : null);

  if (!task) {
    if (taskBadgeEl) {
      taskBadgeEl.className = 'bht-badge bg-subtle text-ink-faint text-[10px]';
      taskBadgeEl.textContent = 'Không có bài tập';
    }
    if (taskContentEl) {
      taskContentEl.innerHTML = `
        <div class="py-8 text-center text-ink-muted italic">
          <i class="fa-solid fa-clipboard-check text-2xl text-ink-faint mb-2 block"></i>
          Buổi học này không có bài tập hoặc nhiệm vụ thực hành bắt buộc.
        </div>
      `;
    }
  } else {
    const isTaskOpen = Boolean(task.is_open);
    const sub = subs.find(item => isIdEqual(item.task_id, task.id));
    const isSubmitted = !!sub;
    const subStatus = sub ? String(sub.status || '').toLowerCase() : '';
    const subDriveUrl = sub ? buildDriveFolderUrl(sub.drive_file_id) : '';

    if (taskBadgeEl) {
      if (isSubmitted) {
        if (subStatus === 'approved') {
          taskBadgeEl.className = 'bht-badge bht-badge-ok text-[10px]';
          taskBadgeEl.textContent = 'Đã đạt';
        } else if (subStatus === 'rejected') {
          taskBadgeEl.className = 'bht-badge bht-badge-err text-[10px]';
          taskBadgeEl.textContent = 'Cần sửa lại';
        } else {
          taskBadgeEl.className = 'bht-badge bht-badge-warn text-[10px]';
          taskBadgeEl.textContent = 'Chờ duyệt';
        }
      } else {
        taskBadgeEl.className = `bht-badge ${isTaskOpen ? 'bht-badge-warn' : 'bg-subtle text-ink-faint'} text-[10px]`;
        taskBadgeEl.textContent = isTaskOpen ? 'Chưa nộp bài' : 'Hết hạn';
      }
    }

    if (taskContentEl) {
      taskContentEl.innerHTML = `
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-hairline">
            <div>
              <div class="flex items-center gap-2">
                <span class="bht-badge-mono text-xs text-accent font-bold">${task.id}</span>
                <h5 class="text-base font-bold text-ink">${escapeHtml(task.title)}</h5>
              </div>
              <p class="text-xs text-ink-muted mt-1 font-mono">
                <i class="fa-regular fa-clock mr-1"></i>Hạn nộp: <strong class="text-ink">${task.deadline ? formatSessionDateVN(task.deadline) : 'Không giới hạn'}</strong>
              </p>
            </div>

            <div class="shrink-0">
              ${isTaskOpen ? `
                <button 
                  data-action="open-submit-modal"
                  data-id="${task.id}"
                  class="bht-btn ${subStatus === 'rejected' ? 'bht-btn-danger' : 'bht-btn-primary'} bht-btn-sm"
                >
                  <i class="fa-solid ${subStatus === 'rejected' ? 'fa-rotate-left' : 'fa-cloud-arrow-up'} text-xs"></i>
                  <span>${isSubmitted ? (subStatus === 'rejected' ? 'Nộp lại bài chỉnh sửa' : 'Nộp lại bài tập') : 'Nộp bài ngay'}</span>
                </button>
              ` : `
                <span class="bht-badge bg-subtle text-ink-faint text-xs">Đã hết hạn nộp</span>
              `}
            </div>
          </div>

          ${task.description ? `
            <div class="p-4 rounded-xl bg-subtle/50 border border-hairline text-xs text-ink-muted leading-relaxed whitespace-pre-line">
              <strong class="text-ink block mb-1">Mục tiêu & Hướng dẫn làm bài:</strong>
              ${escapeHtml(task.description)}
            </div>
          ` : ''}

          ${isSubmitted ? `
            <div class="p-4 rounded-xl border border-hairline bg-surface/90 space-y-2.5 text-xs">
              <div class="flex items-center justify-between">
                <span class="font-bold text-ink flex items-center gap-2">
                  <i class="fa-solid fa-file-arrow-up text-accent"></i>
                  <span>Tập tin bài làm đã nộp:</span>
                </span>
                <span class="bht-badge ${subStatus === 'approved' ? 'bht-badge-ok' : (subStatus === 'rejected' ? 'bht-badge-err' : 'bht-badge-warn')} text-xs">
                  ${subStatus === 'approved' ? 'Đã duyệt đạt' : (subStatus === 'rejected' ? 'Cần chỉnh sửa' : 'Đang chờ Admin duyệt')}
                </span>
              </div>
              <div class="font-mono text-accent text-xs bg-subtle px-3 py-2 rounded-lg flex items-center justify-between gap-2">
                <span class="truncate"><i class="fa-solid fa-file-code mr-1.5"></i>${escapeHtml(sub.file_name || 'Tập tin')}</span>
                ${subDriveUrl ? `<a href="${escapeHtml(subDriveUrl)}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-accent hover:underline shrink-0"><i class="fa-solid fa-arrow-up-right-from-square mr-1"></i>Drive</a>` : ''}
              </div>
              ${sub.feedback ? `
                <div class="mt-2.5 bht-mentor-feedback text-xs">
                  <div class="flex items-center gap-1.5 text-accent font-bold mb-1">
                    <i class="fa-solid fa-graduation-cap"></i>
                    <span>Nhận xét & Góp ý từ Ban Chuyên Môn / Mentor:</span>
                  </div>
                  <p class="text-ink leading-relaxed whitespace-pre-line">${escapeHtml(sub.feedback)}</p>
                </div>
              ` : `
                <div class="mt-2 p-2.5 rounded-lg bg-subtle/50 border border-hairline text-[11px] text-ink-faint flex items-center gap-1.5">
                  <i class="fa-solid fa-clock-rotate-left"></i>
                  <span>Bài nộp đang chờ Mentor/Admin xem xét và đánh giá.</span>
                </div>
              `}
            </div>
          ` : ''}
        </div>
      `;
    }
  }

  // Mở tab hiện tại (giữ nguyên hash vừa đẩy ở trên, không ghi đè lại)
  switchMemberSessionSubTab(currentMemberSessionSubTab || 'info', false);
  if (currentMemberSessionSubTab === 'quiz') {
    const quizSection = document.getElementById('member-subtab-quiz-content') || document.getElementById('btn-member-subtab-quiz');
    if (quizSection) quizSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// Alias tương thích ngược
export const openMemberSessionDetailModal = openMemberSessionDetail;
export const closeMemberSessionDetailModal = backToMemberSessionsList;

/**
 * Quay lại danh sách tất cả buổi học của Thành viên
 */
export function backToMemberSessionsList() {
  const detailSection = document.getElementById('member-tab-session-detail');
  if (detailSection) detailSection.classList.add('hidden');

  switchMemberTab(previousMemberTab || 'dashboard');
  currentMemberDetailSessionId = null;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/**
 * Chuyển sub-tab trong màn hình Chi tiết Buổi học của Thành viên
 * @param {'info'|'task'|'quiz'} tab
 */
export function switchMemberSessionSubTab(tab, updateHash = true) {
  const tabs = ['info', 'task', 'quiz'];
  const prevIdx = tabs.indexOf(currentMemberSessionSubTab);
  const targetTab = tabs.includes(tab) ? tab : 'info';
  const nextIdx = tabs.indexOf(targetTab);
  const slideDir = prevIdx === -1 || prevIdx === nextIdx ? 'up' : (nextIdx > prevIdx ? 'right' : 'left');
  currentMemberSessionSubTab = targetTab;

  if (updateHash && currentMemberDetailSessionId && typeof window !== 'undefined' && typeof history !== 'undefined') {
    const targetHash = `#sessions/${currentMemberDetailSessionId}${targetTab !== 'info' ? '/' + targetTab : ''}`;
    if (window.location.hash !== targetHash) {
      history.replaceState(null, '', targetHash);
    }
  }

  let activeSubPanel = null;
  let activeSubBtn = null;
  tabs.forEach(t => {
    const content = document.getElementById('member-subtab-' + t + '-content');
    const btn = document.getElementById('btn-member-subtab-' + t);
    if (content) {
      content.classList.toggle('hidden', t !== targetTab);
      if (t === targetTab) activeSubPanel = content;
    }
    if (btn) {
      if (t === targetTab) {
        btn.className = 'px-3.5 py-2 rounded-lg font-semibold text-accent bg-accent-soft border border-hairline flex items-center gap-2 shrink-0 transition-all';
        activeSubBtn = btn;
      } else {
        btn.className = 'px-3.5 py-2 rounded-lg font-medium text-ink-muted hover:text-ink flex items-center gap-2 shrink-0 transition-all';
      }
    }
  });

  if (activeSubPanel) animateTabEnter(activeSubPanel, slideDir);
  if (activeSubBtn) scrollSubTabIntoView(activeSubBtn);

  // Tự động tải dữ liệu trắc nghiệm khi mở tab Quiz (nạp lười)
  if (targetTab === 'quiz' && currentMemberDetailSessionId) {
    import('./memberQuiz.js').then(q => q.loadMemberQuiz(currentMemberDetailSessionId)).catch(() => {});
  }
}

/**
 * Xử lý Điểm danh trực tiếp từ Sub-view Chi tiết
 */
export async function handleCheckInFromDetail() {
  const pinInput = document.getElementById('member-detail-pin-input');
  const pin = pinInput ? pinInput.value.trim() : '';

  if (!/^\d{6}$/.test(pin)) {
    showToast('Mã PIN điểm danh phải gồm đúng 6 chữ số!', 'warning');
    if (pinInput) pinInput.focus();
    return;
  }

  const btn = document.getElementById('btn-member-detail-checkin');
  if (btn) setButtonLoading(btn, true);
  if (pinInput) pinInput.disabled = true;

  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || '';

  try {
    const res = await callApi('checkInAttendance', {
      pin_code: pin,
      session_id: currentMemberDetailSessionId,
      mssv: mssv
    });

    if (btn) setButtonLoading(btn, false);
    if (pinInput) pinInput.disabled = false;

    if (res && res.success) {
      applyCheckinResponseToAppState(res, mssv, currentMemberDetailSessionId);
      showToast(res.message || 'Điểm danh thành công!', 'success');
      // Tải lại dữ liệu và làm mới modal
      await loadMemberData(true);
      if (currentMemberDetailSessionId) {
        openMemberSessionDetailModal(currentMemberDetailSessionId);
      }
    } else {
      showToast((res && res.message) ? res.message : 'Điểm danh không thành công!', 'error');
      if (pinInput) pinInput.focus();
    }
  } catch (err) {
    if (btn) setButtonLoading(btn, false);
    if (pinInput) pinInput.disabled = false;
    showToast('Lỗi điểm danh: ' + (err.message || err.toString()), 'error');
  }
}

/**
 * Xử lý điểm danh nhanh bằng mã PIN 6 số
 */
export async function handleQuickAttendance(e) {
  if (e && e.preventDefault) e.preventDefault();

  const pinInput = document.getElementById('input-attendance-pin');
  const pin = pinInput ? pinInput.value.trim() : '';

  if (!/^\d{6}$/.test(pin)) {
    showToast('Mã PIN điểm danh phải gồm đúng 6 chữ số!', 'warning');
    if (pinInput) pinInput.focus();
    return;
  }

  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || '';
  const btn = document.getElementById('btn-attendance-submit');

  if (btn) setButtonLoading(btn, true);
  if (pinInput) pinInput.disabled = true;

  try {
    const res = await callApi('checkInAttendance', {
      pin_code: pin,
      mssv: mssv
    });

    if (btn) setButtonLoading(btn, false);
    if (pinInput) pinInput.disabled = false;

    if (res && res.success) {
      applyCheckinResponseToAppState(res, mssv, null);
      showToast(res.message, 'success');
      if (pinInput) pinInput.value = '';
      refreshMemberData();
    } else {
      showToast((res && res.message) ? res.message : 'Điểm danh không thành công!', 'error');
      if (pinInput) pinInput.focus();
    }
  } catch (err) {
    if (btn) setButtonLoading(btn, false);
    if (pinInput) pinInput.disabled = false;
    showToast('Lỗi điểm danh: ' + (err.message || err.toString()), 'error');
  }
}

/**
 * Mở Modal Popup Nhập PIN Điểm Danh Nhanh Cho Thành Viên
 * @param {string} sessionId
 */
export function openQuickPinModal(sessionId) {
  const modal = document.getElementById('modal-member-quick-pin');
  if (!modal) return;

  const s = (appState.attendance || []).find(item => isIdEqual(item.id, sessionId));
  if (!s) {
    showToast('Không tìm thấy thông tin buổi học!', 'error');
    return;
  }

  const idEl = document.getElementById('quick-pin-session-id');
  const titleEl = document.getElementById('quick-pin-session-title');
  const pinInput = document.getElementById('quick-pin-input-code');

  if (idEl) idEl.textContent = s.id;
  if (titleEl) titleEl.textContent = s.title || 'Chuyên đề học thuật';
  if (pinInput) {
    pinInput.value = '';
    pinInput.disabled = false;
    setTimeout(() => pinInput.focus(), 100);
  }

  modal.dataset.sessionId = s.id;
  modal.classList.remove('hidden');
}

/**
 * Đóng Modal Popup Nhập PIN Điểm Danh Nhanh Cho Thành Viên
 */
export function closeQuickPinModal() {
  const modal = document.getElementById('modal-member-quick-pin');
  if (modal) modal.classList.add('hidden');
}

/**
 * Xử lý xác nhận điểm danh từ Quick PIN Modal
 */
export async function handleSubmitQuickPinModal(e) {
  if (e && e.preventDefault) e.preventDefault();

  const pinInput = document.getElementById('quick-pin-input-code');
  const pin = pinInput ? pinInput.value.trim() : '';

  clearFormError('form-quick-pin-modal');

  if (!/^\d{6}$/.test(pin)) {
    showFormError('form-quick-pin-modal', 'Mã PIN điểm danh phải gồm đúng 6 chữ số!', pinInput);
    return;
  }

  const modal = document.getElementById('modal-member-quick-pin');
  const sessionId = modal ? modal.dataset.sessionId : null;
  const btn = document.getElementById('btn-submit-quick-pin-modal');
  const user = getCurrentMemberUser();
  const mssv = (user && user.mssv) || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || '';

  if (btn) setButtonLoading(btn, true);
  if (pinInput) pinInput.disabled = true;

  try {
    const res = await callApi('checkInAttendance', {
      pin_code: pin,
      mssv: mssv,
      session_id: sessionId
    });

    if (btn) setButtonLoading(btn, false);
    if (pinInput) pinInput.disabled = false;

    if (res && res.success) {
      applyCheckinResponseToAppState(res, mssv, sessionId);
      showToast(res.message || 'Điểm danh thành công!', 'success');
      closeQuickPinModal();
      await loadMemberData(true, true);
    } else {
      showFormError('form-quick-pin-modal', (res && res.message) ? res.message : 'Mã PIN không đúng hoặc buổi học đã đóng!', pinInput);
      if (pinInput) {
        pinInput.value = '';
        pinInput.focus();
      }
    }
  } catch (err) {
    if (btn) setButtonLoading(btn, false);
    if (pinInput) pinInput.disabled = false;
    showFormError('form-quick-pin-modal', 'Lỗi điểm danh: ' + (err.message || err.toString()), pinInput);
  }
}

/**
 * Mở Modal Popup Gửi Thư Xin Vắng Mặt Nhanh Cho Thành Viên
 * @param {string} sessionId
 */
export function openQuickAbsenceModal(sessionId) {
  const modal = document.getElementById('modal-member-quick-absence');
  if (!modal) return;

  const s = (appState.attendance || []).find(item => isIdEqual(item.id, sessionId));
  if (!s) {
    showToast('Không tìm thấy thông tin buổi sinh hoạt!', 'error');
    return;
  }

  // 1. Chặn nếu buổi học đã kết thúc
  const isClosed = !s.is_open;
  if (isClosed) {
    showToast('Buổi sinh hoạt này đã kết thúc, không thể gửi đơn xin vắng mặt!', 'warning');
    return;
  }

  // 2. Chặn nếu sinh viên đã điểm danh có mặt
  const user = getCurrentMemberUser();
  const cleanMssv = String(user.mssv || '').trim().toUpperCase();
  if (isMemberAttendedSession(s, cleanMssv)) {
    showToast('Bạn đã điểm danh có mặt trong buổi học này, không thể nộp đơn xin vắng!', 'warning');
    return;
  }

  // 3. Chặn nếu sinh viên đã có đơn xin vắng đang có hiệu lực
  const allAbs = appState.absences || [];
  const existingAbs = allAbs.find(a =>
    isIdEqual(a.session_id, s.id) &&
    String(a.mssv || '').trim().toUpperCase() === cleanMssv &&
    String(a.status || '').toLowerCase() !== 'cancelled'
  );
  if (existingAbs) {
    const isApproved = String(existingAbs.status || '').toLowerCase() === 'approved';
    showToast(isApproved ? 'Đơn xin vắng của bạn đã được phê duyệt cho buổi học này!' : 'Bạn đã gửi đơn xin vắng và đang chờ Ban tổ chức duyệt!', 'info');
    return;
  }

  const titleEl = document.getElementById('quick-absence-session-title');
  const dateEl = document.getElementById('quick-absence-session-date');
  const roomEl = document.getElementById('quick-absence-session-room');
  const detailInput = document.getElementById('quick-absence-detail-input');
  const proofInput = document.getElementById('quick-absence-proof-input');
  const reasonSelect = document.getElementById('quick-absence-reason-select');

  if (titleEl) titleEl.textContent = s.title || 'Chuyên đề học thuật';
  if (dateEl) dateEl.innerHTML = `<i class="fa-regular fa-calendar-check mr-1 text-accent"></i>${formatSessionDateVN(s.session_date)}`;
  if (roomEl) roomEl.innerHTML = `<i class="fa-solid fa-location-dot mr-1 text-rose-500"></i>${escapeHtml(s.location || 'Lab CNTT')}`;

  if (detailInput) {
    detailInput.value = '';
    detailInput.disabled = false;
  }
  if (proofInput) {
    proofInput.value = '';
    proofInput.disabled = false;
  }
  if (reasonSelect) {
    reasonSelect.selectedIndex = 0;
    reasonSelect.disabled = false;
  }

  clearFormError('form-quick-absence-modal');

  modal.dataset.sessionId = s.id;
  modal.classList.remove('hidden');
  setTimeout(() => { if (detailInput) detailInput.focus(); }, 100);
}

/**
 * Đóng Modal Popup Gửi Thư Xin Vắng Mặt Cho Thành Viên
 */
export function closeQuickAbsenceModal() {
  const modal = document.getElementById('modal-member-quick-absence');
  if (modal) modal.classList.add('hidden');
}

/**
 * Xử lý gửi thư xin vắng mặt từ Quick Absence Modal
 */
export async function handleSubmitQuickAbsenceModal(e) {
  if (e && e.preventDefault) e.preventDefault();

  const modal = document.getElementById('modal-member-quick-absence');
  const sessionId = modal ? modal.dataset.sessionId : null;
  if (!sessionId) {
    showToast('Thiếu thông tin buổi sinh hoạt!', 'error');
    return;
  }

  const reasonSelect = document.getElementById('quick-absence-reason-select');
  const detailInput = document.getElementById('quick-absence-detail-input');
  const proofInput = document.getElementById('quick-absence-proof-input');

  const reason = reasonSelect ? reasonSelect.value.trim() : 'LY_DO_KHAC';
  const details = detailInput ? detailInput.value.trim() : '';
  const evidenceLink = proofInput ? proofInput.value.trim() : '';

  clearFormError('form-quick-absence-modal');

  if (!details) {
    showFormError('form-quick-absence-modal', 'Vui lòng giải trình lý do xin vắng mặt cụ thể!', detailInput);
    if (detailInput) detailInput.focus();
    return;
  }

  const btn = document.getElementById('btn-submit-quick-absence-modal');
  const user = getCurrentMemberUser();

  if (btn) setButtonLoading(btn, true);
  if (detailInput) detailInput.disabled = true;
  if (reasonSelect) reasonSelect.disabled = true;
  if (proofInput) proofInput.disabled = true;

  try {
    const res = await callApi('submitAbsenceRequest', {
      session_id: sessionId,
      mssv: user.mssv,
      reason: reason,
      details: details,
      evidence_link: evidenceLink
    });

    if (res && res.success) {
      showToast(res.message || 'Đã gửi thư xin vắng mặt thành công!', 'success');
      closeQuickAbsenceModal();
      await loadMemberData(true, true);
      if (currentMemberDetailSessionId && isIdEqual(currentMemberDetailSessionId, sessionId)) {
        openMemberSessionDetail(sessionId, false);
      }
    } else {
      showFormError('form-quick-absence-modal', (res && res.message) ? res.message : 'Gửi thư không thành công!', detailInput);
    }
  } catch (err) {
    showFormError('form-quick-absence-modal', 'Lỗi gửi thư: ' + (err.message || err.toString()), detailInput);
  } finally {
    if (btn) setButtonLoading(btn, false);
    if (detailInput) detailInput.disabled = false;
    if (reasonSelect) reasonSelect.disabled = false;
    if (proofInput) proofInput.disabled = false;
  }
}

/**
 * Xử lý hủy đơn xin vắng mặt (khi đang ở trạng thái Pending)
 * @param {string} absenceId
 * @param {HTMLElement} [buttonEl=null]
 */
export async function handleCancelAbsenceRequest(absenceId, buttonEl = null) {
  if (!absenceId) return;
  if (!confirm('Bạn có chắc chắn muốn hủy đơn xin vắng mặt này không?')) return;

  const btn = buttonEl || (typeof window !== 'undefined' && window.event && window.event.target ? window.event.target.closest('button') : null);
  if (btn) setButtonLoading(btn, true);

  const user = getCurrentMemberUser();
  try {
    const res = await callApi('cancelAbsenceRequest', {
      id: absenceId,
      mssv: user.mssv
    });

    if (res && res.success) {
      showToast(res.message || 'Đã hủy đơn xin vắng thành công!', 'success');
      await loadMemberData(true, true);
      if (currentMemberDetailSessionId) {
        openMemberSessionDetail(currentMemberDetailSessionId, false);
      }
    } else {
      showToast((res && res.message) ? res.message : 'Không thể hủy đơn!', 'error');
    }
  } catch (err) {
    showToast('Lỗi hủy đơn: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}
