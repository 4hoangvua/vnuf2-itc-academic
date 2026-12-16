// ====================================================================
// MODULE QUẢN LÝ BUỔI SINH HOẠT, ĐIỂM DANH & NHIỆM VỤ ADMIN
// (ADMIN SESSIONS, ATTENDANCE & TASKS CONTROLLER)
// ====================================================================

import { callApi } from '../../services/api.js';
import { sanitizeUrl } from '../../utils/dom.js';
import { 
  appState, 
  uiActionLocks, 
  isIdEqual,
  buildDriveFolderUrl,
  getSessionAttendeeMssvs,
  showToast, 
  escapeHtml, 
  setFormControlsDisabled, 
  setButtonLoading, 
  showFormError, 
  clearFormError, 
  diffRenderList,
  formatForDateTimeLocal,
  animateTabEnter
} from '../ui.js';
import { 
  adminSessionCardTemplate, 
  emptyStateTemplate, 
  renderAttendeeRow, 
  formatCheckinTimestamp,
  renderSubmissionRow, 
  uiTopicTagBadge, 
  formatSessionDateVN, 
  uiEmptyState, 
  renderTopicFilterBarHtml, 
  matchesTopicCategory, 
  extractDynamicTopics 
} from '../templates.js';
import { openProjectorMode, closeProjectorMode } from '../projector.js';
import { paginate, renderPagination, resetPagination } from '../pagination.js';
import { getLatestSubmissionsPerMember } from './adminSubmissions.js';
import { updateAdminStats } from '../admin.js';

// ====================================================================
// 1. PHÂN HỆ QUẢN LÝ NHIỆM VỤ
// ====================================================================

