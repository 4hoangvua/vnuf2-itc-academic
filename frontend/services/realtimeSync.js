// ====================================================================
// ĐỒNG BỘ DỮ LIỆU TỰ ĐỘNG (SUPABASE REALTIME POSTGRES_CHANGES + VISIBILITY)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// 1. Mở 1 kênh Realtime duy nhất lắng nghe INSERT/UPDATE/DELETE trên 7 bảng nóng:
//    attendance_sessions, quizzes, tasks, session_attendees, submissions,
//    absence_requests, quiz_results.
// 2. Khi có thay đổi: xóa key cache liên quan, refetch dữ liệu mới, cập nhật store.js
//    và hiển thị Toast có chọn lọc (tránh spam khi cả lớp điểm danh/nộp bài cùng lúc,
//    tôn trọng Zen Focus khi đang thi).
// 3. Tự động refetch khi quay lại tab (visibilitychange > 30 giây).
// 4. Dọn dẹp triệt để unsubscribe() khi đăng xuất.
// ====================================================================

import { callApi, getSupabaseClient, getSupabaseJwt, isMockMode, invalidateCache } from './api.js';
import { appState, isDataEqual } from '../modules/store.js';
import { showToast, isIdEqual } from '../utils/dom.js';

const REALTIME_CHANNEL_NAME = 'bht-hot-tables-sync';
const VISIBILITY_STALE_MS = 30 * 1000;
const VISIBILITY_STALE_CONNECTED_MS = 3 * 60 * 1000;

let activeChannel = null;
let activeClient = null;
let visibilityHandler = null;
let lastSyncTimestamp = 0;
let isRealtimeSubscribed = false;
let isPausedForLiveRoom = false;
const debounceTimers = new Map();

/**
 * Đánh dấu thời điểm vừa đồng bộ dữ liệu thành công (dùng cho cooldown 30s của visibilitychange)
 */
export function markDataSynced() {
  lastSyncTimestamp = Date.now();
}

/**
 * Kiểm tra xem giao diện hiện tại có đang ở chế độ Thành viên hay không
 */
function isMemberContext() {
  const isViewingAs = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('bht_viewing_as_member');
  const role = String((appState.user && appState.user.role) || '').trim().toLowerCase();
  return Boolean(isViewingAs || role === 'member');
}

/**
 * Kiểm tra xem người dùng có đang mở modal / drawer nhập liệu hay không
 */
function hasOpenInputModal() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return false;
  return Boolean(document.querySelector(
    '.bht-modal.active, .bht-drawer.active, #modal-submit-task:not(.hidden), #modal-absence:not(.hidden), #modal-create-session:not(.hidden), #modal-edit-session:not(.hidden)'
  ));
}

function scheduleDebounced(key, delayMs, fn) {
  if (debounceTimers.has(key)) {
    clearTimeout(debounceTimers.get(key));
  }
  const timer = setTimeout(() => {
    debounceTimers.delete(key);
    fn();
  }, delayMs);
  debounceTimers.set(key, timer);
}

/**
 * Xử lý sự kiện postgres_changes cho bảng attendance_sessions
 */
