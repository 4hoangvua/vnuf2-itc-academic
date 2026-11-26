# Nhật Ký Thay Đổi (CHANGELOG)
> Quy tắc: Giữ tối đa **5 phiên bản gần nhất**, mỗi phiên bản **3–5 gạch đầu dòng trọng điểm** để tiết kiệm token.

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

## `20261126_v68` (26/11/2026) — Tối ưu Mobile 2D, Đồng bộ Giờ, Âm Thanh & Deep-Link Đấu Trường
- **Mobile 2D cố định & Chế độ Mượt (`arenaCamera.js`, `styles.css`):** Màn `< 768px` khóa pan/zoom và dùng lưới 2D phẳng gọn; BXH nổi `z-index: 45` không bị che; PC có nút `2.5D / 2D Mượt` lưu `localStorage`.
- **Chống lệch giờ, kẹt phòng cũ & spam API (`memberQuiz.js`, `quizzesApi.js`, `apiCache.js`, `member.js`):** Bù lệch đồng hồ qua `hostNow`/`server_now`, tự phục hồi khi `room_id` bị xóa (`23503`), giữ Đấu trường khi phòng còn mở, chặn `submitArenaAnswer` gọi lại 14+ API nền và gộp trùng `loadMemberQuiz` khi `ARENA_CLOSED`.
- **Âm thanh toàn phòng & Deep-link F5 (`sound.js`, `adminArenaHost.js`, `memberSessions.js`, `app.js`):** Thêm `playApplause` + `playArenaReactionSound` (chống dội `1.2s`), hồi chiêu reaction `5s`, hash `#sessions/<id>/task|quiz` và tự nối lại Đấu trường sau khi nạp xong buổi học.
- **Kiểm thử:** `npm run verify` đạt `720/720` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261125_v51` (25/11/2026) — Sửa Lỗi Upsert Đáp Án RLS & Lưu Kết Quả Sau Trận
- **Sửa lỗi `realtime_quiz_answers` 403/retry (`supabase_arena_resilience_migration.sql`, `quizzesApi.js`, `memberQuiz.js`):** Nới RLS & trigger đệm `+5s` (cho phép `phase IN ('QUESTION','REVEAL')`), tăng trễ auto-reveal lên `850ms`, ngừng retry vô ích khi gặp lỗi `nonRetryable`.
- **Đảm bảo 100% có bảng xếp hạng sau khi rời phòng (`adminArenaHost.js`):** Chờ `savePromise` trước khi đóng phòng và tự fallback sang `saveArenaResults` nếu `finalizeArenaRoom` trả `saved_count === 0`.
- **Kiểm thử:** `npm run verify` đạt `717/717` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261125_v50` (25/11/2026) — Sửa Lấp Bục Chiếu, Bục Trao Giải 3 Cấp Độc Lập & Lá Vàng Rơi
- **Sửa lấp bục chiếu 2.5D (`styles.css`):** Đặt `transform-origin: center bottom; translateZ(28px)` cho `.bht-hall-stage-front` và nới `min-height: 196px` cho màn chiếu để hết bị sàn cắt đáy.
- **Bục trao giải 3 cấp trước lớp & di chuyển Top 3 (`arenaClassroomTemplates.js`):** Tách `.bht-floor-podium-zone` ra trước dãy bàn #1–#6; màn chiếu chỉ hiển thị băng rôn vinh danh; ghế cũ của Top 3 hiện bảng `Lên bục giải #1/#2/#3`.
- **Vector SVG sắc nét & Lá vàng rơi VNUF2:** Thay emoji bục bằng SVG huy chương/vương miện và thêm hiệu ứng lá vàng rơi GPU-only (`.bht-vnuf2-leaves-layer`).
- **Kiểm thử:** `npm run verify` đạt `717/717` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261125_v49` (25/11/2026) — Tối ưu Tải Dữ Liệu 2 Nhịp & Cache SWR Chống Crash
- **Tải dữ liệu 2 nhịp & Lazy Tab (`member.js`, `admin.js`):** Tách `loadMemberData`/`loadAdminData` thành Nhịp 1 (4 API cốt lõi Dashboard) + Nhịp 2 (phụ trợ chạy nền); tab Tài liệu (`getAllDocuments`) tải lười khi bấm mở tab.
- **Khiên Cache SWR 3 lớp (`apiHelpers.js`, `apiCache.js`, `api.js`):** Đóng dấu `CACHE_SCHEMA_VERSION` + kiểm tra cấu trúc `{ success: true }` + tự dọn khi đầy quota, giúp F5 trả cache 0ms mà không crash bởi cache bản cũ.
- **Kiểm thử:** `npm run verify` đạt `716/716` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).
