// ====================================================================
// MODULE QUẢN LÝ, NÉN & ĐỒNG BỘ ẢNH KỶ NIỆM 25/12 (CLOUDFLARE R2 + SUPABASE)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// - Tối đa 20 ảnh tổng cộng (giữ nguyên 4 ảnh mặc định ở đầu, ảnh tải lên nối tiếp).
// - Tự động resize tối đa 1280px & nén WebP (~80-150 KB/ảnh) bằng Canvas.
// - Ưu tiên upload lên Cloudflare R2 (/api/r2-upload) & đồng bộ thứ tự vào Supabase system_configs.
// - Fallback IndexedDB cục bộ nếu chạy ở môi trường dev/offline chưa cấu hình R2.
// ====================================================================

import { callApi, getToken } from '../services/api.js';

const DB_NAME = 'bht_bday2512_gallery_db';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
export const MAX_GALLERY_PHOTOS = 20;

export const DEFAULT_BIRTHDAY_GALLERY = [
  { id: 'def-1', src: 'assets/images/birthday2512/mem-1.png', caption: '3 Ban 1 Nhà · Đoàn kết bứt phá', isDefault: true },
  { id: 'def-2', src: 'assets/images/birthday2512/mem-2.png', caption: 'Đại Hội Thành Viên VNUF2-ITC', isDefault: true },
  { id: 'def-3', src: 'assets/images/birthday2512/mem-3.png', caption: 'Ban Điều Hành Nhiệm Kỳ 2026–2027', isDefault: true },
  { id: 'def-4', src: 'assets/images/birthday2512/mem-4.png', caption: 'Những buổi sinh hoạt rộn rã tiếng cười', isDefault: true }
];

function openGalleryDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở IndexedDB'));
  });
}

export function normalizeGalleryList(photos = []) {
  return (Array.isArray(photos) ? photos : [])
    .slice(0, MAX_GALLERY_PHOTOS)
    .map((item, idx) => ({
      id: String((item && item.id) || `photo_${Date.now()}_${idx}`),
      src: String((item && item.src) || '').trim(),
      caption: String((item && item.caption) || '').slice(0, 80),
      order: idx,
      isDefault: Boolean(item && item.isDefault),
      r2Key: String((item && item.r2Key) || '').trim(),
      sizeKb: Number(item && item.sizeKb) || 0
    }))
    .filter((item) => Boolean(item.src));
}

/**
 * Đọc danh sách ảnh từ IndexedDB cục bộ (dùng làm fallback)
 */
export async function loadCustomBirthdayGallery() {
  try {
    const db = await openGalleryDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        rows.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
        resolve(normalizeGalleryList(rows));
      };
      req.onerror = () => resolve([]);
    });
  } catch (_) {
    return [];
  }
}

/**
 * Ghi đè toàn bộ danh sách ảnh vào IndexedDB cục bộ
 */
export async function saveCustomBirthdayGallery(photos) {
  const safeList = normalizeGalleryList(photos);
  try {
    const db = await openGalleryDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      safeList.forEach((item) => store.put(item));
      tx.oncomplete = () => resolve(safeList);
      tx.onerror = () => reject(tx.error || new Error('Lỗi lưu ảnh vào IndexedDB'));
    });
  } catch (_) {
    return safeList;
  }
}

/**
 * Xóa toàn bộ ảnh trong IndexedDB cục bộ
 */
