// ====================================================================
// BỘ SVG VECTOR & SINH MÃ QR THUẦN JS — SINH NHẬT CLB VNUF2 · 25/12
// Ban Học Thuật - CLB Tin Học VNUF2 (Zero-NPM, Zero-Emoji)
// ====================================================================
// Contract xuất cho Lớp 1 & Lớp 2:
// - CANDLE_COLORS
// - renderBirthdayCakeSvg(wishes, options)
// - renderCandleSvg(colorId, isLit, isExtinguished)
// - renderEnvelopeSvg(opened)
// - renderQrCodeSvg(text, size)
// ====================================================================

import { escapeHTML } from '../utils/dom.js';

/**
 * Bảng 5 màu nến lễ hội Sinh Nhật 25/12
 */
export const CANDLE_COLORS = [
  {
    id: 'amber',
    label: 'Hổ phách',
    wax: '#F59E0B',
    waxDark: '#B45309',
    glow: 'rgba(245, 158, 11, 0.55)'
  },
  {
    id: 'rose',
    label: 'Đỏ rượu vang',
    wax: '#E11D48',
    waxDark: '#9F1239',
    glow: 'rgba(225, 29, 72, 0.50)'
  },
  {
    id: 'emerald',
    label: 'Ngọc bích',
    wax: '#10B981',
    waxDark: '#047857',
    glow: 'rgba(16, 185, 129, 0.50)'
  },
  {
    id: 'sky',
    label: 'Xanh thiên thanh',
    wax: '#0EA5E9',
    waxDark: '#0369A1',
    glow: 'rgba(14, 165, 233, 0.50)'
  },
  {
    id: 'violet',
    label: 'Tím tử đinh hương',
    wax: '#8B5CF6',
    waxDark: '#6D28D9',
    glow: 'rgba(139, 92, 246, 0.50)'
  }
];

function resolveCandleColor(colorId) {
  const key = String(colorId || 'amber').trim().toLowerCase();
  return CANDLE_COLORS.find(c => c.id === key) || CANDLE_COLORS[0];
}

/**
 * Render 1 cây nến nhỏ trên bánh kem 3 tầng tại tọa độ (x, yBottom)
 */
function renderMiniCakeCandle(x, yBottom, wish, extinguished, idx, windTilt = 0) {
  const palette = resolveCandleColor(wish && wish.candle_color);
  const isLit = Boolean(wish && wish.is_lit);
  const showFlame = isLit && !extinguished;
  const showSmoke = isLit && extinguished;
  const bodyH = 26;
  const bodyW = 7;
  const topY = yBottom - bodyH;
  const delaySec = ((idx % 7) * 0.18).toFixed(2);
  const authorLabel = escapeHTML((wish && (wish.full_name || wish.author_name || wish.mssv)) || 'Thành viên CLB');
  const windDeg = Math.max(0, Math.min(42, Number(windTilt || 0) * 42));
  const flameWindTransform = windDeg > 0.5
    ? ` style="transform-origin:${x}px ${topY - 4}px;transform:rotate(${windDeg.toFixed(1)}deg) scaleY(${(1 - windDeg / 120).toFixed(2)});"`
    : '';

  let topEffect = '';
  if (showFlame) {
    topEffect = `
      <circle cx="${x}" cy="${topY - 9}" r="12" fill="${palette.glow}" class="bday-flame-halo" style="animation-delay:${delaySec}s" />
      <g${flameWindTransform}>
        <g class="bday-flame-flicker" style="animation-delay:${delaySec}s">
          <path d="M ${x} ${topY - 19} C ${x + 5.2} ${topY - 12} ${x + 4.5} ${topY - 4} ${x} ${topY - 3} C ${x - 4.5} ${topY - 4} ${x - 5.2} ${topY - 12} ${x} ${topY - 19} Z" fill="#F59E0B" />
          <path class="bday-flame-inner" style="animation-delay:${delaySec}s" d="M ${x} ${topY - 14} C ${x + 2.4} ${topY - 9.5} ${x + 2} ${topY - 5} ${x} ${topY - 4.2} C ${x - 2} ${topY - 5} ${x - 2.4} ${topY - 9.5} ${x} ${topY - 14} Z" fill="#FEF3C7" />
        </g>
      </g>
    `;
  } else if (showSmoke) {
    topEffect = `
      <path class="bday-smoke-rise" style="animation-delay:${delaySec}s" d="M ${x} ${topY - 5} Q ${x - 4} ${topY - 13} ${x + 2} ${topY - 21} T ${x - 1} ${topY - 31}" fill="none" stroke="#CBD5E1" stroke-width="1.7" stroke-linecap="round" opacity="0.72" />
    `;
  }

  return `
    <g data-candle-idx="${idx}" class="bday-candle-planted">
      <title>${authorLabel}</title>
      <rect x="${(x - bodyW / 2).toFixed(1)}" y="${topY.toFixed(1)}" width="${bodyW}" height="${bodyH}" rx="2" fill="${palette.wax}" />
      <rect x="${(x + 0.5).toFixed(1)}" y="${topY.toFixed(1)}" width="${(bodyW / 2 - 0.5).toFixed(1)}" height="${bodyH}" rx="1.2" fill="${palette.waxDark}" opacity="0.45" />
      <line x1="${x}" y1="${topY}" x2="${x}" y2="${topY - 4}" stroke="#3F3F46" stroke-width="1.3" stroke-linecap="round" />
      ${topEffect}
    </g>
  `;
}

