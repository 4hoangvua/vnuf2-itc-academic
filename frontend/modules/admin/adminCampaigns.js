/**
 * SUB-MODULE QUẢN TRỊ SỰ KIỆN & GỬI EMAIL HÀNG LOẠT (ADMIN CAMPAIGNS & MAILER)
 * Tách từ admin.js theo chuẩn add-feature-workflow.
 * 
 * Phụ trách:
 * 1. Chuyển đổi chiến dịch sự kiện mẫu (OCT20, TET, MARCH8, ANNIVERSARY, NONE)
 * 2. Cài đặt hẹn giờ bắt đầu / kết thúc (Auto-Scheduler)
 * 3. Soạn thảo Email template, Live Preview cá nhân hóa
 * 4. Phát gửi thư hàng loạt với tính năng CHỌN TỪNG NGƯỜI NHẬN (Bulk Dispatch Queue)
 */

import {
  callApi,
  broadcastDataSync,
  setActiveCampaign,
  getPrivilegeBoxConfig,
  savePrivilegeBoxConfig,
  updateMemberGiftStatus,
  grantMemberGift,
  isDevMode,
  isMockMode
} from '../../services/api.js';
import { appState } from '../store.js';
import { showToast, setButtonLoading } from '../ui.js';
import { escapeHTML, sanitizeUrl, copyTextToClipboard } from '../../utils/dom.js';
import { renderAdminCampaignTabContent } from '../templates/campaignTemplates.js';
import { renderAdminCampaignSelector, syncCornerFlower } from '../gift2010.js';
import { renderCampaignTabSkeleton } from '../skeleton.js';

// Danh sách chiến dịch mặc định (Chuẩn bảng campaigns Supabase v2.2: campaign_id, title, start_date, end_date, is_active, config)
const DEFAULT_FALLBACK_CAMPAIGNS = [
  {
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
      email_template: 'Thân gửi {HoTen} (MSSV: {MSSV}),\n\nNhân ngày 20/10, Ban Học Thuật thân chúc bạn luôn xinh đẹp, tự tin và ngập tràn niềm vui!\n\nBan gửi tặng riêng bạn một Hộp quà Học thuật đặc quyền. Đăng nhập cổng {LinkWeb} để tự tay mở quà nhé!\n\nThân ái,\nBan Học Thuật CLB Tin Học VNUF2',
      web_link: '',
      gifts: [
        { gift_id: 'EXTEND_24H', icon: '⏳', title: 'Thẻ Gia Hạn Deadline +24H', short_title: 'Gia hạn +24h', description: 'Gia hạn thêm 24 giờ cho bài tập bất kỳ.' },
        { gift_id: 'BONUS_10PT', icon: '⭐', title: 'Voucher +10 Điểm Trắc Nghiệm', short_title: 'Cộng 10đ Quiz', description: 'Cộng thêm 10 điểm vào bài trắc nghiệm.' },
        { gift_id: 'DEBUG_VIP', icon: '💻', title: 'Suất VIP Debug Code 1-1', short_title: 'VIP Debug 1-1', description: 'Hỗ trợ debug trực tiếp cùng Trưởng Ban.' }
      ]
    }
  },
  {
    campaign_id: 'TET',
    title: 'Lì Xì Học Thuật Khai Xuân VNUF2',
    start_date: '2027-02-06T00:00',
    end_date: '2027-02-15T23:59',
    is_active: false,
    config: {
      subtitle: 'Khai xuân như ý · Lộc mã vinh quy',
      target_audience: 'all',
      icon: '🧧',
      email_subject: '[VNUF2-ITC] Lì Xì Học Thuật Khai Xuân - May Mắn & Khởi Sắc 🧧',
      email_template: 'Thân gửi {HoTen} (MSSV: {MSSV}),\n\nNhân dịp Năm Mới, Ban Học Thuật chúc bạn khai xuân như ý, học tập xuất sắc và gặt hái nhiều thành công!\n\nBan gửi tặng bạn phong bao lì xì học thuật tại: {LinkWeb}\n\nThân ái,\nBan Học Thuật CLB Tin Học VNUF2',
      web_link: '',
      gifts: [
        { gift_id: 'LIXI_15PT', icon: '🧧', title: 'Bao Lì Xì +15 Điểm Quiz', short_title: 'Lì xì +15đ', description: 'Cộng 15 điểm vào bài thi khai xuân.' },
        { gift_id: 'EXTEND_48H', icon: '⏳', title: 'Thẻ Đặc Quyền +48H Deadline', short_title: 'Gia hạn +48h', description: 'Thong thả du xuân, gia hạn thêm 48 giờ.' },
        { gift_id: 'VIP_TET', icon: '✨', title: 'Suất Code Review Đầu Năm', short_title: 'Review 1-1', description: 'Được Ban Chủ nhiệm review code 1-1.' }
      ]
    }
  },
  {
    campaign_id: 'MARCH8',
    title: 'Hộp Quà 8/3 · Ngày Quốc Tế Phụ Nữ',
    start_date: '2027-03-08T00:00',
    end_date: '2027-03-09T23:59',
    is_active: false,
    config: {
      subtitle: 'Tôn vinh bóng hồng công nghệ Ban Học Thuật',
      target_audience: 'female',
      icon: '🌷',
      email_subject: '[VNUF2-ITC] Chúc mừng Ngày Quốc Tế Phụ Nữ 8/3 🌷',
      email_template: 'Thân gửi {HoTen} (MSSV: {MSSV}),\n\nChúc bạn ngày 8/3 rạng rỡ, tự tin và ngập tràn hạnh phúc!\n\nĐăng nhập cổng {LinkWeb} để mở quà 8/3 nhé!\n\nThân ái,\nBan Học Thuật CLB Tin Học VNUF2',
      web_link: '',
      gifts: [
        { gift_id: 'EXTEND_24H', icon: '⏳', title: 'Thẻ Gia Hạn Deadline +24H', short_title: 'Gia hạn +24h', description: 'Gia hạn thêm 24 giờ cho bài tập.' },
        { gift_id: 'BONUS_10PT', icon: '⭐', title: 'Voucher +10 Điểm Trắc Nghiệm', short_title: 'Cộng 10đ Quiz', description: 'Cộng thêm 10 điểm vào bài trắc nghiệm.' },
        { gift_id: 'DEBUG_VIP', icon: '💻', title: 'Suất VIP Debug Code 1-1', short_title: 'VIP Debug 1-1', description: 'Hỗ trợ debug trực tiếp cùng Trưởng Ban.' }
      ]
    }
  },
  {
    campaign_id: 'ANNIVERSARY',
    title: 'Quà Tri Ân Sinh Nhật CLB Tin Học VNUF2',
    start_date: '2027-05-15T00:00',
    end_date: '2027-05-20T23:59',
    is_active: false,
    config: {
      subtitle: 'Tự hào truyền thống học thuật & sáng tạo',
      target_audience: 'all',
      icon: '🎂',
      email_subject: '[VNUF2-ITC] Mừng Sinh Nhật CLB - Nhận Quà Tri Ân Đặc Biệt 🎂',
      email_template: 'Thân gửi {HoTen} (MSSV: {MSSV}),\n\nChúc mừng sinh nhật CLB Tin học VNUF2! Cảm ơn bạn đã luôn đồng hành cùng Ban Học Thuật.\n\nNhận quà tri ân tại: {LinkWeb}\n\nThân ái,\nBan Học Thuật CLB Tin Học VNUF2',
      web_link: '',
      gifts: [
        { gift_id: 'BONUS_10PT', icon: '⭐', title: 'Voucher +10 Điểm Trắc Nghiệm', short_title: 'Cộng 10đ Quiz', description: 'Cộng điểm sinh nhật CLB.' },
        { gift_id: 'EXTEND_24H', icon: '⏳', title: 'Thẻ Gia Hạn Deadline +24H', short_title: 'Gia hạn +24h', description: 'Gia hạn bài tập thêm 24h.' },
        { gift_id: 'STREAK_SHIELD', icon: '🛡️', title: 'Khiên Bảo Lưu Streak Học Tập', short_title: 'Khiên Streak', description: 'Bảo lưu chuỗi ngày sinh hoạt khi vắng mặt.' }
      ]
    }
  },
  {
    campaign_id: 'BIRTHDAY_2512',
    title: 'Mừng Sinh Nhật CLB Tin Học VNUF2 · 25/12',
    start_date: '2026-12-01T00:00',
    end_date: '2026-12-26T23:59',
    is_active: false,
    config: {
      subtitle: 'Kỷ niệm thành lập · Thắp nến ước mơ công nghệ',
      target_audience: 'all',
      icon: '',
      icon_html: '<i class="fa-solid fa-cake-candles text-amber-600 dark:text-amber-400"></i>',
      email_subject: '[VNUF2-ITC] Mừng Sinh Nhật CLB Tin Học VNUF2 25/12 - Hộp Quà và Nghi Thức Thắp Nến',
      email_template: 'Thân gửi {HoTen} (MSSV: {MSSV}),\n\nNhân dịp kỷ niệm Sinh Nhật CLB Tin Học VNUF2 ngày 25/12, Ban Học Thuật gửi lời chúc sức khỏe, niềm vui và thành công tới bạn!\n\nHãy đăng nhập cổng {LinkWeb} để mở Hộp Quà Sinh Nhật 25/12 và tham gia Phòng Thắp & Thổi Nến trực tuyến cùng toàn thể CLB.\n\nThân ái,\nBan Học Thuật CLB Tin Học VNUF2',
      web_link: '',
      gifts: [
        { gift_id: 'BDAY_COINS_250', icon: 'fa-solid fa-gift', title: 'Thưởng Sinh Nhật +250 Xu CLB', short_title: '+250 Xu CLB', description: 'Cộng trực tiếp 250 Xu CLB vào ví thành viên.' },
        { gift_id: 'BDAY_QUIZ_PLUS10', icon: 'fa-solid fa-award', title: 'Voucher Sinh Nhật +10 Điểm Trắc Nghiệm', short_title: '+10đ Trắc Nghiệm', description: 'Cộng thêm 10 điểm vào bài thi trắc nghiệm.' },
        { gift_id: 'BDAY_BADGE_2512', icon: 'fa-solid fa-wand-magic-sparkles', title: 'Huy Hiệu Kỷ Niệm Sinh Nhật CLB 25/12', short_title: 'Huy Hiệu 25/12', description: 'Huy hiệu phiên bản giới hạn 25/12.' }
      ]
    }
  }
];

