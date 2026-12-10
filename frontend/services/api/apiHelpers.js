// ====================================================================
// TIỆN ÍCH DỮ LIỆU VÀ KẾT NỐI API (API HELPERS & STORAGE)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { API_CONFIG, SUPABASE_CONFIG } from './apiConfig.js';

// Bộ bọc an toàn tránh lỗi DOMException trong Incognito hoặc môi trường chặn storage
export const memoryStore = new Map();
export const safeStorage = {
  getItem: (key) => {
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
        const val = localStorage.getItem(key);
        if (val !== null && val !== undefined) return val;
      }
    } catch (e) {}
    return memoryStore.get(key) || null;
  },
  setItem: (key, val) => {
    memoryStore.set(key, String(val));
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
        localStorage.setItem(key, String(val));
      }
    } catch (e) {}
  },
  removeItem: (key) => {
    memoryStore.delete(key);
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
        localStorage.removeItem(key);
      }
    } catch (e) {}
  }
};

/**
 * Trích xuất Google Drive ID từ URL hoặc trả về nguyên ID nếu đã là chuỗi ID
 * @param {string} urlOrId
 * @returns {string}
 */
export function extractDriveId(urlOrId) {
  if (!urlOrId || typeof urlOrId !== 'string') return '';
  const trimmed = urlOrId.trim();
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) {
    return trimmed.length > 64 ? trimmed.slice(0, 64) : trimmed;
  }
  const match = trimmed.match(/[-\w]{20,}/);
  if (match) {
    return match[0].length > 64 ? match[0].slice(0, 64) : match[0];
  }
  return trimmed.length > 64 ? trimmed.slice(0, 64) : trimmed;
}

/**
 * Tạo URL thư mục Google Drive chuẩn từ ID hoặc URL lưu trong cột drive_folder_id / drive_file_id
 * @param {string} idOrUrl
 * @returns {string}
 */
export function buildDriveFolderUrl(idOrUrl) {
  if (!idOrUrl || typeof idOrUrl !== 'string') return '';
  const trimmed = idOrUrl.trim();
  if (!trimmed || trimmed === 'UPLOADING' || trimmed === 'UPLOAD_FAILED' || trimmed === 'PENDING_UPLOAD') return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://drive.google.com/drive/folders/${encodeURIComponent(trimmed)}`;
}

/**
 * Trích xuất mảng MSSV (viết hoa, duy nhất) đã điểm danh từ bản ghi attendance_sessions v2.2
 * @param {Object} session Bản ghi attendance_sessions có join session_attendees
 * @returns {string[]}
 */
export function getSessionAttendeeMssvs(session) {
  if (!session || typeof session !== 'object') return [];
  const rawList = Array.isArray(session.session_attendees) ? session.session_attendees : [];
  const set = new Set();
  rawList.forEach(item => {
    const m = typeof item === 'string'
      ? item.trim().toUpperCase()
      : String((item && item.mssv) || '').trim().toUpperCase();
    if (m) set.add(m);
  });
  return Array.from(set);
}

/**
 * Trích xuất số dư Xu CLB từ bản ghi members v2.2 (có thể join member_wallets)
 * @param {Object} member
 * @returns {number}
 */
export function getMemberCoins(member) {
  if (!member || typeof member !== 'object') return 0;
  if (member.coins_balance !== undefined && member.coins_balance !== null) {
    return Number(member.coins_balance) || 0;
  }
  if (member.member_wallets) {
    const w = Array.isArray(member.member_wallets) ? member.member_wallets[0] : member.member_wallets;
    return Number(w?.coins_balance ?? 0) || 0;
  }
  return 0;
}

/**
 * Chuẩn hóa chuỗi thời gian nhập từ form sang chuẩn Múi giờ Việt Nam (UTC+7 / +07:00)
 * @param {string|any} val
 * @returns {string} Chuỗi thời gian chuẩn kèm múi giờ +07:00
 */
