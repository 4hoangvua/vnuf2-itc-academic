/**
 * MODULE QUẢN LÝ BÀI TẬP & NỘP BÀI DÀNH CHO THÀNH VIÊN (MEMBER SUBMISSIONS CONTROLLER)
 * Tách từ frontend/modules/member.js để tinh giản kích thước và module hóa hệ thống.
 * 
 * Phụ trách:
 * 1. Render danh sách bài tập của cá nhân thành viên
 * 2. Lấy danh sách bài nộp và sắp xếp theo lượt nộp (newest first)
 * 3. Modal nộp bài tập kéo thả tệp tin (hỗ trợ đọc Base64, thanh tiến trình, kiểm tra định dạng)
 */

import { callApi } from '../../services/api.js';
import { 
  appState, 
  isIdEqual,
  showToast, 
  showFormError, 
  clearFormError, 
  setButtonLoading, 
  setFormControlsDisabled, 
  escapeHtml 
} from '../ui.js';
import { emptyStateTemplate, formatSessionDateVN } from '../templates.js';
import { refreshMemberData, getCurrentMemberUser } from '../member.js';
import { getClaimedGift, getActiveCampaign } from '../gift2010.js';

/**
 * Lấy danh sách bài nộp của thành viên cho một task, sắp xếp mới nhất lên đầu
 */
