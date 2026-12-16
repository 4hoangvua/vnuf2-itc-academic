// ====================================================================
// MODULE CỔNG THÀNH VIÊN (MEMBER PORTAL CONTROLLER)
// ====================================================================

import { callApi, hydrateAppFromBootstrap } from '../services/api.js';
import { markDataSynced } from '../services/realtimeSync.js';
import { getReadNotificationIds, saveReadNotificationIds, renderMemberNotificationsUI, setNotificationUserResolver } from './member/memberNotifications.js';
import { appState, showToast, showView, showGlobalLoading, hideGlobalLoading, escapeHtml, isIdEqual, setFormControlsDisabled, setButtonLoading, showFormError, clearFormError, animateTabEnter, syncSidebarIndicator, syncMobileNavIndicator, syncTabGroupIndicator, syncAllTabGroupIndicators, animateFilterSwap } from './ui.js';
import {
  renderMemberDrlWidget,
  renderMemberSpotlightCard,
  renderMemberAttendanceAuditTable,
  renderTableSkeleton,
  renderCardSkeleton,
  renderStatSkeleton,
  renderSpotlightSkeleton,
  renderDrlWidgetSkeleton,
  renderAuditTableSkeleton
} from './templates.js';
import {
  currentMemberDetailSessionId,
  setCurrentMemberDetailSessionId,
  openMemberSessionDetail,
  applySessionsFilter,
  renderMemberSessions,
  isMemberAttendedSession
} from './member/memberSessions.js';
import { handleSearchDocs, renderMemberDocs, applyDocsFilter } from './member/memberDocs.js';
import { handleFileSelected } from './member/memberSubmissions.js';
import { paginate, renderPagination, resetPagination } from './pagination.js';
import { getMemberVisualLab, getMemberQuiz, getGift, getMemberComics } from './actions/loaders.js';


/**
 * Hiển thị các khối Skeleton nhấp nháy êm dịu trên danh sách buổi học, bài tập, học liệu của Thành viên
 */
export function renderMemberSkeletons(force = false) {
  // 1. Khung Bento Trái 7/12: Thẻ Tâm Điểm Buổi Học & Chuyên Đề Mới Nhất
  const spotlightEl = document.getElementById('member-spotlight-container');
  if (spotlightEl && (force || !appState.attendance || appState.attendance.length === 0)) {
    spotlightEl.innerHTML = renderSpotlightSkeleton();
  }

  // 2. Khung Bento Phải 5/12: Cụm 3 Thẻ KPI Học Vụ & Tiến Độ ĐRL
  const drlWidgetEl = document.getElementById('member-drl-widget-container');
  if (drlWidgetEl && (force || !appState.attendance || appState.attendance.length === 0)) {
    drlWidgetEl.innerHTML = renderDrlWidgetSkeleton();
  }

  // 3. Bảng Nhật Ký Điểm Danh Học Vụ
  const auditTbody = document.getElementById('member-attendance-audit-tbody');
  if (auditTbody && (force || !appState.attendance || appState.attendance.length === 0)) {
    auditTbody.innerHTML = renderAuditTableSkeleton(4);
  }

  // 4. Danh sách lộ trình chuyên đề (Tab 2)
  const sessionFeed = document.getElementById('member-session-feed') || document.getElementById('member-sessions-grid');
  if (sessionFeed && (force || !appState.attendance || appState.attendance.length === 0)) {
    sessionFeed.innerHTML = renderCardSkeleton(3);
  }

  // 5. Kho học liệu & tài liệu (Tab 3)
  const docsGrid = document.getElementById('member-docs-grid');
  if (docsGrid && (force || !appState.docs || appState.docs.length === 0)) {
    docsGrid.innerHTML = renderCardSkeleton(3);
  }

  // 6. Các chỉ số Counter
  ['member-stat-attended', 'member-stat-submissions', 'member-stat-approved'].forEach(id => {
    const el = document.getElementById(id);
    if (el && (force || !el.textContent.trim() || el.textContent.trim() === '0')) {
      el.innerHTML = renderStatSkeleton();
    }
  });
}

/**
 * Lấy thông tin người dùng hiện tại của phân hệ Thành viên
 * (Hỗ trợ Admin khi xem thử nghiệm hoặc xem dưới danh nghĩa 1 sinh viên cụ thể)
 */
