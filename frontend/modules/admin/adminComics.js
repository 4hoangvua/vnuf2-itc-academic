// ====================================================================
// CONTROLLER QUẢN TRỊ TRUYỆN TRANH (ADMIN COMICS CMS)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import { callApi, extractDriveId } from '../../services/api.js';
import { ensureStylesheetLoaded } from '../../services/viewLoader.js';
import { appState, showToast, isIdEqual, escapeHtml, setButtonLoading } from '../ui.js';
import { renderTableSkeleton } from '../templates.js';
import { renderAdminComicsPanel, renderComicRootScanPreview, renderAdminComicViewStats } from '../templates/comicTemplates.js';
import { openComicChapterReader } from '../member/memberComics.js';

let _seriesList = [];
let _chaptersList = [];
let _selectedSeriesId = null;
let _loadedOnce = false;
let _scannedPages = [];
let _lastRootScanData = null;

function renderAdminView() {
  const root = document.getElementById('admin-comics-root');
  if (!root) return;
  if (!_selectedSeriesId || !_seriesList.some(s => isIdEqual(s.id, _selectedSeriesId))) {
    _selectedSeriesId = _seriesList[0] ? _seriesList[0].id : null;
  }
  const sessions = Array.isArray(appState.attendance) ? appState.attendance : [];
  root.innerHTML = renderAdminComicsPanel(_seriesList, _chaptersList, _selectedSeriesId, sessions);
}

/**
 * Nạp dữ liệu & render Tab Quản trị Truyện Tranh
 * @param {boolean} forceRefresh
 */
export async function initAdminComicsTab(forceRefresh = false) {
  ensureStylesheetLoaded('css/comics.css');
  const root = document.getElementById('admin-comics-root');
  if (!root) return;

  if (!_loadedOnce || forceRefresh) {
    root.innerHTML = renderTableSkeleton(4);
    try {
      const res = await callApi('getComicCatalog', {}, { skipCache: forceRefresh });
      if (res && res.success && res.data) {
        _seriesList = Array.isArray(res.data.series) ? res.data.series : [];
        _chaptersList = Array.isArray(res.data.chapters) ? res.data.chapters : [];
        appState.comicSeries = _seriesList;
        appState.comicChapters = _chaptersList;
        _loadedOnce = true;
      } else {
        showToast((res && res.message) || 'Không tải được dữ liệu truyện tranh.', 'error');
      }
    } catch (err) {
      showToast('Lỗi kết nối khi tải danh sách truyện tranh.', 'error');
    }
  }

  renderAdminView();
}

export function adminSelectComicSeries(seriesId) {
  _selectedSeriesId = seriesId;
  renderAdminView();
}

// ====================================================================
// MODAL BỘ TRUYỆN (SERIES)
// ====================================================================

export function adminOpenSeriesModal(seriesId = null) {
  const modal = document.getElementById('admin-comic-series-modal');
  if (!modal) return;

  const series = seriesId ? _seriesList.find(s => isIdEqual(s.id, seriesId)) : null;
  const titleEl = document.getElementById('admin-comic-series-modal-title');
  if (titleEl) titleEl.textContent = series ? 'Chỉnh sửa Bộ truyện' : 'Thêm Bộ truyện mới';

  document.getElementById('comic-series-id').value = series ? String(series.id) : '';
  document.getElementById('comic-series-title').value = series ? (series.title || '') : '';
  document.getElementById('comic-series-topic').value = series ? (series.topic || 'Chuyên đề CLB') : 'Chuyên đề CLB';
  document.getElementById('comic-series-cover').value = series ? (series.cover_url || '') : '';
  document.getElementById('comic-series-summary').value = series ? (series.summary || '') : '';
  document.getElementById('comic-series-order').value = series ? String(series.sort_order ?? 0) : String(_seriesList.length + 1);
  document.getElementById('comic-series-published').checked = series ? (series.is_published !== false) : true;

  modal.classList.remove('hidden');
}

export function adminCloseSeriesModal() {
  const modal = document.getElementById('admin-comic-series-modal');
  if (modal) modal.classList.add('hidden');
}

