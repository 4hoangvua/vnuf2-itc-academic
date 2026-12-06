# AI HANDOFF BRIEF — PHÒNG LAB TRỰC QUAN & TOOL XÂY BÀI (`vnuf2-visual-lab-mcp`)
> Tài liệu tóm tắt 1 cửa cho mọi AI nắm ngay **hiện trạng dự án**, **kiến trúc Phòng Lab** và **ý đồ cải tiến bộ tool xây bài học** trước khi đề xuất hoặc viết code.

---

## 1. Bối cảnh & Luật chơi Dự án (`vnuf2-itc-academic`)
- **Kiến trúc tổng thể:** Frontend thuần **Vanilla ES Modules (Zero Bundler)**, không cài thư viện npm phía client; backend dùng **Supabase PostgreSQL V2.2** (SSOT, `snake_case`, RLS/JWT) + Google Apps Script Utility Gateway.
- **Quy tắc bắt buộc:**
  - Luôn đọc `PROJECT_MAP.md` trước khi tìm file; tuân thủ `.agents/rules/global.md`.
  - Mọi HTML động phải bọc `escapeHTML()`, cấm `onclick` inline / `window.*`; dùng `data-action` qua `modules/actions/`.
  - Sandbox thực hành HTML/CSS chạy trong `<iframe sandbox="allow-scripts">` (**cấm** `allow-same-origin`).
  - Sau khi sửa JS/CSS frontend, bắt buộc chạy `npm run stamp:version && npm run verify` đạt **0 lỗi**.

---

## 2. Kiến trúc Phòng Lab Trực Quan (3 Tầng)
1. **Tầng 1 — Dữ liệu JSON (`frontend/services/visualLabLessons.js` + `tools/visual-lab-mcp/output/*.json`):**
   - Mỗi bài học tách thành **3 không gian độc lập**: `learn` (*Học trực quan*), `practice` (*Thực hành*), `design_lab` (*Thử nghiệm*).
   - Tích hợp sẵn với Supabase bảng `public.lab_problems` (xem `supabase/migrations/20261129_visual_lab_progress.sql`).
2. **Tầng 2 — Core Player & Layout (`frontend/modules/visualLab/lessonPlayer.js`, `frontend/css/visualLab.css`):**
   - Mở toàn màn hình (`#bht-vlab-fullscreen-overlay`), lưới 3 cột (`Lộ trình Lab` | `Sân khấu mô phỏng` | `Inspector`), đối xứng `360px | 1fr | 360px` trên màn hình `>= 1920px`.
   - Hỗ trợ đồng bộ Realtime 3 chế độ (`follow`, `local`, `free`), chế độ Máy chiếu (`body.presenter-mode`), phím tắt (`← →`, `R`, `Space`, `Esc`).
3. **Tầng 3 — Block Registry (`frontend/modules/visualLab/blockRegistry.js`):**
   - Mọi Block export `mount(container, config, context)` trả về đúng 3 method: `applyRemoteState(state)`, `setInteractive(enabled)`, `destroy()`.
   - **12 Block đang có:** `concept`, `flow_block`, `scene_canvas` (26 SVG Isometric 2.5D), `visual_web`, `puzzle_block`, `try_it_html`, `challenge`, `request_lab`, `flexbox_lab`, `try_it_sql`, `challenge_sql`, `visual_sql_filter` (cụm SQL dùng Pure-JS `sqlSandbox.js` + `sqlWorkbench.js`, chạy offline 100%).
   - **Phase 3 Reserved (chưa triển khai):** `visual_sql_join`, và Python WASM runner (`Pyodide`, xem thêm `docs/PLAN_PHASE3_CODE_LAB.md`).

---

