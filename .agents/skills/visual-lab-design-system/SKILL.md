---
name: visual-lab-design-system
description: Quy chuẩn thiết kế và mở rộng Phòng Lab Trực Quan (Visual Lab) — kiến trúc 3 mode độc lập, Persistent Isometric Scene Engine, 4 kiểu đường đi, Modal chi tiết 7 trường, ngữ pháp Animation và bảo mật Sandbox/ESM.
---

# QUY CHUẨN PHÒNG LAB TRỰC QUAN (`visual-lab-design-system`)

> **Định tuyến đọc nhanh (Progressive Disclosure — tiết kiệm token):**
> - **Chuyên gia Nội dung:** Chỉ cần đọc Mục `1` (phần Ngôn ngữ Việt–Anh), Mục `2` (7 trường & Product Pipeline), Mục `4` (Nhất quán nội dung).
> - **Chuyên gia Mô hình Lab (SVG/Scene):** Đọc Mục `1` (tọa độ & hình dáng SVG), Mục `2` (3 Mode & 4 kiểu đường đi), Mục `3` (Ngữ pháp Animation & Complexity Budget).
> - **Thợ phụ Kỹ thuật (Code/Block):** Đọc Mục `1` (Tách 3 tầng), Mục `3`, Mục `5` (An toàn kỹ thuật & Nghiệm thu).

## 1. Kiến Trúc & Nhúng Portal (Bắt buộc)
- **Tách 3 tầng:** Dữ liệu JSON (`services/visualLabLessons.js`) → Core Player (`modules/visualLab/lessonPlayer.js`) → Blocks (`modules/visualLab/blocks/*`, đăng ký tại `blockRegistry.js`).
- **Gắn theo Buổi học (không chiếm Sidebar chính):** Render 2 khung trên 1 dòng (`lg:col-span-8` tóm tắt + `lg:col-span-4` thẻ Lab) tại `#member-session-lab-panel` / `#admin-session-lab-panel`. Chỉ hiện bài khớp chuyên đề (`getLessonsForSession`); ẩn khung Lab với buổi không liên quan.
- **Tách chuyên đề trên Cây bài học:** Cột trái (`Lộ trình Lab`) dùng kiểu **IT File-Tree** nối nhánh và chỉ hiển thị bài cùng nhóm chuyên đề qua `getRelatedLessonsForTopic(lesson)`.
- **Ngôn ngữ giao diện & Chuẩn hóa Việt–Anh (Bắt buộc):**
  - **100% Tiếng Việt** cho nhãn giao diện, tiêu đề bước, `key_idea`, `node.sub`, `legend`, nút bấm (`Phòng Lab Trực Quan`, `Học trực quan`, `Thực hành`, `Thử nghiệm`, `Phát lại`, `Tạm dừng`, `Ý chính cốt lõi`, `Trực tuyến`, `Hoạt động`, `Xuất bản`). Cấm trộn tiếng Anh bừa bãi (*Live*, *Hosting*, *Test*, *Cheatsheets*...) vào câu tiếng Việt.
  - **Bảng thay thế bắt buộc:** `Live` → `Trực tuyến`; `Build` / `Deploy` → `Đóng gói` / `Xuất bản`; `Published` → `Đã xuất bản`; `Public` / `Private` → `Công khai` / `Riêng tư`; `link` → `đường dẫn`; `Test` → `Thử nghiệm`.
  - **Phạm vi áp dụng rộng:** Áp dụng cho cả `packet_text`, `metrics` (`k` và `v`), `legend`, `testCases[].description`, nhãn `toggles`, chữ hiển thị trong `codeSnippet` / `renderHtml` / `previewHtml`, không chỉ nhãn nút và tiêu đề.
  - **Ngoại lệ hợp lệ:** Tên mục giao diện dịch vụ ngoài khi hướng dẫn thao tác (`Deploy from a branch`, `Upload files`, `Settings → Pages`), thẻ HTML (`<link ...>`), `en_term`, `snippet`, `starterCode`.
  - **Badge ngắn:** `badge` tối đa 6 ký tự (ví dụ `WEB`, `GIT`, `PAGES`), tránh chữ dài làm tràn nhãn.
  - **Chỉ giữ nguyên tiếng Anh** cho: (1) trường `node.detail.en_term`, và (2) từ khóa/công nghệ/giao thức/tên file/lệnh bắt buộc (`HTML5`, `CSS3`, `Box Model`, `GitHub Pages`, `DNS`, `TCP`, `TLS`, `HTTPS`, `TTFB`, `DOM`, `SQL`, `JOIN`, `index.html`, `style.css`, `git push`, `box-sizing: border-box`).
