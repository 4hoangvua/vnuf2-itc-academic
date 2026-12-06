// ====================================================================
// VISUAL LAB MCP TOOLS v2 — TRA CỨU, KIỂM CHUẨN SÂU & HỢP ĐỒNG MỞ RỘNG
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '../..');
export const OUTPUT_DIR = path.join(__dirname, 'output');

const REQUIRED_DETAIL_FIELDS = [
  'en_term',
  'concept',
  'purpose',
  'input',
  'output',
  'snippet',
  'key_note'
];

const VALID_EDGE_DIRECTIONS = new Set(['one_way', 'two_way', 'none']);
const VALID_LEGEND_CLS = new Set(['is-request', 'is-parser', 'is-dom']);
const SUPPORTED_TOPICS = new Set(['web', 'sql', 'ai', 'network', 'word', 'general']);

const MIN_NODE_DIST_ERROR = 75;
const MIN_NODE_DIST_WARN = 115;

const TOP_LABEL_VARIANTS = new Set([
  'parser',
  'dom',
  'css_box',
  'github',
  'flex_container',
  'flex_items',
  'dns',
  'server',
  'dom_tree',
  'repo',
  'primary_key',
  'sql_filter',
  'sql_join'
]);

export function getNodeBoxes(node) {
  const x = Number(node.x) || 0;
  const y = Number(node.y) || 0;
  const variant = String(node.variant || 'file');
  const labelBelow = !TOP_LABEL_VARIANTS.has(variant);
  const badge = String(node.badge || '');
  const badgeW = badge ? Math.max(32, badge.length * 7 + 12) : 0;

  return {
    body: { x1: x - 56, y1: y - 34, x2: x + 56, y2: y + 44 },
    badge: badge ? { x1: x + 20, y1: y - 42, x2: x + 20 + badgeW, y2: y - 24 } : null,
    label: labelBelow
      ? { x1: x - 66, y1: y + 52, x2: x + 66, y2: y + 90 }
      : { x1: x - 66, y1: y - 76, x2: x + 66, y2: y - 38 }
  };
}

export function getEdgeLabelBox(edge, fromNode, toNode) {
  const text = String(edge.label_go || edge.label || '').trim();
  if (!text || !fromNode || !toNode) return null;
  const ox = Array.isArray(edge.labelOffset) ? Number(edge.labelOffset[0]) || 0 : 0;
  const oy = Array.isArray(edge.labelOffset) ? Number(edge.labelOffset[1]) || 0 : 0;
  const mx = (Number(fromNode.x) + Number(toNode.x)) / 2 + ox;
  const my = (Number(fromNode.y) + Number(toNode.y)) / 2 + oy;
  const w = Math.max(56, text.length * 6.8 + 18);
  return { x1: mx - w / 2, y1: my - 11, x2: mx + w / 2, y2: my + 11 };
}

export function boxesOverlap(a, b, pad = 2) {
  if (!a || !b) return false;
  return a.x1 + pad < b.x2 && a.x2 - pad > b.x1 && a.y1 + pad < b.y2 && a.y2 - pad > b.y1;
}

/**
 * Hợp đồng kỹ thuật chuẩn để AI tự mở rộng Engine mà không đoán mò
 * @param {'all'|'block'|'svg'|'security'} [scope='all']
 */
