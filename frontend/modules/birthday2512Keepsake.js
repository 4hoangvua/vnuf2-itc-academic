// ====================================================================
// BỘ VẼ ẢNH LƯU NIỆM 25/12 (THIỆP CÁ NHÂN + POSTER KỶ YẾU) — CANVAS 2D
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Dùng lại ngôn ngữ "Thư Tay" sẵn có của Phòng 25/12:
// giấy kem kẻ dòng, băng washi, sáp niêm phong màu nến, chữ viết tay
// Patrick Hand, chữ ký Dancing Script. Font đều hỗ trợ tiếng Việt.
// Contract xuất:
// - renderMemberKeepsakeCanvas(data) -> Promise<HTMLCanvasElement>
// - renderClubPosterCanvas(data)     -> Promise<HTMLCanvasElement>
// - downloadCanvasPng(canvas, filename)
// ====================================================================

import { CANDLE_COLORS } from './birthday2512Svg.js';

const FONT_LINK_ID = 'bday-keepsake-fonts';
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&family=Patrick+Hand&family=Newsreader:wght@500;600;700&display=swap';
const LOGO_SRC = './assets/images/logo-clb.png';

const FONT = {
  hand: '"Patrick Hand", "Segoe Print", cursive',
  sign: '"Dancing Script", "Brush Script MT", cursive',
  serif: 'Newsreader, "Times New Roman", serif',
  sans: '"Plus Jakarta Sans", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace'
};

const C = {
  desk: '#EFE7DA',
  paper: '#FDF8EE',
  paperEdge: 'rgba(180, 83, 9, 0.26)',
  rule: 'rgba(180, 83, 9, 0.13)',
  margin: 'rgba(190, 18, 60, 0.20)',
  ink: '#29211A',
  inkSoft: '#6B4F35',
  inkMuted: '#8A6A4A',
  wine: '#881337',
  tape: 'rgba(245, 158, 11, 0.32)',
  hair: 'rgba(41, 33, 26, 0.18)'
};

// ---------- Tiện ích chung ----------

function resolveCandle(colorId) {
  const key = String(colorId || 'amber').trim().toLowerCase();
  return CANDLE_COLORS.find((c) => c.id === key) || CANDLE_COLORS[0];
}

function cleanText(text) {
  return String(text || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Nạp font viết tay + serif hỗ trợ tiếng Việt trước khi vẽ (Canvas không tự tải font chưa dùng trong DOM)
 */
async function ensureKeepsakeFonts() {
  if (typeof document === 'undefined') return;
  if (!document.getElementById(FONT_LINK_ID)) {
    const link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    const loaded = new Promise((resolve) => {
      link.onload = resolve;
      link.onerror = resolve;
      setTimeout(resolve, 1500);
    });
    document.head.appendChild(link);
    await loaded;
  }
  if (!document.fonts || typeof document.fonts.load !== 'function') return;
  const sample = 'Chúc mừng sinh nhật Kỷ yếu Thiên Phúc';
  const specs = [
    `40px ${FONT.hand}`,
    `700 56px ${FONT.sign}`,
    `600 44px ${FONT.serif}`,
    `700 64px ${FONT.serif}`,
    `600 22px ${FONT.sans}`,
    `500 15px ${FONT.mono}`
  ];
  try {
    await Promise.race([
      Promise.all(specs.map((s) => document.fonts.load(s, sample))),
      new Promise((resolve) => setTimeout(resolve, 2500))
    ]);
  } catch (_) {
    // Trình duyệt không hỗ trợ FontFaceSet: dùng font dự phòng
  }
}

function loadCanvasImage(src) {
  return new Promise((resolve) => {
    if (!src || typeof Image !== 'function') {
      resolve(null);
      return;
    }
    const img = new Image();
    const isExternal = /^https?:\/\//i.test(src) && !src.startsWith(window.location.origin);
    if (isExternal) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(ctx, img, dx, dy, dw, dh) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, dx, dy, dw, dh);
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const words = cleanText(text).split(' ').filter(Boolean);
  const lines = [];
  let current = '';
  let overflow = false;
  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) {
        overflow = true;
        break;
      }
    } else {
      current = candidate;
    }
  }
  if (!overflow && current) lines.push(current);
  if (overflow) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[maxLines - 1] = `${last}…`;
  }
  return { lines: lines.slice(0, maxLines), overflow };
}

