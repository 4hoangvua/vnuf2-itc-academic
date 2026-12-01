// ====================================================================
// BLOCK: SCENE_CANVAS (PERSISTENT MULTI-RELATION ISOMETRIC 2.5D ENGINE)
// ====================================================================
// Hỗ trợ đa nhiệm đường đi & mối quan hệ giữa các khối:
// - direction: 'one_way' (1 chiều), 'two_way' (2 chiều Request/Response), 'none' (tham chiếu PK-FK)
// - active_edges: mảng các dây chạy song song cùng lúc (fan-out / fan-in JOIN)
// - 4 cổng neo Isometric tự chọn mép gần nhất + Hover/Tap Detail Tooltip + GSAP drop-down
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';

const GSAP_CDN = 'https://esm.sh/gsap@3.12.5';

function renderNodeArtwork(node) {
  const variant = String(node.variant || 'file');
  const label = escapeHTML(node.label || '');
  const sub = escapeHTML(node.sub || '');
  const badge = escapeHTML(node.badge || '');

  let bodySvg = '';
  let badgeColor = '#0F6256';
  let labelBelow = true;

  // Nét chung isometric (2px, bo tròn) cho các variant hình dáng mang nghĩa.
  const S = 'stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round"';
  // Đế elip mỏng cho họ "Khái niệm" (parser, dom_tree, globe).
  const conceptBase = (cy, light, mid) => `
      <path d="M -50 ${cy} L -50 ${cy + 5} A 50 12 0 0 0 50 ${cy + 5} L 50 ${cy} Z" fill="${mid}" ${S} />
      <ellipse cx="0" cy="${cy}" rx="50" ry="12" fill="${light}" ${S} />`;

  if (variant === 'browser') {
    // Thiết bị: laptop mở, màn có thanh địa chỉ + 3 chấm cửa sổ.
    labelBelow = true;
    badgeColor = '#2563EB';
    bodySvg = `
      <polygon points="-44,24 0,46 44,24 44,27 0,49 -44,27" fill="#1D4ED8" ${S} transform="translate(0,-3)" />
      <polygon points="0,0 44,21 0,43 -44,21" fill="#DBEAFE" ${S} />
      <line x1="-22" y1="21" x2="10" y2="37" stroke="#93C5FD" stroke-width="1.6" stroke-linecap="round" />
      <line x1="-12" y1="16" x2="20" y2="32" stroke="#93C5FD" stroke-width="1.6" stroke-linecap="round" />
      <line x1="-2" y1="11" x2="30" y2="27" stroke="#93C5FD" stroke-width="1.6" stroke-linecap="round" />
      <polygon points="-44,21 0,0 0,-44 -44,-23" fill="#3B82F6" ${S} />
      <polygon points="-40,17 -4,0 -4,-38 -40,-21" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="1.4" stroke-linejoin="round" />
      <circle cx="-37" cy="-17" r="1.6" fill="#EF4444" />
      <circle cx="-33" cy="-19" r="1.6" fill="#F59E0B" />
      <circle cx="-29" cy="-21" r="1.6" fill="#10B981" />
      <polygon points="-25,-22 -7,-31 -7,-26 -25,-17" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.3" stroke-linejoin="round" />
      <line x1="-36" y1="-6" x2="-10" y2="-19" stroke="#2563EB" stroke-width="2.4" stroke-linecap="round" />
      <line x1="-36" y1="2" x2="-16" y2="-8" stroke="#93C5FD" stroke-width="2" stroke-linecap="round" />
    `;
  } else if (variant === 'dns') {
    // Hạ tầng: tủ máy chủ thấp + thẻ danh bạ "tên → IP" nổi phía trên.
    labelBelow = false;
    badgeColor = '#D97706';
    bodySvg = `
      <polygon points="-40,18 0,38 0,46 -40,26" fill="#F59E0B" ${S} />
      <polygon points="40,18 0,38 0,46 40,26" fill="#B45309" ${S} />
      <polygon points="0,-2 40,18 0,38 -40,18" fill="#FEF3C7" ${S} />
      <circle cx="-30" cy="25" r="1.8" fill="#10B981" />
      <circle cx="-24" cy="28" r="1.8" fill="#10B981" />
      <line x1="-18" y1="31" x2="-6" y2="37" stroke="#78350F" stroke-width="1.6" stroke-linecap="round" />
      <line x1="0" y1="8" x2="0" y2="-12" stroke="#B45309" stroke-width="1.6" stroke-dasharray="2 2" />
      <rect x="-50" y="-44" width="64" height="32" rx="5" fill="#FFFBEB" stroke="#B45309" stroke-width="2" />
      <line x1="-44" y1="-34" x2="-26" y2="-34" stroke="#78350F" stroke-width="2.2" stroke-linecap="round" />
      <path d="M -22 -34 L -12 -34 M -15 -37 L -12 -34 L -15 -31" fill="none" stroke="#D97706" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="-8" y1="-34" x2="8" y2="-34" stroke="#0F6256" stroke-width="2.2" stroke-linecap="round" />
      <line x1="-44" y1="-22" x2="-26" y2="-22" stroke="#78350F" stroke-width="2.2" stroke-linecap="round" />
      <path d="M -22 -22 L -12 -22 M -15 -25 L -12 -22 L -15 -19" fill="none" stroke="#D97706" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="-8" y1="-22" x2="8" y2="-22" stroke="#0F6256" stroke-width="2.2" stroke-linecap="round" />
    `;
  } else if (variant === 'server') {
    // Hạ tầng: tủ rack đứng cao 3 ngăn, mỗi ngăn có khe + đèn xanh.
    labelBelow = false;
    badgeColor = '#7C3AED';
    const bays = [0, 1, 2].map((k) => {
      const t = -35 + 23 * k;
      return `
      <line x1="-22" y1="${t + 7}" x2="-10" y2="${t + 13}" stroke="#4C1D95" stroke-width="2" stroke-linecap="round" />
      <line x1="-22" y1="${t + 11}" x2="-14" y2="${t + 15}" stroke="#4C1D95" stroke-width="1.4" stroke-linecap="round" />
      <circle cx="-5" cy="${t + 17}" r="2" fill="#22C55E" stroke="#14532D" stroke-width="0.8" />`;
    }).join('');
    bodySvg = `
      <ellipse cx="0" cy="44" rx="30" ry="4" fill="#0f172a" opacity="0.12" />
      <polygon points="-26,-35 0,-22 0,46 -26,33" fill="#C4B5FD" ${S} />
      <polygon points="26,-35 0,-22 0,46 26,33" fill="#6D28D9" ${S} />
      <polygon points="0,-48 26,-35 0,-22 -26,-35" fill="#EDE9FE" ${S} />
      <line x1="-26" y1="-12" x2="0" y2="1" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" />
      <line x1="-26" y1="11" x2="0" y2="24" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" />
      <line x1="26" y1="-12" x2="0" y2="1" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" />
      <line x1="26" y1="11" x2="0" y2="24" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" />
      ${bays}
    `;
  } else if (variant === 'database') {
    // Hạ tầng: trụ CSDL tròn 3 tầng (elip trên + thân + 2 vạch ngăn).
    labelBelow = true;
    badgeColor = '#0F6256';
    bodySvg = `
      <path d="M -40 -28 L -40 30 A 40 14 0 0 0 40 30 L 40 -28 Z" fill="#14B8A6" ${S} />
      <path d="M 22 -16.3 L 22 41.7 A 40 14 0 0 0 40 30 L 40 -28 A 40 14 0 0 1 22 -16.3 Z" fill="#0F6256" />
      <path d="M -40 -28 L -40 30 A 40 14 0 0 0 40 30 L 40 -28" fill="none" ${S} />
      <path d="M -40 -9 A 40 14 0 0 0 40 -9" fill="none" ${S} />
      <path d="M -40 11 A 40 14 0 0 0 40 11" fill="none" ${S} />
      <ellipse cx="0" cy="-28" rx="40" ry="14" fill="#CCFBF1" ${S} />
      <circle cx="-28" cy="2" r="2" fill="#CCFBF1" />
      <circle cx="-28" cy="22" r="2" fill="#CCFBF1" />
    `;
  } else if (variant === 'document') {
    // Tài liệu: tờ giấy đứng gấp góc phải trên, ký hiệu </> + 2 dòng kẻ.
    labelBelow = true;
    badgeColor = '#64748B';
    bodySvg = `
      <ellipse cx="-6" cy="42" rx="34" ry="4" fill="#0f172a" opacity="0.12" />
      <polygon points="18,-30 24,-34 24,36 18,40" fill="#64748B" ${S} />
      <polygon points="-36,-44 -30,-48 10,-48 4,-44" fill="#CBD5E1" ${S} />
      <path d="M -36 -44 L 4 -44 L 18 -30 L 18 40 L -36 40 Z" fill="#F8FAFC" stroke="#2563EB" stroke-width="2" stroke-linejoin="round" />
      <path d="M 4 -44 L 4 -30 L 18 -30 Z" fill="#CBD5E1" ${S} />
      <text x="-9" y="2" text-anchor="middle" font-size="17" font-weight="800" font-family="monospace" fill="#2563EB">&lt;/&gt;</text>
      <line x1="-28" y1="16" x2="10" y2="16" stroke="#94A3B8" stroke-width="2.2" stroke-linecap="round" />
      <line x1="-28" y1="27" x2="0" y2="27" stroke="#94A3B8" stroke-width="2.2" stroke-linecap="round" />
    `;
  } else if (variant === 'parser') {
    // Khái niệm: kính lúp nghiêng quét dải thẻ <h1> <p> trên đế elip.
    labelBelow = false;
    badgeColor = '#D97706';
    bodySvg = `
      ${conceptBase(32, '#FEF3C7', '#F59E0B')}
      <rect x="-48" y="2" width="92" height="20" rx="5" fill="#FDE68A" ${S} />
      <text x="-28" y="16" text-anchor="middle" font-size="10" font-weight="800" font-family="monospace" fill="#78350F">&lt;h1&gt;</text>
      <text x="4" y="16" text-anchor="middle" font-size="10" font-weight="800" font-family="monospace" fill="#78350F">&lt;p&gt;</text>
      <text x="30" y="16" text-anchor="middle" font-size="10" font-weight="800" font-family="monospace" fill="#78350F">&lt;a&gt;</text>
      <line x1="0" y1="-4" x2="17" y2="-22" stroke="#78350F" stroke-width="6" stroke-linecap="round" />
      <line x1="0" y1="-4" x2="17" y2="-22" stroke="#D97706" stroke-width="3" stroke-linecap="round" />
      <circle cx="-14" cy="8" r="17" fill="#FFFBEB" fill-opacity="0.55" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="3" />
      <path d="M -24 0 A 11 11 0 0 1 -14 -4" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" />
    `;
  } else if (variant === 'dom_tree') {
    // Khái niệm: cây nút to 1 gốc -> 2 con -> 3 cháu trên đế elip.
    labelBelow = false;
    badgeColor = '#7C3AED';
    bodySvg = `
      ${conceptBase(34, '#EDE9FE', '#A78BFA')}
      <g stroke="#4C1D95" stroke-width="2.2" stroke-linecap="round">
        <line x1="0" y1="-22" x2="-24" y2="0" /><line x1="0" y1="-22" x2="24" y2="0" />
        <line x1="-24" y1="0" x2="-38" y2="22" /><line x1="-24" y1="0" x2="-10" y2="22" />
        <line x1="24" y1="0" x2="28" y2="22" />
      </g>
      <circle cx="0" cy="-22" r="8.5" fill="#6D28D9" ${S} />
      <circle cx="-24" cy="0" r="7" fill="#8B5CF6" ${S} />
      <circle cx="24" cy="0" r="7" fill="#8B5CF6" ${S} />
      <circle cx="-38" cy="22" r="5.5" fill="#DDD6FE" ${S} />
      <circle cx="-10" cy="22" r="5.5" fill="#DDD6FE" ${S} />
      <circle cx="28" cy="22" r="5.5" fill="#DDD6FE" ${S} />
    `;
  } else if (variant === 'monitor') {
    // Thiết bị: màn hình máy bàn có chân, trong màn có tiêu đề + đoạn + nút.
    labelBelow = true;
    badgeColor = '#2563EB';
    bodySvg = `
      <path d="M -28 34 L -28 38 A 24 7 0 0 0 20 38 L 20 34 Z" fill="#1D4ED8" ${S} />
      <ellipse cx="-4" cy="34" rx="24" ry="7" fill="#93C5FD" ${S} />
      <polygon points="-10,10 2,10 2,32 -10,32" fill="#3B82F6" ${S} />
      <polygon points="-48,-40 -40,-44 46,-44 38,-40" fill="#93C5FD" ${S} />
      <polygon points="38,-40 46,-44 46,10 38,14" fill="#1D4ED8" ${S} />
      <rect x="-48" y="-40" width="86" height="54" rx="3" fill="#3B82F6" ${S} />
      <rect x="-43" y="-35" width="76" height="44" rx="2" fill="#EFF6FF" />
      <rect x="-38" y="-30" width="40" height="7" rx="2" fill="#2563EB" />
      <line x1="-38" y1="-15" x2="26" y2="-15" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" />
      <line x1="-38" y1="-8" x2="16" y2="-8" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" />
      <rect x="-38" y="-2" width="22" height="7" rx="3.5" fill="#10B981" />
    `;
  } else if (variant === 'repo') {
    // Tài liệu: thư mục kho mã, mặt trước có nhánh main + nhánh rẽ + 3 commit.
    labelBelow = false;
    badgeColor = '#334155';
    bodySvg = `
      <ellipse cx="-4" cy="43" rx="44" ry="3.5" fill="#0f172a" opacity="0.12" />
      <path d="M -46 -36 L -20 -36 L -12 -28 L 40 -28 L 40 36 L -46 36 Z" fill="#1E293B" ${S} />
      <polygon points="40,-28 46,-31 46,33 40,36" fill="#0F172A" ${S} />
      <polygon points="-52,-16 42,-16 36,40 -46,40" fill="#334155" ${S} />
      <line x1="-36" y1="22" x2="26" y2="22" stroke="#94A3B8" stroke-width="2.6" stroke-linecap="round" />
      <path d="M -14 22 C -6 22, -2 4, 14 4" fill="none" stroke="#FBBF24" stroke-width="2.4" stroke-linecap="round" />
      <circle cx="-30" cy="22" r="4" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.5" />
      <circle cx="-14" cy="22" r="4" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.5" />
      <circle cx="16" cy="4" r="4.2" fill="#FBBF24" stroke="#0F172A" stroke-width="1.5" />
      <text x="20" y="34" text-anchor="middle" font-size="8" font-weight="800" font-family="monospace" fill="#CBD5E1">main</text>
    `;
  } else if (variant === 'globe') {
    // Khái niệm: quả địa cầu kinh/vĩ tuyến + 2 vòng sóng phát, đặt trên đế elip.
    labelBelow = true;
    badgeColor = '#0284C7';
    bodySvg = `
      ${conceptBase(36, '#E0F2FE', '#7DD3FC')}
      <line x1="-4" y1="20" x2="-4" y2="34" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="3" stroke-linecap="round" />
      <circle cx="-4" cy="-6" r="26" fill="#0EA5E9" ${S} />
      <path d="M 6 -30 A 26 26 0 0 1 6 18 A 40 40 0 0 0 6 -30 Z" fill="#0284C7" />
      <circle cx="-4" cy="-6" r="26" fill="none" ${S} />
      <ellipse cx="-4" cy="-6" rx="11" ry="26" fill="none" stroke="#E0F2FE" stroke-width="1.6" />
      <line x1="-30" y1="-6" x2="22" y2="-6" stroke="#E0F2FE" stroke-width="1.6" />
      <path d="M -26 -19 Q -4 -13 18 -19 M -26 7 Q -4 13 18 7" fill="none" stroke="#E0F2FE" stroke-width="1.4" />
      <path d="M 24 -25.5 A 34 34 0 0 1 24 13.5" fill="none" stroke="#0284C7" stroke-width="2.4" stroke-linecap="round" />
      <path d="M 32 -31.2 A 44 44 0 0 1 32 19.2" fill="none" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round" />
    `;
  } else if (variant === 'phone') {
    // Thiết bị: điện thoại đứng, màn chia các khối xếp dọc.
    labelBelow = true;
    badgeColor = '#2563EB';
    bodySvg = `
      <ellipse cx="-2" cy="43" rx="28" ry="3.5" fill="#0f172a" opacity="0.12" />
      <polygon points="-24,-42 -18,-46 26,-46 20,-42" fill="#93C5FD" ${S} />
      <polygon points="20,-42 26,-46 26,36 20,40" fill="#1D4ED8" ${S} />
      <rect x="-24" y="-42" width="44" height="82" rx="7" fill="#3B82F6" ${S} />
      <rect x="-19" y="-34" width="34" height="64" rx="3" fill="#EFF6FF" />
      <rect x="-15" y="-30" width="26" height="10" rx="2" fill="#2563EB" />
      <rect x="-15" y="-16" width="26" height="14" rx="2" fill="#93C5FD" />
      <rect x="-15" y="2" width="26" height="10" rx="2" fill="#BFDBFE" />
      <rect x="-15" y="16" width="26" height="9" rx="2" fill="#10B981" />
      <circle cx="-2" cy="35" r="2" fill="#DBEAFE" />
    `;
  } else if (variant === 'dom') {
    labelBelow = false;
    badgeColor = '#7C3AED';
    bodySvg = `
      <polygon points="0,-32 54,-5 0,22 -54,-5" fill="#EDE9FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-54,-5 0,22 0,40 -54,13" fill="#DDD6FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="54,-5 0,22 0,40 54,13" fill="#A78BFA" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <circle cx="0" cy="-14" r="4" fill="#6D28D9" />
      <circle cx="-13" cy="2" r="3.5" fill="#7C3AED" />
      <circle cx="13" cy="2" r="3.5" fill="#7C3AED" />
      <line x1="0" y1="-10" x2="-11" y2="-1" stroke="#6D28D9" stroke-width="1.8" />
      <line x1="0" y1="-10" x2="11" y2="-1" stroke="#6D28D9" stroke-width="1.8" />
    `;
  } else if (variant === 'table') {
    labelBelow = node.labelPos !== 'top';
    badgeColor = '#0284C7';
    bodySvg = `
      <polygon points="0,-30 56,-2 0,26 -56,-2" fill="#E0F2FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-56,-2 0,26 0,44 -56,16" fill="#BAE6FD" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="56,-2 0,26 0,44 56,16" fill="#38BDF8" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <line x1="-22" y1="-6" x2="14" y2="-18" stroke="#0369A1" stroke-width="2.5" stroke-linecap="round" />
      <line x1="-12" y1="2" x2="24" y2="-10" stroke="#0284C7" stroke-width="2" stroke-linecap="round" />
      <line x1="-2" y1="10" x2="34" y2="-2" stroke="#0284C7" stroke-width="2" stroke-linecap="round" />
    `;
  } else if (variant === 'db') {
    labelBelow = node.labelPos !== 'top';
    badgeColor = '#0F6256';
    bodySvg = `
      <polygon points="0,-24 52,2 0,28 -52,2" fill="#D1FAE5" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-52,2 0,28 0,44 -52,18" fill="#6EE7B7" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="52,2 0,28 0,44 52,18" fill="#10B981" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="0,-36 46,-13 0,10 -46,-13" fill="#ECFDF5" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-46,-13 0,10 0,22 -46,-1" fill="#A7F3D0" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="46,-13 0,10 0,22 46,-1" fill="#34D399" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
    `;
  } else if (variant === 'screen') {
    labelBelow = true;
    badgeColor = '#2563EB';
    bodySvg = `
      <polygon points="0,-28 56,0 0,28 -56,0" fill="#DBEAFE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-56,0 0,28 0,44 -56,16" fill="#93C5FD" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="56,0 0,28 0,44 56,16" fill="#3B82F6" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-22,-18 24,-41 24,-9 -22,14" fill="#EFF6FF" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <rect x="-10" y="-17" width="22" height="7" rx="3" fill="#2563EB" transform="skewY(-26)" />
    `;
  } else if (variant === 'css_box') {
    labelBelow = false;
    badgeColor = '#0F6256';
    bodySvg = `
      <polygon points="0,-36 58,-7 0,22 -58,-7" fill="#FFF7ED" fill-opacity="0.75" stroke="#D97706" stroke-width="2" stroke-dasharray="5 3" stroke-linejoin="round" />
      <polygon points="-46,-7 0,16 0,30 -46,7" fill="#5EEAD4" ${S} />
      <polygon points="46,-7 0,16 0,30 46,7" fill="#0F6256" ${S} />
      <polygon points="0,-30 46,-7 0,16 -46,-7" fill="#0F6256" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="3.5" stroke-linejoin="round" />
      <polygon points="0,-24 34,-7 0,10 -34,-7" fill="#99F6E4" stroke="#0F766E" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="0,-16 18,-7 0,2 -18,-7" fill="#FFFFFF" stroke="#0F6256" stroke-width="1.8" stroke-linejoin="round" />
      <line x1="-8" y1="-7" x2="8" y2="-7" stroke="#0F6256" stroke-width="1.8" stroke-linecap="round" />
    `;
  } else if (variant === 'github') {
    labelBelow = false;
    badgeColor = '#334155';
    bodySvg = `
      <polygon points="0,-32 54,-5 0,22 -54,-5" fill="#334155" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-54,-5 0,22 0,40 -54,13" fill="#1E293B" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="54,-5 0,22 0,40 54,13" fill="#0F172A" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <path d="M -22 3 L 20 -18" fill="none" stroke="#94A3B8" stroke-width="2.6" stroke-linecap="round" />
      <path d="M -10 -3 C -2 -9, 2 -2, 14 -8" fill="none" stroke="#FBBF24" stroke-width="2.4" stroke-linecap="round" />
      <circle cx="-20" cy="2" r="4" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.5" />
      <circle cx="-6" cy="-5" r="4" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.5" />
      <circle cx="18" cy="-17" r="4" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.5" />
      <circle cx="14" cy="-8" r="4.2" fill="#FBBF24" stroke="#1E293B" stroke-width="1.5" />
    `;
  } else if (variant === 'pages') {
    labelBelow = true;
    badgeColor = '#0284C7';
    bodySvg = `
      <polygon points="0,-30 54,-3 0,24 -54,-3" fill="#E0F2FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-54,-3 0,24 0,42 -54,15" fill="#7DD3FC" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="54,-3 0,24 0,42 54,15" fill="#0284C7" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <circle cx="0" cy="-12" r="14" fill="#0EA5E9" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" />
      <ellipse cx="0" cy="-12" rx="6.5" ry="14" fill="none" stroke="#E0F2FE" stroke-width="1.6" />
      <line x1="-13.5" y1="-12" x2="13.5" y2="-12" stroke="#E0F2FE" stroke-width="1.6" />
      <path d="M 17 -20 A 11 11 0 0 1 17 -4" fill="none" stroke="#0284C7" stroke-width="2.2" stroke-linecap="round" />
      <path d="M 22 -24 A 16 16 0 0 1 22 0" fill="none" stroke="#38BDF8" stroke-width="2" stroke-linecap="round" />
    `;
  } else if (variant === 'flex_container') {
    labelBelow = false;
    badgeColor = '#D97706';
    bodySvg = `
      <polygon points="0,-32 54,-5 0,22 -54,-5" fill="#FFFBEB" stroke="#D97706" stroke-width="2.2" stroke-dasharray="5 3" stroke-linejoin="round" />
      <polygon points="-54,-5 0,22 0,40 -54,13" fill="#FDE68A" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="54,-5 0,22 0,40 54,13" fill="#F59E0B" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <line x1="-24" y1="6" x2="24" y2="-18" stroke="#B45309" stroke-width="2.6" stroke-linecap="round" />
      <polyline points="17,-18 24,-18 21,-11" fill="none" stroke="#B45309" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="-20" y1="-16" x2="20" y2="4" stroke="#0F6256" stroke-width="2.4" stroke-linecap="round" />
      <polyline points="17,-3 20,4 13,5" fill="none" stroke="#0F6256" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    `;
  } else if (variant === 'flex_items') {
    labelBelow = false;
    badgeColor = '#7C3AED';
    bodySvg = `
      <polygon points="0,-30 56,-2 0,26 -56,-2" fill="#F5F3FF" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-56,-2 0,26 0,42 -56,14" fill="#DDD6FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="56,-2 0,26 0,42 56,14" fill="#8B5CF6" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-22,-6 -10,0 -22,6 -34,0" fill="#EDE9FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="-34,0 -22,6 -22,13 -34,7" fill="#C4B5FD" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="-10,0 -22,6 -22,13 -10,7" fill="#7C3AED" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="0,-17 12,-11 0,-5 -12,-11" fill="#EDE9FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="-12,-11 0,-5 0,2 -12,-4" fill="#C4B5FD" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="12,-11 0,-5 0,2 12,-4" fill="#7C3AED" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="22,-28 34,-22 22,-16 10,-22" fill="#EDE9FE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="10,-22 22,-16 22,-9 10,-15" fill="#C4B5FD" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
      <polygon points="34,-22 22,-16 22,-9 34,-15" fill="#7C3AED" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="1.6" stroke-linejoin="round" />
    `;
  } else {
    labelBelow = node.labelPos !== 'top';
    badgeColor = '#0F6256';
    bodySvg = `
      <polygon points="0,-28 56,0 0,28 -56,0" fill="#F1F5F9" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-56,0 0,28 0,44 -56,16" fill="#CBD5E1" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="56,0 0,28 0,44 56,16" fill="#94A3B8" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <polygon points="-24,-18 22,-41 22,-7 -24,16" fill="#FFFFFF" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
      <line x1="-15" y1="-9" x2="12" y2="-23" stroke="#0F6256" stroke-width="2.8" stroke-linecap="round" />
      <line x1="-15" y1="-1" x2="6" y2="-12" stroke="#64748B" stroke-width="2" stroke-linecap="round" />
    `;
  }

  const badgeHtml = badge
    ? `<rect x="20" y="-42" width="${Math.max(32, badge.length * 7 + 12)}" height="18" rx="5" fill="${badgeColor}" />
       <text x="${20 + Math.max(32, badge.length * 7 + 12) / 2}" y="-30" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">${badge}</text>`
    : '';

  const labelY = labelBelow ? 52 : -76;
  const labelHtml = `
    <rect x="-66" y="${labelY}" width="132" height="38" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)" stroke-width="1.2" />
    <text x="0" y="${labelY + 16}" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text-primary)">${label}</text>
    <text x="0" y="${labelY + 30}" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)">${sub}</text>
  `;

  return `
    <g class="bht-dts-iso-node bht-scene-node js-scene-node" data-node-id="${escapeHTML(node.id)}" transform="translate(${Number(node.x) || 0}, ${Number(node.y) || 0})">
      <g class="js-scene-node-inner">
        <ellipse cx="0" cy="28" rx="52" ry="18" fill="rgba(15, 23, 42, 0.14)" />
        ${bodySvg}
        ${badgeHtml}
        ${labelHtml}
      </g>
    </g>
  `;
}

