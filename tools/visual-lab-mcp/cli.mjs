// ====================================================================
// CLI TIỆN ÍCH CHO VISUAL LAB MCP TOOLS v2 (10 TOOLS)
// Dùng trực tiếp:
//   node tools/visual-lab-mcp/cli.mjs capabilities
//   node tools/visual-lab-mcp/cli.mjs contract [all|block|svg|security]
//   node tools/visual-lab-mcp/cli.mjs schema [block_type]
//   node tools/visual-lab-mcp/cli.mjs layout <nodes-or-scene.json> [linear|layered|hub_spoke|grid]
//   node tools/visual-lab-mcp/cli.mjs validate <path-to-lesson.json>
//   node tools/visual-lab-mcp/cli.mjs scaffold <block_type> [description] [--write]
//   node tools/visual-lab-mcp/cli.mjs audit-block <block_type>
//   node tools/visual-lab-mcp/cli.mjs merge <blueprint.json> <content_patch.json> <visual_patch.json>
//   node tools/visual-lab-mcp/cli.mjs preview <path-to-lesson.json>
//   node tools/visual-lab-mcp/cli.mjs export <path-to-lesson.json>
//   node tools/visual-lab-mcp/cli.mjs lint <path-to-lesson.json>
// ====================================================================

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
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

const [, , cmd, arg1, arg2, arg3] = process.argv;

function readJsonFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    console.error(`Thiếu đường dẫn file JSON hợp lệ: ${filePath || '(trống)'}`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

async function main() {
  if (cmd === 'capabilities') {
    const res = await listLabCapabilities();
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === 'contract') {
    console.log(JSON.stringify(getDevContract(arg1 || 'all'), null, 2));
    return;
  }

  if (cmd === 'schema') {
    console.log(JSON.stringify(await getBlockSchema(arg1 || ''), null, 2));
    return;
  }

  if (cmd === 'layout') {
    const data = readJsonFile(arg1);
    const nodes = Array.isArray(data) ? data : data.nodes || [];
    const edges = Array.isArray(data) ? [] : data.edges || [];
    const res = suggestSceneLayout(nodes, edges, arg2 || 'linear');
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (cmd === 'validate') {
    const lesson = readJsonFile(arg1);
    const res = await validateLabLesson(lesson);
    console.log(JSON.stringify(res, null, 2));
    if (!res.valid) process.exit(1);
    return;
  }

  if (cmd === 'export') {
    const lesson = readJsonFile(arg1);
    const res = await exportLessonPackage(lesson);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (cmd === 'audit-block') {
    if (!arg1) {
      console.error('Thiếu tên block_type');
      process.exit(1);
    }
    const res = auditBlockCode(arg1);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (cmd === 'merge') {
    const blueprint = readJsonFile(arg1);
    const contentPatch = arg2 ? readJsonFile(arg2) : {};
    const visualPatch = arg3 ? readJsonFile(arg3) : {};
    const res = await mergeLessonBranches(blueprint, contentPatch, visualPatch);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (cmd === 'preview') {
    const lesson = readJsonFile(arg1);
    const res = renderScenePreview(lesson);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (cmd === 'scaffold') {
    if (!arg1) {
      console.error('Thiếu tên block_type');
      process.exit(1);
    }
    const shouldWrite = arg2 === '--write' || arg3 === '--write';
    const desc = arg2 && arg2 !== '--write' ? arg2 : '';
    const res = scaffoldMissingBlock(arg1, desc, shouldWrite);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (cmd === 'lint') {
    if (!arg1 || !fs.existsSync(arg1)) {
      console.error(`Thiếu đường dẫn file JSON hợp lệ: ${arg1 || '(trống)'}`);
      process.exit(1);
    }
    const lintScript = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lint-lesson.mjs');
    const run = spawnSync(process.execPath, [lintScript, arg1, ...(process.argv.includes('--json') ? ['--json'] : [])], { stdio: 'inherit' });
    process.exit(run.status ?? 1);
  }

  console.log(
    'Lệnh hỗ trợ: capabilities | contract [scope] | schema [block_type] | layout <file.json> [mode] | validate <file.json> | lint <file.json> | scaffold <block_type> [desc] [--write] | audit-block <block_type> | merge <blueprint.json> <content.json> <visual.json> | preview <file.json> | export <file.json>'
  );
}

main();
