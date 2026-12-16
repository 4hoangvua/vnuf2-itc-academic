// ====================================================================
// TEMPLATES GIAO DIỆN TAB TRUYỆN TRANH (MEMBER & ADMIN)
// Ban Học Thuật - CLB Tin Học VNUF2 (100% escapeHTML + data-action)
// ====================================================================

import { escapeHTML, sanitizeUrl } from '../../utils/dom.js';
import { isIdEqual } from '../ui.js';
import {
  extractDriveFileId,
  resolveDriveImageUrl,
  resolveDriveThumbnailUrl
} from '../pdfViewerModal.js';

/**
 * Xác định URL ảnh bìa cho bộ truyện:
 * 1. Ưu tiên series.cover_url (nếu là link Drive -> chuyển sang lh3 w480; nếu là URL thường -> sanitizeUrl)
 * 2. Fallback: tập đầu tiên (PDF -> thumbnail Drive, Images -> trang 1 lh3 w480)
 * @param {any} series
 * @param {Array<any>} seriesChapters
 * @returns {{ primary: string, fallback: string }}
 */
export function resolveComicCoverUrls(series, seriesChapters = []) {
  const rawCover = String(series?.cover_url || '').trim();
  if (rawCover) {
    const driveId = extractDriveFileId(rawCover);
    if (driveId) {
      return {
        primary: resolveDriveImageUrl(driveId, 480),
        fallback: resolveDriveThumbnailUrl(driveId, 480)
      };
    }
    const safe = sanitizeUrl(rawCover);
    return { primary: safe || '', fallback: '' };
  }

  const firstChap = Array.isArray(seriesChapters) && seriesChapters.length > 0 ? seriesChapters[0] : null;
  if (!firstChap) return { primary: '', fallback: '' };

  if (firstChap.source_type === 'images' && Array.isArray(firstChap.pages) && firstChap.pages.length > 0) {
    const p0 = firstChap.pages[0];
    const rawUrl = String(p0?.url || '').trim();
    if (rawUrl && !/drive\.google\.com|googleusercontent\.com/i.test(rawUrl) && /^(https?:\/\/|\.\/|\/)/i.test(rawUrl)) {
      const safe = sanitizeUrl(rawUrl);
      return { primary: safe || '', fallback: '' };
    }
    const fid = p0?.file_id || extractDriveFileId(rawUrl);
    if (fid) {
      return {
        primary: resolveDriveImageUrl(fid, 480),
        fallback: resolveDriveThumbnailUrl(fid, 480)
      };
    }
    const safe = sanitizeUrl(rawUrl);
    return { primary: safe || '', fallback: '' };
  }

  if (firstChap.pdf_url) {
    const fid = extractDriveFileId(firstChap.pdf_url);
    if (fid) {
      return {
        primary: resolveDriveThumbnailUrl(fid, 600),
        fallback: resolveDriveImageUrl(fid, 480)
      };
    }
  }

  return { primary: '', fallback: '' };
}

function renderCoverBoxHtml(series, seriesChapters) {
  const cover = resolveComicCoverUrls(series, seriesChapters);
  const titleSafe = escapeHTML(series?.title || 'Truyện tranh');
  const topicSafe = escapeHTML(series?.topic || 'CLB Tin học');

  return `
    <div class="bht-comic-cover-box">
      ${
        cover.primary
          ? `<img
              src="${escapeHTML(cover.primary)}"
              alt="${titleSafe}"
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
              class="bht-comic-cover-img js-comic-cover-img"
              ${cover.fallback ? `data-fallback-src="${escapeHTML(cover.fallback)}"` : ''}
            />`
          : ''
      }
      <div class="bht-comic-cover-fallback ${cover.primary ? 'hidden' : ''} js-comic-cover-fallback">
        <i class="fa-solid fa-book-open-reader text-3xl text-accent mb-2"></i>
        <span class="text-xs font-bold text-ink line-clamp-2">${titleSafe}</span>
        <span class="text-[11px] text-ink-muted mt-1">${topicSafe}</span>
      </div>
    </div>
  `;
}

