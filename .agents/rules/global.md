---
trigger: always_on
---
# QUY TẮC SỐNG CÒN TOÀN CỤC (`vnuf2-itc-academic`)
1. **Định vị nhanh:** Luôn đọc `PROJECT_MAP.md` trước khi tìm kiếm để nắm bản đồ file và lược đồ, cấm quét mù toàn repo.
2. **Kiến trúc Vanilla ES Modules & CSS Phân tầng:** Không bundler, không cài thêm thư viện npm phía client; tách bạch controller (`admin/*`, `member/*`, mỗi module `< 1.200` dòng), đăng ký `data-action` tại `modules/actions/*.js`, CSS tách `tokens.css` / `styles.css` + lazy CSS qua `ensureStylesheetLoaded()`, HTML động bọc `escapeHTML()` (cấm `onclick` inline và `window.*`).
3. **Chuẩn dữ liệu & Bảo mật Supabase V2.2 (SSOT):** Thống nhất 100% `snake_case`, khóa chính `INT` (`isIdEqual`), cờ `BOOLEAN`, `ENUM` chữ thường; mọi RPC `SECURITY DEFINER` bắt buộc kiểm tra `auth.jwt()->>'role'` + `jwt_mssv()` / `jwt_is_admin()`, ẩn cột nhạy cảm (`pin_code`) và lưu migration vào `supabase/migrations/`.
4. **Chuẩn thời gian Việt Nam (`+07:00`):** Mọi mốc ngày giờ lưu/hiển thị bắt buộc đi qua `normalizeDateTimeToVN` và `formatForDateTimeLocal`.
5. **Contract-First cho Subagent:** Chốt rõ tên cột `snake_case`, payload API và phân vùng file độc lập (không chồng chéo) trước khi chia việc cho các subagent.
6. **Chốt chặn nghiệm thu:** Bắt buộc chạy `npm run stamp:version` (nếu sửa JS/CSS) và `npm run verify` đạt **100% PASSED (0 lỗi)** trước khi báo hoàn thành.
7. **Tự đồng bộ tài liệu (Ít token):** Khi xong tính năng hoặc người dùng yêu cầu viết/cập nhật tài liệu, bắt buộc làm theo `.agents/skills/sync-docs-compact/SKILL.md` (đúng ma trận, mẫu điền sẵn, cấm viết dài).