export async function handleSaveComicSeries(ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const submitBtn = document.getElementById('btn-save-comic-series');
  setButtonLoading(submitBtn, true, 'Đang lưu...');

  try {
    const idVal = document.getElementById('comic-series-id')?.value || '';
    const payload = {
      id: idVal ? Number(idVal) : null,
      title: document.getElementById('comic-series-title')?.value || '',
      topic: document.getElementById('comic-series-topic')?.value || '',
      cover_url: document.getElementById('comic-series-cover')?.value || '',
      summary: document.getElementById('comic-series-summary')?.value || '',
      sort_order: Number(document.getElementById('comic-series-order')?.value || 0),
      is_published: Boolean(document.getElementById('comic-series-published')?.checked)
    };

    const res = await callApi('saveComicSeries', payload);
    if (!res || !res.success) {
      showToast((res && res.message) || 'Lưu bộ truyện thất bại!', 'error');
      return;
    }

    if (res.data && res.data.id) {
      _selectedSeriesId = res.data.id;
    }
    adminCloseSeriesModal();
    showToast('Đã lưu bộ truyện thành công!', 'success');
    await initAdminComicsTab(true);
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

export async function adminDeleteComicSeries(seriesId) {
  const target = _seriesList.find(s => isIdEqual(s.id, seriesId));
  const name = target ? target.title : `#${seriesId}`;
  if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
    if (!window.confirm(`Xóa bộ truyện "${name}" và toàn bộ các tập bên trong?`)) return;
  }

  const res = await callApi('deleteComicSeries', { id: seriesId });
  if (!res || !res.success) {
    showToast((res && res.message) || 'Không thể xóa bộ truyện.', 'error');
    return;
  }
  if (isIdEqual(_selectedSeriesId, seriesId)) _selectedSeriesId = null;
  showToast('Đã xóa bộ truyện!', 'success');
  await initAdminComicsTab(true);
}

// ====================================================================
// MODAL TẬP TRUYỆN (CHAPTER)
// ====================================================================

export function adminSwitchChapterSourceType(sourceType) {
  const type = String(sourceType || 'pdf').toLowerCase() === 'images' ? 'images' : 'pdf';
  const typeInput = document.getElementById('comic-chapter-source-type');
  if (typeInput) typeInput.value = type;

  const pdfBox = document.getElementById('comic-chapter-pdf-fields');
  const imgBox = document.getElementById('comic-chapter-images-fields');
  const pdfTabBtn = document.getElementById('btn-comic-src-pdf');
  const imgTabBtn = document.getElementById('btn-comic-src-images');

  if (pdfBox) pdfBox.classList.toggle('hidden', type !== 'pdf');
  if (imgBox) imgBox.classList.toggle('hidden', type !== 'images');
  if (pdfTabBtn) {
    pdfTabBtn.className = `bht-btn bht-btn-xs flex-1 justify-center ${type === 'pdf' ? 'bht-btn-primary' : 'bht-btn-secondary'}`;
  }
  if (imgTabBtn) {
    imgTabBtn.className = `bht-btn bht-btn-xs flex-1 justify-center ${type === 'images' ? 'bht-btn-primary' : 'bht-btn-secondary'}`;
  }
}

function updateScannedPagesPreview(pages = []) {
  _scannedPages = Array.isArray(pages) ? pages : [];
  const statusEl = document.getElementById('comic-scan-status');
  const manualTextarea = document.getElementById('comic-chapter-pages-manual');

  if (statusEl) {
    statusEl.textContent = _scannedPages.length > 0
      ? `Đã sẵn sàng ${_scannedPages.length} trang ảnh (${_scannedPages.map(p => p.name).slice(0, 3).join(', ')}${_scannedPages.length > 3 ? '...' : ''}).`
      : 'Chưa có danh sách trang ảnh. Bấm "Quét ảnh từ Drive" hoặc dán mỗi dòng 1 link/ID ảnh bên dưới.';
  }
  if (manualTextarea && _scannedPages.length > 0) {
    manualTextarea.value = _scannedPages.map(p => p.url || p.file_id).filter(Boolean).join('\n');
  }
}

export function adminOpenChapterModal(chapterId = null, seriesId = null) {
  const modal = document.getElementById('admin-comic-chapter-modal');
  if (!modal) return;

  const chap = chapterId ? _chaptersList.find(c => isIdEqual(c.id, chapterId)) : null;
  const targetSeriesId = chap ? chap.series_id : (seriesId || _selectedSeriesId);
  const existingChaps = _chaptersList.filter(c => isIdEqual(c.series_id, targetSeriesId));
  const nextNum = existingChaps.reduce((m, c) => Math.max(m, Number(c.chapter_number) || 0), 0) + 1;

  const titleEl = document.getElementById('admin-comic-chapter-modal-title');
  if (titleEl) titleEl.textContent = chap ? 'Chỉnh sửa Tập truyện' : 'Thêm Tập truyện mới';

  document.getElementById('comic-chapter-id').value = chap ? String(chap.id) : '';
  document.getElementById('comic-chapter-series-id').value = targetSeriesId ? String(targetSeriesId) : '';
  document.getElementById('comic-chapter-number').value = chap ? String(chap.chapter_number || 1) : String(nextNum);
  document.getElementById('comic-chapter-title').value = chap ? (chap.title || '') : '';
  document.getElementById('comic-chapter-summary').value = chap ? (chap.summary || '') : '';
  document.getElementById('comic-chapter-pdf-url').value = chap ? (chap.pdf_url || '') : '';
  document.getElementById('comic-chapter-folder-url').value = chap ? (chap.drive_folder_id || '') : '';
  document.getElementById('comic-chapter-published').checked = chap ? (chap.is_published !== false) : true;

  const manualTextarea = document.getElementById('comic-chapter-pages-manual');
  if (manualTextarea) manualTextarea.value = '';

  // Populate optional linked_session_id dropdown
  const sessionSelect = document.getElementById('comic-chapter-session-id');
  if (sessionSelect) {
    const sessions = Array.isArray(appState.attendance) ? appState.attendance : [];
    sessionSelect.innerHTML = '<option value="">-- Không gắn buổi học --</option>' + sessions.map(s => {
      const sel = chap && isIdEqual(chap.linked_session_id, s.id) ? 'selected' : '';
      return `<option value="${escapeHtml(String(s.id))}" ${sel}>${escapeHtml(s.session_name || s.title || `Buổi #${s.id}`)}</option>`;
    }).join('');
  }

  adminSwitchChapterSourceType(chap ? chap.source_type : 'images');
  updateScannedPagesPreview(chap && chap.source_type === 'images' ? (chap.pages || []) : []);
  setR2ProgressUi(false, 0, '');

  modal.classList.remove('hidden');
}

export function adminCloseChapterModal() {
  const modal = document.getElementById('admin-comic-chapter-modal');
  if (modal) modal.classList.add('hidden');
}

export async function adminScanComicDriveFolder() {
  const folderInput = document.getElementById('comic-chapter-folder-url');
  const scanBtn = document.getElementById('btn-scan-comic-folder');
  const raw = String(folderInput?.value || '').trim();
  if (!raw) {
    showToast('Vui lòng dán link thư mục Google Drive trước!', 'warning');
    return;
  }

  setButtonLoading(scanBtn, true, 'Đang quét...');
  try {
    const res = await callApi('scanComicDriveFolder', { drive_folder_url: raw });
    if (!res || !res.success || !res.data) {
      showToast((res && res.message) || 'Không thể quét thư mục Drive.', 'error');
      return;
    }
    const pages = Array.isArray(res.data.pages) ? res.data.pages : [];
    if (res.data.folder_id && folderInput) {
      folderInput.value = res.data.folder_id;
    }
    updateScannedPagesPreview(pages);
    showToast(`Đã quét được ${pages.length} trang ảnh từ Drive!`, 'success');
  } finally {
    setButtonLoading(scanBtn, false);
  }
}

function parseManualPages(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  return lines.map((line, idx) => {
    const existing = _scannedPages.find(p => p.url === line || (p.file_id && p.file_id === line));
    if (existing) return existing;
    const isHttp = /^https?:\/\//i.test(line);
    const isDrive = /drive\.google\.com|googleusercontent\.com/i.test(line);
    const fid = (!isHttp || isDrive) ? extractDriveId(line) : '';
    return {
      file_id: fid || (!isHttp ? line : ''),
      url: isHttp ? line : '',
      name: `Trang_${String(idx + 1).padStart(2, '0')}`,
      size_kb: 0
    };
  });
}

function getChapterSeriesSlugAndNumber() {
  const seriesIdVal = document.getElementById('comic-chapter-series-id')?.value || '';
  const series = _seriesList.find(s => isIdEqual(s.id, seriesIdVal));
  const seriesSlug = (series && series.slug)
    ? String(series.slug).trim()
    : (series && series.title ? buildComicSlug(series.title) : `series-${seriesIdVal || '1'}`);
  const chapterNumber = Math.max(1, Number(document.getElementById('comic-chapter-number')?.value || 1));
  return { seriesSlug, chapterNumber };
}

function setR2ProgressUi(visible, pct = 0, text = '') {
  const box = document.getElementById('comic-r2-progress-box');
  const bar = document.getElementById('comic-r2-progress-bar');
  const status = document.getElementById('comic-r2-status');
  if (box) box.classList.toggle('hidden', !visible);
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, Number(pct) || 0))}%`;
  if (status) status.textContent = text || '';
}

function applyR2UploadedPages(uploadedPages) {
  adminSwitchChapterSourceType('images');
  updateScannedPagesPreview(uploadedPages);
  const manualTextarea = document.getElementById('comic-chapter-pages-manual');
  if (manualTextarea && uploadedPages.length > 0) {
    manualTextarea.value = uploadedPages.map(p => p.url).filter(Boolean).join('\n');
  }
  const totalKb = uploadedPages.reduce((sum, p) => sum + (Number(p.size_kb) || 0), 0);
  setR2ProgressUi(true, 100, `Đã đẩy ${uploadedPages.length} trang WebP lên R2 (~${totalKb} KB). Hãy bấm "Lưu Tập truyện" để hoàn tất!`);
  showToast(`Đã đẩy ${uploadedPages.length} trang WebP lên R2! Bấm "Lưu Tập truyện" để lưu.`, 'success');
}

if (typeof document !== 'undefined' && !window._bhtComicR2GlobalChangeBound) {
  window._bhtComicR2GlobalChangeBound = true;
  document.addEventListener('change', (ev) => {
    const target = ev && ev.target;
    if (target && target.id === 'comic-r2-local-files') {
      adminHandleComicR2FilesChange(target);
    }
  });
}

export function adminPickComicR2Files() {
  const input = document.getElementById('comic-r2-local-files');
  if (input) {
    input.value = '';
    input.click();
  }
}

export async function adminHandleComicR2FilesChange(inputEl) {
  const files = inputEl?.files;
  if (!files || files.length === 0) return;

  // Tự điền tên tập nếu đang để trống
  const titleInput = document.getElementById('comic-chapter-title');
  if (titleInput && !titleInput.value.trim()) {
    const rawName = String(files[0].name || '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (rawName) titleInput.value = rawName;
  }

  const pickBtn = document.getElementById('btn-comic-pick-r2');
  const driveBtn = document.getElementById('btn-comic-drive-to-r2');
  setButtonLoading(pickBtn, true, 'Đang xử lý...');
  if (driveBtn) driveBtn.disabled = true;
  setR2ProgressUi(true, 2, 'Đang chuẩn bị...');

  try {
    const { seriesSlug, chapterNumber } = getChapterSeriesSlugAndNumber();
    const { uploadLocalFilesToR2 } = await import('./adminComicR2Uploader.js');
    const uploadedPages = await uploadLocalFilesToR2({
      files,
      seriesSlug,
      chapterNumber,
      onProgress: (pct, msg) => setR2ProgressUi(true, pct, msg)
    });
    applyR2UploadedPages(uploadedPages);
  } catch (err) {
    setR2ProgressUi(true, 0, 'Lỗi: ' + (err?.message || err));
    showToast(err?.message || 'Lỗi tối ưu & tải lên R2.', 'error');
  } finally {
    setButtonLoading(pickBtn, false);
    if (driveBtn) driveBtn.disabled = false;
  }
}

export async function adminOptimizeDriveToR2() {
  const pickBtn = document.getElementById('btn-comic-pick-r2');
  const driveBtn = document.getElementById('btn-comic-drive-to-r2');
  const sourceType = document.getElementById('comic-chapter-source-type')?.value || 'pdf';
  const pdfUrl = document.getElementById('comic-chapter-pdf-url')?.value || '';
  const manualRaw = document.getElementById('comic-chapter-pages-manual')?.value || '';
  const pages = sourceType === 'images'
    ? (manualRaw.trim() ? parseManualPages(manualRaw) : _scannedPages)
    : [];

  setButtonLoading(driveBtn, true, 'Đang kéo về...');
  if (pickBtn) pickBtn.disabled = true;
  setR2ProgressUi(true, 2, 'Đang kết nối Google Drive...');

  try {
    const { seriesSlug, chapterNumber } = getChapterSeriesSlugAndNumber();
    const { optimizeDriveToR2 } = await import('./adminComicR2Uploader.js');
    const uploadedPages = await optimizeDriveToR2({
      sourceType,
      pdfUrl,
      pages,
      seriesSlug,
      chapterNumber,
      onProgress: (pct, msg) => setR2ProgressUi(true, pct, msg)
    });
    applyR2UploadedPages(uploadedPages);
  } catch (err) {
    setR2ProgressUi(true, 0, 'Lỗi: ' + (err?.message || err));
    showToast(err?.message || 'Lỗi kéo từ Drive sang R2.', 'error');
  } finally {
    setButtonLoading(driveBtn, false);
    if (pickBtn) pickBtn.disabled = false;
  }
}

export async function handleSaveComicChapter(ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const submitBtn = document.getElementById('btn-save-comic-chapter');
  setButtonLoading(submitBtn, true, 'Đang lưu...');

  try {
    const idVal = document.getElementById('comic-chapter-id')?.value || '';
    const seriesIdVal = document.getElementById('comic-chapter-series-id')?.value || '';
    const sourceType = document.getElementById('comic-chapter-source-type')?.value || 'pdf';
    const sessionVal = document.getElementById('comic-chapter-session-id')?.value || '';
    const manualRaw = document.getElementById('comic-chapter-pages-manual')?.value || '';

    const pages = sourceType === 'images'
      ? (manualRaw.trim() ? parseManualPages(manualRaw) : _scannedPages)
      : [];

    const payload = {
      id: idVal ? Number(idVal) : null,
      series_id: Number(seriesIdVal),
      chapter_number: Number(document.getElementById('comic-chapter-number')?.value || 1),
      title: document.getElementById('comic-chapter-title')?.value || '',
      summary: document.getElementById('comic-chapter-summary')?.value || '',
      source_type: sourceType,
      pdf_url: document.getElementById('comic-chapter-pdf-url')?.value || '',
      drive_folder_id: document.getElementById('comic-chapter-folder-url')?.value || '',
      pages,
      linked_session_id: sessionVal ? Number(sessionVal) : null,
      is_published: Boolean(document.getElementById('comic-chapter-published')?.checked)
    };

    const res = await callApi('saveComicChapter', payload);
    if (!res || !res.success) {
      showToast((res && res.message) || 'Lưu tập truyện thất bại!', 'error');
      return;
    }

    adminCloseChapterModal();
    showToast('Đã lưu tập truyện thành công!', 'success');
    await initAdminComicsTab(true);
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

export async function adminDeleteComicChapter(chapterId) {
  const target = _chaptersList.find(c => isIdEqual(c.id, chapterId));
  const name = target ? target.title : `#${chapterId}`;
  if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
    if (!window.confirm(`Xóa tập truyện "${name}"?`)) return;
  }

  const res = await callApi('deleteComicChapter', { id: chapterId });
  if (!res || !res.success) {
    showToast((res && res.message) || 'Không thể xóa tập truyện.', 'error');
    return;
  }
  showToast('Đã xóa tập truyện!', 'success');
  await initAdminComicsTab(true);
}

