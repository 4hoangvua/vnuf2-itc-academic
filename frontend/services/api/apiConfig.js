// ====================================================================
// CẤU HÌNH API VÀ SUPABASE POSTGRESQL (API CONFIGURATION)
// Ban Học Thuật - CLB Tin Học VNUF2
// ====================================================================

export const API_CONFIG = {
  // Điền URL Web App Google Apps Script (/exec)
  DEFAULT_GAS_URL: 'https://script.google.com/macros/s/AKfycbzB-DN-C69l5NQGq64vTRu5UealZEKcuZeELO7cDe3Dhc9yhVco4y7AqRQpQukd7j7H/exec',

  // Tự động kích hoạt Mock Mode trên localhost/file:// khi chưa cấu hình URL
  AUTO_MOCK_ON_LOCALHOST: false,

  // Thời gian sống tối đa của Cache Stale-While-Revalidate (10 phút)
  CACHE_TTL_MS: 10 * 60 * 1000,

  // Thời gian dữ liệu được xem là tươi mới (20 giây, kết hợp Realtime Sync & MUTATION_INVALIDATION_MAP)
  STALE_TIME_MS: 20000,

  // Số lần thử lại tối đa khi gặp sự cố mạng hoặc LOCK_TIMEOUT
  MAX_RETRIES: 4,

  // Thời gian chờ gốc (Base Delay) cho Exponential Backoff (mili-giây)
  BASE_RETRY_DELAY_MS: 600,

  // Danh sách các Action được áp dụng Cache tức thì (Read-heavy Queries)
  CACHEABLE_ACTIONS: [
    'getAllTasks',
    'getAllMembers',
    'getAttendanceSessions',
    'getAllDocuments',
    'getAllSubmissions',
    'getMemberSubmissions',
    'getQuizBySession',
    'getMemberQuizProfile',
    'getPersonalQuizPool',
    'getAppInitData',
    'getAllCampaigns',
    'getAbsenceRequestsBySession',
    'getMemberAbsenceRequests',
    'getAllAbsenceRequests',
    'getSessionAttendees',
    'getMemberGifts',
    'getCoinTransactions',
    'getPrivilegeBoxConfig',
    'getMemberAnnouncements',
    'getMemberNotificationReads',
    'getActiveCampaign',
    'getMemberArenaRooms',
    'getVisualLabProgress',
    'getLabProblems',
    'getLabSubmissions',
    'getBirthdayWishes'
  ]
};

/**
 * CẤU HÌNH CƠ SỞ DỮ LIỆU KÉP SUPABASE POSTGRESQL (DUAL-DATABASE CONFIG)
 * Ưu tiên đọc siêu tốc (TTFB < 100ms) qua anon key và tự động Fallback về GAS khi mất kết nối.
 */
