/**
 * TEMPLATES PHÂN HỆ QUẢN LÝ SỰ KIỆN & GỬI EMAIL (CAMPAIGN & MAILER STUDIO)
 * Phụ trách:
 * 1. Khung chọn sự kiện & lập lịch tự động (Schedule Setup)
 * 2. Trình soạn thảo thư & xem trước trực quan (Email Live Preview)
 * 3. Thống kê & phát gửi thư hàng loạt (Bulk Dispatch Queue)
 */

import { escapeHTML, sanitizeUrl, formatForDateTimeLocal } from '../../utils/dom.js';

/**
 * Chuẩn hóa bản ghi chiến dịch từ lược đồ Supabase v2.2 (campaign_id, title, start_date, end_date, is_active, config)
 * @param {Object} c Bản ghi chiến dịch
 * @returns {Object}
 */
function normalizeCampaignView(c = {}) {
  const cfg = (c && typeof c.config === 'object' && c.config !== null) ? c.config : {};
  const cid = c.campaign_id || '';
  const isBirthday2512 = cid === 'BIRTHDAY_2512';
  return {
    campaign_id: cid,
    title: c.title || '',
    start_date: c.start_date || '',
    end_date: c.end_date || '',
    is_active: Boolean(c.is_active),
    config: cfg,
    subtitle: cfg.subtitle || c.subtitle || '',
    target_audience: cfg.target_audience || c.target_audience || 'all',
    icon: isBirthday2512 ? '' : (cfg.icon || c.icon || '🎁'),
    icon_html: isBirthday2512 ? '<i class="fa-solid fa-cake-candles text-amber-600 dark:text-amber-400"></i>' : (cfg.icon_html || c.icon_html || ''),
    email_subject: cfg.email_subject || c.email_subject || '',
    email_template: cfg.email_template || c.email_template || '',
    web_link: cfg.web_link || c.web_link || '',
    greeting: cfg.greeting || c.greeting || '',
    gifts: Array.isArray(cfg.gifts) ? cfg.gifts : (Array.isArray(c.gifts) ? c.gifts : [])
  };
}

function renderCampaignIconMarkup(camp) {
  if (camp && camp.campaign_id === 'BIRTHDAY_2512') {
    return '<i class="fa-solid fa-cake-candles text-amber-600 dark:text-amber-400"></i>';
  }
  return escapeHTML((camp && camp.icon) || '');
}

const BIRTHDAY_LIVE_STATUS_META = {
  closed: {
    label: 'Đang đóng',
    badgeClass: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/25',
    icon: 'fa-solid fa-lock'
  },
  open_wishes: {
    label: 'Đang mở nhận lời chúc',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    icon: 'fa-solid fa-envelope-open-text'
  },
  lighting: {
    label: 'Đang thắp nến',
    badgeClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/35',
    icon: 'fa-solid fa-fire-flame-curved'
  },
  blow_countdown: {
    label: 'Đếm ngược thổi nến',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    icon: 'fa-solid fa-wind'
  },
  celebration: {
    label: 'Pháo hoa chúc mừng',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    icon: 'fa-solid fa-wand-magic-sparkles'
  }
};

function renderBirthdayLiveAdminControlBlock(birthdayLiveState = null) {
  const rawStatus = String((birthdayLiveState && birthdayLiveState.room_status) || 'closed').trim().toLowerCase();
  const statusKey = BIRTHDAY_LIVE_STATUS_META[rawStatus] ? rawStatus : 'closed';
  const meta = BIRTHDAY_LIVE_STATUS_META[statusKey];
  const isLiveOpen = statusKey !== 'closed';

  return `
    <div id="admin-birthday-live-control" class="bht-card bday-admin-live-card p-5 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-rose-900/5 to-amber-500/5 shadow-xs space-y-4">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="space-y-1.5 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              <i class="fa-solid fa-fire-flame-curved text-[11px]"></i>
              <span>Nghi Thức Trực Tuyến · Lớp 2</span>
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${meta.badgeClass}">
              ${isLiveOpen ? '<span class="bday-live-dot" aria-hidden="true"></span>' : `<i class="${meta.icon} text-[10px]"></i>`}
              <span>${escapeHTML(meta.label)}</span>
              <span class="font-mono text-[10px] opacity-80">(${escapeHTML(statusKey)})</span>
            </span>
          </div>
          <h4 class="bht-heading-serif text-base sm:text-lg font-bold text-ink">
            Phòng Nghi Thức Thắp &amp; Thổi Nến Live (Lớp 2)
          </h4>
          <p class="text-xs text-ink-muted leading-relaxed max-w-2xl">
            Điều khiển độc lập với trạng thái Bật Chiến Dịch Lớp 1. Mở phòng để thành viên gửi lời chúc, thắp nến trên bánh kem 3 tầng và đồng bộ màn chiếu giảng đường 25/12.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-action="toggle-birthday-live-room"
            data-current-status="${escapeHTML(statusKey)}"
            class="bht-btn ${isLiveOpen ? 'bht-btn-secondary border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10' : 'bht-btn-primary bg-gradient-to-r from-amber-600 to-rose-800 hover:from-amber-500 hover:to-rose-700 text-white border-0'} text-xs font-bold py-2.5 px-4 shadow-sm"
          >
            <i class="fa-solid ${isLiveOpen ? 'fa-power-off' : 'fa-fire-flame-curved'} mr-1.5"></i>
            <span>${isLiveOpen ? 'Đóng Phòng Live' : 'Mở Phòng Thắp Nến Live'}</span>
          </button>

          <button
            type="button"
            data-action="open-birthday-projector"
            class="bht-btn bht-btn-secondary border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 text-xs font-bold py-2.5 px-4 shadow-xs"
            title="Mở giao diện Màn Chiếu Giảng Đường 25/12 toàn màn hình"
          >
            <i class="fa-solid fa-display mr-1.5"></i>
            <span>Mở Màn Chiếu 25/12</span>
          </button>

          <button
            type="button"
            data-action="reset-birthday-live-room"
            class="bht-btn bht-btn-secondary border-hairline text-ink-muted hover:text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/5 text-xs font-semibold py-2.5 px-3.5 shadow-xs"
            title="Xóa toàn bộ lời chúc, nến và đưa Phòng Live về chặng mở đầu để test lại"
          >
            <i class="fa-solid fa-rotate-left mr-1.5"></i>
            <span>Reset Phòng Live</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render toàn bộ nội dung của Tab Sự kiện & Email trên Admin Portal
 * @param {Object} data Dữ liệu sự kiện, thành viên và cấu hình (Supabase v2.2 snake_case)
 * @returns {string} Chuỗi HTML
 */
function renderBirthdayGuestInvitesBlock(guestInvites = []) {
  const list = Array.isArray(guestInvites) ? guestInvites : [];
  const rowsHtml = list.length === 0
    ? '<p class="text-xs text-ink-muted py-3 text-center">Chưa có mã mời nào. Hãy tạo mã riêng cho Thầy Cô hoặc mã phát sinh cho khách vãng lai.</p>'
    : list.map((inv) => {
        const isMulti = Boolean(inv.is_multi_use);
        const isRevoked = Boolean(inv.is_revoked);
        const isTeacher = inv.participant_role === 'teacher';
        const used = Number(inv.used_count || 0);
        const max = Number(inv.max_uses || 1);
        const modeBadge = isMulti
          ? `<span class="bht-badge bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px]">Phát sinh (${used}/${max})</span>`
          : `<span class="bht-badge ${isTeacher ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'} text-[10px]">${escapeHTML(inv.guest_title || 'Khách mời')}</span>`;
        const statusBadge = isRevoked
          ? '<span class="bht-badge bg-err/15 text-err text-[10px]">Đã thu hồi</span>'
          : (used > 0
            ? '<span class="bht-badge bg-ok/15 text-ok text-[10px]">Đã tham gia</span>'
            : '<span class="bht-badge bg-subtle text-ink-muted text-[10px]">Chưa vào</span>');

        return `
          <div class="p-3 rounded-xl border ${isRevoked ? 'border-err/30 bg-err/5 opacity-75' : 'border-hairline bg-canvas/50'} flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <code class="px-2 py-0.5 rounded bg-surface border border-hairline font-mono text-xs font-bold text-ink select-all">${escapeHTML(inv.invite_code)}</code>
                ${modeBadge}
                ${statusBadge}
              </div>
              <p class="text-xs font-semibold text-ink truncate">
                ${escapeHTML(inv.full_name || 'Khách mời')}
                ${inv.organization ? `<span class="font-normal text-ink-muted"> · ${escapeHTML(inv.organization)}</span>` : ''}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              <button type="button" data-action="admin-copy-guest-invite" data-code="${escapeHTML(inv.invite_code)}" class="bht-btn bht-btn-secondary bht-btn-xs text-[11px] px-2.5 py-1" title="Copy link mời riêng">
                <i class="fa-regular fa-copy mr-1"></i>Link
              </button>
              <button type="button" data-action="admin-qr-guest-invite" data-code="${escapeHTML(inv.invite_code)}" data-name="${escapeHTML(inv.full_name || '')}" data-title="${escapeHTML(inv.guest_title || '')}" class="bht-btn bht-btn-secondary bht-btn-xs text-[11px] px-2.5 py-1" title="Xem mã QR riêng">
                <i class="fa-solid fa-qrcode mr-1"></i>QR
              </button>
              <button type="button" data-action="admin-regen-guest-invite" data-id="${escapeHTML(String(inv.id))}" class="bht-btn bht-btn-secondary bht-btn-xs text-[11px] px-2 py-1" title="Đổi mã mới nếu lỡ lộ">
                <i class="fa-solid fa-rotate"></i>
              </button>
              <button type="button" data-action="admin-revoke-guest-invite" data-id="${escapeHTML(String(inv.id))}" class="bht-btn bht-btn-secondary bht-btn-xs text-[11px] px-2 py-1 ${isRevoked ? 'text-ok' : 'text-warn'}" title="${isRevoked ? 'Mở lại mã' : 'Thu hồi mã'}">
                <i class="fa-solid ${isRevoked ? 'fa-unlock' : 'fa-ban'}"></i>
              </button>
              <button type="button" data-action="admin-delete-guest-invite" data-id="${escapeHTML(String(inv.id))}" class="bht-btn bht-btn-secondary bht-btn-xs text-[11px] px-2 py-1 text-err" title="Xóa mã mời">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');

  return `
    <div class="bht-card p-5 bg-surface border border-hairline rounded-2xl space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-hairline">
        <div>
          <div class="flex items-center gap-2">
            <i class="fa-solid fa-user-tie text-amber-600 dark:text-amber-400"></i>
            <h4 class="font-bold text-sm text-ink uppercase tracking-wider">Mã Mời Thầy Cô &amp; Khách Mời 25/12 (${list.length})</h4>
          </div>
          <p class="text-[11px] text-ink-muted mt-0.5">Mã được bảo mật ở máy chủ (chỉ Admin xem được). Tạo mã riêng 1-1 cho Thầy Cô hoặc mã phát sinh cho khách vãng lai.</p>
        </div>
      </div>

      <form id="form-admin-create-guest-invite" data-action="admin-create-guest-invite" novalidate class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-subtle/60 p-3.5 rounded-xl border border-hairline">
        <div class="sm:col-span-3">
          <label for="guest-invite-mode" class="bht-label text-[11px]">Loại mã mời</label>
          <select id="guest-invite-mode" class="bht-select text-xs h-9">
            <option value="personal_teacher">Thầy / Cô (1-1)</option>
            <option value="personal_guest">Khách mời (1-1)</option>
            <option value="walkin_multi">Khách phát sinh (nhiều người)</option>
          </select>
        </div>
        <div class="sm:col-span-3">
          <label for="guest-invite-name" class="bht-label text-[11px]">Họ tên / Nhãn mã</label>
          <input type="text" id="guest-invite-name" required maxlength="80" placeholder="VD: Cô Nguyễn Thị A" class="bht-input text-xs h-9">
        </div>
        <div class="sm:col-span-2">
          <label for="guest-invite-title" class="bht-label text-[11px]">Danh xưng</label>
          <select id="guest-invite-title" class="bht-select text-xs h-9">
            <option value="Thầy">Thầy</option>
            <option value="Cô">Cô</option>
            <option value="Giảng viên">Giảng viên</option>
            <option value="Khách mời" selected>Khách mời</option>
            <option value="Cựu thành viên">Cựu thành viên</option>
          </select>
        </div>
        <div class="sm:col-span-2">
          <label for="guest-invite-org" class="bht-label text-[11px]">Đơn vị / Lượt tối đa</label>
          <input type="text" id="guest-invite-org" maxlength="80" placeholder="Khoa CNTT (hoặc 30)" class="bht-input text-xs h-9">
        </div>
        <div class="sm:col-span-2">
          <button type="submit" id="btn-create-guest-invite" class="bht-btn bht-btn-primary text-xs w-full h-9 justify-center font-bold">
            <i class="fa-solid fa-plus mr-1"></i>Tạo mã
          </button>
        </div>
      </form>

      <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
        ${rowsHtml}
      </div>
    </div>
  `;
}

