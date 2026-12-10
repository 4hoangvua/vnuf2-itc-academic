// ====================================================================
// ACTION REGISTRY: PHÒNG LAB THỰC HÀNH TƯƠNG TÁC (VISUAL LAB)
// ====================================================================

import { getMemberVisualLab, getAdminVisualLab } from './loaders.js';

export const VISUAL_LAB_ACTIONS = {
  'open-member-session-lab': (el, ev, ds) =>
    getMemberVisualLab().then((m) => m.initMemberVisualLab(ds.lessonId)),
  'open-admin-session-lab': (el, ev, ds) =>
    getAdminVisualLab().then((a) => a.initAdminVisualLab(ds.lessonId)),
  'open-admin-lab-builder': (el, ev, ds) =>
    getAdminVisualLab().then((a) => a.openAdminLabBuilderModal(ds.lessonId)),
  'select-member-lab-lesson': (el, ev, ds) =>
    getMemberVisualLab().then((m) => m.initMemberVisualLab(ds.lessonId)),
  'select-admin-lab-lesson': (el, ev, ds) =>
    getAdminVisualLab().then((a) => a.initAdminVisualLab(ds.lessonId)),
  'filter-member-lab-topic': (el, ev, ds) =>
    getMemberVisualLab().then((m) => m.filterMemberLabCatalogTopic(ds.topic))
};
