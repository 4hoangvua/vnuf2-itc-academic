// ====================================================================
// BLOCK: TRY_IT_SQL (THỰC HÀNH GÕ & CHẠY THỬ SQL THUẦN JS)
// ====================================================================

import { mountSqlWorkbench } from '../sqlWorkbench.js';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  const instance = mountSqlWorkbench(container, config, context, { isChallenge: false });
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