/** Chọn cỡ chữ lớn nhất vừa số dòng cho phép */
function fitText(ctx, text, fontAt, sizes, maxWidth, maxLines) {
  for (let i = 0; i < sizes.length; i++) {
    ctx.font = fontAt(sizes[i]);
    const res = wrapText(ctx, text, maxWidth, maxLines);
    if (!res.overflow || i === sizes.length - 1) return { ...res, size: sizes[i] };
  }
  return { lines: [], overflow: false, size: sizes[sizes.length - 1] };
}

function fitSingleLine(ctx, text, fontAt, maxSize, minSize, maxWidth) {
  let size = maxSize;
  ctx.font = fontAt(size);
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = fontAt(size);
  }
  return size;
}

// ---------- Vật liệu: bàn giấy, tờ thư, băng washi, sáp, tem ----------

function drawDesk(ctx, w, h, seed) {
  ctx.fillStyle = C.desk;
  ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(seed);
  const dots = Math.round((w * h) / 520);
  for (let i = 0; i < dots; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(80, 60, 40, 0.045)' : 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(rand() * w, rand() * h, 1.4, 1.4);
  }
  const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  vignette.addColorStop(0, 'rgba(60, 40, 20, 0)');
  vignette.addColorStop(1, 'rgba(60, 40, 20, 0.07)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function drawPaperSheet(ctx, { x, y, w, h, ruleTop, ruleGap, ruleBottom = 40, marginX = 0, shadow = 28 }) {
  ctx.save();
  ctx.shadowColor = 'rgba(60, 40, 20, 0.20)';
  ctx.shadowBlur = shadow;
  ctx.shadowOffsetY = Math.round(shadow * 0.45);
  ctx.fillStyle = C.paper;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const glow = ctx.createRadialGradient(x + w * 0.15, y + h * 0.1, 0, x + w * 0.15, y + h * 0.1, w * 0.7);
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.07)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 1;
  const rows = [];
  for (let ry = y + ruleTop; ry <= y + h - ruleBottom; ry += ruleGap) {
    rows.push(ry);
    ctx.beginPath();
    ctx.moveTo(x, ry + 0.5);
    ctx.lineTo(x + w, ry + 0.5);
    ctx.stroke();
  }
  if (marginX) {
    ctx.strokeStyle = C.margin;
    ctx.beginPath();
    ctx.moveTo(x + marginX + 0.5, y);
    ctx.lineTo(x + marginX + 0.5, y + h);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = C.paperEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  return rows;
}

function drawWashiTape(ctx, cx, cy, w, h, angleDeg) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.fillStyle = C.tape;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 0.5, -h / 2);
  ctx.lineTo(-w / 2 + 0.5, h / 2);
  ctx.moveTo(w / 2 - 0.5, -h / 2);
  ctx.lineTo(w / 2 - 0.5, h / 2);
  ctx.stroke();
  ctx.restore();
}

