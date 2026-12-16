// ====================================================================
// NHÓM 6: TRUYỆN TRANH HỌC THUẬT (COMIC SERIES & CHAPTERS)
// Ban Học Thuật - CLB Tin Học VNUF2
// Canonical Supabase PostgreSQL v2.2 (100% snake_case)
// ====================================================================

import {
  extractDriveId,
  safePostgresId,
  normalizeSupabaseResponse
} from '../apiHelpers.js';

/**
 * Tạo slug URL-safe từ tiêu đề tiếng Việt
 * @param {string} title
 * @returns {string}
 */
export function buildComicSlug(title) {
  const raw = String(title || '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return raw ? raw.slice(0, 80) : `comic-${Date.now()}`;
}

/**
 * Chuẩn hóa bản ghi comic_series (snake_case)
 * @param {any} row
 */
export function normalizeComicSeriesRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    id: row.id ?? null,
    slug: String(row.slug || '').trim(),
    title: String(row.title || '').trim(),
    topic: String(row.topic || 'Chuyên đề CLB').trim(),
    summary: String(row.summary || '').trim(),
    cover_url: String(row.cover_url || '').trim(),
    is_published: row.is_published !== false,
    sort_order: Number(row.sort_order) || 0,
    created_at: row.created_at || ''
  };
}

/**
 * Chuẩn hóa bản ghi comic_chapters (snake_case)
 * @param {any} row
 */