export function getMemberSubmissionsForTask(submissions = [], taskId = '') {
  const list = (submissions || []).filter(s => isIdEqual(s.task_id, taskId));
  list.sort((a, b) => {
    const timeA = new Date(a.submitted_at).getTime() || 0;
    const timeB = new Date(b.submitted_at).getTime() || 0;
    if (timeB !== timeA) return timeB - timeA;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
  return list;
}

/**
 * Render danh sách nhiệm vụ cần làm
 */
export function renderMemberTasks() {
  const container = document.getElementById('member-task-list') || document.getElementById('member-tasks-list');
  if (!container) return;

  const tasks = appState.tasks || [];
  const subs = appState.submissions || [];
  const user = getCurrentMemberUser() || appState.user || {};
  const cleanMssv = String(user.mssv || '').trim().toUpperCase();

  const myTasks = tasks.filter(t => {
    const target = String(t.assignee_type || 'ALL').trim().toUpperCase();
    return target === 'ALL' || target === cleanMssv;
  });

  if (myTasks.length === 0) {
    container.innerHTML = emptyStateTemplate('Hiện tại không có nhiệm vụ nào cần thực hiện!', 'fa-clipboard-check');
    return;
  }

  container.innerHTML = myTasks.map(t => {
    const isOpen = Boolean(t.is_open);
    const sub = subs.find(s => isIdEqual(s.task_id, t.id));
    const isSubmitted = !!sub;
    const subStatus = sub ? String(sub.status || '').toLowerCase() : '';

    return `
      <div class="bht-card p-5 hover:border-strong transition-colors flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="bht-badge-mono text-accent font-bold">${t.id}</span>
            <div class="flex items-center gap-1.5">
              ${isSubmitted ? `<span class="bht-badge ${subStatus === 'approved' ? 'bht-badge-ok' : (subStatus === 'rejected' ? 'bht-badge-err' : 'bht-badge-warn')}">${subStatus === 'approved' ? 'Đạt' : (subStatus === 'rejected' ? 'Cần sửa' : 'Đã nộp')}</span>` : ''}
              <span class="bht-badge ${isOpen ? 'bht-badge-ok' : 'bg-subtle text-ink-faint'}">
                ${isOpen ? 'Đang mở' : 'Đã kết thúc'}
              </span>
            </div>
          </div>
          <h4 class="bht-heading-serif text-base font-semibold text-ink">${escapeHtml(t.title)}</h4>
          <p class="text-xs text-ink-muted mt-1.5 line-clamp-3 leading-relaxed">${escapeHtml(t.description || '')}</p>
        </div>

        <div class="mt-4 pt-3 border-t border-hairline flex items-center justify-between">
          <div class="text-[11px] text-ink-faint font-mono">
            Hạn: ${t.deadline ? formatSessionDateVN(t.deadline) : 'N/A'}
          </div>
          ${isOpen ? `
            <button data-action="open-submit-modal" data-id="${t.id}" class="bht-btn bht-btn-primary bht-btn-xs">
              <i class="fa-solid fa-cloud-arrow-up text-[10px]"></i>
              <span>${isSubmitted ? 'Nộp lại' : 'Nộp bài'}</span>
            </button>
          ` : '<span class="text-xs text-ink-faint italic">Đã khóa</span>'}
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Mở Modal nộp bài tập
 */
export function openSubmitModal(taskId) {
  const modal = document.getElementById('modal-submit-task') || document.getElementById('modal-submit-assignment');
  const task = (appState.tasks || []).find(t => isIdEqual(t.id, taskId));

  const taskIdInput = document.getElementById('submit-task-id');
  if (taskIdInput) taskIdInput.value = taskId;

  const titleEl = document.getElementById('modal-submit-task-title');
  if (titleEl && task) titleEl.textContent = task.title;

  const deadlineEl = document.getElementById('modal-submit-task-deadline');
  if (deadlineEl && task) deadlineEl.textContent = 'Hạn chót: ' + (task.deadline ? formatSessionDateVN(task.deadline) : 'N/A');

  const fileInput = document.getElementById('file-upload-input') || document.getElementById('submit-file-input');
  if (fileInput) fileInput.value = '';

  currentSelectedFiles = [];
  const filesList = document.getElementById('selected-files-list');
  if (filesList) {
    filesList.classList.add('hidden');
    filesList.replaceChildren();
  }

  const nameDisplay = document.getElementById('file-chosen-name') || document.getElementById('submit-file-name');
  if (nameDisplay) nameDisplay.textContent = 'Bấm hoặc kéo thả các tệp vào đây';

  const progress = document.getElementById('submit-upload-progress');
  if (progress) progress.classList.add('hidden');

  const form = document.getElementById('form-submit-file') || document.getElementById('form-submit-assignment');
  if (form) {
    form.dataset.isSubmitting = 'false';
    form._uploadInProgress = false;
    clearFormError(form);
  }

  // Khởi tạo sự kiện Kéo thả Dropzone
  initDropzoneEvents();

  // Kiểm tra quà đặc quyền của sinh viên để hiển thị lựa chọn đính kèm (Luôn sử dụng được)
  const user = getCurrentMemberUser();
  const claimedGift = getClaimedGift(user);
  const giftContainer = document.getElementById('submit-gift-2010-container');
  const giftLabel = document.getElementById('submit-gift-2010-label');
  const giftCheckbox = document.getElementById('submit-gift-2010-checkbox');

  if (giftContainer && giftLabel && giftCheckbox) {
    const isGiftAvailable = Boolean(claimedGift && claimedGift.claim_code && claimedGift.status === 'active' && !claimedGift.used_at);
    if (isGiftAvailable) {
      giftContainer.classList.remove('hidden');
      giftContainer.classList.add('flex');
      const giftName = claimedGift.short_title || claimedGift.gift_name || 'Đặc quyền học thuật';
      giftLabel.innerHTML = `🎁 Đính kèm thẻ đặc quyền: <strong class="font-mono text-accent">${escapeHtml(claimedGift.claim_code)}</strong> (${escapeHtml(giftName)}) vào bài nộp này`;
      giftCheckbox.checked = false;
    } else {
      giftContainer.classList.add('hidden');
      giftContainer.classList.remove('flex');
      giftCheckbox.checked = false;
    }
  }

  if (modal) modal.classList.remove('hidden');
}

export function closeSubmitModal() {
  const modal = document.getElementById('modal-submit-task') || document.getElementById('modal-submit-assignment');
  if (modal) modal.classList.add('hidden');
}

// Quản lý danh sách các tệp đã chọn để nộp nhiều file
export let currentSelectedFiles = [];

/**
 * Xóa một tệp khỏi danh sách đã chọn
 * @param {number} index
 */
export function removeSelectedFile(index) {
  if (index >= 0 && index < currentSelectedFiles.length) {
    currentSelectedFiles.splice(index, 1);
    renderSelectedFilesUI();
  }
}

/**
 * Lấy icon FontAwesome phù hợp theo định dạng tệp
 * @param {string} fileName
 */
function getFileIconClass(fileName) {
  const ext = (fileName.match(/\.[^.]+$/) || [''])[0].toLowerCase();
  if (ext === '.docx' || ext === '.doc') return 'fa-solid fa-file-word text-blue-500';
  if (ext === '.xlsx' || ext === '.xls') return 'fa-solid fa-file-excel text-emerald-500';
  if (ext === '.pdf') return 'fa-solid fa-file-pdf text-rose-500';
  if (['.cpp', '.c', '.py', '.java', '.cs', '.sql', '.ipynb'].includes(ext)) return 'fa-solid fa-file-code text-indigo-500';
  if (['.zip', '.rar', '.7z'].includes(ext)) return 'fa-solid fa-file-zipper text-amber-500';
  if (['.pptx', '.ppt'].includes(ext)) return 'fa-solid fa-file-powerpoint text-orange-500';
  return 'fa-solid fa-file text-ink-muted';
}

/**
 * Render danh sách các tệp đã chọn ra giao diện
 */
function renderSelectedFilesUI() {
  const display = document.getElementById('file-chosen-name') || document.getElementById('submit-file-name');
  const listContainer = document.getElementById('selected-files-list');
  const form = document.getElementById('form-submit-file') || document.getElementById('form-submit-assignment');

  if (form) clearFormError(form);

  if (!listContainer) return;

  if (currentSelectedFiles.length === 0) {
    listContainer.classList.add('hidden');
    listContainer.replaceChildren();
    if (display) {
      display.innerHTML = 'Bấm hoặc kéo thả các tệp vào đây';
    }
    return;
  }

  const totalBytes = currentSelectedFiles.reduce((sum, f) => sum + f.size, 0);
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);

  if (display) {
    display.innerHTML = `
      <span class="text-accent font-semibold">Đã chọn ${currentSelectedFiles.length} tệp (${totalMB} MB)</span>
      <span class="text-[11px] text-ink-muted block mt-0.5">Bấm để chọn thêm tệp khác</span>
    `;
  }

  listContainer.classList.remove('hidden');
  listContainer.innerHTML = currentSelectedFiles.map((f, idx) => {
    const sizeKB = Math.round(f.size / 1024);
    const sizeText = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(2)} MB` : `${sizeKB} KB`;
    const iconClass = getFileIconClass(f.name);

    return `
      <div class="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-hairline hover:border-strong transition-colors text-xs">
        <div class="flex items-center gap-2.5 min-w-0 pr-2">
          <i class="${iconClass} text-sm shrink-0"></i>
          <span class="font-medium text-ink truncate" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</span>
          <span class="text-[11px] text-ink-muted font-mono shrink-0">(${sizeText})</span>
        </div>
        <button 
          type="button" 
          data-action="remove-selected-file" 
          data-index="${idx}" 
          class="bht-btn bht-btn-ghost bht-btn-icon text-ink-muted hover:text-rose-500 shrink-0" 
          title="Xóa tệp này"
        >
          <i class="fa-solid fa-xmark text-xs"></i>
        </button>
      </div>
    `;
  }).join('');
}

/**
 * Cập nhật giao diện khi người dùng chọn hoặc kéo thả tệp
 * @param {HTMLInputElement|File|FileList|Event} inputOrFile
 */
export function handleFileSelected(inputOrFile) {
  const form = document.getElementById('form-submit-file') || document.getElementById('form-submit-assignment');
  const dropzoneEl = document.getElementById('dropzone');
  if (!inputOrFile) return;

  let incomingFiles = [];
  if (inputOrFile instanceof File) {
    incomingFiles = [inputOrFile];
  } else if (inputOrFile instanceof FileList) {
    incomingFiles = Array.from(inputOrFile);
  } else if (Array.isArray(inputOrFile)) {
    incomingFiles = inputOrFile;
  } else if (inputOrFile.files && inputOrFile.files.length > 0) {
    incomingFiles = Array.from(inputOrFile.files);
  } else if (inputOrFile.target && inputOrFile.target.files && inputOrFile.target.files.length > 0) {
    incomingFiles = Array.from(inputOrFile.target.files);
  }

  if (incomingFiles.length === 0) return;

  const allowedExts = ['.docx', '.doc', '.pdf', '.xlsx', '.xls', '.zip', '.rar', '.7z', '.cpp', '.py', '.java', '.sql', '.txt', '.c', '.cs', '.ipynb', '.pptx', '.ppt'];

  for (const file of incomingFiles) {
    if (file.size === 0) {
      showFormError(form, `Tệp "${file.name}" rỗng (0 bytes)! Bỏ qua tệp này.`, dropzoneEl);
      continue;
    }

    if (file.size > 20 * 1024 * 1024) {
      showFormError(form, `Tệp "${file.name}" quá lớn (>20MB)! Vui lòng chọn tệp nhỏ hơn.`, dropzoneEl);
      continue;
    }

    const extMatch = file.name.match(/\.[^.]+$/);
    const ext = extMatch ? extMatch[0].toLowerCase() : '';
    if (!allowedExts.includes(ext)) {
      showFormError(form, `Định dạng tệp "${file.name}" không được hỗ trợ!`, dropzoneEl);
      continue;
    }

    // Chống trùng lặp tệp
    const alreadyExists = currentSelectedFiles.some(f => f.name === file.name && f.size === file.size);
    if (!alreadyExists) {
      currentSelectedFiles.push(file);
    }
  }

  if (currentSelectedFiles.length > 10) {
    currentSelectedFiles = currentSelectedFiles.slice(0, 10);
    showToast('Tối đa nộp 10 tệp trong một lần nộp!', 'warning');
  }

  const totalBytes = currentSelectedFiles.reduce((sum, f) => sum + f.size, 0);
  if (totalBytes > 30 * 1024 * 1024) {
    showFormError(form, 'Tổng dung lượng các tệp vượt quá 30MB! Vui lòng bớt tệp.', dropzoneEl);
  }

  renderSelectedFilesUI();
}

/**
 * Khởi tạo sự kiện Kéo thả file (Drag & Drop) vào Dropzone
 */
export function initDropzoneEvents() {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-upload-input') || document.getElementById('submit-file-input');
  if (!dropzone || dropzone._dragBound) return;
  dropzone._dragBound = true;

  if (fileInput) {
    fileInput.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
    }, false);
  });

  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, () => {
      dropzone.classList.add('border-accent', 'bg-accent-soft/30', 'scale-[1.01]');
    }, false);
  });

  ['dragleave', 'dragend'].forEach(eventName => {
    dropzone.addEventListener(eventName, () => {
      dropzone.classList.remove('border-accent', 'bg-accent-soft/30', 'scale-[1.01]');
    }, false);
  });

  dropzone.addEventListener('drop', (e) => {
    dropzone.classList.remove('border-accent', 'bg-accent-soft/30', 'scale-[1.01]');
    const dt = e.dataTransfer;
    if (dt && dt.files && dt.files.length > 0) {
      handleFileSelected(dt.files);
    }
  }, false);
}

