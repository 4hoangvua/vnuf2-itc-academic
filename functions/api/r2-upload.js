// ====================================================================
// CLOUDFLARE PAGES FUNCTION: R2 UPLOAD & DRIVE CORS PROXY (ADMIN ONLY)
// Endpoint: /api/r2-upload
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

const MAX_WEBP_BYTES = 10 * 1024 * 1024; // 10 MB / page safety cap
const KEY_REGEX = /^(?:comics\/[a-z0-9-]+\/tap-\d{2,3}\/\d{2,3}\.webp|birthday2512\/[a-z0-9_-]+\.webp)$/;
const DRIVE_ID_REGEX = /^[-\w]{10,80}$/;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function verifyAdminJwt(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const jwt = match ? match[1].trim() : '';
  if (!jwt) {
    return { ok: false, status: 401, message: 'Thiếu token xác thực (Authorization Bearer).' };
  }

  const supaUrl = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  const supaAnon = String(env.SUPABASE_ANON_KEY || '').trim();
  if (!supaUrl || !supaAnon) {
    return { ok: false, status: 500, message: 'Thiếu biến môi trường SUPABASE_URL hoặc SUPABASE_ANON_KEY trên Cloudflare Pages.' };
  }

  const userRes = await fetch(`${supaUrl}/auth/v1/user`, {
    headers: {
      apikey: supaAnon,
      Authorization: `Bearer ${jwt}`
    }
  });
  if (!userRes.ok) {
    return { ok: false, status: 401, message: 'Phiên đăng nhập Supabase đã hết hạn hoặc không hợp lệ.' };
  }

  const user = await userRes.json();
  const metaRole = String(user?.app_metadata?.role || user?.user_metadata?.role || '').trim().toLowerCase();
  if (metaRole === 'admin' || user?.app_metadata?.is_admin === true) {
    return { ok: true, user };
  }

  // Fallback: kiểm tra bảng members theo mssv (ưu tiên app_metadata.mssv hoặc prefix email shadow) rồi mới tới email
  let cleanMssv = String(user?.app_metadata?.mssv || user?.user_metadata?.mssv || '').trim().toUpperCase();
  const email = String(user?.email || '').trim();
  if (!cleanMssv && email) {
    cleanMssv = email.split('@')[0].trim().toUpperCase();
  }

  const queries = [];
  if (cleanMssv) {
    queries.push(`${supaUrl}/rest/v1/members?select=role,is_active&mssv=eq.${encodeURIComponent(cleanMssv)}&limit=1`);
  }
  if (email) {
    queries.push(`${supaUrl}/rest/v1/members?select=role,is_active&email=eq.${encodeURIComponent(email)}&limit=1`);
  }

  for (const qUrl of queries) {
    const memRes = await fetch(qUrl, {
      headers: {
        apikey: supaAnon,
        Authorization: `Bearer ${jwt}`
      }
    });
    if (memRes.ok) {
      const rows = await memRes.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      if (row && String(row.role || '').trim().toLowerCase() === 'admin' && row.is_active !== false) {
        return { ok: true, user };
      }
    }
  }

  return { ok: false, status: 403, message: 'Chỉ tài khoản Admin mới có quyền tải truyện lên Cloudflare R2.' };
}

