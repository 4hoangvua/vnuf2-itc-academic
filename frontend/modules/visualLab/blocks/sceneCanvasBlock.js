// ====================================================================
// BLOCK: SCENE_CANVAS (4-SILHOUETTE 3D ISOMETRIC & 60FPS ENGINE)
// ====================================================================
// - 4 dáng khối 3D đặc khép kín: Laptop/Monitor, Trụ 3 tầng, Bảng/Tài liệu, Hộp 3 mặt
// - Zero <filter> (bóng đổ phẳng + glow đồng tâm nhẹ) -> 60fps mượt mà
// - Nhãn 2 dòng <tspan> không cắt chữ + Auto-Fit viewBox getBBox() +36px padding
// - Tách dây ngược chiều & chống đè nhãn tự động (t = 0.32 / 0.68)
// - Giao diện chính gọn 3 nút (↺ ⏸ ⤢); Zoom/Pan GPU translate3d chỉ bật khi Trình chiếu
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';

const GSAP_CDN = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm';

let sceneUidCounter = 0;

const LUCIDE_ICONS = {
  browser: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 9h18"/><path d="M7 6.5h.01M10 6.5h.01"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M7 9h10M7 13h6"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 18h.01"/>',
  server: '<rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.01M6 17.5h.01"/>',
  dns: '<circle cx="12" cy="12" r="9"/><path d="M12 3a14 14 0 0 0 0 18M12 3a14 14 0 0 1 0 18M3 12h18"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 9v12"/>',
  sql_table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 9v12"/>',
  excel_sheet: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18M15 9v12M3 15h18"/>',
  document: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M10 13l-2 2 2 2M14 13l2 2-2 2"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  parser: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M9 11h4"/>',
  dom_tree: '<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M12 7.5v4.5M12 12H6v3.5M12 12h6v3.5"/>',
  dom: '<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M12 7.5v4.5M12 12H6v3.5M12 12h6v3.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  repo: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="9" r="2.5"/><path d="M6 8.5v7M6 15.5c0-3 12-1 12-4"/>',
  github: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="9" r="2.5"/><path d="M6 8.5v7M6 15.5c0-3 12-1 12-4"/>',
  pages: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',
  css_box: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="7" y="8" width="10" height="8" rx="1"/>',
  flex_container: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9v6M12 9v6M17 9v6"/>',
  flex_items: '<rect x="3" y="7" width="5" height="10" rx="1"/><rect x="10" y="7" width="4" height="10" rx="1"/><rect x="16" y="7" width="5" height="10" rx="1"/>',
  primary_key: '<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M17 5l2 2M14 8l2 2"/>',
  sql_filter: '<polygon points="3 4 21 4 14 12.5 14 19 10 21 10 12.5 3 4"/>',
  sql_join: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>'
};

// Giữ `shell` để `labTools.mjs` quét đủ 26 variants
const VARIANT_META = {
  browser: { shell: 'laptop', tone: 'blue' },
  monitor: { shell: 'laptop', tone: 'blue' },
  screen: { shell: 'laptop', tone: 'blue' },
  phone: { shell: 'laptop', tone: 'blue' },
  database: { shell: 'cylinder', tone: 'teal' },
  db: { shell: 'cylinder', tone: 'teal' },
  table: { shell: 'table', tone: 'teal' },
  sql_table: { shell: 'table', tone: 'teal' },
  excel_sheet: { shell: 'table', tone: 'teal' },
  document: { shell: 'doc', tone: 'blue' },
  file: { shell: 'doc', tone: 'blue' },
  server: { shell: 'box', tone: 'violet', leds: true },
  dns: { shell: 'globe', tone: 'amber' },
  parser: { shell: 'pill', tone: 'teal' },
  dom_tree: { shell: 'pill', tone: 'violet' },
  dom: { shell: 'pill', tone: 'violet' },
  repo: { shell: 'box', tone: 'violet' },
  github: { shell: 'box', tone: 'violet' },
  globe: { shell: 'globe', tone: 'blue' },
  pages: { shell: 'globe', tone: 'blue' },
  css_box: { shell: 'box', tone: 'teal' },
  flex_container: { shell: 'box', tone: 'amber' },
  flex_items: { shell: 'box', tone: 'violet' },
  primary_key: { shell: 'pill', tone: 'amber' },
  sql_filter: { shell: 'pill', tone: 'teal' },
  sql_join: { shell: 'pill', tone: 'teal' }
};

function getVariantSpec(variant) {
  const key = String(variant || 'file').trim();
  if (VARIANT_META[key]) return { key, ...VARIANT_META[key] };
  return { key: 'file', ...VARIANT_META.file };
}

function wrapLabelLines(rawText, maxChars = 17) {
  const words = String(rawText || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ` ${w}`;
    } else {
      lines.push(cur);
      cur = w;
      if (lines.length === 1 && words.indexOf(w) < words.length - 1) continue;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > 2) {
    return [lines[0], lines.slice(1).join(' ')];
  }
  return lines;
}