export const SUPABASE_CONFIG = {
  DEFAULT_URL: 'https://bsvjxeftapedmkfctqtc.supabase.co',
  DEFAULT_ANON_KEY: 'sb_publishable_uO_aUdqPEJmVu3lD_JNJEw_2b-K_Xsq',
  CDN_URL: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm',

  // Các Action được phân luồng đọc siêu tốc từ Supabase
  READ_ACTIONS: [
    'getAttendanceSessions',
    'getAllTasks',
    'getAllDocuments',
    'getMemberSubmissions',
    'getAllSubmissions',
    'getMemberAbsenceRequests',
    'getAbsenceRequestsBySession',
    'getAllAbsenceRequests',
    'getAllMembers',
    'getMemberQuizProfile',
    'getQuizBySession',
    'getQuizResultsBySession',
    'getAllCampaigns',
    'getActiveCampaign',
    'getSessionAttendees',
    'getMemberGifts',
    'getCoinTransactions',
    'getPersonalQuizPool',
    'getAppInitData',
    'getPrivilegeBoxConfig',
    'getMemberAnnouncements',
    'getMemberNotificationReads',
    'getArenaRoomState',
    'getMemberArenaRooms',
    'getArenaQuestionAnswers',
    'lookupLoginMember',
    'getVisualLabProgress',
    'getLabProblems',
    'getLabSubmissions',
    'getBirthdayWishes',
    'getBirthdayLiveState'
  ],

  // Danh sách các Action tiện ích đặc thù Google (CHỈ 4 nhóm: OTP Gmail, Drive, Gửi mail chiến dịch, Cold Backup)
  GAS_UTILITY_ACTIONS: [
    'ping',
    'requestLoginOtp',
    'verifyLoginOtp',
    'getAuthStatus',
    'logoutUser',
    'sendEventBulkEmail',
    'createAttendanceSessionDriveFolders',
    'exportAllSheetsData'
  ],

  // Các Action ghi trực tiếp Supabase PostgreSQL (Single Source of Truth cho 100% CRUD Mutations - KHÔNG fallback sang GAS)
  WRITE_ACTIONS: [
    'createAttendanceSession',
    'updateAttendanceSession',
    'deleteAttendanceSession',
    'toggleAttendanceSession',
    'updateAttendanceTopic',
    'checkInAttendance',
    'adminManualCheckIn',
    'record_session_checkin',
    'recordSessionCheckin',
    'submitAbsenceRequest',
    'cancelAbsenceRequest',
    'reviewAbsenceRequest',
    'createTask',
    'updateTask',
    'deleteTask',
    'toggleTaskStatus',
    'submitTaskAssignment',
    'reviewSubmission',
    'addDocument',
    'createDocument',
    'updateDocument',
    'deleteDocument',
    'saveQuiz',
    'deleteQuiz',
    'submitQuiz',
    'toggleQuizStatus',
    'resetQuizSubmission',
    'resetAllQuizSubmissions',
    'recordQuizAnswer',
    'updateWrongQuestions',
    'clearWrongHistory',
    'saveArenaResults',
    'syncArenaRoomState',
    'submitArenaAnswer',
    'finalizeArenaRoom',
    'toggleQuestionBookmark',
    'saveMemberGift',
    'claimMemberGift',
    'applyQuizBonusVoucher',
    'redeemPrivilegeVoucher',
    'claimWeeklyQuests',
    'adjustMemberCoins',
    'saveCampaignConfig',
    'setActiveCampaign',
    'savePrivilegeBoxConfig',
    'updateMemberGiftStatus',
    'grantMemberGift',
    'saveMemberNotificationReads',
    'addMember',
    'updateMember',
    'toggleMemberStatus',
    'resetMemberEmail',
    'syncVisualLabProgress',
    'submitLabSolution',
    'saveLabProblem',
    'upsertBirthdayWish',
    'lightBirthdayCandle',
    'toggleBirthdayWishVisibility',
    'setBirthdayLiveState',
    'claimBirthdayReward',
    'resetBirthdayLiveRoom'
  ],

  // Alias tương thích ngược
  get DEV_WRITE_ACTIONS() {
    return this.WRITE_ACTIONS;
  }
};

/**
 * Bản đồ liên kết các thao tác ghi dữ liệu (Mutation) và các khóa Cache cần xóa ngay lập tức
 */
