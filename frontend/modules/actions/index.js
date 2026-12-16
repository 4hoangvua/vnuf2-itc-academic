// ====================================================================
// MODULAR ACTION REGISTRY BARREL (HỢP NHẤT BẢN ĐỒ SỰ KIỆN)
// ====================================================================

import { UI_ACTIONS, UI_CHANGE_ACTIONS, UI_FORM_ACTIONS, setDevBannerRenderer } from './uiActions.js';
import { MEMBER_ACTIONS, MEMBER_FORM_ACTIONS } from './memberActions.js';
import { ARENA_ACTIONS, ARENA_CHANGE_ACTIONS } from './arenaActions.js';
import { ADMIN_ACTIONS, ADMIN_CHANGE_ACTIONS, ADMIN_FORM_ACTIONS } from './adminActions.js';
import { VISUAL_LAB_ACTIONS } from './visualLabActions.js';
import { getMember, getAdmin, getGift } from './loaders.js';

export const CENTRAL_ACTION_MAP = {
  ...UI_ACTIONS,
  ...MEMBER_ACTIONS,
  ...ARENA_ACTIONS,
  ...ADMIN_ACTIONS,
  ...VISUAL_LAB_ACTIONS
};

export const CENTRAL_CHANGE_MAP = {
  ...UI_CHANGE_ACTIONS,
  ...ARENA_CHANGE_ACTIONS,
  ...ADMIN_CHANGE_ACTIONS
};

export const CENTRAL_FORM_MAP = {
  ...UI_FORM_ACTIONS,
  ...MEMBER_FORM_ACTIONS,
  ...ADMIN_FORM_ACTIONS
};

export { setDevBannerRenderer, getMember, getAdmin, getGift };
