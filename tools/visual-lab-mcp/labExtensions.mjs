// ====================================================================
// VISUAL LAB MCP EXTENSIONS — 5 TOOL CHỐNG ĐOÁN MÒ & HỖ TRỢ ĐA VAI TRÒ
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  REPO_ROOT,
  OUTPUT_DIR,
  validateLabLesson,
  getNodeBoxes,
  getEdgeLabelBox,
  boxesOverlap
} from './labTools.mjs';

const SAFE_X = { min: 90, max: 560 };
const SAFE_Y = { min: 80, max: 275 };

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 1. Trích xuất schema & config mẫu thực tế từ visualLabLessons.js
 * @param {string} [blockType] Bỏ trống để lấy danh sách tất cả block
 */
export async function getBlockSchema(blockType = '') {
  const lessonsPath = path.join(REPO_ROOT, 'frontend/services/visualLabLessons.js');
  const lessonsMod = await import(pathToFileURL(lessonsPath).href);
  const lessons = lessonsMod.getVisualLabLessons() || [];

  const map = new Map();
  for (const lesson of lessons) {
    const allSteps = [
      ...(lessonsMod.getLessonModeSteps(lesson, 'learn') || []),
      ...(lessonsMod.getLessonModeSteps(lesson, 'practice') || []),
      ...(lessonsMod.getLessonModeSteps(lesson, 'design_lab') || [])
    ];
    for (const step of allSteps) {
      if (!step || !step.type) continue;
      if (blockType && step.type !== blockType) continue;
      if (!map.has(step.type)) {
        map.set(step.type, { block_type: step.type, keys: new Set(), samples: [] });
      }
      const entry = map.get(step.type);
      const cfg = step.config && typeof step.config === 'object' ? step.config : {};
      Object.keys(cfg).forEach((k) => entry.keys.add(k));
      if (entry.samples.length < 2) {
        entry.samples.push({ from_lesson: lesson.lesson_id, step_id: step.id, config: cfg });
      }
    }
  }

  const schemas = Array.from(map.values()).map((e) => ({
    block_type: e.block_type,
    observed_config_keys: Array.from(e.keys),
    samples: e.samples
  }));

  return {
    ok: schemas.length > 0,
    filter: blockType || 'all',
    schemas,
    note: schemas.length === 0
      ? `Chưa tìm thấy mẫu config nào cho block "${blockType}" trong visualLabLessons.js.`
      : 'Dùng đúng các key trong observed_config_keys để tránh lệch contract với Player.'
  };
}

/**
 * 2. Tự động tính tọa độ (x, y) trong khung an toàn SVG (90..560 x 80..275)
 * @param {Array<{id: string, label?: string}>} nodes
 * @param {Array<{from: string, to: string}>} [edges=[]]
 * @param {'linear'|'layered'|'hub_spoke'|'grid'} [layout='linear']
 */