export function adminPreviewComicChapter(chapterId) {
  const chap = _chaptersList.find(c => isIdEqual(c.id, chapterId));
  if (!chap) {
    showToast('Không tìm thấy tập truyện.', 'error');
    return;
  }
  const seriesChaps = _chaptersList.filter(c => isIdEqual(c.series_id, chap.series_id));
  openComicChapterReader(chap, seriesChaps);
}

// ====================================================================
// MODAL QUÉT THƯ MỤC GỐC DRIVE & SMART UPSERT (CÁCH 3)
// ====================================================================

export function adminOpenRootSyncModal() {
  const modal = document.getElementById('admin-comic-root-sync-modal');
  if (!modal) return;
  _lastRootScanData = null;
  const confirmBtn = document.getElementById('btn-confirm-comic-root-sync');
  if (confirmBtn) confirmBtn.disabled = true;
  const previewEl = document.getElementById('comic-root-scan-preview');
  if (previewEl) {
    previewEl.innerHTML = `
      <div class="p-6 text-center text-xs text-ink-muted rounded-xl border border-dashed border-hairline">
        Dán link thư mục gốc Drive rồi bấm <strong>Quét Drive</strong> để xem trước danh sách bộ &amp; tập trước khi đồng bộ.
      </div>
    `;
  }
  modal.classList.remove('hidden');
}

