// ====================================================================
// BLOCK: CHALLENGE_SQL (THỬ THÁCH SQL CHẤM KẾT QUẢ TỰ ĐỘNG NHẬN XU)
// ====================================================================

import { mountSqlWorkbench } from '../sqlWorkbench.js';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  const instance = mountSqlWorkbench(container, config, context, { isChallenge: true });
  return {
    applyRemoteState(state) {
      instance.applyRemoteState(state);
    },
    setInteractive(enabled) {
      instance.setInteractive(enabled);
    },
    destroy() {
      instance.destroy();
    }
  };
}