export function getCurrentMemberUser() {
  let user = null;
  const viewingAs = (typeof sessionStorage !== 'undefined') ? sessionStorage.getItem('bht_viewing_as_member') : null;
  if (viewingAs && viewingAs !== 'true') {
    try {
      const parsed = JSON.parse(viewingAs);
      if (parsed && parsed.mssv) user = parsed;
    } catch (e) { }
  }
  if (!user) {
    let sessionUser = null;
    try {
      const rawSessionUser = (typeof sessionStorage !== 'undefined') ? sessionStorage.getItem('bht_user') : null;
      if (rawSessionUser) sessionUser = JSON.parse(rawSessionUser);
    } catch (_) {
      try { sessionStorage.removeItem('bht_user'); } catch (__) {}
    }
    user = appState.user || sessionUser || {
      full_name: (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_hoten') : '') || 'Thành Viên',
      mssv: (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_mssv') : '') || '',
      gender: (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_sex') : '') || ''
    };
  }

  // Đảm bảo user luôn có đầy đủ thông tin chuẩn Supabase v2.2 từ danh sách members
  if (user && user.mssv) {
    let mockStoreMembers = [];
    try {
      if (typeof localStorage !== 'undefined') {
        const rawStore = localStorage.getItem('bht_mock_store');
        if (rawStore) {
          const parsedStore = JSON.parse(rawStore);
          if (parsedStore && Array.isArray(parsedStore.members)) {
            mockStoreMembers = parsedStore.members;
          }
        }
      }
    } catch (_) { }

    const memList = (appState.members && appState.members.length > 0)
      ? appState.members
      : mockStoreMembers;
    const cleanUserMssv = String(user.mssv).trim().toUpperCase();
    const mem = memList.find(m => String(m.mssv || '').trim().toUpperCase() === cleanUserMssv) || null;

    if (mem) {
      if (mem.full_name && (!user.full_name || user.full_name === 'Thành Viên' || user.full_name === user.mssv)) {
        user.full_name = mem.full_name;
        if (typeof localStorage !== 'undefined') localStorage.setItem('bht_hoten', mem.full_name);
      }
      if (mem.gender) {
        user.gender = String(mem.gender).trim().toLowerCase();
      }
      if (!user.email && mem.email) user.email = mem.email;
      if (!user.class_name && mem.class_name) user.class_name = mem.class_name;
      if (!user.department && mem.department) user.department = mem.department;
      if (!user.role && mem.role) user.role = String(mem.role).trim().toLowerCase();
      if (user.is_active === undefined && mem.is_active !== undefined) user.is_active = Boolean(mem.is_active);
      if (!user.joined_at && mem.joined_at) user.joined_at = mem.joined_at;
      if (user.coins_balance === undefined && mem.coins_balance !== undefined) user.coins_balance = Number(mem.coins_balance) || 0;
      if ((!Array.isArray(user.member_gifts) || user.member_gifts.length === 0) && Array.isArray(mem.member_gifts) && mem.member_gifts.length > 0) {
        user.member_gifts = mem.member_gifts;
      }
    }
  }

  // Luôn chuẩn hóa full_name, gender và role sang chuẩn snake_case Supabase v2.2
  if (user) {
    const validName = user.full_name || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_hoten') : '') || '';
    user.full_name = validName;
    const resolvedGender = String(user.gender || (typeof localStorage !== 'undefined' ? localStorage.getItem('bht_sex') : '') || '').trim().toLowerCase();
    if (resolvedGender) {
      user.gender = resolvedGender;
    }
    if (user.role) {
      user.role = String(user.role).trim().toLowerCase();
    }
  }

  return user;
}

/**
 * Khởi tạo giao diện Cổng Thành Viên (chỉ chạy 1 lần khi đăng nhập hoặc F5)
 * @param {boolean} silent Nếu true thì tải ngầm không hiện overlay loading toàn màn hình
 * @param {boolean} fetchApi Nếu true thì tự động gọi API nạp dữ liệu, nếu false chỉ dựng khung tĩnh & skeletons
 */
export function initMemberView(silent = true, fetchApi = true) {
  showView('view-member');
  const user = getCurrentMemberUser();
  const viewingAs = sessionStorage.getItem('bht_viewing_as_member');

  // Điều khiển hiển thị banner và nút quay lại Quản trị
  const banner = document.getElementById('admin-preview-mode-banner');
  const sideBtn = document.getElementById('sidebar-return-admin-container');
  const mobBtn = document.getElementById('mobile-return-admin-btn');
  const bannerTitle = document.getElementById('admin-preview-banner-title');
  const bannerDesc = document.getElementById('admin-preview-banner-desc');

  if (viewingAs) {
    if (banner) banner.classList.remove('hidden');
    if (sideBtn) sideBtn.classList.remove('hidden');
    if (mobBtn) mobBtn.classList.remove('hidden');

    if (bannerTitle && bannerDesc) {
      if (viewingAs !== 'true' && user && user.full_name) {
        bannerTitle.textContent = `Xem trước: Sinh viên ${user.full_name} (${user.mssv})`;
        bannerDesc.textContent = `Bạn đang xem toàn bộ kết quả chuyên đề, điểm danh và bài tập của sinh viên này.`;
      } else {
        bannerTitle.textContent = 'Chế độ xem trước: Giao diện Thành viên';
        bannerDesc.textContent = 'Bạn đang trải nghiệm giao diện với tư cách Thành viên. Phiên quản trị vẫn được bảo toàn.';
      }
    }
  } else {
    if (banner) banner.classList.add('hidden');
    if (sideBtn) sideBtn.classList.add('hidden');
    if (mobBtn) mobBtn.classList.add('hidden');
  }

  const nameEl = document.getElementById('member-display-name');
  const mssvEl = document.getElementById('member-display-mssv');
  const welcomeEl = document.getElementById('member-welcome-name');

  if (nameEl) nameEl.textContent = user.full_name;
  if (mssvEl) mssvEl.textContent = user.mssv;
  if (welcomeEl) {
    const hour = new Date().getHours();
    const timeGreeting = hour < 12 ? 'Chào buổi sáng' : (hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối');
    welcomeEl.textContent = `${user.full_name} (${timeGreeting})`;
  }

  // Cập nhật MSSV Badge trên Hero Dashboard Bento
  const welcomeMssvEl = document.getElementById('member-welcome-mssv');
  if (welcomeMssvEl) welcomeMssvEl.textContent = user.mssv;

  // Lắng nghe tìm kiếm tài liệu và chọn file upload
  if (!window._memberInputsBound) {
    window._memberInputsBound = true;
    const docSearch = document.getElementById('input-search-docs');
    const sessionSearch = document.getElementById('input-search-sessions');
    const labSearch = document.getElementById('input-search-labs');
    const fileInput = document.getElementById('file-upload-input');
    const pinInput = document.getElementById('input-attendance-pin');
    const detailPinInput = document.getElementById('member-detail-pin-input');

    if (sessionSearch) sessionSearch.addEventListener('input', () => applySessionsFilter());
    if (docSearch) docSearch.addEventListener('input', (e) => handleSearchDocs(e.target.value));
    if (labSearch) {
      labSearch.addEventListener('input', (e) => {
        getMemberVisualLab()
          .then((m) => m.searchMemberLabCatalog(e.target.value))
          .catch(() => {});
      });
    }
    if (fileInput) fileInput.addEventListener('change', (e) => handleFileSelected(e.target));
    if (pinInput) pinInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    });
    if (detailPinInput) detailPinInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    });
  }

  // Tự động mở đúng tab theo URL Hash nếu có
  const currentHash = window.location.hash.replace('#', '');
  const validTabs = ['dashboard', 'sessions', 'labs', 'docs', 'comics'];
  const initialTab = validTabs.includes(currentHash) ? currentHash : 'dashboard';
  switchMemberTab(initialTab, false);

  // Hiển thị khung Skeleton trước khi dữ liệu từ máy chủ về
  renderMemberSkeletons();
  if (fetchApi) {
    loadMemberData(silent, false);
  }

  // ĐỒNG BỘ REALTIME & CROSS-TAB TỰ ĐỘNG (Khi Admin tạo Chuyên đề / Giao task / Mở khóa điểm danh)
  if (!window._memberStorageListenerAttached) {
    window._memberStorageListenerAttached = true;

    let syncThrottleTimer = null;
    const triggerSync = (src) => {
      if (appState._isTakingMemberQuiz || appState._isArenaConnected) {
        console.log(`[Sync] Bỏ qua reload (${src}) vì người dùng đang trong phiên thi / Đấu trường trực tiếp.`);
        return;
      }
      const isViewingAs = sessionStorage.getItem('bht_viewing_as_member');
      if (isViewingAs || (appState.user && String(appState.user.role || '').toLowerCase() === 'member')) {
        if (syncThrottleTimer) return;
        syncThrottleTimer = setTimeout(() => { syncThrottleTimer = null; }, 10000);
        console.log(`[Sync] Nhận tín hiệu cập nhật (${src}), tự động đồng bộ dữ liệu chuyên đề mới...`);
        loadMemberData(true, true); // Silent reload, bỏ qua cache
        if (currentMemberDetailSessionId) {
          getMemberQuiz().then(q => q.loadMemberQuiz(currentMemberDetailSessionId)).catch(() => {});
        }
      }
    };

    // 1. Lắng nghe storage event giữa các Tab
    window.addEventListener('storage', (e) => {
      if (e.key === 'bht_mock_store' || e.key === 'bht_sync_event') {
        triggerSync('storage:' + e.key);
      }
    });

    // 2. Lắng nghe custom event trên cùng Tab
    window.addEventListener('bht_sync_event', () => {
      triggerSync('local_event');
    });
  }
}