export function adminCloseRootSyncModal() {
  const modal = document.getElementById('admin-comic-root-sync-modal');
  if (modal) modal.classList.add('hidden');
}

export async function adminScanComicRoot() {
  const urlInput = document.getElementById('comic-root-folder-url');
  const scanBtn = document.getElementById('btn-scan-comic-root');
  const previewEl = document.getElementById('comic-root-scan-preview');
  const confirmBtn = document.getElementById('btn-confirm-comic-root-sync');

  const rawUrl = String(urlInput?.value || '').trim();
  if (!rawUrl) {
    showToast('Vui lòng dán link thư mục gốc Google Drive!', 'warning');
    return;
  }

  setButtonLoading(scanBtn, true, 'Đang quét...');
  if (confirmBtn) confirmBtn.disabled = true;

  try {
    const res = await callApi('scanComicLibraryRoot', { root_folder_url: rawUrl });
    if (!res || !res.success || !res.data) {
      showToast((res && res.message) || 'Không thể quét thư mục gốc Drive.', 'error');
      return;
    }

    _lastRootScanData = res.data;
    if (previewEl) {
      previewEl.innerHTML = renderComicRootScanPreview(res.data, _seriesList, _chaptersList);
    }
    if (confirmBtn) {
      confirmBtn.disabled = !(Array.isArray(res.data.series) && res.data.series.length > 0);
    }
    showToast(`Đã quét xong ${res.data.series_count || 0} bộ truyện (${res.data.chapter_count || 0} tập)!`, 'success');
  } finally {
    setButtonLoading(scanBtn, false);
  }
}