export const MUTATION_INVALIDATION_MAP = {
  createAttendanceSession: ['getAttendanceSessions'],
  updateAttendanceSession: ['getAttendanceSessions'],
  deleteAttendanceSession: ['getAttendanceSessions', 'getAllTasks'],
  updateAttendanceTopic: ['getAttendanceSessions'],
  toggleAttendanceSession: ['getAttendanceSessions', 'getAppInitData'],
  checkInAttendance: ['getAttendanceSessions', 'getSessionAttendees'],
  submitAbsenceRequest: ['getAttendanceSessions', 'getAbsenceRequestsBySession', 'getMemberAbsenceRequests', 'getAllAbsenceRequests', 'getAppInitData'],
  reviewAbsenceRequest: ['getAttendanceSessions', 'getAbsenceRequestsBySession', 'getMemberAbsenceRequests', 'getAllAbsenceRequests', 'getAppInitData'],
  cancelAbsenceRequest: ['getAttendanceSessions', 'getAbsenceRequestsBySession', 'getMemberAbsenceRequests', 'getAllAbsenceRequests', 'getAppInitData'],
  adminManualCheckIn: ['getAttendanceSessions', 'getSessionAttendees', 'getAbsenceRequestsBySession', 'getMemberAbsenceRequests', 'getAllAbsenceRequests', 'getAppInitData'],
  recordSessionCheckin: ['getAttendanceSessions', 'getSessionAttendees', 'getAppInitData'],
  record_session_checkin: ['getAttendanceSessions', 'getSessionAttendees', 'getAppInitData'],
  createTask: ['getAllTasks', 'getAttendanceSessions'],
  updateTask: ['getAllTasks', 'getAttendanceSessions'],
  deleteTask: ['getAllTasks', 'getAttendanceSessions'],
  toggleTaskStatus: ['getAllTasks', 'getAttendanceSessions'],
  submitTaskAssignment: ['getAllSubmissions', 'getMemberSubmissions', 'getAllTasks'],
  reviewSubmission: ['getAllSubmissions', 'getMemberSubmissions'],
  addMember: ['getAllMembers'],
  updateMember: ['getAllMembers'],
  toggleMemberStatus: ['getAllMembers'],
  resetMemberEmail: ['getAllMembers'],
  addDocument: ['getAllDocuments'],
  createDocument: ['getAllDocuments'],
  updateDocument: ['getAllDocuments'],
  deleteDocument: ['getAllDocuments'],
  saveQuiz: ['getQuizBySession', 'getQuizResultsBySession'],
  toggleQuizStatus: ['getQuizBySession', 'getQuizResultsBySession'],
  submitQuiz: ['getQuizBySession', 'getMemberQuizProfile', 'getQuizResultsBySession'],
  deleteQuiz: ['getQuizBySession', 'getQuizResultsBySession'],
  resetQuizSubmission: ['getQuizBySession', 'getQuizResultsBySession'],
  resetAllQuizSubmissions: ['getQuizBySession', 'getQuizResultsBySession'],
  recordQuizAnswer: ['getMemberQuizProfile', 'getPersonalQuizPool'],
  updateWrongQuestions: ['getMemberQuizProfile', 'getPersonalQuizPool'],
  toggleQuestionBookmark: ['getMemberQuizProfile', 'getPersonalQuizPool'],
  clearWrongHistory: ['getMemberQuizProfile', 'getPersonalQuizPool'],
  saveMemberGift: ['getAllMembers', 'getMemberGifts'],
  claimMemberGift: ['getMemberGifts', 'getAllMembers', 'getActiveCampaign', 'getAllCampaigns'],
  applyQuizBonusVoucher: ['getQuizBySession', 'getMemberQuizProfile', 'getQuizResultsBySession', 'getMemberGifts'],
  setActiveCampaign: ['getActiveCampaign', 'getAllCampaigns'],
  saveCampaignConfig: ['getActiveCampaign', 'getAllCampaigns'],
  savePrivilegeBoxConfig: ['getPrivilegeBoxConfig'],
  updateMemberGiftStatus: ['getMemberGifts', 'getAllMembers'],
  grantMemberGift: ['getMemberGifts', 'getAllMembers'],
  saveMemberNotificationReads: ['getMemberNotificationReads'],
  sendEventBulkEmail: ['getActiveCampaign', 'getAllCampaigns'],
  redeemPrivilegeVoucher: ['getQuizBySession', 'getMemberQuizProfile', 'getQuizResultsBySession', 'getAllSubmissions', 'getMemberSubmissions', 'getActiveCampaign', 'getMemberGifts', 'getCoinTransactions'],
  claimWeeklyQuests: ['getMemberQuizProfile', 'getCoinTransactions'],
  adjustMemberCoins: ['getMemberQuizProfile', 'getAllMembers', 'getCoinTransactions'],
  saveArenaResults: ['getQuizBySession', 'getMemberQuizProfile', 'getQuizResultsBySession', 'getAttendanceSessions', 'getCoinTransactions'],
  syncArenaRoomState: ['getArenaRoomState'],
  submitArenaAnswer: ['getArenaQuestionAnswers'],
  finalizeArenaRoom: ['getQuizBySession', 'getMemberQuizProfile', 'getQuizResultsBySession', 'getAttendanceSessions', 'getCoinTransactions', 'getArenaRoomState'],
  syncVisualLabProgress: ['getVisualLabProgress', 'getMemberQuizProfile', 'getCoinTransactions'],
  submitLabSolution: ['getLabSubmissions', 'getMemberQuizProfile', 'getCoinTransactions'],
  saveLabProblem: ['getLabProblems'],
  upsertBirthdayWish: ['getBirthdayWishes'],
  lightBirthdayCandle: ['getBirthdayWishes'],
  toggleBirthdayWishVisibility: ['getBirthdayWishes'],
  setBirthdayLiveState: ['getBirthdayLiveState'],
  claimBirthdayReward: ['getMemberGifts', 'getMemberQuizProfile', 'getCoinTransactions', 'getAllMembers'],
  resetBirthdayLiveRoom: ['getBirthdayWishes', 'getBirthdayLiveState', 'getMemberGifts', 'getAllMembers']
};
