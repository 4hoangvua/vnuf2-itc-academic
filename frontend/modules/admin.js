// ====================================================================
// MODULE CỔNG QUẢN TRỊ VIÊN (ADMIN PORTAL CONTROLLER)
// ====================================================================
// Áp dụng cơ chế Targeted Partial Re-rendering & Optimistic State Update:
// Thao tác ở đâu chỉ cập nhật lại đúng bảng/khối đó, không chớp giật màn hình.
// ====================================================================

import { callApi, hydrateAppFromBootstrap } from '../services/api.js';
import { markDataSynced } from '../services/realtimeSync.js';
import { appState, uiActionLocks, isIdEqual, showToast, showView, showGlobalLoading, hideGlobalLoading, escapeHtml, setFormControlsDisabled, setButtonLoading, showFormError, clearFormError, diffRenderList, animateTabEnter, syncSidebarIndicator, syncMobileNavIndicator, syncAllTabGroupIndicators } from './ui.js';
import { 
  renderTableSkeleton, 
  renderCardSkeleton, 
  renderStatSkeleton 
} from './templates.js';
import { handleFilterSubmissions, renderAdminSubmissionsTable } from './admin/adminSubmissions.js';
import { handleFilterMembers, renderAdminMembersTable } from './admin/adminMembers.js';
import { handleSearchAdminDocs, renderAdminDocsGrid } from './admin/adminDocs.js';
import { getAdminComics } from './actions/loaders.js';
import { 
  currentAdminActiveSessionId, 
  setCurrentAdminActiveSessionId, 
  openAdminSessionDetail, 
  closeAdminPinModal, 
  filterSessionAttendees, 
  handleSearchAdminAttendance, 
  renderAdminAttendanceGrid 
} from './admin/adminSessions.js';
import { ensureViewLoaded } from '../services/viewLoader.js';

/**
 * Hiển thị các khối Skeleton nhấp nháy êm dịu trên các bảng và card của Admin
 */
export function renderAdminSkeletons() {
  const subTbody = document.getElementById('admin-submissions-tbody');
  if (subTbody && (!appState.submissions || appState.submissions.length === 0)) {
    subTbody.innerHTML = renderTableSkeleton(5, 6);
  }

  const sessionsList = document.getElementById('admin-sessions-list');
  if (sessionsList && (!appState.attendance || appState.attendance.length === 0)) {
    sessionsList.innerHTML = renderCardSkeleton(3);
  }

  const membersTbody = document.getElementById('admin-members-tbody');
  if (membersTbody && (!appState.members || appState.members.length === 0)) {
    membersTbody.innerHTML = renderTableSkeleton(5, 5);
  }

  const docsGrid = document.getElementById('admin-docs-grid');
  if (docsGrid && (!appState.docs || appState.docs.length === 0)) {
    docsGrid.innerHTML = renderCardSkeleton(3);
  }

  ['admin-stat-members', 'admin-stat-sessions', 'admin-stat-submissions', 'admin-stat-pending'].forEach(id => {
    const el = document.getElementById(id);
    if (el && (!el.textContent.trim() || el.textContent.trim() === '0')) {
      el.innerHTML = renderStatSkeleton();
    }
  });
}

/**
 * Khởi tạo giao diện Quản Trị Viên (chỉ chạy 1 lần khi đăng nhập hoặc F5)
 * @param {boolean} silent Nếu true thì tải ngầm không hiện overlay loading toàn màn hình
 * @param {boolean} fetchApi Nếu true thì tự động gọi API nạp dữ liệu, nếu false chỉ dựng khung tĩnh & skeletons
 */