function renderNodeArtwork(node, showSub = true) {
  const spec = getVariantSpec(node.variant);
  const tone = spec.tone || 'blue';
  const iconPaths = LUCIDE_ICONS[spec.key] || LUCIDE_ICONS.file;
  const strokeAttr = 'stroke="var(--iso-stroke)" stroke-width="1.3" stroke-linejoin="round"';

  let shapeSvg = '';
  if (spec.shell === 'laptop') {
    // Dáng 1: Laptop 3D mở góc Isometric (đế bàn phím + màn hình dựng 3D)
    shapeSvg = `
      <polygon points="0,4 38,22 0,36 -38,18" fill="var(--iso-side)" ${strokeAttr} />
      <polygon points="-34,15 -4,1 -4,-34 -34,-20" fill="var(--iso-top)" ${strokeAttr} />
      <polygon points="-4,1 0,3 0,-32 -4,-34" fill="var(--iso-dark)" ${strokeAttr} />
      <circle cx="-30" cy="-17" r="1.4" fill="#EF4444" />
      <circle cx="-26" cy="-19" r="1.4" fill="#F59E0B" />
      <circle cx="-22" cy="-21" r="1.4" fill="#10B981" />
      <line x1="-29" y1="-9" x2="-10" y2="-18" stroke="var(--iso-ink)" stroke-width="1.6" stroke-linecap="round" />
      <line x1="-29" y1="-3" x2="-14" y2="-10" stroke="var(--iso-stroke)" stroke-width="1.3" stroke-linecap="round" />
      <line x1="-18" y1="18" x2="10" y2="29" stroke="var(--iso-stroke)" stroke-width="1.2" stroke-linecap="round" opacity="0.6" />
    `;
  } else if (spec.shell === 'cylinder') {
    // Dáng 2: Trụ tròn 3D đứng 3 tầng khép kín
    shapeSvg = `
      <path d="M -28 -18 L -28 18 A 28 10 0 0 0 28 18 L 28 -18 Z" fill="var(--iso-side)" ${strokeAttr} />
      <path d="M 10 -10 A 28 10 0 0 0 28 -18 L 28 18 A 28 10 0 0 1 10 26 Z" fill="var(--iso-dark)" opacity="0.7" />
      <path d="M -28 -6 A 28 10 0 0 0 28 -6" fill="none" stroke="var(--iso-stroke)" stroke-width="1.2" />
      <path d="M -28 6 A 28 10 0 0 0 28 6" fill="none" stroke="var(--iso-stroke)" stroke-width="1.2" />
      <ellipse cx="0" cy="-18" rx="28" ry="10" fill="var(--iso-top)" ${strokeAttr} />
    `;
  } else if (spec.shell === 'table') {
    // Dáng 3a: Bảng dữ liệu 3D đặc có header nhấn + lưới ô
    shapeSvg = `
      <polygon points="-32,-24 28,-24 34,-20 34,24 -26,24 -32,20" fill="var(--iso-dark)" ${strokeAttr} />
      <rect x="-34" y="-26" width="62" height="48" rx="6" fill="var(--iso-top)" ${strokeAttr} />
      <path d="M -34 -20 A 6 6 0 0 1 -28 -26 L 22 -26 A 6 6 0 0 1 28 -20 L 28 -13 L -34 -13 Z" fill="var(--iso-side)" ${strokeAttr} />
      <line x1="-12" y1="-13" x2="-12" y2="22" stroke="var(--iso-stroke)" stroke-width="1.1" opacity="0.7" />
      <line x1="8" y1="-13" x2="8" y2="22" stroke="var(--iso-stroke)" stroke-width="1.1" opacity="0.7" />
      <line x1="-34" y1="-1" x2="28" y2="-1" stroke="var(--iso-stroke)" stroke-width="1.1" opacity="0.6" />
      <line x1="-34" y1="10" x2="28" y2="10" stroke="var(--iso-stroke)" stroke-width="1.1" opacity="0.6" />
    `;
  } else if (spec.shell === 'doc') {
    // Dáng 3b: Tờ tài liệu 3D dựng có góc gấp + ký hiệu </>
    shapeSvg = `
      <path d="M -22 -28 L 10 -28 L 24 -14 L 24 26 L -22 26 Z" fill="var(--iso-top)" ${strokeAttr} />
      <polygon points="24,-14 29,-11 29,29 24,26" fill="var(--iso-dark)" ${strokeAttr} />
      <polygon points="-22,26 24,26 29,29 -17,29" fill="var(--iso-side)" ${strokeAttr} />
      <path d="M 10 -28 L 10 -14 L 24 -14 Z" fill="var(--iso-side)" ${strokeAttr} />
      <text x="0" y="3" text-anchor="middle" font-size="13" font-weight="800" font-family="monospace" fill="var(--iso-ink)">&lt;/&gt;</text>
      <line x1="-13" y1="14" x2="14" y2="14" stroke="var(--iso-stroke)" stroke-width="1.3" stroke-linecap="round" opacity="0.7" />
    `;
  } else if (spec.shell === 'globe') {
    // Dáng 5: Địa cầu / Mạng 3D (hình cầu kinh-vĩ tuyến + chân đế)
    shapeSvg = `
      <ellipse cx="0" cy="24" rx="18" ry="6" fill="var(--iso-dark)" ${strokeAttr} />
      <line x1="0" y1="16" x2="0" y2="24" stroke="var(--iso-stroke)" stroke-width="2" />
      <circle cx="0" cy="-4" r="22" fill="var(--iso-top)" ${strokeAttr} />
      <ellipse cx="0" cy="-4" rx="10" ry="22" fill="none" stroke="var(--iso-ink)" stroke-width="1.2" opacity="0.85" />
      <line x1="-22" y1="-4" x2="22" y2="-4" stroke="var(--iso-ink)" stroke-width="1.2" opacity="0.85" />
      <path d="M -19 -14 Q 0 -10 19 -14" fill="none" stroke="var(--iso-ink)" stroke-width="1.1" opacity="0.65" />
      <path d="M -19 6 Q 0 10 19 6" fill="none" stroke="var(--iso-ink)" stroke-width="1.1" opacity="0.65" />
    `;
  } else if (spec.shell === 'pill') {
    // Dáng 6: Khối xử lý / Cổng logic 3D (lăng trụ lục giác bo cạnh)
    shapeSvg = `
      <polygon points="-24,-24 24,-24 36,-8 24,8 -24,8 -36,-8" fill="var(--iso-top)" ${strokeAttr} />
      <polygon points="-36,-8 -24,8 -24,22 -36,6" fill="var(--iso-side)" ${strokeAttr} />
      <polygon points="-24,8 24,8 24,22 -24,22" fill="var(--iso-side)" ${strokeAttr} />
      <polygon points="24,8 36,-8 36,6 24,22" fill="var(--iso-dark)" ${strokeAttr} />
      <g transform="translate(-10, -18) scale(0.85)" fill="none" stroke="var(--iso-ink)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${iconPaths}</g>
    `;
  } else {
    // Dáng 4: Khối hộp 3D đặc liền sườn (3 mặt khép kín không hở khe)
    const ledsHtml = spec.leds
      ? `<circle cx="-22" cy="11" r="2" fill="#22C55E" /><circle cx="-15" cy="14.5" r="2" fill="#22C55E" /><circle cx="-8" cy="18" r="2" fill="#38BDF8" />`
      : '';
    shapeSvg = `
      <polygon points="0,-28 38,-9 0,10 -38,-9" fill="var(--iso-top)" ${strokeAttr} />
      <polygon points="-38,-9 0,10 0,28 -38,9" fill="var(--iso-side)" ${strokeAttr} />
      <polygon points="38,-9 0,10 0,28 38,9" fill="var(--iso-dark)" ${strokeAttr} />
      <g transform="matrix(0.866, 0.5, -0.866, 0.5, 0, -9) translate(-9, -9) scale(0.75)" fill="none" stroke="var(--iso-ink)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${iconPaths}</g>
      ${ledsHtml}
    `;
  }

  const lines = wrapLabelLines(node.label || '', 17);
  const labelTspans = lines
    .map((line, i) => `<tspan x="0" dy="${i === 0 ? 0 : 12.5}">${escapeHTML(line)}</tspan>`)
    .join('');

  const subText = showSub && node.sub ? escapeHTML(String(node.sub)) : '';
  const subY = lines.length > 1 ? 66 : 53;

  return `
    <g class="bht-dts-iso-node bht-scene-node bht-iso-tone-${tone} js-scene-node" data-node-id="${escapeHTML(node.id)}" transform="translate(${Number(node.x) || 0}, ${Number(node.y) || 0})">
      <g class="js-scene-node-inner">
        <ellipse cx="0" cy="31" rx="38" ry="10" fill="var(--bht-iso-shadow-fill)" />
        <circle class="bht-node-ripple js-node-ripple" cx="0" cy="0" r="32" fill="none" stroke="var(--iso-stroke)" stroke-width="1.4" opacity="0" />
        ${shapeSvg}
        <text x="0" y="42" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-primary)">${labelTspans}</text>
        ${subText ? `<text x="0" y="${subY}" text-anchor="middle" font-size="9.2" fill="var(--text-secondary)" opacity="0.78">${subText}</text>` : ''}
      </g>
    </g>
  `;
}