/**
 * Render danh sách Bộ truyện cho Thành viên
 * @param {Array<any>} seriesList
 * @param {Array<any>} chaptersList
 * @param {{ topic?: string, keyword?: string }} filterState
 * @param {{ readIds?: Array<number|string>, lastBySeries?: Record<string, number|string> }} [progressState]
 */
export function renderMemberComicsCatalog(seriesList = [], chaptersList = [], filterState = {}, progressState = {}) {
  const publishedSeries = seriesList.filter(s => s && s.is_published !== false);
  const publishedChapters = chaptersList.filter(c => c && c.is_published !== false);
  const readSet = new Set((progressState?.readIds || []).map(id => String(id)));
  const lastBySeries = progressState?.lastBySeries || {};

  const topics = Array.from(new Set(publishedSeries.map(s => String(s.topic || 'Chuyên đề CLB').trim()).filter(Boolean)));
  const activeTopic = String(filterState.topic || 'ALL').trim();
  const keyword = String(filterState.keyword || '').trim().toLowerCase();

  const filtered = publishedSeries.filter(s => {
    const topicMatch = activeTopic === 'ALL' || String(s.topic || '').trim() === activeTopic;
    if (!topicMatch) return false;
    if (!keyword) return true;
    const hay = `${s.title || ''} ${s.topic || ''} ${s.summary || ''}`.toLowerCase();
    return hay.includes(keyword);
  });

  const topicButtonsHtml = [
    `<button type="button" data-action="filter-comics-topic" data-topic="ALL" class="bht-btn bht-btn-xs ${activeTopic === 'ALL' ? 'bht-btn-primary' : 'bht-btn-secondary'}">Tất cả</button>`,
    ...topics.map(t => `
      <button type="button" data-action="filter-comics-topic" data-topic="${escapeHTML(t)}" class="bht-btn bht-btn-xs ${activeTopic === t ? 'bht-btn-primary' : 'bht-btn-secondary'}">${escapeHTML(t)}</button>
    `)
  ].join('');

  const cardsHtml = filtered.length === 0
    ? `
      <div class="col-span-full bht-card bg-surface p-10 text-center">
        <i class="fa-solid fa-book-open text-3xl text-ink-faint mb-3"></i>
        <p class="text-sm font-semibold text-ink">Chưa có bộ truyện phù hợp</p>
        <p class="text-xs text-ink-muted mt-1">Thử đổi từ khóa hoặc chọn chủ đề khác.</p>
      </div>
    `
    : filtered.map(series => {
        const chaps = publishedChapters
          .filter(c => isIdEqual(c.series_id, series.id))
          .slice()
          .sort((a, b) => (a.chapter_number - b.chapter_number) || (a.id - b.id));
        const readCount = chaps.filter(c => readSet.has(String(c.id))).length;
        const pct = chaps.length > 0 ? Math.round((readCount / chaps.length) * 100) : 0;
        const lastChapId = lastBySeries[String(series.id)];
        const lastChap = lastChapId ? chaps.find(c => isIdEqual(c.id, lastChapId)) : null;

        const progressHtml = chaps.length > 0 && readCount > 0
          ? `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[11px]">
                <span class="text-emerald-700 dark:text-emerald-300 font-semibold"><i class="fa-solid fa-circle-check mr-1"></i>Đã đọc ${readCount}/${chaps.length} tập</span>
                <span class="font-mono text-ink-muted">${pct}%</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
                <div class="h-full bg-emerald-600 rounded-full transition-all" style="width:${pct}%"></div>
              </div>
            </div>
          `
          : '';

        const actionsHtml = lastChap
          ? `
            <div class="grid grid-cols-2 gap-2">
              <button type="button" data-action="open-comic-chapter" data-id="${escapeHTML(String(lastChap.id))}" class="bht-btn bht-btn-primary bht-btn-sm justify-center">
                <i class="fa-solid fa-play mr-1 text-[10px]"></i>
                <span>Đọc tiếp T${Number(lastChap.chapter_number) || 1}</span>
              </button>
              <button type="button" data-action="open-comic-series" data-id="${escapeHTML(String(series.id))}" class="bht-btn bht-btn-secondary bht-btn-sm justify-center">
                <i class="fa-solid fa-list-ul mr-1"></i>
                <span>${chaps.length} tập</span>
              </button>
            </div>
          `
          : `
            <button type="button" data-action="open-comic-series" data-id="${escapeHTML(String(series.id))}" class="bht-btn bht-btn-primary bht-btn-sm w-full justify-center">
              <i class="fa-solid fa-book-open mr-1.5"></i>
              <span>Xem danh sách tập (${chaps.length})</span>
            </button>
          `;

        return `
          <article class="bht-card bht-comic-card bg-surface overflow-hidden flex flex-col hover:border-accent/60 transition-colors">
            <button type="button" data-action="open-comic-series" data-id="${escapeHTML(String(series.id))}" class="text-left block w-full focus:outline-none">
              ${renderCoverBoxHtml(series, chaps)}
            </button>
            <div class="p-4 flex-1 flex flex-col justify-between gap-3">
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent-soft text-accent">${escapeHTML(series.topic || 'CLB')}</span>
                  <span class="text-[11px] font-mono text-ink-muted">${chaps.length} tập</span>
                </div>
                <h3 class="text-sm sm:text-base font-bold text-ink line-clamp-2">${escapeHTML(series.title)}</h3>
                <p class="text-xs text-ink-muted line-clamp-2">${escapeHTML(series.summary || 'Truyện tranh minh họa kiến thức Ban Học Thuật VNUF2.')}</p>
              </div>
              ${progressHtml}
              ${actionsHtml}
            </div>
          </article>
        `;
      }).join('');

  return `
    <div class="bht-card bg-surface p-4 sm:p-5 space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink flex items-center gap-2">
            <i class="fa-solid fa-book-open-reader text-accent"></i>
            <span>Thư Viện Truyện Tranh Học Thuật</span>
          </h2>
          <p class="text-xs text-ink-muted mt-0.5">Đọc nhanh kiến thức chuyên đề qua truyện tranh PDF và truyện ảnh tối ưu cho điện thoại.</p>
        </div>
        <div class="relative w-full sm:w-64">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-faint"></i>
          <input
            type="search"
            id="member-comics-search"
            value="${escapeHTML(filterState.keyword || '')}"
            placeholder="Tìm tên truyện, chủ đề..."
            class="bht-input pl-8 text-xs w-full"
          />
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        ${topicButtonsHtml}
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
      ${cardsHtml}
    </div>
  `;
}

