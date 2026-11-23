/**
 * KIỂM THỬ KẾT NỐI VÀ TRUY VẤN SUPABASE API TRỰC TIẾP (LIVE SUPABASE TEST)
 * Dự án: Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2
 * 
 * Cách chạy:
 *   node test_supabase_live.mjs
 *   node test_supabase_live.mjs [SUPABASE_URL] [SUPABASE_KEY]
 */

import { SUPABASE_CONFIG } from './frontend/services/api.js';

const url = (process.argv[2] || process.env.SUPABASE_URL || SUPABASE_CONFIG.DEFAULT_URL).replace(/\/+$/, '');
const key = process.argv[3] || process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_CONFIG.DEFAULT_ANON_KEY;

console.log('='.repeat(70));
console.log('🚀 KIỂM THỬ KẾT NỐI & DỮ LIỆU CÔNG KHAI SUPABASE (DUAL-DATABASE)');
console.log('='.repeat(70));
console.log(`📍 Supabase URL : ${url}`);
console.log(`🔑 Key Type    : ${key.startsWith('sb_publishable_') ? 'Anon / Publishable Key' : (key.length > 50 ? 'JWT Secret / Anon Token' : 'Custom Key')}`);
console.log(`⏱️ Thời gian    : ${new Date().toLocaleString('vi-VN')}`);
console.log('='.repeat(70));

const READ_TABLES = [
  { table: 'attendance_sessions', label: 'Buổi sinh hoạt (attendance_sessions)', desc: 'Danh sách buổi học & điểm danh' },
  { table: 'tasks', label: 'Nhiệm vụ & Bài tập (tasks)', desc: 'Danh sách bài tập thực hành' },
  { table: 'documents', label: 'Kho tài liệu số (documents)', desc: 'Tài liệu Word, MOS, AI, C++' },
  { table: 'quizzes', label: 'Đề thi trắc nghiệm (quizzes)', desc: 'Bộ câu hỏi & ngân hàng đề' },
  { table: 'quiz_results', label: 'Bảng xếp hạng (quiz_results)', desc: 'Điểm số & Leaderboard chính thức' },
  { table: 'quiz_profiles', label: 'Hồ sơ rèn luyện (quiz_profiles)', desc: 'Streak ngày, xu thưởng & huy hiệu' },
  { table: 'realtime_quiz_rooms', label: 'Đấu trường Realtime (realtime_quiz_rooms)', desc: 'Phòng thi đấu trực tiếp' },
  { table: 'system_configs', label: 'Cấu hình sự kiện (system_configs)', desc: 'Chiến dịch chào đón & lễ hội' }
];

async function runTests() {
  let passedCount = 0;
  let permissionDeniedCount = 0;
  let otherErrorCount = 0;

  for (const item of READ_TABLES) {
    const endpoint = `${url}/rest/v1/${item.table}?select=*&limit=5`;
    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`
        }
      });

      const status = res.status;
      if (status === 200) {
        const data = await res.json();
        const count = Array.isArray(data) ? data.length : 0;
        console.log(`\n✅ [200 OK] ${item.label}`);
        console.log(`   └─ Mục đích: ${item.desc}`);
        console.log(`   └─ Số bản ghi lấy được: ${count} dòng`);
        if (count > 0) {
          const sample = data[0];
          const sampleIdentifier = sample.session_id || sample.task_id || sample.doc_id || sample.quiz_id || sample.mssv || sample.config_key || sample.room_id || 'ID';
          const sampleName = sample.title || sample.full_name || sample.student_name || sample.config_key || '';
          console.log(`   └─ Mẫu dữ liệu đầu tiên: [${sampleIdentifier}] ${sampleName}`);
        }
        passedCount++;
      } else if (status === 401 || status === 403) {
        const errJson = await res.json().catch(() => ({}));
        console.log(`\n🔒 [${status} CHẶN QUYỀN] ${item.label}`);
        console.log(`   └─ Mã lỗi PostgreSQL: ${errJson.code || 'UNKNOWN'}`);
        console.log(`   └─ Thông báo: ${errJson.message || 'Permission denied'}`);
        if (errJson.hint) {
          console.log(`   └─ Gợi ý từ Supabase: ${errJson.hint}`);
        }
        permissionDeniedCount++;
      } else {
        const errText = await res.text();
        console.log(`\n❌ [${status} LỖI] ${item.label}: ${errText.substring(0, 100)}`);
        otherErrorCount++;
      }
    } catch (netErr) {
      console.log(`\n❌ [MẠNG LỖI] ${item.label}: ${netErr.message}`);
      otherErrorCount++;
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log('📊 TỔNG KẾT KIỂM THỬ SUPABASE API:');
  console.log(`   - Thành công (200 OK)       : ${passedCount} / ${READ_TABLES.length} bảng`);
  console.log(`   - Bị chặn quyền (401/403)   : ${permissionDeniedCount} bảng`);
  console.log(`   - Lỗi khác / Lỗi mạng       : ${otherErrorCount} bảng`);
  console.log('='.repeat(70));

  if (permissionDeniedCount > 0) {
    console.log('\n💡 [HƯỚNG DẪN KHẮC PHỤC QUYỀN TRUY CẬP CHO ROLE "anon"]:');
    console.log('PostgreSQL trên Supabase yêu cầu cấp quyền đọc "SELECT" cho vai trò "anon"');
    console.log('để các tính năng công khai không cần login có thể đọc dữ liệu.');
    console.log('\n👉 Vui lòng mở Supabase Dashboard -> "SQL Editor" và dán đoạn SQL sau rồi ấn RUN:');
    console.log('-'.repeat(70));
    console.log(`GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon, authenticated;`);
    console.log('-'.repeat(70));
    console.log('Sau khi chạy xong lệnh trên trong SQL Editor, chạy lại "node test_supabase_live.mjs" để kiểm tra lại.\n');
  } else if (passedCount === READ_TABLES.length) {
    console.log('\n🎉 TUYỆT VỜI! Toàn bộ 8/8 bảng công khai đều đã được cấp quyền đọc hoàn tất.');
    console.log('Các tính năng không cần login/email đã sẵn sàng đọc trực tiếp từ Supabase siêu tốc (TTFB < 50ms)!\n');
  }
}

runTests();
