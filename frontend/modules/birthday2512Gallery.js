// ====================================================================
// MODULE QUẢN LÝ & NÉN ẢNH KỶ NIỆM 25/12 (INDEXEDDB CỤC BỘ MÁY MC)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// - Lưu cục bộ trên trình duyệt máy MC (IndexedDB) — 0 tốn DB/Storage Supabase.
// - Tự động resize tối đa 1280px & nén WebP/JPEG (~80-130 KB/ảnh) bằng Canvas.
// - Tự động fallback về 4 ảnh mặc định trong repo nếu MC chưa tải ảnh riêng.
// ====================================================================

const DB_NAME = 'bht_bday2512_gallery_db';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
export const MAX_GALLERY_PHOTOS = 12;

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

/**
 * Đọc danh sách ảnh tùy chỉnh từ IndexedDB (rỗng nếu chưa tải lên)
 * @returns {Promise<Array<{id:string, src:string, caption:string, order:number, sizeKb?:number}>>}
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
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    });
  } catch (_) {
    return [];
  }
}

/**
 * Ghi đè toàn bộ danh sách ảnh tùy chỉnh vào IndexedDB
 * @param {Array} photos
 */
export async function saveCustomBirthdayGallery(photos) {
  const db = await openGalleryDb();
  const safeList = (Array.isArray(photos) ? photos : []).slice(0, MAX_GALLERY_PHOTOS).map((item, idx) => ({
    id: String(item.id || `photo_${Date.now()}_${idx}`),
    src: String(item.src || ''),
    caption: String(item.caption || '').slice(0, 80),
    order: idx,
    sizeKb: Number(item.sizeKb) || 0
  })).filter((item) => Boolean(item.src));

  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    safeList.forEach((item) => store.put(item));
    tx.oncomplete = () => resolve(safeList);
    tx.onerror = () => reject(tx.error || new Error('Lỗi lưu ảnh vào IndexedDB'));
  });
}

/**
 * Xóa toàn bộ ảnh tùy chỉnh để quay về 4 ảnh mặc định trong repo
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
 * Nén 1 file ảnh phía client bằng Canvas (resize max 1280px, WebP ưu tiên / JPEG fallback)
 * @param {File} file
 * @param {number} maxDim
 * @param {number} quality
 * @returns {Promise<{id:string, src:string, caption:string, sizeKb:number}>}
 */
export function compressGalleryImageFile(file, maxDim = 1280, quality = 0.82) {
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

          // Ưu tiên WebP, fallback JPEG nếu trình duyệt không hỗ trợ xuất WebP
          let dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }

          const approxBytes = Math.round((dataUrl.length * 3) / 4);
          const cleanName = String(file.name || '')
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .trim()
            .slice(0, 60);

          resolve({
            id: `bday_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            src: dataUrl,
            caption: cleanName || 'Khoảnh khắc VNUF2-ITC · 25/12',
            sizeKb: Math.max(1, Math.round(approxBytes / 1024))
          });
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
