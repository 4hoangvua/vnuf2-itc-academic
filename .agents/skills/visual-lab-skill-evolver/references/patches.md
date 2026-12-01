# VĂN BẢN VÁ SẴN

Chèn **nguyên văn** các khối dưới đây vào skill đích. Trước khi chèn, đọc skill đích: nếu đã có ý tương tự thì hợp nhất, không chép trùng. Mỗi khối ghi rõ vị trí chèn.

Mục lục: [A. design-system](#a-visual-lab-design-system) · [B. factory](#b-visual-lab-factory) · [C. Mẫu sửa nhanh](#c-mẫu-sửa-nhanh)

---

## A. `visual-lab-design-system`

### A1. Mở rộng danh sách chuẩn hóa Việt–Anh
**Vị trí:** cuối gạch đầu dòng "Ngôn ngữ giao diện & Chuẩn hóa Việt–Anh" ở mục 1. Thêm các dòng con:

```markdown
  - **Bảng thay thế bắt buộc:** `Live` → `Trực tuyến`; `Build` / `Deploy` → `Đóng gói` / `Xuất bản`; `Published` → `Đã xuất bản`; `Public` / `Private` → `Công khai` / `Riêng tư`; `link` → `đường dẫn`; `Test` → `Thử nghiệm`.
  - **Phạm vi áp dụng rộng:** quy tắc này áp dụng cho cả `packet_text`, `metrics` (`k` và `v`), `legend`, `testCases[].description`, nhãn `toggles`, chữ hiển thị trong `codeSnippet` / `renderHtml` / `previewHtml`, không chỉ nhãn nút và tiêu đề.
  - **Ngoại lệ hợp lệ:** tên mục giao diện của dịch vụ ngoài khi đang hướng dẫn thao tác (`Deploy from a branch`, `Upload files`, `Settings → Pages`), thẻ HTML (`<link ...>`), `en_term`, `snippet`, `starterCode`.
  - **Badge ngắn:** `badge` tối đa 6 ký tự (ví dụ `WEB`, `GIT`, `PAGES`), tránh chữ dài làm tràn nhãn.
```

### A2. Mục 5 mới: Nhất quán nội dung & sản phẩm
**Vị trí:** thêm mục mới ngay trước "4. An Toàn Kỹ Thuật & Nghiệm Thu" (đánh số lại thành 4 và 5 nếu cần), hoặc thêm vào cuối nếu muốn giữ nguyên số mục.

```markdown
## 5. Nhất Quán Nội Dung & Sản Phẩm (Bắt buộc)
- **Một nguồn sự thật về sản phẩm:** số tệp và cách tổ chức mã ở `learn`, `practice` và `deliverable` phải khớp nhau. Nếu thực hành dùng `<style>` nhúng và sản phẩm là một `index.html`, bước học không được dạy "đẩy `style.css` lên"; tách tệp CSS chỉ được nhắc như hướng nâng cao.
- **Sản phẩm HTML phải là trang hoàn chỉnh:** `starterCode` của bước `challenge` có đủ `<!DOCTYPE html>`, `<html lang="vi">`, `<meta charset="UTF-8">`, `<meta name="viewport" ...>` và `<title>`. Thiếu viewport thì lỗi giao diện trên điện thoại mà bài đang cảnh báo vẫn xảy ra.
- **Một tên class duy nhất xuyên suốt bài** (ví dụ `.profile-box`); mọi class xuất hiện trong snippet/render phải có quy tắc CSS định nghĩa.
- **`codeSnippet` và `renderHtml` của cùng một toggle hiển thị cùng văn bản.** Nhãn toggle không được hứa thứ khối không có (nhãn nhắc "Link" thì khối phải có thẻ `<a>`).
- **Số liệu thống nhất toàn bài** (thời lượng, số bước, phiên bản). Không dùng cách nói dễ nhầm như "thư mục /root"; dùng "thư mục gốc `/ (root)`".
- **Tiêu đề bước chỉ nói việc người học làm**, không lộ ghi chú kỹ thuật như "(2 chiều)" (kiểu đường đi chỉ khai báo trong `edge.direction`).
- **Lời hứa phải có công cụ:** gợi ý/`key_idea` nhắc thuộc tính hay thao tác nào thì `quickSnippets` hoặc `testCases` phải có nút/tiêu chí tương ứng.
- **Hướng mũi tên đúng nghĩa quan hệ:** mô tả phụ thuộc thì mũi tên chỉ về phía bị phụ thuộc (CSS được gắn vào HTML), không biểu diễn như "HTML gửi dữ liệu cho CSS".
- **Mảng `steps` phẳng** (nếu còn giữ cho tương thích) phải được **sinh tự động từ `modes.*.steps`**, không soạn tay để tránh lệch.
```

### A3. Chốt chặn nghiệm thu
**Vị trí:** gạch đầu dòng "Chốt chặn" ở mục 4. Thêm vào cuối dòng hoặc một dòng mới:

```markdown
- **Lint nhất quán nội dung:** chạy `node tools/visual-lab-mcp/lint-lesson.mjs <bài.json>` đạt **0 ERROR** trước `npm run verify`; mọi WARN phải được xử lý hoặc ghi lý do bỏ qua.
```

---

## B. `visual-lab-factory`

### B1. Bước 0: Hợp đồng nhất quán
**Vị trí:** cuối mục "1. Bước 0", sau đoạn chốt `deliverable` và `blueprint`. Thêm:

```markdown
- Chốt thêm **Hợp đồng nhất quán** (viết ra 5 dòng, hai nhánh cùng tuân theo): (1) số tệp sản phẩm và nơi viết CSS/mã; (2) tên class/biến dùng chung; (3) bảng số liệu cố định (thời lượng, phiên bản, đường dẫn mẫu); (4) tên công cụ/dịch vụ trong tiêu đề bài sẽ được thực hành ở bước nào; (5) khái niệm trừu tượng nào cần Block minh họa riêng (nếu chưa có thì lập `capability_gap_ticket` ngay từ Bước 0, không chờ tới nhánh 2).
```

### B2. Nhánh 1: Tự kiểm của Chuyên gia Nội dung
**Vị trí:** cuối mục "Chuyên gia Nội dung". Thêm:

```markdown
  - **Tự kiểm trước khi bàn giao:** bảng thay thế Việt–Anh trong `visual-lab-design-system` (mục 1) đã áp dụng cho mọi chuỗi hiển thị; thời lượng và số liệu khớp bảng cố định; mỗi bước `learn` có thể tìm thấy trong sản phẩm cuối (không dạy thứ sản phẩm không có).
  - **Độ khó `puzzle_block`:** luôn có ít nhất 1 token nhiễu có nghĩa (ví dụ `<div>` thay thẻ ngữ nghĩa, thao tác sai thường gặp), không chỉ sắp thứ tự hiển nhiên.
  - **Phủ quy trình:** nếu tiêu đề bài có công cụ/dịch vụ (GitHub Pages, Git, Supabase...), `practice` phải có tối thiểu 1 bước làm hoặc xếp đúng quy trình đó.
  - **`testCases` của `challenge`** phải bao phủ mục tiêu cốt lõi (thuộc tính CSS, cấu trúc), không chỉ kiểm tra sự có mặt của thẻ. Đọc `get_block_schema` để biết trường kiểm tra nội dung được hỗ trợ.
```

### B3. Nhánh 2: Tự kiểm của Chuyên gia Mô hình Lab
**Vị trí:** cuối mục "Chuyên gia Mô hình Lab". Thêm:

```markdown
    - Đảm bảo `codeSnippet` và `renderHtml` của cùng toggle hiển thị **cùng văn bản**; mọi class dùng trong khối có quy tắc CSS; hướng mũi tên đúng quan hệ phụ thuộc.
    - Kiểm tra bộ xuất tệp của bước `design_lab` dùng **bài kế thừa của sinh viên** (`inherits_from`) chứ không chỉ khối mẫu cố định; nếu chưa chắc, ghi vào phiếu cho Thợ phụ Kỹ thuật.
```

### B4. Bước cuối: cổng chặn lint
**Vị trí:** mục "3. Bước Cuối", chèn **trước** dòng chạy `merge_lesson_branches`:

```markdown
- Tổng hợp trưởng chạy `node tools/visual-lab-mcp/lint-lesson.mjs <draft.json>` trên bản ghép. **Không `merge`/`export` khi còn ERROR.** Với WARN/INFO, sửa hoặc ghi lý do bỏ qua vào báo cáo bàn giao. Sau khi `export`, chạy lint một lần nữa trên `<lesson_id>.json` để chắc chắn gói xuất khớp bản đã duyệt.
```

---

## C. Mẫu sửa nhanh

| Lỗi | Trước | Sau |
|---|---|---|
| E01 | `Trang Web Live`, badge `LIVE` | `Trang Web Trực Tuyến`, badge `WEB` |
| E01 | `Build & cấp link` | `Đóng gói & cấp đường dẫn` |
| E01 | `Deploy branch: main` (packet) | `Xuất bản nhánh main` |
| E05 | "đẩy `index.html` cùng `style.css` lên" | "tải `index.html` lên" (CSS nhúng trong `<style>`) |
| E08 | snippet "Hồ Sơ VNUF2", render "Hồ Sơ Sinh Viên VNUF2" | cả hai cùng "Hồ Sơ Sinh Viên VNUF2" |
| E09 | "thư mục /root" | "thư mục gốc `/ (root)`" |
| E10 | "Bước 4: Kích hoạt GitHub Pages (2 chiều)" | "Bước 4: Kích hoạt GitHub Pages" |
| E11 | hint nhắc margin, chỉ có nút padding/border | thêm nút `+ margin 32px` |