- **Giới hạn tọa độ SVG theo hướng nhãn (`viewBox 680×330`):**
  - `parser` / `dom` / `dom_tree` / `dns` / `server` / `css_box` / `repo` / `flex_container` / `flex_items` (nhãn hướng **lên** `y - 76`): đặt `y` trong **`95..245`** (tối ưu `100..120`); chi tiết đồ họa SVG không vượt lên trên `y = -32` để tránh chạm hộp nhãn.
  - `file` / `document` / `db` / `database` / `table` / `screen` / `monitor` / `browser` / `phone` / `globe` (nhãn hướng **xuống** `y + 90`): đặt `y` trong **`80..235`** (cấm `y > 235` vì sẽ bị cắt đáy trên màn `1920×1080`).
- **Quy chuẩn hình dáng SVG (`Silhouette-First`, cấm trùng đế hộp):**
  - Chia 4 họ hình dạng rõ ràng để **che nhãn vẫn đoán được vai trò**: (1) **Thiết bị** (`browser` laptop có thanh địa chỉ, `monitor` màn hình có chân, `phone` điện thoại); (2) **Máy chủ/CSDL** (`dns` thẻ `tên → IP`, `server` tủ rack đứng có đèn, `database` trụ tròn 3 tầng); (3) **Tài liệu/Kho mã** (`document` tờ giấy gấp góc `</>`, `repo` thư mục nhánh commit); (4) **Khái niệm** (`parser` kính lúp, `dom_tree` cây nút, `css_box` 4 lớp, `globe` quả địa cầu phát sóng, `flex_container`, `flex_items` — đặt trên đế elip mỏng).
- **Mọi SVG vẽ trong vùng `x: -58..58`, `y: -48..46`, badge tại `(20, -42)`.** Tọa độ `(x, y)` của node trong `scene` nên căn theo **bội số của 4** (lưới 4px) để thẳng hàng, tránh lệch 1–2px. Thêm variant nhãn trên mới bắt buộc đồng bộ `TOP_LABEL_VARIANTS` ở `tools/visual-lab-mcp/labTools.mjs` và `labExtensions.mjs`.
- **Ngân sách độ phức tạp (`Complexity Budget` & `Deletion-first`):**
  - Mỗi `scene` giữ mật độ mục tiêu **4/10**: khuyến nghị **tối đa 7–9 nodes**; nếu vượt quá, tách thành 2 bài hoặc đẩy chi tiết phụ vào `node.detail` (không vẽ hộp thừa).
  - Mỗi bước chỉ làm nổi bật **1–2 node/cạnh trọng tâm** (`active_edges`); hai khối luôn đi cùng nhau và không có chuyển động độc lập thì gộp thành 1 node.
  - Nếu một khái niệm chỉ cần bảng so sánh hoặc 1 câu văn là đủ hiểu thì không ép dựng thành node SVG.

## 2. Hợp Đồng Dữ Liệu 3 Mode & 7 Trường Chi Tiết Khối
- Mỗi bài học khai báo `modes: { learn, practice, design_lab }` (truy xuất qua `getLessonModeSteps(lesson, mode)`).
- **`modes.learn` dùng `scene_canvas`:** Khai báo 1 `scene: { nodes, edges, legend }` dùng chung và danh sách `steps` chỉ định `visible_nodes`, `visible_edges`, `active_edges` (mảng), `metrics`, `key_idea` hoặc `what_changed`.
- **4 Kiểu Đường Đi (`edge.direction` / `active_edges`) — Chọn theo ngữ nghĩa trước khi vẽ:**
  1. `one_way`: 1 chiều (hạt xanh ngọc) — dùng cho luồng tuần tự, pipeline, triển khai (`linear` / `layered`).
  2. `two_way`: 2 chiều Hỏi–Đáp (hạt cam đi `label_go` → hạt xanh về `label_back`) — dùng cho Request/Response, xác thực, truy vấn (`layered`).
  3. `none` (`style: 'dashed'`): Tham chiếu tĩnh không chạy hạt — dùng cho quan hệ cấu trúc, ràng buộc (`PK–FK`, phụ thuộc `grid`).
  4. `parallel`: Khai báo mảng `active_edges: ['e1', 'e2']` để chạy nhiều luồng đồng thời — dùng cho phân nhánh fan-out / `JOIN` / phát tán (`hub_spoke`).
