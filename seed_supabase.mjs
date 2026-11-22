/**
 * Script nạp dữ liệu mẫu tự động lên Supabase qua REST API
 * Sử dụng: node seed_supabase.mjs [SUPABASE_URL] [SUPABASE_SERVICE_ROLE_OR_ANON_KEY]
 */

import { INITIAL_MOCK_DATA } from './frontend/services/mockData.js';
import { SUPABASE_CONFIG } from './frontend/services/api.js';

const url = process.argv[2] || process.env.SUPABASE_URL || SUPABASE_CONFIG.DEFAULT_URL;
const key = process.argv[3] || process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_CONFIG.DEFAULT_ANON_KEY;

if (!url || !key || url.startsWith('YOUR_') || key.startsWith('YOUR_')) {
  console.error('\n[LỖI] Chưa có thông tin Supabase URL và Key!');
  console.log('\nCách sử dụng:');
  console.log('  1. Chạy trực tiếp qua lệnh terminal:');
  console.log('     node seed_supabase.mjs "https://xyz.supabase.co" "eyJhbGci..."');
  console.log('  2. Hoặc điền sẵn vào file frontend/services/api.js tại SUPABASE_CONFIG rồi chạy lại.');
  console.log('  3. Hoặc vào Supabase SQL Editor và chạy trực tiếp file supabase_seed.sql\n');
  process.exit(1);
}

const cleanUrl = url.replace(/\/+$/, '');

function formatDate(val, defaultVal = '2026-10-18') {
  if (!val) return defaultVal;
  const str = String(val).trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const parts = str.split('/');
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }
  const dObj = new Date(str);
  if (!isNaN(dObj.getTime())) return dObj.toISOString().split('T')[0];
  return defaultVal;
}

function formatIso(val, defaultIso = '2026-10-18T19:00:00Z') {
  if (!val) return defaultIso;
  const str = String(val).trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const parts = str.split('/');
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00Z`;
  }
  const dObj = new Date(str);
  if (!isNaN(dObj.getTime())) return dObj.toISOString();
  return defaultIso;
}

async function postBatch(tableName, rows, onConflictCol = '') {
  const endpoint = `${cleanUrl}/rest/v1/${tableName}${onConflictCol ? `?on_conflict=${onConflictCol}` : ''}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Prefer': 'resolution=merge-duplicates'
    },
    body: JSON.stringify(rows)
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error(`  ✗ Thất bại khi nạp bảng ${tableName}:`, txt);
  } else {
    console.log(`  ✓ Đã nạp thành công ${rows.length} bản ghi vào bảng "${tableName}"`);
  }
}

