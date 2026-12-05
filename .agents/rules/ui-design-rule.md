---
trigger: glob
globs: "**/frontend/css/**, **/frontend/views/**, **/frontend/modules/templates/**, **/frontend/modules/templates.js"
description: Quy chuẩn thiết kế giao diện Editorial Academic Studio, hệ màu Deep Teal, Event Delegation chuẩn và trải nghiệm người dùng
---

# QUY CHUẨN THIẾT KẾ GIAO DIỆN & TRẢI NGHIỆM NGƯỜI DÙNG (UI/UX DESIGN RULES)
> **Dự án:** Cổng Quản Lý Ban Học Thuật - CLB Tin Học VNUF2  
> **Phong cách:** Minimalist Technical & Academic Lab (hướng `designed-to-scale` / Linear kết hợp bản sắc VNUF2, tối ưu Light/Dark & di động)

---

## 1. HỆ MÀU, CSS PHÂN TẦNG & TIỀN TỐ CLASS (`.bht-*`)

1. **Kiến trúc CSS 4 tầng (`frontend/css/`):**
   - `tokens.css`: Khai báo CSS Variables `:root` / `html.dark` (`--bg-canvas`, `--bg-surface`, Dark Matte `#09090B`/`#111215`, `--accent-base` Deep Teal `#0F6256` / Dark Emerald `#10B981`, `--accent-info`), cùng `.bht-dot-grid` & `.bht-spotlight-surface`. Cấm dùng `#000000` thuần cho toàn trang.
   - `styles.css`: Base components chuẩn Lab: `.bht-btn*` (Tactile Precision), `.bht-input`, `.bht-select` (chevron SVG), `.bht-textarea`, `.bht-input-mono`, `.bht-dropzone`, `.bht-modal-header-grid`, `.bht-tab-group`/`.bht-tab-btn`, `.bht-badge*` (viền `color-mix` dịu Light/Dark — cấm dùng `border-ok/20`), `.bht-card`, `.bht-table`, `.bht-nav-item`.
   - `campaigns.css` & `arena.css`: CSS chuyên biệt nạp lười động qua `ensureStylesheetLoaded()` (`viewLoader.js`).
2. **Quy chuẩn phủ nền & Component đồng bộ:**
   - **Dot-Grid (`.bht-dot-grid`):** Phủ lên nền chính (`.bg-canvas` của `auth`, `member`, `admin`), header modal (`.bht-modal-header-grid`), khung Spotlight (`.bht-spotlight-surface`) và Đấu trường; các card & bảng dữ liệu giữ nền phẳng `bg-surface` để đọc chữ sắc nét.
   - **Segmented Tabs & Controls:** Mọi cụm lọc/tab mới dùng `.bht-tab-group` + `.bht-tab-btn` (`.active`); nút bấm dùng `.bht-btn` + size/variant; input/select dùng `.bht-input`/`.bht-select`/`.bht-input-mono`.
   - **Cấm Tuyệt Đối:** Không viết thuộc tính `style="..."` inline trực tiếp trong HTML (trừ trường hợp động như `style="width: 75%"`), không viết `onclick`/`onchange` inline.
   - Giữ mỗi module JS controller `< 1.200` dòng; mọi `data-action` mới đăng ký vào phân hệ tương ứng trong `frontend/modules/actions/*.js` (`uiActions`, `memberActions`, `adminActions`, `arenaActions`).

---

## 2. HỆ THỐNG PHÔNG CHỮ 3 TẦNG (3-TIER TYPOGRAPHY)

1. **Tiêu đề học thuật (`.bht-heading-serif`):** Áp dụng cho `h1`, `h2`, `h3`, tiêu đề trang, tên chuyên đề tuần.
2. **Nội dung văn bản (Sans-serif):** Dùng cho nội dung đọc, nhãn form, nút bấm và bảng dữ liệu.
3. **Ký hiệu kỹ thuật (`font-mono`):** **BẮT BUỘC 100%** hiển thị font Monospace cho: `mssv`, `session_id`, `task_id`, mã `pin_code` điểm danh (tracking rộng), `deadline`, timestamp, `file_name`.

---

## 3. KIẾN TRÚC MASTER-DETAIL (CHỐNG LẠM DỤNG MODAL)

1. **Master-Detail cho nghiệp vụ chính:**
   - Khi bấm vào buổi học hoặc nhiệm vụ, chuyển sang chế độ **Sub-view Chi Tiết Toàn Trang** có breadcrumb và nút quay lại.
   - Phân chia nội dung bằng **Sub-tabs ngang** (Nội dung & Slide | Danh sách Điểm danh | Bài tập & Chấm bài | Trắc nghiệm).
2. **Giới hạn của Modal Popup:** Chỉ dùng Modal cho thao tác ngắn hạn, đơn mục tiêu (Form tạo nhanh, hộp chọn file nộp bài, phóng to PIN hội trường). Tuyệt đối không nhồi nhét nghiệp vụ quản lý danh sách dài vào popup nhỏ.

---

## 4. QUY TẮC EVENT DELEGATION & FORM INTERACTION

1. **Phân tách Click Delegation và Form Submit (Chống lỗi Bubble trên Form):**
   - Trong `attachEventDelegation`: Khi sự kiện `click` chạm trúng thẻ `<form data-action="...">`, bắt buộc **bỏ qua (return)** để người dùng nhấp chuột focus vào `<input>`, `<select>` không bị kích hoạt nhầm action của form.
   - Mọi hành động gửi dữ liệu của form chỉ được kích hoạt duy nhất qua sự kiện `submit` (có `e.preventDefault()`).
   - Cấm đặt `data-action` trùng lặp trên cả thẻ `<form>` lẫn nút `<button type="submit">` bên trong.
2. **Tối ưu bàn phím di động:** Các ô nhập mã số (PIN 6 số, MSSV 10 số) bắt buộc có `type="text"`, `inputmode="numeric"`, `pattern="[0-9]*"`, `maxlength` để tự động bật bàn phím số trên điện thoại.
3. **Bảo toàn trạng thái Zen Focus:** Khi sinh viên đang trong phòng làm bài trắc nghiệm (`isTakingMemberQuiz === true`), cấm mọi hành vi tự động nạp lại view do đồng bộ đa tab gây đóng modal hoặc reset tiến trình làm bài.

---

## 5. SKELETON SHIMMER LOADING (CLS = 0) & BẢO MẬT XSS

1. **Skeleton Loading chuẩn mực:** Khi nạp dữ liệu mạng, hiển thị khung Skeleton Shimmer (`.bht-skeleton`) khớp kích thước component thật. Chỉ áp dụng cho vùng dữ liệu động, **bảo toàn 100% khung tĩnh (Header, Toolbar, Bộ lọc)** để triệt tiêu hiện tượng giật giao diện (CLS = 0).
2. **Empty State học thuật:** Khi danh sách trống, bắt buộc render khối Empty State trang nhã (`uiEmptyState`), cấm để màn hình trắng hoặc làm mất layout.
3. **Chống XSS 100%:** Cấm viết HTML thô trong controller (`admin/*.js`, `member/*.js`). Mọi thành phần hiển thị phải qua component chuẩn trong `templates.js`, toàn bộ chuỗi từ người dùng/API **bắt buộc bọc qua `escapeHTML()`**, và mọi liên kết `href`/`src` động phải đi qua `sanitizeUrl()` để chặn `javascript:`/`data:`.