export function getDevContract(scope = 'all') {
  const contracts = {
    security: {
      architecture: 'Vanilla ES Modules (Zero Bundler), không cài thư viện npm phía client',
      html_safety: 'Mọi chuỗi động render ra DOM bắt buộc bọc escapeHTML() từ utils/dom.js; cấm onclick inline và window.*',
      sandbox: 'Iframe thực hành HTML/CSS bắt buộc dùng sandbox="allow-scripts", CẤM allow-same-origin',
      cdn_imports: 'Cấm top-level CDN import; bắt buộc dùng dynamic import() trong hàm async để test_audit_v22.mjs pass trên Node.js',
      a11y: 'Mọi CSS/GSAP animation bắt buộc có nhánh prefers-reduced-motion: reduce',
      verify_cmd: 'npm run stamp:version && npm run verify (bắt buộc đạt 0 lỗi sau khi sửa frontend/)'
    },
    block: {
      target_dir: 'frontend/modules/visualLab/blocks/<camelName>Block.js',
      registry_file: 'frontend/modules/visualLab/blockRegistry.js',
      required_export: 'export function mount(container, config = {}, context = {})',
      required_return_methods: ['applyRemoteState(state)', 'setInteractive(enabled)', 'destroy()'],
      layout_rule: 'Trên desktop >= 1024px, .bht-dts-stage-card đặt overflow: hidden (0 cuộn dọc); dùng flex co giãn thay vì chiều cao cứng'
    },
    svg: {
      target_file: 'frontend/modules/visualLab/blocks/sceneCanvasBlock.js',
      safe_bounds: { x: [90, 560], y: [80, 275] },
      min_node_distance: { error_below: MIN_NODE_DIST_ERROR, warn_below: MIN_NODE_DIST_WARN },
      variant_pattern: "Kiểm tra nhánh if (variant === '<ten_variant>') trong hàm vẽ node isometric của sceneCanvasBlock.js",
      animation_order: 'Khối rớt (y: -36 -> 0) -> Dây vẽ nét (strokeDashoffset) -> Hạt sáng chạy sau'
    }
  };

  if (scope !== 'all' && contracts[scope]) {
    return { scope, contract: contracts[scope] };
  }
  return { scope: 'all', contracts };
}

/**
 * Quét trực tiếp source code để lấy các Block & SVG Variant đang có sẵn
 */