- **Sổ tay chi tiết khối 3 trang (không mờ nền):** Dữ liệu gồm 7 trường bắt buộc (`en_term`, `concept`, `purpose`, `input`, `output`, `snippet`, `key_note`, tùy chọn thêm `common_mistake` hoặc mảng `pages` tùy chỉnh). Hover hiện tóm tắt nhanh; Click mở **Sổ tay lật trang** căn giữa, **không làm mờ nền sơ đồ phía sau**, tự chia 3 trang (`1. Bản chất` · `2. Dòng chảy & Ví dụ` · `3. Ghi nhớ`), hỗ trợ `← →` lật trang, bấm ngoài hoặc `Esc` để đóng.
- **Mạch sản phẩm nối tiếp (`Product Pipeline` & `deliverable`):** Mỗi bài học khai báo `deliverable: { title, filename, mime_type, description }` để chốt sản phẩm cuối bài. Các bước `Thực hành` và `Thử nghiệm` nối tiếp nhau qua `config.artifact_key` và `config.inherits_from` (kế thừa bài làm của bước trước, có `starterCode` dự phòng nếu nhảy cóc) và cho phép tải file / sao chép mã nguồn ở cuối bài.

## 3. Ngữ Pháp Animation & Bố Cục Không Giật
- **Trình tự trong `scene_canvas`:** Khối mới rớt từ trên xuống (`y: -36 → 0`, `power3.out`) → Dây mới vẽ nét (`strokeDashoffset`, trễ `0.14s–0.24s`) → Hạt sáng chạy sau (`stopPacketsOnly()` không cắt ngang tween khối trước).
- **Nhảy nhiều bước (`1→6` / `6→1`):** Cột phải nhảy thẳng tới bước đích 1 lần; sân khấu SVG chạy tuần tự `420ms`/bước.
- **Chống nhảy scrollbar, tràn đè & ép bẹp khung trên màn hình thấp (`1366×768`) / hẹp (`1024–1279px`):** Luôn đặt `overflow-x: hidden` trên `.bht-dts-center`, `.bht-dts-stage-card`, `.bht-dts-inspector-card`; dùng `animation-fill-mode: backwards` (cấm `both`/`forwards` trên phần tử cha của Modal `position: fixed`); `.bht-dts-iso-svg` co giãn bằng `flex: 1 1 0; min-height: 0; height: 100%;` và nền nút timeline `.is-done` phải đục (`var(--bg-surface)` + `inset box-shadow`). Trên desktop (`>= 1024px`), `.bht-vlab-stage` dùng `overflow-y: auto; overflow-x: hidden; scrollbar-gutter: stable;`, các lưới thực hành/thử nghiệm (`.bht-vlab-visual-grid`, `.bht-vlab-workbench`, `.bht-vlab-stage > .space-y-3`) dùng `flex: 1 0 auto` (cấm `flex: 1 1 0` + `overflow: hidden` gây cắt nút hoặc đè lên `.bht-vlab-takeaway`); `.js-puzzle-preview.bht-vlab-browser-frame` giữ `flex: 0 0 auto; min-height: 140px;` để không bị ép bẹp khi hiện kết quả; ở `1024px–1279px` khi cột trái chưa thu gọn thì tự xếp 1 cột.
- **Tách bạch nút thu gọn cột trái desktop vs đóng drawer mobile:** Không trộn `hidden` / `lg:inline-flex` / `lg:hidden` với `.bht-dts-collapse-btn` (vì `.bht-vlab-shell .hidden { display: none !important; }` sẽ nuốt nút desktop và specificity `.bht-dts-studio .bht-dts-collapse-btn` sẽ làm nút `X` mobile hiện sai trên desktop); điều khiển hiển thị trực tiếp bằng CSS cho `.js-dts-collapse-sidebar` (`>= 1024px`) và `.js-dts-close-sidebar-mobile` (`< 1024px`).
- **Tôn trọng khả năng tiếp cận:** Mọi CSS/GSAP animation bắt buộc có nhánh `prefers-reduced-motion: reduce`.
- **Hiệu ứng Design Pattern, Thanh Chèn nhanh & Phóng to dùng chung (`expandModal.js`):**
  - **Nút gạt (`toggle`):** Dựng DOM 1 lần khi mount, khi bấm chỉ cập nhật `.is-on` và `aria-pressed` (không ghi đè `innerHTML`) để `.bht-vlab-switch-thumb` trượt mượt.
  - **Chống co khung & 3 chế độ:** Hai cột lưới đặt `min-w-0`; `.bht-vlab-browser-frame` giữ `min-height: 260px` trên desktop; hỗ trợ *Bài của bạn* (`inherited`), *Mẫu lắp ghép* (bọc đủ `<!DOCTYPE html>` + `<style>${baseCss}</style>`), và *Dán code chạy thử* (`custom`).
  - **Thanh Chèn nhanh không bị che lấp:** Nút **Phóng to** đặt ở hàng tiêu đề riêng phía trên `.bht-vlab-snippet-bar`; thanh `.bht-vlab-snippet-bar` dùng `flex-wrap: wrap` (cấm đặt chung 1 hàng `overflow-x: auto` với nút **Phóng to**).
  - **Thu gọn mã & Phóng to dùng chung:** Khối mã mặc định thu gọn (*Xem mã nguồn* / *Thu gọn mã*, giới hạn `max-height: 180px` có cuộn dọc); mọi block có khung gõ/xem code hoặc khung hiển thị kết quả (`try_it_html`, `challenge`, `visual_web`, `flexbox_lab`, `puzzle_block`) dùng chung `openExpandCodeModal`, `openExpandPreviewModal`, `closeActiveExpandModal` từ `frontend/modules/visualLab/expandModal.js` (`88vh`, đồng bộ realtime về editor gốc, đóng bằng nút Đóng / nền ngoài / `Esc`); `ai_prompt` chỉ hiện nút **Sao chép Prompt** một chạm.

