// ====================================================================
// NHÓM 2: BÀI TẬP (TASKS), BÀI NỘP (SUBMISSIONS) & TÀI LIỆU (DOCUMENTS)
// Ban Học Thuật - CLB Tin Học VNUF2
// Canonical Supabase PostgreSQL v2.2 (100% snake_case)
// ====================================================================

import {
  extractDriveId,
  normalizeDateTimeToVN,
  safePostgresId,
  normalizeSupabaseResponse,
  safeStorage
} from '../apiHelpers.js';

/**
 * Chuẩn hóa bản ghi tasks theo lược đồ Supabase v2.2 (snake_case thuần)
 * @param {any} row
 */
export function normalizeTaskRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    id: row.id,
    session_id: row.session_id ?? null,
    title: row.title || '',
    description: row.description || '',
    assignee_type: row.assignee_type || 'ALL',
    deadline: row.deadline || '',
    folder_id: row.folder_id || '',
    is_open: Boolean(row.is_open),
    created_at: row.created_at || ''
  };
}

/**
 * Làm phẳng bản ghi submissions (gắn student_name, student_email từ join members và task_title từ join tasks)
 * @param {any} row
 */
export function flattenSubmissionRow(row) {
  if (!row || typeof row !== 'object') return row;
  const memberObj = Array.isArray(row.members) ? row.members[0] : (row.members || {});
  const taskObj = Array.isArray(row.tasks) ? row.tasks[0] : (row.tasks || {});
  const rawStatus = String(row.status || 'pending').trim().toLowerCase();
  const status = rawStatus === 'approved' ? 'approved' : (rawStatus === 'rejected' ? 'rejected' : 'pending');
  return {
    id: row.id,
    task_id: row.task_id,
    mssv: String(row.mssv || '').trim().toUpperCase(),
    student_name: memberObj?.full_name || row.student_name || '',
    student_email: memberObj?.email || row.student_email || '',
    task_title: taskObj?.title || row.task_title || '',
    file_name: row.file_name || '',
    drive_file_id: row.drive_file_id || '',
    submission_count: Number(row.submission_count) || 1,
    submitted_at: row.submitted_at || '',
    status,
    feedback: row.feedback || ''
  };
}

/**
 * Chuẩn hóa bản ghi documents theo lược đồ Supabase v2.2 (snake_case thuần)
 * @param {any} row
 */
export function normalizeDocRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    id: row.id,
    title: row.title || '',
    category: row.category || 'GENERAL',
    drive_folder_id: row.drive_folder_id || '',
    description: row.description || '',
    created_at: row.created_at || ''
  };
}

/**
 * Xử lý tất cả các câu truy vấn và ghi dữ liệu Supabase thuộc phân hệ Bài tập, Bài nộp & Tài liệu
 * @param {string} action
 * @param {any} payload
 * @param {any} client Supabase Client
 * @returns {Promise<any|null>}
 */