export async function listLabCapabilities() {
  const registryPath = path.join(REPO_ROOT, 'frontend/modules/visualLab/blockRegistry.js');
  const scenePath = path.join(REPO_ROOT, 'frontend/modules/visualLab/blocks/sceneCanvasBlock.js');
  const lessonsPath = path.join(REPO_ROOT, 'frontend/services/visualLabLessons.js');

  const registryMod = await import(pathToFileURL(registryPath).href);
  const lessonsMod = await import(pathToFileURL(lessonsPath).href);
  const sceneSrc = fs.readFileSync(scenePath, 'utf-8');

  const svgVariants = new Set(['file']);
  const variantRe = /(?:variant\s*===\s*['"]([a-z0-9_-]+)['"]|^\s*([a-z0-9_-]+)\s*:\s*\{\s*shell\s*:)/gm;
  let m;
  while ((m = variantRe.exec(sceneSrc)) !== null) {
    svgVariants.add(m[1] || m[2]);
  }

  const existingLessons = (lessonsMod.getVisualLabLessons() || []).map((l) => ({
    lesson_id: l.lesson_id,
    topic: l.topic,
    chapter_title: l.chapter_title,
    title: l.title,
    total_coins: Number(l.total_coins) || 0,
    learn_steps: lessonsMod.getLessonModeSteps(l, 'learn').length,
    practice_steps: lessonsMod.getLessonModeSteps(l, 'practice').length,
    design_lab_steps: lessonsMod.getLessonModeSteps(l, 'design_lab').length
  }));

  const draftJsonFiles = fs.existsSync(OUTPUT_DIR)
    ? fs.readdirSync(OUTPUT_DIR).filter((f) => f.endsWith('.json'))
    : [];

  return {
    registered_blocks: registryMod.getRegisteredBlockTypes(),
    svg_variants: Array.from(svgVariants),
    supported_topics: Array.from(SUPPORTED_TOPICS),
    edge_directions: Array.from(VALID_EDGE_DIRECTIONS),
    legend_classes: Array.from(VALID_LEGEND_CLS),
    required_node_detail_fields: [...REQUIRED_DETAIL_FIELDS],
    svg_safe_bounds: { x: [90, 560], y: [80, 275], min_distance: MIN_NODE_DIST_WARN },
    existing_lessons: existingLessons,
    draft_json_files: draftJsonFiles
  };
}

/**
 * Kiểm chuẩn toàn diện JSON 1 bài Lab (Schema + Hình học + Luồng logic + Phiếu thiếu năng lực)
 * @param {any} rawLesson
 */
export async function validateLabLesson(rawLesson) {
  const caps = await listLabCapabilities();
  const blockSet = new Set(caps.registered_blocks);
  const variantSet = new Set(caps.svg_variants);

  const errors = [];
  const warnings = [];
  const missingBlocks = new Set();
  const missingSvgVariants = new Set();

  if (!rawLesson || typeof rawLesson !== 'object') {
    return {
      valid: false,
      errors: ['Bài học phải là JSON object hợp lệ'],
      warnings: [],
      missing_capabilities: { missing_blocks: [], missing_svg_variants: [] },
      capability_gap_tickets: []
    };
  }

  const lessonId = String(rawLesson.lesson_id || '').trim();
  if (!lessonId || !/^[a-z0-9][a-z0-9-_]{2,79}$/.test(lessonId)) {
    errors.push('Thiếu hoặc sai định dạng lesson_id (chỉ dùng a-z, 0-9, -, _)');
  }
  if (!String(rawLesson.title || '').trim()) errors.push('Thiếu title');
  if (!String(rawLesson.chapter_title || '').trim()) {
    warnings.push('Nên khai báo chapter_title để gom nhóm trên Cây bài học');
  }
  const topic = String(rawLesson.topic || 'web').trim().toLowerCase();
  if (!SUPPORTED_TOPICS.has(topic)) {
    warnings.push(`topic "${topic}" chưa nằm trong danh sách chuẩn (${Array.from(SUPPORTED_TOPICS).join(', ')})`);
  }
  if (!Array.isArray(rawLesson.learn_outcomes) || rawLesson.learn_outcomes.length === 0) {
    warnings.push('Nên có danh sách learn_outcomes (3-5 mục tiêu) cho cột phải');
  }
  if (!rawLesson.deliverable || !rawLesson.deliverable.filename) {
    warnings.push('Nên khai báo deliverable ({ title, filename, mime_type, description }) để chốt rõ sản phẩm đầu ra cuối bài');
  }

  const modes = rawLesson.modes;
  if (!modes || typeof modes !== 'object') {
    errors.push('Thiếu object modes ({ learn, practice, design_lab })');
  } else {
    const scene = modes.learn && modes.learn.scene;
    const nodeMap = new Map();
    const edgeMap = new Map();
    const referencedNodes = new Set();

    // 1. Kiểm tra Scene (Nodes, Geometry, Detail, Edges)
    if (scene && typeof scene === 'object') {
      const nodes = Array.isArray(scene.nodes) ? scene.nodes : [];
      const edges = Array.isArray(scene.edges) ? scene.edges : [];
      if (nodes.length === 0) errors.push('modes.learn.scene.nodes không được rỗng');

      nodes.forEach((n, idx) => {
        if (!n || !n.id) {
          errors.push(`scene.nodes[${idx}] thiếu id`);
          return;
        }
        if (nodeMap.has(n.id)) errors.push(`Trùng node.id "${n.id}"`);
        nodeMap.set(n.id, n);

        if (!n.label) errors.push(`Node "${n.id}" thiếu label`);
        if (typeof n.x !== 'number' || typeof n.y !== 'number') {
          errors.push(`Node "${n.id}" phải có tọa độ số x, y`);
        } else if (n.x < 60 || n.x > 610 || n.y < 60 || n.y > 300) {
          warnings.push(`Node "${n.id}" (${n.x}, ${n.y}) nằm sát mép khung SVG chuẩn (90..560, 80..275)`);
        }

        const variant = String(n.variant || 'file');
        if (!variantSet.has(variant)) {
          missingSvgVariants.add(variant);
          errors.push(`Node "${n.id}" dùng SVG variant "${variant}" chưa tồn tại trong sceneCanvasBlock.js`);
        }
        if (typeof n.y === 'number') {
          const labelTop = TOP_LABEL_VARIANTS.has(variant);
          if (labelTop && n.y < 90) {
            warnings.push(`Node "${n.id}" (variant=${variant}, nhãn hướng lên) có y=${n.y} < 90, dễ chạm mép trên viewBox 330`);
          } else if (!labelTop && n.y > 235) {
            warnings.push(`Node "${n.id}" (variant=${variant}, nhãn hướng xuống) có y=${n.y} > 235, dễ bị cắt đáy ở màn 1920x1080 (viewBox 330)`);
          }
        }

        const detail = n.detail;
        if (!detail || typeof detail !== 'object') {
          errors.push(`Node "${n.id}" thiếu object detail (7 trường bắt buộc)`);
        } else {
          REQUIRED_DETAIL_FIELDS.forEach((f) => {
            const val = String(detail[f] || '').trim();
            if (!val) {
              errors.push(`Node "${n.id}".detail thiếu trường bắt buộc "${f}"`);
            } else if (f !== 'snippet' && val.length > 260) {
              warnings.push(`Node "${n.id}".detail.${f} hơi dài (${val.length} ký tự), dễ làm tràn Modal`);
            }
          });
        }
      });

      // Kiểm tra va chạm tọa độ & AABB Bounding-Box (Body + Badge + Label) trong viewBox 680x330
      const validNodes = Array.from(nodeMap.values()).filter(
        (n) => typeof n.x === 'number' && typeof n.y === 'number'
      );
      const nodeBoxesMap = new Map();
      validNodes.forEach((n) => {
        const boxes = getNodeBoxes(n);
        nodeBoxesMap.set(n.id, boxes);
        [
          ['body', boxes.body],
          ['badge', boxes.badge],
          ['label', boxes.label]
        ].forEach(([part, b]) => {
          if (!b) return;
          if (b.x1 < 4 || b.x2 > 676 || b.y1 < 4 || b.y2 > 326) {
            warnings.push(
              `Node "${n.id}" (${part}) chạm/tràn biên viewBox 680x330 (${Math.round(b.x1)}..${Math.round(b.x2)}, ${Math.round(b.y1)}..${Math.round(b.y2)})`
            );
          }
        });
      });

      for (let i = 0; i < validNodes.length; i++) {
        for (let j = i + 1; j < validNodes.length; j++) {
          const a = validNodes[i];
          const b = validNodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < MIN_NODE_DIST_ERROR) {
            errors.push(`Node "${a.id}" và "${b.id}" quá gần nhau (${Math.round(dist)}px < ${MIN_NODE_DIST_ERROR}px), chắc chắn đè khối/nhãn SVG`);
          } else if (dist < MIN_NODE_DIST_WARN) {
            warnings.push(`Node "${a.id}" và "${b.id}" hơi sát nhau (${Math.round(dist)}px < ${MIN_NODE_DIST_WARN}px), nên giãn thêm`);
          }
          const ba = nodeBoxesMap.get(a.id);
          const bb = nodeBoxesMap.get(b.id);
          if (boxesOverlap(ba.label, bb.label, 0) || boxesOverlap(ba.label, bb.body, 0) || boxesOverlap(ba.body, bb.label, 0)) {
            errors.push(`Va chạm AABB giữa "${a.id}" và "${b.id}" (hộp nhãn/khối bị đè lên nhau)`);
          }
        }
      }

      const edgeLabelBoxes = [];
      edges.forEach((e, idx) => {
        if (!e || !e.id) {
          errors.push(`scene.edges[${idx}] thiếu id`);
          return;
        }
        if (edgeMap.has(e.id)) errors.push(`Trùng edge.id "${e.id}"`);
        edgeMap.set(e.id, e);

        if (!nodeMap.has(e.from)) errors.push(`Edge "${e.id}".from ("${e.from}") không khớp node nào`);
        if (!nodeMap.has(e.to)) errors.push(`Edge "${e.id}".to ("${e.to}") không khớp node nào`);
        const dir = String(e.direction || 'one_way');
        if (!VALID_EDGE_DIRECTIONS.has(dir)) {
          errors.push(`Edge "${e.id}" có direction="${dir}" không hợp lệ (chỉ nhận one_way | two_way | none)`);
        }

        const eBox = getEdgeLabelBox(e, nodeMap.get(e.from), nodeMap.get(e.to));
        if (eBox) {
          validNodes.forEach((n) => {
            const nb = nodeBoxesMap.get(n.id);
            if (boxesOverlap(eBox, nb.body, 2) || boxesOverlap(eBox, nb.badge, 1) || boxesOverlap(eBox, nb.label, 1)) {
              warnings.push(`Nhãn cạnh "${e.id}" đè lên khối/badge/nhãn của node "${n.id}" — hãy chỉnh labelOffset`);
            }
          });
          edgeLabelBoxes.forEach((prev) => {
            if (boxesOverlap(eBox, prev.box, 1)) {
              warnings.push(`Nhãn cạnh "${e.id}" đè lên nhãn cạnh "${prev.id}" — hãy tách labelOffset`);
            }
          });
          edgeLabelBoxes.push({ id: e.id, box: eBox });
        }
      });
    }

    // 2. Kiểm tra từng mode steps + mô phỏng luồng hiển thị
    let totalStepCoins = 0;
    const seenStepIds = new Set();
    ['learn', 'practice', 'design_lab'].forEach((modeName) => {
      const mObj = modes[modeName];
      if (!mObj || !Array.isArray(mObj.steps)) {
        errors.push(`Thiếu mảng modes.${modeName}.steps`);
        return;
      }
      if (mObj.steps.length === 0) {
        warnings.push(`modes.${modeName}.steps đang rỗng`);
      }

      mObj.steps.forEach((step, sIdx) => {
        const prefix = `modes.${modeName}.steps[${sIdx}]`;
        if (!step || typeof step !== 'object') {
          errors.push(`${prefix} phải là object`);
          return;
        }
        if (!step.id) errors.push(`${prefix} thiếu id`);
        else if (seenStepIds.has(step.id)) errors.push(`Trùng step.id "${step.id}"`);
        else seenStepIds.add(step.id);

        if (!step.title) errors.push(`${prefix} thiếu title`);
        if (!step.type) {
          errors.push(`${prefix} thiếu type`);
        } else if (!blockSet.has(step.type)) {
          missingBlocks.add(step.type);
          errors.push(`${prefix} dùng block "${step.type}" chưa đăng ký trong blockRegistry.js`);
        }

        const coins = Number(step.coins) || 0;
        if (coins > 0) totalStepCoins += coins;

        const cfg = step.config || {};
        if (step.type === 'scene_canvas' && nodeMap.size > 0) {
          const visNodes = new Set(Array.isArray(cfg.visible_nodes) ? cfg.visible_nodes : []);
          const visEdges = new Set(Array.isArray(cfg.visible_edges) ? cfg.visible_edges : []);
          const actEdges = Array.isArray(cfg.active_edges) ? cfg.active_edges : [];

          visNodes.forEach((nid) => {
            referencedNodes.add(nid);
            if (!nodeMap.has(nid)) errors.push(`${prefix} tham chiếu visible_nodes "${nid}" không tồn tại`);
          });

          visEdges.forEach((eid) => {
            const edge = edgeMap.get(eid);
            if (!edge) {
              errors.push(`${prefix} tham chiếu visible_edges "${eid}" không tồn tại`);
            } else if (!visNodes.has(edge.from) || !visNodes.has(edge.to)) {
              errors.push(`${prefix} bật cạnh "${eid}" (${edge.from} -> ${edge.to}) nhưng node đầu/cuối chưa có trong visible_nodes`);
            }
          });

          actEdges.forEach((eid) => {
            if (!edgeMap.has(eid)) {
              errors.push(`${prefix} tham chiếu active_edges "${eid}" không tồn tại`);
            } else if (!visEdges.has(eid)) {
              warnings.push(`${prefix} chạy hạt trên active_edges "${eid}" nhưng cạnh này chưa có trong visible_edges`);
            }
          });
        }

        if (step.type === 'puzzle_block') {
          const exp = Array.isArray(cfg.expected) ? cfg.expected : cfg.answer;
          if (!Array.isArray(cfg.tokens) || cfg.tokens.length === 0) {
            errors.push(`${prefix} (puzzle_block) thiếu config.tokens`);
          }
          if (!Array.isArray(exp) || exp.length === 0) {
            errors.push(`${prefix} (puzzle_block) thiếu config.expected`);
          } else if (Array.isArray(cfg.tokens)) {
            const tokenSet = new Set(cfg.tokens);
            exp.forEach((tok) => {
              if (!tokenSet.has(tok)) {
                errors.push(`${prefix} (puzzle_block) đáp án "${tok}" không tồn tại trong config.tokens`);
              }
            });
          }
        }

        if (step.type === 'challenge') {
          const tc = Array.isArray(cfg.testCases) ? cfg.testCases : cfg.test_cases;
          if (!Array.isArray(tc) || tc.length === 0) {
            errors.push(`${prefix} (challenge) thiếu config.testCases`);
          }
        }

        if (step.type === 'visual_web') {
          if (!Array.isArray(cfg.toggles) || cfg.toggles.length === 0) {
            errors.push(`${prefix} (visual_web) thiếu config.toggles`);
          }
        }
      });
    });

    // Cảnh báo node mồ côi
    if (nodeMap.size > 0 && referencedNodes.size > 0) {
      nodeMap.forEach((_, nid) => {
        if (!referencedNodes.has(nid)) {
          warnings.push(`Node "${nid}" được khai báo trong scene.nodes nhưng không xuất hiện ở bất kỳ bước visible_nodes nào`);
        }
      });
    }

    const declaredCoins = Number(rawLesson.total_coins) || 0;
    if (declaredCoins !== totalStepCoins) {
      warnings.push(`total_coins (${declaredCoins}) khác tổng coins của các bước (${totalStepCoins})`);
    }
  }

  // Tạo phiếu yêu cầu kỹ thuật có cấu trúc cho Thợ phụ Kỹ thuật
  const capabilityGapTickets = [];
  missingBlocks.forEach((b) => {
    capabilityGapTickets.push({
      kind: 'missing_block',
      name: b,
      action: `Chạy scaffold_missing_block("${b}", "<mô tả>", true) -> đăng ký vào frontend/modules/visualLab/blockRegistry.js -> chạy npm run stamp:version && npm run verify`
    });
  });
  missingSvgVariants.forEach((v) => {
    capabilityGapTickets.push({
      kind: 'missing_svg_variant',
      name: v,
      action: `Thêm nhánh variant === '${v}' trong frontend/modules/visualLab/blocks/sceneCanvasBlock.js -> chạy npm run stamp:version && npm run verify`
    });
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missing_capabilities: {
      missing_blocks: Array.from(missingBlocks),
      missing_svg_variants: Array.from(missingSvgVariants)
    },
    capability_gap_tickets: capabilityGapTickets
  };
}

/**
 * Tạo khung file Block mới đúng chuẩn vòng đời 3 method cho Thợ phụ Kỹ thuật
 * @param {string} blockType snake_case, vd: sql_worker
 * @param {string} [description]
 * @param {boolean} [writeFile=false]
 */
export function scaffoldMissingBlock(blockType, description = '', writeFile = false) {
  const cleanType = String(blockType || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  if (!cleanType) {
    return { ok: false, error: 'block_type không hợp lệ' };
  }
  const camel = cleanType.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
  const fileName = `${camel}Block.js`;
  const targetRelPath = `frontend/modules/visualLab/blocks/${fileName}`;
  const targetAbsPath = path.join(REPO_ROOT, targetRelPath);

  const template = `// ====================================================================
// BLOCK: ${cleanType.toUpperCase()} — ${description || 'Interactive Visual Lab Block'}
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  let isDestroyed = false;
  let interactive = context.isInteractive !== false;

  container.innerHTML = \`
    <div class="bht-card p-4 bg-subtle border border-hairline space-y-3">
      <div class="text-sm font-bold text-ink">\${escapeHTML(config.title || '${cleanType}')}</div>
      <div class="text-xs text-ink-secondary js-block-body">Đang khởi tạo block ${cleanType}...</div>
    </div>
  \`;

  return {
    applyRemoteState(state) {
      if (isDestroyed || !state || typeof state !== 'object') return;
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      container.querySelectorAll('button, input, textarea, select').forEach((el) => {
        el.disabled = !interactive;
      });
    },
    destroy() {
      isDestroyed = true;
    }
  };
}
`;

  if (writeFile) {
    if (fs.existsSync(targetAbsPath)) {
      return { ok: false, error: `File ${targetRelPath} đã tồn tại, không ghi đè.` };
    }
    fs.writeFileSync(targetAbsPath, template, 'utf-8');
  }

  return {
    ok: true,
    block_type: cleanType,
    target_path: targetRelPath,
    written: Boolean(writeFile),
    register_instruction: `Import * as ${camel}Block from './blocks/${fileName}' và thêm '${cleanType}': ${camel}Block vào BLOCK_REGISTRY trong frontend/modules/visualLab/blockRegistry.js, sau đó chạy npm run stamp:version && npm run verify.`,
    code_preview: template
  };
}

/**
 * Chuẩn hóa, kiểm chuẩn và xuất JSON bài học + SQL upsert cho bảng Supabase `lab_problems`
 * @param {any} rawLesson
 */
export async function exportLessonPackage(rawLesson) {
  const check = await validateLabLesson(rawLesson);
  if (!check.valid) {
    return {
      ok: false,
      ...check,
      message: 'Bài học chưa đạt chuẩn kiểm tra hoặc còn thiếu Block/SVG. Hãy xử lý lỗi trước khi xuất.'
    };
  }

  const learnSteps = Array.isArray(rawLesson.modes?.learn?.steps) ? rawLesson.modes.learn.steps : [];
  const pracSteps = Array.isArray(rawLesson.modes?.practice?.steps) ? rawLesson.modes.practice.steps : [];
  const dlabSteps = Array.isArray(rawLesson.modes?.design_lab?.steps) ? rawLesson.modes.design_lab.steps : [];

  const normalized = {
    ...rawLesson,
    steps: [...learnSteps, ...pracSteps, ...dlabSteps]
  };

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const outJsonPath = path.join(OUTPUT_DIR, `${normalized.lesson_id}.json`);
  fs.writeFileSync(outJsonPath, JSON.stringify(normalized, null, 2), 'utf-8');

  const starterJson = JSON.stringify({ visual_lab_lesson: normalized });
  const dbLabType = normalized.topic === 'sql' ? 'sql' : 'web';
  const sqlUpsert = `-- Upsert bài Lab "${normalized.lesson_id}" (topic: ${normalized.topic || 'web'}) vào public.lab_problems (Supabase V2.2)
INSERT INTO public.lab_problems (lesson_code, lab_type, title, description_md, difficulty, starter_code, coins_reward, is_open)
VALUES (
  '${normalized.lesson_id.replace(/'/g, "''")}',
  '${dbLabType}',
  '${String(normalized.title || '').replace(/'/g, "''")}',
  '${String(normalized.subtitle || '').replace(/'/g, "''")}',
  'easy',
  $$${starterJson}$$::jsonb,
  ${Number(normalized.total_coins) || 0},
  TRUE
)
ON CONFLICT (lesson_code) DO UPDATE
SET title = EXCLUDED.title,
    description_md = EXCLUDED.description_md,
    starter_code = EXCLUDED.starter_code,
    coins_reward = EXCLUDED.coins_reward,
    is_open = TRUE;
`;

  return {
    ok: true,
    lesson_id: normalized.lesson_id,
    output_json_path: path.relative(REPO_ROOT, outJsonPath).replace(/\\/g, '/'),
    warnings: check.warnings,
    supabase_upsert_sql: sqlUpsert,
    builder_note: 'Có thể copy JSON trong file này dán vào Admin Lab Builder (Lưu bài Lab) hoặc chạy SQL upsert trên Supabase để áp dụng ngay không cần sửa code frontend.'
  };
}