/**
 * Tải toàn bộ dữ liệu học thuật của thành viên
 * @param {boolean} silent Nếu true thì không bật overlay loading
 * @param {boolean} skipCache Nếu true thì yêu cầu máy chủ lấy dữ liệu mới nhất, bỏ qua cache
 */
let memberDocsLoaded = false;

/**
 * Tải lười (Lazy Load) Kho Học Liệu chỉ khi thành viên mở tab Tài liệu hoặc đang đứng ở tab Tài liệu
 * @param {boolean} [force=false]
 */
export async function ensureMemberDocsLoaded(force = false) {
  if (memberDocsLoaded && !force && Array.isArray(appState.docs) && appState.docs.length > 0) {
    applyDocsFilter();
    return;
  }
  const container = document.getElementById('member-doc-list') || document.getElementById('member-docs-grid');
  if (container && (!Array.isArray(appState.docs) || appState.docs.length === 0)) {
    container.innerHTML = renderCardSkeleton(6);
  }
  try {
    const docsRes = await callApi('getAllDocuments', {}, { skipCache: force });
    if (docsRes && docsRes.success) {
      appState.docs = docsRes.data || [];
      memberDocsLoaded = true;
      applyDocsFilter();
    }
  } catch (err) {
    console.warn('[Lazy Docs Member] Lỗi tải tài liệu:', err);
  }
}

/**
 * Tải dữ liệu thành viên theo 2 nhịp:
 * - Nhịp 1 (Critical Dashboard): 4 API cốt lõi để mở màn hình ngay.
 * - Nhịp 2 (Nền không chặn): Chiến dịch, Quà tặng, Thông báo.
 * - Tab Tài liệu: Lazy Load khi bấm sang tab Docs.
 */
