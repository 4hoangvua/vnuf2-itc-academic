import fs from 'fs';
import { INITIAL_MOCK_DATA } from './frontend/services/mockData.js';

function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return "'" + String(val).replace(/'/g, "''") + "'";
}

function escDate(val, defaultVal = '2026-10-18') {
  if (!val) return `'${defaultVal}'::date`;
  const str = String(val).trim();
  // Nếu là dạng DD/MM/YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const parts = str.split('/');
    const d = parts[0].padStart(2, '0');
    const m = parts[1].padStart(2, '0');
    const y = parts[2];
    return `'${y}-${m}-${d}'::date`;
  }
  // Nếu đã là YYYY-MM-DD hoặc ISO
  const dObj = new Date(str);
  if (!isNaN(dObj.getTime())) {
    return `'${dObj.toISOString().split('T')[0]}'::date`;
  }
  return `'${defaultVal}'::date`;
}

function escTimestamp(val, defaultIso = '2026-10-18T19:00:00Z') {
  if (!val) return `'${defaultIso}'::timestamptz`;
  const str = String(val).trim();
  // Nếu là DD/MM/YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const parts = str.split('/');
    return `'${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00Z'::timestamptz`;
  }
  const dObj = new Date(str);
  if (!isNaN(dObj.getTime())) {
    return `'${dObj.toISOString()}'::timestamptz`;
  }
  return `'${defaultIso}'::timestamptz`;
}

