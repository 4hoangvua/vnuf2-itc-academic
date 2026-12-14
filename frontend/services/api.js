// ====================================================================
// LỚP DỊCH VỤ GIAO TIẾP API TẬP TRUNG (FRONTEND API SERVICE FACADE)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Kiến trúc Domain Service kết hợp Facade Pattern:
// 1. Facade callApi: Cung cấp 1 điểm truy cập duy nhất cho toàn bộ Frontend UI.
// 2. Chống CORS triệt để trên Google Apps Script (Content-Type: text/plain).
// 3. Cơ chế Auto-Retry với Exponential Backoff + Jitter khi gặp LOCK_TIMEOUT.
// 4. Request Deduplication chống spam click & gọi trùng lặp (in-flight request pooling).
// 5. Cache Stale-While-Revalidate (0.1s tải trang) + Cache Invalidation tức thì.
// 6. Tách nhỏ 4 phân hệ nghiệp vụ độc lập:
//    - attendanceApi: Buổi sinh hoạt, Điểm danh, Đơn xin vắng
//    - tasksDocsApi: Bài tập, Bài nộp, Tài liệu số
//    - quizzesApi: Bộ đề, Nộp bài, Bảng xếp hạng, Đấu trường
//    - membersGamificationApi: Thành viên, Gamification, Quà tặng, Chiến dịch
// ====================================================================

let _mockModulePromise = null;
async function runMockAction(action, payload) {
  if (!_mockModulePromise) {
    _mockModulePromise = import('./mockData.js');
  }
  const mod = await _mockModulePromise;
  return mod.handleMockAction(action, payload);
}

// Re-export Cấu hình
// Cacheable Actions include: 'getAbsenceRequestsBySession', 'getMemberAbsenceRequests', 'getAllAbsenceRequests'
export {
  API_CONFIG,
  SUPABASE_CONFIG,
  MUTATION_INVALIDATION_MAP
} from './api/apiConfig.js';
import { API_CONFIG, SUPABASE_CONFIG, MUTATION_INVALIDATION_MAP } from './api/apiConfig.js';

// Re-export Tiện ích & Kết nối
export {
  APP_VERSION,
  CACHE_SCHEMA_VERSION,
  migrateAppVersionIfNeeded,
  memoryStore,
  safeStorage,
  extractDriveId,
  buildDriveFolderUrl,
  getSessionAttendeeMssvs,
  getMemberCoins,
  normalizeDateTimeToVN,
  safePostgresId,
  getSupabaseClient,
  normalizeSupabaseResponse,
  getToken,
  setToken,
  clearToken,
  getSupabaseJwt,
  getSupabaseRefreshToken,
  setSupabaseJwt,
  clearSupabaseJwt,
  ensureValidSupabaseSession,
  getApiUrl,
  setApiUrl,
  isMockMode,
  toggleMockMode,
  isDevMode,
  toggleDevMode,
  isAllowedDevHost
} from './api/apiHelpers.js';
import {
  safeStorage,
  extractDriveId,
  safePostgresId,
  getSupabaseClient,
  getToken,
  getSupabaseJwt,
  ensureValidSupabaseSession,
  clearToken,
  setToken,
  clearSupabaseJwt,
  getApiUrl,
  isMockMode,
  isDevMode
} from './api/apiHelpers.js';

// Re-export Cache & Realtime Sync
export {
  inFlightRequests,
  activeRevalidations,
  invalidateCache,
  clearAllApiCache,
  broadcastDataSync,
  handleMutationInvalidation,
  getLocalCache,
  setLocalCache
} from './api/apiCache.js';
import {
  inFlightRequests,
  activeRevalidations,
  handleMutationInvalidation,
  getLocalCache,
  setLocalCache
} from './api/apiCache.js';

// Import 5 Domain Handlers
import { handleAttendanceSupabase } from './api/domains/attendanceApi.js';
import { handleTasksDocsSupabase } from './api/domains/tasksDocsApi.js';
import { handleQuizzesSupabase } from './api/domains/quizzesApi.js';
import { handleMembersGamificationSupabase } from './api/domains/membersGamificationApi.js';
import { handleCodeLabSupabase } from './api/domains/codeLabApi.js';
import { handleComicsSupabase } from './api/domains/comicsApi.js';