export function initAdminView(silent = true, fetchApi = true) {
  showView('view-admin');
  let sessionUser = null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionUser = JSON.parse(sessionStorage.getItem('bht_user') || 'null');
    }
  } catch (_) {
    try { sessionStorage.removeItem('bht_user'); } catch (__) {}
  }
  const user = appState.user || sessionUser || { full_name: 'Ban Điều Hành', mssv: (typeof localStorage !== 'undefined' && localStorage.getItem('bht_mssv')) || 'Admin' };

  const nameEl = document.getElementById('admin-display-name');
  const emailEl = document.getElementById('admin-display-email');
  if (nameEl && user) nameEl.textContent = user.full_name;
  if (emailEl && user) emailEl.textContent = user.email || user.mssv;

  // Lắng nghe các ô tìm kiếm và dropdown bộ lọc
  if (!window._adminInputsBound) {
    window._adminInputsBound = true;
    const subSearch = document.getElementById('admin-search-submission');
    const taskFilter = document.getElementById('admin-filter-task');
    const memSearch = document.getElementById('admin-search-members');
    const attSearch = document.getElementById('admin-detail-search-attendees');

    if (subSearch) subSearch.addEventListener('input', () => handleFilterSubmissions());
    if (taskFilter) taskFilter.addEventListener('change', () => handleFilterSubmissions());
    if (memSearch) memSearch.addEventListener('input', (e) => handleFilterMembers(e.target.value));
    if (attSearch) attSearch.addEventListener('input', (e) => filterSessionAttendees(e.target.value));

    // Lắng nghe tìm kiếm kho tài liệu học thuật
    const docSearch = document.getElementById('admin-search-docs');
    if (docSearch) docSearch.addEventListener('input', (e) => handleSearchAdminDocs(e.target.value));

    // Lắng nghe tìm kiếm buổi sinh hoạt & chuyên đề
    const attGridSearch = document.getElementById('admin-search-attendance');
    if (attGridSearch) attGridSearch.addEventListener('input', (e) => handleSearchAdminAttendance(e.target.value));

    // Lắng nghe chọn Tag Chuyên Đề Tùy Biến
    const attTagSelect = document.getElementById('att-input-tag');
    if (attTagSelect) {
      attTagSelect.addEventListener('change', (e) => {
        const customContainer = document.getElementById('att-custom-tag-container');
        const customInput = document.getElementById('att-input-custom-tag');
        if (customContainer) {
          if (e.target.value === 'CUSTOM') {
            customContainer.classList.remove('hidden');
            if (customInput) customInput.focus();
          } else {
            customContainer.classList.add('hidden');
          }
        }
      });
    }

    const editAttTagSelect = document.getElementById('edit-att-tag');
    if (editAttTagSelect) {
      editAttTagSelect.addEventListener('change', (e) => {
        const customContainer = document.getElementById('edit-att-custom-tag-container');
        const customInput = document.getElementById('edit-att-input-custom-tag');
        if (customContainer) {
          if (e.target.value === 'CUSTOM') {
            customContainer.classList.remove('hidden');
            if (customInput) customInput.focus();
          } else {
            customContainer.classList.add('hidden');
          }
        }
      });
    }

    // Lắng nghe chọn Phân loại Học liệu Tùy Biến
    const editDocCatSelect = document.getElementById('edit-doc-category');
    if (editDocCatSelect) {
      editDocCatSelect.addEventListener('change', (e) => {
        const customContainer = document.getElementById('edit-doc-custom-category-container');
        const customInput = document.getElementById('edit-doc-input-custom-category');
        if (customContainer) {
          if (e.target.value === 'CUSTOM') {
            customContainer.classList.remove('hidden');
            if (customInput) customInput.focus();
          } else {
            customContainer.classList.add('hidden');
          }
        }
      });
    }
  }

  // Tự động mở đúng tab theo URL Hash nếu có
  const currentHash = window.location.hash.replace('#', '');
  const validTabs = ['submissions', 'tasks', 'members', 'attendance', 'docs', 'campaigns', 'comics'];
  const initialTab = validTabs.includes(currentHash) ? currentHash : 'submissions';
  switchAdminTab(initialTab, false);

  // Hiển thị khung Skeleton trước khi dữ liệu từ máy chủ về
  renderAdminSkeletons();
  if (fetchApi) {
    loadAdminData(silent);
  }
}

/**
 * Tải toàn bộ dữ liệu quản trị lần đầu khi mở app hoặc refresh
 * @param {boolean} silent Nếu true thì tải ngầm không hiện overlay loading toàn màn hình
 */
let adminDocsLoaded = false;

/**
 * Tải lười (Lazy Load) Kho Học Liệu Admin chỉ khi mở tab Tài liệu
 * @param {boolean} [force=false]
 */
export async function ensureAdminDocsLoaded(force = false) {
  if (adminDocsLoaded && !force && Array.isArray(appState.docs) && appState.docs.length > 0) {
    return;
  }
  try {
    const docsRes = await callApi('getAllDocuments', {}, { skipCache: force });
    if (docsRes && docsRes.success) {
      appState.docs = docsRes.data || [];
      appState.documents = appState.docs;
      adminDocsLoaded = true;
      renderAdminDocsGrid();
    }
  } catch (err) {
    console.warn('[Lazy Docs Admin] Lỗi tải tài liệu:', err);
  }
}

