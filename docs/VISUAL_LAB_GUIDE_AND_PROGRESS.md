# TÀI LIỆU TIẾN TRÌNH & KIẾN TRÚC PHÒNG LAB TRỰC QUAN (VISUAL LAB)
> **Phiên bản hiện tại:** `20261128_v120` · **Trạng thái:** Hoàn tất **Phase 1 (Core Engine + Web & SQL Mẫu)** — `743/743` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`) + Playwright E2E 100% PASSED (0 lỗi).

---

## 1. Cấu Trúc Tích Hợp & Chỉ Dẫn Sử Dụng
- **Không chiếm Sidebar chính:** Gỡ khỏi menu trái Member/Admin; nhúng trực tiếp vào subtab **Bài học & Học liệu** (Member) và **Nội dung & Slide** (Admin) theo lưới **2 khung trên 1 dòng** (`lg:col-span-8` tóm tắt cũ + `lg:col-span-4` thẻ Vào Phòng Lab).
- **Không sửa Schema DB cũ:** Không làm mất dữ liệu `description` / `drive_folder_id`. Hàm `getLessonsForSession(session)` tự lọc theo chuyên đề buổi học (`web`/`sql`/`lab_lesson_id`) và **ẩn hoàn toàn** khung Lab ở buổi không liên quan (Word, AI...).
- **Mở Toàn Màn Hình (`#bht-vlab-fullscreen-overlay`):** Che toàn bộ Sidebar cổng thông tin, chiếm `100vw × 100vh` trên Desktop (`>= 1024px`) không sinh thanh cuộn dọc ở khung mô phỏng chính; nút `← Quay lại buổi học` cập nhật lại Xu ngay khi thoát.

---

## 2. Kiến Trúc Core 3 Tầng (Vanilla ES Modules, Zero Bundler)

| Tầng | File cốt lõi | Vai trò & Trạng thái |
| :--- | :--- | :--- |
| **Tầng 1: Dữ liệu JSON (Data-Driven)** | `frontend/services/visualLabLessons.js` | Tách 100% nội dung khỏi UI. Đã có 2 bài chuẩn: `html-01-co-ban` (`01. Nền tảng Web`, 6 Học · 3 Thực hành · 1 Thử nghiệm · `40 Xu`) & `sql-01-select-join` (`02. CSDL & SQL`, 5 Học · 1 Thực hành · 1 Thử nghiệm · `30 Xu`). |
| **Tầng 2: Core Player & Điều phối** | `frontend/modules/visualLab/lessonPlayer.js`, `frontend/css/visualLab.css` | Bố cục 3 cột đối xứng (`320px/360px | 1fr | 320px/360px`), cây thư mục IT (`getRelatedLessonsForTopic` tách riêng Web/SQL), 3 mode độc lập, nhảy bước tuần tự (`1→6` / `6→1`), phím tắt (`← →`, `R`, `Space`, `Esc`), chế độ Máy chiếu (`body.presenter-mode`), lưu tiến độ `localStorage`. |
| **Tầng 3: Block Registry & Sandbox** | `blockRegistry.js`, `htmlSandbox.js`, `blocks/*` (`7 blocks`) | `scene_canvas` (Isometric 2.5D Multi-Relation Engine), `flow_block`, `concept`, `visual_web`, `puzzle_block` (AutoAnimate), `try_it_html` & `challenge` (chấm DOM qua `<iframe sandbox="allow-scripts">`, cấm `allow-same-origin`). |

---

## 3. Cơ Chế Realtime & Các Chế Độ Hoạt Động
- **3 Không gian học tập độc lập (Mode Switcher):**
  1. **Học trực quan (`learn`):** 1 sân khấu SVG cố định tiến hóa dần qua nhiều bước (không hủy DOM SVG).
  2. **Thực hành (`practice`):** Ghép thẻ/lệnh (`puzzle_block`), sửa code (`try_it_html`) và thử thách chấm tự động nhận Xu (`challenge`).
  3. **Thử nghiệm (`design_lab`):** Công tắc bật/tắt trực quan (`visual_web`) & sandbox mở rộng Phase 2 (`sql.js`).
- **3 Chế độ đồng bộ lớp học (Admin → Member):**
  - `follow` (**🔒 Dẫn lớp**): Khóa chuyển bước & đồng bộ theo máy chiếu giảng viên.
  - `local` (**✋ Tự vọc tại bước**): SV thao tác tại bước hiện tại, chưa chuyển bước khác.
  - `free` (**🔓 Tự do**): SV tự học/ôn tập mọi bước.