/**
 * Thực hiện truy vấn / ghi dữ liệu trực tiếp trên Supabase PostgreSQL (Single Source of Truth)
 * Phân luồng về 4 Domain Services con để xử lý. KHÔNG fallback ngầm sang GAS khi xảy ra lỗi.
 *
 * @param {string} action
 * @param {any} payload
 * @returns {Promise<any|null>}
 */
export async function tryQuerySupabase(action, payload) {
  const client = await getSupabaseClient();
  if (!client) {
    return {
      success: false,
      errorCode: 'SUPABASE_CLIENT_UNAVAILABLE',
      message: 'Không thể khởi tạo kết nối tới Supabase. Vui lòng kiểm tra kết nối mạng!'
    };
  }

  try {
    // 1. Phân hệ Học vụ & Điểm danh
    const attRes = await handleAttendanceSupabase(action, payload, client);
    if (attRes !== null) return attRes;

    // 2. Phân hệ Bài tập & Tài liệu
    const tdRes = await handleTasksDocsSupabase(action, payload, client);
    if (tdRes !== null) return tdRes;

    // 3. Phân hệ Trắc nghiệm & Đấu trường
    const qzRes = await handleQuizzesSupabase(action, payload, client);
    if (qzRes !== null) return qzRes;

    // 4. Phân hệ Thành viên, Gamification & Chiến dịch
    const mgRes = await handleMembersGamificationSupabase(action, payload, client);
    if (mgRes !== null) return mgRes;

    // 5. Phân hệ Phòng Lab Trực Quan & Code Lab
    const labRes = await handleCodeLabSupabase(action, payload, client);
    if (labRes !== null) return labRes;

    // 6. Phân hệ Truyện Tranh Học Thuật
    const comicRes = await handleComicsSupabase(action, payload, client);
    if (comicRes !== null) return comicRes;

    return null;
  } catch (err) {
    if (err && err.code === 'PGRST301') {
      console.warn(`[Supabase JWT Invalid/Expired] Xóa JWT cũ và thử lại action "${action}":`, err.message);
      clearSupabaseJwt();
    }
    console.error(`[Supabase Error] Action "${action}" thất bại:`, err);
    return {
      success: false,
      errorCode: err.code || 'SUPABASE_ERROR',
      message: `Lỗi Supabase (${action}): ${err.message || err.toString()}`
    };
  }
}

/**
 * HÀM GỌI API CHÍNH DÙNG CHUNG TOÀN HỆ THỐNG (FACADE)
 * - 100% CRUD (READ_ACTIONS & WRITE_ACTIONS) đi thẳng Supabase SSOT, KHÔNG fallback ngầm sang GAS.
 * - GAS chỉ phục vụ 4 nhóm tiện ích đặc thù Google: OTP Gmail, Google Drive, Gửi mail chiến dịch, Cold Backup.
 *
 * @param {string} action Tên hành động nghiệp vụ
 * @param {any} payload Dữ liệu gửi kèm
 * @param {Object} options Tùy chọn mở rộng { skipCache: boolean, skipDedupe: boolean, method: 'POST'|'GET' }
 * @returns {Promise<any>}
 */