/**
 * Render Nền "Cây Tri Thức Công Nghệ" (Bản sắc Đại học Lâm Nghiệp VNUF2 + Mạch Công Nghệ ITC)
 * 20 nhánh mạch & lá nở sáng dần theo từng ngọn nến được thắp (0% lag CPU, 100% Vector 4K)
 */
function renderLuminousTreeBackdrop(visibleWishes, litCount, litRatio, isFullyIlluminated, isLightingPhase, uid) {
  const litWishes = visibleWishes.filter((w) => w && w.is_lit);
  const activeBranches = isFullyIlluminated ? 20 : Math.min(20, litCount);

  // 20 nhánh đối xứng vươn từ thân trung tâm (320, 290..130) ra tán cây rộng quanh bánh kem
  const branches = [
    // Tầng tán trên (ôm đỉnh bánh)
    { d: 'M 320 146 L 296 112 L 266 96', tx: 266, ty: 96, ang: -35 },
    { d: 'M 320 146 L 344 112 L 374 96', tx: 374, ty: 96, ang: 35 },
    { d: 'M 320 158 L 270 124 L 222 104', tx: 222, ty: 104, ang: -48 },
    { d: 'M 320 158 L 370 124 L 418 104', tx: 418, ty: 104, ang: 48 },
    { d: 'M 320 170 L 245 138 L 178 118', tx: 178, ty: 118, ang: -56 },
    { d: 'M 320 170 L 395 138 L 462 118', tx: 462, ty: 118, ang: 56 },
    // Tầng tán giữa rộng (tỏa hai bên tầng 1 & tầng 2)
    { d: 'M 320 186 L 216 154 L 132 138', tx: 132, ty: 138, ang: -64 },
    { d: 'M 320 186 L 424 154 L 508 138', tx: 508, ty: 138, ang: 64 },
    { d: 'M 320 202 L 194 176 L 92 162', tx: 92, ty: 162, ang: -70 },
    { d: 'M 320 202 L 446 176 L 548 162', tx: 548, ty: 162, ang: 70 },
    { d: 'M 320 220 L 180 202 L 66 196', tx: 66, ty: 196, ang: -78 },
    { d: 'M 320 220 L 460 202 L 574 196', tx: 574, ty: 196, ang: 78 },
    // Tầng tán ngoài & thấp (ôm trọn tầng 3 bánh kem)
    { d: 'M 320 238 L 166 232 L 74 234', tx: 74, ty: 234, ang: -85 },
    { d: 'M 320 238 L 474 232 L 566 234', tx: 566, ty: 234, ang: 85 },
    { d: 'M 320 256 L 154 264 L 88 272', tx: 88, ty: 272, ang: -95 },
    { d: 'M 320 256 L 486 264 L 552 272', tx: 552, ty: 272, ang: 95 },
    // 4 nhánh cao vút trên đỉnh tán (nở sáng khi gần đạt mốc 20 nến)
    { d: 'M 266 96 L 238 78 L 200 72', tx: 200, ty: 72, ang: -40 },
    { d: 'M 374 96 L 402 78 L 440 72', tx: 440, ty: 72, ang: 40 },
    { d: 'M 222 104 L 168 86 L 118 94', tx: 118, ty: 94, ang: -55 },
    { d: 'M 418 104 L 472 86 L 522 94', tx: 522, ty: 94, ang: 55 }
  ];

  const branchHtml = branches.map((b, idx) => {
    const isLit = idx < activeBranches;
    const wish = litWishes[idx % Math.max(1, litWishes.length)];
    const palette = resolveCandleColor(wish && wish.candle_color);
    const strokeColor = isLit ? (idx % 2 === 0 ? '#34D399' : '#FBBF24') : '#64748B';
    const strokeOpacity = isLit ? (isFullyIlluminated ? '0.78' : '0.68') : (isLightingPhase ? '0.16' : '0.22');
    const delaySec = ((idx % 6) * 0.25).toFixed(2);

    const leafHtml = isLit
      ? `
        <g class="bday-tree-leaf-glow" style="transform-origin:${b.tx}px ${b.ty}px;animation-delay:${delaySec}s">
          <circle cx="${b.tx}" cy="${b.ty}" r="11" fill="${palette.glow}" opacity="0.52" />
          <path d="M ${b.tx} ${b.ty - 9} Q ${b.tx + 6} ${b.ty - 2} ${b.tx} ${b.ty + 6} Q ${b.tx - 6} ${b.ty - 2} ${b.tx} ${b.ty - 9} Z"
            fill="${idx % 3 === 0 ? '#34D399' : palette.wax}"
            transform="rotate(${b.ang} ${b.tx} ${b.ty})"
            opacity="0.95" />
          <circle cx="${b.tx}" cy="${b.ty}" r="2.6" fill="#FEF3C7" />
        </g>
      `
      : `<circle cx="${b.tx}" cy="${b.ty}" r="2.4" fill="#94A3B8" opacity="0.28" />`;

    return `
      <path d="${b.d}" fill="none" stroke="${strokeColor}" stroke-width="${isLit ? '2.1' : '1.2'}" stroke-opacity="${strokeOpacity}" stroke-linecap="round" stroke-linejoin="round" />
      ${leafHtml}
    `;
  }).join('');

  // Hào quang mở rộng theo số nến
  const canopyScale = isFullyIlluminated ? '1' : (isLightingPhase ? (0.48 + litRatio * 0.52).toFixed(2) : '0.52');
  const canopyOpacity = isFullyIlluminated ? '0.95' : (isLightingPhase ? (0.24 + litRatio * 0.68).toFixed(2) : '0.32');

  return `
    <!-- CÂY TRI THỨC CÔNG NGHỆ (VNUF2 LÂM NGHIỆP + MẠCH ITC) MỞ RỘNG THEO TỪNG NGỌN NẾN -->
    <g>
      <ellipse cx="320" cy="195" rx="292" ry="152" fill="url(#${uid}-ambient-glow)"
        style="transform-origin:320px 195px;transform:scale(${canopyScale});opacity:${canopyOpacity};transition:transform 480ms cubic-bezier(0.16,1,0.3,1),opacity 480ms ease;" />

      <!-- Thân cây trung tâm & rễ mạch vững chãi phía sau bánh -->
      <path d="M 320 356 L 320 132" stroke="${activeBranches > 0 ? '#F59E0B' : '#64748B'}" stroke-width="3.2" stroke-opacity="${activeBranches > 0 ? '0.55' : '0.22'}" stroke-linecap="round" />
      <path d="M 308 356 L 315 260 L 315 152" fill="none" stroke="${activeBranches > 0 ? '#10B981' : '#64748B'}" stroke-width="1.6" stroke-opacity="${activeBranches > 0 ? '0.45' : '0.16'}" stroke-linecap="round" />
      <path d="M 332 356 L 325 260 L 325 152" fill="none" stroke="${activeBranches > 0 ? '#10B981' : '#64748B'}" stroke-width="1.6" stroke-opacity="${activeBranches > 0 ? '0.45' : '0.16'}" stroke-linecap="round" />

      <!-- 20 nhánh mạch & lá ánh sáng nở dần theo từng ngọn nến -->
      ${branchHtml}

      <!-- Tiêu đề đỉnh tán cây -->
      <g opacity="${isFullyIlluminated ? '0.96' : (isLightingPhase ? (0.35 + litRatio * 0.6).toFixed(2) : '0.55')}">
        <text x="320" y="64" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="700" fill="#34D399" letter-spacing="3.8">CÂY TRI THỨC · 25 / 12</text>
        <text x="320" y="84" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18.5" font-weight="700" fill="#FEF3C7" letter-spacing="1.1">CLB TIN HỌC VNUF2 — ITC</text>
      </g>
    </g>
  `;
}