/**
 * Tải dữ liệu Admin theo 2 nhịp:
 * - Nhịp 1 (Critical Dashboard): 4 API cốt lõi (Members, Tasks, Submissions, Attendance).
 * - Nhịp 2 (Nền không chặn): Đơn xin vắng.
 * - Tab Tài liệu: Lazy Load khi bấm sang tab Docs.
 */
export async function loadAdminData(silent = true, skipCache = false) {
  if (skipCache) adminDocsLoaded = false;
  if (!silent) showGlobalLoading('Đang tải dữ liệu ban điều hành...');

  try {
    // Nhịp 1: Render cuốn chiếu (API nào về trước vẽ ngay bảng/thống kê đó, không bắt người dùng chờ API chậm nhất)
    const membersP = callApi('getAllMembers', {}, { skipCache }).then((membersRes) => {
      if (membersRes && membersRes.success) {
        appState.members = membersRes.data || [];
        updateAdminStats();
        renderAdminMembersTable();
      }
      return membersRes;
    });

    const tasksP = callApi('getAllTasks', {}, { skipCache }).then((tasksRes) => {
      if (tasksRes && tasksRes.success) {
        appState.tasks = tasksRes.data || [];
        const taskSelect = document.getElementById('admin-filter-task');
        if (taskSelect) {
          taskSelect.innerHTML = '<option value="ALL">Tất cả bài tập / buổi học</option>' +
            appState.tasks.map(t => `<option value="${escapeHtml(t.id)}">[${escapeHtml(t.id)}] ${escapeHtml(t.title)}</option>`).join('');
        }
        updateAdminStats();
        if (Array.isArray(appState.submissions) && appState.submissions.length > 0) renderAdminSubmissionsTable();
        if (Array.isArray(appState.attendance) && appState.attendance.length > 0) renderAdminAttendanceGrid();
      }
      return tasksRes;
    });

    const subsP = callApi('getAllSubmissions', {}, { skipCache }).then((subsRes) => {
      if (subsRes && subsRes.success) {
        appState.submissions = subsRes.data || [];
        updateAdminStats();
        renderAdminSubmissionsTable();
      }
      hideGlobalLoading();
      return subsRes;
    });

    const attP = callApi('getAttendanceSessions', {}, { skipCache }).then((attRes) => {
      if (attRes && attRes.success) {
        appState.attendance = attRes.data || [];
        renderAdminAttendanceGrid();
      }
      return attRes;
    });

    await Promise.all([membersP, tasksP, subsP, attP]);

    hideGlobalLoading();
    markDataSynced();
    callApi('getActiveCampaign', {}, { skipCache })
      .then((campRes) => {
        if (campRes && campRes.success) {
          appState.activeCampaign = campRes.data || null;
          const cid = appState.activeCampaign
            ? String(appState.activeCampaign.campaign_id || appState.activeCampaign.id || 'NONE').trim().toUpperCase()
            : 'NONE';
          try { localStorage.setItem('bht_active_campaign', cid); } catch (_) {}
        }
        if (appState.activeCampaign || document.getElementById('bht-corner-flower')) {
          return import('./gift2010.js').then(g => g.syncCornerFlower());
        }
        return null;
      })
      .catch(() => {});

    // Nếu Admin đang đứng ở tab Tài liệu (VD qua URL #docs), tải ngay tài liệu
    const docsTabEl = document.getElementById('admin-tab-docs');
    if (docsTabEl && !docsTabEl.classList.contains('hidden')) {
      ensureAdminDocsLoaded(skipCache);
    }

    // Nhịp 2: Đơn xin vắng chạy nền (không chặn hiển thị Dashboard)
    callApi('getAllAbsenceRequests', {}, { skipCache })
      .then((absenceRes) => {
        if (absenceRes && absenceRes.success) {
          appState.absences = absenceRes.data || [];
          updateAdminStats();
          renderAdminAttendanceGrid();
        }
      })
      .catch(() => {});

    // Hỗ trợ khôi phục view chi tiết hoặc mở Deep Link URL (#attendance/...)
    if (currentAdminActiveSessionId) {
      const activeSession = (appState.attendance || []).find(s =>
        isIdEqual(s.id, currentAdminActiveSessionId)
      );
      if (activeSession) {
        openAdminSessionDetail(activeSession.id, false);
      }
    } else {
      const hash = window.location.hash.replace('#', '');
      if (hash.startsWith('attendance/')) {
        const sid = hash.replace('attendance/', '').trim();
        if (sid) {
          const match = (appState.attendance || []).find(s =>
            isIdEqual(s.id, sid)
          );
          if (match) {
            openAdminSessionDetail(match.id, false);
          }
        }
      }
    }
  } catch (err) {
    hideGlobalLoading();
    console.error('Lỗi tải dữ liệu quản trị:', err);
    showToast('Lỗi tải dữ liệu Admin: ' + (err.message || err.toString()), 'error');
  }
}

