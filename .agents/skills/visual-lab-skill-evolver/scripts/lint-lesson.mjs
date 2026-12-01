#!/usr/bin/env node
// Kiểm tra nhất quán nội dung bài Phòng Lab (bổ sung cho validate_lab_lesson).
// Dùng: node lint-lesson.mjs <lesson.json> [--json]
// Thoát mã 1 nếu có ERROR. Chỉ dùng thư viện chuẩn của Node.
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const asJson = process.argv.includes('--json');
if (!file) { console.error('Cách dùng: node lint-lesson.mjs <lesson.json> [--json]'); process.exit(2); }
const L = JSON.parse(readFileSync(file, 'utf8'));
const out = [];
const add = (sev, code, where, msg) => out.push({ sev, code, where, msg });

const stripTags = (s) => String(s).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const modes = L.modes || {};
const stepsOf = (m) => (modes[m]?.steps) || [];
const allModeSteps = ['learn', 'practice', 'design_lab'].flatMap(stepsOf);
const scene = modes.learn?.scene || { nodes: [], edges: [], legend: [] };

// ---------- E01: trộn tiếng Anh vào văn bản hiển thị ----------
// Bỏ qua thẻ HTML (<link ...>) và cụm tên giao diện GitHub "Deploy from a branch".
const EN = /(?<![<\/\w])\b(Live|Build|Hosting|Test|Published|Cheatsheets?|Deploy(?!\s+from)|[Ll]ink)\b/g;
const shown = [];
const push = (p, v) => { if (typeof v === 'string' && v) shown.push([p, v]); };
push('title', L.title); push('subtitle', L.subtitle);
(L.learn_outcomes || []).forEach((v, i) => push(`learn_outcomes[${i}]`, v));
push('deliverable.title', L.deliverable?.title); push('deliverable.description', L.deliverable?.description);
scene.nodes.forEach(n => {
  ['label', 'sub', 'badge'].forEach(k => push(`node ${n.id}.${k}`, n[k]));
  ['concept', 'purpose', 'input', 'output', 'key_note', 'common_mistake'].forEach(k => push(`node ${n.id}.${k}`, n.detail?.[k]));
});
scene.edges.forEach(e => ['label', 'label_go', 'label_back'].forEach(k => push(`edge ${e.id}.${k}`, e[k])));
scene.legend.forEach((g, i) => push(`legend[${i}]`, g.label));
allModeSteps.forEach(s => {
  push(`${s.id}.title`, s.title); push(`${s.id}.key_idea`, s.key_idea);
  const c = s.config || {};
  push(`${s.id}.packet_text`, c.packet_text); push(`${s.id}.hint`, c.hint); push(`${s.id}.hintWrong`, c.hintWrong);
  push(`${s.id}.highlightRule`, c.highlightRule); push(`${s.id}.takeaway`, c.takeaway);
  (c.metrics || []).forEach((m, i) => { push(`${s.id}.metrics[${i}].k`, m.k); push(`${s.id}.metrics[${i}].v`, m.v); });
  (c.testCases || []).forEach((t, i) => push(`${s.id}.testCases[${i}]`, t.description));
  (c.toggles || []).forEach(t => {
    push(`${s.id}.toggle ${t.key}.label`, t.label);
    push(`${s.id}.toggle ${t.key}.codeSnippet`, stripTags(t.codeSnippet || ''));
    push(`${s.id}.toggle ${t.key}.renderHtml`, stripTags(t.renderHtml || ''));
  });
  (c.tokens || []).forEach((t, i) => push(`${s.id}.tokens[${i}]`, stripTags(t)));
});
for (const [p, v] of shown) {
  const m = v.match(EN);
  if (m) add('ERROR', 'E01', p, `Trộn tiếng Anh: ${[...new Set(m)].join(', ')}`);
}
scene.nodes.filter(n => n.badge && n.badge.length > 6)
  .forEach(n => add('WARN', 'E01', `node ${n.id}.badge`, `Badge "${n.badge}" dài hơn 6 ký tự, dễ tràn nhãn`));

// ---------- E02: 7 trường detail + độ dài ----------
for (const n of scene.nodes) for (const f of ['en_term', 'concept', 'purpose', 'input', 'output', 'snippet', 'key_note']) {
  const v = n.detail?.[f];
  if (!v) add('ERROR', 'E02', `node ${n.id}.detail.${f}`, 'Thiếu trường bắt buộc');
  else if (f !== 'snippet' && v.length > 260) add('ERROR', 'E02', `node ${n.id}.detail.${f}`, `Dài ${v.length} > 260 ký tự`);
}