// State nội bộ của phân hệ Quản lý Chiến Dịch
export let adminCampaignsList = [...DEFAULT_FALLBACK_CAMPAIGNS];
export let adminActiveCampaignId = 'OCT20';
export let adminSelectedCampaignId = 'OCT20';
export let adminLastEmailDispatch = null;
export let adminCampaignsLoaded = false;
export let adminMemberGiftsList = [];
export let adminCampaignActiveSubTab = 'gifts';
export let adminPrivilegeBoxConfig = null;
export let adminGiftFilterStatus = 'ALL';
export let adminGiftSearchKeyword = '';
export let adminBirthdayGuestInvites = [];

// Bản đồ lưu trữ tập hợp MSSV được chọn gửi email theo từng chiến dịch: { [campaignId]: Set<mssv> }
export const adminRecipientSelectionMap = {};

/**
 * Tải và hiển thị Tab Sự Kiện & Gửi Thư trên Admin Portal
 * @param {boolean} [force=false] Bắt buộc tải mới từ máy chủ (dùng khi bấm Làm mới)
 */
export async function loadAdminCampaigns(force = false) {
  const container = document.getElementById('admin-tab-campaigns');
  if (!container) return;

  const contentContainer = document.getElementById('admin-campaign-tab-content') || container;

  // Nếu đã nạp dữ liệu trước đó và không ép buộc làm mới (force): Giữ nguyên DOM tức thì (0ms), không đè skeleton
  if (adminCampaignsLoaded && !force && contentContainer.children.length > 0) {
    return;
  }

  // Hiển thị Skeleton Loading cho vùng dữ liệu động (chống giật layout CLS = 0, chỉ hiện lần đầu)
  contentContainer.innerHTML = renderCampaignTabSkeleton();

  const sanitizeCampaigns = (list) => {
    const mapped = (list || []).map(c => {
      const cid = c.campaign_id;
      const fb = DEFAULT_FALLBACK_CAMPAIGNS.find(f => f.campaign_id === cid);
      const rawConfig = (typeof c.config === 'string')
        ? (() => { try { return JSON.parse(c.config); } catch { return {}; } })()
        : (c.config && typeof c.config === 'object' ? c.config : {});
      const fbConfig = fb ? fb.config : {};

      let tpl = rawConfig.email_template || fbConfig.email_template || '';
      if (tpl && typeof tpl === 'string' && (tpl.includes('<div style=') || tpl.includes('<h2 style=') || tpl.includes('<blockquote'))) {
        tpl = fbConfig.email_template || '';
      }

      const isBirthday2512 = cid === 'BIRTHDAY_2512';
      const mergedConfig = {
        ...fbConfig,
        ...rawConfig,
        email_subject: rawConfig.email_subject || fbConfig.email_subject || '',
        email_template: tpl,
        target_audience: rawConfig.target_audience || fbConfig.target_audience || 'all',
        icon: isBirthday2512 ? '' : (rawConfig.icon || fbConfig.icon || '🎁'),
        icon_html: rawConfig.icon_html || fbConfig.icon_html || '',
        subtitle: rawConfig.subtitle || fbConfig.subtitle || '',
        web_link: rawConfig.web_link || fbConfig.web_link || '',
        gifts: Array.isArray(rawConfig.gifts) ? rawConfig.gifts : (fbConfig.gifts || [])
      };

      return {
        campaign_id: cid,
        title: c.title || (fb ? fb.title : cid),
        start_date: c.start_date || (fb ? fb.start_date : null),
        end_date: c.end_date || (fb ? fb.end_date : null),
        is_active: Boolean(c.is_active),
        config: mergedConfig
      };
    });

    // Đảm bảo preset BIRTHDAY_2512 luôn hiện diện để Admin chọn ngay cả khi DB chưa seed bản ghi mới
    if (!mapped.some(item => item.campaign_id === 'BIRTHDAY_2512')) {
      const bdayFallback = DEFAULT_FALLBACK_CAMPAIGNS.find(f => f.campaign_id === 'BIRTHDAY_2512');
      if (bdayFallback) mapped.push(bdayFallback);
    }
    return mapped;
  };

  try {
    const res = await callApi('getAllCampaigns', {}, { skipCache: force });
    if (res && res.success && res.data) {
      if (Array.isArray(res.data)) {
        adminCampaignsList = res.data.length > 0 ? sanitizeCampaigns(res.data) : DEFAULT_FALLBACK_CAMPAIGNS;
        const activeRow = adminCampaignsList.find(c => c.is_active);
        adminActiveCampaignId = (activeRow && activeRow.campaign_id) || res.active_campaign_id || 'NONE';
      } else {
        adminCampaignsList = (Array.isArray(res.data.campaigns) && res.data.campaigns.length > 0)
          ? sanitizeCampaigns(res.data.campaigns)
          : DEFAULT_FALLBACK_CAMPAIGNS;
        const activeRow = adminCampaignsList.find(c => c.is_active);
        adminActiveCampaignId = (activeRow && activeRow.campaign_id) || res.data.active_campaign_id || res.active_campaign_id || 'NONE';
        adminLastEmailDispatch = res.data.last_email_dispatch || res.data.lastEmailDispatch || null;
      }

      if (!adminSelectedCampaignId || adminSelectedCampaignId === 'NONE') {
        adminSelectedCampaignId = adminActiveCampaignId !== 'NONE' ? adminActiveCampaignId : 'OCT20';
      }
    }
  } catch (err) {
    console.warn('Không thể tải dữ liệu campaigns từ server, sử dụng cấu hình mặc định:', err);
    adminCampaignsList = DEFAULT_FALLBACK_CAMPAIGNS;
  }

  // Tải danh sách quà tặng đã nhận của thành viên (Member Gift Claims), cấu hình Kho quà, Phòng Live 25/12 & Mã mời khách
  try {
    const [giftsRes, boxCfgRes, bdayLiveRes, guestInvRes] = await Promise.all([
      callApi('getMemberGifts', { all: true }, { skipCache: force }),
      getPrivilegeBoxConfig({ skipCache: force }),
      callApi('getBirthdayLiveState', {}, { skipCache: force }).catch(() => null),
      callApi('adminGetGuestInvites', { campaign_id: 'BIRTHDAY_2512' }, { skipCache: force }).catch(() => null)
    ]);
    if (giftsRes && giftsRes.success && Array.isArray(giftsRes.data)) {
      adminMemberGiftsList = giftsRes.data;
    }
    if (boxCfgRes && boxCfgRes.success && boxCfgRes.data) {
      adminPrivilegeBoxConfig = boxCfgRes.data;
      appState.privilegeBoxConfig = boxCfgRes.data;
    }
    if (bdayLiveRes && bdayLiveRes.success && bdayLiveRes.data) {
      appState.birthdayLiveState = bdayLiveRes.data;
    }
    if (guestInvRes && guestInvRes.success && Array.isArray(guestInvRes.data)) {
      adminBirthdayGuestInvites = guestInvRes.data;
    }
  } catch (err) {
    console.warn('Không thể tải danh sách member gifts / cấu hình kho quà:', err);
  }

  adminCampaignsLoaded = true;
  renderAdminCampaignsView();
}

