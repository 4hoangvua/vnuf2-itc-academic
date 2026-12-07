/**
 * 2D CLASSROOM ARENA TEMPLATES & CUSTOM SVG GENERATORS
 * Ban Học Thuật - CLB Tin Học VNUF2
 *
 * Cung cấp:
 * - ARENA_MASCOTS (5 linh vật học thuật chuẩn: owl, lion, fox, panda, rocket)
 * - normalizeMascotId(idOrEmoji)
 * - renderPandaTeacherSvg(mood, options)
 * - renderMascotSvg(avatarId, options)
 * - renderClassroom2D(config)
 */

import { escapeHTML } from '../../utils/dom.js';
import { getArenaCameraState } from '../arenaCamera.js';

export const ARENA_THEMES = [
  { id: 'auto', label: 'Tự động (Sự kiện)', icon: '✨' },
  { id: 'lecture', label: 'Giảng đường VNUF2', icon: '🏫' },
  { id: 'esport', label: 'Esport Hackathon', icon: '⚡' },
  { id: 'birthday_2512', label: 'Sinh nhật CLB 25/12', icon: '🎂' }
];

/**
 * Giải mã theme thực tế từ lựa chọn Admin và danh sách campaigns đang bật.
 * Chế độ 'auto' chỉ dựa vào chiến dịch đang mở trên hệ thống.
 * @param {string} [themeKey='auto']
 * @param {Array<Record<string, any>>} [campaigns=[]]
 * @returns {'lecture'|'esport'|'birthday_2512'}
 */
export function resolveArenaTheme(themeKey = 'auto', campaigns = []) {
  const clean = String(themeKey || 'auto').trim().toLowerCase();
  if (clean === 'lecture' || clean === 'esport' || clean === 'birthday_2512') {
    return clean;
  }
  const list = Array.isArray(campaigns) ? campaigns : [];
  const hasBirthdayCampaign = list.some((c) => {
    if (!c || c.is_active === false) return false;
    const status = String(c.status || '').toLowerCase();
    if (status === 'closed' || status === 'ended') return false;
    const text = `${c.campaign_id || ''} ${c.title || ''} ${c.description || ''}`.toLowerCase();
    return /sinh\s*nh[aậ]t|25[\/\-]12|birthday|noel|christmas|gi[aá]ng\s*sinh/.test(text);
  });
  return hasBirthdayCampaign ? 'birthday_2512' : 'lecture';
}

export const ARENA_REACTIONS = [
  { id: '🙋', label: 'Giơ tay' },
  { id: '👏', label: 'Vỗ tay' },
  { id: '🔥', label: 'Cháy quá' },
  { id: '💡', label: 'À há!' }
];

export const ARENA_MASCOTS = [
  { id: 'owl', icon: '🦉', label: 'Cú Thông Thái', color: '#0ea5e9', badge: 'Logic' },
  { id: 'lion', icon: '🦁', label: 'Sư Tử Trí Tuệ', color: '#f59e0b', badge: 'Thủ Lĩnh' },
  { id: 'fox', icon: '🦊', label: 'Cáo Nhanh Trí', color: '#f97316', badge: 'Tốc Độ' },
  { id: 'panda', icon: '🐼', label: 'Gấu Bền Bỉ', color: '#0f6256', badge: 'Học Thuật' },
  { id: 'rocket', icon: '🚀', label: 'Tên Lửa Tốc Độ', color: '#6366f1', badge: 'Đột Phá' },
  { id: 'cat', icon: '🐱', label: 'Mèo Code Đêm', color: '#8b5cf6', badge: 'Code Đêm' },
  { id: 'bot', icon: '🤖', label: 'Robot AI', color: '#06b6d4', badge: 'Trí Tuệ AI' },
  { id: 'dragon', icon: '🐉', label: 'Rồng Học Thuật', color: '#10b981', badge: 'Huyền Thoại' }
];

const LEGACY_MASCOT_MAP = {
  owl: 'owl',
  '🦉': 'owl',
  grad: 'owl',
  '🎓': 'owl',
  lion: 'lion',
  '🦁': 'lion',
  fox: 'fox',
  '🦊': 'fox',
  panda: 'panda',
  '🐼': 'panda',
  coder: 'panda',
  '💻': 'panda',
  rocket: 'rocket',
  '🚀': 'rocket',
  lightning: 'rocket',
  '⚡': 'rocket',
  cat: 'cat',
  '🐱': 'cat',
  bot: 'bot',
  robot: 'bot',
  '🤖': 'bot',
  dragon: 'dragon',
  '🐉': 'dragon'
};

/**
 * Chuẩn hóa ID hoặc emoji linh vật về 1 trong 8 ID chuẩn
 * ('owl' | 'lion' | 'fox' | 'panda' | 'rocket' | 'cat' | 'bot' | 'dragon')
 * @param {string} avatarId
 * @returns {'owl'|'lion'|'fox'|'panda'|'rocket'|'cat'|'bot'|'dragon'}
 */
export function normalizeMascotId(avatarId) {
  const key = String(avatarId || '').trim().toLowerCase();
  if (LEGACY_MASCOT_MAP[key]) return LEGACY_MASCOT_MAP[key];
  const raw = String(avatarId || '').trim();
  if (LEGACY_MASCOT_MAP[raw]) return LEGACY_MASCOT_MAP[raw];
  return 'owl';
}

/**
 * Render SVG Thầy Gấu Trúc (Panda Teacher) tại bục giảng theo phong cách CLB Tin Học VNUF2
 * @param {'idle'|'announce'|'asking'|'reveal'|'explain'|'celebrate'} [mood='idle']
 * @param {Object} [options={}]
 * @param {number} [options.size=88]
 * @param {string} [options.className='']
 * @returns {string} Inline SVG HTML
 */
