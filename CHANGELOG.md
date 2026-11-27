# Nhật Ký Thay Đổi (CHANGELOG)
> Quy tắc: Giữ tối đa **5 phiên bản gần nhất**, mỗi phiên bản **3–5 gạch đầu dòng trọng điểm** để tiết kiệm token.

## `20261128_v91` (28/11/2026) — Đăng Nhập MSSV + Mật Khẩu, Reset OTP & Tối Ưu Tải Trang
- **Đăng nhập `MSSV + Mật khẩu` & Đổi/Reset mật khẩu (`auth.html`, `auth.js`, `uiActions.js`):** Check MSSV/blacklist trước khi gọi `grant_type=password`; OTP Gmail dùng cho luồng Quên/Tạo mật khẩu; thêm modal Đổi mật khẩu cho Member & Admin.
- **Tối ưu tốc độ tải trên GitHub Pages (`tailwind.config.js`, `css/tailwind.css`, `index.html`, `stamp-version.mjs`):** Thay `cdn.tailwindcss.com` bằng Tailwind CSS tĩnh build sẵn (`npm run build:css`), gỡ `meta no-store` và thêm `modulepreload` phá waterfall.
- **Kiểm thử:** `npm run verify` đạt `737/737` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261127_v90` (27/11/2026) — Sửa Nhấp Nháy Form Đấu Trường, Phóng To Bục Chiếu & Phân Tích Theo Câu
- **Chống nhấp nháy & Phóng to bục chiếu (`adminArenaHost.js`, `arenaClassroomTemplates.js`, `arenaActions.js`):** Cập nhật trực tiếp DOM bộ đếm `STUDENT_ANSWER` không re-render toàn form; hỗ trợ Admin bấm khung bục chiếu để phóng to như Member.
- **Phân tích hiểu bài theo câu Đấu trường (`quizzesApi.js`, `quizTemplates.js`, `20261127_arena_analytics_answers.sql`):** Lưu chi tiết đáp án từng câu vào `answers_json`, đối soát thêm `realtime_quiz_answers` và lọc chỉ hiển thị các câu đã thi Đấu trường.
- **Kiểm thử:** `npm run verify` đạt `734/734` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261127_v88` (27/11/2026) — Dev Mode Direct-Supabase & Arena Showcase Pipeline
- **Dev Mode (`?dev=1`) bỏ qua GAS (`apiHelpers.js`, `api.js`, `auth.js`):** Thêm `isDevMode()`/`toggleDevMode()`, đăng nhập trực tiếp Supabase (OTP test `123456`) và cho phép nạp `env.local.js` từ xa qua DDNS/LAN.
- **Pipeline Video Đấu trường 2.5D (`video_production/`):** Bổ sung bộ script `generate_arena_cues.py`, `record_arena_showcase.py`, `merge_arena_video.py` xuất video showcase tự động.
- **Kiểm thử:** `npm run verify` đạt `734/734` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261127_v86` (27/11/2026) — Nộp Bài 1 Dòng, Chuẩn Hóa Xu/GAS, Đấu Trường & UI Lab
- **Nộp bài 1 dòng + `submission_count` & Xu SSOT (`tasksDocsApi.js`, `memberSessions.js`, `gift2010.js`):** Khóa `UNIQUE (task_id, mssv)`, tăng `submission_count` không giới hạn 3 lần, lấy Xu từ Supabase và tự reset nhiệm vụ tuần theo buổi.
- **GAS Unified JWT, Cold Backup 17 bảng & RAM Cache (`Service_Auth_Supabase.js`, `Service_ColdBackup.js`, `apiCache.js`):** Xác thực GAS bằng `supabase_jwt` (không ghi `AUTH_TOKEN_*`), backup 17 bảng V2.2, bỏ cache API ở `localStorage` và thêm `env.local.js` cho Dev.
- **Đấu trường 2.5D & UI Lab Dark/Light (`tokens.css`, `styles.css`, `templates.js`, `memberArenaClient.js`):** Hiệu ứng tăng điểm/leo hạng BXH, chống giật form đáp án, tiếng vỗ tay rõ, phủ `.bht-dot-grid`, sửa badge Dark Mode và đồng bộ Tab/Input/Modal.
- **Kiểm thử:** `npm run verify` đạt `734/734` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261126_v85` (26/11/2026) — Gia Cố RLS/RPC, Cloudflare Pages & Tái Cấu Trúc Modular
- **Bảo mật Supabase & Cloudflare (`20261126_phase1_security_hardening.sql`, `attendanceApi.js`, `_headers`, `stamp-version.mjs`):** Xác thực `jwt_mssv()`/`jwt_is_admin()` trong RPC, ẩn `pin_code` qua `get_admin_session_pins()`, thêm trigger khóa `submissions`/`quiz_results`, chuẩn hóa `_headers` và đóng dấu version tự động.
- **CSS phân tầng & Tách module (`css/tokens|styles|campaigns|arena.css`, `memberArenaClient.js`, `memberNotifications.js`, `modules/actions/`):** Chia nhỏ file lớn, nạp lười CSS chuyên biệt qua `ensureStylesheetLoaded()`, tách `CENTRAL_ACTION_MAP` thành Action Registry.
- **Quy hoạch `supabase/`, `docs/docx/` & Khôi phục `video_production/`:** Tổ chức chuẩn `supabase/` (`01_schema.sql`, `02_rls_policies.sql`, `03_seed_data.sql`, `rls_dev_permissive.sql`, `seed/seed_supabase.mjs` V2.2, `migrations/`), gom `.docx` vào `docs/docx/`, khôi phục 34 file `video_production/` và lập kế hoạch Code Lab tại `docs/PLAN_PHASE3_CODE_LAB.md`.
- **Kiểm thử:** `npm run verify` đạt `732/732` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).
