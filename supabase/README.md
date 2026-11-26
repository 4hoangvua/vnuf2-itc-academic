# HƯỚNG DẪN TỔ CHỨC & VẬN HÀNH SUPABASE (SCHEMA V2.2)

## 1. Cấu trúc thư mục `supabase/`
| Tệp / Thư mục | Vai trò |
| :--- | :--- |
| `01_schema.sql` | Khởi tạo sạch toàn bộ 17 bảng, 7 ENUM, 4 Views, JWT helpers (`jwt_mssv`, `jwt_is_admin`), `get_admin_session_pins`, `sync_identity_sequences` và các Atomic RPC. |
| `02_rls_policies.sql` | Bật bảo mật Production: khóa ghi `anon`, ẩn `pin_code` & `email`, 3 Anti-Tamper Triggers, RLS 17 bảng và `supabase_realtime`. |
| `03_seed_data.sql` | Dữ liệu mẫu đầy đủ (61 thành viên, chiến dịch, buổi học, bài tập, đề thi) kèm reset `IDENTITY` sequences. |
| `rls_dev_permissive.sql` | *(Chỉ dùng Dev Sandbox)* Mở tạm quyền đọc/ghi cho `anon` khi thử nghiệm cục bộ. |
| `migrations/` | Các bản nâng cấp tăng dần (`YYYYMMDD_mo_ta.sql`), chạy idempotent trên DB đang vận hành. |
| `seed/` | Dữ liệu JSON chuẩn V2.2 (`cleaned_supabase_v2.json`) và script `seed_supabase.mjs` nạp qua REST API. |

## 2. Quy trình vận hành chuẩn

### A. Dựng Database mới từ đầu (Fresh Setup)
Mở **Supabase SQL Editor** và chạy lần lượt đúng thứ tự:
1. `01_schema.sql`
2. `02_rls_policies.sql`
3. `03_seed_data.sql` *(tùy chọn nếu cần dữ liệu mẫu)*

### B. Nạp dữ liệu mẫu (Feed Data) qua Terminal
- Kiểm tra dữ liệu tại local (không cần mạng): `node supabase/seed/seed_supabase.mjs --dry-run`
- Nạp lên Supabase (bắt buộc dùng `SERVICE_ROLE_KEY` khi đã bật `02_rls_policies.sql`):
  ```powershell
  $env:SUPABASE_URL="https://<project>.supabase.co"
  $env:SUPABASE_SERVICE_ROLE_KEY="<service_role_key>"
  npm run seed:supabase
  ```

### C. Chuyển đổi Phân quyền RLS (Dev Sandbox vs Production)
- **Môi trường Production (Bắt buộc):** Chạy `02_rls_policies.sql`.
- **Môi trường Dev Sandbox:** Nếu cần test nhanh chưa có JWT, chạy tạm `rls_dev_permissive.sql`; trước khi Golive chạy lại `02_rls_policies.sql`.

### D. Cập nhật Database đang chạy thật (Migrations)
Mọi thay đổi cấu trúc/RPC mới phải viết thành file `supabase/migrations/YYYYMMDD_mo_ta.sql` (dùng `IF NOT EXISTS` / `CREATE OR REPLACE`, **cấm `DROP SCHEMA`**) và đồng bộ ngược vào `01_schema.sql` / `02_rls_policies.sql`.
