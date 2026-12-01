---
name: visual-lab-skill-evolver
description: Cập nhật và củng cố các skill soạn bài Phòng Lab Trực Quan hiện có (visual-lab-design-system, visual-lab-factory) dựa trên lỗi thực tế đã gặp khi soạn/duyệt bài, rồi kiểm chứng bằng bộ lint tự động. Hãy dùng skill này bất cứ khi nào người dùng nói "cập nhật skill", "rút kinh nghiệm", "bổ sung quy chuẩn", "tránh lặp lại lỗi", "kiểm tra bài Lab", "lint bài học", hoặc sau khi vừa phân tích/tối ưu một file JSON bài Lab và phát hiện lỗi mới (trộn Việt–Anh, mâu thuẫn sản phẩm, thiếu khung HTML, snippet lệch render, test yếu...), kể cả khi họ không nhắc tên skill.
---

# NÂNG CẤP QUY CHUẨN PHÒNG LAB (`visual-lab-skill-evolver`)

Skill này **không soạn bài**. Nó biến lỗi đã gặp thành quy tắc nằm trong hai skill soạn bài, và có một bộ kiểm tra tự động để lỗi cũ không lặp lại.

## Khi nào dùng
- Người dùng yêu cầu cập nhật skill sau một đợt soạn hoặc tối ưu bài.
- Có bài JSON mới và cần kiểm chuẩn nhanh (không thay cho `validate_lab_lesson`, mà bổ sung phần nhất quán nội dung).
- Phát hiện một lớp lỗi mới chưa có trong **Sổ lỗi** bên dưới.

## Tệp đi kèm
- `scripts/lint-lesson.mjs`: kiểm tra một bài JSON, thoát mã 1 nếu có ERROR. Chạy: `node lint-lesson.mjs <lesson.json> [--json]`. Chỉ cần Node, không phụ thuộc gói ngoài.
- `references/patches.md`: **văn bản vá sẵn** để chèn vào từng skill đích. Đọc khi tới bước 4.

## Quy trình (làm đúng thứ tự)

1. **Đọc hiện trạng.** Đọc đủ hai skill đích: `.agents/skills/visual-lab-design-system/SKILL.md` và `.agents/skills/visual-lab-factory/SKILL.md`. Nếu đường dẫn cài đặt có quyền ghi trong workspace, cập nhật trực tiếp; chỉ sao chép ra thư mục tạm khi đường dẫn cài đặt bị khóa chỉ đọc (giữ nguyên `name` và tên thư mục).
2. **Thu thập lỗi.** Lấy từ (a) kết quả `lint-lesson.mjs` chạy trên bài thật, (b) lỗi người dùng nêu, (c) hội thoại hiện tại. Mỗi lỗi ghi: dấu hiệu, vì sao hại người học, cách sửa.
3. **Phân loại và đối chiếu Sổ lỗi.** Lỗi đã có mã (E01–E14) thì **không thêm quy tắc mới**, chỉ kiểm tra xem skill đích đã chứa quy tắc đó chưa. Lỗi chưa có mã thì đặt mã mới `E15, E16...` và thêm một dòng vào Sổ lỗi cùng một quy tắc lint tương ứng.
4. **Vá theo kiểu cộng thêm.**
   - Chỉ **thêm** mục hoặc gạch đầu dòng; không xóa, không đổi nghĩa quy chuẩn cũ (tọa độ, 7 trường, animation, bảo mật Sandbox).
   - Giữ giọng văn gốc: tiếng Việt, `**in đậm**` cho từ khóa, `` `mã` `` cho tên trường.
   - Quy tắc về nội dung và sản phẩm vào `visual-lab-design-system` (mục 5 mới). Quy trình và cổng chặn vào `visual-lab-factory`. Văn bản sẵn có trong `references/patches.md`.
   - Nếu skill đích đã có ý tương tự, **hợp nhất** thay vì chép thêm.
5. **Kiểm chứng.** Chạy lint trên (i) bài có lỗi cũ: phải báo đúng các mã; (ii) bài đã sửa: phải 0 ERROR. Nếu thêm quy tắc lint mới, tạo một bài mẫu cố ý sai để chứng minh nó bắt được lỗi.
6. **Báo cáo ngắn gọn.** Liệt kê: mục đã thêm vào skill nào, mã lỗi nào mới, kết quả lint trước/sau. Nếu người dùng chưa lưu bản sao, nói rõ **thay đổi chưa được lưu** vào dự án.

## Sổ lỗi đã biết

