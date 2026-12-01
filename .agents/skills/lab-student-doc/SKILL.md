---
name: lab-student-doc
description: Quy chuẩn soạn tài liệu học tập (.docx) dành cho sinh viên CLB Tin học VNUF2 theo từng buổi/bài Phòng Lab Trực Quan. Tách rõ Phần I (Lý thuyết chuyên sâu mà Phòng Lab chưa diễn đạt hết) và Phần II (Bài tập ứng dụng 2 mức độ có khung sườn gợi ý + Checklist tự kiểm). Dùng kết hợp với quy tắc general-docx-formatting.
---

# QUY CHUẨN SOẠN TÀI LIỆU HỌC TẬP SINH VIÊN (`lab-student-doc`)

Tài liệu `.docx` dành cho sinh viên **không phải là bản tóm tắt lại chữ trên Phòng Lab**. Nó phải đóng vai trò giáo trình tự học đầy đủ giúp bạn vắng buổi đọc xong hiểu bản chất từ gốc, và bạn có máy tính tự thực hành được ngay.

## 1. Cấu Trúc Nội Dung Bắt Buộc (Chia 2 Phần Lớn Rõ Rệt)
Mỗi buổi học đóng gói thành **1 file `.docx` duy nhất**, tách bạch 2 phần:

### Phần I — Tài liệu Lý thuyết chi tiết (Phần Lab chưa nói hết)
1. **Chuẩn bị công cụ & Bản chất kỹ thuật (cho người chưa biết gì):** Giải thích bằng ngôn ngữ đời thường, hướng dẫn tạo thư mục/tệp/bật `F12`, luôn có **so sánh phương án** và **giải thích lý do** (ví dụ: 3 cách nhúng CSS, thứ tự ưu tiên, `GET` vs `POST`, vì sao không nối thẳng DB ở trình duyệt).
2. **Bảng tổng hợp thẻ / thuộc tính / lệnh cốt lõi:** Trình bày bằng bảng `TableGrid` (`9070 dxa`).
3. **Bảng lỗi thường gặp & Cách tự khắc phục bằng `F12`:** Triệu chứng → Nguyên nhân → Cách sửa.

### Phần II — Bài tập Ứng dụng thực tế (2 Mức Độ Tăng Dần)
1. **Bài tập 1 (Cơ bản — Có khung sườn gợi ý):** Đưa đề bài cụ thể kèm khung mã nguồn có các chỗ trống `TODO` để sinh viên tự điền và chạy thử ngay trên trình duyệt.
2. **Bài tập 2 (Ứng dụng — Tự hoàn thiện theo Checklist):** Đưa yêu cầu mở rộng sản phẩm hoàn chỉnh (**không in sẵn toàn bộ đáp án** để tránh sao chép thụ động), kèm **Bảng tiêu chí tự kiểm tra (Checklist)** và hướng dẫn nộp bài lên Web CLB.
3. **Tham khảo nâng cao & Prompt mẫu hỏi AI:** Dành cho sinh viên làm xong sớm muốn mở rộng thêm.

## 2. Quy Chuẩn Hình Thức & Ngôn Ngữ
- Tuân thủ 100% quy tắc `general-docx-formatting`: khổ A4, lề `2–2–3–2 cm` (`9070 dxa`), font `Times New Roman` 100%, màu chữ đen `000000`, dãn dòng `1.5`, đoạn trước/sau `0 pt`.
- **Không dùng dấu chấm phẩy (`;`)** trong văn xuôi tiếng Việt (thay bằng dấu phẩy `,`). Chỉ giữ `;` bên trong đoạn mã nguồn hoặc tên lệnh kỹ thuật.
- **Bối cảnh ví dụ thống nhất:** Dùng bài toán *Trang web giới thiệu cá nhân* và *Biểu mẫu liên hệ thành viên* (tránh gắn các sự kiện thời vụ như sinh nhật).
- Lưu file thành phẩm vào `docs/docx/Tai_Lieu_Hoc_Tap_Buoi_<X>_<ChuDe>.docx`.
- Luôn chạy script kiểm tra XML và xuất PDF kiểm tra lại bảng biểu trước khi bàn giao.