/**
 * Render màn chi tiết 1 Bộ truyện & danh sách Tập cho Thành viên
 * @param {any} series
 * @param {Array<any>} chapters
 * @param {{ readIds?: Array<number|string>, lastBySeries?: Record<string, number|string> }} [progressState]
 */
export function renderMemberComicDetail(series, chapters = [], progressState = {}) {
  const publishedChapters = chapters
    .filter(c => c && c.is_published !== false)
    .slice()
    .sort((a, b) => (a.chapter_number - b.chapter_number) || (a.id - b.id));
  const readSet = new Set((progressState?.readIds || []).map(id => String(id)));
  const lastChapId = (progressState?.lastBySeries || {})[String(series?.id)];
  const readCount = publishedChapters.filter(c => readSet.has(String(c.id))).length;
  const pct = publishedChapters.length > 0 ? Math.round((readCount / publishedChapters.length) * 100) : 0;

  const chaptersHtml = publishedChapters.length === 0
    ? `
      <div class="bht-card bg-surface p-8 text-center text-sm text-ink-muted">
        Bộ truyện này chưa có tập nào được xuất bản.
      </div>
    `
    : publishedChapters.map(chap => {
        const isImg = chap.source_type === 'images';
        const isRead = readSet.has(String(chap.id));
        const isLast = lastChapId != null && isIdEqual(chap.id, lastChapId);
        const badgeCls = isImg
          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
          : 'bg-accent-soft text-accent border-accent/20';
        const badgeText = isImg
          ? `${chap.page_count || (chap.pages ? chap.pages.length : 0)} trang`
          : 'Đọc liền mạch';

        return `
          <div class="bht-card bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isLast ? 'border-accent/60' : 'hover:border-accent/50'} transition-colors">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 mb-1">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-accent-soft text-accent">Tập ${Number(chap.chapter_number) || 1}</span>
                <span class="px-2 py-0.5 rounded border text-[10px] font-semibold ${badgeCls}">${escapeHTML(badgeText)}</span>
                ${isRead ? '<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"><i class="fa-solid fa-check mr-1"></i>Đã đọc</span>' : ''}
                ${isLast && !isRead ? '<span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">Đang đọc</span>' : ''}
              </div>
              <h4 class="text-sm sm:text-base font-bold text-ink">${escapeHTML(chap.title)}</h4>
              ${chap.summary ? `<p class="text-xs text-ink-muted mt-1 leading-relaxed">${escapeHTML(chap.summary)}</p>` : ''}
            </div>
            <button
              type="button"
              data-action="open-comic-chapter"
              data-id="${escapeHTML(String(chap.id))}"
              class="bht-btn ${isRead ? 'bht-btn-secondary' : 'bht-btn-primary'} bht-btn-sm shrink-0 justify-center"
            >
              <i class="fa-solid ${isImg ? 'fa-images' : 'fa-book-open'} mr-1.5"></i>
              <span>${isRead ? 'Đọc lại' : 'Đọc tập này'}</span>
            </button>
          </div>
        `;
      }).join('');

  return `
    <div class="flex items-center justify-between gap-3">
      <button type="button" data-action="back-to-comics-list" class="bht-btn bht-btn-secondary bht-btn-sm">
        <i class="fa-solid fa-arrow-left mr-1.5"></i>
        <span>Quay lại Thư viện</span>
      </button>
    </div>

    <div class="bht-card bg-surface overflow-hidden">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-5 p-5">
        <div class="md:col-span-4 lg:col-span-3 max-w-[220px] mx-auto md:mx-0 w-full rounded-xl overflow-hidden border border-hairline">
          ${renderCoverBoxHtml(series, publishedChapters)}
        </div>
        <div class="md:col-span-8 lg:col-span-9 flex flex-col justify-center space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent-soft text-accent">${escapeHTML(series?.topic || 'Chuyên đề CLB')}</span>
            <span class="text-xs text-ink-muted font-mono">${publishedChapters.length} tập đã xuất bản</span>
          </div>
          <h2 class="bht-heading-serif text-xl sm:text-2xl font-bold text-ink">${escapeHTML(series?.title || '')}</h2>
          <p class="text-sm text-ink-secondary leading-relaxed">${escapeHTML(series?.summary || 'Chưa có mô tả chi tiết cho bộ truyện này.')}</p>
          ${
            publishedChapters.length > 0
              ? `<div class="pt-1 max-w-sm space-y-1">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-ink-muted">Tiến độ đọc (lưu trên máy)</span>
                    <span class="font-mono font-semibold text-accent">${readCount}/${publishedChapters.length} tập (${pct}%)</span>
                  </div>
                  <div class="w-full h-2 rounded-full bg-subtle overflow-hidden">
                    <div class="h-full bg-emerald-600 rounded-full transition-all" style="width:${pct}%"></div>
                  </div>
                </div>`
              : ''
          }
        </div>
      </div>
    </div>

    <div class="space-y-3">
      <h3 class="text-sm font-bold text-ink flex items-center gap-2">
        <i class="fa-solid fa-list-ol text-accent"></i>
        <span>Danh sách Tập / Chương</span>
      </h3>
      <div class="space-y-2.5">
        ${chaptersHtml}
      </div>
    </div>
  `;
}

