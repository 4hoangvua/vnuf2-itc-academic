/**
 * Script nạp dữ liệu mẫu chuẩn Supabase Schema V2.2 (INT IDENTITY + snake_case)
 * Đọc dữ liệu từ: supabase/seed/cleaned_supabase_v2.json (tự động chuẩn hóa nếu file JSON còn khóa V2.0)
 *
 * Cách dùng:
 *   1. Kiểm tra dữ liệu tại local (không cần mạng):
 *      node supabase/seed/seed_supabase.mjs --dry-run
 *   2. Nạp lên Supabase thật (yêu cầu SERVICE_ROLE_KEY khi đã bật 02_rls_policies.sql):
 *      SUPABASE_URL="https://xyz.supabase.co" SUPABASE_SERVICE_ROLE_KEY="eyJ..." npm run seed:supabase
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SUPABASE_CONFIG, extractDriveId } from '../../frontend/services/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SEED_JSON_PATH = path.join(__dirname, 'cleaned_supabase_v2.json');

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const positional = args.filter(a => !a.startsWith('--'));

const url = (positional[0] || process.env.SUPABASE_URL || SUPABASE_CONFIG.DEFAULT_URL || '').replace(/\/+$/, '');
const key = positional[1] || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || '';

// Thứ tự nạp chuẩn theo cây phụ thuộc Khóa Ngoại (Foreign Key Topological Order)
const SEED_ORDER = [
  { table: 'campaigns', conflict: 'campaign_id' },
  { table: 'gifts_catalog', conflict: 'gift_id' },
  { table: 'members', conflict: 'mssv' },
  { table: 'attendance_sessions', conflict: 'id' },
  { table: 'session_attendees', conflict: 'session_id,mssv' },
  { table: 'member_wallets', conflict: 'mssv' },
  { table: 'coin_transactions', conflict: 'id' },
  { table: 'member_gifts', conflict: 'id' },
  { table: 'tasks', conflict: 'id' },
  { table: 'submissions', conflict: 'id' },
  { table: 'documents', conflict: 'id' },
  { table: 'quizzes', conflict: 'id' },
  { table: 'quiz_results', conflict: 'id' },
  { table: 'absence_requests', conflict: 'id' }
];

/**
 * Chuẩn hóa dataset từ cleaned_supabase_v2.json sang đúng lược đồ PostgreSQL V2.2
 * (ánh xạ các khóa chuỗi V2.0 như session_id/task_id/quiz_id/sub_id sang khóa INT tự tăng)
 */