function computeEdgeGeometry(edge, nodeMap) {
  const fromNode = nodeMap[edge.from];
  const toNode = nodeMap[edge.to];
  if (!fromNode || !toNode) return null;

  const x1 = Number(fromNode.x) || 0;
  const y1 = Number(fromNode.y) || 0;
  const x2 = Number(toNode.x) || 0;
  const y2 = Number(toNode.y) || 0;
  const dx = x2 - x1;
  const dy = y2 - y1;

  // Smart 4-port Isometric perimeter anchoring
  let ox1 = 0;
  let oy1 = 0;
  let ox2 = 0;
  let oy2 = 0;
  if (Math.abs(dy) < 26 && Math.abs(dx) > 60) {
    ox1 = dx >= 0 ? 52 : -52;
    oy1 = -2;
    ox2 = dx >= 0 ? -52 : 52;
    oy2 = -2;
  } else if (dx >= 0 && dy < 0) {
    ox1 = 30; oy1 = -16;
    ox2 = -30; oy2 = 16;
  } else if (dx < 0 && dy < 0) {
    ox1 = -30; oy1 = -16;
    ox2 = 30; oy2 = 16;
  } else if (dx >= 0 && dy >= 0) {
    ox1 = 30; oy1 = 16;
    ox2 = -30; oy2 = -16;
  } else {
    ox1 = -30; oy1 = 16;
    ox2 = 30; oy2 = -16;
  }

  const sx = x1 + ox1;
  const sy = y1 + oy1;
  const ex = x2 + ox2;
  const ey = y2 + oy2;
  const offset = Array.isArray(edge.labelOffset) ? edge.labelOffset : [0, -18];
  const mx = (sx + ex) / 2 + (Number(offset[0]) || 0);
  const my = (sy + ey) / 2 + (Number(offset[1]) || 0);
  return { sx, sy, ex, ey, mx, my };
}

