// ====================================================================
// DỮ LIỆU MẪU & BỘ GIẢ LẬP LOCAL MOCK API (MOCK DATA SERVICE)
// Canonical Supabase PostgreSQL v2.2 (100% snake_case - Zero Mapper)
// ====================================================================
// Khớp tuyệt đối 16 bảng + 4 view + 3 Atomic RPC trong supabase_fresh_schema.sql
// Cho phép phát triển và kiểm thử UI/UX tức thì ngoại tuyến (Offline / Mock Mode).
// ====================================================================

import {
  SEED_MEMBERS,
  SEED_ATTENDANCE_SESSIONS,
  SEED_SESSION_ATTENDEES,
  SEED_TASKS,
  SEED_SUBMISSIONS,
  SEED_DOCUMENTS,
  SEED_QUIZZES,
  SEED_QUIZ_RESULTS,
  SEED_ABSENCE_REQUESTS,
  SEED_MEMBER_WALLETS,
  SEED_COIN_TRANSACTIONS,
  SEED_MEMBER_GIFTS
} from './seedSupabaseV2.js';

const MOCK_STORAGE_KEY = 'bht_mock_store';
const MOCK_SCHEMA_VERSION = '2.2';
const memoryFallbackStore = new Map();

// ====================================================================
// 1. CÁC HÀM TIỆN ÍCH CHUẨN HÓA & ĐỌC/GHI STORAGE AN TOÀN
// ====================================================================

function storageGet(key) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      return localStorage.getItem(key);
    }
  } catch (_) {}
  return memoryFallbackStore.has(key) ? memoryFallbackStore.get(key) : null;
}

function storageSet(key, value) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      localStorage.setItem(key, value);
      return;
    }
  } catch (_) {}
  memoryFallbackStore.set(key, value);
}

function cleanMssv(value) {
  return String(value ?? '').trim().toUpperCase();
}

function eqId(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  const sa = String(a).trim();
  const sb = String(b).trim();
  if (!sa || !sb) return false;
  return sa === sb;
}