export async function loadMemberData(silent = true, skipCache = false) {
  const user = getCurrentMemberUser();
  if (!user || !user.mssv) return;

  if (skipCache) memberDocsLoaded = false;
  if (!silent) showGlobalLoading('Đang tải dữ liệu học thuật...');

  try {
    // Nhịp 1: Dữ liệu cốt lõi cho Dashboard & Điểm danh
    const [tasksRes, subsRes, attRes, absRes] = await Promise.all([
      callApi('getAllTasks', {}, { skipCache }),
      callApi('getMemberSubmissions', { mssv: user.mssv }, { skipCache }),
      callApi('getAttendanceSessions', {}, { skipCache }),
      callApi('getMemberAbsenceRequests', { mssv: user.mssv }, { skipCache })
    ]);

    hideGlobalLoading();

    if (tasksRes && tasksRes.success) appState.tasks = tasksRes.data || [];
    if (subsRes && subsRes.success) appState.submissions = subsRes.data || [];
    if (attRes && attRes.success) appState.attendance = attRes.data || [];
    if (absRes && absRes.success) appState.absences = absRes.data || [];

    renderMemberDashboard();
    markDataSynced();

    // Nếu người dùng đang ở tab Tài liệu (VD qua URL #docs), tải ngay tài liệu
    const docsTabEl = document.getElementById('member-tab-docs');
    if (docsTabEl && !docsTabEl.classList.contains('hidden')) {
      ensureMemberDocsLoaded(skipCache);
    }

    // Nhịp 2: Dữ liệu phụ chạy nền (không chặn hiển thị Dashboard)
    Promise.all([
      callApi('getActiveCampaign', {}, { skipCache }).catch(() => null),
      callApi('getPrivilegeBoxConfig', {}, { skipCache }).catch(() => null),
      callApi('getMemberAnnouncements', {}, { skipCache }).catch(() => null),
      callApi('getMemberNotificationReads', { mssv: user.mssv }, { skipCache }).catch(() => null),
      callApi('getMemberArenaRooms', {}, { skipCache }).catch(() => null),
      callApi('getCoinTransactions', { mssv: user.mssv }, { skipCache }).catch(() => null)
    ]).then(([campRes, boxCfgRes, annRes, notifReadsRes, arenaRes, txRes]) => {
      let needDashboardRefresh = false;
      if (boxCfgRes && boxCfgRes.success && boxCfgRes.data) {
        appState.privilegeBoxConfig = boxCfgRes.data;
        if (typeof localStorage !== 'undefined') {
          try { localStorage.setItem('bht_privilege_box_config', JSON.stringify(boxCfgRes.data)); } catch {}
        }
      }
      if (annRes && annRes.success && Array.isArray(annRes.data)) {
        appState.memberAnnouncements = annRes.data;
      }
      if (arenaRes && arenaRes.success && Array.isArray(arenaRes.data)) {
        appState.arenaRooms = arenaRes.data;
      }
      if (txRes && txRes.success && Array.isArray(txRes.data)) {
        appState.coinTransactions = txRes.data;
      }
      if (notifReadsRes && notifReadsRes.success && Array.isArray(notifReadsRes.data)) {
        const merged = getReadNotificationIds(user.mssv);
        notifReadsRes.data.forEach(id => merged.add(id));
        saveReadNotificationIds(user.mssv, merged, false);
      }
      if (campRes && campRes.success) {
        appState.activeCampaign = campRes.data || null;
        const campId = (campRes.data && (campRes.data.campaign_id || campRes.data.id))
          ? (campRes.data.campaign_id || campRes.data.id)
          : (campRes.active_campaign_id || campRes.activeCampaignId || 'NONE');
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('bht_active_campaign', campId);
        }
        if (String(campId).trim().toUpperCase() === 'BIRTHDAY_2512') {
          callApi('getBirthdayLiveState', {}, { skipCache: true }).then((liveRes) => {
            if (liveRes && liveRes.success && liveRes.data) {
              appState.birthdayLiveState = liveRes.data;
              const bannerEl = document.getElementById('member-oct20-banner-container');
              if (bannerEl) {
                getGift().then(g => {
                  if (typeof g.renderGift2010Banner === 'function') {
                    bannerEl.innerHTML = g.renderGift2010Banner(user);
                  }
                }).catch(() => {});
              }
            }
          }).catch(() => {});
        }
        const bannerEl = document.getElementById('member-oct20-banner-container');
        if (bannerEl) {
          if (appState.activeCampaign) {
            getGift().then(g => {
              if (typeof g.renderGift2010Banner === 'function') {
                bannerEl.innerHTML = g.renderGift2010Banner(user);
              }
            }).catch(() => {});
          } else {
            bannerEl.innerHTML = '';
          }
        }
      }
      renderMemberNotificationsUI();
    }).catch(() => {});

    // Nếu đang mở xem chi tiết một buổi học và KHÔNG trong phòng thi trắc nghiệm, cập nhật lại chi tiết
    if (currentMemberDetailSessionId && !appState._isTakingMemberQuiz) {
      const activeSession = (appState.attendance || []).find(s =>
        isIdEqual(s.id, currentMemberDetailSessionId)
      );
      if (activeSession) {
        openMemberSessionDetail(activeSession.id, false);
      }
    } else {
      // Hỗ trợ truy cập trực tiếp bằng Deep Link URL (VD: #sessions/1, #sessions/1/task, #sessions/1/quiz)
      const hash = window.location.hash.replace('#', '');
      if (hash.startsWith('sessions/') || hash.startsWith('session/')) {
        const parts = hash.split('/');
        const sid = parts[1];
        const subTab = ['info', 'task', 'quiz'].includes(parts[2]) ? parts[2] : null;
        if (sid) {
          const matchSession = (appState.attendance || []).find(s =>
            isIdEqual(s.id, sid)
          );
          if (matchSession) {
            openMemberSessionDetail(matchSession.id, false, subTab);
          }
        }
      }
    }

    // Sau khi đã nạp danh sách buổi học & mở đúng chi tiết buổi học, kiểm tra tự động kết nối lại Đấu trường (nếu F5 trong phòng)
    if (sessionStorage.getItem('bht_arena_reconnect')) {
      getMemberQuiz().then(q => q.checkAutoReconnectArena()).catch(() => {});
    }
  } catch (err) {
    hideGlobalLoading();
    console.error('Lỗi tải dữ liệu thành viên:', err);
    showToast('Lỗi tải dữ liệu: ' + (err.message || err.toString()), 'error');
  }
}

