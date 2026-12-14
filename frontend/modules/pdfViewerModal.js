// ====================================================================
// SHARED DRIVE PDF VIEWER MODAL & DRIVE MEDIA URL HELPERS
// Tái sử dụng chung cho Phòng Lab Trực Quan và Tab Truyện Tranh
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { escapeHTML, sanitizeUrl } from '../utils/dom.js';

const cachedModalsByNamespace = new Map();
const cachedComicIframes = new Map();
let activeModalEl = null;
let activeModalOptions = null;
let keydownBound = false;

/**
 * Lấy hoặc tạo <iframe> Drive PDF được giữ sống trong cache LRU (tối đa maxCache)
 * Dùng cho trình đọc truyện hợp nhất để chuyển tập không reload PDF
 * @param {string} rawUrl
 * @param {string} title
 * @param {number} [maxCache=3]
 * @returns {{ iframeEl: HTMLIFrameElement, isCached: boolean, previewUrl: string, openUrl: string } | null}
 */
export function acquireCachedDrivePdfIframe(rawUrl, title = 'Trình đọc truyện', maxCache = 3) {
  if (typeof document === 'undefined') return null;
  const pdfUrls = resolveDrivePdfUrls(rawUrl);
  if (!pdfUrls) return null;

  let iframeEl = cachedComicIframes.get(pdfUrls.previewUrl);
  let isCached = false;
  if (iframeEl) {
    isCached = true;
    cachedComicIframes.delete(pdfUrls.previewUrl);
    cachedComicIframes.set(pdfUrls.previewUrl, iframeEl);
  } else {
    iframeEl = document.createElement('iframe');
    iframeEl.src = pdfUrls.previewUrl;
    iframeEl.className = 'bht-comic-pdf-iframe';
    iframeEl.title = title || 'Trình đọc truyện';
    cachedComicIframes.set(pdfUrls.previewUrl, iframeEl);

    const limit = Math.max(1, Number(maxCache) || 3);
    while (cachedComicIframes.size > limit) {
      const oldestKey = cachedComicIframes.keys().next().value;
      if (!oldestKey) break;
      const oldestIframe = cachedComicIframes.get(oldestKey);
      cachedComicIframes.delete(oldestKey);
      if (oldestIframe && oldestIframe.parentNode) {
        oldestIframe.parentNode.removeChild(oldestIframe);
      }
    }
  }

  return {
    iframeEl,
    isCached,
    previewUrl: pdfUrls.previewUrl,
    openUrl: pdfUrls.openUrl
  };
}

export function releaseAllCachedComicIframes() {
  cachedComicIframes.forEach((el) => {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  });
  cachedComicIframes.clear();
}

function resolveSafeMediaUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|\.\/|\/)/i.test(s)) {
    return sanitizeUrl(s) || '';
  }
  return '';
}

/**
 * Trích xuất Google Drive File ID từ URL /file/d/<ID>, ?id=<ID>, hoặc ID thuần
 * @param {string} raw
 * @returns {string}
 */
export function extractDriveFileId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const match =
    s.match(/\/file\/d\/([-\w]{10,})/) ||
    s.match(/\/d\/([-\w]{10,})/) ||
    s.match(/[?&]id=([-\w]{10,})/);
  if (match) return match[1];
  if (/^[-\w]{10,}$/.test(s) && !s.includes('/')) return s;
  return '';
}

/**
 * Chuẩn hóa URL PDF Google Drive sang link /preview nhúng iframe & link mở tab mới
 * @param {string} raw
 * @returns {{ previewUrl: string, openUrl: string, fileId: string } | null}
 */
export function resolveDrivePdfUrls(raw) {
  const safe = resolveSafeMediaUrl(raw);
  if (!safe) return null;
  const id = extractDriveFileId(safe);
  if (id) {
    return {
      previewUrl: `https://drive.google.com/file/d/${id}/preview`,
      openUrl: safe,
      fileId: id
    };
  }
  return { previewUrl: safe, openUrl: safe, fileId: '' };
}

/**
 * Tạo URL ảnh CDN Google Drive (lh3) + fallback thumbnail
 * @param {string} rawOrId
 * @param {number} width
 * @returns {string}
 */