async function handleDriveProxy(url) {
  const type = String(url.searchParams.get('type') || 'image').trim().toLowerCase();
  const fileId = String(url.searchParams.get('fileId') || '').trim();
  if (!DRIVE_ID_REGEX.test(fileId)) {
    return jsonResponse({ success: false, message: 'Drive File ID không hợp lệ.' }, 400);
  }

  const targetUrl = type === 'pdf'
    ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`
    : `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w1400`;

  let res = await fetch(targetUrl, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; VNUF2-Comic-Optimizer/1.0)' }
  });

  if (!res.ok) {
    return jsonResponse({ success: false, message: `Không thể tải tệp từ Google Drive (HTTP ${res.status}). Hãy kiểm tra quyền chia sẻ công khai.` }, 502);
  }

  let contentType = String(res.headers.get('Content-Type') || '').toLowerCase();
  if (type === 'pdf' && contentType.includes('text/html')) {
    const html = await res.text();
    const confirmMatch = html.match(/href="(\/uc\?export=download[^"]+)"/i)
      || html.match(/action="(https:\/\/drive\.usercontent\.google\.com\/download[^"]*)"/i);
    if (confirmMatch) {
      let nextUrl = confirmMatch[1].replace(/&amp;/g, '&');
      if (nextUrl.startsWith('/')) nextUrl = `https://drive.google.com${nextUrl}`;
      const uuidM = html.match(/name="uuid"\s+value="([^"]+)"/i);
      const idM = html.match(/name="id"\s+value="([^"]+)"/i);
      if (nextUrl.includes('drive.usercontent.google.com') && uuidM && idM) {
        nextUrl = `${nextUrl}?id=${encodeURIComponent(idM[1])}&export=download&confirm=t&uuid=${encodeURIComponent(uuidM[1])}`;
      }
      res = await fetch(nextUrl, { redirect: 'follow' });
      contentType = String(res.headers.get('Content-Type') || '').toLowerCase();
    }
    if (!res.ok || contentType.includes('text/html')) {
      return jsonResponse({
        success: false,
        message: 'Google Drive chặn tải tự động file PDF lớn. Vui lòng chọn file PDF trực tiếp từ máy tính của bạn!'
      }, 422);
    }
  }

  const buf = await res.arrayBuffer();
  return new Response(buf, {
    status: 200,
    headers: {
      'Content-Type': contentType || (type === 'pdf' ? 'application/pdf' : 'image/jpeg'),
      'Cache-Control': 'no-store'
    }
  });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'ping';
  if (action === 'ping') {
    return jsonResponse({
      success: true,
      r2_configured: Boolean(env.COMICS_BUCKET && env.R2_PUBLIC_URL)
    });
  }
  return jsonResponse({ success: false, message: 'Unsupported GET action.' }, 400);
}

export async function onRequestPost({ request, env }) {
  const auth = await verifyAdminJwt(request, env);
  if (!auth.ok) {
    return jsonResponse({ success: false, message: auth.message }, auth.status);
  }

  const url = new URL(request.url);
  const action = url.searchParams.get('action') || 'upload';

  if (action === 'fetch-drive') {
    return handleDriveProxy(url);
  }

  if (!env.COMICS_BUCKET || !env.R2_PUBLIC_URL) {
    return jsonResponse({
      success: false,
      message: 'Cloudflare Pages chưa gắn R2 Binding (COMICS_BUCKET) hoặc biến R2_PUBLIC_URL.'
    }, 500);
  }

  const key = String(url.searchParams.get('key') || '').trim().replace(/^\/+/, '');
  if (!KEY_REGEX.test(key) || key.includes('..')) {
    return jsonResponse({ success: false, message: `Đường dẫn key R2 không hợp lệ: ${key}` }, 400);
  }

  if (action === 'delete') {
    await env.COMICS_BUCKET.delete(key);
    return jsonResponse({ success: true, deleted: key });
  }

  const buf = await request.arrayBuffer();
  if (!buf || buf.byteLength === 0) {
    return jsonResponse({ success: false, message: 'Dữ liệu ảnh WebP rỗng.' }, 400);
  }
  if (buf.byteLength > MAX_WEBP_BYTES) {
    return jsonResponse({ success: false, message: 'Ảnh WebP vượt quá giới hạn 10 MB/trang.' }, 413);
  }

  await env.COMICS_BUCKET.put(key, buf, {
    httpMetadata: {
      contentType: 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    }
  });

  const base = String(env.R2_PUBLIC_URL).replace(/\/+$/, '');
  return jsonResponse({
    success: true,
    key,
    url: `${base}/${key}`,
    size: buf.byteLength
  });
}
