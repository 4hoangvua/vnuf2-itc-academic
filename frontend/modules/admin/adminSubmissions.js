/**
 * MODULE DUYỆT BÀI NỘP DÀNH CHO ADMIN (ADMIN SUBMISSIONS CONTROLLER)
 * Tách từ frontend/modules/admin.js để tinh giản kích thước và module hóa hệ thống.
 * 
 * Phụ trách:
 * 1. Bảng duyệt bài nộp: Lọc bài nộp mới nhất của từng thành viên (1 bài/mssv/task)
 * 2. Phân loại theo trạng thái (pending, approved, rejected) và task_id
 * 3. Thẩm định bài nộp trực tiếp tại dòng (Inline Review) kèm nhận xét
 * 4. Drawer thẩm định chi tiết toàn màn hình (Review Drawer)
 */

import { callApi } from '../../services/api.js';
import { 
  appState, 
  isIdEqual,
  buildDriveFolderUrl,
  showToast, 
  escapeHtml,
  diffRenderList, 
  uiActionLocks, 
  setButtonLoading,
  syncTabGroupIndicator,
  animateFilterSwap
} from '../ui.js';
import { 
  uiEmptyState, 
  renderSubmissionRow,
  formatSessionDateVN
} from '../templates.js';
import { 
  paginate, 
  renderPagination, 
  resetPagination 
} from '../pagination.js';
import { updateAdminStats } from '../admin.js';
import { refreshDetailSubmissionsIfOpen } from './adminSessions.js';

export function setSubmissionStatusFilter(status) {
  appState.subFilterStatus = status;
  let tabGroup = null;
  ['all', 'pending', 'approved', 'rejected'].forEach(s => {
    const btn = document.getElementById('btn-sub-filter-' + s);
    if (btn) {
      btn.className = s === String(status || '').toLowerCase()
        ? 'bht-tab-btn active'
        : 'bht-tab-btn';
      if (!tabGroup && typeof btn.closest === 'function') {
        tabGroup = btn.closest('.bht-tab-group');
      }
    }
  });
  if (tabGroup) {
    syncTabGroupIndicator(tabGroup, { scrollActive: true });
  }
  resetPagination('admin-submissions');
  renderAdminSubmissionsTable();
  animateFilterSwap(document.getElementById('admin-submissions-table-body'));
}

export function handleFilterSubmissions() {
  const searchInput = document.getElementById('admin-search-submission');
  const taskSelect = document.getElementById('admin-filter-task');
  appState.subSearchQuery = searchInput ? searchInput.value.toLowerCase().trim() : '';
  appState.subFilterTask = taskSelect ? taskSelect.value : 'ALL';
  resetPagination('admin-submissions');
  renderAdminSubmissionsTable();
}

/**
 * Lọc danh sách bài nộp sao cho mỗi thành viên (mssv) trên từng nhiệm vụ (task_id)
 * chỉ giữ lại DUY NHẤT 1 bài nộp mới nhất, kèm thuộc tính _submissionTurn (tổng số lần đã nộp).
 */