/**
 * Render giao diện Quản trị Truyện Tranh (2 cột: Bộ truyện | Danh sách tập)
 */
export function renderAdminComicsPanel(seriesList = [], chaptersList = [], selectedSeriesId = null, sessionsList = []) {
  const activeSeries = seriesList.find(s => isIdEqual(s.id, selectedSeriesId)) || seriesList[0] || null;
  const activeChapters = activeSeries
    ? chaptersList.filter(c => isIdEqual(c.series_id, activeSeries.id)).slice().sort((a, b) => (a.chapter_number - b.chapter_number) || (a.id - b.id))
    : [];

  const sessionMap = new Map();
  (sessionsList || []).forEach(sess => {
    if (sess && sess.id != null) sessionMap.set(String(sess.id), sess.session_name || sess.title || `Buổi #${sess.id}`);
  });

  const seriesRowsHtml = seriesList.length === 0
    ? `<div class="p-6 text-center text-xs text-ink-muted">Chưa có bộ truyện nào. Bấm "+ Thêm Bộ truyện" để bắt đầu.</div>`
    : seriesList.map(s => {
        const isSelected = activeSeries && isIdEqual(s.id, activeSeries.id);
        const count = chaptersList.filter(c => isIdEqual(c.series_id, s.id)).length;
        return `
          <div class="p-3 border-b border-hairline last:border-b-0 flex items-start justify-between gap-2 ${isSelected ? 'bg-accent-soft/40' : 'hover:bg-subtle/60'} transition-colors">
            <button type="button" data-action="admin-select-comic-series" data-id="${escapeHTML(String(s.id))}" class="text-left flex-1 min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-bold text-ink truncate">${escapeHTML(s.title)}</span>
                ${s.is_published === false ? '<span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300">Ẩn</span>' : ''}
              </div>
              <p class="text-[11px] text-ink-muted mt-0.5">${escapeHTML(s.topic || 'CLB')} · ${count} tập</p>
            </button>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-action="admin-open-series-modal" data-id="${escapeHTML(String(s.id))}" class="bht-btn bht-btn-ghost bht-btn-xs" title="Sửa bộ truyện">
                <i class="fa-solid fa-pen"></i>
              </button>
              <button type="button" data-action="admin-delete-comic-series" data-id="${escapeHTML(String(s.id))}" class="bht-btn bht-btn-ghost bht-btn-xs text-err" title="Xóa bộ truyện">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');

  const chapterRowsHtml = !activeSeries
    ? `<div class="p-8 text-center text-xs text-ink-muted">Chọn hoặc tạo một bộ truyện ở cột bên trái để quản lý tập.</div>`
    : activeChapters.length === 0
      ? `<div class="p-8 text-center text-xs text-ink-muted">Bộ truyện "${escapeHTML(activeSeries.title)}" chưa có tập nào.</div>`
      : activeChapters.map(c => {
          const isImg = c.source_type === 'images';
          const linkedName = c.linked_session_id ? sessionMap.get(String(c.linked_session_id)) : '';
          return `
            <div class="p-3.5 border-b border-hairline last:border-b-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5 mb-1">
                  <span class="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-accent-soft text-accent">Tập ${Number(c.chapter_number) || 1}</span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-semibold ${isImg ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'}">${isImg ? `Ảnh Drive (${c.page_count || 0} trang)` : 'PDF Drive'}</span>
                  ${c.is_published === false ? '<span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-700">Đang ẩn</span>' : ''}
                  ${linkedName ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-subtle text-ink-muted">${escapeHTML(linkedName)}</span>` : ''}
                </div>
                <p class="text-sm font-semibold text-ink truncate">${escapeHTML(c.title)}</p>
                ${c.summary ? `<p class="text-xs text-ink-muted line-clamp-1 mt-0.5">${escapeHTML(c.summary)}</p>` : ''}
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-action="admin-preview-comic-chapter" data-id="${escapeHTML(String(c.id))}" class="bht-btn bht-btn-secondary bht-btn-xs" title="Xem thử">
                  <i class="fa-solid fa-eye mr-1"></i><span>Xem</span>
                </button>
                <button type="button" data-action="admin-open-chapter-modal" data-id="${escapeHTML(String(c.id))}" class="bht-btn bht-btn-ghost bht-btn-xs" title="Sửa tập">
                  <i class="fa-solid fa-pen"></i>
                </button>
                <button type="button" data-action="admin-delete-comic-chapter" data-id="${escapeHTML(String(c.id))}" class="bht-btn bht-btn-ghost bht-btn-xs text-err" title="Xóa tập">
                  <i class="fa-solid fa-trash"></i>
                </button>
              </div>
            </div>
          `;
        }).join('');

  return `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bht-card bg-surface p-4">
      <div>
        <h2 class="bht-heading-serif text-lg font-bold text-ink flex items-center gap-2">
          <i class="fa-solid fa-book-open-reader text-accent"></i>
          <span>Quản Lý Truyện Tranh Học Thuật</span>
        </h2>
        <p class="text-xs text-ink-muted mt-0.5">Hỗ trợ dán link PDF Google Drive trực tiếp hoặc quét thư mục ảnh Drive qua GAS.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" data-action="admin-refresh-comics" class="bht-btn bht-btn-secondary bht-btn-sm">
          <i class="fa-solid fa-rotate mr-1"></i><span>Làm mới</span>
        </button>
        <button type="button" data-action="admin-toggle-comic-stats" class="bht-btn bht-btn-secondary bht-btn-sm">
          <i class="fa-solid fa-chart-simple mr-1"></i><span>Thống kê lượt đọc</span>
        </button>
        <button type="button" data-action="admin-open-root-sync-modal" class="bht-btn bht-btn-secondary bht-btn-sm">
          <i class="fa-solid fa-folder-tree mr-1"></i><span>Quét cả thư mục gốc</span>
        </button>
        <button type="button" data-action="admin-open-series-modal" class="bht-btn bht-btn-primary bht-btn-sm">
          <i class="fa-solid fa-plus mr-1"></i><span>Thêm Bộ truyện</span>
        </button>
      </div>
    </div>

    <div id="admin-comic-stats-container" class="hidden"></div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-4 bht-card bg-surface overflow-hidden">
        <div class="px-4 py-3 border-b border-hairline flex items-center justify-between bg-subtle/40">
          <span class="text-xs font-bold text-ink">Bộ truyện (${seriesList.length})</span>
        </div>
        <div class="divide-y divide-hairline">
          ${seriesRowsHtml}
        </div>
      </div>

      <div class="lg:col-span-8 bht-card bg-surface overflow-hidden">
        <div class="px-4 py-3 border-b border-hairline flex items-center justify-between gap-2 bg-subtle/40">
          <div class="min-w-0">
            <span class="text-xs font-bold text-ink truncate block">${activeSeries ? escapeHTML(activeSeries.title) : 'Danh sách Tập'}</span>
            <span class="text-[11px] text-ink-muted">${activeSeries ? `${activeChapters.length} tập trong bộ` : ''}</span>
          </div>
          ${
            activeSeries
              ? `<button type="button" data-action="admin-open-chapter-modal" data-series-id="${escapeHTML(String(activeSeries.id))}" class="bht-btn bht-btn-primary bht-btn-xs shrink-0">
                  <i class="fa-solid fa-plus mr-1"></i><span>Thêm Tập mới</span>
                </button>`
              : ''
          }
        </div>
        <div>
          ${chapterRowsHtml}
        </div>
      </div>
    </div>
  `;
}

/**
 * Render bản xem trước kết quả quét thư mục gốc Drive (Smart Upsert)
 * @param {any} scanData
 * @param {Array<any>} existingSeries
 * @param {Array<any>} existingChapters
 */
export function renderComicRootScanPreview(scanData, existingSeries = [], existingChapters = []) {
  const scannedSeries = Array.isArray(scanData?.series) ? scanData.series : [];
  if (scannedSeries.length === 0) {
    return `<div class="p-4 text-center text-xs text-ink-muted rounded-xl border border-hairline bg-subtle/30">Không tìm thấy thư mục bộ truyện nào bên trong thư mục gốc.</div>`;
  }

  const seriesBySlug = new Map((existingSeries || []).map(s => [String(s.slug || '').trim(), s]));

  const blocksHtml = scannedSeries.map(sItem => {
    const existingS = seriesBySlug.get(String(sItem.slug || '').trim());
    const sBadge = existingS
      ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">Cập nhật bộ</span>'
      : '<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Tạo mới bộ</span>';

    const existingChaps = existingS
      ? (existingChapters || []).filter(c => isIdEqual(c.series_id, existingS.id))
      : [];
    const chapByNum = new Map(existingChaps.map(c => [Number(c.chapter_number), c]));

    const chaps = Array.isArray(sItem.chapters) ? sItem.chapters : [];
    const chapsHtml = chaps.length === 0
      ? '<p class="text-[11px] text-ink-muted italic">Chưa có tập hợp lệ trong thư mục này.</p>'
      : chaps.map(c => {
          const isExistC = chapByNum.has(Number(c.chapter_number));
          const cState = isExistC
            ? '<span class="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">Cập nhật</span>'
            : '<span class="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Thêm mới</span>';
          const cType = c.source_type === 'images'
            ? `Ảnh (${c.page_count || (c.pages ? c.pages.length : 0)} trang)`
            : 'PDF Drive';
          return `
            <div class="flex items-center justify-between gap-2 py-1 border-b border-hairline/60 last:border-b-0 text-xs">
              <div class="min-w-0 flex-1">
                <span class="font-mono font-bold text-accent mr-1">Tập ${Number(c.chapter_number)}</span>
                <span class="text-ink font-medium truncate">${escapeHTML(c.title)}</span>
                <span class="ml-1.5 text-[10px] text-ink-muted">(${escapeHTML(cType)})</span>
              </div>
              <div class="shrink-0">${cState}</div>
            </div>
          `;
        }).join('');

    return `
      <div class="p-3 rounded-xl border border-hairline bg-surface space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-xs sm:text-sm font-bold text-ink truncate">${escapeHTML(sItem.title)}</p>
            <p class="text-[11px] text-ink-muted">${escapeHTML(sItem.topic || 'Chuyên đề CLB')} · ${chaps.length} tập</p>
          </div>
          ${sBadge}
        </div>
        <div class="pl-2 border-l-2 border-accent/30 space-y-0.5">
          ${chapsHtml}
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="p-3 rounded-xl bg-accent-soft/30 border border-accent/20 text-xs text-ink flex items-center justify-between gap-2">
      <span>Thư mục <strong>${escapeHTML(scanData.root_folder_name || 'Truyen_CLB')}</strong>: phát hiện <strong>${scannedSeries.length} bộ</strong>, <strong>${Number(scanData.chapter_count || 0)} tập</strong>.</span>
    </div>
    <div class="space-y-2.5 max-h-72 overflow-y-auto pr-1">
      ${blocksHtml}
    </div>
  `;
}

/**
 * Render bảng thống kê lượt đọc truyện tranh (Admin)
 * @param {{ total_views?: number, unique_readers?: number, top_chapter?: any, rows?: Array<any> }} statsData
 */
export function renderAdminComicViewStats(statsData = {}) {
  const totalViews = Number(statsData.total_views) || 0;
  const uniqueReaders = Number(statsData.unique_readers) || 0;
  const topChap = statsData.top_chapter || null;
  const rows = Array.isArray(statsData.rows) ? statsData.rows : [];

  const formatTimeVN = (iso) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour12: false,
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_) {
      return String(iso).slice(0, 16);
    }
  };

  const rowsHtml = rows.length === 0
    ? `<tr><td colspan="5" class="px-3 py-6 text-center text-xs text-ink-muted">Chưa có lượt đọc nào được ghi nhận.</td></tr>`
    : rows.map(r => `
      <tr class="border-t border-hairline hover:bg-subtle/40">
        <td class="px-3 py-2 font-mono text-xs text-ink">${escapeHTML(r.mssv)}</td>
        <td class="px-3 py-2 text-xs font-medium text-ink">${escapeHTML(r.full_name || 'Thành viên')}${r.class_name ? ` <span class="text-[11px] text-ink-muted">(${escapeHTML(r.class_name)})</span>` : ''}</td>
        <td class="px-3 py-2 text-xs text-ink">
          <span class="font-semibold text-accent">Tập ${Number(r.chapter_number) || 1}:</span> ${escapeHTML(r.chapter_title || '')}
          ${r.series_title ? `<span class="block text-[11px] text-ink-muted truncate max-w-xs">${escapeHTML(r.series_title)}</span>` : ''}
        </td>
        <td class="px-3 py-2 font-mono text-xs text-center text-ink">${Number(r.view_count) || 1}</td>
        <td class="px-3 py-2 font-mono text-xs text-ink-muted whitespace-nowrap">${escapeHTML(formatTimeVN(r.last_viewed_at))}</td>
      </tr>
    `).join('');

  return `
    <div class="bht-card bg-surface p-4 space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-ink flex items-center gap-2">
          <i class="fa-solid fa-chart-simple text-accent"></i>
          <span>Thống Kê Lượt Đọc Truyện Tranh</span>
        </h3>
        <button type="button" data-action="admin-toggle-comic-stats" class="bht-btn bht-btn-ghost bht-btn-xs" title="Thu gọn thống kê">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="p-3 rounded-xl bg-subtle/50 border border-hairline">
          <p class="text-[11px] text-ink-muted">Tổng lượt mở tập</p>
          <p class="text-xl font-mono font-bold text-ink mt-0.5">${totalViews}</p>
        </div>
        <div class="p-3 rounded-xl bg-subtle/50 border border-hairline">
          <p class="text-[11px] text-ink-muted">Thành viên đã đọc</p>
          <p class="text-xl font-mono font-bold text-accent mt-0.5">${uniqueReaders}</p>
        </div>
        <div class="p-3 rounded-xl bg-subtle/50 border border-hairline">
          <p class="text-[11px] text-ink-muted">Tập đọc nhiều nhất</p>
          <p class="text-xs font-bold text-ink mt-1 truncate">${topChap ? `Tập ${Number(topChap.chapter_number) || 1}: ${escapeHTML(topChap.title)} (${topChap.views} lượt)` : 'Chưa có dữ liệu'}</p>
        </div>
      </div>

      <div class="overflow-x-auto border border-hairline rounded-xl max-h-80 overflow-y-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-subtle/60 text-[11px] font-bold text-ink-muted sticky top-0">
            <tr>
              <th class="px-3 py-2">MSSV</th>
              <th class="px-3 py-2">Họ tên</th>
              <th class="px-3 py-2">Bộ truyện / Tập</th>
              <th class="px-3 py-2 text-center">Lượt mở</th>
              <th class="px-3 py-2">Lần gần nhất</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