/**
 * Render chiếc bánh kem 3 tầng tiến hóa (Blueprint → 3 tầng hiện hình → Cây Tri Thức nở sáng → Gió thổi → Khói trắng)
 * @param {Array<Object>} wishes Danh sách lời chúc (ưu tiên mới nhất, bỏ qua is_hidden)
 * @param {Object} [options]
 * @param {number} [options.maxCandles=36]
 * @param {boolean} [options.extinguished=false]
 * @param {boolean} [options.compact=false]
 * @param {string} [options.roomStatus='open_wishes']
 * @param {number} [options.goal=20]
 * @param {number} [options.windTilt=0]
 * @param {string} [options.revealImageUrl='']
 * @returns {string} Chuỗi SVG
 */
export function renderBirthdayCakeSvg(wishes = [], options = {}) {
  const maxCandles = Math.max(1, Math.min(36, Number(options.maxCandles) || 36));
  const extinguished = Boolean(options.extinguished);
  const compact = Boolean(options.compact);
  const roomStatus = String(options.roomStatus || (extinguished ? 'celebration' : 'open_wishes'));
  const goal = Math.max(1, Number(options.goal) || 20);
  const windTilt = Math.max(0, Math.min(1, Number(options.windTilt) || 0));
  const revealImageUrl = String(options.revealImageUrl || '').trim();
  const safeRevealImg = /^(https?:\/\/|\.?\/?assets\/)/i.test(revealImageUrl) ? escapeHTML(revealImageUrl) : '';

  // Lọc bỏ lời chúc bị ẩn, ưu tiên mới nhất
  const visibleWishes = (Array.isArray(wishes) ? wishes : [])
    .filter(w => w && !w.is_hidden)
    .toSorted((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tb - ta;
    })
    .slice(0, maxCandles);

  // Phân bổ nến đều trên 3 tầng (tối đa: tầng 1 = 8, tầng 2 = 12, tầng 3 = 16 -> tổng 36)
  const n = visibleWishes.length;
  let topCount = 0;
  let midCount = 0;
  let botCount = 0;

  if (n <= 8) {
    topCount = n;
  } else if (n <= 20) {
    topCount = Math.min(8, Math.ceil(n * 0.4));
    midCount = n - topCount;
  } else {
    topCount = 8;
    midCount = Math.min(12, Math.ceil((n - 8) * 0.45));
    botCount = Math.min(16, n - topCount - midCount);
  }

  const tierSlices = [
    { items: visibleWishes.slice(0, topCount), xMin: 242, xMax: 398, yBase: 146 },
    { items: visibleWishes.slice(topCount, topCount + midCount), xMin: 178, xMax: 462, yBase: 222 },
    { items: visibleWishes.slice(topCount + midCount, topCount + midCount + botCount), xMin: 118, xMax: 522, yBase: 304 }
  ];

  const candleNodes = [];
  const litCoords = [];
  let globalIdx = 0;
  tierSlices.forEach(tier => {
    const count = tier.items.length;
    if (count === 0) return;
    const span = tier.xMax - tier.xMin;
    tier.items.forEach((wish, i) => {
      const ratio = count === 1 ? 0.5 : i / (count - 1);
      const x = tier.xMin + span * ratio;
      const arcOffset = Math.sin(ratio * Math.PI) * 5;
      const yBottom = tier.yBase - arcOffset;
      if (wish && wish.is_lit) {
        litCoords.push({
          x,
          y: yBottom - 34,
          litAt: wish.lit_at ? new Date(wish.lit_at).getTime() : globalIdx
        });
      }
      candleNodes.push(renderMiniCakeCandle(x, yBottom, wish, extinguished, globalIdx, windTilt));
      globalIdx++;
    });
  });

  const litCount = litCoords.length;
  const plantRatio = Math.min(1, n / Math.max(6, Math.min(goal, 18)));
  const litRatio = Math.min(1, litCount / goal);
  const isPlantingPhase = roomStatus === 'open_wishes' || roomStatus === 'closed';
  const isLightingPhase = roomStatus === 'lighting' || roomStatus === 'blow_countdown';
  const isFullyIlluminated = roomStatus === 'celebration' || litRatio >= 1;

  // Độ hiện hình dần của 3 tầng bánh trong Chặng 1 (0 nến = blueprint mờ, cắm dần → hiện rõ từng tầng)
  const tier3Opacity = isPlantingPhase ? (n === 0 ? 0.28 : Math.min(1, 0.55 + plantRatio * 0.8)).toFixed(2) : '1';
  const tier2Opacity = isPlantingPhase ? (n === 0 ? 0.22 : (n < 3 ? 0.42 : Math.min(1, 0.45 + plantRatio * 0.75))).toFixed(2) : '1';
  const tier1Opacity = isPlantingPhase ? (n === 0 ? 0.18 : (n < 6 ? 0.34 : Math.min(1, 0.35 + plantRatio * 0.85))).toFixed(2) : '1';
  const isBlueprint = isPlantingPhase && n === 0;

  // Tia Truyền Lửa Tiếp Sức giữa 2 ngọn nến thắp gần nhất trong Chặng 2
  let passFlameArcHtml = '';
  if (roomStatus === 'lighting' && litCoords.length >= 2) {
    const sortedLit = litCoords.toSorted((a, b) => b.litAt - a.litAt);
    const latest = sortedLit[0];
    const prev = sortedLit[1];
    const midX = ((latest.x + prev.x) / 2).toFixed(1);
    const midY = (Math.min(latest.y, prev.y) - 36).toFixed(1);
    passFlameArcHtml = `
      <path
        class="bday-flame-pass-arc"
        d="M ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} Q ${midX} ${midY} ${latest.x.toFixed(1)} ${latest.y.toFixed(1)}"
        fill="none"
        stroke="#FDE68A"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-dasharray="6 6"
      />
    `;
  }

  // Hào quang mở rộng mượt theo số ngọn nến (không dùng SVG <mask> lên bitmap để tránh lag CPU)
  const uid = compact ? 'bday-cake-c' : 'bday-cake-f';
  const viewBox = compact ? '60 65 520 335' : '0 45 640 375';
  const ambientOpacity = isFullyIlluminated ? '0.96' : (isLightingPhase ? (0.16 + litRatio * 0.74).toFixed(2) : '0.30');
  const haloScale = isFullyIlluminated ? '1' : (isLightingPhase ? (0.42 + litRatio * 0.58).toFixed(2) : (0.35 + plantRatio * 0.35).toFixed(2));

  return `
    <svg class="bday-cake-svg${isBlueprint ? ' is-blueprint' : ''}${isFullyIlluminated ? ' is-full-lit' : ''}" viewBox="${viewBox}" role="img" aria-label="Bánh kem sinh nhật CLB Tin Học VNUF2 ngày 25/12" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${uid}-tier1" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#FFFBEB" />
          <stop offset="50%" stop-color="#FEF3C7" />
          <stop offset="100%" stop-color="#FDE68A" />
        </linearGradient>
        <linearGradient id="${uid}-tier2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#FEF3C7" />
          <stop offset="55%" stop-color="#FDE68A" />
          <stop offset="100%" stop-color="#F59E0B" stop-opacity="0.55" />
        </linearGradient>
        <linearGradient id="${uid}-tier3" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#9F1239" />
          <stop offset="50%" stop-color="#881337" />
          <stop offset="100%" stop-color="#6B0F2B" />
        </linearGradient>
        <linearGradient id="${uid}-frosting" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFFFFF" />
          <stop offset="100%" stop-color="#FEF3C7" />
        </linearGradient>
        <linearGradient id="${uid}-stand" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#D97706" />
          <stop offset="50%" stop-color="#F59E0B" />
          <stop offset="100%" stop-color="#92400E" />
        </linearGradient>
        <radialGradient id="${uid}-ambient-glow" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.48" />
          <stop offset="55%" stop-color="#D97706" stop-opacity="0.16" />
          <stop offset="100%" stop-color="#0F6256" stop-opacity="0" />
        </radialGradient>
      </defs>

      ${renderLuminousTreeBackdrop(visibleWishes, litCount, litRatio, isFullyIlluminated, isLightingPhase, uid)}

      <!-- Đế bánh vàng đồng -->
      <ellipse cx="320" cy="390" rx="228" ry="16" fill="#78350F" opacity="0.22" />
      <rect x="282" y="368" width="76" height="18" rx="4" fill="url(#${uid}-stand)" />
      <ellipse cx="320" cy="368" rx="222" ry="15" fill="url(#${uid}-stand)" />
      <ellipse cx="320" cy="365" rx="212" ry="12" fill="#FFFBEB" opacity="0.92" />

      <!-- TẦNG 3 (ĐÁY - ĐỎ RƯỢU VANG) -->
      <g class="bday-cake-tier" style="opacity:${tier3Opacity}">
        <rect x="116" y="294" width="408" height="72" rx="14" fill="url(#${uid}-tier3)" ${isBlueprint ? 'stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="6 5"' : ''} />
        <path d="M 116 306 Q 142 322 168 308 T 220 308 T 272 308 T 324 308 T 376 308 T 428 308 T 480 308 T 524 306 L 524 294 L 116 294 Z" fill="url(#${uid}-frosting)" opacity="0.95" />
        <rect x="250" y="324" width="140" height="28" rx="7" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.5" />
        <text x="320" y="342" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" font-weight="700" fill="#881337" letter-spacing="1.4">VNUF2 · 25/12</text>
      </g>

      <!-- TẦNG 2 (GIỮA - KEM HỔ PHÁCH) -->
      <g class="bday-cake-tier" style="opacity:${tier2Opacity}">
        <rect x="172" y="216" width="296" height="78" rx="13" fill="url(#${uid}-tier2)" stroke="#D97706" stroke-opacity="${isBlueprint ? '0.8' : '0.35'}" stroke-width="1.2" ${isBlueprint ? 'stroke-dasharray="6 5"' : ''} />
        <path d="M 172 228 Q 198 242 224 229 T 276 229 T 328 229 T 380 229 T 432 229 T 468 228 L 468 216 L 172 216 Z" fill="#881337" opacity="0.9" />
        <line x1="188" y1="264" x2="452" y2="264" stroke="#B45309" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.45" />
      </g>

      <!-- TẦNG 1 (ĐỈNH - KEM SỮA VÀNG NHẠT) -->
      <g class="bday-cake-tier" style="opacity:${tier1Opacity}">
        <rect x="234" y="142" width="172" height="74" rx="12" fill="url(#${uid}-tier1)" stroke="#D97706" stroke-opacity="${isBlueprint ? '0.8' : '0.4'}" stroke-width="1.2" ${isBlueprint ? 'stroke-dasharray="6 5"' : ''} />
        <path d="M 234 154 Q 256 167 278 155 T 322 155 T 366 155 T 406 154 L 406 142 L 234 142 Z" fill="#D97706" opacity="0.9" />
        <circle cx="272" cy="184" r="3" fill="#B45309" opacity="0.55" />
        <circle cx="320" cy="184" r="3.5" fill="#881337" opacity="0.7" />
        <circle cx="368" cy="184" r="3" fill="#B45309" opacity="0.55" />
      </g>

      <!-- TIA TRUYỀN LỬA TIẾP SỨC GIỮA CÁC NGỌN NẾN -->
      ${passFlameArcHtml}

      <!-- CÁC CÂY NẾN TRÊN 3 TẦNG -->
      <g class="bday-cake-candles">
        ${candleNodes.join('')}
      </g>
    </svg>
  `;
}