export async function refreshMemberData() {
  renderMemberSkeletons(true);
  try {
    const res = await callApi('getAppInitData', {}, { skipCache: true });
    if (res && res.success && res.data) {
      const user = getCurrentMemberUser();
      hydrateAppFromBootstrap(res.data, 'member', user ? user.mssv : '');
      loadMemberData(false, false);
      showToast('Đã làm mới dữ liệu thành công!', 'success');
      return;
    }
  } catch (e) { }
  loadMemberData(false, true); // Bỏ qua cache để luôn lấy dữ liệu mới nhất (fallback)
}

let _lastMemberTabIndex = -1;

/**
 * Chuyển tab trong giao diện Thành viên kèm đồng bộ URL Hash
 * @param {'dashboard'|'sessions'|'labs'|'docs'|'comics'} tab
 */
export function switchMemberTab(tab, updateHash = true) {
  const tabs = ['dashboard', 'sessions', 'labs', 'docs', 'comics'];
  const targetTab = tabs.includes(tab) ? tab : 'dashboard';
  const nextIndex = tabs.indexOf(targetTab);
  const slideDir = _lastMemberTabIndex === -1 || _lastMemberTabIndex === nextIndex
    ? 'up'
    : (nextIndex > _lastMemberTabIndex ? 'right' : 'left');
  _lastMemberTabIndex = nextIndex;

  // 1. Luôn ẩn Sub-view Chi tiết Chuyên đề khi chuyển tab menu sidebar
  const detailSection = document.getElementById('member-tab-session-detail');
  if (detailSection) detailSection.classList.add('hidden');
  setCurrentMemberDetailSessionId(null);

  // 2. Ẩn tất cả các tab chính và cập nhật active state cho desktop nav
  let activeSec = null;
  tabs.forEach(t => {
    const section = document.getElementById('member-tab-' + t);
    const navItem = document.getElementById('tab-btn-' + t);

    if (section) {
      if (t === targetTab) {
        section.classList.remove('hidden');
        activeSec = section;
      } else {
        section.classList.add('hidden');
      }
    }

    if (navItem) {
      if (t === targetTab) {
        navItem.classList.add('active');
      } else {
        navItem.classList.remove('active');
      }
    }
  });

  if (activeSec) animateTabEnter(activeSec, slideDir);

  // Đồng bộ URL Hash lên trình duyệt (không ghi đè khi đang có deep-link #birthday-2512 chờ mở)
  const hasPendingBirthday = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('bht_pending_hash') === '#birthday-2512';
  if (updateHash && !hasPendingBirthday && window.location.hash !== '#' + targetTab) {
    history.replaceState(null, '', '#' + targetTab);
  }

  // Cập nhật Mobile Bottom Tabs
  document.querySelectorAll('[data-mobile-tab]').forEach(btn => {
    const isTarget = btn.getAttribute('data-mobile-tab') === targetTab;
    btn.className = isTarget
      ? 'bht-mobile-nav-btn is-active flex flex-col items-center justify-center gap-1 py-1 text-xs text-accent font-semibold transition-colors'
      : 'bht-mobile-nav-btn flex flex-col items-center justify-center gap-1 py-1 text-xs text-ink-muted hover:text-ink font-medium transition-colors';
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

  if (targetTab === 'labs') {
    getMemberVisualLab()
      .then((m) => m.renderMemberLabCatalogTab())
      .catch(() => {});
  }

  if (targetTab === 'docs') {
    ensureMemberDocsLoaded(false);
  }

  if (targetTab === 'comics') {
    getMemberComics()
      .then((m) => m.renderMemberComicsTab())
      .catch(() => {});
  }
}

let currentMemberAuditFilter = 'ALL';

/**
 * Lọc bảng nhật ký điểm danh học vụ (Tất cả / Đang mở / Đã kết thúc)
 * @param {'ALL'|'OPEN'|'CLOSED'} filter
 */
export function filterMemberAuditTable(filter = 'ALL') {
  currentMemberAuditFilter = filter;

  // Cập nhật trạng thái active của tab buttons
  const filterTabsContainer = document.getElementById('member-audit-filter-tabs');
  if (filterTabsContainer) {
    filterTabsContainer.querySelectorAll('button').forEach(btn => {
      const f = btn.getAttribute('data-filter');
      btn.className = f === filter
        ? 'bht-audit-filter-btn bht-tab-btn active'
        : 'bht-audit-filter-btn bht-tab-btn';
    });
    syncTabGroupIndicator(filterTabsContainer, { scrollActive: true });
  }

  // Reset về trang 1 và re-render bảng dữ liệu
  resetPagination('member-audit');
  renderMemberAuditTable();
  animateFilterSwap(document.getElementById('member-attendance-audit-tbody'));
}

/**
 * Render Bảng Nhật Ký Điểm Danh Chi Tiết với phân trang
 */
export function renderMemberAuditTable() {
  const auditTbody = document.getElementById('member-attendance-audit-tbody');
  const pagEl = document.getElementById('member-attendance-audit-pagination');
  if (!auditTbody) return;

  const user = getCurrentMemberUser();
  const sessions = appState.attendance || [];

  if (sessions.length === 0) {
    auditTbody.innerHTML = renderMemberAttendanceAuditTable([], user.mssv, 'ALL');
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  // Áp dụng filter tab nếu có
  const filtered = sessions.filter(s => {
    if (currentMemberAuditFilter === 'OPEN') return Boolean(s.is_open);
    if (currentMemberAuditFilter === 'CLOSED') return !s.is_open;
    return true;
  });

  if (filtered.length === 0) {
    auditTbody.innerHTML = `
      <tr>
        <td colspan="5" class="py-8 text-center text-ink-muted italic font-mono text-xs">
          Không có buổi sinh hoạt nào phù hợp với bộ lọc "${currentMemberAuditFilter}".
        </td>
      </tr>
    `;
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const { pagedItems } = paginate('member-audit', filtered, {
    pageSize: 6,
    pageSizeOptions: [4, 6, 10, 20],
    onPageChange: () => renderMemberAuditTable()
  });

  auditTbody.innerHTML = renderMemberAttendanceAuditTable(pagedItems, user.mssv, 'ALL', appState.absences || []);

  if (pagEl) {
    pagEl.innerHTML = renderPagination('member-audit', { showPageSize: false });
  }
}

/**
 * Render toàn bộ Dashboard thành viên (Spotlight, DRL Widget, Audit Table, Roadmap, Docs)
 */
export function renderMemberDashboard() {
  const user = getCurrentMemberUser();
  const sessions = appState.attendance || [];

  // Cập nhật số lượng hoạt động
  const auditCountEl = document.getElementById('member-audit-count');
  if (auditCountEl) {
    auditCountEl.textContent = `${sessions.length} hoạt động`;
  }

  // 1. Render Spotlight Buổi Học Mới Nhất / Đang Diễn Ra
  const openSession = sessions.find(s => Boolean(s.is_open));
  const targetSession = openSession || sessions[0] || null;
  const spotlightContainer = document.getElementById('member-spotlight-container');
  if (spotlightContainer) {
    let userAttended = false;
    let userAbsence = null;
    if (targetSession) {
      userAttended = isMemberAttendedSession(targetSession, user.mssv);
      const allAbs = appState.absences || [];
      const cleanUserMssv = String(user.mssv || '').trim().toUpperCase();
      userAbsence = allAbs.find(a =>
        isIdEqual(a.session_id, targetSession.id) &&
        String(a.mssv || '').trim().toUpperCase() === cleanUserMssv &&
        String(a.status || '').toLowerCase() !== 'cancelled'
      ) || null;
    }

    spotlightContainer.innerHTML = renderMemberSpotlightCard(targetSession, userAttended, userAbsence);
  }

  // Render Banner 20/10 (Tự động cá nhân hóa theo giới tính - nạp lười)
  const oct20Container = document.getElementById('member-oct20-banner-container');
  if (oct20Container) {
    getGift().then(g => {
      const targetEl = document.getElementById('member-oct20-banner-container');
      if (targetEl) targetEl.innerHTML = g.renderGift2010Banner(user);
    }).catch(() => {});
  }

  // 2. Render Widget Tiến Độ ĐRL & Thống kê
  renderMemberStats();

  // 2b. Render Mini Sân Khấu Phòng Lab (nhẹ, không tải trước lessonPlayer.js)
  getMemberVisualLab()
    .then((m) => m.renderMemberOverviewLabShowcase(targetSession))
    .catch(() => {});

  // 3. Render Bảng Nhật Ký Điểm Danh Chi Tiết (Audit Log Table) có phân trang
  renderMemberAuditTable();

  // 4. Render danh sách lộ trình chuyên đề & kho học liệu
  renderMemberSessions();
  renderMemberDocs();

  // 5. Cập nhật trung tâm Thông báo thành viên
  renderMemberNotificationsUI();
}

/**
 * Tính toán tiến độ Điểm Rèn Luyện (ĐRL) & Chuyên cần của thành viên
 * @param {number} attendedCount Số buổi đã tham gia
 * @param {number} totalSessions Tổng số buổi sinh hoạt
 * @param {number} approvedTasks Số bài tập đã đạt
 * @param {number} totalTasks Tổng số bài tập được giao
 * @returns {Object} Thông số tiến độ và khuyến nghị
 */
export function calculateDrlProgress(attendedCount = 0, totalSessions = 0, approvedTasks = 0, totalTasks = 0, excusedCount = 0, unexcusedCount = 0, pendingAbsenceCount = 0) {
  const rate = totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : (attendedCount > 0 ? 100 : 0);

  let drlTier = 'GOOD';
  let drlTierLabel = 'Đạt chuẩn';
  let drlPointsText = '+10 ĐRL';
  let drlBadgeClass = 'bht-badge-ok';
  let nextMilestoneTip = '';

  if (rate >= 80) {
    drlTier = 'EXCELLENT';
    drlTierLabel = 'Xuất sắc';
    drlPointsText = '+15 ĐRL';
    drlBadgeClass = 'bht-badge-ok';
    nextMilestoneTip = 'Tuyệt vời! Bạn đạt mức chuyên cần xuất sắc (≥80%), đủ điều kiện nhận trọn vẹn +15 Điểm Rèn Luyện và xét khen thưởng cuối kỳ.';
  } else if (rate >= 50) {
    drlTier = 'GOOD';
    drlTierLabel = 'Đạt chuẩn';
    drlPointsText = '+10 ĐRL';
    drlBadgeClass = 'bht-badge-ok';
    const target80 = Math.ceil(0.8 * totalSessions);
    const needed = Math.max(1, target80 - attendedCount);
    nextMilestoneTip = `Đạt tiêu chuẩn cộng +10 ĐRL học kỳ. Bạn chỉ cần tham gia thêm ${needed} buổi sinh hoạt để nâng mức lên Xuất sắc (+15 ĐRL).`;
  } else {
    drlTier = 'NEEDS_WORK';
    drlTierLabel = 'Cần cố gắng';
    drlPointsText = '+0 ĐRL';
    drlBadgeClass = 'bht-badge-warn';
    const target50 = Math.ceil(0.5 * totalSessions);
    const needed = Math.max(1, target50 - attendedCount);
    nextMilestoneTip = `Hiện chưa đủ điều kiện xét ĐRL học kỳ (<50%). Hãy tham gia thêm ít nhất ${needed} buổi sinh hoạt nữa để đạt chuẩn.`;
  }

  return {
    attendedCount,
    totalSessions,
    attendanceRate: rate,
    approvedTasks,
    totalTasks,
    excusedCount,
    unexcusedCount,
    pendingAbsenceCount,
    drlTier,
    drlTierLabel,
    drlPointsText,
    drlBadgeClass,
    nextMilestoneTip
  };
}

/**
 * Render các thẻ thống kê tổng quan và Widget Tiến độ Điểm rèn luyện
 */
function renderMemberStats() {
  const tasks = appState.tasks || [];
  const subs = appState.submissions || [];
  const atts = appState.attendance || [];
  const allAbs = appState.absences || [];
  const user = getCurrentMemberUser();
  const cleanMssv = String(user.mssv || '').trim().toUpperCase();

  const tEl = document.getElementById('stat-member-tasks') || document.getElementById('stat-open-tasks');
  const sEl = document.getElementById('stat-member-submits') || document.getElementById('stat-my-submissions');
  const aEl = document.getElementById('stat-member-attendance') || document.getElementById('stat-my-attendance');

  // Đếm số bài tập của thành viên
  const myTasks = tasks.filter(t => {
    const target = String(t.assignee_type || 'ALL').trim().toUpperCase();
    return target === 'ALL' || target === cleanMssv;
  });
  const pendingTasks = myTasks.filter(t => {
    const sub = subs.find(s => isIdEqual(s.task_id, t.id));
    return !sub || String(sub.status || '').toLowerCase() === 'rejected';
  });
  const approvedTasks = subs.filter(s => String(s.status || '').toLowerCase() === 'approved').length;

  if (tEl) tEl.textContent = pendingTasks.length;
  if (sEl) sEl.textContent = subs.length;

  // Lọc danh sách buổi sinh hoạt học thuật thực tế
  const realSessions = atts.filter(s => !isIdEqual(s.id, 'SESSION_GENERAL'));
  const totalSessionsCount = realSessions.length > 0 ? realSessions.length : atts.length;

  let attendedCount = 0;
  let excusedCount = 0;
  let unexcusedCount = 0;
  let pendingAbsenceCount = 0;
  let openSession = null;
  let hasAttendedOpenSession = false;

  realSessions.forEach(s => {
    const isAttended = isMemberAttendedSession(s, cleanMssv);
    if (isAttended) attendedCount++;

    const isOpen = Boolean(s.is_open);
    const isClosed = !isOpen;

    if (isOpen) {
      if (!openSession) {
        openSession = s;
        hasAttendedOpenSession = isAttended;
      }
    }

    // Đếm số buổi vắng có phép và không phép
    if (!isAttended) {
      const userAbs = allAbs.find(a =>
        isIdEqual(a.session_id, s.id) &&
        String(a.mssv || '').trim().toUpperCase() === cleanMssv &&
        String(a.status || '').toLowerCase() !== 'cancelled'
      );
      if (userAbs) {
        const absStatus = String(userAbs.status || '').trim().toLowerCase();
        if (absStatus === 'approved') {
          excusedCount++;
        } else if (absStatus === 'pending') {
          pendingAbsenceCount++;
        } else if (absStatus === 'rejected') {
          unexcusedCount++;
        }
      } else if (isClosed) {
        unexcusedCount++;
      }
    }
  });

  if (aEl) aEl.textContent = attendedCount;

  // 1. Render Widget Tiến Độ Điểm Rèn Luyện (DRL Tracker)
  const drlContainer = document.getElementById('member-drl-widget-container');
  if (drlContainer) {
    const drlData = calculateDrlProgress(attendedCount, totalSessionsCount, approvedTasks, myTasks.length, excusedCount, unexcusedCount, pendingAbsenceCount);
    drlContainer.innerHTML = renderMemberDrlWidget(drlData);
  }

  // 2. Cập nhật Smart Attendance Banner thông minh
  const chipEl = document.getElementById('member-session-status-chip');
  const bannerDescEl = document.getElementById('member-attendance-banner-desc');
  const formQuickEl = document.getElementById('form-quick-attendance');
  const bannerAttendedEl = document.getElementById('member-attendance-banner-attended');
  const bannerNextEl = document.getElementById('member-attendance-banner-next');
  const btnBannerViewOpen = document.getElementById('btn-banner-view-open-session');
  const nextBriefEl = document.getElementById('member-next-session-brief');

  if (openSession) {
    if (hasAttendedOpenSession) {
      // Đã điểm danh thành công
      if (formQuickEl) formQuickEl.classList.add('hidden');
      if (bannerNextEl) bannerNextEl.classList.add('hidden');
      if (bannerAttendedEl) bannerAttendedEl.classList.remove('hidden');
      if (btnBannerViewOpen) btnBannerViewOpen.setAttribute('data-id', openSession.id);

      if (chipEl) {
        chipEl.className = 'bht-badge bht-badge-ok text-[10px] font-bold';
        chipEl.innerHTML = '<i class="fa-solid fa-check mr-1 text-[9px]"></i>Đã có mặt';
      }
      if (bannerDescEl) {
        bannerDescEl.textContent = `Bạn đã xác nhận có mặt trong buổi "${openSession.title}". Hãy mở tài liệu hoặc xem bài tập để theo dõi.`;
      }
    } else {
      // Đang mở và chưa điểm danh
      if (bannerAttendedEl) bannerAttendedEl.classList.add('hidden');
      if (bannerNextEl) bannerNextEl.classList.add('hidden');
      if (formQuickEl) formQuickEl.classList.remove('hidden');

      if (chipEl) {
        chipEl.className = 'bht-badge bht-badge-ok text-[10px] font-bold';
        chipEl.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-badge-dot mr-1"></span> Đang mở PIN';
      }
      if (bannerDescEl) {
        bannerDescEl.textContent = `Buổi học "${openSession.title}" đang diễn ra. Nhập mã PIN 6 số trên màn hình chiếu:`;
      }
    }
  } else {
    // Không có buổi nào mở điểm danh
    if (formQuickEl) formQuickEl.classList.add('hidden');
    if (bannerAttendedEl) bannerAttendedEl.classList.add('hidden');
    if (bannerNextEl) bannerNextEl.classList.remove('hidden');

    if (chipEl) {
      chipEl.className = 'bht-badge bg-subtle text-ink-muted text-[10px]';
      chipEl.textContent = 'Lịch sắp tới';
    }

    const nextSession = realSessions.find(s => Boolean(s.is_open)) || realSessions[0];
    if (nextBriefEl && nextSession) {
      nextBriefEl.textContent = `${nextSession.session_date || 'Thứ Năm 19:30'} · ${(nextSession.title || '').slice(0, 30)}...`;
    }
    if (bannerDescEl) {
      bannerDescEl.textContent = nextSession
        ? `Buổi học tiếp theo: ${nextSession.title} (${nextSession.session_date || 'Chưa xếp lịch'}).`
        : 'Hiện chưa có buổi sinh hoạt nào mở điểm danh.';
    }
  }
}

// ====================================================================
// PHÂN HỆ BÀI TẬP & NỘP BÀI (MEMBER SUBMISSIONS)
// Re-export từ ./member/memberSubmissions.js để tinh giản kích thước module
// ====================================================================
export * from './member/memberSubmissions.js';

// ====================================================================
// PHÂN HỆ KHO HỌC LIỆU & TÀI LIỆU (MEMBER DOCS)
// Re-export từ ./member/memberDocs.js để tinh giản kích thước module
// ====================================================================
export * from './member/memberDocs.js';




// ====================================================================
// PHÂN HỆ BUỔI SINH HOẠT & ĐIỂM DANH (MEMBER SESSIONS)
// Re-export từ ./member/memberSessions.js để tinh giản kích thước module
// ====================================================================
export * from './member/memberSessions.js';

setNotificationUserResolver(() => getCurrentMemberUser());

export function checkAutoReconnectArena() {
  if (!sessionStorage.getItem('bht_arena_reconnect')) return Promise.resolve();
  return getMemberQuiz().then(q => q.checkAutoReconnectArena());
}

export * from './member/memberNotifications.js';