export async function clearCustomBirthdayGallery() {
  try {
    const db = await openGalleryDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (_) {}
}

/**
 * Tải bộ ảnh kỷ niệm 25/12 từ Supabase system_configs (fallback IndexedDB -> 4 ảnh mặc định)
 */
export async function loadBirthdayGallerySynced() {
  try {
    const res = await callApi('getBirthdayGallery', {}, { skipCache: true });
    const remotePhotos = res && res.success && res.data && Array.isArray(res.data.photos)
      ? normalizeGalleryList(res.data.photos)
      : [];
    if (remotePhotos.length > 0) {
      await saveCustomBirthdayGallery(remotePhotos);
      return remotePhotos;
    }
  } catch (_) {}

  const localPhotos = await loadCustomBirthdayGallery();
  if (localPhotos.length > 0) return localPhotos;
  return [...DEFAULT_BIRTHDAY_GALLERY];
}

/**
 * Lưu danh sách ảnh (bao gồm thứ tự, chú thích, ảnh mặc định & ảnh R2) lên Supabase + IndexedDB
 */
export async function saveBirthdayGallerySynced(photos) {
  const safeList = normalizeGalleryList(photos);
  await saveCustomBirthdayGallery(safeList);
  try {
    const res = await callApi('saveBirthdayGallery', { photos: safeList }, { skipCache: true });
    if (res && res.success && res.data && Array.isArray(res.data.photos)) {
      return normalizeGalleryList(res.data.photos);
    }
  } catch (_) {}
  return safeList;
}

/**
 * Nén 1 file ảnh phía client bằng Canvas -> trả về cả WebP Blob (để đẩy R2) và DataURL fallback
 */
export function compressGalleryImageFile(file, maxDim = 1280, quality = 0.84) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Tệp không phải định dạng ảnh hợp lệ'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ảnh bị lỗi hoặc không được trình duyệt hỗ trợ'));
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width || 1200;
          let h = img.naturalHeight || img.height || 900;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Trình duyệt không hỗ trợ Canvas 2D'));
            return;
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);

          const cleanName = String(file.name || '')
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .trim()
            .slice(0, 60);

          const id = `bday_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

          let dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }

          canvas.toBlob((blob) => {
            const approxBytes = blob ? blob.size : Math.round((dataUrl.length * 3) / 4);
            resolve({
              id,
              src: dataUrl,
              blob: blob || null,
              caption: cleanName || 'Khoảnh khắc VNUF2-ITC · 25/12',
              sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
              isDefault: false,
              r2Key: ''
            });
          }, 'image/webp', quality);
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Nén & upload 1 ảnh lên Cloudflare R2 (/api/r2-upload).
 * Tự động fallback về DataURL cục bộ nếu đang chạy localhost hoặc chưa cấu hình R2.
 */
export async function uploadBirthdayPhotoToR2(file) {
  const compressed = await compressGalleryImageFile(file);
  const token = typeof getToken === 'function' ? getToken() : '';
  const canUseR2 = typeof window !== 'undefined'
    && window.location.protocol !== 'file:'
    && Boolean(token)
    && Boolean(compressed.blob);

  if (!canUseR2) {
    return { ...compressed, storage: 'local' };
  }

  const key = `birthday2512/${compressed.id}.webp`;
  try {
    const res = await fetch(`/api/r2-upload?action=upload&key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'image/webp'
      },
      body: compressed.blob
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json && json.success && json.url) {
      return {
        id: compressed.id,
        src: String(json.url),
        r2Key: String(json.key || key),
        caption: compressed.caption,
        sizeKb: Math.max(1, Math.round((Number(json.size) || (compressed.sizeKb * 1024)) / 1024)),
        isDefault: false,
        storage: 'r2'
      };
    }
  } catch (_) {}

  return { ...compressed, storage: 'local' };
}

/**
 * Xóa object ảnh trên Cloudflare R2 (best-effort)
 */
export async function deleteBirthdayPhotoFromR2(r2Key) {
  const cleanKey = String(r2Key || '').trim();
  if (!cleanKey) return false;
  const token = typeof getToken === 'function' ? getToken() : '';
  if (!token || typeof window === 'undefined' || window.location.protocol === 'file:') return false;
  try {
    const res = await fetch(`/api/r2-upload?action=delete&key=${encodeURIComponent(cleanKey)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.ok;
  } catch (_) {
    return false;
  }
}
