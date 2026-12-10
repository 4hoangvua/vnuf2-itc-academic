// ====================================================================
// TẦNG 3: BLOCK REGISTRY & VÒNG ĐỜI CHUẨN (ON-DEMAND LAZY LOADING)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================
// Mọi Block export hàm mount(container, config, context) trả về đúng 3 method:
// - applyRemoteState(state)
// - setInteractive(enabled)
// - destroy()
// ====================================================================

const BLOCK_LOADERS = {
  concept: () => import('./blocks/conceptBlock.js'),
  flow_block: () => import('./blocks/flowBlock.js'),
  scene_canvas: () => import('./blocks/sceneCanvasBlock.js'),
  visual_web: () => import('./blocks/visualWebBlock.js'),
  puzzle_block: () => import('./blocks/puzzleBlock.js'),
  try_it_html: () => import('./blocks/tryItHtmlBlock.js'),
  challenge: () => import('./blocks/challengeBlock.js'),
  request_lab: () => import('./blocks/requestLabBlock.js'),
  flexbox_lab: () => import('./blocks/flexboxLabBlock.js'),
  try_it_sql: () => import('./blocks/tryItSqlBlock.js'),
  challenge_sql: () => import('./blocks/challengeSqlBlock.js'),
  visual_sql_filter: () => import('./blocks/visualSqlFilterBlock.js')

  // ====================================================================
  // PHASE 2 RESERVED BLOCKS (CHỜ MỞ RỘNG NẾU CẦN)
  // - visual_sql_join   : Mô phỏng ghép bảng JOIN trực quan riêng
  // ====================================================================
};

const BLOCK_CACHE = new Map();
const BLOCK_INFLIGHT = new Map();

/**
 * Lấy danh sách các loại Block đã đăng ký ở Phase 1
 * @returns {string[]}
 */
export function getRegisteredBlockTypes() {
  return Object.keys(BLOCK_LOADERS);
}

/**
 * Tải bất đồng bộ module Block theo nhu cầu (chỉ nạp khi bước học cần đến)
 * @param {string} type
 * @returns {Promise<any|null>}
 */
export async function ensureBlockLoaded(type) {
  if (!type || !BLOCK_LOADERS[type]) return null;
  if (BLOCK_CACHE.has(type)) return BLOCK_CACHE.get(type);
  if (BLOCK_INFLIGHT.has(type)) return BLOCK_INFLIGHT.get(type);

  const pending = BLOCK_LOADERS[type]()
    .then((mod) => {
      BLOCK_CACHE.set(type, mod);
      BLOCK_INFLIGHT.delete(type);
      return mod;
    })
    .catch((err) => {
      BLOCK_INFLIGHT.delete(type);
      throw err;
    });

  BLOCK_INFLIGHT.set(type, pending);
  return pending;
}

/**
 * Tra cứu module Block đã nạp trong cache theo step.type
 * @param {string} type
 */
export function resolveBlock(type) {
  return BLOCK_CACHE.get(type) || null;
}

function wrapBlockInstance(instance) {
  return {
    applyStep: typeof instance?.applyStep === 'function' ? instance.applyStep : null,
    replay: typeof instance?.replay === 'function' ? instance.replay : null,
    togglePause: typeof instance?.togglePause === 'function' ? instance.togglePause : null,
    applyRemoteState: typeof instance?.applyRemoteState === 'function' ? instance.applyRemoteState : () => {},
    setInteractive: typeof instance?.setInteractive === 'function' ? instance.setInteractive : () => {},
    destroy: typeof instance?.destroy === 'function' ? instance.destroy : () => {}
  };
}

/**
 * Mount một Block vào container theo chuẩn vòng đời 3 method.
 * Hỗ trợ lazy-load module theo nhu cầu mà vẫn giữ giao diện gọi đồng bộ.
 * @param {string} type
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 * @returns {{ applyRemoteState: (state: any) => void, setInteractive: (enabled: boolean) => void, destroy: () => void }}
 */
export function mountBlock(type, container, config = {}, context = {}) {
  if (!type || !BLOCK_LOADERS[type]) {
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
        if (container) container.replaceChildren();
      }
    };
  }

  const cachedMod = BLOCK_CACHE.get(type);
  if (cachedMod && typeof cachedMod.mount === 'function') {
    return wrapBlockInstance(cachedMod.mount(container, config, context));
  }

  let realInstance = null;
  let destroyed = false;
  let hasPendingRemoteState = false;
  let pendingRemoteState = null;
  let hasPendingInteractive = false;
  let pendingInteractive = true;
  let hasPendingStep = false;
  let pendingStep = null;

  if (container) {
    container.innerHTML = `
      <div class="p-6 flex flex-col items-center justify-center gap-2 text-ink-muted text-xs">
        <div class="w-40 h-3 bht-skeleton"></div>
        <div class="w-56 h-3 bht-skeleton"></div>
      </div>
    `;
  }

  ensureBlockLoaded(type)
    .then((blockMod) => {
      if (destroyed) return;
      if (!blockMod || typeof blockMod.mount !== 'function') return;
      realInstance = wrapBlockInstance(blockMod.mount(container, config, context));
      if (hasPendingInteractive) {
        realInstance.setInteractive(pendingInteractive);
      }
      if (hasPendingStep && typeof realInstance.applyStep === 'function') {
        realInstance.applyStep(pendingStep);
      }
      if (hasPendingRemoteState) {
        realInstance.applyRemoteState(pendingRemoteState);
      }
    })
    .catch((err) => {
      if (destroyed || !container) return;
      console.error(`[VisualLab] Không thể tải block "${type}":`, err);
      container.innerHTML = `
        <div class="p-4 rounded-xl bg-err-soft text-err border border-hairline text-xs sm:text-sm">
          Không thể tải mô-đun tương tác <code>${String(type)}</code>. Vui lòng thử tải lại trang.
        </div>
      `;
    });

  return {
    applyStep(stepCfg) {
      if (realInstance && typeof realInstance.applyStep === 'function') {
        realInstance.applyStep(stepCfg);
      } else {
        hasPendingStep = true;
        pendingStep = stepCfg;
      }
    },
    replay() {
      if (realInstance && typeof realInstance.replay === 'function') {
        realInstance.replay();
      }
    },
    togglePause() {
      if (realInstance && typeof realInstance.togglePause === 'function') {
        return realInstance.togglePause();
      }
      return undefined;
    },
    applyRemoteState(state) {
      if (realInstance) {
        realInstance.applyRemoteState(state);
      } else {
        hasPendingRemoteState = true;
        pendingRemoteState = state;
      }
    },
    setInteractive(enabled) {
      if (realInstance) {
        realInstance.setInteractive(enabled);
      } else {
        hasPendingInteractive = true;
        pendingInteractive = enabled;
      }
    },
    destroy() {
      destroyed = true;
      if (realInstance) {
        try { realInstance.destroy(); } catch (_) {}
        realInstance = null;
      } else if (container) {
        container.replaceChildren();
      }
    }
  };
}
