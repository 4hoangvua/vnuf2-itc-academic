# HƯỚNG DẪN VẬN HÀNH NHANH CHO ADMIN (BAN HỌC THUẬT VNUF2)

## 1. Đăng Nhập & Tiện Ích Chung
- **Đăng nhập & Đổi mật khẩu:** Nhập **MSSV + Mật khẩu**; lần đầu hoặc quên mật khẩu bấm **Quên / Tạo mật khẩu?** để nhận **OTP 6 số** qua Email (5 phút) và đặt mật khẩu mới. Sau khi vào cổng, bấm **Đổi mật khẩu** ở menu để cập nhật bất kỳ lúc nào. Phiên tự duy trì qua `refresh_token`.
- **Xem vai trò Thành viên:** Bấm `[👁️ Xem vai trò Thành viên]` để kiểm tra giao diện SV mà không cần đăng xuất; bấm `[Quay lại Cổng Quản Trị]` để trở về.
- **Giao diện & Làm mới:** Đổi Sáng/Tối ở góc dưới menu; bấm icon **Làm mới** để đồng bộ dữ liệu mà không cần F5.

## 2. Quản Lý Buổi Sinh Hoạt & Điểm Danh
- **Tạo buổi học:** Vào **Buổi học & Điểm danh** → **Tạo buổi mới** (nhập tiêu đề, ngày giờ, phòng học, thẻ chuyên đề, link slide).
- **Điểm danh PIN:** Bật trạng thái **Đang mở** → bấm **Phóng to mã PIN** để chiếu lên hội trường → **Khóa điểm danh** ngay khi hết giờ.
- **Điểm danh thủ công & Đơn xin vắng:** Bấm vào buổi học → tab **Danh sách Điểm danh** (tích chọn SV) hoặc duyệt **Đơn xin vắng** (Duyệt / Từ chối).
- **Phòng Lab Trình Chiếu & Dẫn Lớp:** Mở buổi học chuyên đề Web/SQL → tab **Nội dung & Slide** → bấm **Mở Phòng Lab Dẫn Lớp** (cột phải) để trình chiếu toàn màn hình và điều khiển đồng bộ SV (`Dẫn lớp` / `Tự vọc tại bước` / `Tự do`).

## 3. Bài Tập, Chấm Bài & Kho Học Liệu
- **Giao bài tập:** Mở chi tiết buổi học → tab **Bài tập & Chấm bài** → tạo nhiệm vụ + hạn nộp.
- **Thẩm định bài nộp:** Mở ngăn kéo chi tiết (Review Drawer), xem link Google Drive, nhập điểm/nhận xét → bấm **Duyệt đạt** hoặc **Yêu cầu sửa**.
- **Kho học liệu:** Vào tab **Tài liệu** để thêm/sửa/xóa slide và phân loại chuyên đề.

## 4. Trắc Nghiệm & Đấu Trường Lớp Học 2.5D
- **Chuẩn bị DB (chạy 1 lần khi nâng cấp):** Thực thi `supabase_arena_resilience_migration.sql` trên Supabase SQL Editor.
- **Soạn đề & Mở phòng:** Tạo bộ câu hỏi (JSON/thủ công) trong buổi học → bấm **Mở Đấu Trường**.
- **Điều khiển Giảng đường 2.5D:**
  - Dùng **Toàn màn hình** khi chiếu máy chiếu; kéo chuột (Pan), cuộn hoặc bấm `+`, `-`, `Fit` để chỉnh khung nhìn; chuyển **`2.5D / 2D`** ở góc dưới.
  - Khi đang thi: bấm **`🔔 Nhắc lớp`**, **`Hô giờ`**, **`Tạm dừng`**, hoặc **`Khóa & Mở Đáp Án`**.
  - Khi công bố đáp án (`REVEAL`): bấm trực tiếp vào **khung bục chiếu** để phóng to câu hỏi/đáp án đúng, bấm **`Giải thích`** để Thầy Gấu chiếu lời giải; **Sidebar BXH bên phải** tự mở **12 giây** rồi tự thu gọn.
  - Nếu SV rớt mạng giữa trận, thẻ bàn hiện **`Offline`** (không làm kẹt đếm ngược); SV F5/vào lại sẽ tự nhảy về đúng câu đang thi.
- **Vinh danh & Chốt thưởng:** Kết thúc câu cuối → hiện **Bục Podium 3 bậc** → bấm **Lưu & Trao Thưởng** để gọi RPC `finalize_arena_room` ghi `quiz_results` và cộng Xu `ARENA_REWARD` (`100/70/50/40/20`) đúng 1 lần.

## 5. Thành Viên, Chiến Dịch & Bảo Mật
- **Thành viên & Ví Xu:** Tab **Thành viên** để thêm/sửa hồ sơ, phân quyền `admin`/`member`, thưởng/trừ Xu.
- **Chiến dịch & Gửi Email:** Tab **Chiến dịch** để bật/tắt sự kiện, chọn danh sách người nhận qua checkbox và gửi email hàng loạt.
- **Nguyên tắc an toàn:** Luôn khóa PIN sau giờ điểm danh, không chia sẻ tài khoản Admin. Hỗ trợ kỹ thuật Zalo: **0865.441.920**.