export function renderAdminTasksGrid() {
  const container = document.getElementById('admin-tasks-grid');
  if (!container) return;

  const tasks = appState.tasks || [];

  if (tasks.length === 0) {
    container.innerHTML = `<div class="col-span-full py-8 text-center text-ink-muted">Chưa có nhiệm vụ nào được tạo!</div>`;
    return;
  }

  container.innerHTML = tasks.map(t => {
    const isOpen = Boolean(t.is_open);
    const isProcessing = uiActionLocks.activeTaskToggleIds.has(String(t.id));

    return `
      <div class="bht-card p-5 flex flex-col justify-between hover:border-strong transition-colors">
        <div>
          <div class="flex items-start justify-between">
            <span class="bht-badge-mono text-accent font-bold">${escapeHtml(t.id)}</span>
            <span class="bht-badge ${isOpen ? 'bht-badge-ok' : 'bg-subtle text-ink-faint'}">
              ${isOpen ? 'Đang mở' : 'Đã đóng'}
            </span>
          </div>
          <h4 class="bht-heading-serif text-sm sm:text-base font-semibold text-ink mt-2">${escapeHtml(t.title)}</h4>
          <p class="text-xs text-ink-muted mt-1 line-clamp-2 leading-relaxed">${escapeHtml(t.description || '')}</p>
        </div>
        <div class="mt-4 pt-3 border-hairline flex items-center justify-between text-xs border-t">
          <span class="text-ink-faint font-mono text-[11px]">Hạn: ${t.deadline ? formatSessionDateVN(t.deadline) : 'N/A'}</span>
          <button 
            data-action="toggle-task-status"
            data-id="${escapeHtml(t.id)}"
            data-status="${isOpen ? 'false' : 'true'}"
            ${isProcessing ? 'disabled' : ''}
            class="bht-btn bht-btn-secondary bht-btn-xs ${isProcessing ? 'opacity-60 pointer-events-none' : ''}"
          >
            <i class="fa-solid ${isProcessing ? 'fa-circle-notch fa-spin' : (isOpen ? 'fa-lock' : 'fa-lock-open')} text-xs mr-1"></i>
            <span>${isOpen ? 'Đóng nhiệm vụ' : 'Mở lại'}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

export async function handleToggleTaskStatus(taskId, targetStatus) {
  const lockKey = String(taskId);
  if (uiActionLocks.activeTaskToggleIds.has(lockKey)) return;

  const isTargetOpen = typeof targetStatus === 'boolean'
    ? targetStatus
    : (String(targetStatus).toLowerCase() === 'open' || String(targetStatus).toLowerCase() === 'true');

  uiActionLocks.activeTaskToggleIds.add(lockKey);
  renderAdminTasksGrid();

  try {
    const res = await callApi('toggleTaskStatus', {
      id: taskId,
      is_open: isTargetOpen
    });

    uiActionLocks.activeTaskToggleIds.delete(lockKey);

    if (res && res.success) {
      showToast(res.message, 'success');
      // Cập nhật State cục bộ
      const target = (appState.tasks || []).find(t => isIdEqual(t.id, taskId));
      if (target) target.is_open = isTargetOpen;
      // Cập nhật session.tasks nếu có
      (appState.attendance || []).forEach(s => {
        if (Array.isArray(s.tasks)) {
          const st = s.tasks.find(item => isIdEqual(item.id, taskId));
          if (st) st.is_open = isTargetOpen;
        }
      });
      // CHỈ VẼ LẠI GRID NHIỆM VỤ & PANEL CHI TIẾT (KHÔNG TẢI LẠI TRANG)
      renderAdminTasksGrid();
      if (currentAdminActiveSessionId) {
        const currentSession = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
        if (currentSession) renderDetailTaskPanel(currentSession);
      }
      updateAdminStats();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể cập nhật nhiệm vụ!', 'error');
      renderAdminTasksGrid();
    }
  } catch (err) {
    uiActionLocks.activeTaskToggleIds.delete(lockKey);
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
    renderAdminTasksGrid();
  }
}

export function openCreateTaskModal(defaultSessionId = 'GENERAL') {
  const form = document.getElementById('form-create-task');
  if (form) form.reset();
  setFormControlsDisabled(form, false);

  const assigneeInput = document.getElementById('task-input-assignee');
  if (assigneeInput) assigneeInput.value = 'ALL';

  const sessionSelect = document.getElementById('task-input-session');
  if (sessionSelect) {
    const sessions = appState.attendance || [];
    sessionSelect.innerHTML = `
      <option value="GENERAL">Nhiệm vụ chung (Không thuộc buổi sinh hoạt nào)</option>
      ${sessions.map(s => `
        <option value="${escapeHtml(s.id)}" ${isIdEqual(s.id, defaultSessionId) ? 'selected' : ''}>
          ${escapeHtml(s.id)} - ${escapeHtml(s.title)}
        </option>
      `).join('')}
    `;
  }

  const modal = document.getElementById('modal-create-task');
  if (modal) modal.classList.remove('hidden');
}

export function openCreateTaskForSession(sessionId) {
  openCreateTaskModal(sessionId);
}

export function closeCreateTaskModal() {
  const modal = document.getElementById('modal-create-task');
  if (modal) modal.classList.add('hidden');
}

export async function handleCreateTask(e) {
  if (e && e.preventDefault) e.preventDefault();

  const form = document.getElementById('form-create-task');
  const btn = document.getElementById('btn-submit-create-task');
  const cancelBtn = document.getElementById('btn-cancel-create-task');

  const titleInput = document.getElementById('task-input-title');
  const deadlineInput = document.getElementById('task-input-deadline');
  const descInput = document.getElementById('task-input-desc');
  const assigneeInput = document.getElementById('task-input-assignee');
  const sessionSelect = document.getElementById('task-input-session');

  const title = titleInput ? titleInput.value.trim() : '';
  const deadline = deadlineInput ? deadlineInput.value : '';
  const description = descInput ? descInput.value.trim() : '';
  const assigneeType = assigneeInput ? assigneeInput.value.trim() || 'ALL' : 'ALL';
  const sessionId = sessionSelect ? sessionSelect.value : 'GENERAL';

  clearFormError(form);

  if (!title) {
    showFormError(form, 'Vui lòng nhập tiêu đề bài tập / nhiệm vụ!', titleInput);
    return;
  }

  if (!deadline) {
    showFormError(form, 'Vui lòng chọn hạn nộp cho bài tập!', deadlineInput);
    return;
  }

  setFormControlsDisabled(form, true);
  if (cancelBtn) cancelBtn.disabled = true;
  if (btn) setButtonLoading(btn, true);

  const payload = {
    title,
    description,
    assignee_type: assigneeType,
    deadline,
    session_id: sessionId === 'GENERAL' ? null : sessionId
  };

  try {
    const res = await callApi('createTask', payload);

    setFormControlsDisabled(form, false);
    if (cancelBtn) cancelBtn.disabled = false;
    if (btn) setButtonLoading(btn, false);

    if (res && res.success) {
      showToast(res.message, 'success');
      closeCreateTaskModal();

      // Thêm ngay nhiệm vụ mới vào State
      const createdTaskId = (res.data && res.data.id) || res.id || (Date.now() % 2147483647);
      const newTask = (res.data && res.data.id !== undefined) ? res.data : {
        id: createdTaskId,
        session_id: payload.session_id,
        title: payload.title,
        description: payload.description,
        assignee_type: payload.assignee_type,
        deadline: payload.deadline,
        folder_id: (res.data && res.data.folder_id) || res.folder_id || '',
        is_open: true
      };
      appState.tasks.unshift(newTask);

      // CẬP NHẬT CỤC BỘ TẠI CHỖ
      renderAdminTasksGrid();
      updateAdminStats();
    } else {
      showFormError(form, (res && res.message) ? res.message : 'Không thể tạo nhiệm vụ!');
    }
  } catch (err) {
    setFormControlsDisabled(form, false);
    if (cancelBtn) cancelBtn.disabled = false;
    if (btn) setButtonLoading(btn, false);
    showFormError(form, 'Lỗi: ' + (err.message || err.toString()));
  }
}

// ====================================================================
// 2. PHÂN HỆ BUỔI SINH HOẠT & ĐIỂM DANH PIN
// ====================================================================

export function handleFilterAdminAttendance(cat) {
  appState.adminAttendanceCategory = cat || 'ALL';
  resetPagination('admin-attendance');
  renderAdminAttendanceGrid();
}

export function handleSearchAdminAttendance(query) {
  appState.adminAttendanceSearchQuery = String(query || '').trim();
  resetPagination('admin-attendance');
  renderAdminAttendanceGrid();
}

export function renderAdminAttendanceGrid() {
  const container = document.getElementById('admin-attendance-grid');
  const pagEl = document.getElementById('admin-attendance-pagination');
  if (!container) return;

  const sessions = appState.attendance || [];
  const cat = appState.adminAttendanceCategory || 'ALL';
  const search = (appState.adminAttendanceSearchQuery || '').toLowerCase().trim();

  // 1. Đồng bộ dải nút Filter Pills động tái sử dụng
  const filterContainer = document.getElementById('admin-attendance-category-filters');
  if (filterContainer) {
    filterContainer.innerHTML = renderTopicFilterBarHtml({
      activeCat: cat,
      items: sessions,
      tagField: 'category_tag',
      actionName: 'filter-admin-attendance'
    });
  }

  const filtered = sessions.filter(s => {
    // 1. Lọc theo danh mục / tag
    if (cat !== 'ALL' && !matchesTopicCategory(s.category_tag, cat)) {
      return false;
    }

    // 2. Lọc theo từ khóa tìm kiếm
    if (search) {
      const matchText = (
        (s.title || '') + ' ' +
        (s.location || '') + ' ' +
        (s.description || '') + ' ' +
        (s.category_tag || '') + ' ' +
        (s.id || '')
      ).toLowerCase();
      if (!matchText.includes(search)) return false;
    }

    return true;
  });

  if (filtered.length === 0) {
    const isFiltered = (cat !== 'ALL' || Boolean(search));
    const msg = isFiltered 
      ? 'Không tìm thấy buổi sinh hoạt nào phù hợp với bộ lọc hoặc từ khóa!' 
      : 'Chưa có buổi sinh hoạt nào được tạo! Bấm "Tạo buổi sinh hoạt mới" để bắt đầu.';
    container.innerHTML = emptyStateTemplate(msg, 'fa-calendar-xmark');
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const allTasks = appState.tasks || [];

  const { pagedItems } = paginate('admin-attendance', filtered, {
    pageSize: 6,
    pageSizeOptions: [4, 6, 10, 20],
    onPageChange: () => renderAdminAttendanceGrid()
  });

  diffRenderList(container, pagedItems, 'id', s => {
    const isOpen = Boolean(s.is_open);
    const attendeeCount = getSessionAttendeeMssvs(s).length;

    const task = (Array.isArray(s.tasks) && s.tasks[0]) || allTasks.find(t => isIdEqual(t.session_id, s.id));
    return adminSessionCardTemplate(s, { attendeeCount, isOpen, taskTitle: task ? (task.title || '') : '' });
  });

  if (pagEl) {
    pagEl.innerHTML = renderPagination('admin-attendance');
  }
}

export function generateRandomPin() {
  const pin = String(Math.floor(100000 + Math.random() * 900000));
  const pinInput = document.getElementById('att-input-pin');
  if (pinInput) pinInput.value = pin;
  return pin;
}

export function populateAttendanceTagSelect(selectId, selectedValue = 'GENERAL') {
  const select = document.getElementById(selectId);
  if (!select) return;

  const sessions = appState.attendance || [];
  const baseOptions = [
    { value: 'GENERAL', label: 'Sinh hoạt & Học vụ chung' },
    { value: 'CHUAN_DAU_RA', label: 'Chuẩn đầu ra MOS / IC3' },
    { value: 'WORD_DO_AN', label: 'Đồ án & Luận văn Word' },
    { value: 'EXCEL_DATA', label: 'Excel & Xử lý số liệu' },
    { value: 'AI_TOOLS', label: 'Kỹ năng AI thực chiến' },
    { value: 'OLYMPIC', label: 'Olympic & Thuật toán' }
  ];

  const dynamicTopics = extractDynamicTopics(sessions, 'category_tag');
  const customTopics = dynamicTopics.filter(t => t.isCustom);

  let html = baseOptions.map(opt => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`).join('\n');
  if (customTopics.length > 0) {
    html += '\n<optgroup label="── Chủ đề đã tạo trước đó ──">';
    customTopics.forEach(t => {
      html += `\n<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`;
    });
    html += '\n</optgroup>';
  }
  html += '\n<option value="CUSTOM">+ Thêm chủ đề mới (Tự nhập)...</option>';
  select.innerHTML = html;
  select.value = selectedValue;
}

export function openCreateAttendanceModal() {
  const form = document.getElementById('form-create-attendance');
  if (form) form.reset();
  setFormControlsDisabled(form, false);
  generateRandomPin();
  populateAttendanceTagSelect('att-input-tag', 'GENERAL');

  const customContainer = document.getElementById('att-custom-tag-container');
  const customInput = document.getElementById('att-input-custom-tag');
  if (customContainer) customContainer.classList.add('hidden');
  if (customInput) customInput.value = '';

  const modal = document.getElementById('modal-create-attendance');
  if (modal) modal.classList.remove('hidden');
}

export function closeCreateAttendanceModal() {
  const modal = document.getElementById('modal-create-attendance');
  if (modal) modal.classList.add('hidden');
}

export async function handleCreateAttendanceSession(e) {
  if (e && e.preventDefault) e.preventDefault();

  const form = document.getElementById('form-create-attendance');
  const btn = document.getElementById('btn-submit-attendance');
  const cancelBtn = document.getElementById('btn-cancel-create-attendance');

  const titleInput = document.getElementById('att-input-title');
  const pinInput = document.getElementById('att-input-pin');

  const title = titleInput ? titleInput.value.trim() : '';
  const tagSelect = document.getElementById('att-input-tag');
  let tag = tagSelect ? tagSelect.value : 'GENERAL';
  if (tag === 'CUSTOM') {
    const customInput = document.getElementById('att-input-custom-tag');
    const customVal = customInput ? customInput.value.trim() : '';
    if (!customVal) {
      showFormError(form, 'Vui lòng nhập tên chủ đề tùy chỉnh!', customInput);
      return;
    }
    tag = customVal;
  }
  const room = document.getElementById('att-input-room') ? document.getElementById('att-input-room').value.trim() : 'Phòng Lab 02 - Tầng 3 Nhà A3';
  const date = document.getElementById('att-input-date') ? document.getElementById('att-input-date').value : '';
  const desc = document.getElementById('att-input-desc') ? document.getElementById('att-input-desc').value.trim() : '';
  const linkInput = document.getElementById('att-input-link');
  const link = linkInput ? linkInput.value.trim() : '';
  const pin = pinInput ? pinInput.value.trim() : '';

  clearFormError(form);

  if (!title) {
    showFormError(form, 'Vui lòng nhập tên buổi sinh hoạt / chuyên đề!', titleInput);
    return;
  }

  if (!/^\d{6}$/.test(pin)) {
    showFormError(form, 'Mã PIN điểm danh phải gồm đúng 6 chữ số!', pinInput);
    return;
  }

  if (link && !/^https?:\/\//i.test(link)) {
    showFormError(form, 'Link tài liệu phải là một đường dẫn URL hợp lệ (bắt đầu bằng http:// hoặc https://)!', linkInput);
    return;
  }

  setFormControlsDisabled(form, true);
  if (cancelBtn) cancelBtn.disabled = true;
  if (btn) setButtonLoading(btn, true);

  try {
    const res = await callApi('createAttendanceSession', {
      title: title,
      pin_code: pin,
      session_date: date,
      category_tag: tag,
      location: room,
      description: desc,
      drive_folder_id: link
    });

    if (res && res.success) {
      closeCreateAttendanceModal();

      const resData = (res && res.data && res.data.data) ? res.data.data : (res && res.data ? res.data : null);
      const createdId = (resData && resData.id) || (res && (res.id || res.session_id)) || (Date.now() % 2147483647);

      const newSession = (resData && resData.id !== undefined) ? {
        ...resData,
        id: resData.id,
        session_attendees: Array.isArray(resData.session_attendees) ? resData.session_attendees : [],
        tasks: Array.isArray(resData.tasks) ? resData.tasks : []
      } : {
        id: createdId,
        title: title,
        pin_code: pin,
        is_open: true,
        session_attendees: [],
        session_date: date,
        category_tag: tag,
        location: room,
        description: desc,
        drive_folder_id: link,
        tasks: []
      };

      appState.attendance.unshift(newSession);
      appState.adminAttendanceCategory = 'ALL';
      appState.adminAttendanceSearchQuery = '';
      resetPagination('admin-attendance');
      renderAdminAttendanceGrid();
      if (res.drive_warning) {
        showToast(`Đã tạo buổi học nhưng chưa tạo được thư mục Drive: ${res.drive_warning}`, 'warning');
      } else {
        showToast('Đã tạo buổi học! Bạn có thể thiết lập mã PIN và bài tập ngay.', 'success');
      }

      // Tự động mở modal chi tiết buổi học vừa tạo
      openAdminSessionDetailModal(newSession.id);
    } else {
      showToast((res && res.message) ? res.message : 'Không thể tạo buổi sinh hoạt!', 'error');
    }
  } catch (err) {
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
  } finally {
    setFormControlsDisabled(form, false);
    if (cancelBtn) cancelBtn.disabled = false;
    if (btn) setButtonLoading(btn, false);
  }
}

// ====================================================================
// 3. TRANG CHI TIẾT BUỔI HỌC CỦA ADMIN (FULL-PAGE MASTER-DETAIL HUB)
// ====================================================================

export let currentAdminActiveSessionId = null;
export let currentAdminSessionSubTab = 'info';

export function getCurrentAdminActiveSessionId() {
  return currentAdminActiveSessionId;
}

export function setCurrentAdminActiveSessionId(id) {
  currentAdminActiveSessionId = id;
}

/**
 * Mở màn hình Sub-view Chi tiết Buổi học (Full Page, không gian rộng rãi)
 * @param {string} sessionId
 */
export function openAdminSessionDetail(sessionId, updateHash = true) {
  const session = (appState.attendance || []).find(s => isIdEqual(s.id, sessionId));
  if (!session) {
    showToast('Không tìm thấy thông tin buổi học!', 'error');
    return;
  }

  currentAdminActiveSessionId = sessionId;
  resetPagination('admin-detail-attendees');
  resetPagination('admin-detail-submissions');

  // Chuyển view: Ẩn danh sách cards, hiện trang chi tiết
  const gridSection = document.getElementById('admin-tab-attendance');
  const detailSection = document.getElementById('admin-tab-session-detail');

  if (gridSection) gridSection.classList.add('hidden');
  if (detailSection) {
    detailSection.classList.remove('hidden');
    animateTabEnter(detailSection);
  }

  // Cập nhật URL Hash trên thanh địa chỉ
  if (updateHash && window.location.hash !== '#attendance/' + sessionId) {
    history.pushState(null, '', '#attendance/' + sessionId);
  }

  // Điền thông tin Header
  const idEl = document.getElementById('admin-detail-session-id');
  const tagEl = document.getElementById('admin-detail-session-tag');
  const roomEl = document.getElementById('admin-detail-session-room');
  const titleEl = document.getElementById('admin-detail-session-title');
  const dateEl = document.getElementById('admin-detail-session-date');
  const statusEl = document.getElementById('admin-detail-session-status');

  if (idEl) idEl.textContent = session.id;
  if (tagEl) tagEl.innerHTML = uiTopicTagBadge(session.category_tag || 'GENERAL');
  if (roomEl) roomEl.textContent = session.location || 'Phòng Lab 02 - Nhà A3';
  if (titleEl) titleEl.textContent = session.title;
  if (dateEl) dateEl.textContent = formatSessionDateVN(session.session_date);

  const isOpen = Boolean(session.is_open);
  if (statusEl) {
    statusEl.className = isOpen ? 'bht-badge bht-badge-ok text-xs' : 'bht-badge bg-subtle text-ink-faint text-xs';
    statusEl.textContent = isOpen ? 'Đang mở điểm danh' : 'Đã khóa PIN';
  }

  // Cập nhật nút khóa/mở PIN trên Header
  const togglePinBtn = document.getElementById('btn-detail-toggle-pin');
  const pinBtnText = document.getElementById('admin-detail-pin-btn-text');
  if (pinBtnText) pinBtnText.textContent = isOpen ? 'Khóa điểm danh' : 'Mở lại điểm danh';
  if (togglePinBtn) {
    togglePinBtn.className = isOpen ? 'bht-btn bht-btn-secondary bht-btn-sm' : 'bht-btn bht-btn-primary bht-btn-sm';
  }

  // 1. Tab Bài giảng & Slide
  const linkInput = document.getElementById('detail-info-link');
  const descInput = document.getElementById('detail-info-desc');
  const slideExtBtn = document.getElementById('btn-open-slide-external');

  const driveUrl = buildDriveFolderUrl(session.drive_folder_id);
  if (linkInput) linkInput.value = driveUrl || '';
  if (descInput) descInput.value = session.description || '';

  // Khối Phòng Lab Trình Chiếu gắn ngay trong tab Nội dung & Slide bài giảng (info)
  import('./adminVisualLab.js')
    .then((a) => a.renderAdminSessionLabPanel(session))
    .catch((err) => console.warn('[AdminSessions] Lỗi render Lab panel:', err));
  if (slideExtBtn) {
    if (driveUrl) {
      slideExtBtn.href = driveUrl;
      slideExtBtn.classList.remove('hidden');
    } else {
      slideExtBtn.classList.add('hidden');
    }
  }

  // 2. Tab Điểm danh & PIN
  const pinDisplay = document.getElementById('admin-detail-pin-display');
  if (pinDisplay) pinDisplay.textContent = session.pin_code || '------';
  renderDetailAttendanceList(session);
  renderDetailAbsenceList(session);

  // 3. Tab Bài tập & Chấm bài
  renderDetailTaskPanel(session);

  // Mở tab hiện tại (hoặc mặc định 'info')
  switchAdminSessionSubTab(currentAdminSessionSubTab || 'info');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Alias tương thích ngược
export const openAdminSessionDetailModal = openAdminSessionDetail;
export const closeAdminSessionDetailModal = backToAdminSessionsList;

/**
 * Quay lại danh sách buổi học
 */
export function backToAdminSessionsList() {
  const gridSection = document.getElementById('admin-tab-attendance');
  const detailSection = document.getElementById('admin-tab-session-detail');

  if (detailSection) detailSection.classList.add('hidden');
  if (gridSection) gridSection.classList.remove('hidden');

  closeAdminPinModal();
  currentAdminActiveSessionId = null;

  if (window.location.hash !== '#attendance') {
    history.replaceState(null, '', '#attendance');
  }
}

/**
 * Chuyển đổi giữa các sub-tabs trong màn hình Chi tiết Buổi học
 * @param {'info'|'pin'|'task'|'quiz'} tab
 */
export function switchAdminSessionSubTab(tab) {
  const tabs = ['info', 'pin', 'task', 'quiz'];
  currentAdminSessionSubTab = tab;

  let activeSubPanel = null;
  tabs.forEach(t => {
    const content = document.getElementById('admin-subtab-' + t + '-content');
    const btn = document.getElementById('btn-admin-subtab-' + t);
    if (content) {
      content.classList.toggle('hidden', t !== tab);
      if (t === tab) activeSubPanel = content;
    }
    if (btn) {
      if (t === tab) {
        btn.className = 'px-3.5 py-2 rounded-lg font-semibold text-accent bg-accent-soft border border-hairline flex items-center gap-2 shrink-0 transition-colors';
      } else {
        btn.className = 'px-3.5 py-2 rounded-lg font-medium text-ink-muted hover:text-ink flex items-center gap-2 shrink-0 transition-colors';
      }
    }
  });

  if (activeSubPanel) animateTabEnter(activeSubPanel);

  // Tự động tải dữ liệu trắc nghiệm cho Admin khi mở subtab quiz (nạp lười)
  if (tab === 'quiz' && currentAdminActiveSessionId) {
    import('./adminQuiz.js').then(q => q.loadAdminQuiz(currentAdminActiveSessionId)).catch(() => {});
  }
}

/**
 * Mở Modal Popup PIN chuyên dụng & gọn gàng cho Admin
 */
export function openAdminPinModal() {
  if (!currentAdminActiveSessionId) return;
  const session = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
  if (!session) return;

  const modal = document.getElementById('modal-admin-pin-quickview');
  const pinEl = document.getElementById('admin-modal-pin-display');
  const idEl = document.getElementById('admin-pin-modal-session-id');
  const badgeEl = document.getElementById('admin-modal-pin-status-badge');
  const btnToggleText = document.getElementById('admin-modal-pin-toggle-text');

  if (idEl) idEl.textContent = session.id;
  if (pinEl) pinEl.textContent = session.pin_code || '------';

  const isOpen = Boolean(session.is_open);
  if (badgeEl) {
    badgeEl.className = isOpen ? 'bht-badge bht-badge-ok text-[10px]' : 'bht-badge bg-subtle text-ink-faint text-[10px]';
    badgeEl.textContent = isOpen ? 'Đang mở điểm danh' : 'Đã khóa PIN';
  }
  if (btnToggleText) {
    btnToggleText.textContent = isOpen ? 'Khóa điểm danh' : 'Mở lại điểm danh';
  }

  if (modal) modal.classList.remove('hidden');
}

/**
 * Đóng Modal Popup PIN
 */
export function closeAdminPinModal() {
  const modal = document.getElementById('modal-admin-pin-quickview');
  if (modal) modal.classList.add('hidden');
}

/**
 * Lọc danh sách sinh viên có mặt trong buổi học theo ô tìm kiếm
 * @param {string} query
 */
export function filterSessionAttendees(query) {
  if (!currentAdminActiveSessionId) return;
  const session = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
  resetPagination('admin-detail-attendees');
  if (session) renderDetailAttendanceList(session, (query || '').trim().toLowerCase());
}

/**
 * Render bảng danh sách sinh viên đã điểm danh (Rộng rãi & Thoáng đãng)
 */
function renderDetailAttendanceList(session, filterQuery = '') {
  const tbody = document.getElementById('admin-detail-attendance-tbody');
  const countEl = document.getElementById('admin-detail-attended-count');
  const pagEl = document.getElementById('admin-detail-attendance-pagination');
  if (!tbody) return;

  // Cấu trúc quan hệ chuẩn v2.2 session.session_attendees
  const rawAttendees = Array.isArray(session.session_attendees) ? session.session_attendees : [];
  const attendeeMap = new Map();
  rawAttendees.forEach(item => {
    const rec = (typeof item === 'object' && item !== null) ? item : { mssv: String(item || '').trim() };
    const cleanMssv = String(rec.mssv || '').trim().toUpperCase();
    if (cleanMssv && !attendeeMap.has(cleanMssv)) {
      attendeeMap.set(cleanMssv, { ...rec, mssv: cleanMssv });
    }
  });
  const attendeeList = Array.from(attendeeMap.values());

  if (countEl) countEl.textContent = getSessionAttendeeMssvs(session).length;

  if (attendeeList.length === 0) {
    tbody.innerHTML = uiEmptyState({
      isTableRow: true,
      colspan: 5,
      title: 'Chưa có sinh viên nào điểm danh trong buổi học này.'
    });
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const allMembers = appState.members || [];
  let filtered = attendeeList;

  if (filterQuery) {
    filtered = attendeeList.filter(item => {
      const mssv = String(item.mssv || '').toLowerCase();
      const mem = allMembers.find(m => String(m.mssv || '').toLowerCase() === mssv);
      const name = mem ? (mem.full_name || '').toLowerCase() : '';
      return mssv.includes(filterQuery) || name.includes(filterQuery);
    });
  }

  if (filtered.length === 0) {
    tbody.innerHTML = uiEmptyState({
      isTableRow: true,
      colspan: 5,
      title: `Không tìm thấy sinh viên nào khớp với "${escapeHtml(filterQuery)}".`
    });
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const { pagedItems } = paginate('admin-detail-attendees', filtered, {
    pageSize: 10,
    pageSizeOptions: [5, 10, 20, 50],
    onPageChange: () => renderDetailAttendanceList(session, filterQuery)
  });

  tbody.innerHTML = pagedItems.map(item => {
    const mssv = String(item.mssv || '').trim();
    const mem = allMembers.find(m => isIdEqual(m.mssv, mssv)) || { mssv, full_name: 'Sinh viên ' + mssv, email: '' };
    const checkinTime = formatCheckinTimestamp(item.checkin_at, session.session_date);
    const method = item.method || 'pin';
    return renderAttendeeRow(mem, checkinTime, method);
  }).join('');

  if (pagEl) {
    pagEl.innerHTML = renderPagination('admin-detail-attendees');
  }
}

const ABSENCE_REASON_LABELS = {
  'TRUNG_LICH_HOC': 'Trùng lịch học / thi',
  'LY_DO_SUC_KHOE': 'Sức khỏe / Ốm đau',
  'VIEC_GIA_DINH': 'Việc gia đình',
  'LY_DO_KHAC': 'Lý do khác'
};

/**
 * Render bảng danh sách đơn xin vắng mặt của sinh viên trong buổi học
 * @param {Object} session
 */
export function renderDetailAbsenceList(session) {
  const tbody = document.getElementById('admin-detail-absence-tbody');
  const countEl = document.getElementById('admin-detail-absence-count');
  const pendingBadgeEl = document.getElementById('admin-detail-absence-pending-badge');
  const pagEl = document.getElementById('admin-detail-absence-pagination');
  if (!tbody) return;

  const allAbsences = appState.absences || [];
  const absencesForSession = allAbsences.filter(a => isIdEqual(a.session_id, session.id));

  if (countEl) countEl.textContent = absencesForSession.length;

  const pendingCount = absencesForSession.filter(a => String(a.status || 'pending').toLowerCase() === 'pending').length;
  if (pendingBadgeEl) {
    if (pendingCount > 0) {
      pendingBadgeEl.textContent = `${pendingCount} chờ duyệt`;
      pendingBadgeEl.classList.remove('hidden');
    } else {
      pendingBadgeEl.classList.add('hidden');
    }
  }

  if (absencesForSession.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="py-8 text-center text-ink-muted">
          <i class="fa-regular fa-clipboard-check text-2xl mb-1.5 text-ink-faint block"></i>
          <span>Không có đơn xin vắng mặt nào cho buổi sinh hoạt này.</span>
        </td>
      </tr>
    `;
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const { pagedItems } = paginate('admin-detail-absences', absencesForSession, {
    pageSize: 5,
    pageSizeOptions: [5, 10, 20],
    onPageChange: () => renderDetailAbsenceList(session)
  });

  const allMembers = appState.members || [];

  tbody.innerHTML = pagedItems.map(a => {
    const cleanMssv = String(a.mssv || '').trim().toUpperCase();
    const mem = allMembers.find(m => isIdEqual(m.mssv, cleanMssv));
    const studentName = (mem && mem.full_name) || a.student_name || ('Sinh viên ' + cleanMssv);
    const reasonLabel = ABSENCE_REASON_LABELS[a.reason] || a.reason || 'Lý do khác';
    const status = String(a.status || 'pending').toLowerCase();

    let statusBadge = '';
    if (status === 'approved') {
      statusBadge = '<span class="bht-badge bht-badge-ok text-[10px]">Có phép</span>';
    } else if (status === 'rejected') {
      statusBadge = '<span class="bht-badge bht-badge-err text-[10px]">Từ chối</span>';
    } else if (status === 'cancelled') {
      statusBadge = '<span class="bht-badge bg-subtle text-ink-muted text-[10px]">Đã hủy</span>';
    } else {
      statusBadge = '<span class="bht-badge bht-badge-warn text-[10px]">Chờ duyệt</span>';
    }

    const proofLink = a.evidence_link ? `
      <a href="${escapeHtml(sanitizeUrl(a.evidence_link))}" target="_blank" rel="noopener noreferrer" class="bht-btn bht-btn-secondary bht-btn-xs text-accent" title="Xem link minh chứng">
        <i class="fa-solid fa-arrow-up-right-from-square"></i>
      </a>
    ` : '<span class="text-ink-faint text-[11px]">—</span>';

    return `
      <tr class="hover:bg-subtle/30 transition-colors">
        <td class="font-mono text-accent font-semibold">${escapeHtml(a.mssv)}</td>
        <td class="font-medium text-ink">${escapeHtml(studentName)}</td>
        <td>
          <span class="bht-badge bg-subtle text-ink-muted text-[10px]">${escapeHtml(reasonLabel)}</span>
        </td>
        <td class="text-xs text-ink-muted max-w-xs break-words whitespace-pre-line leading-relaxed">
          ${escapeHtml(a.details || '—')}
        </td>
        <td class="text-center">${proofLink}</td>
        <td class="text-center">${statusBadge}</td>
        <td class="text-center">
          <div class="inline-flex items-center gap-1.5">
            <button 
              type="button"
              data-action="open-admin-review-absence-modal" 
              data-id="${escapeHtml(a.id)}" 
              class="bht-btn bht-btn-secondary bht-btn-xs text-accent font-medium hover:bg-accent-soft" 
              title="Xem toàn văn đơn và xét duyệt"
            >
              <i class="fa-solid fa-eye mr-1"></i>Xem / Duyệt
            </button>
            <button 
              type="button"
              data-action="admin-review-absence" 
              data-id="${escapeHtml(a.id)}" 
              data-status="approved"
              class="bht-btn bht-btn-ghost bht-btn-icon text-ok hover:bg-emerald-500/10 ${status === 'approved' ? 'opacity-30 pointer-events-none' : ''}" 
              title="Duyệt nhanh có phép"
            >
              <i class="fa-solid fa-check"></i>
            </button>
            <button 
              type="button"
              data-action="admin-review-absence" 
              data-id="${escapeHtml(a.id)}" 
              data-status="rejected"
              class="bht-btn bht-btn-ghost bht-btn-icon text-err hover:bg-rose-500/10 ${status === 'rejected' ? 'opacity-30 pointer-events-none' : ''}" 
              title="Từ chối nhanh"
            >
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  if (pagEl) {
    pagEl.innerHTML = renderPagination('admin-detail-absences');
  }
}

/**
 * Mở Popup Modal xem chi tiết và xét duyệt đơn xin vắng mặt
 * @param {string} absenceId
 */
export function openAdminReviewAbsenceModal(absenceId) {
  if (!absenceId) return;
  const modal = document.getElementById('modal-admin-review-absence');
  if (!modal) return;

  const allAbsences = appState.absences || [];
  const absence = allAbsences.find(a => isIdEqual(a.id, absenceId));
  if (!absence) {
    showToast('Không tìm thấy thông tin đơn xin vắng!', 'error');
    return;
  }

  const allMembers = appState.members || [];
  const cleanMssv = String(absence.mssv || '').trim().toUpperCase();
  const member = allMembers.find(m => String(m.mssv || '').trim().toUpperCase() === cleanMssv) || {
    mssv: cleanMssv,
    full_name: absence.student_name || ('Sinh viên ' + cleanMssv),
    class_name: '—',
    email: absence.student_email || '—'
  };
  const allSessions = appState.attendance || [];
  const session = allSessions.find(s => isIdEqual(s.id, absence.session_id)) || {};

  const idEl = document.getElementById('modal-review-absence-id');
  const targetIdEl = document.getElementById('modal-review-absence-target-id');
  const statusBadgeEl = document.getElementById('modal-review-absence-status-badge');
  const nameEl = document.getElementById('modal-review-absence-name');
  const mssvEl = document.getElementById('modal-review-absence-mssv');
  const classEl = document.getElementById('modal-review-absence-class');
  const emailEl = document.getElementById('modal-review-absence-email');
  const sessionInfoEl = document.getElementById('modal-review-absence-session-info');
  const reasonEl = document.getElementById('modal-review-absence-reason');
  const detailEl = document.getElementById('modal-review-absence-detail');
  const proofContentEl = document.getElementById('modal-review-absence-proof-content');
  const feedbackEl = document.getElementById('modal-review-absence-feedback');

  if (idEl) idEl.textContent = absence.id;
  if (targetIdEl) targetIdEl.value = absence.id;
  if (nameEl) nameEl.textContent = member.full_name || ('Sinh viên ' + cleanMssv);
  if (mssvEl) mssvEl.textContent = member.mssv;
  if (classEl) classEl.textContent = member.class_name || '—';
  if (emailEl) emailEl.textContent = member.email || '—';

  const sessionName = session.title || session.id || 'Buổi sinh hoạt';
  const sessionDate = session.session_date ? formatSessionDateVN(session.session_date) : '';
  if (sessionInfoEl) sessionInfoEl.textContent = `${sessionName} (${sessionDate || session.id})`;

  const reasonLabel = ABSENCE_REASON_LABELS[absence.reason] || absence.reason || 'Lý do khác';
  if (reasonEl) reasonEl.textContent = reasonLabel;
  if (detailEl) detailEl.textContent = absence.details || 'Không có giải trình thêm.';

  const status = String(absence.status || 'pending').toLowerCase();
  if (statusBadgeEl) {
    if (status === 'approved') {
      statusBadgeEl.innerHTML = '<span class="bht-badge bht-badge-ok text-[10px]">Có phép</span>';
    } else if (status === 'rejected') {
      statusBadgeEl.innerHTML = '<span class="bht-badge bht-badge-err text-[10px]">Từ chối</span>';
    } else if (status === 'cancelled') {
      statusBadgeEl.innerHTML = '<span class="bht-badge bg-subtle text-ink-muted text-[10px]">Đã hủy</span>';
    } else {
      statusBadgeEl.innerHTML = '<span class="bht-badge bht-badge-warn text-[10px]">Chờ duyệt</span>';
    }
  }

  if (proofContentEl) {
    if (absence.evidence_link) {
      proofContentEl.innerHTML = `
        <a href="${escapeHtml(sanitizeUrl(absence.evidence_link))}" target="_blank" rel="noopener noreferrer" class="bht-btn bht-btn-secondary bht-btn-xs text-accent font-mono" title="Xem liên kết minh chứng">
          <i class="fa-solid fa-arrow-up-right-from-square mr-1"></i> Xem minh chứng
        </a>
      `;
    } else {
      proofContentEl.innerHTML = '<span class="text-ink-muted text-[11px] italic">Không có minh chứng đính kèm</span>';
    }
  }

  if (feedbackEl) {
    feedbackEl.value = absence.feedback || '';
  }

  modal.classList.remove('hidden');
}

/**
 * Đóng Modal xem chi tiết và xét duyệt đơn vắng
 */
export function closeAdminReviewAbsenceModal() {
  const modal = document.getElementById('modal-admin-review-absence');
  if (modal) modal.classList.add('hidden');
}

/**
 * Xử lý khi Admin bấm nút Duyệt / Từ chối trên Modal Popup
 * @param {'Approved'|'Rejected'} status
 */
export async function handleSubmitAdminReviewAbsenceModal(status) {
  const targetIdEl = document.getElementById('modal-review-absence-target-id');
  const feedbackEl = document.getElementById('modal-review-absence-feedback');
  const absenceId = targetIdEl ? targetIdEl.value : '';
  const feedback = feedbackEl ? feedbackEl.value.trim() : '';

  if (!absenceId) {
    showToast('Không xác định được mã đơn cần duyệt!', 'error');
    return;
  }

  const btnApprove = document.getElementById('btn-review-absence-approve');
  const btnReject = document.getElementById('btn-review-absence-reject');
  const isApprove = String(status).toLowerCase() === 'approved';
  const activeBtn = isApprove ? btnApprove : btnReject;
  const otherBtn = isApprove ? btnReject : btnApprove;

  if (activeBtn) setButtonLoading(activeBtn, true);
  if (otherBtn) otherBtn.disabled = true;
  if (feedbackEl) feedbackEl.disabled = true;

  try {
    await handleAdminReviewAbsence(absenceId, status, feedback, activeBtn, true);
  } finally {
    if (activeBtn) setButtonLoading(activeBtn, false);
    if (otherBtn) otherBtn.disabled = false;
    if (feedbackEl) feedbackEl.disabled = false;
  }
}

/**
 * Xử lý Ban Điều Hành duyệt / từ chối đơn xin vắng mặt
 * @param {string} absenceId
 * @param {'Approved'|'Rejected'} status
 * @param {string} [feedback='']
 * @param {HTMLElement} [triggerBtn=null]
 * @param {boolean} [alreadyLocked=false]
 */
export async function handleAdminReviewAbsence(absenceId, status, feedback = '', triggerBtn = null, alreadyLocked = false) {
  if (!absenceId || !status) return;

  const btn = triggerBtn || (typeof window !== 'undefined' && window.event && window.event.target ? window.event.target.closest('button') : null);
  if (btn && !alreadyLocked) {
    if (btn.disabled && btn.dataset.isBtnBusy === 'true') return; // Chống spam click
    setButtonLoading(btn, true);
  }

  const normalizedStatus = String(status).trim().toLowerCase() === 'approved' ? 'approved' : 'rejected';

  try {
    const res = await callApi('reviewAbsenceRequest', {
      id: absenceId,
      status: normalizedStatus,
      feedback: feedback
    });

    if (res && res.success) {
      showToast(res.message || 'Đã cập nhật trạng thái đơn thành công!', 'success');
      // Cập nhật Optimistic vào local state
      if (appState.absences) {
        const item = appState.absences.find(a => isIdEqual(a.id, absenceId));
        if (item) {
          item.status = normalizedStatus;
          if (feedback) item.feedback = feedback;
          item.reviewed_at = new Date().toISOString();
        }
      }
      renderAdminAttendanceGrid();
      if (currentAdminActiveSessionId) {
        const s = (appState.attendance || []).find(item => isIdEqual(item.id, currentAdminActiveSessionId));
        if (s) renderDetailAbsenceList(s);
      }
      closeAdminReviewAbsenceModal();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể cập nhật trạng thái đơn!', 'error');
    }
  } catch (err) {
    showToast('Lỗi cập nhật đơn: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

/**
 * Admin điểm danh bổ sung bằng tay chỉ cần nhập mã MSSV
 * @param {Event} event
 */
export async function handleAdminManualCheckIn(event) {
  if (event) event.preventDefault();
  const inputEl = document.getElementById('admin-manual-checkin-mssv-input');
  const btnEl = document.getElementById('btn-admin-manual-checkin');
  if (!inputEl) return;
  const mssv = (inputEl.value || '').trim().toUpperCase();

  if (!mssv) {
    showToast('Vui lòng nhập MSSV cần điểm danh!', 'warning');
    inputEl.focus();
    return;
  }

  if (!currentAdminActiveSessionId) {
    showToast('Không xác định được buổi học hiện tại!', 'error');
    return;
  }

  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-1"></i> Đang lưu...';
  }

  try {
    const res = await callApi('adminManualCheckIn', {
      session_id: currentAdminActiveSessionId,
      mssv: mssv
    });

    if (res && res.success) {
      showToast(res.message || `Đã điểm danh cho sinh viên ${mssv} thành công!`, 'success');
      inputEl.value = '';

      // Cập nhật Optimistic state
      const session = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
      if (session) {
        if (!Array.isArray(session.session_attendees)) session.session_attendees = [];
        if (!getSessionAttendeeMssvs(session).includes(mssv)) {
          session.session_attendees.push({
            session_id: session.id,
            mssv: mssv,
            checkin_at: new Date().toISOString(),
            method: 'admin_manual',
            note: 'Admin ghi nhận'
          });
        }

        // Tự động chuyển đơn vắng của MSSV này sang cancelled nếu có
        if (appState.absences) {
          const abs = appState.absences.find(a => isIdEqual(a.session_id, currentAdminActiveSessionId) && String(a.mssv || '').toUpperCase() === mssv);
          if (abs) {
            abs.status = 'cancelled';
          }
        }

        renderDetailAttendanceList(session);
        renderDetailAbsenceList(session);
      }
      updateAdminStats();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể điểm danh thủ công!', 'error');
    }
  } catch (err) {
    showToast('Lỗi điểm danh: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.innerHTML = '<i class="fa-solid fa-user-plus mr-1"></i> Điểm danh';
    }
  }
}

/**
 * Render khu vực Quản lý Bài tập và Danh sách bài nộp của sinh viên
 */
function renderDetailTaskPanel(session) {
  const allTasks = appState.tasks || [];
  const task = (Array.isArray(session.tasks) && session.tasks[0]) || allTasks.find(t => isIdEqual(t.session_id, session.id));

  const existPanel = document.getElementById('admin-detail-task-exist-panel');
  const createPanel = document.getElementById('admin-detail-task-create-panel');
  const subsPanel = document.getElementById('admin-detail-submissions-panel');

  if (task) {
    if (createPanel) createPanel.classList.add('hidden');
    if (existPanel) {
      existPanel.classList.remove('hidden');
      const allSubs = appState.submissions || [];
      const subsForTask = getLatestSubmissionsPerMember(allSubs.filter(sub => isIdEqual(sub.task_id, task.id)));
      const approvedCount = subsForTask.filter(sub => String(sub.status || '').toLowerCase() === 'approved').length;
      const pendingCount = subsForTask.filter(sub => String(sub.status || 'pending').toLowerCase() === 'pending').length;
      const isOpen = Boolean(task.is_open);
      const folderUrl = buildDriveFolderUrl(task.folder_id);

      existPanel.innerHTML = `
        <div class="bht-card p-5 bg-surface border border-hairline space-y-3.5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="bht-badge-mono text-accent text-xs font-bold">${escapeHtml(task.id)}</span>
                <span class="bht-badge ${isOpen ? 'bht-badge-ok' : 'bg-subtle text-ink-faint'} text-[10px]">
                  ${isOpen ? 'Đang nhận bài nộp' : 'Đã khóa bài nộp'}
                </span>
                ${folderUrl ? `
                  <a 
                    href="${escapeHtml(folderUrl)}" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    class="bht-badge bht-badge-mono bg-subtle text-accent text-[10px] hover:underline inline-flex items-center gap-1"
                    title="Mở thư mục Google Drive lưu bài nộp"
                  >
                    <i class="fa-brands fa-google-drive"></i>
                    <span>Folder Drive</span>
                  </a>
                ` : ''}
              </div>
              <h4 class="text-base font-bold text-ink mt-1">${escapeHtml(task.title)}</h4>
              <p class="text-xs text-ink-muted font-mono mt-0.5"><i class="fa-regular fa-clock mr-1"></i>Hạn nộp: <strong class="text-ink">${escapeHtml(task.deadline ? formatSessionDateVN(task.deadline) : 'Không giới hạn')}</strong></p>
            </div>

            <div class="flex items-center gap-2 shrink-0 flex-wrap">
              ${folderUrl ? `
                <a 
                  href="${escapeHtml(folderUrl)}" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  class="bht-btn bht-btn-secondary bht-btn-xs text-accent"
                  title="Mở thư mục Google Drive bài nộp"
                >
                  <i class="fa-brands fa-google-drive mr-1"></i>
                  <span>Mở Drive</span>
                </a>
              ` : ''}
              <button 
                data-action="open-edit-task-modal"
                data-id="${escapeHtml(task.id)}"
                class="bht-btn bht-btn-secondary bht-btn-xs"
                title="Sửa thông tin hoặc đổi link Folder Google Drive"
              >
                <i class="fa-solid fa-pen-to-square mr-1"></i>
                <span>Sửa bài tập</span>
              </button>
              <button 
                data-action="toggle-task-status"
                data-id="${escapeHtml(task.id)}"
                data-status="${isOpen ? 'false' : 'true'}"
                class="bht-btn bht-btn-secondary bht-btn-xs"
              >
                <i class="fa-solid ${isOpen ? 'fa-lock' : 'fa-lock-open'} mr-1"></i>
                <span>${isOpen ? 'Khóa nhận bài' : 'Mở lại nhận bài'}</span>
              </button>
            </div>
          </div>

          ${task.description ? `
            <div class="p-3.5 rounded-xl bg-subtle/50 text-xs text-ink-muted leading-relaxed whitespace-pre-line border border-hairline">
              <strong class="text-ink block mb-1">Mô tả & Định dạng nộp:</strong>
              ${escapeHtml(task.description)}
            </div>
          ` : ''}

          <div class="pt-2 flex items-center gap-3 text-xs font-mono text-ink-muted">
            <span>Tổng bài nộp (SV): <strong class="text-accent">${subsForTask.length}</strong></span>
            <span>·</span>
            <span class="text-ok font-semibold">${approvedCount} Đạt</span>
            <span>·</span>
            <span class="text-warn font-semibold">${pendingCount} Chờ duyệt</span>
          </div>
        </div>
      `;

      // Render bảng nộp bài của sinh viên cho task này
      renderDetailSubmissionsList(task);
      if (subsPanel) subsPanel.classList.remove('hidden');
    }
  } else {
    if (existPanel) existPanel.classList.add('hidden');
    if (subsPanel) subsPanel.classList.add('hidden');
    if (createPanel) {
      createPanel.classList.remove('hidden');
      const titleInput = document.getElementById('detail-task-input-title');
      const deadlineInput = document.getElementById('detail-task-input-deadline');
      if (titleInput) titleInput.value = 'Bài tập thực hành: ' + session.title;
      if (deadlineInput && session.session_date) deadlineInput.value = formatForDateTimeLocal(session.session_date);
    }
  }
}

/**
 * Render bảng bài nộp sinh viên ngay trong tab Bài tập của Buổi học
 */
function renderDetailSubmissionsList(task) {
  const tbody = document.getElementById('admin-detail-submissions-tbody');
  const pagEl = document.getElementById('admin-detail-submissions-pagination');
  if (!tbody) return;

  const allSubs = appState.submissions || [];
  const allMembers = appState.members || [];
  const rawSubsForTask = allSubs.filter(sub => isIdEqual(sub.task_id, task.id));
  const subsForTask = getLatestSubmissionsPerMember(rawSubsForTask);

  if (subsForTask.length === 0) {
    tbody.innerHTML = uiEmptyState({
      isTableRow: true,
      colspan: 5,
      title: 'Chưa có sinh viên nào nộp bài cho chuyên đề này.'
    });
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const { pagedItems } = paginate('admin-detail-submissions', subsForTask, {
    pageSize: 10,
    pageSizeOptions: [5, 10, 20, 50],
    onPageChange: () => renderDetailSubmissionsList(task)
  });

  tbody.innerHTML = pagedItems.map(sub => {
    const mem = allMembers.find(m => isIdEqual(m.mssv, sub.mssv)) || { full_name: sub.student_name || 'Sinh viên ' + sub.mssv };
    const isProcessing = uiActionLocks.activeReviewSubIds.has(String(sub.id));
    return renderSubmissionRow(sub, {
      showTaskColumn: false,
      memberName: mem.full_name || sub.student_name,
      isProcessing
    });
  }).join('');

  if (pagEl) {
    pagEl.innerHTML = renderPagination('admin-detail-submissions');
  }
}

/**
 * Làm mới bảng bài nộp sinh viên trong Modal Chi tiết Buổi học nếu đang mở
 */
export function refreshDetailSubmissionsIfOpen() {
  const tbody = document.getElementById('admin-detail-submissions-tbody');
  if (tbody && currentAdminActiveSessionId) {
    const currentSession = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
    if (currentSession) {
      renderDetailTaskPanel(currentSession);
    }
  }
}

export async function handleSaveTaskInDetail() {
  if (!currentAdminActiveSessionId) return;

  const titleInput = document.getElementById('detail-task-input-title');
  const deadlineInput = document.getElementById('detail-task-input-deadline');
  const assigneeInput = document.getElementById('detail-task-input-assignee');
  const descInput = document.getElementById('detail-task-input-desc');
  const btn = document.getElementById('btn-save-task-in-detail');

  const title = titleInput ? titleInput.value.trim() : '';
  const deadline = deadlineInput ? deadlineInput.value : '';
  const assignee = assigneeInput ? assigneeInput.value.trim() || 'ALL' : 'ALL';
  const desc = descInput ? descInput.value.trim() : '';

  if (!title) {
    showToast('Vui lòng nhập tiêu đề bài tập!', 'warning');
    if (titleInput) titleInput.focus();
    return;
  }

  if (!deadline) {
    showToast('Vui lòng chọn hạn nộp cho bài tập!', 'warning');
    if (deadlineInput) deadlineInput.focus();
    return;
  }

  if (btn) setButtonLoading(btn, true);

  try {
    const res = await callApi('createTask', {
      title: title,
      description: desc,
      assignee_type: assignee,
      deadline: deadline,
      session_id: currentAdminActiveSessionId
    });

    if (btn) setButtonLoading(btn, false);

    if (res && res.success) {
      const createdTaskId = (res.data && res.data.id) || res.id || (Date.now() % 2147483647);
      const newTask = (res.data && res.data.id !== undefined) ? res.data : {
        id: createdTaskId,
        session_id: currentAdminActiveSessionId,
        title: title,
        description: desc,
        assignee_type: assignee,
        deadline: deadline,
        folder_id: (res.data && res.data.folder_id) || res.folder_id || '',
        is_open: true
      };
      appState.tasks.unshift(newTask);

      // Cập nhật vào session hiện tại
      const session = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
      if (session) {
        if (!Array.isArray(session.tasks)) session.tasks = [];
        session.tasks.unshift(newTask);
      }

      renderAdminAttendanceGrid();
      renderDetailTaskPanel(session);
      updateAdminStats();
      showToast('Đã giao bài tập thành công!', 'success');
    } else {
      showToast(res.message || 'Lỗi khi giao bài tập!', 'error');
    }
  } catch (err) {
    if (btn) setButtonLoading(btn, false);
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
  }
}

export async function handleTogglePinFromDetail() {
  if (!currentAdminActiveSessionId) return;
  const session = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
  if (!session) return;

  const targetOpen = !Boolean(session.is_open);

  await handleToggleAttendanceSession(currentAdminActiveSessionId, targetOpen);
  openAdminSessionDetail(currentAdminActiveSessionId);
  const pinModal = document.getElementById('modal-admin-pin-quickview');
  if (pinModal && !pinModal.classList.contains('hidden')) {
    openAdminPinModal(); // Chỉ cập nhật lại trạng thái trong popup PIN nếu đang mở
  }
}

export function handleOpenProjectorFromDetail() {
  if (!currentAdminActiveSessionId) return;
  closeAdminPinModal();
  openProjectorMode(currentAdminActiveSessionId);
}

export async function handleRegeneratePinInDetail() {
  if (!currentAdminActiveSessionId) return;
  const session = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
  if (!session) return;

  const newPin = String(Math.floor(100000 + Math.random() * 900000));
  session.pin_code = newPin;

  const pinDisplay = document.getElementById('admin-detail-pin-display');
  const modalPinDisplay = document.getElementById('admin-modal-pin-display');
  if (pinDisplay) pinDisplay.textContent = newPin;
  if (modalPinDisplay) modalPinDisplay.textContent = newPin;

  try {
    await callApi('updateAttendanceTopic', {
      session_id: currentAdminActiveSessionId,
      title: session.title,
      pin_code: newPin,
      session_date: session.session_date,
      description: session.description,
      drive_folder_id: session.drive_folder_id
    });
  } catch (e) {
    console.warn('Lỗi khi đồng bộ PIN lên máy chủ:', e);
  }

  renderAdminAttendanceGrid();
  showToast('Đã đổi mã PIN mới: ' + newPin, 'success');
}

export async function handleUpdateSessionInfoInDetail() {
  if (!currentAdminActiveSessionId) return;
  const session = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
  if (!session) return;

  const link = document.getElementById('detail-info-link').value.trim();
  const desc = document.getElementById('detail-info-desc').value.trim();

  session.drive_folder_id = link;
  session.description = desc;

  const slideExtBtn = document.getElementById('btn-open-slide-external');
  const driveUrl = buildDriveFolderUrl(link);
  if (slideExtBtn) {
    if (driveUrl) {
      slideExtBtn.href = driveUrl;
      slideExtBtn.classList.remove('hidden');
    } else {
      slideExtBtn.classList.add('hidden');
    }
  }

  try {
    const res = await callApi('updateAttendanceTopic', {
      session_id: currentAdminActiveSessionId,
      title: session.title,
      pin_code: session.pin_code,
      session_date: session.session_date,
      description: desc,
      drive_folder_id: link
    });
    if (res && res.success) {
      showToast(res.message || 'Đã cập nhật bài giảng & slide thành công!', 'success');
    } else {
      showToast('Đã lưu dữ liệu bài giảng & slide!', 'success');
    }
  } catch (e) {
    showToast('Lỗi cập nhật bài giảng: ' + (e.message || e.toString()), 'error');
  }

  renderAdminAttendanceGrid();
}

export async function handleToggleAttendanceSession(sessionId, targetStatus) {
  if (uiActionLocks.activeSessionToggleIds.has(sessionId)) return;

  uiActionLocks.activeSessionToggleIds.add(sessionId);
  renderAdminAttendanceGrid();

  const isTargetOpen = typeof targetStatus === 'boolean'
    ? targetStatus
    : (String(targetStatus).toLowerCase() === 'open' || String(targetStatus).toLowerCase() === 'true');

  try {
    const res = await callApi('toggleAttendanceSession', {
      session_id: sessionId,
      is_open: isTargetOpen
    });
    uiActionLocks.activeSessionToggleIds.delete(sessionId);

    if (res && res.success) {
      showToast(res.message, 'success');
      // CẬP NHẬT STATE CỤC BỘ
      const target = (appState.attendance || []).find(s => isIdEqual(s.id, sessionId));
      if (target) {
        target.is_open = isTargetOpen;
      }

      // CHỈ RENDER LẠI GRID BUỔI SINH HOẠT
      renderAdminAttendanceGrid();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể cập nhật!', 'error');
      renderAdminAttendanceGrid();
    }
  } catch (err) {
    uiActionLocks.activeSessionToggleIds.delete(sessionId);
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
    renderAdminAttendanceGrid();
  }
}

// ====================================================================
// 4. CÁC THAO TÁC QUẢN TRỊ SỬA & XÓA (ADMIN CRUD OPERATIONS)
// ====================================================================

/**
 * Mở modal chỉnh sửa buổi sinh hoạt
 */
export function openEditAttendanceModal(sessionId) {
  const targetId = sessionId || currentAdminActiveSessionId;
  const session = (appState.attendance || []).find(s => isIdEqual(s.id, targetId));
  if (!session) {
    showToast('Không tìm thấy buổi sinh hoạt!', 'error');
    return;
  }

  const modal = document.getElementById('modal-edit-attendance');
  if (!modal) return;

  const idInput = document.getElementById('edit-att-id');
  const titleInput = document.getElementById('edit-att-title');
  const tagSelect = document.getElementById('edit-att-tag');
  const roomInput = document.getElementById('edit-att-room');
  const dateInput = document.getElementById('edit-att-date');
  const pinInput = document.getElementById('edit-att-pin');
  const linkInput = document.getElementById('edit-att-link');
  const descInput = document.getElementById('edit-att-desc');
  const statusSelect = document.getElementById('edit-att-status');

  if (idInput) idInput.value = session.id;
  if (titleInput) titleInput.value = session.title || '';

  const knownTags = ['GENERAL', 'CHUAN_DAU_RA', 'WORD_DO_AN', 'EXCEL_DATA', 'AI_TOOLS', 'OLYMPIC'];
  const sessionTag = session.category_tag || 'GENERAL';
  const customTagContainer = document.getElementById('edit-att-custom-tag-container');
  const customTagInput = document.getElementById('edit-att-input-custom-tag');

  if (tagSelect) {
    if (knownTags.includes(sessionTag)) {
      tagSelect.value = sessionTag;
      if (customTagContainer) customTagContainer.classList.add('hidden');
      if (customTagInput) customTagInput.value = '';
    } else {
      tagSelect.value = 'CUSTOM';
      if (customTagContainer) customTagContainer.classList.remove('hidden');
      if (customTagInput) customTagInput.value = sessionTag;
    }
  }

  if (roomInput) roomInput.value = session.location || '';
  if (dateInput) dateInput.value = formatForDateTimeLocal(session.session_date);
  if (pinInput) pinInput.value = session.pin_code || '';
  if (linkInput) linkInput.value = buildDriveFolderUrl(session.drive_folder_id) || '';
  if (descInput) descInput.value = session.description || '';
  if (statusSelect) statusSelect.value = session.is_open ? 'Open' : 'Closed';

  modal.classList.remove('hidden');
}

export function closeEditAttendanceModal() {
  const modal = document.getElementById('modal-edit-attendance');
  if (modal) modal.classList.add('hidden');
}

/**
 * Xử lý cập nhật thông tin buổi sinh hoạt
 */
export async function handleUpdateAttendanceSession(e) {
  if (e && e.preventDefault) e.preventDefault();

  const form = document.getElementById('form-edit-attendance');
  const btn = document.getElementById('btn-submit-edit-attendance');
  const sessionId = document.getElementById('edit-att-id')?.value;
  const titleInput = document.getElementById('edit-att-title');
  const pinInput = document.getElementById('edit-att-pin');
  const linkInput = document.getElementById('edit-att-link');

  const title = titleInput?.value.trim();
  const tagSelect = document.getElementById('edit-att-tag');
  let tag = tagSelect?.value || 'GENERAL';
  if (tag === 'CUSTOM') {
    const customInput = document.getElementById('edit-att-input-custom-tag');
    const customVal = customInput ? customInput.value.trim() : '';
    if (!customVal) {
      showFormError(form, 'Vui lòng nhập tên chủ đề tùy chỉnh!', customInput);
      return;
    }
    tag = customVal;
  }
  const room = document.getElementById('edit-att-room')?.value.trim() || '';
  const date = document.getElementById('edit-att-date')?.value || '';
  const pin = pinInput?.value.trim() || '';
  const link = linkInput?.value.trim() || '';
  const desc = document.getElementById('edit-att-desc')?.value.trim() || '';
  const status = document.getElementById('edit-att-status')?.value || 'Open';

  clearFormError(form);

  if (!sessionId || !title) {
    showFormError(form, 'Vui lòng nhập đầy đủ tên buổi học!', titleInput);
    return;
  }

  if (!/^\d{6}$/.test(pin)) {
    showFormError(form, 'Mã PIN điểm danh phải gồm đúng 6 chữ số!', pinInput);
    return;
  }

  if (link && !/^https?:\/\//i.test(link)) {
    showFormError(form, 'Link tài liệu phải là một đường dẫn URL hợp lệ (bắt đầu bằng http:// hoặc https://)!', linkInput);
    return;
  }

  setFormControlsDisabled(form, true);
  if (btn) setButtonLoading(btn, true);

  const isOpen = String(status).toLowerCase() === 'open';

  try {
    const payload = {
      session_id: sessionId,
      title: title,
      category_tag: tag,
      location: room,
      session_date: date,
      pin_code: pin,
      drive_folder_id: link,
      description: desc,
      is_open: isOpen
    };

    const res = await callApi('updateAttendanceSession', payload);
    setFormControlsDisabled(form, false);
    if (btn) setButtonLoading(btn, false);

    if (res && res.success) {
      showToast(res.message || 'Cập nhật buổi học thành công!', 'success');
      closeEditAttendanceModal();

      // Cập nhật State cục bộ
      const s = (appState.attendance || []).find(x => isIdEqual(x.id, sessionId));
      if (s) {
        s.title = title;
        s.category_tag = tag;
        s.location = room;
        s.session_date = date;
        s.pin_code = pin;
        s.drive_folder_id = link;
        s.description = desc;
        s.is_open = isOpen;
      }

      renderAdminAttendanceGrid();
      if (isIdEqual(currentAdminActiveSessionId, sessionId)) {
        openAdminSessionDetail(sessionId);
      }
    } else {
      showFormError(form, (res && res.message) ? res.message : 'Lỗi khi cập nhật buổi học!');
    }
  } catch (err) {
    setFormControlsDisabled(form, false);
    if (btn) setButtonLoading(btn, false);
    showFormError(form, 'Lỗi: ' + (err.message || err.toString()));
  }
}

/**
 * Xóa buổi sinh hoạt (kèm hộp thoại xác nhận)
 */
export async function handleDeleteAttendanceSession(sessionId) {
  const targetId = sessionId || currentAdminActiveSessionId;
  if (!targetId) return;

  const session = (appState.attendance || []).find(s => isIdEqual(s.id, targetId));
  const sessionName = session ? session.title : targetId;
  const actualId = (session && session.id !== undefined && session.id !== null) ? session.id : targetId;

  const confirmed = window.confirm(`Bạn có chắc chắn muốn XÓA VĨNH VIỄN buổi học "${sessionName}" cùng toàn bộ bài tập liên kết không? Thao tác này không thể hoàn tác!`);
  if (!confirmed) return;

  try {
    const res = await callApi('deleteAttendanceSession', { session_id: actualId });
    if (res && res.success) {
      showToast(res.message || 'Đã xóa buổi học thành công!', 'success');

      // Cập nhật State
      appState.attendance = (appState.attendance || []).filter(s => !isIdEqual(s.id, actualId));
      appState.tasks = (appState.tasks || []).filter(t => !isIdEqual(t.session_id, actualId));

      renderAdminAttendanceGrid();
      backToAdminSessionsList();
      updateAdminStats();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể xóa buổi học!', 'error');
    }
  } catch (err) {
    showToast('Lỗi khi xóa: ' + (err.message || err.toString()), 'error');
  }
}

export function handleDeleteSessionFromDetail() {
  handleDeleteAttendanceSession(currentAdminActiveSessionId);
}

/**
 * Mở modal sửa bài tập
 */
export function openEditTaskModal(taskId) {
  const task = (appState.tasks || []).find(t => isIdEqual(t.id, taskId));
  if (!task) {
    showToast('Không tìm thấy thông tin bài tập!', 'error');
    return;
  }

  const modal = document.getElementById('modal-edit-task');
  if (!modal) return;

  const idInput = document.getElementById('edit-task-id');
  const titleInput = document.getElementById('edit-task-title');
  const assigneeInput = document.getElementById('edit-task-assignee');
  const deadlineInput = document.getElementById('edit-task-deadline');
  const descInput = document.getElementById('edit-task-desc');
  const statusSelect = document.getElementById('edit-task-status');
  const folderInput = document.getElementById('edit-task-folder-id');

  if (idInput) idInput.value = task.id;
  if (titleInput) titleInput.value = task.title || '';
  if (assigneeInput) assigneeInput.value = task.assignee_type || 'ALL';
  if (deadlineInput) deadlineInput.value = formatForDateTimeLocal(task.deadline);
  if (descInput) descInput.value = task.description || '';
  if (statusSelect) statusSelect.value = task.is_open ? 'Open' : 'Closed';
  if (folderInput) folderInput.value = task.folder_id || '';

  modal.classList.remove('hidden');
}

export function closeEditTaskModal() {
  const modal = document.getElementById('modal-edit-task');
  if (modal) modal.classList.add('hidden');
}

/**
 * Xử lý cập nhật bài tập
 */
export async function handleUpdateTask(e) {
  if (e && e.preventDefault) e.preventDefault();

  const form = document.getElementById('form-edit-task');
  const btn = document.getElementById('btn-submit-edit-task');
  const taskId = document.getElementById('edit-task-id')?.value;
  const titleInput = document.getElementById('edit-task-title');
  const deadlineInput = document.getElementById('edit-task-deadline');
  const folderIdInput = document.getElementById('edit-task-folder-id');

  const title = titleInput?.value.trim();
  const assignee = document.getElementById('edit-task-assignee')?.value.trim() || 'ALL';
  const deadline = deadlineInput?.value || '';
  const desc = document.getElementById('edit-task-desc')?.value.trim() || '';
  const status = document.getElementById('edit-task-status')?.value || 'Open';
  const folderId = folderIdInput?.value.trim() || '';

  clearFormError(form);

  if (!taskId || !title) {
    showFormError(form, 'Vui lòng nhập tiêu đề bài tập!', titleInput);
    return;
  }

  if (!deadline) {
    showFormError(form, 'Vui lòng chọn hạn nộp cho bài tập!', deadlineInput);
    return;
  }

  setFormControlsDisabled(form, true);
  if (btn) setButtonLoading(btn, true);

  const isOpen = String(status).toLowerCase() === 'open' || String(status).toLowerCase() === 'true';

  try {
    const payload = {
      id: taskId,
      title,
      assignee_type: assignee,
      deadline,
      description: desc,
      is_open: isOpen,
      folder_id: folderId
    };

    const res = await callApi('updateTask', payload);
    setFormControlsDisabled(form, false);
    if (btn) setButtonLoading(btn, false);

    if (res && res.success) {
      showToast(res.message || 'Cập nhật bài tập thành công!', 'success');
      closeEditTaskModal();

      // Cập nhật State
      const t = (appState.tasks || []).find(x => isIdEqual(x.id, taskId));
      if (t) {
        t.title = title;
        t.assignee_type = assignee;
        t.deadline = deadline;
        t.description = desc;
        t.is_open = isOpen;
        if (res.data && res.data.folder_id !== undefined) {
          t.folder_id = res.data.folder_id;
        } else if (res.folder_id !== undefined) {
          t.folder_id = res.folder_id;
        } else if (folderId) {
          const m = folderId.match(/[-\w]{25,}/);
          t.folder_id = m ? m[0] : folderId;
        } else {
          t.folder_id = '';
        }
        if (res.data) {
          Object.assign(t, res.data);
        }
      }

      // Cập nhật session.tasks nếu có
      (appState.attendance || []).forEach(s => {
        if (Array.isArray(s.tasks)) {
          const idx = s.tasks.findIndex(st => isIdEqual(st.id, taskId));
          if (idx !== -1 && t) {
            s.tasks[idx] = { ...t };
          }
        }
      });

      renderAdminAttendanceGrid();
      if (currentAdminActiveSessionId) {
        const currentSession = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
        if (currentSession) renderDetailTaskPanel(currentSession);
      }
    } else {
      showFormError(form, (res && res.message) ? res.message : 'Lỗi khi cập nhật bài tập!');
    }
  } catch (err) {
    setFormControlsDisabled(form, false);
    if (btn) setButtonLoading(btn, false);
    showFormError(form, 'Lỗi: ' + (err.message || err.toString()));
  }
}

/**
 * Xóa bài tập
 */
export async function handleDeleteTask(taskId) {
  if (!taskId) return;
  const task = (appState.tasks || []).find(t => isIdEqual(t.id, taskId));
  const taskTitle = task ? task.title : taskId;

  const confirmed = window.confirm(`Bạn có chắc muốn XÓA bài tập "${taskTitle}" không?`);
  if (!confirmed) return;

  try {
    const res = await callApi('deleteTask', { id: taskId });
    if (res && res.success) {
      showToast(res.message || 'Đã xóa bài tập!', 'success');

      appState.tasks = (appState.tasks || []).filter(t => !isIdEqual(t.id, taskId));

      // Xóa liên kết bài tập trong session
      (appState.attendance || []).forEach(s => {
        if (Array.isArray(s.tasks)) {
          s.tasks = s.tasks.filter(st => !isIdEqual(st.id, taskId));
        }
      });

      renderAdminAttendanceGrid();
      if (currentAdminActiveSessionId) {
        const currentSession = (appState.attendance || []).find(s => isIdEqual(s.id, currentAdminActiveSessionId));
        if (currentSession) renderDetailTaskPanel(currentSession);
      }
      updateAdminStats();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể xóa bài tập!', 'error');
    }
  } catch (err) {
    showToast('Lỗi khi xóa bài tập: ' + (err.message || err.toString()), 'error');
  }
}