/**
 * Lấy danh sách thành viên hợp lệ theo cấu hình chiến dịch (Supabase v2.2 snake_case)
 * @param {Array} members
 * @param {Object} campaign
 */
function getCampaignEligibleMembers(members, campaign) {
  const targetAudience = (campaign && campaign.config && campaign.config.target_audience) || 'all';
  const isFemaleTarget = targetAudience === 'female';
  const targetMembers = (members || []).filter(m => {
    if (m.is_active === false) return false;
    if (isFemaleTarget) {
      return String(m.gender || '').trim().toLowerCase() === 'female';
    }
    return true;
  });
  const validEmailMembers = targetMembers.filter(m => m.email && String(m.email).includes('@'));
  return { targetMembers, validEmailMembers };
}

/**
 * Render lại giao diện Tab Sự Kiện
 */
export function renderAdminCampaignsView() {
  const tabEl = document.getElementById('admin-tab-campaigns');
  if (!tabEl) return;

  // 1. Cập nhật Bộ Chọn Sự Kiện (Campaign Selector Card) ở đầu tab
  const selectorContainer = document.getElementById('admin-campaign-selector-container');
  if (selectorContainer) {
    selectorContainer.innerHTML = renderAdminCampaignSelector(adminActiveCampaignId);
  }

  // 2. Cập nhật Vùng Nội dung chính của Tab Sự kiện
  const contentContainer = document.getElementById('admin-campaign-tab-content') || tabEl;
  const members = appState.members || [];

  const currentCamp = adminCampaignsList.find(c => c.campaign_id === adminSelectedCampaignId) || adminCampaignsList[0] || {};
  const { validEmailMembers } = getCampaignEligibleMembers(members, currentCamp);

  // Khởi tạo danh sách người nhận được chọn nếu chưa có
  if (!adminRecipientSelectionMap[adminSelectedCampaignId]) {
    adminRecipientSelectionMap[adminSelectedCampaignId] = new Set(validEmailMembers.map(m => m.mssv));
  }
  const currentSelectedSet = adminRecipientSelectionMap[adminSelectedCampaignId];

  contentContainer.innerHTML = renderAdminCampaignTabContent({
    campaigns: adminCampaignsList,
    activeCampaignId: adminActiveCampaignId,
    selectedCampaignId: adminSelectedCampaignId,
    members: members,
    lastDispatch: adminLastEmailDispatch,
    selectedMssvs: Array.from(currentSelectedSet),
    memberGifts: adminMemberGiftsList,
    activeSubTab: adminCampaignActiveSubTab,
    privilegeBoxConfig: adminPrivilegeBoxConfig,
    giftFilterStatus: adminGiftFilterStatus,
    giftSearchKeyword: adminGiftSearchKeyword,
    birthdayLiveState: appState.birthdayLiveState || null,
    birthdayGuestInvites: adminBirthdayGuestInvites
  });

  // Tự động gắn sự kiện input để Live Preview / Tìm kiếm phản hồi theo thời gian thực
  const subjInput = document.getElementById('admin-campaign-email-subject');
  const bodyInput = document.getElementById('admin-campaign-email-body');
  const linkInput = document.getElementById('admin-campaign-web-link');
  const giftSearchInput = document.getElementById('admin-gift-search-input');
  if (subjInput) subjInput.addEventListener('input', handleUpdateCampaignEmailPreview);
  if (bodyInput) bodyInput.addEventListener('input', handleUpdateCampaignEmailPreview);
  if (linkInput) linkInput.addEventListener('input', handleUpdateCampaignEmailPreview);
  if (giftSearchInput) {
    giftSearchInput.addEventListener('input', (e) => {
      adminGiftSearchKeyword = e.target.value || '';
      renderAdminCampaignsView();
      const restored = document.getElementById('admin-gift-search-input');
      if (restored) {
        restored.focus();
        const len = restored.value.length;
        restored.setSelectionRange(len, len);
      }
    });
  }
}

