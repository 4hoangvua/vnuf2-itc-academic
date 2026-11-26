# QUY CHUẨN BẢO MẬT & PHÂN QUYỀN SUPABASE V2.2 (DEV VS PRODUCTION)
> **Dự án:** Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2  
> **Kiến trúc:** Supabase V2.2 SSOT (`ES256` JWT + RLS) + Google Apps Script (OTP Gmail & Drive Gateway)

---

## 1. LUỒNG XÁC THỰC & GIỮ PHIÊN KHÔNG ĐỘ TRỄ

1. **Đăng nhập lần đầu (qua GAS `Service_Auth_Supabase.js`):**
   - Sinh viên nhập MSSV -> GAS gửi OTP 6 số qua Gmail (hoặc dùng `888888` khi `ALLOW_DEV_OTP = true` ở môi trường Local).
   - Xác thực OTP thành công -> GAS dùng `SUPABASE_SERVICE_ROLE_KEY` gọi Supabase Auth Admin API (`/auth/v1/admin/generate_link` + `/auth/v1/verify`) để cấp cặp **`access_token` (JWT chuẩn `ES256`) + `refresh_token`** gắn sẵn `app_metadata` (`mssv`, `user_role`).
2. **Làm mới trang / F5 (0 request tới GAS):**
   - Trình duyệt gọi thẳng Supabase kiểm tra `members` (xác nhận `is_active` và `role` mới nhất).
   - Khi `access_token` hết hạn 60 phút, `ensureValidSupabaseSession()` tự gọi `/auth/v1/token?grant_type=refresh_token` trực tiếp lên Supabase (~100ms).
3. **Toàn bộ CRUD (Đọc & Ghi):**
   - Trình duyệt mang `Authorization: Bearer <access_token>` gọi trực tiếp Supabase PostgREST & 3 Atomic RPC (`adjust_member_coins`, `claim_member_gift`, `record_session_checkin`).

---

## 2. BẬT KHÓA BẢO MẬT PRODUCTION (BẮT BUỘC)

Toàn bộ chính sách khóa quyền V2.2 được quản lý tập trung tại **[02_rls_policies.sql](file:///d:/CLB/supabase/02_rls_policies.sql)** (môi trường Sandbox thử nghiệm dùng **[rls_dev_permissive.sql](file:///d:/CLB/supabase/rls_dev_permissive.sql)**). Chạy toàn bộ `02_rls_policies.sql` trong **Supabase SQL Editor** để áp dụng:
- Thu hồi 100% quyền ghi (`INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`) của role `anon`.
- Ẩn 2 cột nhạy cảm `attendance_sessions.pin_code` và `members.email` khỏi `anon`.
- Áp dụng `jwt_mssv()` và `jwt_is_admin()` (hỗ trợ cả `app_metadata` và tra cứu dự phòng `members`) cho toàn bộ 16 bảng.
- Kích hoạt trigger `trg_guard_wallet_coins_balance` chặn sửa trực tiếp `coins_balance` ngoài RPC `adjust_member_coins`.
- Đặt `ALLOW_DEV_OTP = false` trong **Script Properties** của Google Apps Script trước khi Golive.