export async function handleConfirmComicRootSync(ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  if (!_lastRootScanData || !Array.isArray(_lastRootScanData.series) || _lastRootScanData.series.length === 0) {
    showToast('Vui lòng quét thư mục Drive trước khi đồng bộ!', 'warning');
    return;
  }

  const confirmBtn = document.getElementById('btn-confirm-comic-root-sync');
  setButtonLoading(confirmBtn, true, 'Đang đồng bộ...');
  try {
    const res = await callApi('syncComicLibraryFromScan', { series: _lastRootScanData.series });
    if (!res || !res.success) {
      showToast((res && res.message) || 'Đồng bộ truyện thất bại!', 'error');
      return;
    }
    const d = res.data || {};
    adminCloseRootSyncModal();
    showToast(
      `Đồng bộ xong: +${d.series_created || 0} bộ mới, cập nhật ${d.series_updated || 0} bộ; +${d.chapters_created || 0} tập mới, cập nhật ${d.chapters_updated || 0} tập.`,
      'success'
    );
    await initAdminComicsTab(true);
  } finally {
    setButtonLoading(confirmBtn, false);
  }
}

export async function adminToggleComicStats() {
  const container = document.getElementById('admin-comic-stats-container');
  if (!container) return;

  if (!container.classList.contains('hidden')) {
    container.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');
  container.innerHTML = renderTableSkeleton(3);
  try {
    const res = await callApi('getComicViewStats', {}, { skipCache: true });
    if (!res || !res.success || !res.data) {
      container.innerHTML = `<div class="bht-card bg-surface p-4 text-xs text-err">${escapeHtml((res && res.message) || 'Không tải được thống kê lượt đọc.')}</div>`;
      return;
    }
    container.innerHTML = renderAdminComicViewStats(res.data);
  } catch (err) {
    container.innerHTML = '<div class="bht-card bg-surface p-4 text-xs text-err">Lỗi kết nối khi tải thống kê lượt đọc.</div>';
  }
}
