# Nhật Ký Thay Đổi (CHANGELOG)
> Quy tắc: Giữ tối đa **5 phiên bản gần nhất**, mỗi phiên bản **3–5 gạch đầu dòng trọng điểm** để tiết kiệm token.

## `20261205_v206` (05/12/2026) — Tối Ưu Wave 2 & PWA Mobile (`sw.js`, `manifest.json`)
- **Tối ưu & Chống tràn Cache (`viewLoader.js`, `apiCache.js`, `admin.js`, `adminSessions.js`, `loaders.js`):** Deduplicate `fetchViewHtml`, giới hạn `MAX_RAM_CACHE_ENTRIES = 50` (LRU + `QuotaExceededError`), tách lazy-load ~414 KB cụm Admin Quiz/Campaigns/Arena.
- **Tài nguyên & UX (`index.html`, `app.js`, `frontend/assets/audio/`):** Preload Font Awesome không chặn render, thêm phím `Escape` đóng modal, nén 6 file audio tour xuống `24kHz/48kbps mono` (giảm ~50%).
- **PWA (`manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `_headers`, `stamp-version.mjs`):** Network-First cho HTML, SWR cho static assets, tự xóa cache cũ theo `APP_VERSION`.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261205_v205` (05/12/2026) — Vá Bảo Mật P0 & Tối Ưu Tốc Độ Tải P1
- **Bảo mật P0 (`apiHelpers.js`, `app.js`, `uiActions.js`, `dom.js`, `_headers`):** Khóa Dev/Mock & URL override theo `isAllowedDevHost()`, thêm `sanitizeUrl()` chặn XSS `javascript:`/`data:`, bổ sung CSP & `X-Frame-Options: DENY`.
- **Tối ưu khởi động & Code Splitting (`index.html`, `app.js`, `apiConfig.js`, `loaders.js`, `member.js`, `admin.js`):** Ghim Supabase bundle `@2.49.1/+esm` + `modulepreload`, boot song song, lazy-load Quiz/Arena/Gift2010 và nén `logo-clb.png` (~23 KB).
- **Realtime & Truy vấn Supabase (`realtimeSync.js`, `membersGamificationApi.js`):** Chặn tải chéo code Admin ở Member, lọc sớm `row.mssv` chống Thundering Herd, nâng `STALE_TIME_MS` lên `20000` ms và thêm `.limit()` cho `getAppInitData`.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261201_v194` (01/12/2026) — Cổng Khóa Xu Theo Buổi & Mini Sân Khấu Tổng Quan
- **Khóa Xu theo buổi (`memberVisualLab.js`, `supabase/migrations/20261201_vlab_coins_session_gate.sql`):** Chỉ tính Xu Phòng Lab khi buổi học đang mở hoặc đã mở tính điểm, chống cộng điểm sớm.
- **Mini Sân Khấu Tổng Quan (`memberVisualLab.js`, `member.js`, `member.html`, `styles.css`):** Hiển thị sơ đồ SVG luồng Web/SQL nhẹ (`~3 KB`) ngay trang Tổng quan và lazy-load `lessonPlayer.js`.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261201_v189` (01/12/2026) — Nâng Cấp Phòng Lab: Audio Tour, PDF Viewer, Builder 3 Tab & Cây 3 Tầng
- **Admin Lab Builder 3 Tab & Cây 3 Tầng (`adminVisualLabBuilder.js`, `adminVisualLab.js`, `visualLabLessons.js`, `lessonPlayer.js`):** Nâng cấp Builder 3 tab đồng bộ 2 chiều, gán nhiều bài Lab theo `lab_problems.session_id` + `sort_order`, hiển thị cây 3 tầng theo buổi học thật và chuyển bài không chớp tắt.
- **Realtime Dẫn Lớp (`lessonPlayer.js`, `sceneCanvasBlock.js`):** Sửa chế độ `Tự do` không kéo Member, mặc định `Dẫn lớp` cho Admin, và đồng bộ mở hộp Sổ tay chi tiết + chuyển tab bên trong.
- **Audio-Guided Tour & PDF Notebook (`lessonPlayer.js`, `visualLab.css`, `frontend/assets/audio/`):** Thêm nút `Nghe giới thiệu` đồng bộ mô phỏng cho 6 bài Web (`<lesson_id>-tour.mp3`, `48000 Hz`, `96 kbps`), khung xem `Tài liệu PDF` giữ cache `iframe` không nền mờ và cập nhật `rls_dev_permissive.sql`.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261130_v165` (30/11/2026) — Hoàn Thiện Buổi 4 (Bài 1–3), 21 SVG Silhouette-First & Rule Visual Lab
- **Chốt lộ trình Buổi 4 (`visualLabLessons.js`, `test_core.mjs`):** Sắp lại 3 bài Web (`Bài 1: Vòng đời yêu cầu`, `Bài 2: Giải mã HTML & profile.html`, `Bài 3: HTML5 + CSS3 Box Model + GitHub Pages với thiệp 25/12`); xuất tài liệu Word Bài 2 & Bài 3 tại `docs/docx/`.
- **Nâng cấp Tab Thử nghiệm & Hiệu ứng (`visualWebBlock.js`, `visualLab.css`):** Thêm chế độ `Dán code chạy thử`, `baseCss` khi xuất *Mẫu lắp ghép*, thu gọn mã (`180px`), nút `Phóng to` (`88vh`), nút `Sao chép Prompt` và sửa mượt nút gạt `.bht-vlab-switch-thumb`.
- **21 SVG Isometric & Dự phòng Buổi 5 (`sceneCanvasBlock.js`, `labTools.mjs`, `web-03-flexbox-responsive.json`):** Bổ sung 10 SVG mới (`browser`, `dns`, `server`, `database`, `document`, `dom_tree`, `monitor`, `repo`, `globe`, `phone`), vẽ lại `parser` và `css_box`; lưu rule `.agents/rules/visual-lab-rule.md` và cập nhật 2 skill.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).
