// ====================================================================
// CLIENT-SIDE WEBP OPTIMIZER & CLOUDFLARE R2 UPLOADER (ADMIN COMICS)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { getSupabaseJwt, getToken, ensureValidSupabaseSession } from '../../services/api/apiHelpers.js';
import { extractDriveFileId } from '../pdfViewerModal.js';

const PDFJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs';
const PDFJS_WORKER_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';
const MAX_WIDTH = 1100;
const WEBP_QUALITY = 0.78;
const R2_ENDPOINT = '/api/r2-upload';

let _pdfjsLibPromise = null;

async function loadPdfJs() {
  if (!_pdfjsLibPromise) {
    _pdfjsLibPromise = import(PDFJS_CDN_URL).then((lib) => {
      if (lib && lib.GlobalWorkerOptions) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      }
      return lib;
    });
  }
  return _pdfjsLibPromise;
}

async function getValidAdminJwt() {
  try {
    await ensureValidSupabaseSession();
  } catch (_) {}
  const jwt = getSupabaseJwt() || getToken();
  if (!jwt || String(jwt).split('.').length !== 3) {
    throw new Error('Phiên đăng nhập Supabase JWT chưa sẵn sàng. Vui lòng đăng nhập lại bằng OTP.');
  }
  return jwt;
}

function naturalSortFiles(files) {
  return Array.from(files || []).sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' })
  );
}

async function decodeBlobToSource(blob) {
  if (typeof createImageBitmap === 'function') {
    return await createImageBitmap(blob);
  }
  return await new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objUrl);
      reject(err);
    };
    img.src = objUrl;
  });
}

/**
 * Nén ảnh bất kỳ (Blob/File) sang WebP tối đa 1100px
 * @param {Blob} blob
 * @param {number} [maxWidth=1100]
 * @param {number} [quality=0.78]
 * @returns {Promise<{ blob: Blob, w: number, h: number }>}
 */
export async function convertBlobToWebp(blob, maxWidth = MAX_WIDTH, quality = WEBP_QUALITY) {
  const src = await decodeBlobToSource(blob);
  const origW = src.width || src.naturalWidth || 1;
  const origH = src.height || src.naturalHeight || 1;
  const scale = origW > maxWidth ? (maxWidth / origW) : 1;
  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(src, 0, 0, targetW, targetH);
  if (typeof src.close === 'function') src.close();

  const webpBlob = await new Promise((resolve, reject) => {
    canvas.toBlob((out) => (out ? resolve(out) : reject(new Error('Không thể xuất ảnh WebP.'))), 'image/webp', quality);
  });
  return { blob: webpBlob, w: targetW, h: targetH };
}

async function uploadWebpToR2({ key, webpBlob, jwt }) {
  const res = await fetch(`${R2_ENDPOINT}?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${jwt}`,
      'Content-Type': 'image/webp'
    },
    body: webpBlob
  });
  let json = null;
  try {
    json = await res.json();
  } catch (_) {}
  if (!res.ok || !json || !json.success) {
    throw new Error((json && json.message) || `Lỗi upload R2 (HTTP ${res.status})`);
  }
  return json;
}

function buildPageKey(seriesSlug, chapterNumber, pageIndex) {
  const safeSlug = String(seriesSlug || 'truyen-clb')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'truyen-clb';
  const chapPad = String(Math.max(1, Number(chapterNumber) || 1)).padStart(2, '0');
  const pagePad = String(pageIndex).padStart(2, '0');
  return `comics/${safeSlug}/tap-${chapPad}/${pagePad}.webp`;
}

/**
 * Render PDF trên trình duyệt thành từng trang WebP rồi đẩy thẳng lên R2
 */
export async function renderPdfAndUploadToR2({ pdfBuffer, seriesSlug, chapterNumber, jwt, onProgress }) {
  if (typeof onProgress === 'function') onProgress(2, 'Đang nạp trình đọc PDF...');
  const pdfjsLib = await loadPdfJs();
  const loadingTask = pdfjsLib.getDocument({ data: pdfBuffer, isEvalSupported: false });
  const pdf = await loadingTask.promise;
  const total = pdf.numPages;
  const uploadedPages = [];

  for (let i = 1; i <= total; i++) {
    if (typeof onProgress === 'function') {
      const pct = Math.round(((i - 1) / total) * 100);
      onProgress(pct, `Đang nén & đẩy trang ${i}/${total} lên R2...`);
    }
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = Math.min(2.5, Math.max(1.2, baseVp.width > 0 ? (MAX_WIDTH / baseVp.width) : 1.5));
    const vp = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const webpBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((out) => (out ? resolve(out) : reject(new Error(`Lỗi xuất WebP trang ${i}`))), 'image/webp', WEBP_QUALITY);
    });

    const key = buildPageKey(seriesSlug, chapterNumber, i);
    const uploaded = await uploadWebpToR2({ key, webpBlob, jwt });
    uploadedPages.push({
      page: i,
      url: uploaded.url,
      w: canvas.width,
      h: canvas.height,
      name: `${String(i).padStart(2, '0')}.webp`,
      size_kb: Math.max(1, Math.round(webpBlob.size / 1024))
    });
  }

  if (typeof onProgress === 'function') onProgress(100, `Hoàn tất ${total}/${total} trang WebP trên R2!`);
  return uploadedPages;
}

/**
 * Nén file PDF hoặc danh sách ảnh từ máy Admin và đẩy lên Cloudflare R2
 */