export function suggestSceneLayout(nodes = [], edges = [], layout = 'linear') {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return { ok: false, error: 'Danh sách nodes không được rỗng' };
  }

  const n = nodes.length;
  const positioned = [];

  if (layout === 'hub_spoke') {
    const cx = Math.round((SAFE_X.min + SAFE_X.max) / 2);
    const cy = Math.round((SAFE_Y.min + SAFE_Y.max) / 2);
    positioned.push({ ...nodes[0], x: cx, y: cy });
    const rest = nodes.slice(1);
    rest.forEach((node, i) => {
      const angle = (2 * Math.PI * i) / Math.max(rest.length, 1) - Math.PI / 2;
      positioned.push({
        ...node,
        x: Math.round(cx + Math.cos(angle) * 185),
        y: Math.round(cy + Math.sin(angle) * 85)
      });
    });
  } else if (layout === 'grid') {
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    nodes.forEach((node, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = cols === 1 ? 325 : Math.round(SAFE_X.min + (c * (SAFE_X.max - SAFE_X.min)) / (cols - 1));
      const y = rows === 1 ? 175 : Math.round(SAFE_Y.min + (r * (SAFE_Y.max - SAFE_Y.min)) / (rows - 1));
      positioned.push({ ...node, x, y });
    });
  } else if (layout === 'layered') {
    const depth = new Map(nodes.map((nd) => [nd.id, 0]));
    for (let pass = 0; pass < n; pass++) {
      for (const e of edges || []) {
        if (depth.has(e.from) && depth.has(e.to)) {
          depth.set(e.to, Math.max(depth.get(e.to), depth.get(e.from) + 1));
        }
      }
    }
    const layers = new Map();
    nodes.forEach((nd) => {
      const d = depth.get(nd.id) || 0;
      if (!layers.has(d)) layers.set(d, []);
      layers.get(d).push(nd);
    });
    const layerKeys = Array.from(layers.keys()).sort((a, b) => a - b);
    const cols = layerKeys.length;
    layerKeys.forEach((k, cIdx) => {
      const group = layers.get(k);
      const x = cols === 1 ? 325 : Math.round(SAFE_X.min + (cIdx * (SAFE_X.max - SAFE_X.min)) / (cols - 1));
      group.forEach((nd, rIdx) => {
        const y = group.length === 1
          ? 175
          : Math.round(SAFE_Y.min + (rIdx * (SAFE_Y.max - SAFE_Y.min)) / (group.length - 1));
        positioned.push({ ...nd, x, y });
      });
    });
  } else {
    // linear / zigzag thông minh theo hướng nhãn từng variant (nhãn ở trên y=112, còn lại ở dưới y=222)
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
    const hasTopVariants = nodes.some((nd) => TOP_LABEL_VARIANTS.has(nd.variant));
    const hasBottomVariants = nodes.some((nd) => !TOP_LABEL_VARIANTS.has(nd.variant));
    if (hasTopVariants && hasBottomVariants) {
      nodes.forEach((node, idx) => {
        const isTop = TOP_LABEL_VARIANTS.has(node.variant);
        const x = n === 1 ? 325 : Math.round(SAFE_X.min + (idx * (SAFE_X.max - SAFE_X.min)) / (n - 1));
        const y = isTop ? 112 : 222;
        positioned.push({ ...node, x, y });
      });
    } else {
      const perRow = n > 4 ? Math.ceil(n / 2) : n;
      const rows = Math.ceil(n / perRow);
      nodes.forEach((node, idx) => {
        const r = Math.floor(idx / perRow);
        const c = idx % perRow;
        const inThisRow = r === rows - 1 ? n - r * perRow : perRow;
        const x = inThisRow === 1 ? 325 : Math.round(SAFE_X.min + (c * (SAFE_X.max - SAFE_X.min)) / (inThisRow - 1));
        const y = rows === 1 ? 175 : Math.round(SAFE_Y.min + 32 + r * (SAFE_Y.max - SAFE_Y.min - 64));
        positioned.push({ ...node, x, y });
      });
    }
  }

  // Tự động tính labelOffset cho edges để tránh đè khối/badge/nhãn node (không dùng AI)
  const posMap = new Map(positioned.map((nd) => [nd.id, nd]));
  const nodeBoxes = positioned.map((nd) => getNodeBoxes(nd));
  const CANDIDATE_OFFSETS = [
    [0, 0], [0, -22], [0, 22], [-28, -12], [28, -12], [-28, 12], [28, 12],
    [-42, 0], [42, 0], [0, -34], [0, 34], [-36, -24], [36, -24], [-36, 24], [36, 24]
  ];
  const placedEdgeBoxes = [];
  const positionedEdges = (edges || []).map((e) => {
    const fn = posMap.get(e.from);
    const tn = posMap.get(e.to);
    if (!fn || !tn) return e;
    let bestOffset = Array.isArray(e.labelOffset) ? e.labelOffset : [0, 0];
    for (const cand of CANDIDATE_OFFSETS) {
      const testEdge = { ...e, labelOffset: cand };
      const box = getEdgeLabelBox(testEdge, fn, tn);
      if (!box) {
        bestOffset = cand;
        break;
      }
      const hitsNode = nodeBoxes.some(
        (nb) => boxesOverlap(box, nb.body, 2) || boxesOverlap(box, nb.badge, 1) || boxesOverlap(box, nb.label, 1)
      );
      const hitsEdge = placedEdgeBoxes.some((pb) => boxesOverlap(box, pb, 2));
      const outBounds = box.x1 < 6 || box.x2 > 674 || box.y1 < 6 || box.y2 > 324;
      if (!hitsNode && !hitsEdge && !outBounds) {
        bestOffset = cand;
        placedEdgeBoxes.push(box);
        break;
      }
    }
    return { ...e, labelOffset: bestOffset };
  });

  return {
    ok: true,
    layout,
    safe_bounds: { x: [SAFE_X.min, SAFE_X.max], y: [SAFE_Y.min, SAFE_Y.max] },
    nodes: positioned,
    edges: positionedEdges
  };
}