function drawWaxSeal(ctx, cx, cy, r, candle, seed, { label = '25·12', small = false } = {}) {
  const rand = seededRandom(seed);
  const bumps = 22;
  ctx.save();
  ctx.shadowColor = 'rgba(60, 20, 20, 0.28)';
  ctx.shadowBlur = small ? 4 : 10;
  ctx.shadowOffsetY = small ? 2 : 4;
  ctx.beginPath();
  for (let i = 0; i <= bumps; i++) {
    const a = (i / bumps) * Math.PI * 2;
    const rr = r * (0.94 + rand() * 0.1);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  grad.addColorStop(0, candle.wax);
  grad.addColorStop(1, candle.waxDark);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  if (small) return;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.arc(cx + 1, cy + 1.5, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 246, 230, 0.92)';
  ctx.font = `600 ${Math.round(r * 0.2)}px ${FONT.mono}`;
  ctx.fillText('VNUF2', cx, cy - r * 0.2);
  ctx.font = `700 ${Math.round(r * 0.42)}px ${FONT.serif}`;
  ctx.fillText(label, cx, cy + r * 0.26);
  ctx.restore();
}

function drawPostageStamp(ctx, x, y, w, h, candle, { topText, bottomText }) {
  const hole = 5;
  const step = 14;
  ctx.save();
  ctx.shadowColor = 'rgba(60, 40, 20, 0.16)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // Răng cưa tem: đục lỗ bằng màu giấy thư nền
  ctx.fillStyle = C.paper;
  for (let px = x + step / 2; px < x + w; px += step) {
    ctx.beginPath(); ctx.arc(px, y, hole, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px, y + h, hole, 0, Math.PI * 2); ctx.fill();
  }
  for (let py = y + step / 2; py < y + h; py += step) {
    ctx.beginPath(); ctx.arc(x, py, hole, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w, py, hole, 0, Math.PI * 2); ctx.fill();
  }

  const ix = x + 12;
  const iy = y + 12;
  const iw = w - 24;
  const ih = h - 24;
  ctx.fillStyle = '#F6EBDD';
  ctx.fillRect(ix, iy, iw, ih);
  ctx.strokeStyle = candle.waxDark;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);

  ctx.textAlign = 'center';
  ctx.fillStyle = candle.waxDark;
  ctx.font = `600 12px ${FONT.mono}`;
  ctx.fillText(topText, x + w / 2, iy + 22);

  // Ngọn nến
  const cx = x + w / 2;
  const baseY = iy + ih - 40;
  const bodyH = 44;
  ctx.fillStyle = candle.wax;
  roundedRectPath(ctx, cx - 9, baseY - bodyH, 18, bodyH, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(cx - 6, baseY - bodyH + 4, 4, bodyH - 8);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - bodyH);
  ctx.lineTo(cx, baseY - bodyH - 6);
  ctx.stroke();
  const fy = baseY - bodyH - 8;
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(cx, fy - 22);
  ctx.bezierCurveTo(cx + 10, fy - 10, cx + 8, fy, cx, fy);
  ctx.bezierCurveTo(cx - 8, fy, cx - 10, fy - 10, cx, fy - 22);
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(cx, fy - 12);
  ctx.bezierCurveTo(cx + 4, fy - 6, cx + 4, fy - 1, cx, fy - 1);
  ctx.bezierCurveTo(cx - 4, fy - 1, cx - 4, fy - 6, cx, fy - 12);
  ctx.fill();

  ctx.fillStyle = C.ink;
  ctx.font = `600 22px ${FONT.serif}`;
  ctx.fillText(bottomText, x + w / 2, iy + ih - 12);
}