- **Kênh Realtime & Bản vá JWT:**
  - Dùng Supabase Realtime Broadcast kênh `bht_vlab_live_<lesson_id>` (`VLAB_STATE`, `VLAB_REQUEST_STATE`) kết hợp `BroadcastChannel` cục bộ trên cùng trình duyệt.
  - Đã vá lỗi `JwtSignerError` tại `services/realtimeSync.js`: đối chiếu `iss` khớp `supabaseUrl` trước khi gọi `client.realtime.setAuth(jwt)` và fallback `setAuth(null)`.

---

## 4. Design Pattern: Khung Cố Định vs. Phần Thay Đổi Theo Bài

| Thành phần | Cố định (Engine/Shell) | Thay đổi theo bài (JSON Data) |
| :--- | :--- | :--- |
| **Top Studio Bar** | Nút Quay lại, 3 mode (`Học trực quan · Thực hành · Thử nghiệm`), Xu, Máy chiếu, Thanh điều khiển Admin. | Tổng Xu tối đa của bài. |
| **Cột trái (`Lộ trình Lab`)** | Khung IT File-Tree nối nhánh (`├──`, `└──`), full height, thanh Tiến độ ghim đáy. | Danh sách bài cùng nhóm chuyên đề (`getRelatedLessonsForTopic`). |
| **Cột giữa (Sân khấu & Timeline)** | Engine `scene_canvas` (4 cổng neo Isometric, 4 kiểu dây `one_way`/`two_way`/`parallel`/`none`, Modal chi tiết căn giữa, thanh trượt timeline `0.9s`). | `nodes`, `edges`, `visible_nodes`, `visible_edges`, `active_edges`, `metrics`, `detail` (7 trường). |
| **Cột phải (Inspector)** | Vị trí badge loại bước, tiêu đề, hộp `Ý chính cốt lõi` / `Thay đổi ở bước này`, nút điều hướng, checklist `Bạn sẽ học được` đồng bộ theo tiến độ. | Văn bản giải thích, nhãn bước kế tiếp, danh sách `learn_outcomes`. |

- **Cấu trúc 7 trường cố định cho Modal Chi tiết khối (`node.detail`):** `en_term` (Thuật ngữ tiếng Anh), `concept` (Khái niệm), `purpose` (Tác dụng), `input` (Đầu vào), `output` (Đầu ra), `snippet` (Ví dụ minh họa), `key_note` (Điểm quan trọng). Bấm ra ngoài hoặc `Esc` để đóng.
- **Ngữ pháp Animation chuẩn:** Khối mới rớt từ trên xuống (`y: -36 → 0`, `0.36s–0.62s`, `power3.out`) → Dây mới vẽ nét (`strokeDashoffset`, trễ `0.14s–0.24s`) → Hạt sáng chạy sau (`two_way`: cam đi + `label_go`, xanh về + `label_back`); cột phải & sân khấu `Thực hành`/`Thử nghiệm` lật trang ngang (`0.95s`, `overflow-x: hidden` chống nhảy scrollbar); thanh timeline trượt `0.9s`; nhảy bước xa (`1→6` / `6→1`) cột phải nhảy thẳng đích còn SVG chạy tuần tự `420ms`/bước. Tôn trọng `prefers-reduced-motion`.

---

## 5. Quy Chuẩn Liên Quan & Lộ Trình Phase 2
- **Skill chuẩn đã bổ sung:** `.agents/skills/visual-lab-design-system/SKILL.md` (áp dụng bắt buộc khi tạo/sửa bài Lab hoặc mở rộng Engine).
- **Đã hoàn thành (Phase 1):** Toàn bộ Core 3 tầng, 2 bài mẫu Web + SQL, Realtime Broadcast, Responsive Desktop/Mobile Dark & Light, bộ test tự động.
- **Kế hoạch tiếp theo:** (1) Đã xong đồng bộ tiến độ & Xu lên Supabase V2.2 (`20261129_visual_lab_progress.sql`, `codeLabApi.js`), (2) Trình chạy SQLite Web Worker (`sql.js`) & CodeMirror 6 cho tab `Thực hành`/`Thử nghiệm` theo `docs/PLAN_PHASE3_CODE_LAB.md`, (3) Admin Lesson Builder & mở rộng bộ SVG Isometric 30° bo góc chuẩn.