function escJson(val, defaultEmpty = '[]') {
  if (val === null || val === undefined) return `'${defaultEmpty}'::jsonb`;
  let parsed = val;
  if (typeof val === 'string') {
    try {
      parsed = JSON.parse(val);
    } catch (e) {
      parsed = val;
    }
  }
  const jsonStr = JSON.stringify(parsed);
  return "'" + jsonStr.replace(/'/g, "''") + "'::jsonb";
}

let sql = '-- ====================================================================\n';
sql += '-- SCRIPT DỮ LIỆU BAN ĐẦU (SEED DATA) CHUẨN XÁC 100% CHO SUPABASE (POSTGRESQL)\n';
sql += '-- Dự án: Cổng Quản Lý Ban Học Thuật CLB Tin Học VNUF2\n';
sql += '-- Khớp hoàn toàn kiểu dữ liệu và tên cột với supabase_schema.sql\n';
sql += '-- ====================================================================\n\n';

// 1. Members
sql += '-- 1. BẢNG MEMBERS\n';
INITIAL_MOCK_DATA.members.forEach(m => {
  const mssv = esc(m.MSSV);
  const fullName = esc(m.HoTen);
  const email = esc(m.Email);
  const className = esc(m.Lop || m['Lớp'] || '');
  const dept = esc(m.Ban || 'Ban học thuật');
  const role = esc(m.Role || 'MEMBER');
  const status = esc(m.TrangThai || 'Active');
  const joinedAt = escDate(m.NgayThamGia, '2026-09-15');
  const gender = esc((m.Sex || m.sex || 'male').toLowerCase() === 'female' ? 'female' : 'male');
  const giftData = escJson(m.gift2010, '{}');

  sql += 'INSERT INTO members (mssv, full_name, email, class_name, department, role, status, joined_at, gender, gift_data)\n';
  sql += 'VALUES (' + [mssv, fullName, email, className, dept, role, status, joinedAt, gender, giftData].join(', ') + ')\n';
  sql += 'ON CONFLICT (mssv) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role, status = EXCLUDED.status, gift_data = EXCLUDED.gift_data;\n\n';
});

// 2. Attendance Sessions
sql += '-- 2. BẢNG ATTENDANCE_SESSIONS\n';
INITIAL_MOCK_DATA.attendance.forEach(s => {
  const sid = esc(s.SessionID);
  const title = esc(s.TenBuoiHop);
  const pin = esc(s.MaPin || '');
  const status = esc(s.TrangThai || 'Closed');
  let attendees = [];
  try {
    attendees = typeof s.DS_CoMat === 'string' ? JSON.parse(s.DS_CoMat || '[]') : (s.DS_CoMat || []);
  } catch (e) { attendees = []; }
  const attJson = escJson(attendees, '[]');
  const sDate = escTimestamp(s.NgayHop || s.NgayDienRa || '2026-10-18T19:00:00Z');
  const desc = esc(s.ChuDeChiTiet || s.NoiDungChuyenDe || '');
  const docUrl = esc(s.LinkSlide || s.LinkTaiLieu || '');
  const tag = esc(s.TagChuyenDe || 'GENERAL');
  const location = esc(s.PhongHop || s.PhongHoc || 'Lab 301');

  sql += 'INSERT INTO attendance_sessions (session_id, title, pin_code, status, attendees_json, session_date, description, document_url, category_tag, location)\n';
  sql += 'VALUES (' + [sid, title, pin, status, attJson, sDate, desc, docUrl, tag, location].join(', ') + ')\n';
  sql += 'ON CONFLICT (session_id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, pin_code = EXCLUDED.pin_code, attendees_json = EXCLUDED.attendees_json;\n\n';
});

// 3. Tasks
sql += '-- 3. BẢNG TASKS\n';
INITIAL_MOCK_DATA.tasks.forEach(t => {
  const tid = esc(t.TaskID);
  const title = esc(t.TieuDe);
  const desc = esc(t.MoTa || '');
  const assigneeType = esc(t.NguoiNhan || 'ALL');
  const dl = t.Deadline ? escTimestamp(t.Deadline) : "now() + INTERVAL '7 days'";
  const folderId = esc(t.FolderID || '');
  const status = esc(t.TrangThai || 'Open');
  const sid = t.SessionID ? esc(t.SessionID) : 'NULL';

  sql += 'INSERT INTO tasks (task_id, title, description, assignee_type, deadline, folder_id, status, session_id)\n';
  sql += 'VALUES (' + [tid, title, desc, assigneeType, dl, folderId, status, sid].join(', ') + ')\n';
  sql += 'ON CONFLICT (task_id) DO UPDATE SET title = EXCLUDED.title, deadline = EXCLUDED.deadline, status = EXCLUDED.status, description = EXCLUDED.description;\n\n';
});

// 4. Documents
sql += '-- 4. BẢNG DOCUMENTS\n';
INITIAL_MOCK_DATA.documents.forEach(d => {
  const did = esc(d.DocID);
  const title = esc(d.TenTaiLieu || d.TieuDe || 'Tài liệu học thuật');
  const cat = esc(d.PhanLoai || d.LoaiTaiLieu || 'Chung');
  const driveUrl = esc(d.LinkDrive || d.drive_url || 'https://drive.google.com');
  const desc = esc(d.MoTa || '');

  sql += 'INSERT INTO documents (doc_id, title, category, drive_url, description)\n';
  sql += 'VALUES (' + [did, title, cat, driveUrl, desc].join(', ') + ')\n';
  sql += 'ON CONFLICT (doc_id) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category, drive_url = EXCLUDED.drive_url;\n\n';
});

// 5. Quizzes
sql += '-- 5. BẢNG QUIZZES\n';
INITIAL_MOCK_DATA.quizzes.forEach(q => {
  const qid = esc(q.QuizID || `QUIZ_${q.SessionID}`);
  const sid = esc(q.SessionID);
  const title = esc(q.TieuDe);
  const desc = esc(q.MoTa || '');
  const dur = Number(q.ThoiGianLamBai) || 10;
  const status = esc(q.TrangThai === 'Open' ? 'Open' : (q.TrangThai === 'Closed' ? 'Closed' : 'Draft'));
  let questions = [];
  try {
    questions = typeof q.DanhSachCauHoi === 'string' ? JSON.parse(q.DanhSachCauHoi) : (q.DanhSachCauHoi || []);
  } catch (e) { questions = []; }
  const qJson = escJson(questions, '[]');
  const limit = questions.length || 10;

  sql += 'INSERT INTO quizzes (quiz_id, session_id, title, description, duration_minutes, status, questions_json, exam_question_limit)\n';
  sql += 'VALUES (' + [qid, sid, title, desc, dur, status, qJson, limit].join(', ') + ')\n';
  sql += 'ON CONFLICT (quiz_id) DO UPDATE SET title = EXCLUDED.title, questions_json = EXCLUDED.questions_json, status = EXCLUDED.status, duration_minutes = EXCLUDED.duration_minutes;\n\n';
});

// 6. Quiz Profiles
sql += '-- 6. BẢNG QUIZ_PROFILES\n';
(INITIAL_MOCK_DATA.memberQuizProfiles || []).forEach(p => {
  const mssv = esc(p.MSSV);
  const streak = Number(p.StreakDays) || 0;
  const lastActive = escDate(p.LastActiveDate, '2026-10-18');
  const totalAns = Number(p.TotalQuestionsAnswered) || 0;
  const totalCorr = Number(p.TotalCorrect) || 0;
  const badges = escJson(p.Badges || [], '[]');
  const wrongIds = escJson(p.WrongQuestionIds || [], '[]');
  const bookmarked = escJson(p.BookmarkedQuestionIds || [], '[]');
  const coins = Number(p.Coins) || 0;
  const privileges = escJson(p.ClaimedQuests || [], '[]');

  sql += 'INSERT INTO quiz_profiles (mssv, streak_days, last_active_date, total_answered, total_correct, badges_json, wrong_ids_json, bookmarked_ids_json, coins, unlocked_privileges_json)\n';
  sql += 'VALUES (' + [mssv, streak, lastActive, totalAns, totalCorr, badges, wrongIds, bookmarked, coins, privileges].join(', ') + ')\n';
  sql += 'ON CONFLICT (mssv) DO UPDATE SET streak_days = EXCLUDED.streak_days, total_answered = EXCLUDED.total_answered, total_correct = EXCLUDED.total_correct, coins = EXCLUDED.coins;\n\n';
});

// 7. Submissions
sql += '-- 7. BẢNG SUBMISSIONS\n';
(INITIAL_MOCK_DATA.submissions || []).forEach(sub => {
  const subId = esc(sub.SubID || `SUB_${sub.TaskID}_${sub.MSSV}`);
  const taskId = esc(sub.TaskID);
  const mssv = esc(sub.MSSV);
  const sName = esc(sub.HoTen || '');
  const sEmail = esc(sub.Email || '');
  const fName = esc(sub.TenFile || 'BaiTap.pdf');
  const dLink = esc(sub.LinkBaiNop || 'https://drive.google.com/');
  const subAt = escTimestamp(sub.ThoiGianNop || '2026-10-18T10:00:00Z');
  const rStatus = esc(sub.TrangThaiDuyet === 'Approved' ? 'Approved' : (sub.TrangThaiDuyet === 'Rejected' ? 'Rejected' : 'Pending'));
  const fb = esc(sub.NhanXet || '');

  sql += 'INSERT INTO submissions (sub_id, task_id, mssv, student_name, student_email, file_name, drive_link, submitted_at, review_status, feedback)\n';
  sql += 'VALUES (' + [subId, taskId, mssv, sName, sEmail, fName, dLink, subAt, rStatus, fb].join(', ') + ')\n';
  sql += 'ON CONFLICT (sub_id) DO UPDATE SET review_status = EXCLUDED.review_status, feedback = EXCLUDED.feedback;\n\n';
});

// 8. Quiz Results
sql += '-- 8. BẢNG QUIZ_RESULTS\n';
(INITIAL_MOCK_DATA.quizResults || []).forEach(r => {
  const rid = esc(r.ResultID || `RES_${r.QuizID}_${r.MSSV}`);
  const qid = esc(r.QuizID || `QUIZ_${r.SessionID}`);
  const sid = esc(r.SessionID);
  const mssv = esc(r.MSSV);
  const sName = esc(r.HoTen || '');
  const score = Number(r.DiemSo) || 0;
  const correct = Number(r.SoCauDung) || 0;
  const total = Number(r.TongSoCau) || 0;
  const answers = escJson(r.ChiTietTraLoi || {}, '{}');
  const subAt = escTimestamp(r.ThoiGianNop || '2026-10-18T20:00:00Z');
  const timeSpent = Number(r.ThoiGianLamGiay) || 0;
  const isOfficial = r.IsOfficial === false ? 'false' : 'true';

  sql += 'INSERT INTO quiz_results (result_id, quiz_id, session_id, mssv, student_name, score, correct_count, total_count, answers_json, submitted_at, time_spent_seconds, is_official)\n';
  sql += 'VALUES (' + [rid, qid, sid, mssv, sName, score, correct, total, answers, subAt, timeSpent, isOfficial].join(', ') + ')\n';
  sql += 'ON CONFLICT (result_id) DO UPDATE SET score = EXCLUDED.score, correct_count = EXCLUDED.correct_count, is_official = EXCLUDED.is_official;\n\n';
});

// 9. System Configs (Campaigns & Tham số hệ thống)
sql += '-- 9. BẢNG SYSTEM_CONFIGS (Chiến dịch & Cấu hình)\n';
(INITIAL_MOCK_DATA.campaigns || []).forEach(c => {
  const key = esc(`campaign_${c.CampaignID}`);
  const val = escJson({
    campaign_id: c.CampaignID,
    title: c.Title || c.TieuDe || c.CampaignID,
    status: c.TrangThai || 'Inactive',
    config: c.Config || {}
  }, '{}');

  sql += 'INSERT INTO system_configs (config_key, config_value)\n';
  sql += 'VALUES (' + [key, val].join(', ') + ')\n';
  sql += 'ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value, updated_at = now();\n\n';
});

fs.writeFileSync('supabase_seed.sql', sql, 'utf8');
console.log('Successfully regenerated supabase_seed.sql (' + sql.length + ' bytes)');
