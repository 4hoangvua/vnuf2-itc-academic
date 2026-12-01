# `vnuf2-visual-lab-mcp` v2 — Internal Lab Authoring MCP Server

MCP Server nội bộ không cần thư viện ngoài (pure Node.js ESM) hỗ trợ đội ngũ Agent / Skill soạn bài Phòng Lab Trực Quan chính xác, không đoán mò.

## 10 MCP Tools (v2)
### Nhóm Lõi (`labTools.mjs`)
1. `get_dev_contract`: Tra cứu hợp đồng kỹ thuật bất biến (`all`, `block`, `svg`, `security`).
2. `list_lab_capabilities`: Liệt kê tất cả Block trong `blockRegistry.js`, SVG `variant` trong `sceneCanvasBlock.js`, `supported_topics`, giới hạn tọa độ SVG, 7 trường `detail` và các bài học hiện có.
3. `validate_lab_lesson`: Kiểm chuẩn sâu JSON 3 chế độ (va chạm Euclidean `< 75px` lỗi / `< 115px` cảnh báo, mô phỏng `visible_nodes`/`visible_edges`/`active_edges`, `puzzle_block` tokens, độ dài 7 trường `detail`) và sinh `capability_gap_tickets`.
4. `scaffold_missing_block`: Sinh khung ES Module chuẩn 3 method (`applyRemoteState`, `setInteractive`, `destroy`) cho Block mới.
5. `export_lesson_package`: Kiểm chuẩn và xuất JSON vào `tools/visual-lab-mcp/output/<lesson_id>.json` kèm câu SQL upsert vào bảng Supabase `public.lab_problems`.

### Nhóm Mở Rộng (`labExtensions.mjs`)
6. `get_block_schema`: Trích xuất `observed_config_keys` và mẫu chạy thật từ `visualLabLessons.js`.
7. `suggest_scene_layout`: Tự tính tọa độ `(x, y)` trong khung an toàn SVG (`linear` | `layered` | `hub_spoke` | `grid`).
8. `audit_block_code`: Kiểm toán tĩnh file Block mới (`mount`, 3 method vòng đời, `escapeHTML`, cấm `onclick` inline / `allow-same-origin` / top-level CDN import).
9. `merge_lesson_branches`: Ghép `content_patch` và `visual_patch` vào `blueprint`, báo lệch `node_id`/`step_id` và chạy validate tổng.
10. `render_scene_preview`: Xuất file HTML/SVG xem trước nhanh bố cục sơ đồ (`tools/visual-lab-mcp/output/preview_<lesson_id>.html`).

## 3 MCP Resources (`server.mjs`)
- `vnuf2://visual-lab/design-system` -> `.agents/skills/visual-lab-design-system/SKILL.md`
- `vnuf2://visual-lab/factory-workflow` -> `.agents/skills/visual-lab-factory/SKILL.md`
- `vnuf2://visual-lab/block-registry` -> `frontend/modules/visualLab/blockRegistry.js`

## Khai báo vào `mcp_config.json` của Antigravity (tùy chọn)
```json
{
  "mcpServers": {
    "vnuf2-visual-lab": {
      "command": "node",
      "args": ["d:/CLB/tools/visual-lab-mcp/server.mjs"]
    }
  }
}
```

## Dùng nhanh qua CLI
- `node tools/visual-lab-mcp/cli.mjs capabilities`
- `node tools/visual-lab-mcp/cli.mjs contract [all|block|svg|security]`
- `node tools/visual-lab-mcp/cli.mjs schema [block_type]`
- `node tools/visual-lab-mcp/cli.mjs layout <nodes-or-scene.json> [linear|layered|hub_spoke|grid]`
- `node tools/visual-lab-mcp/cli.mjs validate tools/visual-lab-mcp/output/web-03-flexbox-responsive.json`
- `node tools/visual-lab-mcp/cli.mjs audit-block <block_type>`
- `node tools/visual-lab-mcp/cli.mjs preview tools/visual-lab-mcp/output/web-03-flexbox-responsive.json`
- `node tools/visual-lab-mcp/cli.mjs export path/to/lesson.json`