// ---------- E03: tọa độ & khoảng cách ----------
const UP = new Set(['parser', 'dom']), DOWN = new Set(['file', 'db', 'table', 'screen']);
for (const n of scene.nodes) {
  if (UP.has(n.variant) && !(n.y >= 95 && n.y <= 245)) add('ERROR', 'E03', `node ${n.id}`, `y=${n.y} ngoài 95..245 (nhãn hướng lên)`);
  if (DOWN.has(n.variant) && !(n.y >= 80 && n.y <= 235)) add('ERROR', 'E03', `node ${n.id}`, `y=${n.y} ngoài 80..235 (nhãn hướng xuống)`);
  if (!(n.x >= 90 && n.x <= 560)) add('WARN', 'E03', `node ${n.id}`, `x=${n.x} ngoài 90..560`);
}
for (let i = 0; i < scene.nodes.length; i++) for (let j = i + 1; j < scene.nodes.length; j++) {
  const a = scene.nodes[i], b = scene.nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
  if (d < 75) add('ERROR', 'E03', `${a.id}~${b.id}`, `Cách nhau ${d.toFixed(0)}px < 75`);
  else if (d < 115) add('WARN', 'E03', `${a.id}~${b.id}`, `Cách nhau ${d.toFixed(0)}px < 115`);
}

// ---------- E04: tham chiếu, xu, trùng id, mảng steps phẳng ----------
const ids = allModeSteps.map(s => s.id);
if (new Set(ids).size !== ids.length) add('ERROR', 'E04', 'steps', 'Có step.id trùng nhau');
const nodeIds = new Set(scene.nodes.map(n => n.id)), edgeIds = new Set(scene.edges.map(e => e.id));
stepsOf('learn').forEach(s => {
  const c = s.config || {};
  (c.visible_nodes || []).forEach(k => !nodeIds.has(k) && add('ERROR', 'E04', s.id, `visible_nodes: không có nút ${k}`));
  [...(c.visible_edges || []), ...(c.active_edges || [])].forEach(k => !edgeIds.has(k) && add('ERROR', 'E04', s.id, `cạnh không tồn tại: ${k}`));
});
allModeSteps.filter(s => s.type === 'puzzle_block').forEach(s => (s.config.expected || []).forEach(t =>
  !(s.config.tokens || []).includes(t) && add('ERROR', 'E04', s.id, `expected không nằm trong tokens: ${t.slice(0, 40)}`)));
const sum = allModeSteps.reduce((a, s) => a + (s.coins || 0), 0);
if (L.total_coins !== sum) add('ERROR', 'E04', 'total_coins', `Khai báo ${L.total_coins} nhưng tổng xu các bước là ${sum}`);
if (Array.isArray(L.steps) && JSON.stringify(L.steps) !== JSON.stringify(allModeSteps))
  add('WARN', 'E04', 'steps', 'Mảng steps phẳng khác modes.*.steps (sinh tự động từ modes hoặc bỏ nếu engine không dùng)');

// ---------- E05: thống nhất sản phẩm (1 tệp hay nhiều tệp) ----------
const codeBlobs = allModeSteps.map(s => s.config?.starterCode).filter(Boolean);
if (codeBlobs.some(c => /<style>/.test(c))) {
  allModeSteps.filter(s => s.type === 'scene_canvas').forEach(s => {
    if (/(đẩy|tải lên|push)[^.]*style\.css|style\.css[^.]*(lên|push)/i.test(s.key_idea || ''))
      add('ERROR', 'E05', `${s.id}.key_idea`, 'Nói đẩy style.css lên nhưng thực hành dùng <style> nhúng (sản phẩm chỉ 1 tệp)');
    (s.config.metrics || []).forEach((m, i) => /đẩy|tải/i.test(m.k) && /style\.css/.test(m.v) &&
      add('ERROR', 'E05', `${s.id}.metrics[${i}]`, 'Liệt kê style.css là tệp đã tải lên, mâu thuẫn với <style> nhúng'));
  });
}

// ---------- E06: trang HTML phải đầy đủ khung ----------
if (/html/.test(L.deliverable?.mime_type || '')) {
  const ch = allModeSteps.find(s => s.type === 'challenge' && s.config?.starterCode);
  if (ch) {
    const c = ch.config.starterCode.toLowerCase();
    [['<!doctype', 'DOCTYPE'], ['<meta charset', 'meta charset'], ['name="viewport"', 'meta viewport'], ['<title', 'thẻ <title>'], ['lang=', 'thuộc tính lang']]
      .forEach(([k, n]) => !c.includes(k) && add('ERROR', 'E06', `${ch.id}.starterCode`, `Thiếu ${n} trong trang hoàn chỉnh`));
  }
}

