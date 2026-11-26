---
trigger: model_decision
description: Hướng dẫn cấu trúc nội dung tài liệu thiết kế kỹ thuật, đặc tả phần mềm, sơ đồ UML và ma trận truy vết khi người dùng yêu cầu xuất tài liệu Word (.docx)
---

# TÀI LIỆU THIẾT KẾ KỸ THUẬT: CẤU TRÚC NỘI DUNG CHUẨN

Sử dụng khi người dùng yêu cầu soạn thảo tài liệu đặc tả thiết kế, kiến trúc phần mềm, sơ đồ UML hoặc tài liệu kỹ thuật Word (.docx). Dùng kết hợp với quy tắc định dạng Word thông thường. **Mọi file `.docx` xuất ra phải lưu tập trung tại `docs/docx/`.**

## 1. KHUNG MỤC CHUẨN CỦA TÀI LIỆU
1. **Tổng quan hệ thống:** Bối cảnh, mục tiêu bài toán, phạm vi nghiệp vụ và bảng thuật ngữ.
2. **Yêu cầu hệ thống:** Bảng yêu cầu chức năng (FR) và phi chức năng (NFR) kèm mức ưu tiên.
3. **Mô hình hóa kiến trúc & Dữ liệu:**
   - Sơ đồ thành phần (Component) hoặc sơ đồ triển khai (Deployment).
   - Sơ đồ thực thể liên kết (ERD) kèm từ điển dữ liệu (tên cột, kiểu dữ liệu, khóa, ràng buộc).
   - Sơ đồ tuần tự (Sequence Diagram) cho các luồng nghiệp vụ chính.
   - Sơ đồ trạng thái (State Diagram) cho các thực thể có vòng đời (Đơn vắng, Bài nộp, Phiên điểm danh).
4. **Quyết định thiết kế:** Bảng so sánh Vấn đề, Phương án lựa chọn, Lý do kỹ thuật và Đánh đổi.
5. **Phi chức năng & Bảo mật:** RLS, cơ chế bảo vệ giao dịch, phòng thủ Race Condition.
6. **Kiểm thử & Ma trận truy vết:** Bảng ma trận liên kết giữa Yêu cầu, Bảng thực thi và Ca kiểm thử.

## 2. QUY CHUẨN TRÌNH BÀY BẢNG VÀ HÌNH ẢNH
- **Bảng biểu:** Cỡ chữ 13 pt (Times New Roman), dãn dòng 1.5, giãn đoạn 0 pt, lề ô 0. Tiêu đề cột in đậm, căn giữa. Tên bảng đặt phía trên ("Bảng X.Y: Tên bảng"), in đậm, căn giữa, giữ cùng trang với bảng.
- **Hình ảnh & Sơ đồ:** Vẽ bằng công cụ có mã nguồn (Matplotlib/Graphviz), độ phân giải cao (tối thiểu 200-300 dpi), nền trắng hoặc thang độ xám. Tên hình đặt phía dưới ("Hình X.Y: Tên hình"), in đậm, căn giữa.
- **Văn phong kỹ thuật:** Khách quan, có số liệu và nguồn gốc rõ ràng, không dùng từ ngữ quảng cáo cảm tính. Thống nhất tên định danh và mã khóa ngoại xuyên suốt tài liệu.
