// ====================================================================
// CONTROLLER TAB TRUYỆN TRANH THÀNH VIÊN (MEMBER COMICS & UNIFIED READER)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { callApi } from '../../services/api.js';
import { ensureStylesheetLoaded } from '../../services/viewLoader.js';
import { appState, showToast, isIdEqual, escapeHtml } from '../ui.js';
import { sanitizeUrl } from '../../utils/dom.js';
import { renderCardSkeleton } from '../templates.js';
import {
  renderMemberComicsCatalog,
  renderMemberComicDetail
} from '../templates/comicTemplates.js';
import {
  extractDriveFileId,
  resolveDriveImageUrl,
  resolveDriveThumbnailUrl,
  acquireCachedDrivePdfIframe,
  closeActivePdfModal
} from '../pdfViewerModal.js';

const COMIC_PROGRESS_KEY = 'bht_comics_progress_v1';
const COMIC_THEME_KEY = 'bht_comic_reader_theme';

let _seriesList = [];
let _chaptersList = [];
let _loadedOnce = false;
let _selectedSeriesId = null;
let _filterState = { topic: 'ALL', keyword: '' };
let _searchDebounceTimer = null;
let _comicManifestCache = null;
let _pageLoadToken = 0;
let _pageObserver = null;

async function fetchComicManifest() {
  if (_comicManifestCache) return _comicManifestCache;
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch('./assets/comics/manifest.json', { cache: 'default' });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && json.chapters && typeof json.chapters === 'object') {
      _comicManifestCache = json;
      return json;
    }
  } catch (_) {}
  return null;
}

function mergeManifestIntoCatalog(seriesList, chaptersList, manifest) {
  if (!manifest || !manifest.chapters) return;
  const slugBySeriesId = new Map();
  (seriesList || []).forEach((s) => {
    if (s && s.id != null && s.slug) slugBySeriesId.set(String(s.id), String(s.slug).trim());
  });

  const firstPageBySeriesId = new Map();
  (chaptersList || []).forEach((chap) => {
    if (!chap) return;
    // Nếu tập đã có ảnh từ Cloudflare R2 / CDN ngoài (không phải Google Drive), giữ nguyên không ghi đè bằng manifest cũ
    const firstExistingUrl = String((Array.isArray(chap.pages) && chap.pages[0]?.url) || '').trim();
    const hasCustomR2OrCdn = chap.source_type === 'images'
      && /^https?:\/\//i.test(firstExistingUrl)
      && !/drive\.google\.com|googleusercontent\.com/i.test(firstExistingUrl);
    if (hasCustomR2OrCdn) return;

    const slug = slugBySeriesId.get(String(chap.series_id));
    if (!slug) return;
    const key = `${slug}#${Number(chap.chapter_number) || 1}`;
    const entry = manifest.chapters[key];
    if (entry && Array.isArray(entry.pages) && entry.pages.length > 0) {
      chap.source_type = 'images';
      chap.pages = entry.pages;
      chap.page_count = entry.page_count || entry.pages.length;
      if ((Number(chap.chapter_number) || 1) === 1 && entry.pages[0]?.url) {
        firstPageBySeriesId.set(String(chap.series_id), entry.pages[0].url);
      }
    }
  });

  (seriesList || []).forEach((s) => {
    if (!s) return;
    const localCover = firstPageBySeriesId.get(String(s.id));
    if (localCover && (!s.cover_url || /drive\.google\.com|googleusercontent\.com/i.test(String(s.cover_url)))) {
      s.cover_url = localCover;
    }
  });
}

// Unified Reader state
let _readerModalEl = null;
let _readerKeyBound = false;
let _readerState = {
  series: null,
  chapter: null,
  seriesChapters: [],
  mode: 'vertical', // 'vertical' | 'paged'
  zoom: 100,        // 100 | 125 | 150
  pageIndex: 0,
  sidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  theme: ''         // '' (theo web) | 'light' | 'dark'
};

// ====================================================================
// TIẾN ĐỘ ĐỌC LOCALSTORAGE (ĐÁNH DẤU ĐÃ ĐỌC & TẬP ĐANG ĐỌC)
// ====================================================================

export function loadComicProgress() {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
      return { readIds: [], lastBySeries: {} };
    }
    const raw = localStorage.getItem(COMIC_PROGRESS_KEY);
    if (!raw) return { readIds: [], lastBySeries: {} };
    const parsed = JSON.parse(raw);
    return {
      readIds: Array.isArray(parsed?.readIds) ? parsed.readIds : [],
      lastBySeries: (parsed?.lastBySeries && typeof parsed.lastBySeries === 'object') ? parsed.lastBySeries : {}
    };
  } catch (_) {
    return { readIds: [], lastBySeries: {} };
  }
}