export function renderPandaTeacherSvg(mood = 'idle', options = {}) {
  const safeMood = ['idle', 'announce', 'asking', 'reveal', 'explain', 'celebrate'].includes(mood) ? mood : 'idle';
  const size = Number(options.size) > 0 ? Number(options.size) : 88;
  const theme = String(options.theme || 'lecture');
  const extraClass = options.className ? ` ${escapeHTML(options.className)}` : '';
  const animClass = safeMood === 'celebrate'
    ? 'bht-panda-cheer'
    : (safeMood === 'asking' || safeMood === 'announce')
      ? 'bht-panda-asking'
      : 'bht-panda-idle';

  // Biểu cảm mắt & miệng theo mood
  const eyesMarkup = safeMood === 'celebrate'
    ? `
      <path d="M40 44 Q45 38 50 44" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M70 44 Q75 38 80 44" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
    `
    : `
      <circle cx="45" cy="44" r="4.2" fill="#0f172a"/>
      <circle cx="46.4" cy="42.6" r="1.5" fill="#ffffff"/>
      <circle cx="75" cy="44" r="4.2" fill="#0f172a"/>
      <circle cx="76.4" cy="42.6" r="1.5" fill="#ffffff"/>
    `;

  const browsMarkup = (safeMood === 'asking' || safeMood === 'explain')
    ? `
      <path d="M39 34 Q45 31 50 34" fill="none" stroke="#1e293b" stroke-width="2" stroke-linecap="round"/>
      <path d="M70 32 Q76 29 81 33" fill="none" stroke="#1e293b" stroke-width="2" stroke-linecap="round"/>
    `
    : `
      <path d="M40 34 Q45 32 50 34" fill="none" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M70 34 Q75 32 80 34" fill="none" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/>
    `;

  const mouthMarkup = (safeMood === 'asking' || safeMood === 'announce')
    ? `<ellipse cx="60" cy="56" rx="3.8" ry="4.2" fill="#0f172a"/>`
    : safeMood === 'celebrate'
      ? `<path d="M52 54 Q60 63 68 54 Z" fill="#ef4444" stroke="#0f172a" stroke-width="1.5"/>`
      : `<path d="M53 54 Q60 60 67 54" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>`;

  // Tay & đạo cụ học thuật (thước chỉ bảng / đồng hồ / loa / thẻ đáp án, tuyệt đối không có vũ khí)
  let armsAndPropsMarkup = `
    <!-- Tay trái & phải nghỉ trên bục -->
    <ellipse cx="32" cy="82" rx="8" ry="6" fill="#0f172a"/>
    <ellipse cx="88" cy="82" rx="8" ry="6" fill="#0f172a"/>
    <!-- Bút bảng xanh -->
    <rect x="85" y="70" width="4" height="14" rx="2" transform="rotate(20 87 77)" fill="#38bdf8" stroke="#0f294a" stroke-width="1"/>
  `;

  if (safeMood === 'announce') {
    armsAndPropsMarkup = `
      <!-- Tay trái cầm đồng hồ bấm giờ, tay phải cầm loa thông báo -->
      <path d="M34 78 L22 60" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <circle cx="19" cy="54" r="8" fill="#f8fafc" stroke="#f59e0b" stroke-width="2"/>
      <line x1="19" y1="54" x2="19" y2="49" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="19" y1="54" x2="23" y2="54" stroke="#ef4444" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M85 78 L97 60" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <polygon points="94,55 110,46 110,64 94,59" fill="#38bdf8" stroke="#0f294a" stroke-width="1.4"/>
      <path d="M113 50 Q117 55 113 60" fill="none" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/>
    `;
  } else if (safeMood === 'asking') {
    armsAndPropsMarkup = `
      <!-- Tay phải giơ cao cầm thước chỉ bảng -->
      <ellipse cx="32" cy="82" rx="8" ry="6" fill="#0f172a"/>
      <path d="M84 76 L98 54" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <line x1="98" y1="54" x2="112" y2="30" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="112" cy="30" r="3.2" fill="#fbbf24"/>
      <text x="102" y="22" font-size="12" font-weight="800" fill="#38bdf8" font-family="monospace">?</text>
    `;
  } else if (safeMood === 'explain') {
    armsAndPropsMarkup = `
      <!-- Tay trái cầm vở, tay phải cầm que chỉ bảng giải thích -->
      <ellipse cx="32" cy="82" rx="8" ry="6" fill="#0f172a"/>
      <rect x="20" y="68" width="14" height="11" rx="2" fill="#e0f2fe" stroke="#0f6256" stroke-width="1.2"/>
      <path d="M84 76 L100 58" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <line x1="100" y1="58" x2="114" y2="36" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="114" cy="36" r="2.8" fill="#10b981"/>
    `;
  } else if (safeMood === 'reveal') {
    armsAndPropsMarkup = `
      <ellipse cx="32" cy="82" rx="8" ry="6" fill="#0f172a"/>
      <path d="M84 78 L96 62" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <!-- Thẻ đáp án đúng -->
      <rect x="92" y="45" width="18" height="20" rx="4" fill="#10b981" stroke="#ffffff" stroke-width="1.5"/>
      <path d="M97 55 L100 58 L106 51" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  } else if (safeMood === 'celebrate') {
    armsAndPropsMarkup = `
      <path d="M35 76 L20 56" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <path d="M85 76 L100 56" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <polygon points="18,40 20,45 25,45 21,48 22,53 18,50 14,53 15,48 11,45 16,45" fill="#fbbf24"/>
      <polygon points="102,38 104,43 109,43 105,46 106,51 102,48 98,51 99,46 95,43 100,43" fill="#38bdf8"/>
    `;
  }

  return `
    <svg viewBox="0 0 120 112" width="${size}" height="${Math.round(size * 0.93)}" class="bht-panda-teacher-svg ${animClass}${extraClass}" aria-hidden="true">
      <!-- Tai gấu trúc -->
      <circle cx="34" cy="24" r="10" fill="#0f172a"/>
      <circle cx="86" cy="24" r="10" fill="#0f172a"/>
      <circle cx="34" cy="24" r="5" fill="#1e293b"/>
      <circle cx="86" cy="24" r="5" fill="#1e293b"/>

      <!-- Thân áo polo CLB xanh navy -->
      <path d="M30 78 C30 64, 90 64, 90 78 L92 92 L28 92 Z" fill="#0f294a"/>
      <!-- Cổ áo trắng -->
      <polygon points="48,66 60,76 72,66" fill="#ffffff"/>
      <circle cx="60" cy="79" r="1.4" fill="#94a3b8"/>
      <!-- Huy hiệu CLB trên ngực trái -->
      <circle cx="74" cy="78" r="5" fill="#1e3a8a" stroke="#38bdf8" stroke-width="1.2"/>
      <text x="74" y="80" text-anchor="middle" font-size="5" font-weight="700" fill="#38bdf8" font-family="monospace">&lt;/&gt;</text>

      <!-- Đầu gấu trúc -->
      <ellipse cx="60" cy="44" rx="28" ry="24" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      ${browsMarkup}

      <!-- Quầng mắt gấu trúc -->
      <ellipse cx="45" cy="44" rx="9.5" ry="8" transform="rotate(-12 45 44)" fill="#0f172a"/>
      <ellipse cx="75" cy="44" rx="9.5" ry="8" transform="rotate(12 75 44)" fill="#0f172a"/>
      ${eyesMarkup}

      <!-- Kính học thuật gọng tròn -->
      <circle cx="45" cy="44" r="11.5" fill="rgba(56, 189, 248, 0.1)" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="75" cy="44" r="11.5" fill="rgba(56, 189, 248, 0.1)" stroke="#38bdf8" stroke-width="2"/>
      <line x1="56.5" y1="44" x2="63.5" y2="44" stroke="#38bdf8" stroke-width="2"/>
      <line x1="33.5" y1="42" x2="31" y2="41" stroke="#38bdf8" stroke-width="1.8"/>
      <line x1="86.5" y1="42" x2="89" y2="41" stroke="#38bdf8" stroke-width="1.8"/>

      <!-- Mũi & Miệng -->
      <ellipse cx="60" cy="50.5" rx="4.2" ry="2.8" fill="#0f172a"/>
      ${mouthMarkup}

      <!-- Tay & Đạo cụ -->
      ${armsAndPropsMarkup}

      ${theme === 'esport' ? `
        <!-- Tai nghe Esport Cyan -->
        <path d="M29 44 C29 14, 91 14, 91 44" fill="none" stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round"/>
        <rect x="24" y="36" width="7" height="16" rx="3.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/>
        <rect x="89" y="36" width="7" height="16" rx="3.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/>
      ` : ''}

      ${theme === 'birthday_2512' ? `
        <!-- Mũ Sinh Nhật 25/12 -->
        <polygon points="60,2 44,24 76,24" fill="#dc2626" stroke="#fbbf24" stroke-width="1.5"/>
        <circle cx="60" cy="3" r="3.5" fill="#fbbf24"/>
        <line x1="48" y1="18" x2="72" y2="18" stroke="#fbbf24" stroke-width="2" stroke-dasharray="3 2"/>
      ` : ''}

      <!-- Bục giảng CLB -->
      <rect x="18" y="86" width="84" height="22" rx="4" fill="#1e293b" stroke="${theme === 'birthday_2512' ? '#fbbf24' : '#38bdf8'}" stroke-width="1.4"/>
      <rect x="22" y="86" width="76" height="4" rx="2" fill="#334155"/>
      <text x="60" y="100.5" text-anchor="middle" font-size="6.5" font-weight="800" fill="${theme === 'birthday_2512' ? '#fbbf24' : '#38bdf8'}" font-family="sans-serif" letter-spacing="0.8">${theme === 'birthday_2512' ? 'HPBD 25/12' : 'ACADEMIC'}</text>

      ${theme === 'birthday_2512' ? `
        <!-- Bánh kem nhỏ trên bục -->
        <rect x="82" y="77" width="16" height="9" rx="2" fill="#fef3c7" stroke="#f59e0b" stroke-width="1"/>
        <rect x="82" y="77" width="16" height="3.5" rx="1.5" fill="#ef4444"/>
        <line x1="90" y1="71" x2="90" y2="77" stroke="#ffffff" stroke-width="1.4"/>
        <circle cx="90" cy="70" r="1.8" fill="#fbbf24"/>
      ` : ''}
    </svg>
  `;
}

/**
 * Render SVG linh vật học sinh VNUF2 (tùy chọn ngồi bàn học hoặc biểu tượng đơn)
 * Hỗ trợ 8 linh vật: 'owl', 'lion', 'fox', 'panda', 'rocket', 'cat', 'bot', 'dragon'
 * Hỗ trợ mood: 'idle' | 'thinking' | 'correct' | 'wrong'
 * Hỗ trợ theme: 'lecture' | 'esport' | 'birthday_2512' và streak >= 3 (Hot Streak aura)
 * @param {string} avatarId
 * @param {Object} [options={}]
 * @param {number} [options.size=48]
 * @param {boolean} [options.sitting=true]
 * @param {boolean} [options.isMe=false]
 * @param {'idle'|'thinking'|'correct'|'wrong'} [options.mood='idle']
 * @param {string} [options.theme='lecture']
 * @param {number} [options.streak=0]
 * @param {string} [options.className='']
 * @returns {string} Inline SVG HTML
 */
export function renderMascotSvg(avatarId, options = {}) {
  const id = normalizeMascotId(avatarId);
  const size = Number(options.size) > 0 ? Number(options.size) : 48;
  const sitting = options.sitting !== false;
  const isMe = Boolean(options.isMe);
  const mood = ['idle', 'thinking', 'correct', 'wrong'].includes(options.mood) ? options.mood : 'idle';
  const theme = String(options.theme || 'lecture').trim().toLowerCase();
  const streakCount = Number(options.streak) || 0;
  const hasHotStreak = streakCount >= 3;
  const extraClass = options.className ? ` ${escapeHTML(options.className)}` : '';

  // Đồng phục VNUF2: áo polo xanh lá #0f6256, cổ bẻ trắng, huy hiệu lá
  const vnuf2UniformMarkup = `
    <path d="M22 57 C22 47, 58 47, 58 57 L60 64 L20 64 Z" fill="#0f6256" stroke="#0b4b41" stroke-width="1"/>
    <polygon points="32,49 40,56 48,49" fill="#ffffff"/>
    <path d="M48 53 C51 51, 53 54, 50 56 C48 56, 47 54, 48 53 Z" fill="#34d399"/>
  `;

  let characterMarkup = '';

  if (id === 'owl') {
    const owlEyes = mood === 'correct'
      ? `
        <path d="M29 34 Q32.5 30 36 34" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M44 34 Q47.5 30 51 34" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
      `
      : mood === 'wrong'
        ? `
          <path d="M30 32 L35 36 M35 32 L30 36" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
          <path d="M45 32 L50 36 M50 32 L45 36" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
        `
        : `
          <circle cx="${mood === 'thinking' ? '33.5' : '32.5'}" cy="34" r="3.4" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '34.5' : '33.5'}" cy="32.8" r="1.2" fill="#ffffff"/>
          <circle cx="${mood === 'thinking' ? '48.5' : '47.5'}" cy="34" r="3.4" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '49.5' : '48.5'}" cy="32.8" r="1.2" fill="#ffffff"/>
        `;

    characterMarkup = `
      <!-- Cú Thông Thái VNUF2 -->
      ${vnuf2UniformMarkup}
      <ellipse cx="40" cy="36" rx="19" ry="18" fill="#0284c7"/>
      <ellipse cx="40" cy="40" rx="13" ry="12" fill="#e0f2fe"/>
      <!-- Tai cú -->
      <polygon points="23,23 27,13 33,22" fill="#0369a1"/>
      <polygon points="57,23 53,13 47,22" fill="#0369a1"/>
      <!-- Mắt kính cú -->
      <circle cx="32" cy="34" r="8" fill="#ffffff" stroke="#0f294a" stroke-width="2.2"/>
      <circle cx="48" cy="34" r="8" fill="#ffffff" stroke="#0f294a" stroke-width="2.2"/>
      <line x1="40" y1="34" x2="40" y2="34" stroke="#0f294a" stroke-width="2.2"/>
      ${owlEyes}
      <!-- Mỏ cú -->
      <polygon points="36,39 44,39 40,45" fill="#f59e0b"/>
    `;
  } else if (id === 'lion') {
    const lionEyes = mood === 'correct'
      ? `
        <path d="M30 34 Q33 30 36 34" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M44 34 Q47 30 50 34" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
      `
      : mood === 'wrong'
        ? `
          <path d="M30 32 L35 36 M35 32 L30 36" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
          <path d="M45 32 L50 36 M50 32 L45 36" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
        `
        : `
          <circle cx="${mood === 'thinking' ? '34' : '33'}" cy="34" r="2.8" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '35' : '34'}" cy="33" r="1" fill="#ffffff"/>
          <circle cx="${mood === 'thinking' ? '48' : '47'}" cy="34" r="2.8" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '49' : '48'}" cy="33" r="1" fill="#ffffff"/>
        `;

    characterMarkup = `
      <!-- Sư Tử Trí Tuệ VNUF2 -->
      ${vnuf2UniformMarkup}
      <circle cx="40" cy="33" r="21" fill="#d97706"/>
      <circle cx="40" cy="34" r="16" fill="#fcd34d"/>
      <!-- Tai -->
      <circle cx="25" cy="20" r="4.8" fill="#d97706"/>
      <circle cx="55" cy="20" r="4.8" fill="#d97706"/>
      ${lionEyes}
      <!-- Mũi & Miệng -->
      <polygon points="37,39 43,39 40,43" fill="#78350f"/>
      <path d="M35 45 Q40 ${mood === 'wrong' ? '43' : '49'} 45 45" fill="none" stroke="#78350f" stroke-width="2" stroke-linecap="round"/>
    `;
  } else if (id === 'fox') {
    const foxEyes = mood === 'correct'
      ? `
        <path d="M29 35 Q32 31 35 35" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M45 35 Q48 31 51 35" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>
      `
      : mood === 'wrong'
        ? `
          <path d="M30 33 L35 37 M35 33 L30 37" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
          <path d="M45 33 L50 37 M50 33 L45 37" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
        `
        : `
          <circle cx="${mood === 'thinking' ? '33' : '32'}" cy="35" r="2.8" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '34' : '33'}" cy="34" r="1" fill="#ffffff"/>
          <circle cx="${mood === 'thinking' ? '49' : '48'}" cy="35" r="2.8" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '50' : '49'}" cy="34" r="1" fill="#ffffff"/>
        `;

    characterMarkup = `
      <!-- Cáo Nhanh Trí VNUF2 -->
      ${vnuf2UniformMarkup}
      <!-- Tai nhọn -->
      <polygon points="20,30 24,12 36,24" fill="#ea580c"/>
      <polygon points="60,30 56,12 44,24" fill="#ea580c"/>
      <polygon points="23,27 25,16 32,24" fill="#fed7aa"/>
      <polygon points="57,27 55,16 48,24" fill="#fed7aa"/>
      <!-- Mặt cáo -->
      <ellipse cx="40" cy="37" rx="19" ry="15" fill="#f97316"/>
      <path d="M22 38 Q30 50 40 51 Q50 50 58 38 Q49 43 40 37 Q31 43 22 38 Z" fill="#fff7ed"/>
      ${foxEyes}
      <!-- Mũi -->
      <circle cx="40" cy="42" r="2.5" fill="#0f172a"/>
      <path d="M36 46 Q40 ${mood === 'wrong' ? '44' : '49'} 44 46" fill="none" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/>
    `;
  } else if (id === 'panda') {
    const pandaEyes = mood === 'correct'
      ? `
        <path d="M29.5 34.5 Q32 31.5 34.5 34.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
        <path d="M45.5 34.5 Q48 31.5 50.5 34.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      `
      : mood === 'wrong'
        ? `
          <path d="M30 33 L34 36 M34 33 L30 36" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M46 33 L50 36 M50 33 L46 36" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
        `
        : `
          <circle cx="${mood === 'thinking' ? '33.2' : '32.5'}" cy="34.5" r="2.1" fill="#ffffff"/>
          <circle cx="${mood === 'thinking' ? '48.2' : '47.5'}" cy="34.5" r="2.1" fill="#ffffff"/>
        `;

    characterMarkup = `
      <!-- Gấu Bền Bỉ VNUF2 -->
      <circle cx="24" cy="21" r="7" fill="#0f172a"/>
      <circle cx="56" cy="21" r="7" fill="#0f172a"/>
      ${vnuf2UniformMarkup}
      <!-- Mặt -->
      <ellipse cx="40" cy="35" rx="19" ry="15.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <ellipse cx="32" cy="34" rx="6" ry="5" transform="rotate(-12 32 34)" fill="#0f172a"/>
      <ellipse cx="48" cy="34" rx="6" ry="5" transform="rotate(12 48 34)" fill="#0f172a"/>
      ${pandaEyes}
      <ellipse cx="40" cy="39.5" rx="2.8" ry="2" fill="#0f172a"/>
      <path d="M36 43.5 Q40 ${mood === 'wrong' ? '42' : '46.5'} 44 43.5" fill="none" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/>
    `;
  } else if (id === 'cat') {
    const catEyes = mood === 'correct'
      ? `
        <path d="M29 35 Q32 31 35 35" fill="none" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M45 35 Q48 31 51 35" fill="none" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
      `
      : mood === 'wrong'
        ? `
          <path d="M30 33 L34.5 37 M34.5 33 L30 37" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/>
          <path d="M45.5 33 L50 37 M50 33 L45.5 37" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/>
        `
        : `
          <circle cx="${mood === 'thinking' ? '33' : '32'}" cy="35" r="3" fill="#fef08a"/>
          <circle cx="${mood === 'thinking' ? '33.6' : '32.6'}" cy="34.2" r="1.2" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '49' : '48'}" cy="35" r="3" fill="#fef08a"/>
          <circle cx="${mood === 'thinking' ? '49.6' : '48.6'}" cy="34.2" r="1.2" fill="#0f172a"/>
        `;

    characterMarkup = `
      <!-- Mèo Code Đêm VNUF2 -->
      ${vnuf2UniformMarkup}
      <!-- Tai mèo nhọn -->
      <polygon points="22,30 24,13 35,23" fill="#4c1d95"/>
      <polygon points="58,30 56,13 45,23" fill="#4c1d95"/>
      <polygon points="24.5,27 26,17 32.5,23.5" fill="#c4b5fd"/>
      <polygon points="55.5,27 54,17 47.5,23.5" fill="#c4b5fd"/>
      <!-- Mặt mèo tím đêm -->
      <ellipse cx="40" cy="37" rx="19" ry="15.5" fill="#5b21b6" stroke="#4c1d95" stroke-width="1.2"/>
      <!-- Kính lập trình chống ánh sáng xanh -->
      <rect x="26" y="30.5" width="12" height="9" rx="3" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-width="1.5"/>
      <rect x="42" y="30.5" width="12" height="9" rx="3" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-width="1.5"/>
      <line x1="38" y1="35" x2="42" y2="35" stroke="#38bdf8" stroke-width="1.5"/>
      ${catEyes}
      <!-- Mũi, râu & miệng mèo -->
      <polygon points="38,41 42,41 40,43.5" fill="#f472b6"/>
      <path d="M36 45.5 Q38.5 47.5 40 45 Q41.5 47.5 44 45.5" fill="none" stroke="#e9d5ff" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="18" y1="39" x2="26" y2="40" stroke="#c4b5fd" stroke-width="1.2" stroke-linecap="round"/>
      <line x1="18" y1="43" x2="26" y2="42.5" stroke="#c4b5fd" stroke-width="1.2" stroke-linecap="round"/>
      <line x1="62" y1="39" x2="54" y2="40" stroke="#c4b5fd" stroke-width="1.2" stroke-linecap="round"/>
      <line x1="62" y1="43" x2="54" y2="42.5" stroke="#c4b5fd" stroke-width="1.2" stroke-linecap="round"/>
    `;
  } else if (id === 'bot') {
    const botEyes = mood === 'correct'
      ? `
        <path d="M29 35 Q32 31 35 35" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M45 35 Q48 31 51 35" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"/>
      `
      : mood === 'wrong'
        ? `
          <path d="M30 33 L35 37 M35 33 L30 37" stroke="#fb7185" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M45 33 L50 37 M50 33 L45 37" stroke="#fb7185" stroke-width="2.2" stroke-linecap="round"/>
        `
        : `
          <rect x="${mood === 'thinking' ? '30.5' : '29.5'}" y="32" width="6" height="5.5" rx="2" fill="#38bdf8"/>
          <rect x="${mood === 'thinking' ? '45.5' : '44.5'}" y="32" width="6" height="5.5" rx="2" fill="#38bdf8"/>
        `;

    characterMarkup = `
      <!-- Robot AI VNUF2 -->
      ${vnuf2UniformMarkup}
      <!-- Ăng-ten AI -->
      <line x1="40" y1="12" x2="40" y2="21" stroke="#06b6d4" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="40" cy="10.5" r="3.4" fill="${mood === 'correct' ? '#34d399' : '#38bdf8'}" stroke="#0f294a" stroke-width="1.2"/>
      <!-- Tai cảm biến -->
      <rect x="17" y="30" width="5" height="12" rx="2.5" fill="#0891b2"/>
      <rect x="58" y="30" width="5" height="12" rx="2.5" fill="#0891b2"/>
      <!-- Đầu Robot -->
      <rect x="21" y="21" width="38" height="29" rx="9" fill="#e2e8f0" stroke="#0f294a" stroke-width="1.6"/>
      <!-- Màn hình LED mặt -->
      <rect x="25" y="26" width="30" height="18" rx="5.5" fill="#0f172a" stroke="#06b6d4" stroke-width="1.2"/>
      ${botEyes}
      <!-- Miệng sóng LED -->
      <path d="M34 41 Q40 ${mood === 'wrong' ? '39' : '43.5'} 46 41" fill="none" stroke="${mood === 'wrong' ? '#fb7185' : '#38bdf8'}" stroke-width="1.6" stroke-linecap="round"/>
    `;
  } else if (id === 'dragon') {
    const dragonEyes = mood === 'correct'
      ? `
        <path d="M29 34 Q32 30 35 34" fill="none" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M45 34 Q48 30 51 34" fill="none" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
      `
      : mood === 'wrong'
        ? `
          <path d="M30 32 L35 36 M35 32 L30 36" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>
          <path d="M45 32 L50 36 M50 32 L45 36" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>
        `
        : `
          <circle cx="${mood === 'thinking' ? '33' : '32'}" cy="34" r="3" fill="#fef08a"/>
          <circle cx="${mood === 'thinking' ? '33.6' : '32.6'}" cy="34" r="1.4" fill="#0f172a"/>
          <circle cx="${mood === 'thinking' ? '49' : '48'}" cy="34" r="3" fill="#fef08a"/>
          <circle cx="${mood === 'thinking' ? '49.6' : '48.6'}" cy="34" r="1.4" fill="#0f172a"/>
        `;

    characterMarkup = `
      <!-- Rồng Học Thuật VNUF2 -->
      ${vnuf2UniformMarkup}
      <!-- Sừng vàng rồng -->
      <polygon points="25,24 21,11 32,21" fill="#f59e0b" stroke="#b45309" stroke-width="1"/>
      <polygon points="55,24 59,11 48,21" fill="#f59e0b" stroke="#b45309" stroke-width="1"/>
      <!-- Bờm ngọc nhỏ -->
      <polygon points="36,19 40,12 44,19" fill="#34d399"/>
      <!-- Đầu Rồng xanh ngọc -->
      <ellipse cx="40" cy="36" rx="19" ry="16" fill="#059669" stroke="#065f46" stroke-width="1.3"/>
      <!-- Mõm sáng -->
      <ellipse cx="40" cy="43" rx="12" ry="7.5" fill="#a7f3d0"/>
      ${dragonEyes}
      <!-- Lỗ mũi & nụ cười rồng -->
      <circle cx="36.5" cy="41" r="1.3" fill="#065f46"/>
      <circle cx="43.5" cy="41" r="1.3" fill="#065f46"/>
      <path d="M35 45.5 Q40 ${mood === 'wrong' ? '43.5' : '48.5'} 45 45.5" fill="none" stroke="#065f46" stroke-width="1.8" stroke-linecap="round"/>
    `;
  } else {
    // 'rocket'
    characterMarkup = `
      <!-- Tên Lửa Tốc Độ VNUF2 -->
      ${vnuf2UniformMarkup}
      <!-- Cánh tên lửa -->
      <polygon points="22,40 15,51 27,48" fill="#4f46e5"/>
      <polygon points="58,40 65,51 53,48" fill="#4f46e5"/>
      <!-- Thân tên lửa -->
      <path d="M40 10 C51 20, 53 36, 50 51 L30 51 C27 36, 29 20, 40 10 Z" fill="#ecfdf5" stroke="#0f6256" stroke-width="1.8"/>
      <!-- Chóp VNUF2 -->
      <path d="M40 10 C46 15, 49 21, 50 25 L30 25 C31 21, 34 15, 40 10 Z" fill="${mood === 'wrong' ? '#e11d48' : '#10b981'}"/>
      <!-- Cửa sổ kính -->
      <circle cx="40" cy="35" r="7.2" fill="#0f294a" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="38" cy="33" r="2.1" fill="#bae6fd"/>
      <!-- Lửa đẩy nhẹ -->
      <polygon points="35,51 45,51 40,57" fill="#f59e0b"/>
    `;
  }

  // Phụ kiện linh vật theo theme (Birthday 25/12: mũ tiệc/Noel mini; Esport: tai nghe cyan mini)
  const themeAccessoryMarkup = theme === 'birthday_2512'
    ? `
      <polygon points="40,3 31,19 49,19" fill="#dc2626" stroke="#fbbf24" stroke-width="1.2"/>
      <circle cx="40" cy="3.5" r="2.6" fill="#fef3c7"/>
      <rect x="30" y="17.5" width="20" height="3.2" rx="1.6" fill="#ffffff"/>
    `
    : theme === 'esport'
      ? `
        <path d="M20 35 C20 14, 60 14, 60 35" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="16" y="29" width="5.5" height="12" rx="2.75" fill="#0f172a" stroke="#38bdf8" stroke-width="1.3"/>
        <rect x="58.5" y="29" width="5.5" height="12" rx="2.75" fill="#0f172a" stroke="#38bdf8" stroke-width="1.3"/>
      `
      : '';

  // Hot Streak aura (streak >= 3): vòng hào quang vàng-cam GPU-only + huy hiệu ngọn lửa mini
  const hotStreakMarkup = hasHotStreak
    ? `
      <circle cx="40" cy="37" r="34" fill="none" stroke="#f59e0b" stroke-width="2.6" stroke-dasharray="7 4" class="bht-mascot-streak-aura"/>
      <g class="bht-mascot-streak-flame" aria-hidden="true">
        <circle cx="15" cy="14" r="8.5" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.2"/>
        <path d="M15 8.5 C17.5 11, 18.5 13.8, 17 16.5 C16.3 17.8, 13.7 17.8, 13 16.5 C11.5 14, 12.6 11.2, 15 8.5 Z" fill="#fef08a"/>
      </g>
    `
    : '';

  const moodOverlayMarkup = mood === 'thinking'
    ? `
      <rect x="52" y="8" width="20" height="11" rx="5.5" fill="#0284c7" stroke="#ffffff" stroke-width="1"/>
      <circle cx="58" cy="13.5" r="1.2" fill="#ffffff"/>
      <circle cx="62" cy="13.5" r="1.2" fill="#ffffff"/>
      <circle cx="66" cy="13.5" r="1.2" fill="#ffffff"/>
    `
    : mood === 'correct'
      ? `<polygon points="64,8 65.8,12.2 70.2,12.5 66.8,15.4 67.8,19.8 64,17.4 60.2,19.8 61.2,15.4 57.8,12.5 62.2,12.2" fill="#fbbf24" stroke="#ffffff" stroke-width="0.8"/>`
      : '';

  const deskMarkup = sitting
    ? `
      <!-- Bàn học sinh 2D -->
      <rect x="8" y="54" width="64" height="8" rx="3" fill="${isMe ? '#0ea5e9' : '#b45309'}" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="12" y="62" width="56" height="12" rx="2" fill="${isMe ? '#e0f2fe' : '#fef3c7'}" stroke="#0f172a" stroke-width="1.2"/>
      <!-- Laptop mini trên bàn -->
      <polygon points="28,54 52,54 49,45 31,45" fill="#1e293b" stroke="#38bdf8" stroke-width="1"/>
      <line x1="36" y1="49.5" x2="44" y2="49.5" stroke="#38bdf8" stroke-width="1.2" stroke-linecap="round"/>
    `
    : '';

  const ringMarkup = isMe
    ? `<circle cx="40" cy="40" r="37" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-dasharray="5 3"/>`
    : '';

  return `
    <svg viewBox="0 0 80 ${sitting ? '78' : '68'}" width="${size}" height="${size}" class="bht-mascot-svg${hasHotStreak ? ' is-hot-streak' : ''}${extraClass}" aria-hidden="true">
      ${hotStreakMarkup}
      ${ringMarkup}
      ${characterMarkup}
      ${themeAccessoryMarkup}
      ${deskMarkup}
      ${moodOverlayMarkup}
    </svg>
  `;
}