/**
 * Render 1 cây nến lớn dùng cho màn châm lửa / thổi nến của Member
 * @param {string} [colorId='amber']
 * @param {boolean} [isLit=false]
 * @param {boolean} [isExtinguished=false]
 * @returns {string} Chuỗi SVG
 */
export function renderCandleSvg(colorId = 'amber', isLit = false, isExtinguished = false) {
  const palette = resolveCandleColor(colorId);
  const showFlame = Boolean(isLit) && !Boolean(isExtinguished);
  const showSmoke = Boolean(isExtinguished);
  const uid = `bday-cnd-${palette.id}`;

  let topGraphic = '';
  if (showFlame) {
    topGraphic = `
      <circle cx="90" cy="64" r="42" fill="${palette.glow}" class="bday-flame-halo" />
      <g class="bday-flame-flicker">
        <path d="M 90 20 C 110 46 108 74 90 82 C 72 74 70 46 90 20 Z" fill="#F59E0B" />
        <path class="bday-flame-inner" d="M 90 40 C 100 56 98 72 90 77 C 82 72 80 56 90 40 Z" fill="#FFFBEB" />
      </g>
    `;
  } else if (showSmoke) {
    topGraphic = `
      <path class="bday-smoke-rise" d="M 90 80 Q 76 62 94 46 T 84 18" fill="none" stroke="#94A3B8" stroke-width="3.2" stroke-linecap="round" opacity="0.7" />
      <path class="bday-smoke-rise bday-smoke-rise-delay" d="M 92 78 Q 106 60 88 42 T 98 14" fill="none" stroke="#CBD5E1" stroke-width="2.2" stroke-linecap="round" opacity="0.55" />
    `;
  }

  return `
    <svg class="bday-candle-svg" viewBox="0 0 180 240" width="160" height="214" role="img" aria-label="Nến sinh nhật màu ${escapeHTML(palette.label)}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${uid}-wax" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="${palette.wax}" />
          <stop offset="68%" stop-color="${palette.wax}" />
          <stop offset="100%" stop-color="${palette.waxDark}" />
        </linearGradient>
        <linearGradient id="${uid}-holder" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#D97706" />
          <stop offset="50%" stop-color="#F59E0B" />
          <stop offset="100%" stop-color="#92400E" />
        </linearGradient>
      </defs>

      <!-- Ngọn lửa hoặc làn khói -->
      ${topGraphic}

      <!-- Bấc nến -->
      <path d="M 90 82 Q 89 90 90 98" stroke="#27272A" stroke-width="3.2" stroke-linecap="round" fill="none" />

      <!-- Thân nến sáp -->
      <rect x="64" y="98" width="52" height="106" rx="10" fill="url(#${uid}-wax)" />
      <!-- Điểm sáng dọc thân nến -->
      <rect x="72" y="108" width="7" height="84" rx="3.5" fill="#FFFFFF" opacity="0.22" />
      <!-- Miệng sáp chảy nhẹ -->
      <path d="M 64 106 C 64 98 116 98 116 106 L 116 116 C 110 116 108 128 103 128 C 98 128 97 113 90 113 C 83 113 80 123 76 123 C 71 123 70 114 64 114 Z" fill="#FFFFFF" opacity="0.24" />

      <!-- Chân đế nến vàng đồng -->
      <ellipse cx="90" cy="212" rx="46" ry="9" fill="#78350F" opacity="0.24" />
      <rect x="52" y="200" width="76" height="10" rx="5" fill="url(#${uid}-holder)" />
      <rect x="74" y="195" width="32" height="8" rx="3" fill="${palette.waxDark}" opacity="0.7" />
    </svg>
  `;
}

