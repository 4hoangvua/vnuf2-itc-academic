# HƯỚNG DẪN CHẠY MÔI TRƯỜNG TEST / DEV & ĐẨY LÊN PRODUCTION (GITHUB PAGES)

## 1. Setup Môi Trường Dev/Test Bằng `frontend/env.local.js` (1 Lần Duy Nhất)

1. Tạo một Project Supabase mới (Free Tier) trên Supabase Dashboard.
2. Vào **SQL Editor** của Project Test và chạy lần lượt **3 file**:
   1. `supabase/01_schema.sql` (17 bảng, 7 ENUM, 4 Views, RPCs).
   2. `supabase/02_rls_policies.sql` (RLS Production, khóa `pin_code`, gắn Triggers).
   3. `supabase/03_seed_data.sql` *(tùy chọn nếu cần dữ liệu mẫu 61 thành viên, buổi 1, bộ đề, xếp hạng)*.
3. Copy file `frontend/env.local.example.js` thành **`frontend/env.local.js`** (đã có trong `.gitignore`, không bao giờ bị đẩy lên Git), rồi điền `SUPABASE_URL` và `SUPABASE_ANON_KEY` của Project Test vào `DEV_ENV`.

---

## 2. Bảng Tóm Tắt 3 Môi Trường Chạy

| Môi trường | Cách mở trên trình duyệt | Cơ sở dữ liệu | Mục đích |
| :--- | :--- | :--- | :--- |
| **Dev / Test** | `http://localhost:3000/frontend/` *(khi đã tạo `frontend/env.local.js`)* | Project Supabase Test | Tự động ăn cấu hình trong `env.local.js`, test thoải mái không ảnh hưởng Production. |
| **Mock Offline** | `http://localhost:3000/frontend/?mock=1` | `mockData.js` (`localStorage`) | Test UI nhanh không cần mạng, không chạm DB thật. |
| **Production** | Truy cập link **GitHub Pages** *(hoặc `?env=prod` trên localhost)* | Project Supabase chính (`bsvjxeftapedmkfctqtc`) | Bản chạy thật cho sinh viên & Admin. |

- **Dev Mode qua DDNS/LAN (`?dev=1`):** Khi truy cập server local từ xa qua DDNS/LAN (ví dụ `https://<domain>:3000/frontend/?dev=1`), app tự nạp `env.local.js` và đăng nhập trực tiếp Supabase (OTP test `123456`, bỏ qua GAS).

---

## 3. Quy Trình Chuẩn Khi Đẩy Lên Production (GitHub Pages)

1. **Chạy Migration trên Supabase Production (nếu có thay đổi SQL/RPC/RLS):**
   - Lưu script nâng cấp idempotent vào `supabase/migrations/YYYYMMDD_mo_ta.sql` và đồng bộ `supabase/01_schema.sql`, `supabase/02_rls_policies.sql`.
   - Mở **Supabase Dashboard (Production) → SQL Editor** và chạy file migration trước khi đẩy code mới.
2. **Cập nhật Google Apps Script (nếu có sửa file trong `gas-backend/`):**
   - Đẩy các file đã sửa lên Apps Script Editor và Deploy lại Web App nếu cần.
3. **Đóng dấu phiên bản & Kiểm toán toàn bộ (Bắt buộc 0 lỗi):**
   ```powershell
   npm run stamp:version -- --bump
   npm run verify
   ```
   - Đảm bảo `test_core.mjs` và `test_audit_v22.mjs` đều **PASSED 100% (0 lỗi)**.
4. **Đẩy code lên GitHub Pages:**
   ```powershell
   git add .
   git commit -m "feat/fix: mo ta thay doi"
   git push origin main
   ```
   - Chờ GitHub Pages deploy xong, mở trang web và bấm **Làm mới** (hoặc tải lại trang) để nhận phiên bản mới.