function buildAllEdgeGeometries(edges, nodeMap) {
  const pairGroups = new Map();
  edges.forEach((e) => {
    const key = [e.from, e.to].sort().join('::');
    if (!pairGroups.has(key)) pairGroups.set(key, []);
    pairGroups.get(key).push(e.id);
  });

  const geomMap = {};
  edges.forEach((edge) => {
    const fromNode = nodeMap[edge.from];
    const toNode = nodeMap[edge.to];
    if (!fromNode || !toNode) return;

    const x1 = Number(fromNode.x) || 0;
    const y1 = Number(fromNode.y) || 0;
    const x2 = Number(toNode.x) || 0;
    const y2 = Number(toNode.y) || 0;
    const dx = x2 - x1;
    const dy = y2 - y1;

    let ox1 = 0, oy1 = 0, ox2 = 0, oy2 = 0;
    if (Math.abs(dy) < 26 && Math.abs(dx) > 50) {
      ox1 = dx >= 0 ? 40 : -40;
      ox2 = dx >= 0 ? -40 : 40;
    } else if (dx >= 0 && dy < 0) {
      ox1 = 24; oy1 = -18; ox2 = -24; oy2 = 18;
    } else if (dx < 0 && dy < 0) {
      ox1 = -24; oy1 = -18; ox2 = 24; oy2 = 18;
    } else if (dx >= 0 && dy >= 0) {
      ox1 = 24; oy1 = 18; ox2 = -24; oy2 = -18;
    } else {
      ox1 = -24; oy1 = 18; ox2 = 24; oy2 = -18;
    }

    const sx = x1 + ox1;
    const sy = y1 + oy1;
    const ex = x2 + ox2;
    const ey = y2 + oy2;

    const key = [edge.from, edge.to].sort().join('::');
    const siblings = pairGroups.get(key) || [edge.id];
    const sibIdx = siblings.indexOf(edge.id);
    const pairOffset = siblings.length > 1 ? (sibIdx === 0 ? -20 : 20) : 0;

    const len = Math.max(1, Math.hypot(ex - sx, ey - sy));
    const nx = -(ey - sy) / len;
    const ny = (ex - sx) / len;
    const cx = (sx + ex) / 2 + nx * pairOffset;
    const cy = (sy + ey) / 2 + ny * pairOffset;

    const pathD = pairOffset !== 0
      ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`
      : `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;

    const offset = Array.isArray(edge.labelOffset)
      ? edge.labelOffset
      : (edge.labelOffset && typeof edge.labelOffset === 'object'
          ? [edge.labelOffset.x || 0, edge.labelOffset.y || 0]
          : [0, 0]);

    const pointAt = (t) => {
      if (pairOffset !== 0) {
        const u = 1 - t;
        return {
          x: u * u * sx + 2 * u * t * cx + t * t * ex,
          y: u * u * sy + 2 * u * t * cy + t * t * ey
        };
      }
      return { x: sx + (ex - sx) * t, y: sy + (ey - sy) * t };
    };

    const midPt = pointAt(0.5);
    geomMap[edge.id] = {
      sx, sy, cx, cy, ex, ey,
      mx: midPt.x + (Number(offset[0]) || 0),
      my: midPt.y + (Number(offset[1]) || 0),
      pathD,
      pointAt
    };
  });

  // Chống đè nhãn cạnh: né vùng hình + chữ của mọi node và né các nhãn cạnh khác
  const allNodes = Object.values(nodeMap);
  const placedLabels = [];
  const tCandidates = [0.5, 0.64, 0.36, 0.76, 0.24, 0.82, 0.18];
  const shiftCandidates = [
    [0, 0], [0, 26], [0, -26], [-32, 0], [32, 0], [0, 44], [0, -44], [-52, 0], [52, 0]
  ];

  const countCollisions = (mx, my, halfW) => {
    let hits = 0;
    for (const n of allNodes) {
      const nx = Number(n.x) || 0;
      const ny = Number(n.y) || 0;
      if (mx + halfW > nx - 72 && mx - halfW < nx + 72 && my + 12 > ny - 32 && my - 12 < ny + 74) {
        hits += 2;
      }
    }
    for (const p of placedLabels) {
      if (Math.abs(mx - p.mx) < halfW + p.halfW + 8 && Math.abs(my - p.my) < 26) {
        hits += 1;
      }
    }
    return hits;
  };

  edges.forEach((edge) => {
    const g = geomMap[edge.id];
    if (!g || !edge.label) return;

    const halfW = Math.min(72, Math.max(36, String(edge.label).length * 3.6 + 10));
    const offset = Array.isArray(edge.labelOffset)
      ? edge.labelOffset
      : (edge.labelOffset && typeof edge.labelOffset === 'object'
          ? [edge.labelOffset.x || 0, edge.labelOffset.y || 0]
          : [0, 0]);
    const ox = Number(offset[0]) || 0;
    const oy = Number(offset[1]) || 0;

    let bestPt = { x: g.mx, y: g.my };
    let bestHits = countCollisions(g.mx, g.my, halfW);
    if (bestHits > 0) {
      outer: for (const [sx, sy] of shiftCandidates) {
        for (const t of tCandidates) {
          const pt = g.pointAt(t);
          const cx = pt.x + ox + sx;
          const cy = pt.y + oy + sy;
          const hits = countCollisions(cx, cy, halfW);
          if (hits < bestHits) {
            bestHits = hits;
            bestPt = { x: cx, y: cy };
            if (hits === 0) break outer;
          }
        }
      }
      g.mx = bestPt.x;
      g.my = bestPt.y;
    }
    placedLabels.push({ mx: g.mx, my: g.my, halfW });
  });

  return geomMap;
}

function renderEdgeArtwork(edge, geom, uid) {
  if (!geom) return '';
  const dir = String(edge.direction || 'one_way');
  const styleCls = dir === 'none' || edge.style === 'dashed' ? 'is-reference' : '';
  const markerAttr = dir === 'none' ? '' : `marker-end="url(#bht-arrow-${uid})"`;
  return `
    <g class="bht-scene-edge ${styleCls} js-scene-edge" data-edge-id="${escapeHTML(edge.id)}" data-direction="${escapeHTML(dir)}">
      <path class="bht-iso-wire-base js-scene-edge-path" d="${geom.pathD}" fill="none" ${markerAttr} />
    </g>
  `;
}