// ---------- E07: class dùng mà chưa định nghĩa ----------
const defined = new Set(), used = new Map();
const scan = (where, s) => {
  if (!s) return;
  for (const m of s.matchAll(/\.([a-z][\w-]*)\s*\{/gi)) defined.add(m[1]);
  for (const m of s.matchAll(/class=\\?["']([^"'\\]+)/g)) m[1].split(/\s+/).forEach(c => used.set(c, where));
};
allModeSteps.forEach(s => {
  const c = s.config || {};
  scan(s.id, c.starterCode);
  (c.toggles || []).forEach(t => { scan(`${s.id}.${t.key}`, t.codeSnippet); scan(`${s.id}.${t.key}`, t.renderHtml); });
  (c.quickSnippets || []).forEach(q => scan(s.id, q.insert));
});
for (const [cls, where] of used) if (!defined.has(cls)) add('WARN', 'E07', where, `Class "${cls}" được dùng nhưng không có quy tắc CSS nào định nghĩa`);
if (defined.size > 1) add('INFO', 'E07', 'starterCode', `Nhiều tên class trong bài: ${[...defined].join(', ')} (nên thống nhất một tên)`);

// ---------- E08: codeSnippet và renderHtml cùng nội dung hiển thị ----------
allModeSteps.forEach(s => (s.config?.toggles || []).forEach(t => {
  if (t.codeSnippet && t.renderHtml && stripTags(t.codeSnippet).toLowerCase() !== stripTags(t.renderHtml).toLowerCase())
    add('ERROR', 'E08', `${s.id}.toggle ${t.key}`, `codeSnippet ("${stripTags(t.codeSnippet).slice(0, 40)}") khác renderHtml ("${stripTags(t.renderHtml).slice(0, 40)}")`);
  if (/link/i.test(t.label || '') && !/<a\s/i.test(t.codeSnippet || ''))
    add('WARN', 'E08', `${s.id}.toggle ${t.key}`, 'Nhãn nhắc "Link" nhưng khối không có thẻ <a>');
}));

// ---------- E09: số liệu không nhất quán ----------
const blob = JSON.stringify(L.modes);
const durs = new Set([...blob.matchAll(/(\d+(?:[–-]\d+)?)\s*giây/g)].map(m => m[1]));
if (durs.size > 1) add('WARN', 'E09', 'toàn bài', `Thời lượng khác nhau: ${[...durs].join(' | ')}`);
if (/thư mục\s*\/root/.test(blob)) add('ERROR', 'E09', 'toàn bài', '"thư mục /root" dễ nhầm với /root của Linux; dùng "thư mục gốc / (root)"');

// ---------- E10: tiêu đề bước lộ ghi chú kỹ thuật ----------
allModeSteps.forEach(s => /\((\d+\s*chiều|song song|one_way|two_way|parallel)\)/i.test(s.title || '') &&
  add('WARN', 'E10', `${s.id}.title`, 'Tiêu đề chứa ghi chú kỹ thuật về kiểu đường đi'));

// ---------- E11: lời hứa trong gợi ý phải có công cụ thực hiện ----------
allModeSteps.filter(s => s.type === 'try_it_html').forEach(s => {
  const said = `${s.config.hint || ''} ${s.key_idea || ''}`.toLowerCase();
  const have = (s.config.quickSnippets || []).map(q => q.insert.toLowerCase()).join(' ');
  ['padding', 'border', 'margin'].forEach(p => said.includes(p) && !have.includes(p) &&
    add('WARN', 'E11', s.id, `Gợi ý nhắc "${p}" nhưng quickSnippets không có nút ${p}`));
});

// ---------- E12: testCases bao phủ mục tiêu cốt lõi ----------
allModeSteps.filter(s => s.type === 'challenge').forEach(s => {
  const t = (s.config.testCases || []).map(x => x.selector).join(' ').toLowerCase();
  if (/box-sizing|padding|border/.test(s.config.starterCode || '') && !/box-sizing|padding|border/.test(t) && !(s.config.testCases || []).some(x => /box-sizing|padding|border/i.test(x.description)))
    add('INFO', 'E12', s.id, 'testCases chỉ kiểm tra sự có mặt của thẻ, chưa kiểm tra thuộc tính CSS cốt lõi của bài');
});

// ---------- E13: phủ nửa quy trình (công cụ/dịch vụ trong tên bài) ----------
const tool = /github pages|\bgit\b|supabase|docker|vercel|netlify/i.exec(`${L.title} ${L.subtitle}`);
if (tool) {
  const pr = stepsOf('practice').filter(s => s.type === 'puzzle_block' && /settings|pages|repo|commit|deploy|xuất bản|tải lên/i.test(JSON.stringify(s.config)));
  if (!pr.length) add('WARN', 'E13', 'practice', `Tiêu đề bài có "${tool[0]}" nhưng không có bước thực hành nào làm/xếp quy trình đó (chỉ học bằng xem)`);
}

// ---------- E14: độ khó puzzle ----------
allModeSteps.filter(s => s.type === 'puzzle_block').forEach(s => {
  if ((s.config.tokens || []).length <= (s.config.expected || []).length) add('WARN', 'E14', s.id, 'Không có token nhiễu: bài xếp chỉ là sắp thứ tự');
});

// ---------- Báo cáo ----------
const rank = { ERROR: 0, WARN: 1, INFO: 2 };
out.sort((a, b) => rank[a.sev] - rank[b.sev] || a.code.localeCompare(b.code));
const cnt = (s) => out.filter(x => x.sev === s).length;
if (asJson) console.log(JSON.stringify({ file, errors: cnt('ERROR'), warnings: cnt('WARN'), info: cnt('INFO'), items: out }, null, 2));
else {
  console.log(`Bài: ${L.lesson_id || file}`);
  out.forEach(x => console.log(`[${x.sev}] ${x.code} ${x.where}: ${x.msg}`));
  console.log(`\nTổng: ${cnt('ERROR')} lỗi · ${cnt('WARN')} cảnh báo · ${cnt('INFO')} gợi ý`);
}
process.exit(cnt('ERROR') ? 1 : 0);