async function run() {
  console.log(`\n=== ĐANG NẠP DỮ LIỆU LÊN SUPABASE (${cleanUrl}) ===\n`);

  // 1. Members
  const members = INITIAL_MOCK_DATA.members.map(m => ({
    mssv: String(m.MSSV).trim(),
    full_name: m.HoTen,
    email: m.Email,
    class_name: m.Lop || m['Lớp'] || '',
    department: m.Ban || 'Ban học thuật',
    role: m.Role || 'MEMBER',
    status: m.TrangThai || 'Active',
    joined_at: formatDate(m.NgayThamGia, '2026-09-15'),
    gender: (m.Sex || m.sex || 'male').toLowerCase() === 'female' ? 'female' : 'male',
    gift_data: m.gift2010 || {}
  }));
  await postBatch('members', members, 'mssv');

  // 2. Attendance
  const attendance = INITIAL_MOCK_DATA.attendance.map(s => {
    let attendees = [];
    try {
      attendees = typeof s.DS_CoMat === 'string' ? JSON.parse(s.DS_CoMat || '[]') : (s.DS_CoMat || []);
    } catch (e) { attendees = []; }

    return {
      session_id: String(s.SessionID).trim(),
      title: s.TenBuoiHop,
      pin_code: s.MaPin || '',
      status: s.TrangThai || 'Closed',
      attendees_json: attendees,
      session_date: formatIso(s.NgayHop || s.NgayDienRa, '2026-10-18T19:00:00Z'),
      description: s.ChuDeChiTiet || s.NoiDungChuyenDe || '',
      document_url: s.LinkSlide || s.LinkTaiLieu || '',
      category_tag: s.TagChuyenDe || 'GENERAL',
      location: s.PhongHop || s.PhongHoc || 'Lab 301'
    };
  });
  await postBatch('attendance_sessions', attendance, 'session_id');

  // 3. Tasks
  const tasks = INITIAL_MOCK_DATA.tasks.map(t => ({
    task_id: String(t.TaskID).trim(),
    title: t.TieuDe,
    description: t.MoTa || '',
    assignee_type: t.NguoiNhan || 'ALL',
    deadline: t.Deadline ? new Date(t.Deadline).toISOString() : new Date(Date.now() + 7 * 86400000).toISOString(),
    folder_id: t.FolderID || '',
    status: t.TrangThai || 'Open',
    session_id: t.SessionID || null
  }));
  await postBatch('tasks', tasks, 'task_id');

  // 4. Documents
  const documents = INITIAL_MOCK_DATA.documents.map(d => ({
    doc_id: String(d.DocID).trim(),
    title: d.TenTaiLieu || d.TieuDe || 'Tài liệu học thuật',
    category: d.PhanLoai || d.LoaiTaiLieu || 'Chung',
    drive_url: d.LinkDrive || d.drive_url || 'https://drive.google.com',
    description: d.MoTa || ''
  }));
  await postBatch('documents', documents, 'doc_id');

  // 5. Quizzes
  const quizzes = INITIAL_MOCK_DATA.quizzes.map(q => {
    let questions = [];
    try { questions = typeof q.DanhSachCauHoi === 'string' ? JSON.parse(q.DanhSachCauHoi) : (q.DanhSachCauHoi || []); } catch (e) { questions = []; }

    return {
      quiz_id: String(q.QuizID || `QUIZ_${q.SessionID}`).trim(),
      session_id: String(q.SessionID).trim(),
      title: q.TieuDe,
      description: q.MoTa || '',
      duration_minutes: Number(q.ThoiGianLamBai) || 10,
      status: q.TrangThai === 'Open' ? 'Open' : (q.TrangThai === 'Closed' ? 'Closed' : 'Draft'),
      questions_json: questions,
      exam_question_limit: questions.length || 10
    };
  });
  await postBatch('quizzes', quizzes, 'quiz_id');

  // 6. Quiz Profiles
  const profiles = (INITIAL_MOCK_DATA.memberQuizProfiles || []).map(p => ({
    mssv: String(p.MSSV).trim(),
    streak_days: Number(p.StreakDays) || 0,
    last_active_date: formatDate(p.LastActiveDate, '2026-10-18'),
    total_answered: Number(p.TotalQuestionsAnswered) || 0,
    total_correct: Number(p.TotalCorrect) || 0,
    badges_json: p.Badges || [],
    wrong_ids_json: p.WrongQuestionIds || [],
    bookmarked_ids_json: p.BookmarkedQuestionIds || [],
    coins: Number(p.Coins) || 0,
    unlocked_privileges_json: p.ClaimedQuests || []
  }));
  await postBatch('quiz_profiles', profiles, 'mssv');

  // 7. Submissions
  const submissions = (INITIAL_MOCK_DATA.submissions || []).map(sub => ({
    sub_id: String(sub.SubID || `SUB_${sub.TaskID}_${sub.MSSV}`).trim(),
    task_id: String(sub.TaskID).trim(),
    mssv: String(sub.MSSV).trim(),
    student_name: sub.HoTen || '',
    student_email: sub.Email || '',
    file_name: sub.TenFile || 'BaiTap.pdf',
    drive_link: sub.LinkBaiNop || 'https://drive.google.com/',
    submitted_at: formatIso(sub.ThoiGianNop, '2026-10-18T10:00:00Z'),
    review_status: sub.TrangThaiDuyet === 'Approved' ? 'Approved' : (sub.TrangThaiDuyet === 'Rejected' ? 'Rejected' : 'Pending'),
    feedback: sub.NhanXet || ''
  }));
  await postBatch('submissions', submissions, 'sub_id');

  // 8. Quiz Results
  const quizResults = (INITIAL_MOCK_DATA.quizResults || []).map(r => ({
    result_id: String(r.ResultID || `RES_${r.QuizID}_${r.MSSV}`).trim(),
    quiz_id: String(r.QuizID || `QUIZ_${r.SessionID}`).trim(),
    session_id: String(r.SessionID).trim(),
    mssv: String(r.MSSV).trim(),
    student_name: r.HoTen || '',
    score: Number(r.DiemSo) || 0,
    correct_count: Number(r.SoCauDung) || 0,
    total_count: Number(r.TongSoCau) || 0,
    answers_json: r.ChiTietTraLoi || {},
    submitted_at: formatIso(r.ThoiGianNop, '2026-10-18T20:00:00Z'),
    time_spent_seconds: Number(r.ThoiGianLamGiay) || 0,
    is_official: r.IsOfficial !== false
  }));
  await postBatch('quiz_results', quizResults, 'result_id');

  // 9. System Configs (Campaigns & configs)
  const configs = (INITIAL_MOCK_DATA.campaigns || []).map(c => ({
    config_key: `campaign_${c.CampaignID}`,
    config_value: {
      campaign_id: c.CampaignID,
      title: c.Title || c.TieuDe || c.CampaignID,
      status: c.TrangThai || 'Inactive',
      config: c.Config || {}
    }
  }));
  await postBatch('system_configs', configs, 'config_key');

  console.log('\n=== HOÀN TẤT ĐỒNG BỘ DỮ LIỆU LÊN SUPABASE! ===\n');
}

run().catch(e => console.error('Lỗi thực thi:', e));