/**
 * Xử lý khi Admin chọn chuyển đổi sự kiện (áp dụng khi click nút ở bộ chọn sự kiện)
 * @param {string} campaignId ID chiến dịch hoặc 'NONE'
 * @param {HTMLElement} [triggerBtn] Nút bấm được click
 */
function syncAppStateActiveCampaign(campaignId) {
  if (!campaignId || campaignId === 'NONE') {
    appState.activeCampaign = null;
    return;
  }
  const matched = adminCampaignsList.find(c => c.campaign_id === campaignId);
  appState.activeCampaign = matched
    ? { ...matched, is_active: true }
    : { campaign_id: campaignId, is_active: true };
}

export async function handleSwitchAdminCampaign(campaignId, triggerBtn = null) {
  if (!campaignId) return;

  if (campaignId === 'NONE') {
    return handleSelectAdminCampaign('NONE', triggerBtn);
  }

  const btn = triggerBtn || document.querySelector(`[data-action="switch-admin-campaign"][data-campaign-id="${campaignId}"]`);
  if (btn) setButtonLoading(btn, true);

  try {
    const res = await setActiveCampaign(campaignId);
    if (res && res.success) {
      adminActiveCampaignId = campaignId;
      adminSelectedCampaignId = campaignId;
      adminCampaignsList = adminCampaignsList.map(c => ({
        ...c,
        is_active: c.campaign_id === campaignId
      }));
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bht_active_campaign', campaignId);
      }
      syncAppStateActiveCampaign(campaignId);
      broadcastDataSync('activeCampaign');
      syncCornerFlower();
      showToast(res.message || `Đã kích hoạt sự kiện "${campaignId}" thành công!`, 'success');
      renderAdminCampaignsView();
    } else {
      showToast(res ? res.message : 'Không thể kích hoạt sự kiện!', 'error');
    }
  } catch (err) {
    showToast('Lỗi khi cập nhật sự kiện: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

/**
 * Xử lý khi Admin chọn một Chiến dịch Sự kiện khác từ danh mục (preset card)
 * @param {string} campaignId ID chiến dịch hoặc 'NONE'
 * @param {HTMLElement} [triggerBtn] Nút bấm được click
 */
export async function handleSelectAdminCampaign(campaignId, triggerBtn = null) {
  if (!campaignId) return;

  if (campaignId === 'NONE') {
    const isConfirm = confirm('Bạn có chắc chắn muốn TẮT toàn bộ sự kiện để đưa Cổng học thuật về giao diện tiêu chuẩn?');
    if (!isConfirm) return;

    const btn = triggerBtn || document.querySelector('[data-action="select-admin-campaign"][data-campaign-id="NONE"]');
    if (btn) setButtonLoading(btn, true);

    try {
      const res = await callApi('setActiveCampaign', { campaign_id: 'NONE' });
      if (res && res.success) {
        adminActiveCampaignId = 'NONE';
        adminCampaignsList = adminCampaignsList.map(c => ({ ...c, is_active: false }));
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('bht_active_campaign', 'NONE');
        }
        syncAppStateActiveCampaign('NONE');
        broadcastDataSync('activeCampaign');
        syncCornerFlower();
        showToast('Đã tắt sự kiện! Giao diện cổng trở về chế độ tiêu chuẩn.', 'success');
        renderAdminCampaignsView();
      } else {
        showToast(res.message || 'Lỗi khi tắt sự kiện!', 'error');
      }
    } catch (err) {
      showToast('Lỗi: ' + (err.message || err.toString()), 'error');
    } finally {
      if (btn) setButtonLoading(btn, false);
    }
    return;
  }

  // Chọn chiến dịch để xem và chỉnh sửa cấu hình
  adminSelectedCampaignId = campaignId;
  renderAdminCampaignsView();
}

/**
 * Lưu lịch trình hẹn giờ & nội dung thư cho chiến dịch
 * @param {string} campaignId
 * @param {HTMLElement} [triggerBtn] Nút bấm được click
 */
export async function handleSaveCampaignSchedule(campaignId, triggerBtn = null) {
  const targetId = campaignId || adminSelectedCampaignId;
  const startInput = document.getElementById('admin-campaign-start-time');
  const endInput = document.getElementById('admin-campaign-end-time');
  const audienceSelect = document.getElementById('admin-campaign-target-audience');
  const subjectInput = document.getElementById('admin-campaign-email-subject');
  const bodyInput = document.getElementById('admin-campaign-email-body');
  const linkInput = document.getElementById('admin-campaign-web-link');

  const startDate = startInput ? startInput.value : '';
  const endDate = endInput ? endInput.value : '';
  const targetAudience = audienceSelect ? audienceSelect.value : 'all';
  const emailSubject = subjectInput ? subjectInput.value.trim() : '';
  const emailTemplate = bodyInput ? bodyInput.value.trim() : '';
  const webLink = linkInput ? linkInput.value.trim() : '';

  if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
    showToast('Thời gian bắt đầu không thể diễn ra sau thời gian kết thúc!', 'warning');
    return;
  }

  const btn = triggerBtn || document.getElementById('btn-save-campaign-schedule') || document.querySelector('[data-action="save-campaign-schedule"]');
  if (btn) setButtonLoading(btn, true);

  try {
    const existingCamp = adminCampaignsList.find(c => c.campaign_id === targetId) || {};
    const existingConfig = (existingCamp.config && typeof existingCamp.config === 'object') ? existingCamp.config : {};
    const updatedConfig = {
      ...existingConfig,
      schedule_date: startDate,
      target_audience: targetAudience,
      email_subject: emailSubject,
      email_template: emailTemplate,
      web_link: webLink
    };

    const res = await callApi('saveCampaignConfig', {
      campaign_id: targetId,
      title: existingCamp.title || targetId,
      start_date: startDate,
      end_date: endDate,
      is_active: true,
      config: updatedConfig
    });

    if (res && res.success) {
      adminActiveCampaignId = targetId;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('bht_active_campaign', targetId);
      }
      adminCampaignsList = adminCampaignsList.map(c =>
        c.campaign_id === targetId
          ? {
              ...c,
              start_date: startDate,
              end_date: endDate,
              is_active: true,
              config: updatedConfig
            }
          : { ...c, is_active: false }
      );

      syncAppStateActiveCampaign(targetId);
      broadcastDataSync('activeCampaign');
      syncCornerFlower();
      showToast(`Đã kích hoạt và lưu lịch trình sự kiện "${targetId}" thành công!`, 'success');
      renderAdminCampaignsView();
    } else {
      showToast(res.message || 'Không thể lưu cấu hình sự kiện!', 'error');
    }
  } catch (err) {
    showToast('Lỗi lưu cấu hình: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

/**
 * Chèn thẻ biến nhanh vào ô soạn thảo email tại vị trí con trỏ
 * @param {string} tag Tên tag như {HoTen}, {MSSV}, {TenQua}, {MaVoucher}
 */
export function handleInsertCampaignEmailTag(tag) {
  const textarea = document.getElementById('admin-campaign-email-body');
  if (!textarea || !tag) return;

  const start = textarea.selectionStart || 0;
  const end = textarea.selectionEnd || 0;
  const text = textarea.value;

  textarea.value = text.substring(0, start) + tag + text.substring(end);
  textarea.focus();
  textarea.selectionStart = textarea.selectionEnd = start + tag.length;

  handleUpdateCampaignEmailPreview();
}

/**
 * Cập nhật tức thì khung Live Preview Email bên phải
 */
export function handleUpdateCampaignEmailPreview() {
  const subjectInput = document.getElementById('admin-campaign-email-subject');
  const bodyInput = document.getElementById('admin-campaign-email-body');
  const linkInput = document.getElementById('admin-campaign-web-link');
  const previewSubjectEl = document.getElementById('email-preview-subject');
  const previewBodyEl = document.getElementById('email-preview-body');
  const ctaBtnEl = document.getElementById('email-preview-cta-btn');

  if (!previewSubjectEl || !previewBodyEl) return;

  const currentCamp = adminCampaignsList.find(c => c.campaign_id === adminSelectedCampaignId) || {
    title: 'Hộp Quà May Mắn',
    config: {}
  };
  const { validEmailMembers, targetMembers } = getCampaignEligibleMembers(appState.members || [], currentCamp);
  const sampleMember = validEmailMembers[0] || targetMembers[0] || {
    full_name: 'Nguyễn Thu Trang',
    mssv: '2251120002'
  };
  const sampleName = sampleMember.full_name || 'Nguyễn Thu Trang';
  const sampleMssv = sampleMember.mssv || '2251120002';

  const defaultWebOrigin = (typeof window !== 'undefined' && window.location && window.location.origin) 
    ? (window.location.origin + window.location.pathname) 
    : 'https://vnuf2-itc.edu.vn/app';
  const webLink = (linkInput && linkInput.value.trim()) 
    ? linkInput.value.trim() 
    : ((currentCamp.config && currentCamp.config.web_link) || defaultWebOrigin);

  if (ctaBtnEl) {
    ctaBtnEl.setAttribute('href', webLink);
  }

  const rawSubject = subjectInput ? subjectInput.value : '';
  const rawBody = bodyInput ? bodyInput.value : '';

  previewSubjectEl.textContent = rawSubject
    .replace(/\{HoTen\}/g, sampleName)
    .replace(/\{MSSV\}/g, sampleMssv)
    .replace(/\{TenSuKien\}/g, currentCamp.title);

  const formattedBody = rawBody
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{HoTen\}/g, `<strong>${sampleName}</strong>`)
    .replace(/\{MSSV\}/g, `<code class="font-mono text-accent font-semibold">${sampleMssv}</code>`)
    .replace(/\{TenSuKien\}/g, `<strong>${currentCamp.title}</strong>`)
    .replace(/\{LinkWeb\}/g, `<a href="${escapeHTML(sanitizeUrl(webLink))}" target="_blank" rel="noopener noreferrer" class="text-accent underline font-mono break-all">${escapeHTML(webLink)}</a>`)
    .replace(/\n/g, '<br>');

  previewBodyEl.innerHTML = formattedBody;
}

/**
 * Xử lý toggle checkbox của từng người nhận trong danh sách
 * @param {string} mssv Mã sinh viên
 * @param {boolean} isChecked Trạng thái tick
 */
export function handleToggleCampaignRecipientCheckbox(mssv, isChecked) {
  if (!mssv) return;

  if (!adminRecipientSelectionMap[adminSelectedCampaignId]) {
    adminRecipientSelectionMap[adminSelectedCampaignId] = new Set();
  }
  const set = adminRecipientSelectionMap[adminSelectedCampaignId];

  if (isChecked) {
    set.add(mssv);
  } else {
    set.delete(mssv);
  }

  updateCampaignRecipientSelectionUI();
}

/**
 * Xử lý checkbox "Chọn tất cả" / "Bỏ chọn tất cả"
 * @param {boolean} isChecked
 */
export function handleToggleCampaignSelectAll(isChecked) {
  const members = appState.members || [];
  const currentCamp = adminCampaignsList.find(c => c.campaign_id === adminSelectedCampaignId) || adminCampaignsList[0] || {};
  const { validEmailMembers } = getCampaignEligibleMembers(members, currentCamp);
  const validMssvs = validEmailMembers.map(m => m.mssv);

  if (!adminRecipientSelectionMap[adminSelectedCampaignId]) {
    adminRecipientSelectionMap[adminSelectedCampaignId] = new Set();
  }
  const set = adminRecipientSelectionMap[adminSelectedCampaignId];

  if (isChecked) {
    validMssvs.forEach(id => set.add(id));
  } else {
    set.clear();
  }

  // Đồng bộ nhanh tất cả checkbox trên bảng
  const checkboxes = document.querySelectorAll('.js-campaign-recipient-cb');
  checkboxes.forEach(cb => {
    cb.checked = isChecked;
    const tr = cb.closest('tr');
    if (tr) {
      if (isChecked) tr.classList.add('bg-accent-soft/10');
      else tr.classList.remove('bg-accent-soft/10');
    }
  });

  updateCampaignRecipientSelectionUI();
}

/**
 * Nút Chọn Tất Cả người nhận
 */
export function handleSelectAllCampaignRecipients() {
  handleToggleCampaignSelectAll(true);
}

/**
 * Nút Bỏ Chọn Tất Cả người nhận
 */
export function handleDeselectAllCampaignRecipients() {
  handleToggleCampaignSelectAll(false);
}

/**
 * Cập nhật giao diện thanh điều khiển và nút gửi nhanh mà không reload DOM
 */
function updateCampaignRecipientSelectionUI() {
  const members = appState.members || [];
  const currentCamp = adminCampaignsList.find(c => c.campaign_id === adminSelectedCampaignId) || adminCampaignsList[0] || {};
  const { validEmailMembers } = getCampaignEligibleMembers(members, currentCamp);
  const set = adminRecipientSelectionMap[adminSelectedCampaignId] || new Set();
  const selectedCount = validEmailMembers.filter(m => set.has(m.mssv)).length;
  const isAll = (validEmailMembers.length > 0 && selectedCount === validEmailMembers.length);

  // 1. Cập nhật Badge số lượng
  const badgeEl = document.getElementById('campaign-selected-count-badge');
  if (badgeEl) {
    badgeEl.textContent = `Đã chọn: ${selectedCount} / ${validEmailMembers.length} người`;
  }

  // 2. Cập nhật Thẻ Thống Kê
  const statEl = document.getElementById('stat-selected-recipients-count');
  if (statEl) {
    statEl.innerHTML = `${selectedCount} <span class="text-xs font-normal text-ink-muted">/ ${validEmailMembers.length} có mail</span>`;
  }

  // 3. Cập nhật Nút Phát Gửi
  const btn = document.getElementById('btn-dispatch-campaign-bulk-email');
  const btnLabel = document.getElementById('btn-dispatch-campaign-label');
  if (btn) {
    btn.disabled = (selectedCount === 0);
  }
  if (btnLabel) {
    btnLabel.textContent = `Gửi Email Tới ${selectedCount} Người Đã Chọn`;
  }

  // 4. Cập nhật Checkbox Chọn Tất Cả
  const selectAllCb = document.getElementById('campaign-select-all-checkbox');
  if (selectAllCb) {
    selectAllCb.checked = isAll;
  }
}

/**
 * Xử lý phát gửi email hàng loạt tới các thành viên ĐƯỢC CHỌN
 * @param {string} campaignId
 * @param {HTMLElement} [triggerBtn] Nút bấm được click
 */
export async function handleDispatchCampaignBulkEmail(campaignId, triggerBtn = null) {
  const targetId = campaignId || adminSelectedCampaignId;
  const subjectInput = document.getElementById('admin-campaign-email-subject');
  const bodyInput = document.getElementById('admin-campaign-email-body');
  const linkInput = document.getElementById('admin-campaign-web-link');
  const audienceSelect = document.getElementById('admin-campaign-target-audience');

  const subject = subjectInput ? subjectInput.value.trim() : '';
  const template = bodyInput ? bodyInput.value.trim() : '';
  const webLink = linkInput ? linkInput.value.trim() : '';
  const targetFilter = audienceSelect ? audienceSelect.value : 'all';

  const set = adminRecipientSelectionMap[targetId] || new Set();
  const selectedMssvs = Array.from(set);

  if (selectedMssvs.length === 0) {
    showToast('Vui lòng chọn ít nhất 1 thành viên có email hợp lệ để gửi thư!', 'warning');
    return;
  }

  const isConfirmed = confirm(`XÁC NHẬN PHÁT GỬI EMAIL HÀNG LOẠT:\n\n• Chiến dịch: ${targetId}\n• Số lượng người nhận: ${selectedMssvs.length} sinh viên đã chọn\n• Hệ thống sẽ gửi email mời các bạn vào mở hộp quà bí ẩn.\n\nBạn có chắc chắn muốn phát gửi ngay bây giờ?`);
  if (!isConfirmed) return;

  const btn = triggerBtn || document.getElementById('btn-dispatch-campaign-bulk-email') || document.querySelector('[data-action="dispatch-campaign-bulk-email"]');
  if (btn) setButtonLoading(btn, true);

  try {
    const res = await callApi('sendEventBulkEmail', {
      campaign_id: targetId,
      subject,
      template,
      target_filter: targetFilter,
      web_link: webLink,
      selected_mssvs: selectedMssvs
    });

    if (res && res.success && res.data) {
      adminLastEmailDispatch = res.data;
      const sentCount = res.data.sent_count ?? res.data.sentCount ?? selectedMssvs.length;
      showToast(res.message || `Đã phát gửi thành công ${sentCount} email!`, 'success');
      renderAdminCampaignsView();
    } else {
      showToast(res.message || 'Lỗi khi phát gửi email hàng loạt!', 'error');
    }
  } catch (err) {
    showToast('Lỗi gửi email: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

/**
 * Chuyển đổi sub-tab trong Sự Kiện & Email ('gifts' | 'campaigns')
 */
export function handleSwitchAdminCampaignSubTab(subtab) {
  adminCampaignActiveSubTab = subtab === 'gifts' ? 'gifts' : 'campaigns';
  renderAdminCampaignsView();
}

/**
 * Lọc bảng voucher theo trạng thái
 */
export function handleFilterAdminGifts(status) {
  adminGiftFilterStatus = status || 'ALL';
  renderAdminCampaignsView();
}

/**
 * Lưu cấu hình Hộp Quà Đặc Quyền & Tủ Quà Đổi Xu
 */
export async function handleSavePrivilegeBoxConfig(triggerBtn = null) {
  const btn = triggerBtn || document.getElementById('btn-save-privilege-box-config');
  if (btn) setButtonLoading(btn, true);

  try {
    const isEnabled = Boolean(document.getElementById('priv-box-enabled')?.checked);
    const subtitle = document.getElementById('priv-box-subtitle')?.value?.trim() || 'Hộp Quà Đặc Quyền Học Thuật';
    const title = document.getElementById('priv-box-title')?.value?.trim() || 'Đặc Quyền Chuyên Môn & Hỗ Trợ Kỹ Thuật Dành Cho Thành Viên';
    const description = document.getElementById('priv-box-description')?.value?.trim() || '';

    const boxGifts = Array.from(document.querySelectorAll('.js-priv-box-gift-row')).map(row => ({
      gift_id: row.dataset.giftId || '',
      icon: row.querySelector('.js-gift-icon')?.value?.trim() || '🎁',
      title: row.querySelector('.js-gift-title')?.value?.trim() || '',
      short_title: row.querySelector('.js-gift-title')?.value?.trim() || '',
      description: row.querySelector('.js-gift-desc')?.value?.trim() || '',
      is_active: Boolean(row.querySelector('.js-gift-active')?.checked)
    })).filter(g => g.gift_id);

    const shopItems = Array.from(document.querySelectorAll('.js-priv-shop-row')).map(row => ({
      gift_id: row.dataset.giftId || '',
      title: row.querySelector('.js-shop-title')?.value?.trim() || '',
      cost: Math.max(0, Number(row.querySelector('.js-shop-cost')?.value) || 0),
      description: row.querySelector('.js-shop-desc')?.value?.trim() || '',
      is_active: Boolean(row.querySelector('.js-shop-active')?.checked)
    })).filter(s => s.gift_id);

    const configPayload = {
      is_enabled: isEnabled,
      subtitle,
      title,
      description,
      box_gifts: boxGifts,
      shop_items: shopItems
    };

    const res = await savePrivilegeBoxConfig(configPayload);
    if (res && res.success) {
      adminPrivilegeBoxConfig = configPayload;
      appState.privilegeBoxConfig = configPayload;
      if (typeof localStorage !== 'undefined') {
        try { localStorage.setItem('bht_privilege_box_config', JSON.stringify(configPayload)); } catch {}
      }
      broadcastDataSync('privilegeBoxConfig');
      showToast(res.message || 'Đã lưu cấu hình Kho Quà & Đặc Quyền!', 'success');
    } else {
      showToast((res && res.message) || 'Không thể lưu cấu hình!', 'error');
    }
  } catch (err) {
    showToast('Lỗi lưu cấu hình: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

/**
 * Admin cập nhật trạng thái voucher của thành viên (used | revoked | active)
 */
export async function handleAdminUpdateGiftStatus({ id, claimCode, status }, triggerBtn = null) {
  if (!status) return;
  if (status === 'revoked' && !confirm(`Bạn có chắc chắn muốn thu hồi voucher ${claimCode || ''}?`)) {
    return;
  }
  if (triggerBtn) setButtonLoading(triggerBtn, true);

  try {
    const res = await updateMemberGiftStatus({
      id: id || undefined,
      claim_code: claimCode || undefined,
      status
    });
    if (res && res.success && res.data) {
      const updated = res.data;
      adminMemberGiftsList = adminMemberGiftsList.map(g =>
        ((updated.id && g.id === updated.id) || (updated.claim_code && g.claim_code === updated.claim_code))
          ? { ...g, ...updated }
          : g
      );
      showToast(res.message || 'Đã cập nhật trạng thái voucher!', 'success');
      renderAdminCampaignsView();
    } else {
      showToast((res && res.message) || 'Không thể cập nhật trạng thái!', 'error');
    }
  } catch (err) {
    showToast('Lỗi cập nhật voucher: ' + (err.message || err.toString()), 'error');
  } finally {
    if (triggerBtn) setButtonLoading(triggerBtn, false);
  }
}

/**
 * Admin cấp tặng quà/voucher thủ công cho thành viên
 */
export async function handleAdminGrantMemberGift(triggerBtn = null) {
  const mssv = document.getElementById('admin-grant-gift-mssv')?.value?.trim();
  const giftSelect = document.getElementById('admin-grant-gift-id');
  const giftId = giftSelect?.value?.trim();
  const selectedOpt = giftSelect?.selectedOptions?.[0];
  const giftName = selectedOpt?.dataset?.name || selectedOpt?.textContent || giftId;

  if (!mssv || !giftId) {
    showToast('Vui lòng chọn thành viên và phần quà cần cấp tặng!', 'warning');
    return;
  }

  const btn = triggerBtn || document.getElementById('btn-admin-grant-gift');
  if (btn) setButtonLoading(btn, true);

  try {
    const res = await grantMemberGift({
      mssv,
      gift_id: giftId,
      gift_name: giftName,
      gift_type: 'privilege'
    });
    if (res && res.success && res.data) {
      adminMemberGiftsList = [res.data, ...adminMemberGiftsList];
      showToast(res.message || `Đã cấp tặng quà cho ${mssv}!`, 'success');
      renderAdminCampaignsView();
    } else {
      showToast((res && res.message) || 'Không thể cấp tặng quà!', 'error');
    }
  } catch (err) {
    showToast('Lỗi cấp tặng quà: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

// ====================================================================
// QUẢN LÝ MÃ MỜI THẦY CÔ & KHÁCH MỜI 25/12 (TRACK B)
// ====================================================================

function buildGuestInviteUrl(code) {
  const params = new URLSearchParams();
  params.set('room', 'birthday-2512');
  params.set('invite', String(code || '').trim().toUpperCase());
  if (isDevMode()) params.set('dev', '1');
  if (isMockMode()) params.set('mock', '1');
  if (typeof window === 'undefined' || !window.location) return `?${params.toString()}`;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?${params.toString()}`;
}

export async function handleAdminCreateGuestInvite(formEl) {
  const mode = String((formEl?.querySelector('#guest-invite-mode')?.value) || 'personal_teacher');
  const fullName = String((formEl?.querySelector('#guest-invite-name')?.value) || '').trim();
  const guestTitle = String((formEl?.querySelector('#guest-invite-title')?.value) || 'Khách mời').trim();
  const orgOrLimit = String((formEl?.querySelector('#guest-invite-org')?.value) || '').trim();
  if (!fullName) {
    showToast('Vui lòng nhập Họ tên / Nhãn cho mã mời.', 'warning');
    return;
  }

  const isMulti = mode === 'walkin_multi';
  const parsedLimit = isMulti ? parseInt(orgOrLimit, 10) : 1;
  const maxUses = isMulti ? (Number.isFinite(parsedLimit) && parsedLimit >= 2 ? parsedLimit : 30) : 1;
  const organization = isMulti && /^\d+$/.test(orgOrLimit) ? '' : orgOrLimit;
  const participantRole = mode === 'personal_teacher' ? 'teacher' : 'guest';

  const btn = document.getElementById('btn-create-guest-invite');
  if (btn) setButtonLoading(btn, true);
  try {
    const res = await callApi('adminCreateGuestInvite', {
      campaign_id: 'BIRTHDAY_2512',
      full_name: fullName,
      guest_title: guestTitle,
      organization,
      participant_role: participantRole,
      is_multi_use: isMulti,
      max_uses: maxUses
    }, { skipCache: true });
    if (res && res.success && res.data) {
      adminBirthdayGuestInvites = [res.data, ...adminBirthdayGuestInvites];
      showToast(res.message || 'Đã tạo mã mời thành công!', 'success');
      renderAdminCampaignsView();
    } else {
      showToast((res && res.message) || 'Không thể tạo mã mời.', 'error');
    }
  } catch (err) {
    showToast('Lỗi tạo mã mời: ' + (err.message || err.toString()), 'error');
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

export async function handleAdminCopyGuestInviteLink(code) {
  const url = buildGuestInviteUrl(code);
  const ok = await copyTextToClipboard(url);
  if (ok) {
    showToast(`Đã copy link mời riêng (${code})!`, 'success');
    return;
  }
  if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
    window.prompt('Copy link mời riêng bên dưới:', url);
  } else {
    showToast(`Link mời: ${url}`, 'info');
  }
}

export async function handleAdminShowGuestInviteQr(code, name = '', title = '') {
  const url = buildGuestInviteUrl(code);
  const { renderQrCodeSvg } = await import('../birthday2512Svg.js');
  const qrSvg = renderQrCodeSvg(url, 220);

  let modal = document.getElementById('modal-admin-guest-qr');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modal-admin-guest-qr';
    modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm';
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden');
  modal.innerHTML = `
    <div class="bht-card bg-surface border border-hairline rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
      <div class="flex items-center justify-between gap-2 border-b border-hairline pb-3">
        <div class="text-left">
          <span class="bht-badge-mono text-[10px] text-amber-600 dark:text-amber-400">QR MỜI CÁ NHÂN · 25/12</span>
          <h4 class="text-sm font-bold text-ink mt-0.5">${escapeHTML(title ? `${title} · ${name}` : (name || 'Khách mời 25/12'))}</h4>
        </div>
        <button type="button" data-action="close-admin-guest-qr-modal" class="w-8 h-8 rounded-full hover:bg-subtle text-ink-muted flex items-center justify-center">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="inline-block p-3 bg-white rounded-2xl border border-hairline shadow-sm">${qrSvg}</div>
      <div class="space-y-1">
        <p class="font-mono text-sm font-bold text-ink select-all">${escapeHTML(code)}</p>
        <p class="text-[11px] text-ink-muted break-all">${escapeHTML(url)}</p>
      </div>
      <div class="flex items-center gap-2 pt-1">
        <button type="button" data-action="admin-copy-guest-invite" data-code="${escapeHTML(code)}" class="bht-btn bht-btn-primary flex-1 text-xs py-2.5 font-bold">
          <i class="fa-regular fa-copy mr-1.5"></i>Copy Link mời
        </button>
        <button type="button" data-action="close-admin-guest-qr-modal" class="bht-btn bht-btn-secondary text-xs px-4 py-2.5">Đóng</button>
      </div>
    </div>
  `;
}

export function closeAdminGuestQrModal() {
  const modal = document.getElementById('modal-admin-guest-qr');
  if (modal) modal.classList.add('hidden');
}

export async function handleAdminRegenerateGuestInvite(id, btnEl) {
  if (!confirm('Đổi sang mã mời mới? Mã cũ sẽ lập tức mất hiệu lực.')) return;
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const res = await callApi('adminRegenerateGuestInvite', { id: Number(id), campaign_id: 'BIRTHDAY_2512' }, { skipCache: true });
    if (res && res.success && res.data) {
      adminBirthdayGuestInvites = adminBirthdayGuestInvites.map((r) => (Number(r.id) === Number(id) ? { ...r, ...res.data } : r));
      showToast(res.message || 'Đã cấp lại mã mời mới!', 'success');
      renderAdminCampaignsView();
    } else {
      showToast((res && res.message) || 'Không thể đổi mã mời.', 'error');
    }
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export async function handleAdminToggleRevokeGuestInvite(id, btnEl) {
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const res = await callApi('adminToggleRevokeGuestInvite', { id: Number(id), campaign_id: 'BIRTHDAY_2512' }, { skipCache: true });
    if (res && res.success && res.data) {
      adminBirthdayGuestInvites = adminBirthdayGuestInvites.map((r) => (Number(r.id) === Number(id) ? { ...r, ...res.data } : r));
      showToast(res.message || 'Đã cập nhật trạng thái mã mời.', 'success');
      renderAdminCampaignsView();
    } else {
      showToast((res && res.message) || 'Không thể cập nhật mã mời.', 'error');
    }
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}

export async function handleAdminDeleteGuestInvite(id, btnEl) {
  if (!confirm('Xóa hẳn mã mời này và lời chúc gắn với nó (nếu có)?')) return;
  if (btnEl) setButtonLoading(btnEl, true);
  try {
    const res = await callApi('adminDeleteGuestInvite', { id: Number(id), campaign_id: 'BIRTHDAY_2512' }, { skipCache: true });
    if (res && res.success) {
      adminBirthdayGuestInvites = adminBirthdayGuestInvites.filter((r) => Number(r.id) !== Number(id));
      showToast(res.message || 'Đã xóa mã mời.', 'success');
      renderAdminCampaignsView();
    } else {
      showToast((res && res.message) || 'Không thể xóa mã mời.', 'error');
    }
  } finally {
    if (btnEl) setButtonLoading(btnEl, false);
  }
}