function saveComicProgress(progress) {
  try {
    if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') return;
    localStorage.setItem(COMIC_PROGRESS_KEY, JSON.stringify(progress));
  } catch (_) {}
}

export function isChapterRead(chapterId) {
  const prog = loadComicProgress();
  return prog.readIds.some(id => String(id) === String(chapterId));
}

export function markChapterRead(chapterId) {
  if (chapterId == null) return;
  const prog = loadComicProgress();
  if (!prog.readIds.some(id => String(id) === String(chapterId))) {
    prog.readIds.push(chapterId);
    saveComicProgress(prog);
  }
}

export function toggleChapterRead(chapterId) {
  if (chapterId == null) return false;
  const prog = loadComicProgress();
  const exists = prog.readIds.some(id => String(id) === String(chapterId));
  prog.readIds = exists
    ? prog.readIds.filter(id => String(id) !== String(chapterId))
    : [...prog.readIds, chapterId];
  saveComicProgress(prog);
  return !exists;
}

function recordLastReadChapter(seriesId, chapterId) {
  if (seriesId == null || chapterId == null) return;
  const prog = loadComicProgress();
  prog.lastBySeries[String(seriesId)] = chapterId;
  saveComicProgress(prog);
}

// ====================================================================
// DANH SÁCH TRUYỆN & CHI TIẾT BỘ
// ====================================================================

function bindCoverFallbacks(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll('.js-comic-cover-img').forEach((img) => {
    if (img.dataset.boundFallback === '1') return;
    img.dataset.boundFallback = '1';
    img.addEventListener('error', () => {
      const fb = img.getAttribute('data-fallback-src');
      if (fb && img.dataset.triedFallback !== '1') {
        img.dataset.triedFallback = '1';
        img.src = fb;
        return;
      }
      img.classList.add('hidden');
      const box = img.closest('.bht-comic-cover-box');
      const fallbackEl = box ? box.querySelector('.js-comic-cover-fallback') : null;
      if (fallbackEl) fallbackEl.classList.remove('hidden');
    });
  });
}

function bindSearchInput(rootEl) {
  const input = rootEl ? rootEl.querySelector('#member-comics-search') : null;
  if (!input || input.dataset.boundSearch === '1') return;
  input.dataset.boundSearch = '1';
  input.addEventListener('input', () => {
    const val = input.value || '';
    clearTimeout(_searchDebounceTimer);
    _searchDebounceTimer = setTimeout(() => {
      _filterState.keyword = val;
      renderComicsView();
      const refocused = document.getElementById('member-comics-search');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(val.length, val.length);
      }
    }, 180);
  });
}

function renderComicsView() {
  const root = document.getElementById('member-comics-root');
  if (!root) return;
  const progressState = loadComicProgress();

  if (_selectedSeriesId) {
    const series = _seriesList.find(s => isIdEqual(s.id, _selectedSeriesId));
    if (series) {
      const chaps = _chaptersList.filter(c => isIdEqual(c.series_id, series.id));
      root.innerHTML = renderMemberComicDetail(series, chaps, progressState);
      bindCoverFallbacks(root);
      return;
    }
    _selectedSeriesId = null;
  }

  root.innerHTML = renderMemberComicsCatalog(_seriesList, _chaptersList, _filterState, progressState);
  bindCoverFallbacks(root);
  bindSearchInput(root);
}

/**
 * Nạp dữ liệu & hiển thị Tab Truyện Tranh Thành viên
 * @param {boolean} forceRefresh
 */