/**
 * 3. Kiểm toán tĩnh code của một Block trong frontend/modules/visualLab/blocks/
 * @param {string} blockType snake_case, vd: flexbox_lab
 */
export function auditBlockCode(blockType) {
  const cleanType = String(blockType || '').trim().toLowerCase();
  const camel = cleanType.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
  const relPath = `frontend/modules/visualLab/blocks/${camel}Block.js`;
  const absPath = path.join(REPO_ROOT, relPath);

  if (!fs.existsSync(absPath)) {
    return { ok: false, error: `Không tìm thấy file ${relPath}` };
  }

  const src = fs.readFileSync(absPath, 'utf-8');
  const violations = [];
  const warnings = [];

  if (!/export\s+(async\s+)?function\s+mount\s*\(/.test(src)) {
    violations.push('Thiếu hàm export function mount(container, config, context)');
  }
  ['applyRemoteState', 'setInteractive', 'destroy'].forEach((fn) => {
    if (!new RegExp(`\\b${fn}\\b`).test(src)) {
      violations.push(`Thiếu method vòng đời bắt buộc: ${fn}()`);
    }
  });
  if (/\.innerHTML\s*=/.test(src) && !/\bescapeHTML\b/.test(src)) {
    violations.push('Có dùng .innerHTML nhưng chưa import/sử dụng escapeHTML()');
  }
  if (/\bonclick\s*=/i.test(src)) {
    violations.push('Vi phạm bảo mật: phát hiện onclick inline trong template HTML');
  }
  if (/allow-same-origin/i.test(src)) {
    violations.push('Vi phạm Sandbox: cấm dùng allow-same-origin trong iframe');
  }
  if (/^import\s+.+from\s+['"]https?:\/\//m.test(src)) {
    violations.push('Cấm top-level CDN import (sẽ làm fail test_audit_v22.mjs trên Node.js); phải dùng dynamic import()');
  }
  if (/\bwindow\.[a-zA-Z0-9_]+\s*=/.test(src)) {
    warnings.push('Phát hiện gán biến vào window.*; hạn chế tối đa để giữ sạch scope ESM');
  }

  return {
    ok: violations.length === 0,
    block_type: cleanType,
    file: relPath,
    violations,
    warnings
  };
}

/**
 * 4. Ghép sản phẩm song song từ Nhánh Nội dung & Nhánh Mô hình theo khung blueprint
 * @param {object} blueprint Khung JSON chốt sẵn lesson_id, title, modes
 * @param {object} contentPatch { learn_outcomes?, node_details?: { [nodeId]: detail7 }, step_contents?: { [stepId]: { title?, key_idea?, ... } } }
 * @param {object} visualPatch { scene?: { nodes, edges, legend }, step_configs?: { [stepId]: config } }
 */
export async function mergeLessonBranches(blueprint, contentPatch = {}, visualPatch = {}) {
  if (!blueprint || typeof blueprint !== 'object') {
    return { ok: false, error: 'Thiếu blueprint hợp lệ' };
  }

  const merged = JSON.parse(JSON.stringify(blueprint));
  const mismatches = [];

  if (Array.isArray(contentPatch.learn_outcomes)) {
    merged.learn_outcomes = contentPatch.learn_outcomes;
  }

  if (visualPatch.scene) {
    merged.modes = merged.modes || {};
    merged.modes.learn = merged.modes.learn || { steps: [] };
    merged.modes.learn.scene = JSON.parse(JSON.stringify(visualPatch.scene));
  }

  // Ghép 7 trường detail từ Nhánh Nội dung vào các node của Nhánh Mô hình
  const nodes = merged.modes?.learn?.scene?.nodes || [];
  const nodeDetails = contentPatch.node_details || {};
  const nodeIds = new Set(nodes.map((n) => n.id));
  for (const n of nodes) {
    if (nodeDetails[n.id]) {
      n.detail = { ...(n.detail || {}), ...nodeDetails[n.id] };
    }
  }
  Object.keys(nodeDetails).forEach((nid) => {
    if (!nodeIds.has(nid)) mismatches.push(`contentPatch.node_details chứa node_id "${nid}" không có trong visualPatch.scene.nodes`);
  });

  // Ghép nội dung & config cho từng step theo step.id
  const stepContents = contentPatch.step_contents || {};
  const stepConfigs = visualPatch.step_configs || {};
  const seenStepIds = new Set();

  ['learn', 'practice', 'design_lab'].forEach((m) => {
    const steps = merged.modes?.[m]?.steps || [];
    steps.forEach((step) => {
      if (!step || !step.id) return;
      seenStepIds.add(step.id);
      if (stepContents[step.id]) Object.assign(step, stepContents[step.id]);
      if (stepConfigs[step.id]) step.config = { ...(step.config || {}), ...stepConfigs[step.id] };
    });
  });

  Object.keys(stepContents).forEach((sid) => {
    if (!seenStepIds.has(sid)) mismatches.push(`contentPatch.step_contents chứa step_id "${sid}" không có trong blueprint`);
  });
  Object.keys(stepConfigs).forEach((sid) => {
    if (!seenStepIds.has(sid)) mismatches.push(`visualPatch.step_configs chứa step_id "${sid}" không có trong blueprint`);
  });

  const validation = await validateLabLesson(merged);
  return {
    ok: mismatches.length === 0 && validation.valid,
    mismatches,
    validation,
    merged_lesson: merged
  };
}

/**
 * 5. Xuất file HTML/SVG xem trước nhanh bố cục scene_canvas
 * @param {object} lesson
 */
export function renderScenePreview(lesson) {
  const scene = lesson?.modes?.learn?.scene;
  if (!scene || !Array.isArray(scene.nodes)) {
    return { ok: false, error: 'Bài học không có modes.learn.scene.nodes để xem trước' };
  }

  const lessonId = String(lesson.lesson_id || 'draft-preview').replace(/[^a-z0-9-_]/gi, '_');
  const nodeMap = new Map(scene.nodes.map((n) => [n.id, n]));

  const edgesSvg = (scene.edges || []).map((e) => {
    const a = nodeMap.get(e.from);
    const b = nodeMap.get(e.to);
    if (!a || !b) return '';
    const mx = Math.round((a.x + b.x) / 2);
    const my = Math.round((a.y + b.y) / 2) - 6;
    const dash = e.direction === 'none' ? 'stroke-dasharray="5 4"' : '';
    const color = e.direction === 'two_way' ? '#f59e0b' : '#10b981';
    return `
      <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${color}" stroke-width="2" ${dash} marker-end="url(#arrow)" />
      <text x="${mx}" y="${my}" fill="#cbd5e1" font-size="10" text-anchor="middle">${escXml(e.label_go || e.id)}</text>
    `;
  }).join('\n');

  const nodesSvg = scene.nodes.map((n) => `
    <g transform="translate(${n.x}, ${n.y})">
      <rect x="-46" y="-22" width="92" height="44" rx="8" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5" />
      <text y="-2" fill="#f8fafc" font-size="11" font-weight="bold" text-anchor="middle">${escXml(n.label || n.id)}</text>
      <text y="13" fill="#94a3b8" font-size="9" text-anchor="middle">${escXml(n.variant || 'file')} (${n.x},${n.y})</text>
    </g>
  `).join('\n');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Preview: ${escXml(lesson.title || lessonId)}</title>
  <style>
    body { margin: 0; padding: 24px; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
    svg { width: 100%; max-width: 960px; height: auto; background: #020617; border: 1px solid #334155; border-radius: 12px; display: block; }
  </style>
</head>
<body>
  <h2 style="margin-top:0">${escXml(lesson.title || lessonId)} — Scene Layout Preview</h2>
  <svg viewBox="0 0 650 350" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
      </marker>
    </defs>
    <rect x="90" y="80" width="470" height="195" fill="none" stroke="#475569" stroke-dasharray="4 4" />
    ${edgesSvg}
    ${nodesSvg}
  </svg>
</body>
</html>`;

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const outPath = path.join(OUTPUT_DIR, `preview_${lessonId}.html`);
  fs.writeFileSync(outPath, html, 'utf-8');

  return {
    ok: true,
    preview_path: path.relative(REPO_ROOT, outPath).replace(/\\/g, '/'),
    note: 'Mở file HTML này trực tiếp trên trình duyệt để kiểm tra va chạm nhãn và đường cắt chéo.'
  };
}