export function normalizeDateTimeToVN(val) {
  if (!val || typeof val !== 'string') return val;
  const str = val.trim();
  if (!str) return '';
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(str)) {
    return str;
  }
  if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?$/.test(str)) {
    const formatted = str.replace(' ', 'T');
    const withSec = formatted.length === 16 ? `${formatted}:00` : formatted;
    return `${withSec}+07:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return `${str}T18:30:00+07:00`;
  }
  return str;
}

/**
 * Ép kiểu định danh số nguyên an toàn cho câu truy vấn Supabase PostgreSQL (INT PK/FK)
 * Giữ nguyên chuỗi nếu không thể parse số (tương thích ngược Mock / Legacy)
 * @param {string|number} val
 * @returns {string|number}
 */
export function safePostgresId(val) {
  if (val === null || val === undefined) return val;
  const str = String(val).trim();
  const num = Number(str);
  return (!isNaN(num) && Number.isInteger(num)) ? num : str;
}

const DEV_ALLOWED_HOSTS = new Set(['localhost', '127.0.0.1', 'anshin28.drayddns.com']);

/**
 * Kiểm tra môi trường chạy có nằm trong danh sách host Dev/Test được phép hay không.
 * Chỉ cho phép localhost, 127.0.0.1, file:// hoặc tên miền test anshin28.drayddns.com.
 */
export function isAllowedDevHost() {
  if (typeof window === 'undefined' || !window.location) return false;
  const host = String(window.location.hostname || '').trim().toLowerCase();
  return window.location.protocol === 'file:' || DEV_ALLOWED_HOSTS.has(host);
}

// Tự động áp dụng hoặc reset môi trường Supabase/GAS qua query URL (?supa_url=...&supa_key=... hoặc ?env=prod)
function syncEnvironmentOverridesFromUrl() {
  if (!isAllowedDevHost() || !window.location.search) return;
  try {
    const params = new URLSearchParams(window.location.search);
    const envMode = String(params.get('env') || '').trim().toLowerCase();
    const supaUrl = params.get('supa_url');
    const supaKey = params.get('supa_key');
    const gasUrl = params.get('gas_url');

    const clearApiCaches = () => {
      if (typeof localStorage === 'undefined') return;
      Object.keys(localStorage)
        .filter(k => k.startsWith('bht_cache_'))
        .forEach(k => safeStorage.removeItem(k));
    };

    if (envMode === 'prod' || envMode === 'production') {
      safeStorage.removeItem('bht_supabase_url');
      safeStorage.removeItem('bht_supabase_anon_key');
      safeStorage.removeItem('bht_api_url');
      safeStorage.removeItem('bht_mock_mode');
      clearApiCaches();
      console.info('[BHT ENV] Đang chạy PRODUCTION theo tham số ?env=prod.');
      return;
    }

    if (envMode === 'dev' || envMode === 'local') {
      safeStorage.removeItem('bht_supabase_url');
      safeStorage.removeItem('bht_supabase_anon_key');
      clearApiCaches();
    }

    let changed = false;
    if (supaUrl && /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(supaUrl.trim())) {
      safeStorage.setItem('bht_supabase_url', supaUrl.trim().replace(/\/+$/, ''));
      changed = true;
    }
    if (supaKey && supaKey.trim()) {
      safeStorage.setItem('bht_supabase_anon_key', supaKey.trim());
      changed = true;
    }
    if (gasUrl && /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec(?:\?.*)?$/i.test(gasUrl.trim())) {
      safeStorage.setItem('bht_api_url', gasUrl.trim());
      changed = true;
    }
    if (changed) {
      clearApiCaches();
      console.info('[BHT ENV] Đã kích hoạt override môi trường DEV/TEST qua URL.');
    }
  } catch (_) {}
}

syncEnvironmentOverridesFromUrl();

let supabaseClientInstance = null;
let supabaseClientPromise = null;
let supabaseRefreshPromise = null;

/**
 * Kiểm tra JWT hiện tại đã hết hạn hoặc sắp hết hạn (còn < 120 giây)
 */
export function isSupabaseJwtExpiringSoon() {
  const jwt = getSupabaseJwt();
  if (!jwt) return true;
  const nowSec = Math.floor(Date.now() / 1000);
  const storedExp = Number(safeStorage.getItem('bht_supabase_expires_at') || 0);
  if (storedExp > 0) {
    return nowSec >= (storedExp - 120);
  }
  try {
    const parts = jwt.split('.');
    if (parts.length === 3) {
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = JSON.parse(atob(b64));
      if (json && json.exp) {
        return nowSec >= (Number(json.exp) - 120);
      }
    }
  } catch (_) {}
  return false;
}

/**
 * Tự động làm mới access_token trực tiếp với Supabase Auth (/auth/v1/token?grant_type=refresh_token)
 * Không cần gọi qua Google Apps Script (~100ms).
 * @returns {Promise<boolean>} true nếu có JWT hợp lệ sẵn sàng dùng
 */
export async function ensureValidSupabaseSession() {
  const jwt = getSupabaseJwt();
  if (jwt && !isSupabaseJwtExpiringSoon()) {
    return true;
  }

  const refreshToken = getSupabaseRefreshToken();
  if (!refreshToken) {
    return false;
  }

  if (supabaseRefreshPromise) {
    return supabaseRefreshPromise;
  }

  supabaseRefreshPromise = (async () => {
    try {
      const url = safeStorage.getItem('bht_supabase_url') || SUPABASE_CONFIG.DEFAULT_URL;
      const anonKey = safeStorage.getItem('bht_supabase_anon_key') || SUPABASE_CONFIG.DEFAULT_ANON_KEY;
      if (!url || !anonKey || typeof fetch !== 'function') return false;

      const resp = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          'apikey': anonKey,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ refresh_token: refreshToken })
      });

      if (!resp.ok) {
        clearSupabaseJwt();
        return false;
      }

      const data = await resp.json();
      if (data && data.access_token) {
        const expAt = data.expires_at || (Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600));
        setSupabaseJwt(data.access_token, data.refresh_token || refreshToken, expAt);
        return true;
      }
      clearSupabaseJwt();
      return false;
    } catch (err) {
      console.warn('[Supabase Refresh Error]:', err);
      return Boolean(getSupabaseJwt() && !isSupabaseJwtExpiringSoon());
    } finally {
      supabaseRefreshPromise = null;
    }
  })();

  return supabaseRefreshPromise;
}

let localEnvLoadPromise = null;
let localEnvConfig = null;

async function loadLocalEnvOverridesOnce() {
  if (localEnvLoadPromise) return localEnvLoadPromise;
  localEnvLoadPromise = (async () => {
    if (typeof window === 'undefined' || !window.location) return null;
    const host = String(window.location.hostname || '').toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '';
    if (!isLocalHost && !isDevMode()) return null;
    try {
      const params = new URLSearchParams(window.location.search || '');
      const envMode = String(params.get('env') || '').trim().toLowerCase();
      if (envMode === 'prod' || envMode === 'production') {
        return null;
      }
      const mod = await import('../../env.local.js');
      if (mod && mod.DEV_ENV && mod.DEV_ENV.SUPABASE_URL && !String(mod.DEV_ENV.SUPABASE_URL).includes('YOUR_DEV_PROJECT')) {
        localEnvConfig = mod.DEV_ENV;
        if (localEnvConfig.GAS_URL && !safeStorage.getItem('bht_api_url')) {
          safeStorage.setItem('bht_api_url', String(localEnvConfig.GAS_URL).trim());
        }
      }
    } catch (_) {
      // Không có frontend/env.local.js -> tự động dùng Production mặc định
    }
    return localEnvConfig;
  })();
  return localEnvLoadPromise;
}

// Khởi động đọc env.local.js ngay khi nạp app & in rõ môi trường đang kết nối ra Console
if (typeof window !== 'undefined') {
  loadLocalEnvOverridesOnce().then(() => {
    const activeUrl = safeStorage.getItem('bht_supabase_url')
      || (localEnvConfig && localEnvConfig.SUPABASE_URL)
      || SUPABASE_CONFIG.DEFAULT_URL;
    const prevEnvUrl = safeStorage.getItem('bht_active_env_url');
    if (prevEnvUrl && activeUrl && prevEnvUrl !== activeUrl) {
      safeStorage.removeItem('bht_supabase_jwt');
      safeStorage.removeItem('bht_supabase_refresh_token');
      safeStorage.removeItem('bht_supabase_expires_at');
      safeStorage.removeItem('bht_auth_token');
      if (typeof localStorage !== 'undefined') {
        Object.keys(localStorage)
          .filter(k => k.startsWith('bht_cache_'))
          .forEach(k => safeStorage.removeItem(k));
      }
      supabaseClientInstance = null;
      supabaseClientPromise = null;
    }
    if (activeUrl) safeStorage.setItem('bht_active_env_url', activeUrl);

    const isDev = activeUrl && activeUrl !== SUPABASE_CONFIG.DEFAULT_URL;
    console.log(
      `%c[BHT ENV] ${isDev ? 'DEV/TEST' : 'PRODUCTION'} -> ${activeUrl}`,
      isDev
        ? 'color: #f59e0b; font-weight: bold; font-size: 12px;'
        : 'color: #10b981; font-weight: bold; font-size: 12px;'
    );
  });
}

/**
 * Khởi tạo hoặc lấy kết nối Supabase Client (Lazy-loading qua ESM CDN)
 */
export async function getSupabaseClient() {
  if (getSupabaseRefreshToken() && isSupabaseJwtExpiringSoon()) {
    await ensureValidSupabaseSession();
  }
  if (supabaseClientInstance) return supabaseClientInstance;
  if (supabaseClientPromise) return supabaseClientPromise;

  supabaseClientPromise = (async () => {
    await loadLocalEnvOverridesOnce();
    if (supabaseClientInstance) return supabaseClientInstance;

    const url = safeStorage.getItem('bht_supabase_url')
      || (localEnvConfig && localEnvConfig.SUPABASE_URL)
      || SUPABASE_CONFIG.DEFAULT_URL;
    const anonKey = safeStorage.getItem('bht_supabase_anon_key')
      || (localEnvConfig && localEnvConfig.SUPABASE_ANON_KEY)
      || SUPABASE_CONFIG.DEFAULT_ANON_KEY;
    if (url && url !== SUPABASE_CONFIG.DEFAULT_URL) {
      console.info('[BHT ENV] Đang kết nối Supabase DEV/TEST:', url);
    }

    if (!url || !anonKey || url.startsWith('YOUR_') || anonKey.startsWith('YOUR_')) return null;

    try {
      let createClient;
      if (typeof window !== 'undefined') {
        const module = await import(/* webpackIgnore: true */ SUPABASE_CONFIG.CDN_URL);
        createClient = module.createClient;
      } else {
        const module = await import('@supabase/supabase-js');
        createClient = module.createClient;
      }
      if (typeof createClient === 'function') {
        // Nếu đang trỏ sang Project Supabase Test nhưng vẫn dùng GAS Production (chưa có GAS_URL riêng),
        // không gửi JWT của Production sang Project Test để tránh lỗi PGRST301 (chạy qua quyền anon của rls_dev_permissive.sql).
        const isDevProjectWithProdGas = url !== SUPABASE_CONFIG.DEFAULT_URL
          && !(localEnvConfig && localEnvConfig.GAS_URL)
          && !safeStorage.getItem('bht_api_url');
        const jwt = isDevProjectWithProdGas ? '' : getSupabaseJwt();
        const clientOptions = {
          auth: { persistSession: false }
        };
        if (jwt) {
          clientOptions.global = {
            headers: {
              Authorization: `Bearer ${jwt}`
            }
          };
        }
        supabaseClientInstance = createClient(url, anonKey, clientOptions);
        if (jwt && supabaseClientInstance.realtime && typeof supabaseClientInstance.realtime.setAuth === 'function') {
          supabaseClientInstance.realtime.setAuth(jwt);
        }
        return supabaseClientInstance;
      }
    } catch (err) {
      console.warn('[Supabase CDN Load Error]:', err);
    }
    return null;
  })().finally(() => {
    supabaseClientPromise = null;
  });

  return supabaseClientPromise;
}

/**
 * Chuẩn hóa phản hồi từ Supabase theo đúng chuẩn BHT API Envelope
 * @param {any} data Dữ liệu nhận từ Supabase PostgREST
 * @param {any} [error] Lỗi từ Supabase nếu có
 * @returns {Object}
 */
export function normalizeSupabaseResponse(data, error = null) {
  if (error) {
    return {
      success: false,
      errorCode: error.code || 'SUPABASE_ERROR',
      message: error.message || 'Lỗi truy vấn cơ sở dữ liệu Supabase'
    };
  }
  if (data && typeof data === 'object' && data.success !== undefined) {
    return data;
  }
  return {
    success: true,
    data: data
  };
}

/**
 * Lấy Token xác thực hiện tại từ localStorage
 */
export function getToken() {
  return safeStorage.getItem('bht_token') || '';
}

/**
 * Lưu Token xác thực vào localStorage
 */
export function setToken(token) {
  if (token) {
    safeStorage.setItem('bht_token', String(token).trim());
  } else {
    safeStorage.removeItem('bht_token');
  }
}

/**
 * Lấy Supabase JWT hiện tại từ localStorage
 */
export function getSupabaseJwt() {
  return safeStorage.getItem('bht_supabase_jwt') || '';
}

/**
 * Lấy Supabase Refresh Token hiện tại từ localStorage
 */
export function getSupabaseRefreshToken() {
  return safeStorage.getItem('bht_supabase_refresh_token') || '';
}

/**
 * Lưu Supabase JWT (+ refresh_token, expires_at nếu có) và reset client instance để gắn header Authorization mới
 */
export function setSupabaseJwt(jwt, refreshToken = null, expiresAt = null) {
  if (jwt) {
    safeStorage.setItem('bht_supabase_jwt', String(jwt).trim());
  } else {
    safeStorage.removeItem('bht_supabase_jwt');
  }
  if (refreshToken) {
    safeStorage.setItem('bht_supabase_refresh_token', String(refreshToken).trim());
  }
  if (expiresAt) {
    safeStorage.setItem('bht_supabase_expires_at', String(expiresAt));
  }
  supabaseClientInstance = null;
  supabaseClientPromise = null;
}

/**
 * Xóa Supabase JWT + refresh_token và reset client instance
 */
export function clearSupabaseJwt() {
  safeStorage.removeItem('bht_supabase_jwt');
  safeStorage.removeItem('bht_supabase_refresh_token');
  safeStorage.removeItem('bht_supabase_expires_at');
  supabaseClientInstance = null;
  supabaseClientPromise = null;
}

/**
 * Xóa Token xác thực (khi đăng xuất hoặc token hết hạn)
 */
export function clearToken() {
  safeStorage.removeItem('bht_token');
  clearSupabaseJwt();
}

/**
 * Lấy URL Google Apps Script Web App
 */
export function getApiUrl() {
  const custom = safeStorage.getItem('bht_gas_api_url');
  if (custom && custom.includes('AKfycbwdMssefZxnsEr8cTZYXX0Id-CIOPy-5Tv6ggJu2h7PRPC2SAdsCHPvxqKHcGjdGmujTg')) {
    safeStorage.removeItem('bht_gas_api_url');
    return API_CONFIG.DEFAULT_GAS_URL;
  }
  return custom || API_CONFIG.DEFAULT_GAS_URL || '';
}

/**
 * Cập nhật URL Google Apps Script
 */
export function setApiUrl(url) {
  const cleanUrl = String(url || '').trim();
  if (cleanUrl) {
    safeStorage.setItem('bht_gas_api_url', cleanUrl);
    console.log('[API] Đã cập nhật GAS API URL:', cleanUrl);
  } else {
    safeStorage.removeItem('bht_gas_api_url');
    console.log('[API] Đã xóa GAS API URL, hệ thống sẽ ưu tiên Mock Mode.');
  }
}

/**
 * Kiểm tra xem hệ thống có đang chạy ở chế độ Mock Data hay không
 * Mặc định: Luôn chạy trực tiếp LIVE API (Supabase + Google Apps Script) cả trên localhost và production
 */
export function isMockMode() {
  const currentUrl = getApiUrl();

  // Kiểm tra cờ ép buộc thủ công qua URL query ?mock=true (chỉ cho phép trên host Dev)
  if (isAllowedDevHost() && new URLSearchParams(window.location.search).has('mock')) {
    return true;
  }

  // Tự động dọn cờ bht_force_mock cũ trong localStorage nếu có từ trước để không bị kẹt ở Mock Mode
  const manualMock = safeStorage.getItem('bht_force_mock');
  if (manualMock === 'true') {
    safeStorage.removeItem('bht_force_mock');
  }

  // Nếu người dùng chủ động lưu cờ 'false'
  if (manualMock === 'false') {
    return false;
  }

  // Luôn ưu tiên chạy trực tiếp Live API (Supabase + Live Google Apps Script)
  // Chỉ fallback về mock nếu hoàn toàn không có URL GAS và không có Supabase
  if (!currentUrl && !API_CONFIG.DEFAULT_GAS_URL) {
    return true;
  }

  return Boolean(API_CONFIG.AUTO_MOCK_ON_LOCALHOST);
}

/**
 * Bật / Tắt chế độ Mock Data thủ công (Hữu ích khi test offline trên host Dev)
 */
export function toggleMockMode(force = null) {
  if (!isAllowedDevHost()) return false;
  const current = isMockMode();
  const next = force !== null ? force : !current;
  safeStorage.setItem('bht_force_mock', String(next));
  console.log(`[API] Chế độ Mock Data đã được chuyển sang: ${next ? 'BẬT (MOCK)' : 'TẮT (REAL GAS/SUPABASE)'}`);
  return next;
}

/**
 * Kiểm tra xem hệ thống có đang chạy ở chế độ Dev Mode (trực tiếp Supabase, bỏ qua GAS) hay không.
 * Hỗ trợ ?dev=1 / ?dev=true (lưu vào sessionStorage 'bht_dev_mode') và ?dev=0 / ?dev=false (tắt).
 * Bắt buộc khóa chỉ hoạt động trên host Dev được phép (localhost, 127.0.0.1, file://, anshin28.drayddns.com).
 */
export function isDevMode() {
  if (!isAllowedDevHost()) return false;
  try {
    if (typeof window.location.search === 'string') {
      const params = new URLSearchParams(window.location.search);
      const devParam = params.get('dev');
      if (devParam !== null) {
        const normalized = String(devParam).trim().toLowerCase();
        if (normalized === '1' || normalized === 'true') {
          try {
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.setItem('bht_dev_mode', 'true');
            }
          } catch (_) {}
          return true;
        }
        if (normalized === '0' || normalized === 'false') {
          try {
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.removeItem('bht_dev_mode');
            }
            if (typeof localStorage !== 'undefined') {
              localStorage.removeItem('bht_dev_mode');
            }
          } catch (_) {}
          return false;
        }
      }
    }
  } catch (_) {}

  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('bht_dev_mode') === 'true') {
      return true;
    }
  } catch (_) {}

  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('bht_dev_mode') === 'true') {
      return true;
    }
  } catch (_) {}

  return false;
}

/**
 * Bật / Tắt chế độ Dev Mode thủ công (trực tiếp Supabase, bỏ qua GAS)
 */
export function toggleDevMode(force = null) {
  if (!isAllowedDevHost()) return false;
  const current = isDevMode();
  const next = force !== null ? Boolean(force) : !current;
  try {
    if (next) {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('bht_dev_mode', 'true');
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bht_dev_mode', 'true');
      }
    } else {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem('bht_dev_mode');
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('bht_dev_mode');
      }
    }
  } catch (_) {}
  console.log(`[API] Chế độ Dev Mode (Direct Supabase) đã được chuyển sang: ${next ? 'BẬT (DEV)' : 'TẮT'}`);
  return next;
}

export const APP_VERSION = '20261210_v280';
export const CACHE_SCHEMA_VERSION = 'v2.2_20261126';

/**
 * Tự động dọn cache API cũ khi lên phiên bản mới, giữ nguyên phiên đăng nhập Supabase JWT.
 * Chỉ dọn phiên đăng nhập cũ nếu phát hiện máy đang lưu dữ liệu bản cũ thiếu hoàn toàn Supabase JWT/Refresh Token.
 * @param {string} [targetVersion=APP_VERSION]
 * @returns {{ migrated: boolean, clearedLegacyAuth: boolean }}
 */
export function migrateAppVersionIfNeeded(targetVersion = APP_VERSION) {
  const prevVersion = safeStorage.getItem('bht_app_version');
  if (prevVersion === targetVersion) {
    return { migrated: false, clearedLegacyAuth: false };
  }

  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.length === 'number') {
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith('bht_cache_') || k === 'bht_privilege_box_config' || k === 'bht_active_campaign') {
          keysToRemove.push(k);
        } else if (k.startsWith('bht_claimed_gift_') || k.startsWith('bht_gift_2010_')) {
          try {
            const parsed = JSON.parse(localStorage.getItem(k) || 'null');
            if (!parsed || typeof parsed !== 'object' || String(parsed.claim_code || '').startsWith('COINS_')) {
              keysToRemove.push(k);
            }
          } catch (_) {
            keysToRemove.push(k);
          }
        } else if (k === 'bht_mock_store') {
          try {
            JSON.parse(localStorage.getItem(k) || 'null');
          } catch (_) {
            keysToRemove.push(k);
          }
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
    }
  } catch (_) {}

  try {
    if (typeof sessionStorage !== 'undefined') {
      const rawSessUser = sessionStorage.getItem('bht_user');
      if (rawSessUser) {
        try {
          const parsedSess = JSON.parse(rawSessUser);
          if (!parsedSess || typeof parsedSess !== 'object' || !parsedSess.mssv) {
            sessionStorage.removeItem('bht_user');
          }
        } catch (_) {
          sessionStorage.removeItem('bht_user');
        }
      }
    }
  } catch (_) {}

  let clearedLegacyAuth = false;
  const hasLegacyAuth = Boolean(safeStorage.getItem('bht_token') || safeStorage.getItem('bht_mssv') || safeStorage.getItem('bht_role'));
  const hasSupabaseSession = Boolean(getSupabaseJwt() || getSupabaseRefreshToken());
  if (hasLegacyAuth && !hasSupabaseSession) {
    clearToken();
    safeStorage.removeItem('bht_mssv');
    safeStorage.removeItem('bht_role');
    safeStorage.removeItem('bht_hoten');
    safeStorage.removeItem('bht_gender');
    safeStorage.removeItem('bht_sex');
    safeStorage.removeItem('bht_user');
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem('bht_user');
        sessionStorage.removeItem('bht_viewing_as_member');
      }
    } catch (_) {}
    clearedLegacyAuth = true;
  }

  safeStorage.setItem('bht_app_version', targetVersion);
  return { migrated: true, clearedLegacyAuth };
}