## 3. Hiện trạng "Tool Xây Bài" (`tools/visual-lab-mcp/`)
MCP Server nội bộ viết bằng **Node.js ESM thuần** (không phụ thuộc thư viện ngoài), dùng được cả qua MCP (`server.mjs`) lẫn CLI (`cli.mjs`):
- **`list_lab_capabilities`**: Quét trực tiếp `blockRegistry.js`, `sceneCanvasBlock.js`, `visualLabLessons.js` để trả về `registered_blocks`, `svg_variants`, `edge_directions` (`one_way`, `two_way`, `none`), `legend_classes` (`is-request`, `is-parser`, `is-dom`), `required_node_detail_fields` (7 trường: `en_term`, `concept`, `purpose`, `input`, `output`, `snippet`, `key_note`), `svg_safe_bounds` (`x: 90..560`, `y: 80..275`) và danh sách bài học hiện có.
- **`validate_lab_lesson`**: Kiểm chuẩn schema JSON 3 chế độ, phát hiện `missing_blocks` / `missing_svg_variants` / thiếu trường `detail` / sai tham chiếu node-edge.
- **`scaffold_missing_block`**: Sinh khung ES Module chuẩn 3 method cho Block mới còn thiếu.
- **`export_lesson_package`**: Kiểm chuẩn và xuất JSON ra `tools/visual-lab-mcp/output/<lesson_id>.json` kèm câu SQL upsert vào `public.lab_problems`.

---

## 4. Ý đồ Cải Tiến & Quy trình Đa Chuyên Gia (5 Vai Trò)
Tham chiếu chi tiết tại `.agents/skills/visual-lab-factory/SKILL.md` và `.agents/skills/visual-lab-design-system/SKILL.md`:
- **Vấn đề gốc muốn giải quyết:** Một agent đơn lẻ vừa soạn nội dung sư phạm, vừa thiết kế mô hình/luồng logic, vừa tự chế Block/SVG mới rất dễ bị "ảo giác" (bịa loại block không tồn tại, lệch tọa độ SVG, hoặc nội dung nông).
- **Mô hình mong muốn (5 vai trò):**
  1. **Tổng hợp trưởng (`Lab Architect`):** Khảo sát năng lực qua MCP, chia việc cho 2 nhánh, chốt cấu trúc cuối và chạy `export_lesson_package`.
  2. **Nhánh Nội dung (`Domain Content Expert` + `Content Helper`):** Chuyên gia lo mạch sư phạm 3 mode & 7 trường `detail`; Thợ phụ lo `starter_code`, `test_cases`, `puzzle_block` tokens hoặc tra cứu học liệu ngoài.
  3. **Nhánh Mô hình & Kỹ thuật (`Visual Designer` + `Engine Builder Helper`):** Chuyên gia lo sơ đồ `scene_canvas`, chọn Block tương tác phù hợp và lập phiếu thiếu Block/SVG; Thợ phụ chỉ đụng code repo để `scaffold` + code Block/SVG mới + chạy `npm run verify`.
- **Hướng cải tiến kỳ vọng cho AI tiếp theo:**
  - Nâng cấp `tools/visual-lab-mcp/` (thêm kiểm chuẩn sâu hơn, preview/simulation validator, hỗ trợ đa chuyên đề SQL/AI/Mạng/Word, tự động hóa kiểm tra trùng nhãn SVG, hoặc tách thành MCP độc lập/chuyên sâu hơn nhưng vẫn bám sát contract của `visualLab`).

---

## 5. Danh sách File Tham Chiếu Khi Cần Đọc Sâu
- Kiến trúc tổng: `PROJECT_MAP.md`, `.agents/rules/global.md`
- Phòng Lab: `docs/VISUAL_LAB_GUIDE_AND_PROGRESS.md`, `.agents/skills/visual-lab-design-system/SKILL.md`, `frontend/modules/visualLab/blockRegistry.js`
- Tool xây & Factory: `tools/visual-lab-mcp/README.md`, `tools/visual-lab-mcp/labTools.mjs`, `tools/visual-lab-mcp/server.mjs`, `.agents/skills/visual-lab-factory/SKILL.md`
- Mở rộng Phase 3: `docs/PLAN_PHASE3_CODE_LAB.md`
