// ====================================================================
// ACTION REGISTRY: CỔNG THÀNH VIÊN (MEMBER, QUIZ & GIFT 20/10)
// ====================================================================

import { showToast } from '../ui.js';
import { getMember, getMemberQuiz, getGift, getBirthdayLive, getMemberComics } from './loaders.js';

export const MEMBER_ACTIONS = {
  'refresh-member-data': () => getMember().then(m => m.refreshMemberData()),
  'switch-member-tab': (el, ev, ds) => getMember().then(m => m.switchMemberTab(ds.tab || ds.id)),
  'quick-attendance': () => getMember().then(m => m.handleQuickAttendance()),
  'open-member-session-detail': (el, ev, ds) => getMember().then(m => m.openMemberSessionDetail(ds.id)),
  'back-to-member-sessions': () => getMember().then(m => m.backToMemberSessionsList()),
  'switch-member-session-subtab': (el, ev, ds) => getMember().then(m => m.switchMemberSessionSubTab(ds.tab || ds.id)),
  'checkin-from-detail': () => getMember().then(m => m.handleCheckInFromDetail()),
  'open-submit-modal': (el, ev, ds) => getMember().then(m => m.openSubmitModal(ds.id)),
  'close-submit-modal': () => getMember().then(m => m.closeSubmitModal()),
  'remove-selected-file': (el, ev, ds) => getMember().then(m => m.removeSelectedFile(Number(ds.index))),
  'submit-assignment': (el, ev) => {
    const form = el.tagName === 'FORM' ? el : el.closest('form');
    if (form && typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    } else if (form) {
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  },
  'trigger-file-select': (el, ev) => {
    if (ev && ev.target && ev.target.id === 'file-upload-input') return;
    const input = document.getElementById('file-upload-input');
    if (input) input.click();
  },
  'set-session-view-mode': (el, ev, ds) => getMember().then(m => m.setMemberSessionViewMode(ds.mode)),
  'claim-weekly-quests': (el) => getMember().then(m => m.handleClaimWeeklyQuests(el)),
  'toggle-member-notifications': () => getMember().then(m => m.toggleMemberNotificationsPopover()),
  'mark-all-notifications-read': () => getMember().then(m => m.markAllMemberNotificationsRead()),
  'set-member-notif-filter': (el, ev, ds) => getMember().then(m => m.setMemberNotifFilter(ds.filter)),
  'load-more-member-notifications': () => getMember().then(m => m.loadMoreMemberNotifications()),
  'click-member-notification': (el, ev, ds) => getMember().then(m => m.handleClickMemberNotification(ds)),
  'open-privilege-shop': () => getGift().then(g => g.openPrivilegeShopModal()),
  'close-privilege-shop': () => getGift().then(g => g.closePrivilegeShopModal()),
  'redeem-coins-privilege': (el, ev, ds) => getGift().then(g => g.handleRedeemCoinsPrivilege(ds.giftId, ds.cost)),
  'view-member-session-detail': (el, ev, ds) => getMember().then(m => m.openMemberSessionDetail(ds.id)),
  'filter-sessions-category': (el, ev, ds) => getMember().then(m => m.filterSessionsByCategory(ds.category || ds.cat)),
  'filter-docs-category': (el, ev, ds) => getMember().then(m => m.filterDocsByCategory(ds.category || ds.cat)),
  'open-quick-pin-modal': (el, ev, ds) => getMember().then(m => m.openQuickPinModal(ds.id)),
  'close-quick-pin-modal': () => getMember().then(m => m.closeQuickPinModal()),
  'open-quick-absence-modal': (el, ev, ds) => getMember().then(m => m.openQuickAbsenceModal(ds.id)),
  'close-quick-absence-modal': () => getMember().then(m => m.closeQuickAbsenceModal()),
  'cancel-absence-request': (el, ev, ds) => getMember().then(m => m.handleCancelAbsenceRequest(ds.id)),
  'filter-member-audit': (el, ev, ds) => getMember().then(m => m.filterMemberAuditTable(ds.filter)),
  'scroll-to-member-audit': () => {
    const el = document.getElementById('member-attendance-audit-tbody');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  'show-drl-notice': () => {
    showToast('Điểm Rèn Luyện học kỳ sẽ được Ban Học Thuật tổng kết và công bố chính thức vào cuối kỳ.', 'info');
  },
  'start-member-quiz': (el, ev, ds) => getMemberQuiz().then(m => m.handleStartMemberQuiz(ds.sessionId, ds.quizId)),
  'start-official-quiz': (el, ev, ds) => getMemberQuiz().then(m => m.handleStartOfficialQuiz(ds.sessionId, ds.quizId)),
  'start-practice-quiz': (el, ev, ds) => getMemberQuiz().then(m => m.handleStartPracticeQuiz(ds.sessionId, ds.quizId)),
  'open-quiz-review-drawer': () => getMemberQuiz().then(m => m.handleOpenQuizReviewDrawer()),
  'select-quiz-option': (el, ev, ds) => getMemberQuiz().then(m => m.handleSelectQuizOption(ds.questionId, ds.optionIndex)),
  'submit-member-quiz': (el, ev, ds) => getMemberQuiz().then(m => m.handleSubmitMemberQuiz(ds.sessionId, ds.quizId, el)),
  'retake-member-quiz': (el, ev, ds) => getMemberQuiz().then(m => m.handleRetakeMemberQuiz(ds.sessionId, ds.quizId)),
  'prev-quiz-question': () => getMemberQuiz().then(m => m.handlePrevQuizQuestion()),
  'next-quiz-question': () => getMemberQuiz().then(m => m.handleNextQuizQuestion()),
  'jump-quiz-question': (el, ev, ds) => getMemberQuiz().then(m => m.handleJumpQuizQuestion(ds.index)),
  'toggle-quiz-auto-next': (el, ev) => getMemberQuiz().then(m => m.handleToggleQuizAutoNext(ev)),
  'toggle-quiz-bookmark': (el, ev, ds) => getMemberQuiz().then(m => m.handleToggleQuizBookmark(ds.questionId)),
  'switch-quiz-pool': (el, ev, ds) => getMemberQuiz().then(m => m.handleSwitchQuizPool(ds.pool)),
  'clear-wrong-history': () => getMemberQuiz().then(m => m.handleClearWrongHistory()),
  'open-quiz-grid-modal': () => getMemberQuiz().then(m => m.handleOpenQuizGridModal()),
  'close-quiz-grid-modal': () => getMemberQuiz().then(m => m.handleCloseQuizGridModal()),
  'exit-taking-quiz': () => getMemberQuiz().then(m => m.handleExitTakingQuiz()),
  'open-gift-modal': (el, ev) => {
    getGift().then(g => g.triggerClickBlossom(el, ev)).catch(() => {});
    getMember().then(m => m.handleOpenGiftModal());
  },
  'close-gift-modal': () => getMember().then(m => m.handleCloseGiftModal()),
  'copy-gift-code': (el, ev, ds) => {
    getMember().then(m => {
      m.triggerClickBlossom(el, ev);
      m.handleCopyGiftCode(ds.code, ds.fullShare);
    });
  },
  'random-male-wish': (el, ev) => {
    getMember().then(m => {
      getGift().then(g => g.triggerClickBlossom(el, ev)).catch(() => {});
      m.handleRandomMaleWish();
    });
  },
  'shuffle-2010-wish': (el, ev) => {
    getMember().then(m => {
      getGift().then(g => g.triggerClickBlossom(el, ev)).catch(() => {});
      m.handleShuffle2010Wish();
    });
  },
  'reset-gift-2010': () => getMember().then(m => m.handleResetGift()),
  'preview-gift-2010': (el, ev, ds) => getMember().then(m => m.handlePreviewGift(ds.giftId)),
  'apply-quiz-bonus-voucher': (el, ev, ds) => getMemberQuiz().then(m => m.handleApplyQuizBonusVoucher(ds.sessionId, ds.giftCode)),
  'replay-gift-unboxing': (el, ev) => {
    getMember().then(m => {
      getGift().then(g => g.triggerClickBlossom(el, ev)).catch(() => {});
      m.handleReplayGiftUnboxing();
    });
  },
  'skip-gift-shuffle': () => getMember().then(m => m.handleSkipGiftShuffle()),

  // --- PHÒNG NGHI THỨC SINH NHẬT CLB 25/12 (BIRTHDAY LIVE ROOM) ---
  'open-birthday-live': () => getBirthdayLive().then(m => m.openBirthdayLiveRoom()),
  'close-birthday-live': () => getBirthdayLive().then(m => m.closeBirthdayLiveRoom()),
  'birthday-refresh-room': (el) => getBirthdayLive().then(m => m.refreshBirthdayLiveRoom(el)),
  'birthday-toggle-sound': () => getBirthdayLive().then(m => m.toggleBirthdaySound()),
  'birthday-set-cake-mode': (el, ev, ds) => getBirthdayLive().then(m => m.setBirthdayCakeMode(ds.mode)),
  'select-birthday-candle-color': (el, ev, ds) => getBirthdayLive().then(m => m.selectBirthdayCandleColor(ds.color)),
  'open-birthday-envelope': (el, ev, ds) => getBirthdayLive().then(m => m.openBirthdayEnvelope(ds.mssv)),
  'close-birthday-envelope': () => getBirthdayLive().then(m => m.closeBirthdayEnvelope()),
  'light-birthday-candle': (el) => getBirthdayLive().then(m => m.handleLightBirthdayCandle(el)),
  'birthday-quick-plant-wish': (el) => getBirthdayLive().then(m => m.handleQuickPlantWish(el)),
  'birthday-blow-candle': (el) => getBirthdayLive().then(m => m.handleBlowBirthdayCandle(el)),
  'select-secret-wish-preset': (el, ev, ds) => getBirthdayLive().then(m => m.selectSecretWishPreset(ds.wish)),
  'claim-birthday-live-reward': (el) => getBirthdayLive().then(m => m.handleClaimBirthdayLiveReward(el)),
  'birthday-send-applause': (el) => getBirthdayLive().then(m => m.handleSendBirthdayApplause(el)),
  'dismiss-birthday-spotlight-pop': () => getBirthdayLive().then(m => m.dismissBirthdaySpotlightPop()),
  'toggle-birthday-spotlight-minimize': () => getBirthdayLive().then(m => m.toggleBirthdaySpotlightMinimize()),
  'birthday-open-candle-wave': () => getBirthdayLive().then(m => m.openBirthdayCandleWave()),
  'birthday-close-candle-wave': () => getBirthdayLive().then(m => m.closeBirthdayCandleWave()),
  'birthday-download-keepsake': (el) => getBirthdayLive().then(m => m.handleDownloadBirthdayKeepsake(el)),
  'open-birthday-guest-modal': () => getBirthdayLive().then(m => m.openBirthdayGuestModal()),
  'close-birthday-guest-modal': () => getBirthdayLive().then(m => m.closeBirthdayGuestModal()),
  'back-guest-invite-step': () => getBirthdayLive().then(m => m.backGuestInviteStep()),

  // --- TRUYỆN TRANH HỌC THUẬT (MEMBER COMICS) ---
  'filter-comics-topic': (el, ev, ds) => getMemberComics().then(m => m.filterMemberComicsByTopic(ds.topic)),
  'open-comic-series': (el, ev, ds) => getMemberComics().then(m => m.openMemberComicSeries(ds.id)),
  'back-to-comics-list': () => getMemberComics().then(m => m.backToMemberComicsList()),
  'open-comic-chapter': (el, ev, ds) => getMemberComics().then(m => m.openMemberComicChapter(ds.id))
};

export const MEMBER_FORM_ACTIONS = {
  'submit-assignment': (form, ev) => getMember().then(m => m.handleUploadSubmission(ev)),
  'quick-attendance': (form, ev) => getMember().then(m => m.handleQuickAttendance(ev)),
  'checkin-from-detail': (form, ev) => getMember().then(m => m.handleCheckInFromDetail(ev)),
  'submit-quick-pin-modal': (form, ev) => getMember().then(m => m.handleSubmitQuickPinModal(ev)),
  'submit-quick-absence-modal': (form, ev) => getMember().then(m => m.handleSubmitQuickAbsenceModal(ev)),
  'submit-birthday-wish': (form, ev) => getBirthdayLive().then(m => m.handleSubmitBirthdayWish(form, ev)),
  'submit-guest-invite-code': (form) => getBirthdayLive().then(m => m.handleVerifyGuestInviteForm(form)),
  'confirm-walkin-guest-profile': (form) => getBirthdayLive().then(m => m.handleConfirmWalkinGuestForm(form))
};