/**
 * Nút làm mới dữ liệu thủ công (ưu tiên nạp 1 request duy nhất qua getAppInitData)
 */
export async function refreshAdminData() {
  renderAdminSkeletons();
  try {
    const res = await callApi('getAppInitData', {}, { skipCache: true });
    if (res && res.success && res.data) {
      hydrateAppFromBootstrap(res.data, 'admin', '');
      loadAdminData(false, false);
      import('./admin/adminCampaigns.js').then(m => m.loadAdminCampaigns(true)).catch(console.error);
      showToast('Đã làm mới dữ liệu Ban Điều Hành thành công!', 'success');
      return;
    }
  } catch (e) {}
  loadAdminData(false, true);
  import('./admin/adminCampaigns.js').then(m => m.loadAdminCampaigns(true)).catch(console.error);
}

/**
 * Cập nhật các con số thống kê trên thanh Dashboard (không làm giật layout)
 */
export function updateAdminStats() {
  const members = appState.members || [];
  const tasks = appState.tasks || [];
  const subs = appState.submissions || [];

  const openTasks = tasks.filter(t => Boolean(t.is_open));
  const pendingSubs = subs.filter(s => String(s.status || 'pending').toLowerCase() === 'pending');
  const approvedSubs = subs.filter(s => String(s.status || '').toLowerCase() === 'approved');

  const mEl = document.getElementById('admin-stat-members');
  const tEl = document.getElementById('admin-stat-tasks');
  const pEl = document.getElementById('admin-stat-pending');
  const bEl = document.getElementById('admin-badge-pending-count');
  const aEl = document.getElementById('admin-stat-approved');

  if (mEl) mEl.textContent = members.length;
  if (tEl) tEl.textContent = openTasks.length;
  if (pEl) pEl.textContent = pendingSubs.length;
  if (bEl) bEl.textContent = pendingSubs.length;
  if (aEl) aEl.textContent = approvedSubs.length;
}

let _lastAdminTabIndex = -1;

/**
 * Chuyển tab trong giao diện Quản trị kèm đồng bộ URL Hash
 * @param {'submissions'|'attendance'|'members'|'docs'|'campaigns'} tab
 */
