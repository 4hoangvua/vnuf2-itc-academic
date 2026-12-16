// ====================================================================
// MODULE XÁC THỰC & ĐĂNG NHẬP (ZERO-PASSWORD OTP AUTH MODULE)
// ====================================================================

import { callApi, isMockMode, isDevMode, setToken, clearToken, getToken, getSupabaseClient, getSupabaseJwt, getSupabaseRefreshToken, setSupabaseJwt, clearSupabaseJwt, ensureValidSupabaseSession, hydrateAppFromBootstrap, SUPABASE_CONFIG } from '../services/api.js';
import { safeStorage } from '../services/api/apiHelpers.js';
import { ensureViewLoaded } from '../services/viewLoader.js';
import { startRealtimeSync, stopRealtimeSync } from '../services/realtimeSync.js';
import { appState, store, showToast, showView, showGlobalLoading, hideGlobalLoading, setButtonLoading, showFormError, clearFormError, registerViewCleanup, runViewCleanup, animateTabEnter } from './ui.js';

function syncAuthOtpStepper(step = 0) {
  if (typeof document === 'undefined') return;
  const stepper = document.getElementById('auth-otp-stepper');
  const label = document.getElementById('auth-otp-step-label');
  if (stepper) {
    stepper.classList.toggle('hidden', step <= 0);
    stepper.querySelectorAll('[data-auth-step]').forEach(pill => {
      const idx = Number(pill.getAttribute('data-auth-step') || 0);
      pill.classList.toggle('is-active', idx === step);
      pill.classList.toggle('is-done', idx > 0 && idx < step);
    });
  }
  if (label) {
    label.classList.toggle('hidden', step <= 0);
    if (step > 0) label.textContent = `Bước ${step} / 3`;
  }
}

function triggerAuthStepEnter(formEl, direction = 'right', step = 0) {
  syncAuthOtpStepper(step);
  if (formEl && typeof animateTabEnter === 'function') {
    animateTabEnter(formEl, direction);
  }
}

function buildInternalAuthEmail(mssv) {
  return `${String(mssv || '').trim().toLowerCase()}@bht.vnuf2.local`;
}

function getSupabaseRuntimeCredentials() {
  const url = (safeStorage.getItem('bht_supabase_url') || SUPABASE_CONFIG.DEFAULT_URL || '').replace(/\/+$/, '');
  const anonKey = safeStorage.getItem('bht_supabase_anon_key') || SUPABASE_CONFIG.DEFAULT_ANON_KEY || '';
  return { url, anonKey };
}

/**
 * Cập nhật mật khẩu tài khoản Supabase Auth đang đăng nhập
 * @param {string} newPassword
 * @returns {Promise<{success: boolean, message?: string}>}
 */
