# Nhật Ký Tiến Trình & Bàn Giao Visual Lab (30/11/2026 — `20261130_v165`)

## 1. Đã hoàn thành 100% (Đã kiểm chuẩn `npm run verify`: 747 + 31 PASSED)
- **Lộ trình Buổi 4 (`frontend/services/visualLabLessons.js`):**
  1. `web-00-request-lifecycle` (**Bài 1**): Vòng đời yêu cầu web (`browser`, `dns`, `server`, `database`).
  2. `html-01-co-ban` (**Bài 2**): Giải mã HTML & tạo `profile.html` (6 Học trực quan, 4 Thực hành điền chỗ trống `[ĐIỀN ...]`, 1 Thử nghiệm); SVG `document`, `parser` (kính lúp), `dom_tree`, `monitor`.
  3. `web-01-html-css-github-pages` (**Bài 3**): HTML5 ngữ nghĩa + CSS3 Box Model + GitHub Pages với sản phẩm **Thiệp Sinh Nhật CLB 25/12 (`index.html`)**; SVG `document`, `css_box` (4 lớp), `repo`, `globe`, `browser`.
- **Tab Thử nghiệm (`visualWebBlock.js`, `visualLab.css`):** 3 chế độ (*Bài của bạn*, *Mẫu lắp ghép* có `baseCss`, *Dán code chạy thử*), thu gọn mã (`180px`), nút **Phóng to** (`88vh` + hiệu ứng mở), nút **Sao chép Prompt** 1 chạm, sửa mượt nút gạt `.bht-vlab-switch-thumb`.
- **Hệ thống 21 SVG Isometric (`sceneCanvasBlock.js`, `labTools.mjs`, `labExtensions.mjs`):** Đủ 4 họ hình dáng (`Silhouette-First`) và đồng bộ `TOP_LABEL_VARIANTS`.
- **Tài liệu Word & Quy chuẩn:**
  - `docs/docx/Danh_Gia_Noi_Dung_Bai_2_Giai_Ma_HTML.docx` & `docs/docx/Tai_Lieu_Hoc_Tap_Bai_3_HTML5_CSS3_GitHub_Pages.docx`.
  - Rule mới `.agents/rules/visual-lab-rule.md` + cập nhật `visual-lab-design-system` & `visual-lab-factory`.
- **Dự phòng Buổi 5 (`tools/visual-lab-mcp/output/web-03-flexbox-responsive.json`):** Đã gắn SVG mới (`document`, `flex_container`, `flex_items`, `phone`), đạt `validate` 0 lỗi, 0 cảnh báo.

## 2. Việc tiếp theo gợi ý cho hội thoại mới
1. Nếu muốn đưa **Buổi 5 (`web-03-flexbox-responsive.json`)** vào học chính thức: nạp qua nút **Nạp JSON** trong Admin Builder hoặc ghép vào `visualLabLessons.js` / upsert lên Supabase `public.lab_problems`.
2. Kiểm tra lại trên trình duyệt bằng **`Ctrl + Shift + R`** nếu tab cũ còn cache.
3. Tiếp tục soạn các chuyên đề tiếp theo (SQL, AI, Mạng, Word) bằng quy trình `visual-lab-factory` (tự động tuân thủ `.agents/rules/visual-lab-rule.md`).