export function resolveDriveImageUrl(rawOrId, width = 1400) {
  const id = extractDriveFileId(rawOrId);
  if (id) {
    const w = Math.max(240, Math.min(2000, Number(width) || 1400));
    return `https://lh3.googleusercontent.com/d/${id}=w${w}`;
  }
  return resolveSafeMediaUrl(rawOrId);
}

/**
 * Tạo URL thumbnail Google Drive (dùng cho fallback ảnh hoặc ảnh bìa PDF)
 * @param {string} rawOrId
 * @param {number} width
 * @returns {string}
 */
export function resolveDriveThumbnailUrl(rawOrId, width = 600) {
  const id = extractDriveFileId(rawOrId);
  if (id) {
    const w = Math.max(200, Math.min(1600, Number(width) || 600));
    return `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`;
  }
  return resolveSafeMediaUrl(rawOrId);
}

function getNamespaceMap(namespace) {
  const ns = String(namespace || 'default');
  if (!cachedModalsByNamespace.has(ns)) {
    cachedModalsByNamespace.set(ns, new Map());
  }
  return cachedModalsByNamespace.get(ns);
}

function enforceLruLimit(nsMap, maxCache) {
  const limit = Math.max(1, Number(maxCache) || 3);
  while (nsMap.size > limit) {
    const oldestKey = nsMap.keys().next().value;
    if (!oldestKey) break;
    const oldestEl = nsMap.get(oldestKey);
    nsMap.delete(oldestKey);
    if (oldestEl === activeModalEl) {
      activeModalEl = null;
      activeModalOptions = null;
    }
    if (oldestEl && oldestEl.parentNode) {
      oldestEl.parentNode.removeChild(oldestEl);
    }
  }
}

export function isPdfModalOpen() {
  return Boolean(activeModalEl && !activeModalEl.classList.contains('hidden'));
}

export function closeActivePdfModal() {
  if (activeModalEl) {
    activeModalEl.classList.add('hidden');
  }
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('bht-vlab-pdf-open');
  }
  activeModalEl = null;
  activeModalOptions = null;
}