function drawLogo(ctx, logoImg, x, y, size) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  if (logoImg) {
    ctx.clip();
    drawCoverImage(ctx, logoImg, x, y, size, size);
  } else {
    ctx.fillStyle = '#0F6256';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(size * 0.32)}px ${FONT.mono}`;
    ctx.fillText('ITC', x + size / 2, y + size * 0.62);
  }
  ctx.restore();
  ctx.strokeStyle = C.hair;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPolaroid(ctx, img, cx, cy, w, angleDeg, caption) {
  const pad = 10;
  const imgW = w - pad * 2;
  const imgH = Math.round(imgW * 0.75);
  const h = pad + imgH + 52;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.shadowColor = 'rgba(60, 40, 20, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  if (img) {
    drawCoverImage(ctx, img, -w / 2 + pad, -h / 2 + pad, imgW, imgH);
  } else {
    ctx.fillStyle = '#EDE4D6';
    ctx.fillRect(-w / 2 + pad, -h / 2 + pad, imgW, imgH);
  }
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center';
  ctx.font = `22px ${FONT.hand}`;
  let cap = cleanText(caption);
  while (cap.length > 1 && ctx.measureText(cap).width > imgW) cap = cap.slice(0, -1).trimEnd();
  if (cap !== cleanText(caption)) cap = `${cap.slice(0, -1)}…`;
  ctx.fillText(cap, 0, h / 2 - 18);
  ctx.restore();
  drawWashiTape(ctx, cx + Math.sin((angleDeg * Math.PI) / 180) * (h / 2), cy - h / 2 + 2, 86, 22, angleDeg * 1.6 - 2);
}

// ---------- Xuất PNG ----------

export async function downloadCanvasPng(canvas, filename) {
  let exported = false;
  if (typeof canvas.toBlob === 'function') {
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob) {
        const url = URL.createObjectURL(blob);
        try {
          const link = document.createElement('a');
          link.download = filename;
          link.href = url;
          document.body.appendChild(link);
          link.click();
          link.remove();
          exported = true;
        } finally {
          setTimeout(() => URL.revokeObjectURL(url), 1500);
        }
      }
    } catch (err) {
      console.warn('[Birthday2512] toBlob lỗi, chuyển sang toDataURL:', err);
    }
  }
  if (!exported) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}

// ---------- 1. Thiệp Thư Tay Cá Nhân (Member, 1080x1350) ----------

/**
 * @param {{ memberName: string, mssv?: string, wishText?: string, secretWish?: string,
 *   candleColor?: string, rank?: number|null, total?: number, claimCode?: string }} data
 */
export async function renderMemberKeepsakeCanvas(data = {}) {
  await ensureKeepsakeFonts();
  const logoImg = await loadCanvasImage(LOGO_SRC);
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không khởi tạo được Canvas 2D');

  const candle = resolveCandle(data.candleColor);
  const memberName = cleanText(data.memberName) || 'Thành viên CLB';
  const mssv = cleanText(data.mssv);
  const seed = hashString(`${mssv}|${memberName}`);
  const wishText = cleanText(data.wishText) || 'Chúc mừng sinh nhật CLB Tin Học VNUF2. Mong nhà mình luôn giữ lửa học thuật và gắn kết như đêm nay.';
  const secretWish = cleanText(data.secretWish);
  const rank = Number(data.rank) || 0;
  const total = Math.max(rank, Number(data.total) || 0);

  drawDesk(ctx, W, H, seed);

  // Đầu trang trên mặt bàn
  drawLogo(ctx, logoImg, 96, 60, 52);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.font = `600 22px ${FONT.sans}`;
  ctx.fillText('CLB Tin Học VNUF2', 164, 84);
  ctx.fillStyle = C.inkMuted;
  ctx.font = `500 14px ${FONT.mono}`;
  ctx.fillText('Ban Học Thuật · Đêm ánh sáng 25.12', 164, 108);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.inkSoft;
  ctx.font = `30px ${FONT.hand}`;
  ctx.fillText('Thư lưu niệm', W - 96, 96);

  // Tờ thư (xoay nhẹ như đặt trên bàn)
  const sx = 104;
  const sy = 160;
  const sw = 872;
  const sh = 1010;
  const ruleTop = 262;
  const ruleGap = 58;
  ctx.save();
  ctx.translate(sx + sw / 2, sy + sh / 2);
  ctx.rotate((-0.8 * Math.PI) / 180);
  ctx.translate(-(sx + sw / 2), -(sy + sh / 2));

  const rows = drawPaperSheet(ctx, { x: sx, y: sy, w: sw, h: sh, ruleTop, ruleGap, ruleBottom: 48, marginX: 96, shadow: 36 });
  drawWashiTape(ctx, sx + sw / 2, sy - 2, 190, 44, -3);

  drawPostageStamp(ctx, sx + sw - 180, sy + 52, 124, 156, candle, {
    topText: rank ? `Nến #${rank}${total ? `/${total}` : ''}` : 'Nến 25/12',
    bottomText: '25.12'
  });

  const tx = sx + 120;
  const textMaxW = sw - 120 - 64;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.inkMuted;
  ctx.font = `28px ${FONT.hand}`;
  ctx.fillText('Đêm 25 tháng 12', tx, sy + 112);
  ctx.fillStyle = C.ink;
  ctx.font = `600 46px ${FONT.serif}`;
  ctx.fillText('Thư gửi CLB', tx, sy + 178);

  const baseline = (i) => rows[i] - 12;
  const signatureRows = 3;
  const lastContentRow = rows.length - 1 - signatureRows;

  ctx.fillStyle = C.inkSoft;
  ctx.font = `34px ${FONT.hand}`;
  ctx.fillText('Gửi đại gia đình CLB Tin Học VNUF2,', tx, baseline(0));

  const bodyMaxLines = Math.min(6, lastContentRow - (secretWish ? 3 : 0));
  const sizeOptions = (!secretWish && wishText.length <= 90)
    ? [52, 46, 42, 36, 32]
    : [44, 40, 36, 32];
  const body = fitText(ctx, `“${wishText}”`, (s) => `${s}px ${FONT.hand}`, sizeOptions, textMaxW, bodyMaxLines);
  const bodyStartRow = (!secretWish && body.lines.length <= 2) ? 2 : 1;
  ctx.fillStyle = C.ink;
  ctx.font = `${body.size}px ${FONT.hand}`;
  body.lines.forEach((ln, i) => ctx.fillText(ln, tx, baseline(bodyStartRow + i)));

  if (secretWish) {
    const psStart = bodyStartRow + body.lines.length + 1;
    const psLines = Math.max(1, Math.min(2, lastContentRow - psStart + 1));
    const ps = fitText(ctx, `P.S. Điều ước riêng: ${secretWish}`, (s) => `${s}px ${FONT.hand}`, [30, 28, 26], textMaxW, psLines);
    ctx.fillStyle = C.inkSoft;
    ctx.font = `${ps.size}px ${FONT.hand}`;
    ps.lines.forEach((ln, i) => ctx.fillText(ln, tx, baseline(psStart + i)));
  }

  // Chữ ký
  const signRight = sx + sw - 64;
  const r0 = rows.length - signatureRows;
  ctx.textAlign = 'right';
  ctx.fillStyle = C.inkMuted;
  ctx.font = `28px ${FONT.hand}`;
  ctx.fillText('Thân gửi,', signRight, baseline(r0));
  const nameSize = fitSingleLine(ctx, memberName, (s) => `700 ${s}px ${FONT.sign}`, 62, 38, 500);
  ctx.fillStyle = C.wine;
  ctx.font = `700 ${nameSize}px ${FONT.sign}`;
  ctx.fillText(memberName, signRight, baseline(r0 + 1) + 6);
  const guestLabel = cleanText(data.guestLabel);
  if (guestLabel) {
    ctx.fillStyle = C.inkMuted;
    ctx.font = `500 16px ${FONT.sans}`;
    ctx.fillText(guestLabel, signRight, baseline(r0 + 2));
  } else if (mssv) {
    ctx.fillStyle = C.inkMuted;
    ctx.font = `500 15px ${FONT.mono}`;
    ctx.fillText(`MSSV ${mssv}`, signRight, baseline(r0 + 2));
  }

  drawWaxSeal(ctx, sx + 190, rows[r0 + 1] - 6, 66, candle, seed);
  ctx.restore();

  // Cuống lưu niệm trên mặt bàn
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(107, 79, 53, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(96, 1222);
  ctx.lineTo(W - 96, 1222);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = C.inkMuted;
  ctx.font = `500 13px ${FONT.mono}`;
  ctx.fillText('Mã lưu niệm', 96, 1260);
  ctx.fillStyle = C.ink;
  ctx.font = `600 22px ${FONT.mono}`;
  ctx.fillText(cleanText(data.claimCode) || 'VNUF2-ITC-2512', 96, 1292);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.inkMuted;
  ctx.font = `500 13px ${FONT.mono}`;
  ctx.fillText('Phát hành bởi', W - 96, 1260);
  ctx.fillStyle = C.inkSoft;
  ctx.font = `600 19px ${FONT.sans}`;
  ctx.fillText('Cổng Học Thuật VNUF2-ITC', W - 96, 1292);

  return canvas;
}

