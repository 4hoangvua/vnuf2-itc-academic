// ====================================================================
// NHÓM 4: THÀNH VIÊN (MEMBERS), GAMIFICATION, QUÀ TẶNG & CHIẾN DỊCH
// Ban Học Thuật - CLB Tin Học VNUF2
// Canonical Supabase PostgreSQL v2.2 (100% snake_case)
// ====================================================================

import {
  safePostgresId,
  getMemberCoins,
  normalizeDateTimeToVN,
  normalizeSupabaseResponse,
  safeStorage
} from '../apiHelpers.js';
import { normalizeTaskRow, flattenSubmissionRow, normalizeDocRow } from './tasksDocsApi.js';

/**
 * Chuẩn hóa bản ghi member_gifts theo lược đồ Supabase v2.2 (snake_case thuần)
 * @param {any} row
 */
export function normalizeMemberGiftRow(row) {
  if (!row || typeof row !== 'object') return row;
  const cat = Array.isArray(row.gifts_catalog) ? (row.gifts_catalog[0] || {}) : (row.gifts_catalog || {});
  const rawStatus = String(row.status || (row.used_at ? 'used' : 'active')).trim().toLowerCase();
  const status = ['active', 'used', 'expired', 'revoked'].includes(rawStatus) ? rawStatus : 'active';
  return {
    id: row.id ?? null,
    mssv: String(row.mssv || '').trim().toUpperCase(),
    gift_id: cat.gift_id || row.gift_id || '',
    gift_name: cat.gift_name || row.gift_name || '',
    gift_type: cat.gift_type || row.gift_type || '',
    bonus_value: Number(cat.bonus_value ?? row.bonus_value ?? 0) || 0,
    campaign_id: row.campaign_id ?? cat.campaign_id ?? null,
    claim_code: row.claim_code || '',
    status,
    claimed_at: row.claimed_at || '',
    used_at: row.used_at || null,
    applied_session_id: row.applied_session_id ?? null
  };
}

/**
 * Chuẩn hóa bản ghi members theo lược đồ Supabase v2.2 (snake_case thuần)
 * Làm phẳng coins_balance từ member_wallets và member_gifts từ gifts_catalog
 * @param {any} m
 */
export function normalizeMemberRow(m) {
  if (!m || typeof m !== 'object') return m;
  const rawRole = String(m.role || 'member').trim().toLowerCase();
  const role = rawRole === 'admin' ? 'admin' : 'member';
  const gender = String(m.gender || 'male').trim().toLowerCase() === 'female' ? 'female' : 'male';
  const memberGifts = Array.isArray(m.member_gifts)
    ? m.member_gifts.map(normalizeMemberGiftRow)
    : [];

  return {
    mssv: String(m.mssv || '').trim().toUpperCase(),
    full_name: m.full_name || '',
    email: m.email || '',
    class_name: m.class_name || '',
    department: m.department || 'Ban Học Thuật',
    role,
    is_active: m.is_active !== false,
    gender,
    joined_at: m.joined_at || '',
    created_at: m.created_at || '',
    coins_balance: getMemberCoins(m),
    member_gifts: memberGifts
  };
}

/**
 * Chuẩn hóa bản ghi coin_transactions theo lược đồ Supabase v2.2 (snake_case thuần)
 * @param {any} row
 */
export function normalizeCoinTxRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    id: row.id ?? row.transaction_id ?? null,
    mssv: String(row.mssv || '').trim().toUpperCase(),
    amount: Number(row.amount) || 0,
    transaction_type: row.transaction_type || row.type || '',
    reference_id: row.reference_id ?? row.ref_id ?? null,
    note: row.note || '',
    created_at: row.created_at || ''
  };
}

/**
 * Chuẩn hóa bản ghi campaigns theo lược đồ Supabase v2.2 (snake_case thuần)
 * @param {any} row
 */
export function normalizeCampaignRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    campaign_id: row.campaign_id || '',
    title: row.title || '',
    start_date: row.start_date || null,
    end_date: row.end_date || null,
    is_active: Boolean(row.is_active),
    config: (row.config && typeof row.config === 'object') ? row.config : {},
    created_at: row.created_at || ''
  };
}

/**
 * Chuẩn hóa bản ghi campaign_wishes (Chiến dịch Sinh Nhật 25/12) theo chuẩn snake_case
 * @param {any} row
 */
export function normalizeBirthdayWishRow(row) {
  if (!row || typeof row !== 'object') return row;
  const rawMssv = String(row.mssv || '').trim().toUpperCase();
  const guestSessionKey = String(row.guest_session_key || '').trim();
  const isGuest = !rawMssv;
  return {
    id: row.id ?? null,
    campaign_id: String(row.campaign_id || 'BIRTHDAY_2512').trim().toUpperCase(),
    mssv: rawMssv || guestSessionKey || (row.id ? `GUEST_${row.id}` : ''),
    raw_mssv: rawMssv,
    is_guest: isGuest,
    guest_invite_id: row.guest_invite_id ?? null,
    guest_session_key: guestSessionKey || null,
    participant_role: String(row.participant_role || (isGuest ? 'guest' : 'member')).trim().toLowerCase(),
    guest_title: String(row.guest_title || '').trim(),
    organization: String(row.organization || '').trim(),
    full_name: String(row.full_name || '').trim(),
    wish_text: String(row.wish_text || '').trim(),
    candle_color: String(row.candle_color || 'amber').trim() || 'amber',
    is_lit: Boolean(row.is_lit),
    lit_at: row.lit_at || null,
    is_hidden: Boolean(row.is_hidden),
    created_at: row.created_at || ''
  };
}

/**
 * Chuẩn hóa trạng thái Phòng Live Sinh Nhật 25/12 từ system_configs
 * @param {any} raw
 */
export function normalizeBirthdayLiveState(raw) {
  let obj = raw;
  if (typeof obj === 'string') {
    try { obj = JSON.parse(obj); } catch { obj = {}; }
  }
  if (!obj || typeof obj !== 'object') obj = {};
  const rawStatus = String(obj.room_status || 'closed').trim().toLowerCase();
  const room_status = ['closed', 'lobby', 'open_wishes', 'lighting', 'countdown', 'blow_countdown', 'celebration'].includes(rawStatus)
    ? rawStatus
    : 'closed';
  return {
    room_status,
    countdown_ends_at: obj.countdown_ends_at || null,
    live_reward_unlocked: Boolean(obj.live_reward_unlocked),
    updated_at: obj.updated_at || null
  };
}

/**
 * Xử lý tất cả các câu truy vấn và ghi dữ liệu Supabase thuộc phân hệ Thành viên, Ví/Xu, Quà tặng & Chiến dịch
 * @param {string} action
 * @param {any} payload
 * @param {any} client Supabase Client
 * @returns {Promise<any|null>}
 */