export async function callApi(action, payload = {}, options = {}) {
  // 0. CHẾ ĐỘ MOCK OFFLINE (khi bật ?mock=true hoặc test)
  if (isMockMode()) {
    const mockRes = await runMockAction(action, payload);
    if (mockRes && mockRes.success) {
      handleMutationInvalidation(action);
    }
    return mockRes;
  }

  // 1. DIRECT READ TỪ SUPABASE (Single Source of Truth - KHÔNG fallback sang GAS)
  if (SUPABASE_CONFIG.READ_ACTIONS.includes(action) && !options.skipSupabase) {
    const isCacheable = API_CONFIG.CACHEABLE_ACTIONS.includes(action) && !options.skipCache;
    const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const cacheKey = `bht_cache_${action}_${payloadStr}`;

    // Stale-While-Revalidate (0ms): trả ngay cache hợp lệ nếu có, luôn làm mới ở nền và tự cập nhật UI nếu dữ liệu đổi
    if (isCacheable) {
      const cached = getLocalCache(cacheKey, false);
      if (cached && cached.data) {
        if ((Date.now() - cached.timestamp >= (API_CONFIG.STALE_TIME_MS || 0)) && !activeRevalidations.has(cacheKey)) {
          activeRevalidations.add(cacheKey);
          tryQuerySupabase(action, payload)
            .then((fresh) => {
              if (fresh && fresh.success) {
                setLocalCache(cacheKey, fresh);
                applyBackgroundSwrRefresh(action, fresh.data, cached.data.data);
              }
            })
            .catch(() => {})
            .finally(() => activeRevalidations.delete(cacheKey));
        }
        return cached.data;
      }
    }

    const dedupeKey = `supa::${action}::${payloadStr}`;
    if (!options.skipDedupe && inFlightRequests.has(dedupeKey)) {
      return await inFlightRequests.get(dedupeKey);
    }

    const fetchPromise = (async () => {
      const supaRes = await tryQuerySupabase(action, payload);
      if (supaRes && supaRes.success) {
        if (isCacheable) {
          setLocalCache(cacheKey, supaRes);
        }
        return supaRes;
      }

      // Nếu mất mạng mà có cache ngoại tuyến thì phục hồi cache, ngược lại trả lỗi Supabase thật
      if (isCacheable && supaRes && supaRes.errorCode === 'SUPABASE_CLIENT_UNAVAILABLE') {
        const fallbackCache = getLocalCache(cacheKey, true);
        if (fallbackCache) {
          console.warn(`[Supabase Offline Cache] Phục hồi cache cho "${action}"`);
          return fallbackCache.data;
        }
      }
      return supaRes || {
        success: false,
        errorCode: 'SUPABASE_READ_ERROR',
        message: `Không tìm thấy handler Supabase cho action đọc "${action}"`
      };
    })();

    if (!options.skipDedupe) {
      inFlightRequests.set(dedupeKey, fetchPromise);
    }
    try {
      return await fetchPromise;
    } finally {
      if (!options.skipDedupe) {
        inFlightRequests.delete(dedupeKey);
      }
    }
  }

  // 1a-1. NỘP BÀI BẤT ĐỒNG BỘ (SUPABASE TỨC THÌ -> GAS UPLOAD DRIVE CHẠY NỀN):
  // B1: Ghi ngay bản ghi bài nộp vào Supabase SSOT với drive_file_id = 'UPLOADING' (KHÔNG gửi file/base64 lên Supabase)
  // B2: Xếp hàng đợi chạy nền gọi GAS tải tệp lên Google Drive (có jitter + retry chống nghẽn nhiều người cùng lúc),
  //     xong thì UPDATE lại drive_file_id thật vào Supabase.
  if (action === 'submitTaskAssignment' && (payload && (payload.base64Data || Array.isArray(payload.files)))) {
    const apiUrl = getApiUrl();
    const filesMeta = Array.isArray(payload.files)
      ? payload.files.map(f => ({ file_name: f.file_name || f.fileName || f.name || 'BaiTap' }))
      : [];
    const computedFileName = payload.file_name || payload.fileName ||
      (filesMeta.length > 0 ? `[${filesMeta.length} tệp: ${filesMeta.map(f => f.file_name).join(', ')}]` : 'BaiTap_SinhVien.docx');

    const cleanSupabasePayload = {
      task_id: payload.task_id ?? payload.taskId ?? payload.id,
      mssv: payload.mssv,
      file_name: computedFileName,
      drive_file_id: apiUrl ? 'UPLOADING' : 'MOCK_DRIVE_FOLDER_ID',
      gift_code: payload.gift_code || payload.giftCode,
      feedback: payload.feedback
    };

    const supaRes = await tryQuerySupabase(action, cleanSupabasePayload);
    if (!supaRes || !supaRes.success) {
      return supaRes || {
        success: false,
        errorCode: 'SUPABASE_WRITE_ERROR',
        message: 'Không thể ghi nhận bài nộp vào hệ thống!'
      };
    }

    if (MUTATION_INVALIDATION_MAP[action]) {
      handleMutationInvalidation(action);
    }

    const createdSubId = supaRes.data && supaRes.data.id;
    if (apiUrl && createdSubId) {
      const resolvedTurn = supaRes.turn || (supaRes.data && supaRes.data.submission_count) || payload.turn || 1;
      enqueueBackgroundDriveUpload({
        apiUrl,
        action,
        payload: { ...payload, turn: resolvedTurn },
        options,
        submissionId: createdSubId
      });
    }

    return {
      ...supaRes,
      backgroundUpload: Boolean(apiUrl),
      message: apiUrl ? 'Đã tiếp nhận bài nộp! Hệ thống đang tải tệp lên Drive...' : (supaRes.message || 'Nộp bài tập thành công!')
    };
  }

  // 1b. DIRECT WRITE TỚI SUPABASE (Single Source of Truth cho 100% CRUD Mutations - KHÔNG fallback sang GAS)
  const isWriteAction = SUPABASE_CONFIG.WRITE_ACTIONS && SUPABASE_CONFIG.WRITE_ACTIONS.includes(action);
  if (isWriteAction && !options.skipSupabase) {
    const supaRes = await tryQuerySupabase(action, payload);
    if (supaRes && supaRes.success) {
      if (MUTATION_INVALIDATION_MAP[action]) {
        handleMutationInvalidation(action);
      }
      return supaRes;
    }
    return supaRes || {
      success: false,
      errorCode: 'SUPABASE_WRITE_ERROR',
      message: `Không tìm thấy handler Supabase cho action ghi "${action}"`
    };
  }

  // 1c. CÁC ACTION TIỆN ÍCH GOOGLE (OTP Gmail, Drive, Gửi mail chiến dịch, Cold Backup)
  // đi thẳng qua GAS Utility Gateway ở bước bên dưới (không chặn/giả lập OTP ở Frontend).

  // 1d. CHẾ ĐỘ DEV MODE (TRỰC TIẾP SUPABASE - BỎ QUA GAS AUTH)
  if (isDevMode() && !isMockMode()) {
    if (action === 'logoutUser') {
      return { success: true, devMode: true, message: 'Đã đăng xuất (Dev Mode)' };
    }
    if (action === 'requestLoginOtp') {
      return {
        success: true,
        devMode: true,
        mssv: String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase(),
        emailMasked: 'Dev Mode (Supabase)',
        message: 'Chế độ Dev (Supabase): Mã OTP test là 123456'
      };
    }
    if (action === 'verifyLoginOtp' || action === 'getAuthStatus') {
      return {
        success: false,
        devMode: true,
        errorCode: 'DEV_MODE_BYPASS_GAS',
        message: `Action "${action}" được xử lý trực tiếp qua Supabase trong Dev Mode (không gọi GAS).`
      };
    }
  }

  // 2. KIỂM TRA CHẾ ĐỘ MOCK DEV (cho các mutation hoặc fallback)
  if (isMockMode()) {
    const mockRes = await runMockAction(action, payload);
    if (mockRes && mockRes.success) {
      handleMutationInvalidation(action);
    }
    return mockRes;
  }

  const apiUrl = getApiUrl();
  if (!apiUrl) {
    console.warn(`[API] Chưa có GAS Web App URL, fallback sang Mock cho action "${action}"`);
    const mockRes = await runMockAction(action, payload);
    if (mockRes && mockRes.success) {
      handleMutationInvalidation(action);
    }
    return mockRes;
  }

  // 2. KHÓA TRÙNG LẶP REQUEST (REQUEST DEDUPLICATION)
  const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const dedupeKey = `${action}::${payloadStr}`;

  if (!options.skipDedupe && inFlightRequests.has(dedupeKey)) {
    console.log(`[API Dedupe] Tái sử dụng in-flight request cho action "${action}"`);
    return inFlightRequests.get(dedupeKey);
  }

  // 3. XỬ LÝ CACHE STALE-WHILE-REVALIDATE (0.1S TẢI TRANG)
  const isCacheable = API_CONFIG.CACHEABLE_ACTIONS.includes(action) && !options.skipCache;
  const cacheKey = `bht_cache_${action}_${payloadStr}`;

  if (isCacheable) {
    const cachedEntry = getLocalCache(cacheKey);
    if (cachedEntry) {
      const cacheAge = Date.now() - (cachedEntry.timestamp || 0);
      const isFresh = cacheAge < (API_CONFIG.STALE_TIME_MS || 90000);

      if (isFresh) {
        return cachedEntry.data;
      }

      revalidateCacheInBackground(apiUrl, action, payload, cacheKey);
      return cachedEntry.data;
    }
  }

  // 4. THỰC THI GỬI REQUEST VỚI AUTO-RETRY VÀ EXPONENTIAL BACKOFF + JITTER
  const requestPromise = executeWithRetry(apiUrl, action, payload, options)
    .then(response => {
      if (response && response.success && isCacheable) {
        setLocalCache(cacheKey, response);
      }

      if (response && response.errorCode === 'UNAUTHORIZED') {
        const isComicScanAction = action === 'scanComicDriveFolder' || action === 'scanComicLibraryRoot';
        if (isComicScanAction) {
          const dbg = response.debugCode ? ` [${response.debugCode}]` : '';
          response.message = `GAS từ chối phiên đăng nhập${dbg}.`;
        } else {
          clearToken();
          if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent('bht_auth_expired', { detail: response }));
          }
        }
      }

      if (response && response.success) {
        handleMutationInvalidation(action);
      }

      return response;
    })
    .catch(networkErr => {
      console.error(`[API Error] Thất bại toàn bộ retry cho action "${action}":`, networkErr);

      if (isCacheable) {
        const fallbackCache = getLocalCache(cacheKey, true);
        if (fallbackCache) {
          console.warn('[API Cache] Phục hồi từ Cache ngoại tuyến do mất kết nối mạng.');
          return fallbackCache.data;
        }
      }

      return {
        success: false,
        errorCode: 'NETWORK_FAILURE',
        message: 'Không thể kết nối đến máy chủ Google Apps Script: ' + (networkErr.message || networkErr.toString())
      };
    })
    .finally(() => {
      inFlightRequests.delete(dedupeKey);
    });

  inFlightRequests.set(dedupeKey, requestPromise);
  return requestPromise;
}

