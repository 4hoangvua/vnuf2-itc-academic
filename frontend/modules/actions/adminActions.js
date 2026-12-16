// ====================================================================
// ACTION REGISTRY: CỔNG QUẢN TRỊ VIÊN (ADMIN PORTAL & PROJECTOR)
// ====================================================================

import { getAdmin, getAdminCampaigns, getAdminQuiz, getProjector, getBirthdayProjector, getAdminComics } from './loaders.js';

export const ADMIN_ACTIONS = {
  'refresh-admin-data': () => getAdmin().then(a => a.refreshAdminData()),
  'switch-admin-tab': (el, ev, ds) => getAdmin().then(a => a.switchAdminTab(ds.tab || ds.id)),
  'switch-admin-campaign': (el, ev, ds) => getAdminCampaigns().then(a => a.handleSwitchAdminCampaign(ds.campaignId, el)),
  'select-admin-campaign': (el, ev, ds) => getAdminCampaigns().then(a => a.handleSelectAdminCampaign(ds.campaignId, el)),
  'save-campaign-schedule': (el, ev, ds) => getAdminCampaigns().then(a => a.handleSaveCampaignSchedule(ds.campaignId, el)),
  'switch-admin-campaign-subtab': (el, ev, ds) => getAdminCampaigns().then(a => a.handleSwitchAdminCampaignSubTab(ds.subtab)),
  'filter-admin-gifts': (el, ev, ds) => getAdminCampaigns().then(a => a.handleFilterAdminGifts(ds.status)),
  'save-privilege-box-config': (el) => getAdminCampaigns().then(a => a.handleSavePrivilegeBoxConfig(el)),
  'admin-update-gift-status': (el, ev, ds) => getAdminCampaigns().then(a => a.handleAdminUpdateGiftStatus({ id: ds.id, claimCode: ds.claimCode, status: ds.status }, el)),
  'admin-grant-member-gift': (el) => getAdminCampaigns().then(a => a.handleAdminGrantMemberGift(el)),
  'insert-campaign-email-tag': (el, ev, ds) => getAdminCampaigns().then(a => a.handleInsertCampaignEmailTag(ds.tag)),
  'update-campaign-email-preview': () => getAdminCampaigns().then(a => a.handleUpdateCampaignEmailPreview()),
  'toggle-campaign-recipient-checkbox': (el) => getAdminCampaigns().then(a => a.handleToggleCampaignRecipientCheckbox(el.dataset.mssv, el.checked)),
  'toggle-campaign-select-all': (el) => getAdminCampaigns().then(a => a.handleToggleCampaignSelectAll(el.checked)),
  'campaign-select-all-recipients': () => getAdminCampaigns().then(a => a.handleSelectAllCampaignRecipients()),
  'campaign-deselect-all-recipients': () => getAdminCampaigns().then(a => a.handleDeselectAllCampaignRecipients()),
  'dispatch-campaign-bulk-email': (el, ev, ds) => getAdminCampaigns().then(a => a.handleDispatchCampaignBulkEmail(ds.campaignId, el)),
  'filter-submission-status': (el, ev, ds) => getAdmin().then(a => a.setSubmissionStatusFilter(ds.status || ds.id)),
  'review-submission': (el, ev, ds) => getAdmin().then(a => a.handleReviewSubmission(ds.id, ds.status, el)),
  'open-review-drawer': (el, ev, ds) => getAdmin().then(a => a.openReviewDrawer(ds.id)),
  'close-review-drawer': () => getAdmin().then(a => a.closeReviewDrawer()),
  'drawer-review-submit': (el, ev, ds) => getAdmin().then(a => a.handleDrawerReviewSubmit(ds.status, el)),
  'apply-bonus-10pt-feedback': () => getAdmin().then(a => a.handleApplyBonusFeedback()),
  'toggle-task-status': (el, ev, ds) => getAdmin().then(a => a.handleToggleTaskStatus(ds.id, ds.status)),
  'reset-member-email': (el, ev, ds) => getAdmin().then(a => a.handleResetMemberEmail(ds.id)),
  'toggle-member-status': (el, ev, ds) => getAdmin().then(a => a.handleToggleMemberStatus(ds.id, ds.status)),
  'open-create-task-modal': (el, ev, ds) => getAdmin().then(a => a.openCreateTaskModal(ds.id)),
  'open-create-task-for-session': (el, ev, ds) => getAdmin().then(a => a.openCreateTaskForSession(ds.id)),
  'close-create-task-modal': () => getAdmin().then(a => a.closeCreateTaskModal()),
  'open-add-member-modal': () => getAdmin().then(a => a.openAddMemberModal()),
  'close-add-member-modal': () => getAdmin().then(a => a.closeAddMemberModal()),
  'open-create-attendance-modal': () => getAdmin().then(a => a.openCreateAttendanceModal()),
  'close-create-attendance-modal': () => getAdmin().then(a => a.closeCreateAttendanceModal()),
  'generate-random-pin': () => getAdmin().then(a => a.generateRandomPin()),
  'open-admin-session-detail': (el, ev, ds) => getAdmin().then(a => a.openAdminSessionDetail(ds.id)),
  'back-to-admin-sessions': () => getAdmin().then(a => a.backToAdminSessionsList()),
  'switch-admin-session-subtab': (el, ev, ds) => getAdmin().then(a => a.switchAdminSessionSubTab(ds.tab || ds.id)),
  'open-admin-pin-modal': (el, ev, ds) => getAdmin().then(a => a.openAdminPinModal(ds.id)),
  'close-admin-pin-modal': () => getAdmin().then(a => a.closeAdminPinModal()),
  'toggle-pin-from-detail': () => getAdmin().then(a => a.handleTogglePinFromDetail()),
  'regenerate-pin-in-detail': () => getAdmin().then(a => a.handleRegeneratePinInDetail()),
  'update-session-info-in-detail': () => getAdmin().then(a => a.handleUpdateSessionInfoInDetail()),
  'save-task-in-detail': () => getAdmin().then(a => a.handleSaveTaskInDetail()),
  'open-projector-from-detail': () => getAdmin().then(a => a.handleOpenProjectorFromDetail()),
  'filter-submissions-for-session': (el, ev, ds) => getAdmin().then(a => a.filterAndSwitchToSubmissions(ds.id)),
  'admin-review-absence': (el, ev, ds) => getAdmin().then(a => a.handleAdminReviewAbsence(ds.id, ds.status)),
  'open-admin-review-absence-modal': (el, ev, ds) => getAdmin().then(a => a.openAdminReviewAbsenceModal(ds.id)),
  'close-admin-review-absence-modal': () => getAdmin().then(a => a.closeAdminReviewAbsenceModal()),
  'submit-admin-review-absence-modal': (el, ev, ds) => getAdmin().then(a => a.handleSubmitAdminReviewAbsenceModal(ds.status)),

  // --- CHUYỂN ĐỔI CHẾ ĐỘ XEM ADMIN <-> MEMBER (PREVIEW MODE) ---
  'switch-to-member-view': () => getAdmin().then(a => a.switchToMemberView()),
  'return-to-admin-view': () => getAdmin().then(a => a.returnToAdminView()),
  'view-as-member': (el, ev, ds) => getAdmin().then(a => a.switchToMemberView(ds.id)),

  // --- QUẢN TRỊ SỬA / XÓA (ADMIN CRUD ACTIONS) ---
  'open-edit-session-modal': (el, ev, ds) => getAdmin().then(a => a.openEditAttendanceModal(ds.id)),
  'close-edit-attendance-modal': () => getAdmin().then(a => a.closeEditAttendanceModal()),
  'regen-create-att-pin': () => {
    const pinInput = document.getElementById('att-input-pin');
    if (pinInput) pinInput.value = String(Math.floor(100000 + Math.random() * 900000));
  },
  'regen-edit-att-pin': () => {
    const pinInput = document.getElementById('edit-att-pin');
    if (pinInput) pinInput.value = String(Math.floor(100000 + Math.random() * 900000));
  },
  'delete-session-from-detail': () => getAdmin().then(a => a.handleDeleteSessionFromDetail()),
  'delete-attendance-session': (el, ev, ds) => getAdmin().then(a => a.handleDeleteAttendanceSession(ds.id)),
  'open-edit-task-modal': (el, ev, ds) => getAdmin().then(a => a.openEditTaskModal(ds.id)),
  'close-edit-task-modal': () => getAdmin().then(a => a.closeEditTaskModal()),
  'delete-task': (el, ev, ds) => getAdmin().then(a => a.handleDeleteTask(ds.id)),
  'open-create-doc-modal': () => getAdmin().then(a => a.openCreateDocModal()),
  'open-edit-doc-modal': (el, ev, ds) => getAdmin().then(a => a.openEditDocModal(ds.id)),
  'close-edit-doc-modal': () => getAdmin().then(a => a.closeEditDocModal()),
  'delete-doc': (el, ev, ds) => getAdmin().then(a => a.handleDeleteDocument(ds.id)),
  'filter-admin-docs': (el, ev, ds) => getAdmin().then(a => a.handleFilterAdminDocs(ds.cat || ds.category)),
  'filter-admin-attendance': (el, ev, ds) => getAdmin().then(a => a.handleFilterAdminAttendance(ds.cat || ds.category)),

  // --- TRẮC NGHIỆM ADMIN (ADMIN QUIZ ACTIONS) ---
  'toggle-admin-quiz-status': (el, ev, ds) => getAdminQuiz().then(a => a.handleToggleAdminQuizStatus(ds.sessionId, ds.quizId, ds.status)),
  'open-create-quiz-modal': (el, ev, ds) => getAdminQuiz().then(a => a.handleOpenCreateQuizModal(ds.sessionId)),
  'open-edit-quiz-modal': (el, ev, ds) => getAdminQuiz().then(a => a.handleOpenEditQuizModal(ds.sessionId, ds.quizId)),
  'close-edit-quiz-modal': () => getAdminQuiz().then(a => a.handleCloseEditQuizModal()),
  'insert-quiz-template-sample': () => getAdminQuiz().then(a => a.handleInsertQuizTemplateSample()),
  'delete-admin-quiz': (el, ev, ds) => getAdminQuiz().then(a => a.handleDeleteAdminQuiz(ds.sessionId, ds.quizId)),
  'reset-member-quiz-submission': (el, ev, ds) => getAdminQuiz().then(a => a.handleResetMemberQuizSubmission(ds.sessionId, ds.quizId, ds.mssv)),
  'reset-all-quiz-submissions': (el, ev, ds) => getAdminQuiz().then(a => a.handleResetAllQuizSubmissions(ds.sessionId, ds.quizId)),

  // --- MÁY CHIẾU PIN (PROJECTOR MODE) ---
  'open-projector-mode': (el, ev, ds) => getProjector().then(p => p.openProjectorMode(ds.id)),
  'close-projector-mode': () => getProjector().then(p => p.closeProjectorMode()),
  'refresh-projector-count': () => getProjector().then(p => p.refreshProjectorCount()),

  // --- MÀN CHIẾU & ĐIỀU KHIỂN PHÒNG NGHI THỨC SINH NHẬT 25/12 ---
  'toggle-birthday-live-room': (el) => getBirthdayProjector().then(p => p.toggleBirthdayLiveRoom(el)),
  'reset-birthday-live-room': (el) => getBirthdayProjector().then(p => p.resetBirthdayLiveRoom(el)),
  'open-birthday-projector': () => getBirthdayProjector().then(p => p.openBirthdayProjector()),
  'close-birthday-projector': () => getBirthdayProjector().then(p => p.closeBirthdayProjector()),
  'projector-set-phase': (el, ev, ds) => getBirthdayProjector().then(p => p.setBirthdayProjectorPhase(ds.phase, el)),
  'projector-hide-wish': (el, ev, ds) => getBirthdayProjector().then(p => p.handleProjectorToggleHideWish(ds.id, el)),
  'projector-wish-prev': () => getBirthdayProjector().then(p => p.stepProjectorWishWall(-1)),
  'projector-wish-next': () => getBirthdayProjector().then(p => p.stepProjectorWishWall(1)),
  'projector-copy-birthday-link': (el) => getBirthdayProjector().then(p => p.copyBirthdayJoinLink(el)),
  'projector-birthday-toggle-sound': () => getBirthdayProjector().then(p => p.toggleProjectorSound()),
  'projector-toggle-qr-zoom': () => getBirthdayProjector().then(p => p.toggleProjectorQrZoom()),
  'projector-toggle-wall': () => getBirthdayProjector().then(p => p.toggleProjectorWall()),
  'projector-toggle-3d': () => getBirthdayProjector().then(p => p.toggleProjector3DMode()),
  'projector-set-cam': (el, ev, ds) => getBirthdayProjector().then(p => p.setProjectorCameraPreset(ds.preset)),
  'projector-toggle-auto-read': () => getBirthdayProjector().then(p => p.toggleProjectorAutoRead()),
  'projector-spotlight-wish': (el, ev, ds) => getBirthdayProjector().then(p => p.spotlightProjectorWish(ds.mssv)),
  'projector-prev-spotlight': () => getBirthdayProjector().then(p => p.prevProjectorSpotlight()),
  'projector-next-spotlight': () => getBirthdayProjector().then(p => p.nextProjectorSpotlight()),
  'projector-close-spotlight': () => getBirthdayProjector().then(p => p.closeProjectorSpotlight()),
  'projector-replay-reel': () => getBirthdayProjector().then(p => p.replayProjectorReel()),
  'projector-close-reel': () => getBirthdayProjector().then(p => p.closeProjectorReel()),
  'projector-toggle-dry-run': () => getBirthdayProjector().then(p => p.toggleProjectorDryRun()),
  'projector-toggle-gallery': () => getBirthdayProjector().then(p => p.toggleProjectorGalleryModal()),
  'projector-gallery-move': (el, ev, ds) => getBirthdayProjector().then(p => p.moveProjectorGalleryPhoto(ds.id, ds.dir)),
  'projector-gallery-delete': (el, ev, ds) => getBirthdayProjector().then(p => p.deleteProjectorGalleryPhoto(ds.id)),
  'projector-gallery-reset': () => getBirthdayProjector().then(p => p.resetProjectorGalleryToDefault()),
  'projector-export-poster': (el) => getBirthdayProjector().then(p => p.exportProjectorPosterPng(el)),
  'admin-copy-guest-invite': (el, ev, ds) => getAdminCampaigns().then(m => m.handleAdminCopyGuestInviteLink(ds.code)),
  'admin-qr-guest-invite': (el, ev, ds) => getAdminCampaigns().then(m => m.handleAdminShowGuestInviteQr(ds.code, ds.name, ds.title)),
  'admin-regen-guest-invite': (el, ev, ds) => getAdminCampaigns().then(m => m.handleAdminRegenerateGuestInvite(ds.id, el)),
  'admin-revoke-guest-invite': (el, ev, ds) => getAdminCampaigns().then(m => m.handleAdminToggleRevokeGuestInvite(ds.id, el)),
  'admin-delete-guest-invite': (el, ev, ds) => getAdminCampaigns().then(m => m.handleAdminDeleteGuestInvite(ds.id, el)),
  'close-admin-guest-qr-modal': () => getAdminCampaigns().then(m => m.closeAdminGuestQrModal()),

  // --- QUẢN TRỊ TRUYỆN TRANH HỌC THUẬT (ADMIN COMICS) ---
  'admin-refresh-comics': () => getAdminComics().then(m => m.initAdminComicsTab(true)),
  'admin-select-comic-series': (el, ev, ds) => getAdminComics().then(m => m.adminSelectComicSeries(ds.id)),
  'admin-open-series-modal': (el, ev, ds) => getAdminComics().then(m => m.adminOpenSeriesModal(ds.id || null)),
  'admin-close-series-modal': () => getAdminComics().then(m => m.adminCloseSeriesModal()),
  'admin-delete-comic-series': (el, ev, ds) => getAdminComics().then(m => m.adminDeleteComicSeries(ds.id)),
  'admin-open-chapter-modal': (el, ev, ds) => getAdminComics().then(m => m.adminOpenChapterModal(ds.id || null, ds.seriesId || null)),
  'admin-close-chapter-modal': () => getAdminComics().then(m => m.adminCloseChapterModal()),
  'admin-switch-comic-source': (el, ev, ds) => getAdminComics().then(m => m.adminSwitchChapterSourceType(ds.sourceType)),
  'admin-scan-comic-folder': () => getAdminComics().then(m => m.adminScanComicDriveFolder()),
  'admin-delete-comic-chapter': (el, ev, ds) => getAdminComics().then(m => m.adminDeleteComicChapter(ds.id)),
  'admin-preview-comic-chapter': (el, ev, ds) => getAdminComics().then(m => m.adminPreviewComicChapter(ds.id)),
  'admin-open-root-sync-modal': () => getAdminComics().then(m => m.adminOpenRootSyncModal()),
  'admin-close-root-sync-modal': () => getAdminComics().then(m => m.adminCloseRootSyncModal()),
  'admin-scan-comic-root': () => getAdminComics().then(m => m.adminScanComicRoot()),
  'admin-toggle-comic-stats': () => getAdminComics().then(m => m.adminToggleComicStats()),
  'admin-comic-pick-r2-files': () => getAdminComics().then(m => m.adminPickComicR2Files()),
  'admin-comic-optimize-drive-r2': () => getAdminComics().then(m => m.adminOptimizeDriveToR2())
};

