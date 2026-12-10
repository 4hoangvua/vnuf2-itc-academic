// ====================================================================
// MODULE QUẢN LÝ NHÂN SỰ & THÀNH VIÊN ADMIN (ADMIN MEMBERS CONTROLLER)
// ====================================================================

import { callApi, setActiveCampaign } from '../../services/api.js';
import { 
  appState, 
  uiActionLocks, 
  showToast, 
  escapeHtml, 
  setFormControlsDisabled, 
  setButtonLoading, 
  showFormError, 
  clearFormError, 
  diffRenderList 
} from '../ui.js';
import { renderMemberRow, uiEmptyState } from '../templates.js';
import { paginate, renderPagination, resetPagination } from '../pagination.js';
import { updateAdminStats } from '../admin.js';
import { 
  getActiveCampaign, 
  getActiveCampaignId 
} from '../gift2010.js';

export function renderAdminMembersTable() {
  const tbody = document.getElementById('admin-members-table-body');
  const pagEl = document.getElementById('admin-members-pagination');
  if (!tbody) return;

  const members = appState.members || [];
  const query = (appState.memberSearchQuery || '').toLowerCase().trim();

  const filtered = query ? members.filter(m => {
    const mssv = String(m.mssv || '').toLowerCase();
    const name = String(m.full_name || '').toLowerCase();
    const email = String(m.email || '').toLowerCase();
    const className = String(m.class_name || '').toLowerCase();
    const department = String(m.department || '').toLowerCase();
    return mssv.includes(query) || name.includes(query) || email.includes(query) || className.includes(query) || department.includes(query);
  }) : members;

  if (filtered.length === 0) {
    tbody.innerHTML = uiEmptyState({
      isTableRow: true,
      colspan: 6,
      title: query ? `Không tìm thấy thành viên nào khớp với "${escapeHtml(query)}"` : 'Chưa có thành viên nào!'
    });
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const { pagedItems } = paginate('admin-members', filtered, {
    pageSize: 10,
    pageSizeOptions: [5, 10, 20, 50],
    onPageChange: () => renderAdminMembersTable()
  });

  diffRenderList(tbody, pagedItems, 'mssv', m => {
    const isStatusBusy = uiActionLocks.activeMemberToggleIds.has(m.mssv);
    const isResetBusy = uiActionLocks.activeResetEmailMssvs.has(m.mssv);
    return renderMemberRow(m, { isStatusBusy, isResetBusy });
  });

  if (pagEl) {
    pagEl.innerHTML = renderPagination('admin-members');
  }


  // Cập nhật thống kê Quà / Đặc quyền học thuật theo sự kiện đang chọn
  const activeCamp = getActiveCampaign();
  const statBadge = document.getElementById('admin-gift-2010-stat-badge');
  const statCard = document.getElementById('admin-gift-2010-stat-card');

  if (activeCamp && statCard) {
    statCard.classList.remove('hidden');
    const targetAudience = (activeCamp.config && activeCamp.config.target_audience) || activeCamp.target_audience || 'all';
    const isFemaleOnly = targetAudience === 'female';
    const campIcon = (activeCamp.config && activeCamp.config.icon) || activeCamp.icon || '🎁';
    const targetPool = isFemaleOnly
      ? members.filter(m => String(m.gender || '').toLowerCase() === 'female')
      : members;
    const claimedCount = targetPool.filter(m => Array.isArray(m.member_gifts) && m.member_gifts.length > 0).length;

    if (statBadge) {
      statBadge.innerHTML = `
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-accent-soft text-accent border border-hairline">
          <span>${campIcon}</span>
          <span>${claimedCount}/${targetPool.length} ${isFemaleOnly ? 'Bạn nữ có quà' : 'Đã nhận quà'}</span>
        </span>
        <button 
          type="button" 
          data-action="open-gift-modal" 
          class="bht-btn bht-btn-xs bg-accent text-accent-fg font-semibold shadow-xs"
          title="Xem thử hoặc mở Hộp quà sự kiện"
        >
          <i class="fa-solid fa-gift mr-1"></i>Xem Quà
        </button>
      `;
    }
  } else if (statCard) {
    // Nếu chọn NONE (Tắt sự kiện), tạm ẩn stat card
    statCard.classList.add('hidden');
  }
}


export function handleFilterMembers(query) {
  appState.memberSearchQuery = query || '';
  resetPagination('admin-members');
  renderAdminMembersTable();
}

export function openAddMemberModal() {
  const form = document.getElementById('form-add-member');
  if (form) form.reset();
  setFormControlsDisabled(form, false);
  const modal = document.getElementById('modal-add-member');
  if (modal) modal.classList.remove('hidden');
}

export function closeAddMemberModal() {
  const modal = document.getElementById('modal-add-member');
  if (modal) modal.classList.add('hidden');
}

export async function handleAddMember(e) {
  if (e && e.preventDefault) e.preventDefault();

  const form = document.getElementById('form-add-member');
  const btn = document.getElementById('btn-submit-add-member');
  const cancelBtn = document.getElementById('btn-cancel-add-member');

  const mssvInput = document.getElementById('member-input-mssv');
  const fullNameInput = document.getElementById('member-input-hoten');
  const mssv = mssvInput ? mssvInput.value.trim() : '';
  const fullName = fullNameInput ? fullNameInput.value.trim() : '';
  const email = document.getElementById('member-input-email')?.value.trim() || '';
  const className = document.getElementById('member-input-class')?.value.trim() || '';
  const department = document.getElementById('member-input-department')?.value.trim() || 'Ban học thuật';
  const rawRole = document.getElementById('member-input-role')?.value || 'member';
  const role = String(rawRole).trim().toLowerCase() === 'admin' ? 'admin' : 'member';
  const rawGender = document.getElementById('member-input-gender')?.value || 'male';
  const gender = String(rawGender).trim().toLowerCase() === 'female' ? 'female' : 'male';

  clearFormError(form);

  if (!mssv) {
    showFormError(form, 'Vui lòng nhập Mã số sinh viên (MSSV)!', mssvInput);
    return;
  }

  if (!/^\d{8,20}$/.test(mssv)) {
    showFormError(form, 'Mã số sinh viên (MSSV) phải gồm từ 8 đến 20 chữ số!', mssvInput);
    return;
  }

  if (!fullName) {
    showFormError(form, 'Vui lòng nhập Họ và Tên thành viên!', fullNameInput);
    return;
  }

  const isDuplicate = (appState.members || []).some(m => String(m.mssv || '').trim().toUpperCase() === mssv.toUpperCase());
  if (isDuplicate) {
    showFormError(form, `MSSV ${mssv} đã tồn tại trong danh sách thành viên!`, mssvInput);
    return;
  }

  setFormControlsDisabled(form, true);
  if (cancelBtn) cancelBtn.disabled = true;
  if (btn) setButtonLoading(btn, true);

  try {
    const payload = {
      mssv,
      full_name: fullName,
      email,
      class_name: className,
      department,
      role,
      gender,
      is_active: true
    };
    const res = await callApi('addMember', payload);

    if (res && res.success) {
      showToast(res.message, 'success');
      closeAddMemberModal();

      // CẬP NHẬT TRỰC TIẾP STATE NHÂN SỰ (Supabase v2.2 snake_case)
      const newMem = (res.data && res.data.mssv) ? res.data : {
        mssv,
        full_name: fullName,
        email,
        class_name: className,
        department,
        role,
        gender,
        is_active: true,
        coins_balance: 0,
        member_gifts: [],
        joined_at: new Date().toISOString()
      };
      appState.members.unshift(newMem);

      // CHỈ VẼ LẠI BẢNG NHÂN SỰ (SIÊU NHẸ)
      renderAdminMembersTable();
      updateAdminStats();
    } else {
      showFormError(form, (res && res.message) ? res.message : 'Không thể thêm thành viên!', mssvInput);
    }
  } catch (err) {
    showFormError(form, 'Lỗi: ' + (err.message || err.toString()));
  } finally {
    setFormControlsDisabled(form, false);
    if (cancelBtn) cancelBtn.disabled = false;
    if (btn) setButtonLoading(btn, false);
  }
}

export async function handleResetMemberEmail(mssv) {
  if (uiActionLocks.activeResetEmailMssvs.has(mssv)) return;
  if (!confirm(`Bạn có chắc muốn xóa liên kết Gmail của sinh viên MSSV ${mssv}?`)) return;

  uiActionLocks.activeResetEmailMssvs.add(mssv);
  renderAdminMembersTable();

  try {
    const res = await callApi('resetMemberEmail', { mssv });
    uiActionLocks.activeResetEmailMssvs.delete(mssv);

    if (res && res.success) {
      showToast(res.message, 'success');
      // CẬP NHẬT STATE CỤC BỘ
      const cleanMssv = String(mssv || '').trim().toUpperCase();
      const m = (appState.members || []).find(x => String(x.mssv || '').trim().toUpperCase() === cleanMssv);
      if (m) m.email = '';
      renderAdminMembersTable();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể đặt lại email!', 'error');
      renderAdminMembersTable();
    }
  } catch (err) {
    uiActionLocks.activeResetEmailMssvs.delete(mssv);
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
    renderAdminMembersTable();
  }
}

/**
 * Đổi trạng thái thành viên (is_active: true <-> false) với Partial In-Place Update
 */
export async function handleToggleMemberStatus(mssv, status) {
  if (uiActionLocks.activeMemberToggleIds.has(mssv)) return;

  const isTargetActive = typeof status === 'boolean'
    ? status
    : (String(status).trim().toLowerCase() === 'true' || String(status).trim().toLowerCase() === 'active');

  // Khóa nút tại chỗ hiển thị spinner
  uiActionLocks.activeMemberToggleIds.add(mssv);
  renderAdminMembersTable();

  try {
    const res = await callApi('toggleMemberStatus', { mssv, is_active: isTargetActive });
    uiActionLocks.activeMemberToggleIds.delete(mssv);

    if (res && res.success) {
      showToast(res.message, 'success');
      // CẬP NHẬT TRỰC TIẾP TRONG BỘ NHỚ LOCAL
      const cleanMssv = String(mssv || '').trim().toUpperCase();
      const m = (appState.members || []).find(x => String(x.mssv || '').trim().toUpperCase() === cleanMssv);
      if (m) {
        m.is_active = (res.data && res.data.is_active !== undefined) ? Boolean(res.data.is_active) : isTargetActive;
      }

      // CHỈ RENDER LẠI BẢNG NHÂN SỰ (KHÔNG LOAD LẠI TOÀN TRANG!)
      renderAdminMembersTable();
      updateAdminStats();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể cập nhật trạng thái!', 'error');
      renderAdminMembersTable();
    }
  } catch (err) {
    uiActionLocks.activeMemberToggleIds.delete(mssv);
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
    renderAdminMembersTable();
  }
}