export function clearDrivePdfModalCache(namespace = '') {
  closeActivePdfModal();
  if (namespace) {
    const nsMap = cachedModalsByNamespace.get(String(namespace));
    if (nsMap) {
      nsMap.forEach((el) => {
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
      nsMap.clear();
    }
    return;
  }
  cachedModalsByNamespace.forEach((nsMap) => {
    nsMap.forEach((el) => {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
    nsMap.clear();
  });
}

function ensureGlobalKeydown() {
  if (keydownBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  keydownBound = true;
  document.addEventListener('keydown', (ev) => {
    if (!isPdfModalOpen()) return;
    if (ev.key === 'Escape') {
      closeActivePdfModal();
    }
  });
}

function syncNavButtons(modalEl, options) {
  const prevBtn = modalEl.querySelector('.js-vlab-pdf-prev');
  const nextBtn = modalEl.querySelector('.js-vlab-pdf-next');
  const subEl = modalEl.querySelector('.js-vlab-pdf-subtitle');
  const titleEl = modalEl.querySelector('.js-vlab-pdf-title');
  const openLinkEl = modalEl.querySelector('.js-vlab-pdf-open-link');

  if (titleEl) titleEl.textContent = options.title || 'Tài liệu PDF';
  if (subEl) {
    if (options.subtitle) {
      subEl.textContent = options.subtitle;
      subEl.classList.remove('hidden');
    } else {
      subEl.textContent = '';
      subEl.classList.add('hidden');
    }
  }
  if (openLinkEl && options.openUrl) {
    openLinkEl.setAttribute('href', options.openUrl);
  }
  if (prevBtn) {
    if (typeof options.onPrev === 'function') {
      prevBtn.classList.remove('hidden');
      prevBtn.disabled = false;
      const span = prevBtn.querySelector('span');
      if (span) span.textContent = options.prevLabel || 'Tập trước';
    } else if (options.variant === 'comic') {
      prevBtn.classList.remove('hidden');
      prevBtn.disabled = true;
      const span = prevBtn.querySelector('span');
      if (span) span.textContent = 'Đầu bộ';
    } else {
      prevBtn.classList.add('hidden');
    }
  }
  if (nextBtn) {
    if (typeof options.onNext === 'function') {
      nextBtn.classList.remove('hidden');
      nextBtn.disabled = false;
      const span = nextBtn.querySelector('span');
      if (span) span.textContent = options.nextLabel || 'Tập sau';
    } else if (options.variant === 'comic') {
      nextBtn.classList.remove('hidden');
      nextBtn.disabled = true;
      const span = nextBtn.querySelector('span');
      if (span) span.textContent = 'Hết tập';
    } else {
      nextBtn.classList.add('hidden');
    }
  }
}

/**
 * Mở Modal xem PDF Google Drive chống lag (giữ sống iframe, LRU cache, khóa cuộn nền)
 * @param {Object} options
 * @param {string} options.url
 * @param {string} [options.title]
 * @param {string} [options.subtitle]
 * @param {string} [options.namespace='default']
 * @param {number} [options.maxCache=3]
 * @param {string} [options.prevLabel]
 * @param {string} [options.nextLabel]
 * @param {Function} [options.onPrev]
 * @param {Function} [options.onNext]
 * @returns {HTMLElement|null}
 */
export function openDrivePdfModal(options = {}) {
  if (typeof document === 'undefined' || !document.body) return null;
  const pdfUrls = resolveDrivePdfUrls(options.url || '');
  if (!pdfUrls) return null;

  ensureGlobalKeydown();

  const namespace = String(options.namespace || 'default');
  const variant = options.variant || (namespace === 'comics' ? 'comic' : 'doc');
  const nsMap = getNamespaceMap(namespace);

  if (activeModalEl && !activeModalEl.classList.contains('hidden')) {
    activeModalEl.classList.add('hidden');
  }

  const mergedOpts = {
    ...options,
    variant,
    openUrl: pdfUrls.openUrl,
    previewUrl: pdfUrls.previewUrl
  };

  let modalEl = nsMap.get(pdfUrls.previewUrl);
  if (modalEl && document.body.contains(modalEl)) {
    // Refresh LRU order
    nsMap.delete(pdfUrls.previewUrl);
    nsMap.set(pdfUrls.previewUrl, modalEl);
    activeModalEl = modalEl;
    activeModalOptions = mergedOpts;
    syncNavButtons(modalEl, mergedOpts);
    const loadingEl = modalEl.querySelector('.js-comic-pdf-loading');
    if (loadingEl) loadingEl.classList.add('hidden');
    modalEl.classList.remove('hidden');
    document.body.classList.add('bht-vlab-pdf-open');
    return modalEl;
  }

  modalEl = document.createElement('div');
  if (variant === 'comic') {
    modalEl.className = 'bht-comic-pdf-backdrop';
    modalEl.innerHTML = `
      <div class="bht-comic-pdf-panel" role="dialog" aria-modal="true" aria-label="${escapeHTML(options.title || 'Trình đọc truyện')}">
        <div class="bht-comic-reader-header">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <i class="fa-solid fa-book-open-reader text-amber-400 shrink-0"></i>
            <div class="min-w-0">
              <span class="block font-bold text-sm text-white truncate js-vlab-pdf-title">${escapeHTML(options.title || 'Đọc truyện')}</span>
              <span class="block text-[11px] text-slate-300 truncate js-vlab-pdf-subtitle ${options.subtitle ? '' : 'hidden'}">${escapeHTML(options.subtitle || '')}</span>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <a href="${escapeHTML(pdfUrls.openUrl)}" target="_blank" rel="noopener noreferrer" class="bht-btn bht-btn-ghost bht-btn-xs text-slate-300 hover:text-white js-vlab-pdf-open-link" title="Mở ngoài trình duyệt (nếu lỗi trên Zalo)">
              <i class="fa-solid fa-arrow-up-right-from-square text-xs"></i>
            </a>
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs text-white js-vlab-pdf-close" aria-label="Đóng trình đọc">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="bht-comic-pdf-stage">
          <div class="bht-comic-pdf-loading js-comic-pdf-loading">
            <i class="fa-solid fa-book-open fa-bounce text-2xl text-amber-400 mb-2"></i>
            <p class="text-xs font-medium text-slate-200">Đang mở trang truyện...</p>
          </div>
          <div class="bht-comic-pdf-popout-mask" aria-hidden="true"></div>
          <iframe src="${escapeHTML(pdfUrls.previewUrl)}" class="bht-comic-pdf-iframe js-comic-pdf-iframe" title="${escapeHTML(options.title || 'Trình đọc truyện')}"></iframe>
        </div>
        <div class="bht-comic-reader-footer">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-pdf-prev" title="Chuyển tập trước">
            <i class="fa-solid fa-chevron-left text-[10px]"></i>
            <span>Tập trước</span>
          </button>
          <span class="text-[11px] text-slate-400 hidden sm:inline">Vuốt lên xuống để đọc liền mạch</span>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-pdf-next" title="Chuyển tập sau">
            <span>Tập sau</span>
            <i class="fa-solid fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      </div>
    `;
    const iframeEl = modalEl.querySelector('.js-comic-pdf-iframe');
    const loadingEl = modalEl.querySelector('.js-comic-pdf-loading');
    if (iframeEl && loadingEl) {
      iframeEl.addEventListener('load', () => {
        loadingEl.classList.add('hidden');
      });
    }
  } else {
    modalEl.className = 'bht-vlab-pdf-backdrop';
    modalEl.innerHTML = `
      <div class="bht-vlab-pdf-panel" role="dialog" aria-modal="true" aria-label="${escapeHTML(options.title || 'Trình xem PDF')}">
        <div class="bht-scene-detail-head shrink-0 gap-2">
          <div class="flex items-center gap-2 min-w-0 flex-1">
            <i class="fa-solid fa-file-pdf text-rose-500 shrink-0"></i>
            <div class="min-w-0">
              <span class="block font-bold text-sm text-ink truncate js-vlab-pdf-title">${escapeHTML(options.title || 'Tài liệu PDF')}</span>
              <span class="block text-[11px] text-ink-muted truncate js-vlab-pdf-subtitle ${options.subtitle ? '' : 'hidden'}">${escapeHTML(options.subtitle || '')}</span>
            </div>
          </div>
          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-pdf-prev hidden" title="Chuyển tập trước">
              <i class="fa-solid fa-chevron-left text-[10px]"></i>
              <span class="hidden sm:inline">Tập trước</span>
            </button>
            <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-pdf-next hidden" title="Chuyển tập sau">
              <span class="hidden sm:inline">Tập sau</span>
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
            <a href="${escapeHTML(pdfUrls.openUrl)}" target="_blank" rel="noopener noreferrer" class="bht-btn bht-btn-secondary bht-btn-xs js-vlab-pdf-open-link">
              <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
              <span class="hidden sm:inline">Mở tab mới</span>
            </a>
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs js-vlab-pdf-close" aria-label="Đóng tài liệu">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <iframe src="${escapeHTML(pdfUrls.previewUrl)}" class="w-full flex-1 border-0 bg-white" title="${escapeHTML(options.title || 'Tài liệu PDF')}"></iframe>
      </div>
    `;
  }

  modalEl.addEventListener('click', (ev) => {
    const target = ev.target;
    if (target === modalEl || (target && target.closest && target.closest('.js-vlab-pdf-close'))) {
      closeActivePdfModal();
      return;
    }
    if (target && target.closest && target.closest('.js-vlab-pdf-prev')) {
      if (activeModalOptions && typeof activeModalOptions.onPrev === 'function') {
        activeModalOptions.onPrev();
      }
      return;
    }
    if (target && target.closest && target.closest('.js-vlab-pdf-next')) {
      if (activeModalOptions && typeof activeModalOptions.onNext === 'function') {
        activeModalOptions.onNext();
      }
    }
  });

  nsMap.set(pdfUrls.previewUrl, modalEl);
  document.body.appendChild(modalEl);
  enforceLruLimit(nsMap, options.maxCache ?? 3);

  activeModalEl = modalEl;
  activeModalOptions = mergedOpts;
  syncNavButtons(modalEl, mergedOpts);
  document.body.classList.add('bht-vlab-pdf-open');
  return modalEl;
}