export function switchAdminTab(tab, updateHash = true) {
  const tabs = ['submissions', 'attendance', 'members', 'docs', 'campaigns', 'comics'];
  // Nếu truyền 'tasks' từ URL hash cũ hoặc bookmark, tự động chuyển sang 'attendance'
  const targetTab = (tab === 'tasks') ? 'attendance' : (tabs.includes(tab) ? tab : 'submissions');
  const nextIndex = tabs.indexOf(targetTab);
  const slideDir = _lastAdminTabIndex === -1 || _lastAdminTabIndex === nextIndex
    ? 'up'
    : (nextIndex > _lastAdminTabIndex ? 'right' : 'left');
  _lastAdminTabIndex = nextIndex;

  // 1. Luôn ẩn Sub-view Chi tiết Buổi học khi chuyển tab menu sidebar
  const detailSection = document.getElementById('admin-tab-session-detail');
  if (detailSection) detailSection.classList.add('hidden');
  closeAdminPinModal();
  setCurrentAdminActiveSessionId(null);

  // 2. Ẩn tất cả các tab chính và bỏ active button
  tabs.forEach(t => {
    const section = document.getElementById('admin-tab-' + t);
    if (section) section.classList.add('hidden');
    const btn = document.getElementById('admin-tab-btn-' + t);
    if (btn) btn.classList.remove('active');
  });

  const activeSec = document.getElementById('admin-tab-' + targetTab);
  if (activeSec) {
    activeSec.classList.remove('hidden');
    animateTabEnter(activeSec, slideDir);
  }
  const activeBtn = document.getElementById('admin-tab-btn-' + targetTab);
  if (activeBtn) activeBtn.classList.add('active');

  // Tải dữ liệu Tab Campaigns nếu được chọn (chỉ nạp lần đầu nếu chưa có dữ liệu)
  if (targetTab === 'campaigns') {
    import('./admin/adminCampaigns.js').then(m => {
      if (!m.adminCampaignsLoaded) {
        m.loadAdminCampaigns();
      }
    }).catch(console.error);
  }

  // Đồng bộ URL Hash lên trình duyệt (không ghi đè khi đang có deep-link #birthday-2512 chờ mở)
  const hasPendingBirthday = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('bht_pending_hash') === '#birthday-2512';
  if (updateHash && !hasPendingBirthday && window.location.hash !== '#' + targetTab) {
    history.replaceState(null, '', '#' + targetTab);
  }

  // Cập nhật tab mobile bottom bar
  document.querySelectorAll('[data-mobile-admin-tab]').forEach(btn => {
    const isTarget = btn.getAttribute('data-mobile-admin-tab') === targetTab;
    btn.className = isTarget
      ? 'bht-mobile-nav-btn is-active flex flex-col items-center justify-center gap-0.5 py-1 text-xs text-accent font-semibold transition-colors relative min-w-0'
      : 'bht-mobile-nav-btn flex flex-col items-center justify-center gap-0.5 py-1 text-xs text-ink-muted hover:text-ink font-medium transition-colors min-w-0';
    if (isTarget) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      syncSidebarIndicator();
      syncMobileNavIndicator();
      syncAllTabGroupIndicators(document, { instant: true });
    });
  } else {
    syncSidebarIndicator();
    syncMobileNavIndicator();
    syncAllTabGroupIndicators(document, { instant: true });
  }

  if (targetTab === 'docs') {
    ensureAdminDocsLoaded(false);
  }

  if (targetTab === 'comics') {
    getAdminComics()
      .then((m) => m.initAdminComicsTab())
      .catch(() => {});
  }
}

/**
 * Chuyển nhanh sang tab Duyệt bài nộp và lọc đúng bài của buổi học
 */
export function filterAndSwitchToSubmissions(taskId) {
  switchAdminTab('submissions');
  const taskSelect = document.getElementById('admin-filter-task');
  if (taskSelect && taskId) {
    taskSelect.value = taskId;
    handleFilterSubmissions();
  }
}

/**
 * Render toàn bộ Dashboard Quản trị lần đầu
 */
export function renderAdminDashboard() {
  updateAdminStats();

  // Điền dropdown lọc theo Task
  const taskSelect = document.getElementById('admin-filter-task');
  if (taskSelect) {
    const tasks = appState.tasks || [];
    taskSelect.innerHTML = '<option value="ALL">Tất cả bài tập / buổi học</option>' + 
      tasks.map(t => `<option value="${escapeHtml(t.id)}">[${escapeHtml(t.id)}] ${escapeHtml(t.title)}</option>`).join('');
  }

  renderAdminSubmissionsTable();
  renderAdminAttendanceGrid();
  renderAdminMembersTable();
  renderAdminDocsGrid();
}

// ====================================================================
// 1. PHÂN HỆ DUYỆT BÀI NỘP
// Re-export từ ./admin/adminSubmissions.js để tinh giản kích thước module
// ====================================================================
export * from './admin/adminSubmissions.js';


// ====================================================================
// 2. PHÂN HỆ BUỔI SINH HOẠT, ĐIỂM DANH & NHIỆM VỤ
// Re-export từ ./admin/adminSessions.js để tinh giản kích thước module
// ====================================================================
export * from './admin/adminSessions.js';

// ====================================================================
// 3. PHÂN HỆ QUẢN LÝ NHÂN SỰ
// Re-export từ ./admin/adminMembers.js để tinh giản kích thước module
// ====================================================================
export * from './admin/adminMembers.js';

// ====================================================================
// 4. PHÂN HỆ QUẢN LÝ KHO HỌC LIỆU & SLIDE ĐA PHƯƠNG TIỆN
// Re-export từ ./admin/adminDocs.js để tinh giản kích thước module
// ====================================================================
export * from './admin/adminDocs.js';