/**
 * Xử lý nộp bài tập (Base64) hỗ trợ nhiều file, lưu vào thư mục cá nhân trên Drive
 */
export async function handleUploadSubmission(e) {
  if (e && e.preventDefault) e.preventDefault();

  const form = document.getElementById('form-submit-file') || document.getElementById('form-submit-assignment');
  if (form && form.dataset.isSubmitting === 'true' && form._uploadInProgress === true) return; // Chống double submit / spam click

  const taskIdInput = document.getElementById('submit-task-id');
  const taskId = taskIdInput ? taskIdInput.value : '';
  const btn = document.getElementById('btn-confirm-upload') || document.getElementById('btn-submit-file-action');
  const cancelBtn = document.getElementById('btn-cancel-upload') || document.getElementById('btn-submit-file-cancel');
  const progressBox = document.getElementById('submit-upload-progress');
  const progressBar = document.getElementById('upload-progress-bar');
  const progressPct = document.getElementById('upload-status-pct');
  const statusText = document.getElementById('upload-status-text');
  const dropzoneEl = document.getElementById('dropzone');

  clearFormError(form);

  if (!taskId) {
    showFormError(form, 'Vui lòng chọn bài tập / nhiệm vụ cần nộp!');
    return;
  }

  if (!currentSelectedFiles || currentSelectedFiles.length === 0) {
    showFormError(form, 'Vui lòng chọn hoặc kéo thả ít nhất một tệp để nộp bài!', dropzoneEl);
    return;
  }

  const totalBytes = currentSelectedFiles.reduce((s, f) => s + f.size, 0);
  if (totalBytes > 30 * 1024 * 1024) {
    showFormError(form, 'Tổng dung lượng các tệp vượt quá 30MB! Vui lòng chọn bớt tệp.', dropzoneEl);
    return;
  }

  if (form) {
    form.dataset.isSubmitting = 'true';
    form._uploadInProgress = true;
  }
  setFormControlsDisabled(form, true);
  if (cancelBtn) cancelBtn.disabled = true;
  if (btn) setButtonLoading(btn, true);
  if (progressBox) progressBox.classList.remove('hidden');
  if (progressBar) progressBar.style.width = '20%';
  if (progressPct) progressPct.textContent = '20%';
  if (statusText) statusText.textContent = `Đang đọc ${currentSelectedFiles.length} tệp tin...`;

  const user = getCurrentMemberUser() || appState.user || {};

  try {
    // 1. Đọc đồng thời tất cả các tệp thành Base64
    const filesPayload = await Promise.all(currentSelectedFiles.map((file, idx) => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64Data = event.target.result.split(',')[1];
          resolve({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data: base64Data
          });
        };
        reader.onerror = () => reject(new Error(`Không thể đọc file "${file.name}" từ thiết bị!`));
        reader.readAsDataURL(file);
      });
    }));

    if (progressBar) progressBar.style.width = '60%';
    if (progressPct) progressPct.textContent = '60%';
    if (statusText) statusText.textContent = 'Đang tải tệp vào thư mục cá nhân trên Google Drive...';

    const giftCheckbox = document.getElementById('submit-gift-2010-checkbox');
    const claimedGift = getClaimedGift(user);
    const isAttachingGift = Boolean(
      giftCheckbox && giftCheckbox.checked &&
      claimedGift && claimedGift.claim_code &&
      claimedGift.status === 'active' && !claimedGift.used_at
    );

    const taskObj = (appState.tasks || []).find(t => isIdEqual(t.id, taskId)) || null;
    const resolvedTaskId = taskObj ? taskObj.id : taskId;
    const taskSessionId = taskObj ? (taskObj.session_id || '') : '';
    const taskTitle = taskObj ? (taskObj.title || '') : '';
    const taskFolderId = taskObj ? (taskObj.folder_id || '') : '';

    const payload = {
      taskId: resolvedTaskId,
      task_id: resolvedTaskId,
      sessionId: taskSessionId,
      session_id: taskSessionId,
      taskTitle: taskTitle,
      task_title: taskTitle,
      folderId: taskFolderId,
      folder_id: taskFolderId,
      mssv: user.mssv,
      full_name: user.full_name,
      hoTen: user.full_name,
      email: user.email,
      filesCount: filesPayload.length,
      files: filesPayload,
      fileName: filesPayload[0].fileName,
      mimeType: filesPayload[0].mimeType,
      base64Data: filesPayload[0].base64Data,
      ...(isAttachingGift ? {
        claim_code: claimedGift.claim_code,
        giftCode: claimedGift.claim_code,
        feedback: `[🎁 Quà 20/10: ${claimedGift.claim_code}]`
      } : {})
    };

    const res = await callApi('submitTaskAssignment', payload);

    if (progressBar) progressBar.style.width = '100%';
    if (progressPct) progressPct.textContent = '100%';
    if (statusText) statusText.textContent = 'Hoàn tất!';

    if (res && res.success) {
      showToast(res.message || `Nộp bài thành công (${filesPayload.length} tệp)!`, 'success');
      currentSelectedFiles = [];
      closeSubmitModal();
      refreshMemberData();
    } else {
      showFormError(form, (res && res.message) ? res.message : 'Lỗi khi nộp bài!');
    }
  } catch (err) {
    showFormError(form, 'Lỗi nộp bài: ' + (err.message || err.toString()), dropzoneEl);
  } finally {
    setFormControlsDisabled(form, false);
    if (cancelBtn) cancelBtn.disabled = false;
    if (btn) setButtonLoading(btn, false);
    if (form) {
      form.dataset.isSubmitting = 'false';
      form._uploadInProgress = false;
    }
  }
}
