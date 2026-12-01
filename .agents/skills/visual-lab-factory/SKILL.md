---
name: visual-lab-factory
description: Quy trình đa chuyên gia (5 vai trò) soạn bài Phòng Lab Trực Quan cho mọi chuyên đề (Web, SQL, AI, Mạng, Word) kết hợp vnuf2-visual-lab-mcp v2 (10 tools + MCP Resources) để chống đoán mò, phát hiện thiếu Block/SVG, tự bổ sung và xuất JSON chuẩn lên Supabase.
---

# QUY TRÌNH ĐA CHUYÊN GIA SOẠN BÀI LAB (`visual-lab-factory` — MCP v2)

Khi người dùng yêu cầu tạo bài học mới cho Phòng Lab (từ chủ đề bất kỳ: Web, SQL, AI, Mạng LAN, Word...), không dùng 1 agent làm tất cả từ đầu đến cuối mà chia theo **5 vai trò** bằng `invoke_subagent` (hoặc `/swarm`), kết hợp 10 tools + 3 MCP Resources của `vnuf2-visual-lab-mcp` v2:

## 1. Bước 0 — Tổng Hợp Trưởng Khảo Sát Năng Lực (`Lab Architect`)
- Đọc MCP Resources (`vnuf2://visual-lab/design-system`, `vnuf2://visual-lab/block-registry`) hoặc đọc `.agents/skills/visual-lab-design-system/SKILL.md` (chỉ giao mỗi subagent đọc đúng phần vai trò của mình theo bảng *Định tuyến đọc nhanh* để tiết kiệm token).
- Chạy `node tools/visual-lab-mcp/cli.mjs capabilities` (MCP: `list_lab_capabilities`), `node tools/visual-lab-mcp/cli.mjs contract all` (MCP: `get_dev_contract`) và `node tools/visual-lab-mcp/cli.mjs schema` (MCP: `get_block_schema`) để nắm:
  - Danh sách `registered_blocks`, `svg_variants`, `supported_topics`, `existing_lessons`.
  - Hợp đồng kỹ thuật bất biến (bảo mật, vòng đời 3 method, khung tọa độ `x: 90..560`, `y: 80..275`, khoảng cách tối thiểu `115px`).
  - Các `observed_config_keys` và mẫu config thực tế của từng Block để không bịa tên trường.
- Chốt **`deliverable`** (sản phẩm đầu ra cụ thể của buổi học: `title`, `filename`, `mime_type`, `description` — VD: `index.html`, `schema.sql`, `prompts.md`) và `blueprint` (`lesson_id`, `topic`, `chapter_title`, `title`, `total_coins`, danh sách `step.id`, mạch kế thừa `artifact_key` → `inherits_from` giữa `practice` và `design_lab`) **trước khi chia việc** cho 2 nhánh để đảm bảo toàn bài xâu chuỗi thành 1 sản phẩm hoàn chỉnh.
- Chốt **Kế hoạch cắt giảm (`Complexity Budget Gate`)** trước khi chia nhánh: chọn sẵn kiểu bố cục chủ đạo (`linear` | `layered` | `hub_spoke` | `grid`) theo ngữ nghĩa luồng dữ liệu, giữ `scene` ở mật độ mục tiêu **4/10** (**tối đa 7–9 nodes**), và ghi rõ **những khái niệm nào chủ động không vẽ** (đẩy vào `node.detail` hoặc bảng) để tránh nhồi nhét.
- Chốt thêm **Hợp đồng nhất quán** (5 dòng, hai nhánh cùng tuân theo): (1) số tệp sản phẩm và nơi viết CSS/mã; (2) tên class/biến dùng chung; (3) bảng số liệu cố định (thời lượng, phiên bản, đường dẫn mẫu); (4) tên công cụ/dịch vụ trong tiêu đề bài sẽ được thực hành ở bước nào; (5) khái niệm trừu tượng nào cần Block minh họa riêng (nếu chưa có thì lập `capability_gap_ticket` ngay từ Bước 0).

## 2. Hai Nhánh Chuyên Môn Song Song
- **Nhánh 1 — Chuyên gia Nội dung (`Domain Content Expert`) + Thợ phụ Nội dung (`Content Helper`):**
  - *Chuyên gia Nội dung:* Thiết kế mạch sư phạm 3 chế độ (`Học trực quan` · `Thực hành` · `Thử nghiệm`), xuất `content_patch` gồm `learn_outcomes` (3–5 mục tiêu), `step_contents` (câu giải thích ngắn gọn theo `step.id`) và `node_details` đủ **7 trường `node.detail`** (`en_term`, `concept`, `purpose`, `input`, `output`, `snippet`, `key_note`; các trường trừ `snippet` giữ `<= 260` ký tự để không tràn Modal). **Chuẩn ngôn ngữ:** 100% Tiếng Việt cho nhãn/mô tả; chỉ giữ nguyên tiếng Anh ở `en_term` và tên công nghệ/giao thức/tên file/lệnh bắt buộc (`HTML5`, `CSS3`, `GitHub Pages`, `DNS`, `HTTPS`, `SQL`, `index.html`, `git push`...).
  - *Thợ phụ Nội dung:* Soạn phần dữ liệu chi tiết chưa có (`starter_code`, `snippets`, `testCases` CSS selector, bộ `tokens`/`expected` cho `puzzle_block` — luôn có ít nhất 1 token nhiễu có nghĩa và mọi phần tử trong `expected` đều nằm trong `tokens`). Nếu tiêu đề bài có công cụ/dịch vụ (`GitHub Pages`, `Git`, `Supabase`...), `practice` phải có tối thiểu 1 bước làm hoặc xếp đúng quy trình đó; `testCases` của `challenge` cần bao phủ mục tiêu cốt lõi chứ không chỉ kiểm tra sự có mặt của thẻ.