## 4. Nhất Quán Nội Dung & Sản Phẩm (Bắt buộc)
- **Một nguồn sự thật về sản phẩm:** Số tệp và cách tổ chức mã ở `learn`, `practice` và `deliverable` phải khớp nhau. Nếu thực hành dùng `<style>` nhúng và sản phẩm là một `index.html`, bước học không được dạy "đẩy `style.css` lên"; tách tệp CSS chỉ được nhắc như hướng nâng cao.
- **Sản phẩm HTML phải là trang hoàn chỉnh:** `starterCode` của bước `challenge` có đủ `<!DOCTYPE html>`, `<html lang="vi">`, `<meta charset="UTF-8">`, `<meta name="viewport" ...>` và `<title>`.
- **Một tên class duy nhất xuyên suốt bài** (ví dụ `.profile-box`); mọi class xuất hiện trong snippet/render phải có quy tắc CSS định nghĩa.
- **`codeSnippet` và `renderHtml` của cùng một toggle hiển thị cùng văn bản.** Nhãn toggle không được hứa thứ khối không có (nhãn nhắc "Link" thì khối phải có thẻ `<a>`).
- **Số liệu thống nhất toàn bài** (thời lượng, số bước, phiên bản). Không dùng cách nói dễ nhầm như "thư mục /root"; dùng "thư mục gốc `/ (root)`".
- **Tiêu đề bước chỉ nói việc người học làm**, không lộ ghi chú kỹ thuật như "(2 chiều)" (kiểu đường đi chỉ khai báo trong `edge.direction`).
- **Lời hứa phải có công cụ:** Gợi ý/`key_idea` nhắc thuộc tính hay thao tác nào thì `quickSnippets` hoặc `testCases` phải có nút/tiêu chí tương ứng.
- **Hướng mũi tên đúng nghĩa quan hệ:** Mô tả phụ thuộc thì mũi tên chỉ về phía bị phụ thuộc (CSS được gắn vào HTML), không biểu diễn như "HTML gửi dữ liệu cho CSS".
- **Mảng `steps` phẳng** (nếu còn giữ cho tương thích) phải được **sinh tự động từ `modes.*.steps`**, không soạn tay để tránh lệch.

## 5. An Toàn Kỹ Thuật & Nghiệm Thu
- **Cấm top-level CDN import:** Thư viện CDN (`gsap`, `auto-animate`) bắt buộc nạp bằng dynamic `import()` trong hàm async để `test_audit_v22.mjs` Layer 2 chạy sạch trên Node.js.
- **Cô lập HTML Sandbox:** Luôn dùng `<iframe sandbox="allow-scripts">` (**cấm `allow-same-origin`**), bọc mọi chuỗi động bằng `escapeHTML()`.
- **Lint nhất quán nội dung:** Chạy `node tools/visual-lab-mcp/cli.mjs lint <bài.json>` đạt **0 ERROR** trước `npm run verify`; mọi WARN phải được xử lý hoặc ghi lý do bỏ qua.
- **Chốt chặn:** Chạy `npm run build:css` (nếu thêm class Tailwind mới), `npm run stamp:version` và `npm run verify` đạt 100% PASSED.
