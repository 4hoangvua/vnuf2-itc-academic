// ====================================================================
// NHÓM 1: HỌC VỤ, BUỔI SINH HOẠT, ĐIỂM DANH & ĐƠN XIN VẮNG
// Ban Học Thuật - CLB Tin Học VNUF2
// Canonical Supabase PostgreSQL v2.2 (100% snake_case)
// ====================================================================

import {
  extractDriveId,
  buildDriveFolderUrl,
  normalizeDateTimeToVN,
  safePostgresId,
  normalizeSupabaseResponse,
  safeStorage,
  getApiUrl,
  isMockMode,
  getToken,
  getSupabaseJwt,
  ensureValidSupabaseSession
} from '../apiHelpers.js';

/**
 * Chuẩn hóa bản ghi session_attendees theo lược đồ Supabase v2.2
 * @param {any} row
 */
function normalizeAttendeeRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    session_id: row.session_id,
    mssv: String(row.mssv || '').trim().toUpperCase(),
    checkin_at: row.checkin_at || '',
    method: String(row.method || 'pin').toLowerCase(),
    note: row.note || ''
  };
}

/**
 * Chuẩn hóa bản ghi attendance_sessions theo lược đồ Supabase v2.2 (snake_case thuần)
 * @param {any} row
 */
function normalizeSessionRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    id: row.id,
    title: row.title || '',
    pin_code: row.pin_code || '',
    is_open: Boolean(row.is_open),
    session_date: row.session_date || '',
    description: row.description || '',
    drive_folder_id: row.drive_folder_id || '',
    category_tag: row.category_tag || 'GENERAL',
    location: row.location || '',
    created_at: row.created_at || '',
    session_attendees: Array.isArray(row.session_attendees)
      ? row.session_attendees.map(normalizeAttendeeRow)
      : [],
    tasks: Array.isArray(row.tasks)
      ? row.tasks.map(t => ({ ...t, is_open: Boolean(t.is_open) }))
      : []
  };
}

/**
 * Làm phẳng bản ghi absence_requests (gắn student_name, student_email từ join members)
 * @param {any} row
 */
function flattenAbsenceRow(row) {
  if (!row || typeof row !== 'object') return row;
  const memberObj = Array.isArray(row.members) ? row.members[0] : (row.members || {});
  return {
    id: row.id,
    session_id: row.session_id,
    mssv: String(row.mssv || '').trim().toUpperCase(),
    student_name: memberObj?.full_name || row.student_name || '',
    student_email: memberObj?.email || row.student_email || '',
    reason: row.reason || '',
    details: row.details || '',
    evidence_link: row.evidence_link || '',
    status: String(row.status || 'pending').toLowerCase(),
    feedback: row.feedback || '',
    reviewer_mssv: row.reviewer_mssv || '',
    submitted_at: row.submitted_at || '',
    reviewed_at: row.reviewed_at || ''
  };
}

const SESSION_SAFE_COLUMNS = 'id, title, is_open, session_date, description, drive_folder_id, category_tag, location, created_at';

/**
 * Xử lý tất cả các câu truy vấn và ghi dữ liệu Supabase thuộc phân hệ Học vụ, Điểm danh & Vắng mặt
 * @param {string} action
 * @param {any} payload
 * @param {any} client Supabase Client
 * @returns {Promise<any|null>}
 */