export function normalizeComicChapterRow(row) {
  if (!row || typeof row !== 'object') return row;
  const sourceType = String(row.source_type || 'pdf').trim().toLowerCase() === 'images' ? 'images' : 'pdf';
  let pages = [];
  if (Array.isArray(row.pages)) {
    pages = row.pages;
  } else if (typeof row.pages === 'string' && row.pages.trim()) {
    try {
      const parsed = JSON.parse(row.pages);
      if (Array.isArray(parsed)) pages = parsed;
    } catch (_) {}
  }

  const isDriveUrl = (u) => /drive\.google\.com|googleusercontent\.com/i.test(String(u || ''));

  const normalizedPages = pages
    .map((p, idx) => {
      if (typeof p === 'string') {
        const clean = p.trim();
        if (!clean) return null;
        const isHttp = /^https?:\/\//i.test(clean);
        const fid = (!isHttp || isDriveUrl(clean)) ? extractDriveId(clean) : '';
        return {
          file_id: fid || (!isHttp ? clean : ''),
          url: isHttp ? clean : '',
          name: `Trang_${String(idx + 1).padStart(2, '0')}`,
          size_kb: 0
        };
      }
      if (!p || typeof p !== 'object') return null;
      const url = String(p.url || '').trim();
      const isNonDriveUrl = Boolean(url) && !isDriveUrl(url) && (/^https?:\/\/|\.\/|\//i.test(url));
      const fid = isNonDriveUrl ? '' : String(p.file_id || extractDriveId(url) || '').trim();
      if (!fid && !url) return null;
      const out = {
        file_id: fid,
        url,
        name: String(p.name || `Trang_${String(idx + 1).padStart(2, '0')}`),
        size_kb: Number(p.size_kb) || 0
      };
      if (p.w) out.w = Number(p.w);
      if (p.h) out.h = Number(p.h);
      return out;
    })
    .filter(Boolean);

  return {
    id: row.id ?? null,
    series_id: row.series_id ?? null,
    chapter_number: Number(row.chapter_number) || 1,
    title: String(row.title || '').trim(),
    summary: String(row.summary || '').trim(),
    source_type: sourceType,
    pdf_url: String(row.pdf_url || '').trim(),
    drive_folder_id: String(row.drive_folder_id || '').trim(),
    pages: normalizedPages,
    page_count: Number(row.page_count) || normalizedPages.length,
    linked_session_id: row.linked_session_id ?? null,
    is_published: row.is_published !== false,
    created_at: row.created_at || ''
  };
}

/**
 * Xử lý truy vấn & ghi Supabase cho phân hệ Truyện Tranh
 * @param {string} action
 * @param {any} payload
 * @param {any} client
 * @returns {Promise<any|null>}
 */
export async function handleComicsSupabase(action, payload, client) {
  if (action === 'getComicCatalog') {
    const [seriesRes, chaptersRes] = await Promise.all([
      client
        .from('comic_series')
        .select('id, slug, title, topic, summary, cover_url, is_published, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true }),
      client
        .from('comic_chapters')
        .select('id, series_id, chapter_number, title, summary, source_type, pdf_url, drive_folder_id, pages, page_count, linked_session_id, is_published, created_at')
        .order('chapter_number', { ascending: true })
        .order('id', { ascending: true })
    ]);

    if (seriesRes.error) throw seriesRes.error;
    if (chaptersRes.error) throw chaptersRes.error;
    const series = (seriesRes.data || []).map(normalizeComicSeriesRow);
    const chapters = (chaptersRes.data || []).map(normalizeComicChapterRow);
    return {
      success: true,
      data: { series, chapters }
    };
  }

  if (action === 'saveComicSeries') {
    const id = safePostgresId(payload?.id);
    const title = String(payload?.title || '').trim();
    if (!title) {
      return { success: false, errorCode: 'MISSING_TITLE', message: 'Vui lòng nhập tên bộ truyện!' };
    }

    const rowData = {
      slug: String(payload?.slug || '').trim() || buildComicSlug(title),
      title,
      topic: String(payload?.topic || 'Chuyên đề CLB').trim() || 'Chuyên đề CLB',
      summary: String(payload?.summary || '').trim(),
      cover_url: String(payload?.cover_url || '').trim(),
      is_published: payload?.is_published !== false,
      sort_order: Number(payload?.sort_order) || 0
    };

    const res = id
      ? await client.from('comic_series').update(rowData).eq('id', id).select().single()
      : await client.from('comic_series').insert([rowData]).select().single();

    if (res.error) throw res.error;
    const saved = normalizeComicSeriesRow(res.data);
    return { success: true, data: saved };
  }

  if (action === 'deleteComicSeries') {
    const id = safePostgresId(payload?.id || payload?.series_id);
    if (!id) {
      return { success: false, errorCode: 'INVALID_ID', message: 'Thiếu ID bộ truyện cần xóa.' };
    }
    const res = await client.from('comic_series').delete().eq('id', id);
    if (res.error) throw res.error;
    return { success: true };
  }

  if (action === 'saveComicChapter') {
    const id = safePostgresId(payload?.id);
    const seriesId = safePostgresId(payload?.series_id);
    const title = String(payload?.title || '').trim();
    if (!seriesId) {
      return { success: false, errorCode: 'MISSING_SERIES_ID', message: 'Thiếu bộ truyện cha.' };
    }
    if (!title) {
      return { success: false, errorCode: 'MISSING_TITLE', message: 'Vui lòng nhập tên tập truyện!' };
    }

    const sourceType = String(payload?.source_type || 'pdf').trim().toLowerCase() === 'images' ? 'images' : 'pdf';
    const pdfUrl = String(payload?.pdf_url || '').trim();
    const rawFolder = String(payload?.drive_folder_id || '').trim();
    const folderId = extractDriveId(rawFolder) || rawFolder;
    const pages = Array.isArray(payload?.pages) ? payload.pages : [];

    if (sourceType === 'pdf' && !pdfUrl) {
      return { success: false, errorCode: 'MISSING_PDF_URL', message: 'Vui lòng dán link PDF Google Drive cho tập truyện!' };
    }
    if (sourceType === 'images' && pages.length === 0) {
      return { success: false, errorCode: 'MISSING_PAGES', message: 'Vui lòng quét ảnh từ Drive hoặc nhập ít nhất 1 trang ảnh!' };
    }

    const rowData = {
      series_id: seriesId,
      chapter_number: Math.max(1, Number(payload?.chapter_number) || 1),
      title,
      summary: String(payload?.summary || '').trim(),
      source_type: sourceType,
      pdf_url: sourceType === 'pdf' ? pdfUrl : '',
      drive_folder_id: sourceType === 'images' ? folderId : '',
      pages: sourceType === 'images' ? pages : [],
      page_count: sourceType === 'images' ? pages.length : 0,
      linked_session_id: safePostgresId(payload?.linked_session_id),
      is_published: payload?.is_published !== false
    };

    const res = id
      ? await client.from('comic_chapters').update(rowData).eq('id', id).select().single()
      : await client.from('comic_chapters').insert([rowData]).select().single();

    if (res.error) throw res.error;
    const saved = normalizeComicChapterRow(res.data);
    return { success: true, data: saved };
  }

  if (action === 'deleteComicChapter') {
    const id = safePostgresId(payload?.id || payload?.chapter_id);
    if (!id) {
      return { success: false, errorCode: 'INVALID_ID', message: 'Thiếu ID tập truyện cần xóa.' };
    }
    const res = await client.from('comic_chapters').delete().eq('id', id);
    if (res.error) throw res.error;
    return { success: true };
  }

  if (action === 'syncComicLibraryFromScan') {
    const incomingSeries = Array.isArray(payload?.series) ? payload.series : [];
    if (incomingSeries.length === 0) {
      return { success: false, errorCode: 'EMPTY_SCAN', message: 'Không có bộ truyện nào để đồng bộ.' };
    }

    const existingSeriesRes = await client
      .from('comic_series')
      .select('id, slug, title');
    if (existingSeriesRes.error) throw existingSeriesRes.error;
    const existingSeries = existingSeriesRes.data || [];
    const seriesBySlug = new Map(existingSeries.map(s => [String(s.slug || '').trim(), s]));

    let seriesCreated = 0;
    let seriesUpdated = 0;
    let chaptersCreated = 0;
    let chaptersUpdated = 0;

    for (const sItem of incomingSeries) {
      const title = String(sItem?.title || '').trim();
      if (!title) continue;
      const slug = String(sItem?.slug || '').trim() || buildComicSlug(title);
      const existing = seriesBySlug.get(slug);

      const sRow = {
        slug,
        title,
        topic: String(sItem?.topic || 'Chuyên đề CLB').trim() || 'Chuyên đề CLB',
        summary: String(sItem?.summary || '').trim(),
        cover_url: String(sItem?.cover_url || '').trim(),
        is_published: sItem?.is_published !== false,
        sort_order: Number(sItem?.sort_order) || 0
      };

      const savedSeriesRes = existing
        ? await client.from('comic_series').update(sRow).eq('id', existing.id).select().single()
        : await client.from('comic_series').insert([sRow]).select().single();
      if (savedSeriesRes.error) throw savedSeriesRes.error;
      const savedSeries = savedSeriesRes.data;
      if (existing) seriesUpdated += 1;
      else seriesCreated += 1;

      const chaps = Array.isArray(sItem?.chapters) ? sItem.chapters : [];
      if (chaps.length === 0) continue;

      const existingChapsRes = await client
        .from('comic_chapters')
        .select('id, chapter_number')
        .eq('series_id', savedSeries.id);
      if (existingChapsRes.error) throw existingChapsRes.error;
      const existingChaps = existingChapsRes.data || [];
      const chapByNum = new Map(existingChaps.map(c => [Number(c.chapter_number), c]));

      for (const cItem of chaps) {
        const cNum = Math.max(1, Number(cItem?.chapter_number) || 1);
        const sourceType = String(cItem?.source_type || 'pdf').trim().toLowerCase() === 'images' ? 'images' : 'pdf';
        const pages = sourceType === 'images' && Array.isArray(cItem?.pages) ? cItem.pages : [];
        const cRow = {
          series_id: savedSeries.id,
          chapter_number: cNum,
          title: String(cItem?.title || `Tập ${cNum}`).trim(),
          summary: String(cItem?.summary || '').trim(),
          source_type: sourceType,
          pdf_url: sourceType === 'pdf' ? String(cItem?.pdf_url || '').trim() : '',
          drive_folder_id: sourceType === 'images' ? String(cItem?.drive_folder_id || '').trim() : '',
          pages,
          page_count: sourceType === 'images' ? pages.length : 0,
          is_published: cItem?.is_published !== false
        };
        const existingChap = chapByNum.get(cNum);
        const savedChapRes = existingChap
          ? await client.from('comic_chapters').update(cRow).eq('id', existingChap.id).select().single()
          : await client.from('comic_chapters').insert([cRow]).select().single();
        if (savedChapRes.error) throw savedChapRes.error;
        if (existingChap) chaptersUpdated += 1;
        else chaptersCreated += 1;
      }
    }

    return {
      success: true,
      data: {
        series_created: seriesCreated,
        series_updated: seriesUpdated,
        chapters_created: chaptersCreated,
        chapters_updated: chaptersUpdated
      }
    };
  }

  if (action === 'recordComicView') {
    const seriesId = safePostgresId(payload?.series_id);
    const chapterId = safePostgresId(payload?.chapter_id);
    if (!seriesId || !chapterId) {
      return { success: false, errorCode: 'INVALID_PARAMS', message: 'Thiếu ID bộ/tập truyện.' };
    }
    const { data, error } = await client.rpc('record_comic_view', {
      p_series_id: seriesId,
      p_chapter_id: chapterId
    });
    if (error) throw error;
    return { success: Boolean(data?.success !== false), data };
  }

  if (action === 'getComicViewStats') {
    const { data, error } = await client
      .from('comic_views')
      .select('id, mssv, series_id, chapter_id, view_count, first_viewed_at, last_viewed_at, members(full_name, class_name), comic_series(title), comic_chapters(chapter_number, title)')
      .order('last_viewed_at', { ascending: false })
      .limit(300);
    if (error) throw error;

    const rawRows = Array.isArray(data) ? data : [];
    const uniqueSet = new Set();
    const chapterTotals = new Map();
    let totalViews = 0;

    const rows = rawRows.map((r) => {
      const memberObj = Array.isArray(r.members) ? r.members[0] : (r.members || {});
      const seriesObj = Array.isArray(r.comic_series) ? r.comic_series[0] : (r.comic_series || {});
      const chapObj = Array.isArray(r.comic_chapters) ? r.comic_chapters[0] : (r.comic_chapters || {});
      const vc = Number(r.view_count) || 1;
      totalViews += vc;
      if (r.mssv) uniqueSet.add(String(r.mssv).trim().toUpperCase());

      const chapKey = String(r.chapter_id || '');
      if (chapKey) {
        const prev = chapterTotals.get(chapKey) || {
          chapter_id: r.chapter_id,
          chapter_number: Number(chapObj?.chapter_number) || 1,
          title: chapObj?.title || `Tập #${r.chapter_id}`,
          views: 0
        };
        prev.views += vc;
        chapterTotals.set(chapKey, prev);
      }

      return {
        id: r.id,
        mssv: String(r.mssv || '').trim().toUpperCase(),
        full_name: memberObj?.full_name || '',
        class_name: memberObj?.class_name || '',
        series_id: r.series_id,
        series_title: seriesObj?.title || '',
        chapter_id: r.chapter_id,
        chapter_number: Number(chapObj?.chapter_number) || 1,
        chapter_title: chapObj?.title || '',
        view_count: vc,
        first_viewed_at: r.first_viewed_at || '',
        last_viewed_at: r.last_viewed_at || ''
      };
    });

    let topChapter = null;
    chapterTotals.forEach((item) => {
      if (!topChapter || item.views > topChapter.views) topChapter = item;
    });

    return {
      success: true,
      data: {
        total_views: totalViews,
        unique_readers: uniqueSet.size,
        top_chapter: topChapter,
        rows
      }
    };
  }

  return null;
}