export async function renderMemberComicsTab(forceRefresh = false) {
  ensureStylesheetLoaded('css/comics.css');
  const root = document.getElementById('member-comics-root');
  if (!root) return;

  if (!_loadedOnce || forceRefresh) {
    root.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${renderCardSkeleton(3)}</div>`;
    try {
      const [res, manifest] = await Promise.all([
        callApi('getComicCatalog', {}, { skipCache: forceRefresh }),
        fetchComicManifest()
      ]);
      if (res && res.success && res.data) {
        _seriesList = Array.isArray(res.data.series) ? res.data.series : [];
        _chaptersList = Array.isArray(res.data.chapters) ? res.data.chapters : [];
        mergeManifestIntoCatalog(_seriesList, _chaptersList, manifest);
        appState.comicSeries = _seriesList;
        appState.comicChapters = _chaptersList;
        _loadedOnce = true;
      } else {
        showToast((res && res.message) || 'Không tải được thư viện truyện tranh.', 'error');
      }
    } catch (err) {
      showToast('Lỗi kết nối khi tải truyện tranh.', 'error');
    }
  }

  renderComicsView();
}

export function filterMemberComicsByTopic(topic) {
  _filterState.topic = String(topic || 'ALL').trim() || 'ALL';
  renderComicsView();
}

export function openMemberComicSeries(seriesId) {
  _selectedSeriesId = seriesId;
  renderComicsView();
  const root = document.getElementById('member-comics-root');
  if (root && typeof root.scrollIntoView === 'function') {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export function backToMemberComicsList() {
  _selectedSeriesId = null;
  renderComicsView();
}

// ====================================================================
// TRÌNH ĐỌC TRUYỆN HỢP NHẤT (PDF + ẢNH, SÁNG ẤM/TỐI, SIDEBAR TẬP)
// ====================================================================

function getEffectiveReaderDark() {
  if (_readerState.theme === 'dark') return true;
  if (_readerState.theme === 'light') return false;
  try {
    const saved = localStorage.getItem(COMIC_THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch (_) {}
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

function getPageUrls(page) {
  const rawUrl = String(page?.url || '').trim();
  if (rawUrl && !/drive\.google\.com|googleusercontent\.com/i.test(rawUrl) && /^(https?:\/\/|\.\/|\/)/i.test(rawUrl)) {
    const safe = sanitizeUrl(rawUrl) || '';
    return { primary: safe, fallback: '' };
  }
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const width = isMobile ? 900 : 1400;
  const fid = page?.file_id || extractDriveFileId(rawUrl);
  if (fid) {
    return {
      primary: resolveDriveImageUrl(fid, width),
      fallback: resolveDriveThumbnailUrl(fid, width)
    };
  }
  const safe = sanitizeUrl(rawUrl) || '';
  return { primary: safe, fallback: '' };
}

function preloadUpcomingPages(pages, currentIndex) {
  if (typeof Image === 'undefined' || !Array.isArray(pages)) return;
  [currentIndex + 1, currentIndex + 2].forEach((idx) => {
    if (idx >= 0 && idx < pages.length) {
      const { primary } = getPageUrls(pages[idx]);
      if (primary) {
        const img = new Image();
        img.src = primary;
      }
    }
  });
}

function cleanupPageLoader() {
  _pageLoadToken += 1;
  if (_pageObserver) {
    _pageObserver.disconnect();
    _pageObserver = null;
  }
}

function closeUnifiedReader() {
  cleanupPageLoader();
  if (_readerModalEl) _readerModalEl.classList.add('hidden');
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('bht-vlab-pdf-open');
  }
  renderComicsView();
}

function ensureUnifiedReaderModal() {
  if (_readerModalEl && document.body.contains(_readerModalEl)) return _readerModalEl;

  _readerModalEl = document.createElement('div');
  _readerModalEl.className = 'bht-comic-reader-backdrop hidden';
  _readerModalEl.innerHTML = `
    <div class="bht-comic-reader-header">
      <div class="flex items-center gap-2 min-w-0 flex-1">
        <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs shrink-0 js-cr-toggle-sidebar" title="Mở/thu gọn danh sách tập">
          <i class="fa-solid fa-bars-staggered"></i>
          <span class="hidden sm:inline ml-1 js-cr-toc-label">Mục lục</span>
        </button>
        <div class="min-w-0">
          <p class="text-xs sm:text-sm font-bold truncate js-cr-title"></p>
          <p class="text-[11px] truncate js-cr-subtitle" style="color:var(--cr-muted)"></p>
        </div>
      </div>
      <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-cr-mode hidden" title="Đổi chế độ đọc">
          <i class="fa-solid fa-arrows-up-down mr-1"></i><span class="hidden sm:inline">Cuộn dọc</span>
        </button>
        <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-cr-zoom hidden" title="Phóng to">100%</button>
        <a href="#" target="_blank" rel="noopener noreferrer" class="bht-btn bht-btn-ghost bht-btn-xs js-cr-open-ext hidden" title="Mở ngoài trình duyệt (dự phòng cho Zalo)">
          <i class="fa-solid fa-arrow-up-right-from-square text-xs"></i>
        </a>
        <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs js-cr-theme" title="Đổi nền Sáng / Tối">
          <i class="fa-solid fa-moon"></i>
        </button>
        <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs js-cr-close" aria-label="Đóng trình đọc">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    </div>

    <div class="bht-comic-reader-body">
      <aside class="bht-comic-sidebar js-cr-sidebar">
        <div class="px-3 py-2.5 border-b" style="border-color:var(--cr-border)">
          <p class="text-xs font-bold truncate js-cr-series-name"></p>
          <p class="text-[11px] mt-0.5 js-cr-series-prog" style="color:var(--cr-muted)"></p>
        </div>
        <div class="bht-comic-sidebar-list js-cr-sidebar-list"></div>
      </aside>
      <div class="bht-comic-drawer-backdrop hidden js-cr-drawer-backdrop"></div>

      <div class="bht-comic-reader-main">
        <div class="bht-comic-reader-stage hidden js-cr-img-stage">
          <div class="bht-comic-reader-pages js-cr-pages"></div>
        </div>
        <div class="bht-comic-pdf-stage hidden js-cr-pdf-stage">
          <div class="bht-comic-pdf-loading js-comic-pdf-loading">
            <i class="fa-solid fa-book-open fa-bounce text-2xl text-accent mb-2"></i>
            <p class="text-xs font-medium" style="color:var(--cr-muted)">Đang mở trang truyện...</p>
          </div>
          <div class="bht-comic-pdf-popout-mask" aria-hidden="true"></div>
          <div class="w-full h-full js-cr-pdf-slot"></div>
        </div>

        <div class="bht-comic-reader-footer">
          <div class="bht-comic-reader-footer-inner">
            <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-cr-prev-chap">
              <i class="fa-solid fa-chevron-left mr-1"></i><span>Tập trước</span>
            </button>
            <div class="flex items-center gap-2">
              <div class="flex items-center gap-1.5 js-cr-paged-controls hidden">
                <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-cr-prev-page" aria-label="Trang trước">
                  <i class="fa-solid fa-arrow-left"></i>
                </button>
                <span class="text-xs font-mono js-cr-page-counter">1 / 1</span>
                <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-cr-next-page" aria-label="Trang sau">
                  <i class="fa-solid fa-arrow-right"></i>
                </button>
              </div>
              <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs bht-comic-btn-read-done js-cr-mark-done">
                <i class="fa-regular fa-circle-check mr-1"></i><span>Đã đọc xong</span>
              </button>
            </div>
            <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-cr-next-chap">
              <span>Tập sau</span><i class="fa-solid fa-chevron-right ml-1"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  _readerModalEl.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!t || !t.closest) return;

    if (t.closest('.js-cr-close')) {
      closeUnifiedReader();
      return;
    }
    if (t.closest('.js-cr-toggle-sidebar')) {
      _readerState.sidebarOpen = !_readerState.sidebarOpen;
      syncReaderSidebarUi();
      return;
    }
    if (t.closest('.js-cr-drawer-backdrop')) {
      _readerState.sidebarOpen = false;
      syncReaderSidebarUi();
      return;
    }
    const chapBtn = t.closest('.js-cr-select-chap');
    if (chapBtn) {
      const targetId = chapBtn.getAttribute('data-chap-id');
      const target = (_readerState.seriesChapters || []).find(c => isIdEqual(c.id, targetId));
      if (target) {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          _readerState.sidebarOpen = false;
        }
        openComicChapterReader(target, _readerState.seriesChapters, _readerState.series);
      }
      return;
    }
    if (t.closest('.js-cr-theme')) {
      const nextDark = !getEffectiveReaderDark();
      _readerState.theme = nextDark ? 'dark' : 'light';
      try { localStorage.setItem(COMIC_THEME_KEY, _readerState.theme); } catch (_) {}
      syncReaderThemeUi();
      return;
    }
    if (t.closest('.js-cr-mark-done')) {
      if (_readerState.chapter) {
        const nowDone = toggleChapterRead(_readerState.chapter.id);
        syncReaderProgressUi();
        renderComicsView();
        showToast(nowDone ? 'Đã đánh dấu hoàn thành tập này!' : 'Đã bỏ đánh dấu hoàn thành.', 'success');
      }
      return;
    }
    if (t.closest('.js-cr-mode')) {
      _readerState.mode = _readerState.mode === 'vertical' ? 'paged' : 'vertical';
      _readerState.pageIndex = 0;
      renderUnifiedReaderContent();
      return;
    }
    if (t.closest('.js-cr-zoom')) {
      _readerState.zoom = _readerState.zoom === 100 ? 125 : (_readerState.zoom === 125 ? 150 : 100);
      renderUnifiedReaderContent();
      return;
    }
    if (t.closest('.js-cr-prev-page')) {
      if (_readerState.pageIndex > 0) {
        _readerState.pageIndex -= 1;
        renderUnifiedReaderContent();
      }
      return;
    }
    if (t.closest('.js-cr-next-page')) {
      const total = (_readerState.chapter?.pages || []).length;
      if (_readerState.pageIndex < total - 1) {
        _readerState.pageIndex += 1;
        renderUnifiedReaderContent();
      }
      return;
    }
    if (t.closest('.js-cr-prev-chap')) {
      stepChapterInReader(-1, false);
      return;
    }
    if (t.closest('.js-cr-next-chap')) {
      stepChapterInReader(1, true);
    }
  });

  if (!_readerKeyBound) {
    _readerKeyBound = true;
    document.addEventListener('keydown', (ev) => {
      if (!_readerModalEl || _readerModalEl.classList.contains('hidden')) return;
      if (ev.key === 'Escape') {
        closeUnifiedReader();
        return;
      }
      if (_readerState.chapter?.source_type === 'images' && _readerState.mode === 'paged') {
        const total = (_readerState.chapter?.pages || []).length;
        if (ev.key === 'ArrowLeft' && _readerState.pageIndex > 0) {
          _readerState.pageIndex -= 1;
          renderUnifiedReaderContent();
        } else if (ev.key === 'ArrowRight' && _readerState.pageIndex < total - 1) {
          _readerState.pageIndex += 1;
          renderUnifiedReaderContent();
        }
      }
    });
  }

  document.body.appendChild(_readerModalEl);
  return _readerModalEl;
}

