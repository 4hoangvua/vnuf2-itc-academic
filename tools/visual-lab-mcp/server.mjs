// ====================================================================
// VISUAL LAB INTERNAL MCP SERVER v2 (STDIO JSON-RPC 2.0 + RESOURCES)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import {
  REPO_ROOT,
  getDevContract,
  listLabCapabilities,
  validateLabLesson,
  scaffoldMissingBlock,
  exportLessonPackage
} from './labTools.mjs';
import {
  getBlockSchema,
  suggestSceneLayout,
  auditBlockCode,
  mergeLessonBranches,
  renderScenePreview
} from './labExtensions.mjs';
const RESOURCES = [
  {
    uri: 'vnuf2://visual-lab/design-system',
    name: 'Visual Lab Design System (SKILL.md)',
    mimeType: 'text/markdown',
    relPath: '.agents/skills/visual-lab-design-system/SKILL.md'
  },
  {
    uri: 'vnuf2://visual-lab/factory-workflow',
    name: 'Visual Lab Factory 5-Role Workflow (SKILL.md)',
    mimeType: 'text/markdown',
    relPath: '.agents/skills/visual-lab-factory/SKILL.md'
  },
  {
    uri: 'vnuf2://visual-lab/block-registry',
    name: 'Block Registry Source (blockRegistry.js)',
    mimeType: 'text/javascript',
    relPath: 'frontend/modules/visualLab/blockRegistry.js'
  }
];