/**
 * Lấy tên ngắn gọn hiển thị dưới bàn học (tối đa 2 từ cuối)
 * @param {string} fullName
 * @param {string} mssv
 * @returns {string}
 */
function formatShortSeatName(fullName, mssv) {
  const raw = String(fullName || mssv || '').trim();
  if (!raw) return 'SV';
  const parts = raw.split(/\s+/);
  if (parts.length <= 2) return raw;
  return parts.slice(-2).join(' ');
}

/**
 * Tính số lượng ghế tự động (30 -> 36 -> 42 -> 48 -> ...)
 * @param {Array} participants
 * @param {number|undefined} explicitTotalSeats
 * @returns {number}
 */
function resolveTotalSeats(participants, explicitTotalSeats) {
  let maxIdx = 29; // mặc định 30 ghế (0..29)
  if (Number(explicitTotalSeats) >= 30) {
    maxIdx = Math.max(maxIdx, Number(explicitTotalSeats) - 1);
  }
  (participants || []).forEach((p, idx) => {
    const sIdx = Number.isInteger(Number(p && p.seatIndex)) ? Number(p.seatIndex) : idx;
    if (sIdx > maxIdx) maxIdx = sIdx;
  });
  if (participants && participants.length - 1 > maxIdx) {
    maxIdx = participants.length - 1;
  }
  const needed = maxIdx + 1;
  return Math.max(30, Math.ceil(needed / 6) * 6);
}

/**
 * Render phần nội dung Bảng đen / Máy chiếu theo trạng thái phòng thi
 * @param {Object} config
 * @returns {string} HTML
 */
function renderPodiumMedalSvg(rank = 1, size = 26) {
  const palette = rank === 1
    ? { fill: '#f59e0b', stroke: '#fef3c7', ribbon: '#dc2626', text: '1' }
    : rank === 2
      ? { fill: '#cbd5e1', stroke: '#f8fafc', ribbon: '#0284c7', text: '2' }
      : { fill: '#d97706', stroke: '#fde68a', ribbon: '#0f6256', text: '3' };
  return `
    <svg class="bht-podium-medal-svg" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">
      <polygon points="10,2 15,2 18,12 13,12" fill="${palette.ribbon}"/>
      <polygon points="22,2 17,2 14,12 19,12" fill="${palette.ribbon}" opacity="0.85"/>
      <circle cx="16" cy="20" r="9.5" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="1.8"/>
      <text x="16" y="23.5" text-anchor="middle" font-size="10" font-weight="900" fill="#0f172a" font-family="monospace">${palette.text}</text>
    </svg>
  `;
}

function renderCrownSvg(size = 24) {
  return `
    <svg class="bht-podium-crown-svg" viewBox="0 0 32 24" width="${size}" height="${Math.round(size * 0.75)}" aria-hidden="true">
      <polygon points="3,20 5,7 12,13 16,3 20,13 27,7 29,20" fill="#fbbf24" stroke="#b45309" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="3" y="19" width="26" height="3.2" rx="1.5" fill="#d97706"/>
      <circle cx="16" cy="3.5" r="2" fill="#fef3c7"/>
    </svg>
  `;
}

function renderGoldenLeavesLayer(count = 5) {
  const presets = [
    { x: '6%', dur: '8.2s', delay: '0s', drift: '28px', rot: '165deg', color: '#f59e0b' },
    { x: '22%', dur: '7.4s', delay: '1.3s', drift: '-24px', rot: '-140deg', color: '#eab308' },
    { x: '44%', dur: '9.0s', delay: '0.6s', drift: '36px', rot: '190deg', color: '#fbbf24' },
    { x: '68%', dur: '7.8s', delay: '2.1s', drift: '-30px', rot: '-170deg', color: '#f59e0b' },
    { x: '88%', dur: '8.6s', delay: '0.9s', drift: '22px', rot: '150deg', color: '#d97706' },
    { x: '14%', dur: '6.8s', delay: '2.8s', drift: '30px', rot: '185deg', color: '#fbbf24' },
    { x: '56%', dur: '7.1s', delay: '1.7s', drift: '-26px', rot: '-155deg', color: '#eab308' },
    { x: '79%', dur: '6.9s', delay: '0.3s', drift: '26px', rot: '160deg', color: '#f59e0b' }
  ];
  const items = presets.slice(0, Math.max(1, Math.min(8, Number(count) || 5)));
  return `
    <div class="bht-vnuf2-leaves-layer" aria-hidden="true">
      ${items.map((l) => `
        <svg class="bht-vnuf2-leaf" viewBox="0 0 18 18" width="16" height="16" style="--leaf-x:${l.x};--leaf-dur:${l.dur};--leaf-delay:${l.delay};--leaf-drift:${l.drift};--leaf-rot:${l.rot};">
          <path d="M9 1 C14 4, 15 11, 9 16 C3 11, 4 4, 9 1 Z" fill="${l.color}" opacity="0.9"/>
          <line x1="9" y1="3" x2="9" y2="15" stroke="#92400e" stroke-width="1" opacity="0.6"/>
        </svg>
      `).join('')}
    </div>
  `;
}

/**
 * Tính điểm trung bình và thứ hạng theo đội/dãy bàn cho chế độ Team Battle
 * @param {Array<Object>} [participants=[]]
 * @param {'off'|'2teams'|'3rows'} [teamMode='off']
 * @returns {Array<{ id: string, label: string, shortLabel: string, color: string, badgeClass: string, memberCount: number, totalScore: number, avgScore: number, pct: number, isLeading: boolean, members: string[] }>}
 */
export function computeArenaTeamStandings(participants = [], teamMode = 'off') {
  const mode = String(teamMode || 'off').trim().toLowerCase();
  if (mode !== '2teams' && mode !== '3rows') return [];

  const buckets = mode === '2teams'
    ? [
        { id: 'team_a', label: 'Đội Xanh VNUF2', shortLabel: 'Đội A', color: '#10b981', badgeClass: 'is-team-a', memberCount: 0, totalScore: 0, avgScore: 0, pct: 0, isLeading: false, members: [] },
        { id: 'team_b', label: 'Đội Cam Học Thuật', shortLabel: 'Đội B', color: '#f59e0b', badgeClass: 'is-team-b', memberCount: 0, totalScore: 0, avgScore: 0, pct: 0, isLeading: false, members: [] }
      ]
    : [
        { id: 'aisle_1', label: 'Dãy 1 (Trái)', shortLabel: 'Dãy 1', color: '#0ea5e9', badgeClass: 'is-aisle-1', memberCount: 0, totalScore: 0, avgScore: 0, pct: 0, isLeading: false, members: [] },
        { id: 'aisle_2', label: 'Dãy 2 (Giữa)', shortLabel: 'Dãy 2', color: '#10b981', badgeClass: 'is-aisle-2', memberCount: 0, totalScore: 0, avgScore: 0, pct: 0, isLeading: false, members: [] },
        { id: 'aisle_3', label: 'Dãy 3 (Phải)', shortLabel: 'Dãy 3', color: '#f59e0b', badgeClass: 'is-aisle-3', memberCount: 0, totalScore: 0, avgScore: 0, pct: 0, isLeading: false, members: [] }
      ];

  (Array.isArray(participants) ? participants : []).forEach((p, idx) => {
    if (!p) return;
    const rawSeat = Number(p.seatIndex);
    const seatIdx = Number.isInteger(rawSeat) && rawSeat >= 0 ? rawSeat : idx;
    const colInRow = seatIdx % 6;
    const bucketIdx = mode === '2teams'
      ? (colInRow < 3 ? 0 : 1)
      : Math.floor(colInRow / 2);
    const target = buckets[bucketIdx] || buckets[0];
    target.memberCount += 1;
    target.totalScore += Number(p.score) || 0;
    const mssv = String(p.mssv || '').trim().toUpperCase();
    if (mssv) target.members.push(mssv);
  });

  let maxAvg = 0;
  buckets.forEach((b) => {
    b.avgScore = b.memberCount > 0 ? Math.round(b.totalScore / b.memberCount) : 0;
    if (b.avgScore > maxAvg) maxAvg = b.avgScore;
  });

  buckets.forEach((b) => {
    b.pct = maxAvg > 0 ? Math.max(8, Math.round((b.avgScore / maxAvg) * 100)) : 0;
    b.isLeading = maxAvg > 0 && b.avgScore === maxAvg;
  });

  return buckets;
}

/**
 * Render thanh điểm Team Battle (hiện nổi dưới Top HUD trên Admin Projector & gọn 1 dòng trên Mobile)
 * @param {Array<Object>} participants
 * @param {'off'|'2teams'|'3rows'} teamMode
 * @param {string} currentMssv
 * @returns {string}
 */