- **Nhánh 2 — Chuyên gia Mô hình Lab (`Visual Designer`) + Thợ phụ Kỹ thuật (`Engine Builder Helper`):**
  - *Chuyên gia Mô hình Lab:*
    - Dùng `suggest_scene_layout` (`node tools/visual-lab-mcp/cli.mjs layout <nodes.json> [linear|layered|hub_spoke|grid]`) để tự tính tọa độ `(x, y)` không đè nhãn trong khung an toàn `x: 90..560`, `y: 80..275`, căn `(x, y)` theo **bội số của 4** (lưới 4px) và giữ tổng số node `<= 9` (nếu có cạnh hiển nhiên từ bố cục thì bỏ bớt nét nối, mỗi bước chỉ tô sáng `1–2` cạnh trọng tâm). Nếu xếp Zigzag 2 tầng, đặt `parser`/`dom` (nhãn hướng lên) ở hàng trên (`y ~ 116`) và `file`/`db`/`screen`/`table` (nhãn hướng xuống) ở hàng dưới (`y ~ 228`) để chừa trống dải giữa cho cạnh.
    - Dùng `get_block_schema` để khớp đúng `config` của từng Block tương tác, chọn kiểu đường (`one_way` / `two_way` / `none`), `visible_nodes` / `visible_edges` / `active_edges` hợp lệ từng bước; giữ nhãn `quickSnippets` ngắn (`<= 18` ký tự), `codeSnippet` và `renderHtml` của cùng toggle hiển thị **cùng văn bản**, mọi class đều có quy tắc CSS định nghĩa, hướng mũi tên đúng quan hệ phụ thuộc, xuất `visual_patch` (`scene`, `step_configs`).
    - Nếu thiếu SVG `variant` hoặc Block chuyên biệt — **hoặc** `svg_variants` hiện có chỉ là khối hộp chung chung không thể hiện đúng hình dáng thực thể của chủ đề mới (kiểm tra quy tắc *"che nhãn đi vẫn đoán được vai trò"* theo 4 họ: Thiết bị / Máy chủ / Tài liệu / Khái niệm trên đế elip) — **bắt buộc** lập `capability_gap_tickets` cho Thợ phụ Kỹ thuật vẽ variant riêng, cấm gán gượng ép variant của bài khác.
    - Chốt cấu hình `visualWebBlock` (Tab Thử nghiệm) phải có `baseCss`, `documentTitle`, `run_guide` (nếu có tệp tải về) và `ai_prompt` (nếu cần gợi ý tùy biến).
  - *Thợ phụ Kỹ thuật:* Chỉ đụng mã nguồn repo khi có phiếu thiếu Block/SVG:
    - Đọc hợp đồng qua `get_dev_contract` (`cli.mjs contract block` / `svg` / `security`).
    - Chạy `node tools/visual-lab-mcp/cli.mjs scaffold <block_type> "<mô tả>" --write` (MCP: `scaffold_missing_block`) để tạo khung 3 method (`applyRemoteState`, `setInteractive`, `destroy`).
    - Hoàn thiện Block mới + đăng ký vào `frontend/modules/visualLab/blockRegistry.js` (hoặc thêm `variant` vào `sceneCanvasBlock.js` trong vùng `x: -58..58`, `y: -48..46`, **và đồng bộ `TOP_LABEL_VARIANTS` vào `tools/visual-lab-mcp/labTools.mjs` + `labExtensions.mjs`** nếu nhãn đặt phía trên), đảm bảo dùng `escapeHTML()`, không `allow-same-origin`, dynamic `import()` cho CDN, có `prefers-reduced-motion`.
    - Chạy `node tools/visual-lab-mcp/cli.mjs audit-block <block_type>` (MCP: `audit_block_code`) để kiểm toán tĩnh đạt 0 vi phạm, rồi chạy `npm run stamp:version && npm run verify` pass 100%.

## 3. Bước Cuối — Ghép Nhánh, Kiểm Chuẩn, Lint & Xuất Gói Bài Học
- Tổng hợp trưởng chạy `node tools/visual-lab-mcp/cli.mjs lint <draft.json>` (đạt **0 ERROR** trước khi ghép/xuất), sau đó chạy `merge_lesson_branches` (`node tools/visual-lab-mcp/cli.mjs merge <blueprint.json> <content_patch.json> <visual_patch.json>`) để ghép sản phẩm 2 nhánh, bắt lệch `node_id`/`step_id` và chạy `validate_lab_lesson` (kiểm tra AABB va chạm SVG, mô phỏng `visible_nodes`/`visible_edges`/`active_edges` từng bước, `puzzle_block` tokens, 7 trường `detail`).
- Có thể chạy `node tools/visual-lab-mcp/cli.mjs preview <draft.json>` (MCP: `render_scene_preview`) để xuất `tools/visual-lab-mcp/output/preview_<lesson_id>.html` kiểm tra trực quan bố cục sơ đồ; mở trình duyệt chấm từng khối theo tiêu chí *"che nhãn vẫn đoán ra vai trò, không đè nhãn"*.
- Chạy `node tools/visual-lab-mcp/cli.mjs export <draft.json>` (MCP: `export_lesson_package`) để kiểm chuẩn lần cuối, xuất JSON chuẩn ra `tools/visual-lab-mcp/output/<lesson_id>.json` kèm câu SQL upsert vào Supabase `public.lab_problems` để dùng ngay không cần sửa code frontend.
- Nếu Thợ phụ Kỹ thuật có sửa CSS/JS trong `frontend/`, bắt buộc chạy `npm run stamp:version && npm run verify` đạt 0 lỗi trước khi bàn giao.