export function getLatestSubmissionsPerMember(submissions = []) {
  const map = new Map();
  (submissions || []).forEach(sub => {
    const key = (sub.task_id || '') + '_' + (sub.mssv || '');
    if (!map.has(key)) {
      map.set(key, []);
    }
    map.get(key).push(sub);
  });

  const latestList = [];
  map.forEach(list => {
    // Sắp xếp bài mới nhất lên đầu dựa vào submitted_at và id
    list.sort((a, b) => {
      const timeA = new Date(a.submitted_at).getTime() || 0;
      const timeB = new Date(b.submitted_at).getTime() || 0;
      if (timeB !== timeA) return timeB - timeA;
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
    const latest = { ...list[0] };
    latest._submissionTurn = Math.max(list.length, Number(latest.submission_count) || 1);
    latestList.push(latest);
  });

  return latestList;
}

export function renderAdminSubmissionsTable() {
  const tbody = document.getElementById('admin-submissions-table-body');
  const pagEl = document.getElementById('admin-submissions-pagination');
  if (!tbody) return;

  const rawSubs = appState.submissions || [];
  const subs = getLatestSubmissionsPerMember(rawSubs);
  const statusFilter = appState.subFilterStatus || 'ALL';
  const taskFilter = appState.subFilterTask || 'ALL';
  const search = appState.subSearchQuery || '';

  const filtered = subs.filter(s => {
    const matchStatus = (statusFilter === 'ALL') || (String(s.status || 'pending').toLowerCase() === statusFilter.toLowerCase());
    const matchTask = (taskFilter === 'ALL') || isIdEqual(s.task_id, taskFilter);
    const matchSearch = !search || 
      String(s.mssv || '').toLowerCase().includes(search) || 
      String(s.student_name || '').toLowerCase().includes(search) || 
      String(s.file_name || '').toLowerCase().includes(search);
    return matchStatus && matchTask && matchSearch;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = uiEmptyState({
      isTableRow: true,
      colspan: 5,
      title: 'Không tìm thấy bài nộp nào phù hợp!'
    });
    if (pagEl) pagEl.replaceChildren();
    return;
  }

  const { pagedItems } = paginate('admin-submissions', filtered, {
    pageSize: 10,
    pageSizeOptions: [5, 10, 20, 50],
    onPageChange: () => renderAdminSubmissionsTable()
  });

  diffRenderList(tbody, pagedItems, 'id', s => {
    const isProcessing = uiActionLocks.activeReviewSubIds.has(String(s.id));
    return renderSubmissionRow(s, { showTaskColumn: false, mergeMemberCell: true, isProcessing });
  });

  if (pagEl) {
    pagEl.innerHTML = renderPagination('admin-submissions');
  }
}

export async function handleReviewSubmission(subId, status, clickedBtn = null) {
  const lockKey = String(subId);
  if (uiActionLocks.activeReviewSubIds.has(lockKey)) return;

  const feedbackInput = document.getElementById(`feedback-${subId}`);
  const feedback = feedbackInput ? feedbackInput.value.trim() : '';

  uiActionLocks.activeReviewSubIds.add(lockKey);
  const row = clickedBtn ? clickedBtn.closest('tr') : null;
  if (clickedBtn) {
    setButtonLoading(clickedBtn, true);
    if (row) {
      row.querySelectorAll('button, input').forEach(elem => {
        if (elem !== clickedBtn) elem.disabled = true;
      });
    }
  }

  const normalized = String(status || '').trim().toLowerCase();
  const isApprove = normalized === 'approved' || normalized === 'dat';
  const targetStatus = isApprove ? 'approved' : 'rejected';

  try {
    const res = await callApi('reviewSubmission', {
      id: subId,
      status: targetStatus,
      feedback: feedback
    });

    if (res && res.success) {
      showToast(res.message || 'Cập nhật đánh giá thành công!', 'success');
      // Cập nhật State cục bộ
      const target = (appState.submissions || []).find(s => isIdEqual(s.id, subId));
      if (target) {
        target.status = targetStatus;
        target.feedback = feedback;
        if (res && res.data) {
          Object.assign(target, res.data);
        }
      }
      renderAdminSubmissionsTable();
      refreshDetailSubmissionsIfOpen();
      updateAdminStats();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể cập nhật đánh giá!', 'error');
      renderAdminSubmissionsTable();
      refreshDetailSubmissionsIfOpen();
    }
  } catch (err) {
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
    renderAdminSubmissionsTable();
    refreshDetailSubmissionsIfOpen();
  } finally {
    uiActionLocks.activeReviewSubIds.delete(lockKey);
    if (clickedBtn) {
      setButtonLoading(clickedBtn, false);
      if (row) {
        row.querySelectorAll('button, input').forEach(elem => {
          elem.disabled = false;
        });
      }
    }
  }
}

/**
 * Mở Drawer thẩm định bài nộp chi tiết
 * @param {string} subId ID bài nộp
 */
export function openReviewDrawer(subId) {
  const subs = appState.submissions || [];
  const target = subs.find(s => isIdEqual(s.id, subId));
  if (!target) return;

  const drawer = document.getElementById('drawer-review');
  const backdrop = document.getElementById('drawer-review-backdrop');
  if (!drawer || !backdrop) return;

  const approveBtn = document.getElementById('drawer-btn-approve');
  const rejectBtn = document.getElementById('drawer-btn-reject');
  if (approveBtn) {
    setButtonLoading(approveBtn, false);
    approveBtn.disabled = false;
  }
  if (rejectBtn) {
    setButtonLoading(rejectBtn, false);
    rejectBtn.disabled = false;
  }

  const idInput = document.getElementById('drawer-sub-id');
  const nameEl = document.getElementById('drawer-member-name');
  const mssvEl = document.getElementById('drawer-member-mssv');
  const avatarEl = document.getElementById('drawer-member-avatar');
  const statusEl = document.getElementById('drawer-sub-status');
  const taskIdEl = document.getElementById('drawer-task-id');
  const fileNameEl = document.getElementById('drawer-file-name');
  const submitTimeEl = document.getElementById('drawer-submit-time');
  const driveLinkEl = document.getElementById('drawer-drive-link');
  const feedbackInput = document.getElementById('drawer-feedback-input');

  const hoTen = target.student_name || `Sinh viên ${target.mssv}`;
  const subStatus = String(target.status || 'pending').toLowerCase();
  if (idInput) idInput.value = target.id || '';
  if (nameEl) nameEl.textContent = hoTen;
  if (mssvEl) mssvEl.textContent = target.mssv || '';
  if (avatarEl) avatarEl.textContent = (hoTen.split(' ').pop() || 'SV').slice(0, 2).toUpperCase();
  if (statusEl) {
    statusEl.textContent = subStatus === 'approved' ? 'Đã duyệt đạt' : (subStatus === 'rejected' ? 'Cần sửa lại' : 'Chờ duyệt');
    statusEl.className = `bht-badge ${subStatus === 'approved' ? 'bht-badge-ok' : (subStatus === 'rejected' ? 'bht-badge-err' : 'bht-badge-warn')} text-[10px]`;
  }
  if (taskIdEl) taskIdEl.textContent = target.task_id || '';
  if (fileNameEl) fileNameEl.textContent = target.file_name || 'Tệp nộp';
  if (submitTimeEl) submitTimeEl.textContent = target.submitted_at ? formatSessionDateVN(target.submitted_at) : 'Vừa xong';
  if (driveLinkEl) {
    const resolvedUrl = buildDriveFolderUrl(target.drive_file_id);
    driveLinkEl.href = resolvedUrl || '#';
    driveLinkEl.classList.toggle('pointer-events-none', !resolvedUrl);
    driveLinkEl.classList.toggle('opacity-50', !resolvedUrl);
  }
  if (feedbackInput) feedbackInput.value = target.feedback || '';

  // Xử lý hiển thị Card Quà 20/10 nếu bài nộp hoặc sinh viên sở hữu quà 20/10
  const giftContainer = document.getElementById('drawer-gift-2010-container');
  const giftCodeEl = document.getElementById('drawer-gift-code');
  const giftTitleEl = document.getElementById('drawer-gift-title');
  const giftDescEl = document.getElementById('drawer-gift-desc');
  const btnBonus = document.getElementById('btn-apply-bonus-feedback');

  const rawFeedback = target.feedback || '';
  const rawFileName = target.file_name || '';
  
  // Tra cứu quà từ thông tin sinh viên trong appState (Supabase v2.2 member_gifts)
  const student = (appState.members || []).find(m => String(m.mssv || '').toUpperCase() === String(target.mssv || '').toUpperCase());
  const studentGifts = (student && Array.isArray(student.member_gifts)) ? student.member_gifts : [];
  const studentGift = studentGifts.find(g => g && g.claim_code && String(g.status || '').toLowerCase() === 'active')
    || studentGifts.find(g => g && g.claim_code)
    || studentGifts[0]
    || null;

  const hasGift = Boolean(
    target.gift_code ||
    rawFeedback.includes('20/10') ||
    rawFileName.includes('20/10') ||
    rawFileName.includes('2010_GIFT') ||
    (studentGift && studentGift.claim_code)
  );

  if (giftContainer) {
    if (hasGift) {
      // Trích xuất mã quà
      let code = target.gift_code || '';
      if (!code && studentGift && studentGift.claim_code) {
        code = studentGift.claim_code;
      }
      if (!code) {
        const match = (rawFeedback + ' ' + rawFileName).match(/ITC2010-[0-9A-Za-z_-]+/);
        code = match ? match[0] : 'ITC2010-VALID';
      }

      if (giftCodeEl) giftCodeEl.textContent = code;

      // Nhận diện loại quà dựa trên studentGift hoặc từ khóa
      let giftType = 'BONUS_10PT';
      if (studentGift && studentGift.gift_id) {
        giftType = studentGift.gift_id;
      } else if (rawFeedback.includes('Deadline') || rawFileName.includes('Deadline') || rawFeedback.includes('24h') || rawFeedback.includes('24H')) {
        giftType = 'DEADLINE_24H';
      } else if (rawFeedback.includes('Debug') || rawFileName.includes('Debug') || rawFeedback.includes('VIP')) {
        giftType = 'VIP_DEBUG';
      }

      const isUsed = studentGift && String(studentGift.status || '').toLowerCase() === 'used';
      const statusSuffix = isUsed ? ' <span class="text-[10px] font-mono text-ink-muted">(Đã sử dụng)</span>' : '';

      if (giftTitleEl) {
        if (studentGift && studentGift.gift_name) {
          const iconClass = giftType === 'DEADLINE_24H'
            ? 'fa-regular fa-clock'
            : (giftType === 'VIP_DEBUG' ? 'fa-solid fa-laptop-code' : 'fa-solid fa-chart-line');
          giftTitleEl.innerHTML = `<i class="${iconClass} text-rose-500 mr-1"></i>${escapeHtml(studentGift.gift_name)}${statusSuffix}`;
        } else if (giftType === 'DEADLINE_24H') {
          giftTitleEl.innerHTML = `<i class="fa-regular fa-clock text-rose-500 mr-1"></i>Thẻ Gia Hạn Deadline +24H${statusSuffix}`;
        } else if (giftType === 'VIP_DEBUG') {
          giftTitleEl.innerHTML = `<i class="fa-solid fa-laptop-code text-rose-500 mr-1"></i>Vé Debug Code 1-1 Với Mentor${statusSuffix}`;
        } else {
          giftTitleEl.innerHTML = `<i class="fa-solid fa-chart-line text-rose-500 mr-1"></i>Voucher Cộng +10 Điểm Học Thuật${statusSuffix}`;
        }
      }

      if (giftDescEl) {
        if (giftType === 'DEADLINE_24H') {
          giftDescEl.textContent = 'Đặc quyền: Bài nộp được bảo lưu tính đúng hạn (On-time) kể cả khi nộp muộn tới 24h. Vui lòng duyệt Đạt nếu bài làm đạt chất lượng.';
        } else if (giftType === 'VIP_DEBUG') {
          giftDescEl.textContent = 'Đặc quyền: Sinh viên đăng ký lịch hướng dẫn đồ án/thuật toán 1-1 trực tiếp với Mentor Ban Học Thuật.';
        } else {
          giftDescEl.textContent = 'Đặc quyền: Sinh viên dùng voucher cộng trực tiếp +10 điểm vào kết quả đánh giá bài tập này.';
        }
      }

      if (btnBonus) {
        btnBonus.classList.remove('hidden');
        btnBonus.dataset.giftType = giftType;
        if (giftType === 'BONUS_10PT') {
          btnBonus.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Áp dụng +10 điểm vào nhận xét';
        } else if (giftType === 'DEADLINE_24H') {
          btnBonus.innerHTML = '<i class="fa-regular fa-clock mr-1"></i>Xác nhận Gia hạn Đúng hạn (+24h)';
        } else {
          btnBonus.innerHTML = '<i class="fa-solid fa-laptop-code mr-1"></i>Xác nhận Lịch Debug 1-1';
        }
      }

      giftContainer.classList.remove('hidden');
    } else {
      giftContainer.classList.add('hidden');
    }
  }

  backdrop.classList.add('active');
  drawer.classList.add('active');
  document.body.style.overflow = 'hidden';
}

/**
 * Xử lý áp dụng voucher quà 20/10 vào ô nhận xét trong Review Drawer
 */
export function handleApplyBonusFeedback() {
  const btnBonus = document.getElementById('btn-apply-bonus-feedback');
  const feedbackInput = document.getElementById('drawer-feedback-input');
  if (!feedbackInput) return;

  const giftType = (btnBonus && btnBonus.dataset.giftType) || 'BONUS_10PT';
  if (giftType === 'BONUS_10PT') {
    const bonusText = '[+10 ĐIỂM QUÀ 20/10] Bài làm tốt. Đã áp dụng Voucher +10 điểm 20/10.';
    if (!feedbackInput.value.includes(bonusText)) {
      feedbackInput.value = (feedbackInput.value ? feedbackInput.value + ' - ' : '') + bonusText;
    }
    showToast('Đã thêm ghi chú +10 điểm vào ô nhận xét!', 'info');
  } else if (giftType === 'DEADLINE_24H') {
    const noteText = '[ĐÃ DUYỆT GIA HẠN +24H] Áp dụng Thẻ Gia Hạn Deadline 20/10 (On-time).';
    if (!feedbackInput.value.includes(noteText)) {
      feedbackInput.value = (feedbackInput.value ? feedbackInput.value + ' - ' : '') + noteText;
    }
    showToast('Đã thêm ghi chú duyệt gia hạn vào nhận xét!', 'info');
  } else {
    const noteText = '[XÁC NHẬN LỊCH DEBUG 1-1] Mentor sẽ liên hệ sắp xếp buổi hướng dẫn trực tiếp.';
    if (!feedbackInput.value.includes(noteText)) {
      feedbackInput.value = (feedbackInput.value ? feedbackInput.value + ' - ' : '') + noteText;
    }
    showToast('Đã thêm ghi chú duyệt Debug 1-1 vào nhận xét!', 'info');
  }
}

/**
 * Đóng Drawer thẩm định bài nộp
 */
export function closeReviewDrawer() {
  const drawer = document.getElementById('drawer-review');
  const backdrop = document.getElementById('drawer-review-backdrop');
  if (drawer) drawer.classList.remove('active');
  if (backdrop) backdrop.classList.remove('active');
  document.body.style.overflow = '';
}

/**
 * Gửi đánh giá từ Review Drawer
 * @param {string} status 'approved' | 'rejected'
 * @param {HTMLElement|null} clickedBtn Nút vừa bấm
 */
export async function handleDrawerReviewSubmit(status, clickedBtn = null) {
  const idInput = document.getElementById('drawer-sub-id');
  const feedbackInput = document.getElementById('drawer-feedback-input');
  if (!idInput || !idInput.value) return;

  const subId = idInput.value;
  const feedback = feedbackInput ? feedbackInput.value.trim() : '';

  const approveBtn = document.getElementById('drawer-btn-approve');
  const rejectBtn = document.getElementById('drawer-btn-reject');
  
  const normalized = String(status || '').trim().toLowerCase();
  const isApprove = normalized === 'approved' || normalized === 'dat';
  const activeBtn = clickedBtn || (isApprove ? approveBtn : rejectBtn);
  const otherBtn = (activeBtn === approveBtn) ? rejectBtn : approveBtn;

  if (activeBtn) setButtonLoading(activeBtn, true);
  if (otherBtn) otherBtn.disabled = true;

  const targetStatus = isApprove ? 'approved' : 'rejected';

  try {
    const res = await callApi('reviewSubmission', {
      id: subId,
      status: targetStatus,
      feedback: feedback
    });

    if (res && res.success) {
      showToast(res.message || 'Đã lưu đánh giá bài nộp!', 'success');
      const target = (appState.submissions || []).find(s => isIdEqual(s.id, subId));
      if (target) {
        target.status = targetStatus;
        target.feedback = feedback;
        if (res && res.data) {
          Object.assign(target, res.data);
        }
      }
      closeReviewDrawer();
      renderAdminSubmissionsTable();
      refreshDetailSubmissionsIfOpen();
      updateAdminStats();
    } else {
      showToast((res && res.message) ? res.message : 'Không thể lưu đánh giá!', 'error');
    }
  } catch (err) {
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
  } finally {
    if (activeBtn) setButtonLoading(activeBtn, false);
    if (otherBtn) otherBtn.disabled = false;
  }
}