async function updateSupabasePasswordDirect(newPassword) {
  const ready = await ensureValidSupabaseSession();
  const jwt = getSupabaseJwt();
  if (!ready || !jwt) {
    return { success: false, message: 'Phiên xác thực đã hết hạn, vui lòng xác thực lại OTP!' };
  }
  const { url, anonKey } = getSupabaseRuntimeCredentials();
  if (!url || !anonKey || typeof fetch !== 'function') {
    return { success: false, message: 'Chưa cấu hình kết nối Supabase Auth!' };
  }
  try {
    const resp = await fetch(`${url}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ password: newPassword })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { success: false, message: (data && (data.msg || data.message || data.error_description)) || 'Không thể cập nhật mật khẩu!' };
    }
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message || 'Lỗi kết nối khi đổi mật khẩu!' };
  }
}

let _memberModP = null;
let _adminModP = null;
const loadMemberModule = () => (_memberModP ??= import('./member.js'));
const loadAdminModule = () => (_adminModP ??= import('./admin.js'));

/**
 * Chuẩn hóa bất kỳ đối tượng người dùng nào (GAS / Supabase / Mock) về chuẩn Supabase v2.2 snake_case thuần
 * @param {any} rawUser
 * @returns {import('../types.js').UserSession | null}
 */
export function normalizeUserProfile(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;

  const mssv = String(rawUser.mssv ?? rawUser.MSSV ?? '').trim().toUpperCase();
  const full_name = String(rawUser.full_name ?? rawUser.hoTen ?? rawUser.HoTen ?? '').trim();
  const email = String(rawUser.email ?? rawUser.Email ?? '').trim();
  const class_name = String(rawUser.class_name ?? rawUser.lop ?? rawUser.Lop ?? rawUser['Lớp'] ?? '').trim();
  const department = String(rawUser.department ?? rawUser.ban ?? rawUser.Ban ?? 'Ban Học Thuật').trim();
  const role = String(rawUser.role ?? rawUser.Role ?? 'member').trim().toLowerCase() === 'admin' ? 'admin' : 'member';

  let is_active = true;
  if (typeof rawUser.is_active === 'boolean') {
    is_active = rawUser.is_active;
  } else if (typeof rawUser.trangThai === 'string') {
    is_active = rawUser.trangThai.trim().toLowerCase() !== 'inactive';
  } else if (typeof rawUser.TrangThai === 'string') {
    is_active = rawUser.TrangThai.trim().toLowerCase() !== 'inactive';
  } else if (typeof rawUser.status === 'string') {
    is_active = rawUser.status.trim().toLowerCase() !== 'inactive';
  }

  const rawGender = String(
    rawUser.gender ?? rawUser.Gender ?? rawUser.sex ?? rawUser.Sex ?? rawUser.gioiTinh ?? ''
  ).trim().toLowerCase();
  const gender = (rawGender === 'female' || rawGender === 'nữ' || rawGender === 'nu') ? 'female' : 'male';

  const joined_at = rawUser.joined_at ?? rawUser.ngayThamGia ?? rawUser.NgayThamGia ?? '';

  let member_gifts = [];
  if (Array.isArray(rawUser.member_gifts)) {
    member_gifts = rawUser.member_gifts.map(g => {
      if (!g || typeof g !== 'object') return g;
      const rawStatus = String(g.status || (g.used || g.used_at ? 'used' : 'active')).trim().toLowerCase();
      return {
        id: g.id ?? null,
        mssv: String(g.mssv || mssv).trim().toUpperCase(),
        gift_id: g.gift_id || g.giftId || '',
        gift_name: g.gift_name || g.giftTitle || g.giftName || '',
        gift_type: g.gift_type || g.giftType || '',
        bonus_value: Number(g.bonus_value ?? g.bonusValue ?? 0) || 0,
        campaign_id: g.campaign_id ?? g.campaignId ?? null,
        claim_code: g.claim_code || g.claimCode || '',
        status: ['active', 'used', 'expired', 'revoked'].includes(rawStatus) ? rawStatus : 'active',
        claimed_at: g.claimed_at || g.claimedAt || '',
        used_at: g.used_at || g.usedAt || null,
        applied_session_id: g.applied_session_id ?? g.appliedSessionId ?? null
      };
    });
  } else {
    let rawGift = rawUser.gift2010 ?? rawUser.Gift2010 ?? null;
    if (typeof rawGift === 'string') {
      try { rawGift = JSON.parse(rawGift); } catch (_) { rawGift = null; }
    }
    if (rawGift && typeof rawGift === 'object') {
      const rawStatus = String(rawGift.status || (rawGift.used || rawGift.used_at ? 'used' : 'active')).trim().toLowerCase();
      member_gifts = [{
        id: rawGift.id ?? null,
        mssv,
        gift_id: rawGift.gift_id || rawGift.giftId || '',
        gift_name: rawGift.gift_name || rawGift.giftTitle || rawGift.giftName || '',
        gift_type: rawGift.gift_type || rawGift.giftType || '',
        bonus_value: Number(rawGift.bonus_value ?? rawGift.bonusValue ?? 0) || 0,
        campaign_id: rawGift.campaign_id ?? rawGift.campaignId ?? null,
        claim_code: rawGift.claim_code || rawGift.claimCode || '',
        status: ['active', 'used', 'expired', 'revoked'].includes(rawStatus) ? rawStatus : 'active',
        claimed_at: rawGift.claimed_at || rawGift.claimedAt || '',
        used_at: rawGift.used_at || rawGift.usedAt || null,
        applied_session_id: rawGift.applied_session_id ?? rawGift.appliedSessionId ?? null
      }];
    }
  }

  return {
    mssv,
    full_name,
    email,
    class_name,
    department,
    role,
    is_active,
    gender,
    joined_at,
    member_gifts
  };
}

/**
 * Tải hồ sơ thành viên và quà tặng trực tiếp từ Supabase cho Dev Mode (bỏ qua GAS)
 * @param {string} mssv
 */
async function fetchDevMemberProfile(mssv) {
  const cleanMssv = String(mssv || '').trim().toUpperCase();
  const client = await getSupabaseClient();
  if (!client) {
    return {
      success: false,
      errorCode: 'SUPABASE_CLIENT_UNAVAILABLE',
      message: 'Không thể khởi tạo kết nối tới Supabase. Vui lòng kiểm tra kết nối mạng!'
    };
  }

  const { data: freshMem, error: memErr } = await client
    .from('members')
    .select('mssv, full_name, email, class_name, department, role, is_active, gender, joined_at')
    .eq('mssv', cleanMssv)
    .maybeSingle();

  let memberData = (!memErr && freshMem) ? freshMem : null;
  let usedRlsFallback = false;

  if (!memberData) {
    const lookupRes = await callApi('lookupLoginMember', { mssv: cleanMssv }, { skipCache: true });
    const info = lookupRes && lookupRes.success ? lookupRes.data : null;
    if (info && info.found) {
      usedRlsFallback = true;
      memberData = {
        mssv: info.mssv || cleanMssv,
        full_name: info.full_name || '',
        email: '',
        class_name: '',
        department: 'Ban Học Thuật',
        role: 'member',
        is_active: info.is_active !== false,
        gender: 'male',
        joined_at: ''
      };
    }
  }

  if (!memberData) {
    const rlsHint = memErr
      ? ' (Lỗi RLS: hãy chạy supabase/rls_dev_permissive.sql để đọc trực tiếp Supabase trong Dev Mode)'
      : '';
    return {
      success: false,
      errorCode: memErr ? (memErr.code || 'SUPABASE_RLS_ERROR') : 'MEMBER_NOT_FOUND',
      message: `Không tìm thấy thành viên "${cleanMssv}" trên Supabase.${rlsHint}`
    };
  }

  let memberGifts = [];
  if (!usedRlsFallback) {
    try {
      const { data: giftsData, error: giftsErr } = await client
        .from('member_gifts')
        .select('*')
        .eq('mssv', cleanMssv);
      if (!giftsErr && Array.isArray(giftsData)) {
        memberGifts = giftsData;
      }
    } catch (_) {}
  }

  return {
    success: true,
    user: normalizeUserProfile({
      ...memberData,
      member_gifts: memberGifts
    }),
    usedRlsFallback
  };
}

/**
 * Khởi tạo kiểm tra phiên đăng nhập hiện tại
 */
export async function checkAuthSession() {
  const cachedMssv = localStorage.getItem('bht_mssv') || '';
  const cachedRole = String(localStorage.getItem('bht_role') || '').trim().toLowerCase();
  const currentToken = getToken();

  // 1. Optimistic Shell: Nạp song song khung giao diện tĩnh với bước xác thực Supabase để phá thác nước (waterfall)
  const shellPromise = (async () => {
    if (cachedRole === 'admin') {
      if (sessionStorage.getItem('bht_viewing_as_member')) {
        await ensureViewLoaded('member');
        const { initMemberView } = await loadMemberModule();
        initMemberView(true, false);
      } else {
        await ensureViewLoaded('admin');
        const { initAdminView } = await loadAdminModule();
        initAdminView(true, false);
      }
    } else if (cachedRole === 'member') {
      await ensureViewLoaded('member');
      const { initMemberView } = await loadMemberModule();
      initMemberView(true, false);
    } else {
      showGlobalLoading('Đang kiểm tra quyền truy cập...');
    }
  })();

  // Ràng buộc mặt nạ chỉ nhập số cho ô MSSV và tự động xác thực khi nhập đủ 6 số OTP
  if (!window._authInputsBound && typeof document !== 'undefined') {
    window._authInputsBound = true;
    document.addEventListener('input', (e) => {
      const target = e && e.target;
      if (!target || !target.id) return;
      if (target.id === 'input-bind-mssv') {
        target.value = String(target.value || '').replace(/[^0-9]/g, '').slice(0, 20);
        clearFormError('form-request-otp');
      } else if (target.id === 'input-login-mssv') {
        target.value = String(target.value || '').replace(/[^0-9]/g, '').slice(0, 20);
        clearFormError('form-password-login');
      } else if (target.id === 'input-otp-code' || target.id === 'input-verify-otp') {
        const cleaned = String(target.value || '').replace(/[^0-9]/g, '').slice(0, 6);
        target.value = cleaned;
        target.classList.toggle('is-complete', cleaned.length === 6);
        clearFormError('form-verify-otp');
        if (cleaned.length === 6 && !target.disabled && !appState._isVerifyingOtp) {
          handleVerifyOtp();
        }
      }
    });
  }

  try {
    // DEV MODE FAST PATH (ZERO GAS EXEC): Truy vấn trực tiếp Supabase nếu có cachedMssv
    if (isDevMode() && !isMockMode()) {
      if (cachedMssv && (currentToken || getSupabaseJwt() || getSupabaseRefreshToken())) {
        const devRes = await fetchDevMemberProfile(cachedMssv);
        hideGlobalLoading();
        if (devRes.success && devRes.user) {
          await shellPromise;
          if (devRes.user.is_active === false) {
            await ensureViewLoaded('auth');
            const descEl = document.getElementById('unauth-desc');
            if (descEl) descEl.textContent = 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm để kích hoạt lại!';
            showView('view-unauthenticated');
            return;
          }
          const devToken = currentToken || `dev-supabase-${devRes.user.mssv}`;
          if (!currentToken) setToken(devToken);
          await handleAuthSuccess(devRes.user, devToken, true, null);
          return;
        }
        if (devRes.message) {
          showToast(devRes.message, 'warning');
        }
      }

      await shellPromise;
      await ensureViewLoaded('auth');
      hideGlobalLoading();
      appState.authMode = 'LOGIN_MSSV';
      const titleEl = document.getElementById('bind-title');
      if (titleEl) titleEl.textContent = 'Cổng Đăng Nhập (Dev Supabase)';
      const descEl = document.getElementById('bind-desc');
      if (descEl) descEl.textContent = '';
      const errAlert = document.getElementById('bind-error-alert');
      if (errAlert) errAlert.classList.add('hidden');
      const mssvInput = document.getElementById('input-bind-mssv');
      if (mssvInput && !mssvInput.value && cachedMssv) {
        mssvInput.value = cachedMssv.replace(/[^0-9]/g, '').slice(0, 20);
      }
      showView('view-bind-account');
      return;
    }

    // FAST PATH (ZERO GAS EXEC): Nếu đã có phiên Supabase Auth (access_token hoặc refresh_token),
    // kiểm tra trực tiếp trên Supabase (~80-120ms) thay vì chờ Google Apps Script (~2s).
    if (!isMockMode() && cachedMssv && (getSupabaseJwt() || getSupabaseRefreshToken())) {
      const supaReady = await ensureValidSupabaseSession();
      if (supaReady) {
        const client = await getSupabaseClient();
        if (client) {
          const cleanMssv = cachedMssv.trim().toUpperCase();
          const { data: freshMem, error: memErr } = await client
            .from('members')
            .select('mssv, full_name, email, class_name, department, role, is_active, gender, joined_at')
            .eq('mssv', cleanMssv)
            .maybeSingle();

          if (!memErr && freshMem) {
            await shellPromise;
            hideGlobalLoading();
            if (freshMem.is_active === false) {
              await ensureViewLoaded('auth');
              const descEl = document.getElementById('unauth-desc');
              if (descEl) descEl.textContent = 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm để kích hoạt lại!';
              showView('view-unauthenticated');
              return;
            }
            await handleAuthSuccess(normalizeUserProfile(freshMem), currentToken, true, null);
            return;
          }
        }
      }
    }

    // 0ms UNAUTHENTICATED FAST PATH: Chưa có phiên/token -> hiển thị ngay màn nhập MSSV, không gọi GAS getAuthStatus
    if (!isMockMode() && !currentToken && !getSupabaseJwt() && !getSupabaseRefreshToken()) {
      await shellPromise;
      await shellPromise;
      await ensureViewLoaded('auth');
      hideGlobalLoading();
      appState.authMode = 'LOGIN_MSSV';
      const titleEl = document.getElementById('bind-title');
      if (titleEl) titleEl.textContent = 'Cổng Đăng Nhập';
      const descEl = document.getElementById('bind-desc');
      if (descEl) descEl.textContent = '';
      const errAlert = document.getElementById('bind-error-alert');
      if (errAlert) errAlert.classList.add('hidden');
      const mssvInput = document.getElementById('input-bind-mssv');
      if (mssvInput && !mssvInput.value && cachedMssv) {
        mssvInput.value = cachedMssv.replace(/[^0-9]/g, '').slice(0, 20);
      }
      showView('view-bind-account');
      return;
    }

    const res = await callApi('getAuthStatus', {
      token: currentToken,
      cachedMssv: cachedMssv,
      includeBootstrap: true
    });
    await shellPromise;
    hideGlobalLoading();

    if (!res) {
      await ensureViewLoaded('auth');
      showToast('Không nhận được phản hồi từ máy chủ!', 'error');
      showView('view-unauthenticated');
      return;
    }

    if (res.status === 'PROMPT_MSSV') {
      await ensureViewLoaded('auth');
      appState.authMode = 'LOGIN_MSSV';
      const titleEl = document.getElementById('bind-title');
      if (titleEl) titleEl.textContent = 'Cổng Đăng Nhập';
      const descEl = document.getElementById('bind-desc');
      if (descEl) descEl.textContent = '';
      const errAlert = document.getElementById('bind-error-alert');
      if (errAlert) errAlert.classList.add('hidden');
      showView('view-bind-account');
      return;
    }

    if (res.status === 'NEED_BINDING') {
      await ensureViewLoaded('auth');
      appState.authMode = 'FIRST_TIME_BIND';
      const titleEl = document.getElementById('bind-title');
      const descEl = document.getElementById('bind-desc');
      if (titleEl) titleEl.textContent = 'Xác Thực Sinh Viên';
      if (descEl) descEl.textContent = res.message || 'Tài khoản chưa được liên kết. Vui lòng nhập MSSV.';
      showView('view-bind-account');
      return;
    }

    if (res.status === 'BLOCKED') {
      await ensureViewLoaded('auth');
      const descEl = document.getElementById('unauth-desc');
      if (descEl) descEl.textContent = res.message || 'Tài khoản của bạn đang bị khóa.';
      showView('view-unauthenticated');
      return;
    }

    if (res.status === 'AUTHENTICATED' && res.user) {
      if (res.supabase_jwt) {
        setSupabaseJwt(res.supabase_jwt, res.supabase_refresh_token, res.supabase_expires_at);
      }
      const normalizedUser = normalizeUserProfile(res.user);
      if (res.bootstrapData) {
        hydrateAppFromBootstrap(res.bootstrapData, normalizedUser.role, normalizedUser.mssv);
      }
      await handleAuthSuccess(normalizedUser, null, true, res.bootstrapData);
      return;
    }

    // Trường hợp lỗi khác
    await ensureViewLoaded('auth');
    const descEl = document.getElementById('unauth-desc');
    if (descEl) descEl.textContent = res.message || 'Không thể xác thực quyền truy cập.';
    showView('view-unauthenticated');

  } catch (err) {
    await shellPromise.catch(() => {});
    hideGlobalLoading();
    console.error('Lỗi khi kiểm tra đăng nhập:', err);
    await ensureViewLoaded('auth');
    showToast('Lỗi kết nối xác thực: ' + (err.message || err.toString()), 'error');
    showView('view-unauthenticated');
  }
}

/**
 * Chuyển tức thì sang giao diện nhập mã OTP 6 số
 * @param {string} mssv
 * @param {string} maskedText
 */
function transitionToVerifyOtpStep(mssv, maskedText) {
  appState.pendingMssv = mssv;
  const reqForm = document.getElementById('form-request-otp');
  const verForm = document.getElementById('form-verify-otp');
  if (reqForm) reqForm.classList.add('hidden');
  if (verForm) {
    verForm.classList.remove('hidden');
    triggerAuthStepEnter(verForm, 'right', 2);
  }

  const maskedEl = document.getElementById('otp-sent-email') || document.getElementById('otp-target-email');
  if (maskedEl) maskedEl.textContent = maskedText || 'Gmail của bạn';

  const otpInput = document.getElementById('input-otp-code') || document.getElementById('input-verify-otp');
  if (otpInput) {
    otpInput.value = '';
    otpInput.disabled = false;
    if (isMockMode() || isDevMode()) {
      otpInput.value = '123456';
    }
    otpInput.classList.toggle('is-complete', otpInput.value.length === 6);
    otpInput.focus();
  }

  if (isMockMode()) {
    showToast('Mã OTP thử nghiệm của bạn là: 123456 (Đã tự động điền)', 'info');
  } else if (isDevMode()) {
    showToast('Chế độ Dev (Supabase): Mã OTP test là 123456 (Đã tự động điền)', 'info');
  }

  startOtpCountdown(300);
}

/**
 * Xử lý Bước 1: Gửi yêu cầu mã OTP (tối ưu ~80ms qua Supabase RPC + gửi mail nền)
 */
export async function handleRequestOtp(e) {
  if (e && e.preventDefault) e.preventDefault();

  const mssvInput = document.getElementById('input-bind-mssv');
  const emailInput = document.getElementById('input-bind-email');
  const btn = document.getElementById('btn-request-otp') || document.getElementById('btn-submit-mssv');
  const boxEmail = document.getElementById('box-input-email');

  const mssv = mssvInput ? mssvInput.value.trim().toUpperCase() : '';
  const email = emailInput ? emailInput.value.trim() : '';

  clearFormError('form-request-otp');

  if (!mssv) {
    showFormError('form-request-otp', 'Vui lòng nhập Mã số sinh viên (MSSV)!', mssvInput);
    return;
  }

  if (!/^\d{8,20}$/.test(mssv)) {
    showFormError('form-request-otp', 'Mã số sinh viên (MSSV) phải gồm từ 8 đến 20 chữ số!', mssvInput);
    return;
  }

  const isEmailBoxVisible = Boolean(boxEmail && !boxEmail.classList.contains('hidden'));
  if (isEmailBoxVisible) {
    if (!email) {
      showFormError('form-request-otp', 'Vui lòng nhập địa chỉ Gmail cá nhân!', emailInput);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormError('form-request-otp', 'Địa chỉ Gmail không đúng định dạng (VD: sinhvien@gmail.com)!', emailInput);
      return;
    }
  }

  if (btn) setButtonLoading(btn, true);
  if (mssvInput) mssvInput.disabled = true;
  if (emailInput) emailInput.disabled = true;

  try {
    // DEV MODE (DIRECT SUPABASE - SKIP GAS OTP)
    if (isDevMode() && !isMockMode()) {
      const lookupRes = await callApi('lookupLoginMember', { mssv }, { skipCache: true });
      let info = lookupRes && lookupRes.success ? lookupRes.data : null;

      if (!info) {
        const client = await getSupabaseClient();
        if (client) {
          const { data: memRow, error: memErr } = await client
            .from('members')
            .select('mssv, full_name, email, is_active')
            .eq('mssv', mssv)
            .maybeSingle();
          if (!memErr && memRow) {
            info = {
              found: true,
              mssv: memRow.mssv,
              full_name: memRow.full_name,
              is_active: memRow.is_active !== false,
              email_masked: memRow.email || 'Dev Mode (Supabase)'
            };
          }
        }
      }

      if (!info || info.found === false) {
        showFormError('form-request-otp', `Thông tin "${mssv}" không nằm trong danh sách thành viên Ban Học Thuật!`, mssvInput);
        return;
      }
      if (info.is_active === false) {
        showFormError('form-request-otp', 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm!', mssvInput);
        return;
      }

      const targetMssv = info.mssv || mssv;
      const maskedHint = info.email_masked || 'Dev Mode (Supabase)';
      transitionToVerifyOtpStep(targetMssv, maskedHint);
      return;
    }

    // FAST LOOKUP (~80ms): Kiểm tra MSSV & email đã che trên Supabase trước khi gọi GAS gửi mail
    if (!isMockMode() && (!isEmailBoxVisible || !email)) {
      const lookupRes = await callApi('lookupLoginMember', { mssv }, { skipCache: true });
      const info = lookupRes && lookupRes.success ? lookupRes.data : null;

      if (info) {
        if (info.found === false) {
          showFormError('form-request-otp', `Thông tin "${mssv}" không nằm trong danh sách thành viên Ban Học Thuật!`, mssvInput);
          return;
        }
        if (info.is_active === false) {
          showFormError('form-request-otp', 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm!', mssvInput);
          return;
        }
        if (info.has_email === false) {
          if (boxEmail) boxEmail.classList.remove('hidden');
          if (emailInput) emailInput.required = true;
          showFormError('form-request-otp', 'Chào mừng bạn! Đây là lần đầu đăng nhập, vui lòng nhập địa chỉ Gmail để nhận mã OTP.', emailInput);
          return;
        }
        if (info.has_email === true) {
          const targetMssv = info.mssv || mssv;
          const maskedHint = info.email_masked || 'Gmail của bạn';
          transitionToVerifyOtpStep(targetMssv, `${maskedHint} (đang gửi...)`);

          // Gửi Gmail OTP & pre-warm phiên chạy nền (không chặn chuyển màn)
          callApi('requestLoginOtp', { mssv: targetMssv, email: '' }, { skipDedupe: true })
            .then((res) => {
              if (appState.pendingMssv !== targetMssv) return;
              if (res && res.success) {
                const maskedEl = document.getElementById('otp-sent-email') || document.getElementById('otp-target-email');
                if (maskedEl) maskedEl.textContent = res.emailMasked || maskedHint;
                showToast(res.message, 'success');
              } else if (res && res.needEmailInput) {
                backToMssvStep();
                if (boxEmail) boxEmail.classList.remove('hidden');
                if (emailInput) emailInput.required = true;
                showFormError('form-request-otp', res.message || 'Vui lòng nhập Gmail cá nhân của bạn!', emailInput);
              } else {
                backToMssvStep();
                showFormError('form-request-otp', (res && res.message) || 'Không thể gửi mã xác thực, vui lòng thử lại!', mssvInput);
              }
            })
            .catch((bgErr) => {
              if (appState.pendingMssv !== targetMssv) return;
              backToMssvStep();
              showFormError('form-request-otp', 'Lỗi gửi OTP: ' + (bgErr.message || bgErr.toString()), mssvInput);
            });
          return;
        }
      }
    }

    // Fallback (Mock Mode, lần đầu nhập Gmail, hoặc khi chưa deploy RPC lookup_login_member)
    const res = await callApi('requestLoginOtp', { mssv: mssv, email: email });

    if (!res) {
      showFormError('form-request-otp', 'Không nhận được phản hồi từ máy chủ!');
      return;
    }

    if (res.needEmailInput) {
      if (boxEmail) boxEmail.classList.remove('hidden');
      if (emailInput) {
        emailInput.required = true;
      }
      showFormError('form-request-otp', res.message || 'Vui lòng nhập Gmail cá nhân của bạn!', emailInput);
      return;
    }

    if (res.success) {
      showToast(res.message, 'success');
      transitionToVerifyOtpStep(res.mssv || mssv, res.emailMasked || 'Gmail của bạn');
    } else {
      showFormError('form-request-otp', res.message || 'Không thể gửi mã xác thực!', mssvInput);
    }

  } catch (err) {
    showFormError('form-request-otp', 'Lỗi hệ thống: ' + (err.message || err.toString()));
  } finally {
    if (btn) setButtonLoading(btn, false);
    if (mssvInput) mssvInput.disabled = false;
    if (emailInput) emailInput.disabled = false;
  }
}

/**
 * Xử lý Bước 2: Xác thực mã OTP 6 số
 */
export async function handleVerifyOtp(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (appState._isVerifyingOtp) return;

  const otpInput = document.getElementById('input-otp-code') || document.getElementById('input-verify-otp');
  const btn = document.getElementById('btn-verify-otp') || document.getElementById('btn-submit-otp');

  clearFormError('form-verify-otp');

  const otp = otpInput ? otpInput.value.trim() : '';
  if (!/^\d{6}$/.test(otp)) {
    showFormError('form-verify-otp', 'Mã OTP phải gồm đúng 6 chữ số!', otpInput);
    return;
  }

  appState._isVerifyingOtp = true;
  if (btn) setButtonLoading(btn, true);
  if (otpInput) otpInput.disabled = true;

  try {
    // DEV MODE (DIRECT SUPABASE - SKIP GAS VERIFY OTP)
    if (isDevMode() && !isMockMode()) {
      const devRes = await fetchDevMemberProfile(appState.pendingMssv);
      if (!devRes.success || !devRes.user) {
        showFormError('form-verify-otp', (devRes && devRes.message) || 'Không thể tải thông tin thành viên từ Supabase!', otpInput);
        return;
      }
      if (devRes.user.is_active === false) {
        showFormError('form-verify-otp', 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm!', otpInput);
        return;
      }

      if (appState.otpTimer) clearInterval(appState.otpTimer);
      const devToken = `dev-supabase-${devRes.user.mssv}`;
      setToken(devToken);
      showToast('Xác thực OTP thành công (Dev Mode - Supabase)!', 'success');
      await handleAuthSuccess(devRes.user, devToken);
      return;
    }

    const res = await callApi('verifyLoginOtp', {
      mssv: appState.pendingMssv,
      otp: otp
    });

    if (res && res.success && res.user) {
      if (appState.otpTimer) clearInterval(appState.otpTimer);
      if (res.token) {
        setToken(res.token);
      }
      if (res.supabase_jwt) {
        setSupabaseJwt(res.supabase_jwt, res.supabase_refresh_token, res.supabase_expires_at);
      }

      const setPassForm = document.getElementById('form-set-password');
      const verifyForm = document.getElementById('form-verify-otp');
      if (appState.authFlowMode === 'reset' && setPassForm) {
        appState.pendingAuthResult = { user: res.user, token: res.token };
        if (verifyForm) verifyForm.classList.add('hidden');
        setPassForm.classList.remove('hidden');
        triggerAuthStepEnter(setPassForm, 'right', 3);
        clearFormError('form-set-password');
        const newPassEl = document.getElementById('input-new-password');
        if (newPassEl) newPassEl.focus();
        showToast('Xác thực OTP thành công! Hãy đặt mật khẩu mới.', 'success');
        return;
      }

      showToast('Xác thực OTP thành công!', 'success');
      handleAuthSuccess(res.user, res.token);
    } else {
      showFormError('form-verify-otp', (res && res.message) ? res.message : 'Mã xác thực không chính xác hoặc đã hết hạn!', otpInput);
    }

  } catch (err) {
    showFormError('form-verify-otp', 'Lỗi xác thực: ' + (err.message || err.toString()), otpInput);
  } finally {
    appState._isVerifyingOtp = false;
    if (btn) setButtonLoading(btn, false);
    if (otpInput) otpInput.disabled = false;
  }
}

/**
 * Chuyển sang luồng Quên / Tạo mật khẩu lần đầu bằng OTP Gmail
 */
export function showResetPasswordFlow() {
  appState.authFlowMode = 'reset';
  const passForm = document.getElementById('form-password-login');
  const reqForm = document.getElementById('form-request-otp');
  const verForm = document.getElementById('form-verify-otp');
  const setPassForm = document.getElementById('form-set-password');
  if (passForm) passForm.classList.add('hidden');
  if (verForm) verForm.classList.add('hidden');
  if (setPassForm) setPassForm.classList.add('hidden');
  if (reqForm) {
    reqForm.classList.remove('hidden');
    triggerAuthStepEnter(reqForm, 'right', 1);
  }

  const loginMssv = document.getElementById('input-login-mssv');
  const bindMssv = document.getElementById('input-bind-mssv');
  if (bindMssv) {
    if (loginMssv && loginMssv.value.trim() && !bindMssv.value.trim()) {
      bindMssv.value = loginMssv.value.trim();
    }
    bindMssv.disabled = false;
    bindMssv.focus();
  }
  clearFormError('form-request-otp');
}

/**
 * Quay lại form đăng nhập bằng MSSV + Mật khẩu
 */
export function backToPasswordLogin() {
  if (appState.otpTimer) {
    clearInterval(appState.otpTimer);
    appState.otpTimer = null;
  }
  appState.authFlowMode = 'password';
  appState.pendingAuthResult = null;
  const passForm = document.getElementById('form-password-login');
  const reqForm = document.getElementById('form-request-otp');
  const verForm = document.getElementById('form-verify-otp');
  const setPassForm = document.getElementById('form-set-password');
  if (reqForm) reqForm.classList.add('hidden');
  if (verForm) verForm.classList.add('hidden');
  if (setPassForm) setPassForm.classList.add('hidden');
  if (passForm) {
    passForm.classList.remove('hidden');
    triggerAuthStepEnter(passForm, 'left', 0);
  }
  clearFormError('form-password-login');
  const loginMssv = document.getElementById('input-login-mssv');
  if (loginMssv) loginMssv.focus();
}

/**
 * Đăng nhập chính bằng MSSV + Mật khẩu (bắt buộc kiểm tra MSSV tồn tại trong bảng members & is_active)
 */
export async function handlePasswordLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (appState._isPasswordLoggingIn) return;

  const mssvInput = document.getElementById('input-login-mssv');
  const passInput = document.getElementById('input-login-password');
  const btn = document.getElementById('btn-login-password');

  const mssv = mssvInput ? mssvInput.value.trim().toUpperCase() : '';
  const password = passInput ? passInput.value : '';

  clearFormError('form-password-login');

  if (!mssv) {
    showFormError('form-password-login', 'Vui lòng nhập Mã số sinh viên (MSSV)!', mssvInput);
    return;
  }
  if (!/^\d{8,20}$/.test(mssv)) {
    showFormError('form-password-login', 'Mã số sinh viên (MSSV) phải gồm từ 8 đến 20 chữ số!', mssvInput);
    return;
  }
  if (!password || password.length < 6) {
    showFormError('form-password-login', 'Mật khẩu phải có ít nhất 6 ký tự!', passInput);
    return;
  }

  appState._isPasswordLoggingIn = true;
  if (btn) setButtonLoading(btn, true);
  if (mssvInput) mssvInput.disabled = true;
  if (passInput) passInput.disabled = true;

  try {
    if (isDevMode() && !isMockMode()) {
      const devRes = await fetchDevMemberProfile(mssv);
      if (!devRes.success || !devRes.user) {
        showFormError('form-password-login', (devRes && devRes.message) || `Thông tin "${mssv}" không nằm trong danh sách thành viên Ban Học Thuật!`, mssvInput);
        return;
      }
      if (devRes.user.is_active === false) {
        showFormError('form-password-login', 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm!', mssvInput);
        return;
      }
      const devToken = `dev-supabase-${devRes.user.mssv}`;
      setToken(devToken);
      showToast('Đăng nhập thành công (Dev Mode - Supabase)!', 'success');
      await handleAuthSuccess(devRes.user, devToken);
      return;
    }

    if (isMockMode()) {
      const mockRes = await callApi('verifyLoginOtp', { mssv, otp: '123456' });
      if (mockRes && mockRes.success && mockRes.user) {
        if (mockRes.token) setToken(mockRes.token);
        showToast('Đăng nhập thành công (Mock Mode)!', 'success');
        await handleAuthSuccess(mockRes.user, mockRes.token);
      } else {
        showFormError('form-password-login', (mockRes && mockRes.message) || `Không tìm thấy MSSV "${mssv}"!`, mssvInput);
      }
      return;
    }

    // 1. Kiểm tra bắt buộc MSSV có trong bảng members & is_active = true
    const lookupRes = await callApi('lookupLoginMember', { mssv }, { skipCache: true });
    const info = lookupRes && lookupRes.success ? lookupRes.data : null;
    if (!info || info.found === false) {
      showFormError('form-password-login', `Thông tin "${mssv}" không nằm trong danh sách thành viên Ban Học Thuật!`, mssvInput);
      return;
    }
    if (info.is_active === false) {
      showFormError('form-password-login', 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm!', mssvInput);
      return;
    }

    const targetMssv = info.mssv || mssv;
    const { url, anonKey } = getSupabaseRuntimeCredentials();
    if (!url || !anonKey) {
      showFormError('form-password-login', 'Chưa cấu hình kết nối Supabase Auth!', mssvInput);
      return;
    }

    // 2. Đăng nhập trực tiếp Supabase Auth với <mssv>@bht.vnuf2.local + password
    const resp = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'apikey': anonKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        email: buildInternalAuthEmail(targetMssv),
        password
      })
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data || !data.access_token) {
      showFormError(
        'form-password-login',
        'Sai mật khẩu hoặc tài khoản chưa đặt mật khẩu. Nếu bạn đăng nhập lần đầu, hãy bấm «Quên / Tạo mật khẩu?»!',
        passInput
      );
      return;
    }

    const expAt = data.expires_at || (Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600));
    setSupabaseJwt(data.access_token, data.refresh_token || '', expAt);
    try { localStorage.setItem('bht_mssv', targetMssv); } catch (_) {}

    const client = await getSupabaseClient();
    let userProfile = null;
    if (client) {
      const { data: freshMem, error: memErr } = await client
        .from('members')
        .select('mssv, full_name, email, class_name, department, role, is_active, gender, joined_at')
        .eq('mssv', targetMssv)
        .maybeSingle();
      if (!memErr && freshMem) {
        if (freshMem.is_active === false) {
          clearSupabaseJwt();
          showFormError('form-password-login', 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive). Vui lòng liên hệ Ban Chủ Nhiệm!', mssvInput);
          return;
        }
        userProfile = freshMem;
      }
    }

    if (!userProfile) {
      userProfile = {
        mssv: targetMssv,
        full_name: info.full_name || targetMssv,
        role: info.role || 'member',
        is_active: true
      };
    }

    showToast('Đăng nhập thành công!', 'success');
    await handleAuthSuccess(userProfile, data.access_token);
  } catch (err) {
    showFormError('form-password-login', 'Lỗi đăng nhập: ' + (err.message || err.toString()), passInput);
  } finally {
    appState._isPasswordLoggingIn = false;
    if (btn) setButtonLoading(btn, false);
    if (mssvInput) mssvInput.disabled = false;
    if (passInput) passInput.disabled = false;
  }
}

/**
 * Đặt mật khẩu mới sau khi xác thực OTP thành công (Quên / Tạo mật khẩu lần đầu)
 */
export async function handleSetNewPassword(e) {
  if (e && e.preventDefault) e.preventDefault();
  const passEl = document.getElementById('input-new-password');
  const confirmEl = document.getElementById('input-confirm-password');
  const btn = document.getElementById('btn-set-password');

  const newPass = passEl ? passEl.value : '';
  const confirmPass = confirmEl ? confirmEl.value : '';

  clearFormError('form-set-password');

  if (!newPass || newPass.length < 6) {
    showFormError('form-set-password', 'Mật khẩu mới phải có ít nhất 6 ký tự!', passEl);
    return;
  }
  if (newPass !== confirmPass) {
    showFormError('form-set-password', 'Mật khẩu xác nhận không khớp!', confirmEl);
    return;
  }

  if (btn) setButtonLoading(btn, true);
  try {
    const res = await updateSupabasePasswordDirect(newPass);
    if (!res.success) {
      showFormError('form-set-password', res.message || 'Không thể lưu mật khẩu mới!', passEl);
      return;
    }

    showToast('Đã lưu mật khẩu mới! Từ lần sau bạn có thể đăng nhập bằng MSSV + Mật khẩu.', 'success');
    const pending = appState.pendingAuthResult;
    appState.pendingAuthResult = null;
    appState.authFlowMode = 'password';
    if (pending && pending.user) {
      await handleAuthSuccess(pending.user, pending.token);
    } else {
      backToPasswordLogin();
    }
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

/**
 * Bỏ qua đặt mật khẩu sau OTP và vào thẳng hệ thống
 */
export async function handleSkipSetPassword() {
  const pending = appState.pendingAuthResult;
  appState.pendingAuthResult = null;
  appState.authFlowMode = 'password';
  if (pending && pending.user) {
    await handleAuthSuccess(pending.user, pending.token);
  } else {
    backToPasswordLogin();
  }
}

/**
 * Bật/tắt hiển thị mật khẩu cho ô input
 */
export function togglePasswordVisibility(btnEl) {
  if (!btnEl) return;
  const targetId = btnEl.getAttribute('data-target');
  const input = targetId ? document.getElementById(targetId) : null;
  if (!input) return;
  const isHidden = input.type === 'password';
  input.type = isHidden ? 'text' : 'password';
  const icon = btnEl.querySelector('i');
  if (icon) {
    icon.className = isHidden ? 'fa-regular fa-eye-slash text-sm' : 'fa-regular fa-eye text-sm';
  }
}

export function openChangePasswordModal() {
  const modal = document.getElementById('modal-change-password');
  if (!modal) return;
  clearFormError('form-change-password');
  const p1 = document.getElementById('input-change-new-password');
  const p2 = document.getElementById('input-change-confirm-password');
  if (p1) p1.value = '';
  if (p2) p2.value = '';
  modal.classList.remove('hidden');
  if (p1) p1.focus();
}

export function closeChangePasswordModal() {
  const modal = document.getElementById('modal-change-password');
  if (modal) modal.classList.add('hidden');
}

export async function handleChangePassword(e) {
  if (e && e.preventDefault) e.preventDefault();
  const p1 = document.getElementById('input-change-new-password');
  const p2 = document.getElementById('input-change-confirm-password');
  const btn = document.getElementById('btn-change-password');

  const newPass = p1 ? p1.value : '';
  const confirmPass = p2 ? p2.value : '';

  clearFormError('form-change-password');

  if (!newPass || newPass.length < 6) {
    showFormError('form-change-password', 'Mật khẩu mới phải có ít nhất 6 ký tự!', p1);
    return;
  }
  if (newPass !== confirmPass) {
    showFormError('form-change-password', 'Mật khẩu xác nhận không khớp!', p2);
    return;
  }

  if (btn) setButtonLoading(btn, true);
  try {
    if (isDevMode() || isMockMode()) {
      showToast('Chế độ Dev/Mock không cập nhật mật khẩu thật trên Supabase.', 'info');
      closeChangePasswordModal();
      return;
    }
    const res = await updateSupabasePasswordDirect(newPass);
    if (!res.success) {
      showFormError('form-change-password', res.message || 'Không thể đổi mật khẩu!', p1);
      return;
    }
    showToast('Đổi mật khẩu thành công!', 'success');
    closeChangePasswordModal();
  } finally {
    if (btn) setButtonLoading(btn, false);
  }
}

/**
 * Quay lại bước nhập MSSV từ bước nhập OTP
 */
export function backToMssvStep() {
  if (appState.otpTimer) {
    clearInterval(appState.otpTimer);
    appState.otpTimer = null;
  }
  const reqForm = document.getElementById('form-request-otp');
  const verForm = document.getElementById('form-verify-otp');
  if (verForm) verForm.classList.add('hidden');
  if (reqForm) {
    reqForm.classList.remove('hidden');
    triggerAuthStepEnter(reqForm, 'left', 1);
  }

  const mssvInput = document.getElementById('input-bind-mssv');
  if (mssvInput) {
    mssvInput.disabled = false;
    mssvInput.focus();
  }
}

/**
 * Đếm ngược thời gian hết hạn mã OTP
 */
export function startOtpCountdown(seconds = 300) {
  if (appState.otpTimer) {
    clearInterval(appState.otpTimer);
    appState.otpTimer = null;
  }

  let remaining = seconds;
  const timerEl = document.getElementById('otp-countdown') || document.getElementById('otp-timer');
  const resendBtn = document.getElementById('btn-resend-otp');

  if (resendBtn) {
    resendBtn.classList.add('opacity-50', 'pointer-events-none');
    resendBtn.disabled = true;
  }

  const updateDisplay = () => {
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    if (timerEl) {
      timerEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
  };

  updateDisplay();

  appState.otpTimer = setInterval(() => {
    remaining--;
    if (remaining <= 0) {
      if (appState.otpTimer) {
        clearInterval(appState.otpTimer);
        appState.otpTimer = null;
      }
      if (timerEl) timerEl.textContent = '00:00';
      if (resendBtn) {
        resendBtn.classList.remove('opacity-50', 'pointer-events-none');
        resendBtn.disabled = false;
      }
      showToast('Mã OTP đã hết hiệu lực, bạn có thể bấm gửi lại mã mới!', 'warning');
    } else {
      updateDisplay();
    }
  }, 1000);

  // Đăng ký dọn dẹp timer vào View Lifecycle để tránh memory leak khi đổi view hoặc đăng xuất
  registerViewCleanup(() => {
    if (appState.otpTimer) {
      clearInterval(appState.otpTimer);
      appState.otpTimer = null;
    }
  });
}

/**
 * Gửi lại mã OTP
 */
export async function handleResendOtp() {
  const emailInput = document.getElementById('input-bind-email');
  const email = emailInput ? emailInput.value.trim() : '';
  const resendBtn = document.getElementById('btn-resend-otp');

  if (resendBtn) {
    resendBtn.classList.add('opacity-50', 'pointer-events-none');
    resendBtn.textContent = 'Đang gửi...';
  }

  showToast('Đang gửi lại mã OTP...', 'info');

  try {
    if (isDevMode() && !isMockMode()) {
      if (resendBtn) resendBtn.textContent = 'Gửi lại mã OTP';
      const otpInput = document.getElementById('input-otp-code') || document.getElementById('input-verify-otp');
      if (otpInput) {
        otpInput.value = '123456';
        otpInput.classList.toggle('is-complete', true);
      }
      startOtpCountdown(300);
      showToast('Chế độ Dev (Supabase): Mã OTP test là 123456', 'info');
      return;
    }

    const res = await callApi('requestLoginOtp', {
      mssv: appState.pendingMssv,
      email: email
    });

    if (resendBtn) resendBtn.textContent = 'Gửi lại mã OTP';

    if (res && res.success) {
      startOtpCountdown(300);
      showToast(res.message, 'success');
      if (isMockMode()) {
        showToast('Mã OTP mới: 123456', 'info');
      }
    } else {
      if (resendBtn) resendBtn.classList.remove('opacity-50', 'pointer-events-none');
      showToast((res && res.message) ? res.message : 'Không thể gửi lại mã OTP!', 'error');
    }
  } catch (err) {
    if (resendBtn) {
      resendBtn.classList.remove('opacity-50', 'pointer-events-none');
      resendBtn.textContent = 'Gửi lại mã OTP';
    }
    showToast('Lỗi: ' + (err.message || err.toString()), 'error');
  }
}

/**
 * Đăng xuất khỏi hệ thống
 */
export async function handleLogout() {
  if (confirm('Bạn có chắc chắn muốn đăng xuất khỏi tài khoản này?')) {
    // Kích hoạt dọn dẹp toàn bộ timers, subscriptions và Realtime channel trước khi thoát
    runViewCleanup();
    await stopRealtimeSync();

    if (!isDevMode()) {
      try {
        await callApi('logoutUser', {});
      } catch (e) {
        console.warn('Lỗi gọi API logout:', e);
      }
    }
    clearToken();
    clearSupabaseJwt();
    localStorage.removeItem('bht_mssv');
    localStorage.removeItem('bht_role');
    localStorage.removeItem('bht_hoten');
    localStorage.removeItem('bht_gender');
    localStorage.removeItem('bht_sex');
    const keepDevMode = isDevMode() && sessionStorage.getItem('bht_dev_mode') === 'true';
    sessionStorage.clear();
    if (keepDevMode) {
      sessionStorage.setItem('bht_dev_mode', 'true');
    }
    store.reset();
    
    // Xóa sạch toàn bộ cache dữ liệu để người dùng tiếp theo nhận dữ liệu mới 100%
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('bht_cache_')) keys.push(k);
      }
      keys.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    location.reload();
  }
}

/**
 * Cập nhật tên hiển thị người dùng tức thì lên toàn bộ các phần tử giao diện
 * @param {import('../types.js').UserSession} user
 */
export function updateUserHeaderDisplay(user) {
  if (!user) return;
  const validName = String(user.full_name || '').trim();
  const validMssv = String(user.mssv || '').trim();
  const validEmail = String(user.email || '').trim();

  // 1. Cập nhật Admin Header
  const adminNameEl = document.getElementById('admin-display-name');
  const adminEmailEl = document.getElementById('admin-display-email');
  if (adminNameEl && validName) adminNameEl.textContent = validName;
  if (adminEmailEl && (validEmail || validMssv)) adminEmailEl.textContent = validEmail || validMssv;

  // 2. Cập nhật Member Header & Greeting
  const memNameEl = document.getElementById('member-display-name');
  const memMssvEl = document.getElementById('member-display-mssv');
  const welcomeEl = document.getElementById('member-welcome-name');
  const welcomeMssvEl = document.getElementById('member-welcome-mssv');

  if (memNameEl && validName) memNameEl.textContent = validName;
  if (memMssvEl && validMssv) memMssvEl.textContent = validMssv;

  if (welcomeEl && validName) {
    const hour = new Date().getHours();
    const timeGreeting = hour < 12 ? 'Chào buổi sáng' : (hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối');
    welcomeEl.textContent = `${validName} (${timeGreeting})`;
  }
  if (welcomeMssvEl && validMssv) welcomeMssvEl.textContent = validMssv;

  // 3. Cập nhật Banner Xem trước Admin (nếu có)
  const bannerTitle = document.getElementById('admin-preview-banner-title');
  const viewingAs = sessionStorage.getItem('bht_viewing_as_member');
  if (bannerTitle && viewingAs && viewingAs !== 'true' && validName) {
    bannerTitle.textContent = `Xem trước: Sinh viên ${validName} (${validMssv})`;
  }
}

/**
 * Xử lý sau khi người dùng đăng nhập thành công
 */
async function handleAuthSuccess(rawUser, token, isSessionVerification = false, bootstrapData = null) {
  const currentToken = token || getToken();
  const user = normalizeUserProfile(rawUser);
  if (!user) return;

  const cachedRole = String(localStorage.getItem('bht_role') || '').trim().toLowerCase();

  if (user.full_name) {
    localStorage.setItem('bht_hoten', user.full_name);
  }
  localStorage.setItem('bht_gender', user.gender);

  store.setState({ user: user, token: currentToken });
  localStorage.setItem('bht_mssv', user.mssv);
  localStorage.setItem('bht_role', user.role);
  sessionStorage.setItem('bht_user', JSON.stringify(user));

  // Nếu là phiên xác thực tự động khi mở trang và role không đổi, không nạp lại view lần 2 (tránh duplicate 5-11 request)
  const isAlreadyRendered = isSessionVerification && (cachedRole === user.role);
  const isAdmin = user.role === 'admin';

  if (!isAlreadyRendered) {
    if (isAdmin) {
      if (sessionStorage.getItem('bht_viewing_as_member')) {
        await ensureViewLoaded('member');
        const { initMemberView } = await loadMemberModule();
        initMemberView(true, true);
      } else {
        await ensureViewLoaded('admin');
        const { initAdminView } = await loadAdminModule();
        initAdminView(true, true);
      }
    } else {
      await ensureViewLoaded('member');
      const { initMemberView } = await loadMemberModule();
      initMemberView(true, true);
    }
  } else {
    // Nếu khung tĩnh đã được dựng trước (Optimistic Shell), kích hoạt nạp dữ liệu vào view
    // (Lúc này cache đã được hydrate 0ms từ bootstrapData nên loadMemberData / loadAdminData không gọi mạng)
    if (isAdmin) {
      if (sessionStorage.getItem('bht_viewing_as_member')) {
        await ensureViewLoaded('member');
        const { loadMemberData } = await loadMemberModule();
        loadMemberData(true, false);
      } else {
        await ensureViewLoaded('admin');
        const { loadAdminData } = await loadAdminModule();
        loadAdminData(true, false);
      }
    } else {
      await ensureViewLoaded('member');
      const { loadMemberData } = await loadMemberModule();
      loadMemberData(true, false);
    }
  }

  // Luôn cập nhật tên hiển thị lên toàn bộ các vị trí trên giao diện
  updateUserHeaderDisplay(user);

  // Cập nhật lại thanh Dev Helper hiển thị đúng nút chuyển vai trò
  if (window.renderDevHelperBanner) {
    window.renderDevHelperBanner();
  }

  // Kích hoạt kênh đồng bộ Realtime Supabase (attendance_sessions, quizzes, tasks) + visibilitychange
  startRealtimeSync();
}