| Mã | Lỗi | Mức | Skill đích |
|---|---|---|---|
| E01 | Trộn Việt–Anh trong văn bản hiển thị: `Live`, `Build`, `Deploy`, `Published`, `Test`, `link`; kể cả trong `packet_text`, `metrics`, `codeSnippet`, `renderHtml`, `testCases`, `legend`. Badge dài. | ERROR | design-system |
| E02 | Thiếu 1 trong 7 trường `detail` hoặc trường > 260 ký tự | ERROR | design-system |
| E03 | Tọa độ ngoài khung theo hướng nhãn; hai nút cách < 75px (lỗi) hoặc < 115px (cảnh báo) | ERROR/WARN | design-system |
| E04 | `visible_*` trỏ nút/cạnh không có; `expected` ngoài `tokens`; `total_coins` ≠ tổng xu; `steps` phẳng lệch `modes` | ERROR/WARN | factory |
| E05 | **Mâu thuẫn số tệp sản phẩm**: bài dạy "đẩy `style.css`" trong khi thực hành dùng `<style>` nhúng và sản phẩm chỉ có `index.html` | ERROR | design-system |
| E06 | Sản phẩm HTML thiếu khung trang: `DOCTYPE`, `lang`, `meta charset`, `meta viewport`, `<title>` | ERROR | design-system |
| E07 | Class dùng trong snippet/render nhưng không có quy tắc CSS; nhiều tên class khác nhau cho cùng một khối | WARN/INFO | design-system |
| E08 | `codeSnippet` và `renderHtml` của cùng toggle hiển thị văn bản khác nhau; nhãn hứa "Link" mà khối không có `<a>` | ERROR/WARN | design-system |
| E09 | Số liệu lệch nhau trong bài ("30 giây" và "30–60 giây"); cách nói mơ hồ như "thư mục /root" | WARN/ERROR | design-system |
| E10 | Tiêu đề bước lộ ghi chú kỹ thuật ("(2 chiều)") | WARN | design-system |
| E11 | Gợi ý nhắc `padding/border/margin` nhưng `quickSnippets` thiếu nút tương ứng (hứa mà không có công cụ) | WARN | design-system |
| E12 | `testCases` chỉ kiểm tra sự có mặt của thẻ, không kiểm tra thuộc tính cốt lõi của bài | INFO | factory |
| E13 | Tiêu đề bài có công cụ/dịch vụ (GitHub Pages, Git...) nhưng không có bước thực hành làm/xếp quy trình đó | WARN | factory |
| E14 | `puzzle_block` không có token nhiễu, chỉ là sắp thứ tự hiển nhiên | WARN | factory |

**Lỗi chưa có công cụ tự động bắt được** (cần người hoặc agent kiểm tay, đã ghi trong patches):
- Bộ xuất tệp (`dlab`) có thật sự dùng bài sinh viên (`inherits_from`) hay chỉ xuất khối mẫu cố định.
- Khái niệm trừu tượng (Box Model, sơ đồ lớp...) chỉ có chữ, chưa có Block minh họa: lập `capability_gap_ticket`.
- Hướng mũi tên sai nghĩa (HTML "gửi" cho CSS thay vì CSS được gắn vào HTML).
- `quickSnippets` chèn `<style>` sau `</html>`: cần Block hỗ trợ chèn vào `<head>`.
- **Vượt ngân sách độ phức tạp (`Complexity Budget`)**: `scene` nhồi `> 9` nodes, giữ cạnh thừa hiển nhiên từ bố cục, hoặc bật quá nhiều điểm nhấn cùng lúc làm mất trọng tâm (mục tiêu mật độ `4/10`).
- **Lệch lưới tọa độ 4px & Tiếp cận (`a11y`)**: tọa độ `(x, y)` không chia hết cho 4 gây lệch hàng nhẹ, hoặc Block mới thiếu nhánh `prefers-reduced-motion: reduce`.

## Quy tắc khi thêm lỗi mới
- Mỗi lỗi mới phải có **mã**, **dấu hiệu nhận biết bằng máy** (regex hoặc so sánh), và **câu sửa mẫu**. Lỗi chỉ có cảm tính thì ghi vào danh sách "kiểm tay", không đưa vào lint.
- Ưu tiên ít cảnh báo giả: nếu một quy tắc lint báo nhầm quá 1/5 lần, hạ xuống WARN/INFO hoặc thêm ngoại lệ có chú thích.
- Ngoại lệ đã biết của E01: tên mục giao diện GitHub giữ nguyên khi hướng dẫn thao tác (`Deploy from a branch`, `Upload files`, `Settings → Pages`); thẻ HTML `<link ...>`; `en_term`; `snippet`/`starterCode`.

## Tích hợp vào dự án (một lần)
1. Chép `scripts/lint-lesson.mjs` vào `tools/visual-lab-mcp/`.
2. Thêm lệnh `lint` vào `cli.mjs` (gọi tệp trên) hoặc chạy trực tiếp: `node tools/visual-lab-mcp/lint-lesson.mjs <draft.json>`.
3. Đặt lint **trước** `merge_lesson_branches` và `export_lesson_package` (văn bản vá cho factory đã ghi sẵn).