function syncReaderThemeUi() {
  if (!_readerModalEl) return;
  const isDark = getEffectiveReaderDark();
  _readerModalEl.classList.toggle('is-dark', isDark);
  const themeBtn = _readerModalEl.querySelector('.js-cr-theme');
  if (themeBtn) {
    themeBtn.innerHTML = isDark
      ? '<i class="fa-solid fa-sun text-amber-400"></i>'
      : '<i class="fa-solid fa-moon"></i>';
  }
}

function syncReaderSidebarUi() {
  if (!_readerModalEl) return;
  const sidebarEl = _readerModalEl.querySelector('.js-cr-sidebar');
  const backdropEl = _readerModalEl.querySelector('.js-cr-drawer-backdrop');
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
  if (sidebarEl) sidebarEl.classList.toggle('is-collapsed', !_readerState.sidebarOpen);
  if (backdropEl) backdropEl.classList.toggle('hidden', !(_readerState.sidebarOpen && isMobile));
}

function syncReaderProgressUi() {
  if (!_readerModalEl || !_readerState.chapter) return;
  const list = _readerState.seriesChapters || [];
  const prog = loadComicProgress();
  const readSet = new Set(prog.readIds.map(id => String(id)));
  const readCount = list.filter(c => readSet.has(String(c.id))).length;

  const seriesNameEl = _readerModalEl.querySelector('.js-cr-series-name');
  const seriesProgEl = _readerModalEl.querySelector('.js-cr-series-prog');
  const listEl = _readerModalEl.querySelector('.js-cr-sidebar-list');
  const markBtn = _readerModalEl.querySelector('.js-cr-mark-done');
  const tocLabel = _readerModalEl.querySelector('.js-cr-toc-label');

  if (seriesNameEl) seriesNameEl.textContent = _readerState.series?.title || 'Danh sách tập';
  if (seriesProgEl) seriesProgEl.textContent = `Đã đọc ${readCount}/${list.length} tập`;
  if (tocLabel) tocLabel.textContent = `Mục lục (${readCount}/${list.length})`;

  const isDone = readSet.has(String(_readerState.chapter.id));
  if (markBtn) {
    markBtn.classList.toggle('is-done', isDone);
    markBtn.innerHTML = isDone
      ? '<i class="fa-solid fa-circle-check mr-1"></i><span>Đã đọc xong</span>'
      : '<i class="fa-regular fa-circle-check mr-1"></i><span>Đánh dấu đã đọc</span>';
  }

  if (listEl) {
    listEl.innerHTML = list.map((c) => {
      const active = isIdEqual(c.id, _readerState.chapter.id);
      const done = readSet.has(String(c.id));
      return `
        <button type="button" data-chap-id="${escapeHtml(String(c.id))}" class="bht-comic-chap-btn js-cr-select-chap ${active ? 'is-active' : ''}">
          <span class="mt-0.5 text-xs shrink-0 ${done ? 'text-emerald-600' : ''}" style="${done ? '' : 'color:var(--cr-muted)'}">
            <i class="fa-${done ? 'solid fa-circle-check' : 'regular fa-circle'}"></i>
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-bold truncate">Tập ${Number(c.chapter_number) || 1}</p>
            <p class="text-[11px] line-clamp-2" style="color:var(--cr-muted)">${escapeHtml(c.title)}</p>
          </div>
        </button>
      `;
    }).join('');
  }
}