/**
 * Render phong bì thư chúc mừng tối giản
 * @param {boolean} [opened=false]
 * @returns {string} Chuỗi SVG
 */
export function renderEnvelopeSvg(opened = false) {
  const isOpen = Boolean(opened);
  return `
    <svg class="bday-envelope-svg" viewBox="0 0 200 156" width="180" height="140" role="img" aria-label="${isOpen ? 'Phong bì lời chúc đã mở' : 'Phong bì lời chúc sinh nhật 25/12'}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bday-env-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFFBEB" />
          <stop offset="100%" stop-color="#FDE68A" />
        </linearGradient>
        <linearGradient id="bday-env-seal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#BE123C" />
          <stop offset="100%" stop-color="#881337" />
        </linearGradient>
      </defs>

      <!-- Mặt sau phong bì -->
      <rect x="20" y="52" width="160" height="92" rx="10" fill="#F5E6C8" stroke="#B45309" stroke-width="1.6" />

      ${isOpen ? `
        <!-- Nắp mở lên trên -->
        <path d="M 22 56 L 100 10 L 178 56 Z" fill="#FDE68A" stroke="#B45309" stroke-width="1.6" stroke-linejoin="round" />
        <!-- Tờ thư nhô lên bên trong -->
        <rect x="38" y="26" width="124" height="80" rx="6" fill="#FFFFFF" stroke="#D97706" stroke-width="1.4" />
        <line x1="56" y1="46" x2="144" y2="46" stroke="#B45309" stroke-width="2.4" stroke-linecap="round" />
        <line x1="56" y1="59" x2="132" y2="59" stroke="#D97706" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round" />
        <line x1="56" y1="71" x2="118" y2="71" stroke="#D97706" stroke-opacity="0.4" stroke-width="2" stroke-linecap="round" />
      ` : ''}

      <!-- Thân trước phong bì (2 cánh bên + đáy) -->
      <path d="M 20 56 L 100 104 L 180 56 L 180 134 C 180 140 176 144 170 144 L 30 144 C 24 144 20 140 20 134 Z" fill="url(#bday-env-paper)" stroke="#B45309" stroke-width="1.6" stroke-linejoin="round" />
      <path d="M 24 142 L 84 96 M 176 142 L 116 96" stroke="#D97706" stroke-opacity="0.4" stroke-width="1.3" />

      ${!isOpen ? `
        <!-- Nắp đóng xuống + dấu sáp 25/12 -->
        <path d="M 22 56 L 100 106 L 178 56 Z" fill="#FEF3C7" stroke="#B45309" stroke-width="1.6" stroke-linejoin="round" />
        <circle cx="100" cy="100" r="15" fill="url(#bday-env-seal)" stroke="#F59E0B" stroke-width="1.8" />
        <text x="100" y="103.5" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="8.5" font-weight="700" fill="#FFFBEB">25/12</text>
      ` : `
        <circle cx="100" cy="118" r="11" fill="url(#bday-env-seal)" stroke="#F59E0B" stroke-width="1.4" opacity="0.92" />
        <text x="100" y="121" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="6.8" font-weight="700" fill="#FFFBEB">25/12</text>
      `}
    </svg>
  `;
}