function renderArenaTeamBattleBar(participants = [], teamMode = 'off', currentMssv = '') {
  const teams = computeArenaTeamStandings(participants, teamMode);
  if (teams.length === 0) return '';
  const normalizedMe = String(currentMssv || '').trim().toUpperCase();

  return `
    <div class="bht-arena-team-bar-wrap" data-arena-no-pan="true" aria-label="Bảng điểm thi đấu theo đội">
      <div class="bht-arena-team-bar bht-arena-hud-glass ${teamMode === '3rows' ? 'is-three-teams' : 'is-two-teams'}">
        ${teams.map((t) => {
          const isMyTeam = Boolean(normalizedMe && t.members.includes(normalizedMe));
          const scaleRatio = Math.max(0, Math.min(1, (Number(t.pct) || 0) / 100));
          return `
            <div class="bht-team-bar-item ${t.badgeClass} ${t.isLeading ? 'is-leading' : ''} ${isMyTeam ? 'is-my-team' : ''}" data-team-id="${escapeHTML(t.id)}">
              <div class="bht-team-bar-head">
                <span class="bht-team-bar-dot" style="background:${escapeHTML(t.color)}"></span>
                <span class="bht-team-bar-name">
                  <span class="hidden sm:inline">${escapeHTML(t.label)}</span>
                  <span class="sm:hidden">${escapeHTML(t.shortLabel)}</span>
                </span>
                ${isMyTeam ? '<span class="bht-team-bar-me-pill">Đội bạn</span>' : ''}
                ${t.isLeading ? '<span class="bht-team-bar-crown" aria-hidden="true">👑</span>' : ''}
                <span class="bht-team-bar-score font-mono">${t.avgScore}đ</span>
                <span class="bht-team-bar-count hidden md:inline font-mono">(${t.memberCount} SV)</span>
              </div>
              <div class="bht-team-bar-track" aria-hidden="true">
                <div class="bht-team-bar-fill" style="background:${escapeHTML(t.color)};transform:scaleX(${scaleRatio})"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * Render biểu đồ cột dọc phân bố lựa chọn A/B/C/D trong pha REVEAL (GPU-only scaleY)
 * @param {Array<{ label: string, count: number, pct: number, isCorrect: boolean }>|null} answerDistribution
 * @param {Object} [options={}]
 * @returns {string}
 */
function renderAnswerDistributionChart(answerDistribution, { compact = false } = {}) {
  if (!Array.isArray(answerDistribution) || answerDistribution.length === 0) return '';
  const items = answerDistribution.slice(0, 4);
  const maxPct = items.reduce((m, it) => Math.max(m, Number(it && it.pct) || 0), 0);
  const barColors = ['is-opt-a', 'is-opt-b', 'is-opt-c', 'is-opt-d'];

  return `
    <div class="bht-arena-dist-chart ${compact ? 'is-compact' : ''}" aria-label="Thống kê tỷ lệ chọn đáp án A B C D">
      <div class="bht-arena-dist-header">
        <span class="inline-flex items-center gap-1.5 font-mono font-bold text-[11px] uppercase tracking-wide">
          <i class="fa-solid fa-chart-column text-teal-600"></i>
          <span>Phân bố lựa chọn cả lớp</span>
        </span>
      </div>
      <div class="bht-arena-dist-cols">
        ${items.map((item, idx) => {
          const label = escapeHTML(String((item && item.label) || String.fromCharCode(65 + idx)));
          const count = Math.max(0, Number(item && item.count) || 0);
          const pct = Math.max(0, Math.min(100, Math.round(Number(item && item.pct) || 0)));
          const isCorrect = Boolean(item && item.isCorrect);
          const scaleY = count > 0
            ? Math.max(0.12, Math.min(1, maxPct > 0 ? (pct / maxPct) : (pct / 100)))
            : 0.04;
          const colorCls = barColors[idx % barColors.length];
          return `
            <div class="bht-arena-dist-col ${colorCls} ${isCorrect ? 'is-correct' : ''}">
              <div class="bht-arena-dist-val font-mono">
                <span class="bht-arena-dist-count">${count}</span>
                <span class="bht-arena-dist-pct">(${pct}%)</span>
              </div>
              <div class="bht-arena-dist-track">
                <div class="bht-arena-dist-bar" style="transform:scaleY(${scaleY.toFixed(3)})"></div>
              </div>
              <div class="bht-arena-dist-label font-mono">
                <span>${label}</span>
                ${isCorrect ? '<i class="fa-solid fa-check text-[10px]"></i>' : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * Render Bục Trao Giải 3 Bậc có animation tuần tự (Top 2 - Top 1 - Top 3) + 2 Giải phụ vui
 * @param {Array<Object>} leaderboard
 * @param {string} [currentMssv='']
 * @param {{ fastest?: { mssv?: string, name?: string, avatar?: string, avgSec?: number }, bestStreak?: { mssv?: string, name?: string, avatar?: string, streak?: number } }|null} [podiumAwards=null]
 * @param {Object} [options={}]
 * @returns {string}
 */
export function renderArenaPodiumStage(leaderboard = [], currentMssv = '', podiumAwards = null, options = {}) {
  const normalizedMe = String(currentMssv || '').trim().toUpperCase();
  const theme = String((options && options.theme) || 'lecture');
  const top3 = (leaderboard || []).slice(0, 3);
  if (top3.length === 0) {
    return '<p class="text-xs text-slate-200 text-center py-4">Chưa có dữ liệu điểm để trao giải.</p>';
  }

  // Sắp xếp hiển thị theo bậc Olympic: Hạng 2 (trái) - Hạng 1 (giữa) - Hạng 3 (phải)
  const slots = [
    { entry: top3[1] || null, rank: 2, label: 'Á Quân', stepClass: 'bht-podium-step-2', mascotSize: 58 },
    { entry: top3[0] || null, rank: 1, label: 'Quán Quân', stepClass: 'bht-podium-step-1', mascotSize: 68 },
    { entry: top3[2] || null, rank: 3, label: 'Quý Quân', stepClass: 'bht-podium-step-3', mascotSize: 52 }
  ];

  const fastest = podiumAwards && podiumAwards.fastest ? podiumAwards.fastest : null;
  const bestStreak = podiumAwards && podiumAwards.bestStreak ? podiumAwards.bestStreak : null;
  const awardsHtml = (fastest || bestStreak)
    ? `
      <div class="bht-podium-awards" aria-label="Giải thưởng đặc biệt">
        ${fastest ? `
          <div class="bht-podium-award-card is-fastest">
            <div class="bht-podium-award-avatar">
              ${renderMascotSvg(fastest.avatar, { size: 38, sitting: false, mood: 'correct', theme })}
            </div>
            <div class="min-w-0 text-left">
              <div class="bht-podium-award-badge">⚡ Thần Tốc Nhất</div>
              <div class="bht-podium-award-name truncate">${escapeHTML(fastest.name || fastest.mssv || 'Sinh viên')}</div>
              <div class="bht-podium-award-metric font-mono">TB ${Number(fastest.avgSec || 0).toFixed(1)}s / câu</div>
            </div>
          </div>
        ` : ''}
        ${bestStreak ? `
          <div class="bht-podium-award-card is-streak">
            <div class="bht-podium-award-avatar">
              ${renderMascotSvg(bestStreak.avatar, { size: 38, sitting: false, mood: 'correct', theme, streak: bestStreak.streak })}
            </div>
            <div class="min-w-0 text-left">
              <div class="bht-podium-award-badge">🔥 Chuỗi Bất Bại</div>
              <div class="bht-podium-award-name truncate">${escapeHTML(bestStreak.name || bestStreak.mssv || 'Sinh viên')}</div>
              <div class="bht-podium-award-metric font-mono">Chuỗi ${Number(bestStreak.streak) || 0} câu đúng</div>
            </div>
          </div>
        ` : ''}
      </div>
    `
    : '';

  return `
    <div class="bht-podium-stage" aria-label="Bục trao giải Top 3">
      ${renderGoldenLeavesLayer(8)}
      <div class="bht-podium-grid">
        ${slots.map((slot) => {
          if (!slot.entry) {
            return `<div class="bht-podium-col ${slot.stepClass} opacity-35"><div class="bht-podium-pillar"><span class="font-mono font-bold text-xs">#${slot.rank}</span></div></div>`;
          }
          const eMssv = String(slot.entry.mssv || '').trim().toUpperCase();
          const isMe = Boolean(normalizedMe && eMssv === normalizedMe);
          const fullName = String(slot.entry.name || eMssv).trim();
          const lastWord = fullName.split(/\s+/).filter(Boolean).pop() || fullName;
          return `
            <div class="bht-podium-col ${slot.stepClass} ${isMe ? 'is-me' : ''}" data-podium-rank="${slot.rank}">
              <div class="bht-podium-avatar-wrap">
                ${slot.rank === 1 ? renderCrownSvg(26) : ''}
                ${renderMascotSvg(slot.entry.avatar, { size: slot.mascotSize, sitting: false, isMe, mood: 'correct', theme, streak: slot.entry.streak })}
              </div>
              <div class="bht-podium-name" title="${escapeHTML(fullName)}">
                <span class="sm:hidden">${escapeHTML(lastWord)}</span><span class="hidden sm:inline">${escapeHTML(fullName)}</span>${isMe ? ' (Bạn)' : ''}
              </div>
              <div class="bht-podium-score font-mono">${Number(slot.entry.score) || 0}đ</div>
              <div class="bht-podium-pillar">
                ${renderPodiumMedalSvg(slot.rank, 28)}
                <span class="text-[10px] font-mono font-extrabold uppercase tracking-wider">${slot.label}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      ${awardsHtml}
    </div>
  `;
}

function renderBlackboardContent(config, { isZoomOverlay = false, theme = null } = {}) {
  const {
    role = 'member',
    status = 'LOBBY',
    roomTitle = 'Đấu Trường Lớp Học 2D',
    questionIndex = 0,
    totalQuestions = 0,
    question = null,
    timeRemainingSec = 0,
    durationSec = 20,
    isPaused = false,
    correctIndex = null,
    participants = [],
    leaderboard = [],
    currentMssv = ''
  } = config;
  const safeRole = role === 'admin' ? 'admin' : 'member';
  const activeTheme = theme || resolveArenaTheme(config.theme || 'auto', config.campaigns || []);

  const pct = durationSec > 0 ? Math.max(0, Math.min(100, Math.round((timeRemainingSec / durationSec) * 100))) : 0;
  const isUrgent = status === 'QUESTION' && timeRemainingSec <= 5 && !isPaused;

  const lobbyLabelByTheme = {
    birthday_2512: 'TIỆC SINH NHẬT CLB 25/12',
    esport: 'SẢNH CHỜ ĐẤU TRƯỜNG ESPORT',
    lecture: 'PHÒNG CHỜ VÀO LỚP'
  };
  const podiumLabelByTheme = {
    birthday_2512: 'VINH DANH TOP 3 MỪNG SINH NHẬT CLB',
    esport: 'VINH DANH NHÀ VÔ ĐỊCH HACKATHON',
    lecture: 'LỄ TRAO GIẢI VINH DANH TOP 3'
  };
  const lobbyGreetingByTheme = {
    birthday_2512: 'Chào mừng các bạn đến với Đấu trường Sinh nhật CLB Tin học VNUF2 (25/12)! Hãy chọn chỗ ngồi và linh vật đội mũ tiệc để cùng Thầy Gấu nhập cuộc phá cỗ tri thức nhé!',
    esport: 'Chào mừng các tuyển thủ đến với Đấu trường Esport Hackathon VNUF2! Hãy chọn vị trí chiến lược, bật tai nghe sẵn sàng và giao lưu trước giờ G!',
    lecture: 'Chào mừng các bạn sinh viên VNUF2 đến với buổi sinh hoạt học thuật! Hãy chọn chỗ ngồi trống trên sơ đồ lớp hoặc giơ tay giao lưu trong lúc chờ Thầy Gấu bắt đầu.'
  };

  const phaseLabels = {
    LOBBY: lobbyLabelByTheme[activeTheme] || lobbyLabelByTheme.lecture,
    QUESTION: `CÂU HỎI ${Number(questionIndex) + 1}/${Math.max(1, Number(totalQuestions) || 1)}`,
    REVEAL: `CÔNG BỐ ĐÁP ÁN — CÂU ${Number(questionIndex) + 1}`,
    LEADERBOARD: 'BẢNG XẾP HẠNG TẠM THỜI',
    PODIUM: podiumLabelByTheme[activeTheme] || podiumLabelByTheme.lecture
  };

  const phaseBadge = phaseLabels[status] || 'MÀN CHIẾU GIẢNG ĐƯỜNG';

  const timerHtml = (status === 'QUESTION')
    ? `
      <div class="flex items-center gap-2">
        ${isPaused ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-bold">TẠM DỪNG</span>' : ''}
        <div class="px-2.5 py-0.5 rounded-lg font-mono font-black text-sm ${isUrgent ? 'bg-rose-600 text-white animate-pulse' : 'bg-teal-50 text-teal-900 border border-teal-300'}">
          ${Math.max(0, Number(timeRemainingSec) || 0)}s
        </div>
      </div>
    `
    : `<span class="text-[11px] font-mono font-semibold text-slate-600">${participants.length} sinh viên trong lớp</span>`;

  let bodyHtml = '';

  if (status === 'LOBBY') {
    const lobbyGreeting = lobbyGreetingByTheme[activeTheme] || lobbyGreetingByTheme.lecture;
    bodyHtml = `
      <div class="space-y-1.5 py-1">
        <h3 class="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">${escapeHTML(roomTitle)}</h3>
        <p class="text-xs sm:text-sm text-slate-700 leading-relaxed">
          ${escapeHTML(lobbyGreeting)}
        </p>
      </div>
    `;
  } else if (status === 'QUESTION' || status === 'REVEAL') {
    const qText = question && question.cauHoi ? question.cauHoi : 'Đang tải câu hỏi...';
    const options = (question && Array.isArray(question.luaChon)) ? question.luaChon : [];
    const optionsGrid = options.length > 0
      ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
          ${options.map((opt, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const isCorrectOpt = status === 'REVEAL' && Number(correctIndex) === idx;
            const optClass = isCorrectOpt
              ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold ring-1 ring-emerald-500/70'
              : 'bg-white border-slate-300 text-slate-800';
            const badgeClass = isCorrectOpt
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-200 text-slate-800';
            return `
              <div class="px-3 py-2 rounded-lg border text-xs sm:text-[13px] flex items-start gap-2 leading-snug ${optClass}">
                <span class="w-5 h-5 rounded font-mono font-bold flex items-center justify-center shrink-0 text-[11px] mt-0.5 ${badgeClass}">${letter}</span>
                <span class="whitespace-normal break-words grow">${escapeHTML(opt)}</span>
                ${isCorrectOpt ? '<i class="fa-solid fa-circle-check text-emerald-600 ml-1 shrink-0 mt-0.5"></i>' : ''}
              </div>
            `;
          }).join('')}
        </div>
      `
      : '';

    const expText = question && (question.explanation || question.giaiThich);
    const explanationHtml = (status === 'REVEAL' && expText)
      ? `<p class="text-xs sm:text-[13px] text-amber-950 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 mt-2 leading-relaxed whitespace-normal break-words">
           <i class="fa-solid fa-lightbulb mr-1.5 text-amber-600"></i><strong>Giải thích:</strong> ${escapeHTML(expText)}
         </p>`
      : '';
    const distChartHtml = (status === 'REVEAL' && Array.isArray(config.answerDistribution) && config.answerDistribution.length > 0)
      ? renderAnswerDistributionChart(config.answerDistribution)
      : '';

    bodyHtml = `
      <div class="space-y-1.5">
        <p class="text-sm sm:text-base md:text-lg font-extrabold text-slate-900 leading-snug whitespace-normal break-words">${escapeHTML(qText)}</p>
        ${optionsGrid}
        ${distChartHtml}
        ${explanationHtml}
      </div>
    `;
  } else if (status === 'PODIUM') {
    bodyHtml = `
      <div class="py-2 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="space-y-1 text-center sm:text-left">
          <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-mono font-extrabold">
            <i class="fa-solid fa-award text-amber-600"></i>
            <span>CHÚC MỪNG TOP 3 XUẤT SẮC NHẤT</span>
          </div>
          <h3 class="text-base sm:text-xl font-black text-slate-900 tracking-tight">
            ${escapeHTML(roomTitle)} — LỄ TRAO GIẢI VINH DANH
          </h3>
          <p class="text-xs sm:text-sm text-slate-700">
            Mời các bạn đạt giải bước lên Bục Vinh Danh 3 cấp phía trước lớp học!
          </p>
        </div>
        <div class="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200">
          ${renderPodiumMedalSvg(2, 24)}
          ${renderPodiumMedalSvg(1, 30)}
          ${renderPodiumMedalSvg(3, 24)}
        </div>
      </div>
    `;
  } else {
    // LEADERBOARD
    const top3 = (leaderboard || []).slice(0, 3);
    const medals = ['🥇', '🥈', '🥉'];
    bodyHtml = `
      <div class="space-y-2 py-1">
        <div class="text-xs sm:text-sm font-bold text-teal-900 flex items-center gap-2">
          <i class="fa-solid fa-trophy text-amber-600"></i>
          <span>Top 3 dẫn đầu hiện tại</span>
        </div>
        ${top3.length > 0 ? `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            ${top3.map((p, i) => `
              <div class="px-2.5 py-2 rounded-xl bg-white border border-slate-300 flex items-center gap-2 shadow-xs">
                <span class="text-lg shrink-0">${medals[i] || `#${i + 1}`}</span>
                <div class="min-w-0 grow">
                  <div class="text-xs font-bold text-slate-900 truncate">${escapeHTML(p.name || p.mssv)}</div>
                  <div class="text-[11px] font-mono font-bold text-teal-800">${Number(p.score) || 0} điểm</div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : '<p class="text-xs text-slate-600">Chưa có dữ liệu điểm.</p>'}
      </div>
    `;
  }

  if (isZoomOverlay) {
    return `
      <div class="bht-classroom-blackboard bht-projector-screen rounded-xl text-left flex flex-col justify-between gap-2.5 relative">
        <div class="p-3.5 sm:p-5 flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2 flex-wrap border-b border-slate-300/90 pb-2.5">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-teal-900 text-white text-[11px] font-mono font-bold tracking-wide">
              <i class="fa-solid fa-chalkboard-user"></i>
              ${escapeHTML(phaseBadge)}
            </span>
            <div class="flex items-center gap-2">
              ${timerHtml}
              <button
                type="button"
                data-action="arena-toggle-question-peek"
                data-arena-role="${safeRole}"
                class="bht-btn bht-btn-ghost bht-btn-xs text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-200 px-2.5 py-1"
                title="Thu gọn để xem lớp học"
              >
                <i class="fa-regular fa-eye mr-1"></i> Thu gọn
              </button>
            </div>
          </div>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  return `
    <div
      class="bht-classroom-blackboard bht-projector-screen rounded-xl text-left flex flex-col justify-between gap-2.5 relative cursor-pointer group transition-transform hover:scale-[1.01]"
      data-action="arena-projector-zoom"
      data-arena-role="${safeRole}"
      role="button"
      tabindex="0"
      title="Bấm để phóng to khung bục chiếu"
    >
      <div class="bht-projector-roller" aria-hidden="true"></div>
      <div class="p-3.5 sm:p-4 flex flex-col gap-2.5">
        <div class="flex items-center justify-between gap-2 flex-wrap border-b border-slate-300/90 pb-2">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-teal-900 text-white text-[11px] font-mono font-bold tracking-wide">
            <i class="fa-solid fa-chalkboard-user"></i>
            ${escapeHTML(phaseBadge)}
          </span>
          <div class="flex items-center gap-2">
            ${timerHtml}
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/85 group-hover:bg-teal-700 group-hover:text-white text-slate-700 text-[10px] font-mono font-bold transition-colors">
              <i class="fa-solid fa-expand"></i>
              <span class="hidden sm:inline">Phóng to</span>
            </span>
          </div>
        </div>
        ${bodyHtml}
        ${status === 'QUESTION' ? `
          <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
            <div class="h-full transition-all duration-500 ${isUrgent ? 'bg-rose-500' : 'bg-teal-700'}" style="width: ${pct}%"></div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

const FOCUS_OPTION_THEMES = [
  { bg: 'bg-rose-600/90 border-rose-400/60 text-white', badge: 'bg-black/25 text-white', shape: '▲', label: 'A' },
  { bg: 'bg-blue-600/90 border-blue-400/60 text-white', badge: 'bg-black/25 text-white', shape: '◆', label: 'B' },
  { bg: 'bg-amber-500/90 border-amber-300/70 text-white', badge: 'bg-black/25 text-white', shape: '●', label: 'C' },
  { bg: 'bg-emerald-600/90 border-emerald-400/60 text-white', badge: 'bg-black/25 text-white', shape: '◼', label: 'D' }
];

/**
 * Render một ô ghế ngồi trong sơ đồ giảng đường 3 dãy × 2 cột
 */
function renderDeskSeatCell(seatIdx, p, options) {
  const {
    status,
    allowSeatSelect,
    normalizedMe,
    answeredMap,
    revealedAnswersMap,
    reactionsMap,
    podiumRankByMssv,
    theme = 'lecture'
  } = options;

  if (!p) {
    if (allowSeatSelect && status === 'LOBBY') {
      return `
        <button
          type="button"
          data-action="member-select-arena-seat"
          data-seat-index="${seatIdx}"
          class="bht-desk-seat is-empty is-empty-selectable group"
          title="Chọn ngồi ở bàn #${seatIdx + 1}"
        >
          <span class="text-[10px] font-mono text-ink-faint group-hover:text-accent font-semibold">#${seatIdx + 1}</span>
          <div class="w-9 h-7 rounded-md border border-dashed border-hairline group-hover:border-accent flex items-center justify-center text-[10px] text-ink-faint group-hover:text-accent transition-colors">
            <i class="fa-solid fa-chair"></i>
          </div>
          <span class="text-[10px] text-ink-faint group-hover:text-accent font-medium truncate max-w-full">Ngồi đây</span>
        </button>
      `;
    }
    return `
      <div class="bht-desk-seat is-empty" aria-hidden="true">
        <span class="text-[10px] font-mono text-ink-faint/60">#${seatIdx + 1}</span>
        <div class="w-9 h-7 rounded-md border border-dashed border-hairline/60 flex items-center justify-center text-[10px] text-ink-faint/40">
          <i class="fa-solid fa-chair"></i>
        </div>
        <span class="text-[10px] text-ink-faint/40">Trống</span>
      </div>
    `;
  }

  const pMssv = String(p.mssv || '').trim().toUpperCase();
  const isMe = Boolean(normalizedMe && pMssv === normalizedMe);
  const shortName = formatShortSeatName(p.name, pMssv);
  const reaction = reactionsMap[pMssv] || reactionsMap[p.mssv] || p.reaction || '';

  let bubbleHtml = '';
  let scoreFloatHtml = '';
  let mascotMood = 'idle';
  const revealInfo = revealedAnswersMap[pMssv] || revealedAnswersMap[p.mssv];
  const answeredInfo = answeredMap[pMssv] || answeredMap[p.mssv];

  if (status === 'REVEAL' && revealInfo) {
    const letter = Number.isInteger(Number(revealInfo.choiceIndex))
      ? String.fromCharCode(65 + Number(revealInfo.choiceIndex))
      : '?';
    const isRight = Boolean(revealInfo.isCorrect);
    const pts = Number(revealInfo.pointsEarned) || 0;
    mascotMood = isRight ? 'correct' : 'wrong';
    bubbleHtml = `
      <div class="bht-answer-bubble is-flipped ${isRight ? 'is-correct is-correct-float' : 'is-wrong'}">
        <span>${escapeHTML(letter)}</span>
        ${isRight && pts > 0 ? `<span class="text-[9px] font-mono">+${pts}</span>` : ''}
      </div>
    `;
    if (isRight && pts > 0) {
      const streakText = Number(p.streak) >= 2 ? ' 🔥' : '';
      scoreFloatHtml = `<div class="bht-arena-score-float">+${pts}${streakText}</div>`;
    }
  } else if (status === 'QUESTION' && answeredInfo) {
    mascotMood = 'thinking';
    bubbleHtml = `
      <div class="bht-answer-bubble is-answered">
        <span>Đã chọn ✓</span>
      </div>
    `;
  }

  const reactionHtml = reaction
    ? `<div class="bht-reaction-pop" aria-label="Cảm xúc">${escapeHTML(reaction)}</div>`
    : '';

  const streakBadge = Number(p.streak) >= 2
    ? `<span class="text-[9px] font-mono text-amber-500 font-bold ml-0.5">🔥${Number(p.streak)}</span>`
    : '';
  const isOffline = Boolean(p.isOffline);
  const offlineBadgeHtml = isOffline
    ? `<div class="px-1.5 py-0.5 rounded-full bg-slate-700/90 text-slate-200 border border-slate-400/40 text-[9px] font-mono flex items-center gap-1" title="Mất kết nối tạm thời">
         <i class="fa-solid fa-wifi text-rose-400 text-[8px]"></i><span>Offline</span>
       </div>`
    : '';

  const podiumRank = (status === 'PODIUM' && podiumRankByMssv && podiumRankByMssv.has(pMssv))
    ? podiumRankByMssv.get(pMssv)
    : 0;

  const mascotId = normalizeMascotId(p.avatar);
  const mascotMeta = ARENA_MASCOTS.find(m => m.id === mascotId) || ARENA_MASCOTS[0];
  const fullName = String(p.name || shortName || pMssv).trim();
  const displayScore = Number(p.score || 0).toLocaleString();
  const displayStreak = Number(p.streak) || 0;

  const hoverCardHtml = `
    <template class="bht-seat-hover-tpl">
      <div class="bht-seat-hover-card" role="tooltip">
        <div class="bht-seat-hover-avatar">
          ${renderMascotSvg(p.avatar, { size: 80, sitting: false, isMe, mood: mascotMood, theme, streak: displayStreak })}
        </div>
        <div class="bht-seat-hover-info">
          <div class="bht-seat-hover-name">${escapeHTML(fullName)}${isMe ? ' <span class="text-sky-400">(Bạn)</span>' : ''}</div>
          <div class="bht-seat-hover-meta">
            <span>Bàn #${seatIdx + 1}</span>
            <span>•</span>
            <span>${escapeHTML(mascotMeta.badge)}</span>
          </div>
          <div class="bht-seat-hover-tags">
            <span class="bht-seat-hover-pill is-mascot">${escapeHTML(mascotMeta.icon)} ${escapeHTML(mascotMeta.label)}</span>
            <span class="bht-seat-hover-pill is-score">${escapeHTML(displayScore)}đ</span>
            ${displayStreak > 0 ? `<span class="bht-seat-hover-pill is-streak">🔥 ${displayStreak}</span>` : ''}
            ${isOffline ? '<span class="bht-seat-hover-pill is-offline">Offline</span>' : ''}
          </div>
        </div>
      </div>
    </template>
  `;

  if (podiumRank > 0) {
    return `
      <div class="bht-desk-seat is-occupied is-on-podium ${isMe ? 'is-me' : ''}" data-seat-index="${seatIdx}" data-mssv="${escapeHTML(pMssv)}">
        ${hoverCardHtml}
        <div class="bht-seat-on-podium">
          ${renderPodiumMedalSvg(podiumRank, 24)}
          <span class="text-[10px] font-mono font-extrabold text-amber-400 leading-tight">Lên bục giải #${podiumRank}</span>
        </div>
        <div class="bht-seat-nameplate ${isMe ? 'bg-accent text-accent-fg' : 'bg-surface text-ink border border-hairline'}">
          <span class="truncate">${escapeHTML(shortName)}</span>
          ${isMe ? '<span class="text-[9px] opacity-90 font-mono">(Bạn)</span>' : ''}
        </div>
      </div>
    `;
  }

  return `
    <div class="bht-desk-seat is-occupied ${isMe ? 'is-me' : ''} ${isOffline ? 'is-offline' : ''}" data-seat-index="${seatIdx}" data-mssv="${escapeHTML(pMssv)}">
      ${hoverCardHtml}
      <div class="bht-seat-floating-layer">
        ${scoreFloatHtml}
        ${offlineBadgeHtml}
        ${reactionHtml}
        ${bubbleHtml}
      </div>
      <div class="bht-seat-avatar-wrap">
        ${renderMascotSvg(p.avatar, { size: 46, sitting: true, isMe, mood: mascotMood, theme, streak: displayStreak })}
      </div>
      <div class="bht-seat-nameplate ${isMe ? 'bg-accent text-accent-fg' : 'bg-surface text-ink border border-hairline'}">
        <span class="truncate">${escapeHTML(shortName)}</span>
        ${isMe ? '<span class="text-[9px] opacity-90 font-mono">(Bạn)</span>' : ''}
        ${streakBadge}
      </div>
    </div>
  `;
}

/**
 * Render Khung Câu Hỏi Trung Tâm nổi bật trong pha Đang thi (QUESTION)
 */
function renderQuestionFocusOverlay(config, safeRole, lockedCount, totalParticipants) {
  const {
    status = 'QUESTION',
    question = null,
    questionIndex = 0,
    totalQuestions = 1,
    timeRemainingSec = 0,
    durationSec = 20,
    isPaused = false,
    questionFocusChoicesHtml = '',
    skipFocusAnimation = false
  } = config;

  const isRevealPhase = status === 'REVEAL';
  const qText = (question && question.cauHoi) ? question.cauHoi : 'Đang tải câu hỏi...';
  const options = (question && Array.isArray(question.luaChon)) ? question.luaChon : [];
  const pct = isRevealPhase
    ? 0
    : (durationSec > 0 ? Math.max(0, Math.min(100, Math.round((timeRemainingSec / durationSec) * 100))) : 0);
  const isUrgent = !isRevealPhase && timeRemainingSec <= 5 && !isPaused;

  const choicesAreaHtml = questionFocusChoicesHtml
    ? questionFocusChoicesHtml
    : `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${options.map((opt, idx) => {
          const theme = FOCUS_OPTION_THEMES[idx % FOCUS_OPTION_THEMES.length];
          const isCorrectChoice = isRevealPhase && config.correctIndex !== null && config.correctIndex !== undefined && Number(config.correctIndex) === idx;
          const revealChoiceCls = isRevealPhase
            ? (isCorrectChoice ? 'ring-2 ring-emerald-300 bg-emerald-600 border-emerald-300 scale-[1.01]' : 'opacity-45 grayscale-[30%]')
            : '';
          return `
            <div class="p-3.5 sm:p-4 rounded-2xl border ${theme.bg} ${revealChoiceCls} shadow-lg flex items-start gap-3 min-h-[68px] transition-all">
              <span class="inline-flex items-center justify-center w-8 h-8 rounded-xl ${theme.badge} font-mono font-extrabold text-xs shrink-0 mt-0.5">
                ${theme.shape} ${theme.label}
              </span>
              <span class="font-semibold text-sm sm:text-base leading-snug grow">${escapeHTML(opt)}</span>
              ${isCorrectChoice ? '<i class="fa-solid fa-circle-check text-white text-lg shrink-0 mt-0.5"></i>' : ''}
            </div>
          `;
        }).join('')}
      </div>
      ${(isRevealPhase && question && (question.explanation || question.giaiThich)) ? `
        <div class="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-xs sm:text-sm leading-relaxed">
          <i class="fa-solid fa-lightbulb text-amber-400 mr-1.5"></i>
          <strong>Giải thích:</strong> ${escapeHTML(question.explanation || question.giaiThich)}
        </div>
      ` : ''}
    `;

  return `
    <div class="bht-arena-question-focus-wrap">
      <section class="bht-arena-question-focus ${skipFocusAnimation ? 'is-no-anim' : ''} bht-arena-hud-glass space-y-4" data-arena-no-pan="true" aria-label="Câu hỏi đang thi">
        <!-- Header câu hỏi & đồng hồ lớn -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/15 border border-accent/35 text-accent font-mono font-extrabold text-xs">
              <i class="fa-solid ${isRevealPhase ? 'fa-square-check' : 'fa-bolt'}"></i>
              <span>${isRevealPhase ? `KẾT QUẢ CÂU ${Number(questionIndex) + 1}` : `CÂU ${Number(questionIndex) + 1}/${Math.max(1, Number(totalQuestions) || 1)}`}</span>
            </span>
            ${isPaused ? `
              <span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40 font-mono font-bold text-xs animate-pulse">
                <i class="fa-solid fa-pause mr-1"></i>TẠM DỪNG
              </span>
            ` : ''}
          </div>

          <div class="flex items-center gap-2">
            ${isRevealPhase ? `
              <div class="px-3 py-1 rounded-xl font-mono font-extrabold text-xs sm:text-sm bg-emerald-500/20 text-emerald-400 border border-emerald-400/35 flex items-center gap-1.5">
                <i class="fa-solid ${safeRole === 'admin' ? 'fa-circle-check' : 'fa-hourglass-half'} text-xs"></i>
                <span>${safeRole === 'admin' ? 'ĐÃ CÔNG BỐ' : 'Đóng sau 5s...'}</span>
              </div>
            ` : `
              <div
                data-arena-focus-timer="${safeRole}"
                class="px-3.5 py-1 rounded-xl font-mono font-black text-base sm:text-xl flex items-center gap-1.5 ${isUrgent ? 'bg-rose-600 text-white animate-pulse shadow-lg' : 'bg-sky-500/20 text-sky-400 border border-sky-400/35'}"
              >
                <i class="fa-regular fa-clock text-sm"></i>
                <span>${isPaused ? 'PAUSE' : `${Math.max(0, Number(timeRemainingSec) || 0)}s`}</span>
              </div>
            `}
            <button
              type="button"
              data-action="arena-toggle-question-peek"
              data-arena-role="${safeRole}"
              class="bht-btn bht-btn-ghost bht-btn-xs text-xs font-semibold border border-hairline/70 px-2.5 py-1.5"
              title="Thu gọn tạm để quan sát giảng đường"
            >
              <i class="fa-regular fa-eye mr-1"></i>
              <span class="hidden sm:inline">Xem lớp</span>
            </button>
          </div>
        </div>

        <!-- Thanh tiến độ thời gian -->
        <div class="w-full h-2 rounded-full bg-black/20 overflow-hidden">
          <div
            data-arena-focus-progress="${safeRole}"
            class="h-full transition-all duration-500 rounded-full ${isRevealPhase ? 'bg-emerald-500' : (isUrgent ? 'bg-rose-500' : 'bg-gradient-to-r from-teal-400 to-sky-400')}"
            style="width: ${pct}%"
          ></div>
        </div>

        <!-- Nội dung câu hỏi tự co giãn cỡ chữ theo độ dài để đọc rõ trên hội trường & điện thoại -->
        <h3 class="font-sans font-bold tracking-tight ${qText.length > 150 ? 'text-sm sm:text-lg md:text-xl leading-relaxed' : (qText.length > 75 ? 'text-base sm:text-xl md:text-2xl leading-snug' : 'text-lg sm:text-2xl md:text-[26px] leading-snug')}">
          ${escapeHTML(qText)}
        </h3>

        <!-- 4 đáp án (tương tác cho Member, trình chiếu cho Admin) -->
        ${choicesAreaHtml}
        ${(isRevealPhase && Array.isArray(config.answerDistribution) && config.answerDistribution.length > 0)
          ? renderAnswerDistributionChart(config.answerDistribution, { compact: true })
          : ''}

        <!-- Thanh gọn thống kê số thí sinh đã khóa đáp án -->
        <div class="flex items-center justify-between gap-2 pt-2 border-t border-hairline/40 text-xs font-mono opacity-85 flex-wrap">
          <span class="inline-flex items-center gap-1.5">
            <i class="fa-solid fa-lock text-accent"></i>
            <span>Đã khóa đáp án: <strong class="text-accent" data-arena-locked-count="${safeRole}">${lockedCount}/${Math.max(1, totalParticipants)}</strong> thí sinh</span>
          </span>
          <span class="hidden sm:inline text-[11px] opacity-75">Đáp án sẽ lật ngửa trên bàn từng thí sinh khi hết giờ</span>
        </div>
      </section>
    </div>

    <!-- Nút mở lại khung câu hỏi khi đang bật chế độ Xem lớp -->
    <div class="bht-arena-peek-pill" data-arena-no-pan="true">
      <button
        type="button"
        data-action="arena-toggle-question-peek"
        data-arena-role="${safeRole}"
        class="bht-btn bht-btn-primary bht-btn-sm rounded-full shadow-xl font-bold px-4"
      >
        <i class="fa-solid fa-expand mr-1.5"></i> Hiện Khung Câu Hỏi (${Math.max(0, Number(timeRemainingSec) || 0)}s)
      </button>
    </div>
  `;
}

/**
 * Render Overlay Bảng Xếp Hạng tự đóng giữa trận (10-15s)
 * @param {Object} params
 * @param {Array<Object>} [params.leaderboard=[]]
 * @param {string} [params.currentMssv='']
 * @param {number} [params.remainingSec=12]
 * @param {number} [params.totalSec=12]
 * @param {'admin'|'member'} [params.role='member']
 * @returns {string} HTML string
 */
export function renderArenaLeaderboardOverlay({
  leaderboard = [],
  currentMssv = '',
  remainingSec = 12,
  totalSec = 12,
  role = 'member'
} = {}) {
  const safeRole = role === 'admin' ? 'admin' : 'member';
  const normalizedMe = String(currentMssv || '').trim().toUpperCase();
  const safeTotal = Math.max(1, Number(totalSec) || 12);
  const safeRemain = Math.max(0, Number(remainingSec) || 0);
  const scaleRatio = Math.max(0, Math.min(1, safeRemain / safeTotal));
  const topList = (leaderboard || []).slice(0, 8);
  const medals = ['🥇', '🥈', '🥉'];

  const rowsHtml = topList.length > 0
    ? topList.map((entry, idx) => {
        const eMssv = String(entry.mssv || '').trim().toUpperCase();
        const isMe = Boolean(normalizedMe && eMssv === normalizedMe);
        const rank = Number(entry.rank) || (idx + 1);
        const rankBadge = rank <= 3
          ? `<span class="text-base">${medals[rank - 1]}</span>`
          : `<span class="text-xs font-mono opacity-75 w-5 text-center">#${rank}</span>`;

        return `
          <div class="flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs ${isMe ? 'bg-accent/20 border-accent text-ink font-bold' : 'bg-white/5 border-hairline/40'}">
            <div class="w-6 flex items-center justify-center shrink-0">${rankBadge}</div>
            <div class="shrink-0">${renderMascotSvg(entry.avatar, { size: 26, sitting: false, isMe })}</div>
            <div class="min-w-0 grow">
              <div class="truncate">${escapeHTML(entry.name || eMssv)}${isMe ? ' <span class="text-[10px] text-accent">(Bạn)</span>' : ''}</div>
              ${Number(entry.streak) >= 2 ? `<div class="text-[10px] text-amber-400 font-mono">🔥 Chuỗi ${Number(entry.streak)}</div>` : ''}
            </div>
            <div class="font-mono font-extrabold text-sm text-accent shrink-0">${Number(entry.score) || 0}</div>
          </div>
        `;
      }).join('')
    : '<p class="text-xs opacity-75 text-center py-4">Chưa có dữ liệu bảng xếp hạng.</p>';

  return `
    <div class="bht-arena-lb-overlay-wrap" data-arena-no-pan="true">
      <section class="bht-arena-lb-overlay bht-arena-hud-glass" aria-label="Bảng xếp hạng nhanh">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <i class="fa-solid fa-trophy"></i>
            </span>
            <div>
              <h4 class="text-sm font-extrabold uppercase tracking-wide">Bảng Xếp Hạng Nhanh</h4>
              <p class="text-[11px] font-mono opacity-75">Tự đóng sau ${safeRemain}s</p>
            </div>
          </div>
          <button
            type="button"
            data-action="arena-close-leaderboard-overlay"
            data-arena-role="${safeRole}"
            class="bht-btn bht-btn-ghost bht-btn-xs px-2.5 py-1.5 rounded-xl border border-hairline/50 text-xs font-semibold"
            title="Đóng bảng xếp hạng"
          >
            <i class="fa-solid fa-xmark mr-1"></i>Đóng
          </button>
        </div>
        <div class="bht-arena-lb-countdown-track">
          <div class="bht-arena-lb-countdown-bar" style="transform: scaleX(${scaleRatio})"></div>
        </div>
        <div class="space-y-1.5 overflow-y-auto max-h-[46vh] pr-0.5">
          ${rowsHtml}
        </div>
      </section>
    </div>
  `;
}

/**
 * Render SVG bối cảnh khuôn viên xanh VNUF2 (hàng cây, mái nhà cam-trắng, cửa sổ)
 * @returns {string} SVG HTML
 */
function renderVnuf2CampusBackdropSvg() {
  return `
    <div class="bht-vnuf2-campus-backdrop" aria-hidden="true">
      <!-- Cửa sổ trái: Hàng cây xanh VNUF2 -->
      <svg viewBox="0 0 220 56" width="210" height="54" class="opacity-85">
        <rect x="4" y="6" width="212" height="46" rx="10" fill="rgba(14,165,233,0.12)" stroke="rgba(15,98,86,0.38)" stroke-width="2"/>
        <circle cx="38" cy="30" r="14" fill="#0f6256"/>
        <circle cx="54" cy="26" r="16" fill="#10b981"/>
        <circle cx="72" cy="32" r="12" fill="#059669"/>
        <rect x="48" y="38" width="6" height="12" fill="#78350f"/>
        <!-- Mái nhà cam-trắng VNUF2 -->
        <polygon points="118,28 156,12 194,28" fill="#ea580c"/>
        <rect x="124" y="28" width="64" height="22" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
        <rect x="134" y="34" width="12" height="10" rx="1" fill="#0ea5e9"/>
        <rect x="152" y="34" width="12" height="10" rx="1" fill="#0ea5e9"/>
        <rect x="170" y="34" width="10" height="16" rx="1" fill="#0f6256"/>
      </svg>

      <!-- Băng rôn khẩu hiệu VNUF2 -->
      <div class="bht-vnuf2-banner">
        <i class="fa-solid fa-leaf text-emerald-500"></i>
        <span>VNUF2 • KHÔNG GIAN XANH - HỌC TẬP SÁNG TẠO</span>
      </div>

      <!-- Cửa sổ phải: Rừng cây học thuật -->
      <svg viewBox="0 0 180 56" width="170" height="54" class="opacity-85">
        <rect x="4" y="6" width="172" height="46" rx="10" fill="rgba(16,185,129,0.1)" stroke="rgba(15,98,86,0.38)" stroke-width="2"/>
        <circle cx="40" cy="30" r="15" fill="#059669"/>
        <circle cx="60" cy="25" r="17" fill="#10b981"/>
        <circle cx="110" cy="28" r="14" fill="#0f6256"/>
        <circle cx="132" cy="24" r="16" fill="#34d399"/>
        <circle cx="150" cy="32" r="12" fill="#059669"/>
      </svg>
    </div>
  `;
}

/**
 * Render chậu cây xanh trang trí hai bên bục giảng
 * @returns {string} SVG HTML
 */
function renderVnuf2PodiumPlantSvg() {
  return `
    <div class="bht-vnuf2-podium-plant" aria-hidden="true">
      <svg viewBox="0 0 44 62" width="38" height="54">
        <path d="M12 38 L32 38 L29 58 L15 58 Z" fill="#ea580c" stroke="#9a3412" stroke-width="1.2"/>
        <rect x="10" y="34" width="24" height="5" rx="2" fill="#f97316"/>
        <path d="M22 34 C14 26, 8 18, 14 10 C18 16, 20 24, 22 34 Z" fill="#10b981"/>
        <path d="M22 34 C30 26, 36 18, 30 10 C26 16, 24 24, 22 34 Z" fill="#059669"/>
        <path d="M22 34 C18 22, 18 12, 22 4 C26 12, 26 22, 22 34 Z" fill="#0f6256"/>
      </svg>
    </div>
  `;
}

/**
 * Render giao diện Giảng Đường 2.5D Toàn Màn Hình (Dùng chung cho Admin Projector & Member)
 *
 * @param {Object} config
 * @param {'LOBBY'|'QUESTION'|'REVEAL'|'LEADERBOARD'|'PODIUM'} [config.status='LOBBY']
 * @param {'admin'|'member'} [config.role='member']
 * @param {string} [config.roomTitle='Đấu Trường Lớp Học 2D']
 * @param {number} [config.questionIndex=0]
 * @param {number} [config.totalQuestions=0]
 * @param {Object|null} [config.question=null]
 * @param {number} [config.timeRemainingSec=0]
 * @param {number} [config.durationSec=20]
 * @param {boolean} [config.isPaused=false]
 * @param {number|null} [config.correctIndex=null]
 * @param {Array<Object>} [config.participants=[]]
 * @param {Object} [config.answeredMap={}]
 * @param {Object} [config.revealedAnswersMap={}]
 * @param {Object} [config.reactionsMap={}]
 * @param {Array<Object>} [config.leaderboard=[]]
 * @param {string} [config.currentMssv='']
 * @param {number} [config.totalSeats]
 * @param {boolean} [config.allowSeatSelect=false]
 * @param {string} [config.bottomSlotHtml='']
 * @param {string} [config.topActionsHtml='']
 * @param {string} [config.questionFocusChoicesHtml='']
 * @param {number} [config.answeredCount]
 * @param {Object} [config.cameraState]
 * @param {string|null} [config.teacherMood]
 * @param {{ type?: string, title?: string, text?: string }|null} [config.mcActionBanner]
 * @param {{ visible?: boolean, remainingSec?: number, totalSec?: number }|null} [config.leaderboardOverlay]
 * @returns {string} HTML string
 */
function renderBirthday2512Decor(status) {
  const bulbsHtml = Array.from({ length: 14 }).map(() => '<span class="bht-bday-bulb"></span>').join('');
  const pineAndLeafSvg = `
    <svg viewBox="0 0 96 150" width="96" height="150" aria-hidden="true">
      <!-- Cây thông Giáng sinh + Lá rừng VNUF2 -->
      <rect x="34" y="114" width="10" height="24" rx="2" fill="#78350f"/>
      <polygon points="39,14 14,56 64,56" fill="#0f6256"/>
      <polygon points="39,38 10,86 68,86" fill="#15803d"/>
      <polygon points="39,66 6,118 72,118" fill="#166534"/>
      <polygon points="39,4 42,11 49,11 43,15 45,22 39,18 33,22 35,15 29,11 36,11" fill="#fbbf24"/>
      <circle cx="30" cy="48" r="3" fill="#ef4444"/>
      <circle cx="48" cy="72" r="3" fill="#fbbf24"/>
      <circle cx="24" cy="96" r="3.2" fill="#38bdf8"/>
      <circle cx="52" cy="102" r="3" fill="#ef4444"/>
      <!-- Nhánh lá rừng VNUF2 phụ họa -->
      <ellipse cx="76" cy="98" rx="12" ry="6" transform="rotate(-28 76 98)" fill="#22c55e" opacity="0.85"/>
      <ellipse cx="80" cy="116" rx="10" ry="5" transform="rotate(-14 80 116)" fill="#16a34a" opacity="0.9"/>
    </svg>
  `;

  const confettiColors = ['#fbbf24', '#ef4444', '#10b981', '#38bdf8', '#f97316'];
  const podiumConfettiHtml = status === 'PODIUM'
    ? `<div class="bht-bday-podium-confetti" aria-hidden="true">${Array.from({ length: 10 }).map((_, idx) => {
        const left = 8 + idx * 9;
        const delay = (idx * 0.28).toFixed(2);
        const color = confettiColors[idx % confettiColors.length];
        return `<span class="bht-bday-confetti-piece" style="left:${left}%;background:${color};animation-delay:${delay}s;"></span>`;
      }).join('')}</div>`
    : '';

  return {
    topLightsHtml: `
      <div class="bht-bday-lights" aria-hidden="true">${bulbsHtml}</div>
      <div class="text-center">
        <span class="bht-bday-ribbon">🎂 CHÚC MỪNG SINH NHẬT CLB 25/12 • VNUF2 ITC</span>
      </div>
      <div class="bht-bday-trees-corner is-left" aria-hidden="true">${pineAndLeafSvg}</div>
      <div class="bht-bday-trees-corner is-right" aria-hidden="true">${pineAndLeafSvg}</div>
    `,
    podiumConfettiHtml
  };
}

export function renderClassroom2D(config = {}) {
  const {
    status = 'LOBBY',
    role = 'member',
    roomTitle = 'Đấu Trường Giảng Đường 2.5D',
    participants = [],
    answeredMap = {},
    revealedAnswersMap = {},
    reactionsMap = {},
    leaderboard = [],
    currentMssv = '',
    totalSeats,
    allowSeatSelect = false,
    bottomSlotHtml = '',
    topActionsHtml = '',
    questionFocusChoicesHtml = '',
    answeredCount,
    teacherMood: explicitTeacherMood = null,
    mcActionBanner = null,
    leaderboardOverlay = null,
    themeKey = 'auto',
    campaigns = [],
    teamMode = 'off',
    answerDistribution = null,
    podiumAwards = null
  } = config;

  const resolvedTheme = resolveArenaTheme(themeKey, campaigns);
  const bdayDecor = resolvedTheme === 'birthday_2512' ? renderBirthday2512Decor(status) : null;
  const safeTeamMode = (teamMode === '2teams' || teamMode === '3rows') ? teamMode : 'off';
  const isUrgent5s = status === 'QUESTION' && !config.isPaused && Number(config.timeRemainingSec) > 0 && Number(config.timeRemainingSec) <= 5;

  const safeRole = role === 'admin' ? 'admin' : 'member';
  const cam = config.cameraState || getArenaCameraState(safeRole);
  const is25D = cam.is25D !== false;
  const isLeaderboardOpen = Boolean(cam.isLeaderboardOpen);
  const isControlsOpen = cam.isControlsOpen !== false;
  const isQuestionPeek = Boolean(cam.isQuestionPeek);
  const zoomPct = Math.round((Number(cam.zoom) || 1) * 100);

  const normalizedMe = String(currentMssv || '').trim().toUpperCase();
  const autoTeacherMood = status === 'QUESTION'
    ? 'asking'
    : status === 'REVEAL'
      ? 'reveal'
      : (status === 'LEADERBOARD' || status === 'PODIUM')
        ? 'celebrate'
        : 'idle';
  const teacherMood = ['idle', 'announce', 'asking', 'reveal', 'explain', 'celebrate'].includes(explicitTeacherMood)
    ? explicitTeacherMood
    : autoTeacherMood;

  const seatCount = resolveTotalSeats(participants, totalSeats);
  const totalRows = Math.ceil(seatCount / 6);

  // Ánh xạ seatIndex -> participant (tránh đè ghế nếu trùng)
  const seatMap = new Map();
  const unseated = [];
  (participants || []).forEach((p) => {
    if (!p) return;
    const idx = Number(p.seatIndex);
    if (Number.isInteger(idx) && idx >= 0 && idx < seatCount && !seatMap.has(idx)) {
      seatMap.set(idx, p);
    } else {
      unseated.push(p);
    }
  });
  let fallbackCursor = 0;
  unseated.forEach((p) => {
    while (seatMap.has(fallbackCursor) && fallbackCursor < seatCount) fallbackCursor++;
    if (fallbackCursor < seatCount) {
      seatMap.set(fallbackCursor, p);
    }
  });

  // Sidebar Bảng xếp hạng nổi (tối ưu cho > 50 SV: luôn ghim vị trí của bạn + Top 20 + lân cận)
  const sortedBoard = (leaderboard && leaderboard.length > 0)
    ? leaderboard
    : [...(participants || [])].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));

  const podiumRankByMssv = new Map();
  if (status === 'PODIUM') {
    sortedBoard.slice(0, 3).forEach((entry, idx) => {
      const m = String(entry && entry.mssv || '').trim().toUpperCase();
      if (m) podiumRankByMssv.set(m, Number(entry.rank) || (idx + 1));
    });
  }

  // Render sơ đồ 3 dãy bàn × 2 cột tách nhau bởi 2 lối đi rõ ràng
  const rowsHtml = Array.from({ length: totalRows }, (_, rowIdx) => {
    const base = rowIdx * 6;
    const renderBlock = (offset) => {
      const idx1 = base + offset;
      const idx2 = base + offset + 1;
      return `
        <div class="bht-hall-block">
          ${renderDeskSeatCell(idx1, seatMap.get(idx1), { status, allowSeatSelect, normalizedMe, answeredMap, revealedAnswersMap, reactionsMap, podiumRankByMssv, theme: resolvedTheme })}
          ${renderDeskSeatCell(idx2, seatMap.get(idx2), { status, allowSeatSelect, normalizedMe, answeredMap, revealedAnswersMap, reactionsMap, podiumRankByMssv, theme: resolvedTheme })}
        </div>
      `;
    };

    return `
      <div class="bht-hall-row" data-hall-row="${rowIdx + 1}">
        ${renderBlock(0)}
        <div class="bht-hall-aisle" aria-hidden="true">
          ${rowIdx === 1 ? '<span class="bht-hall-aisle-label">Lối đi 1</span>' : ''}
        </div>
        ${renderBlock(2)}
        <div class="bht-hall-aisle" aria-hidden="true">
          ${rowIdx === 1 ? '<span class="bht-hall-aisle-label">Lối đi 2</span>' : ''}
        </div>
        ${renderBlock(4)}
      </div>
    `;
  }).join('');

  const totalBoard = sortedBoard.length;
  const myRankIdx = normalizedMe
    ? sortedBoard.findIndex((e) => String(e.mssv || '').trim().toUpperCase() === normalizedMe)
    : -1;

  const renderSidebarRow = (entry, idx) => {
    const eMssv = String(entry.mssv || '').trim().toUpperCase();
    const isMe = Boolean(normalizedMe && eMssv === normalizedMe);
    const rank = Number(entry.rank) || (idx + 1);
    const scoreNum = Number(entry.score) || 0;
    const scoreDelta = Number(entry.scoreDelta) || 0;
    const rankDelta = Number(entry.rankDelta) || 0;
    const prevScore = Number.isFinite(Number(entry.prevScore)) ? Number(entry.prevScore) : scoreNum;

    const rankBadge = rank === 1
      ? '<span class="text-sm">🥇</span>'
      : rank === 2
        ? '<span class="text-sm">🥈</span>'
        : rank === 3
          ? '<span class="text-sm">🥉</span>'
          : `<span class="text-[11px] font-mono font-bold opacity-80 min-w-[22px] text-center">#${rank}</span>`;

    const rankDeltaHtml = rankDelta > 0
      ? `<span class="bht-arena-rank-up inline-flex items-center px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-extrabold text-[10px] leading-none">▲${rankDelta}</span>`
      : (rankDelta < 0
        ? `<span class="inline-flex items-center px-1 py-0.5 rounded-full bg-rose-500/15 text-rose-400/90 font-mono font-bold text-[10px] leading-none">▼${Math.abs(rankDelta)}</span>`
        : '');

    const scoreDeltaHtml = scoreDelta > 0
      ? `<span class="bht-arena-delta-pts text-[10px] font-mono font-extrabold text-emerald-400 leading-none">+${scoreDelta}</span>`
      : '';

    const climbClass = rankDelta > 0
      ? 'bht-arena-lb-climbed border-emerald-400/60 bg-emerald-500/10'
      : (isMe ? 'bg-accent/20 border-accent/60 font-bold ring-1 ring-accent/40' : 'bg-white/5 border-hairline/40');

    return `
      <div class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-colors ${climbClass}">
        <div class="min-w-[24px] flex items-center justify-center shrink-0">${rankBadge}</div>
        <div class="shrink-0">${renderMascotSvg(entry.avatar, { size: 24, sitting: false })}</div>
        <div class="min-w-0 grow">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="truncate leading-tight">${escapeHTML(entry.name || eMssv)}${isMe ? ' <span class="text-[10px] text-accent">(Bạn)</span>' : ''}</span>
            ${rankDeltaHtml}
          </div>
          ${Number(entry.streak) >= 2 ? `<div class="text-[10px] text-amber-400 font-mono">🔥 Chuỗi ${Number(entry.streak)}</div>` : ''}
        </div>
        <div class="flex flex-col items-end shrink-0">
          <div class="font-mono font-bold text-accent leading-tight" ${scoreDelta > 0 ? `data-arena-count-from="${prevScore}" data-arena-count-to="${scoreNum}"` : ''}>${scoreNum}</div>
          ${scoreDeltaHtml}
        </div>
      </div>
    `;
  };

  let myRankPinHtml = '';
  if (myRankIdx >= 0) {
    const me = sortedBoard[myRankIdx];
    const myRank = Number(me.rank) || (myRankIdx + 1);
    const myScore = Number(me.score) || 0;
    const myScoreDelta = Number(me.scoreDelta) || 0;
    const myRankDelta = Number(me.rankDelta) || 0;
    const myPrevScore = Number.isFinite(Number(me.prevScore)) ? Number(me.prevScore) : myScore;
    const above = myRankIdx > 0 ? sortedBoard[myRankIdx - 1] : null;
    const gapPts = above ? Math.max(0, (Number(above.score) || 0) - myScore) : 0;
    const gapText = myRank === 1
      ? '👑 Đang dẫn đầu lớp!'
      : `Kém hạng #${myRank - 1} đúng ${gapPts}đ`;
    myRankPinHtml = `
      <div class="bht-arena-my-rank-pin px-2.5 py-2 rounded-xl border border-accent/55 bg-accent/15 text-xs flex items-center justify-between gap-2 ${myRankDelta > 0 ? 'bht-arena-lb-climbed' : ''}">
        <div class="min-w-0">
          <div class="font-mono font-extrabold text-accent flex items-center gap-1.5 flex-wrap">
            <span>Vị trí của bạn: #${myRank} / ${totalBoard}</span>
            ${myRankDelta > 0 ? `<span class="bht-arena-rank-up px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px]">▲ +${myRankDelta} hạng</span>` : ''}
          </div>
          <div class="text-[10px] opacity-85 truncate">${escapeHTML(gapText)}</div>
        </div>
        <div class="flex flex-col items-end shrink-0">
          <div class="font-mono font-black text-sm text-accent leading-tight"><span ${myScoreDelta > 0 ? `data-arena-count-from="${myPrevScore}" data-arena-count-to="${myScore}"` : ''}>${myScore}</span>đ</div>
          ${myScoreDelta > 0 ? `<span class="bht-arena-delta-pts text-[10px] font-mono font-extrabold text-emerald-400">+${myScoreDelta}đ</span>` : ''}
        </div>
      </div>
    `;
  }

  let sidebarRowsHtml = '<p class="text-xs opacity-70 text-center py-6">Chưa có sinh viên nào vào lớp.</p>';
  if (totalBoard > 0) {
    if (totalBoard <= 50) {
      sidebarRowsHtml = sortedBoard.map((entry, idx) => renderSidebarRow(entry, idx)).join('');
    } else {
      // > 50 SV: Render Top 20 + nhóm lân cận quanh bản thân để DOM nhẹ và luôn rõ hạng
      const top20Html = sortedBoard.slice(0, 20).map((entry, idx) => renderSidebarRow(entry, idx)).join('');
      let aroundMeHtml = '';
      if (myRankIdx >= 20) {
        const startIdx = Math.max(20, myRankIdx - 1);
        const endIdx = Math.min(totalBoard - 1, myRankIdx + 1);
        const slice = [];
        for (let i = startIdx; i <= endIdx; i++) {
          slice.push(renderSidebarRow(sortedBoard[i], i));
        }
        aroundMeHtml = `
          <div class="text-[10px] font-mono text-center opacity-65 py-1">••• Khu vực quanh bạn (#${myRankIdx + 1}/${totalBoard}) •••</div>
          ${slice.join('')}
        `;
      } else {
        aroundMeHtml = `<div class="text-[10px] font-mono text-center opacity-65 py-1">Đang hiển thị Top 20 / ${totalBoard} SV</div>`;
      }
      sidebarRowsHtml = `${top20Html}${aroundMeHtml}`;
    }
  }

  const lockedCount = Number.isFinite(Number(answeredCount))
    ? Number(answeredCount)
    : Object.keys(answeredMap || {}).length;

  const isFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenElement);

  const mcGreetingHudHtml = status === 'LOBBY'
    ? `
      <div class="bht-arena-mc-greeting-card bht-arena-dock-collapsible">
        <div class="shrink-0">${renderPandaTeacherSvg('idle', { size: 36 })}</div>
        <div class="min-w-0 text-xs leading-snug">
          <div class="font-bold text-accent flex items-center gap-1 flex-wrap">
            <span>MC Thầy Gấu CLB</span>
            <span class="text-[10px] font-mono opacity-70">• ${participants.length}/${seatCount} chỗ</span>
          </div>
          <p class="opacity-85">
            ${safeRole === 'admin'
              ? 'Chào cả lớp! Kéo sàn để xem chỗ ngồi hoặc bấm Bắt đầu.'
              : 'Kéo sàn để dạo quanh lớp, chạm bàn trống để đổi chỗ ngồi!'}
          </p>
        </div>
      </div>
    `
    : '';

  const hasControlsPanel = Boolean(mcGreetingHudHtml || bottomSlotHtml);

  const isZoomOverlayActive = Boolean(config.isProjectorZoomed) || (status === 'REVEAL' && Boolean(config.showQuestionFocusInReveal));
  const questionFocusHtml = (status === 'QUESTION' || (status === 'REVEAL' && Boolean(config.showQuestionFocusInReveal)))
    ? renderQuestionFocusOverlay(config, safeRole, lockedCount, participants.length)
    : (Boolean(config.isProjectorZoomed)
      ? `
        <div class="bht-arena-question-focus-wrap">
          <section class="bht-arena-question-focus ${config.skipFocusAnimation ? 'is-no-anim' : ''} bht-arena-hud-glass" data-arena-no-pan="true" aria-label="Khung bục chiếu phóng to">
            ${renderBlackboardContent(config, { isZoomOverlay: true })}
          </section>
        </div>
      `
      : '');

  const mcActionBannerHtml = (mcActionBanner && (mcActionBanner.title || mcActionBanner.text))
    ? `
      <div class="bht-arena-mc-action-banner bht-arena-hud-glass" data-arena-no-pan="true" role="status">
        <div class="shrink-0">${renderPandaTeacherSvg(teacherMood, { size: 40 })}</div>
        <div class="min-w-0 text-xs leading-snug">
          ${mcActionBanner.title ? `<div class="font-extrabold text-sky-400">${escapeHTML(mcActionBanner.title)}</div>` : ''}
          ${mcActionBanner.text ? `<div class="opacity-95 line-clamp-2">${escapeHTML(mcActionBanner.text)}</div>` : ''}
        </div>
      </div>
    `
    : '';

  // Không hiển thị khung toast/popup BXH giữa màn hình gây giật lag;
  // thay vào đó tự mở chính Sidebar BXH bên phải kèm huy hiệu đếm ngược nhẹ
  const autoLbActive = Boolean(leaderboardOverlay && leaderboardOverlay.visible);
  const effectiveLeaderboardOpen = isLeaderboardOpen || autoLbActive;
  const autoLbSec = autoLbActive ? Math.max(0, Number(leaderboardOverlay.remainingSec) || 0) : 0;

  const shellClasses = [
    'bht-arena-shell',
    safeRole === 'admin' ? 'z-[60] bg-[#0E1110] text-[#F3F1EC]' : 'z-[55] bg-canvas text-ink',
    `is-phase-${String(status).toLowerCase()}`,
    is25D ? 'is-25d' : 'is-2d-flat',
    effectiveLeaderboardOpen ? 'is-leaderboard-open' : '',
    isControlsOpen ? 'is-controls-open' : '',
    isQuestionPeek ? 'is-question-peek' : '',
    isZoomOverlayActive ? 'is-projector-zoomed' : '',
    isUrgent5s ? 'is-urgent-5s' : '',
    safeTeamMode !== 'off' ? 'has-team-mode' : ''
  ].filter(Boolean).join(' ');

  const teamBattleBarHtml = safeTeamMode !== 'off'
    ? renderArenaTeamBattleBar(participants, safeTeamMode, currentMssv)
    : '';

  const gridFoliageSvg = `
    <svg viewBox="0 0 44 260" width="44" height="260" class="bht-vnuf2-grid-tree-svg" aria-hidden="true">
      <rect x="19" y="42" width="6" height="24" rx="2" fill="#78350f"/>
      <circle cx="22" cy="30" r="18" fill="#15803d"/>
      <circle cx="13" cy="38" r="11" fill="#16a34a"/>
      <circle cx="31" cy="38" r="10" fill="#22c55e"/>
      <rect x="19" y="136" width="6" height="24" rx="2" fill="#78350f"/>
      <polygon points="22,94 6,138 38,138" fill="#0f6256"/>
      <polygon points="22,110 9,144 35,144" fill="#15803d"/>
      <rect x="19" y="222" width="6" height="24" rx="2" fill="#78350f"/>
      <circle cx="22" cy="212" r="16" fill="#166534"/>
      <circle cx="14" cy="219" r="10" fill="#16a34a"/>
      <circle cx="30" cy="218" r="9" fill="#4ade80"/>
    </svg>
  `;

  return `
    <div class="${shellClasses}" data-arena-shell="${safeRole}" data-arena-theme="${escapeHTML(resolvedTheme)}">
      <!-- 1. LAYER NỀN: CAMERA GIẢNG ĐƯỜNG 2.5D (100vw × 100vh) -->
      <div data-arena-viewport="${safeRole}" class="bht-arena-viewport">
        <div data-arena-stage="${safeRole}" class="bht-arena-stage">
          <div class="bht-hall-perspective">
            <div class="bht-hall-floor">
              ${resolvedTheme !== 'esport' ? renderGoldenLeavesLayer(resolvedTheme === 'birthday_2512' ? 9 : 5) : ''}
              ${bdayDecor ? bdayDecor.topLightsHtml : ''}
              ${renderVnuf2CampusBackdropSvg()}
              <!-- Bục giảng & Màn hình máy chiếu trung tâm -->
              <div class="bht-hall-stage-front">
                <div class="flex items-end justify-center gap-2 shrink-0">
                  ${renderVnuf2PodiumPlantSvg()}
                  <div class="flex flex-col items-center justify-center gap-1.5 relative">
                    <span class="bht-mc-urgent-badge" aria-live="polite">⏱ 5 giây cuối!</span>
                    ${renderPandaTeacherSvg(teacherMood, { size: 92, theme: resolvedTheme })}
                    <span class="px-2.5 py-0.5 rounded-full bg-accent/15 border border-accent/35 text-[10px] font-mono font-bold text-accent">
                      ${safeRole === 'admin' ? 'MC • Thầy Gấu CLB' : 'MC Thầy Gấu'}
                    </span>
                  </div>
                </div>
                ${renderBlackboardContent(config, { theme: resolvedTheme })}
              </div>

              ${status === 'PODIUM' ? `
                <section class="bht-floor-podium-zone relative" aria-label="Bục trao giải 3 cấp trước lớp">
                  ${bdayDecor ? bdayDecor.podiumConfettiHtml : ''}
                  ${renderArenaPodiumStage(sortedBoard, currentMssv, podiumAwards, { theme: resolvedTheme })}
                </section>
              ` : ''}

              <!-- 3 Dãy bàn × 2 cột tách nhau bởi 2 lối đi + hàng cây xanh VNUF2 hai bên lưới -->
              <div class="bht-hall-seating-wrap">
                <div class="bht-vnuf2-grid-foliage bht-vnuf2-grid-foliage-left" aria-hidden="true">${gridFoliageSvg}</div>
                <div class="bht-hall-seating">
                  ${rowsHtml}
                </div>
                <div class="bht-vnuf2-grid-foliage bht-vnuf2-grid-foliage-right" aria-hidden="true">${gridFoliageSvg}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. LỚP LÀM DỊU NỀN KHI ĐANG THI CÂU HỎI -->
      <div class="bht-arena-dim-scrim" aria-hidden="true"></div>

      <!-- 2b. THẺ PHÓNG TO THÔNG TIN & AVATAR THÍ SINH (TỈ LỆ 1:1 KHÔNG BỊ THU NHỎ THEO CAMERA) -->
      <div class="bht-arena-seat-inspector" data-arena-inspector="${safeRole}" aria-hidden="true"></div>

      <!-- 3. TOP FLOATING GLASS HUD -->
      <header class="bht-arena-hud-top bht-arena-hud-glass" data-arena-no-pan="true">
        <div class="bht-arena-hud-top-main">
          ${topActionsHtml || `
            <div class="flex items-center gap-2">
              <span class="font-bold text-sm">${escapeHTML(roomTitle)}</span>
              <span class="text-xs font-mono opacity-70">${participants.length}/${seatCount} chỗ</span>
            </div>
          `}
        </div>
        <div class="bht-arena-hud-top-utils">
          ${hasControlsPanel ? `
            <button
              type="button"
              data-action="arena-toggle-controls"
              data-arena-role="${safeRole}"
              class="hidden lg:inline-flex bht-btn bht-btn-ghost bht-btn-xs px-2.5 py-1.5 rounded-xl border border-hairline/50 items-center gap-1.5 font-mono text-xs"
              title="Thu gọn / Mở rộng Bảng điều khiển & Kết quả"
            >
              <i class="fa-solid fa-sliders text-accent"></i>
              <span>Bảng ĐK</span>
            </button>
          ` : ''}
          <button
            type="button"
            data-action="arena-toggle-leaderboard"
            data-arena-role="${safeRole}"
            class="bht-btn bht-btn-ghost bht-btn-xs px-2.5 py-1.5 rounded-xl border border-hairline/50 flex items-center gap-1.5 font-mono text-xs"
            title="Thu gọn / Mở rộng Bảng Xếp Hạng"
          >
            <i class="fa-solid fa-ranking-star text-amber-400"></i>
            <span class="hidden sm:inline">BXH</span>
            <span class="px-1.5 py-0.2 rounded-md bg-accent/20 text-accent text-[10px] font-bold">${sortedBoard.length}</span>
          </button>
          <button
            type="button"
            data-action="arena-toggle-fullscreen"
            data-arena-role="${safeRole}"
            class="bht-btn bht-btn-ghost bht-btn-xs px-2.5 py-1.5 rounded-xl border border-hairline/50 flex items-center gap-1.5 font-mono text-xs"
            title="Toàn màn hình hội trường"
          >
            <i class="fa-solid ${isFullscreen ? 'fa-compress' : 'fa-expand'}"></i>
            <span class="hidden md:inline">${isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>
        </div>
      </header>

      <!-- 3b. TEAM BATTLE SCORE BAR (khi bật chế độ 2 Đội hoặc 3 Dãy bàn) -->
      ${teamBattleBarHtml}

      <!-- 4. BONG BÓNG HÀNH ĐỘNG MC -->
      ${mcActionBannerHtml}

      <!-- 5. FLOATING RIGHT HUD: BẢNG XẾP HẠNG THU GỌN ĐƯỢC (TỰ MỞ 12s SAU REVEAL) -->
      <aside class="bht-arena-hud-leaderboard bht-arena-hud-glass" data-arena-no-pan="true" aria-label="Bảng xếp hạng">
        <div class="flex items-center justify-between border-b border-hairline/40 pb-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <h4 class="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shrink-0">
              <i class="fa-solid fa-ranking-star text-amber-400"></i>
              <span>Bảng Xếp Hạng</span>
            </h4>
            <span
              data-arena-lb-countdown="${safeRole}"
              class="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-400 font-mono text-[10px] font-bold ${autoLbActive ? '' : 'hidden'}"
            >${autoLbActive ? `${autoLbSec}s` : ''}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-[11px] font-mono opacity-75">${sortedBoard.length} SV</span>
            <button
              type="button"
              data-action="arena-toggle-leaderboard"
              data-arena-role="${safeRole}"
              class="p-1 rounded-lg hover:bg-white/10 opacity-75 hover:opacity-100"
              title="Thu gọn Bảng Xếp Hạng"
            >
              <i class="fa-solid fa-angles-right text-xs"></i>
            </button>
          </div>
        </div>
        ${myRankPinHtml}
        <div class="bht-arena-hud-leaderboard-list space-y-1.5">
          ${sidebarRowsHtml}
        </div>
      </aside>

      <!-- 6. KHUNG CÂU HỎI NỔI TRUNG TÂM (PHA ĐANG THI) -->
      ${questionFocusHtml}

      <!-- 7. LEFT SIDE-RAIL (DESKTOP) / BOTTOM DOCK (MOBILE): ĐIỀU KHIỂN & KẾT QUẢ PHA THI -->
      ${hasControlsPanel ? `
        <aside class="bht-arena-hud-controls bht-arena-hud-glass" data-arena-no-pan="true" aria-label="Bảng điều khiển và kết quả">
          <div class="flex lg:hidden items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-hairline/30">
            <span class="text-[11px] font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
              <i class="fa-solid fa-sliders"></i>
              <span>${safeRole === 'admin' ? 'Điều Khiển MC' : 'Bảng Tham Gia'}</span>
            </span>
            <button
              type="button"
              data-action="arena-toggle-controls"
              data-arena-role="${safeRole}"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent/15 text-accent text-[11px] font-bold border border-accent/30"
            >
              <span class="bht-dock-label-open inline-flex items-center gap-1"><i class="fa-solid fa-chevron-down text-[10px]"></i> Thu nhỏ</span>
              <span class="bht-dock-label-closed inline-flex items-center gap-1"><i class="fa-solid fa-chevron-up text-[10px]"></i> ${safeRole === 'admin' ? 'Mở điều khiển' : 'Mở chọn chỗ & linh vật'}</span>
            </button>
          </div>
          <div class="hidden lg:flex items-center justify-between border-b border-hairline/40 pb-2 mb-2">
            <h4 class="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <i class="fa-solid fa-sliders text-accent"></i>
              <span>${safeRole === 'admin' ? 'Điều Khiển MC' : 'Trạng Thái & Kết Quả'}</span>
            </h4>
            <button
              type="button"
              data-action="arena-toggle-controls"
              data-arena-role="${safeRole}"
              class="p-1 rounded-lg hover:bg-white/10 opacity-75 hover:opacity-100"
              title="Thu gọn Bảng điều khiển"
            >
              <i class="fa-solid fa-angles-left text-xs"></i>
            </button>
          </div>
          <div class="space-y-2.5">
            ${mcGreetingHudHtml}
            ${bottomSlotHtml}
          </div>
        </aside>
        <button
          type="button"
          data-action="arena-toggle-controls"
          data-arena-role="${safeRole}"
          data-arena-no-pan="true"
          class="bht-arena-controls-reopen bht-arena-hud-glass hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold text-accent hover:bg-accent/15"
          title="Mở lại Bảng điều khiển"
        >
          <i class="fa-solid fa-angles-right text-xs"></i>
          <span>${safeRole === 'admin' ? 'Điều khiển MC' : 'Trạng thái'}</span>
        </button>
      ` : ''}

      <!-- 8. BOTTOM-LEFT FLOATING CAMERA PILL -->
      <footer class="bht-arena-hud-bottom-wrap ${hasControlsPanel ? 'has-controls-panel' : ''}" data-arena-no-pan="true">
        <div class="bht-arena-camera-pill bht-arena-hud-glass" aria-label="Điều khiển camera giảng đường">
          <button
            type="button"
            data-action="arena-camera-zoom-out"
            data-arena-role="${safeRole}"
            class="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-xs font-bold"
            title="Thu nhỏ (-)"
          >
            <i class="fa-solid fa-minus text-[10px]"></i>
          </button>
          <button
            type="button"
            data-action="arena-camera-fit"
            data-arena-role="${safeRole}"
            class="px-2.5 h-7 rounded-full hover:bg-white/10 text-[11px] font-mono font-semibold flex items-center gap-1"
            title="Thu vừa toàn cảnh giảng đường"
          >
            <i class="fa-solid fa-maximize text-[10px] text-accent"></i>
            <span>Toàn cảnh</span>
            <span data-arena-zoom-label="${safeRole}" class="opacity-75">${zoomPct}%</span>
          </button>
          <button
            type="button"
            data-action="arena-camera-zoom-in"
            data-arena-role="${safeRole}"
            class="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-xs font-bold"
            title="Phóng to (+)"
          >
            <i class="fa-solid fa-plus text-[10px]"></i>
          </button>
          <span class="w-px h-4 bg-white/15 mx-0.5"></span>
          <button
            type="button"
            data-action="arena-toggle-perspective"
            data-arena-role="${safeRole}"
            class="px-2.5 h-7 rounded-full bg-accent/15 text-accent border border-accent/35 text-[11px] font-mono font-bold flex items-center gap-1 hover:bg-accent/25"
            title="Chuyển góc nhìn 2.5D / Chế độ Mượt 2D (tối ưu máy yếu)"
          >
            <i class="fa-solid fa-cube text-[10px]"></i>
            <span data-arena-perspective-label="${safeRole}">${is25D ? '2.5D' : '2D Mượt'}</span>
          </button>
        </div>
      </footer>
    </div>
  `;
}