function stepChapterInReader(delta, markCurrentDone = false) {
  const list = _readerState.seriesChapters || [];
  const cur = _readerState.chapter;
  if (!cur || list.length === 0) return;
  if (markCurrentDone) {
    markChapterRead(cur.id);
    renderComicsView();
  }
  const idx = list.findIndex(c => isIdEqual(c.id, cur.id));
  const target = idx >= 0 ? list[idx + delta] : null;
  if (!target) return;
  openComicChapterReader(target, list, _readerState.series);
}

function renderUnifiedReaderContent() {
  const modal = ensureUnifiedReaderModal();
  const chap = _readerState.chapter;
  if (!chap) return;
  const list = _readerState.seriesChapters || [];
  const idx = list.findIndex(c => isIdEqual(c.id, chap.id));
  const isImages = chap.source_type === 'images';

  syncReaderThemeUi();
  syncReaderSidebarUi();
  syncReaderProgressUi();

  const titleEl = modal.querySelector('.js-cr-title');
  const subEl = modal.querySelector('.js-cr-subtitle');
  const modeBtn = modal.querySelector('.js-cr-mode');
  const zoomBtn = modal.querySelector('.js-cr-zoom');
  const extLink = modal.querySelector('.js-cr-open-ext');
  const imgStage = modal.querySelector('.js-cr-img-stage');
  const pdfStage = modal.querySelector('.js-cr-pdf-stage');
  const pagedControls = modal.querySelector('.js-cr-paged-controls');
  const pageCounter = modal.querySelector('.js-cr-page-counter');
  const prevChapBtn = modal.querySelector('.js-cr-prev-chap');
  const nextChapBtn = modal.querySelector('.js-cr-next-chap');

  if (titleEl) titleEl.textContent = `Tập ${chap.chapter_number}: ${chap.title}`;
  if (subEl) subEl.textContent = chap.summary || (_readerState.series?.title || '');

  if (isImages) {
    const pages = Array.isArray(chap.pages) ? chap.pages : [];
    if (modeBtn) {
      modeBtn.classList.remove('hidden');
      modeBtn.innerHTML = _readerState.mode === 'vertical'
        ? '<i class="fa-solid fa-arrows-up-down mr-1"></i><span class="hidden sm:inline">Cuộn dọc</span>'
        : '<i class="fa-solid fa-book-open mr-1"></i><span class="hidden sm:inline">Lật trang</span>';
    }
    if (zoomBtn) {
      zoomBtn.classList.remove('hidden');
      zoomBtn.textContent = `${_readerState.zoom}%`;
    }
    if (extLink) extLink.classList.add('hidden');
    if (pdfStage) pdfStage.classList.add('hidden');
    if (imgStage) imgStage.classList.remove('hidden');

    const pagesBox = modal.querySelector('.js-cr-pages');
    if (pagesBox) {
      pagesBox.className = `bht-comic-reader-pages js-cr-pages${_readerState.zoom === 125 ? ' zoom-125' : (_readerState.zoom === 150 ? ' zoom-150' : '')}`;
      if (_readerState.mode === 'paged') {
        cleanupPageLoader();
        const visiblePages = pages[_readerState.pageIndex]
          ? [{ page: pages[_readerState.pageIndex], num: _readerState.pageIndex + 1 }]
          : [];
        pagesBox.innerHTML = visiblePages.map(({ page, num }) => {
          const urls = getPageUrls(page);
          const ratio = (page?.w && page?.h) ? `${page.w}/${page.h}` : '3/4';
          return `
            <div class="bht-comic-page-frame is-loading" style="aspect-ratio:${ratio};">
              <img
                src="${escapeHtml(urls.primary)}"
                alt="Trang ${num}"
                fetchpriority="high"
                decoding="async"
                referrerpolicy="no-referrer"
                class="bht-comic-page-img js-cr-page-img"
                ${urls.fallback ? `data-fallback-src="${escapeHtml(urls.fallback)}"` : ''}
              />
            </div>
          `;
        }).join('');

        pagesBox.querySelectorAll('.js-cr-page-img').forEach((img) => {
          const markLoaded = () => {
            img.classList.add('is-loaded');
            const frame = img.closest('.bht-comic-page-frame');
            if (frame) {
              frame.classList.remove('is-loading');
              frame.style.aspectRatio = '';
            }
          };
          if (img.complete && img.naturalWidth > 0) {
            markLoaded();
          } else {
            img.addEventListener('load', markLoaded, { once: true });
          }
          img.addEventListener('error', () => {
            const fb = img.getAttribute('data-fallback-src');
            if (fb && img.dataset.triedFallback !== '1') {
              img.dataset.triedFallback = '1';
              img.src = fb;
              return;
            }
            markLoaded();
          });
        });
      } else {
        cleanupPageLoader();
        const token = _pageLoadToken;
        pagesBox.innerHTML = pages.map((page, i) => {
          const num = i + 1;
          const urls = getPageUrls(page);
          const ratio = (page?.w && page?.h) ? `${page.w}/${page.h}` : '3/4';
          return `
            <div class="bht-comic-page-frame is-loading" data-page-idx="${i}" style="aspect-ratio:${ratio};">
              <img
                data-src="${escapeHtml(urls.primary)}"
                alt="Trang ${num}"
                ${num <= 2 ? 'fetchpriority="high"' : ''}
                decoding="async"
                referrerpolicy="no-referrer"
                class="bht-comic-page-img js-cr-page-img"
                ${urls.fallback ? `data-fallback-src="${escapeHtml(urls.fallback)}"` : ''}
              />
            </div>
          `;
        }).join('');

        const imgs = Array.from(pagesBox.querySelectorAll('.js-cr-page-img'));
        const pendingQueue = imgs.map((_, idx) => idx);
        const started = new Set();
        const done = new Set();
        let activeCount = 0;
        const MAX_CONCURRENT = 2;

        const finishImg = (idx, img) => {
          if (done.has(idx)) return;
          done.add(idx);
          activeCount = Math.max(0, activeCount - 1);
          img.classList.add('is-loaded');
          const frame = img.closest('.bht-comic-page-frame');
          if (frame) {
            frame.classList.remove('is-loading');
            frame.style.aspectRatio = '';
          }
          if (token === _pageLoadToken) pumpQueue();
        };

        const startLoad = (idx) => {
          if (token !== _pageLoadToken || started.has(idx)) return;
          const img = imgs[idx];
          if (!img) return;
          const src = img.getAttribute('data-src');
          if (!src) {
            done.add(idx);
            return;
          }
          started.add(idx);
          activeCount += 1;
          img.addEventListener('load', () => finishImg(idx, img), { once: true });
          img.addEventListener('error', () => {
            const fb = img.getAttribute('data-fallback-src');
            if (fb && img.dataset.triedFallback !== '1') {
              img.dataset.triedFallback = '1';
              img.src = fb;
              return;
            }
            finishImg(idx, img);
          });
          img.src = src;
          if (img.complete && img.naturalWidth > 0) finishImg(idx, img);
        };

        const pumpQueue = () => {
          if (token !== _pageLoadToken) return;
          while (activeCount < MAX_CONCURRENT && pendingQueue.length > 0) {
            const nextIdx = pendingQueue.shift();
            if (!started.has(nextIdx)) startLoad(nextIdx);
          }
        };

        if (typeof IntersectionObserver === 'function' && imgStage) {
          _pageObserver = new IntersectionObserver((entries) => {
            if (token !== _pageLoadToken) return;
            const visibleIdxs = [];
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              const idx = Number(entry.target.getAttribute('data-page-idx'));
              if (!Number.isNaN(idx) && !started.has(idx)) {
                visibleIdxs.push(idx);
              }
            });
            if (visibleIdxs.length > 0) {
              visibleIdxs.sort((a, b) => b - a).forEach((idx) => {
                const pos = pendingQueue.indexOf(idx);
                if (pos !== -1) pendingQueue.splice(pos, 1);
                pendingQueue.unshift(idx);
              });
              pumpQueue();
            }
          }, { root: imgStage, rootMargin: '900px 0px' });

          pagesBox.querySelectorAll('.bht-comic-page-frame').forEach((frame) => {
            _pageObserver.observe(frame);
          });
        }

        pumpQueue();
      }
    }

    if (_readerState.mode === 'paged') {
      if (pagedControls) pagedControls.classList.remove('hidden');
      if (pageCounter) pageCounter.textContent = `${_readerState.pageIndex + 1} / ${Math.max(1, pages.length)}`;
      preloadUpcomingPages(pages, _readerState.pageIndex);
    } else if (pagedControls) {
      pagedControls.classList.add('hidden');
    }
    if (imgStage) imgStage.scrollTop = 0;
  } else {
    if (modeBtn) modeBtn.classList.add('hidden');
    if (zoomBtn) zoomBtn.classList.add('hidden');
    if (pagedControls) pagedControls.classList.add('hidden');
    if (imgStage) imgStage.classList.add('hidden');
    if (pdfStage) pdfStage.classList.remove('hidden');

    const slotEl = modal.querySelector('.js-cr-pdf-slot');
    const loadingEl = modal.querySelector('.js-comic-pdf-loading');
    const acquired = acquireCachedDrivePdfIframe(chap.pdf_url, `Tập ${chap.chapter_number}: ${chap.title}`, 3);
    if (acquired && slotEl) {
      if (extLink) {
        extLink.classList.remove('hidden');
        extLink.setAttribute('href', acquired.openUrl);
      }
      Array.from(slotEl.children).forEach((child) => {
        if (child !== acquired.iframeEl) child.classList.add('hidden');
      });
      if (!slotEl.contains(acquired.iframeEl)) {
        slotEl.appendChild(acquired.iframeEl);
      }
      acquired.iframeEl.classList.remove('hidden');

      if (loadingEl) {
        if (acquired.isCached) {
          loadingEl.classList.add('hidden');
        } else {
          loadingEl.classList.remove('hidden');
          if (!acquired.iframeEl.dataset.boundLoad) {
            acquired.iframeEl.dataset.boundLoad = '1';
            acquired.iframeEl.addEventListener('load', () => {
              const curLoading = _readerModalEl?.querySelector('.js-comic-pdf-loading');
              if (curLoading) curLoading.classList.add('hidden');
            });
          }
        }
      }
    } else if (extLink) {
      extLink.classList.add('hidden');
    }
  }

  if (prevChapBtn) prevChapBtn.disabled = idx <= 0;
  if (nextChapBtn) nextChapBtn.disabled = idx < 0 || idx >= list.length - 1;

  modal.classList.remove('hidden');
  document.body.classList.add('bht-vlab-pdf-open');
}