export async function uploadLocalFilesToR2({ files, seriesSlug, chapterNumber, onProgress }) {
  const fileList = Array.from(files || []);
  if (fileList.length === 0) throw new Error('Chưa chọn tệp nào.');
  const jwt = await getValidAdminJwt();

  if (fileList.length === 1 && (/\.pdf$/i.test(fileList[0].name) || fileList[0].type === 'application/pdf')) {
    const buf = await fileList[0].arrayBuffer();
    return await renderPdfAndUploadToR2({ pdfBuffer: buf, seriesSlug, chapterNumber, jwt, onProgress });
  }

  const imageFiles = naturalSortFiles(
    fileList.filter((f) => /^image\//i.test(f.type) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name))
  );
  if (imageFiles.length === 0) {
    throw new Error('Vui lòng chọn 1 tệp PDF hoặc các tệp ảnh (JPG/PNG/WebP).');
  }

  const uploadedPages = [];
  const total = imageFiles.length;
  for (let idx = 0; idx < total; idx++) {
    const f = imageFiles[idx];
    const pageNum = idx + 1;
    if (typeof onProgress === 'function') {
      onProgress(Math.round((idx / total) * 100), `Đang nén & đẩy ảnh ${pageNum}/${total} lên R2...`);
    }
    const { blob: webpBlob, w, h } = await convertBlobToWebp(f);
    const key = buildPageKey(seriesSlug, chapterNumber, pageNum);
    const uploaded = await uploadWebpToR2({ key, webpBlob, jwt });
    uploadedPages.push({
      page: pageNum,
      url: uploaded.url,
      w,
      h,
      name: `${String(pageNum).padStart(2, '0')}.webp`,
      size_kb: Math.max(1, Math.round(webpBlob.size / 1024))
    });
  }

  if (typeof onProgress === 'function') onProgress(100, `Hoàn tất ${total}/${total} ảnh WebP trên R2!`);
  return uploadedPages;
}

/**
 * Kéo PDF hoặc danh sách ảnh từ Google Drive qua proxy /api/r2-upload, nén WebP và lưu R2
 */
export async function optimizeDriveToR2({ sourceType, pdfUrl, pages, seriesSlug, chapterNumber, onProgress }) {
  const jwt = await getValidAdminJwt();

  if (sourceType !== 'images') {
    const fileId = extractDriveFileId(pdfUrl);
    if (!fileId) {
      throw new Error('Chưa có Link/ID PDF Google Drive hợp lệ để kéo về tối ưu.');
    }
    if (typeof onProgress === 'function') onProgress(5, 'Đang tải PDF từ Google Drive về trình duyệt...');
    const res = await fetch(`${R2_ENDPOINT}?action=fetch-drive&type=pdf&fileId=${encodeURIComponent(fileId)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jwt}` }
    });
    if (!res.ok) {
      let msg = `Không tải được PDF từ Drive (HTTP ${res.status})`;
      try { const j = await res.json(); if (j?.message) msg = j.message; } catch (_) {}
      throw new Error(msg);
    }
    const pdfBuffer = await res.arrayBuffer();
    return await renderPdfAndUploadToR2({ pdfBuffer, seriesSlug, chapterNumber, jwt, onProgress });
  }

  const list = Array.isArray(pages) ? pages : [];
  if (list.length === 0) {
    throw new Error('Chưa có danh sách ảnh Drive nào. Hãy bấm "Quét ảnh từ Drive" trước.');
  }

  const uploadedPages = [];
  const total = list.length;
  for (let idx = 0; idx < total; idx++) {
    const item = list[idx];
    const pageNum = idx + 1;
    const rawUrl = String(item?.url || '').trim();
    const fid = item?.file_id || extractDriveFileId(rawUrl);

    if (!fid && /^https?:\/\//i.test(rawUrl) && !/drive\.google\.com|googleusercontent\.com/i.test(rawUrl)) {
      uploadedPages.push({ ...item, page: pageNum });
      continue;
    }
    if (!fid) {
      throw new Error(`Trang ${pageNum} không có Google Drive File ID hợp lệ.`);
    }

    if (typeof onProgress === 'function') {
      onProgress(Math.round((idx / total) * 100), `Đang kéo & nén WebP trang ${pageNum}/${total} lên R2...`);
    }
    const res = await fetch(`${R2_ENDPOINT}?action=fetch-drive&type=image&fileId=${encodeURIComponent(fid)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jwt}` }
    });
    if (!res.ok) {
      let msg = `Lỗi tải ảnh trang ${pageNum} từ Drive (HTTP ${res.status})`;
      try { const j = await res.json(); if (j?.message) msg = j.message; } catch (_) {}
      throw new Error(msg);
    }
    const imgBlob = await res.blob();
    const { blob: webpBlob, w, h } = await convertBlobToWebp(imgBlob);
    const key = buildPageKey(seriesSlug, chapterNumber, pageNum);
    const uploaded = await uploadWebpToR2({ key, webpBlob, jwt });
    uploadedPages.push({
      page: pageNum,
      url: uploaded.url,
      w,
      h,
      name: `${String(pageNum).padStart(2, '0')}.webp`,
      size_kb: Math.max(1, Math.round(webpBlob.size / 1024))
    });
  }

  if (typeof onProgress === 'function') onProgress(100, `Hoàn tất tối ưu ${total}/${total} trang lên R2!`);
  return uploadedPages;
}
