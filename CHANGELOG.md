# Nhật Ký Thay Đổi (CHANGELOG)
> Quy tắc: Giữ tối đa **5 phiên bản gần nhất**, mỗi phiên bản **3–5 gạch đầu dòng trọng điểm** để tiết kiệm token.

## `20261201_v194` (01/12/2026) — Cổng Khóa Xu Theo Buổi & Mini Sân Khấu Tổng Quan
- **Khóa Xu theo buổi (`memberVisualLab.js`, `supabase/migrations/20261201_vlab_coins_session_gate.sql`):** Chỉ tính Xu Phòng Lab khi buổi học đang mở hoặc đã mở tính điểm, chống cộng điểm sớm.
- **Mini Sân Khấu Tổng Quan (`memberVisualLab.js`, `member.js`, `member.html`, `styles.css`):** Hiển thị sơ đồ SVG luồng Web/SQL nhẹ (`~3 KB`) ngay trang Tổng quan và lazy-load `lessonPlayer.js`.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261201_v189` (01/12/2026) — Nâng Cấp Phòng Lab: Audio Tour, PDF Viewer, Builder 3 Tab & Cây 3 Tầng
- **Admin Lab Builder 3 Tab & Cây 3 Tầng (`adminVisualLabBuilder.js`, `adminVisualLab.js`, `visualLabLessons.js`, `lessonPlayer.js`):** Nâng cấp Builder 3 tab đồng bộ 2 chiều, gán nhiều bài Lab theo `lab_problems.session_id` + `sort_order`, hiển thị cây 3 tầng theo buổi học thật và chuyển bài không chớp tắt.
- **Realtime Dẫn Lớp (`lessonPlayer.js`, `sceneCanvasBlock.js`):** Sửa chế độ `Tự do` không kéo Member, mặc định `Dẫn lớp` cho Admin, và đồng bộ mở hộp Sổ tay chi tiết + chuyển tab bên trong.
- **Audio-Guided Tour & PDF Notebook (`lessonPlayer.js`, `visualLab.css`, `frontend/assets/audio/`):** Thêm nút `Nghe giới thiệu` đồng bộ mô phỏng cho 6 bài Web (`<lesson_id>-tour.mp3`, `48000 Hz`, `96 kbps`), khung xem `Tài liệu PDF` giữ cache `iframe` không nền mờ và cập nhật `rls_dev_permissive.sql`.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261130_v165` (30/11/2026) — Hoàn Thiện Buổi 4 (Bài 1–3), 21 SVG Silhouette-First & Rule Visual Lab
- **Chốt lộ trình Buổi 4 (`visualLabLessons.js`, `test_core.mjs`):** Sắp lại 3 bài Web (`Bài 1: Vòng đời yêu cầu`, `Bài 2: Giải mã HTML & profile.html`, `Bài 3: HTML5 + CSS3 Box Model + GitHub Pages với thiệp 25/12`); xuất tài liệu Word Bài 2 & Bài 3 tại `docs/docx/`.
- **Nâng cấp Tab Thử nghiệm & Hiệu ứng (`visualWebBlock.js`, `visualLab.css`):** Thêm chế độ `Dán code chạy thử`, `baseCss` khi xuất *Mẫu lắp ghép*, thu gọn mã (`180px`), nút `Phóng to` (`88vh`), nút `Sao chép Prompt` và sửa mượt nút gạt `.bht-vlab-switch-thumb`.
- **21 SVG Isometric & Dự phòng Buổi 5 (`sceneCanvasBlock.js`, `labTools.mjs`, `web-03-flexbox-responsive.json`):** Bổ sung 10 SVG mới (`browser`, `dns`, `server`, `database`, `document`, `dom_tree`, `monitor`, `repo`, `globe`, `phone`), vẽ lại `parser` và `css_box`; lưu rule `.agents/rules/visual-lab-rule.md` và cập nhật 2 skill.
- **Kiểm thử:** `npm run verify` đạt `747/747` (`test_core.mjs`) & `31/31` (`test_audit_v22.mjs`).

## `20261129_v138` (29/11/2026) — Hệ Thống Đa Chuyên Gia & MCP Nội Bộ Soạn Bài Visual Lab (`visual-lab-factory`)
- **MCP Server nội bộ (`tools/visual-lab-mcp/server.mjs`, `labTools.mjs`, `cli.mjs`):** Triển khai MCP Server Node.js thuần không cần thư viện ngoài với 4 tool (`list_lab_capabilities`, `validate_lab_lesson`, `scaffold_missing_block`, `export_lesson_package`) kiểm chuẩn JSON 3 chế độ và phát hiện chính xác Block/SVG còn thiếu.
- **Skill Đa Chuyên Gia (`visual-lab-factory`) & Tích hợp Builder (`adminVisualLabBuilder.js`):** Phân tách 5 vai trò (`Tổng hợp trưởng`, `Chuyên gia Nội dung + Thợ phụ`, `Chuyên gia Mô hình + Thợ phụ Kỹ thuật`); thêm nút **Nạp JSON** vào `Admin Lab Builder` để nhập trực tiếp gói bài xuất từ MCP.
- **Tối ưu Buổi 4 & Thử nghiệm Buổi 5 (`lessonPlayer.js`, `puzzleBlock.js`, `requestLabBlock.js`, `flexboxLabBlock.js`):** Gom thanh Admin vào Popover trên Topbar, tối giản Bài 0 (6 bước + mô phỏng `vnuf2.edu.vn`), sửa hết nháy/lag `puzzle_block`, dựng Block mới `flexbox_lab` và xuất gói chuẩn `web-03-flexbox-responsive.json`.

## `20261129_v126` (29/11/2026) — Đồng Bộ Tiến Độ & Xu Visual Lab Lên Supabase V2.2 SSOT
- **Migration SQL V2.2 (`supabase/migrations/20261129_visual_lab_progress.sql`):** Bổ sung `lab_type_enum`, 3 bảng `lab_problems`, `lab_submissions`, `vlab_lesson_progress`, chính sách RLS theo `jwt_mssv()` / `jwt_is_admin()` và 2 atomic RPC `SECURITY DEFINER` (`sync_vlab_progress`, `submit_lab_solution`) chống cộng trùng Xu.
- **Domain API & Mock Store (`codeLabApi.js`, `apiConfig.js`, `api.js`, `mockData.js`):** Đăng ký `getVisualLabProgress`, `getLabProblems`, `getLabSubmissions`, `syncVisualLabProgress`, `submitLabSolution`, `saveLabProblem` vào `READ_ACTIONS` / `WRITE_ACTIONS` / `MUTATION_INVALIDATION_MAP`.
- **Nối Player & Member Controller (`memberVisualLab.js`, `lessonPlayer.js`):** Tự động đồng bộ chặng hoàn thành + Xu lên Supabase khi học thật và nạp lại tiến độ (`hydrateProgress`) khi mở Lab trên thiết bị mới.
