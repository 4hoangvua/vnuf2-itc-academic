// ====================================================================
// TẦNG 3: BLOCK REGISTRY & VÒNG ĐỜI CHUẨN
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Mọi Block export hàm mount(container, config, context) trả về đúng 3 method:
// - applyRemoteState(state)
// - setInteractive(enabled)
// - destroy()
// ====================================================================

import * as conceptBlock from './blocks/conceptBlock.js';
import * as flowBlock from './blocks/flowBlock.js';
import * as sceneCanvasBlock from './blocks/sceneCanvasBlock.js';
import * as visualWebBlock from './blocks/visualWebBlock.js';
import * as puzzleBlock from './blocks/puzzleBlock.js';
import * as tryItHtmlBlock from './blocks/tryItHtmlBlock.js';
import * as challengeBlock from './blocks/challengeBlock.js';
import * as requestLabBlock from './blocks/requestLabBlock.js';
import * as flexboxLabBlock from './blocks/flexboxLabBlock.js';
import * as tryItSqlBlock from './blocks/tryItSqlBlock.js';
import * as challengeSqlBlock from './blocks/challengeSqlBlock.js';
import * as visualSqlFilterBlock from './blocks/visualSqlFilterBlock.js';

const BLOCK_REGISTRY = {
  concept: conceptBlock,
  flow_block: flowBlock,
  scene_canvas: sceneCanvasBlock,
  visual_web: visualWebBlock,
  puzzle_block: puzzleBlock,
  try_it_html: tryItHtmlBlock,
  challenge: challengeBlock,
  request_lab: requestLabBlock,
  flexbox_lab: flexboxLabBlock,
  try_it_sql: tryItSqlBlock,
  challenge_sql: challengeSqlBlock,
  visual_sql_filter: visualSqlFilterBlock

  // ====================================================================
  // PHASE 2 RESERVED BLOCKS (CHỜ MỞ RỘNG NẾU CẦN)
  // - visual_sql_join   : Mô phỏng ghép bảng JOIN trực quan riêng
  // ====================================================================
};

/**
 * Lấy danh sách các loại Block đã đăng ký ở Phase 1
 * @returns {string[]}
 */
export function getRegisteredBlockTypes() {
  return Object.keys(BLOCK_REGISTRY);
}

/**
 * Tra cứu module Block theo step.type
 * @param {string} type
 */
export function resolveBlock(type) {
  return BLOCK_REGISTRY[type] || null;
}

/**
 * Mount một Block vào container theo chuẩn vòng đời 3 method
 * @param {string} type
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 * @returns {{ applyRemoteState: (state: any) => void, setInteractive: (enabled: boolean) => void, destroy: () => void }}
 */
export function mountBlock(type, container, config = {}, context = {}) {
  const blockMod = resolveBlock(type);
  if (!blockMod || typeof blockMod.mount !== 'function') {
    if (container) {
      container.innerHTML = `
        <div class="p-4 rounded-xl bg-warn-soft text-warn border border-hairline text-xs sm:text-sm">
          Loại block <code>${String(type || '')}</code> chưa được kích hoạt trong phiên bản hiện tại (dự kiến Phase 2).
        </div>
      `;
    }
    return {
      applyRemoteState() {},
      setInteractive() {},
      destroy() {
        if (container) container.innerHTML = '';
      }
    };
  }

  const instance = blockMod.mount(container, config, context);
  return {
    applyStep: typeof instance?.applyStep === 'function' ? instance.applyStep : null,
    replay: typeof instance?.replay === 'function' ? instance.replay : null,
    togglePause: typeof instance?.togglePause === 'function' ? instance.togglePause : null,
    applyRemoteState: typeof instance?.applyRemoteState === 'function' ? instance.applyRemoteState : () => {},
    setInteractive: typeof instance?.setInteractive === 'function' ? instance.setInteractive : () => {},
    destroy: typeof instance?.destroy === 'function' ? instance.destroy : () => {}
  };
}