async function handleSessionPostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE') return;

  const newRow = payload.new || {};
  const oldRow = payload.old || {};

  invalidateCache(['getAttendanceSessions', 'getAppInitData']);

  if (isMemberContext() && newRow.is_open === true && (eventType === 'INSERT' || oldRow.is_open !== true)) {
    const title = newRow.title ? ` (${newRow.title})` : '';
    showToast(`📢 Điểm danh buổi học đã mở${title}! Hãy nhập mã PIN ngay.`, 'info');
  }

  scheduleDebounced('attendance_sessions', 250, async () => {
    if (appState._isTakingMemberQuiz || appState._isArenaConnected) return;
    const isMember = isMemberContext();
    if (isMember) {
      const [res, memberMod, memberSessMod] = await Promise.all([
        callApi('getAttendanceSessions', {}, { skipCache: true }),
        import('../modules/member.js'),
        import('../modules/member/memberSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextList = res.data || [];
      if (!isDataEqual(appState.attendance, nextList)) {
        appState.attendance = nextList;
      }
      markDataSynced();
      memberMod.renderMemberDashboard();
      if (memberSessMod.currentMemberDetailSessionId && isIdEqual(memberSessMod.currentMemberDetailSessionId, newRow.id)) {
        memberSessMod.openMemberSessionDetail(memberSessMod.currentMemberDetailSessionId, false);
      }
    } else {
      const [res, adminSessMod] = await Promise.all([
        callApi('getAttendanceSessions', {}, { skipCache: true }),
        import('../modules/admin/adminSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextList = res.data || [];
      if (!isDataEqual(appState.attendance, nextList)) {
        appState.attendance = nextList;
      }
      markDataSynced();
      adminSessMod.renderAdminAttendanceGrid();
      if (adminSessMod.currentAdminActiveSessionId && isIdEqual(adminSessMod.currentAdminActiveSessionId, newRow.id)) {
        adminSessMod.openAdminSessionDetail(adminSessMod.currentAdminActiveSessionId, false);
      }
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho bảng quizzes
 */
async function handleQuizPostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE') return;

  const newRow = payload.new || {};
  const oldRow = payload.old || {};

  invalidateCache(['getQuizBySession', 'getQuizResultsBySession']);

  if (isMemberContext() && newRow.status === 'open' && (eventType === 'INSERT' || oldRow.status !== 'open')) {
    const title = newRow.title ? `: ${newRow.title}` : '';
    showToast(`⚡ Đề trắc nghiệm mới đã mở${title}! Vào làm bài ngay.`, 'info');
  }

  scheduleDebounced('quizzes', 250, async () => {
    markDataSynced();
    const quizMod = await import('../modules/member/memberQuiz.js');
    if (quizMod.isTakingMemberQuiz || (quizMod.isMemberInRealtimeArena && quizMod.isMemberInRealtimeArena())) return;

    if (isMemberContext()) {
      const memberSessMod = await import('../modules/member/memberSessions.js');
      if (memberSessMod.currentMemberDetailSessionId &&
          (!newRow.session_id || isIdEqual(memberSessMod.currentMemberDetailSessionId, newRow.session_id))) {
        quizMod.loadMemberQuiz(memberSessMod.currentMemberDetailSessionId);
      }
    } else {
      const adminSessMod = await import('../modules/admin/adminSessions.js');
      const adminQuizMod = await import('../modules/admin/adminQuiz.js');
      if (adminSessMod.currentAdminActiveSessionId &&
          (!newRow.session_id || isIdEqual(adminSessMod.currentAdminActiveSessionId, newRow.session_id))) {
        adminQuizMod.loadAdminQuiz(adminSessMod.currentAdminActiveSessionId);
      }
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho bảng tasks
 */
async function handleTaskPostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE') return;

  const newRow = payload.new || {};
  const oldRow = payload.old || {};

  invalidateCache(['getAllTasks', 'getAttendanceSessions', 'getAppInitData']);

  if (isMemberContext() && newRow.is_open === true && (eventType === 'INSERT' || oldRow.is_open !== true)) {
    const title = newRow.title ? `: ${newRow.title}` : '';
    showToast(`📝 Có bài tập mới${title}!`, 'info');
  }

  scheduleDebounced('tasks', 250, async () => {
    const res = await callApi('getAllTasks', {}, { skipCache: true });
    if (!res || !res.success) return;

    const nextTasks = res.data || [];
    if (!isDataEqual(appState.tasks, nextTasks)) {
      appState.tasks = nextTasks;
    }
    markDataSynced();

    const quizMod = await import('../modules/member/memberQuiz.js');
    if (quizMod.isTakingMemberQuiz || (quizMod.isMemberInRealtimeArena && quizMod.isMemberInRealtimeArena())) return;

    if (isMemberContext()) {
      const [memberMod, memberSessMod] = await Promise.all([
        import('../modules/member.js'),
        import('../modules/member/memberSessions.js')
      ]);
      memberMod.renderMemberDashboard();
      if (memberSessMod.currentMemberDetailSessionId) {
        memberSessMod.openMemberSessionDetail(memberSessMod.currentMemberDetailSessionId, false);
      }
    } else {
      const [adminMod, adminSessMod] = await Promise.all([
        import('../modules/admin.js'),
        import('../modules/admin/adminSessions.js')
      ]);
      adminSessMod.renderAdminTasksGrid();
      adminMod.updateAdminStats();
      if (adminSessMod.currentAdminActiveSessionId) {
        adminSessMod.openAdminSessionDetail(adminSessMod.currentAdminActiveSessionId, false);
      }
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho bảng session_attendees (Member điểm danh -> Admin thấy ngay)
 */
async function handleAttendeePostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE' && eventType !== 'DELETE') return;

  const row = (eventType === 'DELETE' ? payload.old : payload.new) || {};
  const isMember = isMemberContext();
  const myMssv = String((appState.user && appState.user.mssv) || '').trim().toUpperCase();
  const rowMssv = String(row.mssv || '').trim().toUpperCase();

  // Chống Thundering Herd: Member không tự fetch lại toàn bộ danh sách nếu sự kiện thuộc về MSSV khác
  if (isMember && rowMssv && myMssv && rowMssv !== myMssv) return;

  invalidateCache(['getAttendanceSessions', 'getSessionAttendees', 'getAppInitData']);

  scheduleDebounced('session_attendees', 400, async () => {
    if (appState._isTakingMemberQuiz || appState._isArenaConnected) return;
    if (isMemberContext()) {
      const [res, memberMod, memberSessMod] = await Promise.all([
        callApi('getAttendanceSessions', {}, { skipCache: true }),
        import('../modules/member.js'),
        import('../modules/member/memberSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextList = res.data || [];
      if (!isDataEqual(appState.attendance, nextList)) {
        appState.attendance = nextList;
      }
      markDataSynced();
      memberMod.renderMemberDashboard();
      if (memberSessMod.currentMemberDetailSessionId &&
          (!row.session_id || isIdEqual(memberSessMod.currentMemberDetailSessionId, row.session_id))) {
        memberSessMod.openMemberSessionDetail(memberSessMod.currentMemberDetailSessionId, false);
      }
    } else {
      const [res, adminMod, adminSessMod] = await Promise.all([
        callApi('getAttendanceSessions', {}, { skipCache: true }),
        import('../modules/admin.js'),
        import('../modules/admin/adminSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextList = res.data || [];
      if (!isDataEqual(appState.attendance, nextList)) {
        appState.attendance = nextList;
      }
      markDataSynced();
      adminSessMod.renderAdminAttendanceGrid();
      adminMod.updateAdminStats();
      if (adminSessMod.currentAdminActiveSessionId &&
          (!row.session_id || isIdEqual(adminSessMod.currentAdminActiveSessionId, row.session_id))) {
        adminSessMod.openAdminSessionDetail(adminSessMod.currentAdminActiveSessionId, false);
      }
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho bảng submissions (Nộp bài, cập nhật link Drive, duyệt bài)
 */
async function handleSubmissionPostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE' && eventType !== 'DELETE') return;

  const newRow = payload.new || {};
  const oldRow = payload.old || {};
  const myMssv = String((appState.user && appState.user.mssv) || '').trim().toUpperCase();
  const rowMssv = String((newRow.mssv || oldRow.mssv) || '').trim().toUpperCase();

  const isMember = isMemberContext();
  if (isMember && rowMssv && myMssv && rowMssv !== myMssv) return;

  invalidateCache(['getAllSubmissions', 'getMemberSubmissions', 'getAllTasks']);

  if (isMember && eventType === 'UPDATE' && myMssv && rowMssv === myMssv && oldRow.status !== newRow.status) {
    if (newRow.status === 'approved') {
      showToast('🎉 Bài nộp của bạn đã được Admin duyệt Đạt!', 'success');
    } else if (newRow.status === 'rejected') {
      showToast('⚠️ Bài nộp cần chỉnh sửa lại. Hãy xem nhận xét từ Admin!', 'warning');
    }
  }

  scheduleDebounced('submissions', 400, async () => {
    if (appState._isTakingMemberQuiz || appState._isArenaConnected) return;

    if (isMemberContext()) {
      const [res, memberMod, memberSessMod] = await Promise.all([
        callApi('getMemberSubmissions', myMssv ? { mssv: myMssv } : {}, { skipCache: true }),
        import('../modules/member.js'),
        import('../modules/member/memberSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextSubs = res.data || [];
      if (!isDataEqual(appState.submissions, nextSubs)) {
        appState.submissions = nextSubs;
      }
      markDataSynced();
      memberMod.renderMemberDashboard();
      if (memberSessMod.currentMemberDetailSessionId) {
        memberSessMod.openMemberSessionDetail(memberSessMod.currentMemberDetailSessionId, false);
      }
    } else {
      const [res, adminMod, adminSubMod, adminSessMod] = await Promise.all([
        callApi('getAllSubmissions', {}, { skipCache: true }),
        import('../modules/admin.js'),
        import('../modules/admin/adminSubmissions.js'),
        import('../modules/admin/adminSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextSubs = res.data || [];
      if (!isDataEqual(appState.submissions, nextSubs)) {
        appState.submissions = nextSubs;
      }
      markDataSynced();
      adminSubMod.renderAdminSubmissionsTable();
      adminMod.updateAdminStats();
      if (adminSessMod.currentAdminActiveSessionId) {
        adminSessMod.openAdminSessionDetail(adminSessMod.currentAdminActiveSessionId, false);
      }
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho bảng absence_requests (Đơn xin vắng mặt)
 */
async function handleAbsencePostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE' && eventType !== 'DELETE') return;

  const newRow = payload.new || {};
  const oldRow = payload.old || {};
  const myMssv = String((appState.user && appState.user.mssv) || '').trim().toUpperCase();
  const rowMssv = String((newRow.mssv || oldRow.mssv) || '').trim().toUpperCase();

  const isMember = isMemberContext();
  if (isMember && rowMssv && myMssv && rowMssv !== myMssv) return;

  invalidateCache(['getAllAbsenceRequests', 'getMemberAbsenceRequests', 'getAttendanceSessions', 'getAppInitData']);

  if (isMember && eventType === 'UPDATE' && myMssv && rowMssv === myMssv && oldRow.status !== newRow.status) {
    if (newRow.status === 'approved') {
      showToast('✅ Đơn xin vắng của bạn đã được duyệt!', 'success');
    } else if (newRow.status === 'rejected') {
      showToast('❌ Đơn xin vắng của bạn đã bị từ chối.', 'warning');
    }
  }

  scheduleDebounced('absence_requests', 400, async () => {
    if (appState._isTakingMemberQuiz || appState._isArenaConnected) return;

    if (isMemberContext()) {
      const [res, memberMod, memberSessMod] = await Promise.all([
        callApi('getMemberAbsenceRequests', myMssv ? { mssv: myMssv } : {}, { skipCache: true }),
        import('../modules/member.js'),
        import('../modules/member/memberSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextAbs = res.data || [];
      if (!isDataEqual(appState.absences, nextAbs)) {
        appState.absences = nextAbs;
      }
      markDataSynced();
      memberMod.renderMemberDashboard();
      if (memberSessMod.currentMemberDetailSessionId) {
        memberSessMod.openMemberSessionDetail(memberSessMod.currentMemberDetailSessionId, false);
      }
    } else {
      const [res, adminMod, adminSessMod] = await Promise.all([
        callApi('getAllAbsenceRequests', {}, { skipCache: true }),
        import('../modules/admin.js'),
        import('../modules/admin/adminSessions.js')
      ]);
      if (!res || !res.success) return;
      const nextAbs = res.data || [];
      if (!isDataEqual(appState.absences, nextAbs)) {
        appState.absences = nextAbs;
      }
      markDataSynced();
      adminSessMod.renderAdminAttendanceGrid();
      adminMod.updateAdminStats();
      if (adminSessMod.currentAdminActiveSessionId) {
        adminSessMod.openAdminSessionDetail(adminSessMod.currentAdminActiveSessionId, false);
      }
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho bảng quiz_results (Kết quả thi chính thức)
 */
async function handleQuizResultPostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE') return;

  const newRow = payload.new || {};
  if (newRow.is_official === false) return;

  invalidateCache(['getQuizResultsBySession', 'getLeaderboard']);

  scheduleDebounced('quiz_results', 400, async () => {
    markDataSynced();
    if (!isMemberContext()) {
      const [adminSessMod, adminQuizMod] = await Promise.all([
        import('../modules/admin/adminSessions.js'),
        import('../modules/admin/adminQuiz.js')
      ]);
      if (adminSessMod.currentAdminActiveSessionId) {
        adminQuizMod.loadAdminQuiz(adminSessMod.currentAdminActiveSessionId);
      }
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho bảng realtime_quiz_rooms (Mở/kết thúc Đấu trường)
 */
async function handleArenaRoomPostgresChange(payload) {
  const eventType = payload && payload.eventType;
  if (eventType !== 'INSERT' && eventType !== 'UPDATE') return;

  const newRow = payload.new || {};
  const oldRow = payload.old || {};
  const newStatus = String(newRow.status || '').toLowerCase();
  const oldStatus = String(oldRow.status || '').toLowerCase();
  const isNowLive = newStatus === 'waiting' || newStatus === 'in_progress';
  const wasLive = oldStatus === 'waiting' || oldStatus === 'in_progress';

  invalidateCache(['getMemberArenaRooms']);

  if (isMemberContext() && isNowLive && (eventType === 'INSERT' || !wasLive)) {
    showToast('🎮 Đấu trường Trắc nghiệm đang mở! Nhấn chuông thông báo hoặc vào tab Quiz để thi ngay.', 'info');
  }

  scheduleDebounced('realtime_quiz_rooms', 250, async () => {
    const res = await callApi('getMemberArenaRooms', {}, { skipCache: true });
    if (!res || !res.success) return;

    const nextRooms = res.data || [];
    if (!isDataEqual(appState.arenaRooms, nextRooms)) {
      appState.arenaRooms = nextRooms;
    }
    markDataSynced();

    if (isMemberContext()) {
      const memberMod = await import('../modules/member.js');
      memberMod.renderMemberNotificationsUI();
    }
  });
}

/**
 * Xử lý sự kiện postgres_changes cho system_configs (config_key=eq.birthday_2512_live_state)
 * Giúp Member đứng ngoài Dashboard nhận ngay khi Admin mở Phòng 25/12 mà không cần F5
 */
async function handleBirthdayStatePostgresChange(payload) {
  const row = payload && payload.new;
  if (!row || row.config_key !== 'birthday_2512_live_state') return;

  let val = row.config_value;
  if (typeof val === 'string') {
    try { val = JSON.parse(val); } catch (_) { val = null; }
  }
  if (!val || typeof val !== 'object') return;

  const prevStatus = String((appState.birthdayLiveState && appState.birthdayLiveState.room_status) || 'closed');
  const nextStatus = String(val.room_status || 'closed');
  appState.birthdayLiveState = val;
  invalidateCache(['getBirthdayLiveState']);

  if (!isMemberContext()) return;

  // Cập nhật ngay banner 25/12 trên Dashboard Member
  const curUser = appState.user;
  if (curUser) {
    import('../modules/gift2010.js')
      .then((g) => {
        const targetEl = document.getElementById('member-oct20-banner-container');
        if (targetEl && typeof g.renderGift2010Banner === 'function') {
          targetEl.innerHTML = g.renderGift2010Banner(curUser);
        }
      })
      .catch(() => {});
  }

  // Nếu Admin vừa mở phòng (closed -> open_wishes / lighting)
  const isNowOpen = nextStatus === 'open_wishes' || nextStatus === 'lighting';
  if (prevStatus === 'closed' && isNowOpen) {
    const rawHash = typeof window !== 'undefined'
      ? String(window.location.hash || '').trim().toLowerCase().replace(/^#\/?/, '').replace(/\/+$/, '')
      : '';
    const hasBirthdayRoute = rawHash === 'birthday-2512'
      || (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('bht_pending_hash') === '#birthday-2512');

    if (hasBirthdayRoute) {
      import('../modules/birthday2512Live.js')
        .then((m) => m.openBirthdayLiveRoom && m.openBirthdayLiveRoom())
        .catch(() => {});
    } else if (!appState._isTakingMemberQuiz && !appState._isArenaConnected) {
      showToast('Phòng Nghi Thức Sinh Nhật 25/12 vừa mở! Nhấn vào banner để tham gia ngay.', 'info');
    }
  }
}

/**
 * Tạm dừng kênh nền khi Member vào Phòng Live 25/12 (giảm 50% tổng số Realtime channels trên Free Tier)
 */
export async function pauseRealtimeSyncForLiveRoom() {
  if (isPausedForLiveRoom) return;
  isPausedForLiveRoom = true;
  await stopRealtimeSync();
}

/**
 * Khôi phục kênh nền sau khi Member đóng Phòng Live 25/12
 */
export async function resumeRealtimeSyncAfterLiveRoom() {
  if (!isPausedForLiveRoom) return;
  isPausedForLiveRoom = false;
  if (appState.user) {
    await startRealtimeSync();
  }
}

/**
 * Khởi tạo kênh Realtime `postgres_changes` cho 8 bảng nóng và listener `visibilitychange` (> 30s)
 */
export async function startRealtimeSync() {
  if (isMockMode() || typeof window === 'undefined' || isPausedForLiveRoom) return;

  // Dọn kênh cũ (nếu có) trước khi khởi tạo lại
  await stopRealtimeSync();
  markDataSynced();

  // 1. Gắn listener visibilitychange tự refetch khi quay lại tab (30s nếu mất Realtime, 3 phút dùng SWR nếu Realtime đang kết nối)
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    visibilityHandler = async () => {
      if (document.visibilityState !== 'visible') return;
      const staleThreshold = isRealtimeSubscribed ? VISIBILITY_STALE_CONNECTED_MS : VISIBILITY_STALE_MS;
      if (Date.now() - lastSyncTimestamp < staleThreshold) return;

      const quizMod = await import('../modules/member/memberQuiz.js');
      if (quizMod.isTakingMemberQuiz || hasOpenInputModal()) return;

      markDataSynced();
      const forceSkipCache = !isRealtimeSubscribed;
      if (isMemberContext()) {
        const memberMod = await import('../modules/member.js');
        memberMod.loadMemberData(true, forceSkipCache);
      } else if (appState.user && String(appState.user.role || '').toLowerCase() === 'admin') {
        const adminMod = await import('../modules/admin.js');
        adminMod.loadAdminData(true, forceSkipCache);
      }
    };
    document.addEventListener('visibilitychange', visibilityHandler);
  }

  // 2. Mở 1 kênh Supabase Realtime duy nhất lắng nghe 3 bảng nóng
  try {
    const client = await getSupabaseClient();
    if (!client || typeof client.channel !== 'function') return;

    const jwt = getSupabaseJwt();
    const activeUrl = String(client.supabaseUrl || '').replace(/\/+$/, '');
    let isJwtForActiveProject = false;
    if (jwt && activeUrl) {
      try {
        const parts = jwt.split('.');
        if (parts.length === 3) {
          const payloadJson = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
          const iss = String((payloadJson && payloadJson.iss) || '');
          isJwtForActiveProject = iss.startsWith(activeUrl);
        }
      } catch (_) {
        isJwtForActiveProject = false;
      }
    }
    if (isJwtForActiveProject && client.realtime && typeof client.realtime.setAuth === 'function') {
      client.realtime.setAuth(jwt);
    } else if (client.realtime && typeof client.realtime.setAuth === 'function') {
      // Tránh gửi JWT của project khác hoặc JWT lệch khóa gây JwtSignerError
      client.realtime.setAuth(null);
    }

    activeClient = client;
    const isAdminRealtime = Boolean(appState.user && String(appState.user.role || '').toLowerCase() === 'admin' && !isMemberContext());
    let channelBuilder = client
      .channel(REALTIME_CHANNEL_NAME)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_sessions' }, handleSessionPostgresChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quizzes' }, handleQuizPostgresChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, handleTaskPostgresChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'session_attendees' }, handleAttendeePostgresChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, handleSubmissionPostgresChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'absence_requests' }, handleAbsencePostgresChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'realtime_quiz_rooms' }, handleArenaRoomPostgresChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'system_configs', filter: 'config_key=eq.birthday_2512_live_state' }, handleBirthdayStatePostgresChange);

    // Chỉ Admin mới cần lắng nghe quiz_results để tránh phát fan-out 50 dòng cuối trận Đấu trường về toàn bộ máy Member
    if (isAdminRealtime) {
      channelBuilder = channelBuilder.on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_results' }, handleQuizResultPostgresChange);
    }

    let retriedAnonOnJwtErr = false;
    activeChannel = channelBuilder.subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          isRealtimeSubscribed = true;
          console.log('[RealtimeSync] Đã kết nối kênh postgres_changes cho 8 bảng nóng.');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          isRealtimeSubscribed = false;
          const errText = String((err && err.message) || err || '');
          if (status === 'CHANNEL_ERROR' && !retriedAnonOnJwtErr && errText.includes('JwtSignerError')) {
            retriedAnonOnJwtErr = true;
            if (client.realtime && typeof client.realtime.setAuth === 'function') {
              client.realtime.setAuth(null);
            }
            console.warn('[RealtimeSync] Phát hiện JwtSignerError, tự động chuyển Realtime về anon auth.');
            return;
          }
          if (status !== 'CLOSED') {
            console.warn('[RealtimeSync] Lỗi kết nối kênh Realtime:', status, err || '');
          }
        }
      });
  } catch (err) {
    console.warn('[RealtimeSync] Không thể khởi tạo Supabase Realtime:', err);
  }
}

/**
 * Hủy đăng ký kênh Realtime và dọn toàn bộ timer/listener khi đăng xuất
 */
export async function stopRealtimeSync() {
  isRealtimeSubscribed = false;
  debounceTimers.forEach(t => clearTimeout(t));
  debounceTimers.clear();

  if (visibilityHandler && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }

  if (activeChannel) {
    try {
      if (typeof activeChannel.unsubscribe === 'function') {
        await activeChannel.unsubscribe();
      }
      if (activeClient && typeof activeClient.removeChannel === 'function') {
        await activeClient.removeChannel(activeChannel);
      }
    } catch (err) {
      console.warn('[RealtimeSync] Lỗi khi unsubscribe kênh Realtime:', err);
    }
    activeChannel = null;
    activeClient = null;
  }
}
