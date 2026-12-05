// ====================================================================
// QUẢN LÝ BỘ NHỚ ĐỆM VÀ ĐỒNG BỘ ĐA TAB (API CACHE & REALTIME SYNC)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { API_CONFIG, MUTATION_INVALIDATION_MAP } from './apiConfig.js';
import { safeStorage, CACHE_SCHEMA_VERSION } from './apiHelpers.js';

// Bộ nhớ đệm trong RAM theo phiên tab (F5 tải mới 100% từ Supabase, không ghi bht_cache_* xuống localStorage)
export const ramApiCache = new Map();

// Bể lưu trữ các request đang chạy để Deduplicate (Chống gọi trùng lặp khi Double-click)
export const inFlightRequests = new Map();

// Tránh kích hoạt revalidate trùng lặp trong nền
export const activeRevalidations = new Set();

// Tự động dọn sạch toàn bộ bht_cache_* cũ còn sót trong localStorage (nếu có từ bản cũ)
function purgeLegacyLocalStorageApiCache() {
  try {
    if (typeof localStorage === 'undefined') return;
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('bht_cache_')) keys.push(k);
    }
    keys.forEach(k => safeStorage.removeItem(k));
  } catch (_) {}
}

purgeLegacyLocalStorageApiCache();

/**
 * Xóa sạch toàn bộ hoặc một nhóm cache API (RAM Cache + tàn dư localStorage nếu có)
 * @param {string[]} [actionPrefixes=[]]
 */
export function invalidateCache(actionPrefixes = []) {
  try {
    let removedCount = 0;
    for (const key of Array.from(ramApiCache.keys())) {
      if (!actionPrefixes || actionPrefixes.length === 0) {
        ramApiCache.delete(key);
        removedCount++;
      } else if (actionPrefixes.some(prefix => key.startsWith(`bht_cache_${prefix}_`))) {
        ramApiCache.delete(key);
        removedCount++;
      }
    }
    if (typeof localStorage !== 'undefined') {
      const legacyKeys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('bht_cache_')) {
          if (!actionPrefixes || actionPrefixes.length === 0 || actionPrefixes.some(prefix => key.startsWith(`bht_cache_${prefix}_`))) {
            legacyKeys.push(key);
          }
        }
      }
      legacyKeys.forEach(k => safeStorage.removeItem(k));
    }
    if (removedCount > 0) {
      console.log(`[API Cache] Đã xóa ${removedCount} mục RAM cache:`, actionPrefixes);
    }
  } catch (e) {
    console.warn('[API Cache] Lỗi khi xóa cache:', e);
  }
}

/**
 * Xóa sạch toàn bộ cache API trong localStorage
 */
export function clearAllApiCache() {
  invalidateCache([]);
}

/**
 * Phát tín hiệu đồng bộ Realtime đa tab (Cross-tab Realtime Sync)
 */
export function broadcastDataSync(actionType, extraData = {}) {
  try {
    invalidateCache(MUTATION_INVALIDATION_MAP[actionType] || []);
    const payload = JSON.stringify({
      action: actionType,
      data: extraData,
      time: Date.now()
    });
    safeStorage.setItem('bht_sync_event', payload);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('bht_sync_event', { detail: { action: actionType, data: extraData } }));
    }
  } catch (e) {}
}

/**
 * Xử lý tự động xóa cache và đồng bộ sau khi gọi mutation thành công
 */
export function handleMutationInvalidation(action) {
  const targets = MUTATION_INVALIDATION_MAP[action];
  if (targets) {
    invalidateCache(targets);
    // Các thao tác trả lời trắc nghiệm, Đấu trường & bookmark là tác vụ tức thì, không phát broadcast làm reload toàn bộ giao diện
    if (
      action !== 'recordQuizAnswer' &&
      action !== 'submitArenaAnswer' &&
      action !== 'syncArenaRoomState' &&
      action !== 'toggleQuestionBookmark' &&
      action !== 'saveMemberGift' &&
      action !== 'syncVisualLabProgress'
    ) {
      broadcastDataSync(action);
    }
  }
}

/**
 * Lấy cache từ RAM theo khóa kèm khiên 3 lớp (Version, Structure, TTL)
 */
export function getLocalCache(key, acceptExpired = false) {
  try {
    // Đảm bảo không còn đọc/lưu sót key bht_cache_* ở localStorage
    if (typeof localStorage !== 'undefined' && localStorage.getItem(key) !== null) {
      safeStorage.removeItem(key);
    }

    const entry = ramApiCache.get(key);
    if (!entry) return null;

    // Lớp 1: Kiểm tra phiên bản schema cache
    if (typeof entry !== 'object' || entry.v !== CACHE_SCHEMA_VERSION) {
      ramApiCache.delete(key);
      return null;
    }

    // Lớp 2: Kiểm tra cấu trúc payload hợp lệ trước khi render
    if (!entry.data || typeof entry.data !== 'object' || entry.data.success !== true) {
      ramApiCache.delete(key);
      return null;
    }

    // Lớp 3: Kiểm tra hạn dùng TTL
    const isExpired = Date.now() - Number(entry.timestamp || 0) > API_CONFIG.CACHE_TTL_MS;
    if (isExpired && !acceptExpired) return null;
    return entry;
  } catch (e) {
    ramApiCache.delete(key);
    return null;
  }
}

const MAX_RAM_CACHE_ENTRIES = 50;

/**
 * Xóa bớt các khóa cache cũ nhất theo timestamp (LRU/FIFO) để chống tràn bộ nhớ hoặc QuotaExceededError
 */
function evictOldestCacheEntries(targetSize = MAX_RAM_CACHE_ENTRIES) {
  while (ramApiCache.size >= targetSize) {
    let oldestKey = null;
    let oldestTs = Infinity;
    for (const [k, v] of ramApiCache.entries()) {
      const ts = Number(v && v.timestamp) || 0;
      if (ts < oldestTs) {
        oldestTs = ts;
        oldestKey = k;
      }
    }
    if (!oldestKey) break;
    ramApiCache.delete(oldestKey);
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const legacy = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('bht_cache_')) legacy.push(k);
      }
      legacy.forEach(k => safeStorage.removeItem(k));
    } catch (_) {}
  }
}

/**
 * Lưu dữ liệu vào RAM Cache trong phiên tab hiện tại (có giới hạn tối đa 50 khóa & chống QuotaExceededError)
 */
export function setLocalCache(key, data) {
  if (!data || typeof data !== 'object' || data.success !== true) return;
  try {
    if (!ramApiCache.has(key) && ramApiCache.size >= MAX_RAM_CACHE_ENTRIES) {
      evictOldestCacheEntries(MAX_RAM_CACHE_ENTRIES);
    }
    ramApiCache.delete(key);
    ramApiCache.set(key, {
      v: CACHE_SCHEMA_VERSION,
      timestamp: Date.now(),
      data: data
    });
  } catch (err) {
    if (err && err.name === 'QuotaExceededError') {
      evictOldestCacheEntries(Math.floor(MAX_RAM_CACHE_ENTRIES / 2));
      try {
        ramApiCache.set(key, {
          v: CACHE_SCHEMA_VERSION,
          timestamp: Date.now(),
          data: data
        });
      } catch (_) {}
    }
  }
}