export function renderAdminCampaignTabContent(data = {}) {
  const {
    campaigns = [],
    activeCampaignId = '',
    selectedCampaignId = activeCampaignId,
    members = [],
    lastDispatch = null,
    selectedMssvs = null,
    memberGifts = [],
    activeSubTab = 'campaigns',
    privilegeBoxConfig = null,
    giftFilterStatus = 'ALL',
    giftSearchKeyword = '',
    birthdayLiveState = null,
    birthdayGuestInvites = []
  } = data;

  const normalizedCampaigns = (campaigns || []).map(normalizeCampaignView);

  const defaultCamp = normalizeCampaignView({
    campaign_id: 'OCT20',
    title: 'Hộp Quà 20/10 · Tôn Vinh Nữ Sinh VNUF2',
    start_date: '2026-10-20T00:00',
    end_date: '2026-10-21T23:59',
    is_active: true,
    config: {
      subtitle: 'Dành riêng cho bóng hồng công nghệ VNUF2',
      target_audience: 'female',
      icon: '🌸',
      email_subject: '[VNUF2-ITC] Thân chúc bạn ngày 20/10 rực rỡ & Món quà học thuật đặc biệt 🌸',
      email_template: 'Thân gửi {HoTen} (MSSV: {MSSV}),\n\nNhân ngày 20/10, Ban Học Thuật thân chúc bạn luôn xinh đẹp, tự tin và ngập tràn niềm vui!\n\nBan gửi tặng riêng bạn: {TenQua}\nMã voucher: {MaVoucher}\n\nĐăng nhập cổng {LinkWeb} để mở quà nhé!',
      gifts: []
    }
  });

  const activeCampFromRows = normalizedCampaigns.find(c => c.is_active);
  const resolvedActiveId = activeCampaignId || (activeCampFromRows ? activeCampFromRows.campaign_id : 'NONE');
  const resolvedSelectedId = selectedCampaignId || (resolvedActiveId !== 'NONE' ? resolvedActiveId : (normalizedCampaigns[0]?.campaign_id || 'OCT20'));

  const currentCamp = normalizedCampaigns.find(c => c.campaign_id === resolvedSelectedId)
    || normalizedCampaigns[0]
    || defaultCamp;

  const isCurrentActive = (resolvedActiveId !== 'NONE' && currentCamp.campaign_id === resolvedActiveId);

  const defaultEmailTemplate = `Thân gửi {HoTen} (MSSV: {MSSV}),

Nhân dịp {TenSuKien}, Ban Học Thuật - CLB Tin học VNUF2 thân chúc bạn luôn tràn đầy niềm vui, sức khỏe và đạt nhiều kết quả học tập xuất sắc!

🎁 Ban gửi tặng riêng bạn một Hộp Quà May Mắn Bí Ẩn trên Cổng Học Thuật. Bên trong chứa những đặc quyền học thuật và phần quà bất ngờ dành riêng cho bạn đang chờ tự tay khám phá!

👉 Hãy truy cập ngay Cổng Quản Lý Học Thuật theo đường link dưới đây để tự tay bấm mở hộp quà nhé:
{LinkWeb}

Thân ái,
Ban Học Thuật - CLB Tin Học VNUF2`;

  // Hàm tự động làm sạch: loại bỏ mã HTML thô lọt vào ô soạn thảo
  const cleanEmailTemplate = (tpl) => {
    if (!tpl || typeof tpl !== 'string') return defaultEmailTemplate;
    const trimmed = tpl.trim();
    if (!trimmed || trimmed.includes('<div style=') || trimmed.includes('<h2 style=') || trimmed.includes('<blockquote')) {
      return defaultEmailTemplate;
    }
    return trimmed;
  };

  const emailTemplateToUse = cleanEmailTemplate(currentCamp.email_template);

  // Lọc danh sách thành viên theo target_audience của chiến dịch đang chọn
  const isFemaleTarget = (currentCamp.target_audience === 'female');
  const targetMembers = members.filter(m => {
    if (isFemaleTarget) {
      return String(m.gender || '').trim().toLowerCase() === 'female';
    }
    return true;
  });

  const validEmailMembers = targetMembers.filter(m => m.email && String(m.email).includes('@'));
  const missingEmailMembers = targetMembers.filter(m => !m.email || !String(m.email).includes('@'));

  // Quản lý tập hợp MSSV đã chọn gửi thư
  const selectedMssvsSet = new Set(
    selectedMssvs !== null
      ? selectedMssvs
      : validEmailMembers.map(m => m.mssv)
  );
  const selectedCount = validEmailMembers.filter(m => selectedMssvsSet.has(m.mssv)).length;
  const isAllSelected = (validEmailMembers.length > 0 && selectedCount === validEmailMembers.length);

  // Mẫu xem trước email dựa trên thành viên đầu tiên
  const sampleMember = validEmailMembers[0] || targetMembers[0] || {
    full_name: 'Nguyễn Thu Trang',
    mssv: '2251120002',
    email: 'thutrang.cntt@vnuf2.edu.vn'
  };

  const currentWebOrigin = (typeof window !== 'undefined' && window.location && window.location.origin) 
    ? (window.location.origin + window.location.pathname) 
    : 'https://vnuf2-itc.edu.vn/app';
  const webLink = currentCamp.web_link || currentWebOrigin;

  const previewSubject = (currentCamp.email_subject || `[VNUF2-ITC] Thân chúc bạn ngày ${currentCamp.title} & Món quà học thuật đặc biệt 🌸`)
    .replace(/\{HoTen\}|\{hoTen\}/gi, sampleMember.full_name || '')
    .replace(/\{MSSV\}|\{mssv\}/gi, sampleMember.mssv || '')
    .replace(/\{TenSuKien\}|\{tenChienDich\}/gi, currentCamp.title || '');

  // An toàn chống XSS: escape trước rồi mới định dạng các biến hệ thống
  const escapedBody = escapeHTML(emailTemplateToUse);
  const previewBodyFormatted = escapedBody
    .replace(/\{HoTen\}|\{hoTen\}/gi, `<strong>${escapeHTML(sampleMember.full_name || '')}</strong>`)
    .replace(/\{MSSV\}|\{mssv\}/gi, `<code class="font-mono text-accent font-semibold">${escapeHTML(sampleMember.mssv || '')}</code>`)
    .replace(/\{TenSuKien\}|\{tenChienDich\}/gi, `<strong>${escapeHTML(currentCamp.title || '')}</strong>`)
    .replace(/\{LinkWeb\}|\{linkWeb\}/gi, `<a href="${escapeHTML(sanitizeUrl(webLink))}" target="_blank" rel="noopener noreferrer" class="text-accent underline font-mono break-all">${escapeHTML(webLink)}</a>`)
    .replace(/\{loiChuc\}/gi, `<em>${escapeHTML(currentCamp.greeting || '')}</em>`)
    .replace(/\n/g, '<br>');

  return `
    <div class="space-y-6 animate-fade-in max-w-7xl mx-auto">

      <!-- SUB-TAB SWITCHER: KHO QUÀ & ĐẶC QUYỀN vs CHIẾN DỊCH LỄ HỘI -->
      <div class="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-subtle/80 border border-hairline w-fit">
        <button
          type="button"
          data-action="switch-admin-campaign-subtab"
          data-subtab="gifts"
          class="px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
            activeSubTab === 'gifts'
              ? 'bg-surface text-accent shadow-xs border border-hairline'
              : 'text-ink-muted hover:text-ink'
          }"
        >
          <i class="fa-solid fa-gift"></i>
          <span>Kho Quà & Đặc Quyền</span>
        </button>
        <button
          type="button"
          data-action="switch-admin-campaign-subtab"
          data-subtab="campaigns"
          class="px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
            activeSubTab !== 'gifts'
              ? 'bg-surface text-accent shadow-xs border border-hairline'
              : 'text-ink-muted hover:text-ink'
          }"
        >
          <i class="fa-solid fa-envelope-open-text"></i>
          <span>Chiến Dịch Lễ Hội & Gửi Mail</span>
        </button>
      </div>

      ${activeSubTab === 'gifts' ? renderAdminGiftManagementContent({
        privilegeBoxConfig,
        memberGifts,
        members,
        giftFilterStatus,
        giftSearchKeyword
      }) : `
      
      <!-- 1. HEADER SECTION -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-surface border border-hairline shadow-xs">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent-soft text-accent border border-accent/20">
              <i class="fa-solid fa-wand-magic-sparkles text-[11px]"></i>
              <span>Trung Tâm Chiến Dịch & Lễ Hội</span>
            </span>
            ${isCurrentActive ? `
              <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 animate-pulse">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>Đang Bật Trên Toàn Hệ Thống</span>
              </span>
            ` : (
              resolvedActiveId === 'NONE' ? `
                <span class="text-xs text-ink-muted font-mono">(Hệ thống đang ở giao diện thường)</span>
              ` : `
                <span class="text-xs text-ink-muted font-mono">(Chiến dịch đang chạy: ${escapeHTML(resolvedActiveId)})</span>
              `
            )}
          </div>
          <h2 class="bht-heading-serif text-xl sm:text-2xl font-bold text-ink">
            Quản Lý Sự Kiện & Gửi Thư Tự Động (Mailer Studio)
          </h2>
          <p class="text-xs sm:text-sm text-ink-muted max-w-3xl leading-relaxed">
            Thiết lập hiệu ứng lễ hội, cài đặt hẹn giờ kích hoạt tự động theo ngày/giờ và gửi thư chúc mừng kèm thẻ quà tặng độc quyền tới hộp thư sinh viên.
          </p>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button 
            type="button" 
            data-action="select-admin-campaign" 
            data-campaign-id="NONE" 
            class="bht-btn ${resolvedActiveId === 'NONE' ? 'bht-btn-secondary border-accent text-accent font-bold' : 'bht-btn-secondary text-ink-muted'} text-xs py-2 px-3.5"
            title="Đưa toàn bộ cổng về giao diện học thuật tiêu chuẩn"
          >
            <i class="fa-solid fa-power-off mr-1.5 text-xs"></i>
            <span>Tắt Sự Kiện</span>
          </button>
        </div>
      </div>

      <!-- 2. DANH SÁCH SỰ KIỆN MẪU (PRESET CARDS) -->
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-2">
            <i class="fa-solid fa-layer-group text-accent"></i>
            <span>1. Chọn Chiến Dịch Sự Kiện</span>
          </h3>
          <span class="text-xs text-ink-muted">Bấm vào thẻ để chọn và chỉnh sửa cấu hình</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          ${normalizedCampaigns.map(camp => {
            const isSelected = (camp.campaign_id === currentCamp.campaign_id);
            const isActiveSystem = (resolvedActiveId !== 'NONE' && (camp.campaign_id === resolvedActiveId || (!activeCampaignId && camp.is_active)));
            return `
              <div 
                data-action="select-admin-campaign" 
                data-campaign-id="${escapeHTML(camp.campaign_id)}" 
                class="bht-card p-4 rounded-xl cursor-pointer transition-all border relative overflow-hidden flex flex-col justify-between select-none ${
                  isSelected 
                    ? 'border-accent ring-2 ring-accent/30 bg-accent-soft/20 shadow-sm' 
                    : 'border-hairline hover:border-accent/40 hover:bg-subtle/50'
                }"
              >
                ${isActiveSystem ? `
                  <div class="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500 text-white shadow-xs">
                    Đang chạy
                  </div>
                ` : ''}

                <div class="space-y-2">
                  <div class="text-2xl">${renderCampaignIconMarkup(camp)}</div>
                  <div>
                    <h4 class="font-bold text-sm text-ink leading-snug">${escapeHTML(camp.title)}</h4>
                    <p class="text-xs text-ink-muted mt-0.5 line-clamp-2">${escapeHTML(camp.subtitle)}</p>
                  </div>
                </div>

                <div class="pt-3 mt-3 border-t border-hairline/60 flex items-center justify-between text-[11px]">
                  <span class="text-ink-faint font-mono uppercase">${escapeHTML(camp.campaign_id)}</span>
                  <span class="inline-flex items-center gap-1 font-semibold ${camp.target_audience === 'female' ? 'text-rose-500' : 'text-accent'}">
                    <i class="fa-solid ${camp.target_audience === 'female' ? 'fa-venus' : 'fa-users'} text-[10px]"></i>
                    <span>${camp.target_audience === 'female' ? 'Chỉ Nữ Sinh' : 'Toàn Bộ CLB'}</span>
                  </span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${currentCamp.campaign_id === 'BIRTHDAY_2512' ? renderBirthdayLiveAdminControlBlock(birthdayLiveState) : ''}
      ${currentCamp.campaign_id === 'BIRTHDAY_2512' ? renderBirthdayGuestInvitesBlock(birthdayGuestInvites) : ''}

      <!-- 3. KHUNG LẬP LỊCH & BỘ SOẠN THẢO THƯ (SCHEDULER & EMAIL STUDIO) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        <!-- CỘT TRÁI: FORM CẤU HÌNH & SOẠN THẢO THƯ (7 COLS) -->
        <div class="lg:col-span-7 space-y-5">
          
          <!-- KHỐI LẬP LỊCH (AUTO SCHEDULER) -->
          <div class="bht-card p-5 bg-surface border border-hairline rounded-2xl space-y-4">
            <div class="flex items-center justify-between pb-2 border-b border-hairline">
              <div class="flex items-center gap-2">
                <i class="fa-solid fa-clock text-accent"></i>
                <h4 class="font-bold text-sm text-ink uppercase tracking-wider">
                  2. Lịch Trình Tự Động: ${escapeHTML(currentCamp.title)}
                </h4>
              </div>
              <span class="text-xs text-ink-muted font-mono">${escapeHTML(currentCamp.campaign_id)}</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div class="space-y-1.5">
                <label for="admin-campaign-start-time" class="text-xs font-semibold text-ink flex items-center gap-1">
                  <span>Thời gian bắt đầu:</span>
                  <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="datetime-local" 
                  id="admin-campaign-start-time" 
                  value="${escapeHTML(formatForDateTimeLocal(currentCamp.start_date) || '2026-10-20T00:00')}"
                  class="bht-input w-full text-xs font-mono"
                >
              </div>

              <div class="space-y-1.5">
                <label for="admin-campaign-end-time" class="text-xs font-semibold text-ink flex items-center gap-1">
                  <span>Thời gian kết thúc:</span>
                  <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="datetime-local" 
                  id="admin-campaign-end-time" 
                  value="${escapeHTML(formatForDateTimeLocal(currentCamp.end_date) || '2026-10-21T23:59')}"
                  class="bht-input w-full text-xs font-mono"
                >
              </div>
            </div>

            <div class="space-y-1.5">
              <label for="admin-campaign-target-audience" class="text-xs font-semibold text-ink">
                Đối tượng hiển thị & nhận quà:
              </label>
              <select id="admin-campaign-target-audience" class="bht-select w-full text-xs">
                <option value="female" ${currentCamp.target_audience === 'female' ? 'selected' : ''}>Chỉ dành riêng cho thành viên Nữ (20/10, 8/3)</option>
                <option value="all" ${currentCamp.target_audience === 'all' ? 'selected' : ''}>Tất cả thành viên CLB (Tết, Sinh nhật CLB, Giáng sinh)</option>
              </select>
            </div>

            <div class="pt-2 flex items-center justify-between gap-3">
              <span class="text-[11px] text-ink-muted">
                💡 Hệ thống tự động so sánh giờ hiện tại để bật/tắt banner mà không cần thao tác tay.
              </span>
              <button 
                type="button" 
                id="btn-save-campaign-schedule"
                data-action="save-campaign-schedule" 
                data-campaign-id="${escapeHTML(currentCamp.campaign_id)}"
                class="bht-btn bht-btn-primary text-xs py-2 px-4 shadow-sm shrink-0"
              >
                <i class="fa-solid fa-floppy-disk mr-1.5 text-xs"></i>
                <span>Lưu & Kích Hoạt Lịch</span>
              </button>
            </div>
          </div>

          <!-- KHỐI SOẠN THẢO THƯ (EMAIL EDITOR) -->
          <div class="bht-card p-5 bg-surface border border-hairline rounded-2xl space-y-4">
            <div class="flex items-center justify-between pb-2 border-b border-hairline">
              <div class="flex items-center gap-2">
                <i class="fa-solid fa-envelope-open-text text-accent"></i>
                <h4 class="font-bold text-sm text-ink uppercase tracking-wider">
                  3. Soạn Nội Dung Email Gửi Sinh Viên
                </h4>
              </div>
              <span class="text-xs text-ink-muted">Hỗ trợ cá nhân hóa</span>
            </div>

            <div class="space-y-1.5">
              <label for="admin-campaign-email-subject" class="text-xs font-semibold text-ink flex items-center justify-between">
                <span>Tiêu đề Email (Subject):</span>
                <span class="text-[11px] text-ink-muted font-normal">Hỗ trợ {HoTen}, {MSSV}</span>
              </label>
              <input 
                type="text" 
                id="admin-campaign-email-subject" 
                value="${escapeHTML(currentCamp.email_subject || '')}" 
                placeholder="[VNUF2-ITC] Thân chúc mừng bạn..." 
                class="bht-input w-full text-xs font-medium"
              >
            </div>

            <div class="space-y-1.5">
              <label for="admin-campaign-web-link" class="text-xs font-semibold text-ink flex items-center justify-between">
                <span>Đường Dẫn Cổng Mở Quà ({LinkWeb}):</span>
                <span class="text-[11px] text-ink-muted font-normal">Tùy biến URL (không hardcode)</span>
              </label>
              <input 
                type="url" 
                id="admin-campaign-web-link" 
                value="${escapeHTML(webLink)}" 
                placeholder="https://vnuf2-itc.edu.vn/app" 
                class="bht-input w-full text-xs font-mono"
              >
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label for="admin-campaign-email-body" class="text-xs font-semibold text-ink">
                  Nội dung thư chúc mừng:
                </label>
                <div class="flex items-center gap-1 flex-wrap">
                  <span class="text-[10px] text-ink-muted mr-1">Chèn nhanh:</span>
                  <button type="button" data-action="insert-campaign-email-tag" data-tag="{HoTen}" class="bht-btn bht-btn-ghost text-[10px] py-0.5 px-1.5 border border-hairline">+{HoTen}</button>
                  <button type="button" data-action="insert-campaign-email-tag" data-tag="{MSSV}" class="bht-btn bht-btn-ghost text-[10px] py-0.5 px-1.5 border border-hairline">+{MSSV}</button>
                  <button type="button" data-action="insert-campaign-email-tag" data-tag="{TenSuKien}" class="bht-btn bht-btn-ghost text-[10px] py-0.5 px-1.5 border border-hairline">+{TenSuKien}</button>
                  <button type="button" data-action="insert-campaign-email-tag" data-tag="{LinkWeb}" class="bht-btn bht-btn-ghost text-[10px] py-0.5 px-1.5 border border-hairline">+{LinkWeb}</button>
                </div>
              </div>

              <textarea 
                id="admin-campaign-email-body" 
                rows="8" 
                class="bht-textarea w-full text-xs font-sans leading-relaxed"
                placeholder="Nhập nội dung thư chúc mừng..."
              >${escapeHTML(emailTemplateToUse)}</textarea>
            </div>

            <div class="flex items-center justify-between pt-1">
              <span class="text-[11px] text-ink-muted">
                💡 Sử dụng Emoji Unicode thật (🎁, 🌸, 👉, ✨...) để Gmail và điện thoại hiển thị chuẩn 100%.
              </span>
              <button 
                type="button" 
                data-action="update-campaign-email-preview" 
                class="bht-btn bht-btn-secondary text-xs py-1.5 px-3"
              >
                <i class="fa-solid fa-eye mr-1 text-xs text-accent"></i>
                <span>Cập Nhật Xem Trước</span>
              </button>
            </div>
          </div>
        </div>

        <!-- CỘT PHẢI: KHUNG XEM TRƯỚC GIAO DIỆN THƯ GỬI ĐẾN (5 COLS) -->
        <div class="lg:col-span-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-2">
              <i class="fa-solid fa-desktop text-accent"></i>
              <span>4. Mô Phỏng Hộp Thư Của Sinh Viên</span>
            </h3>
            <span class="text-xs text-ink-muted">Live Preview</span>
          </div>

          <!-- MOCKUP EMAIL CLIENT (CHỐNG LỖI CSS BẰNG HAIRLINE BORDERS) -->
          <div class="bht-card bg-surface border border-hairline rounded-2xl overflow-hidden shadow-xs flex flex-col">
            <!-- Email Header Bar -->
            <div class="p-3.5 bg-subtle/70 border-b border-hairline space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="text-ink-muted font-medium">Từ:</span>
                <span class="font-semibold text-ink truncate text-[11px]">Ban Học Thuật VNUF2 &lt;itc.vnuf2@gmail.com&gt;</span>
              </div>
              <div class="flex items-center justify-between text-xs">
                <span class="text-ink-muted font-medium">Đến:</span>
                <span class="font-mono text-accent truncate text-[11px]">${escapeHTML(sampleMember.full_name || '')} &lt;${escapeHTML(sampleMember.email || 'thutrang@vnuf2.edu.vn')}&gt;</span>
              </div>
              <div class="pt-1 border-t border-hairline/60">
                <div id="email-preview-subject" class="font-bold text-xs sm:text-sm text-ink leading-snug">
                  ${escapeHTML(previewSubject)}
                </div>
              </div>
            </div>

            <!-- Email Body Content -->
            <div class="p-5 space-y-4 text-xs leading-relaxed bg-surface">
              <!-- Banner thư VNUF2 -->
              <div class="p-3 rounded-xl bg-gradient-to-r from-teal-500/10 via-accent/5 to-transparent border border-accent/20 flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-accent text-accent-fg flex items-center justify-center text-lg font-bold shrink-0">
                  ${currentCamp.campaign_id === 'BIRTHDAY_2512' ? '<i class="fa-solid fa-cake-candles"></i>' : escapeHTML(currentCamp.icon)}
                </div>
                <div>
                  <h5 class="font-bold text-xs text-ink uppercase tracking-wider">CLB Tin Học VNUF2</h5>
                  <p class="text-[11px] text-ink-muted">Ban Học Thuật · Thông Báo Sự Kiện Học Thuật</p>
                </div>
              </div>

              <!-- Nội dung văn bản -->
              <div id="email-preview-body" class="text-ink space-y-2 text-xs leading-relaxed">
                ${previewBodyFormatted}
              </div>

              <!-- Hộp Kêu Gọi Vào Cổng Tự Mở Quà (Không phơi trước mã) -->
              <div class="p-4 rounded-xl border border-dashed border-accent/40 bg-accent-soft/30 space-y-2.5 text-center">
                <div class="text-3xl ${currentCamp.campaign_id === 'BIRTHDAY_2512' ? 'text-amber-600 dark:text-amber-400' : 'animate-bounce'}">${currentCamp.campaign_id === 'BIRTHDAY_2512' ? '<i class="fa-solid fa-gift"></i>' : '🎁'}</div>
                <div class="font-bold text-sm text-ink">Hộp Quà May Mắn Đang Chờ Bạn Tự Mở!</div>
                <p class="text-[11px] text-ink-muted max-w-xs mx-auto leading-relaxed">
                  Mỗi thành viên sẽ được hệ thống sinh ngẫu nhiên một đặc quyền cố định khi bạn bấm mở quà trực tiếp trên website.
                </p>
                <div class="pt-1">
                  <a 
                    id="email-preview-cta-btn"
                    href="${escapeHTML(sanitizeUrl(webLink))}" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style="background-color: #0F6256; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 13px;"
                  >
                    ${currentCamp.campaign_id === 'BIRTHDAY_2512' ? '<i class="fa-solid fa-gift mr-1"></i>Vào Cổng Để Tự Tay Bấm Mở Quà Ngay' : '👉 Vào Cổng Để Tự Tay Bấm Mở Quà Ngay'}
                  </a>
                </div>
              </div>

              <div class="pt-3 border-t border-hairline text-center text-[10px] text-ink-faint">
                Email này được gửi tự động từ Hệ thống Quản trị Ban Học Thuật CLB Tin học VNUF2.
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 4. THỐNG KÊ DANH SÁCH & PHÁT GỬI HÀNG LOẠT (BULK DISPATCH QUEUE) -->
      <div class="bht-card p-5 sm:p-6 bg-surface border border-hairline rounded-2xl space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-hairline">
          <div>
            <h3 class="bht-heading-serif text-base sm:text-lg font-bold text-ink flex items-center gap-2">
              <i class="fa-solid fa-paper-plane text-accent"></i>
              <span>5. Danh Sách Phát Thư Hàng Loạt (Bulk Dispatch Queue)</span>
            </h3>
            <p class="text-xs text-ink-muted mt-0.5">
              Hệ thống lọc tự động danh sách thành viên hợp lệ và tạo mã voucher đặc quyền cho từng người.
            </p>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button 
              type="button" 
              id="btn-dispatch-campaign-bulk-email"
              data-action="dispatch-campaign-bulk-email" 
              data-campaign-id="${escapeHTML(currentCamp.campaign_id)}"
              class="bht-btn bht-btn-primary font-bold text-xs py-2 px-4 shadow-md bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white border-0 disabled:opacity-50 disabled:cursor-not-allowed"
              ${selectedCount === 0 ? 'disabled' : ''}
            >
              <i class="fa-solid fa-paper-plane mr-1.5 text-xs"></i>
              <span id="btn-dispatch-campaign-label">Gửi Email Tới ${selectedCount} Người Đã Chọn</span>
            </button>
          </div>
        </div>

        <!-- THẺ THỐNG KÊ NHANH -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="p-3.5 rounded-xl bg-subtle/50 border border-hairline flex items-center justify-between">
            <div>
              <span class="text-[11px] text-ink-muted font-medium">Tổng đối tượng sự kiện:</span>
              <div class="text-xl font-bold font-mono text-ink mt-0.5">${targetMembers.length}</div>
            </div>
            <div class="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center text-sm font-bold">
              <i class="fa-solid fa-users"></i>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-between">
            <div>
              <span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">Đã chọn gửi thư:</span>
              <div id="stat-selected-recipients-count" class="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                ${selectedCount} <span class="text-xs font-normal text-ink-muted">/ ${validEmailMembers.length} có mail</span>
              </div>
            </div>
            <div class="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm font-bold">
              <i class="fa-solid fa-envelope-circle-check"></i>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20 flex items-center justify-between">
            <div>
              <span class="text-[11px] text-amber-600 dark:text-amber-400 font-medium">Chưa cập nhật Email:</span>
              <div class="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5">${missingEmailMembers.length}</div>
            </div>
            <div class="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-sm font-bold">
              <i class="fa-solid fa-triangle-exclamation"></i>
            </div>
          </div>
        </div>

        <!-- THANH CÔNG CỤ CHỌN NGƯỜI NHẬN EMAIL (SELECTION TOOLBAR) -->
        <div class="flex flex-wrap items-center justify-between gap-3 p-3 bg-subtle/50 rounded-xl border border-hairline text-xs">
          <div class="flex items-center gap-3">
            <span class="font-semibold text-ink flex items-center gap-1.5">
              <i class="fa-solid fa-list-check text-accent"></i>
              <span>Lựa chọn người nhận:</span>
            </span>
            <span id="campaign-selected-count-badge" class="font-mono font-bold text-accent px-2 py-0.5 rounded bg-accent-soft border border-accent/20">
              Đã chọn: ${selectedCount} / ${validEmailMembers.length} người
            </span>
          </div>
          <div class="flex items-center gap-2">
            <button 
              type="button" 
              data-action="campaign-select-all-recipients" 
              class="bht-btn bht-btn-ghost text-xs py-1 px-2.5 border border-hairline hover:bg-surface font-medium"
              title="Chọn tất cả thành viên có địa chỉ email hợp lệ"
            >
              <i class="fa-solid fa-check-double mr-1 text-accent"></i>
              <span>Chọn tất cả</span>
            </button>
            <button 
              type="button" 
              data-action="campaign-deselect-all-recipients" 
              class="bht-btn bht-btn-ghost text-xs py-1 px-2.5 border border-hairline hover:bg-surface font-medium text-ink-muted hover:text-rose-500"
              title="Bỏ chọn tất cả"
            >
              <i class="fa-solid fa-xmark mr-1"></i>
              <span>Bỏ chọn</span>
            </button>
          </div>
        </div>

        <!-- BẢNG DANH SÁCH THÀNH VIÊN NHẬN THƯ -->
        <div class="overflow-x-auto rounded-xl border border-hairline">
          <table class="w-full text-left text-xs">
            <thead class="bg-subtle/60 text-ink-muted uppercase text-[11px] border-b border-hairline">
              <tr>
                <th class="py-2.5 px-3 text-center w-10">
                  <input 
                    type="checkbox" 
                    id="campaign-select-all-checkbox" 
                    data-action="toggle-campaign-select-all" 
                    class="rounded border-hairline text-accent focus:ring-accent cursor-pointer"
                    ${isAllSelected ? 'checked' : ''}
                    title="Chọn / Bỏ chọn tất cả có email"
                  >
                </th>
                <th class="py-2.5 px-3 text-center w-12">STT</th>
                <th class="py-2.5 px-3.5">Họ và Tên</th>
                <th class="py-2.5 px-3.5 hidden sm:table-cell">MSSV</th>
                <th class="py-2.5 px-3.5">Email Nhận Thư</th>
                <th class="py-2.5 px-3.5 hidden md:table-cell">Cơ Chế Nhận Quà</th>
                <th class="py-2.5 px-3.5 text-center">Trạng Thái Email</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-hairline/60">
              ${targetMembers.map((m, idx) => {
                const hasMail = Boolean(m.email && String(m.email).includes('@'));
                const isChecked = selectedMssvsSet.has(m.mssv);
                const isMemberActive = m.is_active !== false;
                const className = m.class_name ? escapeHTML(m.class_name) : '';
                const giftsCount = (currentCamp.gifts && currentCamp.gifts.length) ? currentCamp.gifts.length : 3;

                // Kiểm tra quà đã nhận của thành viên theo lược đồ member_gifts v2.2
                const cleanMssv = String(m.mssv || '').trim().toUpperCase();
                let claimed = null;
                if (Array.isArray(memberGifts) && memberGifts.length > 0) {
                  claimed = memberGifts.find(g =>
                    String(g.mssv || '').trim().toUpperCase() === cleanMssv &&
                    (!g.campaign_id || g.campaign_id === currentCamp.campaign_id)
                  ) || memberGifts.find(g => String(g.mssv || '').trim().toUpperCase() === cleanMssv) || null;
                }
                if (!claimed && Array.isArray(m.member_gifts) && m.member_gifts.length > 0) {
                  claimed = m.member_gifts.find(g => !g.campaign_id || g.campaign_id === currentCamp.campaign_id) || m.member_gifts[0];
                }

                let giftCellHtml = '';
                if (claimed && (claimed.claim_code || claimed.gift_id)) {
                  const code = claimed.claim_code || '';
                  const title = claimed.gift_name || claimed.gift_id || 'Quà đặc quyền';
                  const isUsed = String(claimed.status || '').toLowerCase() === 'used' || Boolean(claimed.used_at);
                  giftCellHtml = `
                    <div class="flex flex-col gap-0.5">
                      <div class="flex items-center gap-1.5">
                        <span class="font-semibold text-ink text-[11px] truncate max-w-[130px]" title="${escapeHTML(title)}">${escapeHTML(title)}</span>
                        <span class="bht-badge ${isUsed ? 'bg-subtle text-ink-faint' : 'bht-badge-ok'} text-[9px] py-0 px-1.5">
                          ${isUsed ? 'Đã dùng' : 'Đã nhận'}
                        </span>
                      </div>
                      ${code ? `<span class="font-mono text-accent text-[10px] tracking-wide">${escapeHTML(code)}</span>` : ''}
                    </div>
                  `;
                } else {
                  giftCellHtml = `
                    <span class="inline-flex items-center gap-1.5 font-medium text-accent text-[11px] bg-accent-soft px-2 py-0.5 rounded-full">
                      <i class="fa-solid fa-gift text-accent"></i>
                      <span>Tự mở trên Web (${giftsCount} món)</span>
                    </span>
                  `;
                }

                return `
                  <tr class="hover:bg-subtle/30 transition-colors ${isChecked ? 'bg-accent-soft/10' : ''} ${!isMemberActive ? 'opacity-65' : ''}">
                    <td class="py-2.5 px-3 text-center">
                      ${hasMail ? `
                        <input 
                          type="checkbox" 
                          data-action="toggle-campaign-recipient-checkbox" 
                          data-mssv="${escapeHTML(m.mssv || '')}" 
                          class="js-campaign-recipient-cb rounded border-hairline text-accent focus:ring-accent cursor-pointer"
                          ${isChecked ? 'checked' : ''}
                        >
                      ` : `
                        <input type="checkbox" disabled class="opacity-20 cursor-not-allowed" title="Thành viên chưa có email">
                      `}
                    </td>
                    <td class="py-2.5 px-3 text-center font-mono text-ink-muted">${idx + 1}</td>
                    <td class="py-2.5 px-3.5">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-semibold text-ink">${escapeHTML(m.full_name || '')}</span>
                        ${!isMemberActive ? `<span class="bht-badge bht-badge-err text-[9px] py-0 px-1.5">Đã khóa</span>` : ''}
                      </div>
                      ${className ? `<div class="text-[10px] text-ink-muted font-mono">${className}</div>` : ''}
                    </td>
                    <td class="py-2.5 px-3.5 font-mono text-ink-muted hidden sm:table-cell">${escapeHTML(m.mssv || '')}</td>
                    <td class="py-2.5 px-3.5 font-mono text-xs">
                      ${hasMail 
                        ? `<span class="text-ink font-medium">${escapeHTML(m.email || '')}</span>` 
                        : `<span class="text-amber-500 italic">(Chưa có email)</span>`}
                    </td>
                    <td class="py-2.5 px-3.5 hidden md:table-cell text-xs">
                      ${giftCellHtml}
                    </td>
                    <td class="py-2.5 px-3.5 text-center">
                      ${hasMail 
                        ? `<span class="bht-badge bht-badge-ok text-[10px] py-0.5 px-2">Sẵn sàng</span>` 
                        : `<span class="bht-badge bht-badge-warn text-[10px] py-0.5 px-2">Thiếu mail</span>`}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        ${lastDispatch ? `
          <div class="p-3.5 rounded-xl bg-accent-soft/40 border border-accent/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2">
              <i class="fa-solid fa-circle-check text-accent text-sm"></i>
              <span>Đợt phát gửi gần nhất: <strong class="text-ink">${lastDispatch.sent_count ?? lastDispatch.sentCount ?? 0} email thành công</strong> vào lúc <span class="font-mono">${new Date(lastDispatch.dispatched_at || lastDispatch.dispatchedAt).toLocaleString('vi-VN')}</span>.</span>
            </div>
            <span class="bht-badge-mono text-[10px] bg-surface text-ink-muted px-2 py-0.5 rounded border border-hairline">Chiến dịch: ${escapeHTML(lastDispatch.campaign_id || currentCamp.campaign_id)}</span>
          </div>
        ` : ''}

      </div>

      `}

    </div>
  `;
}

/**
 * Render giao diện Quản Lý Kho Quà & Đặc Quyền (Sub-tab 1 trong Sự kiện & Email)
 * @param {Object} params
 * @returns {string}
 */
export function renderAdminGiftManagementContent({
  privilegeBoxConfig = null,
  memberGifts = [],
  members = [],
  giftFilterStatus = 'ALL',
  giftSearchKeyword = ''
} = {}) {
  const cfg = privilegeBoxConfig || {};
  const isEnabled = cfg.is_enabled === true;
  const title = cfg.title || 'Đặc Quyền Chuyên Môn & Hỗ Trợ Kỹ Thuật Dành Cho Thành Viên';
  const subtitle = cfg.subtitle || 'Hộp Quà Đặc Quyền Học Thuật';
  const description = cfg.description || 'Bạn có thể sử dụng các thẻ đặc quyền: Hỗ trợ VIP Debug 1-1 với Mentor, Gia hạn Deadline (+24h), Điểm thưởng bài tập hoặc Khiên bảo vệ Streak.';

  const defaultBoxGifts = [
    { gift_id: 'EXTEND_24H', icon: '⏳', title: 'Thẻ Gia Hạn Deadline +24H', short_title: 'Gia hạn +24h', description: 'Gia hạn thêm 24 giờ cho một bài tập thực hành bất kỳ.', is_active: true },
    { gift_id: 'BONUS_10PT', icon: '⭐', title: 'Voucher +10 Điểm Học Thuật', short_title: 'Cộng 10đ', description: 'Cộng thêm 10 điểm vào bài tập hoặc trắc nghiệm.', is_active: true },
    { gift_id: 'DEBUG_VIP', icon: '💻', title: 'Suất VIP Debug Code 1-1', short_title: 'VIP Debug 1-1', description: 'Hỗ trợ kỹ thuật trực tiếp 1-1 cùng Ban Chủ nhiệm.', is_active: true },
    { gift_id: 'STREAK_SHIELD', icon: '🛡️', title: 'Khiên Bảo Vệ Streak', short_title: 'Khiên Streak', description: 'Bảo lưu chuỗi ngày sinh hoạt khi vắng mặt có phép.', is_active: true }
  ];

  const defaultShopItems = [
    { gift_id: 'DEADLINE_24H', title: '🎫 Thẻ Gia Hạn Deadline (+24h)', cost: 200, description: 'Đặc quyền cộng thêm 24 giờ cho một bài tập thực hành bất kỳ mà không bị tính nộp muộn.', is_active: true },
    { gift_id: 'BONUS_10PT', title: '🏅 Thẻ Điểm Thưởng Học Thuật (+10 điểm)', cost: 300, description: 'Cộng trực tiếp 10 điểm vào điểm số của một bài tập thực hành hoặc bài trắc nghiệm Quiz bất kỳ.', is_active: true },
    { gift_id: 'VIP_DEBUG', title: '🛠️ Thẻ VIP Debug 1-1 Ban Chuyên Môn', cost: 500, description: 'Quyền hẹn lịch hỗ trợ kỹ thuật trực tiếp 1-1 cùng Ban Chủ nhiệm để gỡ bug đồ án bài tập lớn.', is_active: true }
  ];

  const boxGifts = Array.isArray(cfg.box_gifts) && cfg.box_gifts.length > 0 ? cfg.box_gifts : defaultBoxGifts;
  const shopItems = Array.isArray(cfg.shop_items) && cfg.shop_items.length > 0 ? cfg.shop_items : defaultShopItems;

  // Lọc danh sách voucher đã nhận
  const memberMap = new Map((members || []).map(m => [String(m.mssv || '').trim().toUpperCase(), m]));
  const kw = String(giftSearchKeyword || '').trim().toLowerCase();
  const statusFilter = String(giftFilterStatus || 'ALL').toLowerCase();

  const filteredGifts = (memberGifts || []).filter(g => {
    const st = String(g.status || 'active').toLowerCase();
    if (statusFilter !== 'all' && st !== statusFilter) return false;
    if (kw) {
      const m = memberMap.get(String(g.mssv || '').trim().toUpperCase());
      const haystack = [
        g.mssv,
        m ? m.full_name : '',
        g.claim_code,
        g.gift_name,
        g.gift_id
      ].join(' ').toLowerCase();
      if (!haystack.includes(kw)) return false;
    }
    return true;
  });

  const activeCount = (memberGifts || []).filter(g => String(g.status || 'active').toLowerCase() === 'active').length;
  const usedCount = (memberGifts || []).filter(g => String(g.status || '').toLowerCase() === 'used').length;

  return `
    <div class="space-y-6">
      <!-- KHỐI 1: CẤU HÌNH HỘP QUÀ ĐẶC QUYỀN THƯỜNG TRỰC -->
      <div class="bht-card p-5 bg-surface border border-hairline rounded-2xl space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-hairline">
          <div>
            <div class="flex items-center gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent-soft text-accent border border-accent/20">
                <span>🎁</span>
                <span>Cấu Hình Hộp Quà Đặc Quyền (Chế Độ Thường)</span>
              </span>
            </div>
            <p class="text-xs text-ink-muted mt-1">
              Quản lý banner "Hộp Quà Đặc Quyền Học Thuật" hiển thị trên trang Thành viên khi không có chiến dịch lễ hội.
            </p>
          </div>
          <button
            type="button"
            id="btn-save-privilege-box-config"
            data-action="save-privilege-box-config"
            class="bht-btn bht-btn-primary text-xs py-2 px-4 shadow-sm shrink-0"
          >
            <i class="fa-solid fa-floppy-disk mr-1.5"></i>
            <span>Lưu Cấu Hình Kho Quà</span>
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-3">
            <label class="flex items-center gap-2.5 p-3 rounded-xl bg-subtle/60 border border-hairline cursor-pointer select-none">
              <input
                type="checkbox"
                id="priv-box-enabled"
                class="rounded border-hairline text-accent focus:ring-accent"
                ${isEnabled ? 'checked' : ''}
              >
              <div>
                <div class="text-xs font-bold text-ink">Hiển thị Hộp Quà Đặc Quyền trên trang Thành viên</div>
                <div class="text-[11px] text-ink-muted">Tắt tùy chọn này sẽ ẩn hoàn toàn banner hộp quà khi không có lễ hội.</div>
              </div>
            </label>

            <div class="space-y-1">
              <label for="priv-box-subtitle" class="text-xs font-semibold text-ink">Nhãn Badge Hộp Quà</label>
              <input type="text" id="priv-box-subtitle" value="${escapeHTML(subtitle)}" class="bht-input w-full text-xs">
            </div>

            <div class="space-y-1">
              <label for="priv-box-title" class="text-xs font-semibold text-ink">Tiêu Đề Banner</label>
              <input type="text" id="priv-box-title" value="${escapeHTML(title)}" class="bht-input w-full text-xs">
            </div>
          </div>

          <div class="space-y-3">
            <div class="space-y-1">
              <label for="priv-box-description" class="text-xs font-semibold text-ink">Mô Tả Quyền Lợi Thành Viên</label>
              <textarea id="priv-box-description" rows="4" class="bht-textarea w-full text-xs leading-relaxed">${escapeHTML(description)}</textarea>
            </div>
          </div>
        </div>

        <!-- Danh sách quà trong Hộp Quà -->
        <div class="pt-3 border-t border-hairline space-y-2.5">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-1.5">
              <i class="fa-solid fa-gifts text-accent"></i>
              <span>Danh Mục Quà Trong Hộp Quà Đặc Quyền</span>
            </h4>
            <span class="text-[11px] text-ink-muted">Bật/tắt hoặc chỉnh sửa tên, mô tả từng món quà</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3" id="priv-box-gifts-editor">
            ${boxGifts.map((g, idx) => `
              <div class="p-3 rounded-xl border border-hairline bg-subtle/40 space-y-2 js-priv-box-gift-row" data-gift-id="${escapeHTML(g.gift_id)}">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <input type="text" class="bht-input w-11 text-center text-sm py-1 js-gift-icon" value="${escapeHTML(g.icon || '🎁')}" title="Icon">
                    <span class="font-mono text-[11px] text-accent font-bold truncate">${escapeHTML(g.gift_id)}</span>
                  </div>
                  <label class="inline-flex items-center gap-1.5 text-[11px] text-ink-muted cursor-pointer">
                    <input type="checkbox" class="rounded border-hairline text-accent js-gift-active" ${g.is_active !== false ? 'checked' : ''}>
                    <span>Kích hoạt</span>
                  </label>
                </div>
                <input type="text" class="bht-input w-full text-xs font-semibold js-gift-title" value="${escapeHTML(g.title)}" placeholder="Tên phần quà">
                <input type="text" class="bht-input w-full text-[11px] js-gift-desc" value="${escapeHTML(g.description || '')}" placeholder="Mô tả quyền lợi">
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Danh sách Tủ Quà Đổi Xu -->
        <div class="pt-3 border-t border-hairline space-y-2.5">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-1.5">
              <i class="fa-solid fa-coins text-amber-500"></i>
              <span>Tủ Quà Đổi Xu CLB (Cấu Hình Giá Xu)</span>
            </h4>
            <span class="text-[11px] text-ink-muted">Áp dụng ngay tại modal Đổi Thẻ Đặc Quyền của thành viên</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3" id="priv-shop-items-editor">
            ${shopItems.map(item => `
              <div class="p-3 rounded-xl border border-hairline bg-subtle/40 space-y-2 js-priv-shop-row" data-gift-id="${escapeHTML(item.gift_id)}">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-[11px] text-accent font-bold">${escapeHTML(item.gift_id)}</span>
                  <label class="inline-flex items-center gap-1 text-[11px] text-ink-muted cursor-pointer">
                    <input type="checkbox" class="rounded border-hairline text-accent js-shop-active" ${item.is_active !== false ? 'checked' : ''}>
                    <span>Mở bán</span>
                  </label>
                </div>
                <input type="text" class="bht-input w-full text-xs font-semibold js-shop-title" value="${escapeHTML(item.title)}">
                <div class="flex items-center gap-2">
                  <label class="text-[11px] text-ink-muted shrink-0">Giá (Xu):</label>
                  <input type="number" min="0" step="10" class="bht-input w-full text-xs font-mono font-bold js-shop-cost" value="${Number(item.cost) || 0}">
                </div>
                <input type="text" class="bht-input w-full text-[11px] js-shop-desc" value="${escapeHTML(item.description || '')}">
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- KHỐI 2: CẤP TẶNG & QUẢN LÝ VOUCHER THÀNH VIÊN -->
      <div class="bht-card p-5 bg-surface border border-hairline rounded-2xl space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-hairline">
          <div>
            <h4 class="font-bold text-sm text-ink uppercase tracking-wider flex items-center gap-2">
              <i class="fa-solid fa-ticket text-accent"></i>
              <span>Quản Lý Voucher & Quà Thành Viên Đã Nhận</span>
            </h4>
            <p class="text-xs text-ink-muted mt-0.5">
              Tổng cộng <strong class="text-ink">${(memberGifts || []).length}</strong> thẻ quà •
              <span class="text-emerald-600 dark:text-emerald-400 font-semibold">${activeCount} sẵn sàng</span> •
              <span class="text-ink-muted font-semibold">${usedCount} đã dùng</span>
            </p>
          </div>
        </div>

        <!-- Form cấp tặng nhanh -->
        <div class="p-3.5 rounded-xl bg-accent-soft/20 border border-accent/20 flex flex-col lg:flex-row lg:items-end gap-3">
          <div class="flex-1 space-y-1">
            <label for="admin-grant-gift-mssv" class="text-[11px] font-semibold text-ink">Cấp tặng thủ công cho Thành viên</label>
            <select id="admin-grant-gift-mssv" class="bht-select w-full text-xs">
              <option value="">-- Chọn thành viên --</option>
              ${(members || []).filter(m => m.is_active !== false).map(m => `
                <option value="${escapeHTML(m.mssv)}">${escapeHTML(m.mssv)} - ${escapeHTML(m.full_name)}</option>
              `).join('')}
            </select>
          </div>
          <div class="flex-1 space-y-1">
            <label for="admin-grant-gift-id" class="text-[11px] font-semibold text-ink">Chọn Phần Quà / Đặc Quyền</label>
            <select id="admin-grant-gift-id" class="bht-select w-full text-xs">
              ${boxGifts.map(g => `<option value="${escapeHTML(g.gift_id)}" data-name="${escapeHTML(g.title)}">${escapeHTML(g.icon || '🎁')} ${escapeHTML(g.title)}</option>`).join('')}
              ${shopItems.filter(s => !boxGifts.some(b => b.gift_id === s.gift_id)).map(s => `<option value="${escapeHTML(s.gift_id)}" data-name="${escapeHTML(s.title)}">${escapeHTML(s.title)}</option>`).join('')}
            </select>
          </div>
          <button
            type="button"
            id="btn-admin-grant-gift"
            data-action="admin-grant-member-gift"
            class="bht-btn bht-btn-primary text-xs py-2 px-4 shrink-0"
          >
            <i class="fa-solid fa-paper-plane mr-1.5"></i>
            <span>Cấp Tặng Quà</span>
          </button>
        </div>

        <!-- Bộ lọc & tìm kiếm -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-1.5">
            ${[
              { key: 'ALL', label: 'Tất cả' },
              { key: 'active', label: 'Sẵn sàng' },
              { key: 'used', label: 'Đã dùng' },
              { key: 'revoked', label: 'Đã thu hồi' }
            ].map(f => `
              <button
                type="button"
                data-action="filter-admin-gifts"
                data-status="${f.key}"
                class="px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  String(giftFilterStatus).toLowerCase() === f.key.toLowerCase()
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-subtle text-ink-muted border-hairline hover:text-ink'
                }"
              >
                ${f.label}
              </button>
            `).join('')}
          </div>
          <div class="relative w-full sm:w-64">
            <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-faint"></i>
            <input
              type="text"
              id="admin-gift-search-input"
              value="${escapeHTML(giftSearchKeyword)}"
              placeholder="Tìm MSSV, tên, mã voucher..."
              class="bht-input w-full pl-8 text-xs"
            >
          </div>
        </div>

        <!-- Bảng Voucher -->
        <div class="overflow-x-auto rounded-xl border border-hairline">
          <table class="w-full text-left text-xs">
            <thead class="bg-subtle/60 text-ink-muted uppercase text-[11px] border-b border-hairline">
              <tr>
                <th class="py-2.5 px-3">Thành viên</th>
                <th class="py-2.5 px-3">Phần quà</th>
                <th class="py-2.5 px-3">Mã Voucher</th>
                <th class="py-2.5 px-3 hidden md:table-cell">Chiến dịch</th>
                <th class="py-2.5 px-3 text-center">Trạng thái</th>
                <th class="py-2.5 px-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-hairline/60">
              ${filteredGifts.length === 0 ? `
                <tr>
                  <td colspan="6" class="py-8 text-center text-ink-muted">Không có voucher nào phù hợp bộ lọc.</td>
                </tr>
              ` : filteredGifts.map(g => {
                const m = memberMap.get(String(g.mssv || '').trim().toUpperCase());
                const st = String(g.status || 'active').toLowerCase();
                const badgeCls = st === 'active'
                  ? 'bht-badge-ok'
                  : (st === 'revoked' ? 'bht-badge-err' : (st === 'expired' ? 'bht-badge-warn' : 'bg-subtle text-ink-faint'));
                const stLabel = st === 'active' ? 'Sẵn sàng' : (st === 'used' ? 'Đã dùng' : (st === 'revoked' ? 'Đã thu hồi' : 'Hết hạn'));
                const rowIdAttr = g.id !== null && g.id !== undefined ? escapeHTML(String(g.id)) : '';
                const codeAttr = escapeHTML(g.claim_code || '');
                return `
                  <tr class="hover:bg-subtle/30 transition-colors">
                    <td class="py-2.5 px-3">
                      <div class="font-semibold text-ink">${escapeHTML(m ? m.full_name : g.mssv)}</div>
                      <div class="text-[11px] font-mono text-ink-muted">${escapeHTML(g.mssv)}</div>
                    </td>
                    <td class="py-2.5 px-3">
                      <div class="font-medium text-ink">${escapeHTML(g.gift_name || g.gift_id)}</div>
                      <div class="text-[10px] font-mono text-ink-faint">${escapeHTML(g.gift_id)}</div>
                    </td>
                    <td class="py-2.5 px-3 font-mono text-accent font-semibold">${codeAttr || '—'}</td>
                    <td class="py-2.5 px-3 hidden md:table-cell font-mono text-[11px] text-ink-muted">${escapeHTML(g.campaign_id || 'Thường trực')}</td>
                    <td class="py-2.5 px-3 text-center">
                      <span class="bht-badge ${badgeCls} text-[10px]">${stLabel}</span>
                    </td>
                    <td class="py-2.5 px-3 text-right">
                      <div class="inline-flex items-center gap-1.5">
                        ${st === 'active' ? `
                          <button
                            type="button"
                            data-action="admin-update-gift-status"
                            data-id="${rowIdAttr}"
                            data-claim-code="${codeAttr}"
                            data-status="used"
                            class="bht-btn bht-btn-secondary bht-btn-xs text-[11px]"
                            title="Đánh dấu thành viên đã sử dụng đặc quyền này"
                          >
                            <i class="fa-solid fa-check text-emerald-500 mr-1"></i>Đã dùng
                          </button>
                          <button
                            type="button"
                            data-action="admin-update-gift-status"
                            data-id="${rowIdAttr}"
                            data-claim-code="${codeAttr}"
                            data-status="revoked"
                            class="bht-btn bht-btn-ghost bht-btn-xs text-[11px] text-rose-500 hover:bg-rose-500/10"
                            title="Thu hồi voucher"
                          >
                            <i class="fa-solid fa-ban"></i>
                          </button>
                        ` : `
                          <button
                            type="button"
                            data-action="admin-update-gift-status"
                            data-id="${rowIdAttr}"
                            data-claim-code="${codeAttr}"
                            data-status="active"
                            class="bht-btn bht-btn-ghost bht-btn-xs text-[11px] text-accent"
                            title="Khôi phục trạng thái sẵn sàng sử dụng"
                          >
                            <i class="fa-solid fa-rotate-left mr-1"></i>Khôi phục
                          </button>
                        `}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}