function nextIntId(list) {
  if (!Array.isArray(list) || list.length === 0) return 1;
  let max = 0;
  for (const item of list) {
    const n = Number(item && item.id);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max + 1;
}

function toIntIdOrRaw(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number' && Number.isFinite(val)) return Math.trunc(val);
  const str = String(val).trim();
  if (/^\d+$/.test(str)) return parseInt(str, 10);
  return str;
}

function extractDriveId(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';
  const folderMatch = str.match(/\/folders\/([-\w]{10,})/);
  if (folderMatch) return folderMatch[1].slice(0, 64);
  const fileMatch = str.match(/\/d\/([-\w]{10,})/);
  if (fileMatch) return fileMatch[1].slice(0, 64);
  const idParamMatch = str.match(/[?&]id=([-\w]{10,})/);
  if (idParamMatch) return idParamMatch[1].slice(0, 64);
  return str.slice(0, 64);
}

function parseBooleanOpen(val, fallback = true) {
  if (typeof val === 'boolean') return val;
  if (val === null || val === undefined || val === '') return fallback;
  const s = String(val).trim().toLowerCase();
  if (s === 'open' || s === 'true' || s === '1' || s === 'active') return true;
  if (s === 'closed' || s === 'false' || s === '0' || s === 'inactive') return false;
  return fallback;
}

function normalizeRole(val) {
  return String(val || 'member').trim().toLowerCase() === 'admin' ? 'admin' : 'member';
}

function normalizeGender(val) {
  return String(val || 'male').trim().toLowerCase() === 'female' ? 'female' : 'male';
}

function normalizeQuizStatus(val, fallback = 'draft') {
  const s = String(val ?? fallback).trim().toLowerCase();
  if (s === 'open' || s === 'closed' || s === 'draft') return s;
  return fallback;
}

function normalizeReviewStatus(val, fallback = 'pending') {
  const s = String(val ?? fallback).trim().toLowerCase();
  if (s === 'approved' || s === 'dat' || s === 'duyet') return 'approved';
  if (s === 'rejected' || s === 'sua' || s === 'tuchoi') return 'rejected';
  if (s === 'pending') return 'pending';
  return fallback;
}

function normalizeAbsenceStatus(val, fallback = 'pending') {
  const s = String(val ?? fallback).trim().toLowerCase();
  if (s === 'approved' || s === 'duyet') return 'approved';
  if (s === 'rejected' || s === 'tuchoi') return 'rejected';
  if (s === 'cancelled' || s === 'huy') return 'cancelled';
  if (s === 'pending') return 'pending';
  return fallback;
}

function normalizeGiftStatus(val, fallback = 'active') {
  const s = String(val ?? fallback).trim().toLowerCase();
  if (s === 'active' || s === 'available') return 'active';
  if (s === 'used') return 'used';
  if (s === 'expired') return 'expired';
  if (s === 'revoked') return 'revoked';
  return fallback;
}

function normalizeCheckinMethod(val, fallback = 'pin') {
  const s = String(val ?? fallback).trim().toLowerCase();
  if (s === 'admin_manual' || s === 'manual') return 'admin_manual';
  if (s === 'qr') return 'qr';
  return 'pin';
}

function todayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

// ====================================================================
// 2. XÂY DỰNG DỮ LIỆU KHỞI TẠO CHUẨN SUPABASE V2.2 (100% SNAKE_CASE)
// ====================================================================

const DEMO_EXTRA_MEMBERS = [
  {
    mssv: '2251120001',
    full_name: 'Nguyễn Văn Hoàng',
    email: 'hoangnv.vnuf2@gmail.com',
    class_name: 'K67-HTTT',
    department: 'Ban Học Thuật',
    role: 'admin',
    is_active: true,
    gender: 'male',
    joined_at: '2024-09-10'
  },
  {
    mssv: '2251120002',
    full_name: 'Trần Thị Thu Trang',
    email: 'thutrang.cntt@gmail.com',
    class_name: 'K67-CNTT',
    department: 'Ban Học Thuật',
    role: 'member',
    is_active: true,
    gender: 'female',
    joined_at: '2024-09-15'
  },
  {
    mssv: '2351120015',
    full_name: 'Lê Hoàng Minh',
    email: 'minhlh.k68@gmail.com',
    class_name: 'K68-CNTT',
    department: 'Ban Học Thuật',
    role: 'member',
    is_active: true,
    gender: 'male',
    joined_at: '2025-10-01'
  },
  {
    mssv: '2351120028',
    full_name: 'Phạm Phương Anh',
    email: 'phuonganh.cntt@gmail.com',
    class_name: 'K68-HTTT',
    department: 'Ban Học Thuật',
    role: 'member',
    is_active: true,
    gender: 'female',
    joined_at: '2025-10-05'
  },
  {
    mssv: '2451120033',
    full_name: 'Vũ Quốc Bảo',
    email: null,
    class_name: 'K69-CNTT',
    department: 'Ban Học Thuật',
    role: 'member',
    is_active: true,
    gender: 'male',
    joined_at: '2026-10-10'
  },
  {
    mssv: '2251120099',
    full_name: 'Đỗ Tiến Đạt',
    email: 'tiendat.old@gmail.com',
    class_name: 'K67-CNTT',
    department: 'Ban Học Thuật',
    role: 'member',
    is_active: false,
    gender: 'male',
    joined_at: '2023-09-01'
  }
];

function buildCanonicalMembers() {
  const seen = new Set();
  const list = [];

  for (const raw of SEED_MEMBERS || []) {
    const mssv = cleanMssv(raw.mssv);
    if (!mssv || seen.has(mssv)) continue;
    seen.add(mssv);
    list.push({
      mssv,
      full_name: String(raw.full_name || '').trim(),
      email: raw.email ? String(raw.email).trim() : null,
      class_name: String(raw.class_name || '').trim(),
      department: String(raw.department || 'Ban Học Thuật').trim(),
      role: normalizeRole(raw.role),
      is_active: raw.is_active !== false,
      gender: normalizeGender(raw.gender),
      joined_at: raw.joined_at || '2026-09-15'
    });
  }

  for (const demo of DEMO_EXTRA_MEMBERS) {
    if (!seen.has(demo.mssv)) {
      seen.add(demo.mssv);
      list.push({ ...demo });
    }
  }

  return list;
}

const CANONICAL_GIFTS_CATALOG = [
  {
    gift_id: 'DEADLINE_24H',
    campaign_id: 'OCT20',
    gift_name: 'Thẻ Gia Hạn Deadline (+24h nộp bài tập)',
    gift_type: 'EXTEND_DEADLINE',
    bonus_value: 24,
    description: 'Bảo lưu tính đúng hạn khi nộp bài muộn tối đa 24 giờ.',
    icon: 'fa-regular fa-clock'
  },
  {
    gift_id: 'BONUS_10PT',
    campaign_id: 'OCT20',
    gift_name: 'Voucher Cộng +10 Điểm Học Thuật',
    gift_type: 'SCORE_BONUS',
    bonus_value: 10,
    description: 'Cộng trực tiếp +10 điểm vào bài thi trắc nghiệm hoặc bài tập thực hành.',
    icon: 'fa-solid fa-award'
  },
  {
    gift_id: 'VIP_DEBUG',
    campaign_id: 'OCT20',
    gift_name: 'Vé Debug Code 1-1 Với Mentor',
    gift_type: 'VIP_DEBUG',
    bonus_value: 1,
    description: 'Quyền đăng ký 1 buổi hướng dẫn gỡ lỗi trực tiếp cùng Mentor Ban Học Thuật.',
    icon: 'fa-solid fa-wand-magic-sparkles'
  },
  {
    gift_id: 'BONUS_15PT',
    campaign_id: 'TET',
    gift_name: 'Lì Xì May Mắn +15 Điểm Học Thuật',
    gift_type: 'SCORE_BONUS',
    bonus_value: 15,
    description: 'Cộng trực tiếp +15 điểm vào bài thi trắc nghiệm hoặc bài tập đầu xuân.',
    icon: 'fa-solid fa-coins'
  },
  {
    gift_id: 'DEADLINE_48H',
    campaign_id: 'TET',
    gift_name: 'Thẻ Du Xuân Gia Hạn Deadline (+48h)',
    gift_type: 'EXTEND_DEADLINE',
    bonus_value: 48,
    description: 'Tự động bảo lưu tính đúng hạn khi nộp bài muộn đến 48 giờ.',
    icon: 'fa-regular fa-calendar-plus'
  },
  {
    gift_id: 'VIP_DEBUG_TET',
    campaign_id: 'TET',
    gift_name: 'Vé Khai Xuân Debug 1-1 Cùng Trưởng Ban',
    gift_type: 'VIP_DEBUG',
    bonus_value: 1,
    description: '1 suất hỗ trợ review kiến trúc đồ án và debug chuyên sâu đầu năm.',
    icon: 'fa-solid fa-laptop-code'
  },
  {
    gift_id: 'DEADLINE_24H_M8',
    campaign_id: 'MARCH8',
    gift_name: 'Thẻ Gia Hạn Deadline (+24h)',
    gift_type: 'EXTEND_DEADLINE',
    bonus_value: 24,
    description: 'Bảo lưu tính đúng hạn khi nộp bài muộn tối đa 24 giờ.',
    icon: 'fa-regular fa-clock'
  },
  {
    gift_id: 'BONUS_10PT_M8',
    campaign_id: 'MARCH8',
    gift_name: 'Voucher Hoa Hồng +10 Điểm Học Thuật',
    gift_type: 'SCORE_BONUS',
    bonus_value: 10,
    description: 'Cộng trực tiếp +10 điểm vào bài thi trắc nghiệm hoặc bài tập thực hành.',
    icon: 'fa-solid fa-award'
  },
  {
    gift_id: 'VIP_DEBUG_M8',
    campaign_id: 'MARCH8',
    gift_name: 'Vé Debug Code 1-1 Với Mentor',
    gift_type: 'VIP_DEBUG',
    bonus_value: 1,
    description: 'Quyền đăng ký 1 buổi hướng dẫn gỡ lỗi trực tiếp cùng Mentor Ban Học Thuật.',
    icon: 'fa-solid fa-wand-magic-sparkles'
  },
  {
    gift_id: 'BONUS_10PT_ANNI',
    campaign_id: 'ANNIVERSARY',
    gift_name: 'Voucher Sinh Nhật +10 Điểm Học Thuật',
    gift_type: 'SCORE_BONUS',
    bonus_value: 10,
    description: 'Cộng trực tiếp +10 điểm vào kết quả trắc nghiệm hoặc bài tập.',
    icon: 'fa-solid fa-award'
  },
  {
    gift_id: 'DEADLINE_24H_ANNI',
    campaign_id: 'ANNIVERSARY',
    gift_name: 'Thẻ Sinh Nhật Gia Hạn Deadline (+24h)',
    gift_type: 'EXTEND_DEADLINE',
    bonus_value: 24,
    description: 'Bảo lưu tính đúng hạn khi nộp bài muộn tối đa 24 giờ.',
    icon: 'fa-regular fa-clock'
  },
  {
    gift_id: 'STREAK_SHIELD_3D',
    campaign_id: 'ANNIVERSARY',
    gift_name: 'Khiên Bảo Toàn Chuỗi Học Tập (3 Ngày)',
    gift_type: 'STREAK_SHIELD',
    bonus_value: 3,
    description: 'Tự động bảo vệ chuỗi ngày làm bài trắc nghiệm liên tục (Streak) trong 3 ngày.',
    icon: 'fa-solid fa-shield-heart'
  }
];

const CANONICAL_CAMPAIGNS = [
  {
    campaign_id: 'OCT20',
    title: 'Hộp Quà 20/10 · Tôn Vinh Nữ Sinh VNUF2',
    start_date: null,
    end_date: null,
    is_active: true,
    config: {
      subtitle: 'Dành riêng cho bóng hồng công nghệ VNUF2',
      target_audience: 'female',
      icon: '🌸',
      theme_color: 'rose',
      greeting: 'Thân chúc bạn ngày 20/10 ngập tràn niềm vui, rực rỡ và luôn đam mê công nghệ!',
      banner_desc: 'Ban gửi tặng bạn một hộp quà học thuật đặc biệt nhân ngày hôm nay!',
      male_reminder: 'Hôm nay là Ngày Phụ nữ Việt Nam 20/10. Hãy gửi lời chúc chân thành tới các cô giáo và bạn nữ nhé! 💐',
      web_link: 'https://vnuf2-itc.edu.vn/app',
      email_subject: '[VNUF2-ITC] Thân chúc bạn ngày 20/10 & Món quà học thuật đặc biệt 🌸',
      email_template: 'Thân gửi {full_name} (MSSV: {mssv}),\n\nNhân dịp {campaign_title}, Ban Học Thuật - CLB Tin học VNUF2 gửi tặng bạn Hộp Quà Học Thuật bí ẩn trên Cổng Học Thuật!\n\nLink truy cập: {web_link}'
    }
  },
  {
    campaign_id: 'TET',
    title: 'Lì Xì Học Thuật Khai Xuân VNUF2',
    start_date: '2027-02-01T00:00:00.000Z',
    end_date: '2027-02-15T23:59:00.000Z',
    is_active: false,
    config: {
      subtitle: 'Khai xuân như ý · Lộc mã vinh quy',
      target_audience: 'all',
      icon: '🧧',
      theme_color: 'amber',
      greeting: 'Khai xuân như ý, code mượt không bug, GPA xuất sắc và gặt hái nhiều thành công rực rỡ!',
      banner_desc: 'Ban Học Thuật gửi tặng bạn bao lì xì học thuật đầu xuân lấy may!',
      male_reminder: '',
      web_link: 'https://vnuf2-itc.edu.vn/app',
      email_subject: '[VNUF2-ITC] Lì Xì Học Thuật Khai Xuân 🧧',
      email_template: 'Thân gửi {full_name} (MSSV: {mssv}),\n\nChúc mừng năm mới! Hãy mở bao lì xì học thuật của bạn tại: {web_link}'
    }
  },
  {
    campaign_id: 'MARCH8',
    title: 'Hộp Quà 8/3 · Ngày Quốc Tế Phụ Nữ',
    start_date: '2027-03-08T00:00:00.000Z',
    end_date: '2027-03-09T23:59:00.000Z',
    is_active: false,
    config: {
      subtitle: 'Tôn vinh bóng hồng công nghệ Ban Học Thuật',
      target_audience: 'female',
      icon: '🌷',
      theme_color: 'purple',
      greeting: 'Chúc bạn ngày 8/3 luôn xinh đẹp, tự tin, rạng rỡ và chinh phục mọi đỉnh cao học thuật!',
      banner_desc: 'Hộp quà 8/3 với các đặc quyền học thuật ngọt ngào gửi tặng riêng bạn!',
      male_reminder: 'Hôm nay là Ngày Quốc tế Phụ Nữ 8/3. Đừng quên gửi lời chúc tới những người phụ nữ tuyệt vời nhé! 💐',
      web_link: 'https://vnuf2-itc.edu.vn/app',
      email_subject: '[VNUF2-ITC] Hộp Quà 8/3 · Ngày Quốc Tế Phụ Nữ 🌷',
      email_template: 'Thân gửi {full_name} (MSSV: {mssv}),\n\nChúc mừng ngày 8/3! Hãy mở hộp quà đặc quyền tại: {web_link}'
    }
  },
  {
    campaign_id: 'ANNIVERSARY',
    title: 'Quà Tri Ân Sinh Nhật CLB Tin Học VNUF2',
    start_date: '2026-11-20T00:00:00.000Z',
    end_date: '2026-11-25T23:59:00.000Z',
    is_active: false,
    config: {
      subtitle: 'Tự hào truyền thống học thuật & sáng tạo',
      target_audience: 'all',
      icon: '🎂',
      theme_color: 'teal',
      greeting: 'Mừng sinh nhật CLB Tin Học VNUF2! Chúc toàn thể thành viên luôn giữ vững ngọn lửa đam mê công nghệ!',
      banner_desc: 'Ban gửi tặng toàn bộ thành viên hộp quà tri ân nhân ngày sinh nhật CLB!',
      male_reminder: '',
      web_link: 'https://vnuf2-itc.edu.vn/app',
      email_subject: '[VNUF2-ITC] Quà Tri Ân Sinh Nhật CLB Tin Học VNUF2 🎂',
      email_template: 'Thân gửi {full_name} (MSSV: {mssv}),\n\nMừng sinh nhật CLB Tin Học VNUF2! Hãy nhận quà tri ân tại: {web_link}'
    }
  }
];

function buildCanonicalSessions() {
  const list = (SEED_ATTENDANCE_SESSIONS || []).map(s => ({
    id: Number(s.id),
    title: String(s.title || '').trim(),
    pin_code: String(s.pin_code || '').trim(),
    is_open: Boolean(s.is_open),
    session_date: s.session_date || new Date().toISOString(),
    description: String(s.description || ''),
    drive_folder_id: extractDriveId(s.drive_folder_id || ''),
    category_tag: String(s.category_tag || 'GENERAL').trim(),
    location: String(s.location || '').trim(),
    created_at: s.created_at || s.session_date || new Date().toISOString()
  }));

  const nextId = nextIntId(list);
  list.push({
    id: nextId,
    title: 'Sinh hoạt Chuyên đề 03: Kiến trúc Headless & Git Collaboration',
    pin_code: '839201',
    is_open: true,
    session_date: '2026-11-26T12:30:00.000Z',
    description: 'Tìm hiểu cách tách biệt Frontend GitHub Pages và Supabase PostgreSQL SSOT. Thực hành chia module ES6 cho nhóm học thuật.',
    drive_folder_id: '1MockSessionFolderHeadless003',
    category_tag: 'GENERAL',
    location: 'Phòng Lab 02 - Tầng 3 Nhà A3',
    created_at: '2026-11-24T08:00:00.000Z'
  });

  return list;
}

function buildCanonicalSessionAttendees(openSessionId) {
  const list = (SEED_SESSION_ATTENDEES || []).map(a => ({
    session_id: Number(a.session_id),
    mssv: cleanMssv(a.mssv),
    checkin_at: a.checkin_at || new Date().toISOString(),
    method: normalizeCheckinMethod(a.method, 'pin'),
    note: String(a.note || '')
  }));

  list.push(
    {
      session_id: openSessionId,
      mssv: '2251120001',
      checkin_at: '2026-11-26T12:31:00.000Z',
      method: 'pin',
      note: ''
    },
    {
      session_id: openSessionId,
      mssv: '2351120015',
      checkin_at: '2026-11-26T12:32:00.000Z',
      method: 'pin',
      note: ''
    }
  );

  return list;
}

function buildCanonicalTasks(openSessionId) {
  const list = (SEED_TASKS || []).map(t => ({
    id: Number(t.id),
    session_id: t.session_id !== null && t.session_id !== undefined ? Number(t.session_id) : null,
    title: String(t.title || '').trim(),
    description: String(t.description || ''),
    assignee_type: String(t.assignee_type || 'ALL').trim(),
    deadline: t.deadline || null,
    folder_id: extractDriveId(t.folder_id || ''),
    is_open: Boolean(t.is_open),
    created_at: t.created_at || new Date().toISOString()
  }));

  const id2 = nextIntId(list);
  list.push({
    id: id2,
    session_id: openSessionId,
    title: 'Thực hành Refactor Module Frontend với ES6 Modules',
    description: 'Chuyển đổi giao diện cũ sang mô hình module hóa độc lập, kiểm thử chức năng nộp bài và đồng bộ Supabase v2.2.',
    assignee_type: 'ALL',
    deadline: '2026-12-03T16:59:00.000Z',
    folder_id: '1MockTaskFolderHeadless002',
    is_open: true,
    created_at: '2026-11-24T08:05:00.000Z'
  });

  list.push({
    id: id2 + 1,
    session_id: null,
    title: 'Cập nhật tài khoản GitHub & Đăng ký nhóm chuyên đề',
    description: 'Tạo tài khoản GitHub, fork repository Ban Học Thuật và nộp tệp thông tin nhóm chuyên đề.',
    assignee_type: 'ALL',
    deadline: '2026-12-10T16:59:00.000Z',
    folder_id: '1MockTaskFolderGeneral003',
    is_open: true,
    created_at: '2026-11-24T08:10:00.000Z'
  });

  return list;
}

function buildCanonicalSubmissions(members, tasks, openTaskId) {
  const memberMap = new Map(members.map(m => [m.mssv, m]));
  const taskMap = new Map(tasks.map(t => [t.id, t]));

  const list = (SEED_SUBMISSIONS || []).map(s => {
    const mssv = cleanMssv(s.mssv);
    const tid = Number(s.task_id);
    const mem = memberMap.get(mssv);
    const task = taskMap.get(tid);
    return {
      id: Number(s.id),
      task_id: tid,
      mssv,
      student_name: mem ? mem.full_name : '',
      student_email: mem ? (mem.email || '') : '',
      task_title: task ? task.title : '',
      file_name: String(s.file_name || '').trim(),
      drive_file_id: extractDriveId(s.drive_file_id || ''),
      submitted_at: s.submitted_at || new Date().toISOString(),
      status: normalizeReviewStatus(s.status, 'pending'),
      feedback: s.feedback ? String(s.feedback) : ''
    };
  });

  const nextId = nextIntId(list);
  const openTask = taskMap.get(openTaskId);
  const minh = memberMap.get('2351120015');
  const trang = memberMap.get('2251120002');

  list.push(
    {
      id: nextId,
      task_id: openTaskId,
      mssv: '2351120015',
      student_name: minh ? minh.full_name : 'Lê Hoàng Minh',
      student_email: minh ? (minh.email || '') : 'minhlh.k68@gmail.com',
      task_title: openTask ? openTask.title : '',
      file_name: '[2351120015]_[Le_Hoang_Minh]_refactor_frontend.zip',
      drive_file_id: '1MockSubFileRefactor01',
      submitted_at: '2026-11-25T13:15:00.000Z',
      status: 'pending',
      feedback: ''
    },
    {
      id: nextId + 1,
      task_id: openTaskId,
      mssv: '2251120002',
      student_name: trang ? trang.full_name : 'Trần Thị Thu Trang',
      student_email: trang ? (trang.email || '') : 'thutrang.cntt@gmail.com',
      task_title: openTask ? openTask.title : '',
      file_name: '[2251120002]_[Tran_Thi_Thu_Trang]_refactor_es6.zip',
      drive_file_id: '1MockSubFileRefactor02',
      submitted_at: '2026-11-25T14:00:00.000Z',
      status: 'approved',
      feedback: 'Cấu trúc module rõ ràng, tuân thủ chuẩn Supabase v2.2.'
    }
  );

  return list;
}

function buildCanonicalDocuments() {
  const list = (SEED_DOCUMENTS || []).map(d => ({
    id: Number(d.id),
    title: String(d.title || '').trim(),
    category: String(d.category || 'GENERAL').trim(),
    drive_folder_id: extractDriveId(d.drive_folder_id || ''),
    description: String(d.description || ''),
    created_at: d.created_at || new Date().toISOString()
  }));

  const nextId = nextIntId(list);
  list.push(
    {
      id: nextId,
      title: 'Bộ tài liệu Ôn thi Chuẩn đầu ra Tin học MOS Word & Excel 2019',
      category: 'Chuẩn đầu ra (MOS/IC3)',
      drive_folder_id: '1MockDocFolderMosExcel005',
      description: 'Tổng hợp 5 bộ đề ôn sát thực tế, video hướng dẫn từng bước và bộ câu hỏi trắc nghiệm lý thuyết.',
      created_at: '2026-11-23T15:35:00.000Z'
    },
    {
      id: nextId + 1,
      title: 'Cẩm nang Prompt Engineering & Kỹ năng ứng dụng AI cho Sinh viên',
      category: 'Prompt AI & Tools',
      drive_folder_id: '1MockDocFolderPromptAI006',
      description: 'Hướng dẫn viết prompt học tập, tóm tắt tài liệu tiếng Anh, tạo dàn ý nghiên cứu khoa học và viết code hỗ trợ.',
      created_at: '2026-11-23T15:40:00.000Z'
    }
  );

  return list;
}

function buildCanonicalQuizzes(openSessionId) {
  const list = (SEED_QUIZZES || []).map(q => ({
    id: Number(q.id),
    session_id: q.session_id !== null && q.session_id !== undefined ? Number(q.session_id) : null,
    title: String(q.title || '').trim(),
    description: String(q.description || ''),
    duration_minutes: Number(q.duration_minutes) || 10,
    status: normalizeQuizStatus(q.status, 'open'),
    questions_json: Array.isArray(q.questions_json)
      ? q.questions_json.map(item => ({
          id: Number(item.id),
          cauHoi: String(item.cauHoi || ''),
          luaChon: Array.isArray(item.luaChon) ? [...item.luaChon] : [],
          dapAnDung: Number(item.dapAnDung),
          giaiThich: String(item.giaiThich || '')
        }))
      : [],
    exam_question_limit: Number(q.exam_question_limit) || 10,
    created_at: q.created_at || '2026-10-21T11:00:00.000Z'
  }));

  const id2 = nextIntId(list);
  list.push({
    id: id2,
    session_id: openSessionId,
    title: 'Trắc nghiệm 10 phút: Kiến trúc Headless & Git Collaboration',
    description: 'Củng cố kiến thức về mô hình Headless, tương tác Supabase PostgreSQL và quy trình phối hợp Git nhóm.',
    duration_minutes: 10,
    status: 'open',
    exam_question_limit: 5,
    created_at: '2026-11-24T08:00:00.000Z',
    questions_json: [
      {
        id: 1,
        cauHoi: 'Mô hình Headless Architecture trong ứng dụng web có đặc điểm cốt lõi nào sau đây?',
        luaChon: [
          'Frontend và Backend tích hợp chặt chẽ trong cùng một file mã nguồn duy nhất',
          'Tách biệt hoàn toàn tầng giao diện (Frontend) và tầng logic/dữ liệu (Backend) qua API',
          'Không cần sử dụng CSS và HTML để render trang web',
          'Chỉ chạy được trên môi trường máy chủ nội bộ (Localhost)'
        ],
        dapAnDung: 1,
        giaiThich: 'Kiến trúc Headless tách rời hoàn toàn Frontend và Backend, giao tiếp độc lập thông qua HTTP/JSON.'
      },
      {
        id: 2,
        cauHoi: 'Để tải toàn bộ các commit mới từ remote repository về và tự động gộp vào nhánh hiện tại, ta dùng lệnh Git nào?',
        luaChon: [
          'git fetch origin',
          'git pull origin <branch>',
          'git commit -am "update"',
          'git merge --remote-only'
        ],
        dapAnDung: 1,
        giaiThich: 'Lệnh git pull kết hợp giữa git fetch và git merge vào nhánh hiện tại.'
      },
      {
        id: 3,
        cauHoi: 'Tại sao khi gửi request POST từ GitHub Pages sang Google Apps Script API cần dùng Content-Type: text/plain?',
        luaChon: [
          'Để tránh kích hoạt Preflight CORS (OPTIONS request) mà Google Apps Script không hỗ trợ',
          'Để dữ liệu được mã hóa bảo mật hơn định dạng JSON',
          'Vì Google Apps Script không thể đọc dữ liệu dạng văn bản',
          'Google Apps Script chỉ chấp nhận phương thức GET'
        ],
        dapAnDung: 0,
        giaiThich: 'Dùng text/plain biến yêu cầu thành Simple Request nên trình duyệt không gửi OPTIONS preflight.'
      },
      {
        id: 4,
        cauHoi: 'Lệnh Git nào sau đây giúp kiểm tra trạng thái các file đã thay đổi, đã stage hoặc untracked?',
        luaChon: [
          'git log --oneline',
          'git status',
          'git branch -a',
          'git show-branch'
        ],
        dapAnDung: 1,
        giaiThich: 'git status hiển thị trạng thái Working Tree và Staging Area.'
      },
      {
        id: 5,
        cauHoi: 'Kỹ thuật ScriptLock (LockService) trong Google Apps Script được áp dụng nhằm mục đích gì?',
        luaChon: [
          'Tăng tốc độ tải trang cho trình duyệt client',
          'Ngăn ngừa xung đột ghi đồng thời (Race Condition) khi nhiều sinh viên thao tác cùng lúc',
          'Khóa quyền chỉnh sửa file của chủ sở hữu Google Drive',
          'Tự động gửi email thông báo kết quả'
        ],
        dapAnDung: 1,
        giaiThich: 'LockService.getScriptLock() tạo khóa mutex độc quyền để bảo vệ toàn vẹn dữ liệu khi ghi đồng thời.'
      }
    ]
  });

  list.push({
    id: id2 + 1,
    session_id: 2,
    title: 'Ngân Hàng Trắc Nghiệm: Lập Trình Hướng Đối Tượng OOP C++',
    description: 'Tuyển tập các câu hỏi cốt lõi về 4 tính chất OOP, hàm ảo (virtual), nạp chồng toán tử và quản lý bộ nhớ C++.',
    duration_minutes: 20,
    status: 'open',
    exam_question_limit: 8,
    created_at: '2026-11-19T11:00:00.000Z',
    questions_json: [
      {
        id: 1,
        cauHoi: 'Tính chất nào trong OOP giúp gom dữ liệu và hàm xử lý vào trong một lớp, che giấu chi tiết nội bộ bằng private/protected?',
        luaChon: [
          'Tính kế thừa (Inheritance)',
          'Tính đóng gói (Encapsulation)',
          'Tính đa hình (Polymorphism)',
          'Tính trừu tượng (Abstraction)'
        ],
        dapAnDung: 1,
        giaiThich: 'Đóng gói (Encapsulation) gom thuộc tính và phương thức vào class và bảo vệ bằng access modifiers.'
      },
      {
        id: 2,
        cauHoi: 'Trong C++, từ khóa nào được sử dụng trước khai báo phương thức lớp cơ sở để kích hoạt liên kết động (Dynamic Binding)?',
        luaChon: ['friend', 'virtual', 'static', 'explicit'],
        dapAnDung: 1,
        giaiThich: 'Từ khóa virtual kích hoạt đa hình động (runtime polymorphism) trong C++.'
      },
      {
        id: 3,
        cauHoi: 'Một hàm thuần ảo (Pure Virtual Function) trong C++ được khai báo với cú pháp kết thúc nào sau đây?',
        luaChon: ['= null;', '= default;', '= 0;', '= void;'],
        dapAnDung: 2,
        giaiThich: 'Cú pháp virtual void foo() = 0; khai báo hàm thuần ảo trong lớp trừu tượng.'
      },
      {
        id: 4,
        cauHoi: 'Đặc điểm nào sau đây là ĐÚNG đối với hàm tạo (Constructor) trong C++?',
        luaChon: [
          'Có kiểu trả về là void',
          'Phải có tên trùng khớp với tên của Lớp (Class) và không có kiểu trả về',
          'Chỉ được phép khai báo duy nhất một hàm tạo trong một lớp',
          'Được gọi thủ công sau khi đối tượng đã tạo xong'
        ],
        dapAnDung: 1,
        giaiThich: 'Constructor trùng tên class, không có kiểu trả về và tự động chạy khi khởi tạo đối tượng.'
      },
      {
        id: 5,
        cauHoi: 'Hàm hủy (Destructor) trong C++ có ký tự đặc biệt nào đứng ngay trước tên của lớp?',
        luaChon: ['Dấu và (&)', 'Dấu sao (*)', 'Dấu ngã (~)', 'Dấu chấm than (!)'],
        dapAnDung: 2,
        giaiThich: 'Destructor bắt đầu bằng dấu ngã ~ trước tên lớp (ví dụ ~SinhVien()).'
      },
      {
        id: 6,
        cauHoi: 'Cơ chế friend (hàm bạn / lớp bạn) trong C++ mang lại đặc quyền nào?',
        luaChon: [
          'Tự động sao chép toàn bộ mã nguồn của lớp khác',
          'Cho phép hàm hoặc lớp bên ngoài truy cập trực tiếp vào các thành viên private và protected của lớp khai báo nó',
          'Ngăn chặn mọi lớp con kế thừa lại phương thức',
          'Tăng gấp đôi tốc độ xử lý vòng lặp'
        ],
        dapAnDung: 1,
        giaiThich: 'Khai báo friend cho phép truy cập dữ liệu private/protected của lớp.'
      },
      {
        id: 7,
        cauHoi: 'Trong biểu đồ lớp UML, quan hệ Composition (Hợp thành chặt chẽ) được biểu diễn bằng ký hiệu nào?',
        luaChon: [
          'Hình thoi rỗng (White diamond)',
          'Hình thoi tô đặc màu đen (Solid black diamond)',
          'Mũi tên nét đứt (Dashed arrow)',
          'Đường thẳng không có mũi tên'
        ],
        dapAnDung: 1,
        giaiThich: 'Composition dùng hình thoi tô đặc màu đen thể hiện quan hệ sống-chết theo vòng đời đối tượng cha.'
      },
      {
        id: 8,
        cauHoi: 'Để ngăn ngừa rò rỉ bộ nhớ khi hủy đối tượng con thông qua con trỏ lớp cơ sở, hàm hủy lớp cơ sở cần khai báo là gì?',
        luaChon: ['Hàm inline', 'Hàm static', 'Hàm virtual destructor', 'Hàm const'],
        dapAnDung: 2,
        giaiThich: 'Virtual destructor đảm bảo destructor của lớp con được gọi trước khi hủy lớp cha.'
      }
    ]
  });

  return list;
}

function buildCanonicalQuizResults(members, quizzes, openQuizId, openSessionId) {
  const memberMap = new Map(members.map(m => [m.mssv, m]));
  const quizMap = new Map(quizzes.map(q => [q.id, q]));

  const list = (SEED_QUIZ_RESULTS || []).map(r => {
    const mssv = cleanMssv(r.mssv);
    const qid = Number(r.quiz_id);
    const mem = memberMap.get(mssv);
    const quiz = quizMap.get(qid);
    return {
      id: Number(r.id),
      quiz_id: qid,
      session_id: r.session_id !== null && r.session_id !== undefined
        ? Number(r.session_id)
        : (quiz ? quiz.session_id : null),
      mssv,
      student_name: mem ? mem.full_name : '',
      score: Number(r.score) || 0,
      correct_count: Number(r.correct_count) || 0,
      total_count: Number(r.total_count) || 0,
      answers_json: (r.answers_json && typeof r.answers_json === 'object' && !Array.isArray(r.answers_json))
        ? { ...r.answers_json }
        : {},
      time_spent_seconds: Number(r.time_spent_seconds) || 0,
      is_official: r.is_official !== false,
      submitted_at: r.submitted_at || new Date().toISOString()
    };
  });

  const nextId = nextIntId(list);
  list.push(
    {
      id: nextId,
      quiz_id: openQuizId,
      session_id: openSessionId,
      mssv: '2351120015',
      student_name: 'Lê Hoàng Minh',
      score: 80,
      correct_count: 4,
      total_count: 5,
      answers_json: { 1: 1, 2: 1, 3: 0, 4: 1, 5: 0 },
      time_spent_seconds: 285,
      is_official: true,
      submitted_at: '2026-11-26T13:30:15.000Z'
    },
    {
      id: nextId + 1,
      quiz_id: openQuizId,
      session_id: openSessionId,
      mssv: '2251120002',
      student_name: 'Trần Thị Thu Trang',
      score: 100,
      correct_count: 5,
      total_count: 5,
      answers_json: { 1: 1, 2: 1, 3: 0, 4: 1, 5: 1 },
      time_spent_seconds: 210,
      is_official: true,
      submitted_at: '2026-11-26T13:25:40.000Z'
    },
    {
      id: nextId + 2,
      quiz_id: openQuizId,
      session_id: openSessionId,
      mssv: '2351120028',
      student_name: 'Phạm Phương Anh',
      score: 60,
      correct_count: 3,
      total_count: 5,
      answers_json: { 1: 1, 2: 0, 3: 0, 4: 1, 5: 0 },
      time_spent_seconds: 340,
      is_official: true,
      submitted_at: '2026-11-26T13:32:10.000Z'
    }
  );

  return list;
}

function buildCanonicalWallets(openQuizId, oopQuizId) {
  const seen = new Set();
  const list = [];

  for (const w of SEED_MEMBER_WALLETS || []) {
    const mssv = cleanMssv(w.mssv);
    if (!mssv || seen.has(mssv)) continue;
    seen.add(mssv);
    list.push({
      mssv,
      coins_balance: Number(w.coins_balance) || 0,
      streak_days: Number(w.streak_days) || 0,
      last_active_date: w.last_active_date || null,
      total_answered: Number(w.total_answered) || 0,
      total_correct: Number(w.total_correct) || 0,
      badges: Array.isArray(w.badges) ? [...w.badges] : [],
      wrong_q_ids: Array.isArray(w.wrong_q_ids) ? [...w.wrong_q_ids] : [],
      bookmarked_q_ids: Array.isArray(w.bookmarked_q_ids) ? [...w.bookmarked_q_ids] : [],
      claimed_quests: Array.isArray(w.claimed_quests) ? [...w.claimed_quests] : [],
      updated_at: w.updated_at || '2026-11-23T15:32:27.000Z'
    });
  }

  const demoWallets = [
    {
      mssv: '2251120001',
      coins_balance: 250,
      streak_days: 7,
      last_active_date: '2026-11-24',
      total_answered: 40,
      total_correct: 38,
      badges: ['STREAK_7', 'ACCURACY_80'],
      wrong_q_ids: [],
      bookmarked_q_ids: [`${oopQuizId}_2`],
      claimed_quests: [],
      updated_at: '2026-11-24T08:00:00.000Z'
    },
    {
      mssv: '2351120015',
      coins_balance: 180,
      streak_days: 5,
      last_active_date: '2026-11-24',
      total_answered: 48,
      total_correct: 42,
      badges: ['STREAK_3', 'ACCURACY_80', 'FAST_LEARNER'],
      wrong_q_ids: [`${openQuizId}_5`, `${oopQuizId}_7`],
      bookmarked_q_ids: [`${openQuizId}_3`, `${oopQuizId}_2`],
      claimed_quests: [],
      updated_at: '2026-11-24T08:00:00.000Z'
    },
    {
      mssv: '2251120002',
      coins_balance: 320,
      streak_days: 12,
      last_active_date: '2026-11-24',
      total_answered: 85,
      total_correct: 82,
      badges: ['STREAK_7', 'STREAK_3', 'PERFECT_SCORE', 'ACCURACY_80'],
      wrong_q_ids: [],
      bookmarked_q_ids: [`${oopQuizId}_8`],
      claimed_quests: [],
      updated_at: '2026-11-24T08:00:00.000Z'
    },
    {
      mssv: '2351120028',
      coins_balance: 150,
      streak_days: 3,
      last_active_date: '2026-11-23',
      total_answered: 24,
      total_correct: 19,
      badges: ['STREAK_3'],
      wrong_q_ids: [`${openQuizId}_2`],
      bookmarked_q_ids: [`${oopQuizId}_1`],
      claimed_quests: [],
      updated_at: '2026-11-23T08:00:00.000Z'
    },
    {
      mssv: '2451120033',
      coins_balance: 60,
      streak_days: 2,
      last_active_date: '2026-11-23',
      total_answered: 16,
      total_correct: 12,
      badges: ['FIRST_QUIZ'],
      wrong_q_ids: [`${openQuizId}_2`],
      bookmarked_q_ids: [`${oopQuizId}_1`],
      claimed_quests: [],
      updated_at: '2026-11-23T08:00:00.000Z'
    },
    {
      mssv: '2251120099',
      coins_balance: 0,
      streak_days: 0,
      last_active_date: null,
      total_answered: 0,
      total_correct: 0,
      badges: [],
      wrong_q_ids: [],
      bookmarked_q_ids: [],
      claimed_quests: [],
      updated_at: '2026-11-23T08:00:00.000Z'
    }
  ];

  for (const dw of demoWallets) {
    if (!seen.has(dw.mssv)) {
      seen.add(dw.mssv);
      list.push(dw);
    }
  }

  return list;
}

function buildCanonicalCoinTransactions() {
  return (SEED_COIN_TRANSACTIONS || []).map(tx => ({
    id: Number(tx.id),
    mssv: cleanMssv(tx.mssv),
    amount: Number(tx.amount) || 0,
    transaction_type: String(tx.transaction_type || 'ADMIN_ADJUST').trim(),
    reference_id: tx.reference_id ? String(tx.reference_id) : null,
    note: tx.note ? String(tx.note) : '',
    created_at: tx.created_at || new Date().toISOString()
  }));
}

function buildCanonicalMemberGifts() {
  const catalogMap = new Map(CANONICAL_GIFTS_CATALOG.map(g => [g.gift_id, g]));

  const list = (SEED_MEMBER_GIFTS || []).map(g => {
    const cat = catalogMap.get(g.gift_id) || {};
    return {
      id: Number(g.id),
      mssv: cleanMssv(g.mssv),
      gift_id: String(g.gift_id || 'BONUS_10PT').trim(),
      gift_name: cat.gift_name || String(g.gift_id || ''),
      gift_type: cat.gift_type || 'SCORE_BONUS',
      bonus_value: Number(cat.bonus_value) || 0,
      campaign_id: g.campaign_id ? String(g.campaign_id).trim() : (cat.campaign_id || null),
      claim_code: String(g.claim_code || '').trim(),
      status: normalizeGiftStatus(g.status, 'active'),
      claimed_at: g.claimed_at || new Date().toISOString(),
      used_at: g.used_at || null,
      applied_session_id: g.applied_session_id !== null && g.applied_session_id !== undefined
        ? Number(g.applied_session_id)
        : null
    };
  });

  const nextId = nextIntId(list);
  const bonus10 = catalogMap.get('BONUS_10PT');
  const deadline24 = catalogMap.get('DEADLINE_24H');

  list.push(
    {
      id: nextId,
      mssv: '2251120002',
      gift_id: 'BONUS_10PT',
      gift_name: bonus10.gift_name,
      gift_type: bonus10.gift_type,
      bonus_value: bonus10.bonus_value,
      campaign_id: 'OCT20',
      claim_code: 'ITC2010-7B1C2-888',
      status: 'active',
      claimed_at: '2026-10-20T08:00:00.000Z',
      used_at: null,
      applied_session_id: null
    },
    {
      id: nextId + 1,
      mssv: '2351120028',
      gift_id: 'DEADLINE_24H',
      gift_name: deadline24.gift_name,
      gift_type: deadline24.gift_type,
      bonus_value: deadline24.bonus_value,
      campaign_id: 'OCT20',
      claim_code: 'ITC2010-F3E8A-901',
      status: 'active',
      claimed_at: '2026-10-20T08:30:00.000Z',
      used_at: null,
      applied_session_id: null
    }
  );

  return list;
}

function buildCanonicalAbsenceRequests(members, openSessionId) {
  const memberMap = new Map(members.map(m => [m.mssv, m]));

  const list = (SEED_ABSENCE_REQUESTS || []).map(a => {
    const mssv = cleanMssv(a.mssv);
    const mem = memberMap.get(mssv);
    return {
      id: Number(a.id),
      session_id: Number(a.session_id),
      mssv,
      student_name: mem ? mem.full_name : '',
      student_email: mem ? (mem.email || '') : '',
      reason: String(a.reason || 'LY_DO_KHAC').trim(),
      details: String(a.details || ''),
      evidence_link: a.evidence_link ? String(a.evidence_link) : '',
      status: normalizeAbsenceStatus(a.status, 'pending'),
      feedback: a.feedback ? String(a.feedback) : '',
      reviewer_mssv: a.reviewer_mssv ? cleanMssv(a.reviewer_mssv) : null,
      submitted_at: a.submitted_at || new Date().toISOString(),
      reviewed_at: a.reviewed_at || null
    };
  });

  const nextId = nextIntId(list);
  list.push(
    {
      id: nextId,
      session_id: openSessionId,
      mssv: '2251120002',
      student_name: 'Trần Thị Thu Trang',
      student_email: 'thutrang.cntt@gmail.com',
      reason: 'TRUNG_LICH_HOC',
      details: 'Em bị trùng lịch thi vấn đáp môn Kiến trúc máy tính tại giảng đường A1.',
      evidence_link: 'https://drive.google.com/file/d/mock-lich-thi/view',
      status: 'approved',
      feedback: 'Đã duyệt nghỉ có phép. Trang nhớ xem lại slide và làm bài tập nhé!',
      reviewer_mssv: '2251120001',
      submitted_at: '2026-11-25T07:00:00.000Z',
      reviewed_at: '2026-11-25T09:30:00.000Z'
    },
    {
      id: nextId + 1,
      session_id: openSessionId,
      mssv: '2351120028',
      student_name: 'Phạm Phương Anh',
      student_email: 'phuonganh.cntt@gmail.com',
      reason: 'LY_DO_SUC_KHOE',
      details: 'Em bị sốt cần nghỉ ngơi, xin phép vắng mặt buổi sinh hoạt.',
      evidence_link: '',
      status: 'pending',
      feedback: '',
      reviewer_mssv: null,
      submitted_at: '2026-11-26T05:30:00.000Z',
      reviewed_at: null
    }
  );

  return list;
}

/**
 * Gắn các alias camelCase (enumerable getter/setter) trỏ trực tiếp tới mảng snake_case chuẩn
 * để đảm bảo mọi truy cập/cập nhật dù qua tên chuẩn hay alias đều đồng bộ tuyệt đối.
 */
function attachCollectionAliases(target) {
  const aliasPairs = [
    ['attendance', 'attendance_sessions'],
    ['sessionAttendees', 'session_attendees'],
    ['memberWallets', 'member_wallets'],
    ['coinTransactions', 'coin_transactions'],
    ['memberGifts', 'member_gifts'],
    ['quizResults', 'quiz_results'],
    ['absences', 'absence_requests']
  ];

  for (const [aliasKey, canonicalKey] of aliasPairs) {
    Object.defineProperty(target, aliasKey, {
      enumerable: true,
      configurable: true,
      get() {
        return this[canonicalKey];
      },
      set(val) {
        this[canonicalKey] = Array.isArray(val) ? val : [];
      }
    });
  }
  return target;
}

function createInitialMockData() {
  const members = buildCanonicalMembers();
  const attendance_sessions = buildCanonicalSessions();
  const openSessionId = attendance_sessions[attendance_sessions.length - 1].id;
  const session_attendees = buildCanonicalSessionAttendees(openSessionId);
  const tasks = buildCanonicalTasks(openSessionId);
  const openTaskId = tasks.find(t => t.session_id === openSessionId)?.id || 2;
  const submissions = buildCanonicalSubmissions(members, tasks, openTaskId);
  const documents = buildCanonicalDocuments();
  const quizzes = buildCanonicalQuizzes(openSessionId);
  const openQuizId = quizzes.find(q => q.session_id === openSessionId)?.id || 2;
  const oopQuizId = quizzes[quizzes.length - 1].id;
  const quiz_results = buildCanonicalQuizResults(members, quizzes, openQuizId, openSessionId);
  const member_wallets = buildCanonicalWallets(openQuizId, oopQuizId);
  const coin_transactions = buildCanonicalCoinTransactions();
  const member_gifts = buildCanonicalMemberGifts();
  const absence_requests = buildCanonicalAbsenceRequests(members, openSessionId);

  const root = {
    _schema_version: MOCK_SCHEMA_VERSION,
    members,
    attendance_sessions,
    session_attendees,
    tasks,
    submissions,
    documents,
    quizzes,
    quiz_results,
    member_wallets,
    coin_transactions,
    member_gifts,
    absence_requests,
    campaigns: JSON.parse(JSON.stringify(CANONICAL_CAMPAIGNS)),
    gifts_catalog: JSON.parse(JSON.stringify(CANONICAL_GIFTS_CATALOG)),
    last_email_dispatch: null
  };

  return attachCollectionAliases(root);
}

export const INITIAL_MOCK_DATA = createInitialMockData();

// ====================================================================
// 3. QUẢN LÝ STATE MOCK TRONG LOCALSTORAGE (PERSISTENCE)
// ====================================================================

function buildSerializableSnapshot(state) {
  return {
    _schema_version: MOCK_SCHEMA_VERSION,
    members: Array.isArray(state.members) ? state.members : [],
    attendance_sessions: Array.isArray(state.attendance_sessions) ? state.attendance_sessions : [],
    session_attendees: Array.isArray(state.session_attendees) ? state.session_attendees : [],
    tasks: Array.isArray(state.tasks) ? state.tasks : [],
    submissions: Array.isArray(state.submissions) ? state.submissions : [],
    documents: Array.isArray(state.documents) ? state.documents : [],
    quizzes: Array.isArray(state.quizzes) ? state.quizzes : [],
    quiz_results: Array.isArray(state.quiz_results) ? state.quiz_results : [],
    realtime_quiz_rooms: Array.isArray(state.realtime_quiz_rooms) ? state.realtime_quiz_rooms : [],
    realtime_quiz_answers: Array.isArray(state.realtime_quiz_answers) ? state.realtime_quiz_answers : [],
    member_wallets: Array.isArray(state.member_wallets) ? state.member_wallets : [],
    coin_transactions: Array.isArray(state.coin_transactions) ? state.coin_transactions : [],
    member_gifts: Array.isArray(state.member_gifts) ? state.member_gifts : [],
    absence_requests: Array.isArray(state.absence_requests) ? state.absence_requests : [],
    campaigns: Array.isArray(state.campaigns) ? state.campaigns : [],
    gifts_catalog: Array.isArray(state.gifts_catalog) ? state.gifts_catalog : [],
    last_email_dispatch: state.last_email_dispatch || null
  };
}

export function getLocalMockState() {
  const saved = storageGet(MOCK_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed._schema_version === MOCK_SCHEMA_VERSION && Array.isArray(parsed.members)) {
        const snapshot = buildSerializableSnapshot({
          ...createInitialMockData(),
          ...parsed
        });
        return attachCollectionAliases(snapshot);
      }
    } catch (e) {
      console.warn('[MockData] Lỗi parse mock store, khởi tạo lại chuẩn v2.2:', e);
    }
  }

  const fresh = buildSerializableSnapshot(INITIAL_MOCK_DATA);
  storageSet(MOCK_STORAGE_KEY, JSON.stringify(fresh));
  return attachCollectionAliases(JSON.parse(JSON.stringify(fresh)));
}

