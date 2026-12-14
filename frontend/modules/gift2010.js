// ====================================================================
// MODULE QUÀ TẶNG & EASTER EGG 20/10 (ACADEMIC 20/10 GIFT MODULE)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Hỗ trợ:
// 1. Nhận diện thành viên Nữ chính xác (gender === 'female' hoặc phân tích tên đệm)
// 2. Thuật toán Deterministic Gift (Hash theo MSSV) - Cố định 1 món quà duy nhất
//    dù đăng nhập trên điện thoại, máy tính cá nhân hay phòng máy trường.
// 3. Đồng bộ đa thiết bị tức thì qua Supabase API + Cache LocalStorage.
// ====================================================================

import { callApi, saveMemberGift, isMockMode } from '../services/api.js';
import { ensureStylesheetLoaded } from '../services/viewLoader.js';
import { appState, showToast, escapeHtml } from './ui.js';
import { escapeHTML } from '../utils/dom.js';

/**
 * Danh mục 3 Thẻ Đặc Quyền Học Thuật trong Tủ Quà đổi bằng Xu CLB
 */
export const PRIVILEGE_SHOP_ITEMS = [
  {
    id: 'DEADLINE_24H',
    gift_id: 'DEADLINE_24H',
    title: '🎫 Thẻ Gia Hạn Deadline (+24h)',
    cost: 200,
    icon: 'fa-solid fa-clock-rotate-left',
    iconColor: 'text-emerald-500',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    description: 'Đặc quyền cộng thêm 24 giờ cho một bài tập thực hành bất kỳ mà không bị tính nộp muộn.'
  },
  {
    id: 'BONUS_10PT',
    gift_id: 'BONUS_10PT',
    title: '🏅 Thẻ Điểm Thưởng Học Thuật (+10 điểm)',
    cost: 300,
    icon: 'fa-solid fa-award',
    iconColor: 'text-amber-500',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    description: 'Cộng trực tiếp 10 điểm vào điểm số của một bài tập thực hành hoặc bài trắc nghiệm Quiz bất kỳ.'
  },
  {
    id: 'VIP_DEBUG',
    gift_id: 'VIP_DEBUG',
    title: '🛠️ Thẻ VIP Debug 1-1 Ban Chuyên Môn',
    cost: 500,
    icon: 'fa-solid fa-wand-magic-sparkles',
    iconColor: 'text-purple-500',
    badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    description: 'Quyền hẹn lịch hỗ trợ kỹ thuật trực tiếp 1-1 cùng Ban Chủ nhiệm để gỡ bug đồ án bài tập lớn.'
  }
];

/**
 * Lấy danh sách thẻ đặc quyền trong Tủ Quà Đổi Xu (ưu tiên cấu hình Admin từ system_configs)
 */
export function getConfiguredShopItems() {
  const cfg = appState.privilegeBoxConfig || (() => {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem('bht_privilege_box_config');
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  })();
  if (cfg && Array.isArray(cfg.shop_items) && cfg.shop_items.length > 0) {
    return cfg.shop_items
      .filter(s => s.is_active !== false)
      .map(s => {
        const base = PRIVILEGE_SHOP_ITEMS.find(p => p.gift_id === s.gift_id) || PRIVILEGE_SHOP_ITEMS[0];
        return {
          ...base,
          id: s.gift_id,
          gift_id: s.gift_id,
          title: s.title || base.title,
          cost: Number(s.cost ?? base.cost),
          description: s.description || base.description
        };
      });
  }
  return PRIVILEGE_SHOP_ITEMS;
}

function getNormalizedPrivilegeMssv() {
  const raw = (appState.user && appState.user.mssv)
    || (appState.quizProfile && appState.quizProfile.mssv)
    || (typeof localStorage !== 'undefined' && localStorage.getItem('bht_mssv'))
    || '';
  return String(raw).trim().toUpperCase();
}

function resolvePrivilegeCoinsBalance(mssv) {
  const rawServerCoins = appState.quizProfile?.coins_balance ?? appState.user?.coins_balance;
  if (rawServerCoins !== undefined && rawServerCoins !== null && Number.isFinite(Number(rawServerCoins))) {
    return Math.max(0, Number(rawServerCoins));
  }
  const localCoins = (mssv && typeof localStorage !== 'undefined')
    ? Number(localStorage.getItem(`bht_coins_${mssv}`) || 0)
    : 0;
  return Math.max(0, Number.isFinite(localCoins) ? localCoins : 0);
}

function collectUserGiftsForShop(mssv) {
  const rawList = [];
  if (appState.user && Array.isArray(appState.user.member_gifts)) rawList.push(...appState.user.member_gifts);
  if (Array.isArray(appState.member_gifts)) rawList.push(...appState.member_gifts);
  if (mssv && typeof localStorage !== 'undefined') {
    try {
      const cached = localStorage.getItem(`bht_claimed_gift_${mssv}`);
      if (cached) rawList.push(JSON.parse(cached));
    } catch (_) {}
  }

  const seen = new Set();
  const result = [];
  rawList.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const norm = normalizeGiftObject(item);
    if (mssv && norm.mssv && String(norm.mssv).trim().toUpperCase() !== mssv) return;
    const key = String(norm.claim_code || norm.id || `${norm.gift_id}_${norm.claimed_at || ''}`);
    if (seen.has(key)) return;
    seen.add(key);
    result.push(norm);
  });
  return result;
}

/**
 * Mở modal Tủ Quà Đặc Quyền đổi bằng Xu CLB
 */