export async function handleMembersGamificationSupabase(action, payload, client) {
  // 4.0 Tra cứu nhanh MSSV & email đã che cho màn hình đăng nhập (~80ms)
  if (action === 'lookupLoginMember') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    if (!mssv) return { success: true, data: { found: false } };

    const { data, error } = await client.rpc('lookup_login_member', { p_mssv: mssv });
    if (!error && data && typeof data === 'object') {
      return { success: true, data };
    }

    // Fallback an toàn nếu SQL migration lookup_login_member chưa được chạy trên Supabase
    const { data: pubRow, error: pubErr } = await client
      .from('v_public_members')
      .select('mssv, full_name, is_active')
      .eq('mssv', mssv)
      .maybeSingle();

    if (pubErr) throw pubErr;
    if (!pubRow) return { success: true, data: { found: false } };

    return {
      success: true,
      data: {
        found: true,
        mssv: pubRow.mssv,
        full_name: pubRow.full_name || '',
        is_active: pubRow.is_active !== false,
        has_email: null,
        email_masked: ''
      }
    };
  }

  // 4.1 Lấy toàn bộ danh sách thành viên (Dành cho Admin)
  if (action === 'getAllMembers') {
    const { data, error } = await client
      .from('members')
      .select('*, member_wallets(coins_balance), member_gifts(*, gifts_catalog(*))')
      .order('full_name', { ascending: true });
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeMemberRow));
  }

  // 4.2 Thêm thành viên mới
  if (action === 'addMember') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    if (!mssv) throw new Error('MSSV không được để trống');
    const fullName = (payload && (payload.full_name || payload.hoTen || payload.name)) || '';
    const email = (payload && (payload.email || payload.Email)) || `${mssv.toLowerCase()}@st.vnuf2.edu.vn`;
    const role = String((payload && (payload.role || payload.Role || 'member'))).trim().toLowerCase();
    const rawGender = String((payload && (payload.gender || payload.gioiTinh || payload.Sex || 'male'))).trim().toLowerCase();
    const gender = (rawGender === 'female' || rawGender === 'nữ' || rawGender === 'nu') ? 'female' : 'male';
    const className = (payload && (payload.class_name || payload.lop)) || 'K68';
    const department = (payload && (payload.department || payload.ban)) || 'Ban Học Thuật';

    const row = {
      mssv,
      full_name: fullName,
      email,
      role: role === 'admin' ? 'admin' : 'member',
      gender,
      class_name: className,
      department,
      is_active: true
    };

    const { data, error } = await client.from('members').insert([row]).select().single();
    if (error) throw error;

    await client.from('member_wallets').upsert({ mssv, coins_balance: 0 }, { onConflict: 'mssv' });

    return normalizeSupabaseResponse({
      success: true,
      message: 'Thêm thành viên thành công!',
      data: normalizeMemberRow({ ...data, coins_balance: 0, member_gifts: [] })
    });
  }

  // 4.3 Cập nhật thông tin thành viên
  if (action === 'updateMember') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV cần cập nhật');

    const updateObj = {};
    if (payload.full_name || payload.hoTen) updateObj.full_name = payload.full_name || payload.hoTen;
    if (payload.email !== undefined) updateObj.email = payload.email;
    if (payload.role) updateObj.role = String(payload.role).trim().toLowerCase() === 'admin' ? 'admin' : 'member';
    if (payload.is_active !== undefined || payload.trangThai !== undefined) {
      updateObj.is_active = payload.is_active !== undefined
        ? Boolean(payload.is_active)
        : String(payload.trangThai).trim().toLowerCase() === 'active';
    }
    if (payload.gender || payload.gioiTinh) {
      const rawG = String(payload.gender || payload.gioiTinh).trim().toLowerCase();
      updateObj.gender = (rawG === 'female' || rawG === 'nữ' || rawG === 'nu') ? 'female' : 'male';
    }
    if (payload.class_name || payload.lop) updateObj.class_name = payload.class_name || payload.lop;
    if (payload.department || payload.ban) updateObj.department = payload.department || payload.ban;

    const { data, error } = await client
      .from('members')
      .update(updateObj)
      .eq('mssv', mssv)
      .select('*, member_wallets(coins_balance), member_gifts(*, gifts_catalog(*))')
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: 'Cập nhật thành viên thành công!',
      data: data ? normalizeMemberRow(data) : null
    });
  }

  // 4.4 Khóa hoặc kích hoạt tài khoản thành viên
  if (action === 'toggleMemberStatus') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV');

    let newStatus;
    if (payload && payload.is_active !== undefined) {
      newStatus = Boolean(payload.is_active);
    } else if (payload && payload.status !== undefined) {
      newStatus = typeof payload.status === 'boolean'
        ? payload.status
        : String(payload.status).trim().toLowerCase() === 'active';
    } else {
      const { data: member } = await client.from('members').select('is_active').eq('mssv', mssv).single();
      newStatus = !(member && member.is_active);
    }

    const { data, error } = await client
      .from('members')
      .update({ is_active: newStatus })
      .eq('mssv', mssv)
      .select('*, member_wallets(coins_balance), member_gifts(*, gifts_catalog(*))')
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: `Đã ${newStatus ? 'kích hoạt' : 'khóa'} thành viên ${mssv}`,
      data: data ? normalizeMemberRow(data) : { mssv, is_active: newStatus }
    });
  }

  // 4.4b Đặt lại (xóa) Email của thành viên để đăng ký lại
  if (action === 'resetMemberEmail') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV');

    const { data, error } = await client
      .from('members')
      .update({ email: null })
      .eq('mssv', mssv)
      .select('*, member_wallets(coins_balance), member_gifts(*, gifts_catalog(*))')
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: `Đã đặt lại email cho thành viên ${mssv}!`,
      data: data ? normalizeMemberRow(data) : null
    });
  }

  // 4.5 Khởi tạo toàn bộ dữ liệu ứng dụng một lượt (App Init Data)
  if (action === 'getAppInitData') {
    const currentMssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const currentRole = String((payload && (payload.role || payload.Role)) || safeStorage.getItem('bht_role') || '').trim().toLowerCase();
    const isAdmin = currentRole === 'admin';

    let subsQuery = client.from('submissions').select('*, members(full_name, email), tasks(title)').order('submitted_at', { ascending: false }).limit(isAdmin ? 500 : 200);
    if (!isAdmin && currentMssv) {
      subsQuery = subsQuery.eq('mssv', currentMssv);
    }

    let absQuery = client.from('absence_requests').select('*, members!absence_requests_mssv_fkey(full_name, email)').neq('status', 'cancelled').order('submitted_at', { ascending: false }).limit(isAdmin ? 300 : 100);
    if (!isAdmin && currentMssv) {
      absQuery = absQuery.eq('mssv', currentMssv);
    }

    const [tasksRes, attRes, docsRes, subsRes, absRes, campRes, memsRes] = await Promise.all([
      client.from('tasks').select('*').order('created_at', { ascending: false }).limit(200),
      client.from('attendance_sessions').select('*, session_attendees(*), tasks(*)').order('session_date', { ascending: false }).limit(60),
      client.from('documents').select('*').order('created_at', { ascending: false }).limit(200),
      subsQuery,
      absQuery,
      client.from('campaigns').select('*').eq('is_active', true).maybeSingle(),
      isAdmin ? client.from('members').select('*, member_wallets(coins_balance), member_gifts(*, gifts_catalog(*))').order('full_name', { ascending: true }).limit(500) : Promise.resolve({ data: [] })
    ]);

    const normalizedAbsences = (absRes.data || []).map(row => {
      const m = Array.isArray(row.members) ? row.members[0] : (row.members || {});
      return {
        id: row.id,
        session_id: row.session_id,
        mssv: String(row.mssv || '').trim().toUpperCase(),
        student_name: row.student_name || m.full_name || '',
        student_email: row.student_email || m.email || '',
        reason: row.reason || '',
        details: row.details || '',
        evidence_link: row.evidence_link || '',
        status: String(row.status || 'pending').toLowerCase(),
        feedback: row.feedback || '',
        reviewer_mssv: row.reviewer_mssv || '',
        submitted_at: row.submitted_at || '',
        reviewed_at: row.reviewed_at || ''
      };
    });

    const normalizedAttendance = (attRes.data || []).map(s => ({
      ...s,
      is_open: Boolean(s.is_open),
      session_attendees: Array.isArray(s.session_attendees) ? s.session_attendees : [],
      tasks: Array.isArray(s.tasks) ? s.tasks.map(normalizeTaskRow) : []
    }));

    return normalizeSupabaseResponse({
      tasks: (tasksRes.data || []).map(normalizeTaskRow),
      attendance: normalizedAttendance,
      docs: (docsRes.data || []).map(normalizeDocRow),
      submissions: (subsRes.data || []).map(flattenSubmissionRow),
      absences: normalizedAbsences,
      members: (memsRes.data || []).map(normalizeMemberRow),
      activeCampaign: campRes.data ? normalizeCampaignRow(campRes.data) : null
    });
  }

  // 4.6 Lấy danh sách quà tặng của thành viên
  if (action === 'getMemberGifts') {
    const mssv = (payload && (payload.mssv || payload.MSSV || payload.userId)) || safeStorage.getItem('bht_mssv');
    let query = client.from('member_gifts').select('*, gifts_catalog(*)').order('claimed_at', { ascending: false });
    if (mssv) {
      query = query.eq('mssv', String(mssv).trim().toUpperCase());
    }
    const { data, error } = await query;
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeMemberGiftRow));
  }

  // 4.7 Lấy lịch sử giao dịch Xu
  if (action === 'getCoinTransactions') {
    const mssv = (payload && (payload.mssv || payload.MSSV || payload.userId)) || safeStorage.getItem('bht_mssv');
    let query = client.from('coin_transactions').select('*').order('created_at', { ascending: false });
    if (mssv) {
      query = query.eq('mssv', String(mssv).trim().toUpperCase());
    }
    const { data, error } = await query;
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeCoinTxRow));
  }

  // 4.8 Lưu quà tặng thành viên
  if (action === 'saveMemberGift') {
    const mssv = String((payload && (payload.mssv || payload.userId || payload.MSSV)) || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV');

    // Trường hợp đặt lại (xóa) quà tặng test khi giftData === null
    if (payload && 'giftData' in payload && payload.giftData === null) {
      await client.from('member_gifts').delete().eq('mssv', mssv).eq('status', 'active');
      return normalizeSupabaseResponse({
        success: true,
        message: 'Đã đặt lại quà tặng thành công!',
        data: null
      });
    }

    const giftObj = (payload && payload.giftData && typeof payload.giftData === 'object') ? payload.giftData : (payload || {});
    const giftId = giftObj.gift_id || giftObj.giftId || giftObj.GiftID || 'BONUS_10PT';
    const campaignId = giftObj.campaign_id || giftObj.campaignId || giftObj.CampaignID || null;
    const claimCode = giftObj.claim_code || giftObj.claimCode || `ITC2010-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const row = {
      mssv,
      gift_id: giftId,
      campaign_id: campaignId,
      claim_code: claimCode,
      status: 'active',
      claimed_at: new Date().toISOString()
    };

    const { data, error } = await client
      .from('member_gifts')
      .insert([row])
      .select('*, gifts_catalog(*)')
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: 'Lưu quà tặng thành công!',
      data: normalizeMemberGiftRow(data)
    });
  }

  // 4.9 Nhận quà tặng (Ưu tiên Atomic RPC claim_member_gift, fallback sạch nếu gift_id chưa có trong catalog)
  if (action === 'claimMemberGift') {
    const mssv = String((payload && (payload.mssv || payload.MSSV || payload.userId)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const giftId = (payload && (payload.gift_id || payload.giftId || payload.GiftID)) || 'BONUS_10PT';
    const campaignId = (payload && (payload.campaign_id || payload.campaignId || payload.CampaignID)) || null;
    const claimCode = (payload && (payload.claim_code || payload.claimCode)) || `CLAIM-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    if (!mssv) throw new Error('Thiếu MSSV');

    // Thử gọi RPC nguyên tử claim_member_gift (SECURITY DEFINER, an toàn với RLS)
    try {
      const { data: rpcData, error: rpcErr } = await client.rpc('claim_member_gift', {
        p_mssv: mssv,
        p_gift_id: giftId,
        p_claim_code: claimCode
      });

      if (!rpcErr && rpcData) {
        if (rpcData.success) {
          return normalizeSupabaseResponse({
            success: true,
            message: 'Nhận quà thành công!',
            data: normalizeMemberGiftRow({
              id: rpcData.id,
              mssv: rpcData.mssv || mssv,
              gift_id: rpcData.gift_id || giftId,
              gift_name: rpcData.gift_name || '',
              campaign_id: campaignId,
              claim_code: rpcData.claim_code || claimCode,
              status: rpcData.status || 'active',
              claimed_at: new Date().toISOString()
            })
          });
        }
        if (rpcData.error && rpcData.error !== 'GIFT_NOT_FOUND') {
          return {
            success: false,
            errorCode: rpcData.error,
            message: rpcData.message || 'Không thể nhận quà tặng!'
          };
        }
      }
    } catch (rpcException) {
      console.warn('[claimMemberGift] RPC fallback:', rpcException);
    }

    // Fallback ghi trực tiếp khi gift_id chưa có trong catalog hoặc môi trường chưa triển khai RPC
    const row = {
      mssv,
      gift_id: giftId,
      campaign_id: campaignId,
      claim_code: claimCode,
      status: 'active',
      claimed_at: new Date().toISOString()
    };
    const { data, error } = await client
      .from('member_gifts')
      .insert([row])
      .select('*, gifts_catalog(*)')
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: 'Nhận quà thành công!',
      data: normalizeMemberGiftRow(data)
    });
  }

  // 4.10 Áp dụng Voucher điểm cộng vào bài thi
  if (action === 'applyQuizBonusVoucher') {
    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const claimCode = (payload && (payload.claim_code || payload.gift_code || payload.giftCode)) || '';
    if (!sid || !mssv || !claimCode) throw new Error('Thiếu thông tin áp dụng voucher');
    const safeSid = safePostgresId(sid);

    let { data: gift, error: gErr } = await client
      .from('member_gifts')
      .select('*, gifts_catalog(bonus_value)')
      .eq('mssv', mssv)
      .eq('claim_code', claimCode)
      .maybeSingle();
    if (gErr) throw gErr;

    // Fallback an toàn: nếu client gửi mã cache cũ (VD: COINS_...) hoặc thiếu mã, tìm thẻ BONUS_10PT đang active trên Supabase
    if (!gift) {
      const { data: fallbackGifts, error: fbErr } = await client
        .from('member_gifts')
        .select('*, gifts_catalog(bonus_value)')
        .eq('mssv', mssv)
        .eq('status', 'active')
        .in('gift_id', ['BONUS_10PT', 'BONUS_10PT_ANNI', 'BDAY_QUIZ_PLUS10'])
        .order('claimed_at', { ascending: false })
        .limit(1);
      if (fbErr) throw fbErr;
      if (Array.isArray(fallbackGifts) && fallbackGifts.length > 0) {
        gift = fallbackGifts[0];
      }
    }

    if (!gift || String(gift.status || '').toLowerCase() !== 'active') {
      return { success: false, errorCode: 'INVALID_VOUCHER', message: 'Voucher không tồn tại hoặc đã được sử dụng!' };
    }

    const { data: targetQuiz } = await client.from('quizzes').select('id').eq('session_id', safeSid).maybeSingle();
    if (!targetQuiz) throw new Error('Không tìm thấy bài thi của buổi học');

    const { data: qResult } = await client
      .from('quiz_results')
      .select('*')
      .eq('quiz_id', targetQuiz.id)
      .eq('mssv', mssv)
      .eq('is_official', true)
      .maybeSingle();
    if (!qResult) throw new Error('Chưa tìm thấy kết quả bài thi chính thức để cộng điểm');

    const cat = Array.isArray(gift.gifts_catalog) ? gift.gifts_catalog[0] : gift.gifts_catalog;
    const bonusValue = Number(cat?.bonus_value) || 10;
    const oldScore = Number(qResult.score) || 0;
    const newScore = Math.min(100, oldScore + bonusValue);

    await client.from('quiz_results').update({ score: newScore }).eq('id', qResult.id);
    await client.from('member_gifts').update({
      status: 'used',
      applied_session_id: safeSid,
      used_at: new Date().toISOString()
    }).eq('id', gift.id);

    return normalizeSupabaseResponse({
      success: true,
      message: `Áp dụng voucher thành công! (+${bonusValue} Điểm)`,
      data: {
        old_score: oldScore,
        new_score: newScore,
        bonus_value: bonusValue,
        claim_code: claimCode,
        applied_session_id: safeSid
      }
    });
  }

  // 4.11 Đổi voucher đặc quyền bằng Xu (Sử dụng Atomic RPC adjust_member_coins cho an toàn RLS)
  if (action === 'redeemPrivilegeVoucher') {
    const mssv = String((payload && (payload.mssv || payload.MSSV || payload.userId)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const giftId = (payload && (payload.gift_id || payload.giftId || payload.GiftID)) || '';
    const cost = Math.abs(Number(payload && (payload.coins_cost ?? payload.coinsCost ?? payload.cost ?? 200)) || 200);
    if (!mssv || !giftId) throw new Error('Thiếu thông tin đổi voucher');

    const { data: coinRes, error: coinErr } = await client.rpc('adjust_member_coins', {
      p_mssv: mssv,
      p_amount: -cost,
      p_type: 'VOUCHER_REDEEM',
      p_ref_id: String(giftId),
      p_note: `Đổi voucher ${giftId} (-${cost} xu)`
    });
    if (coinErr) throw coinErr;
    if (coinRes && coinRes.success === false) {
      return {
        success: false,
        errorCode: coinRes.error || 'INSUFFICIENT_COINS',
        message: coinRes.message || `Số dư xu không đủ để đổi voucher này (${cost} xu)!`
      };
    }

    const claimCode = `PRIV-${giftId}-${Date.now().toString(36).toUpperCase()}`;
    const { data: giftData, error: giftErr } = await client
      .from('member_gifts')
      .insert([{
        mssv,
        gift_id: giftId,
        claim_code: claimCode,
        status: 'active',
        claimed_at: new Date().toISOString()
      }])
      .select('*, gifts_catalog(*)')
      .single();
    if (giftErr) throw giftErr;

    const normalizedGift = normalizeMemberGiftRow(giftData);
    return normalizeSupabaseResponse({
      success: true,
      message: 'Đổi voucher thành công!',
      data: {
        ...normalizedGift,
        coins_balance: coinRes.new_balance,
        new_balance: coinRes.new_balance
      }
    });
  }

  // 4.12 Điều chỉnh số dư Xu (Sử dụng Atomic RPC adjust_member_coins)
  if (action === 'adjustMemberCoins') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    const amount = Number(payload && (payload.amount ?? payload.soXu ?? 0));
    const type = (payload && (payload.transaction_type || payload.type || payload.transactionType)) || 'ADMIN_ADJUST';
    const ref = (payload && (payload.reference_id || payload.referenceId || payload.ref)) || null;
    const note = (payload && (payload.note || payload.ghiChu)) || 'Admin điều chỉnh số dư';
    if (!mssv) throw new Error('Thiếu MSSV');

    const { data, error } = await client.rpc('adjust_member_coins', {
      p_mssv: mssv,
      p_amount: amount,
      p_type: type,
      p_ref_id: ref ? String(ref) : null,
      p_note: note
    });
    if (error) throw error;
    if (data && data.success === false) {
      return { success: false, errorCode: data.error || 'COIN_ADJUST_FAILED', message: data.message || 'Không thể điều chỉnh xu!' };
    }
    return normalizeSupabaseResponse({
      success: true,
      message: 'Điều chỉnh xu thành công!',
      data: {
        mssv,
        previous_balance: data.previous_balance,
        new_balance: data.new_balance,
        coins_balance: data.new_balance,
        amount,
        transaction_id: data.transaction_id ?? null
      }
    });
  }

  // 4.12b Nhận thưởng Nhiệm vụ tuần (Sử dụng Atomic RPC adjust_member_coins)
  if (action === 'claimWeeklyQuests') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const addedCoins = Number(payload && (payload.added_coins ?? payload.addedCoins ?? 0));
    const claimedQuests = Array.isArray(payload && (payload.claimed_quests || payload.claimedQuests))
      ? (payload.claimed_quests || payload.claimedQuests)
      : [];
    if (!mssv) throw new Error('Thiếu MSSV');

    let newBalance = null;
    if (addedCoins > 0) {
      const { data, error } = await client.rpc('adjust_member_coins', {
        p_mssv: mssv,
        p_amount: addedCoins,
        p_type: 'WEEKLY_QUEST_REWARD',
        p_ref_id: claimedQuests.join(',') || 'WEEKLY_QUESTS',
        p_note: `Nhận thưởng nhiệm vụ tuần (+${addedCoins} xu)`
      });
      if (error) throw error;
      if (data && data.success === false) {
        return { success: false, errorCode: data.error || 'QUEST_CLAIM_FAILED', message: data.message || 'Không thể nhận thưởng nhiệm vụ tuần!' };
      }
      newBalance = data.new_balance;
    }

    return normalizeSupabaseResponse({
      success: true,
      added_coins: addedCoins,
      claimed_quests: claimedQuests,
      new_balance: newBalance,
      coins_balance: newBalance,
      message: `Nhận thưởng thành công (+${addedCoins} Xu)!`
    });
  }

  // 4.13 Lấy toàn bộ danh mục chiến dịch (Bảng campaigns v2.2)
  if (action === 'getAllCampaigns') {
    const { data, error } = await client
      .from('campaigns')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeCampaignRow));
  }

  // 4.14 Lấy chiến dịch đang kích hoạt (Bảng campaigns v2.2)
  if (action === 'getActiveCampaign') {
    const { data, error } = await client
      .from('campaigns')
      .select('*')
      .eq('is_active', true)
      .maybeSingle();
    if (error) throw error;
    return normalizeSupabaseResponse(data ? normalizeCampaignRow(data) : null);
  }

  // 4.15 Lưu cấu hình chiến dịch (Bảng campaigns v2.2: PK campaign_id, title, start_date, end_date, is_active, config)
  if (action === 'saveCampaignConfig') {
    const cid = String((payload && (payload.campaign_id || payload.campaignId || payload.id || payload.CampaignID)) || '').trim();
    const title = (payload && (payload.title || payload.name)) || cid || 'Chiến dịch mới';
    const start = payload && (payload.start_date || payload.startDate) ? normalizeDateTimeToVN(payload.start_date || payload.startDate) : null;
    const end = payload && (payload.end_date || payload.endDate) ? normalizeDateTimeToVN(payload.end_date || payload.endDate) : null;
    const isActive = payload && (payload.is_active !== undefined || payload.isActive !== undefined)
      ? Boolean(payload.is_active !== undefined ? payload.is_active : payload.isActive)
      : undefined;
    const configObj = (payload && typeof payload.config === 'object' && payload.config !== null)
      ? payload.config
      : (payload && payload.description ? { description: payload.description } : undefined);

    const targetCid = cid || `CAMP_${Date.now().toString(36).toUpperCase()}`;
    const campRow = {
      campaign_id: targetCid,
      title,
      ...(start !== null ? { start_date: start } : {}),
      ...(end !== null ? { end_date: end } : {}),
      ...(isActive !== undefined ? { is_active: isActive } : {}),
      ...(configObj !== undefined ? { config: configObj } : {})
    };

    const { data, error } = await client
      .from('campaigns')
      .upsert(campRow, { onConflict: 'campaign_id' })
      .select()
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: 'Lưu chiến dịch thành công!',
      data: normalizeCampaignRow(data)
    });
  }

  // 4.16 Kích hoạt hoặc tắt chiến dịch (Bảng campaigns v2.2 dùng campaign_id)
  if (action === 'setActiveCampaign') {
    const cid = String((payload && (payload.campaign_id || payload.campaignId || payload.id || payload.CampaignID)) || '').trim().toUpperCase();
    if (!cid) throw new Error('Thiếu campaign_id');
    if (cid === 'NONE') {
      const { error } = await client.from('campaigns').update({ is_active: false }).neq('campaign_id', 'NONE');
      if (error) throw error;
      return normalizeSupabaseResponse({
        success: true,
        message: 'Đã tắt toàn bộ sự kiện! Giao diện cổng trở về chế độ tiêu chuẩn.',
        data: null
      });
    }
    await client.from('campaigns').update({ is_active: false }).neq('campaign_id', cid);
    const { data, error } = await client.from('campaigns').update({ is_active: true }).eq('campaign_id', cid).select().single();
    if (error) throw error;
    return normalizeSupabaseResponse({
      success: true,
      message: 'Kích hoạt chiến dịch thành công!',
      data: normalizeCampaignRow(data)
    });
  }

  // 4.17 Lấy cấu hình Hộp Quà Đặc Quyền & Tủ Quà Đổi Xu (system_configs: privilege_box_config)
  if (action === 'getPrivilegeBoxConfig') {
    const { data, error } = await client
      .from('system_configs')
      .select('config_key, config_value')
      .eq('config_key', 'privilege_box_config')
      .maybeSingle();
    if (error) throw error;
    let parsed = null;
    if (data && data.config_value !== undefined && data.config_value !== null) {
      if (typeof data.config_value === 'string') {
        try { parsed = JSON.parse(data.config_value); } catch { parsed = null; }
      } else if (typeof data.config_value === 'object') {
        parsed = data.config_value;
      }
    }
    return normalizeSupabaseResponse(parsed);
  }

  // 4.18 Lưu cấu hình Hộp Quà Đặc Quyền & Tủ Quà Đổi Xu (system_configs: privilege_box_config)
  if (action === 'savePrivilegeBoxConfig') {
    const configObj = (payload && typeof payload.config === 'object' && payload.config !== null)
      ? payload.config
      : (payload && typeof payload === 'object' ? payload : {});
    const { data, error } = await client
      .from('system_configs')
      .upsert({
        config_key: 'privilege_box_config',
        config_value: configObj
      }, { onConflict: 'config_key' })
      .select()
      .single();
    if (error) throw error;
    return normalizeSupabaseResponse({
      success: true,
      message: 'Đã lưu cấu hình Kho Quà & Đặc Quyền!',
      data: data ? data.config_value : configObj
    });
  }

  // 4.19 Cập nhật trạng thái voucher/quà tặng của thành viên (active | used | expired | revoked)
  if (action === 'updateMemberGiftStatus') {
    const giftRowId = safePostgresId(payload && (payload.id ?? payload.gift_row_id));
    const claimCode = String((payload && (payload.claim_code || payload.claimCode)) || '').trim();
    const rawStatus = String((payload && payload.status) || '').trim().toLowerCase();
    const allowedStatuses = ['active', 'used', 'expired', 'revoked'];
    if (!allowedStatuses.includes(rawStatus)) {
      throw new Error('Trạng thái quà tặng không hợp lệ');
    }
    const updateFields = {
      status: rawStatus,
      used_at: rawStatus === 'used' ? new Date().toISOString() : (rawStatus === 'active' ? null : undefined)
    };
    if (updateFields.used_at === undefined) delete updateFields.used_at;

    let query = client.from('member_gifts').update(updateFields);
    if (giftRowId !== null) {
      query = query.eq('id', giftRowId);
    } else if (claimCode) {
      query = query.eq('claim_code', claimCode);
    } else {
      throw new Error('Thiếu ID hoặc mã voucher cần cập nhật');
    }

    const { data, error } = await query.select('*, gifts_catalog(*)').single();
    if (error) throw error;
    return normalizeSupabaseResponse({
      success: true,
      message: `Đã cập nhật trạng thái quà thành "${rawStatus}"!`,
      data: normalizeMemberGiftRow(data)
    });
  }

  // 4.20 Admin cấp tặng quà/voucher thủ công cho thành viên
  if (action === 'grantMemberGift') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
    const giftId = String((payload && (payload.gift_id || payload.giftId)) || '').trim();
    const giftName = String((payload && (payload.gift_name || payload.giftName)) || giftId || 'Quà Đặc Quyền').trim();
    const giftType = String((payload && (payload.gift_type || payload.giftType)) || 'privilege').trim();
    const bonusValue = Number(payload && (payload.bonus_value ?? payload.bonusValue ?? 0)) || 0;
    const campaignId = (payload && (payload.campaign_id || payload.campaignId)) || null;
    if (!mssv || !giftId) throw new Error('Thiếu MSSV hoặc mã phần quà');

    // Đảm bảo gift_id tồn tại trong gifts_catalog để thỏa mãn khóa ngoại FK
    await client.from('gifts_catalog').upsert({
      gift_id: giftId,
      campaign_id: campaignId,
      gift_name: giftName,
      gift_type: giftType,
      bonus_value: bonusValue
    }, { onConflict: 'gift_id' });

    const claimCode = `ADM-${giftId.slice(0, 8).toUpperCase()}-${Date.now().toString(36).slice(-5).toUpperCase()}`;
    const { data, error } = await client
      .from('member_gifts')
      .insert([{
        mssv,
        gift_id: giftId,
        campaign_id: campaignId,
        claim_code: claimCode,
        status: 'active',
        claimed_at: new Date().toISOString()
      }])
      .select('*, gifts_catalog(*)')
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: `Đã cấp tặng "${giftName}" cho ${mssv}!`,
      data: normalizeMemberGiftRow(data)
    });
  }

  // 4.21 Lấy danh sách thông báo chung từ Admin (system_configs: member_announcements)
  if (action === 'getMemberAnnouncements') {
    const { data, error } = await client
      .from('system_configs')
      .select('config_key, config_value')
      .eq('config_key', 'member_announcements')
      .maybeSingle();
    if (error) throw error;
    let list = [];
    if (data && data.config_value) {
      if (Array.isArray(data.config_value)) {
        list = data.config_value;
      } else if (typeof data.config_value === 'string') {
        try {
          const parsed = JSON.parse(data.config_value);
          if (Array.isArray(parsed)) list = parsed;
        } catch { list = []; }
      }
    }
    return normalizeSupabaseResponse(list);
  }

  // 4.22 Lấy danh sách ID thông báo đã đọc của thành viên (system_configs: notif_reads_{MSSV})
  if (action === 'getMemberNotificationReads') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (!mssv) return normalizeSupabaseResponse([]);
    const { data, error } = await client
      .from('system_configs')
      .select('config_key, config_value')
      .eq('config_key', `notif_reads_${mssv}`)
      .maybeSingle();
    if (error) throw error;
    let ids = [];
    if (data && data.config_value) {
      if (Array.isArray(data.config_value)) ids = data.config_value;
      else if (typeof data.config_value === 'string') {
        try {
          const parsed = JSON.parse(data.config_value);
          if (Array.isArray(parsed)) ids = parsed;
        } catch { ids = []; }
      }
    }
    return normalizeSupabaseResponse(ids);
  }

  // 4.23 Lưu danh sách ID thông báo đã đọc của thành viên (system_configs: notif_reads_{MSSV})
  if (action === 'saveMemberNotificationReads') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV');
    const readIds = Array.isArray(payload && payload.read_ids) ? payload.read_ids.slice(-150) : [];
    const { error } = await client
      .from('system_configs')
      .upsert({
        config_key: `notif_reads_${mssv}`,
        config_value: readIds
      }, { onConflict: 'config_key' });
    if (error) throw error;
    return normalizeSupabaseResponse({ success: true, data: readIds });
  }

  // 4.24 Lấy danh sách lời chúc & nến Chiến dịch Sinh Nhật 25/12
  if (action === 'getBirthdayWishes') {
    const campaignId = String((payload && (payload.campaign_id || payload.campaignId)) || 'BIRTHDAY_2512').trim().toUpperCase();
    const includeHidden = Boolean(payload && (payload.include_hidden ?? payload.includeHidden));
    let query = client
      .from('campaign_wishes')
      .select('*')
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: false });
    if (!includeHidden) {
      query = query.eq('is_hidden', false);
    }
    const { data, error } = await query;
    if (error) throw error;
    return normalizeSupabaseResponse((data || []).map(normalizeBirthdayWishRow));
  }

  // 4.25 Gửi hoặc cập nhật lời chúc Sinh Nhật 25/12 (upsert theo campaign_id, mssv)
  if (action === 'upsertBirthdayWish') {
    const campaignId = String((payload && (payload.campaign_id || payload.campaignId)) || 'BIRTHDAY_2512').trim().toUpperCase();
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const wishText = String((payload && (payload.wish_text ?? payload.wishText)) || '').trim();
    const candleColor = String((payload && (payload.candle_color || payload.candleColor)) || 'amber').trim() || 'amber';
    if (!mssv) throw new Error('Thiếu MSSV');
    if (!wishText) throw new Error('Lời chúc không được để trống');

    let fullName = String((payload && (payload.full_name || payload.fullName)) || safeStorage.getItem('bht_name') || '').trim();
    if (!fullName) {
      const { data: memRow } = await client
        .from('members')
        .select('full_name')
        .eq('mssv', mssv)
        .maybeSingle();
      fullName = String((memRow && memRow.full_name) || mssv).trim();
    }

    const row = {
      campaign_id: campaignId,
      mssv,
      full_name: fullName.slice(0, 100),
      wish_text: wishText.slice(0, 120),
      candle_color: candleColor.slice(0, 24),
      is_hidden: false
    };

    const { data, error } = await client
      .from('campaign_wishes')
      .upsert(row, { onConflict: 'campaign_id,mssv' })
      .select()
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: 'Đã lưu lời chúc sinh nhật thành công!',
      data: normalizeBirthdayWishRow(data)
    });
  }

  // 4.26 Thắp nến sinh nhật cho lời chúc của thành viên hiện tại
  if (action === 'lightBirthdayCandle') {
    const campaignId = String((payload && (payload.campaign_id || payload.campaignId)) || 'BIRTHDAY_2512').trim().toUpperCase();
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV');

    const { data, error } = await client
      .from('campaign_wishes')
      .update({
        is_lit: true,
        lit_at: new Date().toISOString()
      })
      .eq('campaign_id', campaignId)
      .eq('mssv', mssv)
      .select()
      .maybeSingle();
    if (error) throw error;

    if (!data) {
      return {
        success: false,
        errorCode: 'WISH_NOT_FOUND',
        message: 'Bạn cần gửi lời chúc sinh nhật trước khi thắp nến!'
      };
    }

    return normalizeSupabaseResponse({
      success: true,
      message: 'Đã thắp sáng ngọn nến sinh nhật!',
      data: normalizeBirthdayWishRow(data)
    });
  }

  // 4.27 Admin ẩn/hiện lời chúc Sinh Nhật 25/12
  if (action === 'toggleBirthdayWishVisibility') {
    const wishId = safePostgresId(payload && payload.id);
    if (wishId === null || wishId === undefined || wishId === '') {
      throw new Error('Thiếu ID lời chúc cần cập nhật');
    }
    const isHidden = Boolean(payload && (payload.is_hidden ?? payload.isHidden));

    const { data, error } = await client
      .from('campaign_wishes')
      .update({ is_hidden: isHidden })
      .eq('id', wishId)
      .select()
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: isHidden ? 'Đã ẩn lời chúc khỏi bảng chúc mừng!' : 'Đã hiện lại lời chúc trên bảng chúc mừng!',
      data: normalizeBirthdayWishRow(data)
    });
  }

  // 4.28 Lấy trạng thái Phòng Live Sinh Nhật 25/12 (system_configs: birthday_2512_live_state)
  if (action === 'getBirthdayLiveState') {
    const { data, error } = await client
      .from('system_configs')
      .select('config_key, config_value')
      .eq('config_key', 'birthday_2512_live_state')
      .maybeSingle();
    if (error) throw error;
    return normalizeSupabaseResponse(normalizeBirthdayLiveState(data && data.config_value));
  }

  // 4.29 Admin cập nhật trạng thái Phòng Live Sinh Nhật 25/12
  if (action === 'setBirthdayLiveState') {
    const rawStatus = String((payload && (payload.room_status || payload.roomStatus)) || 'closed').trim().toLowerCase();
    const roomStatus = ['closed', 'lobby', 'open_wishes', 'lighting', 'countdown', 'blow_countdown', 'celebration'].includes(rawStatus)
      ? rawStatus
      : 'closed';
    const rawEndsAt = payload && (payload.countdown_ends_at !== undefined ? payload.countdown_ends_at : payload.countdownEndsAt);
    const countdownEndsAt = rawEndsAt ? normalizeDateTimeToVN(String(rawEndsAt)) : null;
    const liveRewardUnlocked = Boolean(
      payload && (payload.live_reward_unlocked !== undefined ? payload.live_reward_unlocked : payload.liveRewardUnlocked)
    );
    const rawUpdatedAt = payload && (payload.updated_at || payload.updatedAt);
    const updatedAt = rawUpdatedAt ? normalizeDateTimeToVN(String(rawUpdatedAt)) : new Date().toISOString();

    const nextState = {
      room_status: roomStatus,
      countdown_ends_at: countdownEndsAt,
      live_reward_unlocked: liveRewardUnlocked,
      updated_at: updatedAt
    };

    const { data, error } = await client
      .from('system_configs')
      .upsert({
        config_key: 'birthday_2512_live_state',
        config_value: nextState,
        updated_at: new Date().toISOString()
      }, { onConflict: 'config_key' })
      .select('config_key, config_value')
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      message: 'Đã cập nhật trạng thái Phòng Live Sinh Nhật 25/12!',
      data: normalizeBirthdayLiveState((data && data.config_value) || nextState)
    });
  }

  // 4.29b Lấy & Lưu bộ ảnh kỷ niệm 25/12 (system_configs: birthday_2512_gallery)
  if (action === 'getBirthdayGallery') {
    const { data, error } = await client
      .from('system_configs')
      .select('config_key, config_value')
      .eq('config_key', 'birthday_2512_gallery')
      .maybeSingle();
    if (error) throw error;
    const rawVal = data && data.config_value;
    const photos = Array.isArray(rawVal && rawVal.photos)
      ? rawVal.photos
      : (Array.isArray(rawVal) ? rawVal : []);
    return normalizeSupabaseResponse({ photos });
  }

  if (action === 'saveBirthdayGallery') {
    const rawPhotos = Array.isArray(payload && payload.photos) ? payload.photos : [];
    const safePhotos = rawPhotos
      .slice(0, 20)
      .map((item, idx) => ({
        id: String((item && item.id) || `photo_${Date.now()}_${idx}`),
        src: String((item && item.src) || '').trim(),
        caption: String((item && item.caption) || '').slice(0, 80),
        order: idx,
        isDefault: Boolean(item && item.isDefault),
        r2Key: String((item && item.r2Key) || '').trim(),
        sizeKb: Number(item && item.sizeKb) || 0
      }))
      .filter((item) => Boolean(item.src));

    const nextValue = {
      photos: safePhotos,
      updated_at: new Date().toISOString()
    };

    const { data, error } = await client
      .from('system_configs')
      .upsert({
        config_key: 'birthday_2512_gallery',
        config_value: nextValue,
        updated_at: new Date().toISOString()
      }, { onConflict: 'config_key' })
      .select('config_key, config_value')
      .single();
    if (error) throw error;

    const savedVal = (data && data.config_value) || nextValue;
    return normalizeSupabaseResponse({
      success: true,
      message: 'Đã lưu bộ ảnh kỷ niệm 25/12!',
      data: { photos: Array.isArray(savedVal.photos) ? savedVal.photos : safePhotos }
    });
  }

  // 4.30 Nhận quà / thưởng Live Sinh Nhật 25/12 (Atomic RPC claim_birthday_reward)
  if (action === 'claimBirthdayReward') {
    const campaignId = String((payload && (payload.campaign_id || payload.campaignId)) || 'BIRTHDAY_2512').trim().toUpperCase();
    const giftId = String((payload && (payload.gift_id || payload.giftId)) || 'BDAY_COINS_250').trim().toUpperCase();
    const isLiveReward = Boolean(payload && (payload.is_live_reward ?? payload.isLiveReward));

    const { data, error } = await client.rpc('claim_birthday_reward', {
      p_campaign_id: campaignId,
      p_gift_id: giftId,
      p_is_live_reward: isLiveReward
    });
    if (error) throw error;

    if (!data || data.success === false) {
      return {
        success: false,
        errorCode: (data && data.error) || 'CLAIM_BIRTHDAY_FAILED',
        message: (data && data.message) || 'Không thể nhận phần quà sinh nhật!',
        data: data || null
      };
    }

    return normalizeSupabaseResponse({
      success: true,
      message: data.is_x2
        ? `Chúc mừng! Bạn đã nhận thưởng Live x2 (+${data.coins_awarded} Xu)!`
        : (data.coins_awarded > 0
          ? `Nhận quà thành công (+${data.coins_awarded} Xu)!`
          : `Nhận quà "${data.gift_name || giftId}" thành công!`),
      data
    });
  }

  // 4.31 Admin Reset Phòng Live Sinh Nhật 25/12 để test nhiều lần
  if (action === 'resetBirthdayLiveRoom') {
    const campaignId = String((payload && (payload.campaign_id || payload.campaignId)) || 'BIRTHDAY_2512').trim().toUpperCase();
    const rawNextStatus = String((payload && (payload.next_status || payload.nextStatus)) || 'open_wishes').trim().toLowerCase();
    const roomStatus = ['closed', 'open_wishes'].includes(rawNextStatus) ? rawNextStatus : 'open_wishes';

    const { error: wishErr } = await client
      .from('campaign_wishes')
      .delete()
      .eq('campaign_id', campaignId);
    if (wishErr) throw wishErr;

    const { error: giftErr } = await client
      .from('member_gifts')
      .delete()
      .eq('campaign_id', campaignId)
      .eq('gift_id', 'BDAY_LIVE_X2_PACK');
    if (giftErr) throw giftErr;

    const nextState = {
      room_status: roomStatus,
      countdown_ends_at: null,
      live_reward_unlocked: false,
      updated_at: new Date().toISOString()
    };

    const { data, error: cfgErr } = await client
      .from('system_configs')
      .upsert({
        config_key: 'birthday_2512_live_state',
        config_value: nextState,
        updated_at: new Date().toISOString()
      }, { onConflict: 'config_key' })
      .select('config_key, config_value')
      .single();
    if (cfgErr) throw cfgErr;

    return normalizeSupabaseResponse({
      success: true,
      message: 'Đã reset toàn bộ nến, lời chúc và trạng thái Phòng Live 25/12!',
      data: normalizeBirthdayLiveState((data && data.config_value) || nextState)
    });
  }

  // 4.32 Admin quản lý danh sách Mã mời Thầy Cô & Khách Mời 25/12
  if (
    action === 'adminGetGuestInvites'
    || action === 'adminCreateGuestInvite'
    || action === 'adminRegenerateGuestInvite'
    || action === 'adminToggleRevokeGuestInvite'
    || action === 'adminDeleteGuestInvite'
  ) {
    const rpcActionMap = {
      adminGetGuestInvites: 'list',
      adminCreateGuestInvite: 'create',
      adminRegenerateGuestInvite: 'regenerate',
      adminToggleRevokeGuestInvite: 'toggle_revoke',
      adminDeleteGuestInvite: 'delete'
    };
    const pAction = rpcActionMap[action];
    const campaignId = String((payload && (payload.campaign_id || payload.campaignId)) || 'BIRTHDAY_2512').trim().toUpperCase();
    const { data, error } = await client.rpc('admin_manage_guest_invites', {
      p_action: pAction,
      p_campaign_id: campaignId,
      p_id: payload && payload.id ? safePostgresId(payload.id) : null,
      p_full_name: payload && payload.full_name !== undefined ? String(payload.full_name || '') : null,
      p_guest_title: payload && payload.guest_title !== undefined ? String(payload.guest_title || 'Khách mời') : 'Khách mời',
      p_organization: payload && payload.organization !== undefined ? String(payload.organization || '') : '',
      p_participant_role: payload && payload.participant_role !== undefined ? String(payload.participant_role || 'guest') : 'guest',
      p_is_multi_use: Boolean(payload && payload.is_multi_use),
      p_max_uses: payload && payload.max_uses ? Number(payload.max_uses) : 1
    });
    if (error) throw error;
    return normalizeSupabaseResponse(data || { success: false, message: 'Không có phản hồi từ RPC' });
  }

  // 4.33 Khách mời / Thầy Cô xác thực mã mời 25/12
  if (action === 'verifyBirthdayGuestInvite') {
    const inviteCode = String((payload && (payload.invite_code || payload.inviteCode)) || '').trim().toUpperCase();
    const deviceKey = String((payload && (payload.device_key || payload.deviceKey)) || '').trim().toUpperCase();
    const { data, error } = await client.rpc('verify_birthday_guest_invite', {
      p_invite_code: inviteCode,
      p_device_key: deviceKey || null
    });
    if (error) throw error;
    if (data && data.existing_wish) {
      data.existing_wish = normalizeBirthdayWishRow(data.existing_wish);
    }
    return normalizeSupabaseResponse(data || { success: false, valid: false, message: 'Không thể xác thực mã mời.' });
  }

  // 4.34 Khách mời lấy trạng thái Phòng Live & danh sách lời chúc công khai
  if (action === 'guestGetBirthdayRoomSnapshot') {
    const inviteCode = String((payload && (payload.invite_code || payload.inviteCode)) || '').trim().toUpperCase();
    const { data, error } = await client.rpc('guest_get_birthday_room_snapshot', {
      p_invite_code: inviteCode
    });
    if (error) throw error;
    if (data && data.success && data.data) {
      data.data.live_state = normalizeBirthdayLiveState(data.data.live_state);
      data.data.wishes = Array.isArray(data.data.wishes)
        ? data.data.wishes.map(normalizeBirthdayWishRow)
        : [];
    }
    return normalizeSupabaseResponse(data || { success: false, message: 'Không tải được dữ liệu phòng.' });
  }

  // 4.35 Khách mời gửi / cập nhật lời chúc 25/12
  if (action === 'guestUpsertBirthdayWish') {
    const inviteCode = String((payload && (payload.invite_code || payload.inviteCode)) || '').trim().toUpperCase();
    const wishText = String((payload && (payload.wish_text ?? payload.wishText)) || '').trim();
    const candleColor = String((payload && (payload.candle_color || payload.candleColor)) || 'amber').trim() || 'amber';
    const deviceKey = String((payload && (payload.device_key || payload.deviceKey)) || '').trim().toUpperCase();
    const { data, error } = await client.rpc('guest_upsert_birthday_wish', {
      p_invite_code: inviteCode,
      p_wish_text: wishText,
      p_candle_color: candleColor,
      p_device_key: deviceKey || null,
      p_full_name: payload && payload.full_name ? String(payload.full_name).trim() : null,
      p_guest_title: payload && payload.guest_title ? String(payload.guest_title).trim() : null,
      p_organization: payload && payload.organization !== undefined ? String(payload.organization).trim() : null
    });
    if (error) throw error;
    if (data && data.data) {
      data.data = normalizeBirthdayWishRow(data.data);
    }
    return normalizeSupabaseResponse(data || { success: false, message: 'Không lưu được lời chúc.' });
  }

  // 4.36 Khách mời thắp nến 25/12
  if (action === 'guestLightBirthdayCandle') {
    const inviteCode = String((payload && (payload.invite_code || payload.inviteCode)) || '').trim().toUpperCase();
    const deviceKey = String((payload && (payload.device_key || payload.deviceKey)) || '').trim().toUpperCase();
    const { data, error } = await client.rpc('guest_light_birthday_candle', {
      p_invite_code: inviteCode,
      p_device_key: deviceKey || null
    });
    if (error) throw error;
    if (data && data.data) {
      data.data = normalizeBirthdayWishRow(data.data);
    }
    return normalizeSupabaseResponse(data || { success: false, message: 'Không thể thắp nến.' });
  }

  return null; // Không thuộc domain Members/Gamification
}