// ---------- 2. Poster Kỷ Yếu Toàn CLB (Admin, 1200x1600) ----------

/**
 * @param {{ wishes: Array<{full_name?: string, mssv?: string, wish_text?: string, candle_color?: string}>,
 *   litCount?: number, photos?: Array<{src: string, caption?: string}> }} data
 */
export async function renderClubPosterCanvas(data = {}) {
  await ensureKeepsakeFonts();
  const wishes = Array.isArray(data.wishes) ? data.wishes : [];
  const photos = (Array.isArray(data.photos) ? data.photos : []).slice(0, 4);
  const [logoImg, ...photoImgs] = await Promise.all([
    loadCanvasImage(LOGO_SRC),
    ...photos.map((p) => loadCanvasImage(p.src))
  ]);

  const W = 1200;
  const H = 1600;
  const M = 72;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không khởi tạo được Canvas 2D');

  drawDesk(ctx, W, H, 2512);

  // Masthead
  drawLogo(ctx, logoImg, M, 60, 56);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.font = `600 20px ${FONT.sans}`;
  ctx.fillText('CLB Tin Học VNUF2 · Ban Học Thuật', M + 72, 86);
  ctx.fillStyle = C.inkMuted;
  ctx.font = `500 14px ${FONT.mono}`;
  ctx.fillText('Ấn phẩm kỷ yếu · Đêm ánh sáng 25.12', M + 72, 112);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.ink;
  ctx.font = `600 26px ${FONT.serif}`;
  ctx.fillText(`${wishes.length} lá thư`, W - M, 90);
  ctx.fillStyle = C.inkMuted;
  ctx.font = `500 14px ${FONT.mono}`;
  ctx.fillText(`${Number(data.litCount) || 0} ngọn nến đã thắp`, W - M, 114);

  ctx.strokeStyle = 'rgba(41, 33, 26, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(M, 146);
  ctx.lineTo(W - M, 146);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.font = `700 64px ${FONT.serif}`;
  ctx.fillText('Kỷ yếu sinh nhật CLB', M, 228);
  ctx.fillStyle = C.inkSoft;
  ctx.font = `30px ${FONT.hand}`;
  ctx.fillText('Những lá thư thành viên gửi nhau trong đêm ánh sáng 25/12', M, 274);

  // Dải ảnh Polaroid
  const hasPhotos = photoImgs.some(Boolean);
  let gridTop = 340;
  if (hasPhotos) {
    const slot = (W - M * 2) / photos.length;
    const pw = Math.min(236, slot - 28);
    const angles = [-2.2, 1.4, -1.1, 2];
    photos.forEach((p, i) => {
      drawPolaroid(ctx, photoImgs[i], M + slot * i + slot / 2, 440, pw, angles[i % angles.length], p.caption || 'Khoảnh khắc CLB');
    });
    gridTop = 600;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.font = `600 28px ${FONT.serif}`;
  ctx.fillText('Lời chúc nổi bật', M, gridTop);

  // Lưới thư tay
  const colGap = 32;
  const rowGap = 26;
  const noteW = (W - M * 2 - colGap) / 2;
  const noteH = 196;
  const startY = gridTop + 28;
  const footerY = 1500;
  const rowsFit = Math.max(1, Math.floor((footerY - startY + rowGap) / (noteH + rowGap)));
  const items = wishes.slice(0, rowsFit * 2);

  ctx.textAlign = 'right';
  ctx.fillStyle = C.inkMuted;
  ctx.font = `500 14px ${FONT.mono}`;
  ctx.fillText(`Trích ${items.length}/${wishes.length} lá thư`, W - M, gridTop);

  items.forEach((w, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = M + col * (noteW + colGap);
    const y = startY + row * (noteH + rowGap);
    const angle = ((idx % 3) - 1) * 0.5;
    const candle = resolveCandle(w.candle_color);
    const name = cleanText(w.full_name || w.mssv) || 'Thành viên CLB';

    ctx.save();
    ctx.translate(x + noteW / 2, y + noteH / 2);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.translate(-(x + noteW / 2), -(y + noteH / 2));

    const rows = drawPaperSheet(ctx, { x, y, w: noteW, h: noteH, ruleTop: 102, ruleGap: 36, ruleBottom: 20, shadow: 14 });
    drawWaxSeal(ctx, x + noteW - 34, y + 36, 15, candle, hashString(name), { small: true });

    ctx.textAlign = 'left';
    const nameSize = fitSingleLine(ctx, name, (s) => `700 ${s}px ${FONT.sign}`, 32, 22, noteW - 100);
    ctx.fillStyle = C.wine;
    ctx.font = `700 ${nameSize}px ${FONT.sign}`;
    ctx.fillText(name, x + 26, y + 52);

    const body = fitText(ctx, `“${cleanText(w.wish_text)}”`, (s) => `${s}px ${FONT.hand}`, [26, 24, 22], noteW - 52, rows.length);
    ctx.fillStyle = C.ink;
    ctx.font = `${body.size}px ${FONT.hand}`;
    body.lines.forEach((ln, i) => ctx.fillText(ln, x + 26, rows[i] - 9));
    ctx.restore();
  });

  // Chân trang
  ctx.strokeStyle = 'rgba(41, 33, 26, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(M, 1514);
  ctx.lineTo(W - M, 1514);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = C.inkSoft;
  ctx.font = `600 17px ${FONT.sans}`;
  ctx.fillText('VNUF2-ITC · Cùng thắp sáng đam mê công nghệ', M, 1550);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.inkMuted;
  ctx.font = `500 14px ${FONT.mono}`;
  ctx.fillText('Cổng Học Thuật · 25.12', W - M, 1550);

  return canvas;
}