export async function handleTasksDocsSupabase(action, payload, client) {
  // 2.1 Lấy toàn bộ bài tập
  if (action === 'getAllTasks') {
    const { data, error } = await client
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeTaskRow));
  }

  // 2.2 Lấy toàn bộ tài liệu học liệu số
  if (action === 'getAllDocuments') {
    const { data, error } = await client
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeDocRow));
  }

  // 2.3 Lấy danh sách bài nộp của cá nhân sinh viên
  if (action === 'getMemberSubmissions') {
    const cleanMssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    let query = client.from('submissions').select('*, members(full_name, email), tasks(title)').order('submitted_at', { ascending: false });
    if (cleanMssv) {
      query = query.eq('mssv', cleanMssv);
    }
    const { data, error } = await query;
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(flattenSubmissionRow));
  }

  // 2.4 Lấy toàn bộ bài nộp (Dành cho Admin)
  if (action === 'getAllSubmissions') {
    const { data, error } = await client
      .from('submissions')
      .select('*, members(full_name, email), tasks(title)')
      .order('submitted_at', { ascending: false });
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(flattenSubmissionRow));
  }

  // 2.5 Tạo bài tập mới
  if (action === 'createTask') {
    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? null;
    const safeSid = (sid !== null && sid !== '') ? safePostgresId(sid) : null;
    const title = (payload && (payload.title || payload.tieuDe || payload.TieuDe)) || '';
    if (!title) throw new Error('Tiêu đề bài tập không được để trống');
    const desc = (payload && (payload.description ?? payload.yeuCau ?? payload.moTa ?? payload.MoTa)) || '';
    const assigneeType = (payload && (payload.assignee_type || payload.assigneeType || payload.nguoiNhan || payload.NguoiNhan)) || 'ALL';
    const rawDeadline = payload && (payload.deadline || payload.hanNop || payload.Deadline);
    const deadline = rawDeadline ? normalizeDateTimeToVN(rawDeadline) : null;
    let link = (payload && (payload.folder_id || payload.folderId || payload.FolderID || payload.linkNopBai)) || '';

    // Nếu chưa có folder_id và task thuộc về một buổi học (safeSid), kế thừa từ buổi học
    if (!link && safeSid) {
      try {
        const { data: sessionData } = await client
          .from('attendance_sessions')
          .select('id, title, drive_folder_id')
          .eq('id', safeSid)
          .maybeSingle();

        if (sessionData && sessionData.drive_folder_id) {
          link = sessionData.drive_folder_id;
        }
      } catch (_) {}
    }

    const isOpen = (payload && (payload.is_open !== undefined || payload.isOpen !== undefined))
      ? Boolean(payload.is_open !== undefined ? payload.is_open : payload.isOpen)
      : true;

    const row = {
      session_id: safeSid,
      title,
      description: desc,
      assignee_type: assigneeType,
      deadline,
      folder_id: extractDriveId(link) || link,
      is_open: isOpen
    };

    const { data, error } = await client.from('tasks').insert([row]).select().single();
    if (error) throw error;

    return {
      success: true,
      message: 'Tạo bài tập thành công!',
      data: normalizeTaskRow(data)
    };
  }

  // 2.6 Cập nhật thông tin bài tập
  if (action === 'updateTask') {
    const id = (payload && (payload.id ?? payload.task_id ?? payload.taskId ?? payload.TaskID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu task_id');
    const safeId = safePostgresId(id);

    const updateObj = {};
    const nextTitle = payload.title ?? payload.tieuDe ?? payload.TieuDe;
    if (nextTitle) updateObj.title = nextTitle;

    if (
      payload.description !== undefined ||
      payload.yeuCau !== undefined ||
      payload.moTa !== undefined ||
      payload.MoTa !== undefined
    ) {
      updateObj.description = payload.description ?? payload.yeuCau ?? payload.moTa ?? payload.MoTa;
    }

    const nextAssignee = payload.assignee_type ?? payload.assigneeType ?? payload.nguoiNhan ?? payload.NguoiNhan;
    if (nextAssignee) updateObj.assignee_type = nextAssignee;

    const nextDeadline = payload.deadline ?? payload.hanNop ?? payload.Deadline;
    if (nextDeadline) updateObj.deadline = normalizeDateTimeToVN(nextDeadline);

    if (payload.session_id !== undefined || payload.sessionId !== undefined || payload.SessionID !== undefined) {
      const nextSid = payload.session_id ?? payload.sessionId ?? payload.SessionID;
      updateObj.session_id = (nextSid !== null && nextSid !== '') ? safePostgresId(nextSid) : null;
    }

    if (
      payload.is_open !== undefined ||
      payload.isOpen !== undefined ||
      payload.status !== undefined ||
      payload.trangThai !== undefined ||
      payload.TrangThai !== undefined
    ) {
      const rawOpen = payload.is_open ?? payload.isOpen ?? payload.status ?? payload.trangThai ?? payload.TrangThai;
      updateObj.is_open = typeof rawOpen === 'boolean' ? rawOpen : String(rawOpen).trim().toLowerCase() === 'open';
    }

    const rawFolder = payload.folder_id !== undefined
      ? payload.folder_id
      : (payload.folderId !== undefined
        ? payload.folderId
        : (payload.FolderID !== undefined ? payload.FolderID : payload.linkNopBai));
    if (rawFolder !== undefined) {
      updateObj.folder_id = extractDriveId(rawFolder) || rawFolder;
    }

    const { data, error } = await client.from('tasks').update(updateObj).eq('id', safeId).select().single();
    if (error) throw error;

    return {
      success: true,
      message: 'Cập nhật bài tập thành công!',
      data: data ? normalizeTaskRow(data) : null
    };
  }

  // 2.7 Xóa bài tập
  if (action === 'deleteTask') {
    const id = (payload && (payload.id ?? payload.task_id ?? payload.taskId ?? payload.TaskID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu task_id');
    const safeId = safePostgresId(id);
    const { error } = await client.from('tasks').delete().eq('id', safeId);
    if (error) throw error;
    return { success: true, id: safeId, message: 'Đã xóa bài tập!' };
  }

  // 2.8 Đóng / Mở bài tập
  if (action === 'toggleTaskStatus') {
    const id = (payload && (payload.id ?? payload.task_id ?? payload.taskId ?? payload.TaskID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu task_id');
    const safeId = safePostgresId(id);

    let isOpen;
    if (payload.is_open !== undefined) {
      isOpen = Boolean(payload.is_open);
    } else if (payload.isOpen !== undefined) {
      isOpen = Boolean(payload.isOpen);
    } else if (payload.status !== undefined) {
      isOpen = typeof payload.status === 'boolean'
        ? payload.status
        : String(payload.status).trim().toLowerCase() === 'open';
    } else if (payload.trangThai !== undefined || payload.TrangThai !== undefined) {
      const rawStatus = payload.trangThai !== undefined ? payload.trangThai : payload.TrangThai;
      isOpen = typeof rawStatus === 'boolean'
        ? rawStatus
        : String(rawStatus).trim().toLowerCase() === 'open';
    } else {
      isOpen = true;
    }

    const { data, error } = await client.from('tasks').update({ is_open: isOpen }).eq('id', safeId).select().single();
    if (error) throw error;
    return {
      success: true,
      id: safeId,
      is_open: isOpen,
      message: isOpen ? 'Đã mở bài tập!' : 'Đã đóng bài tập!',
      data: data ? normalizeTaskRow(data) : null
    };
  }

  // 2.9 Nộp bài tập
  if (action === 'submitTaskAssignment') {
    const taskId = (payload && (payload.task_id ?? payload.taskId ?? payload.TaskID ?? payload.id)) ?? '';
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (taskId === '' || taskId === null || !mssv) throw new Error('Thiếu thông tin nộp bài tập');
    const safeTaskId = safePostgresId(taskId);
    const rawFolderId = (payload && (
      payload.drive_file_id ||
      payload.student_folder_id ||
      payload.studentFolderId ||
      payload.folder_id ||
      payload.folderId ||
      payload.taskFolderId ||
      payload.folderUrl ||
      payload.fileId ||
      payload.driveFileId ||
      payload.studentFolderUrl
    )) || 'MOCK_DRIVE_FOLDER_ID';
    const folderId = extractDriveId(rawFolderId) || rawFolderId;
    const safeFolderId = folderId.length > 64 ? folderId.slice(0, 64) : folderId;

    let fileName = (payload && (payload.file_name || payload.fileName || payload.tenFile || payload.TenFile)) || '';
    if (!fileName && Array.isArray(payload && payload.files) && payload.files.length > 0) {
      fileName = `[${payload.files.length} tệp: ${payload.files.map(f => f.file_name || f.fileName || f.name).join(', ')}]`;
    }
    if (!fileName) fileName = 'BaiTap_SinhVien.docx';

    const giftCode = payload && (payload.gift_code || payload.giftCode);
    const feedback = (payload && (payload.feedback || (giftCode ? `[🎁 Quà 20/10: ${giftCode}]` : ''))) || '';

    const { data: existingSub } = await client
      .from('submissions')
      .select('id, submission_count')
      .eq('task_id', safeTaskId)
      .eq('mssv', mssv)
      .maybeSingle();

    const nextCount = existingSub ? (Number(existingSub.submission_count) || 1) + 1 : 1;
    const row = {
      task_id: safeTaskId,
      mssv,
      file_name: fileName,
      drive_file_id: safeFolderId,
      submission_count: nextCount,
      submitted_at: new Date().toISOString(),
      status: 'pending',
      feedback: feedback || null
    };

    const query = existingSub && existingSub.id
      ? client.from('submissions').update(row).eq('id', existingSub.id)
      : client.from('submissions').insert([row]);

    const { data, error } = await query
      .select('*, members(full_name, email), tasks(title)')
      .single();
    if (error) throw error;

    return {
      success: true,
      turn: nextCount,
      message: 'Nộp bài tập thành công!',
      data: flattenSubmissionRow(data)
    };
  }

  // 2.10 Admin chấm / duyệt bài tập
  if (action === 'reviewSubmission') {
    const id = (payload && (payload.id ?? payload.sub_id ?? payload.subId ?? payload.submission_id ?? payload.submissionId ?? payload.SubID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu id bài nộp');
    const safeId = safePostgresId(id);
    const rawStatus = String((payload && (payload.status || payload.trangThaiDuyet || payload.TrangThaiDuyet || payload.trangThai || 'approved'))).trim().toLowerCase();
    const isApproved = rawStatus === 'approved' || rawStatus === 'dat' || rawStatus === 'duyet';
    const isRejected = rawStatus === 'rejected' || rawStatus === 'sua' || rawStatus === 'tuchoi';
    const finalStatus = isApproved ? 'approved' : (isRejected ? 'rejected' : 'pending');
    const feedback = (payload && (payload.feedback ?? payload.nhanXet ?? payload.ghiChu)) || '';

    const updateObj = {
      status: finalStatus,
      feedback
    };

    const { data, error } = await client
      .from('submissions')
      .update(updateObj)
      .eq('id', safeId)
      .select('*, members(full_name, email), tasks(title)')
      .single();
    if (error) throw error;

    return {
      success: true,
      message: isApproved ? 'Duyệt bài đạt yêu cầu thành công!' : (isRejected ? 'Đã yêu cầu sửa lại bài nộp!' : 'Đã cập nhật bài nộp!'),
      data: data ? flattenSubmissionRow(data) : null
    };
  }

  // 2.11 Thêm mới tài liệu học liệu số
  if (action === 'createDocument' || action === 'addDocument') {
    const title = (payload && (payload.title || payload.tenTaiLieu || payload.TenTaiLieu)) || '';
    if (!title) throw new Error('Tiêu đề tài liệu không được để trống');
    const cat = (payload && (payload.category || payload.loai || payload.phanLoai || payload.PhanLoai)) || 'GENERAL';
    const link = (payload && (payload.drive_folder_id || payload.folderId || payload.linkTaiLieu || payload.linkDrive || payload.LinkDrive)) || '';
    const desc = (payload && (payload.description ?? payload.moTa ?? payload.MoTa)) || '';
    const fid = extractDriveId(link) || link;

    const row = {
      title,
      category: cat,
      drive_folder_id: fid,
      description: desc
    };

    const { data, error } = await client.from('documents').insert([row]).select().single();
    if (error) throw error;

    return {
      success: true,
      message: 'Thêm tài liệu thành công!',
      data: normalizeDocRow(data)
    };
  }

  // 2.12 Cập nhật tài liệu
  if (action === 'updateDocument') {
    const id = (payload && (payload.id ?? payload.doc_id ?? payload.docId ?? payload.DocID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu id tài liệu');
    const safeId = safePostgresId(id);

    const updateObj = {};
    const nextTitle = payload.title ?? payload.tenTaiLieu ?? payload.TenTaiLieu;
    if (nextTitle) updateObj.title = nextTitle;

    const nextCategory = payload.category ?? payload.loai ?? payload.phanLoai ?? payload.PhanLoai;
    if (nextCategory) updateObj.category = nextCategory;

    const rawLink = payload.drive_folder_id !== undefined
      ? payload.drive_folder_id
      : (payload.folderId !== undefined
        ? payload.folderId
        : (payload.linkTaiLieu !== undefined
          ? payload.linkTaiLieu
          : (payload.linkDrive !== undefined ? payload.linkDrive : payload.LinkDrive)));
    if (rawLink !== undefined) {
      updateObj.drive_folder_id = extractDriveId(rawLink) || rawLink;
    }

    if (payload.description !== undefined || payload.moTa !== undefined || payload.MoTa !== undefined) {
      updateObj.description = payload.description ?? payload.moTa ?? payload.MoTa;
    }

    const { data, error } = await client.from('documents').update(updateObj).eq('id', safeId).select().single();
    if (error) throw error;

    return {
      success: true,
      message: 'Cập nhật tài liệu thành công!',
      data: data ? normalizeDocRow(data) : null
    };
  }

  // 2.13 Xóa tài liệu
  if (action === 'deleteDocument') {
    const id = (payload && (payload.id ?? payload.doc_id ?? payload.docId ?? payload.DocID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu id tài liệu');
    const safeId = safePostgresId(id);
    const { error } = await client.from('documents').delete().eq('id', safeId);
    if (error) throw error;
    return { success: true, id: safeId, message: 'Đã xóa tài liệu!' };
  }

  return null; // Không thuộc domain Tasks/Docs
}