const TOOLS = [
  {
    name: 'get_block_schema',
    description: 'Trích xuất cấu trúc config thực tế của 1 hoặc tất cả Block từ visualLabLessons.js để không bịa tên trường.',
    inputSchema: { type: 'object', properties: { block_type: { type: 'string' } }, additionalProperties: false }
  },
  {
    name: 'suggest_scene_layout',
    description: 'Tự tính tọa độ (x, y) chuẩn không đè nhãn trong khung an toàn SVG (linear | layered | hub_spoke | grid).',
    inputSchema: {
      type: 'object',
      properties: {
        nodes: { type: 'array', items: { type: 'object' } },
        edges: { type: 'array', items: { type: 'object' } },
        layout: { type: 'string', enum: ['linear', 'layered', 'hub_spoke', 'grid'] }
      },
      required: ['nodes']
    }
  },
  {
    name: 'audit_block_code',
    description: 'Kiểm toán tĩnh file Block mới (escapeHTML, 3 method vòng đời, cấm onclick/allow-same-origin/CDN top-level).',
    inputSchema: { type: 'object', properties: { block_type: { type: 'string' } }, required: ['block_type'] }
  },
  {
    name: 'merge_lesson_branches',
    description: 'Ghép sản phẩm từ Nhánh Nội dung và Nhánh Mô hình vào khung blueprint, tự báo lệch node_id/step_id.',
    inputSchema: {
      type: 'object',
      properties: {
        blueprint: { type: 'object' },
        content_patch: { type: 'object' },
        visual_patch: { type: 'object' }
      },
      required: ['blueprint']
    }
  },
  {
    name: 'render_scene_preview',
    description: 'Xuất file HTML/SVG xem trước nhanh bố cục sơ đồ trong tools/visual-lab-mcp/output/preview_<id>.html.',
    inputSchema: { type: 'object', properties: { lesson: { type: 'object' } }, required: ['lesson'] }
  }
  ,
  {
    name: 'get_dev_contract',
    description:
      'Tra cứu hợp đồng kỹ thuật bất biến của dự án (bảo mật, vòng đời Block 3 method, quy tắc SVG, lệnh verify) trước khi tự viết code mở rộng Engine để không đoán mò.',
    inputSchema: {
      type: 'object',
      properties: {
        scope: {
          type: 'string',
          enum: ['all', 'block', 'svg', 'security'],
          description: 'Phạm vi hợp đồng cần xem (mặc định: all)'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'list_lab_capabilities',
    description:
      'Tra cứu toàn bộ Block đã đăng ký, SVG variant, giới hạn tọa độ, khoảng cách tối thiểu giữa các node và danh sách bài học hiện có.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'validate_lab_lesson',
    description:
      'Kiểm chuẩn sâu JSON bài học (schema 3 mode, va chạm tọa độ SVG, logic visible_nodes/edges từng bước, puzzle tokens) và trả về capability_gap_tickets nếu thiếu Block/SVG.',
    inputSchema: {
      type: 'object',
      properties: {
        lesson: { type: 'object', description: 'Object JSON bài học Visual Lab cần kiểm chuẩn' }
      },
      required: ['lesson']
    }
  },
  {
    name: 'scaffold_missing_block',
    description:
      'Tạo khung module Block tương tác mới chuẩn vòng đời 3 method trong frontend/modules/visualLab/blocks/.',
    inputSchema: {
      type: 'object',
      properties: {
        block_type: { type: 'string', description: 'Tên block dạng snake_case, ví dụ: flexbox_lab' },
        description: { type: 'string', description: 'Mô tả chức năng của block mới' },
        write_file: { type: 'boolean', description: 'true để ghi file ra frontend/modules/visualLab/blocks/' }
      },
      required: ['block_type']
    }
  },
  {
    name: 'export_lesson_package',
    description:
      'Kiểm chuẩn lần cuối và xuất file JSON bài học vào tools/visual-lab-mcp/output/<lesson_id>.json kèm câu SQL upsert vào bảng public.lab_problems trên Supabase.',
    inputSchema: {
      type: 'object',
      properties: {
        lesson: { type: 'object', description: 'Object JSON bài học Visual Lab đã hoàn thiện' }
      },
      required: ['lesson']
    }
  }
];

function sendMessage(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

async function handleRequest(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;
  if (id === undefined || id === null) return;

  try {
    if (method === 'initialize') {
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'vnuf2-visual-lab-mcp', version: '2.0.0' }
        }
      });
      return;
    }

    if (method === 'resources/list') {
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: {
          resources: RESOURCES.map(({ uri, name, mimeType }) => ({ uri, name, mimeType }))
        }
      });
      return;
    }

    if (method === 'resources/read') {
      const uri = params && params.uri;
      const target = RESOURCES.find((r) => r.uri === uri);
      if (!target) {
        sendMessage({ jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${uri}` } });
        return;
      }
      const absPath = path.join(REPO_ROOT, target.relPath);
      const text = fs.existsSync(absPath) ? fs.readFileSync(absPath, 'utf-8') : `File chưa tồn tại: ${target.relPath}`;
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: { contents: [{ uri: target.uri, mimeType: target.mimeType, text }] }
      });
      return;
    }

    if (method === 'tools/list') {
      sendMessage({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'tools/call') {
      const toolName = params && params.name;
      const args = (params && params.arguments) || {};
      let data;
      if (toolName === 'get_dev_contract') {
        data = getDevContract(args.scope || 'all');
      } else if (toolName === 'list_lab_capabilities') {
        data = await listLabCapabilities();
      } else if (toolName === 'validate_lab_lesson') {
        data = await validateLabLesson(args.lesson);
      } else if (toolName === 'scaffold_missing_block') {
        data = scaffoldMissingBlock(args.block_type, args.description || '', Boolean(args.write_file));
      } else if (toolName === 'get_block_schema') {
        data = await getBlockSchema(args.block_type || '');
      } else if (toolName === 'suggest_scene_layout') {
        data = suggestSceneLayout(args.nodes, args.edges || [], args.layout || 'linear');
      } else if (toolName === 'audit_block_code') {
        data = await auditBlockCode(args.block_type);
      } else if (toolName === 'merge_lesson_branches') {
        data = await mergeLessonBranches(args.blueprint, args.content_patch || {}, args.visual_patch || {});
      } else if (toolName === 'render_scene_preview') {
        data = renderScenePreview(args.lesson);
      } else if (toolName === 'export_lesson_package') {
        data = await exportLessonPackage(args.lesson);
      } else {
        sendMessage({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${toolName}` } });
        return;
      }

      sendMessage({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
      });
      return;
    }

    if (method === 'ping') {
      sendMessage({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    sendMessage({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (err) {
    sendMessage({
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err && err.message ? err.message : String(err) }
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch (_) {}
});