// ====================================================================
// BỘ SINH MÃ QR CHUẨN VERSION 2-5 / BYTE MODE / ECC-L (ZERO-NPM SVG)
// ====================================================================

const QR_VERSIONS_L = [
  // { ver, size, dataCodewords, ecCodewords, alignPos }
  { ver: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignPos: 18 },
  { ver: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignPos: 22 },
  { ver: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignPos: 26 },
  { ver: 5, size: 37, dataCodewords: 108, ecCodewords: 26, alignPos: 30 }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsComputeEcc(data, ecLen) {
  let gen = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(gen.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], root);
    }
    gen = next;
  }
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1];
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeUtf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(str));
  }
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
    else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
  }
  return out;
}

function buildQrMatrix(text) {
  const bytes = encodeUtf8Bytes(String(text || 'https://vnuf2-itc.edu.vn/#birthday-2512'));
  const spec = QR_VERSIONS_L.find(v => bytes.length <= v.dataCodewords - 2) || QR_VERSIONS_L[QR_VERSIONS_L.length - 1];
  const payload = bytes.slice(0, spec.dataCodewords - 2);

  // 1. Tạo bitstream Byte mode (0100) + 8-bit length + payload + terminator + padding
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  payload.forEach(b => pushBits(b, 8));

  const maxDataBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw = new Uint8Array(spec.dataCodewords);
  let cwIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataCw[cwIdx++] = b;
  }
  const padBytes = [0xEC, 0x11];
  let padIdx = 0;
  while (cwIdx < spec.dataCodewords) {
    dataCw[cwIdx++] = padBytes[padIdx & 1];
    padIdx++;
  }

  // 2. Ghép mã sửa lỗi Reed-Solomon (1 block cho V2-L..V5-L)
  const ecCw = rsComputeEcc(dataCw, spec.ecCodewords);
  const allBits = [];
  const appendBytes = (arr) => {
    for (let i = 0; i < arr.length; i++) {
      for (let b = 7; b >= 0; b--) allBits.push((arr[i] >> b) & 1);
    }
  };
  appendBytes(dataCw);
  appendBytes(ecCw);
  // 7 remainder bits cho Version 2..5
  for (let i = 0; i < 7; i++) allBits.push(0);

  // 3. Khởi tạo ma trận n x n
  const n = spec.size;
  const mat = Array.from({ length: n }, () => new Uint8Array(n));
  const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

  const setFunc = (r, c, val) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      mat[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }
  };

  // Finder patterns + separators
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inCore) ? 1 : 0);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Alignment pattern duy nhất cho V2..V5 tại (alignPos, alignPos)
  const ap = spec.alignPos;
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFunc(ap + dr, ap + dc, dist === 2 || dist === 0 ? 1 : 0);
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0 ? 1 : 0);
    if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Dark module & reserve format areas
  setFunc(4 * spec.ver + 9, 8, 1);
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) isFunc[8][i] = 1;
    if (!isFunc[i][8]) isFunc[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    if (!isFunc[8][n - 1 - i]) isFunc[8][n - 1 - i] = 1;
    if (i < 7 && !isFunc[n - 1 - i][8]) isFunc[n - 1 - i][8] = 1;
  }

  // 4. Rải dữ liệu theo đường zigzag 2 cột từ phải sang trái
  let bitIdx = 0;
  let goingUp = true;
  for (let col = n - 1; col >= 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const row = goingUp ? (n - 1 - step) : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[row][c]) {
          mat[row][c] = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
        }
      }
    }
    goingUp = !goingUp;
  }

  // 5. Áp dụng mask 0 ((r + c) % 2 === 0) & ghi Format Info (EC Level L = 01, Mask 0 = 000)
  const maskId = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!isFunc[r][c] && ((r + c) % 2 === 0)) {
        mat[r][c] ^= 1;
      }
    }
  }

  // BCH(15,5) cho Format Info: data = (0b01 << 3) | maskId
  const fmtData = (0b01 << 3) | maskId;
  let rem = fmtData << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  const fmtBits = ((fmtData << 10) | rem) ^ 0x5412;

  const fmtCoordsA = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  for (let i = 0; i < 15; i++) {
    const bit = (fmtBits >> (14 - i)) & 1;
    const [ra, ca] = fmtCoordsA[i];
    mat[ra][ca] = bit;
    if (i < 7) {
      mat[n - 1 - i][8] = bit;
    } else {
      mat[8][n - 15 + i] = bit;
    }
  }

  return mat;
}

/**
 * Sinh mã QR chuẩn Version 2-5 (Byte mode, ECC-L) bằng SVG thuần
 * @param {string} text Nội dung URL hoặc chuỗi cần mã hóa
 * @param {number} [size=180] Kích thước hiển thị (px)
 * @returns {string} Chuỗi SVG
 */
export function renderQrCodeSvg(text, size = 180) {
  const mat = buildQrMatrix(text);
  const n = mat.length;
  const quiet = 4;
  const total = n + quiet * 2;
  const px = Math.max(96, Number(size) || 180);

  let pathData = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (mat[r][c]) {
        pathData += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }

  return `
    <svg class="bday-qr-svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="Mã QR truy cập phòng sinh nhật CLB 25/12" xmlns="http://www.w3.org/2000/svg">
      <rect width="${total}" height="${total}" fill="#FFFFFF" />
      <path d="${pathData}" fill="#18181B" />
    </svg>
  `;
}