function renderEdgeLabelArtwork(edge, geom) {
  const rawLabel = String(edge.label_go || edge.label || '');
  if ((!rawLabel && !edge.label_back) || !geom) return '';
  const label = escapeHTML(rawLabel);
  const pillW = Math.max(54, rawLabel.length * 4.8 + 12);
  return `
    <g class="bht-scene-edge js-scene-edge-label" data-edge-id="${escapeHTML(edge.id)}" transform="translate(${geom.mx.toFixed(1)}, ${geom.my.toFixed(1)})">
      <rect class="js-edge-label-rect" x="${(-pillW / 2).toFixed(1)}" y="-8" width="${pillW.toFixed(1)}" height="16" rx="5" fill="var(--bht-edge-label-bg)" stroke="var(--bht-edge-label-border)" stroke-width="1" />
      <text class="js-edge-label-text" x="0" y="2.8" text-anchor="middle" font-size="8.2" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--bht-edge-label-ink)">${label}</text>
    </g>
  `;
}

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  sceneUidCounter += 1;
  const uid = sceneUidCounter;
  const scene = (config && config.scene) || { nodes: [], edges: [], legend: [] };
  const nodes = Array.isArray(scene.nodes) ? scene.nodes : [];
  const edges = Array.isArray(scene.edges) ? scene.edges : [];
  const legend = Array.isArray(scene.legend) ? scene.legend : [];
  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const edgeMap = Object.fromEntries(edges.map((e) => [e.id, e]));
  const edgeGeoms = buildAllEdgeGeometries(edges, nodeMap);
  const showSubLines = nodes.length <= 5;

  let interactive = context.isInteractive !== false;
  let isDestroyed = false;
  let isPaused = false;
  let isFullscreen = false;
  let playbackSpeed = 1;
  let camState = { scale: 1, x: 0, y: 0, dragging: false, startX: 0, startY: 0, pinchDist: 0 };
  let packetTweens = [];
  let entranceTweens = [];
  let fallbackTimer = null;
  let currentStepObj = context.step || { config };
  let prevVisibleNodes = new Set();
  let prevVisibleEdges = new Set();

  container.innerHTML = `
    <div class="bht-dts-iso-stage js-scene-stage">
      <div class="bht-dts-stage-toolbar">
        <div class="bht-dts-metric-strip js-scene-metrics"></div>

        <div class="hidden items-center flex-wrap gap-1.5 shrink-0 js-fs-controls">
          <div class="inline-flex items-center gap-0.5 rounded-lg border border-hairline bg-bg-canvas p-0.5">
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 js-cam-out" title="Thu nhỏ (-)">−</button>
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 font-mono js-cam-reset" title="Đặt lại 100%">100%</button>
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 js-cam-in" title="Phóng to (+)">+</button>
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 js-cam-fit" title="Căn vừa khung (0)">Fit</button>
          </div>
          <div class="inline-flex items-center gap-0.5 rounded-lg border border-hairline bg-bg-canvas p-0.5">
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 font-mono js-speed-btn" data-speed="0.75">0.75x</button>
            <button type="button" class="bht-btn bht-btn-primary bht-btn-xs px-1.5 font-mono js-speed-btn" data-speed="1">1x</button>
            <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs px-1.5 font-mono js-speed-btn" data-speed="1.5">1.5x</button>
          </div>
          <button type="button" class="bht-btn bht-btn-outline bht-btn-xs js-fs-close" title="Đóng trình chiếu (Esc)">
            <i class="fa-solid fa-xmark mr-1"></i><span>Đóng</span>
          </button>
        </div>
      </div>

      <div class="bht-dts-iso-scroll js-scene-scroll">
        <div class="bht-stage-canvas js-stage-canvas">
          <svg class="bht-dts-iso-svg js-scene-svg" viewBox="0 0 680 330" role="img" aria-label="Sân khấu trực quan Isometric 3D">
            <defs>
              <pattern id="bht-iso-grid-${uid}" width="40" height="23.094" patternUnits="userSpaceOnUse">
                <path d="M 0 11.547 L 20 0 L 40 11.547 L 20 23.094 Z" fill="none" stroke="var(--bht-grid-stroke)" stroke-width="0.7" opacity="0.4" />
              </pattern>
              <marker id="bht-arrow-${uid}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 1 2 L 8 5 L 1 8 z" fill="var(--bht-wire-color)" />
              </marker>
            </defs>
            <rect x="-1200" y="-1200" width="3200" height="3200" fill="var(--bht-stage-bg)" />
            <rect x="-1200" y="-1200" width="3200" height="3200" fill="url(#bht-iso-grid-${uid})" />
            <g class="js-scene-viewport">
              ${edges.map((e) => renderEdgeArtwork(e, edgeGeoms[e.id], uid)).join('')}
              ${nodes.map((n) => renderNodeArtwork(n, showSubLines)).join('')}
              ${edges.map((e) => renderEdgeLabelArtwork(e, edgeGeoms[e.id])).join('')}
              <g class="js-scene-packets"></g>
            </g>
          </svg>
        </div>
      </div>

      <div class="bht-scene-tooltip hidden js-scene-tooltip" role="tooltip"></div>
      <div class="bht-scene-summary-card hidden js-scene-summary-card"></div>
      <div class="bht-scene-detail-backdrop hidden js-scene-detail-backdrop">
        <div class="bht-scene-detail-panel hidden js-scene-detail-panel" role="dialog" aria-modal="true" aria-label="Chi tiết thành phần"></div>
      </div>

      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="bht-dts-legend-row">
          ${legend
            .map(
              (item) =>
                `<span class="bht-dts-legend-item"><span class="bht-dts-dot ${escapeHTML(item.cls || 'is-request')}"></span> ${escapeHTML(item.label || '')}</span>`
            )
            .join('')}
        </div>
        <div class="inline-flex items-center gap-1 shrink-0 ml-auto">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs w-7 h-7 p-0 justify-center js-scene-replay" title="Phát lại (R)" aria-label="Phát lại">
            <i class="fa-solid fa-rotate-left text-[11px]"></i>
          </button>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs w-7 h-7 p-0 justify-center js-scene-pause" title="Tạm dừng / Tiếp tục (Space)" aria-label="Tạm dừng">
            <i class="fa-solid fa-pause text-[11px] js-scene-pause-icon"></i>
          </button>
          <button type="button" class="bht-btn bht-btn-outline bht-btn-xs w-7 h-7 p-0 justify-center js-cam-fullscreen" title="Trình chiếu toàn màn hình (F)" aria-label="Trình chiếu">
            <i class="fa-solid fa-up-right-and-down-left-from-center text-[11px] js-cam-fs-icon"></i>
          </button>
        </div>
      </div>
    </div>
  `;

  const stageEl = container.querySelector('.js-scene-stage');
  const scrollEl = container.querySelector('.js-scene-scroll');
  const canvasEl = container.querySelector('.js-stage-canvas');
  const svgEl = container.querySelector('.js-scene-svg');
  const viewportEl = container.querySelector('.js-scene-viewport');
  const metricsEl = container.querySelector('.js-scene-metrics');
  const summaryCardEl = container.querySelector('.js-scene-summary-card');
  const fsControlsEl = container.querySelector('.js-fs-controls');
  const fsCloseBtn = container.querySelector('.js-fs-close');
  const replayBtn = container.querySelector('.js-scene-replay');
  const pauseBtn = container.querySelector('.js-scene-pause');
  const pauseIcon = container.querySelector('.js-scene-pause-icon');
  const camInBtn = container.querySelector('.js-cam-in');
  const camOutBtn = container.querySelector('.js-cam-out');
  const camResetBtn = container.querySelector('.js-cam-reset');
  const camFitBtn = container.querySelector('.js-cam-fit');
  const camFsBtn = container.querySelector('.js-cam-fullscreen');
  const camFsIcon = container.querySelector('.js-cam-fs-icon');
  const speedBtns = Array.from(container.querySelectorAll('.js-speed-btn'));
  const packetsLayer = container.querySelector('.js-scene-packets');
  const tooltipEl = container.querySelector('.js-scene-tooltip');
  const detailBackdropEl = container.querySelector('.js-scene-detail-backdrop');
  const detailPanelEl = container.querySelector('.js-scene-detail-panel');
  const nodeEls = Array.from(container.querySelectorAll('.js-scene-node'));
  const edgeEls = Array.from(container.querySelectorAll('.js-scene-edge'));
  const edgeLabelEls = Array.from(container.querySelectorAll('.js-scene-edge-label'));

  const applyGpuTransform = () => {
    if (!canvasEl) return;
    if (!isFullscreen) {
      canvasEl.style.transform = '';
      return;
    }
    canvasEl.style.transform = `translate3d(${camState.x.toFixed(1)}px, ${camState.y.toFixed(1)}px, 0) scale(${camState.scale.toFixed(3)})`;
    if (camResetBtn) camResetBtn.textContent = `${Math.round(camState.scale * 100)}%`;
  };

  // Auto-Fit viewBox bằng getBBox() trên toàn bộ viewport + padding an toàn 36px 4 phía
  const applyAutoFitViewBox = () => {
    if (!svgEl || !viewportEl) return;
    const visNodes = nodeEls.filter((el) => el.classList.contains('is-visible'));
    if (visNodes.length === 0) {
      svgEl.setAttribute('viewBox', '0 0 680 330');
      return;
    }
    try {
      if (typeof viewportEl.getBBox === 'function') {
        const box = viewportEl.getBBox();
        if (box && box.width > 10 && box.height > 10) {
          const pad = 36;
          const vx = box.x - pad;
          const vy = box.y - pad;
          const vw = Math.max(380, box.width + pad * 2);
          const vh = Math.max(220, box.height + pad * 2);
          svgEl.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
          return;
        }
      }
    } catch (_) {}
    svgEl.setAttribute('viewBox', '0 0 680 330');
  };

  const resetCamera = () => {
    camState.scale = 1;
    camState.x = 0;
    camState.y = 0;
    applyGpuTransform();
  };

  const setZoom = (nextScale) => {
    camState.scale = Math.max(0.55, Math.min(2.4, nextScale));
    applyGpuTransform();
  };

  const onFsPointerDown = (ev) => {
    if (!isFullscreen || (ev.target && ev.target.closest && ev.target.closest('.js-scene-node'))) return;
    camState.dragging = true;
    camState.startX = ev.clientX - camState.x;
    camState.startY = ev.clientY - camState.y;
  };
  const onFsPointerMove = (ev) => {
    if (!isFullscreen || !camState.dragging) return;
    camState.x = ev.clientX - camState.startX;
    camState.y = ev.clientY - camState.startY;
    applyGpuTransform();
  };
  const onFsPointerUp = () => { camState.dragging = false; };
  const onFsWheel = (ev) => {
    if (!isFullscreen) return;
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? 0.12 : -0.12;
    setZoom(camState.scale + delta);
  };
  const onFsTouchMove = (ev) => {
    if (!isFullscreen || !ev.touches || ev.touches.length !== 2) return;
    ev.preventDefault();
    const d = Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY);
    if (camState.pinchDist > 0) {
      setZoom(camState.scale * (d / camState.pinchDist));
    }
    camState.pinchDist = d;
  };
  const onFsTouchEnd = () => { camState.pinchDist = 0; };

  const toggleFullscreen = () => {
    if (!stageEl) return;
    isFullscreen = !isFullscreen;
    stageEl.classList.toggle('is-fullscreen', isFullscreen);
    if (fsControlsEl) {
      fsControlsEl.classList.toggle('hidden', !isFullscreen);
      fsControlsEl.classList.toggle('flex', isFullscreen);
    }
    if (camFsIcon) {
      camFsIcon.className = isFullscreen
        ? 'fa-solid fa-compress text-[11px] js-cam-fs-icon'
        : 'fa-solid fa-up-right-and-down-left-from-center text-[11px] js-cam-fs-icon';
    }
    resetCamera();
    setTimeout(applyAutoFitViewBox, 40);
  };

  const stopPacketsOnly = () => {
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    packetTweens.forEach((t) => {
      try { t.kill(); } catch (_) {}
    });
    packetTweens = [];
    if (packetsLayer) packetsLayer.innerHTML = '';
    isPaused = false;
    if (pauseIcon) pauseIcon.className = 'fa-solid fa-pause text-[11px] js-scene-pause-icon';
  };

  const stopAnimation = () => {
    stopPacketsOnly();
    entranceTweens.forEach((t) => {
      try { t.kill(); } catch (_) {}
    });
    entranceTweens = [];
  };

  const createPacketNode = (kind = 'request', text = '') => {
    const palette = {
      request: { fill: '#0F766E', ring: '#5EEAD4' },
      response: { fill: '#2563EB', ring: '#93C5FD' },
      handshake: { fill: '#D97706', ring: '#FDE68A' },
      sql: { fill: '#0891B2', ring: '#A5F3FC' },
      error: { fill: '#DC2626', ring: '#FCA5A5' }
    };
    const col = palette[kind] || palette.request;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const safeLabel = text ? escapeHTML(String(text).slice(0, 12)) : '';
    g.innerHTML = `
      <circle cx="0" cy="0" r="7.5" fill="${col.ring}" opacity="0.22" />
      <circle cx="0" cy="0" r="4.2" fill="${col.fill}" stroke="#FFFFFF" stroke-width="1.3" />
      ${safeLabel ? `<rect x="-26" y="-21" width="52" height="14" rx="4" fill="${col.fill}" /><text x="0" y="-11" text-anchor="middle" font-size="8.5" font-weight="700" font-family="JetBrains Mono, monospace" fill="#FFFFFF">${safeLabel}</text>` : ''}
    `;
    return g;
  };

  const triggerTargetArrival = async (nodeId) => {
    const targetEl = nodeEls.find((el) => el.getAttribute('data-node-id') === nodeId);
    if (!targetEl || isDestroyed) return;
    const inner = targetEl.querySelector('.js-scene-node-inner');
    const ripple = targetEl.querySelector('.js-node-ripple');
    try {
      const mod = await import(GSAP_CDN);
      if (isDestroyed) return;
      const gsap = mod && (mod.gsap || mod.default);
      if (!gsap) return;
      if (inner) {
        gsap.fromTo(inner, { scale: 1 }, { scale: 1.03, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out', transformOrigin: '50% 50%' });
      }
      if (ripple) {
        gsap.fromTo(ripple, { attr: { r: 26 }, opacity: 0.45 }, { attr: { r: 44 }, opacity: 0, duration: 0.42, ease: 'power2.out' });
      }
    } catch (_) {}
  };

  const resolveActiveEdgeIds = (cfg = {}) => {
    if (Array.isArray(cfg.active_edges) && cfg.active_edges.length > 0) return cfg.active_edges;
    if (typeof cfg.active_edge === 'string' && cfg.active_edge) return [cfg.active_edge];
    return [];
  };

  const setEdgeLabelText = (edgeId, text) => {
    const labelEl = edgeLabelEls.find((el) => el.getAttribute('data-edge-id') === edgeId);
    if (!labelEl) return;
    const txt = labelEl.querySelector('.js-edge-label-text');
    const rect = labelEl.querySelector('.js-edge-label-rect');
    if (txt) txt.textContent = text;
    if (rect) {
      const w = Math.max(78, String(text || '').length * 5.8 + 16);
      rect.setAttribute('x', (-w / 2).toFixed(1));
      rect.setAttribute('width', w.toFixed(1));
    }
  };

  const playActiveEdges = async (activeEdgeIds, stepToComplete) => {
    stopPacketsOnly();
    const runnable = activeEdgeIds.filter((eid) => {
      const edge = edgeMap[eid];
      return edge && edge.direction !== 'none';
    });

    if (runnable.length === 0) {
      fallbackTimer = setTimeout(() => {
        if (!isDestroyed && typeof context.onComplete === 'function' && stepToComplete) {
          context.onComplete({ passed: true, earnedCoins: Number(stepToComplete.coins) || 0, step: stepToComplete });
        }
      }, 280);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReduced && packetsLayer) {
      try {
        const mod = await import(GSAP_CDN);
        if (isDestroyed) return;
        const gsap = mod && (mod.gsap || mod.default);
        if (gsap && typeof gsap.to === 'function') {
          let finishedCount = 0;
          const totalRuns = runnable.length;
          const markAllDone = () => {
            finishedCount += 1;
            if (finishedCount >= totalRuns && !isDestroyed && typeof context.onComplete === 'function' && stepToComplete) {
              context.onComplete({ passed: true, earnedCoins: Number(stepToComplete.coins) || 0, step: stepToComplete });
            }
          };

          const stepCfg = (stepToComplete && stepToComplete.config) || {};
          runnable.forEach((eid) => {
            const edge = edgeMap[eid];
            const geom = edgeGeoms[eid];
            if (!geom) { markAllDone(); return; }
            const edgeEl = edgeEls.find((el) => el.getAttribute('data-edge-id') === eid);
            const pathEl = edgeEl ? edgeEl.querySelector('.js-scene-edge-path') : null;
            const totalLen = pathEl && typeof pathEl.getTotalLength === 'function' ? pathEl.getTotalLength() : 0;

            const moveAt = (t) => {
              if (totalLen > 0 && pathEl) {
                const pt = pathEl.getPointAtLength(Math.max(0, Math.min(1, t)) * totalLen);
                return { x: pt.x, y: pt.y };
              }
              return geom.pointAt(t);
            };

            const dir = String(edge.direction || 'one_way');
            const pktKind = stepCfg.packet_kind || (dir === 'two_way' ? 'request' : 'sql');
            const pktText = runnable.length === 1 ? (stepCfg.packet_text || '') : '';
            const packetEl = createPacketNode(pktKind, pktText);
            packetsLayer.appendChild(packetEl);

            const proxy = { t: 0 };
            const setPos = (tVal) => {
              const pt = moveAt(tVal);
              packetEl.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
            };
            setPos(0);

            if (dir === 'two_way') {
              const tl = gsap.timeline({
                onComplete: () => {
                  if (packetEl.parentNode) packetEl.parentNode.removeChild(packetEl);
                  markAllDone();
                }
              });
              tl.timeScale(playbackSpeed);
              if (edge.label_go || edge.label) setEdgeLabelText(eid, edge.label_go || edge.label);
              tl.to(proxy, {
                t: 1,
                duration: 0.72,
                ease: 'power2.inOut',
                onUpdate: () => setPos(proxy.t),
                onComplete: () => {
                  triggerTargetArrival(edge.to);
                  if (edge.label_back) setEdgeLabelText(eid, edge.label_back);
                }
              });
              tl.to(proxy, {
                t: 0,
                duration: 0.72,
                delay: 0.14,
                ease: 'power2.inOut',
                onUpdate: () => setPos(proxy.t),
                onComplete: () => triggerTargetArrival(edge.from)
              });
              packetTweens.push(tl);
            } else {
              const tw = gsap.to(proxy, {
                t: 1,
                duration: 0.9,
                ease: 'power2.inOut',
                onUpdate: () => setPos(proxy.t),
                onComplete: () => {
                  if (packetEl.parentNode) packetEl.parentNode.removeChild(packetEl);
                  triggerTargetArrival(edge.to);
                  markAllDone();
                }
              });
              tw.timeScale(playbackSpeed);
              packetTweens.push(tw);
            }
          });
          return;
        }
      } catch (_) {}
    }

    fallbackTimer = setTimeout(() => {
      if (!isDestroyed && typeof context.onComplete === 'function' && stepToComplete) {
        context.onComplete({ passed: true, earnedCoins: Number(stepToComplete.coins) || 0, step: stepToComplete });
      }
    }, 300);
  };

  const animateNewEntrances = async (newNodes, newEdges, fastMode = false) => {
    if ((newNodes.length === 0 && newEdges.length === 0) || typeof window === 'undefined') return;
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const nodeDur = (fastMode ? 0.32 : 0.52) / playbackSpeed;
    const edgeDur = (fastMode ? 0.30 : 0.48) / playbackSpeed;
    const edgeDelayBase = newNodes.length > 0 ? (fastMode ? 0.12 : 0.2) / playbackSpeed : 0;

    try {
      const mod = await import(GSAP_CDN);
      if (isDestroyed) return;
      const gsap = mod && (mod.gsap || mod.default);
      if (!gsap || typeof gsap.fromTo !== 'function') return;

      newNodes.forEach((el, idx) => {
        const inner = el.querySelector('.js-scene-node-inner');
        if (!inner) return;
        const tw = gsap.fromTo(
          inner,
          { y: -20, scale: 0.94, opacity: 0, transformOrigin: '50% 50%' },
          { y: 0, scale: 1, opacity: 1, duration: nodeDur, delay: idx * 0.06, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
        entranceTweens.push(tw);
      });

      newEdges.forEach((el, idx) => {
        const pathEl = el.querySelector('.js-scene-edge-path');
        if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;
        const len = pathEl.getTotalLength();
        const tw = gsap.fromTo(
          pathEl,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            duration: edgeDur,
            delay: edgeDelayBase + idx * 0.06,
            ease: 'power2.out',
            onComplete: () => {
              pathEl.style.strokeDasharray = '';
              pathEl.style.strokeDashoffset = '';
            }
          }
        );
        entranceTweens.push(tw);
      });
    } catch (_) {}
  };

  let activeDetailNodeId = null;
  let activeNotebookPageIdx = 0;

  const hideNodeTooltip = () => {
    if (tooltipEl) tooltipEl.classList.add('hidden');
  };

  const emitDetailState = () => {
    if (typeof context.onEmitState === 'function') {
      context.onEmitState({
        detailOpen: Boolean(activeDetailNodeId),
        detailNodeId: activeDetailNodeId || null,
        detailPageIdx: activeNotebookPageIdx
      });
    }
  };

  const hideDetailPanel = (opts = {}) => {
    const wasOpen = Boolean(activeDetailNodeId);
    activeDetailNodeId = null;
    if (detailPanelEl) detailPanelEl.classList.add('hidden');
    if (detailBackdropEl) detailBackdropEl.classList.add('hidden');
    if (wasOpen && !opts.fromRemote) emitDetailState();
  };

  const buildDetailPages = (node) => {
    const d = node.detail || {};
    if (Array.isArray(d.pages) && d.pages.length > 0) return d.pages;
    const pages = [
      {
        title: '1. Bản chất',
        items: [
          d.en_term ? { label: 'Thuật ngữ', value: d.en_term, mono: true } : null,
          d.concept ? { label: 'Khái niệm', value: d.concept } : null,
          d.purpose ? { label: 'Tác dụng', value: d.purpose } : null
        ].filter(Boolean)
      },
      {
        title: '2. Dòng chảy & Ví dụ',
        items: [
          d.input ? { label: 'Đầu vào', value: d.input } : null,
          d.output ? { label: 'Đầu ra', value: d.output } : null,
          d.snippet ? { label: 'Ví dụ minh họa', value: d.snippet, code: true } : null
        ].filter(Boolean)
      },
      {
        title: '3. Ghi nhớ',
        items: [
          d.key_note ? { label: 'Điểm quan trọng', value: d.key_note, highlight: true } : null,
          d.common_mistake ? { label: 'Lỗi hay gặp', value: d.common_mistake } : null
        ].filter(Boolean)
      }
    ].filter((p) => p.items.length > 0);
    return pages.length > 0 ? pages : [{ title: 'Tổng quan', items: [{ label: 'Mô tả', value: node.sub || '' }] }];
  };

  const renderNotebookPage = () => {
    if (!detailPanelEl || !activeDetailNodeId) return;
    const node = nodeMap[activeDetailNodeId];
    if (!node) return;
    const pages = buildDetailPages(node);
    activeNotebookPageIdx = Math.max(0, Math.min(pages.length - 1, activeNotebookPageIdx));
    const curPage = pages[activeNotebookPageIdx];
    const itemsHtml = curPage.items
      .map((it) => {
        if (it.code) return `<div class="bht-scene-detail-row"><span class="bht-scene-detail-k">${escapeHTML(it.label)}</span><pre class="bht-scene-detail-code">${escapeHTML(it.value)}</pre></div>`;
        if (it.highlight) return `<div class="bht-scene-detail-note"><strong>${escapeHTML(it.label)}:</strong> ${escapeHTML(it.value)}</div>`;
        return `<div class="bht-scene-detail-row"><span class="bht-scene-detail-k">${escapeHTML(it.label)}</span><span class="bht-scene-detail-v ${it.mono ? 'font-mono text-accent' : ''}">${escapeHTML(it.value)}</span></div>`;
      })
      .join('');

    detailPanelEl.innerHTML = `
      <div class="bht-scene-detail-head">
        <div class="min-w-0">
          <div class="text-xs font-mono text-accent font-bold uppercase">${escapeHTML(node.badge || 'KHỐI')}</div>
          <div class="text-sm font-bold text-ink truncate">${escapeHTML(node.label || '')}</div>
        </div>
        <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs js-detail-close" aria-label="Đóng chi tiết"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="bht-nb-tabs">
        ${pages.map((p, idx) => `<button type="button" class="bht-nb-tab ${idx === activeNotebookPageIdx ? 'is-active' : ''} js-nb-tab" data-page-idx="${idx}">${escapeHTML(p.title)}</button>`).join('')}
      </div>
      <div class="bht-scene-detail-body bht-nb-page">${itemsHtml}</div>
      <div class="bht-nb-footer">
        <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-nb-prev" ${activeNotebookPageIdx === 0 ? 'disabled' : ''}>← Trang trước</button>
        <span class="text-[11px] font-mono text-ink-muted">${activeNotebookPageIdx + 1} / ${pages.length}</span>
        <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-nb-next" ${activeNotebookPageIdx >= pages.length - 1 ? 'disabled' : ''}>Trang sau →</button>
      </div>
    `;
    detailPanelEl.querySelector('.js-detail-close')?.addEventListener('click', () => hideDetailPanel());
    detailPanelEl.querySelectorAll('.js-nb-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeNotebookPageIdx = Number(btn.getAttribute('data-page-idx')) || 0;
        renderNotebookPage();
        emitDetailState();
      });
    });
    detailPanelEl.querySelector('.js-nb-prev')?.addEventListener('click', () => {
      if (activeNotebookPageIdx > 0) { activeNotebookPageIdx -= 1; renderNotebookPage(); emitDetailState(); }
    });
    detailPanelEl.querySelector('.js-nb-next')?.addEventListener('click', () => {
      if (activeNotebookPageIdx < pages.length - 1) { activeNotebookPageIdx += 1; renderNotebookPage(); emitDetailState(); }
    });
  };

  const showDetailPanel = (nodeEl, opts = {}) => {
    if (!detailPanelEl || !nodeEl) return;
    const node = nodeMap[nodeEl.getAttribute('data-node-id')];
    if (!node) return;
    activeDetailNodeId = node.id;
    activeNotebookPageIdx = Number.isInteger(opts.pageIdx) ? opts.pageIdx : 0;
    hideNodeTooltip();
    renderNotebookPage();
    if (detailBackdropEl) detailBackdropEl.classList.remove('hidden');
    detailPanelEl.classList.remove('hidden');
    if (!opts.fromRemote) emitDetailState();
  };

  const showNodeTooltip = (nodeEl) => {
    if (!tooltipEl || !stageEl || !nodeEl) return;
    const node = nodeMap[nodeEl.getAttribute('data-node-id')];
    if (!node || !node.detail) return;
    const d = node.detail;
    tooltipEl.innerHTML = `
      <div class="bht-scene-tooltip-head">
        <span class="bht-scene-tooltip-title">${escapeHTML(node.label || '')}</span>
        ${node.badge ? `<span class="bht-badge bht-badge-ok text-[10px]">${escapeHTML(node.badge)}</span>` : ''}
      </div>
      ${d.en_term ? `<div class="bht-scene-tooltip-role">${escapeHTML(d.en_term)}</div>` : ''}
      ${d.purpose ? `<div class="bht-scene-tooltip-note">${escapeHTML(d.purpose)}</div>` : ''}
      <div class="bht-scene-tooltip-hint"><i class="fa-solid fa-book-open mr-1"></i>Bấm vào khối để mở Sổ tay chi tiết</div>
    `;
    tooltipEl.classList.remove('hidden');
    const stageRect = stageEl.getBoundingClientRect();
    const nodeRect = nodeEl.getBoundingClientRect();
    const tipRect = tooltipEl.getBoundingClientRect();
    let left = nodeRect.left - stageRect.left + nodeRect.width / 2 - tipRect.width / 2;
    let top = nodeRect.top - stageRect.top - tipRect.height - 10;
    if (top < 6) top = nodeRect.bottom - stageRect.top + 10;
    left = Math.max(8, Math.min(stageRect.width - tipRect.width - 8, left));
    tooltipEl.style.left = `${Math.round(left)}px`;
    tooltipEl.style.top = `${Math.round(top)}px`;
  };

  const visibleNodesArrayLast = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr[arr.length - 1] : null);

  const applyStep = (stepObj, stepOpts = {}) => {
    if (isDestroyed || !stepObj) return;
    const fastMode = Boolean(stepOpts && stepOpts.fast);
    currentStepObj = stepObj;
    const cfg = stepObj.config || {};
    const visibleNodes = new Set(Array.isArray(cfg.visible_nodes) ? cfg.visible_nodes : []);
    const visibleEdges = new Set(Array.isArray(cfg.visible_edges) ? cfg.visible_edges : []);
    const activeEdgeIds = resolveActiveEdgeIds(cfg);
    const activeSet = new Set(activeEdgeIds);

    const focusNodeIds = new Set();
    activeEdgeIds.forEach((eid) => {
      const e = edgeMap[eid];
      if (e) { focusNodeIds.add(e.from); focusNodeIds.add(e.to); }
    });
    const lastVis = visibleNodesArrayLast(cfg.visible_nodes);
    if (lastVis) focusNodeIds.add(lastVis);
    const isAllActive = activeEdgeIds.length >= visibleEdges.size && visibleEdges.size > 0;

    if (metricsEl) {
      const metrics = Array.isArray(cfg.metrics) ? cfg.metrics : [];
      metricsEl.innerHTML = metrics
        .map((m) => `<div class="bht-dts-metric-chip"><span class="bht-dts-metric-k">${escapeHTML(m.k || '')}</span><span class="bht-dts-metric-v font-mono">${escapeHTML(m.v || '–')}</span></div>`)
        .join('');
    }

    if (summaryCardEl) {
      const sc = cfg.summary_card;
      if (sc && Array.isArray(sc.rows) && sc.rows.length > 0) {
        const posClass = sc.position ? `pos-${sc.position}` : 'pos-top-right';
        summaryCardEl.className = `bht-scene-summary-card js-scene-summary-card ${posClass}`;
        summaryCardEl.innerHTML = `
          <div class="bht-scene-summary-head"><i class="fa-regular fa-clock"></i> ${escapeHTML(sc.title || 'Tổng kết')}</div>
          <div class="bht-scene-summary-rows">${sc.rows.map((r) => `<div class="bht-scene-summary-row"><span>${escapeHTML(r.label)}</span><strong>${escapeHTML(r.value)}</strong></div>`).join('')}</div>
          ${sc.total_label ? `<div class="bht-scene-summary-total"><span>${escapeHTML(sc.total_label)}</span><strong>${escapeHTML(sc.total_value || '')}</strong></div>` : ''}
        `;
      } else {
        summaryCardEl.className = 'bht-scene-summary-card hidden js-scene-summary-card';
        summaryCardEl.innerHTML = '';
      }
    }

    const newlyVisibleNodes = [];
    nodeEls.forEach((el) => {
      const id = el.getAttribute('data-node-id');
      const isVis = visibleNodes.has(id);
      if (isVis && !prevVisibleNodes.has(id)) newlyVisibleNodes.push(el);
      el.classList.toggle('is-visible', isVis);
      el.classList.toggle('is-active', isVis && id === lastVis);
      el.classList.toggle('is-spotlight-dim', isVis && !isAllActive && focusNodeIds.size > 0 && !focusNodeIds.has(id));
    });

    const newlyVisibleEdges = [];
    edgeEls.forEach((el) => {
      const id = el.getAttribute('data-edge-id');
      const isVis = visibleEdges.has(id);
      const isAct = isVis && activeSet.has(id);
      if (isVis && !prevVisibleEdges.has(id)) newlyVisibleEdges.push(el);
      el.classList.toggle('is-visible', isVis);
      el.classList.toggle('is-active', isAct);
      el.classList.toggle('is-dimmed', isVis && activeSet.size > 0 && !isAct);
    });

    edgeLabelEls.forEach((el) => {
      const id = el.getAttribute('data-edge-id');
      const isVis = visibleEdges.has(id);
      const isAct = isVis && activeSet.has(id);
      el.classList.toggle('is-visible', isVis);
      el.classList.toggle('is-dimmed', isVis && activeSet.size > 0 && !isAct);
      const eObj = edgeMap[id];
      if (eObj && (eObj.label_go || eObj.label)) setEdgeLabelText(id, eObj.label_go || eObj.label);
    });

    prevVisibleNodes = new Set(visibleNodes);
    prevVisibleEdges = new Set(visibleEdges);
    hideNodeTooltip();
    hideDetailPanel();

    stopPacketsOnly();
    applyAutoFitViewBox();
    animateNewEntrances(newlyVisibleNodes, newlyVisibleEdges, fastMode);
    if (!stepOpts.skipPackets) {
      const waitMs = newlyVisibleNodes.length > 0 || newlyVisibleEdges.length > 0 ? (fastMode ? 200 : 380) : 0;
      if (waitMs > 0) {
        fallbackTimer = setTimeout(() => {
          if (!isDestroyed) playActiveEdges(activeEdgeIds, stepObj);
        }, waitMs);
      } else {
        playActiveEdges(activeEdgeIds, stepObj);
      }
    }
  };

  const replay = () => {
    if (!interactive || isDestroyed) return;
    if (typeof context.onEmitState === 'function') context.onEmitState({ phase: 'playing' });
    playActiveEdges(resolveActiveEdgeIds((currentStepObj && currentStepObj.config) || {}), currentStepObj);
  };

  const togglePause = () => {
    if (isDestroyed) return;
    isPaused = !isPaused;
    packetTweens.forEach((t) => {
      try { if (isPaused) t.pause(); else t.resume(); } catch (_) {}
    });
    if (pauseIcon) {
      pauseIcon.className = isPaused
        ? 'fa-solid fa-play text-[11px] js-scene-pause-icon'
        : 'fa-solid fa-pause text-[11px] js-scene-pause-icon';
    }
  };

  const onNodeEnter = (ev) => showNodeTooltip(ev.currentTarget);
  const onNodeLeave = () => hideNodeTooltip();
  const onNodeClick = (ev) => { ev.stopPropagation(); showDetailPanel(ev.currentTarget); };
  const onBackdropClick = (ev) => { if (ev.target === detailBackdropEl) hideDetailPanel(); };
  const onCamIn = () => setZoom(camState.scale + 0.2);
  const onCamOut = () => setZoom(camState.scale - 0.2);
  const onCamReset = () => resetCamera();
  const onCamFit = () => { resetCamera(); applyAutoFitViewBox(); };
  const onSpeedClick = (ev) => {
    const spd = Number(ev.currentTarget.getAttribute('data-speed')) || 1;
    playbackSpeed = spd;
    speedBtns.forEach((b) => {
      const act = Number(b.getAttribute('data-speed')) === spd;
      b.classList.toggle('bht-btn-primary', act);
      b.classList.toggle('bht-btn-ghost', !act);
    });
    packetTweens.forEach((t) => { try { t.timeScale(spd); } catch (_) {} });
  };

  const onKeyDown = (ev) => {
    const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (ev.key === 'Escape') {
      if (activeDetailNodeId) { hideDetailPanel(); ev.stopPropagation(); return; }
      if (isFullscreen) { toggleFullscreen(); ev.stopPropagation(); return; }
    }
    if (activeDetailNodeId) {
      const node = nodeMap[activeDetailNodeId];
      const pages = node ? buildDetailPages(node) : [];
      if (ev.key === 'ArrowRight' && activeNotebookPageIdx < pages.length - 1) {
        ev.preventDefault(); ev.stopPropagation(); activeNotebookPageIdx += 1; renderNotebookPage(); emitDetailState();
      } else if (ev.key === 'ArrowLeft' && activeNotebookPageIdx > 0) {
        ev.preventDefault(); ev.stopPropagation(); activeNotebookPageIdx -= 1; renderNotebookPage(); emitDetailState();
      }
      return;
    }
    if (isFullscreen) {
      if (ev.key === '+' || ev.key === '=') onCamIn();
      else if (ev.key === '-') onCamOut();
      else if (ev.key === '0') onCamFit();
    }
    if (ev.key === 'f' || ev.key === 'F') toggleFullscreen();
  };

  nodeEls.forEach((el) => {
    el.addEventListener('mouseenter', onNodeEnter);
    el.addEventListener('mouseleave', onNodeLeave);
    el.addEventListener('click', onNodeClick);
  });
  if (scrollEl) {
    scrollEl.addEventListener('pointerdown', onFsPointerDown);
    scrollEl.addEventListener('pointermove', onFsPointerMove);
    scrollEl.addEventListener('pointerup', onFsPointerUp);
    scrollEl.addEventListener('pointercancel', onFsPointerUp);
    scrollEl.addEventListener('wheel', onFsWheel, { passive: false });
    scrollEl.addEventListener('touchmove', onFsTouchMove, { passive: false });
    scrollEl.addEventListener('touchend', onFsTouchEnd);
  }
  if (detailBackdropEl) detailBackdropEl.addEventListener('click', onBackdropClick);
  if (typeof document !== 'undefined') document.addEventListener('keydown', onKeyDown, true);
  if (replayBtn) replayBtn.addEventListener('click', replay);
  if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
  if (camInBtn) camInBtn.addEventListener('click', onCamIn);
  if (camOutBtn) camOutBtn.addEventListener('click', onCamOut);
  if (camResetBtn) camResetBtn.addEventListener('click', onCamReset);
  if (camFitBtn) camFitBtn.addEventListener('click', onCamFit);
  if (camFsBtn) camFsBtn.addEventListener('click', toggleFullscreen);
  if (fsCloseBtn) fsCloseBtn.addEventListener('click', toggleFullscreen);
  speedBtns.forEach((b) => b.addEventListener('click', onSpeedClick));

  applyStep(currentStepObj);

  return {
    applyStep,
    replay,
    togglePause,
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      if (state.phase === 'playing') replay();
      if (typeof state.detailOpen === 'boolean') {
        if (state.detailOpen && state.detailNodeId) {
          const targetNodeEl = nodeEls.find((el) => el.getAttribute('data-node-id') === state.detailNodeId);
          if (targetNodeEl) showDetailPanel(targetNodeEl, { fromRemote: true, pageIdx: Number.isInteger(state.detailPageIdx) ? state.detailPageIdx : 0 });
        } else {
          hideDetailPanel({ fromRemote: true });
        }
      }
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      if (replayBtn) replayBtn.disabled = !interactive;
    },
    destroy() {
      isDestroyed = true;
      stopAnimation();
      if (scrollEl) {
        scrollEl.removeEventListener('pointerdown', onFsPointerDown);
        scrollEl.removeEventListener('pointermove', onFsPointerMove);
        scrollEl.removeEventListener('pointerup', onFsPointerUp);
        scrollEl.removeEventListener('pointercancel', onFsPointerUp);
        scrollEl.removeEventListener('wheel', onFsWheel);
        scrollEl.removeEventListener('touchmove', onFsTouchMove);
        scrollEl.removeEventListener('touchend', onFsTouchEnd);
      }
      if (detailBackdropEl) detailBackdropEl.removeEventListener('click', onBackdropClick);
      if (typeof document !== 'undefined') document.removeEventListener('keydown', onKeyDown, true);
      nodeEls.forEach((el) => {
        el.removeEventListener('mouseenter', onNodeEnter);
        el.removeEventListener('mouseleave', onNodeLeave);
        el.removeEventListener('click', onNodeClick);
      });
      if (replayBtn) replayBtn.removeEventListener('click', replay);
      if (pauseBtn) pauseBtn.removeEventListener('click', togglePause);
      if (camInBtn) camInBtn.removeEventListener('click', onCamIn);
      if (camOutBtn) camOutBtn.removeEventListener('click', onCamOut);
      if (camResetBtn) camResetBtn.removeEventListener('click', onCamReset);
      if (camFitBtn) camFitBtn.removeEventListener('click', onCamFit);
      if (camFsBtn) camFsBtn.removeEventListener('click', toggleFullscreen);
      if (fsCloseBtn) fsCloseBtn.removeEventListener('click', toggleFullscreen);
      speedBtns.forEach((b) => b.removeEventListener('click', onSpeedClick));
      container.innerHTML = '';
    }
  };
}