/**
 * Cơ chế Auto-Retry với Exponential Backoff + Random Jitter
 */
async function executeWithRetry(url, action, payload, options) {
  let attempt = 0;
  const maxRetries = API_CONFIG.MAX_RETRIES;
  const baseDelay = API_CONFIG.BASE_RETRY_DELAY_MS;

  while (attempt <= maxRetries) {
    try {
      const response = await sendGasRequest(url, action, payload, options.method || 'POST');

      const isLockTimeout = response && (
        response.errorCode === 'LOCK_TIMEOUT' ||
        response.errorCode === 'SERVER_BUSY' ||
        (response.message && (
          response.message.includes('đang bận') ||
          response.message.includes('vui lòng thử lại') ||
          response.message.includes('Lock timeout')
        ))
      );

      if (isLockTimeout && attempt < maxRetries) {
        attempt++;
        const jitter = Math.floor(Math.random() * 1000);
        const delay = Math.round(baseDelay * Math.pow(2, attempt) + jitter);
        console.warn(`[API Retry] Máy chủ bận (LOCK_TIMEOUT). Thử lại lần ${attempt}/${maxRetries} sau ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      return response;

    } catch (err) {
      if (attempt < maxRetries) {
        attempt++;
        const jitter = Math.floor(Math.random() * 1000);
        const delay = Math.round(baseDelay * Math.pow(2, attempt) + jitter);
        console.warn(`[API Retry] Lỗi kết nối mạng (${err.message}). Thử lại lần ${attempt}/${maxRetries} sau ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Gửi HTTP request đến Google Apps Script
 */
async function sendGasRequest(url, action, payload, method = 'POST') {
  const isPublicAuthAction = action === 'ping' || action === 'requestLoginOtp' || action === 'verifyLoginOtp' || action === 'getAuthStatus';
  if (!isPublicAuthAction) {
    try { await ensureValidSupabaseSession(); } catch (_) {}
  }
  const currentToken = getSupabaseJwt() || getToken();

  if (method === 'GET') {
    const queryParams = new URLSearchParams({
      action: action,
      token: currentToken,
      ...(typeof payload === 'object' ? payload : { raw: payload })
    });
    const fetchUrl = url.includes('?') ? `${url}&${queryParams}` : `${url}?${queryParams}`;
    const res = await fetch(fetchUrl, { method: 'GET' });
    return await res.json();
  }

  const requestBody = {
    action: action,
    token: currentToken,
    payload: payload
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    throw new Error(`Máy chủ Google Apps Script phản hồi mã lỗi HTTP: ${response.status}`);
  }

  return await response.json();
}

/**
 * Cập nhật ngầm dữ liệu cache từ server (Background Revalidation)
 */
async function revalidateCacheInBackground(apiUrl, action, payload, cacheKey) {
  if (activeRevalidations.has(cacheKey)) return;
  activeRevalidations.add(cacheKey);

  try {
    const freshRes = await sendGasRequest(apiUrl, action, payload, 'POST');
    if (freshRes && freshRes.success) {
      setLocalCache(cacheKey, freshRes);
    }
  } catch (err) {
    console.warn('[API Background] Tự động cập nhật cache thất bại:', err);
  } finally {
    activeRevalidations.delete(cacheKey);
  }
}

// ====================================================================
// CÁC HÀM TIỆN ÍCH NGHIỆP VỤ (DOMAIN HELPER EXPORTS)
// ====================================================================

/**
 * Điểm danh nhanh bằng RPC Supabase
 */
export async function callRpcRecordSessionCheckin(sessionId, mssv, pin, method = 'pin', note = '') {
  const cleanSessionId = String(sessionId || '').trim();
  const cleanMssv = String(mssv || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();

  let checkinPin = pin;
  let checkinMethod = method || 'PIN';
  if (/^\d{6}$/.test(String(method))) {
    checkinPin = String(method);
    checkinMethod = 'PIN';
  }

  try {
    const client = await getSupabaseClient();
    if (client && !isMockMode()) {
      const parsedSessionId = isNaN(Number(cleanSessionId)) ? cleanSessionId : parseInt(cleanSessionId, 10);
      let rpcMethod = String(checkinMethod || 'pin').toLowerCase();
      if (rpcMethod === 'manual') rpcMethod = 'admin_manual';
      const { data, error } = await client.rpc('record_session_checkin', {
        p_session_id: parsedSessionId,
        p_mssv: cleanMssv,
        p_pin: checkinPin ? String(checkinPin) : null,
        p_method: rpcMethod,
        p_note: note ? String(note) : null
      });

      if (!error && data) {
        if (data.success === false) {
          return {
            success: false,
            errorCode: data.error || 'CHECKIN_FAILED',
            message: data.message || 'Điểm danh không thành công'
          };
        }
        handleMutationInvalidation('checkInAttendance');
        return {
          success: true,
          data: data,
          message: data.message || 'Điểm danh thành công'
        };
      }
    }
  } catch (rpcErr) {
    console.warn('[callRpcRecordSessionCheckin] RPC exception, fallback:', rpcErr);
  }

  return await callApi('checkInAttendance', {
    sessionId: cleanSessionId,
    mssv: cleanMssv,
    pin: checkinPin,
    method: checkinMethod,
    note: note || null
  });
}

export async function getSessionAttendees(sessionId, options = {}) {
  return await callApi('getSessionAttendees', { sessionId }, options);
}

export async function getMemberGifts(mssv, options = {}) {
  const cleanMssv = (mssv && String(mssv).trim().toUpperCase()) || safeStorage.getItem('bht_mssv') || '';
  return await callApi('getMemberGifts', { mssv: cleanMssv }, options);
}

export async function getCoinTransactions(mssv, options = {}) {
  const cleanMssv = (mssv && String(mssv).trim().toUpperCase()) || safeStorage.getItem('bht_mssv') || '';
  return await callApi('getCoinTransactions', { mssv: cleanMssv }, options);
}

export async function saveMemberGift(userId, giftData) {
  return await callApi('saveMemberGift', { userId, giftData });
}

export async function applyQuizBonusVoucher(sessionId, mssv, giftCode) {
  return await callApi('applyQuizBonusVoucher', {
    sessionId: sessionId,
    mssv: mssv,
    giftCode: giftCode
  });
}

export async function getActiveCampaign() {
  return await callApi('getActiveCampaign', {});
}

export async function getAllCampaigns() {
  return await callApi('getAllCampaigns', {});
}

export async function setActiveCampaign(campaignId) {
  return await callApi('setActiveCampaign', { campaignId });
}

export async function redeemPrivilegeVoucher(payload) {
  return await callApi('redeemPrivilegeVoucher', payload);
}

export async function getPrivilegeBoxConfig(options = {}) {
  return await callApi('getPrivilegeBoxConfig', {}, options);
}

export async function savePrivilegeBoxConfig(config) {
  return await callApi('savePrivilegeBoxConfig', { config });
}

export async function updateMemberGiftStatus(payload) {
  return await callApi('updateMemberGiftStatus', payload);
}

export async function grantMemberGift(payload) {
  return await callApi('grantMemberGift', payload);
}

export async function getMemberAnnouncements(options = {}) {
  return await callApi('getMemberAnnouncements', {}, options);
}

export async function getAppInitData(options = {}) {
  return await callApi('getAppInitData', {}, options);
}

/**
 * Nạp gói dữ liệu khởi động (Bootstrap Data) vào Cache Stale-While-Revalidate
 * Giúp triệt tiêu toàn bộ 6-7 request riêng lẻ lúc khởi động
 * @param {Object} bootstrapData Gói dữ liệu từ getAuthStatus hoặc getAppInitData
 * @param {string} role Vai trò 'admin' hoặc 'member'
 * @param {string} mssv Mã số sinh viên
 */
export function hydrateAppFromBootstrap(bootstrapData, role, mssv) {
  if (!bootstrapData || typeof bootstrapData !== 'object') return false;

  const cleanRole = String(role || '').trim().toLowerCase();
  const cleanMssv = String(mssv || '').trim().toUpperCase();

  const setCache = (action, payloadObj, data) => {
    try {
      const payloadStr = JSON.stringify(payloadObj);
      const cacheKey = `bht_cache_${action}_${payloadStr}`;
      setLocalCache(cacheKey, { success: true, data: data });
    } catch (e) {}
  };

  if (Array.isArray(bootstrapData.tasks)) {
    setCache('getAllTasks', {}, bootstrapData.tasks);
  }
  if (Array.isArray(bootstrapData.attendance)) {
    setCache('getAttendanceSessions', {}, bootstrapData.attendance);
  }
  if (Array.isArray(bootstrapData.docs)) {
    setCache('getAllDocuments', {}, bootstrapData.docs);
  }
  if (bootstrapData.activeCampaign !== undefined && bootstrapData.activeCampaign !== null) {
    setCache('getActiveCampaign', {}, bootstrapData.activeCampaign);
  }

  if (cleanRole === 'admin') {
    if (Array.isArray(bootstrapData.members)) {
      setCache('getAllMembers', {}, bootstrapData.members);
    }
    if (Array.isArray(bootstrapData.submissions)) {
      setCache('getAllSubmissions', {}, bootstrapData.submissions);
    }
    if (Array.isArray(bootstrapData.absences)) {
      setCache('getAllAbsenceRequests', {}, bootstrapData.absences);
    }
  } else if (cleanMssv) {
    if (Array.isArray(bootstrapData.submissions)) {
      setCache('getMemberSubmissions', { mssv: cleanMssv }, bootstrapData.submissions);
    }
    if (Array.isArray(bootstrapData.absences)) {
      setCache('getMemberAbsenceRequests', { mssv: cleanMssv }, bootstrapData.absences);
    }
  }

  return true;
}

let backgroundUploadQueue = Promise.resolve();

/**
 * Xếp hàng đợi chạy nền tải tệp bài tập lên Google Drive qua GAS Utility Gateway.
 * Dùng hàng đợi + random jitter để tránh nghẽn GAS khi nhiều thành viên nộp bài cùng lúc.
 */
function enqueueBackgroundDriveUpload({ apiUrl, action, payload, options, submissionId }) {
  backgroundUploadQueue = backgroundUploadQueue
    .catch(() => {})
    .then(async () => {
      const jitterMs = 150 + Math.floor(Math.random() * 450);
      await new Promise(resolve => setTimeout(resolve, jitterMs));

      let finalDriveId = '';
      let uploadOk = false;

      try {
        const gasRes = await executeWithRetry(apiUrl, action, payload, { method: 'POST', ...options });
        if (gasRes && gasRes.success) {
          const resData = gasRes.data || gasRes;
          const studentFolderId = resData.studentFolderId || resData.drive_file_id || '';
          const studentFolderUrl = resData.studentFolderUrl || (studentFolderId ? `https://drive.google.com/drive/folders/${studentFolderId}` : '');
          const taskFolderId = resData.taskFolderId || '';

          finalDriveId = studentFolderId || extractDriveId(studentFolderUrl) || studentFolderUrl || '';
          if (finalDriveId.length > 64) finalDriveId = finalDriveId.slice(0, 64);
          uploadOk = Boolean(finalDriveId);

          if (taskFolderId && (payload.taskId || payload.task_id)) {
            try {
              const client = await getSupabaseClient();
              if (client) {
                const safeTid = safePostgresId(payload.taskId || payload.task_id);
                await client.from('tasks').update({ folder_id: taskFolderId }).eq('id', safeTid);
              }
            } catch (_) {}
          }
        }
      } catch (err) {
        console.error('[Background Drive Upload Error]:', err);
      }

      const nextDriveField = uploadOk ? finalDriveId : 'UPLOAD_FAILED';
      try {
        const client = await getSupabaseClient();
        if (client && submissionId) {
          await client
            .from('submissions')
            .update({ drive_file_id: nextDriveField })
            .eq('id', safePostgresId(submissionId));
        }
      } catch (supaErr) {
        console.error('[Background Submission Drive Update Error]:', supaErr);
      }

      if (MUTATION_INVALIDATION_MAP.submitTaskAssignment) {
        handleMutationInvalidation('submitTaskAssignment');
      }

      try {
        const [{ showToast }, storeMod, memberMod] = await Promise.all([
          import('../utils/dom.js'),
          import('../modules/store.js'),
          import('../modules/member.js')
        ]);
        if (Array.isArray(storeMod.appState.submissions)) {
          storeMod.appState.submissions = storeMod.appState.submissions.map(s =>
            String(s.id) === String(submissionId) ? { ...s, drive_file_id: nextDriveField } : s
          );
        }
        if (typeof memberMod.renderMemberDashboard === 'function') {
          memberMod.renderMemberDashboard();
        }
        if (uploadOk) {
          showToast('✅ Đã lưu tệp bài nộp lên Google Drive thành công!', 'success');
        } else {
          showToast('⚠️ Tải tệp lên Google Drive thất bại. Vui lòng thử nộp lại!', 'warning');
        }
      } catch (_) {}
    });

  return backgroundUploadQueue;
}

const SWR_STATE_KEY_MAP = {
  getAttendanceSessions: 'attendance',
  getAllTasks: 'tasks',
  getAllDocuments: 'docs',
  getAllSubmissions: 'submissions',
  getMemberSubmissions: 'submissions',
  getAllMembers: 'members',
  getAllAbsenceRequests: 'absences',
  getMemberAbsenceRequests: 'absences',
  getCoinTransactions: 'coinTransactions',
  getMemberAnnouncements: 'memberAnnouncements',
  getMemberArenaRooms: 'arenaRooms',
  getAllCampaigns: 'campaigns'
};

let swrRenderTimer = null;

/**
 * Tự động cập nhật appState và vẽ lại UI (debounce 150ms) khi dữ liệu nền từ Supabase khác với cache cũ
 */
function applyBackgroundSwrRefresh(action, freshData, prevData) {
  if (typeof document === 'undefined' || freshData === undefined) return;
  const stateKey = SWR_STATE_KEY_MAP[action];
  if (!stateKey) return;

  try {
    if (JSON.stringify(freshData) === JSON.stringify(prevData)) return;
  } catch (_) {}

  import('../modules/store.js')
    .then((storeMod) => {
      if (!storeMod || !storeMod.appState) return;
      storeMod.appState[stateKey] = freshData;

      if (swrRenderTimer) clearTimeout(swrRenderTimer);
      swrRenderTimer = setTimeout(async () => {
        swrRenderTimer = null;
        try {
          const role = String(storeMod.appState.user?.role || '').toUpperCase();
          const adminView = document.getElementById('view-admin');
          const memberView = document.getElementById('view-member');
          if (role === 'ADMIN' && adminView && !adminView.classList.contains('hidden')) {
            const adminMod = await import('../modules/admin.js');
            if (typeof adminMod.renderAdminDashboard === 'function') adminMod.renderAdminDashboard();
          } else if (memberView && !memberView.classList.contains('hidden')) {
            const memberMod = await import('../modules/member.js');
            if (typeof memberMod.renderMemberDashboard === 'function') memberMod.renderMemberDashboard();
          }
        } catch (_) {}
      }, 150);
    })
    .catch(() => {});
}
