---
name: pre-deploy-check
description: Quy trình kiểm tra toàn diện trước khi deploy hệ thống (Bảo mật XSS, Supabase JWT/RLS V2.2, GAS Utility Gateway, Cache Busting)
---

# QUY TRÌNH KIỂM TRA TRƯỚC KHI DEPLOY (`pre-deploy-check`)
> **Dự án:** Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2  
> **Kiến trúc:** Supabase V2.2 Single Source of Truth + Google Utility Gateway  
> **Hosting Production hiện tại:** **GitHub Pages** (`frontend/_headers` & `build:cf` chỉ là cấu hình dự phòng nếu sau này chuyển Cloudflare Pages).

---

## 1. CHECKLIST TỰ ĐỘNG & BẢO MẬT

| Hạng mục | Tiêu chuẩn bắt buộc | Lệnh / Cách kiểm tra |
| :--- | :--- | :--- |
| **Kiểm thử cốt lõi & Cloudflare Build** | 100% unit tests + 5 tầng kiểm toán tĩnh đạt chuẩn | `npm run build:cf` (hoặc `npm run verify`) |
| **Toàn vẹn dữ liệu Supabase Live** | 0 orphan records, đủ 16 bảng + 4 views + 6 RPC | `npm run verify:live` |
| **Bảo mật Khóa & JWT** | `frontend/` chỉ chứa `anon` key; GAS cấu hình `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` và tắt `ALLOW_DEV_OTP` (`'false'`) | Kiểm tra ScriptProperties GAS |
| **Chính sách RLS & Triggers V2.2** | Đã chạy `supabase/02_rls_policies.sql` & `supabase/migrations/` (ẩn `pin_code`/`email`, RPC xác thực `jwt_mssv()`/`jwt_is_admin()`, 3 trigger khóa `coins_balance`/`submissions`/`quiz_results`) | Supabase SQL Editor |
| **Chống XSS & Event Delegation** | 0 `onclick` inline, 0 `window.*`, 100% biến động bọc `escapeHTML()` & `href` động qua `sanitizeUrl()` | Tự động kiểm tra trong `test_audit_v22.mjs` |
| **CSS Tĩnh & Bảo mật Auth** | Đã build `frontend/css/tailwind.css` (`npm run build:css`) và tắt Public Signups trên Supabase Auth | `npm run build:css` & Supabase Auth Settings |
| **Cloudflare Pages `_headers` & Cache Busting** | `_headers` cấu hình `CSP`, `X-Frame-Options: DENY`, `no-cache` HTML, `must-revalidate` JS/CSS, `immutable` `/assets/*`; khóa `isAllowedDevHost()` không cho `?dev=1`/`?mock` chạy trên Production; chạy `npm run stamp:version` | `npm run stamp:version` |

---

## 2. CÁC BƯỚC XÁC NHẬN CUỐI TRƯỚC KHI GOLIVE

- [ ] **1. Chạy `npm run build:css`, `npm run stamp:version` & `npm run verify`:** Đảm bảo `tailwind.css` mới nhất, đồng bộ phiên bản và `test_core.mjs` + `test_audit_v22.mjs` báo `0` lỗi.
- [ ] **2. Chạy `npm run verify:live`:** Đảm bảo kết nối REST & ràng buộc khóa ngoại trên Supabase thật hợp lệ.
- [ ] **3. Kiểm tra GAS Utility Gateway (`gas-backend/`):** `Router.js` không chứa nhánh bypass dev, `ALLOW_DEV_OTP` đặt `'false'` trên Production, đã chạy `npm run push` & cập nhật deployment URL nếu đổi logic GAS.
- [ ] **4. Kiểm tra Supabase RLS, Auth & Migrations:** Đảm bảo role `anon` không có quyền ghi, cột `pin_code` bị thu hồi quyền `SELECT`, đã **tắt `Allow new users to sign up`** (Email Provider) trên Supabase Auth Settings, đã chạy các file migration mới nhất trong `supabase/migrations/`, và 3 trigger (`trg_guard_wallet_coins_balance`, `trg_guard_submission_review`, `trg_guard_quiz_results_integrity`) đang hoạt động.
- [ ] **5. Triển khai GitHub Pages (Production):** Đảm bảo đã chạy `npm run build:css` (nếu sửa class Tailwind), `npm run stamp:version` (để phá cache GitHub Pages qua `?v=...`), bổ sung module lõi mới vào `CORE_MODULES` trong `frontend/index.html`, rồi mới commit & push lên nhánh deploy.