// ====================================================================
// 5. PHÂN HỆ QUẢN LÝ TRẮC NGHIỆM ADMIN
// Re-export từ ./admin/adminQuiz.js để tinh giản kích thước module
// ====================================================================
export * from './admin/adminQuiz.js';



/**
 * Chuyển đổi sang Chế độ xem trước giao diện Thành viên cho Quản trị viên
 * @param {string} [targetMssv=null] MSSV của thành viên cụ thể muốn xem thử (tùy chọn)
 */
export async function switchToMemberView(targetMssv = null) {
  let targetUser = null;
  let fallbackInitMembers = [];
  if (!appState.members || appState.members.length === 0) {
    try {
      const { INITIAL_MOCK_DATA } = await import('../services/mockData.js');
      fallbackInitMembers = (INITIAL_MOCK_DATA && Array.isArray(INITIAL_MOCK_DATA.members)) ? INITIAL_MOCK_DATA.members : [];
    } catch (_) {}
  }
  const memList = (appState.members && appState.members.length > 0) ? appState.members : fallbackInitMembers;

  if (targetMssv) {
    const found = memList.find(m => String(m.mssv || '').trim().toUpperCase() === String(targetMssv).trim().toUpperCase());
    if (found) {
      const initM = fallbackInitMembers.find(x => String(x.mssv || '').trim().toUpperCase() === String(found.mssv || '').trim().toUpperCase()) || null;
      const exactGender = found.gender || (initM ? initM.gender : 'male');
      const memberGifts = Array.isArray(found.member_gifts)
        ? found.member_gifts
        : (initM && Array.isArray(initM.member_gifts) ? initM.member_gifts : []);
      targetUser = {
        mssv: found.mssv,
        full_name: found.full_name,
        email: found.email || '',
        class_name: found.class_name || '',
        department: found.department || '',
        role: 'member',
        is_active: found.is_active !== false,
        gender: exactGender,
        coins_balance: Number(found.coins_balance || 0),
        joined_at: found.joined_at || '',
        member_gifts: memberGifts
      };
    }
  } else if (appState.user) {
    // Nếu Admin bấm "Xem giao diện thành viên" cho chính mình
    const currentAdminMssv = appState.user.mssv;
    const found = memList.find(m => String(m.mssv || '').trim().toUpperCase() === String(currentAdminMssv || '').trim().toUpperCase());
    const exactGender = (found && found.gender) ? found.gender : (appState.user.gender || 'male');
    const memberGifts = (found && Array.isArray(found.member_gifts))
      ? found.member_gifts
      : (Array.isArray(appState.user.member_gifts) ? appState.user.member_gifts : []);
    targetUser = {
      ...appState.user,
      role: 'member',
      gender: exactGender,
      coins_balance: (found && found.coins_balance !== undefined) ? Number(found.coins_balance) : Number(appState.user.coins_balance || 0),
      member_gifts: memberGifts
    };
  }

  if (targetUser) {
    sessionStorage.setItem('bht_viewing_as_member', JSON.stringify(targetUser));
    appState.user = targetUser;
    showToast(`Đang xem trước giao diện của: ${targetUser.full_name} (${targetUser.mssv})`, 'info');
  } else {
    sessionStorage.setItem('bht_viewing_as_member', 'true');
    showToast('Đã chuyển sang chế độ xem vai trò Thành viên!', 'info');
  }

  await ensureViewLoaded('member');
  showView('view-member');
  const { initMemberView } = await import('./member.js');
  initMemberView(true);
}

/**
 * Thoát chế độ xem thử nghiệm và quay trở lại Cổng Quản Trị Viên
 */
export async function returnToAdminView() {
  sessionStorage.removeItem('bht_viewing_as_member');

  // Ẩn thanh banner và các nút quay lại
  const banner = document.getElementById('admin-preview-mode-banner');
  const sideBtn = document.getElementById('sidebar-return-admin-container');
  const mobBtn = document.getElementById('mobile-return-admin-btn');
  if (banner) banner.classList.add('hidden');
  if (sideBtn) sideBtn.classList.add('hidden');
  if (mobBtn) mobBtn.classList.add('hidden');

  await ensureViewLoaded('admin');
  showView('view-admin');
  initAdminView(true);
  showToast('Đã quay lại Cổng Quản Trị Viên', 'success');
}