export async function handleAttendanceSupabase(action, payload, client) {
  // 1.1 Lấy danh sách các buổi sinh hoạt
  if (action === 'getAttendanceSessions') {
    const isAdminUser = String(safeStorage.getItem('bht_role') || '').trim().toLowerCase() === 'admin';
    const sessionsPromise = client
      .from('attendance_sessions')
      .select(`${SESSION_SAFE_COLUMNS}, session_attendees(session_id, mssv, checkin_at, method, note)`)
      .order('session_date', { ascending: false });

    const pinsPromise = (isAdminUser && typeof client.rpc === 'function')
      ? (async () => {
          try {
            return await client.rpc('get_admin_session_pins');
          } catch (_) {
            return { data: null, error: true };
          }
        })()
      : Promise.resolve({ data: null, error: null });

    const [{ data, error }, pinRpcRes] = await Promise.all([sessionsPromise, pinsPromise]);
    if (error) throw error;

    const pinMap = new Map();
    if (isAdminUser && Array.isArray(data) && data.length > 0) {
      try {
        if (pinRpcRes && !pinRpcRes.error && Array.isArray(pinRpcRes.data)) {
          pinRpcRes.data.forEach(p => pinMap.set(Number(p.id), p.pin_code || ''));
        }
        if (pinMap.size === 0) {
          const { data: legacyPins, error: legacyErr } = await client
            .from('attendance_sessions')
            .select('id, pin_code');
          if (!legacyErr && Array.isArray(legacyPins)) {
            legacyPins.forEach(p => pinMap.set(Number(p.id), p.pin_code || ''));
          }
        }
      } catch (_) {}
    }

    const merged = (data || []).map(row => normalizeSessionRow({
      ...row,
      pin_code: pinMap.has(Number(row.id)) ? pinMap.get(Number(row.id)) : (row.pin_code || '')
    }));
    return normalizeSupabaseResponse(merged);
  }

  // 1.2 Lấy danh sách điểm danh chi tiết theo buổi
  if (action === 'getSessionAttendees') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    let query = client.from('session_attendees').select('*').order('checkin_at', { ascending: false });
    if (sessionId !== '' && sessionId !== null) {
      query = query.eq('session_id', safePostgresId(sessionId));
    }
    const { data, error } = await query;
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeAttendeeRow));
  }

  // 1.3 Lấy đơn xin vắng của cá nhân thành viên
  if (action === 'getMemberAbsenceRequests') {
    const cleanMssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    let query = client
      .from('absence_requests')
      .select('*, members!absence_requests_mssv_fkey(full_name, email)')
      .neq('status', 'cancelled')
      .order('submitted_at', { ascending: false });
    if (cleanMssv) {
      query = query.eq('mssv', cleanMssv);
    }
    const { data, error } = await query;
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(flattenAbsenceRow));
  }

  // 1.4 Lấy đơn xin vắng theo từng buổi học
  if (action === 'getAbsenceRequestsBySession') {
    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    let query = client
      .from('absence_requests')
      .select('*, members!absence_requests_mssv_fkey(full_name, email)')
      .neq('status', 'cancelled')
      .order('submitted_at', { ascending: false });
    if (sid !== '' && sid !== null) {
      query = query.eq('session_id', safePostgresId(sid));
    }
    const { data, error } = await query;
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(flattenAbsenceRow));
  }

  // 1.5 Lấy toàn bộ đơn xin vắng (Dành cho Admin)
  if (action === 'getAllAbsenceRequests') {
    const { data, error } = await client
      .from('absence_requests')
      .select('*, members!absence_requests_mssv_fkey(full_name, email)')
      .order('submitted_at', { ascending: false });
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(flattenAbsenceRow));
  }

  // 1.6 Tạo mới buổi sinh hoạt (Tự động cấp Session Code YYYYMMDD_B0{id} và cây thư mục Slide/BaiTap trên Google Drive)
  if (action === 'createAttendanceSession') {
    const rawInputTitle = (payload && (payload.title || payload.tenBuoiHop || payload.TenBuoiHop)) || '';
    if (!rawInputTitle) throw new Error('Tiêu đề buổi học không được để trống');
    // Làm sạch tiêu đề gốc nếu đã có tiền tố mã [....]
    const cleanTitle = rawInputTitle.replace(/^\[.*?\]\s*/, '').trim() || rawInputTitle.trim();
    const pin = (payload && (payload.pin_code || payload.maPin || payload.MaPin)) || String(Math.floor(100000 + Math.random() * 900000));
    const rawDate = normalizeDateTimeToVN((payload && (payload.session_date || payload.ngayDienRa || payload.NgayDienRa)) || new Date().toISOString());
    const tag = (payload && (payload.category_tag || payload.tagChuyenDe || payload.TagChuyenDe)) || 'GENERAL';
    const room = (payload && (payload.location || payload.phongHoc || payload.room || payload.PhongHoc)) || 'Phòng Lab 02 - Tầng 3 Nhà A3';
    const desc = (payload && (payload.description ?? payload.noiDungChuyenDe ?? payload.NoiDungChuyenDe)) || '';
    const link = (payload && (payload.drive_folder_id || payload.linkTaiLieu || payload.LinkTaiLieu)) || '';

    // B1: Ghi nhận bản ghi khởi tạo vào Supabase SSOT để nhận ID số tự tăng PostgreSQL chính xác
    const rowToInsert = {
      title: cleanTitle,
      pin_code: pin,
      is_open: true,
      session_date: rawDate,
      description: desc,
      drive_folder_id: extractDriveId(link) || link,
      category_tag: tag,
      location: room
    };

    const { data, error } = await client
      .from('attendance_sessions')
      .insert([rowToInsert])
      .select(`${SESSION_SAFE_COLUMNS}, session_attendees(*), tasks(*)`)
      .single();

    if (error) throw error;

    // B2: Tính toán Session Code chuẩn theo định dạng: YYYYMMDD_B0[id của session]
    let dateStr = '';
    try {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        dateStr = `${y}${m}${day}`;
      }
    } catch (_) {}
    if (!dateStr) {
      const now = new Date();
      dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    }

    const sessionCode = `${dateStr}_B${String(data.id).padStart(2, '0')}`;

    let slideFolderId = extractDriveId(link);
    let slideFolderUrl = buildDriveFolderUrl(link);
    let taskFolderId = '';
    let taskFolderUrl = '';
    let driveWarning = '';

    // B3: Gọi Google Apps Script tạo cây thư mục Google Drive ngay khi tạo buổi học
    // Cấu trúc thư mục: Root Folder -> [YYYYMMDD_B0{id}]_[Ten_Buoi_Hoc] -> Slide + BaiTap
    const apiUrl = getApiUrl();
    if (!link && !isMockMode() && apiUrl) {
      try {
        try { await ensureValidSupabaseSession(); } catch (_) {}
        const token = getSupabaseJwt() || getToken();
        if (!token) {
          driveWarning = 'Chưa có phiên JWT hợp lệ để tạo thư mục Google Drive.';
        } else {
          const gasReq = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
              action: 'createAttendanceSessionDriveFolders',
              token: token,
              payload: {
                sessionId: data.id,
                sessionCode: sessionCode,
                title: cleanTitle,
                tenBuoiHop: cleanTitle
              }
            })
          });

          if (gasReq.ok) {
            const gasRes = await gasReq.json();
            if (gasRes && gasRes.success) {
              slideFolderUrl = gasRes.slideFolderUrl || gasRes.linkTaiLieu || slideFolderUrl;
              slideFolderId = gasRes.slideFolderId || extractDriveId(slideFolderUrl);
              taskFolderId = gasRes.taskFolderId || '';
              taskFolderUrl = gasRes.taskFolderUrl || '';
            } else {
              console.warn('[GAS createAttendanceSessionDriveFolders] Phản hồi không thành công:', gasRes);
              driveWarning = (gasRes && (gasRes.message || gasRes.errorCode)) || 'GAS từ chối tạo thư mục Drive.';
            }
          } else {
            driveWarning = `GAS HTTP ${gasReq.status}`;
          }
        }
      } catch (gasErr) {
        console.warn('[GAS createAttendanceSessionDriveFolders] Không thể kết nối tới Google Drive:', gasErr);
        driveWarning = (gasErr && gasErr.message) || 'Không thể kết nối Google Apps Script.';
      }
    }

    if (!slideFolderUrl && slideFolderId) {
      slideFolderUrl = buildDriveFolderUrl(slideFolderId);
    }

    // B4: Giữ nguyên tiêu đề sạch (cleanTitle), chỉ cập nhật drive_folder_id (VARCHAR(64)) nếu có
    const resolvedDriveId = slideFolderId || extractDriveId(slideFolderUrl || link) || '';
    let updatedData = null;
    let updateError = null;
    if (resolvedDriveId && resolvedDriveId !== (data.drive_folder_id || '')) {
      const resUpdate = await client
        .from('attendance_sessions')
        .update({ drive_folder_id: resolvedDriveId })
        .eq('id', data.id)
        .select(`${SESSION_SAFE_COLUMNS}, session_attendees(*), tasks(*)`)
        .single();
      updatedData = resUpdate.data;
      updateError = resUpdate.error;
    }

    const record = normalizeSessionRow({
      ...((!updateError && updatedData) ? updatedData : { ...data, drive_folder_id: resolvedDriveId }),
      pin_code: pin
    });

    return {
      success: true,
      id: data.id,
      session_id: data.id,
      session_code: sessionCode,
      slide_folder_url: slideFolderUrl,
      slide_folder_id: slideFolderId,
      task_folder_id: taskFolderId,
      task_folder_url: taskFolderUrl,
      drive_warning: driveWarning,
      data: {
        ...record,
        session_code: sessionCode,
        slide_folder_url: slideFolderUrl
      },
      message: `Đã tạo buổi sinh hoạt thành công: ${cleanTitle}!`
    };
  }

  // 1.7 Cập nhật thông tin buổi sinh hoạt
  if (action === 'updateAttendanceSession') {
    const sid = (payload && (payload.id ?? payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    if (sid === '' || sid === null) throw new Error('Thiếu session_id');
    const safeSid = safePostgresId(sid);

    const updateObj = {};
    const nextTitle = payload.title ?? payload.tenBuoiHop ?? payload.TenBuoiHop;
    if (nextTitle) updateObj.title = nextTitle;

    const nextPin = payload.pin_code ?? payload.maPin ?? payload.MaPin;
    if (nextPin) updateObj.pin_code = String(nextPin).trim();

    const nextDate = payload.session_date ?? payload.ngayDienRa ?? payload.NgayDienRa;
    if (nextDate) updateObj.session_date = normalizeDateTimeToVN(nextDate);

    const nextTag = payload.category_tag ?? payload.tagChuyenDe ?? payload.TagChuyenDe;
    if (nextTag) updateObj.category_tag = nextTag;

    const nextLocation = payload.location ?? payload.phongHoc ?? payload.room ?? payload.PhongHoc;
    if (nextLocation) updateObj.location = nextLocation;

    if (payload.description !== undefined || payload.noiDungChuyenDe !== undefined || payload.NoiDungChuyenDe !== undefined) {
      updateObj.description = payload.description ?? payload.noiDungChuyenDe ?? payload.NoiDungChuyenDe;
    }

    const rawDriveLink = payload.drive_folder_id !== undefined
      ? payload.drive_folder_id
      : (payload.linkTaiLieu !== undefined ? payload.linkTaiLieu : payload.LinkTaiLieu);
    if (rawDriveLink !== undefined) {
      updateObj.drive_folder_id = extractDriveId(rawDriveLink) || rawDriveLink;
    }

    if (
      payload.is_open !== undefined ||
      payload.isOpen !== undefined ||
      payload.MoDiemDanh !== undefined ||
      payload.trangThai !== undefined ||
      payload.TrangThai !== undefined ||
      payload.status !== undefined
    ) {
      const rawOpen =
        payload.is_open ??
        payload.isOpen ??
        payload.MoDiemDanh ??
        payload.trangThai ??
        payload.TrangThai ??
        payload.status;
      updateObj.is_open = typeof rawOpen === 'boolean' ? rawOpen : String(rawOpen).toLowerCase() === 'open';
    }

    const { data, error } = await client
      .from('attendance_sessions')
      .update(updateObj)
      .eq('id', safeSid)
      .select(`${SESSION_SAFE_COLUMNS}, session_attendees(*), tasks(*)`)
      .single();

    if (error) throw error;
    const normalized = data ? normalizeSessionRow({ ...data, ...(nextPin ? { pin_code: String(nextPin).trim() } : {}) }) : null;
    return {
      success: true,
      data: normalized,
      message: 'Cập nhật buổi sinh hoạt thành công!'
    };
  }

  // 1.8 Xóa buổi sinh hoạt
  if (action === 'deleteAttendanceSession') {
    const sid = (payload && (payload.id ?? payload.session_id ?? payload.sessionId ?? payload.SessionID ?? payload.targetId)) ?? '';
    if (sid === '' || sid === null) throw new Error('Thiếu session_id');
    const safeSid = safePostgresId(sid);

    if (typeof safeSid !== 'number' || isNaN(safeSid) || safeSid <= 0 || safeSid > 2147483647) {
      throw new Error('ID buổi sinh hoạt không hợp lệ (yêu cầu số nguyên INT)');
    }

    const { error } = await client.from('attendance_sessions').delete().eq('id', safeSid);
    if (error) throw error;
    return { success: true, id: safeSid, message: 'Đã xóa buổi sinh hoạt!' };
  }

  // 1.9 Bật / Tắt trạng thái mở điểm danh của buổi học
  if (action === 'toggleAttendanceSession') {
    const sid = (payload && (payload.id ?? payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    if (sid === '' || sid === null) throw new Error('Thiếu session_id');
    const safeSid = safePostgresId(sid);

    let isOpen;
    if (payload.is_open !== undefined) {
      isOpen = Boolean(payload.is_open);
    } else if (payload.isOpen !== undefined) {
      isOpen = Boolean(payload.isOpen);
    } else if (payload.MoDiemDanh !== undefined) {
      isOpen = Boolean(payload.MoDiemDanh);
    } else if (payload.targetStatus !== undefined) {
      isOpen = String(payload.targetStatus).trim().toLowerCase() === 'open';
    } else if (payload.status !== undefined) {
      isOpen = String(payload.status).trim().toLowerCase() === 'open';
    } else {
      isOpen = true;
    }

    const { data, error } = await client
      .from('attendance_sessions')
      .update({ is_open: isOpen })
      .eq('id', safeSid)
      .select(`${SESSION_SAFE_COLUMNS}, session_attendees(*), tasks(*)`)
      .single();
    if (error) throw error;
    return {
      success: true,
      id: safeSid,
      is_open: isOpen,
      data: data ? normalizeSessionRow(data) : { id: safeSid, is_open: isOpen },
      message: isOpen ? 'Đã mở điểm danh' : 'Đã đóng điểm danh'
    };
  }

  // 1.10 Cập nhật tiêu đề & nội dung slide của buổi học
  if (action === 'updateAttendanceTopic') {
    const sid = (payload && (payload.id ?? payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    if (sid === '' || sid === null) throw new Error('Thiếu session_id');
    const safeSid = safePostgresId(sid);

    const updateObj = {};
    const nextTitle = payload.title ?? payload.tenBuoiHop ?? payload.TenBuoiHop;
    if (nextTitle) updateObj.title = nextTitle;

    const nextTag = payload.category_tag ?? payload.tagChuyenDe ?? payload.TagChuyenDe;
    if (nextTag) updateObj.category_tag = nextTag;

    if (payload.description !== undefined || payload.noiDungChuyenDe !== undefined || payload.NoiDungChuyenDe !== undefined) {
      updateObj.description = payload.description ?? payload.noiDungChuyenDe ?? payload.NoiDungChuyenDe;
    }

    const nextLocation = payload.location ?? payload.phongHoc ?? payload.PhongHoc;
    if (nextLocation) updateObj.location = nextLocation;

    const nextPin = payload.pin_code ?? payload.maPin ?? payload.MaPin;
    if (nextPin) updateObj.pin_code = String(nextPin).trim();

    const nextDate = payload.session_date ?? payload.ngayDienRa ?? payload.NgayDienRa;
    if (nextDate) updateObj.session_date = normalizeDateTimeToVN(nextDate);

    const rawDriveLink = payload.drive_folder_id !== undefined
      ? payload.drive_folder_id
      : (payload.linkTaiLieu !== undefined ? payload.linkTaiLieu : payload.LinkTaiLieu);
    if (rawDriveLink !== undefined) {
      updateObj.drive_folder_id = extractDriveId(rawDriveLink) || rawDriveLink;
    }

    const { data, error } = await client
      .from('attendance_sessions')
      .update(updateObj)
      .eq('id', safeSid)
      .select(`${SESSION_SAFE_COLUMNS}, session_attendees(*), tasks(*)`)
      .single();
    if (error) throw error;
    const normalized = data ? normalizeSessionRow({ ...data, ...(nextPin ? { pin_code: String(nextPin).trim() } : {}) }) : null;
    return {
      success: true,
      data: normalized,
      message: 'Cập nhật chủ đề thành công!'
    };
  }

  // 1.11 Sinh viên điểm danh bằng mã PIN (xác thực trực tiếp qua RPC SECURITY DEFINER, không cần đọc cột pin_code)
  if (action === 'checkInAttendance') {
    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID ?? payload.id)) ?? '';
    const inputPin = String((payload && (payload.pin_code || payload.pin || payload.pinCode || payload.maPin || payload.MaPin)) || '').trim();
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (!inputPin || !mssv) throw new Error('Thiếu mã PIN hoặc mã sinh viên điểm danh');

    const safeSid = (sid !== '' && sid !== null) ? safePostgresId(sid) : null;

    // Điểm danh qua RPC record_session_checkin (SECURITY DEFINER, an toàn với RLS)
    const { data: rpcRes, error: rpcErr } = await client.rpc('record_session_checkin', {
      p_session_id: safeSid,
      p_mssv: mssv,
      p_pin: inputPin,
      p_method: 'pin',
      p_note: null
    });
    if (rpcErr) throw rpcErr;

    const resolvedSessionId = (rpcRes && rpcRes.session_id) || safeSid;
    const sessionTitle = (rpcRes && rpcRes.title) || '';

    if (rpcRes && rpcRes.success === false) {
      if (rpcRes.error === 'ALREADY_CHECKED_IN') {
        const nowIso = new Date().toISOString();
        return {
          success: true,
          already_checked_in: true,
          message: 'Bạn đã điểm danh buổi học này rồi!',
          data: {
            session_id: resolvedSessionId,
            mssv,
            checkin_at: nowIso,
            method: 'pin',
            attendee: normalizeAttendeeRow({ session_id: resolvedSessionId, mssv, checkin_at: nowIso, method: 'pin' })
          }
        };
      }
      return {
        success: false,
        errorCode: rpcRes.error || 'CHECKIN_FAILED',
        message: rpcRes.message || 'Điểm danh thất bại!'
      };
    }

    const attendeeRecord = {
      session_id: resolvedSessionId,
      mssv: mssv,
      checkin_at: new Date().toISOString(),
      method: 'pin'
    };

    // Cộng thưởng +10 Xu qua RPC nguyên tử (SECURITY DEFINER, an toàn với RLS)
    try {
      await client.rpc('adjust_member_coins', {
        p_mssv: mssv,
        p_amount: 10,
        p_type: 'ATTENDANCE_CHECKIN',
        p_ref_id: String(resolvedSessionId),
        p_note: sessionTitle ? `Điểm danh thành công buổi: ${sessionTitle}` : `Điểm danh thành công buổi #${resolvedSessionId}`
      });
    } catch (coinErr) {
      console.warn('[Supabase Coin Reward Error]:', coinErr);
    }

    const normalizedAttendee = normalizeAttendeeRow(attendeeRecord);
    return {
      success: true,
      message: 'Điểm danh thành công! (+10 Xu)',
      data: {
        session_id: resolvedSessionId,
        mssv,
        checkin_at: attendeeRecord.checkin_at,
        method: 'pin',
        attendee: normalizedAttendee
      }
    };
  }

  // 1.12 Admin điểm danh bổ sung thủ công bằng MSSV
  if (action === 'adminManualCheckIn') {
    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    if (sid === '' || sid === null || !mssv) throw new Error('Thiếu thông tin điểm danh thủ công');
    const safeSid = safePostgresId(sid);
    const note = (payload && (payload.note || payload.ghiChu)) || 'Admin điểm danh thủ công';

    const attendeeRecord = {
      session_id: safeSid,
      mssv: mssv,
      checkin_at: new Date().toISOString(),
      method: 'admin_manual',
      note: note
    };

    const { error: insErr } = await client
      .from('session_attendees')
      .upsert([attendeeRecord], { onConflict: 'session_id,mssv' });
    if (insErr) throw insErr;

    // Tự động hủy đơn xin vắng nếu sinh viên đã có mặt thực tế
    try {
      await client
        .from('absence_requests')
        .update({ status: 'cancelled', feedback: 'Tự động hủy đơn do sinh viên đã có mặt thực tế' })
        .eq('session_id', safeSid)
        .eq('mssv', mssv)
        .eq('status', 'pending');
    } catch (_) {}

    const normalizedAttendee = normalizeAttendeeRow(attendeeRecord);
    return {
      success: true,
      message: `Đã điểm danh thủ công cho sinh viên ${mssv}`,
      data: {
        session_id: safeSid,
        mssv,
        checkin_at: attendeeRecord.checkin_at,
        method: 'admin_manual',
        note,
        attendee: normalizedAttendee
      }
    };
  }

  // 1.13 Nộp đơn xin vắng mặt
  if (action === 'submitAbsenceRequest') {
    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const reason = (payload && (payload.reason || payload.lyDo || payload.LyDo)) || 'Lý do cá nhân';
    const details = (payload && (payload.details ?? payload.chiTiet ?? payload.ChiTiet ?? payload.note)) || '';
    const evidence = (payload && (payload.evidence_link ?? payload.minhChung ?? payload.MinhChung ?? payload.proofUrl)) || '';
    if (sid === '' || sid === null || !mssv) throw new Error('Thiếu thông tin nộp đơn xin vắng');
    const safeSid = safePostgresId(sid);

    const row = {
      session_id: safeSid,
      mssv,
      reason,
      details,
      evidence_link: evidence,
      status: 'pending',
      submitted_at: new Date().toISOString()
    };

    const { data, error } = await client
      .from('absence_requests')
      .insert([row])
      .select('*, members!absence_requests_mssv_fkey(full_name, email)')
      .single();
    if (error) throw error;

    return {
      success: true,
      message: 'Gửi đơn xin vắng thành công!',
      data: flattenAbsenceRow(data)
    };
  }

  // 1.14 Hủy đơn xin vắng mặt (thành viên tự hủy)
  if (action === 'cancelAbsenceRequest') {
    const id = (payload && (payload.id ?? payload.absence_id ?? payload.requestId ?? payload.AbsenceID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu id đơn xin vắng');
    const safeId = safePostgresId(id);
    const { error } = await client
      .from('absence_requests')
      .update({ status: 'cancelled' })
      .eq('id', safeId);
    if (error) throw error;
    return { success: true, id: safeId, message: 'Đã hủy đơn xin vắng!' };
  }

  // 1.15 Admin phê duyệt hoặc từ chối đơn xin vắng
  if (action === 'reviewAbsenceRequest') {
    const id = (payload && (payload.id ?? payload.absence_id ?? payload.absenceId ?? payload.requestId ?? payload.AbsenceID)) ?? '';
    if (id === '' || id === null) throw new Error('Thiếu id đơn xin vắng');
    const safeId = safePostgresId(id);
    const rawStatus = (payload && (payload.status || payload.trangThai || payload.trangThaiDuyet || payload.TrangThaiDuyet)) || 'approved';
    const status = String(rawStatus).toLowerCase();
    const isApproved = status === 'duyet' || status === 'approved';
    const feedback = (payload && (payload.feedback ?? payload.note ?? payload.ghiChu)) || '';
    const adminMssv = String((payload && (payload.reviewer_mssv || payload.reviewerMssv || payload.adminMssv)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();

    // Xác thực an toàn MSSV người duyệt trước khi gán khóa ngoại FK members(mssv)
    let validReviewerMssv = null;
    if (adminMssv) {
      const { data: memberCheck } = await client
        .from('members')
        .select('mssv')
        .eq('mssv', adminMssv)
        .maybeSingle();
      if (memberCheck && memberCheck.mssv) {
        validReviewerMssv = memberCheck.mssv;
      }
    }

    const updateObj = {
      status: isApproved ? 'approved' : 'rejected',
      feedback,
      reviewed_at: new Date().toISOString()
    };
    if (validReviewerMssv) {
      updateObj.reviewer_mssv = validReviewerMssv;
    }

    const { data, error } = await client
      .from('absence_requests')
      .update(updateObj)
      .eq('id', safeId)
      .select('*, members!absence_requests_mssv_fkey(full_name, email)')
      .single();
    if (error) throw error;

    return {
      success: true,
      message: updateObj.status === 'approved' ? 'Đã duyệt đơn xin vắng!' : 'Đã từ chối đơn xin vắng!',
      data: data ? flattenAbsenceRow(data) : null
    };
  }

  // 1.16 RPC Điểm danh trực tiếp
  if (action === 'record_session_checkin' || action === 'recordSessionCheckin') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID ?? payload.p_session_id)) ?? '';
    const mssv = (payload && (payload.mssv || payload.MSSV || payload.p_mssv)) || safeStorage.getItem('bht_mssv');
    const pinCode = (payload && (payload.pin_code || payload.pinCode || payload.pin || payload.p_pin)) || '';
    const method = String((payload && (payload.method || payload.p_method)) || 'pin').toLowerCase();
    const note = (payload && (payload.note || payload.p_note)) || null;
    const { data, error } = await client.rpc('record_session_checkin', {
      p_session_id: safePostgresId(sessionId),
      p_mssv: String(mssv).trim().toUpperCase(),
      p_pin: pinCode ? String(pinCode) : null,
      p_method: method,
      p_note: note ? String(note) : null
    });
    if (error) throw error;
    return normalizeSupabaseResponse(data);
  }

  return null; // Không thuộc domain Attendance
}