export function saveLocalMockState(state) {
  const snapshot = buildSerializableSnapshot(state);
  storageSet(MOCK_STORAGE_KEY, JSON.stringify(snapshot));
}

// ====================================================================
// 4. CÁC HÀM LÀM GIÀU QUAN HỆ (RELATIONAL ENRICHMENT & ATOMIC HELPERS)
// ====================================================================

function enrichSession(state, session) {
  if (!session) return null;
  const attendees = (state.session_attendees || []).filter(a => eqId(a.session_id, session.id));
  const sessionTasks = (state.tasks || []).filter(t => eqId(t.session_id, session.id));
  return {
    id: session.id,
    title: session.title,
    pin_code: session.pin_code || '',
    is_open: Boolean(session.is_open),
    session_date: session.session_date || '',
    description: session.description || '',
    drive_folder_id: session.drive_folder_id || '',
    category_tag: session.category_tag || 'GENERAL',
    location: session.location || '',
    created_at: session.created_at || '',
    session_attendees: attendees.map(a => ({
      session_id: a.session_id,
      mssv: a.mssv,
      checkin_at: a.checkin_at,
      method: a.method,
      note: a.note || ''
    })),
    tasks: sessionTasks.map(t => ({ ...t, is_open: Boolean(t.is_open) }))
  };
}

function enrichSubmission(state, sub) {
  if (!sub) return null;
  const mem = (state.members || []).find(m => m.mssv === cleanMssv(sub.mssv));
  const task = (state.tasks || []).find(t => eqId(t.id, sub.task_id));
  return {
    id: sub.id,
    task_id: sub.task_id,
    mssv: cleanMssv(sub.mssv),
    student_name: sub.student_name || (mem ? mem.full_name : ''),
    student_email: sub.student_email || (mem ? (mem.email || '') : ''),
    task_title: sub.task_title || (task ? task.title : ''),
    file_name: sub.file_name || '',
    drive_file_id: sub.drive_file_id || '',
    submitted_at: sub.submitted_at || '',
    submission_count: Number(sub.submission_count) || 1,
    status: normalizeReviewStatus(sub.status, 'pending'),
    feedback: sub.feedback || ''
  };
}

function enrichAbsence(state, abs) {
  if (!abs) return null;
  const mem = (state.members || []).find(m => m.mssv === cleanMssv(abs.mssv));
  return {
    id: abs.id,
    session_id: abs.session_id,
    mssv: cleanMssv(abs.mssv),
    student_name: abs.student_name || (mem ? mem.full_name : ''),
    student_email: abs.student_email || (mem ? (mem.email || '') : ''),
    reason: abs.reason || '',
    details: abs.details || '',
    evidence_link: abs.evidence_link || '',
    status: normalizeAbsenceStatus(abs.status, 'pending'),
    feedback: abs.feedback || '',
    reviewer_mssv: abs.reviewer_mssv || null,
    submitted_at: abs.submitted_at || '',
    reviewed_at: abs.reviewed_at || null
  };
}

function enrichQuizResult(state, res, fallbackQuiz = null) {
  if (!res) return null;
  const mem = (state.members || []).find(m => m.mssv === cleanMssv(res.mssv));
  const quiz = fallbackQuiz || (state.quizzes || []).find(q => eqId(q.id, res.quiz_id));
  return {
    id: res.id,
    quiz_id: res.quiz_id,
    session_id: res.session_id ?? (quiz ? quiz.session_id : null),
    mssv: cleanMssv(res.mssv),
    student_name: res.student_name || (mem ? mem.full_name : ''),
    score: Number(res.score) || 0,
    correct_count: Number(res.correct_count) || 0,
    total_count: Number(res.total_count) || 0,
    answers_json: (res.answers_json && typeof res.answers_json === 'object' && !Array.isArray(res.answers_json))
      ? { ...res.answers_json }
      : {},
    time_spent_seconds: Number(res.time_spent_seconds) || 0,
    is_official: res.is_official !== false,
    submitted_at: res.submitted_at || ''
  };
}

function enrichGift(state, gift) {
  if (!gift) return null;
  const cat = (state.gifts_catalog || []).find(c => c.gift_id === gift.gift_id) || {};
  return {
    id: gift.id,
    mssv: cleanMssv(gift.mssv),
    gift_id: gift.gift_id,
    gift_name: gift.gift_name || cat.gift_name || gift.gift_id,
    gift_type: gift.gift_type || cat.gift_type || 'SCORE_BONUS',
    bonus_value: gift.bonus_value !== undefined ? Number(gift.bonus_value) : (Number(cat.bonus_value) || 0),
    campaign_id: gift.campaign_id ?? cat.campaign_id ?? null,
    claim_code: gift.claim_code,
    status: normalizeGiftStatus(gift.status, 'active'),
    claimed_at: gift.claimed_at || '',
    used_at: gift.used_at || null,
    applied_session_id: gift.applied_session_id ?? null
  };
}

function ensureWallet(state, rawMssv) {
  const mssv = cleanMssv(rawMssv);
  let wallet = (state.member_wallets || []).find(w => cleanMssv(w.mssv) === mssv);
  if (!wallet) {
    wallet = {
      mssv,
      coins_balance: 0,
      streak_days: 0,
      last_active_date: todayIsoDate(),
      total_answered: 0,
      total_correct: 0,
      badges: [],
      wrong_q_ids: [],
      bookmarked_q_ids: [],
      claimed_quests: [],
      updated_at: new Date().toISOString()
    };
    state.member_wallets.push(wallet);
  }
  // Chuẩn hóa mảng an toàn nếu bên ngoài nạp object thiếu trường
  if (!Array.isArray(wallet.badges)) wallet.badges = [];
  if (!Array.isArray(wallet.wrong_q_ids)) wallet.wrong_q_ids = [];
  if (!Array.isArray(wallet.bookmarked_q_ids)) wallet.bookmarked_q_ids = [];
  if (!Array.isArray(wallet.claimed_quests)) wallet.claimed_quests = [];
  if (wallet.coins_balance === undefined || wallet.coins_balance === null) wallet.coins_balance = 0;
  return wallet;
}

function recordCoinAdjustment(state, rawMssv, amount, transactionType, referenceId, note) {
  const mssv = cleanMssv(rawMssv);
  const delta = Number(amount) || 0;
  const wallet = ensureWallet(state, mssv);
  const previousBalance = Number(wallet.coins_balance) || 0;
  const newBalance = previousBalance + delta;

  if (newBalance < 0) {
    return {
      success: false,
      errorCode: 'INSUFFICIENT_COINS',
      message: `Số dư xu (${previousBalance} xu) không đủ để thực hiện giao dịch (${delta} xu)!`
    };
  }

  wallet.coins_balance = newBalance;
  wallet.updated_at = new Date().toISOString();

  const tx = {
    id: nextIntId(state.coin_transactions),
    mssv,
    amount: delta,
    transaction_type: String(transactionType || 'ADMIN_ADJUST').trim(),
    reference_id: referenceId !== null && referenceId !== undefined ? String(referenceId) : null,
    note: String(note || ''),
    created_at: new Date().toISOString()
  };
  state.coin_transactions.unshift(tx);

  return {
    success: true,
    wallet,
    transaction: tx,
    previous_balance: previousBalance,
    new_balance: newBalance
  };
}

function buildCanonicalUser(member) {
  return {
    mssv: member.mssv,
    full_name: member.full_name,
    email: member.email || '',
    class_name: member.class_name || '',
    department: member.department || 'Ban Học Thuật',
    role: normalizeRole(member.role),
    is_active: member.is_active !== false,
    gender: normalizeGender(member.gender),
    joined_at: member.joined_at || ''
  };
}

function buildBootstrapPayload(state, mssv, role) {
  const isAdmin = normalizeRole(role) === 'admin';
  const cleanUserMssv = cleanMssv(mssv);

  return {
    tasks: (state.tasks || []).map(t => ({ ...t, is_open: Boolean(t.is_open) })),
    attendance: (state.attendance_sessions || []).map(s => enrichSession(state, s)),
    docs: (state.documents || []).map(d => ({ ...d })),
    submissions: (isAdmin
      ? (state.submissions || [])
      : (state.submissions || []).filter(s => cleanMssv(s.mssv) === cleanUserMssv)
    ).map(s => enrichSubmission(state, s)),
    absences: (isAdmin
      ? (state.absence_requests || [])
      : (state.absence_requests || []).filter(a => cleanMssv(a.mssv) === cleanUserMssv && a.status !== 'cancelled')
    ).map(a => enrichAbsence(state, a)),
    members: isAdmin ? (state.members || []).map(m => ({ ...m })) : [],
    activeCampaign: (state.campaigns || []).find(c => c.is_active) || null
  };
}

// ====================================================================
// 5. BỘ ĐỊNH TUYẾN GIẢ LẬP API (MOCK API HANDLER - SUPABASE V2.2)
// ====================================================================