function renderEdgeArtwork(edge, nodeMap) {
  const geom = computeEdgeGeometry(edge, nodeMap);
  if (!geom) return '';
  const dir = String(edge.direction || 'one_way');
  const styleCls = dir === 'none' || edge.style === 'dashed' ? 'is-reference' : '';
  return `
    <g class="bht-scene-edge ${styleCls} js-scene-edge" data-edge-id="${escapeHTML(edge.id)}" data-direction="${escapeHTML(dir)}">
      <path
        class="bht-iso-wire-base js-scene-edge-path"
        d="M ${geom.sx.toFixed(1)} ${geom.sy.toFixed(1)} L ${geom.ex.toFixed(1)} ${geom.ey.toFixed(1)}"
        fill="none"
      />
    </g>
  `;
}

function renderEdgeLabelArtwork(edge, nodeMap) {
  const rawLabel = String(edge.label_go || edge.label || '');
  if (!rawLabel && !edge.label_back) return '';
  const geom = computeEdgeGeometry(edge, nodeMap);
  if (!geom) return '';
  const label = escapeHTML(rawLabel);
  const pillW = Math.max(96, rawLabel.length * 6.4 + 20);
  return `
    <g class="bht-scene-edge js-scene-edge-label" data-edge-id="${escapeHTML(edge.id)}" transform="translate(${geom.mx.toFixed(1)}, ${geom.my.toFixed(1)})">
      <rect class="js-edge-label-rect" x="${(-pillW / 2).toFixed(1)}" y="-11" width="${pillW.toFixed(1)}" height="22" rx="6" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1.3" />
      <text class="js-edge-label-text" x="0" y="3.5" text-anchor="middle" font-size="10.5" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--text-primary)">${label}</text>
    </g>
  `;
}

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  const scene = (config && config.scene) || { nodes: [], edges: [], legend: [] };
  const nodes = Array.isArray(scene.nodes) ? scene.nodes : [];
  const edges = Array.isArray(scene.edges) ? scene.edges : [];
  const legend = Array.isArray(scene.legend) ? scene.legend : [];
  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const edgeMap = Object.fromEntries(edges.map((e) => [e.id, e]));

  let interactive = context.isInteractive !== false;
  let isDestroyed = false;
  let isPaused = false;
  let packetTweens = [];
  let entranceTweens = [];
  let fallbackTimer = null;
  let currentStepObj = context.step || { config };
  let prevVisibleNodes = new Set();
  let prevVisibleEdges = new Set();

  container.innerHTML = `
    <div class="bht-dts-iso-stage">
      <div class="bht-dts-stage-toolbar">
        <div class="bht-dts-metric-strip js-scene-metrics"></div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-scene-replay" title="Phát lại hiệu ứng (R)">
            <i class="fa-solid fa-rotate-right text-[11px]"></i>
            <span>Phát lại</span>
          </button>
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-scene-pause" title="Tạm dừng / Tiếp tục (Space)">
            <i class="fa-solid fa-pause text-[11px]"></i>
            <span class="js-scene-pause-label">Tạm dừng</span>
          </button>
        </div>
      </div>

      <div class="bht-dts-iso-scroll">
        <svg class="bht-dts-iso-svg" viewBox="0 0 680 330" role="img" aria-label="Sân khấu trực quan Isometric 2.5D">
        <defs>
          <pattern id="bht-dts-dot-pattern" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="var(--border-strong)" opacity="0.4" />
          </pattern>
          <filter id="bht-iso-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="0" y="0" width="680" height="330" rx="14" fill="url(#bht-dts-dot-pattern)" />
        ${edges.map((e) => renderEdgeArtwork(e, nodeMap)).join('')}
        ${nodes.map((n) => renderNodeArtwork(n)).join('')}
        ${edges.map((e) => renderEdgeLabelArtwork(e, nodeMap)).join('')}
        <g class="js-scene-packets" filter="url(#bht-iso-glow)"></g>
        </svg>
      </div>

      <div class="bht-scene-tooltip hidden js-scene-tooltip" role="tooltip"></div>
      <div class="bht-scene-summary-card hidden js-scene-summary-card"></div>
      <div class="bht-scene-detail-backdrop hidden js-scene-detail-backdrop">
        <div class="bht-scene-detail-panel hidden js-scene-detail-panel" role="dialog" aria-modal="true" aria-label="Chi tiết thành phần"></div>
      </div>

      ${
        legend.length > 0
          ? `<div class="bht-dts-legend-row">
              ${legend
                .map(
                  (item) =>
                    `<span class="bht-dts-legend-item"><span class="bht-dts-dot ${escapeHTML(item.cls || 'is-request')}"></span> ${escapeHTML(item.label || '')}</span>`
                )
                .join('')}
            </div>`
          : ''
      }
    </div>
  `;

  const stageEl = container.querySelector('.bht-dts-iso-stage');
  const metricsEl = container.querySelector('.js-scene-metrics');
  const summaryCardEl = container.querySelector('.js-scene-summary-card');
  const replayBtn = container.querySelector('.js-scene-replay');
  const pauseBtn = container.querySelector('.js-scene-pause');
  const pauseLabel = container.querySelector('.js-scene-pause-label');
  const packetsLayer = container.querySelector('.js-scene-packets');
  const tooltipEl = container.querySelector('.js-scene-tooltip');
  const detailBackdropEl = container.querySelector('.js-scene-detail-backdrop');
  const detailPanelEl = container.querySelector('.js-scene-detail-panel');
  const nodeEls = Array.from(container.querySelectorAll('.js-scene-node'));
  const edgeEls = Array.from(container.querySelectorAll('.js-scene-edge'));
  const edgeLabelEls = Array.from(container.querySelectorAll('.js-scene-edge-label'));

  const setEdgeLabelText = (edgeId, text) => {
    const labelGroup = edgeLabelEls.find((el) => el.getAttribute('data-edge-id') === edgeId);
    if (!labelGroup || !text) return;
    const textEl = labelGroup.querySelector('.js-edge-label-text');
    const rectEl = labelGroup.querySelector('.js-edge-label-rect');
    if (textEl) textEl.textContent = text;
    if (rectEl) {
      const w = Math.max(96, text.length * 6.4 + 20);
      rectEl.setAttribute('x', (-w / 2).toFixed(1));
      rectEl.setAttribute('width', w.toFixed(1));
    }
  };

  const stopPacketsOnly = () => {
    if (packetTweens.length > 0) {
      packetTweens.forEach((tw) => { try { tw.kill(); } catch (_) {} });
      packetTweens = [];
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    isPaused = false;
    if (pauseLabel) pauseLabel.textContent = 'Tạm dừng';
    if (packetsLayer) packetsLayer.innerHTML = '';
  };

  const stopAnimation = () => {
    stopPacketsOnly();
    if (entranceTweens.length > 0) {
      entranceTweens.forEach((tw) => { try { tw.kill(); } catch (_) {} });
      entranceTweens = [];
    }
  };

  const createPacketNode = (color) => {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    const halo = document.createElementNS(ns, 'circle');
    halo.setAttribute('r', '14');
    halo.setAttribute('fill', color);
    halo.setAttribute('opacity', '0.28');
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('r', '8');
    dot.setAttribute('fill', color);
    dot.setAttribute('stroke', '#FFFFFF');
    dot.setAttribute('stroke-width', '2.5');
    g.appendChild(halo);
    g.appendChild(dot);
    return g;
  };

  const resolveActiveEdgeIds = (cfg) => {
    if (Array.isArray(cfg.active_edges) && cfg.active_edges.length > 0) {
      return cfg.active_edges;
    }
    return cfg.active_edge ? [cfg.active_edge] : [];
  };

  const playActiveEdges = async (edgeIds, stepToComplete) => {
    if (packetTweens.length > 0) {
      packetTweens.forEach((tw) => { try { tw.kill(); } catch (_) {} });
      packetTweens = [];
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (packetsLayer) packetsLayer.innerHTML = '';

    const playable = (Array.isArray(edgeIds) ? edgeIds : []).filter((id) => {
      const e = edgeMap[id];
      return e && e.direction !== 'none';
    });

    if (playable.length === 0) {
      if (pauseBtn) pauseBtn.disabled = true;
      if (typeof context.onComplete === 'function' && stepToComplete) {
        context.onComplete({ passed: true, earnedCoins: Number(stepToComplete.coins) || 0, step: stepToComplete });
      }
      return;
    }

    if (pauseBtn) pauseBtn.disabled = false;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let completedCount = 0;
    const markAllDone = () => {
      completedCount += 1;
      if (completedCount >= playable.length && typeof context.onComplete === 'function' && stepToComplete) {
        context.onComplete({ passed: true, earnedCoins: Number(stepToComplete.coins) || 0, step: stepToComplete });
      }
    };

    if (!prefersReduced && typeof window !== 'undefined') {
      try {
        const mod = await import(GSAP_CDN);
        if (isDestroyed) return;
        const gsap = mod && (mod.gsap || mod.default);
        if (gsap && typeof gsap.to === 'function' && packetsLayer) {
          playable.forEach((edgeId) => {
            const edgeObj = edgeMap[edgeId] || {};
            const edgeEl = edgeEls.find((el) => el.getAttribute('data-edge-id') === edgeId);
            const pathEl = edgeEl ? edgeEl.querySelector('.js-scene-edge-path') : null;
            if (!pathEl || typeof pathEl.getTotalLength !== 'function') {
              markAllDone();
              return;
            }

            const totalLen = pathEl.getTotalLength();
            const isTwoWay = edgeObj.direction === 'two_way';
            const packetEl = createPacketNode(isTwoWay ? '#F59E0B' : 'var(--accent-base)');
            packetsLayer.appendChild(packetEl);

            const moveAt = (t) => {
              const pt = pathEl.getPointAtLength(Math.max(0, Math.min(1, t)) * totalLen);
              packetEl.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
            };

            if (edgeObj.label_go || edgeObj.label) {
              setEdgeLabelText(edgeId, edgeObj.label_go || edgeObj.label);
            }

            if (isTwoWay) {
              const proxy = { t: 0 };
              const tl = gsap.timeline({
                onComplete: () => {
                  if (packetEl.parentNode) packetEl.parentNode.removeChild(packetEl);
                  markAllDone();
                }
              });
              tl.to(proxy, {
                t: 1,
                duration: 0.8,
                ease: 'power2.inOut',
                onUpdate: () => moveAt(proxy.t),
                onComplete: () => {
                  const dots = packetEl.querySelectorAll('circle');
                  dots.forEach((c) => c.setAttribute('fill', 'var(--accent-base)'));
                  if (edgeObj.label_back) setEdgeLabelText(edgeId, edgeObj.label_back);
                }
              });
              tl.to(proxy, {
                t: 0,
                duration: 0.8,
                delay: 0.12,
                ease: 'power2.inOut',
                onUpdate: () => moveAt(proxy.t)
              });
              packetTweens.push(tl);
            } else {
              const proxy = { t: 0 };
              const tw = gsap.to(proxy, {
                t: 1,
                duration: 1.0,
                ease: 'power2.inOut',
                onUpdate: () => moveAt(proxy.t),
                onComplete: () => {
                  if (packetEl.parentNode) packetEl.parentNode.removeChild(packetEl);
                  markAllDone();
                }
              });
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
    }, 320);
  };

  const animateNewEntrances = async (newNodes, newEdges, fastMode = false) => {
    if ((newNodes.length === 0 && newEdges.length === 0) || typeof window === 'undefined') return;
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const nodeDur = fastMode ? 0.36 : 0.62;
    const edgeDur = fastMode ? 0.34 : 0.56;
    const edgeDelayBase = newNodes.length > 0 ? (fastMode ? 0.14 : 0.24) : 0;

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
          { y: -36, scale: 0.94, opacity: 0, transformOrigin: '50% 50%' },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: nodeDur,
            delay: idx * (fastMode ? 0.04 : 0.08),
            ease: 'power3.out',
            clearProps: 'transform,opacity'
          }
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
            delay: edgeDelayBase + idx * (fastMode ? 0.04 : 0.08),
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

  const hideNodeTooltip = () => {
    if (tooltipEl) tooltipEl.classList.add('hidden');
  };

  let activeNotebookNode = null;
  let activeNotebookPages = [];
  let activeNotebookPageIdx = 0;

  const emitDetailState = () => {
    if (typeof context.onEmitState === 'function') {
      context.onEmitState({
        detailOpen: Boolean(activeNotebookNode),
        detailNodeId: activeNotebookNode ? activeNotebookNode.id : null,
        detailPageIdx: activeNotebookPageIdx
      });
    }
  };

  const hideDetailPanel = (opts = {}) => {
    const wasOpen = Boolean(activeNotebookNode);
    activeNotebookNode = null;
    activeNotebookPages = [];
    activeNotebookPageIdx = 0;
    if (detailPanelEl) detailPanelEl.classList.add('hidden');
    if (detailBackdropEl) detailBackdropEl.classList.add('hidden');
    if (wasOpen && !opts.fromRemote) {
      emitDetailState();
    }
  };

  const buildNotebookPages = (node) => {
    const d = (node && node.detail) || {};
    if (Array.isArray(d.pages) && d.pages.length > 0) {
      return d.pages.map((pg, idx) => {
        const blocksHtml = [];
        if (pg.summary) {
          blocksHtml.push(`<div class="bht-nb-card"><span class="bht-scene-detail-k">${escapeHTML(pg.summary_label || 'Ý chính')}</span><span class="bht-scene-detail-v">${escapeHTML(pg.summary)}</span></div>`);
        }
        if (Array.isArray(pg.points) && pg.points.length > 0) {
          blocksHtml.push(`<div class="bht-nb-card"><span class="bht-scene-detail-k">${escapeHTML(pg.points_label || 'Chi tiết')}</span><ul class="list-disc pl-4 space-y-1 text-sm text-ink">${pg.points.map((pt) => `<li>${escapeHTML(pt)}</li>`).join('')}</ul></div>`);
        }
        if (pg.code) {
          blocksHtml.push(`<div><span class="bht-scene-detail-k">${escapeHTML(pg.code_label || 'Ví dụ minh họa')}</span><pre class="bht-scene-tooltip-code mt-1">${escapeHTML(pg.code)}</pre></div>`);
        }
        if (pg.note) {
          blocksHtml.push(`<div class="bht-scene-detail-note"><i class="fa-solid fa-star text-amber-500 mr-1.5"></i><strong>Ghi nhớ:</strong> ${escapeHTML(pg.note)}</div>`);
        }
        return {
          tab: pg.tab || `Trang ${idx + 1}`,
          html: blocksHtml.join('')
        };
      });
    }

    const pages = [];
    // Trang 1: Bản chất & Vai trò
    const p1 = [];
    if (d.concept) {
      p1.push(`<div class="bht-nb-card"><span class="bht-scene-detail-k"><i class="fa-solid fa-book-open mr-1"></i>Bản chất là gì?</span><span class="bht-scene-detail-v">${escapeHTML(d.concept)}</span></div>`);
    }
    if (d.purpose) {
      p1.push(`<div class="bht-nb-card"><span class="bht-scene-detail-k"><i class="fa-solid fa-bullseye mr-1"></i>Vai trò trong hệ thống</span><span class="bht-scene-detail-v">${escapeHTML(d.purpose)}</span></div>`);
    }
    if (p1.length > 0) pages.push({ tab: '1. Bản chất', html: p1.join('') });

    // Trang 2: Dòng chảy Đầu vào -> Đầu ra & Ví dụ
    const p2 = [];
    if (d.input || d.output) {
      p2.push(`
        <div class="bht-scene-detail-io">
          ${d.input ? `<div class="bht-scene-detail-io-box"><span class="bht-scene-detail-k"><i class="fa-solid fa-arrow-right-to-bracket mr-1"></i>Đầu vào</span><span class="bht-scene-detail-v">${escapeHTML(d.input)}</span></div>` : ''}
          ${d.output ? `<div class="bht-scene-detail-io-box"><span class="bht-scene-detail-k"><i class="fa-solid fa-arrow-right-from-bracket mr-1"></i>Đầu ra</span><span class="bht-scene-detail-v">${escapeHTML(d.output)}</span></div>` : ''}
        </div>
      `);
    }
    if (d.snippet) {
      p2.push(`<div><span class="bht-scene-detail-k"><i class="fa-solid fa-code mr-1"></i>Ví dụ minh họa</span><pre class="bht-scene-tooltip-code mt-1">${escapeHTML(d.snippet)}</pre></div>`);
    }
    if (p2.length > 0) pages.push({ tab: '2. Dòng chảy & Ví dụ', html: p2.join('') });

    // Trang 3: Lưu ý cốt lõi & Lỗi hay gặp
    const p3 = [];
    if (d.key_note) {
      p3.push(`<div class="bht-scene-detail-note"><i class="fa-solid fa-star text-amber-500 mr-1.5"></i><strong>Điểm cốt lõi cần nhớ:</strong> ${escapeHTML(d.key_note)}</div>`);
    }
    if (d.common_mistake) {
      p3.push(`<div class="bht-nb-card"><span class="bht-scene-detail-k text-rose-500"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Lỗi hay gặp</span><span class="bht-scene-detail-v">${escapeHTML(d.common_mistake)}</span></div>`);
    }
    if (d.en_term) {
      p3.push(`<div class="bht-nb-card"><span class="bht-scene-detail-k"><i class="fa-solid fa-language mr-1"></i>Thuật ngữ chuyên ngành</span><span class="text-sm font-mono font-bold text-accent">${escapeHTML(d.en_term)}</span></div>`);
    }
    if (p3.length > 0) pages.push({ tab: '3. Ghi nhớ', html: p3.join('') });

    return pages;
  };

  const renderNotebookPage = () => {
    if (!detailPanelEl || !activeNotebookNode || activeNotebookPages.length === 0) return;
    const node = activeNotebookNode;
    const d = node.detail || {};
    const total = activeNotebookPages.length;
    const idx = Math.max(0, Math.min(total - 1, activeNotebookPageIdx));
    activeNotebookPageIdx = idx;
    const cur = activeNotebookPages[idx];

    detailPanelEl.innerHTML = `
      <div class="bht-scene-detail-head">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <i class="fa-solid fa-book-bookmark text-accent text-sm"></i>
            <span class="font-bold text-sm text-ink">${escapeHTML(node.label || '')}</span>
            ${node.badge ? `<span class="bht-badge bht-badge-ok text-[10px]">${escapeHTML(node.badge)}</span>` : ''}
          </div>
          ${d.en_term ? `<div class="text-xs font-mono text-ink-muted mt-0.5">${escapeHTML(d.en_term)}</div>` : ''}
        </div>
        <button type="button" class="bht-btn bht-btn-ghost bht-btn-xs js-scene-detail-close" aria-label="Đóng sổ tay">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="bht-nb-tabs" role="tablist" aria-label="Trang sổ tay">
        ${activeNotebookPages.map((pg, i) => `
          <button type="button" role="tab" aria-selected="${i === idx ? 'true' : 'false'}" class="bht-nb-tab ${i === idx ? 'is-active' : ''} js-nb-tab" data-page="${i}">
            ${escapeHTML(pg.tab)}
          </button>
        `).join('')}
      </div>
      <div class="bht-scene-detail-body">
        <div class="bht-nb-page">${cur.html}</div>
      </div>
      <div class="bht-nb-footer">
        <button type="button" class="bht-btn bht-btn-outline bht-btn-xs js-nb-prev" ${idx === 0 ? 'disabled' : ''}>
          <i class="fa-solid fa-arrow-left mr-1"></i> Trang trước
        </button>
        <span class="bht-nb-page-info">Trang ${idx + 1} / ${total}</span>
        <button type="button" class="bht-btn bht-btn-primary bht-btn-xs js-nb-next" ${idx >= total - 1 ? 'disabled' : ''}>
          Trang sau <i class="fa-solid fa-arrow-right ml-1"></i>
        </button>
      </div>
    `;

    const setDetailPage = (nextIdx, opts = {}) => {
      if (!activeNotebookNode || activeNotebookPages.length === 0) return;
      const clamped = Math.max(0, Math.min(activeNotebookPages.length - 1, Number(nextIdx) || 0));
      if (clamped === activeNotebookPageIdx) return;
      activeNotebookPageIdx = clamped;
      renderNotebookPage();
      if (!opts.fromRemote) emitDetailState();
    };

    const closeBtn = detailPanelEl.querySelector('.js-scene-detail-close');
    if (closeBtn) closeBtn.addEventListener('click', () => hideDetailPanel(), { once: true });
    const prevBtn = detailPanelEl.querySelector('.js-nb-prev');
    if (prevBtn) prevBtn.addEventListener('click', () => {
      if (activeNotebookPageIdx > 0) setDetailPage(activeNotebookPageIdx - 1);
    });
    const nextBtn = detailPanelEl.querySelector('.js-nb-next');
    if (nextBtn) nextBtn.addEventListener('click', () => {
      if (activeNotebookPageIdx < activeNotebookPages.length - 1) setDetailPage(activeNotebookPageIdx + 1);
    });
    detailPanelEl.querySelectorAll('.js-nb-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const nextIdx = Number(tabBtn.getAttribute('data-page'));
        if (!Number.isNaN(nextIdx)) setDetailPage(nextIdx);
      });
    });
  };

  const showNodeTooltip = (nodeEl) => {
    if (!tooltipEl || !stageEl || !nodeEl || !nodeEl.classList.contains('is-visible')) return;
    if (detailPanelEl && !detailPanelEl.classList.contains('hidden')) return;
    const id = nodeEl.getAttribute('data-node-id');
    const node = nodeMap[id];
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
    const tipWidth = 260;
    const rawLeft = nodeRect.left - stageRect.left + nodeRect.width / 2 - tipWidth / 2;
    const left = Math.max(8, Math.min(stageRect.width - tipWidth - 8, rawLeft));
    const preferTop = nodeRect.top - stageRect.top - (tooltipEl.offsetHeight || 110) - 8;
    const top = preferTop >= 8 ? preferTop : Math.min(stageRect.height - (tooltipEl.offsetHeight || 110) - 8, nodeRect.bottom - stageRect.top + 8);
    tooltipEl.style.left = `${Math.round(left)}px`;
    tooltipEl.style.top = `${Math.round(Math.max(8, top))}px`;
  };

  const showDetailPanel = (nodeEl, opts = {}) => {
    if (!detailPanelEl || !nodeEl || (!opts.fromRemote && !nodeEl.classList.contains('is-visible'))) return;
    const id = nodeEl.getAttribute('data-node-id');
    const node = nodeMap[id];
    if (!node || !node.detail) return;
    hideNodeTooltip();

    const sameNode = activeNotebookNode && activeNotebookNode.id === node.id;
    activeNotebookNode = node;
    if (!sameNode) {
      activeNotebookPages = buildNotebookPages(node);
    }
    const maxPage = Math.max(0, activeNotebookPages.length - 1);
    const reqPage = Number.isInteger(opts.pageIdx) ? opts.pageIdx : 0;
    activeNotebookPageIdx = Math.max(0, Math.min(maxPage, reqPage));
    renderNotebookPage();

    if (detailBackdropEl) detailBackdropEl.classList.remove('hidden');
    detailPanelEl.classList.remove('hidden');
    if (!opts.fromRemote) {
      emitDetailState();
    }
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

    if (metricsEl) {
      const metrics = Array.isArray(cfg.metrics) ? cfg.metrics : [];
      metricsEl.innerHTML = metrics
        .map(
          (m) => `
          <div class="bht-dts-metric-chip">
            <span class="bht-dts-metric-k">${escapeHTML(m.k || '')}</span>
            <span class="bht-dts-metric-v font-mono">${escapeHTML(m.v || '–')}</span>
          </div>
        `
        )
        .join('');
    }

    if (summaryCardEl) {
      const sc = cfg.summary_card;
      if (sc && Array.isArray(sc.rows) && sc.rows.length > 0) {
        let posClass = sc.position ? `pos-${sc.position}` : '';
        if (!posClass) {
          const cornerZones = [
            { cls: 'pos-top-right', x1: 470, y1: 10, x2: 675, y2: 155 },
            { cls: 'pos-top-left', x1: 5, y1: 10, x2: 210, y2: 155 },
            { cls: 'pos-bottom-right', x1: 470, y1: 175, x2: 675, y2: 325 },
            { cls: 'pos-bottom-left', x1: 5, y1: 175, x2: 210, y2: 325 }
          ];
          const visList = nodes.filter((n) => visibleNodes.has(n.id));
          const hitsCorner = (z) =>
            visList.some((n) => {
              const nx = Number(n.x) || 0;
              const ny = Number(n.y) || 0;
              return nx + 56 > z.x1 && nx - 56 < z.x2 && ny + 75 > z.y1 && ny - 65 < z.y2;
            });
          const best = cornerZones.find((z) => !hitsCorner(z)) || cornerZones[0];
          posClass = best.cls;
        }
        summaryCardEl.className = `bht-scene-summary-card js-scene-summary-card ${posClass}`;
        summaryCardEl.innerHTML = `
          <div class="bht-scene-summary-head"><i class="fa-regular fa-clock"></i> ${escapeHTML(sc.title || 'Tổng kết thời gian')}</div>
          <div class="bht-scene-summary-rows">
            ${sc.rows.map((r) => `<div class="bht-scene-summary-row"><span>${escapeHTML(r.label)}</span><strong>${escapeHTML(r.value)}</strong></div>`).join('')}
          </div>
          ${sc.total_label ? `<div class="bht-scene-summary-total"><span>${escapeHTML(sc.total_label)}</span><strong>${escapeHTML(sc.total_value || '')}</strong></div>` : ''}
          ${sc.note ? `<div class="bht-scene-summary-note">${escapeHTML(sc.note)}</div>` : ''}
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
      if (isVis && !prevVisibleNodes.has(id)) {
        newlyVisibleNodes.push(el);
      }
      el.classList.toggle('is-visible', isVis);
      el.classList.toggle('is-active', isVis && id === visibleNodesArrayLast(cfg.visible_nodes));
    });

    const newlyVisibleEdges = [];
    edgeEls.forEach((el) => {
      const id = el.getAttribute('data-edge-id');
      const isVis = visibleEdges.has(id);
      const isAct = isVis && activeSet.has(id);
      if (isVis && !prevVisibleEdges.has(id)) {
        newlyVisibleEdges.push(el);
      }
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
      if (eObj && (eObj.label_go || eObj.label)) {
        setEdgeLabelText(id, eObj.label_go || eObj.label);
      }
    });

    prevVisibleNodes = new Set(visibleNodes);
    prevVisibleEdges = new Set(visibleEdges);
    hideNodeTooltip();
    hideDetailPanel();

    stopPacketsOnly();
    animateNewEntrances(newlyVisibleNodes, newlyVisibleEdges, fastMode);
    if (!stepOpts.skipPackets) {
      const waitMs = newlyVisibleNodes.length > 0 || newlyVisibleEdges.length > 0 ? (fastMode ? 220 : 420) : 0;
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
    stopAnimation();
    const cfg = (currentStepObj && currentStepObj.config) || {};
    const visNodes = nodeEls.filter((el) => el.classList.contains('is-visible'));
    const visEdges = edgeEls.filter((el) => el.classList.contains('is-visible'));
    animateNewEntrances(visNodes, visEdges);
    playActiveEdges(resolveActiveEdgeIds(cfg), currentStepObj);
  };

  const togglePause = () => {
    if (!interactive || packetTweens.length === 0) return;
    isPaused = !isPaused;
    packetTweens.forEach((tw) => {
      try {
        if (isPaused) tw.pause();
        else tw.resume();
      } catch (_) {}
    });
    if (pauseLabel) pauseLabel.textContent = isPaused ? 'Tiếp tục' : 'Tạm dừng';
  };

  const onNodeEnter = (ev) => showNodeTooltip(ev.currentTarget);
  const onNodeLeave = () => hideNodeTooltip();
  const onNodeClick = (ev) => showDetailPanel(ev.currentTarget);
  const onBackdropClick = (ev) => {
    if (ev.target === detailBackdropEl) hideDetailPanel();
  };
  const onEscKey = (ev) => {
    if (!activeNotebookNode) return;
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      hideDetailPanel();
    } else if (ev.key === 'ArrowRight' && activeNotebookPageIdx < activeNotebookPages.length - 1) {
      ev.preventDefault();
      ev.stopPropagation();
      activeNotebookPageIdx += 1;
      renderNotebookPage();
      emitDetailState();
    } else if (ev.key === 'ArrowLeft' && activeNotebookPageIdx > 0) {
      ev.preventDefault();
      ev.stopPropagation();
      activeNotebookPageIdx -= 1;
      renderNotebookPage();
      emitDetailState();
    }
  };

  nodeEls.forEach((el) => {
    el.addEventListener('mouseenter', onNodeEnter);
    el.addEventListener('mouseleave', onNodeLeave);
    el.addEventListener('click', onNodeClick);
  });
  if (detailBackdropEl) detailBackdropEl.addEventListener('click', onBackdropClick);
  if (typeof document !== 'undefined') document.addEventListener('keydown', onEscKey, true);

  if (replayBtn) replayBtn.addEventListener('click', replay);
  if (pauseBtn) pauseBtn.addEventListener('click', togglePause);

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
          if (targetNodeEl) {
            showDetailPanel(targetNodeEl, {
              fromRemote: true,
              pageIdx: Number.isInteger(state.detailPageIdx) ? state.detailPageIdx : 0
            });
          }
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
      if (detailBackdropEl) detailBackdropEl.removeEventListener('click', onBackdropClick);
      if (typeof document !== 'undefined') document.removeEventListener('keydown', onEscKey, true);
      nodeEls.forEach((el) => {
        el.removeEventListener('mouseenter', onNodeEnter);
        el.removeEventListener('mouseleave', onNodeLeave);
        el.removeEventListener('click', onNodeClick);
      });
      if (replayBtn) replayBtn.removeEventListener('click', replay);
      if (pauseBtn) pauseBtn.removeEventListener('click', togglePause);
      container.innerHTML = '';
    }
  };
}