export function openPrivilegeShopModal() {
  let modal = document.getElementById('modal-privilege-shop');
  if (!modal) {
    const modalHtml = `
      <div id="modal-privilege-shop" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
        <div class="bht-card p-5 sm:p-6 w-full max-w-xl rounded-2xl bg-surface border border-hairline shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-hairline">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center text-base">
                <i class="fa-solid fa-store"></i>
              </div>
              <div>
                <h3 class="font-bold text-base text-ink">Tủ Quà Đặc Quyền Học Thuật</h3>
                <p class="text-xs text-ink-muted">Sử dụng Xu CLB tích lũy từ nhiệm vụ tuần &amp; Đấu trường để đổi thẻ đặc quyền</p>
              </div>
            </div>
            <button data-action="close-privilege-shop" class="bht-btn bht-btn-ghost bht-btn-icon text-xs text-ink-muted hover:text-ink">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div id="privilege-shop-items-container" class="space-y-3"></div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    modal = document.getElementById('modal-privilege-shop');
  }

  const container = document.getElementById('privilege-shop-items-container');
  if (container) {
    const mssv = getNormalizedPrivilegeMssv();
    const userCoins = resolvePrivilegeCoinsBalance(mssv);
    const configuredShop = getConfiguredShopItems();
    const userGifts = collectUserGiftsForShop(mssv);

    const giftBagHtml = `
      <div class="pt-3 mt-2 border-t border-hairline space-y-2">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-bold uppercase tracking-wider text-ink flex items-center gap-1.5">
            <i class="fa-solid fa-suitcase text-accent"></i>
            <span>Túi quà &amp; Thẻ của bạn (${userGifts.length})</span>
          </h4>
        </div>
        ${userGifts.length === 0 ? `
          <div class="p-3 rounded-xl bg-subtle/50 border border-hairline text-xs text-ink-muted text-center">
            Bạn chưa sở hữu thẻ đặc quyền nào. Hãy dùng Xu CLB ở trên để đổi thẻ!
          </div>
        ` : `
          <div class="space-y-2">
            ${userGifts.map(g => {
              const isActive = String(g.status || 'active').toLowerCase() === 'active';
              return `
                <div class="p-2.5 rounded-xl border ${isActive ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-hairline bg-subtle/40 opacity-75'} flex items-center justify-between gap-2.5">
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-ink truncate">${escapeHTML(g.gift_name || g.gift_id || 'Thẻ đặc quyền')}</div>
                    <div class="text-[11px] font-mono text-ink-muted mt-0.5">
                      Mã: <strong class="text-ink">${escapeHTML(g.claim_code || '--')}</strong>
                    </div>
                  </div>
                  <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${isActive ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' : 'bg-subtle text-ink-muted border border-hairline'}">
                    ${isActive ? 'Sẵn sàng dùng' : escapeHTML(String(g.status || 'Đã dùng'))}
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    container.innerHTML = `
      <div class="p-3 rounded-xl bg-subtle/80 border border-hairline flex items-center justify-between text-xs">
        <span class="text-ink-muted">Số dư hiện tại của bạn:</span>
        <div class="flex items-center gap-1.5 font-bold text-ink">
          <i class="fa-solid fa-coins text-amber-500"></i>
          <span class="font-mono text-sm">${userCoins}</span> Xu
        </div>
      </div>
      <div class="space-y-2.5 pt-1">
        ${configuredShop.map(item => {
          const canAfford = userCoins >= item.cost;
          return `
            <div class="p-3.5 rounded-xl border border-hairline bg-surface hover:border-accent/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-start gap-3">
                <div class="w-9 h-9 rounded-lg ${item.badgeClass} flex items-center justify-center text-sm shrink-0 mt-0.5">
                  <i class="${item.icon} ${item.iconColor}"></i>
                </div>
                <div>
                  <h4 class="font-bold text-xs sm:text-sm text-ink">${escapeHTML(item.title)}</h4>
                  <p class="text-xs text-ink-muted mt-0.5 leading-relaxed">${escapeHTML(item.description)}</p>
                </div>
              </div>
              <div class="flex items-center sm:flex-col items-end gap-2 shrink-0">
                <span class="font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20 text-xs">
                  ${item.cost} Xu
                </span>
                <button 
                  data-action="redeem-coins-privilege"
                  data-gift-id="${item.gift_id}"
                  data-cost="${item.cost}"
                  class="bht-btn ${canAfford ? 'bht-btn-primary' : 'bht-btn-secondary opacity-60'} bht-btn-xs text-xs font-semibold"
                  ${!canAfford ? 'disabled title="Chưa đủ Xu tích lũy"' : ''}
                >
                  Đổi thẻ
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      ${giftBagHtml}
    `;
  }

  modal.classList.remove('hidden');
}

export function closePrivilegeShopModal() {
  const modal = document.getElementById('modal-privilege-shop');
  if (modal) modal.classList.add('hidden');
}

export async function handleRedeemCoinsPrivilege(giftId, cost) {
  const mssv = getNormalizedPrivilegeMssv();
  if (!mssv) return;

  const currentCoins = resolvePrivilegeCoinsBalance(mssv);
  const costNum = Number(cost) || 0;

  if (currentCoins < costNum) {
    showToast('Số dư Xu CLB của bạn không đủ để đổi thẻ đặc quyền này!', 'warn');
    return;
  }

  const item = getConfiguredShopItems().find(i => i.gift_id === giftId);
  if (!item) return;

  try {
    const apiRes = await callApi('redeemPrivilegeVoucher', {
      mssv,
      gift_id: item.gift_id,
      coins_cost: costNum
    });

    if (!apiRes || apiRes.success === false) {
      showToast((apiRes && apiRes.message) || 'Không thể đổi thẻ đặc quyền lúc này!', 'error');
      return;
    }

    const serverData = (apiRes && apiRes.data && typeof apiRes.data === 'object') ? apiRes.data : null;
    const newTotal = (apiRes && apiRes.success && Number.isFinite(Number(serverData?.new_balance ?? serverData?.coins_balance ?? apiRes.newBalance)))
      ? Number(serverData?.new_balance ?? serverData?.coins_balance ?? apiRes.newBalance)
      : Math.max(0, currentCoins - costNum);

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`bht_coins_${mssv}`, String(newTotal));
    }
    if (appState.user) {
      appState.user.coins_balance = newTotal;
    }
    if (appState.quizProfile) {
      appState.quizProfile.coins_balance = newTotal;
    }

    const rawGiftFromApi = (serverData && (serverData.claim_code || serverData.gift_id))
      ? serverData
      : (apiRes && apiRes.gift ? apiRes.gift : null);

    const claimedData = normalizeGiftObject(rawGiftFromApi || {
      mssv,
      gift_id: item.gift_id,
      gift_name: item.title,
      gift_type: item.gift_id,
      campaign_id: getActiveCampaignId() || 'SHOP',
      claim_code: 'COINS_' + Math.random().toString(36).substring(2, 8).toUpperCase(),
      status: 'active',
      claimed_at: new Date().toISOString(),
      used_at: null,
      applied_session_id: null
    });

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`bht_claimed_gift_${mssv}`, JSON.stringify(claimedData));
      localStorage.setItem(`bht_gift_2010_${mssv}`, JSON.stringify(claimedData));
    }
    if (appState.user) {
      const prevGifts = Array.isArray(appState.user.member_gifts) ? appState.user.member_gifts : [];
      appState.user.member_gifts = [claimedData, ...prevGifts.filter(g => g.claim_code !== claimedData.claim_code)];
    }

    showToast(`Đã đổi thành công thẻ "${item.title}"! Bạn có thể sử dụng khi nộp bài tập hoặc thi trắc nghiệm.`, 'success');

    const coinsBadge = document.getElementById('member-coins-badge');
    if (coinsBadge) coinsBadge.textContent = String(newTotal);
    openPrivilegeShopModal();
  } catch (err) {
    showToast('Lỗi khi đổi thẻ đặc quyền: ' + (err.message || err.toString()), 'error');
  }
}

/**
 * Danh sách 3 phần quà học thuật đặc quyền 20/10
 */
export const ACADEMIC_GIFTS_2010 = [
  {
    id: 'DEADLINE_24H',
    gift_id: 'DEADLINE_24H',
    title: '🎫 Thẻ Gia Hạn Deadline (+24h nộp bài tập không trừ điểm)',
    shortTitle: 'Gia Hạn Deadline (+24h)',
    icon: 'fa-solid fa-clock-rotate-left',
    iconColor: 'text-emerald-500',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    description: 'Đặc quyền cộng thêm 24 giờ cho một bài tập thực hành bất kỳ mà không bị tính nộp muộn.'
  },
  {
    id: 'BONUS_10PT',
    gift_id: 'BONUS_10PT',
    title: '🏅 Thẻ Điểm Thưởng Học Thuật (+10 điểm vào bài tập/Quiz)',
    shortTitle: 'Điểm Thưởng (+10 điểm)',
    icon: 'fa-solid fa-award',
    iconColor: 'text-amber-500',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    description: 'Cộng trực tiếp 10 điểm vào điểm số của một bài tập thực hành hoặc bài trắc nghiệm Quiz bất kỳ.'
  },
  {
    id: 'VIP_DEBUG',
    gift_id: 'VIP_DEBUG',
    title: '🛠️ Thẻ VIP Debug 1-1 (Quyền gọi Ban Học thuật hỗ trợ fix bug 1-1)',
    shortTitle: 'Hỗ trợ VIP Debug 1-1',
    icon: 'fa-solid fa-wand-magic-sparkles',
    iconColor: 'text-purple-500',
    badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    description: 'Quyền hẹn lịch hỗ trợ kỹ thuật trực tiếp 1-1 cùng ban chuyên môn để gỡ bug bài tập lớn.'
  }
];

/**
 * Danh mục các Chiến dịch Sự kiện & Đặc quyền Học thuật (Universal Campaigns Catalog)
 */
export const CAMPAIGNS_CATALOG = {
  OCT20: {
    id: 'OCT20',
    campaign_id: 'OCT20',
    title: 'Hộp Quà 20/10 · Tôn Vinh Nữ Sinh VNUF2',
    subtitle: 'Dành riêng cho bóng hồng công nghệ VNUF2',
    targetAudience: 'female',
    icon: '🌸',
    badgeText: '20/10 • Ngày Phụ Nữ Việt Nam',
    themeClass: 'from-rose-500/10 via-pink-500/5 to-teal-500/10 border-pink-400/30 text-rose-600 dark:text-rose-300',
    btnGradient: 'from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500',
    greeting: 'Thân chúc bạn ngày 20/10 ngập tràn niềm vui & rực rỡ! 💐',
    bannerDesc: 'Ban Học thuật CLB Tin học VNUF2 chúc bạn luôn xinh đẹp, tự tin, đam mê công nghệ và gặt hái thật nhiều thành tựu xuất sắc. Ban gửi tặng bạn một hộp quà học thuật đặc biệt nhân ngày hôm nay!',
    maleReminder: 'Hôm nay là Ngày Phụ nữ Việt Nam 20/10. Hãy gửi những lời chúc tốt đẹp nhất tới cô giáo, các bạn nữ và những người phụ nữ yêu thương nhé! 💐',
    cornerIcon: '🌸',
    gifts: ACADEMIC_GIFTS_2010
  },
  TET: {
    id: 'TET',
    campaign_id: 'TET',
    title: 'Lì Xì Học Thuật Khai Xuân VNUF2',
    subtitle: 'Khai xuân như ý · Lộc mã vinh quy',
    targetAudience: 'all',
    icon: '🧧',
    badgeText: 'Tết Nguyên Đán • Lì Xì Khai Xuân',
    themeClass: 'from-red-500/15 via-amber-500/10 to-yellow-500/10 border-red-400/40 text-red-600 dark:text-amber-400',
    btnGradient: 'from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500',
    greeting: 'Khai xuân như ý, code mượt không bug, GPA xuất sắc và gặt hái nhiều thành công rực rỡ! 🧧',
    bannerDesc: 'Ban Học Thuật chúc mừng năm mới! Ban gửi tặng toàn thể thành viên bao lì xì học thuật lấy may đầu xuân.',
    maleReminder: '',
    cornerIcon: '🧧',
    gifts: [
      {
        id: 'BONUS_15PT',
        gift_id: 'BONUS_15PT',
        title: '🧧 Lì Xì May Mắn +15 Điểm Học Thuật',
        shortTitle: 'Lì Xì +15 Điểm',
        icon: 'fa-solid fa-coins',
        iconColor: 'text-amber-500',
        badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
        description: 'Cộng trực tiếp 15 điểm vào bài thi trắc nghiệm hoặc bài tập thực hành đầu xuân.'
      },
      {
        id: 'DEADLINE_48H',
        gift_id: 'DEADLINE_48H',
        title: '🎫 Thẻ Du Xuân Gia Hạn Deadline (+48h)',
        shortTitle: 'Gia Hạn Du Xuân (+48h)',
        icon: 'fa-regular fa-calendar-plus',
        iconColor: 'text-emerald-500',
        badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
        description: 'Thoải mái du xuân! Tự động bảo lưu tính đúng hạn khi nộp bài muộn đến 48 giờ.'
      },
      {
        id: 'VIP_DEBUG_TET',
        gift_id: 'VIP_DEBUG_TET',
        title: '🛠️ Vé Khai Xuân Debug 1-1 Cùng Trưởng Ban',
        shortTitle: 'Khai Xuân Debug 1-1',
        icon: 'fa-solid fa-laptop-code',
        iconColor: 'text-red-500',
        badgeClass: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
        description: '1 suất hỗ trợ review kiến trúc đồ án và debug chuyên sâu đầu năm.'
      }
    ]
  },
  MARCH8: {
    id: 'MARCH8',
    campaign_id: 'MARCH8',
    title: 'Hộp Quà 8/3 · Ngày Quốc Tế Phụ Nữ',
    subtitle: 'Tôn vinh bóng hồng công nghệ Ban Học Thuật',
    targetAudience: 'female',
    icon: '🌷',
    badgeText: '8/3 • Ngày Quốc Tế Phụ Nữ',
    themeClass: 'from-purple-500/10 via-pink-500/5 to-rose-500/10 border-purple-400/30 text-purple-600 dark:text-purple-300',
    btnGradient: 'from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500',
    greeting: 'Chúc bạn ngày 8/3 rạng rỡ, tự tin, hạnh phúc và gặt hái thật nhiều thành tựu lập trình! 🌷',
    bannerDesc: 'Ban Học thuật CLB Tin học VNUF2 gửi tặng bạn hộp quà 8/3 với các đặc quyền học thuật ngọt ngào.',
    maleReminder: 'Hôm nay là Ngày Quốc tế Phụ Nữ 8/3. Đừng quên gửi lời chúc tới những người phụ nữ tuyệt vời nhé! 💐',
    cornerIcon: '🌷',
    gifts: ACADEMIC_GIFTS_2010
  },
  ANNIVERSARY: {
    id: 'ANNIVERSARY',
    campaign_id: 'ANNIVERSARY',
    title: 'Quà Tri Ân Sinh Nhật CLB Tin Học VNUF2',
    subtitle: 'Tự hào truyền thống học thuật & sáng tạo',
    targetAudience: 'all',
    icon: '🎂',
    badgeText: 'Sinh Nhật CLB Tin Học VNUF2',
    themeClass: 'from-teal-500/10 via-cyan-500/5 to-blue-500/10 border-teal-400/30 text-teal-600 dark:text-teal-300',
    btnGradient: 'from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500',
    greeting: 'Chào mừng sinh nhật CLB Tin Học VNUF2! Chúc toàn thể thành viên luôn giữ vững ngọn lửa đam mê! 🎂',
    bannerDesc: 'Ban gửi tặng toàn bộ thành viên hộp quà tri ân đặc biệt nhân ngày sinh nhật CLB!',
    maleReminder: '',
    cornerIcon: '🎂',
    gifts: [
      {
        id: 'BONUS_10PT_ANNI',
        gift_id: 'BONUS_10PT_ANNI',
        title: '🏅 Voucher Sinh Nhật +10 Điểm Học Thuật',
        shortTitle: 'Voucher +10 Điểm',
        icon: 'fa-solid fa-award',
        iconColor: 'text-teal-500',
        badgeClass: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20',
        description: 'Cộng trực tiếp 10 điểm vào kết quả trắc nghiệm hoặc bài tập thực hành.'
      },
      {
        id: 'DEADLINE_24H_ANNI',
        gift_id: 'DEADLINE_24H_ANNI',
        title: '🎫 Thẻ Sinh Nhật Gia Hạn Deadline (+24h)',
        shortTitle: 'Gia Hạn Deadline (+24h)',
        icon: 'fa-regular fa-clock',
        iconColor: 'text-emerald-500',
        badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
        description: 'Bảo lưu tính đúng hạn khi nộp bài muộn tối đa 24 giờ.'
      },
      {
        id: 'STREAK_SHIELD_3D',
        gift_id: 'STREAK_SHIELD_3D',
        title: '🛡️ Khiên Bảo Toàn Chuỗi Học Tập (3 Ngày)',
        shortTitle: 'Khiên Streak 3 Ngày',
        icon: 'fa-solid fa-shield-heart',
        iconColor: 'text-indigo-500',
        badgeClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
        description: 'Tự động bảo vệ chuỗi ngày làm bài trắc nghiệm liên tục (Streak) nếu bạn lỡ quên 1-3 ngày.'
      }
    ]
  },
  BIRTHDAY_2512: {
    id: 'BIRTHDAY_2512',
    campaign_id: 'BIRTHDAY_2512',
    title: 'Mừng Sinh Nhật CLB Tin Học VNUF2 · 25/12',
    subtitle: 'Kỷ niệm thành lập · Thắp nến ước mơ công nghệ',
    targetAudience: 'all',
    icon: '',
    iconHtml: '<i class="fa-solid fa-cake-candles"></i>',
    badgeText: '25/12 · Sinh Nhật CLB Tin Học VNUF2',
    themeClass: 'bday-banner from-amber-500/10 via-rose-900/5 to-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300',
    btnGradient: 'from-amber-600 to-rose-800 hover:from-amber-500 hover:to-rose-700',
    greeting: 'Chúc mừng sinh nhật CLB Tin Học VNUF2 ngày 25/12 — Vững bước tri thức, rực sáng đam mê công nghệ!',
    bannerDesc: 'Nhân dịp kỷ niệm ngày thành lập CLB 25/12, Ban Học Thuật gửi tặng toàn thể thành viên Hộp Quà Sinh Nhật đặc biệt cùng không gian Nghi thức Thắp và Thổi Nến trực tuyến.',
    maleReminder: '',
    cornerIcon: '',
    cornerIconHtml: '<i class="fa-solid fa-cake-candles"></i>',
    gifts: [
      {
        id: 'BDAY_COINS_250',
        gift_id: 'BDAY_COINS_250',
        title: 'Thưởng Sinh Nhật +250 Xu CLB',
        shortTitle: '+250 Xu CLB',
        icon: 'fa-solid fa-gift',
        iconColor: 'text-amber-600 dark:text-amber-400',
        badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25',
        description: 'Cộng trực tiếp 250 Xu CLB vào ví thành viên để đổi thẻ đặc quyền học thuật.'
      },
      {
        id: 'BDAY_QUIZ_PLUS10',
        gift_id: 'BDAY_QUIZ_PLUS10',
        title: 'Voucher Sinh Nhật +10 Điểm Trắc Nghiệm',
        shortTitle: '+10 Điểm Trắc Nghiệm',
        icon: 'fa-solid fa-award',
        iconColor: 'text-rose-700 dark:text-rose-400',
        badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/25',
        description: 'Cộng trực tiếp 10 điểm thưởng vào kết quả bài trắc nghiệm hoặc bài tập thực hành.'
      },
      {
        id: 'BDAY_BADGE_2512',
        gift_id: 'BDAY_BADGE_2512',
        title: 'Huy Hiệu Kỷ Niệm Sinh Nhật CLB 25/12',
        shortTitle: 'Huy Hiệu 25/12',
        icon: 'fa-solid fa-wand-magic-sparkles',
        iconColor: 'text-amber-600 dark:text-amber-300',
        badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
        description: 'Huy hiệu phiên bản giới hạn đánh dấu cột mốc sinh nhật CLB Tin Học VNUF2 ngày 25/12.'
      }
    ]
  }
};

/**
 * Lấy ID chiến dịch sự kiện đang kích hoạt
 * @returns {string} OCT20 | TET | MARCH8 | ANNIVERSARY | NONE
 */
export function getActiveCampaignId() {
  // 1. Ưu tiên kiểm tra appState nếu đã có dữ liệu từ Server / Bootstrap
  if (typeof appState !== 'undefined' && appState.activeCampaign !== undefined) {
    if (appState.activeCampaign === null) return 'NONE';
    if (typeof appState.activeCampaign === 'string') return appState.activeCampaign.trim().toUpperCase();
    const activeId = appState.activeCampaign.campaign_id || appState.activeCampaign.id;
    if (activeId) return String(activeId).trim().toUpperCase();
  }

  // 2. Tiếp theo kiểm tra LocalStorage bht_active_campaign
  if (typeof localStorage !== 'undefined') {
    const localAct = localStorage.getItem('bht_active_campaign');
    if (localAct) return localAct.trim().toUpperCase();

    const storeStr = localStorage.getItem('bht_mock_store');
    if (storeStr) {
      try {
        const parsed = JSON.parse(storeStr);
        const storedActive = parsed && (parsed.active_campaign_id || parsed.activeCampaignId);
        if (storedActive) return String(storedActive).trim().toUpperCase();
        if (parsed && Array.isArray(parsed.campaigns)) {
          const activeCamp = parsed.campaigns.find(c => c.is_active === true);
          if (activeCamp && (activeCamp.campaign_id || activeCamp.id)) {
            return String(activeCamp.campaign_id || activeCamp.id).trim().toUpperCase();
          }
        }
      } catch (e) {}
    }
  }

  // 3. Mặc định là NONE (Hệ thống ở chế độ tiêu chuẩn, không tự kích hoạt sự kiện)
  return 'NONE';
}

/**
 * Lấy đối tượng chiến dịch sự kiện đang kích hoạt
 * @returns {Object|null}
 */
export function getActiveCampaign() {
  const id = getActiveCampaignId();
  if (!id || id === 'NONE') return null;

  // Chỉ kiểm tra thời gian bắt đầu & kết thúc trong bht_mock_store khi đang chạy Mock Mode
  if (isMockMode() && typeof localStorage !== 'undefined') {
    const storeStr = localStorage.getItem('bht_mock_store');
    if (storeStr) {
      try {
        const parsed = JSON.parse(storeStr);
        if (parsed && Array.isArray(parsed.campaigns)) {
          const match = parsed.campaigns.find(c => (c.campaign_id || c.id) === id);
          if (match) {
            if (match.is_active === false) return null;
            const startRaw = match.start_date || match.startDate;
            const endRaw = match.end_date || match.endDate;
            if (startRaw && endRaw) {
              const now = new Date().getTime();
              const start = new Date(startRaw).getTime();
              const end = new Date(endRaw).getTime();
              // Nếu chưa đến giờ hoặc đã quá hạn thì tự động tắt
              if (!isNaN(start) && !isNaN(end)) {
                if (now < start || now > end) {
                  return null;
                }
              }
            }
          }
        }
      } catch (e) {}
    }
  }

  return CAMPAIGNS_CATALOG[id] || CAMPAIGNS_CATALOG.OCT20;
}

/**
 * Hàm băm chuỗi ký tự theo chuẩn 32-bit integer
 * @param {string} str Chuỗi đầu vào
 * @returns {number}
 */
export function hashString(str) {
  let hash = 0;
  if (!str || str.length === 0) return hash;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return hash;
}

/**
 * Nhận diện thành viên Nữ dựa trên trường gender chuẩn Supabase v2.2 ('male' | 'female')
 * @param {Object} user Thông tin người dùng
 * @returns {boolean}
 */
export function isFemaleMember(user) {
  if (!user) return false;
  const gender = String(user.gender || '').trim().toLowerCase();
  if (gender === 'female' || gender === 'nữ' || gender === 'nu' || gender === 'f') return true;
  if (gender === 'male' || gender === 'nam' || gender === 'm') return false;
  const name = String(user.full_name || '').toLowerCase();
  if (name.includes('thị') || name.includes('thi') || name.includes('trang') || name.includes('ngọc') || name.includes('nguyên') || name.includes('nguyen') || name.includes('hương') || name.includes('anh') || name.includes('hoa') || name.includes('mai') || name.includes('linh') || name.includes('yến') || name.includes('lan')) {
    return true;
  }
  return false;
}

/**
 * Thuật toán "Deterministic Gift": Sinh quà cố định cho từng người dùng
 * Dựa trên seed: `${user.id || user.username || user.mssv}_VNUF2_ITC_20_10_2026`
 * @param {Object} user Người dùng
 * @returns {Object} Quà tặng cố định (chuẩn snake_case)
 */
export function getDeterministicGiftForUser(user) {
  if (!user) return null;
  const activeCampId = getActiveCampaignId() || 'OCT20';
  const isBirthday2512 = activeCampId === 'BIRTHDAY_2512';
  const giftPool = (isBirthday2512 && CAMPAIGNS_CATALOG.BIRTHDAY_2512 && CAMPAIGNS_CATALOG.BIRTHDAY_2512.gifts)
    ? CAMPAIGNS_CATALOG.BIRTHDAY_2512.gifts
    : ACADEMIC_GIFTS_2010;

  const identifier = String(user.id || user.username || user.mssv || 'VNUF2').trim().toUpperCase();
  const seed = isBirthday2512
    ? `${identifier}_VNUF2_ITC_25_12_2026`
    : `${identifier}_VNUF2_ITC_20_10_2026`;
  const hash = Math.abs(hashString(seed));

  const giftIndex = hash % giftPool.length;
  const gift = giftPool[giftIndex];

  // Sinh mã nhận quà định dạng: ITC2010-XXXXX-YYY hoặc ITC2512-XXXXX-YYY
  const part1 = (hash % 90000 + 10000).toString();
  const part2 = ((hash >> 3) % 900 + 100).toString();
  const claimPrefix = isBirthday2512 ? 'ITC2512' : 'ITC2010';
  const claimCode = `${claimPrefix}-${part1}-${part2}`;

  const bonusValue = gift.gift_id === 'BONUS_10PT' || gift.gift_id === 'BDAY_QUIZ_PLUS10'
    ? 10
    : (gift.gift_id === 'BDAY_COINS_250' ? 250 : null);

  return {
    id: gift.gift_id,
    mssv: String(user.mssv || identifier).trim().toUpperCase(),
    gift_id: gift.gift_id,
    gift_name: gift.title,
    gift_type: gift.gift_id,
    short_title: gift.shortTitle,
    bonus_value: bonusValue,
    campaign_id: activeCampId,
    claim_code: claimCode,
    status: 'active',
    claimed_at: null,
    used_at: null,
    applied_session_id: null,
    icon: gift.icon,
    icon_color: gift.iconColor,
    badge_class: gift.badgeClass,
    description: gift.description
  };
}

/**
 * Chuẩn hóa đối tượng Quà tặng thành viên về 100% snake_case (Supabase v2.2 member_gifts)
 * @param {Object} gift
 * @returns {Object|null}
 */
export function normalizeGiftObject(gift) {
  if (!gift || typeof gift !== 'object') return null;
  const giftId = gift.gift_id || gift.giftId || gift.id || '';
  const claimCode = gift.claim_code || gift.claimCode || '';
  if (!giftId && !claimCode) return null;

  const allCatalogGifts = [
    ...ACADEMIC_GIFTS_2010,
    ...PRIVILEGE_SHOP_ITEMS,
    ...Object.values(CAMPAIGNS_CATALOG).flatMap(c => c.gifts || [])
  ];
  const catalogGift = allCatalogGifts.find(g => (g.gift_id || g.id) === giftId) || {};
  const giftName = gift.gift_name || gift.gift_title || gift.giftTitle || catalogGift.title || 'Quà tặng Đặc quyền';
  const shortTitle = gift.short_title || gift.shortTitle || catalogGift.shortTitle || giftName;
  const claimedAt = gift.claimed_at || gift.claimedAt || new Date().toISOString();

  const rawStatus = String(gift.status || '').trim().toLowerCase();
  let status = 'active';
  if (rawStatus === 'used' || gift.used === true || Boolean(gift.used_at)) {
    status = 'used';
  } else if (rawStatus === 'expired') {
    status = 'expired';
  } else if (rawStatus === 'revoked') {
    status = 'revoked';
  }

  const usedAt = gift.used_at || (status === 'used' ? claimedAt : null);

  return {
    id: gift.id || giftId,
    mssv: gift.mssv || '',
    gift_id: giftId,
    gift_name: giftName,
    gift_type: gift.gift_type || giftId,
    short_title: shortTitle,
    bonus_value: gift.bonus_value ?? (
      giftId === 'BDAY_COINS_250'
        ? 250
        : (giftId.includes('15PT') ? 15 : ((giftId.includes('10PT') || giftId === 'BDAY_QUIZ_PLUS10') ? 10 : null))
    ),
    campaign_id: gift.campaign_id || getActiveCampaignId() || 'OCT20',
    claim_code: claimCode,
    status,
    claimed_at: claimedAt,
    used_at: usedAt,
    applied_session_id: gift.applied_session_id || null
  };
}

/**
 * Lấy quà đã nhận của người dùng (từ user.member_gifts, appState.member_gifts hoặc LocalStorage cache)
 * @param {Object} user Người dùng
 * @returns {Object|null}
 */
export function getClaimedGift(user) {
  if (!user) return null;
  const mssv = String(user.mssv || user.id || '').trim().toUpperCase();
  const activeCampId = getActiveCampaignId();
  const hasSpecificCampaign = Boolean(activeCampId && activeCampId !== 'NONE');

  const matchesActiveCampaign = (g) => {
    if (!g || typeof g !== 'object') return false;
    const gCamp = String(g.campaign_id || g.campaignId || '').trim().toUpperCase();
    const gId = String(g.gift_id || g.giftId || '').trim().toUpperCase();
    if (!hasSpecificCampaign) return true;
    if (activeCampId === 'BIRTHDAY_2512' && gId === 'BDAY_LIVE_X2_PACK') return false;
    return gCamp === activeCampId;
  };

  const pickPreferredGift = (list) => {
    const filtered = (list || []).filter(matchesActiveCampaign);
    if (filtered.length === 0) return null;
    return filtered.find(g => String(g.status || '').toLowerCase() === 'active') || filtered[0];
  };

  const commitAndReturn = (g) => {
    const normalized = normalizeGiftObject(g);
    if (normalized) {
      if (mssv && !normalized.mssv) normalized.mssv = mssv;
      const existingList = Array.isArray(user.member_gifts) ? user.member_gifts : [];
      const mergedList = [normalized, ...existingList.filter(item => item && item.claim_code !== normalized.claim_code)];
      user.member_gifts = mergedList;
      if (typeof appState !== 'undefined' && appState.user && String(appState.user.mssv || '').trim().toUpperCase() === mssv) {
        appState.user.member_gifts = mergedList;
      }
      return normalized;
    }
    return null;
  };

  // 1. Kiểm tra trực tiếp trong user.member_gifts (Supabase v2.2 Relational Schema)
  if (Array.isArray(user.member_gifts) && user.member_gifts.length > 0) {
    const preferred = pickPreferredGift(user.member_gifts);
    const found = commitAndReturn(preferred);
    if (found) return found;
  }

  // 2. Kiểm tra trong appState.member_gifts
  if (typeof appState !== 'undefined' && mssv) {
    const stateGifts = appState.member_gifts;
    if (Array.isArray(stateGifts)) {
      const userGifts = stateGifts.filter(g => String(g.mssv || '').trim().toUpperCase() === mssv);
      const mg = pickPreferredGift(userGifts);
      if (mg) {
        const found = commitAndReturn(mg);
        if (found) return found;
      }
    }
  }

  // 3. Kiểm tra trong appState.members nếu có
  if (typeof appState !== 'undefined' && Array.isArray(appState.members) && mssv) {
    const mem = appState.members.find(m => String(m.mssv || '').trim().toUpperCase() === mssv);
    if (mem && Array.isArray(mem.member_gifts) && mem.member_gifts.length > 0) {
      const preferred = pickPreferredGift(mem.member_gifts);
      const found = commitAndReturn(preferred);
      if (found) return found;
    }
  }

  // 4. Kiểm tra trong LocalStorage cache (tách theo campaign_id để không lẫn quà giữa các sự kiện)
  try {
    if (typeof localStorage !== 'undefined' && mssv) {
      const campCacheKey = hasSpecificCampaign ? `bht_claimed_gift_${activeCampId}_${mssv}` : '';
      const cached = (campCacheKey && localStorage.getItem(campCacheKey))
        || ((!hasSpecificCampaign || activeCampId === 'OCT20')
          ? (localStorage.getItem(`bht_gift_2010_${mssv}`) || localStorage.getItem(`bht_claimed_gift_${mssv}`))
          : null);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (matchesActiveCampaign(parsed)) {
          const found = commitAndReturn(parsed);
          if (found) return found;
        }
      }
    }
  } catch (e) {}

  // 5. Fallback tự động: Chỉ áp dụng riêng cho chiến dịch 20/10 đối với thành viên Nữ
  if (activeCampId === 'OCT20' && isFemaleMember(user)) {
    const det = getDeterministicGiftForUser(user);
    if (det) {
      const found = commitAndReturn(det);
      if (found) return found;
    }
  }

  return null;
}

/**
 * Thực hiện mở quà và đồng bộ lên Backend / LocalStorage
 * @param {Object} user Người dùng
 * @returns {Promise<Object>}
 */
export function getPrivilegeBoxConfigState() {
  if (appState && appState.privilegeBoxConfig) return appState.privilegeBoxConfig;
  try {
    const raw = typeof localStorage !== 'undefined' && localStorage.getItem('bht_privilege_box_config');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isUserEligibleForActiveGiftBox(user) {
  if (!user) return false;
  const campaign = getActiveCampaign();
  if (!campaign || campaign.id === 'NONE') {
    const privCfg = getPrivilegeBoxConfigState();
    return Boolean(privCfg && privCfg.is_enabled === true);
  }
  if (campaign.targetGender === 'female') {
    return isFemaleMember(user);
  }
  return true;
}

export async function claimGiftForUser(user) {
  if (!user) return null;
  if (!isUserEligibleForActiveGiftBox(user)) return null;
  const mssv = String(user.mssv || user.id || '').trim().toUpperCase();

  // Nếu đã nhận trước đó thì trả về quà cũ
  const existing = getClaimedGift(user);
  if (existing) return existing;

  const detGift = getDeterministicGiftForUser(user);
  if (!detGift) return null;

  const giftData = normalizeGiftObject({
    mssv,
    gift_id: detGift.gift_id,
    gift_name: detGift.gift_name,
    gift_type: detGift.gift_type,
    short_title: detGift.short_title,
    bonus_value: detGift.bonus_value,
    campaign_id: detGift.campaign_id,
    claim_code: detGift.claim_code,
    status: 'active',
    claimed_at: new Date().toISOString(),
    used_at: null,
    applied_session_id: null
  });

  user.member_gifts = [giftData];

  // 1. Lưu tức thì vào LocalStorage (tách key theo campaign_id để không lẫn giữa các sự kiện)
  try {
    if (typeof localStorage !== 'undefined' && mssv) {
      const cId = String(giftData.campaign_id || 'OCT20').trim().toUpperCase();
      localStorage.setItem(`bht_claimed_gift_${cId}_${mssv}`, JSON.stringify(giftData));
      if (cId === 'OCT20') {
        localStorage.setItem(`bht_gift_2010_${mssv}`, JSON.stringify(giftData));
      }
    }
  } catch (e) {}

  // 2. Cập nhật appState.user
  if (appState.user) {
    appState.user = {
      ...appState.user,
      member_gifts: [giftData]
    };
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('bht_user', JSON.stringify(appState.user));
      }
    } catch (e) {}
  }

  // Cập nhật viewingAs nếu đang ở chế độ xem trước một sinh viên cụ thể
  try {
    if (typeof sessionStorage !== 'undefined') {
      const viewingAs = sessionStorage.getItem('bht_viewing_as_member');
      if (viewingAs && viewingAs !== 'true') {
        const parsed = JSON.parse(viewingAs);
        if (parsed && String(parsed.mssv || '').trim().toUpperCase() === mssv) {
          parsed.member_gifts = [giftData];
          sessionStorage.setItem('bht_viewing_as_member', JSON.stringify(parsed));
        }
      }
    }
  } catch (e) {}

  // 3. Đồng bộ lên Backend Supabase (hoặc Mock Data)
  try {
    if (giftData.campaign_id === 'BIRTHDAY_2512') {
      const claimRes = await callApi('claimBirthdayReward', {
        campaign_id: 'BIRTHDAY_2512',
        gift_id: giftData.gift_id,
        is_live_reward: false
      });
      if (claimRes && claimRes.success && claimRes.data && typeof claimRes.data === 'object') {
        const srv = claimRes.data;
        const srvClaimCode = srv.claim_code || (srv.gift && srv.gift.claim_code);
        if (srvClaimCode) {
          giftData.claim_code = String(srvClaimCode);
        }
        if (srv.status || (srv.gift && srv.gift.status)) {
          giftData.status = String(srv.status || srv.gift.status).toLowerCase();
        }
        const srvBalance = srv.new_balance ?? srv.coins_balance;
        if (srvBalance !== undefined && srvBalance !== null && Number.isFinite(Number(srvBalance))) {
          const nextCoins = Math.max(0, Number(srvBalance));
          user.coins_balance = nextCoins;
          if (appState.user) appState.user.coins_balance = nextCoins;
          if (appState.quizProfile) appState.quizProfile.coins_balance = nextCoins;
          try {
            if (typeof localStorage !== 'undefined' && mssv) {
              localStorage.setItem(`bht_coins_${mssv}`, String(nextCoins));
            }
          } catch (e) {}
          const coinsBadge = typeof document !== 'undefined' ? document.getElementById('member-coins-badge') : null;
          if (coinsBadge) coinsBadge.textContent = String(nextCoins);
        }
        user.member_gifts = [giftData];
        if (appState.user) {
          appState.user = {
            ...appState.user,
            member_gifts: [giftData]
          };
          try {
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.setItem('bht_user', JSON.stringify(appState.user));
            }
          } catch (e) {}
        }
        try {
          if (typeof localStorage !== 'undefined' && mssv) {
            localStorage.setItem(`bht_gift_2010_${mssv}`, JSON.stringify(giftData));
          }
        } catch (e) {}
      }
    } else {
      await saveMemberGift(mssv, giftData);
    }
  } catch (err) {
    console.warn('[Gift2010] Không thể đồng bộ quà lên Backend (đã lưu cache local):', err);
  }

  return giftData;
}

/**
 * Danh sách 5 câu chúc 20/10 ấm áp, đa ngành dành riêng cho phái đẹp VNUF2
 */
export const FEMALE_IT_WISHES_2010 = [
  '🌸 Chúc bạn luôn rạng rỡ, tự tin tỏa sáng trên giảng đường VNUF2, học tập xuất sắc, vạn sự như ý và mỗi ngày đều đong đầy niềm vui! 💐',
  '💖 Chúc phái đẹp VNUF2: Nụ cười luôn tỏa nắng, đồ án điểm cao, học bổng ngập tràn và luôn là đóa hoa thơm ngát rực rỡ nhất trường! ✨',
  '🌷 Chúc bạn ngày 20/10 thật hạnh phúc, deadline luôn hoàn thành nhẹ nhàng, tri thức vững vàng và thanh xuân rực rỡ dưới mái trường VNUF2! 🌸',
  '🎀 Chúc các nữ sinh VNUF2 luôn duyên dáng, kiên định theo đuổi đam mê, mọi kỳ thi đều đạt thành tích xuất sắc và luôn được nâng niu yêu thương! 💐',
  '✨ Chúc bạn tràn đầy năng lượng tích cực, sáng tạo không giới hạn, gặt hái thật nhiều thành tựu trong học tập và rạng ngời trên con đường tương lai! 💖'
];

/**
 * Danh sách 5 câu chúc 20/10 ấm áp dành cho các bạn nam gửi tặng nhóm chat CLB
 */
export const MALE_IT_WISHES_2010 = [
  '🌸 Chúc toàn thể bóng hồng VNUF2 ngày 20/10 ngập tràn hoa, quà và tiếng cười! Chúc các bạn luôn xinh đẹp, tự tin và học tập thật giỏi! 💐',
  '💐 Chúc các bạn nữ VNUF2 luôn rạng ngời như hoa mùa xuân, bài thi điểm cao chót vót, đồ án luôn dẫn đầu và mãi là niềm tự hào của CLB! 🌸',
  '🌷 Anh em CLB gửi ngàn lời chúc yêu thương tới các bạn nữ: Chúc các bạn luôn tươi trẻ, duyên dáng, hạnh phúc và thành công trên mọi nẻo đường! 💖',
  '🎀 Chúc phái đẹp VNUF2 một ngày 20/10 ngọt ngào, nhận được thật nhiều điều bất ngờ, học tập giỏi giang và luôn tỏa sáng rực rỡ! 💐',
  '✨ Thay mặt anh em CLB, chúc các bạn nữ luôn xinh xắn, tự tin, năng động, mọi ước mơ học tập và sự nghiệp đều sớm nở hoa thành công! 🌸'
];

/**
 * Định dạng thời gian nhận quà sang HH:mm - DD/MM/YYYY
 * @param {string} isoStr 
 * @returns {string}
 */
export function formatClaimDate(isoStr) {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    const hh = pad(d.getHours());
    const mm = pad(d.getMinutes());
    const DD = pad(d.getDate());
    const MM = pad(d.getMonth() + 1);
    const YYYY = d.getFullYear();
    return `${hh}:${mm} - ${DD}/${MM}/${YYYY}`;
  } catch (e) {
    return '';
  }
}

/**
 * Hiệu ứng 1: Pháo hoa bung nở 360 độ khi mở quà (Confetti Burst)
 * @param {HTMLElement} containerElement Khung chứa pháo hoa
 */
export function triggerCelebrationBurst(containerElement) {
  if (!containerElement) return;
  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const burstContainer = document.createElement('div');
  burstContainer.className = 'bht-confetti-burst';
  burstContainer.setAttribute('aria-hidden', 'true');

  const icons = ['🌸', '🌷', '✨', '💖', '⭐', '🎉', 'petal', 'gold', 'teal'];
  const particleCount = 32;

  for (let i = 0; i < particleCount; i++) {
    const p = document.createElement('div');
    p.className = 'bht-confetti-particle';
    
    const pick = icons[Math.floor(Math.random() * icons.length)];
    if (pick === 'petal') {
      p.style.width = '8px';
      p.style.height = '12px';
      p.style.background = '#f43f5e';
      p.style.borderRadius = '50% 0 50% 50%';
    } else if (pick === 'gold') {
      p.style.width = '7px';
      p.style.height = '10px';
      p.style.background = '#f59e0b';
      p.style.borderRadius = '2px';
    } else if (pick === 'teal') {
      p.style.width = '6px';
      p.style.height = '10px';
      p.style.background = '#14b8a6';
      p.style.borderRadius = '2px';
    } else {
      p.textContent = pick;
      p.style.fontSize = `${Math.floor(12 + Math.random() * 12)}px`;
      p.style.lineHeight = '1';
    }

    const angle = Math.random() * 2 * Math.PI;
    const distance = 90 + Math.random() * 160;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance - 30;
    const rot = (Math.random() - 0.5) * 720;
    const duration = 1.2 + Math.random() * 0.6;

    p.style.setProperty('--tx', `${tx}px`);
    p.style.setProperty('--ty', `${ty}px`);
    p.style.setProperty('--rot', `${rot}deg`);
    p.style.animation = `bht-burst-fly ${duration}s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards`;

    burstContainer.appendChild(p);
  }

  containerElement.appendChild(burstContainer);
  setTimeout(() => {
    burstContainer.remove();
  }, 1900);
}

/**
 * Hiệu ứng 2: Khởi tạo hiệu ứng nghiêng 3D trên Thẻ Voucher Holographic
 * @param {HTMLElement} [cardEl] Thẻ voucher cần tạo hiệu ứng
 */
export function initVoucher3DTilt(cardEl) {
  if (!cardEl) cardEl = document.querySelector('.bht-voucher-holo');
  if (!cardEl) return;

  const handleMouseMove = (e) => {
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(pointer: fine)').matches) return;
    const rect = cardEl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotX = ((centerY - y) / centerY) * 6; // Tối đa ±6 độ
    const rotY = ((x - centerX) / centerX) * 6;

    cardEl.style.transform = `perspective(800px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.01, 1.01, 1.01)`;
  };

  const handleMouseLeave = () => {
    cardEl.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
  };

  cardEl.removeEventListener('mousemove', cardEl._tiltMoveHandler);
  cardEl.removeEventListener('mouseleave', cardEl._tiltLeaveHandler);
  cardEl._tiltMoveHandler = handleMouseMove;
  cardEl._tiltLeaveHandler = handleMouseLeave;
  cardEl.addEventListener('mousemove', handleMouseMove);
  cardEl.addEventListener('mouseleave', handleMouseLeave);
}

/**
 * Hiệu ứng 4: Hiệu ứng gõ chữ (Typewriter Effect) cho lời chúc
 * @param {HTMLElement} element 
 * @param {string} text 
 * @param {number} speed 
 */
let typewriterTimer = null;
export function startTypewriter(element, text, speed = 20) {
  if (!element || !text) return;
  if (typewriterTimer) {
    clearInterval(typewriterTimer);
    typewriterTimer = null;
  }

  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    element.innerHTML = `"${escapeHTML(text)}"<span class="bht-typewriter-cursor">_</span>`;
    return;
  }

  let index = 0;
  element.innerHTML = `"<span class="bht-typewriter-content"></span><span class="bht-typewriter-cursor">_</span>"`;
  const contentSpan = element.querySelector('.bht-typewriter-content');

  typewriterTimer = setInterval(() => {
    index++;
    if (contentSpan) {
      contentSpan.textContent = text.slice(0, index);
    }
    if (index >= text.length) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }
  }, speed);
}

/**
 * Hiệu ứng 5: Chạm nở hoa (Click Blossom Micro-interaction)
 * @param {HTMLElement} targetEl 
 * @param {MouseEvent} event 
 */
export function triggerClickBlossom(targetEl, event) {
  const container = targetEl || (event ? event.currentTarget : null);
  if (!container) return;

  const rect = container.getBoundingClientRect();
  const clickX = event && event.clientX ? event.clientX - rect.left : rect.width / 2;
  const clickY = event && event.clientY ? event.clientY - rect.top : rect.height / 2;

  const blossomBox = document.createElement('div');
  blossomBox.className = 'bht-blossom-box';
  blossomBox.style.left = `${clickX}px`;
  blossomBox.style.top = `${clickY}px`;
  blossomBox.setAttribute('aria-hidden', 'true');

  const petals = ['🌸', '✨', '💖', '🌷', '🎀'];
  for (let i = 0; i < 5; i++) {
    const span = document.createElement('span');
    span.className = 'bht-blossom-item';
    span.textContent = petals[i % petals.length];
    
    const offsetX = (Math.random() - 0.5) * 50;
    const offsetY = -35 - Math.random() * 25;
    const rot = (Math.random() - 0.5) * 60;
    
    span.style.setProperty('--bx', `${offsetX}px`);
    span.style.setProperty('--by', `${offsetY}px`);
    span.style.setProperty('--brot', `${rot}deg`);
    span.style.animation = `bht-blossom-float 0.8s ease-out forwards`;
    span.style.animationDelay = `${i * 0.05}s`;

    blossomBox.appendChild(span);
  }

  const prevPos = window.getComputedStyle(container).position;
  if (prevPos === 'static') {
    container.style.position = 'relative';
  }
  container.appendChild(blossomBox);

  setTimeout(() => {
    blossomBox.remove();
  }, 900);
}

/**
 * Đồng bộ thanh trạng thái gọn sự kiện 25/12 trên đầu Tab Tổng quan Admin
 */
function syncAdminBirthdayStrip(isBirthday2512) {
  if (typeof document === 'undefined') return;
  const stripEl = document.getElementById('admin-birthday-live-strip');
  if (!stripEl) return;

  if (!isBirthday2512) {
    stripEl.classList.add('hidden');
    stripEl.innerHTML = '';
    return;
  }

  stripEl.classList.remove('hidden');
  stripEl.innerHTML = `
    <div class="bday-banner bht-card p-3 sm:px-4 sm:py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <span class="bday-badge-pill shrink-0">
          <span class="w-2 h-2 rounded-full bg-current animate-pulse"></span>
          <span>LIVE · 25/12</span>
        </span>
        <div class="min-w-0">
          <p class="text-xs sm:text-sm font-bold text-ink truncate">
            Chiến dịch Sinh Nhật CLB 25/12 đang kích hoạt
          </p>
          <p class="text-[11px] text-ink-muted truncate">
            Giao diện toàn cổng đang áp dụng tông lễ hội 25/12.
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          data-action="open-birthday-projector"
          class="bht-btn bht-btn-primary text-xs px-3 py-1.5"
        >
          <i class="fa-solid fa-tv mr-1.5"></i>Mở Màn Chiếu 25/12
        </button>
        <button
          type="button"
          data-action="switch-admin-tab"
          data-tab="campaigns"
          class="bht-btn bht-btn-secondary text-xs px-3 py-1.5"
        >
          <i class="fa-solid fa-sliders mr-1.5"></i>Quản lý Sự kiện
        </button>
      </div>
    </div>
  `;
}

/**
 * Đồng bộ hoa / biểu tượng góc logo theo sự kiện đang kích hoạt
 * Tự động ẩn hoàn toàn nếu không có sự kiện nào đang chạy (campaign === 'NONE')
 */
export function syncCornerFlower() {
  if (typeof document === 'undefined') return;

  const campaign = getActiveCampaign();
  const isBirthday2512 = Boolean(campaign && campaign.id === 'BIRTHDAY_2512');

  if (isBirthday2512) {
    ensureStylesheetLoaded('css/birthday2512.css');
    document.documentElement.setAttribute('data-campaign-theme', 'birthday-2512');
    try { localStorage.setItem('bht_active_campaign', 'BIRTHDAY_2512'); } catch (_) {}
  } else {
    document.documentElement.removeAttribute('data-campaign-theme');
    if (typeof appState !== 'undefined' && appState.activeCampaign !== undefined) {
      const cid = (campaign && campaign.id) ? String(campaign.id).trim().toUpperCase() : 'NONE';
      try { localStorage.setItem('bht_active_campaign', cid); } catch (_) {}
    }
  }

  syncAdminBirthdayStrip(isBirthday2512);

  // Chỉ hiện nút & popup nhập mã mời Thầy Cô / Khách mời ở trang Login khi sự kiện 25/12 đang bật
  const authGuestBtn = document.getElementById('btn-auth-birthday-guest-entry');
  if (authGuestBtn) {
    authGuestBtn.classList.toggle('hidden', !isBirthday2512);
  }
  if (!isBirthday2512) {
    const authGuestModal = document.getElementById('modal-birthday-guest-login');
    if (authGuestModal) authGuestModal.classList.add('hidden');
  }

  const flowers = document.querySelectorAll('.bht-oct20-corner-flower, .js-campaign-corner-flower');
  if (!flowers || flowers.length === 0) return;

  if (campaign && campaign.id !== 'NONE' && (campaign.cornerIconHtml || campaign.cornerIcon)) {
    flowers.forEach(el => {
      if (campaign.cornerIconHtml) {
        el.innerHTML = campaign.cornerIconHtml;
      } else {
        el.textContent = campaign.cornerIcon;
      }
      el.title = campaign.badgeText || campaign.title || 'Sự kiện CLB';
      el.classList.remove('hidden');
    });
  } else {
    flowers.forEach(el => {
      el.textContent = '';
      el.classList.add('hidden');
    });
  }
}

/**
 * Render Banner Sự Kiện & Đặc Quyền trên Member Dashboard
 * @param {Object} user Người dùng hiện tại
 * @returns {string} Chuỗi HTML
 */
export function renderGift2010Banner(user) {
  if (!user) return '';

  syncCornerFlower();

  const campaign = getActiveCampaign();
  const fullName = escapeHTML(user.full_name || 'Bạn');
  const claimed = getClaimedGift(user);

  // 1. Chế độ thường (Không có sự kiện lễ hội): Chỉ hiển thị Hộp Quà Đặc Quyền nếu Admin chủ động bật
  if (!campaign || campaign.id === 'NONE') {
    const privCfg = getPrivilegeBoxConfigState();
    if (!privCfg || privCfg.is_enabled !== true) {
      return '';
    }
    const boxSubtitle = escapeHTML(privCfg.subtitle || 'Hộp Quà Đặc Quyền Học Thuật');
    const boxTitle = escapeHTML(privCfg.title || 'Đặc Quyền Chuyên Môn & Hỗ Trợ Kỹ Thuật Dành Cho Thành Viên');
    const boxDesc = escapeHTML(privCfg.description || 'Bạn có thể sử dụng các thẻ đặc quyền: Hỗ trợ VIP Debug 1-1 với Mentor, Gia hạn Deadline (+24h), Điểm thưởng bài tập hoặc Khiên bảo vệ Streak.');
    let claimedBadgeHtml = '';
    if (claimed) {
      const giftObj = ACADEMIC_GIFTS_2010.find(g => g.gift_id === claimed.gift_id) || ACADEMIC_GIFTS_2010[0];
      const shortTitle = escapeHTML(claimed.short_title || giftObj.shortTitle || claimed.gift_name || '');
      const code = escapeHTML(claimed.claim_code || '');
      const isUsed = claimed.status === 'used' || Boolean(claimed.used_at);
      const statusBadge = isUsed 
        ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20 whitespace-nowrap">⚪ Đã dùng</span>'
        : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">🟢 Sẵn sàng sử dụng</span>';

      claimedBadgeHtml = `
        <div class="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface/90 border border-hairline text-xs text-ink shadow-xs max-w-full">
          <span class="font-medium text-accent">🎁 Đặc quyền: <strong>${shortTitle}</strong></span>
          <span class="font-mono text-[11px] text-ink-muted break-all">(Mã: <span class="font-bold text-ink">${code}</span>)</span>
          ${statusBadge}
        </div>
      `;
    }

    return `
      <div id="banner-academic-privilege" class="bht-card relative overflow-hidden p-4 sm:p-5 border border-hairline bg-gradient-to-r from-accent-soft/40 via-surface to-accent-soft/20 shadow-xs animate-fade-in">
        <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="space-y-1.5 min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-accent-soft text-accent border border-accent/20 whitespace-nowrap">
                <span>🎁</span>
                <span>${boxSubtitle}</span>
              </span>
              <span class="text-[11px] font-mono text-ink-muted whitespace-nowrap">Ban Học Thuật VNUF2</span>
            </div>

            <h3 class="bht-heading-serif text-base sm:text-lg font-bold text-ink leading-snug">
              ${boxTitle}
            </h3>

            <p class="text-xs sm:text-sm text-ink-muted leading-relaxed">
              ${boxDesc}
            </p>
          </div>

          <div class="w-full lg:w-auto lg:max-w-sm flex flex-col items-stretch sm:items-start lg:items-end gap-2.5 min-w-0">
            ${claimed ? `
              ${claimedBadgeHtml}
              <button 
                type="button" 
                data-action="open-gift-modal" 
                class="bht-btn bht-btn-secondary text-xs sm:text-sm font-semibold py-2 px-3.5 shadow-xs w-full sm:w-auto justify-center whitespace-nowrap"
                title="Xem lại thẻ đặc quyền học thuật của bạn"
              >
                <span>🎟️ Xem / Đổi Thẻ Quà</span>
              </button>
            ` : `
              <button 
                type="button" 
                data-action="open-gift-modal" 
                class="bht-btn bht-btn-primary text-xs sm:text-sm font-bold py-2.5 px-4 shadow-sm w-full sm:w-auto justify-center active:scale-95 transition-transform whitespace-nowrap"
                title="Mở hộp quà học thuật đặc quyền"
              >
                <span class="animate-bounce mr-1">🎁</span>
                <span>Mở Hộp Quà Đặc Quyền</span>
              </button>
            `}
          </div>
        </div>
      </div>
    `;
  }

  const isFemale = isFemaleMember(user);

  // 1. Trường hợp sự kiện OCT20 (Bảo đảm tương thích ngược 100% cho test suites)
  if (campaign.id === 'OCT20') {
    if (isFemale) {
      let claimedBadgeHtml = '';
      if (claimed) {
        const giftObj = ACADEMIC_GIFTS_2010.find(g => g.gift_id === claimed.gift_id) || ACADEMIC_GIFTS_2010[0];
        const shortTitle = escapeHTML(claimed.short_title || giftObj.shortTitle || claimed.gift_name || '');
        const code = escapeHTML(claimed.claim_code || '');
        const isUsed = claimed.status === 'used' || Boolean(claimed.used_at);
        const statusBadge = isUsed 
          ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20">⚪ Đã dùng</span>'
          : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">🟢 Sẵn sàng sử dụng</span>';

        claimedBadgeHtml = `
          <div class="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface/90 dark:bg-surface/60 border border-rose-400/30 text-xs text-ink shadow-xs">
            <span class="font-medium text-rose-600 dark:text-rose-300">🎁 Đã sở hữu: <strong>${shortTitle}</strong></span>
            <span class="font-mono text-[11px] text-ink-muted">(Mã: <span class="font-bold text-ink">${code}</span>)</span>
            ${statusBadge}
          </div>
        `;
      }

      return `
        <div id="banner-oct20-female" class="bht-card relative overflow-hidden p-5 sm:p-6 border border-pink-400/30 bg-gradient-to-br from-rose-500/10 via-pink-500/5 to-teal-500/10 shadow-sm animate-fade-in">
          <!-- Hoa văn trang trí góc & Đom đóm lấp lánh -->
          <div class="absolute -right-4 -bottom-4 text-6xl opacity-15 select-none pointer-events-none">🌸</div>
          <div class="absolute right-12 top-2 text-2xl opacity-20 select-none pointer-events-none">✨</div>
          <span class="bht-sparkle" style="top: 10px; right: 28%; animation-delay: 0.3s;">✨</span>
          <span class="bht-sparkle" style="bottom: 12px; left: 35%; animation-delay: 1.2s;">✨</span>

          <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div class="space-y-1.5 min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 whitespace-nowrap">
                  <span>🌸</span>
                  <span>20/10 • Ngày Phụ Nữ Việt Nam</span>
                </span>
                <span class="text-[11px] font-mono text-ink-muted whitespace-nowrap">Dành riêng cho bóng hồng VNUF2</span>
              </div>

              <h3 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink leading-snug">
                Thân chúc bạn ${fullName} ngày 20/10 ngập tràn niềm vui & rực rỡ! 💐
              </h3>

              <p class="text-xs sm:text-sm text-ink-muted leading-relaxed">
                Ban Học thuật CLB Tin học VNUF2 chúc bạn luôn xinh đẹp, tự tin, đam mê học hỏi và gặt hái thật nhiều thành tựu xuất sắc. Ban gửi tặng bạn một hộp quà đặc biệt nhân ngày hôm nay!
              </p>
            </div>

            <div class="w-full lg:w-auto lg:max-w-sm flex flex-col items-stretch sm:items-start lg:items-end gap-2.5 min-w-0">
              ${claimed ? `
                ${claimedBadgeHtml}
                <button 
                  type="button" 
                  data-action="open-gift-modal" 
                  class="bht-btn bht-btn-secondary border-rose-400 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 w-full sm:w-auto justify-center font-semibold text-xs sm:text-sm shadow-sm py-2.5 px-4"
                  title="Xem lại thẻ quà học thuật của bạn"
                >
                  <span>🎟️ Xem Thẻ Quà 20/10 của bạn</span>
                </button>
              ` : `
                <button 
                  type="button" 
                  data-action="open-gift-modal" 
                  class="bht-btn bht-btn-primary bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border-0 w-full sm:w-auto justify-center font-bold text-xs sm:text-sm shadow-md py-2.5 px-5 active:scale-95 transition-transform"
                  title="Mở hộp quà 20/10"
                >
                  <span class="animate-bounce mr-1">🎁</span>
                  <span>Mở Hộp Quà 20/10</span>
                </button>
              `}
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div id="banner-oct20-male" class="bht-card relative overflow-hidden p-4 sm:p-5 border border-pink-400/25 bg-gradient-to-r from-pink-500/5 via-teal-500/5 to-transparent shadow-sm animate-fade-in">
        <span class="bht-sparkle" style="top: 8px; right: 26%; animation-delay: 0.5s;">✨</span>
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center text-lg shrink-0 border border-pink-500/20">
              🌸
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider font-mono">20/10 • Ngày Phụ Nữ Việt Nam</span>
              </div>
              <p class="text-xs sm:text-sm text-ink mt-0.5 leading-relaxed">
                Hôm nay là 20/10! Anh em CLB Tin học VNUF2 đừng quên gửi những lời chúc tốt đẹp nhất tới các bóng hồng của CLB mình nhé! 💐
              </p>
            </div>
          </div>
          <div class="shrink-0 w-full sm:w-auto">
            <button 
              type="button" 
              data-action="random-male-wish" 
              class="bht-btn bht-btn-secondary border-rose-400/40 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 w-full sm:w-auto justify-center font-semibold text-xs py-2 px-3.5 shadow-xs transition-transform active:scale-95"
              title="Tạo và sao chép lời chúc 20/10 gửi nhóm chat"
            >
              <i class="fa-regular fa-envelope-open mr-1.5 text-rose-500"></i>
              <span>💌 Tạo lời chúc 20/10 gửi nhóm</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // 2. Trường hợp sự kiện Sinh Nhật CLB 25/12 (Zero-Emoji, Font Awesome 6 + LIVE Room CTA)
  if (campaign.id === 'BIRTHDAY_2512') {
    const liveState = appState && appState.birthdayLiveState;
    const isLiveOpen = Boolean(liveState && liveState.room_status && liveState.room_status !== 'closed');

    let claimedBadgeHtml = '';
    if (claimed) {
      const bdayGiftPool = campaign.gifts || [];
      const giftObj = bdayGiftPool.find(g => g.gift_id === claimed.gift_id)
        || ACADEMIC_GIFTS_2010.find(g => g.gift_id === claimed.gift_id)
        || bdayGiftPool[0]
        || ACADEMIC_GIFTS_2010[0];
      const shortTitle = escapeHTML(claimed.short_title || (giftObj && giftObj.shortTitle) || claimed.gift_name || '');
      const code = escapeHTML(claimed.claim_code || '');
      const isUsed = claimed.status === 'used' || Boolean(claimed.used_at);
      const statusBadge = isUsed
        ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20 whitespace-nowrap"><i class="fa-solid fa-circle-check text-[9px]"></i><span>Đã dùng</span></span>'
        : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap"><i class="fa-solid fa-circle text-[7px]"></i><span>Sẵn sàng</span></span>';

      claimedBadgeHtml = `
        <div class="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface/90 border border-amber-500/30 text-xs text-ink shadow-xs max-w-full">
          <span class="font-medium text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5">
            <i class="fa-solid fa-gift text-amber-600 dark:text-amber-400"></i>
            <span>Đã nhận: <strong>${shortTitle}</strong></span>
          </span>
          <span class="font-mono text-[11px] text-ink-muted break-all">(Mã: <span class="font-bold text-ink">${code}</span>)</span>
          ${statusBadge}
        </div>
      `;
    }

    return `
      <div id="banner-campaign-BIRTHDAY_2512" class="bht-card bday-banner relative overflow-hidden p-5 sm:p-6 border shadow-sm animate-fade-in">
        <div class="absolute -right-3 -bottom-4 text-7xl opacity-10 text-amber-600 dark:text-amber-400 select-none pointer-events-none" aria-hidden="true">
          <i class="fa-solid fa-cake-candles"></i>
        </div>

        <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="space-y-1.5 min-w-0 flex-1 max-w-2xl">
            <div class="flex flex-wrap items-center gap-2">
              <span class="bday-badge-pill whitespace-nowrap">
                <i class="fa-solid fa-cake-candles"></i>
                <span>${escapeHTML(campaign.badgeText)}</span>
              </span>
              ${isLiveOpen ? `
                <span class="bday-live-badge whitespace-nowrap">
                  <span class="bday-live-dot" aria-hidden="true"></span>
                  <span>LIVE</span>
                </span>
              ` : ''}
              <span class="text-[11px] font-mono text-ink-muted">${escapeHTML(campaign.subtitle)}</span>
            </div>

            <h3 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink leading-snug">
              Thân chúc ${fullName} — ${escapeHTML(campaign.greeting)}
            </h3>

            <p class="text-xs sm:text-sm text-ink-muted leading-relaxed">
              ${escapeHTML(campaign.bannerDesc)}
            </p>
          </div>

          <div class="w-full lg:w-auto flex flex-col items-stretch sm:items-start lg:items-end gap-2.5 shrink-0">
            ${claimed ? claimedBadgeHtml : ''}
            <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              ${isLiveOpen ? `
                <button
                  type="button"
                  data-action="open-birthday-live"
                  class="bht-btn bday-btn-live w-full sm:w-auto justify-center font-bold text-xs sm:text-sm shadow-md py-2.5 px-4 whitespace-nowrap"
                  title="Tham gia Phòng Nghi Thức Thắp và Thổi Nến trực tuyến 25/12"
                >
                  <i class="fa-solid fa-fire-flame-curved mr-1.5"></i>
                  <span>Vào Phòng Thắp Nến</span>
                </button>
              ` : ''}
              ${claimed ? `
                <button
                  type="button"
                  data-action="open-gift-modal"
                  class="bht-btn bht-btn-secondary border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 w-full sm:w-auto justify-center font-semibold text-xs sm:text-sm shadow-xs py-2.5 px-4 whitespace-nowrap"
                  title="Xem lại thẻ quà sinh nhật 25/12 của bạn"
                >
                  <i class="fa-solid fa-award mr-1.5"></i>
                  <span>Xem Thẻ Quà 25/12</span>
                </button>
              ` : `
                <button
                  type="button"
                  data-action="open-gift-modal"
                  class="bht-btn bday-btn-primary w-full sm:w-auto justify-center font-bold text-xs sm:text-sm shadow-md py-2.5 px-5 whitespace-nowrap"
                  title="Mở Hộp Quà Sinh Nhật CLB 25/12"
                >
                  <i class="fa-solid fa-gift mr-1.5"></i>
                  <span>Mở Hộp Quà 25/12</span>
                </button>
              `}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // 3. Trường hợp các sự kiện khác (TET, MARCH8, ANNIVERSARY...)
  const isEligible = (campaign.targetAudience === 'all') || (campaign.targetAudience === 'female' && isFemale);

  if (isEligible) {
    return `
      <div id="banner-campaign-${campaign.id}" class="bht-card relative overflow-hidden p-5 sm:p-6 border bg-gradient-to-br ${campaign.themeClass} shadow-sm animate-fade-in">
        <div class="absolute -right-4 -bottom-4 text-6xl opacity-15 select-none pointer-events-none">${campaign.cornerIcon}</div>
        <div class="absolute right-12 top-2 text-2xl opacity-20 select-none pointer-events-none">✨</div>

        <div class="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div class="space-y-1.5 min-w-0 flex-1 max-w-2xl">
            <div class="flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface border border-hairline shadow-xs whitespace-nowrap">
                <span>${campaign.icon}</span>
                <span>${campaign.badgeText}</span>
              </span>
              <span class="text-[11px] font-mono text-ink-muted break-words">${campaign.subtitle}</span>
            </div>

            <h3 class="bht-heading-serif text-lg sm:text-xl font-bold text-ink leading-snug break-words">
              Thân chúc ${fullName} ${campaign.greeting}
            </h3>

            <p class="text-xs sm:text-sm text-ink-muted leading-relaxed break-words">
              ${campaign.bannerDesc}
            </p>
          </div>

          <div class="shrink-0 w-full sm:w-auto">
            ${claimed ? `
              <button 
                type="button" 
                data-action="open-gift-modal" 
                class="bht-btn bht-btn-secondary border-hairline hover:bg-subtle w-full sm:w-auto justify-center font-semibold text-xs sm:text-sm shadow-sm py-2.5 px-4"
                title="Xem lại thẻ quà học thuật của bạn"
              >
                <span>🎟️ Xem Thẻ Quà Của Bạn</span>
              </button>
            ` : `
              <button 
                type="button" 
                data-action="open-gift-modal" 
                class="bht-btn bht-btn-primary bg-gradient-to-r ${campaign.btnGradient} text-white border-0 w-full sm:w-auto justify-center font-bold text-xs sm:text-sm shadow-md py-2.5 px-5 active:scale-95 transition-transform"
                title="Mở hộp quà học thuật"
              >
                <span class="animate-bounce mr-1">🎁</span>
                <span>Mở Hộp Quà May Mắn</span>
              </button>
            `}
          </div>
        </div>
      </div>
    `;
  }

  // Nếu là chiến dịch dành cho Nữ nhưng user là Nam
  if (campaign.maleReminder) {
    return `
      <div id="banner-campaign-reminder" class="bht-card relative overflow-hidden p-4 sm:p-5 border border-hairline bg-gradient-to-r from-pink-500/5 via-teal-500/5 to-transparent shadow-sm animate-fade-in">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center text-lg shrink-0 border border-pink-500/20">
            ${campaign.icon}
          </div>
          <div>
            <h4 class="font-bold text-xs sm:text-sm text-ink flex items-center gap-1.5">
              <span>${campaign.title}</span>
              <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-accent-soft text-accent">Ban Học Thuật</span>
            </h4>
            <p class="text-xs text-ink-muted mt-0.5">
              ${campaign.maleReminder}
            </p>
          </div>
        </div>
      </div>
    `;
  }

  return '';
}

/**
 * Render Giao diện Hoạt cảnh Xáo Thẻ Bốc Quà 20/10 (3D Card Shuffle Stage)
 * @param {Object} giftData 
 * @param {Object} user 
 * @returns {string} Chuỗi HTML
 */
export function renderGift2010UnboxingStage(giftData, user) {
  const userName = escapeHTML(user ? (user.full_name || 'Bạn') : 'Bạn');
  const campaign = getActiveCampaign();
  const isBirthday2512 = Boolean(campaign && campaign.id === 'BIRTHDAY_2512');
  const giftPool = isBirthday2512 && Array.isArray(campaign.gifts) && campaign.gifts.length > 0
    ? campaign.gifts
    : ACADEMIC_GIFTS_2010;
  const targetGiftId = giftData ? giftData.gift_id : giftPool[0].gift_id;

  if (isBirthday2512) {
    return `
      <div class="relative z-10 text-center space-y-3 sm:space-y-4 py-1 sm:py-2">
        <div class="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
          <i class="fa-solid fa-cake-candles"></i>
          <span>HỘP QUÀ SINH NHẬT 25/12 · ĐANG XÁO THẺ BỐC QUÀ...</span>
        </div>

        <div class="px-1">
          <h3 class="bht-heading-serif text-lg sm:text-2xl lg:text-3xl font-bold text-ink leading-tight">
            Thân tặng ${userName} đặc quyền sinh nhật CLB 25/12
          </h3>
          <p id="bht-shuffle-status-text" class="text-xs sm:text-sm text-ink-muted mt-1 sm:mt-1.5 transition-all duration-300 line-clamp-2">
            Hệ thống đang xáo thẻ và tìm kiếm món quà sinh nhật dành riêng cho bạn...
          </p>
        </div>

        <div class="bht-shuffle-arena relative mx-auto my-2 sm:my-4 max-w-2xl overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/5 via-surface to-rose-900/10 p-2 sm:p-4 md:p-6 flex items-center justify-center shadow-inner">
          ${giftPool.map((gift, idx) => {
            const isTarget = gift.id === targetGiftId;
            const initialPos = idx === 1 ? 'pos-center' : (idx === 0 ? 'pos-left' : 'pos-right');
            return `
              <div
                id="shuffle-card-${idx}"
                data-gift-id="${escapeHTML(gift.id)}"
                data-is-winner="${isTarget ? 'true' : 'false'}"
                class="bht-shuffle-card ${initialPos} bg-surface border-2 ${isTarget ? 'border-amber-500' : 'border-hairline'}"
              >
                <div class="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-xl sm:rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl sm:text-2xl md:text-3xl shadow-xs border border-amber-500/25 shrink-0">
                  <i class="${escapeHTML(gift.icon)}"></i>
                </div>
                <h4 class="font-bold text-xs sm:text-sm text-ink leading-snug line-clamp-1 sm:line-clamp-2">
                  ${escapeHTML(gift.shortTitle)}
                </h4>
                <p class="text-[9.5px] sm:text-[11px] text-ink-muted line-clamp-2 leading-relaxed px-0.5">
                  ${escapeHTML(gift.description)}
                </p>
                <span class="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-bold font-mono tracking-wider bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                  VNUF2 · 25/12
                </span>
              </div>
            `;
          }).join('')}
        </div>

        <div class="max-w-md mx-auto space-y-1.5 sm:space-y-2 pt-1 px-2">
          <div class="bht-shuffle-progress">
            <div id="bht-shuffle-progress-bar" class="bht-shuffle-progress-bar"></div>
          </div>
          <div class="flex items-center justify-between text-[10px] sm:text-[11px] font-mono text-ink-muted">
            <span>Khởi tạo seed...</span>
            <span id="bht-shuffle-step-label">Đang xáo thẻ [1/5]</span>
            <button
              type="button"
              data-action="skip-gift-shuffle"
              class="text-amber-600 hover:text-amber-700 dark:text-amber-400 underline font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
              title="Bỏ qua hiệu ứng xáo thẻ và xem quà ngay"
            >
              <i class="fa-solid fa-forward text-[10px]"></i>
              <span>Xem ngay</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="bht-petals-container pointer-events-none absolute inset-0 overflow-hidden z-0">
      <span class="bht-petal p1">🌸</span>
      <span class="bht-petal p2">✨</span>
      <span class="bht-petal p3">🌸</span>
      <span class="bht-petal p4">🌷</span>
      <span class="bht-petal p5">✨</span>
      <span class="bht-petal p6">🌸</span>
      <span class="bht-sparkle" style="top: 15px; left: 20px; animation-delay: 0.2s;">✨</span>
      <span class="bht-sparkle" style="top: 20px; right: 25px; animation-delay: 1.1s;">✨</span>
      <span class="bht-sparkle" style="bottom: 20px; left: 25px; animation-delay: 0.7s;">✨</span>
      <span class="bht-sparkle" style="bottom: 25px; right: 20px; animation-delay: 1.6s;">✨</span>
    </div>

    <div class="relative z-10 text-center space-y-3 sm:space-y-4 py-1 sm:py-2">
      <div class="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 animate-pulse">
        <span>🎁</span>
        <span>HỘP QUÀ 20/10 · ĐANG XÁO THẺ BỐC QUÀ...</span>
      </div>

      <div class="px-1">
        <h3 class="bht-heading-serif text-lg sm:text-2xl lg:text-3xl font-bold text-ink leading-tight">
          Thân tặng ${userName} đặc quyền học thuật 20/10 🌸
        </h3>
        <p id="bht-shuffle-status-text" class="text-xs sm:text-sm text-ink-muted mt-1 sm:mt-1.5 transition-all duration-300 line-clamp-2">
          ✨ Hệ thống đang xáo thẻ và tìm kiếm món quà đặc quyền dành riêng cho bạn...
        </p>
      </div>

      <!-- SÀN XÁO THẺ 3D RỘNG RÃI & RESPONSIVE (3D CARD SHUFFLE ARENA) -->
      <div class="bht-shuffle-arena relative mx-auto my-2 sm:my-4 max-w-2xl overflow-hidden rounded-2xl border border-rose-300/40 dark:border-rose-500/30 bg-gradient-to-b from-rose-500/5 via-surface to-rose-500/10 p-2 sm:p-4 md:p-6 flex items-center justify-center shadow-inner">
        ${ACADEMIC_GIFTS_2010.map((gift, idx) => {
          const isTarget = gift.id === targetGiftId;
          const initialPos = idx === 1 ? 'pos-center' : (idx === 0 ? 'pos-left' : 'pos-right');
          return `
            <div 
              id="shuffle-card-${idx}" 
              data-gift-id="${gift.id}" 
              data-is-winner="${isTarget ? 'true' : 'false'}"
              class="bht-shuffle-card ${initialPos} bg-surface border-2 ${isTarget ? 'border-rose-400' : 'border-hairline'}"
            >
              <div class="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-xl sm:rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xl sm:text-2xl md:text-3xl shadow-xs border border-rose-500/20 shrink-0">
                <i class="${gift.icon}"></i>
              </div>
              <h4 class="font-bold text-xs sm:text-sm text-ink leading-snug line-clamp-1 sm:line-clamp-2">
                ${escapeHTML(gift.shortTitle)}
              </h4>
              <p class="text-[9.5px] sm:text-[11px] text-ink-muted line-clamp-2 leading-relaxed px-0.5">
                ${escapeHTML(gift.description)}
              </p>
              <span class="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-bold font-mono tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                VNUF2 PRIVILEGE
              </span>
            </div>
          `;
        }).join('')}
      </div>

      <!-- THANH TIẾN TRÌNH HỒI HỘP -->
      <div class="max-w-md mx-auto space-y-1.5 sm:space-y-2 pt-1 px-2">
        <div class="bht-shuffle-progress">
          <div id="bht-shuffle-progress-bar" class="bht-shuffle-progress-bar"></div>
        </div>
        <div class="flex items-center justify-between text-[10px] sm:text-[11px] font-mono text-ink-muted">
          <span>Khởi tạo seed...</span>
          <span id="bht-shuffle-step-label">Đang xáo thẻ [1/5]</span>
          <button 
            type="button" 
            data-action="skip-gift-shuffle" 
            class="text-rose-500 hover:text-rose-600 dark:text-rose-400 underline font-semibold transition-colors cursor-pointer"
            title="Bỏ qua hiệu ứng xáo thẻ và xem quà ngay"
          >
            ⏩ Xem ngay
          </button>
        </div>
      </div>
    </div>
  `;
}

// Biến lưu danh sách timer ID để có thể huỷ khi bấm Skip
let currentShuffleTimers = [];

/**
 * Điều khiển diễn tiến hoạt cảnh xáo thẻ bốc quà chuyển động qua lại chậm rãi rồi mới chốt vị trí
 * @param {HTMLElement} modalBody 
 * @param {Object} giftData 
 * @param {Object} user 
 * @param {Function} onComplete 
 */
export function startGiftCardShuffleAnimation(modalBody, giftData, user, onComplete) {
  if (!modalBody) return;

  // Dọn dẹp các timer cũ nếu có
  if (currentShuffleTimers && currentShuffleTimers.length) {
    currentShuffleTimers.forEach(id => clearTimeout(id));
    currentShuffleTimers = [];
  }

  // Nếu người dùng bật giảm chuyển động, bỏ qua và hiển thị kết quả ngay
  if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (onComplete) onComplete();
    return;
  }

  // 1. Render khung sàn xáo thẻ
  modalBody.innerHTML = renderGift2010UnboxingStage(giftData, user);

  // Kích hoạt thanh tiến trình sau 50ms
  const barTimer = setTimeout(() => {
    const bar = document.getElementById('bht-shuffle-progress-bar');
    if (bar) bar.style.width = '100%';
  }, 50);
  currentShuffleTimers.push(barTimer);

  const card0 = document.getElementById('shuffle-card-0');
  const card1 = document.getElementById('shuffle-card-1');
  const card2 = document.getElementById('shuffle-card-2');
  const statusText = document.getElementById('bht-shuffle-status-text');
  const stepLabel = document.getElementById('bht-shuffle-step-label');

  if (!card0 || !card1 || !card2) {
    if (onComplete) onComplete();
    return;
  }

  const cards = [card0, card1, card2];
  const targetGiftId = giftData ? giftData.gift_id : ACADEMIC_GIFTS_2010[0].gift_id;
  const winnerCard = cards.find(c => c.getAttribute('data-gift-id') === targetGiftId) || card0;
  const loserCards = cards.filter(c => c !== winnerCard);

  const setPositions = (cLeft, cCenter, cRight) => {
    [cLeft, cCenter, cRight].forEach(c => {
      c.className = c.className.replace(/\bpos-(center|left|right|winner|loser)\b/g, '').trim();
    });
    cLeft.classList.add('pos-left');
    cCenter.classList.add('pos-center');
    cRight.classList.add('pos-right');
  };

  // NHỊP 1: Bắt đầu chuyển động xáo qua lại nhịp nhàng (0.7s)
  const t1 = setTimeout(() => {
    setPositions(cards[1], cards[2], cards[0]);
    if (stepLabel) stepLabel.textContent = 'Đang xáo thẻ [1/5]';
    if (statusText) statusText.textContent = '✨ Các thẻ quà đặc quyền bắt đầu chuyển động xáo trộn...';
  }, 700);
  currentShuffleTimers.push(t1);

  // NHỊP 2: Đảo hướng hoán đổi ngược lại (1.6s)
  const t2 = setTimeout(() => {
    setPositions(cards[2], cards[0], cards[1]);
    if (stepLabel) stepLabel.textContent = 'Đang hoán đổi [2/5]';
    if (statusText) statusText.textContent = '🌸 Hệ thống đang hoán đổi vị trí các phần quà 20/10...';
  }, 1600);
  currentShuffleTimers.push(t2);

  // NHỊP 3: Đảo hướng lần 3 bay lượn trên sàn 3D (2.5s)
  const t3 = setTimeout(() => {
    setPositions(cards[0], cards[1], cards[2]);
    if (stepLabel) stepLabel.textContent = 'Đang hoán đổi [3/5]';
    if (statusText) statusText.textContent = '✨ Từng thẻ quà đang lướt qua lướt lại trên sàn đấu 3D...';
  }, 2500);
  currentShuffleTimers.push(t3);

  // NHỊP 4: Bắt đầu giảm tốc rõ rệt (hãm phanh hồi hộp) (3.4s)
  const t4 = setTimeout(() => {
    setPositions(cards[1], cards[0], cards[2]);
    if (stepLabel) stepLabel.textContent = 'Đang hãm tốc độ [4/5]';
    if (statusText) statusText.textContent = '🎯 Đang giảm dần tốc độ... Phần quà định mệnh sắp lộ diện!';
  }, 3400);
  currentShuffleTimers.push(t4);

  // NHỊP 5: Thẻ trúng thưởng từ từ lướt vào vị trí trung tâm chính diện (4.2s)
  const t5 = setTimeout(() => {
    setPositions(loserCards[0], winnerCard, loserCards[1]);
    if (stepLabel) stepLabel.textContent = 'Đã chọn quà! [5/5]';
    if (statusText) {
      statusText.innerHTML = '🎉 <strong>Chúc mừng bạn!</strong> Món quà đặc quyền của bạn đã được chốt!';
      statusText.classList.add('text-rose-600', 'dark:text-rose-400');
    }
  }, 4200);
  currentShuffleTimers.push(t5);

  // NHỊP 6: Thẻ trúng bừng sáng hào quang phóng to và nổ pháo hoa rực rỡ (4.8s)
  const t6 = setTimeout(() => {
    winnerCard.classList.remove('pos-center');
    winnerCard.classList.add('pos-winner');
    loserCards.forEach(c => {
      c.classList.remove('pos-left', 'pos-right');
      c.classList.add('pos-loser');
    });
    triggerCelebrationBurst(modalBody.parentElement || modalBody);
  }, 4800);
  currentShuffleTimers.push(t6);

  // NHỊP 7: Chuyển mượt mà sang màn hình Thẻ Voucher hoàn chỉnh (5.6s)
  const t7 = setTimeout(() => {
    if (onComplete) {
      onComplete();
    }
  }, 5600);
  currentShuffleTimers.push(t7);
}

/**
 * Hủy bỏ hoạt cảnh xáo thẻ và chuyển ngay tới kết quả
 */
export function stopGiftCardShuffleAnimation() {
  if (currentShuffleTimers && currentShuffleTimers.length) {
    currentShuffleTimers.forEach(id => clearTimeout(id));
    currentShuffleTimers = [];
  }
}

/**
 * Render Nội Dung Modal Thẻ Quà 20/10 theo phong cách Thiệp Chúc Mừng & Vé Coupon
 * @param {Object} giftData Thông tin quà
 * @param {Object} user Người dùng
 * @returns {string} Chuỗi HTML
 */
export function renderGift2010ModalContent(giftData, user) {
  if (!giftData) return '';

  const campaign = getActiveCampaign();
  const isOct20 = Boolean(campaign && campaign.id === 'OCT20');
  const isBirthday2512 = Boolean(campaign && campaign.id === 'BIRTHDAY_2512');
  const activePool = (campaign && Array.isArray(campaign.gifts) && campaign.gifts.length > 0)
    ? campaign.gifts
    : ACADEMIC_GIFTS_2010;
  const matched = activePool.find(g => g.gift_id === giftData.gift_id)
    || ACADEMIC_GIFTS_2010.find(g => g.gift_id === giftData.gift_id)
    || activePool[0]
    || ACADEMIC_GIFTS_2010[0];
  const claimCode = escapeHTML(giftData.claim_code || '');
  const userName = escapeHTML(user ? (user.full_name || 'Bạn') : 'Bạn');
  const mssv = escapeHTML(user ? (user.mssv || user.id || '') : '');
  const isUsed = giftData.status === 'used' || Boolean(giftData.used_at);
  const formattedClaimDate = formatClaimDate(giftData.claimed_at) || formatClaimDate(new Date().toISOString());

  if (isBirthday2512) {
    const initialWish = campaign.greeting || 'Chúc mừng sinh nhật CLB Tin Học VNUF2 ngày 25/12 — Vững bước tri thức, rực sáng đam mê công nghệ!';
    const fullShareText = `[Sinh Nhật CLB Tin Học VNUF2 25/12] Mình là ${userName}${mssv ? ` (${mssv})` : ''}, vừa nhận được: ${matched.title} - Mã xác nhận: ${claimCode}`;

    return `
      <div class="relative z-10 text-center space-y-3 sm:space-y-4">
        <div class="bday-badge-pill">
          <i class="fa-solid fa-cake-candles"></i>
          <span>HỘP QUÀ SINH NHẬT CLB · 25/12</span>
        </div>

        <div class="p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-rose-900/5 to-amber-500/5 border border-amber-500/30 text-left space-y-2 shadow-xs">
          <p class="text-xs sm:text-sm font-semibold flex flex-wrap items-center gap-1.5 leading-snug text-ink">
            <i class="fa-solid fa-wand-magic-sparkles text-amber-600 dark:text-amber-400"></i>
            <span>Thân tặng thành viên: <strong class="underline decoration-amber-500 font-bold">${userName} (${mssv || 'VNUF2'})</strong></span>
          </p>

          <div class="text-[10px] sm:text-[11px] font-mono text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-md flex items-center gap-1.5 overflow-hidden">
            <span class="font-bold shrink-0">&gt;</span>
            <span class="truncate">CLB Tin Học VNUF2 · Kỷ Niệm Ngày Thành Lập 25/12</span>
            <span class="bht-typewriter-cursor shrink-0">_</span>
          </div>

          <div class="p-2.5 sm:p-3 rounded-xl bg-surface/90 border border-hairline space-y-1.5">
            <span class="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-amber-700 dark:text-amber-300 tracking-wide uppercase font-mono">
              <i class="fa-solid fa-award text-[10px]"></i> Thông Điệp Sinh Nhật 25/12
            </span>
            <p id="gift-2010-wish-text" class="text-xs sm:text-sm text-ink font-medium leading-relaxed italic">
              "${escapeHTML(initialWish)}"
            </p>
          </div>
        </div>

        <div class="bht-ticket-container bht-voucher-holo relative border border-amber-500/35 bg-surface text-left shadow-sm">
          <div class="p-3.5 sm:p-4 space-y-2.5">
            <div class="flex flex-col xs:flex-row xs:items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-base sm:text-lg shrink-0 border border-amber-500/25">
                  <i class="${escapeHTML(matched.icon)}"></i>
                </div>
                <div class="min-w-0">
                  <h4 class="font-bold text-xs sm:text-sm md:text-base text-ink leading-snug">
                    ${escapeHTML(giftData.gift_name || matched.title)}
                  </h4>
                  <p class="text-[10px] sm:text-[11px] text-ink-muted">Đặc quyền Sinh Nhật CLB Tin Học VNUF2</p>
                </div>
              </div>

              <div class="shrink-0 self-start xs:self-auto">
                ${isUsed ? `
                  <span class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border border-zinc-500/25">
                    <i class="fa-solid fa-circle-check text-[9px]"></i>
                    <span>ĐÃ SỬ DỤNG</span>
                  </span>
                ` : `
                  <span class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                    <i class="fa-solid fa-circle text-[7px]"></i>
                    <span>SẴN SÀNG SỬ DỤNG</span>
                  </span>
                `}
              </div>
            </div>

            <p class="text-xs text-ink-muted leading-relaxed">
              ${escapeHTML(matched.description)}
            </p>
          </div>

          <div class="relative py-1">
            <div class="bht-ticket-cutout-left"></div>
            <div class="bht-ticket-cutout-right"></div>
            <div class="border-t-2 border-dashed border-amber-400/50 dark:border-amber-500/30 mx-4"></div>
          </div>

          <div class="p-3.5 sm:p-4 bg-amber-500/[0.04] dark:bg-amber-500/[0.07] space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <span class="text-[9.5px] sm:text-[10px] font-mono text-ink-muted uppercase tracking-wider block">Mã xác thực sinh nhật 25/12</span>
                <span id="gift-2010-code-text" class="font-mono text-base xs:text-lg sm:text-xl md:text-2xl font-black text-amber-700 dark:text-amber-400 tracking-wider sm:tracking-widest select-all block mt-0.5 break-all sm:break-normal">
                  ${claimCode}
                </span>
              </div>

              <div class="shrink-0 flex items-center self-start sm:self-auto">
                <div class="bht-ticket-stamp text-amber-700/80 dark:text-amber-400/80 border-amber-500/40 bg-amber-500/5 text-[8.5px] sm:text-[9.5px]">
                  <i class="fa-solid fa-award text-[9px]"></i>
                  <span>VERIFIED · VNUF2 25/12</span>
                </div>
              </div>
            </div>

            <div class="flex flex-col xs:flex-row xs:items-center justify-between text-[10px] sm:text-[11px] text-ink-muted pt-1 border-t border-hairline gap-1">
              <span>Thời gian nhận: <strong class="font-mono text-ink">${formattedClaimDate}</strong></span>
              <span class="font-mono text-[9.5px] sm:text-[10px] text-ink-faint">VNUF2-ITC-2512</span>
            </div>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1 w-full">
          <button
            type="button"
            data-action="copy-gift-code"
            data-code="${claimCode}"
            data-full-share="${escapeHTML(fullShareText)}"
            class="bht-btn bday-btn-primary w-full sm:w-auto justify-center font-semibold text-xs sm:text-sm py-2.5 px-4 shadow-sm"
          >
            <i class="fa-regular fa-copy mr-1.5"></i>
            <span>Sao chép Mã Nhận Quà</span>
          </button>

          <button
            type="button"
            data-action="replay-gift-unboxing"
            class="bht-btn bht-btn-secondary border-amber-400/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 w-full sm:w-auto justify-center font-semibold text-xs sm:text-sm py-2.5 px-3.5 shadow-xs"
            title="Xem lại hoạt cảnh xáo thẻ bốc quà 25/12"
          >
            <i class="fa-solid fa-arrows-rotate mr-1.5 text-amber-600 dark:text-amber-400"></i>
            <span>Xáo thẻ lại</span>
          </button>

          <button
            type="button"
            data-action="close-gift-modal"
            class="bht-btn bht-btn-secondary w-full sm:w-auto justify-center text-xs sm:text-sm py-2.5 px-4"
          >
            <span>Đóng lại</span>
          </button>
        </div>
      </div>
    `;
  }

  // Lựa chọn câu chúc ban đầu
  const initialWish = isOct20 ? FEMALE_IT_WISHES_2010[0] : 'Chúc bạn luôn giữ vững ngọn lửa đam mê, học tập xuất sắc, code mượt mà không bug và gặt hái nhiều thành công cùng Ban Học Thuật!';
  const fullShareText = `🎁 [Đặc quyền Ban Học Thuật VNUF2] Mình là ${userName}${mssv ? ` (${mssv})` : ''}, vừa nhận được đặc quyền: ${matched.title} 🎟️ Mã xác nhận: ${claimCode}`;

  const headerBadgeText = isOct20 ? 'HỘP QUÀ HỌC THUẬT 20/10' : (campaign ? campaign.title.toUpperCase() : 'HỘP QUÀ ĐẶC QUYỀN HỌC THUẬT');
  const greetingRecipient = isOct20 ? `Thân tặng bông hồng công nghệ: <strong class="underline decoration-rose-400 font-bold">${userName} (${mssv || 'VNUF2'})</strong>` : `Thân tặng thành viên: <strong class="underline font-bold">${userName} (${mssv || 'VNUF2'})</strong>`;
  const terminalMsg = isOct20 ? 'Chúc bóng hồng VNUF2: Nụ cười rạng rỡ • Học tập xuất sắc • Thanh xuân như ý!' : 'Ban Học Thuật VNUF2: Đồng hành chuyên môn • Nâng bước học tập • Kết nối đam mê!';
  const wishTitle = isOct20 ? 'Thông Điệp 20/10 Yêu Thương' : 'Thông Điệp Học Thuật';

  return `
    <!-- Cánh hoa rơi hiệu ứng CSS 3D & Đom đóm lấp lánh -->
    <div class="bht-petals-container pointer-events-none absolute inset-0 overflow-hidden z-0">
      ${isOct20 ? `
        <span class="bht-petal p1">🌸</span>
        <span class="bht-petal p2">✨</span>
        <span class="bht-petal p3">🌸</span>
        <span class="bht-petal p4">🌷</span>
        <span class="bht-petal p5">✨</span>
        <span class="bht-petal p6">🌸</span>
      ` : `
        <span class="bht-petal p1">✨</span>
        <span class="bht-petal p2">🌟</span>
        <span class="bht-petal p3">✨</span>
      `}
      <span class="bht-sparkle" style="top: 12px; left: 16px; animation-delay: 0.2s;">✨</span>
      <span class="bht-sparkle" style="top: 24px; right: 28px; animation-delay: 1.1s;">✨</span>
      <span class="bht-sparkle" style="bottom: 24px; left: 20px; animation-delay: 0.7s;">✨</span>
      <span class="bht-sparkle" style="bottom: 30px; right: 22px; animation-delay: 1.6s;">✨</span>
    </div>

    <div class="relative z-10 text-center space-y-3 sm:space-y-4">
      <!-- Header Badge -->
      <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${isOct20 ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30' : 'bg-accent-soft text-accent border border-accent/20'}">
        <span>🎁</span>
        <span>${escapeHTML(headerBadgeText)}</span>
      </div>

      <!-- PHẦN 1 - KHUNG THIỆP CÁ NHÂN HÓA (GREETING CARD) -->
      <div class="p-3 sm:p-4 rounded-2xl ${isOct20 ? 'bg-gradient-to-br from-rose-500/10 via-pink-500/5 to-amber-500/5 border border-rose-300/40 dark:border-rose-500/30 text-rose-700 dark:text-rose-300' : 'bg-surface/90 border border-hairline text-ink'} text-left space-y-2 shadow-xs">
        <p class="text-xs sm:text-sm font-semibold flex flex-wrap items-center gap-1.5 leading-snug">
          <span>${isOct20 ? '🌸' : '🎓'}</span>
          <span>${greetingRecipient}</span>
        </p>

        <!-- Dòng gõ chữ phong cách terminal hiện đại -->
        <div class="text-[10px] sm:text-[11px] font-mono ${isOct20 ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10' : 'text-accent bg-accent-soft'} px-2.5 py-1 rounded-md flex items-center gap-1.5 overflow-hidden">
          <span class="font-bold shrink-0">&gt;</span>
          <span class="truncate">${terminalMsg}</span>
          <span class="bht-typewriter-cursor shrink-0">_</span>
        </div>

        <!-- Greeting Box -->
        <div class="p-2.5 sm:p-3 rounded-xl bg-surface/85 dark:bg-surface/60 border border-hairline space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold ${isOct20 ? 'text-rose-600 dark:text-rose-300' : 'text-accent'} tracking-wide uppercase font-mono">
              <i class="fa-solid fa-star text-[10px] text-amber-500"></i> ${wishTitle}
            </span>
            ${isOct20 ? `
              <button 
                type="button" 
                data-action="shuffle-2010-wish" 
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-semibold bg-surface hover:bg-subtle border border-rose-400/30 text-rose-600 dark:text-rose-300 shadow-xs transition-colors cursor-pointer active:scale-95"
                title="Đổi lời chúc ngẫu nhiên khác"
              >
                <span>🎲 Đổi lời chúc</span>
              </button>
            ` : ''}
          </div>
          <p id="gift-2010-wish-text" class="text-xs sm:text-sm text-ink font-medium leading-relaxed italic transition-opacity duration-200">
            "${initialWish}"
          </p>
        </div>
      </div>

      <!-- PHẦN 2 - THẺ VOUCHER RĂNG CƯA / BẤM LỖ (COUPON TICKET UI) & ÁNH KIM 3D -->
      <div class="bht-ticket-container bht-voucher-holo relative border border-rose-400/30 bg-surface text-left shadow-sm">
        <!-- Nửa trên của vé -->
        <div class="p-3.5 sm:p-4 space-y-2.5">
          <div class="flex flex-col xs:flex-row xs:items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center text-base sm:text-lg shrink-0 border border-rose-500/20">
                <i class="${matched.icon}"></i>
              </div>
              <div class="min-w-0">
                <h4 class="font-bold text-xs sm:text-sm md:text-base text-ink leading-snug">
                  ${escapeHTML(giftData.gift_name || matched.title)}
                </h4>
                <p class="text-[10px] sm:text-[11px] text-ink-muted">Đặc quyền học thuật Ban Học Thuật</p>
              </div>
            </div>

            <!-- Badge trạng thái -->
            <div class="shrink-0 self-start xs:self-auto">
              ${isUsed ? `
                <span class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border border-zinc-500/25">
                  ⚪ ĐÃ SỬ DỤNG
                </span>
              ` : `
                <span class="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                  🟢 SẴN SÀNG SỬ DỤNG
                </span>
              `}
            </div>
          </div>

          <p class="text-xs text-ink-muted leading-relaxed">
            ${escapeHTML(matched.description)}
          </p>
        </div>

        <!-- Ranh giới bấm lỗ vé (Ticket Punch Cutouts) -->
        <div class="relative py-1">
          <div class="bht-ticket-cutout-left"></div>
          <div class="bht-ticket-cutout-right"></div>
          <div class="border-t-2 border-dashed border-rose-300/60 dark:border-rose-500/30 mx-4"></div>
        </div>

        <!-- Nửa dưới của vé -->
        <div class="p-3.5 sm:p-4 bg-rose-500/[0.03] dark:bg-rose-500/[0.06] space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <span class="text-[9.5px] sm:text-[10px] font-mono text-ink-muted uppercase tracking-wider block">Mã xác thực độc quyền</span>
              <span id="gift-2010-code-text" class="font-mono text-base xs:text-lg sm:text-xl md:text-2xl font-black text-rose-600 dark:text-rose-400 tracking-wider sm:tracking-widest select-all block mt-0.5 break-all sm:break-normal">
                ${claimCode}
              </span>
            </div>

            <!-- Dấu mộc nhỏ ở góc vé -->
            <div class="shrink-0 flex items-center self-start sm:self-auto">
              <div class="bht-ticket-stamp text-rose-600/80 dark:text-rose-400/80 border-rose-500/40 bg-rose-500/5 text-[8.5px] sm:text-[9.5px]">
                <i class="fa-solid fa-stamp text-[9px]"></i>
                <span>VERIFIED • BAN HỌC THUẬT ITC</span>
              </div>
            </div>
          </div>

          <div class="flex flex-col xs:flex-row xs:items-center justify-between text-[10px] sm:text-[11px] text-ink-muted pt-1 border-t border-hairline gap-1">
            <span>Thời gian nhận: <strong class="font-mono text-ink">${formattedClaimDate}</strong></span>
            <span class="font-mono text-[9.5px] sm:text-[10px] text-ink-faint">VNUF2-ITC-SECURE</span>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1 w-full">
        <button 
          type="button" 
          data-action="copy-gift-code" 
          data-code="${claimCode}" 
          data-full-share="${escapeHTML(fullShareText)}"
          class="bht-btn bht-btn-primary bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border-0 w-full sm:w-auto justify-center font-semibold text-xs sm:text-sm py-2.5 px-4 shadow-sm active:scale-95 transition-transform"
        >
          <i class="fa-regular fa-copy mr-1.5"></i>
          <span>Sao chép Mã Nhận Quà</span>
        </button>

        <button 
          type="button" 
          data-action="replay-gift-unboxing" 
          class="bht-btn bht-btn-secondary border-rose-300 dark:border-rose-500/40 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 w-full sm:w-auto justify-center font-semibold text-xs sm:text-sm py-2.5 px-3.5 shadow-xs transition-transform active:scale-95"
          title="Xem lại hoạt cảnh xáo thẻ bốc quà 20/10"
        >
          <i class="fa-solid fa-arrows-rotate mr-1.5 text-rose-500"></i>
          <span>🎲 Xáo thẻ lại</span>
        </button>

        <button 
          type="button" 
          data-action="close-gift-modal" 
          class="bht-btn bht-btn-secondary w-full sm:w-auto justify-center text-xs sm:text-sm py-2.5 px-4"
        >
          <span>Đóng lại</span>
        </button>
      </div>

      <p class="text-[10px] sm:text-[11px] text-ink-faint">
        💡 Bạn có thể gửi mã này vào nhóm CLB hoặc tích chọn đính kèm khi nộp bài tập thực hành.
      </p>

    </div>
  `;
}

/**
 * Reset quà 20/10 của người dùng (phục vụ kiểm thử trải nghiệm lại nút Mở Quà)
 * @param {Object} user Người dùng
 */
export async function resetGiftForUser(user) {
  if (!user) return;
  const mssv = String(user.mssv || user.id || '').trim().toUpperCase();

  // 1. Xóa cache localStorage
  try {
    if (typeof localStorage !== 'undefined' && mssv) {
      localStorage.removeItem(`bht_gift_2010_${mssv}`);
      localStorage.removeItem(`bht_claimed_gift_${mssv}`);
    }
  } catch (e) {}

  // 2. Xóa trong user object & appState
  user.member_gifts = [];
  if (appState.user && String(appState.user.mssv || '').trim().toUpperCase() === mssv) {
    appState.user.member_gifts = [];
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('bht_user', JSON.stringify(appState.user));
      }
    } catch (e) {}
  }
  if (Array.isArray(appState.member_gifts)) {
    appState.member_gifts = appState.member_gifts.filter(g => String(g.mssv || '').trim().toUpperCase() !== mssv);
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      const viewingAs = sessionStorage.getItem('bht_viewing_as_member');
      if (viewingAs && viewingAs !== 'true') {
        const parsed = JSON.parse(viewingAs);
        if (parsed && String(parsed.mssv || '').trim().toUpperCase() === mssv) {
          parsed.member_gifts = [];
          sessionStorage.setItem('bht_viewing_as_member', JSON.stringify(parsed));
        }
      }
    }
  } catch (e) {}

  // 3. Xóa trong mock store nếu có
  try {
    if (typeof localStorage !== 'undefined') {
      const storeStr = localStorage.getItem('bht_mock_store');
      if (storeStr) {
        const parsed = JSON.parse(storeStr);
        let changed = false;
        if (Array.isArray(parsed.members)) {
          const m = parsed.members.find(x => String(x.mssv || '').trim().toUpperCase() === mssv);
          if (m) {
            m.member_gifts = [];
            changed = true;
          }
        }
        if (Array.isArray(parsed.member_gifts)) {
          parsed.member_gifts = parsed.member_gifts.filter(g => String(g.mssv || '').trim().toUpperCase() !== mssv);
          changed = true;
        }
        if (changed) {
          localStorage.setItem('bht_mock_store', JSON.stringify(parsed));
        }
      }
    }
  } catch (e) {}

  // 4. Đồng bộ lên backend
  try {
    await saveMemberGift(mssv, null);
  } catch (e) {}
}

/**
 * Chuyển đổi sang loại quà khác để test cả 3 trường hợp
 * @param {Object} user Người dùng
 * @param {string} targetGiftId DEADLINE_24H | BONUS_10PT | VIP_DEBUG
 */
export async function switchGiftTypeForUser(user, targetGiftId) {
  if (!user || !targetGiftId) return null;
  const mssv = String(user.mssv || user.id || '').trim().toUpperCase();
  const matched = ACADEMIC_GIFTS_2010.find(g => g.gift_id === targetGiftId) || ACADEMIC_GIFTS_2010[0];

  const existing = getClaimedGift(user) || getDeterministicGiftForUser(user);
  const claimCode = existing ? existing.claim_code : `ITC2010-${Math.floor(10000 + Math.random() * 90000)}-${Math.floor(100 + Math.random() * 900)}`;

  const newGiftData = normalizeGiftObject({
    mssv,
    gift_id: matched.gift_id,
    gift_name: matched.title,
    gift_type: matched.gift_id,
    short_title: matched.shortTitle,
    campaign_id: getActiveCampaignId() || 'OCT20',
    claim_code: claimCode,
    status: 'active',
    claimed_at: new Date().toISOString(),
    used_at: null,
    applied_session_id: null
  });

  try {
    if (typeof localStorage !== 'undefined' && mssv) {
      localStorage.setItem(`bht_gift_2010_${mssv}`, JSON.stringify(newGiftData));
    }
  } catch (e) {}

  user.member_gifts = [newGiftData];
  if (appState.user && String(appState.user.mssv || '').trim().toUpperCase() === mssv) {
    appState.user.member_gifts = [newGiftData];
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('bht_user', JSON.stringify(appState.user));
      }
    } catch (e) {}
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      const viewingAs = sessionStorage.getItem('bht_viewing_as_member');
      if (viewingAs && viewingAs !== 'true') {
        const parsed = JSON.parse(viewingAs);
        if (parsed && String(parsed.mssv || '').trim().toUpperCase() === mssv) {
          parsed.member_gifts = [newGiftData];
          sessionStorage.setItem('bht_viewing_as_member', JSON.stringify(parsed));
        }
      }
    }
  } catch (e) {}

  try {
    await saveMemberGift(mssv, newGiftData);
  } catch (e) {}

  return newGiftData;
}

/**
 * Render Bộ Chọn Sự Kiện dành cho Admin (Universal Campaign Selector)
 * @param {string} currentActiveId ID sự kiện đang chọn
 * @returns {string} Chuỗi HTML
 */
export function renderAdminCampaignSelector(currentActiveId) {
  const activeId = currentActiveId || getActiveCampaignId();
  const options = [
    { id: 'OCT20', name: '🌸 20/10 · Phụ Nữ Việt Nam', target: 'Chỉ dành cho Nữ', gifts: 'Thẻ +24h, Voucher +10đ, Debug 1-1' },
    { id: 'TET', name: '🧧 Tết Nguyên Đán · Khai Xuân', target: 'Tất cả thành viên', gifts: 'Lì xì +15đ, Gia hạn +48h, Debug Trưởng Ban' },
    { id: 'MARCH8', name: '🌷 8/3 · Quốc Tế Phụ Nữ', target: 'Chỉ dành cho Nữ', gifts: 'Thẻ +24h, Voucher +10đ, Debug 1-1' },
    { id: 'ANNIVERSARY', name: '🎂 Sinh Nhật CLB VNUF2', target: 'Tất cả thành viên', gifts: 'Voucher +10đ, Gia hạn +24h, Khiên Streak 3D' },
    { id: 'BIRTHDAY_2512', iconHtml: '<i class="fa-solid fa-cake-candles text-amber-600 dark:text-amber-400 mr-1"></i>', name: '25/12 · Sinh Nhật CLB VNUF2', target: 'Tất cả thành viên', gifts: '+250 Xu CLB, Voucher +10đ Quiz, Huy Hiệu 25/12' },
    { id: 'NONE', name: '⏸️ Tắt sự kiện (Chế độ thường)', target: 'Toàn hệ thống', gifts: 'Ẩn banner và tạm dừng quà tặng đặc quyền' }
  ];

  return `
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <label class="bht-label font-bold text-ink flex items-center gap-1.5 mb-0">
          <i class="fa-solid fa-wand-magic-sparkles text-accent"></i>
          <span>Kích hoạt Sự kiện Đặc quyền Học thuật:</span>
        </label>
        <span class="text-[11px] text-ink-muted">Tự động thích ứng giao diện &amp; đặc quyền</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        ${options.map(opt => {
          const isAct = opt.id === activeId;
          return `
            <button 
              type="button" 
              data-action="switch-admin-campaign" 
              data-campaign-id="${opt.id}" 
              class="p-2.5 rounded-xl border text-left transition-all relative cursor-pointer ${isAct ? 'bg-accent/10 border-accent ring-1 ring-accent text-ink shadow-xs' : 'bg-surface hover:bg-subtle/60 border-hairline text-ink-muted'}"
            >
              <div class="flex items-center justify-between gap-1.5">
                <span class="font-bold text-xs text-ink truncate">${opt.iconHtml || ''}${escapeHTML(opt.name)}</span>
                ${isAct ? '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-accent text-white shrink-0">ĐANG CHẠY</span>' : ''}
              </div>
              <div class="text-[10px] text-accent font-semibold mt-1">Đối tượng: ${opt.target}</div>
              <p class="text-[11px] text-ink-muted mt-0.5 leading-snug line-clamp-2">${opt.gifts}</p>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}