export async function handleMockAction(action, payload) {
  // Giả lập độ trễ mạng nhẹ cho trải nghiệm chân thực
  await new Promise(resolve => setTimeout(resolve, 40));

  const state = getLocalMockState();
  const data = (typeof payload === 'object' && payload !== null) ? payload : { raw: payload };

  switch (action) {
    // ------------------------------------------------------------------
    // 0. HEALTH CHECK & UTILITY
    // ------------------------------------------------------------------
    case 'ping':
      return {
        success: true,
        message: 'Mock API Server đang phản hồi tốt (Local Dev Mode v2.2)!',
        server_time: new Date().toISOString(),
        is_mock: true
      };

    case 'createAttendanceSessionDriveFolders': {
      const code = String(data.session_code || data.sessionCode || 'SESSION').trim();
      const slideFolderId = `1MockSlide_${code}`.slice(0, 64);
      const taskFolderId = `1MockTask_${code}`.slice(0, 64);
      return {
        success: true,
        slide_folder_id: slideFolderId,
        slide_folder_url: `https://drive.google.com/drive/folders/${slideFolderId}`,
        task_folder_id: taskFolderId,
        task_folder_url: `https://drive.google.com/drive/folders/${taskFolderId}`,
        message: 'Đã tạo cây thư mục Drive giả lập thành công!'
      };
    }

    case 'exportAllSheetsData':
      return {
        success: true,
        message: 'Đã xuất bản sao lưu giả lập thành công!',
        data: buildSerializableSnapshot(state)
      };

    // ------------------------------------------------------------------
    // 1. AUTH & BOOTSTRAP
    // ------------------------------------------------------------------
    case 'getAuthStatus': {
      const token = String(data.token || storageGet('bht_token') || '').trim();
      const tokenMatch = token.match(/^(?:MOCK_TOKEN_|DEV_BYPASS_TOKEN_|DEV_TOKEN_ADMIN_)(.+)$/);

      if (tokenMatch) {
        const targetMssv = cleanMssv(tokenMatch[1]);
        const member = state.members.find(m => m.mssv === targetMssv);
        if (member) {
          if (!member.is_active) {
            return {
              status: 'BLOCKED',
              message: 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive)!'
            };
          }
          const includeBootstrap = data.include_bootstrap === true || data.includeBootstrap === true || data.bootstrap === true;
          const bootstrapData = includeBootstrap ? buildBootstrapPayload(state, member.mssv, member.role) : null;
          return {
            status: 'AUTHENTICATED',
            user: buildCanonicalUser(member),
            bootstrapData
          };
        }
      }

      const rawCached = data.cached_mssv || data.cachedMssv || data.mssv || data.MSSV || (typeof payload === 'string' ? payload : '');
      const cleanCachedMssv = cleanMssv(rawCached);
      if (cleanCachedMssv) {
        const member = state.members.find(m => m.mssv === cleanCachedMssv);
        if (member) {
          if (!member.is_active) {
            return {
              status: 'BLOCKED',
              message: 'Tài khoản của bạn đang ở trạng thái Tạm khóa (Inactive)!'
            };
          }
          return {
            status: 'PROMPT_MSSV',
            suggested_mssv: cleanCachedMssv,
            message: 'Vui lòng xác thực mã OTP để bắt đầu phiên làm việc mới an toàn.'
          };
        }
      }

      return {
        status: 'PROMPT_MSSV',
        message: 'Chào mừng bạn đến với Cổng Ban Học Thuật. Vui lòng nhập Mã số sinh viên (MSSV) để đăng nhập!'
      };
    }

    case 'getAppInitData': {
      const currentMssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const currentRole = String(data.role || data.Role || storageGet('bht_role') || 'member').trim().toLowerCase();
      return {
        success: true,
        data: buildBootstrapPayload(state, currentMssv, currentRole)
      };
    }

    case 'lookupLoginMember': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      if (!mssv) return { success: true, data: { found: false } };
      const member = state.members.find(m => m.mssv === mssv);
      if (!member) return { success: true, data: { found: false } };
      const email = String(member.email || '').trim().toLowerCase();
      const atIdx = email.indexOf('@');
      const emailMasked = atIdx > 2
        ? email.slice(0, 2) + '***' + email.slice(atIdx)
        : (atIdx > 0 ? '***' + email.slice(atIdx) : '');
      return {
        success: true,
        data: {
          found: true,
          mssv: member.mssv,
          full_name: member.full_name || '',
          is_active: member.is_active !== false,
          has_email: Boolean(email && atIdx > 0),
          email_masked: emailMasked
        }
      };
    }

    case 'requestLoginOtp': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const inputEmail = String(data.email || data.Email || '').trim();
      const member = state.members.find(m => m.mssv === mssv);
      if (!member) {
        return { success: false, message: `Mã sinh viên "${mssv}" không nằm trong danh sách Ban!` };
      }
      if (!member.is_active) {
        return { success: false, message: 'Tài khoản đang tạm khóa!' };
      }
      if (!member.email && !inputEmail) {
        return {
          success: false,
          needEmailInput: true,
          need_email_input: true,
          message: 'Lần đầu đăng nhập, vui lòng nhập Gmail để nhận mã OTP!'
        };
      }
      if (!member.email && inputEmail) {
        member.email = inputEmail;
        saveLocalMockState(state);
      }
      const rawEmail = member.email || inputEmail || 'mock***@gmail.com';
      const masked = rawEmail.includes('@') ? rawEmail.replace(/(.{2})(.*)(@.*)/, '$1***$3') : rawEmail;
      return {
        success: true,
        message: 'Đã gửi mã OTP (Dev/Mock: nhập 888888 hoặc 123456)',
        emailMasked: masked,
        email_masked: masked,
        mssv,
        needEmailInput: false,
        need_email_input: false
      };
    }

    case 'verifyLoginOtp': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const otp = String(data.otp || '').trim();
      const member = state.members.find(m => m.mssv === mssv);
      if (!member) {
        return { success: false, message: 'Không tìm thấy thông tin sinh viên!' };
      }
      if (!member.is_active) {
        return { success: false, message: 'Tài khoản đang tạm khóa!' };
      }
      const isDevBypass = otp === '888888';
      const isValidMockOtp = isDevBypass || otp === '123456' || /^\d{6}$/.test(otp);
      if (!isValidMockOtp) {
        return { success: false, message: 'Mã OTP không đúng! (Gợi ý Dev/Mock: nhập 888888 hoặc 123456)' };
      }
      const token = (isDevBypass ? 'DEV_BYPASS_TOKEN_' : 'MOCK_TOKEN_') + member.mssv;
      return {
        success: true,
        message: isDevBypass
          ? 'Đăng nhập thành công qua mã Dev Bypass OTP (888888)!'
          : 'Xác thực OTP thành công!',
        token,
        user: buildCanonicalUser(member)
      };
    }

    case 'logoutUser':
      return { success: true, message: 'Đã đăng xuất phiên mock thành công!' };

    // ------------------------------------------------------------------
    // 2. MEMBERS
    // ------------------------------------------------------------------
    case 'getAllMembers': {
      const walletMap = new Map((state.member_wallets || []).map(w => [cleanMssv(w.mssv), w]));
      const enrichedMembers = (state.members || []).map(m => {
        const w = walletMap.get(m.mssv);
        return {
          ...m,
          coins_balance: w ? (Number(w.coins_balance) || 0) : 0
        };
      });
      return { success: true, data: enrichedMembers };
    }

    case 'addMember': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      if (!mssv) {
        return { success: false, message: 'MSSV không được để trống!' };
      }
      if (state.members.some(m => m.mssv === mssv)) {
        return { success: false, message: `MSSV ${mssv} đã tồn tại!` };
      }
      const newMem = {
        mssv,
        full_name: String(data.full_name || data.hoTen || data.HoTen || data.name || '').trim(),
        email: (data.email || data.Email) ? String(data.email || data.Email).trim() : null,
        class_name: String(data.class_name || data.lop || data.Lop || data['Lớp'] || '').trim(),
        department: String(data.department || data.ban || data.Ban || 'Ban Học Thuật').trim(),
        role: normalizeRole(data.role || data.Role),
        is_active: data.is_active !== undefined ? Boolean(data.is_active) : true,
        gender: normalizeGender(data.gender || data.sex || data.Sex || data.gioiTinh),
        joined_at: String(data.joined_at || todayIsoDate()).trim()
      };
      state.members.unshift(newMem);
      ensureWallet(state, mssv);
      saveLocalMockState(state);
      return {
        success: true,
        message: `Đã thêm thành viên ${newMem.full_name} thành công!`,
        data: newMem
      };
    }

    case 'updateMember': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const member = state.members.find(m => m.mssv === mssv);
      if (!member) {
        return { success: false, message: 'Không tìm thấy thành viên cần cập nhật!' };
      }
      const nextName = data.full_name ?? data.hoTen ?? data.HoTen;
      if (nextName !== undefined) member.full_name = String(nextName).trim();
      const nextEmail = data.email ?? data.Email;
      if (nextEmail !== undefined) member.email = nextEmail ? String(nextEmail).trim() : null;
      const nextClass = data.class_name ?? data.lop ?? data.Lop ?? data['Lớp'];
      if (nextClass !== undefined) member.class_name = String(nextClass).trim();
      const nextDept = data.department ?? data.ban ?? data.Ban;
      if (nextDept !== undefined) member.department = String(nextDept).trim();
      if (data.role !== undefined || data.Role !== undefined) {
        member.role = normalizeRole(data.role ?? data.Role);
      }
      if (data.gender !== undefined || data.sex !== undefined || data.Sex !== undefined || data.gioiTinh !== undefined) {
        member.gender = normalizeGender(data.gender ?? data.sex ?? data.Sex ?? data.gioiTinh);
      }
      if (data.is_active !== undefined || data.isActive !== undefined || data.trangThai !== undefined || data.status !== undefined) {
        const rawActive = data.is_active ?? data.isActive ?? data.trangThai ?? data.status;
        member.is_active = parseBooleanOpen(rawActive, member.is_active);
      }
      saveLocalMockState(state);
      return {
        success: true,
        message: `Đã cập nhật thành viên ${member.full_name} thành công!`,
        data: { ...member }
      };
    }

    case 'toggleMemberStatus': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const member = state.members.find(m => m.mssv === mssv);
      if (!member) {
        return { success: false, message: 'Không tìm thấy thành viên!' };
      }
      const explicit = data.is_active ?? data.isActive ?? data.status ?? data.newStatus;
      if (explicit !== undefined) {
        member.is_active = parseBooleanOpen(explicit, !member.is_active);
      } else {
        member.is_active = !member.is_active;
      }
      saveLocalMockState(state);
      return {
        success: true,
        message: `Đã ${member.is_active ? 'kích hoạt' : 'tạm khóa'} thành viên ${mssv}!`,
        data: { mssv: member.mssv, is_active: member.is_active }
      };
    }

    case 'resetMemberEmail': {
      const mssv = cleanMssv(data.mssv || data.MSSV || (typeof payload === 'string' ? payload : ''));
      const member = state.members.find(m => m.mssv === mssv);
      if (!member) {
        return { success: false, message: 'Không tìm thấy thành viên!' };
      }
      member.email = null;
      saveLocalMockState(state);
      return {
        success: true,
        message: `Đã đặt lại (reset) liên kết Email cho ${mssv}!`,
        data: { ...member }
      };
    }

    // ------------------------------------------------------------------
    // 3. ATTENDANCE SESSIONS & CHECK-IN
    // ------------------------------------------------------------------
    case 'getAttendanceSessions': {
      const list = (state.attendance_sessions || []).map(s => enrichSession(state, s));
      return { success: true, data: list };
    }

    case 'getSessionAttendees': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const list = (sid !== '' && sid !== null)
        ? (state.session_attendees || []).filter(a => eqId(a.session_id, sid))
        : (state.session_attendees || []);
      return {
        success: true,
        data: list.map(a => ({
          session_id: a.session_id,
          mssv: a.mssv,
          checkin_at: a.checkin_at,
          method: a.method,
          note: a.note || ''
        }))
      };
    }

    case 'createAttendanceSession': {
      const title = String(data.title || data.tenBuoiHop || data.TenBuoiHop || '').trim();
      if (!title) {
        return { success: false, message: 'Tiêu đề buổi học không được để trống!' };
      }
      const newId = nextIntId(state.attendance_sessions);
      const pinCode = String(
        data.pin_code ?? data.maPin ?? data.MaPin ?? Math.floor(100000 + Math.random() * 900000)
      ).trim();
      const rawDate = data.session_date || data.ngayDienRa || data.NgayDienRa || new Date().toISOString();
      const rawDrive = data.drive_folder_id ?? data.linkTaiLieu ?? data.LinkTaiLieu ?? '';

      const newSession = {
        id: newId,
        title,
        pin_code: pinCode,
        is_open: data.is_open !== undefined ? Boolean(data.is_open) : true,
        session_date: String(rawDate),
        description: String(data.description ?? data.noiDungChuyenDe ?? data.NoiDungChuyenDe ?? '').trim(),
        drive_folder_id: extractDriveId(rawDrive),
        category_tag: String(data.category_tag || data.tagChuyenDe || data.TagChuyenDe || 'GENERAL').trim(),
        location: String(data.location || data.phongHoc || data.room || data.PhongHoc || 'Phòng Lab 02 - Tầng 3 Nhà A3').trim(),
        created_at: new Date().toISOString()
      };
      state.attendance_sessions.unshift(newSession);

      let attachedTask = null;
      const taskTitle = data.task_title || data.taskTitle || (data.baiTap && (data.baiTap.title || data.baiTap.tieuDe));
      if (taskTitle) {
        const taskId = nextIntId(state.tasks);
        attachedTask = {
          id: taskId,
          session_id: newId,
          title: String(taskTitle).trim(),
          description: String(data.task_description ?? data.taskDesc ?? (data.baiTap && (data.baiTap.description || data.baiTap.moTa)) ?? '').trim(),
          assignee_type: String(data.task_assignee || data.taskAssignee || (data.baiTap && (data.baiTap.assignee_type || data.baiTap.nguoiNhan)) || 'ALL').trim(),
          deadline: data.task_deadline || data.taskDeadline || (data.baiTap && data.baiTap.deadline) || rawDate,
          folder_id: `1MockTaskFolder_${taskId}`,
          is_open: true,
          created_at: new Date().toISOString()
        };
        state.tasks.unshift(attachedTask);
      }

      saveLocalMockState(state);
      return {
        success: true,
        id: newId,
        session_id: newId,
        message: `Đã tạo buổi sinh hoạt "${newSession.title}"!` + (attachedTask ? ' (Kèm bài tập)' : ''),
        data: enrichSession(state, newSession),
        task: attachedTask
      };
    }

    case 'updateAttendanceSession':
    case 'updateAttendanceTopic': {
      const sid = data.id ?? data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const session = state.attendance_sessions.find(s => eqId(s.id, sid));
      if (!session) {
        return { success: false, message: 'Không tìm thấy buổi sinh hoạt!' };
      }

      const nextTitle = data.title ?? data.tenBuoiHop ?? data.TenBuoiHop;
      if (nextTitle !== undefined && String(nextTitle).trim()) session.title = String(nextTitle).trim();
      const nextDate = data.session_date ?? data.ngayDienRa ?? data.NgayDienRa;
      if (nextDate !== undefined) session.session_date = String(nextDate).trim();
      const nextTag = data.category_tag ?? data.tagChuyenDe ?? data.TagChuyenDe;
      if (nextTag !== undefined) session.category_tag = String(nextTag).trim();
      const nextLoc = data.location ?? data.phongHoc ?? data.room ?? data.PhongHoc;
      if (nextLoc !== undefined) session.location = String(nextLoc).trim();
      const nextDesc = data.description ?? data.noiDungChuyenDe ?? data.NoiDungChuyenDe;
      if (nextDesc !== undefined) session.description = String(nextDesc).trim();
      const nextDrive = data.drive_folder_id ?? data.linkTaiLieu ?? data.LinkTaiLieu;
      if (nextDrive !== undefined) session.drive_folder_id = extractDriveId(nextDrive);
      const nextPin = data.pin_code ?? data.maPin ?? data.MaPin;
      if (nextPin !== undefined && String(nextPin).trim()) session.pin_code = String(nextPin).trim();
      const nextOpen = data.is_open ?? data.isOpen ?? data.trangThai ?? data.TrangThai ?? data.status;
      if (nextOpen !== undefined) session.is_open = parseBooleanOpen(nextOpen, session.is_open);

      saveLocalMockState(state);
      return {
        success: true,
        message: action === 'updateAttendanceTopic'
          ? 'Đã cập nhật nội dung chuyên đề thành công!'
          : `Đã cập nhật buổi học "${session.title}" thành công!`,
        data: enrichSession(state, session)
      };
    }

    case 'deleteAttendanceSession': {
      const sid = data.id ?? data.session_id ?? data.sessionId ?? data.SessionID ?? data.targetId ?? '';
      const idx = state.attendance_sessions.findIndex(s => eqId(s.id, sid));
      if (idx === -1) {
        return { success: false, message: 'Không tìm thấy buổi sinh hoạt để xóa!' };
      }
      const deleted = state.attendance_sessions.splice(idx, 1)[0];
      state.session_attendees = state.session_attendees.filter(a => !eqId(a.session_id, deleted.id));
      state.absence_requests = state.absence_requests.filter(a => !eqId(a.session_id, deleted.id));
      state.tasks = state.tasks.filter(t => !eqId(t.session_id, deleted.id));
      saveLocalMockState(state);
      return {
        success: true,
        id: deleted.id,
        message: `Đã xóa buổi sinh hoạt "${deleted.title}"!`
      };
    }

    case 'toggleAttendanceSession': {
      const sid = data.id ?? data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const session = state.attendance_sessions.find(s => eqId(s.id, sid));
      if (!session) {
        return { success: false, message: 'Không tìm thấy buổi sinh hoạt!' };
      }
      const rawTarget = data.is_open ?? data.isOpen ?? data.target_status ?? data.targetStatus ?? data.status;
      session.is_open = rawTarget !== undefined ? parseBooleanOpen(rawTarget, !session.is_open) : !session.is_open;
      saveLocalMockState(state);
      return {
        success: true,
        id: session.id,
        is_open: session.is_open,
        data: enrichSession(state, session),
        message: session.is_open ? 'Đã mở điểm danh!' : 'Đã đóng điểm danh!'
      };
    }

    case 'checkInAttendance':
    case 'record_session_checkin':
    case 'recordSessionCheckin': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? data.id ?? data.p_session_id ?? '';
      const pin = String(data.pin_code || data.pinCode || data.pin || data.maPin || data.MaPin || data.p_pin || '').trim();
      const mssv = cleanMssv(data.mssv || data.MSSV || data.p_mssv || storageGet('bht_mssv'));
      const method = normalizeCheckinMethod(data.method || data.p_method, 'pin');
      const note = String(data.note || data.p_note || '').trim();

      if (!mssv) {
        return { success: false, errorCode: 'MISSING_MSSV', message: 'Thiếu mã sinh viên điểm danh!' };
      }

      let session = null;
      if (sid !== '' && sid !== null) {
        session = state.attendance_sessions.find(s => eqId(s.id, sid));
      } else if (pin) {
        session = state.attendance_sessions.find(s => s.is_open && String(s.pin_code || '').trim() === pin);
      }

      if (!session) {
        return { success: false, errorCode: 'INVALID_PIN', message: 'Mã PIN không đúng hoặc phiên điểm danh đã đóng!' };
      }
      if (!session.is_open && method !== 'admin_manual') {
        return { success: false, errorCode: 'SESSION_CLOSED', message: 'Phiên điểm danh hiện đang đóng!' };
      }
      if (method === 'pin' && session.pin_code && pin !== String(session.pin_code).trim()) {
        return { success: false, errorCode: 'INVALID_PIN', message: 'Mã PIN điểm danh không chính xác!' };
      }

      const already = state.session_attendees.find(a => eqId(a.session_id, session.id) && cleanMssv(a.mssv) === mssv);
      if (already) {
        return {
          success: false,
          errorCode: 'ALREADY_CHECKED_IN',
          message: `Bạn (${mssv}) đã điểm danh buổi này rồi!`
        };
      }

      const newRecord = {
        session_id: session.id,
        mssv,
        checkin_at: new Date().toISOString(),
        method,
        note
      };
      state.session_attendees.unshift(newRecord);

      // Cộng +10 Xu điểm danh vào member_wallets + coin_transactions
      recordCoinAdjustment(
        state,
        mssv,
        10,
        'ATTENDANCE_CHECKIN',
        String(session.id),
        `Điểm danh thành công buổi: ${session.title}`
      );

      saveLocalMockState(state);
      return {
        success: true,
        message: `Điểm danh thành công buổi "${session.title}"! (+10 Xu)`,
        data: {
          session_id: session.id,
          mssv,
          checkin_at: newRecord.checkin_at,
          method: newRecord.method,
          attendee: { ...newRecord }
        }
      };
    }

    case 'adminManualCheckIn': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const note = String(data.note || data.ghiChu || 'Admin điểm danh thủ công').trim();

      if (sid === '' || sid === null) {
        return { success: false, message: 'Vui lòng cung cấp mã buổi sinh hoạt!' };
      }
      if (!mssv) {
        return { success: false, message: 'Vui lòng nhập mã số sinh viên (MSSV) cần điểm danh!' };
      }

      const session = state.attendance_sessions.find(s => eqId(s.id, sid));
      if (!session) {
        return { success: false, message: 'Không tìm thấy buổi sinh hoạt tương ứng!' };
      }

      const already = state.session_attendees.find(a => eqId(a.session_id, session.id) && cleanMssv(a.mssv) === mssv);
      if (already) {
        return {
          success: false,
          errorCode: 'ALREADY_CHECKED_IN',
          message: `Sinh viên (${mssv}) đã có mặt trong danh sách điểm danh buổi này rồi!`
        };
      }

      const newRecord = {
        session_id: session.id,
        mssv,
        checkin_at: new Date().toISOString(),
        method: 'admin_manual',
        note
      };
      state.session_attendees.unshift(newRecord);

      // Hủy đơn xin vắng nếu sinh viên đã có mặt thực tế
      const existingAbs = state.absence_requests.find(
        a => eqId(a.session_id, session.id) && cleanMssv(a.mssv) === mssv && a.status !== 'cancelled'
      );
      if (existingAbs) {
        existingAbs.status = 'cancelled';
        existingAbs.feedback = 'Tự động hủy đơn do sinh viên đã có mặt thực tế';
      }

      // Cộng +10 Xu vào member_wallets + coin_transactions
      recordCoinAdjustment(
        state,
        mssv,
        10,
        'ATTENDANCE_CHECKIN',
        String(session.id),
        `Admin điểm danh thủ công buổi: ${session.title}`
      );

      saveLocalMockState(state);

      const mem = state.members.find(m => m.mssv === mssv);
      const studentName = mem ? mem.full_name : `Sinh viên ${mssv}`;

      return {
        success: true,
        message: `Đã điểm danh thủ công thành công cho sinh viên ${studentName} (${mssv})! (+10 Xu)`,
        data: {
          session_id: session.id,
          mssv,
          checkin_at: newRecord.checkin_at,
          method: 'admin_manual',
          note,
          attendee: { ...newRecord }
        }
      };
    }

    // ------------------------------------------------------------------
    // 3.1. ABSENCE REQUESTS
    // ------------------------------------------------------------------
    case 'submitAbsenceRequest': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      if (sid === '' || sid === null) {
        return { success: false, message: 'Vui lòng cung cấp mã buổi sinh hoạt!' };
      }
      const session = state.attendance_sessions.find(s => eqId(s.id, sid));
      if (!session) {
        return { success: false, message: 'Buổi sinh hoạt không tồn tại trong hệ thống!' };
      }

      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      if (!mssv) {
        return { success: false, message: 'Thiếu thông tin mã số sinh viên!' };
      }

      if (!session.is_open) {
        return { success: false, message: 'Buổi sinh hoạt này đã kết thúc, không thể nộp đơn xin vắng mặt!' };
      }

      const hasCheckedIn = state.session_attendees.some(
        a => eqId(a.session_id, session.id) && cleanMssv(a.mssv) === mssv
      );
      if (hasCheckedIn) {
        return { success: false, message: 'Bạn đã điểm danh có mặt buổi này, không thể nộp đơn xin vắng!' };
      }

      const duplicate = state.absence_requests.find(
        a => eqId(a.session_id, session.id) && cleanMssv(a.mssv) === mssv && a.status !== 'cancelled'
      );
      if (duplicate) {
        return { success: false, message: 'Bạn đã gửi đơn xin vắng cho buổi học này rồi!' };
      }

      const mem = state.members.find(m => m.mssv === mssv);
      const newAbsence = {
        id: nextIntId(state.absence_requests),
        session_id: session.id,
        mssv,
        student_name: mem ? mem.full_name : String(data.student_name || data.hoTen || `Sinh viên ${mssv}`).trim(),
        student_email: mem ? (mem.email || '') : String(data.student_email || data.email || '').trim(),
        reason: String(data.reason || data.lyDo || data.LyDo || 'LY_DO_KHAC').trim(),
        details: String(data.details ?? data.chiTiet ?? data.ChiTiet ?? data.moTa ?? data.note ?? '').trim(),
        evidence_link: String(data.evidence_link ?? data.minhChungLink ?? data.minhChung ?? data.MinhChung ?? data.proofUrl ?? '').trim(),
        status: 'pending',
        feedback: '',
        reviewer_mssv: null,
        submitted_at: new Date().toISOString(),
        reviewed_at: null
      };

      state.absence_requests.unshift(newAbsence);
      saveLocalMockState(state);

      return {
        success: true,
        message: 'Đã gửi thư xin vắng mặt thành công! Ban Quản trị sẽ xem xét và phản hồi sớm.',
        data: enrichAbsence(state, newAbsence)
      };
    }

    case 'getMemberAbsenceRequests': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const list = state.absence_requests
        .filter(a => cleanMssv(a.mssv) === mssv && a.status !== 'cancelled')
        .map(a => enrichAbsence(state, a));
      return { success: true, data: list };
    }

    case 'getAbsenceRequestsBySession': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const list = ((sid !== '' && sid !== null)
        ? state.absence_requests.filter(a => eqId(a.session_id, sid) && a.status !== 'cancelled')
        : state.absence_requests.filter(a => a.status !== 'cancelled')
      ).map(a => enrichAbsence(state, a));
      return { success: true, data: list };
    }

    case 'getAllAbsenceRequests': {
      const list = state.absence_requests.map(a => enrichAbsence(state, a));
      return { success: true, data: list };
    }

    case 'reviewAbsenceRequest': {
      const aid = data.id ?? data.absence_id ?? data.absenceId ?? data.requestId ?? data.AbsenceID ?? '';
      const abs = state.absence_requests.find(a => eqId(a.id, aid));
      if (!abs) {
        return { success: false, message: 'Không tìm thấy đơn xin vắng tương ứng!' };
      }

      const nextStatus = normalizeAbsenceStatus(
        data.status ?? data.trangThai ?? data.trangThaiDuyet ?? data.TrangThaiDuyet ?? 'approved',
        'approved'
      );
      abs.status = nextStatus === 'approved' ? 'approved' : 'rejected';
      abs.feedback = String(data.feedback ?? data.Feedback ?? data.note ?? data.ghiChu ?? '').trim();
      abs.reviewer_mssv = cleanMssv(data.reviewer_mssv || data.reviewerMssv || data.adminMssv || storageGet('bht_mssv') || '257480104007');
      abs.reviewed_at = new Date().toISOString();
      saveLocalMockState(state);

      return {
        success: true,
        message: abs.status === 'approved'
          ? 'Đã duyệt đơn xin vắng (Nghỉ có phép)!'
          : 'Đã từ chối đơn xin vắng (Nghỉ không phép)!',
        data: enrichAbsence(state, abs)
      };
    }

    case 'cancelAbsenceRequest': {
      const aid = data.id ?? data.absence_id ?? data.absenceId ?? data.requestId ?? data.AbsenceID ?? '';
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const abs = state.absence_requests.find(a => eqId(a.id, aid));
      if (!abs) {
        return { success: false, message: 'Không tìm thấy đơn xin vắng cần hủy!' };
      }
      if (mssv && cleanMssv(abs.mssv) !== mssv) {
        return { success: false, message: 'Bạn không có quyền hủy đơn của thành viên khác!' };
      }
      if (abs.status !== 'pending') {
        return { success: false, message: 'Chỉ có thể hủy đơn khi còn ở trạng thái Chờ duyệt!' };
      }
      abs.status = 'cancelled';
      saveLocalMockState(state);
      return {
        success: true,
        id: abs.id,
        message: 'Đã hủy đơn xin vắng thành công!'
      };
    }

    // ------------------------------------------------------------------
    // 4. TASKS
    // ------------------------------------------------------------------
    case 'getAllTasks':
      return {
        success: true,
        data: (state.tasks || []).map(t => ({ ...t, is_open: Boolean(t.is_open) }))
      };

    case 'createTask': {
      const title = String(data.title || data.tieuDe || data.TieuDe || '').trim();
      if (!title) {
        return { success: false, message: 'Tiêu đề bài tập không được để trống!' };
      }
      const rawSid = data.session_id ?? data.sessionId ?? data.SessionID ?? null;
      const sessionId = (rawSid !== null && rawSid !== '' && String(rawSid).toUpperCase() !== 'GENERAL')
        ? toIntIdOrRaw(rawSid)
        : null;
      const newId = nextIntId(state.tasks);
      const rawFolder = data.folder_id || data.folderId || data.FolderID || data.linkNopBai || `1MockTaskFolder_${newId}`;

      const newTask = {
        id: newId,
        session_id: sessionId,
        title,
        description: String(data.description ?? data.moTa ?? data.MoTa ?? data.yeuCau ?? '').trim(),
        assignee_type: String(data.assignee_type || data.assigneeType || data.nguoiNhan || data.NguoiNhan || 'ALL').trim(),
        deadline: data.deadline || data.hanNop || data.Deadline || null,
        folder_id: extractDriveId(rawFolder),
        is_open: data.is_open !== undefined || data.isOpen !== undefined
          ? Boolean(data.is_open !== undefined ? data.is_open : data.isOpen)
          : true,
        created_at: new Date().toISOString()
      };
      state.tasks.unshift(newTask);
      saveLocalMockState(state);

      return {
        success: true,
        id: newTask.id,
        folder_id: newTask.folder_id,
        message: `Đã tạo nhiệm vụ "${newTask.title}" thành công!`,
        data: { ...newTask }
      };
    }

    case 'updateTask': {
      const tid = data.id ?? data.task_id ?? data.taskId ?? data.TaskID ?? '';
      const task = state.tasks.find(t => eqId(t.id, tid));
      if (!task) {
        return { success: false, message: 'Không tìm thấy bài tập!' };
      }

      const nextTitle = data.title ?? data.tieuDe ?? data.TieuDe;
      if (nextTitle !== undefined) task.title = String(nextTitle).trim();
      const nextDesc = data.description ?? data.moTa ?? data.MoTa ?? data.yeuCau;
      if (nextDesc !== undefined) task.description = String(nextDesc).trim();
      const nextAssignee = data.assignee_type ?? data.assigneeType ?? data.nguoiNhan ?? data.NguoiNhan;
      if (nextAssignee !== undefined) task.assignee_type = String(nextAssignee).trim();
      const nextDeadline = data.deadline ?? data.hanNop ?? data.Deadline;
      if (nextDeadline !== undefined) task.deadline = nextDeadline ? String(nextDeadline).trim() : null;
      if (data.session_id !== undefined || data.sessionId !== undefined || data.SessionID !== undefined) {
        const rawSid = data.session_id ?? data.sessionId ?? data.SessionID;
        task.session_id = (rawSid !== null && rawSid !== '' && String(rawSid).toUpperCase() !== 'GENERAL')
          ? toIntIdOrRaw(rawSid)
          : null;
      }
      const rawOpen = data.is_open ?? data.isOpen ?? data.status ?? data.trangThai ?? data.TrangThai;
      if (rawOpen !== undefined) task.is_open = parseBooleanOpen(rawOpen, task.is_open);
      const rawFolder = data.folder_id ?? data.folderId ?? data.FolderID ?? data.linkNopBai;
      if (rawFolder !== undefined) task.folder_id = extractDriveId(rawFolder);

      saveLocalMockState(state);
      return {
        success: true,
        folder_id: task.folder_id,
        message: `Đã cập nhật bài tập "${task.title}" thành công!`,
        data: { ...task }
      };
    }

    case 'deleteTask': {
      const tid = data.id ?? data.task_id ?? data.taskId ?? data.TaskID ?? '';
      const idx = state.tasks.findIndex(t => eqId(t.id, tid));
      if (idx === -1) {
        return { success: false, message: 'Không tìm thấy bài tập để xóa!' };
      }
      const deleted = state.tasks.splice(idx, 1)[0];
      state.submissions = state.submissions.filter(s => !eqId(s.task_id, deleted.id));
      saveLocalMockState(state);
      return {
        success: true,
        id: deleted.id,
        message: `Đã xóa bài tập "${deleted.title}"!`
      };
    }

    case 'toggleTaskStatus': {
      const tid = data.id ?? data.task_id ?? data.taskId ?? data.TaskID ?? '';
      const task = state.tasks.find(t => eqId(t.id, tid));
      if (!task) {
        return { success: false, message: 'Không tìm thấy nhiệm vụ!' };
      }
      const rawOpen = data.is_open ?? data.isOpen ?? data.status ?? data.target_status ?? data.targetStatus ?? data.trangThai ?? data.TrangThai;
      task.is_open = rawOpen !== undefined ? parseBooleanOpen(rawOpen, !task.is_open) : !task.is_open;
      saveLocalMockState(state);
      return {
        success: true,
        id: task.id,
        is_open: task.is_open,
        data: { ...task },
        message: task.is_open ? 'Đã mở bài tập!' : 'Đã đóng bài tập!'
      };
    }

    // ------------------------------------------------------------------
    // 5. SUBMISSIONS & DOCUMENTS
    // ------------------------------------------------------------------
    case 'getAllSubmissions':
      return {
        success: true,
        data: (state.submissions || []).map(s => enrichSubmission(state, s))
      };

    case 'getMemberSubmissions': {
      const mssv = cleanMssv(data.mssv || data.MSSV || (typeof payload === 'string' ? payload : '') || storageGet('bht_mssv'));
      const filtered = (state.submissions || [])
        .filter(s => cleanMssv(s.mssv) === mssv)
        .map(s => enrichSubmission(state, s));
      return { success: true, data: filtered };
    }

    case 'submitTaskAssignment': {
      const rawTid = data.task_id ?? data.taskId ?? data.TaskID ?? data.id ?? '';
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      if (rawTid === '' || rawTid === null || !mssv) {
        return { success: false, message: 'Thiếu thông tin nhiệm vụ hoặc MSSV khi nộp bài!' };
      }

      const existingSub = state.submissions.find(s => eqId(s.task_id, rawTid) && cleanMssv(s.mssv) === mssv);
      const currentTurn = existingSub ? (Number(existingSub.submission_count) || 1) + 1 : 1;
      const giftCode = String(data.gift_code || data.giftCode || '').trim();
      const giftTag = giftCode ? ` [🎁 Voucher: ${giftCode}]` : '';
      const filesCount = Array.isArray(data.files) && data.files.length > 0 ? data.files.length : 1;

      const mem = state.members.find(m => m.mssv === mssv);
      const task = state.tasks.find(t => eqId(t.id, rawTid));
      const studentName = mem ? mem.full_name : String(data.student_name || data.hoTen || 'ThanhVien').trim();

      let fileName = String(data.file_name || data.fileName || data.tenFile || data.TenFile || '').trim();
      if (!fileName && Array.isArray(data.files) && data.files.length > 0) {
        const names = data.files.map(f => f.file_name || f.fileName || f.name).join(', ');
        fileName = `[${data.files.length} tệp: ${names}]${giftTag}`;
      } else if (!fileName) {
        fileName = `[${mssv}]_[${studentName}]_Lan${currentTurn}_BaiNop.zip${giftTag}`;
      } else if (giftTag && !fileName.includes(giftCode)) {
        fileName = `${fileName}${giftTag}`;
      }

      const targetId = existingSub ? existingSub.id : nextIntId(state.submissions);
      const rawDrive = data.drive_file_id || data.student_folder_id || data.studentFolderId || data.fileId || data.folderUrl || `1MockSubFile_${targetId}_${mssv}`;
      const driveFileId = extractDriveId(rawDrive);
      const submittedAt = new Date().toISOString();
      const nextFeedback = giftCode ? `[🎁 Áp dụng Voucher: ${giftCode}]` : String(data.feedback || '').trim();

      let savedSub;
      if (existingSub) {
        existingSub.student_name = studentName;
        existingSub.student_email = mem ? (mem.email || '') : String(data.student_email || data.email || existingSub.student_email || '').trim();
        existingSub.task_title = task ? task.title : (existingSub.task_title || '');
        existingSub.file_name = fileName;
        existingSub.drive_file_id = driveFileId;
        existingSub.submitted_at = submittedAt;
        existingSub.submission_count = currentTurn;
        existingSub.status = 'pending';
        existingSub.feedback = nextFeedback;
        savedSub = existingSub;
      } else {
        savedSub = {
          id: targetId,
          task_id: task ? task.id : toIntIdOrRaw(rawTid),
          mssv,
          student_name: studentName,
          student_email: mem ? (mem.email || '') : String(data.student_email || data.email || '').trim(),
          task_title: task ? task.title : '',
          file_name: fileName,
          drive_file_id: driveFileId,
          submitted_at: submittedAt,
          submission_count: 1,
          status: 'pending',
          feedback: nextFeedback
        };
        state.submissions.unshift(savedSub);
      }

      saveLocalMockState(state);

      return {
        success: true,
        id: savedSub.id,
        turn: currentTurn,
        files_count: filesCount,
        message: `Nộp bài thành công (${filesCount} tệp, Lần ${currentTurn})!`,
        data: enrichSubmission(state, savedSub)
      };
    }

    case 'reviewSubmission': {
      const sid = data.id ?? data.sub_id ?? data.subId ?? data.submission_id ?? data.submissionId ?? data.SubID ?? '';
      const sub = state.submissions.find(s => eqId(s.id, sid));
      if (!sub) {
        return { success: false, message: 'Không tìm thấy bài nộp!' };
      }

      const nextStatus = normalizeReviewStatus(
        data.status ?? data.trangThaiDuyet ?? data.TrangThaiDuyet ?? data.trangThai ?? 'approved',
        'approved'
      );
      sub.status = nextStatus;
      sub.feedback = String(data.feedback ?? data.Feedback ?? data.nhanXet ?? data.ghiChu ?? '').trim();
      saveLocalMockState(state);

      return {
        success: true,
        message: nextStatus === 'approved'
          ? 'Duyệt bài đạt yêu cầu thành công!'
          : (nextStatus === 'rejected' ? 'Đã yêu cầu sửa lại bài nộp!' : 'Đã cập nhật bài nộp!'),
        data: enrichSubmission(state, sub)
      };
    }

    case 'getAllDocuments':
      return { success: true, data: (state.documents || []).map(d => ({ ...d })) };

    case 'addDocument':
    case 'createDocument': {
      const title = String(data.title || data.tenTaiLieu || data.TenTaiLieu || '').trim();
      if (!title) {
        return { success: false, message: 'Tiêu đề tài liệu không được để trống!' };
      }
      const newId = nextIntId(state.documents);
      const rawLink = data.drive_folder_id || data.folderId || data.linkDrive || data.LinkDrive || data.linkTaiLieu || `1MockDocFolder_${newId}`;

      const newDoc = {
        id: newId,
        title,
        category: String(data.category || data.phanLoai || data.PhanLoai || data.loai || 'GENERAL').trim(),
        drive_folder_id: extractDriveId(rawLink),
        description: String(data.description ?? data.moTa ?? data.MoTa ?? '').trim(),
        created_at: new Date().toISOString()
      };
      state.documents.unshift(newDoc);
      saveLocalMockState(state);

      return {
        success: true,
        id: newDoc.id,
        message: `Đã thêm tài liệu "${newDoc.title}" vào kho!`,
        data: { ...newDoc }
      };
    }

    case 'updateDocument': {
      const did = data.id ?? data.doc_id ?? data.docId ?? data.DocID ?? '';
      const doc = state.documents.find(d => eqId(d.id, did));
      if (!doc) {
        return { success: false, message: 'Không tìm thấy tài liệu!' };
      }

      const nextTitle = data.title ?? data.tenTaiLieu ?? data.TenTaiLieu;
      if (nextTitle !== undefined) doc.title = String(nextTitle).trim();
      const nextCat = data.category ?? data.phanLoai ?? data.PhanLoai ?? data.loai;
      if (nextCat !== undefined) doc.category = String(nextCat).trim();
      const nextLink = data.drive_folder_id ?? data.folderId ?? data.linkDrive ?? data.LinkDrive ?? data.linkTaiLieu;
      if (nextLink !== undefined) doc.drive_folder_id = extractDriveId(nextLink);
      const nextDesc = data.description ?? data.moTa ?? data.MoTa;
      if (nextDesc !== undefined) doc.description = String(nextDesc).trim();

      saveLocalMockState(state);
      return {
        success: true,
        message: `Đã cập nhật tài liệu "${doc.title}"!`,
        data: { ...doc }
      };
    }

    case 'deleteDocument': {
      const did = data.id ?? data.doc_id ?? data.docId ?? data.DocID ?? '';
      const idx = state.documents.findIndex(d => eqId(d.id, did));
      if (idx === -1) {
        return { success: false, message: 'Không tìm thấy tài liệu để xóa!' };
      }
      const deleted = state.documents.splice(idx, 1)[0];
      saveLocalMockState(state);
      return {
        success: true,
        id: deleted.id,
        message: `Đã xóa tài liệu "${deleted.title}"!`
      };
    }

    // ------------------------------------------------------------------
    // 6. QUIZZES, RESULTS, PERSONAL POOL & ARENA
    // ------------------------------------------------------------------
    case 'getQuizBySession': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const currentMssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const isAdmin = data.is_admin === true || data.isAdmin === true || String(data.role || '').toLowerCase() === 'admin';

      const quiz = (state.quizzes || []).find(q => eqId(q.session_id, sid));
      if (!quiz) {
        return {
          success: true,
          data: {
            quiz: null,
            userResult: null,
            leaderboard: []
          }
        };
      }

      const leaderboard = (state.quiz_results || [])
        .filter(r => eqId(r.quiz_id, quiz.id))
        .map(r => enrichQuizResult(state, r, quiz))
        .sort((a, b) => (b.score - a.score) || (a.time_spent_seconds - b.time_spent_seconds));

      const userResult = leaderboard.find(r => cleanMssv(r.mssv) === currentMssv) || null;

      let returnedQuiz = { ...quiz };
      if (!isAdmin && quiz.status === 'draft') {
        returnedQuiz = { ...quiz, questions_json: [] };
      } else if (!isAdmin && !userResult && quiz.status !== 'closed') {
        const limit = Number(quiz.exam_question_limit) || (quiz.questions_json || []).length;
        returnedQuiz = {
          ...quiz,
          questions_json: (quiz.questions_json || []).slice(0, limit).map(q => ({
            id: q.id,
            cauHoi: q.cauHoi,
            luaChon: q.luaChon
          }))
        };
      }

      return {
        success: true,
        data: {
          quiz: returnedQuiz,
          userResult,
          leaderboard
        }
      };
    }

    case 'getQuizResultsBySession': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const quiz = (state.quizzes || []).find(q => eqId(q.session_id, sid));
      if (!quiz) {
        return { success: true, data: { quiz: null, results: [], stats: null } };
      }

      const results = (state.quiz_results || [])
        .filter(r => eqId(r.quiz_id, quiz.id))
        .map(r => enrichQuizResult(state, r, quiz))
        .sort((a, b) => (b.score - a.score) || (a.time_spent_seconds - b.time_spent_seconds));

      const totalSubs = results.length;
      const avgScore = totalSubs
        ? Math.round(results.reduce((sum, r) => sum + Number(r.score || 0), 0) / totalSubs)
        : 0;

      const stats = {
        totalSubmissions: totalSubs,
        avgScore,
        questionStats: (quiz.questions_json || []).map(q => {
          const correct = results.filter(r =>
            r.answers_json &&
            r.answers_json[q.id] !== undefined &&
            r.answers_json[q.id] !== null &&
            r.answers_json[q.id] !== '' &&
            Number(r.answers_json[q.id]) === Number(q.dapAnDung)
          ).length;
          return {
            id: q.id,
            cauHoi: q.cauHoi,
            correctCount: correct,
            totalCount: totalSubs,
            accuracyRate: totalSubs ? Math.round((correct / totalSubs) * 100) : 0
          };
        })
      };

      return {
        success: true,
        data: { quiz: { ...quiz }, results, stats }
      };
    }

    case 'saveQuiz': {
      const qid = data.id ?? data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const rawSid = data.session_id ?? data.sessionId ?? data.SessionID ?? null;
      const sessionId = (rawSid !== null && rawSid !== '') ? toIntIdOrRaw(rawSid) : null;

      let existing = null;
      if (qid !== '' && qid !== null) {
        existing = state.quizzes.find(q => eqId(q.id, qid));
      }
      if (!existing && sessionId !== null) {
        existing = state.quizzes.find(q => eqId(q.session_id, sessionId));
      }

      const nextTitle = data.title ?? data.tieuDe ?? data.TieuDe;
      const nextDesc = data.description ?? data.moTa ?? data.MoTa;
      const nextDuration = data.duration_minutes ?? data.thoiGianPhut ?? data.ThoiGianPhut;
      const nextLimit = data.exam_question_limit ?? data.examQuestionLimit ?? data.soCauThi ?? data.SoCauThi;
      const nextStatus = data.status ?? data.trangThai ?? data.TrangThai;
      const nextQuestions = data.questions_json ?? data.questions ?? data.danhSachCauHoi ?? data.DanhSachCauHoi;

      if (existing) {
        if (nextTitle !== undefined) existing.title = String(nextTitle).trim();
        if (nextDesc !== undefined) existing.description = String(nextDesc).trim();
        if (nextDuration !== undefined) existing.duration_minutes = Number(nextDuration) || 10;
        if (nextLimit !== undefined) existing.exam_question_limit = Number(nextLimit) || 10;
        if (nextStatus !== undefined) existing.status = normalizeQuizStatus(nextStatus, existing.status);
        if (Array.isArray(nextQuestions)) existing.questions_json = nextQuestions;
        if (sessionId !== null) existing.session_id = sessionId;
        saveLocalMockState(state);
        return {
          success: true,
          id: existing.id,
          message: `Đã cập nhật bộ đề trắc nghiệm "${existing.title}"!`,
          data: { ...existing }
        };
      }

      const newQuiz = {
        id: nextIntId(state.quizzes),
        session_id: sessionId,
        title: String(nextTitle || 'Trắc nghiệm kiểm tra nhanh kiến thức').trim(),
        description: String(nextDesc || '').trim(),
        duration_minutes: Number(nextDuration) || 10,
        status: normalizeQuizStatus(nextStatus, 'draft'),
        questions_json: Array.isArray(nextQuestions) ? nextQuestions : [],
        exam_question_limit: Number(nextLimit) || 10,
        created_at: new Date().toISOString()
      };
      state.quizzes.unshift(newQuiz);
      saveLocalMockState(state);
      return {
        success: true,
        id: newQuiz.id,
        message: `Đã tạo mới bộ đề trắc nghiệm "${newQuiz.title}"!`,
        data: { ...newQuiz }
      };
    }

    case 'deleteQuiz': {
      const qid = data.id ?? data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const idx = state.quizzes.findIndex(q =>
        (qid !== '' && qid !== null && eqId(q.id, qid)) ||
        (sid !== '' && sid !== null && eqId(q.session_id, sid))
      );
      if (idx === -1) {
        return { success: false, message: 'Không tìm thấy bộ đề trắc nghiệm để xóa!' };
      }
      const deleted = state.quizzes.splice(idx, 1)[0];
      state.quiz_results = state.quiz_results.filter(r => !eqId(r.quiz_id, deleted.id));
      saveLocalMockState(state);
      return {
        success: true,
        id: deleted.id,
        message: `Đã xóa đề trắc nghiệm "${deleted.title}" và toàn bộ bảng điểm liên quan!`
      };
    }

    case 'toggleQuizStatus': {
      const qid = data.id ?? data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const rawTarget = data.target_status ?? data.targetStatus ?? data.status ?? data.trangThai ?? data.TrangThai ?? 'open';
      const targetStatus = normalizeQuizStatus(rawTarget, 'open');

      const quiz = state.quizzes.find(q =>
        (qid !== '' && qid !== null && eqId(q.id, qid)) ||
        (sid !== '' && sid !== null && eqId(q.session_id, sid))
      );
      if (!quiz) {
        return { success: false, message: 'Không tìm thấy bộ đề trắc nghiệm!' };
      }

      quiz.status = targetStatus;
      saveLocalMockState(state);
      return {
        success: true,
        status: quiz.status,
        data: { ...quiz },
        message: `Đã chuyển trạng thái đề trắc nghiệm sang "${quiz.status}"!`
      };
    }

    case 'submitQuiz': {
      const qid = data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const mem = state.members.find(m => m.mssv === mssv);
      const studentName = String(data.student_name || data.hoTen || data.HoTen || (mem ? mem.full_name : '') || mssv || 'Thành Viên').trim();
      const userAnswers = data.answers_json || data.answers || data.chiTietTraLoi || {};
      const timeSpentSec = Number(
        data.time_spent_seconds ?? data.timeSpentSeconds ?? data.durationSeconds ?? data.thoiGianLamGiay ?? 0
      ) || 0;
      const isPractice = Boolean(data.is_practice ?? data.isPractice);

      let quiz = null;
      if (qid !== '' && qid !== null && String(qid) !== 'CUSTOM_POOL') {
        quiz = state.quizzes.find(q => eqId(q.id, qid));
      }
      if (!quiz && sid !== '' && sid !== null) {
        quiz = state.quizzes.find(q => eqId(q.session_id, sid));
      }

      if (!quiz) {
        if (String(qid) === 'CUSTOM_POOL' || isPractice) {
          const answerResults = data.chiTietKetQua || {};
          let correctCount = 0;
          let totalCount = Object.keys(userAnswers).length || 1;
          if (Object.keys(answerResults).length > 0) {
            totalCount = Object.keys(answerResults).length;
            Object.values(answerResults).forEach(r => { if (r && (r.isCorrect || r.is_correct)) correctCount++; });
          }
          const score = Math.round((correctCount / totalCount) * 100);
          const practiceResult = {
            id: nextIntId(state.quiz_results),
            quiz_id: null,
            session_id: sid !== '' ? toIntIdOrRaw(sid) : null,
            mssv,
            student_name: studentName,
            score,
            correct_count: correctCount,
            total_count: totalCount,
            answers_json: userAnswers,
            time_spent_seconds: timeSpentSec,
            is_official: false,
            submitted_at: new Date().toISOString()
          };

          const wallet = ensureWallet(state, mssv);
          Object.entries(answerResults).forEach(([qKey, r]) => {
            const strKey = String(qKey);
            const right = Boolean(r && (r.isCorrect || r.is_correct));
            if (right) {
              wallet.wrong_q_ids = wallet.wrong_q_ids.filter(id => id !== strKey && !strKey.endsWith('_' + id));
            } else if (!wallet.wrong_q_ids.includes(strKey)) {
              wallet.wrong_q_ids.push(strKey);
            }
          });
          wallet.total_answered += totalCount;
          wallet.total_correct += correctCount;
          wallet.updated_at = new Date().toISOString();
          saveLocalMockState(state);

          return {
            success: true,
            message: `Hoàn thành ôn luyện! Bạn đạt ${score}/100 điểm.`,
            data: {
              result: practiceResult,
              quiz: null,
              is_practice: true
            }
          };
        }
        return { success: false, message: 'Bộ đề thi không tồn tại!' };
      }

      if (!isPractice && quiz.status !== 'open') {
        return { success: false, errorCode: 'QUIZ_CLOSED', message: 'Đề thi hiện đang đóng, không nhận bài làm chính thức!' };
      }

      const allQuestions = Array.isArray(quiz.questions_json) ? quiz.questions_json : [];
      const gradedQuestions = !isPractice
        ? allQuestions.slice(0, Number(quiz.exam_question_limit) || allQuestions.length)
        : allQuestions;

      let correctCount = 0;
      gradedQuestions.forEach(q => {
        if (
          userAnswers[q.id] !== undefined &&
          userAnswers[q.id] !== null &&
          userAnswers[q.id] !== '' &&
          Number(userAnswers[q.id]) === Number(q.dapAnDung)
        ) {
          correctCount++;
        }
      });

      const totalCount = gradedQuestions.length || 1;
      const score = Math.round((correctCount / totalCount) * 100);

      const existingOfficial = state.quiz_results.find(
        r => eqId(r.quiz_id, quiz.id) && cleanMssv(r.mssv) === mssv && r.is_official !== false
      );

      if (!isPractice && existingOfficial) {
        return {
          success: false,
          errorCode: 'ALREADY_SUBMITTED',
          message: 'Bạn đã hoàn thành bài thi chính thức của buổi sinh hoạt này rồi! Điểm số đã được chốt trên bảng xếp hạng.',
          data: {
            result: enrichQuizResult(state, existingOfficial, quiz),
            quiz: { ...quiz }
          }
        };
      }

      const resultRecord = {
        id: nextIntId(state.quiz_results),
        quiz_id: quiz.id,
        session_id: quiz.session_id,
        mssv,
        student_name: studentName,
        score,
        correct_count: correctCount,
        total_count: totalCount,
        answers_json: { ...userAnswers },
        time_spent_seconds: timeSpentSec,
        is_official: !isPractice,
        submitted_at: new Date().toISOString()
      };

      if (!isPractice) {
        state.quiz_results.unshift(resultRecord);
      }

      // Đồng bộ câu sai & thống kê vào member_wallets
      const wallet = ensureWallet(state, mssv);
      gradedQuestions.forEach(q => {
        const fullKey = `${quiz.id}_${q.id}`;
        const colonKey = `${quiz.id}:${q.id}`;
        const isRight = userAnswers[q.id] !== undefined && Number(userAnswers[q.id]) === Number(q.dapAnDung);
        if (isRight) {
          wallet.wrong_q_ids = wallet.wrong_q_ids.filter(id => id !== fullKey && id !== colonKey && id !== String(q.id));
        } else if (!wallet.wrong_q_ids.includes(fullKey) && !wallet.wrong_q_ids.includes(colonKey)) {
          wallet.wrong_q_ids.push(fullKey);
        }
      });
      wallet.total_answered += totalCount;
      wallet.total_correct += correctCount;
      wallet.last_active_date = todayIsoDate();
      wallet.updated_at = new Date().toISOString();

      saveLocalMockState(state);

      return {
        success: true,
        message: `Nộp bài thành công! Bạn đạt ${score}/100 điểm (${correctCount}/${totalCount} câu đúng).`,
        data: {
          result: resultRecord,
          quiz: { ...quiz },
          id: resultRecord.id,
          score,
          correct_count: correctCount,
          total_count: totalCount,
          time_spent_seconds: timeSpentSec,
          is_official: !isPractice
        }
      };
    }

    case 'resetQuizSubmission': {
      const qid = data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const mssv = cleanMssv(data.mssv || data.MSSV);

      state.quiz_results = state.quiz_results.filter(r => {
        const matchMssv = cleanMssv(r.mssv) === mssv;
        const matchQuiz = qid !== '' && qid !== null && eqId(r.quiz_id, qid);
        const matchSession = sid !== '' && sid !== null && eqId(r.session_id, sid);
        return !(matchMssv && (matchQuiz || matchSession));
      });
      saveLocalMockState(state);
      return {
        success: true,
        message: `Đã reset kết quả thi của sinh viên ${mssv}. Sinh viên có thể vào thi lại bài!`
      };
    }

    case 'resetAllQuizSubmissions': {
      const qid = data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';

      state.quiz_results = state.quiz_results.filter(r => {
        const matchQuiz = qid !== '' && qid !== null && eqId(r.quiz_id, qid);
        const matchSession = sid !== '' && sid !== null && eqId(r.session_id, sid);
        return !matchQuiz && !matchSession;
      });

      const quiz = state.quizzes.find(q =>
        (qid !== '' && qid !== null && eqId(q.id, qid)) ||
        (sid !== '' && sid !== null && eqId(q.session_id, sid))
      );
      if (quiz) quiz.status = 'open';

      saveLocalMockState(state);
      return {
        success: true,
        message: 'Đã reset toàn bộ kết quả thi và mở lại đề. Tất cả sinh viên có thể làm lại bài thi từ đầu!'
      };
    }

    case 'getMemberQuizProfile': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const wallet = ensureWallet(state, mssv);
      saveLocalMockState(state);
      return {
        success: true,
        data: { ...wallet }
      };
    }

    case 'recordQuizAnswer': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const qid = data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const questionId = data.question_id ?? data.questionId ?? data.id;
      const selectedRaw = data.selected_index ?? data.selectedIndex ?? data.selectedOption ?? data.selected;

      let quiz = (qid !== '' && qid !== null) ? state.quizzes.find(q => eqId(q.id, qid)) : null;
      if (!quiz && questionId !== undefined) {
        quiz = state.quizzes.find(q => (q.questions_json || []).some(item => Number(item.id) === Number(questionId)));
      }
      const question = quiz
        ? (quiz.questions_json || []).find(q => Number(q.id) === Number(questionId))
        : null;

      let isCorrect;
      if (data.is_correct !== undefined || data.isCorrect !== undefined) {
        isCorrect = Boolean(data.is_correct !== undefined ? data.is_correct : data.isCorrect);
      } else if (question && selectedRaw !== undefined) {
        isCorrect = Number(selectedRaw) === Number(question.dapAnDung);
      } else if (!question && selectedRaw !== undefined) {
        return { success: false, message: 'Không tìm thấy câu hỏi tương ứng!' };
      } else {
        isCorrect = false;
      }

      const wallet = ensureWallet(state, mssv);
      wallet.total_answered += 1;

      const today = todayIsoDate();
      if (wallet.last_active_date !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        wallet.streak_days = (wallet.last_active_date === yesterday) ? (wallet.streak_days || 0) + 1 : 1;
        wallet.last_active_date = today;
      } else if (!wallet.streak_days) {
        wallet.streak_days = 1;
      }

      const qKey = String(
        data.question_key ||
        data.questionKey ||
        (quiz && questionId !== undefined ? `${quiz.id}_${questionId}` : (qid && questionId !== undefined ? `${qid}_${questionId}` : (questionId ?? '')))
      );

      if (isCorrect) {
        wallet.total_correct += 1;
        if (qKey) {
          const altColon = qKey.replace('_', ':');
          wallet.wrong_q_ids = wallet.wrong_q_ids.filter(id => id !== qKey && id !== altColon);
        }
      } else if (qKey && !wallet.wrong_q_ids.includes(qKey)) {
        wallet.wrong_q_ids.push(qKey);
      }

      if (wallet.streak_days >= 3 && !wallet.badges.includes('STREAK_3')) wallet.badges.push('STREAK_3');
      if (wallet.streak_days >= 7 && !wallet.badges.includes('STREAK_7')) wallet.badges.push('STREAK_7');
      if (wallet.total_answered >= 30 && !wallet.badges.includes('STUDY_WARRIOR')) wallet.badges.push('STUDY_WARRIOR');
      wallet.updated_at = new Date().toISOString();

      saveLocalMockState(state);

      return {
        success: true,
        data: {
          is_correct: isCorrect,
          correct_answer: question ? question.dapAnDung : null,
          correct_answer_text: question && Array.isArray(question.luaChon) ? (question.luaChon[question.dapAnDung] || '') : '',
          explanation: question ? (question.giaiThich || '') : '',
          wallet: { ...wallet }
        }
      };
    }

    case 'toggleQuestionBookmark': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const qid = data.quiz_id ?? data.quizId ?? data.QuizID ?? '';
      const questionId = data.question_id ?? data.questionId ?? data.qid ?? data.id;
      if (!mssv || questionId === undefined || questionId === null || questionId === '') {
        return { success: false, message: 'Thiếu thông tin đánh dấu câu hỏi!' };
      }

      const wallet = ensureWallet(state, mssv);
      const strQid = String(questionId);
      const key = (qid !== '' && qid !== null && !strQid.includes('_') && !strQid.includes(':'))
        ? `${qid}_${strQid}`
        : strQid;

      const exists = wallet.bookmarked_q_ids.includes(key) || wallet.bookmarked_q_ids.includes(strQid);
      if (exists) {
        wallet.bookmarked_q_ids = wallet.bookmarked_q_ids.filter(id => id !== key && id !== strQid);
      } else {
        wallet.bookmarked_q_ids.push(key);
      }
      wallet.updated_at = new Date().toISOString();
      saveLocalMockState(state);

      const nowBookmarked = !exists;
      return {
        success: true,
        bookmarked: nowBookmarked,
        bookmarked_q_ids: [...wallet.bookmarked_q_ids],
        data: {
          bookmarked: nowBookmarked,
          total_bookmarks: wallet.bookmarked_q_ids.length,
          bookmarked_q_ids: [...wallet.bookmarked_q_ids]
        }
      };
    }

    case 'updateWrongQuestions': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const wrongQIds = Array.isArray(data.wrong_q_ids || data.wrongQuestionIds)
        ? [...(data.wrong_q_ids || data.wrongQuestionIds)]
        : [];
      const wallet = ensureWallet(state, mssv);
      wallet.wrong_q_ids = wrongQIds;
      wallet.updated_at = new Date().toISOString();
      saveLocalMockState(state);
      return {
        success: true,
        wrong_q_ids: [...wallet.wrong_q_ids],
        data: { wrong_q_ids: [...wallet.wrong_q_ids] }
      };
    }

    case 'clearWrongHistory': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const wallet = ensureWallet(state, mssv);
      wallet.wrong_q_ids = [];
      wallet.updated_at = new Date().toISOString();
      saveLocalMockState(state);
      return {
        success: true,
        message: 'Đã xóa toàn bộ lịch sử câu hỏi làm sai!'
      };
    }

    case 'getPersonalQuizPool': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const poolType = String(data.pool_type || data.poolType || data.type || 'wrong').trim().toLowerCase();
      const wallet = state.member_wallets.find(w => cleanMssv(w.mssv) === mssv);
      const targetKeys = wallet
        ? (poolType === 'wrong' ? (wallet.wrong_q_ids || []) : (wallet.bookmarked_q_ids || []))
        : [];

      const questions = [];
      for (const k of targetKeys) {
        const str = String(k).trim();
        let quizId = null;
        let qId = null;
        if (str.includes(':')) {
          const parts = str.split(':');
          quizId = parts[0];
          qId = Number(parts[1]);
        } else if (str.includes('_')) {
          const parts = str.split('_');
          qId = Number(parts.pop());
          quizId = parts.join('_');
        }
        if (quizId !== null && !Number.isNaN(qId)) {
          const quiz = state.quizzes.find(q => eqId(q.id, quizId));
          if (quiz) {
            const qItem = (quiz.questions_json || []).find(x => Number(x.id) === qId);
            if (qItem) {
              questions.push({
                ...qItem,
                quiz_id: quiz.id,
                quiz_title: quiz.title,
                session_id: quiz.session_id
              });
            }
          }
        }
      }

      return {
        success: true,
        data: {
          pool_type: poolType,
          total: questions.length,
          questions
        }
      };
    }

    case 'saveArenaResults': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const rawQid = data.quiz_id ?? data.quizId ?? data.QuizID ?? '';

      let participants = [];
      const rawList = Array.isArray(data.results) && data.results.length > 0
        ? data.results
        : (Array.isArray(data.leaderboard) && data.leaderboard.length > 0 ? data.leaderboard : []);

      if (rawList.length > 0) {
        participants = rawList;
      } else if (data.mssv || data.MSSV) {
        participants = [data];
      }

      let targetQuiz = null;
      if (rawQid !== '' && rawQid !== null) {
        targetQuiz = state.quizzes.find(q => eqId(q.id, rawQid));
      }
      if (!targetQuiz && sid !== '' && sid !== null) {
        targetQuiz = state.quizzes.find(q => eqId(q.session_id, sid));
      }
      const targetQuizId = targetQuiz ? targetQuiz.id : (toIntIdOrRaw(rawQid) || nextIntId(state.quizzes));
      const targetSessionId = targetQuiz ? targetQuiz.session_id : toIntIdOrRaw(sid);

      const savedRecords = [];
      const rewardedMembers = [];

      participants.forEach((p, idx) => {
        const pMssv = cleanMssv(p.mssv || p.MSSV || `SV_ARENA_${idx + 1}`);
        const mem = state.members.find(m => m.mssv === pMssv);
        const studentName = String(p.student_name || p.full_name || p.hoTen || p.HoTen || p.name || (mem ? mem.full_name : pMssv)).trim();
        const rawScore = Number(p.score !== undefined ? p.score : (p.points || 0));
        const pCorrect = Number(p.correct_count ?? p.correctCount ?? 0);
        const pTotal = Number(p.total_count ?? p.totalCount ?? 10);
        const pTime = Number(p.time_spent_seconds ?? p.timeSpentSeconds ?? p.durationSeconds ?? 0);
        const pAnswers = p.answers_json || p.answers || p.chiTietTraLoi || {};
        const pScore = Math.min(100, Math.max(0, Math.round(rawScore * 100) / 100));

        // Xóa kết quả cũ trùng (quiz_id, mssv) để tránh trùng BXH
        state.quiz_results = state.quiz_results.filter(
          r => !(eqId(r.quiz_id, targetQuizId) && cleanMssv(r.mssv) === pMssv)
        );

        const recordItem = {
          id: nextIntId(state.quiz_results),
          quiz_id: targetQuizId,
          session_id: targetSessionId,
          mssv: pMssv,
          student_name: studentName,
          score: pScore,
          correct_count: pCorrect,
          total_count: pTotal,
          answers_json: {
            ...pAnswers,
            arena_points: Number(p.points !== undefined ? p.points : rawScore),
            rank: p.rank || (idx + 1)
          },
          time_spent_seconds: pTime,
          is_official: true,
          submitted_at: new Date().toISOString()
        };
        state.quiz_results.push(recordItem);
        savedRecords.push(recordItem);

        let earned = Number(p.coins_earned ?? p.coinsEarned);
        if (Number.isNaN(earned) || earned <= 0) {
          if (idx === 0) earned = 100;
          else if (idx === 1) earned = 70;
          else if (idx === 2) earned = 50;
          else if (pScore >= 50) earned = 40;
          else earned = 20;
        }

        const coinRes = recordCoinAdjustment(
          state,
          pMssv,
          earned,
          'ARENA_REWARD',
          String(targetQuizId),
          `Thưởng Đấu trường hạng #${idx + 1} (+${earned} xu)`
        );
        const wallet = coinRes.wallet || ensureWallet(state, pMssv);
        wallet.total_answered += pTotal;
        wallet.total_correct += pCorrect;
        if (!wallet.claimed_quests.includes('Q_QUIZ')) {
          wallet.claimed_quests.push('Q_QUIZ');
        }

        rewardedMembers.push({
          mssv: pMssv,
          coins_earned: earned,
          coins_balance: wallet.coins_balance,
          claimed_quests: [...wallet.claimed_quests]
        });
      });

      saveLocalMockState(state);

      return {
        success: true,
        message: `Đã lưu kết quả Đấu trường cho ${savedRecords.length} thí sinh và trao thưởng Xu thành công!`,
        data: {
          session_id: targetSessionId,
          quiz_id: targetQuizId,
          saved_count: savedRecords.length,
          results: savedRecords,
          rewarded_members: rewardedMembers
        }
      };
    }

    case 'syncArenaRoomState': {
      if (!Array.isArray(state.realtime_quiz_rooms)) state.realtime_quiz_rooms = [];
      if (!Array.isArray(state.realtime_quiz_answers)) state.realtime_quiz_answers = [];
      const sid = payload && (payload.session_id ?? payload.sessionId) ? Number(payload.session_id ?? payload.sessionId) || String(payload.session_id ?? payload.sessionId) : null;
      const qid = payload && (payload.quiz_id ?? payload.quizId) ? Number(payload.quiz_id ?? payload.quizId) || String(payload.quiz_id ?? payload.quizId) : null;
      const rid = payload && (payload.room_id ?? payload.roomId) ? Number(payload.room_id ?? payload.roomId) : null;
      const phase = String((payload && payload.phase) || 'LOBBY').toUpperCase();
      const status = String((payload && payload.status) || (phase === 'PODIUM' ? 'completed' : phase === 'LOBBY' ? 'waiting' : 'in_progress')).toLowerCase();
      const qIdx = Math.max(0, Number(payload && (payload.current_question_index ?? payload.currentQuestionIndex)) || 0);
      const durSec = Math.max(5, Number(payload && (payload.duration_sec ?? payload.durationSec)) || 20);
      const questionEndsAt = (payload && (payload.question_ends_at ?? payload.questionEndsAt)) || null;
      const resetRoom = Boolean(payload && (payload.reset_room || payload.resetRoom));

      let room = rid
        ? state.realtime_quiz_rooms.find(r => Number(r.id) === rid)
        : state.realtime_quiz_rooms.find(r => String(r.session_id) === String(sid));

      if (!room || (room.rewards_finalized && !resetRoom)) {
        room = {
          id: nextIntId(state.realtime_quiz_rooms),
          session_id: sid,
          quiz_id: qid,
          host_mssv: (payload && (payload.host_mssv || payload.hostMssv)) || 'ADMIN',
          current_question_index: qIdx,
          phase,
          duration_sec: durSec,
          question_ends_at: questionEndsAt,
          rewards_finalized: false,
          status,
          started_at: phase === 'QUESTION' ? new Date().toISOString() : null,
          created_at: new Date().toISOString()
        };
        state.realtime_quiz_rooms.push(room);
      } else {
        if (resetRoom) {
          state.realtime_quiz_answers = state.realtime_quiz_answers.filter(a => Number(a.room_id) !== Number(room.id));
          room.rewards_finalized = false;
          room.started_at = null;
        }
        room.quiz_id = qid || room.quiz_id;
        room.current_question_index = qIdx;
        room.phase = phase;
        room.duration_sec = durSec;
        room.question_ends_at = questionEndsAt;
        room.status = status;
      }

      saveLocalMockState(state);
      return { success: true, room: { ...room }, data: { ...room } };
    }

    case 'getArenaRoomState': {
      if (!Array.isArray(state.realtime_quiz_rooms)) state.realtime_quiz_rooms = [];
      if (!Array.isArray(state.realtime_quiz_answers)) state.realtime_quiz_answers = [];
      const sid = payload && (payload.session_id ?? payload.sessionId);
      const rid = payload && (payload.room_id ?? payload.roomId);
      const room = rid
        ? state.realtime_quiz_rooms.find(r => Number(r.id) === Number(rid))
        : state.realtime_quiz_rooms.slice().reverse().find(r => String(r.session_id) === String(sid));
      const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
      const myAnswer = (room && mssv)
        ? state.realtime_quiz_answers.find(a => Number(a.room_id) === Number(room.id) && Number(a.question_index) === Number(room.current_question_index) && a.mssv === mssv) || null
        : null;

      return {
        success: true,
        room: room ? { ...room } : null,
        my_answer: myAnswer ? { ...myAnswer } : null,
        server_now: new Date().toISOString(),
        data: room ? { ...room } : null
      };
    }

    case 'getMemberArenaRooms': {
      if (!Array.isArray(state.realtime_quiz_rooms)) state.realtime_quiz_rooms = [];
      const quizzes = Array.isArray(state.quizzes) ? state.quizzes : [];
      const list = state.realtime_quiz_rooms.slice().reverse().slice(0, 20).map(r => {
        const q = quizzes.find(qz => Number(qz.id) === Number(r.quiz_id));
        return { ...r, quiz_title: q ? (q.title || '') : '' };
      });
      return { success: true, data: list };
    }

    case 'submitArenaAnswer': {
      if (!Array.isArray(state.realtime_quiz_rooms)) state.realtime_quiz_rooms = [];
      if (!Array.isArray(state.realtime_quiz_answers)) state.realtime_quiz_answers = [];
      const rid = Number(payload && (payload.room_id ?? payload.roomId));
      const qIdx = Math.max(0, Number(payload && (payload.question_index ?? payload.questionIndex)) || 0);
      const mssv = String((payload && (payload.mssv || payload.MSSV)) || '').trim().toUpperCase();
      if (!rid || !mssv) return { success: false, message: 'Thiếu room_id hoặc MSSV' };

      const room = state.realtime_quiz_rooms.find(r => Number(r.id) === rid);
      const endsAtRaw = (payload && (payload.ends_at ?? payload.endsAt)) || (room && room.question_ends_at);
      if (endsAtRaw) {
        const endsAtMs = new Date(endsAtRaw).getTime();
        if (!Number.isNaN(endsAtMs) && Date.now() > endsAtMs + 2000) {
          return { success: false, message: 'Đã quá thời gian nộp đáp án (vượt quá 2 giây đệm)' };
        }
      }

      const existingIdx = state.realtime_quiz_answers.findIndex(
        a => Number(a.room_id) === rid && Number(a.question_index) === qIdx && a.mssv === mssv
      );
      const row = {
        id: existingIdx !== -1 ? state.realtime_quiz_answers[existingIdx].id : nextIntId(state.realtime_quiz_answers),
        room_id: rid,
        question_index: qIdx,
        mssv,
        choice_index: Number(payload && (payload.choice_index ?? payload.choiceIndex)),
        is_correct: Boolean(payload && (payload.is_correct ?? payload.isCorrect)),
        points_earned: Math.max(0, Math.round(Number(payload && (payload.points_earned ?? payload.pointsEarned)) || 0)),
        time_spent_ms: Math.max(0, Math.round(Number(payload && (payload.time_spent_ms ?? payload.timeSpentMs)) || 0)),
        answered_at: new Date().toISOString()
      };
      if (existingIdx !== -1) {
        state.realtime_quiz_answers[existingIdx] = row;
      } else {
        state.realtime_quiz_answers.push(row);
      }
      saveLocalMockState(state);
      return { success: true, data: { ...row } };
    }

    case 'getArenaQuestionAnswers': {
      if (!Array.isArray(state.realtime_quiz_answers)) state.realtime_quiz_answers = [];
      const rid = Number(payload && (payload.room_id ?? payload.roomId));
      const qIdx = Math.max(0, Number(payload && (payload.question_index ?? payload.questionIndex)) || 0);
      const allAnswers = state.realtime_quiz_answers.filter(a => Number(a.room_id) === rid);
      const currentAnswers = allAnswers.filter(a => Number(a.question_index) === qIdx);
      const totalsByMssv = {};
      allAnswers.forEach((r) => {
        if (!totalsByMssv[r.mssv]) {
          totalsByMssv[r.mssv] = { mssv: r.mssv, score: 0, correctCount: 0, totalTimeSpentMs: 0 };
        }
        totalsByMssv[r.mssv].score += Number(r.points_earned) || 0;
        if (r.is_correct) totalsByMssv[r.mssv].correctCount += 1;
        totalsByMssv[r.mssv].totalTimeSpentMs += Number(r.time_spent_ms) || 0;
      });
      return { success: true, answers: currentAnswers, totals_by_mssv: totalsByMssv, data: currentAnswers };
    }

    case 'finalizeArenaRoom': {
      if (!Array.isArray(state.realtime_quiz_rooms)) state.realtime_quiz_rooms = [];
      if (!Array.isArray(state.realtime_quiz_answers)) state.realtime_quiz_answers = [];
      const rid = Number(payload && (payload.room_id ?? payload.roomId));
      const room = state.realtime_quiz_rooms.find(r => Number(r.id) === rid);
      if (!room) return { success: false, message: 'Không tìm thấy phòng Đấu trường' };
      if (room.rewards_finalized) {
        return { success: true, already_finalized: true, saved_count: 0, message: 'Trận đấu đã được chốt điểm trước đó' };
      }

      const quizObj = state.quizzes.find(q => Number(q.id) === Number(room.quiz_id));
      const totalQ = Math.max(1, Number(quizObj && (quizObj.exam_question_limit || (Array.isArray(quizObj.questions_json) && quizObj.questions_json.length))) || 10);
      const maxSpeed = totalQ * 1000;

      const byMssv = new Map();
      state.realtime_quiz_answers.filter(a => Number(a.room_id) === rid).forEach((a) => {
        if (!byMssv.has(a.mssv)) {
          byMssv.set(a.mssv, { mssv: a.mssv, arena_points: 0, correct_count: 0, total_ms: 0 });
        }
        const entry = byMssv.get(a.mssv);
        entry.arena_points += Number(a.points_earned) || 0;
        if (a.is_correct) entry.correct_count += 1;
        entry.total_ms += Number(a.time_spent_ms) || 0;
      });

      const ranked = Array.from(byMssv.values()).sort((a, b) => (b.arena_points - a.arena_points) || (a.total_ms - b.total_ms));
      const leaderboard = [];
      ranked.forEach((entry, idx) => {
        const rankNum = idx + 1;
        const accScore = (entry.correct_count / totalQ) * 80;
        const spdScore = (Math.min(maxSpeed, entry.arena_points) / maxSpeed) * 20;
        const academicScore = Math.min(100, Math.max(0, Math.round((accScore + spdScore) * 100) / 100));
        const timeSec = Math.max(1, Math.round(entry.total_ms / 1000));

        if (room.quiz_id) {
          state.quiz_results = state.quiz_results.filter(qr => !(Number(qr.quiz_id) === Number(room.quiz_id) && qr.mssv === entry.mssv));
          state.quiz_results.push({
            id: nextIntId(state.quiz_results),
            quiz_id: room.quiz_id,
            session_id: room.session_id,
            mssv: entry.mssv,
            score: academicScore,
            correct_count: entry.correct_count,
            total_count: totalQ,
            answers_json: { arena_points: entry.arena_points, rank: rankNum, room_id: rid },
            time_spent_seconds: timeSec,
            is_official: true,
            submitted_at: new Date().toISOString()
          });
        }

        let earned = 20;
        if (rankNum === 1) earned = 100;
        else if (rankNum === 2) earned = 70;
        else if (rankNum === 3) earned = 50;
        else if (academicScore >= 50) earned = 40;

        recordCoinAdjustment(
          state,
          entry.mssv,
          earned,
          'ARENA_REWARD',
          String(room.quiz_id || rid),
          `Thưởng Đấu trường hạng #${rankNum} (+${earned} xu)`
        );
        leaderboard.push({
          mssv: entry.mssv,
          rank: rankNum,
          arena_points: entry.arena_points,
          score: academicScore,
          correct_count: entry.correct_count,
          coins_earned: earned
        });
      });

      room.rewards_finalized = true;
      room.status = 'completed';
      room.phase = 'PODIUM';
      saveLocalMockState(state);

      return {
        success: true,
        saved_count: ranked.length,
        leaderboard,
        message: `Đã chốt điểm và trao thưởng Xu cho ${ranked.length} thí sinh!`
      };
    }

    // ------------------------------------------------------------------
    // 7. GIFTS, VOUCHERS, COINS & WEEKLY QUESTS
    // ------------------------------------------------------------------
    case 'getMemberGifts': {
      const mssv = cleanMssv(data.mssv || data.MSSV || data.userId || storageGet('bht_mssv'));
      const statusFilter = data.status ? normalizeGiftStatus(data.status, '') : '';
      let list = state.member_gifts || [];
      if (mssv) list = list.filter(g => cleanMssv(g.mssv) === mssv);
      if (statusFilter) list = list.filter(g => normalizeGiftStatus(g.status) === statusFilter);
      return {
        success: true,
        data: list.map(g => enrichGift(state, g))
      };
    }

    case 'getCoinTransactions': {
      const mssv = cleanMssv(data.mssv || data.MSSV || data.userId || storageGet('bht_mssv'));
      let list = state.coin_transactions || [];
      if (mssv) list = list.filter(t => cleanMssv(t.mssv) === mssv);
      return {
        success: true,
        data: list.map(t => ({ ...t }))
      };
    }

    case 'saveMemberGift':
    case 'claimMemberGift': {
      const mssv = cleanMssv(data.mssv || data.MSSV || data.userId || storageGet('bht_mssv'));
      if (!mssv) {
        return { success: false, message: 'Thiếu MSSV thành viên!' };
      }

      // Hỗ trợ Admin thu hồi/reset quà bằng saveMemberGift(mssv, null)
      if (action === 'saveMemberGift' && data.giftData === null) {
        state.member_gifts.forEach(g => {
          if (cleanMssv(g.mssv) === mssv && g.status === 'active') {
            g.status = 'revoked';
          }
        });
        saveLocalMockState(state);
        return {
          success: true,
          data: null,
          message: `Đã thu hồi/đặt lại quà tặng đang hoạt động của ${mssv}!`
        };
      }

      const giftPayload = (data.giftData && typeof data.giftData === 'object') ? data.giftData : data;
      const giftId = String(giftPayload.gift_id || giftPayload.giftId || giftPayload.GiftID || 'BONUS_10PT').trim();
      const catalogItem = (state.gifts_catalog || []).find(c => c.gift_id === giftId);
      const campaignId = giftPayload.campaign_id || giftPayload.campaignId || giftPayload.CampaignID || (catalogItem ? catalogItem.campaign_id : null);
      const prefix = campaignId === 'OCT20' ? 'ITC2010' : 'GIFT';
      const claimCode = String(
        giftPayload.claim_code ||
        giftPayload.claimCode ||
        `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`
      ).trim().toUpperCase();

      const newGift = {
        id: nextIntId(state.member_gifts),
        mssv,
        gift_id: giftId,
        gift_name: String(giftPayload.gift_name || giftPayload.title || giftPayload.giftTitle || (catalogItem ? catalogItem.gift_name : giftId)).trim(),
        gift_type: String(giftPayload.gift_type || (catalogItem ? catalogItem.gift_type : 'SCORE_BONUS')).trim(),
        bonus_value: giftPayload.bonus_value !== undefined ? Number(giftPayload.bonus_value) : (catalogItem ? Number(catalogItem.bonus_value) : 10),
        campaign_id: campaignId,
        claim_code: claimCode,
        status: 'active',
        claimed_at: new Date().toISOString(),
        used_at: null,
        applied_session_id: null
      };

      state.member_gifts.unshift(newGift);
      saveLocalMockState(state);

      return {
        success: true,
        message: action === 'claimMemberGift' ? 'Nhận quà tặng thành công!' : 'Đã lưu thông tin quà tặng thành công!',
        data: enrichGift(state, newGift)
      };
    }

    case 'applyQuizBonusVoucher': {
      const sid = data.session_id ?? data.sessionId ?? data.SessionID ?? '';
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      const claimCode = String(data.claim_code || data.giftCode || data.voucherCode || '').trim().toUpperCase();

      if (sid === '' || sid === null || !mssv || !claimCode) {
        return { success: false, message: 'Thiếu thông tin áp dụng voucher!' };
      }

      const gift = state.member_gifts.find(
        g => cleanMssv(g.mssv) === mssv && String(g.claim_code || '').trim().toUpperCase() === claimCode
      );
      if (!gift || gift.status !== 'active') {
        return {
          success: false,
          errorCode: 'INVALID_VOUCHER',
          message: 'Voucher không tồn tại hoặc đã được sử dụng!'
        };
      }

      const quiz = state.quizzes.find(q => eqId(q.session_id, sid));
      if (!quiz) {
        return { success: false, message: 'Không tìm thấy bộ đề trắc nghiệm của buổi học!' };
      }

      const result = state.quiz_results.find(
        r => eqId(r.quiz_id, quiz.id) && cleanMssv(r.mssv) === mssv && r.is_official !== false
      );
      if (!result) {
        return { success: false, message: 'Bạn chưa có bài thi chính thức để áp dụng voucher!' };
      }

      const bonus = Number(gift.bonus_value) > 0 ? Number(gift.bonus_value) : 10;
      const oldScore = Number(result.score) || 0;
      const newScore = Math.min(100, oldScore + bonus);

      result.score = newScore;
      gift.status = 'used';
      gift.used_at = new Date().toISOString();
      gift.applied_session_id = quiz.session_id;

      saveLocalMockState(state);

      return {
        success: true,
        message: `Đã áp dụng Voucher (+${bonus} điểm)! Điểm thi tăng từ ${oldScore} lên ${newScore}/100.`,
        data: {
          old_score: oldScore,
          new_score: newScore,
          claim_code: gift.claim_code,
          result: enrichQuizResult(state, result, quiz),
          gift: enrichGift(state, gift)
        }
      };
    }

    case 'redeemPrivilegeVoucher': {
      const mssv = cleanMssv(data.mssv || data.MSSV || data.userId || storageGet('bht_mssv'));
      const giftId = String(data.gift_id || data.giftId || data.GiftID || '').trim();
      const voucherCode = String(data.claim_code || data.voucherCode || data.giftCode || '').trim().toUpperCase();

      // Luồng A: Đổi voucher đặc quyền bằng Xu (Shop Redeem - khớp membersGamificationApi.js)
      if (giftId) {
        if (!mssv) {
          return { success: false, message: 'Thiếu MSSV khi đổi voucher!' };
        }
        const cost = Number(data.coins_cost ?? data.coinsCost ?? data.cost ?? 200);
        const note = String(data.note || `Đổi voucher ${giftId} (-${cost} xu)`).trim();

        const coinRes = recordCoinAdjustment(state, mssv, -cost, 'VOUCHER_REDEEM', giftId, note);
        if (!coinRes.success) {
          return coinRes;
        }

        const cat = (state.gifts_catalog || []).find(c => c.gift_id === giftId);
        const newCode = `PRIV-${giftId}-${Date.now().toString(36).toUpperCase()}`;
        const newVoucher = {
          id: nextIntId(state.member_gifts),
          mssv,
          gift_id: giftId,
          gift_name: cat ? cat.gift_name : giftId,
          gift_type: cat ? cat.gift_type : 'PRIVILEGE',
          bonus_value: cat ? Number(cat.bonus_value) : 0,
          campaign_id: cat ? cat.campaign_id : null,
          claim_code: newCode,
          status: 'active',
          claimed_at: new Date().toISOString(),
          used_at: null,
          applied_session_id: null
        };
        state.member_gifts.unshift(newVoucher);
        saveLocalMockState(state);

        return {
          success: true,
          message: 'Đổi voucher thành công!',
          data: {
            claim_code: newCode,
            status: 'active',
            coins_balance: coinRes.new_balance,
            voucher: enrichGift(state, newVoucher),
            transaction: coinRes.transaction
          }
        };
      }

      // Luồng B: Áp dụng mã voucher đặc quyền có sẵn vào Quiz hoặc Submission
      if (!voucherCode) {
        return { success: false, message: 'Thiếu mã voucher hoặc mã quà tặng cần đổi!' };
      }

      const targetType = String(data.target_type || data.targetType || 'QUIZ').trim().toUpperCase();
      const targetId = data.target_id ?? data.targetId ?? data.session_id ?? data.sessionId ?? data.task_id ?? data.taskId ?? '';
      const effectType = String(data.effect_type || data.effectType || 'SCORE_BONUS').trim().toUpperCase();
      const effectValue = Number(data.effect_value ?? data.effectValue ?? 10);

      const gift = state.member_gifts.find(
        g => cleanMssv(g.mssv) === mssv && String(g.claim_code || '').trim().toUpperCase() === voucherCode
      );
      if (gift && gift.status !== 'active') {
        return { success: false, errorCode: 'INVALID_VOUCHER', message: 'Voucher này đã được sử dụng hoặc hết hiệu lực!' };
      }

      if (targetType === 'QUIZ') {
        const quiz = state.quizzes.find(q => eqId(q.session_id, targetId) || eqId(q.id, targetId));
        if (!quiz) return { success: false, message: 'Không tìm thấy bộ đề trắc nghiệm!' };
        const result = state.quiz_results.find(r => eqId(r.quiz_id, quiz.id) && cleanMssv(r.mssv) === mssv);
        if (!result) return { success: false, message: 'Bạn chưa có bài thi chính thức để áp dụng voucher!' };

        const oldScore = Number(result.score) || 0;
        const newScore = Math.min(100, oldScore + effectValue);
        result.score = newScore;
        if (gift) {
          gift.status = 'used';
          gift.used_at = new Date().toISOString();
          gift.applied_session_id = quiz.session_id;
        }
        saveLocalMockState(state);
        return {
          success: true,
          message: `Đã áp dụng Voucher đặc quyền (+${effectValue} điểm)! Điểm thi tăng từ ${oldScore} lên ${newScore}/100.`,
          data: {
            old_score: oldScore,
            new_score: newScore,
            claim_code: voucherCode,
            result: enrichQuizResult(state, result, quiz)
          }
        };
      }

      if (targetType === 'SUBMISSION') {
        const sub = state.submissions.find(
          s => (eqId(s.id, targetId) || eqId(s.task_id, targetId)) && cleanMssv(s.mssv) === mssv
        );
        if (!sub) return { success: false, message: 'Không tìm thấy bài nộp tương ứng!' };

        const tag = effectType === 'EXTEND_DEADLINE'
          ? `[ĐÃ DUYỆT GIA HẠN +${effectValue}H] Áp dụng Voucher ${voucherCode}.`
          : (effectType === 'SCORE_BONUS'
            ? `[+${effectValue} ĐIỂM VOUCHER] Áp dụng đặc quyền ${voucherCode}.`
            : `[XÁC NHẬN ĐẶC QUYỀN] Áp dụng Voucher ${voucherCode}.`);
        sub.feedback = sub.feedback ? `${sub.feedback} - ${tag}` : tag;
        if (gift) {
          gift.status = 'used';
          gift.used_at = new Date().toISOString();
        }
        saveLocalMockState(state);
        return {
          success: true,
          message: 'Đã áp dụng voucher đặc quyền vào bài nộp thành công!',
          data: enrichSubmission(state, sub)
        };
      }

      return { success: false, message: 'Loại mục tiêu áp dụng voucher không được hỗ trợ!' };
    }

    case 'adjustMemberCoins': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      if (!mssv) return { success: false, message: 'Thiếu MSSV!' };
      const amount = Number(data.amount ?? data.soXu ?? 0);
      const txType = String(data.transaction_type || data.transactionType || data.type || 'ADMIN_ADJUST').trim();
      const refId = data.reference_id ?? data.referenceId ?? data.ref ?? null;
      const note = String(data.note || data.ghiChu || 'Admin điều chỉnh số dư').trim();

      const coinRes = recordCoinAdjustment(state, mssv, amount, txType, refId, note);
      if (!coinRes.success) return coinRes;

      saveLocalMockState(state);
      return {
        success: true,
        message: 'Điều chỉnh xu thành công!',
        data: {
          mssv,
          previous_balance: coinRes.previous_balance,
          new_balance: coinRes.new_balance,
          amount,
          transaction_id: coinRes.transaction.id,
          transaction: coinRes.transaction
        }
      };
    }

    case 'claimWeeklyQuests': {
      const mssv = cleanMssv(data.mssv || data.MSSV || storageGet('bht_mssv'));
      if (!mssv) return { success: false, message: 'Thiếu MSSV!' };
      const addedCoins = Number(data.added_coins ?? data.addedCoins ?? 0);
      const claimedQuests = Array.isArray(data.claimed_quests || data.claimedQuests)
        ? (data.claimed_quests || data.claimedQuests)
        : [];

      let wallet = ensureWallet(state, mssv);
      if (addedCoins > 0) {
        const coinRes = recordCoinAdjustment(
          state,
          mssv,
          addedCoins,
          'WEEKLY_QUEST_REWARD',
          claimedQuests.join(',') || 'WEEKLY_QUESTS',
          `Nhận thưởng nhiệm vụ tuần (+${addedCoins} xu)`
        );
        if (!coinRes.success) return coinRes;
        wallet = coinRes.wallet;
      }

      wallet.claimed_quests = Array.from(new Set([...(wallet.claimed_quests || []), ...claimedQuests]));
      wallet.updated_at = new Date().toISOString();
      saveLocalMockState(state);

      return {
        success: true,
        message: `Đã nhận thành công +${addedCoins} Xu CLB!`,
        data: {
          mssv,
          added_coins: addedCoins,
          coins_balance: wallet.coins_balance,
          claimed_quests: [...wallet.claimed_quests]
        }
      };
    }

    // ------------------------------------------------------------------
    // 8. CAMPAIGNS & EVENT BULK EMAIL
    // ------------------------------------------------------------------
    case 'getAllCampaigns':
      return {
        success: true,
        data: (state.campaigns || []).map(c => ({ ...c, config: { ...(c.config || {}) } }))
      };

    case 'getActiveCampaign': {
      const active = (state.campaigns || []).find(c => c.is_active) || null;
      return {
        success: true,
        data: active ? { ...active, config: { ...(active.config || {}) } } : null
      };
    }

    case 'setActiveCampaign': {
      const targetId = String(data.campaign_id || data.campaignId || data.id || '').trim().toUpperCase();
      if (!targetId) {
        return { success: false, message: 'Thiếu campaign_id!' };
      }

      if (targetId === 'NONE') {
        state.campaigns.forEach(c => { c.is_active = false; });
        saveLocalMockState(state);
        return {
          success: true,
          data: null,
          message: 'Đã tắt toàn bộ chiến dịch sự kiện!'
        };
      }

      let matched = null;
      state.campaigns.forEach(c => {
        if (c.campaign_id === targetId) {
          c.is_active = true;
          if (data.start_date || data.startDate) c.start_date = data.start_date || data.startDate;
          if (data.end_date || data.endDate) c.end_date = data.end_date || data.endDate;
          matched = c;
        } else {
          c.is_active = false;
        }
      });

      if (!matched) {
        return { success: false, message: `Không tìm thấy chiến dịch "${targetId}"!` };
      }

      saveLocalMockState(state);
      return {
        success: true,
        message: `Đã kích hoạt sự kiện: "${matched.title}"!`,
        data: { ...matched, config: { ...(matched.config || {}) } }
      };
    }

    case 'saveCampaignConfig': {
      const cid = String(data.campaign_id || data.campaignId || data.id || `CAMP_${Date.now().toString(36).toUpperCase()}`).trim().toUpperCase();
      let camp = state.campaigns.find(c => c.campaign_id === cid);

      const extraConfig = {};
      if (data.email_subject || data.emailSubject) extraConfig.email_subject = data.email_subject || data.emailSubject;
      if (data.email_template || data.emailTemplate) extraConfig.email_template = data.email_template || data.emailTemplate;
      if (data.target_audience || data.targetAudience) extraConfig.target_audience = data.target_audience || data.targetAudience;
      if (data.web_link || data.webLink) extraConfig.web_link = data.web_link || data.webLink;
      if (data.description) extraConfig.description = data.description;

      const incomingConfig = (data.config && typeof data.config === 'object') ? { ...data.config, ...extraConfig } : extraConfig;
      const shouldActivate = Boolean(data.is_active ?? data.isActive ?? data.setActive);

      if (shouldActivate) {
        state.campaigns.forEach(c => { c.is_active = false; });
      }

      if (camp) {
        if (data.title || data.name) camp.title = String(data.title || data.name).trim();
        if (data.start_date || data.startDate) camp.start_date = data.start_date || data.startDate;
        if (data.end_date || data.endDate) camp.end_date = data.end_date || data.endDate;
        if (data.is_active !== undefined || data.isActive !== undefined || data.setActive !== undefined) {
          camp.is_active = shouldActivate;
        }
        camp.config = { ...(camp.config || {}), ...incomingConfig };
      } else {
        camp = {
          campaign_id: cid,
          title: String(data.title || data.name || 'Chiến dịch mới').trim(),
          start_date: data.start_date || data.startDate || null,
          end_date: data.end_date || data.endDate || null,
          is_active: shouldActivate,
          config: incomingConfig
        };
        state.campaigns.unshift(camp);
      }

      saveLocalMockState(state);
      return {
        success: true,
        message: 'Đã lưu cấu hình lịch trình & nội dung thư sự kiện thành công!',
        data: { ...camp, config: { ...(camp.config || {}) } }
      };
    }

    case 'sendEventBulkEmail': {
      const activeCamp = state.campaigns.find(c => c.is_active) || state.campaigns[0] || {};
      const campaignId = String(data.campaign_id || data.campaignId || activeCamp.campaign_id || 'OCT20').trim().toUpperCase();
      const campaign = state.campaigns.find(c => c.campaign_id === campaignId) || activeCamp;
      const cfg = (campaign && campaign.config) || {};
      const targetFilter = String(data.target_filter || data.targetFilter || cfg.target_audience || 'all').trim().toLowerCase();
      const subject = String(data.subject || cfg.email_subject || `[VNUF2-ITC] Thông báo sự kiện ${campaign.title || campaignId}`);

      let targetMembers = state.members.filter(m => m.is_active !== false);
      if (targetFilter === 'female') {
        targetMembers = targetMembers.filter(m => m.gender === 'female');
      }

      const selectedList = data.selected_mssvs || data.selectedMssvs;
      if (Array.isArray(selectedList) && selectedList.length > 0) {
        const selectedSet = new Set(selectedList.map(cleanMssv));
        targetMembers = targetMembers.filter(m => selectedSet.has(m.mssv));
      }

      const defaultGift = (state.gifts_catalog || []).find(g => g.campaign_id === campaignId);
      const giftName = defaultGift ? defaultGift.gift_name : 'Quà Đặc Quyền Học Thuật';

      const logs = [];
      let sentCount = 0;
      let skippedNoEmailCount = 0;

      for (const m of targetMembers) {
        const email = String(m.email || '').trim();
        const hasValidEmail = email.includes('@');
        if (hasValidEmail) {
          sentCount++;
          logs.push({
            mssv: m.mssv,
            full_name: m.full_name,
            email,
            status: 'sent',
            gift_name: giftName,
            sent_at: new Date().toISOString()
          });
        } else {
          skippedNoEmailCount++;
          logs.push({
            mssv: m.mssv,
            full_name: m.full_name,
            email: '',
            status: 'skipped_no_email',
            gift_name: giftName,
            sent_at: null
          });
        }
      }

      state.last_email_dispatch = {
        campaign_id: campaignId,
        subject,
        target_filter: targetFilter,
        dispatched_at: new Date().toISOString(),
        total_target: targetMembers.length,
        sent_count: sentCount,
        skipped_no_email_count: skippedNoEmailCount,
        logs
      };
      saveLocalMockState(state);

      return {
        success: true,
        message: `Đã gửi thành công ${sentCount} email tới các thành viên! (${skippedNoEmailCount} bạn thiếu email)`,
        data: state.last_email_dispatch
      };
    }

    case 'getPrivilegeBoxConfig': {
      return {
        success: true,
        data: state.privilege_box_config || null
      };
    }

    case 'savePrivilegeBoxConfig': {
      state.privilege_box_config = data.config || {};
      saveLocalMockState(state);
      return {
        success: true,
        message: 'Đã lưu cấu hình Kho Quà & Đặc Quyền!',
        data: state.privilege_box_config
      };
    }

    case 'updateMemberGiftStatus': {
      const targetId = data.id ?? data.gift_row_id;
      const claimCode = String(data.claim_code || data.claimCode || '').trim();
      const newStatus = String(data.status || '').trim().toLowerCase();
      const gift = (state.member_gifts || []).find(g =>
        (targetId !== undefined && targetId !== null && eqId(g.id, targetId)) ||
        (claimCode && String(g.claim_code || '').trim() === claimCode)
      );
      if (!gift) return { success: false, message: 'Không tìm thấy voucher quà tặng!' };
      gift.status = newStatus;
      if (newStatus === 'used') gift.used_at = new Date().toISOString();
      else if (newStatus === 'active') gift.used_at = null;
      saveLocalMockState(state);
      return { success: true, message: `Đã cập nhật trạng thái quà thành "${newStatus}"!`, data: enrichMemberGift(state, gift) };
    }

    case 'grantMemberGift': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const giftId = String(data.gift_id || data.giftId || '').trim();
      const giftName = String(data.gift_name || data.giftName || giftId).trim();
      const giftType = String(data.gift_type || data.giftType || 'privilege').trim();
      const bonusValue = Number(data.bonus_value ?? data.bonusValue ?? 0) || 0;
      const campaignId = data.campaign_id || data.campaignId || null;
      if (!mssv || !giftId) return { success: false, message: 'Thiếu MSSV hoặc mã phần quà!' };

      if (!Array.isArray(state.gifts_catalog)) state.gifts_catalog = [];
      if (!state.gifts_catalog.find(c => c.gift_id === giftId)) {
        state.gifts_catalog.push({ gift_id: giftId, campaign_id: campaignId, gift_name: giftName, gift_type: giftType, bonus_value: bonusValue });
      }
      const newGift = {
        id: nextIntId(state.member_gifts),
        mssv,
        gift_id: giftId,
        campaign_id: campaignId,
        claim_code: `ADM-${giftId.slice(0, 8).toUpperCase()}-${Date.now().toString(36).slice(-5).toUpperCase()}`,
        status: 'active',
        claimed_at: new Date().toISOString(),
        used_at: null,
        applied_session_id: null
      };
      state.member_gifts.unshift(newGift);
      saveLocalMockState(state);
      return { success: true, message: `Đã cấp tặng "${giftName}" cho ${mssv}!`, data: enrichMemberGift(state, newGift) };
    }

    case 'getMemberAnnouncements': {
      return {
        success: true,
        data: Array.isArray(state.member_announcements) ? state.member_announcements : []
      };
    }

    case 'getMemberNotificationReads': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const map = state.member_notif_reads || {};
      return {
        success: true,
        data: Array.isArray(map[mssv]) ? map[mssv] : []
      };
    }

    case 'saveMemberNotificationReads': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      if (!state.member_notif_reads) state.member_notif_reads = {};
      state.member_notif_reads[mssv] = Array.isArray(data.read_ids) ? data.read_ids.slice(-150) : [];
      saveLocalMockState(state);
      return { success: true, data: state.member_notif_reads[mssv] };
    }

    case 'getVisualLabProgress': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const rows = Array.isArray(state.vlab_lesson_progress) ? state.vlab_lesson_progress : [];
      const filtered = rows.filter((r) => cleanMssv(r.mssv) === mssv && (!data.lesson_id || r.lesson_id === data.lesson_id));
      return { success: true, data: filtered };
    }

    case 'syncVisualLabProgress': {
      const mssv = cleanMssv(data.mssv || data.MSSV || state.active_mssv || '2351120015');
      const lessonId = String(data.lesson_id || '').trim();
      const stepId = String(data.step_id || '').trim();
      const awardCoins = Number(data.award_coins ?? data.newly_awarded_coins) || 0;
      const incomingSteps = Array.isArray(data.completed_step_ids) ? data.completed_step_ids : [];
      if (!Array.isArray(state.vlab_lesson_progress)) state.vlab_lesson_progress = [];
      let row = state.vlab_lesson_progress.find((r) => cleanMssv(r.mssv) === mssv && r.lesson_id === lessonId);
      if (!row) {
        row = { id: state.vlab_lesson_progress.length + 1, mssv, lesson_id: lessonId, completed_step_ids: [], earned_coins: 0, updated_at: new Date().toISOString() };
        state.vlab_lesson_progress.push(row);
      }
      row.completed_step_ids = Array.from(new Set([...(row.completed_step_ids || []), ...incomingSteps]));
      row.updated_at = new Date().toISOString();

      let awarded = 0;
      let newBalance = null;
      if (awardCoins > 0 && stepId) {
        const refId = `VLAB:${lessonId}:${stepId}`;
        if (!Array.isArray(state.coin_transactions)) state.coin_transactions = [];
        const already = state.coin_transactions.some((t) => cleanMssv(t.mssv) === mssv && t.transaction_type === 'LAB_SOLVE' && t.reference_id === refId);
        if (!already) {
          awarded = awardCoins;
          row.earned_coins = (Number(row.earned_coins) || 0) + awarded;
          const member = (state.members || []).find((m) => cleanMssv(m.mssv) === mssv);
          if (member) {
            member.coins_balance = (Number(member.coins_balance) || 0) + awarded;
            newBalance = member.coins_balance;
          }
          state.coin_transactions.unshift({
            id: state.coin_transactions.length + 1,
            mssv,
            amount: awarded,
            transaction_type: 'LAB_SOLVE',
            reference_id: refId,
            note: `Hoàn thành Lab ${lessonId} (${stepId})`,
            created_at: new Date().toISOString()
          });
        }
      }
      saveLocalMockState(state);
      return {
        success: true,
        data: {
          lesson_id: lessonId,
          completed_step_ids: row.completed_step_ids,
          earned_coins: row.earned_coins,
          newly_awarded_coins: awarded,
          new_balance: newBalance
        }
      };
    }

    case 'getLabProblems': {
      return { success: true, data: Array.isArray(state.lab_problems) ? state.lab_problems : [] };
    }

    case 'getLabSubmissions': {
      const mssv = cleanMssv(data.mssv || data.MSSV);
      const rows = Array.isArray(state.lab_submissions) ? state.lab_submissions : [];
      return { success: true, data: mssv ? rows.filter((r) => cleanMssv(r.mssv) === mssv) : rows };
    }

    case 'submitLabSolution': {
      const mssv = cleanMssv(data.mssv || data.MSSV || state.active_mssv || '2351120015');
      if (!Array.isArray(state.lab_submissions)) state.lab_submissions = [];
      const sub = {
        id: state.lab_submissions.length + 1,
        problem_id: Number(data.problem_id) || 1,
        mssv,
        code_json: data.code_json || {},
        passed_count: Number(data.passed_count) || 0,
        total_count: Number(data.total_count) || 0,
        exec_time_ms: Number(data.exec_time_ms) || 0,
        status: Number(data.total_count) > 0 && Number(data.passed_count) >= Number(data.total_count) ? 'passed' : 'failed',
        submitted_at: new Date().toISOString()
      };
      state.lab_submissions.unshift(sub);
      saveLocalMockState(state);
      return { success: true, data: { submission_id: sub.id, status: sub.status, newly_awarded_coins: 0 } };
    }

    case 'saveLabProblem': {
      if (!Array.isArray(state.lab_problems)) state.lab_problems = [];
      const lessonCode = data.lesson_code ? String(data.lesson_code).trim() : '';
      const existingIdx = lessonCode
        ? state.lab_problems.findIndex((p) => String(p.lesson_code || '').trim() === lessonCode)
        : (data.id ? state.lab_problems.findIndex((p) => Number(p.id) === Number(data.id)) : -1);
      if (existingIdx >= 0) {
        const updated = { ...state.lab_problems[existingIdx], ...data, updated_at: new Date().toISOString() };
        state.lab_problems[existingIdx] = updated;
        saveLocalMockState(state);
        return { success: true, data: updated };
      }
      const item = { id: state.lab_problems.length + 1, ...data, created_at: new Date().toISOString() };
      state.lab_problems.push(item);
      saveLocalMockState(state);
      return { success: true, data: item };
    }

    default:
      return { success: false, message: `Hành động Mock "${action}" chưa được hỗ trợ!` };
  }
}

export const mockCallApi = handleMockAction;