export const ADMIN_CHANGE_ACTIONS = {
  'admin-comic-r2-files-change': (el) => getAdminComics().then(m => m.adminHandleComicR2FilesChange(el))
};

export const ADMIN_FORM_ACTIONS = {
  'create-attendance-session': (form, ev) => getAdmin().then(a => a.handleCreateAttendanceSession(ev)),
  'update-attendance-session': (form, ev) => getAdmin().then(a => a.handleUpdateAttendanceSession(ev)),
  'create-task': (form, ev) => getAdmin().then(a => a.handleCreateTask(ev)),
  'update-task': (form, ev) => getAdmin().then(a => a.handleUpdateTask(ev)),
  'add-member': (form, ev) => getAdmin().then(a => a.handleAddMember(ev)),
  'save-document': (form, ev) => getAdmin().then(a => a.handleSaveDocument(ev)),
  'submit-edit-quiz': (form, ev) => getAdminQuiz().then(a => a.handleSubmitEditQuizForm(ev)),
  'submit-admin-manual-checkin': (form, ev) => getAdmin().then(a => a.handleAdminManualCheckIn(ev)),
  'admin-create-guest-invite': (form, ev) => getAdminCampaigns().then(m => m.handleAdminCreateGuestInvite(form, ev)),
  'admin-save-comic-series': (form, ev) => getAdminComics().then(m => m.handleSaveComicSeries(ev)),
  'admin-save-comic-chapter': (form, ev) => getAdminComics().then(m => m.handleSaveComicChapter(ev)),
  'admin-confirm-root-sync': (form, ev) => getAdminComics().then(m => m.handleConfirmComicRootSync(ev))
};
