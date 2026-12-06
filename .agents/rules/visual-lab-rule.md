---
trigger: glob
globs: "**/frontend/modules/visualLab/**, **/frontend/css/visualLab.css, **/frontend/services/visualLabLessons.js, **/tools/visual-lab-mcp/**"
description: Quy chuẩn thiết kế giao diện, hiệu ứng Design Pattern và khối SVG Isometric 2.5D cho Phòng Lab Trực Quan
---

# QUY CHUẨN THIẾT KẾ PHÒNG LAB TRỰC QUAN (`VISUAL LAB RULES`)

## 1. Hiệu Ứng Design Pattern Bắt Buộc (GPU-Only + Reduced Motion)
1. **Sổ tay chi tiết 3 trang (`.bht-scene-detail-panel` / `.bht-nb-page`):**
   - Phải có hiệu ứng chuyển trang `bht-nb-page-in` (`opacity` + `translateX`, `animation-fill-mode: backwards`), không làm mờ nền sơ đồ phía sau, hỗ trợ phím `← →` và `Esc`.
2. **Nút gạt bật/tắt (`.bht-vlab-toggle-btn` / `.bht-vlab-switch-thumb`):**
   - Dựng DOM danh sách nút gạt **1 lần duy nhất khi mount**; khi người dùng bấm chỉ cập nhật class `.is-on` và `aria-pressed` (CẤM gán lại `innerHTML` toàn danh sách khi click, vì sẽ làm mất hiệu ứng trượt `translateX(1.25rem)`).
3. **Modal Phóng to & Chuyển bước:**
   - Modal xem trước phóng to (`.bht-vlab-modal-card`) dùng `@keyframes bht-vlab-modal-in` (`opacity` + `transform: scale/translateY`), đóng bằng nút Đóng, bấm nền ngoài hoặc `destroy()`.
   - Toàn bộ hiệu ứng chỉ dùng `transform` / `opacity` và bắt buộc có trong `@media (prefers-reduced-motion: reduce)`.

## 2. Bố Cục Khung Thử Nghiệm (`visualWebBlock`) & Chống Tràn
1. **Chống co khung & chống tràn lưới:**
   - Cả 2 cột trong `.bht-vlab-visual-grid` bắt buộc có `min-w-0`; `.bht-vlab-browser-frame` giữ `display: flex; flex-direction: column; min-height: 240px`.
   - Không phụ thuộc class Tailwind tùy biến chưa có trong `tailwind.css` cho kích thước hộp quan trọng (dùng `visualLab.css` hoặc thuộc tính CSS tường minh).
2. **3 chế độ xem & Quản lý không gian:**
   - Hỗ trợ đủ 3 chế độ: *Bài của bạn* (`inherited`), *Mẫu lắp ghép* (`toggles` — bắt buộc bọc đầy đủ `<!DOCTYPE html>` và `<style>${baseCss}</style>` khi hiển thị và xuất file), *Dán code chạy thử* (`custom` — ô dán mã `height: 160px` có cuộn dọc + nút *Chạy thử* / *Lấy mẫu chuẩn*).
   - Khối mã nguồn ở chế độ xem mặc định **thu gọn** (bấm *Xem mã nguồn* / *Thu gọn mã*, giới hạn `max-height: 180px; overflow-y: auto`).
   - Thanh tiêu đề khung trình duyệt có nút **Phóng to** mở modal `88vh`.
   - Phần `ai_prompt` chỉ hiển thị tiêu đề + nút **Sao chép Prompt** một chạm (không bung `<pre>` dài làm tràn cột phải).

## 3. Quy Chuẩn Khối SVG Isometric 2.5D (`Silhouette-First`)
1. **Hình dáng mang nghĩa, không trùng đế hộp:**
   - Chia rõ 4 họ hình dạng: **Thiết bị** (`browser`, `monitor`, `phone`), **Máy chủ/CSDL** (`dns`, `server`, `database`), **Tài liệu/Kho mã** (`document`, `repo`, `excel_sheet`, `sql_table`), **Khái niệm** (`parser`, `dom_tree`, `css_box`, `globe`, `flex_container`, `flex_items`, `primary_key`, `sql_filter`, `sql_join` — đặt trên đế elip mỏng). Che nhãn đi vẫn phải đoán đúng vai trò.
2. **Ràng buộc tọa độ & Đồng bộ MCP:**
   - Mọi SVG vẽ trong `x: -58..58`, `y: -48..46`; badge tại `(20, -42)`.
   - Khi thêm variant mới có nhãn phía trên (`labelBelow = false`), bắt buộc đồng bộ vào `TOP_LABEL_VARIANTS` ở cả `tools/visual-lab-mcp/labTools.mjs` và `labExtensions.mjs`, giữ chi tiết đồ họa không chạm hộp nhãn `y - 76`, rồi chạy `cli.mjs capabilities`, `validate`, `preview` và kiểm tra trực quan trên trình duyệt.