/**
 * Mở Trình đọc Truyện Hợp Nhất cho 1 tập (PDF hoặc Ảnh)
 * @param {any} chapter
 * @param {Array<any>} seriesChapters
 * @param {any} [seriesObj]
 */
export function openComicChapterReader(chapter, seriesChapters = [], seriesObj = null) {
  ensureStylesheetLoaded('css/comics.css');
  if (!chapter) return;

  closeActivePdfModal();
  if (chapter.source_type !== 'images' && !chapter.pdf_url) {
    showToast('Tập truyện này chưa có link nguồn.', 'warning');
    return;
  }

  const sortedList = (seriesChapters || [])
    .slice()
    .sort((a, b) => (a.chapter_number - b.chapter_number) || (a.id - b.id));
  const resolvedSeries = seriesObj || _seriesList.find(s => isIdEqual(s.id, chapter.series_id)) || null;

  recordLastReadChapter(chapter.series_id, chapter.id);
  if (chapter.series_id && chapter.id) {
    callApi('recordComicView', {
      series_id: chapter.series_id,
      chapter_id: chapter.id
    }).catch(() => {});
  }
  _readerState.series = resolvedSeries;
  _readerState.chapter = chapter;
  _readerState.seriesChapters = sortedList;
  _readerState.pageIndex = 0;

  renderUnifiedReaderContent();
}

export function openMemberComicChapter(chapterId) {
  const chap = _chaptersList.find(c => isIdEqual(c.id, chapterId));
  if (!chap) {
    showToast('Không tìm thấy tập truyện.', 'error');
    return;
  }
  const seriesObj = _seriesList.find(s => isIdEqual(s.id, chap.series_id)) || null;
  const seriesChaps = _chaptersList.filter(
    c => isIdEqual(c.series_id, chap.series_id) && c.is_published !== false
  );
  openComicChapterReader(chap, seriesChaps, seriesObj);
}