export function normalizeDatasetToV22(raw) {
  const sessionIdMap = new Map();
  const taskIdMap = new Map();
  const quizIdMap = new Map();

  const campaigns = (raw.campaigns || []).map(c => ({
    campaign_id: c.campaign_id,
    title: c.title,
    start_date: c.start_date || null,
    end_date: c.end_date || null,
    is_active: c.is_active !== undefined ? Boolean(c.is_active) : false,
    config: c.config || {}
  }));

  const gifts_catalog = (raw.gifts_catalog || []).map(g => ({
    gift_id: g.gift_id,
    campaign_id: g.campaign_id || null,
    gift_name: g.gift_name,
    gift_type: g.gift_type,
    bonus_value: Number(g.bonus_value) || 0,
    description: g.description || '',
    icon: g.icon || 'fa-solid fa-gift'
  }));

  const members = (raw.members || []).map(m => ({
    mssv: String(m.mssv || '').trim().toUpperCase(),
    full_name: m.full_name || '',
    email: m.email || null,
    class_name: m.class_name || '',
    department: m.department || 'Ban Học Thuật',
    role: String(m.role || 'member').toLowerCase() === 'admin' ? 'admin' : 'member',
    is_active: m.is_active !== undefined ? Boolean(m.is_active) : String(m.status || 'active').toLowerCase() !== 'inactive',
    gender: String(m.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male',
    joined_at: m.joined_at || null
  }));

  const attendance_sessions = (raw.attendance_sessions || []).map((s, idx) => {
    const intId = Number.isInteger(s.id) ? s.id : idx + 1;
    if (s.session_id) sessionIdMap.set(String(s.session_id).trim(), intId);
    return {
      id: intId,
      title: s.title || '',
      pin_code: s.pin_code || '',
      is_open: s.is_open !== undefined ? Boolean(s.is_open) : String(s.status || '').toLowerCase() === 'open',
      session_date: s.session_date,
      description: s.description || '',
      drive_folder_id: extractDriveId(s.drive_folder_id || s.document_url || '') || '',
      category_tag: s.category_tag || 'GENERAL',
      location: s.location || ''
    };
  });

  const session_attendees = (raw.session_attendees || []).map(a => ({
    session_id: Number.isInteger(a.session_id) ? a.session_id : (sessionIdMap.get(String(a.session_id).trim()) || 1),
    mssv: String(a.mssv || '').trim().toUpperCase(),
    checkin_at: a.checkin_at || new Date().toISOString(),
    method: ['pin', 'admin_manual', 'qr'].includes(String(a.method || '').toLowerCase()) ? String(a.method).toLowerCase() : 'pin',
    note: a.note || ''
  }));

  const member_wallets = (raw.member_wallets || []).map(w => ({
    mssv: String(w.mssv || '').trim().toUpperCase(),
    coins_balance: Number(w.coins_balance) || 0,
    streak_days: Number(w.streak_days) || 0,
    last_active_date: w.last_active_date || null,
    total_answered: Number(w.total_answered) || 0,
    total_correct: Number(w.total_correct) || 0,
    badges: Array.isArray(w.badges) ? w.badges : (Array.isArray(w.badges_json) ? w.badges_json : []),
    wrong_q_ids: Array.isArray(w.wrong_q_ids) ? w.wrong_q_ids : (Array.isArray(w.wrong_ids_json) ? w.wrong_ids_json : []),
    bookmarked_q_ids: Array.isArray(w.bookmarked_q_ids) ? w.bookmarked_q_ids : (Array.isArray(w.bookmarked_ids_json) ? w.bookmarked_ids_json : [])
  }));

  const coin_transactions = (raw.coin_transactions || []).map((tx, idx) => ({
    id: Number.isInteger(tx.id) ? tx.id : idx + 1,
    mssv: String(tx.mssv || '').trim().toUpperCase(),
    amount: Number(tx.amount) || 0,
    transaction_type: tx.transaction_type || 'COIN_ADJUST',
    reference_id: tx.reference_id || null,
    note: tx.note || '',
    created_at: tx.created_at || new Date().toISOString()
  }));

  const member_gifts = (raw.member_gifts || []).map((mg, idx) => ({
    id: Number.isInteger(mg.id) ? mg.id : idx + 1,
    mssv: String(mg.mssv || '').trim().toUpperCase(),
    gift_id: mg.gift_id,
    campaign_id: mg.campaign_id || null,
    claim_code: mg.claim_code,
    status: ['active', 'used', 'expired', 'revoked'].includes(String(mg.status || '').toLowerCase()) ? String(mg.status).toLowerCase() : 'active',
    claimed_at: mg.claimed_at || new Date().toISOString(),
    used_at: mg.used_at || null,
    applied_session_id: mg.applied_session_id ? (Number.isInteger(mg.applied_session_id) ? mg.applied_session_id : sessionIdMap.get(String(mg.applied_session_id).trim()) || null) : null
  }));

  const tasks = (raw.tasks || []).map((t, idx) => {
    const intId = Number.isInteger(t.id) ? t.id : idx + 1;
    if (t.task_id) taskIdMap.set(String(t.task_id).trim(), intId);
    return {
      id: intId,
      session_id: t.session_id ? (Number.isInteger(t.session_id) ? t.session_id : sessionIdMap.get(String(t.session_id).trim()) || null) : null,
      title: t.title || '',
      description: t.description || '',
      assignee_type: t.assignee_type || 'ALL',
      deadline: t.deadline || null,
      folder_id: extractDriveId(t.folder_id || '') || '',
      is_open: t.is_open !== undefined ? Boolean(t.is_open) : String(t.status || 'open').toLowerCase() === 'open'
    };
  });

  const submissions = (raw.submissions || []).map((s, idx) => ({
    id: Number.isInteger(s.id) ? s.id : idx + 1,
    task_id: Number.isInteger(s.task_id) ? s.task_id : (taskIdMap.get(String(s.task_id).trim()) || 1),
    mssv: String(s.mssv || '').trim().toUpperCase(),
    file_name: s.file_name || 'BaiTap.docx',
    drive_file_id: extractDriveId(s.drive_file_id || s.drive_link || '') || '',
    submitted_at: s.submitted_at || new Date().toISOString(),
    status: ['pending', 'approved', 'rejected'].includes(String(s.status || s.review_status || '').toLowerCase())
      ? String(s.status || s.review_status).toLowerCase()
      : 'pending',
    feedback: s.feedback || ''
  }));

  const documents = (raw.documents || []).map((d, idx) => ({
    id: Number.isInteger(d.id) ? d.id : idx + 1,
    title: d.title || '',
    category: d.category || 'Chung',
    drive_folder_id: extractDriveId(d.drive_folder_id || d.drive_url || '') || '',
    description: d.description || ''
  }));

  const quizzes = (raw.quizzes || []).map((q, idx) => {
    const intId = Number.isInteger(q.id) ? q.id : idx + 1;
    if (q.quiz_id) quizIdMap.set(String(q.quiz_id).trim(), intId);
    const st = String(q.status || 'draft').toLowerCase();
    return {
      id: intId,
      session_id: q.session_id ? (Number.isInteger(q.session_id) ? q.session_id : sessionIdMap.get(String(q.session_id).trim()) || null) : null,
      title: q.title || '',
      description: q.description || '',
      duration_minutes: Number(q.duration_minutes) || 10,
      status: ['draft', 'open', 'closed'].includes(st) ? st : 'draft',
      questions_json: q.questions_json || [],
      exam_question_limit: Number(q.exam_question_limit) || 10
    };
  });

  const quiz_results = (raw.quiz_results || []).map((r, idx) => ({
    id: Number.isInteger(r.id) ? r.id : idx + 1,
    quiz_id: Number.isInteger(r.quiz_id) ? r.quiz_id : (quizIdMap.get(String(r.quiz_id).trim()) || 1),
    mssv: String(r.mssv || '').trim().toUpperCase(),
    score: Number(r.score) || 0,
    correct_count: Number(r.correct_count) || 0,
    total_count: Number(r.total_count) || 0,
    answers_json: r.answers_json || {},
    time_spent_seconds: Number(r.time_spent_seconds) || 0,
    is_official: r.is_official !== undefined ? Boolean(r.is_official) : true,
    submitted_at: r.submitted_at || new Date().toISOString()
  }));

  const absence_requests = (raw.absence_requests || []).map((a, idx) => {
    const st = String(a.status || a.approval_status || 'pending').toLowerCase();
    return {
      id: Number.isInteger(a.id) ? a.id : idx + 1,
      session_id: Number.isInteger(a.session_id) ? a.session_id : (sessionIdMap.get(String(a.session_id).trim()) || 1),
      mssv: String(a.mssv || '').trim().toUpperCase(),
      reason: a.reason || '',
      details: a.details || '',
      evidence_link: a.evidence_link || '',
      status: ['pending', 'approved', 'rejected', 'cancelled'].includes(st) ? st : 'pending',
      feedback: a.feedback || '',
      reviewer_mssv: a.reviewer_mssv ? String(a.reviewer_mssv).trim().toUpperCase() : null,
      submitted_at: a.submitted_at || new Date().toISOString(),
      reviewed_at: a.reviewed_at || null
    };
  });

  return {
    campaigns,
    gifts_catalog,
    members,
    attendance_sessions,
    session_attendees,
    member_wallets,
    coin_transactions,
    member_gifts,
    tasks,
    submissions,
    documents,
    quizzes,
    quiz_results,
    absence_requests
  };
}

async function postBatch(tableName, rows, onConflictCol) {
  if (!Array.isArray(rows) || rows.length === 0) {
    console.log(`  - Bỏ qua "${tableName}" (0 bản ghi)`);
    return true;
  }

  const endpoint = `${url}/rest/v1/${tableName}${onConflictCol ? `?on_conflict=${encodeURIComponent(onConflictCol)}` : ''}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    },
    body: JSON.stringify(rows)
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error(`  ✗ Thất bại "${tableName}" (HTTP ${res.status}):`, txt);
    return false;
  }

  console.log(`  ✓ Đã nạp ${rows.length} bản ghi -> "${tableName}"`);
  return true;
}

async function syncSequences() {
  const res = await fetch(`${url}/rest/v1/rpc/sync_identity_sequences`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json'
    },
    body: '{}'
  });
  if (res.ok) {
    console.log('  ✓ Đã đồng bộ IDENTITY sequences (sync_identity_sequences)');
  } else {
    console.warn('  ⚠ Không gọi được sync_identity_sequences (có thể cần chạy hàm này trong supabase/01_schema.sql)');
  }
}

async function run() {
  if (!fs.existsSync(SEED_JSON_PATH)) {
    console.error(`❌ Không tìm thấy file dữ liệu chuẩn hóa: ${SEED_JSON_PATH}`);
    process.exit(1);
  }

  const rawDataset = JSON.parse(fs.readFileSync(SEED_JSON_PATH, 'utf-8'));
  const dataset = normalizeDatasetToV22(rawDataset);

  if (isDryRun) {
    console.log('\n=== [DRY-RUN] KIỂM TRA DỮ LIỆU SEED CHUẨN SUPABASE V2.2 ===');
    let totalRows = 0;
    for (const item of SEED_ORDER) {
      const rows = dataset[item.table];
      if (!Array.isArray(rows)) {
        console.error(`❌ Thiếu mảng dữ liệu cho bảng "${item.table}"`);
        process.exit(1);
      }
      totalRows += rows.length;
      console.log(`  ✓ ${item.table}: ${rows.length} bản ghi (on_conflict=${item.conflict})`);
    }
    console.log(`\n🎉 DRY-RUN HỢP LỆ: ${SEED_ORDER.length} bảng, ${totalRows} bản ghi đã chuẩn hóa V2.2 sẵn sàng nạp!\n`);
    return;
  }

  if (!url || !key || url.startsWith('YOUR_') || key.startsWith('YOUR_')) {
    console.error('\n❌ Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY!');
    console.log('Cách dùng:');
    console.log('  SUPABASE_URL="https://xyz.supabase.co" SUPABASE_SERVICE_ROLE_KEY="eyJ..." npm run seed:supabase');
    console.log('  Hoặc kiểm tra offline: node supabase/seed/seed_supabase.mjs --dry-run\n');
    process.exit(1);
  }

  console.log(`\n=== NẠP DỮ LIỆU MẪU SUPABASE V2.2 (${url}) ===\n`);
  let hasError = false;
  for (const item of SEED_ORDER) {
    const ok = await postBatch(item.table, dataset[item.table] || [], item.conflict);
    if (!ok) hasError = true;
  }

  await syncSequences();
  if (hasError) {
    console.error('\n⚠ Quá trình nạp có lỗi. Kiểm tra quyền SERVICE_ROLE_KEY hoặc thứ tự bảng.\n');
    process.exit(1);
  }
  console.log('\n🎉 HOÀN TẤT NẠP DỮ LIỆU MẪU V2.2!\n');
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMainModule) {
  run().catch(err => {
    console.error('❌ Lỗi thực thi seed_supabase.mjs:', err);
    process.exit(1);
  });
}
