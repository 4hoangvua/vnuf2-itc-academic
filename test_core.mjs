const memStore = new Map();
try {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
      setItem: (k, v) => memStore.set(k, String(v)),
      removeItem: (k) => memStore.delete(k),
      clear: () => memStore.clear()
    },
    configurable: true,
    writable: true
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: {
      getItem: (k) => (memStore.has('sess_' + k) ? memStore.get('sess_' + k) : null),
      setItem: (k, v) => memStore.set('sess_' + k, String(v)),
      removeItem: (k) => memStore.delete('sess_' + k),
      clear: () => { }
    },
    configurable: true,
    writable: true
  });
} catch (e) {
  globalThis.localStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k),
    clear: () => memStore.clear()
  };
  globalThis.sessionStorage = {
    getItem: (k) => (memStore.has('sess_' + k) ? memStore.get('sess_' + k) : null),
    setItem: (k, v) => memStore.set('sess_' + k, String(v)),
    removeItem: (k) => memStore.delete('sess_' + k),
    clear: () => { }
  };
}

import fs from 'fs';

const readActionRegistrySource = () => {
  const actionDir = './frontend/modules/actions';
  const files = ['./frontend/app.js'];
  if (fs.existsSync(actionDir)) {
    for (const f of fs.readdirSync(actionDir)) {
      if (f.endsWith('.js')) files.push(actionDir + '/' + f);
    }
  }
  return files.map(f => fs.readFileSync(f, 'utf-8')).join('\n');
};

import { store, getState, setState, subscribe } from './frontend/modules/store.js';
import { escapeHTML, showFormError, clearFormError, formatForDateTimeLocal, normalizeDateTimeToVN } from './frontend/utils/dom.js';
import {
  getToken,
  setToken,
  clearToken,
  MUTATION_INVALIDATION_MAP,
  SUPABASE_CONFIG,
  normalizeSupabaseResponse,
  buildDriveFolderUrl,
  getSessionAttendeeMssvs,
  getMemberCoins,
  tryQuerySupabase
} from './frontend/services/api.js';
import {
  memberSessionCardTemplate,
  memberDocCardTemplate,
  adminSessionCardTemplate,
  adminSubmissionRowTemplate,
  adminMemberRowTemplate,
  emptyStateTemplate,
  uiButton,
  uiStatusBadge,
  uiMonoBadge,
  uiEmptyState,
  renderSubmissionRow,
  renderAttendeeRow,
  renderMemberDrlWidget,
  renderDocCard,
  uiTopicTagBadge,
  renderMemberSpotlightCard,
  renderMemberAttendanceAuditTable,
  renderAdminTaskItem,
  renderSpotlightSkeleton,
  renderDrlWidgetSkeleton,
  renderAuditTableSkeleton,
  renderCardSkeleton,
  renderStatSkeleton,
  renderAdminTableSkeleton,
  getSessionRemainingTime,
  formatSessionDateVN
} from './frontend/modules/templates.js';
import { calculateDrlProgress, getMemberSubmissionsForTask } from './frontend/modules/member.js';
import { getLatestSubmissionsPerMember } from './frontend/modules/admin.js';
import { mockCallApi, getLocalMockState, INITIAL_MOCK_DATA } from './frontend/services/mockData.js';

let failed = 0;
let passed = 0;
function assert(desc, condition) {
  if (condition) {
    console.log('  ✓', desc);
    passed++;
  } else {
    console.error('  ✗ FAIL:', desc);
    failed++;
  }
}

console.log('=== TEST SUITE: CORE ARCHITECTURE & LOGIC ===');

// 1. escapeHTML tests
console.log('\n--- 1. Testing escapeHTML & DateTime Utilities ---');
assert('Escapes &', escapeHTML('A & B') === 'A &amp; B');
assert('Escapes < and >', escapeHTML('<script>') === '&lt;script&gt;');
assert('Escapes double and single quotes', escapeHTML('"hello" \'world\'') === '&quot;hello&quot; &#039;world&#039;');
assert('Handles null and undefined', escapeHTML(null) === '' && escapeHTML(undefined) === '');
assert('Handles numbers', escapeHTML(12345) === '12345');
assert('formatForDateTimeLocal handles null/empty', formatForDateTimeLocal('') === '' && formatForDateTimeLocal(null) === '');
assert('formatForDateTimeLocal formats ISO timestamp with timezone', Boolean(formatForDateTimeLocal('2026-10-21T11:30:00+00:00').match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)));
assert('formatForDateTimeLocal formats plain datetime string', formatForDateTimeLocal('2026-11-27T18:30').includes('2026-11-27T18:30'));
assert('normalizeDateTimeToVN appends +07:00 to naive datetime', normalizeDateTimeToVN('2026-11-25T13:06') === '2026-11-25T13:06:00+07:00');
assert('normalizeDateTimeToVN preserves existing +07:00 timezone', normalizeDateTimeToVN('2026-11-25T13:06:00+07:00') === '2026-11-25T13:06:00+07:00');
assert('normalizeDateTimeToVN converts date-only to 18:30 VN', normalizeDateTimeToVN('2026-11-25') === '2026-11-25T18:30:00+07:00');

// 2. Reactive Store tests
console.log('\n--- 2. Testing Reactive Store ---');
let notifiedValue = null;
const unsub = subscribe('memberActiveTab', (newVal) => {
  notifiedValue = newVal;
});
setState({ memberActiveTab: 'docs' });
assert('Subscribed listener notified on setState', notifiedValue === 'docs');
assert('getState retrieves updated value', getState('memberActiveTab') === 'docs');
unsub();
setState({ memberActiveTab: 'sessions' });
assert('Unsubscribe works (no notification after unsub)', notifiedValue === 'docs');

// 3. Token management tests
console.log('\n--- 3. Testing Token API Management ---');
setToken('TEST_TOKEN_12345');
assert('setToken and getToken work', getToken() === 'TEST_TOKEN_12345');
clearToken();
assert('clearToken removes token', getToken() === '');

// 4. Templates tests (Check data-action and absence of onclick)
console.log('\n--- 4. Testing HTML Templates ---');
const sampleSession = {
  id: 101,
  title: '<script>alert(1)</script> Sinh hoạt',
  session_date: '2026-10-16T19:00:00+07:00',
  pin_code: '123456',
  is_open: true,
  session_attendees: []
};

const memberCard = memberSessionCardTemplate(sampleSession, { isOpen: true, hasAttended: false });
assert('memberSessionCardTemplate includes data-action', memberCard.includes('data-action="open-member-session-detail"'));
assert('memberSessionCardTemplate escapes title', !memberCard.includes('<script>') && memberCard.includes('&lt;script&gt;'));
assert('memberSessionCardTemplate contains NO inline onclick', !memberCard.includes('onclick='));

const adminCard = adminSessionCardTemplate(sampleSession, { isOpen: true, attendeeCount: 15 });
assert('adminSessionCardTemplate includes data-action', adminCard.includes('data-action="open-admin-session-detail"'));
assert('adminSessionCardTemplate contains NO inline onclick', !adminCard.includes('onclick='));

const subRow = adminSubmissionRowTemplate({
  id: 1,
  student_name: '<b>Test</b>',
  mssv: '2251120001',
  task_id: 1,
  file_name: 'code.zip',
  status: 'pending',
  feedback: 'Good'
});
assert('adminSubmissionRowTemplate escapes name', !subRow.includes('<b>Test</b>') && subRow.includes('&lt;b&gt;Test&lt;/b&gt;'));
assert('adminSubmissionRowTemplate includes review data-actions', subRow.includes('data-action="review-submission"'));
assert('adminSubmissionRowTemplate contains NO inline onclick', !subRow.includes('onclick='));

const memberRow = adminMemberRowTemplate({
  mssv: '2251120001',
  full_name: 'Nguyễn Văn A',
  email: 'a@gmail.com',
  role: 'member',
  is_active: true
});
assert('adminMemberRowTemplate includes member data-actions', memberRow.includes('data-action="toggle-member-status"') && memberRow.includes('data-action="reset-member-email"'));
assert('adminMemberRowTemplate contains NO inline onclick', !memberRow.includes('onclick='));

// New UI Components library tests
const btnHtml = uiButton({ label: 'Lưu thay đổi', icon: 'fa-floppy-disk', action: 'save-session', dataset: { id: 'S1' } });
assert('uiButton generates bht-btn with data-action and data-id', btnHtml.includes('bht-btn') && btnHtml.includes('data-action="save-session"') && btnHtml.includes('data-id="S1"'));

const badgeOpen = uiStatusBadge('open');
const badgeApproved = uiStatusBadge('approved');
assert('uiStatusBadge maps open to bht-badge-ok', badgeOpen.includes('bht-badge-ok') && badgeOpen.includes('Đang mở'));
assert('uiStatusBadge maps approved to bht-badge-ok', badgeApproved.includes('bht-badge-ok') && badgeApproved.includes('Đạt'));

const mono = uiMonoBadge('2351120015');
assert('uiMonoBadge renders font-mono badge', mono.includes('bht-badge-mono') && mono.includes('2351120015'));

const emptyTable = uiEmptyState({ isTableRow: true, colspan: 5, title: 'Trống' });
assert('uiEmptyState renders table row when isTableRow=true', emptyTable.includes('<tr') && emptyTable.includes('colspan="5"') && emptyTable.includes('Trống'));

const detailSubRow = renderSubmissionRow({
  id: 999,
  mssv: '2251120002',
  file_name: 'report.pdf',
  status: 'approved'
}, { showTaskColumn: false, memberName: 'Trần Văn B' });
assert('renderSubmissionRow supports 5-col detail mode without task column', detailSubRow.includes('2251120002') && detailSubRow.includes('Trần Văn B') && !detailSubRow.includes('TASK_'));

const attendeeRow = renderAttendeeRow({ mssv: '2251120003', full_name: 'Lê Văn C', email: 'c@gmail.com' }, '16/10/2026');
assert('renderAttendeeRow renders attendee row with MSSV and name', attendeeRow.includes('2251120003') && attendeeRow.includes('Lê Văn C') && attendeeRow.includes('Có mặt'));

// 5. Mutation map check
console.log('\n--- 5. Testing Mutation Invalidation Map ---');
assert('checkInAttendance invalidates getAttendanceSessions', MUTATION_INVALIDATION_MAP.checkInAttendance.includes('getAttendanceSessions'));
assert('submitTaskAssignment invalidates submissions and tasks', MUTATION_INVALIDATION_MAP.submitTaskAssignment.includes('getAllSubmissions'));

// 6. Member DRL Progress & Widget tests
console.log('\n--- 6. Testing Member DRL Tracker Logic & Widget ---');
const drlEx = calculateDrlProgress(4, 5, 2, 2);
assert('calculateDrlProgress evaluates >=80% as EXCELLENT (+15 ĐRL)', drlEx.drlTier === 'EXCELLENT' && drlEx.drlPointsText === '+15 ĐRL' && drlEx.attendanceRate === 80);

const drlGood = calculateDrlProgress(3, 5, 1, 2);
assert('calculateDrlProgress evaluates 50-79% as GOOD (+10 ĐRL)', drlGood.drlTier === 'GOOD' && drlGood.drlPointsText === '+10 ĐRL' && drlGood.attendanceRate === 60);
assert('calculateDrlProgress provides tip on remaining sessions for GOOD', drlGood.nextMilestoneTip.includes('buổi sinh hoạt để nâng mức lên Xuất sắc'));

const drlLow = calculateDrlProgress(1, 5, 0, 2);
assert('calculateDrlProgress evaluates <50% as NEEDS_WORK (+0 ĐRL)', drlLow.drlTier === 'NEEDS_WORK' && drlLow.drlPointsText === '+0 ĐRL' && drlLow.attendanceRate === 20);

const drlZero = calculateDrlProgress(0, 0, 0, 0);
assert('calculateDrlProgress safely handles 0 total sessions without NaN', !isNaN(drlZero.attendanceRate) && drlZero.totalSessions === 0);

const drlWidgetHtml = renderMemberDrlWidget(drlEx);
assert('renderMemberDrlWidget generates .bht-drl-card container', drlWidgetHtml.includes('bht-drl-card'));
assert('renderMemberDrlWidget sets progress fill width correctly', drlWidgetHtml.includes('width: 80%'));
assert('renderMemberDrlWidget includes donut chart and locked state', drlWidgetHtml.includes('<svg') && drlWidgetHtml.includes('Chờ công bố cuối kỳ') && drlWidgetHtml.includes('fa-lock'));

// 7. Rich Academic Documents categorization tests
console.log('\n--- 7. Testing Document Categorization & Rich Badges ---');
const docMos = renderDocCard({
  id: 101,
  title: 'Bộ đề thi Chuẩn đầu ra MOS Excel 2019',
  category: 'Chuẩn đầu ra (MOS/IC3)',
  drive_folder_id: 'https://drive.google.com/mos'
});
assert('renderDocCard identifies Chuẩn đầu ra MOS/IC3 with teal badge and certificate icon', docMos.includes('Chuẩn đầu ra MOS/IC3') && docMos.includes('fa-certificate'));

const docWord = renderDocCard({
  id: 102,
  title: 'Template Word Luận văn Thạc sĩ & Đồ án tốt nghiệp VNUF2',
  category: 'Word & Khóa luận',
  drive_folder_id: 'https://drive.google.com/word'
});
assert('renderDocCard identifies Word & Đồ án with word icon and escaped text', docWord.includes('Word &amp; Đồ án') && docWord.includes('fa-file-word'));

const docAi = renderDocCard({
  id: 103,
  title: 'Prompt AI nghiên cứu khoa học cho sinh viên',
  category: 'Prompt AI & Tools',
  drive_folder_id: 'https://drive.google.com/ai'
});
assert('renderDocCard identifies Prompt AI & Tools with wand icon and escaped text', docAi.includes('Prompt AI &amp; Tools') && docAi.includes('fa-wand-magic-sparkles'));

// 8. Topic Tag Badges & Member Spotlight & Attendance Audit Table
console.log('\n--- 8. Testing Topic Tags, Spotlight & Attendance Audit Table ---');

const tagM = uiTopicTagBadge('CHUAN_DAU_RA');
assert('uiTopicTagBadge renders MOS/IC3 tag correctly', tagM.includes('Chuẩn đầu ra MOS/IC3') && tagM.includes('fa-certificate'));

const tagW = uiTopicTagBadge('WORD_DO_AN');
assert('uiTopicTagBadge renders Word & Đồ án tag correctly', tagW.includes('Đồ án &amp; Luận văn Word') && tagW.includes('fa-file-lines'));

const tagE = uiTopicTagBadge('EXCEL_DATA');
assert('uiTopicTagBadge renders Excel & Dữ liệu tag correctly', tagE.includes('Excel &amp; Xử lý số liệu') && tagE.includes('fa-table-cells'));

const tagA = uiTopicTagBadge('AI_TOOLS');
assert('uiTopicTagBadge renders Prompt AI tag correctly', tagA.includes('Kỹ năng AI thực chiến') && tagA.includes('fa-brain'));

const tagCustom = uiTopicTagBadge('Lập trình Python & AI');
assert('uiTopicTagBadge renders custom topic tag correctly', tagCustom.includes('Lập trình Python &amp; AI') && tagCustom.includes('fa-bookmark'));

const spotlightOpen = renderMemberSpotlightCard({
  id: 201,
  title: 'Chuyên đề Tối ưu hóa Luận văn Word',
  session_date: null,
  location: 'Phòng Lab 03 - Nhà A3',
  is_open: true,
  category_tag: 'WORD_DO_AN'
}, false);
assert('renderMemberSpotlightCard renders live session with quick pin button when not attended', spotlightOpen.includes('data-action="open-quick-pin-modal"') && spotlightOpen.includes('Phòng Lab 03 - Nhà A3') && spotlightOpen.includes('ĐANG DIỄN RA'));

const spotlightAttended = renderMemberSpotlightCard({
  id: 201,
  title: 'Chuyên đề Tối ưu hóa Luận văn Word',
  session_date: null,
  location: 'Phòng Lab 03 - Nhà A3',
  is_open: true,
  category_tag: 'WORD_DO_AN'
}, true);
assert('renderMemberSpotlightCard renders attended state without quick pin button', spotlightAttended.includes('Bạn đã điểm danh có mặt') && !spotlightAttended.includes('data-action="open-quick-pin-modal"'));

const auditTable = renderMemberAttendanceAuditTable([
  {
    id: 301,
    title: 'Học tập MOS Excel Chuyên Sâu',
    session_date: '15/10/2026',
    location: 'Lab CNTT',
    category_tag: 'EXCEL_DATA',
    is_open: false,
    session_attendees: [{ mssv: '2251120001' }]
  }
], '2251120001');
assert('renderMemberAttendanceAuditTable renders attended row with date and room', auditTable.includes('Học tập MOS Excel Chuyên Sâu') && auditTable.includes('Có mặt') && auditTable.includes('Lab CNTT'));

const adminTask = renderAdminTaskItem({
  id: 401,
  title: 'Bài tập thực hành MOS',
  deadline: '2026-10-25T23:59',
  is_open: true,
  description: 'Làm đề thi mẫu'
});
assert('renderAdminTaskItem includes edit and delete data-action buttons', adminTask.includes('data-action="open-edit-task-modal"') && adminTask.includes('data-action="delete-task"'));

const adminDoc = renderDocCard({
  id: 501,
  title: 'Giáo trình Word 2019',
  category: 'Word & Khóa luận',
  drive_folder_id: 'https://drive.google.com/test'
}, { isAdmin: true });
assert('renderDocCard includes edit and delete buttons for admin', adminDoc.includes('data-action="open-edit-doc-modal"') && adminDoc.includes('data-action="delete-doc"'));

// 8b. Testing Skeleton Engine & Countdown Logic
console.log('\n--- 8b. Testing Skeleton Engine & Countdown Logic ---');
const spotlightSkel = renderSpotlightSkeleton();
assert('renderSpotlightSkeleton generates animated shimmer container with bht-skeleton classes', spotlightSkel.includes('bht-skeleton') && spotlightSkel.includes('animate-pulse') && spotlightSkel.includes('min-h-[260px]'));

const drlSkel = renderDrlWidgetSkeleton();
assert('renderDrlWidgetSkeleton generates 3 KPI card skeletons', drlSkel.includes('Chỉ số chuyên cần') || (drlSkel.includes('bht-skeleton') && drlSkel.includes('h-full')));

const auditSkel = renderAuditTableSkeleton(3);
assert('renderAuditTableSkeleton generates exact number of table rows', (auditSkel.match(/<tr/g) || []).length === 3);

const cardSkel = renderCardSkeleton(4);
assert('renderCardSkeleton generates exact count of card skeletons', (cardSkel.match(/bht-card/g) || []).length === 4);

const statSkel = renderStatSkeleton();
assert('renderStatSkeleton generates inline skeleton element', statSkel.includes('bht-skeleton'));

const adminTableSkel = renderAdminTableSkeleton(3, 4);
assert('renderAdminTableSkeleton generates requested rows and columns', (adminTableSkel.match(/<tr/g) || []).length === 3 && (adminTableSkel.match(/<td/g) || []).length === 12);

// Countdown calculation tests
const futureDate = new Date(Date.now() + 30 * 60 * 1000); // 30 mins in future
const dateStr30m = `${String(futureDate.getDate()).padStart(2, '0')}/${String(futureDate.getMonth() + 1).padStart(2, '0')}/${futureDate.getFullYear()} ${String(futureDate.getHours()).padStart(2, '0')}:${String(futureDate.getMinutes()).padStart(2, '0')}`;
const rem30m = getSessionRemainingTime(dateStr30m);
assert('getSessionRemainingTime identifies imminent session within 60 mins', rem30m && rem30m.isImminent && rem30m.text.includes('Bắt đầu sau'));

const future2Days = new Date(Date.now() + 2 * 24 * 3600 * 1000 + 3 * 3600 * 1000);
const dateStr2d = `${String(future2Days.getDate()).padStart(2, '0')}/${String(future2Days.getMonth() + 1).padStart(2, '0')}/${future2Days.getFullYear()} ${String(future2Days.getHours()).padStart(2, '0')}:${String(future2Days.getMinutes()).padStart(2, '0')}`;
const rem2d = getSessionRemainingTime(dateStr2d);
assert('getSessionRemainingTime formats remaining days correctly', rem2d && !rem2d.isImminent && rem2d.text.includes('Còn 2 ngày'));

const imminentSpotlight = renderMemberSpotlightCard({
  id: 601,
  title: 'Chuyên đề Word Đồ án Sắp Diễn Ra',
  session_date: dateStr30m,
  location: 'Lab 03 - A3',
  is_open: false
}, false);
assert('renderMemberSpotlightCard highlights imminent session with amber countdown and pulse badge', imminentSpotlight.includes('SẮP BẮT ĐẦU:') && imminentSpotlight.includes('border-amber-500'));

// 9. Mutation Invalidation Map for CRUD actions
console.log('\n--- 9. Testing CRUD Mutations Invalidation Map ---');
assert('updateAttendanceSession invalidates getAttendanceSessions', MUTATION_INVALIDATION_MAP.updateAttendanceSession.includes('getAttendanceSessions'));
assert('deleteAttendanceSession invalidates getAttendanceSessions', MUTATION_INVALIDATION_MAP.deleteAttendanceSession.includes('getAttendanceSessions'));
assert('updateTask invalidates getAllTasks', MUTATION_INVALIDATION_MAP.updateTask.includes('getAllTasks'));
assert('deleteTask invalidates getAllTasks', MUTATION_INVALIDATION_MAP.deleteTask.includes('getAllTasks'));
assert('updateDocument invalidates getAllDocuments', MUTATION_INVALIDATION_MAP.updateDocument.includes('getAllDocuments'));
assert('deleteDocument invalidates getAllDocuments', MUTATION_INVALIDATION_MAP.deleteDocument.includes('getAllDocuments'));

// 10. Mock API CRUD operations
console.log('\n--- 10. Testing Mock Data CRUD Operations ---');
const initialMockSessions = getLocalMockState().attendance_sessions;
const mockOpenSession = initialMockSessions.find(s => s.pin_code === '839201') || initialMockSessions.find(s => s.is_open);
const openSessionId = mockOpenSession.id;
const mockClosedSession = initialMockSessions.find(s => !s.is_open) || initialMockSessions[0];
const closedSessionId = mockClosedSession.id;
const mockOpenTask = getLocalMockState().tasks.find(t => t.session_id === openSessionId) || getLocalMockState().tasks[0];
const openTaskId = mockOpenTask.id;

// Mock update session
const updateRes = await mockCallApi('updateAttendanceSession', {
  id: openSessionId,
  title: 'Chuyên đề Word Đồ án Nâng cao',
  session_date: '2026-10-16T19:30:00+07:00',
  drive_folder_id: 'https://drive.google.com/drive/folders/1UpdatedSessionFolderId123456',
  description: 'Nội dung cập nhật',
  category_tag: 'WORD_DO_AN',
  location: 'Phòng Lab 05 - Nhà A3'
});
assert('mockCallApi updateAttendanceSession succeeds', updateRes.success === true);
const updatedSession = getLocalMockState().attendance_sessions.find(s => s.id === openSessionId);
assert('mockCallApi updateAttendanceSession updates Tag and Room', updatedSession && updatedSession.category_tag === 'WORD_DO_AN' && updatedSession.location === 'Phòng Lab 05 - Nhà A3');

// Mock update task
const updateTaskRes = await mockCallApi('updateTask', {
  id: openTaskId,
  title: 'Thực hành Word Nâng Cao',
  deadline: '2026-10-22T23:59',
  assignee_type: 'ALL',
  description: 'Tạo mục lục tự động',
  is_open: true
});
assert('mockCallApi updateTask succeeds', updateTaskRes.success === true);
const updatedTask = getLocalMockState().tasks.find(t => t.id === openTaskId);
assert('mockCallApi updateTask updates task title and description', updatedTask && updatedTask.title === 'Thực hành Word Nâng Cao' && updatedTask.description === 'Tạo mục lục tự động');

// Mock create & delete document
const addDocRes = await mockCallApi('createDocument', {
  title: 'Tài liệu Thử nghiệm CRUD',
  category: 'Chuẩn đầu ra (MOS/IC3)',
  drive_folder_id: '1MockDocCrudFolder1234567890',
  description: 'Tài liệu test'
});
assert('mockCallApi createDocument succeeds', addDocRes.success === true);
const createdDocId = addDocRes.data.id;
const delDocRes = await mockCallApi('deleteDocument', { id: createdDocId });
assert('mockCallApi deleteDocument succeeds', delDocRes.success === true);
assert('deleted document no longer in mock store', !getLocalMockState().documents.find(d => d.id === createdDocId));

// 11. Testing Form Error Validation & Custom Error Display (No Browser Default Tooltips)
console.log('\n--- 11. Testing Form Validation & Custom Error Notification ---');

const viewFiles = [
  './frontend/views/admin.html',
  './frontend/views/auth.html',
  './frontend/views/member.html'
];

let totalFormsFound = 0;
viewFiles.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  // Match all <form ...> tags
  const formTags = content.match(/<form[^>]+>/g) || [];
  totalFormsFound += formTags.length;

  formTags.forEach(tag => {
    const idMatch = tag.match(/id="([^"]+)"/);
    const formId = idMatch ? idMatch[1] : 'unknown-form';
    assert(`Form #${formId} in ${file} has novalidate attribute (no native tooltips)`, tag.includes('novalidate'));
  });
});
assert('All project forms were found and validated for novalidate', totalFormsFound === 16);

// Test mock element behavior for showFormError and clearFormError
function createMockClassList() {
  const classes = new Set();
  return {
    add: (...c) => c.forEach(x => classes.add(x)),
    remove: (...c) => c.forEach(x => classes.delete(x)),
    contains: (c) => classes.has(c),
    get size() { return classes.size; }
  };
}

function createMockElement(id = '', tag = 'div') {
  const listeners = new Map();
  const children = [];
  return {
    id,
    tagName: tag.toUpperCase(),
    classList: createMockClassList(),
    textContent: '',
    children,
    querySelector: (sel) => {
      if (sel.includes('.js-error-msg') || sel.includes('error-msg')) {
        return children.find(c => c.id.includes('error-msg') || c.id.includes('msg')) || children[0] || null;
      }
      if (sel.includes('.js-form-error') || sel.includes('error-alert') || sel.includes('error')) {
        return children.find(c => c.id.includes('error') || c.id.includes('alert')) || null;
      }
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel.includes('.has-error')) {
        return children.filter(c => c.classList.contains('has-error'));
      }
      if (sel.includes('.js-form-error') || sel.includes('error')) {
        return children.filter(c => c.id.includes('error'));
      }
      return [];
    },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener: (type, fn) => {
      if (!listeners.has(type)) return;
      const arr = listeners.get(type).filter(f => f !== fn);
      listeners.set(type, arr);
    },
    dispatchEvent: (type) => {
      const arr = listeners.get(type) || [];
      arr.forEach(fn => fn());
    },
    focus: () => { }
  };
}

const mockForm = createMockElement('form-test', 'form');
const mockErrBox = createMockElement('test-error-alert');
mockErrBox.classList.add('hidden');
const mockErrMsg = createMockElement('test-error-msg', 'span');
mockErrBox.children.push(mockErrMsg);
mockForm.children.push(mockErrBox);

const mockInput = createMockElement('test-input', 'input');
mockForm.children.push(mockInput);

showFormError(mockForm, 'Mã PIN điểm danh phải gồm đúng 6 chữ số!', mockInput);
assert('showFormError unhides error alert box', !mockErrBox.classList.contains('hidden'));
assert('showFormError sets error message text', mockErrMsg.textContent === 'Mã PIN điểm danh phải gồm đúng 6 chữ số!');
assert('showFormError marks invalid input with has-error class', mockInput.classList.contains('has-error'));

// Test typing event auto-clears error
mockInput.dispatchEvent('input');
assert('User input event auto-clears has-error class', !mockInput.classList.contains('has-error'));
assert('User input event hides form error alert', mockErrBox.classList.contains('hidden'));

// Test clearFormError explicitly
showFormError(mockForm, 'Lỗi khác', mockInput);
clearFormError(mockForm);
assert('clearFormError hides error alert box', mockErrBox.classList.contains('hidden'));
assert('clearFormError removes has-error from inputs', !mockInput.classList.contains('has-error'));

// 12. Testing API & Mock Contract Sync (Zero Discrepancy)
console.log('\n--- 12. Testing API & Mock Contract Sync (Zero Discrepancy) ---');

// Test addDocument returns id matching data.id
const testAddDoc = await mockCallApi('addDocument', {
  title: 'Tài liệu Thử nghiệm Sync Contract',
  category: 'Chuẩn đầu ra (MOS/IC3)',
  drive_folder_id: '1TestSyncDocFolder1234567890',
  description: 'Tài liệu sync contract'
});
assert('addDocument returns res.id matching data.id', testAddDoc.success === true && Boolean(testAddDoc.id) && testAddDoc.id === testAddDoc.data.id);

// Test createTask returns folder_id and id
const testCreateTask = await mockCallApi('createTask', {
  title: 'Task Sync Contract Test',
  deadline: '2026-11-01T23:59',
  assignee_type: 'ALL',
  description: 'Thử nghiệm folder_id',
  session_id: openSessionId
});
assert('createTask returns res.folder_id and res.id', testCreateTask.success === true && Boolean(testCreateTask.id) && Boolean(testCreateTask.folder_id));

// Test submitTaskAssignment returns drive_file_id and submitted_at
const testSubmitTask = await mockCallApi('submitTaskAssignment', {
  task_id: testCreateTask.id,
  mssv: '2351120015',
  student_name: 'Lê Hoàng Minh',
  student_email: 'minhlh.k68@gmail.com',
  file_name: 'test_sync.zip'
});
assert('submitTaskAssignment returns id, drive_file_id and submitted_at', testSubmitTask.success === true && Boolean(testSubmitTask.id) && Boolean(testSubmitTask.data.drive_file_id) && Boolean(testSubmitTask.data.submitted_at));

// Test checkInAttendance returns session_id
const testCheckin = await mockCallApi('checkInAttendance', {
  pin_code: '839201',
  mssv: '2451120033'
});
assert('checkInAttendance returns data.session_id', testCheckin.success === true && testCheckin.data.session_id === openSessionId);

// Test getAuthStatus security: no token -> PROMPT_MSSV (not auto-authenticated)
localStorage.removeItem('bht_token');
const unauthStatus = await mockCallApi('getAuthStatus', { cached_mssv: '2351120015' });
assert('getAuthStatus without token prompts for OTP (PROMPT_MSSV)', unauthStatus.status === 'PROMPT_MSSV' && unauthStatus.suggested_mssv === '2351120015');

// Test getAuthStatus with valid MOCK_TOKEN -> AUTHENTICATED
localStorage.setItem('bht_token', 'MOCK_TOKEN_2351120015');
const authStatus = await mockCallApi('getAuthStatus', {});
assert('getAuthStatus with MOCK_TOKEN returns AUTHENTICATED', authStatus.status === 'AUTHENTICATED' && authStatus.user.mssv === '2351120015');

// Test getAuthStatus with female member -> preserves gender female
localStorage.setItem('bht_token', 'MOCK_TOKEN_2351120028');
const femaleAuthStatus = await mockCallApi('getAuthStatus', {});
assert('getAuthStatus preserves gender female for female member', femaleAuthStatus.status === 'AUTHENTICATED' && femaleAuthStatus.user.gender === 'female');

// Test getAuthStatus with inactive user -> BLOCKED
localStorage.setItem('bht_token', 'MOCK_TOKEN_2251120099');
const blockedStatus = await mockCallApi('getAuthStatus', {});
assert('getAuthStatus with Inactive user returns BLOCKED', blockedStatus.status === 'BLOCKED');

// Clean up
localStorage.removeItem('bht_token');
await mockCallApi('deleteDocument', { id: testAddDoc.id });
await mockCallApi('deleteTask', { id: testCreateTask.id });

console.log('\n--- 13. Testing Date Formatting, Hero Countdown & Admin Docs ---');
// 13.1 Format ngày giờ VN chuẩn 'HH:mm • DD/MM/YYYY'
const isoFormatted = formatSessionDateVN('2026-10-19T18:30');
assert('formatSessionDateVN formats ISO 2026-10-19T18:30 to 18:30 • 19/10/2026', isoFormatted === '18:30 • 19/10/2026');

const dateOnlyFormatted = formatSessionDateVN('2026-10-19');
assert('formatSessionDateVN formats date-only to 19/10/2026', dateOnlyFormatted === '19/10/2026');

const vnFormatted = formatSessionDateVN('19/10/2026 18:30');
assert('formatSessionDateVN handles VN date string correctly', vnFormatted === '18:30 • 19/10/2026');

// 13.2 Buổi học ngày mai (tương lai) KHÔNG ĐƯỢC hiển thị 'ĐANG DIỄN RA'
const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
const tomorrowIso = tomorrow.toISOString().slice(0, 16);
const futureSession = {
  id: 9001,
  title: 'Chuyên đề Tương Lai',
  session_date: tomorrowIso,
  location: 'Lab 01',
  is_open: true,
  category_tag: 'MOS_IC3'
};
const futureCardHtml = renderMemberSpotlightCard(futureSession, false);
assert('Future session is NOT marked as ĐANG DIỄN RA even if is_open=true', !futureCardHtml.includes('ĐANG DIỄN RA'));
assert('Future session renders Hero Countdown Box with countdown text', futureCardHtml.includes('Thời gian đếm ngược bắt đầu'));
assert('Future session displays formatted VN date', futureCardHtml.includes(formatSessionDateVN(tomorrowIso)));

// 13.3 Custom topic tag badge
const customTagHtml = uiTopicTagBadge('Trí tuệ nhân tạo Deep Learning');
assert('uiTopicTagBadge renders custom topic tag text accurately', customTagHtml.includes('Trí tuệ nhân tạo Deep Learning'));
assert('uiTopicTagBadge applies bookmark icon for custom tags', customTagHtml.includes('fa-bookmark'));

// 13.4 Admin HTML contains docs management section and forms
const adminHtmlContent = fs.readFileSync('./frontend/views/admin.html', 'utf-8');
assert('admin.html has #admin-tab-docs section', adminHtmlContent.includes('id="admin-tab-docs"'));
assert('admin.html has #modal-edit-doc modal', adminHtmlContent.includes('id="modal-edit-doc"'));
assert('admin.html has #admin-tab-btn-docs sidebar tab', adminHtmlContent.includes('id="admin-tab-btn-docs"'));
assert('admin.html has #att-custom-tag-container for custom topics', adminHtmlContent.includes('id="att-custom-tag-container"'));
assert('admin.html has #edit-doc-custom-category-container for custom doc categories', adminHtmlContent.includes('id="edit-doc-custom-category-container"'));
assert('admin.html has #admin-search-attendance input', adminHtmlContent.includes('id="admin-search-attendance"'));
assert('admin.html has #admin-attendance-category-filters container', adminHtmlContent.includes('id="admin-attendance-category-filters"'));

// 13.5 Member HTML contains sessions search bar and category filter pills
const memberHtmlContent = fs.readFileSync('./frontend/views/member.html', 'utf-8');
assert('member.html has #input-search-sessions input', memberHtmlContent.includes('id="input-search-sessions"'));
assert('member.html has #member-sessions-categories container', memberHtmlContent.includes('id="member-sessions-categories"'));

// 13.6 CSS contains scrollbar-none and mobile touch pill optimization
const stylesCssContent = fs.readFileSync('./frontend/css/styles.css', 'utf-8');
assert('styles.css defines .scrollbar-none and .scrollbar-hide', stylesCssContent.includes('.scrollbar-none') && stylesCssContent.includes('.scrollbar-hide'));
assert('styles.css optimizes .bht-category-pill with touch-action and flex-shrink', stylesCssContent.includes('flex-shrink: 0') && stylesCssContent.includes('touch-action: manipulation'));

// 13.7 Central App Dispatcher contains session filter actions
const appJsContent = readActionRegistrySource();
assert('app.js registers filter-sessions-category action', appJsContent.includes("'filter-sessions-category'"));
assert('app.js registers filter-admin-attendance action', appJsContent.includes("'filter-admin-attendance'"));

// 13.8 Custom Document Category Card Rendering
const customDocCard = renderDocCard({
  id: 9002,
  title: 'Giáo trình Lập trình Rust cơ bản',
  category: 'Lập trình Hệ thống Rust',
  drive_folder_id: 'https://drive.google.com/rust',
  description: 'Nhập môn ngôn ngữ lập trình hệ thống an toàn bộ nhớ'
});
assert('renderDocCard displays custom category label accurately', customDocCard.includes('Lập trình Hệ thống Rust'));
assert('renderDocCard applies folder icon for custom categories', customDocCard.includes('fa-folder-open'));
assert('renderDocCard applies accent badge style for custom categories', customDocCard.includes('bg-accent-soft'));

// 13.9 Admin View-as-Member Role Switching & Preview Banner
assert('admin.html has switch-to-member-view action', adminHtmlContent.includes('data-action="switch-to-member-view"'));
assert('member.html has #admin-preview-mode-banner', memberHtmlContent.includes('id="admin-preview-mode-banner"'));
assert('member.html has #sidebar-return-admin-container', memberHtmlContent.includes('id="sidebar-return-admin-container"'));
assert('member.html has #mobile-return-admin-btn', memberHtmlContent.includes('id="mobile-return-admin-btn"'));
assert('member.html has return-to-admin-view action', memberHtmlContent.includes('data-action="return-to-admin-view"'));
assert('app.js registers switch-to-member-view action', appJsContent.includes("'switch-to-member-view'"));
assert('app.js registers return-to-admin-view action', appJsContent.includes("'return-to-admin-view'"));
assert('app.js registers view-as-member action', appJsContent.includes("'view-as-member'"));

// --------------------------------------------------------------------
// 14. Testing Frontend Improvement Plan Implementations
// --------------------------------------------------------------------
console.log('\n--- 14. Testing Frontend Plan Architecture & Hardening ---');

// 14.1 View Lifecycle & Cleanup Registry
const { registerViewCleanup, runViewCleanup } = await import('./frontend/services/viewLoader.js');
let cleanupRan = false;
registerViewCleanup(() => { cleanupRan = true; });
runViewCleanup();
assert('runViewCleanup executes registered cleanup handlers', cleanupRan === true);

let unregisterRan = false;
const unregisterFn = registerViewCleanup(() => { unregisterRan = true; });
unregisterFn(); // Unregister manually
runViewCleanup();
assert('unregisterViewCleanup removes handler prior to execution', unregisterRan === false);

// 14.2 Store reset clears timer and subscriptions
store.setState({ otpTimer: 999 });
assert('store has otpTimer set before reset', store.getState('otpTimer') === 999);
store.reset();
assert('store.reset clears otpTimer state', store.getState('otpTimer') === null);

// 14.3 Keyed templates have data-key attributes
const sessionCardSample = adminSessionCardTemplate({
  id: 701,
  title: 'Kiểm thử Keyed Diff Card',
  session_date: '2026-10-25'
});
assert('adminSessionCardTemplate includes data-key attribute', sessionCardSample.includes('data-key="701"'));

const memberRowSample = adminMemberRowTemplate({
  mssv: '2351120099',
  full_name: 'Nguyễn Văn Key'
});
assert('adminMemberRowTemplate includes data-key attribute', memberRowSample.includes('data-key="2351120099"'));

const subRowSample = adminSubmissionRowTemplate({
  id: 702,
  task_id: 1,
  mssv: '2351120015',
  file_name: 'BaoCao.docx'
});
assert('adminSubmissionRowTemplate includes data-key attribute', subRowSample.includes('data-key="702"'));

const docCardSample = renderDocCard({
  id: 703,
  title: 'TaiLieu.pdf',
  category: 'Slide'
});
assert('renderDocCard includes data-key attribute', docCardSample.includes('data-key="703"'));

const taskItemSample = renderAdminTaskItem({
  id: 704,
  title: 'Nhiệm vụ Keyed'
});
assert('renderAdminTaskItem includes data-key attribute', taskItemSample.includes('data-key="704"'));

// 14.4 XSS filter escaping in renderMemberAttendanceAuditTable
const xssPayload = '<script>alert(1)</script>';
const auditXssResult = renderMemberAttendanceAuditTable([{ id: 1, is_open: false }], '2351120015', xssPayload);
assert('renderMemberAttendanceAuditTable escapes XSS filter string', auditXssResult.includes('&lt;script&gt;alert(1)&lt;/script&gt;') && !auditXssResult.includes('<script>'));

// 14.5 Central JSDoc types definition file
const typesContent = fs.readFileSync('frontend/types.js', 'utf8');
assert('frontend/types.js exists and exports AttendanceSession typedef', typesContent.includes('@typedef {Object} AttendanceSession'));
assert('frontend/types.js exports Member typedef', typesContent.includes('@typedef {Object} Member'));
assert('frontend/types.js exports Task typedef', typesContent.includes('@typedef {Object} Task'));
assert('frontend/types.js exports Submission typedef', typesContent.includes('@typedef {Object} Submission'));
assert('frontend/types.js exports Document and AcademicDocument typedef', typesContent.includes('@typedef {Object} Document') && typesContent.includes('@typedef {Document} AcademicDocument'));

// 14.6 CDN Resilience & Preconnect in index.html
const frontendIndexHtml = fs.readFileSync('frontend/index.html', 'utf8');
assert('frontend/index.html has dns-prefetch for cdnjs', frontendIndexHtml.includes('<link rel="dns-prefetch" href="https://cdnjs.cloudflare.com">'));
assert('frontend/index.html has FontAwesome CDN fallback onerror', frontendIndexHtml.includes('onerror="this.onerror=null;this.href=\'https://cdn.jsdelivr.net'));

// 15. Testing 3-Submission Limit, Single Active Latest Submission & Drive Folder
console.log('\n--- 15. Testing 3-Submission Limit, Single Active Latest Submission & Drive Folder ---');

// 15.1 Cơ chế 1 dòng duy nhất cho mỗi (task_id, mssv) + đếm submission_count (không giới hạn 3 lần)
const testTaskId = 99999;
const testMssv = '2351120999';

const sub1 = await mockCallApi('submitTaskAssignment', {
  task_id: testTaskId,
  mssv: testMssv,
  student_name: 'Sinh Viên Test',
  file_name: 'BaiTap_Lan1.zip'
});
assert('First submission succeeds (turn 1)', sub1.success && sub1.turn === 1);

const sub2 = await mockCallApi('submitTaskAssignment', {
  task_id: testTaskId,
  mssv: testMssv,
  student_name: 'Sinh Viên Test',
  file_name: 'BaiTap_Lan2.zip'
});
assert('Second submission succeeds (turn 2)', sub2.success && sub2.turn === 2);

const sub3 = await mockCallApi('submitTaskAssignment', {
  task_id: testTaskId,
  mssv: testMssv,
  student_name: 'Sinh Viên Test',
  file_name: 'BaiTap_Lan3.zip'
});
assert('Third submission succeeds (turn 3)', sub3.success && sub3.turn === 3);

const sub4 = await mockCallApi('submitTaskAssignment', {
  task_id: testTaskId,
  mssv: testMssv,
  student_name: 'Sinh Viên Test',
  file_name: 'BaiTap_Lan4.zip'
});
assert('Fourth submission succeeds with turn 4 (no 3-turn cap)', sub4.success && sub4.turn === 4);

const subsForTest = await mockCallApi('getAllSubmissions', {});
const matchingSubs = (subsForTest.data || []).filter(sub => sub.task_id == testTaskId && sub.mssv === testMssv);
assert('submissions keeps exactly 1 row per (task_id, mssv) with submission_count = 4', matchingSubs.length === 1 && matchingSubs[0].submission_count === 4 && matchingSubs[0].file_name === 'BaiTap_Lan4.zip');

// 15.2 Single Active Latest Submission in Admin Table
const rawSubs = [
  { id: 1, task_id: 10, mssv: '2351120001', submitted_at: '2026-10-10T10:00:00Z', file_name: 'Lan1.zip' },
  { id: 2, task_id: 10, mssv: '2351120001', submitted_at: '2026-10-10T11:00:00Z', file_name: 'Lan2.zip' },
  { id: 3, task_id: 10, mssv: '2351120001', submitted_at: '2026-10-10T12:00:00Z', file_name: 'Lan3.zip' },
  { id: 4, task_id: 10, mssv: '2351120002', submitted_at: '2026-10-10T09:00:00Z', file_name: 'Lan1_B.zip' }
];

const latestSubs = getLatestSubmissionsPerMember(rawSubs);
assert('getLatestSubmissionsPerMember returns exactly 1 item per (task_id, mssv)', latestSubs.length === 2);

const student1Sub = latestSubs.find(s => s.mssv === '2351120001');
assert('Latest submission for student 1 is the most recent (id=3)', student1Sub && student1Sub.id === 3);
assert('Latest submission correctly tracks total turn count (3)', student1Sub && student1Sub._submissionTurn === 3);

// 15.3 Member submission ordering (newest first)
const memberOrderedSubs = getMemberSubmissionsForTask(rawSubs, 10);
assert('getMemberSubmissionsForTask places latest submission at index 0', memberOrderedSubs[0].id === 3);

// 15.4 Update Drive Folder ID in updateTask
const updateFolderRes = await mockCallApi('updateTask', {
  id: openTaskId,
  folder_id: 'https://drive.google.com/drive/folders/1abcXYZ_FOLDER_ID_1234567890?usp=sharing'
});
assert('updateTask accepts full Drive URL and extracts folder_id regex', updateFolderRes.success && updateFolderRes.folder_id === '1abcXYZ_FOLDER_ID_1234567890');

// 15.5 Render turn badge in renderSubmissionRow
const rowHtmlWithTurn = renderSubmissionRow(student1Sub, { showTaskColumn: true });
assert('renderSubmissionRow renders [Lần 3] badge without 3-turn cap', rowHtmlWithTurn.includes('Lần 3') && !rowHtmlWithTurn.includes('Lần 3/3'));
const cleanNameRow = renderSubmissionRow({ id: 99, task_id: 1, mssv: '267510605053', file_name: '[267510605053]_[Tran_Thi_Yen_Nhi]_Lan1.docx', drive_file_id: '1Tpwru1pTpd8TZ2WiVAmLEqWIOBJZS-BE' }, { showTaskColumn: false, mergeMemberCell: true });
assert('renderSubmissionRow hides task column in overview and strips MSSV prefix from display filename', !cleanNameRow.includes('>[267510605053]_') && cleanNameRow.includes('[Tran_Thi_Yen_Nhi]_Lan1.docx'));

// 15.6 Render Drive button in renderAdminTaskItem
const taskWithDrive = renderAdminTaskItem({
  id: 801,
  title: 'Bài tập Drive',
  folder_id: 'FOLDER_ID_SAMPLE_1234567890'
});
assert('renderAdminTaskItem renders Drive link button when folder_id is present', taskWithDrive.includes('https://drive.google.com/drive/folders/FOLDER_ID_SAMPLE_1234567890'));

// 15.7 diffRenderList cleans up unkeyed skeleton/placeholder elements
let skeletonRemoved = false;
const mockSkeletonChild = {
  getAttribute: () => null,
  remove: () => { skeletonRemoved = true; }
};
const mockExistingChild = {
  getAttribute: (attr) => attr === 'data-key' ? 'DOC_EXISTING' : null,
  outerHTML: '<div data-key="DOC_EXISTING">Old</div>',
  replaceWith: () => { }
};
const mockContainer = {
  children: [mockSkeletonChild, mockExistingChild],
  insertBefore: () => { }
};
import { diffRenderList } from './frontend/utils/dom.js';
diffRenderList(mockContainer, [{ id: 'DOC_EXISTING' }], 'id', () => '<div data-key="DOC_EXISTING">New</div>');
assert('diffRenderList automatically removes unkeyed skeleton elements', skeletonRemoved === true);

// ====================================================================
// 16. TESTING QUIZ & PRACTICE MODULE MOCK DATA (ZERO DISCREPANCY)
// ====================================================================
console.log('\n--- 16. Testing Quiz & Practice Module Mock Data ---');

// 16.1 Invalidation Map
assert('MUTATION_INVALIDATION_MAP contains saveQuiz', MUTATION_INVALIDATION_MAP.saveQuiz && MUTATION_INVALIDATION_MAP.saveQuiz.includes('getQuizBySession'));
assert('MUTATION_INVALIDATION_MAP contains toggleQuizStatus', MUTATION_INVALIDATION_MAP.toggleQuizStatus && MUTATION_INVALIDATION_MAP.toggleQuizStatus.includes('getQuizBySession'));
assert('MUTATION_INVALIDATION_MAP contains submitQuiz', MUTATION_INVALIDATION_MAP.submitQuiz && MUTATION_INVALIDATION_MAP.submitQuiz.includes('getQuizBySession'));
assert('MUTATION_INVALIDATION_MAP contains deleteQuiz', MUTATION_INVALIDATION_MAP.deleteQuiz && MUTATION_INVALIDATION_MAP.deleteQuiz.includes('getQuizBySession'));
assert('MUTATION_INVALIDATION_MAP contains resetQuizSubmission', MUTATION_INVALIDATION_MAP.resetQuizSubmission && MUTATION_INVALIDATION_MAP.resetQuizSubmission.includes('getQuizResultsBySession'));
assert('MUTATION_INVALIDATION_MAP contains resetAllQuizSubmissions', MUTATION_INVALIDATION_MAP.resetAllQuizSubmissions && MUTATION_INVALIDATION_MAP.resetAllQuizSubmissions.includes('getQuizResultsBySession'));

// 16.2 getQuizBySession for student who has NOT submitted (anti-cheat: hide dapAnDung)
const openQuizObj = getLocalMockState().quizzes.find(q => q.session_id === openSessionId);
const oopQuizObj = getLocalMockState().quizzes.find(q => String(q.title || '').includes('OOP C++'));
const oopSessionId = oopQuizObj ? oopQuizObj.session_id : 2;

const newStudentRes = await mockCallApi('getQuizBySession', {
  session_id: openSessionId,
  mssv: '2451120099', // Chưa làm bài
  is_admin: false
});
assert('getQuizBySession returns quiz data', newStudentRes.success && newStudentRes.data.quiz !== null);
assert('getQuizBySession for unsubmitted student hides dapAnDung', newStudentRes.data.quiz.questions_json[0].dapAnDung === undefined);
assert('getQuizBySession for unsubmitted student keeps question choices', newStudentRes.data.quiz.questions_json[0].luaChon.length === 4);

// 16.3 getQuizBySession for ADMIN returns full answers and explanations
const adminQuizRes = await mockCallApi('getQuizBySession', {
  session_id: openSessionId,
  is_admin: true
});
assert('getQuizBySession for Admin preserves dapAnDung', adminQuizRes.data.quiz.questions_json[0].dapAnDung !== undefined);
assert('getQuizBySession for Admin preserves giaiThich', !!adminQuizRes.data.quiz.questions_json[0].giaiThich);

// 16.4 submitQuiz calculates exact score & correct answers
const submitRes = await mockCallApi('submitQuiz', {
  session_id: openSessionId,
  quiz_id: openQuizObj.id,
  mssv: '2451120099',
  student_name: 'Sinh Viên Test',
  answers_json: { 1: 1, 2: 1, 3: 0, 4: 1, 5: 1 }, // Đúng cả 5 câu (100 điểm)
  time_spent_seconds: 180
});
assert('submitQuiz succeeds', submitRes.success === true);
assert('submitQuiz calculates 100/100 score for all correct answers', submitRes.data.result.score === 100 && submitRes.data.result.correct_count === 5);
assert('submitQuiz returns explanations for student review', !!submitRes.data.quiz.questions_json[0].giaiThich);

// 16.5 toggleQuizStatus and deleteQuiz
const toggleRes = await mockCallApi('toggleQuizStatus', {
  session_id: openSessionId,
  status: 'closed'
});
assert('toggleQuizStatus sets status to closed', toggleRes.success && toggleRes.status === 'closed');

// 16.6 submitQuiz is blocked when quiz is closed
const blockedSubmit = await mockCallApi('submitQuiz', {
  session_id: openSessionId,
  quiz_id: openQuizObj.id,
  mssv: '2451120088',
  answers_json: {}
});
assert('submitQuiz blocked when quiz status is closed', blockedSubmit.success === false);

// Re-open for subsequent tests
await mockCallApi('toggleQuizStatus', {
  session_id: openSessionId,
  status: 'open'
});

// 16.7 OOP C++ Quiz Bank
const oopQuizRes = await mockCallApi('getQuizBySession', {
  session_id: oopSessionId,
  is_admin: true
});
assert('OOP C++ Quiz exists in mock bank', oopQuizRes.success && oopQuizRes.data.quiz !== null && oopQuizRes.data.quiz.title.includes('OOP C++'));
assert('OOP C++ Quiz has 8 core OOP questions with explanations', oopQuizRes.data.quiz.questions_json.length === 8 && Boolean(oopQuizRes.data.quiz.questions_json[0].giaiThich));

// 16.8 getMemberQuizProfile returns streak and pools
const profileRes = await mockCallApi('getMemberQuizProfile', { mssv: '2351120015' });
assert('getMemberQuizProfile returns member streak and badging info', profileRes.success && profileRes.data.streak_days >= 1 && Array.isArray(profileRes.data.badges));
assert('getMemberQuizProfile includes wrong and bookmark pools', Array.isArray(profileRes.data.wrong_q_ids) && Array.isArray(profileRes.data.bookmarked_q_ids));

// 16.9 recordQuizAnswer: Instant Feedback & Wrong Pool auto-management
const answerWrongRes = await mockCallApi('recordQuizAnswer', {
  quiz_id: oopQuizObj.id,
  question_id: 1,
  selected_index: 0, // Sai (chọn 0 thay vì 1)
  mssv: '2351120015'
});
assert('recordQuizAnswer correctly identifies wrong answer', answerWrongRes.success && answerWrongRes.data.is_correct === false);
assert('recordQuizAnswer returns correct answer index and explanation', answerWrongRes.data.correct_answer === 1 && Boolean(answerWrongRes.data.explanation));

// Now answer correctly -> auto-removes from wrong pool
const answerCorrectRes = await mockCallApi('recordQuizAnswer', {
  quiz_id: oopQuizObj.id,
  question_id: 1,
  selected_index: 1, // Đúng
  mssv: '2351120015'
});
assert('recordQuizAnswer correctly identifies right answer', answerCorrectRes.success && answerCorrectRes.data.is_correct === true);

// 16.10 toggleQuestionBookmark
const toggleBmRes = await mockCallApi('toggleQuestionBookmark', {
  quiz_id: oopQuizObj.id,
  question_id: 3,
  mssv: '2351120015'
});
assert('toggleQuestionBookmark toggles state to bookmarked', toggleBmRes.success && typeof toggleBmRes.data.bookmarked === 'boolean');

// 16.11 getPersonalQuizPool returns extracted questions
const poolRes = await mockCallApi('getPersonalQuizPool', {
  mssv: '2351120015',
  pool_type: 'bookmark'
});
assert('getPersonalQuizPool returns bookmarked questions list', poolRes.success && Array.isArray(poolRes.data.questions));

// 16.12 clearWrongHistory resets wrong list
const clearWrongRes = await mockCallApi('clearWrongHistory', { mssv: '2351120015' });
assert('clearWrongHistory succeeds', clearWrongRes.success === true);
const profileAfterClear = await mockCallApi('getMemberQuizProfile', { mssv: '2351120015' });
assert('wrong_q_ids is empty after clearWrongHistory', profileAfterClear.data.wrong_q_ids.length === 0);

// 16.13 resetQuizSubmission allows student to retake 10-minute quiz
const resetSingleRes = await mockCallApi('resetQuizSubmission', {
  quiz_id: openQuizObj.id,
  session_id: openSessionId,
  mssv: '2451120099'
});
assert('resetQuizSubmission succeeds', resetSingleRes.success === true);

// 16.14 resetAllQuizSubmissions resets class submissions and reopens quiz
const resetAllRes = await mockCallApi('resetAllQuizSubmissions', {
  quiz_id: openQuizObj.id,
  session_id: openSessionId
});
assert('resetAllQuizSubmissions succeeds', resetAllRes.success === true);

// --------------------------------------------------------------------
// 17. Testing Single-Question Focus UI & Gamification Trắc Nghiệm
// --------------------------------------------------------------------
console.log('\n--- 17. Testing Single-Question Focus UI & Gamification Trắc Nghiệm ---');

const {
  renderQuizQuestionGridContent,
  renderMemberQuizView,
  renderZenQuestionCard,
  renderZenFooterDock
} = await import('./frontend/modules/templates.js');

// 17.1 renderQuizQuestionGridContent Matrix
const sampleQuestions = [
  { id: 1, cauHoi: 'Tính chất nào ẩn chi tiết cài đặt?', luaChon: ['Kế thừa', 'Đóng gói', 'Đa hình', 'Trừu tượng'], dapAnDung: 1 },
  { id: 2, cauHoi: 'Từ khóa tạo kế thừa trong C++?', luaChon: ['extends', ':', 'inherits', 'implements'], dapAnDung: 1 },
  { id: 3, cauHoi: 'Hàm ảo thuần ảo kết thúc bằng gì?', luaChon: ['= 0', 'virtual', 'abstract', '= null'], dapAnDung: 0 }
];

const gridHtml = renderQuizQuestionGridContent(
  sampleQuestions,
  { 1: 1, 2: 0 }, // currentAnswers
  { 1: { isCorrect: true, correctAnswer: 1 }, 2: { isCorrect: false, correctAnswer: 1 } }, // answerResults
  1, // currentIndex (đang ở câu 2)
  [3] // bookmarkedIds (câu 3 được bookmark)
);

assert('renderQuizQuestionGridContent renders question 1 with emerald (correct) style', gridHtml.includes('border-emerald-500'));
assert('renderQuizQuestionGridContent renders question 2 with rose (wrong) style', gridHtml.includes('border-rose-500'));
assert('renderQuizQuestionGridContent highlights current question with ring indicator', gridHtml.includes('ring-accent'));
assert('renderQuizQuestionGridContent shows star icon for bookmarked question', gridHtml.includes('fa-star') && gridHtml.includes('text-amber-500'));
assert('renderQuizQuestionGridContent assigns jump-quiz-question data-action to buttons', gridHtml.includes('data-action="jump-quiz-question"'));

// 17.2 Zen Focus Arena UI Components (Modal làm bài tập trung toàn màn hình)
const zenQuestionHtml = renderZenQuestionCard(
  sampleQuestions[0],
  0, // safeIndex 0 (câu 1)
  3, // totalCount 3
  1, // selectedOpt
  { isCorrect: true, correctIndex: 1, explanation: 'Đóng gói giúp ẩn thông tin cài đặt' },
  true, // isPractice = true (kích hoạt Instant Feedback & auto-next checkbox)
  false, // isBookmarked
  true // autoNext
);

assert('renderZenQuestionCard renders #1 question counter', zenQuestionHtml.includes('#1'));
assert('renderZenQuestionCard renders keyboard shortcuts hint', zenQuestionHtml.includes('Phím tắt:') && zenQuestionHtml.includes('A-D'));
assert('renderZenQuestionCard renders Instant Explanation for correct answer', zenQuestionHtml.includes('Chính xác tuyệt đối!') && zenQuestionHtml.includes('Đóng gói giúp ẩn thông tin cài đặt'));
assert('renderZenQuestionCard renders choices with select-quiz-option action', zenQuestionHtml.includes('data-action="select-quiz-option"'));
assert('renderZenQuestionCard includes 1.2s auto-next checkbox', zenQuestionHtml.includes('id="chk-quiz-auto-next"') && zenQuestionHtml.includes('1.2s'));

const zenFooterHtml = renderZenFooterDock(0, 3, 1, true, 'MEET_20261019_TEST', 'QUIZ_TEST');
assert('renderZenFooterDock includes Prev and Next navigation buttons', zenFooterHtml.includes('data-action="prev-quiz-question"') && zenFooterHtml.includes('data-action="next-quiz-question"'));
assert('renderZenFooterDock includes Question Grid drawer trigger', zenFooterHtml.includes('data-action="open-quiz-grid-modal"'));

const zenFooterLastHtml = renderZenFooterDock(2, 3, 3, true, 'MEET_20261019_TEST', 'QUIZ_TEST');
assert('renderZenFooterDock on last question includes Submit button', zenFooterLastHtml.includes('data-action="submit-member-quiz"'));

// 17.3 Member Quiz View as Dashboard & Leaderboard (Hiển thị tiến trình & kết quả trong sub-view)
const sampleQuiz = {
  id: 901,
  session_id: 901,
  title: 'Kiểm thử Dashboard & Leaderboard',
  duration_minutes: 15,
  status: 'open',
  questions_json: sampleQuestions
};

const dashboardUnsubmittedHtml = renderMemberQuizView(sampleQuiz, null, {
  memberProfile: { streak_days: 5, wrong_q_ids: [2], bookmarked_q_ids: [3] },
  leaderboard: [
    { mssv: '2251120001', student_name: 'Lê Văn Admin', score: 100, correct_count: 3, total_count: 3, time_spent_seconds: 45 }
  ],
  sessionId: 901
});

assert('renderMemberQuizView Dashboard renders Leaderboard section', dashboardUnsubmittedHtml.includes('Bảng Xếp Hạng Buổi Sinh Hoạt'));
assert('renderMemberQuizView Dashboard renders top 1 member in leaderboard', dashboardUnsubmittedHtml.includes('Lê Văn Admin') && dashboardUnsubmittedHtml.includes('100'));
assert('renderMemberQuizView Dashboard displays Start Official Exam button', dashboardUnsubmittedHtml.includes('data-action="start-official-quiz"'));

const sampleExistingResult = {
  id: 901,
  quiz_id: 901,
  mssv: '2351120015',
  score: 100,
  correct_count: 3,
  total_count: 3,
  is_official: true
};

const dashboardSubmittedHtml = renderMemberQuizView(sampleQuiz, sampleExistingResult, {
  memberProfile: { streak_days: 5, wrong_q_ids: [], bookmarked_q_ids: [1] },
  leaderboard: [
    { mssv: '2351120015', student_name: 'Nguyễn Văn Member', score: 100, correct_count: 3, total_count: 3, time_spent_seconds: 60 }
  ],
  sessionId: 901
});

assert('renderMemberQuizView displays Official Score Card when submitted', dashboardSubmittedHtml.includes('Đã hoàn thành bài thi chính thức'));
assert('renderMemberQuizView submitted state offers Practice Arena button', dashboardSubmittedHtml.includes('Vào Phòng Ôn Luyện Toàn Màn Hình'));
assert('renderMemberQuizView submitted state allows opening Review Drawer', dashboardSubmittedHtml.includes('data-action="open-quiz-review-drawer"'));

// 17.4 Strict Official vs Practice Submission in Mock Backend
const officialRes1 = await mockCallApi('submitQuiz', {
  quiz_id: oopQuizObj.id,
  mssv: '2451120033',
  answers_json: { 1: 1, 2: 1, 3: 2, 4: 1, 5: 2, 6: 1, 7: 1, 8: 2 },
  time_spent_seconds: 120,
  is_practice: false
});
assert('First official exam submission succeeds', officialRes1.success === true);

const officialRes2 = await mockCallApi('submitQuiz', {
  quiz_id: oopQuizObj.id,
  mssv: '2451120033',
  answers_json: { 1: 1, 2: 1, 3: 2, 4: 1, 5: 2, 6: 1, 7: 1, 8: 2 },
  time_spent_seconds: 90,
  is_practice: false
});
assert('Second official exam submission is BLOCKED with ALREADY_SUBMITTED', officialRes2.success === false && officialRes2.errorCode === 'ALREADY_SUBMITTED');

const practiceRes = await mockCallApi('submitQuiz', {
  quiz_id: oopQuizObj.id,
  mssv: '2451120033',
  answers_json: { 1: 1, 2: 1, 3: 2, 4: 1, 5: 2, 6: 1, 7: 1, 8: 2 },
  time_spent_seconds: 80,
  is_practice: true
});
assert('Practice submission is allowed even after official exam submission', practiceRes.success === true);

// 17.5 Zen Arena Modal Presence & Registered Actions in app.js
assert('member.html has #modal-quiz-zen-arena modal', memberHtmlContent.includes('id="modal-quiz-zen-arena"'));
assert('member.html has #modal-quiz-question-grid modal', memberHtmlContent.includes('id="modal-quiz-question-grid"'));
assert('app.js registers start-official-quiz action', appJsContent.includes("'start-official-quiz'"));
assert('app.js registers start-practice-quiz action', appJsContent.includes("'start-practice-quiz'"));
assert('app.js registers open-quiz-review-drawer action', appJsContent.includes("'open-quiz-review-drawer'"));
assert('app.js registers prev-quiz-question action', appJsContent.includes("'prev-quiz-question'"));
assert('app.js registers next-quiz-question action', appJsContent.includes("'next-quiz-question'"));
assert('app.js registers jump-quiz-question action', appJsContent.includes("'jump-quiz-question'"));
assert('app.js registers toggle-quiz-auto-next action', appJsContent.includes("'toggle-quiz-auto-next'"));
assert('app.js registers toggle-quiz-bookmark action', appJsContent.includes("'toggle-quiz-bookmark'"));
assert('app.js registers switch-quiz-pool action', appJsContent.includes("'switch-quiz-pool'"));
assert('app.js registers open-quiz-grid-modal action', appJsContent.includes("'open-quiz-grid-modal'"));
assert('app.js registers close-quiz-grid-modal action', appJsContent.includes("'close-quiz-grid-modal'"));
assert('app.js registers exit-taking-quiz action', appJsContent.includes("'exit-taking-quiz'"));
assert('app.js registers reset-member-quiz-submission action', appJsContent.includes("'reset-member-quiz-submission'"));
assert('app.js registers reset-all-quiz-submissions action', appJsContent.includes("'reset-all-quiz-submissions'"));

// --------------------------------------------------------------------
// 18. Testing GAS Backend Quiz API & Router Contract (Zero Discrepancy)
// --------------------------------------------------------------------
console.log('\n--- 18. Testing GAS Backend Quiz API & Router Contract ---');

const gasConfigContent = fs.readFileSync('./gas-backend/Config.js', 'utf8');
const gasRouterContent = fs.readFileSync('./gas-backend/Router.js', 'utf8');
const gasQuizServiceContent = fs.readFileSync('./gas-backend/Service_Quiz.js', 'utf8');

// 18.1 Config.js Sheet Names and Schema Headers
assert('Config.js defines TRAC_NGHIEM sheet name', gasConfigContent.includes("TRAC_NGHIEM: 'TracNghiem'"));
assert('Config.js defines KET_QUA_TRAC_NGHIEM sheet name', gasConfigContent.includes("KET_QUA_TRAC_NGHIEM: 'KetQuaTracNghiem'"));
assert('Config.js defines HO_SO_TRAC_NGHIEM sheet name', gasConfigContent.includes("HO_SO_TRAC_NGHIEM: 'HoSoTracNghiem'"));

assert('Config.js defines TracNghiem schema headers', gasConfigContent.includes("TracNghiem: ['QuizID', 'SessionID', 'TieuDe', 'MoTa', 'ThoiGianPhut', 'TrangThai', 'NgayTao', 'DanhSachCauHoi', 'SoCauThi']"));
assert('Config.js defines KetQuaTracNghiem schema headers', gasConfigContent.includes("KetQuaTracNghiem: ['ResultID', 'QuizID', 'SessionID', 'MSSV', 'HoTen', 'DiemSo', 'SoCauDung', 'TongSoCau', 'ChiTietTraLoi', 'ThoiGianNop', 'ThoiGianLamGiay', 'IsOfficial']"));
assert('Config.js defines HoSoTracNghiem schema headers', gasConfigContent.includes("HoSoTracNghiem: ['MSSV', 'StreakDays', 'LastActiveDate', 'TotalQuestionsAnswered', 'TotalCorrect', 'Badges', 'WrongQuestionIds', 'BookmarkedQuestionIds']"));

// 18.2 Router.js routing for Quiz actions
assert('Router.js routes saveQuiz', gasRouterContent.includes("case 'saveQuiz':") && gasRouterContent.includes("return saveQuiz(data);"));
assert('Router.js routes toggleQuizStatus', gasRouterContent.includes("case 'toggleQuizStatus':") && gasRouterContent.includes("return toggleQuizStatus(data);"));
assert('Router.js routes deleteQuiz', gasRouterContent.includes("case 'deleteQuiz':") && gasRouterContent.includes("return deleteQuiz("));
assert('Router.js routes resetQuizSubmission', gasRouterContent.includes("case 'resetQuizSubmission':") && gasRouterContent.includes("return resetQuizSubmission(data);"));
assert('Router.js routes resetAllQuizSubmissions', gasRouterContent.includes("case 'resetAllQuizSubmissions':") && gasRouterContent.includes("return resetAllQuizSubmissions(data);"));
assert('Router.js routes getQuizResultsBySession', gasRouterContent.includes("case 'getQuizResultsBySession':") && gasRouterContent.includes("return getQuizResultsBySession("));

// 18.3 Router.js Identity injection on Member actions (Zero Trust Client MSSV)
assert('Router.js injects currentUser.mssv for submitQuiz', gasRouterContent.includes("case 'submitQuiz':") && gasRouterContent.includes("data.mssv = currentUser.mssv;"));
assert('Router.js injects currentUser.mssv for recordQuizAnswer', gasRouterContent.includes("case 'recordQuizAnswer':") && gasRouterContent.includes("data.mssv = currentUser.mssv;"));
assert('Router.js injects currentUser.mssv for toggleQuestionBookmark', gasRouterContent.includes("case 'toggleQuestionBookmark':") && gasRouterContent.includes("data.mssv = currentUser.mssv;"));
assert('Router.js injects currentUser.mssv for clearWrongHistory', gasRouterContent.includes("case 'clearWrongHistory':") && gasRouterContent.includes("clearWrongHistory(currentUser.mssv)"));

// 18.4 Router.js Query routes
assert('Router.js routes getQuizBySession with admin check', gasRouterContent.includes("case 'getQuizBySession':") && gasRouterContent.includes("currentUser.role === CONFIG.ROLES.ADMIN"));
assert('Router.js routes getMemberQuizProfile', gasRouterContent.includes("case 'getMemberQuizProfile':") && gasRouterContent.includes("getMemberQuizProfile("));
assert('Router.js routes getPersonalQuizPool', gasRouterContent.includes("case 'getPersonalQuizPool':") && gasRouterContent.includes("getPersonalQuizPool(currentUser.mssv"));

// 18.5 Service_Quiz.js implementation verification
assert('Service_Quiz.js defines getQuizBySession', gasQuizServiceContent.includes('function getQuizBySession('));
assert('Service_Quiz.js defines saveQuiz', gasQuizServiceContent.includes('function saveQuiz('));
assert('Service_Quiz.js defines toggleQuizStatus', gasQuizServiceContent.includes('function toggleQuizStatus('));
assert('Service_Quiz.js defines deleteQuiz', gasQuizServiceContent.includes('function deleteQuiz('));
assert('Service_Quiz.js defines resetQuizSubmission', gasQuizServiceContent.includes('function resetQuizSubmission('));
assert('Service_Quiz.js defines resetAllQuizSubmissions', gasQuizServiceContent.includes('function resetAllQuizSubmissions('));
assert('Service_Quiz.js defines getQuizResultsBySession', gasQuizServiceContent.includes('function getQuizResultsBySession('));
assert('Service_Quiz.js defines submitQuiz', gasQuizServiceContent.includes('function submitQuiz('));
assert('Service_Quiz.js defines getMemberQuizProfile', gasQuizServiceContent.includes('function getMemberQuizProfile('));
assert('Service_Quiz.js defines recordQuizAnswer', gasQuizServiceContent.includes('function recordQuizAnswer('));
assert('Service_Quiz.js defines toggleQuestionBookmark', gasQuizServiceContent.includes('function toggleQuestionBookmark('));
assert('Service_Quiz.js defines getPersonalQuizPool', gasQuizServiceContent.includes('function getPersonalQuizPool('));
assert('Service_Quiz.js defines clearWrongHistory', gasQuizServiceContent.includes('function clearWrongHistory('));

// 18.6 ScriptLock & Invalidation safety in Service_Quiz.js
assert('Service_Quiz.js uses withScriptLock for race protection', gasQuizServiceContent.includes('withScriptLock('));
assert('Service_Quiz.js invalidates TRAC_NGHIEM cache on write', gasQuizServiceContent.includes('invalidateSheetCache(CONFIG.SHEET_NAMES.TRAC_NGHIEM)'));
assert('Service_Quiz.js invalidates KET_QUA_TRAC_NGHIEM cache on write', gasQuizServiceContent.includes('invalidateSheetCache(CONFIG.SHEET_NAMES.KET_QUA_TRAC_NGHIEM)'));
assert('Service_Quiz.js invalidates HO_SO_TRAC_NGHIEM cache on write', gasQuizServiceContent.includes('invalidateSheetCache(CONFIG.SHEET_NAMES.HO_SO_TRAC_NGHIEM)'));

// 18.7 Admin Exam Question Count (SoCauThi) & Local-First Practice
const adminHtmlContentLocal = fs.readFileSync('./frontend/views/admin.html', 'utf8');
const adminQuizJsContentLocal = fs.readFileSync('./frontend/modules/admin/adminQuiz.js', 'utf8');
const memberQuizJsContentLocal = fs.readFileSync('./frontend/modules/member/memberQuiz.js', 'utf8');

assert('admin.html has #edit-quiz-exam-questions-count input', adminHtmlContentLocal.includes('id="edit-quiz-exam-questions-count"'));
assert('adminQuiz.js passes exam_question_limit in saveQuiz', adminQuizJsContentLocal.includes('exam_question_limit'));
assert('Service_Quiz.js limits unsubmitted exam pool to SoCauThi', gasQuizServiceContent.includes('Number(quizObj.SoCauThi)'));
assert('memberQuiz.js implements Local-First instant evaluation in practice mode', memberQuizJsContentLocal.includes('Chấm điểm tại chỗ tức thì (Local-First: 0ms latency'));

// --- 19. Testing 20/10 Academic Easter Egg & Deterministic Gift Module ---
console.log('\n--- 19. Testing 20/10 Academic Easter Egg & Deterministic Gift Module ---');

const {
  ACADEMIC_GIFTS_2010,
  hashString,
  isFemaleMember,
  getDeterministicGiftForUser,
  getClaimedGift,
  renderGift2010Banner,
  renderGift2010ModalContent,
  renderGift2010UnboxingStage,
  startGiftCardShuffleAnimation,
  stopGiftCardShuffleAnimation
} = await import('./frontend/modules/gift2010.js');

const { renderMemberRow } = await import('./frontend/modules/templates.js');

// 19.1 Mutation Map & Types
assert('MUTATION_INVALIDATION_MAP contains saveMemberGift', Array.isArray(MUTATION_INVALIDATION_MAP.saveMemberGift) && MUTATION_INVALIDATION_MAP.saveMemberGift.includes('getAllMembers'));

const mockMembers = INITIAL_MOCK_DATA.members;
const thuTrang = mockMembers.find(m => m.mssv === '2251120002');
const phuongAnh = mockMembers.find(m => m.mssv === '2351120028');
const dinhHoang = mockMembers.find(m => m.mssv === '257480104007');

assert('INITIAL_MOCK_DATA defines gender: female for Thu Trang', thuTrang && thuTrang.gender === 'female');
assert('INITIAL_MOCK_DATA defines gender: female for Phuong Anh', phuongAnh && phuongAnh.gender === 'female');
assert('INITIAL_MOCK_DATA defines gender: male for Dinh Hoang', dinhHoang && dinhHoang.gender === 'male');
assert('INITIAL_MOCK_DATA defines relational member_gifts collection', Array.isArray(INITIAL_MOCK_DATA.member_gifts) && INITIAL_MOCK_DATA.member_gifts.length > 0);

// 19.2 Gender Identification Logic (isFemaleMember)
assert('isFemaleMember returns true for female members', isFemaleMember(thuTrang) === true && isFemaleMember(phuongAnh) === true);
assert('isFemaleMember returns false for male members', isFemaleMember(dinhHoang) === false);
assert('isFemaleMember returns true only when gender is female', isFemaleMember({ gender: 'female' }) === true && isFemaleMember({ gender: 'male' }) === false);

// 19.3 Deterministic Gift Algorithm
assert('ACADEMIC_GIFTS_2010 defines 3 academic gift types', ACADEMIC_GIFTS_2010.length === 3);
const giftTypes = ['DEADLINE_24H', 'BONUS_10PT', 'VIP_DEBUG'];
assert('ACADEMIC_GIFTS_2010 includes all specified gift IDs', giftTypes.every(id => ACADEMIC_GIFTS_2010.some(g => g.id === id)));

const giftCall1 = getDeterministicGiftForUser(phuongAnh);
const giftCall2 = getDeterministicGiftForUser(phuongAnh);
assert('getDeterministicGiftForUser is deterministic across multiple calls', giftCall1.gift_id === giftCall2.gift_id && giftCall1.claim_code === giftCall2.claim_code);
assert('Deterministic claim_code format matches ITC2010-XXXXX-YYY', /^ITC2010-\d{5}-\d{3}$/.test(giftCall1.claim_code));

// 19.4 Mock Action saveMemberGift & Persistence
const testGiftData = {
  gift_id: giftCall1.gift_id,
  gift_name: giftCall1.gift_name,
  claim_code: giftCall1.claim_code,
  claimed_at: new Date().toISOString(),
  status: 'active'
};
const saveGiftRes = await mockCallApi('saveMemberGift', { mssv: '2351120028', giftData: testGiftData });
assert('mockCallApi saveMemberGift succeeds', saveGiftRes && saveGiftRes.success === true);

const savedMemberGiftsRes = await mockCallApi('getMemberGifts', { mssv: '2351120028' });
const savedGiftEntry = (savedMemberGiftsRes.data || []).find(g => g.claim_code === giftCall1.claim_code);
assert('saveMemberGift persists member gift in member_gifts', Boolean(savedGiftEntry && savedGiftEntry.claim_code === giftCall1.claim_code));
const savedMember = { ...phuongAnh, member_gifts: savedMemberGiftsRes.data || [] };

// 19.5 Task Submission with Gift Code Attached
const subWithGiftRes = await mockCallApi('submitTaskAssignment', {
  task_id: openTaskId,
  mssv: '2351120028',
  student_name: 'Phạm Phương Anh',
  student_email: 'phuonganh.cntt@gmail.com',
  file_name: 'BaoCaoTuan1.pdf',
  gift_code: giftCall1.claim_code
});
assert('submitTaskAssignment accepts gift_code', subWithGiftRes && subWithGiftRes.success === true);
const allSubsRes = await mockCallApi('getAllSubmissions');
const attachedSub = (allSubsRes.data || []).find(s => s.id === subWithGiftRes.id);
assert('Attached submission records 20/10 gift tag', attachedSub && (attachedSub.feedback.includes(giftCall1.claim_code) || attachedSub.file_name.includes(giftCall1.claim_code)));

// 19.6 UI Banner & Admin Table Badge Rendering
const femaleBannerHtml = renderGift2010Banner({ ...phuongAnh, member_gifts: [] });
assert('renderGift2010Banner for female contains 20/10 celebration', femaleBannerHtml.includes('20/10 • Ngày Phụ Nữ Việt Nam') && femaleBannerHtml.includes('open-gift-modal'));

const claimedFemaleBannerHtml = renderGift2010Banner({
  ...phuongAnh,
  member_gifts: [giftCall1]
});
assert('renderGift2010Banner for claimed female displays reward pill', claimedFemaleBannerHtml.includes('🎁 Đã sở hữu:') && claimedFemaleBannerHtml.includes(giftCall1.claim_code));

const maleBannerHtml = renderGift2010Banner(dinhHoang);
assert('renderGift2010Banner for male contains warm reminder and IT wish button', maleBannerHtml.includes('Anh em CLB Tin học VNUF2 đừng quên') && !maleBannerHtml.includes('open-gift-modal') && maleBannerHtml.includes('random-male-wish'));

const memberRowHtml = renderMemberRow(savedMember);
assert('renderMemberRow renders gift badge with claim_code for member with member_gifts', memberRowHtml.includes(giftCall1.claim_code) && memberRowHtml.includes('🎁'));

// 19.7 DOM Template & App Action Wiring
const memberHtmlStr = fs.readFileSync('./frontend/views/member.html', 'utf8');
const appJsStr = readActionRegistrySource();

assert('member.html contains #member-oct20-banner-container', memberHtmlStr.includes('id="member-oct20-banner-container"'));
assert('member.html contains #modal-gift-2010', memberHtmlStr.includes('id="modal-gift-2010"'));
assert('member.html contains #submit-gift-2010-checkbox', memberHtmlStr.includes('id="submit-gift-2010-checkbox"'));
assert('member.html includes .bht-oct20-corner-flower on logo', memberHtmlStr.includes('bht-oct20-corner-flower'));
assert('app.js registers open-gift-modal action', appJsStr.includes("'open-gift-modal':"));
assert('app.js registers close-gift-modal action', appJsStr.includes("'close-gift-modal':"));
assert('app.js registers copy-gift-code action', appJsStr.includes("'copy-gift-code':"));
assert('app.js registers reset-gift-2010 action', appJsStr.includes("'reset-gift-2010':"));
assert('app.js registers preview-gift-2010 action', appJsStr.includes("'preview-gift-2010':"));
assert('app.js registers apply-quiz-bonus-voucher action', appJsStr.includes("'apply-quiz-bonus-voucher':"));
assert('app.js registers random-male-wish action', appJsStr.includes("'random-male-wish':"));
assert('app.js registers shuffle-2010-wish action', appJsStr.includes("'shuffle-2010-wish':"));
assert('app.js registers replay-gift-unboxing action', appJsStr.includes("'replay-gift-unboxing':"));
assert('app.js registers skip-gift-shuffle action', appJsStr.includes("'skip-gift-shuffle':"));
assert('member.html modal-gift-2010 has enlarged layout', memberHtmlStr.includes('max-w-2xl sm:max-w-3xl lg:max-w-4xl'));
assert('renderGift2010UnboxingStage renders 3D shuffle arena and cards', typeof renderGift2010UnboxingStage === 'function' && renderGift2010UnboxingStage().includes('bht-shuffle-arena'));
assert('startGiftCardShuffleAnimation is a valid callable function', typeof startGiftCardShuffleAnimation === 'function');
assert('stopGiftCardShuffleAnimation is a valid callable function', typeof stopGiftCardShuffleAnimation === 'function');

// 19.8 Testing applyQuizBonusVoucher API
await mockCallApi('submitQuiz', {
  session_id: oopSessionId,
  mssv: '2351120015',
  student_name: 'Lê Hoàng Minh',
  answers_json: { 1: 1, 2: 1, 3: 0, 4: 1, 5: 1, 6: 2, 7: 1, 8: 1 },
  time_spent_seconds: 95,
  is_practice: false
});
await mockCallApi('saveMemberGift', {
  mssv: '2351120015',
  giftData: {
    gift_id: 'BONUS_10PT',
    campaign_id: 'OCT20',
    claim_code: 'ITC2010-88888-999'
  }
});

const bonusRes = await mockCallApi('applyQuizBonusVoucher', {
  session_id: oopSessionId,
  mssv: '2351120015',
  claim_code: 'ITC2010-88888-999'
});
assert('mockCallApi applyQuizBonusVoucher succeeds', bonusRes && bonusRes.success === true && bonusRes.data && bonusRes.data.gift && bonusRes.data.gift.status === 'used');

// --------------------------------------------------------------------
// 20. Testing Universal Event & Academic Privilege Campaigns System
// --------------------------------------------------------------------
console.log('\n--- 20. Testing Universal Event & Academic Privilege Campaigns System ---');

const {
  CAMPAIGNS_CATALOG,
  getActiveCampaign,
  getActiveCampaignId,
  renderAdminCampaignSelector
} = await import('./frontend/modules/gift2010.js');

assert('CAMPAIGNS_CATALOG contains OCT20 campaign', !!CAMPAIGNS_CATALOG.OCT20);
assert('CAMPAIGNS_CATALOG contains TET campaign', !!CAMPAIGNS_CATALOG.TET);
assert('CAMPAIGNS_CATALOG contains MARCH8 campaign', !!CAMPAIGNS_CATALOG.MARCH8);
assert('CAMPAIGNS_CATALOG contains ANNIVERSARY campaign', !!CAMPAIGNS_CATALOG.ANNIVERSARY);

// 20.1 Test getAllCampaigns
const allCampsRes = await mockCallApi('getAllCampaigns', {});
assert('getAllCampaigns returns list of campaigns', allCampsRes.success && Array.isArray(allCampsRes.data) && allCampsRes.data.length >= 4);

// 20.2 Test setActiveCampaign (Chuyển sang TET)
const setTetRes = await mockCallApi('setActiveCampaign', { campaign_id: 'TET' });
assert('setActiveCampaign sets active campaign to TET', setTetRes.success && setTetRes.data && setTetRes.data.campaign_id === 'TET');

const activeTet = await mockCallApi('getActiveCampaign', {});
assert('getActiveCampaign reflects TET campaign', activeTet.success && activeTet.data && activeTet.data.campaign_id === 'TET');

// 20.3 Test redeemPrivilegeVoucher on Submission
const redeemSubRes = await mockCallApi('redeemPrivilegeVoucher', {
  claim_code: 'ITC-TET-2027-GOLD',
  target_type: 'SUBMISSION',
  target_id: subWithGiftRes.id,
  mssv: '2351120028',
  effect_type: 'EXTEND_DEADLINE',
  effect_value: 48
});
assert('redeemPrivilegeVoucher applies deadline extension to submission', redeemSubRes.success && redeemSubRes.data.feedback.includes('+48H'));

// 20.4 Test renderAdminCampaignSelector
const selectorHtml = renderAdminCampaignSelector('TET');
assert('renderAdminCampaignSelector renders TET and OCT20 buttons', selectorHtml.includes('data-campaign-id="TET"') && selectorHtml.includes('data-campaign-id="OCT20"'));

// Đưa về OCT20 để giữ trạng thái chuẩn
await mockCallApi('setActiveCampaign', { campaign_id: 'OCT20' });

const adminHtmlStr = fs.readFileSync('./frontend/views/admin.html', 'utf8');
assert('admin.html contains #admin-campaign-selector-card', adminHtmlStr.includes('id="admin-campaign-selector-card"'));
assert('app.js registers switch-admin-campaign action', appJsStr.includes("'switch-admin-campaign':"));

// --------------------------------------------------------------------
// 21. Testing Clean Gift Tools & Student Quiz Ranking Spotlight
// --------------------------------------------------------------------
console.log('\n--- 21. Testing Clean Gift Tools & Student Quiz Ranking Spotlight ---');

// 21.1 Admin Sidebar & Header has NO open-gift-modal
assert('admin.html has NO open-gift-modal in sidebar or header', !adminHtmlStr.includes('data-action="open-gift-modal"'));

// 21.2 Member Gift modal has NO dev testing/reset buttons
const modalGiftHtml = renderGift2010ModalContent({
  gift_id: 'BONUS_10PT',
  gift_name: 'Voucher +10 Điểm Trắc Nghiệm',
  claim_code: 'ITC2010-12345-678'
}, { full_name: 'Nguyễn Thu Trang' });
assert('renderGift2010ModalContent has NO reset-gift-2010 button', !modalGiftHtml.includes('reset-gift-2010'));
assert('renderGift2010ModalContent has NO preview-gift-2010 button', !modalGiftHtml.includes('preview-gift-2010'));
assert('renderGift2010ModalContent renders Personalized Greeting Box', modalGiftHtml.includes('Thân tặng bông hồng công nghệ:') && modalGiftHtml.includes('shuffle-2010-wish'));
assert('renderGift2010ModalContent renders Coupon Ticket with cutouts and stamp', modalGiftHtml.includes('bht-ticket-cutout-left') && modalGiftHtml.includes('VERIFIED • BAN HỌC THUẬT ITC'));
assert('renderGift2010ModalContent copy button has data-full-share attribute', modalGiftHtml.includes('data-full-share=') && modalGiftHtml.includes('gift-2010-code-text'));

// 21.3 renderMemberQuizView shows student rank in top 5
const mockLeaderboardTop5 = [
  { mssv: '2351120015', student_name: 'Vũ Hoàng Long', score: 100, time_spent_seconds: 90 },
  { mssv: '2351120028', student_name: 'Nguyễn Thu Trang', score: 90, time_spent_seconds: 85 }
];
const top5ViewHtml = renderMemberQuizView({
  id: 1,
  session_id: 1,
  title: 'Trắc nghiệm OOP C++',
  questions_json: [{ id: 1, cauHoi: 'Q1' }],
  status: 'open'
}, {
  mssv: '2351120015',
  score: 100,
  correct_count: 1,
  total_count: 1,
  is_official: true
}, {
  sessionId: 1,
  leaderboard: mockLeaderboardTop5,
  currentMssv: '2351120015'
});
assert('renderMemberQuizView displays student rank in spotlight', top5ViewHtml.includes('Hạng #1'));
assert('renderMemberQuizView highlights student row with Bạn badge', top5ViewHtml.includes('Bạn</span>'));

// 21.4 renderMemberQuizView displays student rank even when outside top 5
const mockLeaderboardLong = [
  { mssv: 'SV01', student_name: 'SV 1', score: 100, time_spent_seconds: 50 },
  { mssv: 'SV02', student_name: 'SV 2', score: 95, time_spent_seconds: 55 },
  { mssv: 'SV03', student_name: 'SV 3', score: 90, time_spent_seconds: 60 },
  { mssv: 'SV04', student_name: 'SV 4', score: 85, time_spent_seconds: 65 },
  { mssv: 'SV05', student_name: 'SV 5', score: 80, time_spent_seconds: 70 },
  { mssv: 'SV06', student_name: 'SV 6', score: 75, time_spent_seconds: 75 },
  { mssv: '2351120099', student_name: 'Lê Văn Tám', score: 70, time_spent_seconds: 80 }
];
const outOfTop5Html = renderMemberQuizView({
  id: 1,
  session_id: 1,
  title: 'Trắc nghiệm OOP C++',
  questions_json: [{ id: 1, cauHoi: 'Q1' }],
  status: 'open'
}, {
  mssv: '2351120099',
  score: 70,
  correct_count: 7,
  total_count: 10,
  is_official: true
}, {
  sessionId: 1,
  leaderboard: mockLeaderboardLong,
  currentMssv: '2351120099'
});
assert('renderMemberQuizView displays rank #7 in spotlight', outOfTop5Html.includes('Hạng #7'));
assert('renderMemberQuizView displays separator dots for out-of-top-5', outOfTop5Html.includes('• • •'));
assert('renderMemberQuizView pins out-of-top-5 student row with Bạn badge', outOfTop5Html.includes('Lê Văn Tám') && outOfTop5Html.includes('Bạn</span>'));

// --------------------------------------------------------------------
// 22. Testing Event & Email Automation Management Tab (Campaigns Studio)
// --------------------------------------------------------------------
console.log('\n--- 22. Testing Event & Email Automation Management Tab (Campaigns Studio) ---');

const gasConfigContentLocal = fs.readFileSync('./gas-backend/Config.js', 'utf8');
const gasRouterContent2 = fs.readFileSync('./gas-backend/Router.js', 'utf8');
const adminHtmlContent2 = fs.readFileSync('./frontend/views/admin.html', 'utf8');
const appJsContent2 = readActionRegistrySource();

// 22.1 Config & Router Contracts
assert('Config.js registers saveCampaignConfig in ADMIN_ACTIONS', gasConfigContentLocal.includes("'saveCampaignConfig'"));
assert('Config.js registers sendEventBulkEmail in ADMIN_ACTIONS', gasConfigContentLocal.includes("'sendEventBulkEmail'"));
assert('Config.js registers getAllCampaigns in QUERY_ACTIONS', gasConfigContentLocal.includes("'getAllCampaigns'"));
assert('Config.js registers getActiveCampaign in QUERY_ACTIONS', gasConfigContentLocal.includes("'getActiveCampaign'"));
assert('Router.js routes saveCampaignConfig', gasRouterContent2.includes("case 'saveCampaignConfig':"));
assert('Router.js routes sendEventBulkEmail', gasRouterContent2.includes("case 'sendEventBulkEmail':"));
assert('MUTATION_INVALIDATION_MAP contains saveCampaignConfig', MUTATION_INVALIDATION_MAP.saveCampaignConfig && MUTATION_INVALIDATION_MAP.saveCampaignConfig.includes('getActiveCampaign'));

// 22.2 Admin Tab Navigation & Section Wiring
assert('admin.html has #admin-tab-btn-campaigns sidebar button', adminHtmlContent2.includes('id="admin-tab-btn-campaigns"'));
assert('admin.html has #admin-tab-campaigns section', adminHtmlContent2.includes('id="admin-tab-campaigns"'));
assert('app.js registers select-admin-campaign action', appJsContent2.includes("'select-admin-campaign':"));
assert('app.js registers save-campaign-schedule action', appJsContent2.includes("'save-campaign-schedule':"));
assert('app.js registers insert-campaign-email-tag action', appJsContent2.includes("'insert-campaign-email-tag':"));
assert('app.js registers update-campaign-email-preview action', appJsContent2.includes("'update-campaign-email-preview':"));
assert('app.js registers dispatch-campaign-bulk-email action', appJsContent2.includes("'dispatch-campaign-bulk-email':"));

// 22.3 Mock saveCampaignConfig Action
const saveConfigRes = await mockCallApi('saveCampaignConfig', {
  campaign_id: 'OCT20',
  start_date: '2026-10-20T00:00',
  end_date: '2026-10-21T23:59',
  email_subject: '[VNUF2-ITC] Thân chúc bạn 20/10 tuyệt vời {HoTen}',
  email_template: 'Chào {HoTen}, hộp quà bí ẩn chờ bạn tại {LinkWeb}',
  web_link: 'https://vnuf2-itc.edu.vn/app',
  target_audience: 'female',
  is_active: true
});
assert('saveCampaignConfig succeeds', saveConfigRes && saveConfigRes.success === true);
assert('saveCampaignConfig updates subject, date and web_link', saveConfigRes.data && saveConfigRes.data.config && saveConfigRes.data.config.email_subject.includes('{HoTen}') && saveConfigRes.data.config.web_link === 'https://vnuf2-itc.edu.vn/app');

// 22.4 Mock sendEventBulkEmail Action
const bulkEmailRes = await mockCallApi('sendEventBulkEmail', {
  campaign_id: 'OCT20',
  target_filter: 'female',
  subject: '[VNUF2-ITC] Thân chúc mừng bạn',
  template: 'Thân gửi {HoTen}, mở quà tại: {LinkWeb}',
  web_link: 'https://vnuf2-itc.edu.vn/app'
});
assert('sendEventBulkEmail succeeds', bulkEmailRes && bulkEmailRes.success === true);
assert('sendEventBulkEmail returns sent_count and logs', bulkEmailRes.data && bulkEmailRes.data.sent_count > 0 && Array.isArray(bulkEmailRes.data.logs));

// 22.5 Template Rendering (renderAdminCampaignTabContent)
const { renderAdminCampaignTabContent } = await import('./frontend/modules/templates/campaignTemplates.js');
const sampleAllCampaigns = await mockCallApi('getAllCampaigns', {});
const campaignTabHtml = renderAdminCampaignTabContent({
  campaigns: sampleAllCampaigns.data,
  activeCampaignId: 'OCT20',
  selectedCampaignId: 'OCT20',
  members: INITIAL_MOCK_DATA.members,
  lastDispatch: bulkEmailRes.data
});
assert('renderAdminCampaignTabContent renders Auto Scheduler inputs', campaignTabHtml.includes('id="admin-campaign-start-time"') && campaignTabHtml.includes('id="admin-campaign-end-time"'));
assert('renderAdminCampaignTabContent renders Configurable WebLink input', campaignTabHtml.includes('id="admin-campaign-web-link"'));
assert('renderAdminCampaignTabContent renders Email Editor & Toolbar tags', campaignTabHtml.includes('id="admin-campaign-email-body"') && campaignTabHtml.includes('{LinkWeb}'));
assert('renderAdminCampaignTabContent renders Email Live Mockup preview', campaignTabHtml.includes('id="email-preview-subject"') && campaignTabHtml.includes('id="email-preview-body"') && campaignTabHtml.includes('id="email-preview-cta-btn"'));
// 22.5.1 Test Filtering Email by selected_mssvs
const filteredEmailRes = await mockCallApi('sendEventBulkEmail', {
  campaign_id: 'OCT20',
  target_filter: 'female',
  selected_mssvs: ['2251120002'] // Chỉ gửi riêng cho 1 người
});
assert('sendEventBulkEmail filters by selected_mssvs', filteredEmailRes.success && filteredEmailRes.data.sent_count === 1);
assert('sendEventBulkEmail records selected member MSSV', filteredEmailRes.data.logs[0].mssv === '2251120002');

// 22.5.2 Test Campaign Recipient Selection UI & Actions
assert('app.js registers toggle-campaign-recipient-checkbox action', appJsStr.includes("'toggle-campaign-recipient-checkbox':"));
assert('app.js registers toggle-campaign-select-all action', appJsStr.includes("'toggle-campaign-select-all':"));
assert('app.js registers campaign-select-all-recipients action', appJsStr.includes("'campaign-select-all-recipients':"));
assert('app.js registers campaign-deselect-all-recipients action', appJsStr.includes("'campaign-deselect-all-recipients':"));

assert('renderAdminCampaignTabContent renders recipient checkboxes', campaignTabHtml.includes('js-campaign-recipient-cb') && campaignTabHtml.includes('data-action="toggle-campaign-recipient-checkbox"'));
assert('renderAdminCampaignTabContent renders selection toolbar', campaignTabHtml.includes('data-action="campaign-select-all-recipients"') && campaignTabHtml.includes('data-action="campaign-deselect-all-recipients"'));
assert('renderAdminCampaignTabContent renders selected count badge', campaignTabHtml.includes('id="campaign-selected-count-badge"'));

// 22.5.3 Test Correct Placement of Campaign Selector (Not in members tab, present in campaigns tab)
const membersTabSection = adminHtmlStr.split('id="admin-tab-members"')[1]?.split('id="admin-tab-docs"')[0] || '';
const campaignsTabSection = adminHtmlStr.split('id="admin-tab-campaigns"')[1]?.split('</main>')[0] || '';
assert('admin-tab-members does NOT contain #admin-campaign-selector-card', !membersTabSection.includes('id="admin-campaign-selector-card"'));
assert('admin-tab-campaigns contains #admin-campaign-selector-card', campaignsTabSection.includes('id="admin-campaign-selector-card"'));

// 22.6 GAS Backend Service_Campaign.js & Event Privilege Integration
const serviceCampaignContent = fs.readFileSync('./gas-backend/Service_Campaign.js', 'utf8');
const serviceSubmitContent = fs.readFileSync('./gas-backend/Service_Submit.js', 'utf8');
const serviceQuizContent = fs.readFileSync('./gas-backend/Service_Quiz.js', 'utf8');

assert('Service_Campaign.js defines getAllCampaigns', serviceCampaignContent.includes('function getAllCampaigns('));
assert('Service_Campaign.js defines getActiveCampaign', serviceCampaignContent.includes('function getActiveCampaign('));
assert('Service_Campaign.js defines setActiveCampaign', serviceCampaignContent.includes('function setActiveCampaign('));
assert('Service_Campaign.js defines saveCampaignConfig', serviceCampaignContent.includes('function saveCampaignConfig('));
assert('Service_Campaign.js defines sendEventBulkEmail', serviceCampaignContent.includes('function sendEventBulkEmail('));
assert('Service_Campaign.js supports selectedMssvs in sendEventBulkEmail', serviceCampaignContent.includes('data.selectedMssvs'));
assert('Service_Campaign.js defines redeemPrivilegeVoucher', serviceCampaignContent.includes('function redeemPrivilegeVoucher('));
assert('Service_Campaign.js defines markMemberGiftUsedInSheet', serviceCampaignContent.includes('function markMemberGiftUsedInSheet('));
assert('Service_Campaign.js keeps MailApp outside withScriptLock', !serviceCampaignContent.includes('withScriptLock(function() { MailApp'));
assert('Service_Submit.js records attached giftCode', serviceSubmitContent.includes('payload.giftCode') && serviceSubmitContent.includes('appliedGiftCode'));
assert('Service_Quiz.js marks gift voucher as used', serviceQuizContent.includes('markMemberGiftUsedInSheet(currentMssv, giftCode)'));

// --------------------------------------------------------------------
// 23. Testing Mobile Zalo In-App Browser Helper (Android Intent & iOS Safari Guide)
// --------------------------------------------------------------------
console.log('\n--- 23. Testing Mobile Zalo In-App Browser Helper ---');
const zaloHelperModule = await import('./frontend/modules/zaloHelper.js');
const indexHtmlContent = fs.readFileSync('./frontend/index.html', 'utf8');

assert('zaloHelper.js exports detectZaloEnvironment', typeof zaloHelperModule.detectZaloEnvironment === 'function');
assert('zaloHelper.js exports buildAndroidChromeIntent', typeof zaloHelperModule.buildAndroidChromeIntent === 'function');
assert('zaloHelper.js exports initZaloInAppNotice', typeof zaloHelperModule.initZaloInAppNotice === 'function');
assert('zaloHelper.js exports handleCopyZaloLink', typeof zaloHelperModule.handleCopyZaloLink === 'function');
assert('zaloHelper.js exports handleDismissZaloBanner', typeof zaloHelperModule.handleDismissZaloBanner === 'function');

const testIntent = zaloHelperModule.buildAndroidChromeIntent('https://bht-itc.vnuf2.edu.vn/');
assert('buildAndroidChromeIntent formats intent URL properly', testIntent.startsWith('intent://bht-itc.vnuf2.edu.vn/') && testIntent.includes('package=com.android.chrome'));

assert('index.html contains Fast Android Zalo Intent script in head', indexHtmlContent.includes('Fast Android Zalo Intent') && indexHtmlContent.includes('package=com.android.chrome'));
assert('app.js registers copy-zalo-link action', appJsContent2.includes("'copy-zalo-link':"));
assert('app.js registers dismiss-zalo-banner action', appJsContent2.includes("'dismiss-zalo-banner':"));
assert('app.js calls initZaloInAppNotice', appJsContent2.includes('initZaloInAppNotice();'));

// --------------------------------------------------------------------
// 24. Testing Single-Request Bootstrap & API Bundling Optimization
// --------------------------------------------------------------------
console.log('\n--- 24. Testing Single-Request Bootstrap & API Bundling Optimization ---');
const serviceAuthContent = fs.readFileSync('./gas-backend/Service_Auth.js', 'utf8');
const configGasContent = fs.readFileSync('./gas-backend/Config.js', 'utf8');
const routerGasContent = fs.readFileSync('./gas-backend/Router.js', 'utf8');
const apiJsModule = await import('./frontend/services/api.js');
const mockDataModule = await import('./frontend/services/mockData.js');
const memberModule = await import('./frontend/modules/member.js');
const adminModule = await import('./frontend/modules/admin.js');

assert('Config.js registers getAppInitData in QUERY_ACTIONS', configGasContent.includes("'getAppInitData'"));
assert('Router.js routes getAppInitData', routerGasContent.includes("case 'getAppInitData':"));
assert('Router.js passes includeBootstrap to getAuthStatus', routerGasContent.includes("data.includeBootstrap === true || data.bootstrap === true"));
assert('Service_Auth.js defines getAppInitData', serviceAuthContent.includes('function getAppInitData(currentUser)'));
assert('Service_Auth.js supports includeBootstrap in getAuthStatus', serviceAuthContent.includes('function getAuthStatus(token, cachedMssv, includeBootstrap)'));
assert('Service_Auth.js returns sex and gift2010 in getAuthStatus', serviceAuthContent.includes('sex: cleanSex') && serviceAuthContent.includes('gift2010: currentGift'));
assert('api.js exports hydrateAppFromBootstrap', typeof apiJsModule.hydrateAppFromBootstrap === 'function');
assert('api.js exports getAppInitData', typeof apiJsModule.getAppInitData === 'function');
assert('API_CONFIG.CACHEABLE_ACTIONS includes getAppInitData', apiJsModule.API_CONFIG.CACHEABLE_ACTIONS.includes('getAppInitData'));

const mockAuthRes = await mockDataModule.handleMockAction('getAuthStatus', {
  token: 'MOCK_TOKEN_2351120015',
  includeBootstrap: true
});
assert('mock getAuthStatus with includeBootstrap returns bootstrapData', mockAuthRes && mockAuthRes.status === 'AUTHENTICATED' && mockAuthRes.bootstrapData !== null && Array.isArray(mockAuthRes.bootstrapData.tasks));

const mockInitRes = await mockDataModule.handleMockAction('getAppInitData', {
  mssv: '2351120015',
  role: 'member'
});
assert('mock getAppInitData returns success and bundle structure', mockInitRes && mockInitRes.success === true && Array.isArray(mockInitRes.data.attendance) && Array.isArray(mockInitRes.data.docs));

const hydrated = apiJsModule.hydrateAppFromBootstrap(mockInitRes.data, 'member', '2351120015');
assert('hydrateAppFromBootstrap executes successfully', hydrated === true);

const taskCacheEntry = apiJsModule.getLocalCache('bht_cache_getAllTasks_{}');
assert('hydrateAppFromBootstrap populates getAllTasks cache', taskCacheEntry && JSON.stringify(taskCacheEntry.data).includes('"assignee_type"'));

const attCacheEntry = apiJsModule.getLocalCache('bht_cache_getAttendanceSessions_{}');
assert('hydrateAppFromBootstrap populates getAttendanceSessions cache', attCacheEntry && JSON.stringify(attCacheEntry.data).includes('"session_attendees"'));

assert('member.js initMemberView accepts fetchApi parameter', memberModule.initMemberView.toString().includes('fetchApi'));
assert('admin.js initAdminView accepts fetchApi parameter', adminModule.initAdminView.toString().includes('fetchApi'));

// --------------------------------------------------------------------
// 25. Testing Practice Quiz Draft Persistence & Submit Button Loading Synchronization
// --------------------------------------------------------------------
console.log('\n--- 25. Testing Practice Quiz Draft Persistence & Submit Button Loading Synchronization ---');

const memberQuizContent = fs.readFileSync('./frontend/modules/member/memberQuiz.js', 'utf8');
const appJsContentCurrent = readActionRegistrySource();

assert('memberQuiz.js imports setButtonLoading from ui.js', memberQuizContent.includes('setButtonLoading'));
assert('memberQuiz.js exports getPracticeDraftKey', memberQuizContent.includes('export function getPracticeDraftKey('));
assert('memberQuiz.js exports savePracticeDraft', memberQuizContent.includes('export function savePracticeDraft('));
assert('memberQuiz.js exports clearPracticeDraft', memberQuizContent.includes('export function clearPracticeDraft('));
assert('memberQuiz.js saves practice draft on exit', memberQuizContent.includes("savePracticeDraft(currentSid, currentMemberQuiz ? currentMemberQuiz.id : '', quizPoolType)"));
assert('memberQuiz.js restores practice draft in handleStartPracticeQuiz', memberQuizContent.includes('getPracticeDraftKey(sessionId') && memberQuizContent.includes('Đã khôi phục tiến trình ôn luyện'));
assert('memberQuiz.js calls setButtonLoading(submitBtn, true) in handleSubmitMemberQuiz', memberQuizContent.includes('if (submitBtn) setButtonLoading(submitBtn, true);'));
assert('memberQuiz.js resets setButtonLoading in finally block of handleSubmitMemberQuiz', memberQuizContent.includes('if (submitBtn) setButtonLoading(submitBtn, false);'));
assert('app.js passes button element to handleSubmitMemberQuiz', /'submit-member-quiz':\s*\(el,\s*ev,\s*ds\)\s*=>\s*.*handleSubmitMemberQuiz\(ds\.sessionId,\s*ds\.quizId,\s*el\)/.test(appJsContentCurrent));

// Functional test for draft key and localStorage persistence
const quizModule = await import('./frontend/modules/member/memberQuiz.js');
const testDraftKey = quizModule.getPracticeDraftKey('MEET_TEST', 'QUIZ_TEST', 'session');
assert('getPracticeDraftKey formats key with user mssv and target ID', testDraftKey.startsWith('bht_quiz_practice_draft_') && testDraftKey.includes('QUIZ_TEST'));

quizModule.clearPracticeDraft('MEET_TEST', 'QUIZ_TEST', 'session');
assert('clearPracticeDraft removes draft from localStorage', localStorage.getItem(testDraftKey) === null);

// --------------------------------------------------------------------
// 26. Testing Absence Requests & Leave Application System (Mock API & Contracts)
// --------------------------------------------------------------------
console.log('\n--- 26. Testing Absence Requests & Leave Application System (Mock API & Contracts) ---');

const gasConfigAbsence = fs.readFileSync('./gas-backend/Config.js', 'utf8');
const apiJsAbsence = fs.existsSync('./frontend/services/api/apiConfig.js')
  ? (fs.readFileSync('./frontend/services/api.js', 'utf8') + '\n' + fs.readFileSync('./frontend/services/api/apiConfig.js', 'utf8'))
  : fs.readFileSync('./frontend/services/api.js', 'utf8');

assert('Config.js registers DON_XIN_VANG in SHEET_NAMES', gasConfigAbsence.includes("DON_XIN_VANG: 'DonXinVang'"));
assert('Config.js registers DonXinVang in SCHEMA_HEADERS', gasConfigAbsence.includes("DonXinVang: ["));
assert('Config.js registers submitAbsenceRequest in MEMBER_ACTIONS', gasConfigAbsence.includes("'submitAbsenceRequest'"));
assert('Config.js registers getMemberAbsenceRequests in MEMBER_ACTIONS', gasConfigAbsence.includes("'getMemberAbsenceRequests'"));
assert('Config.js registers cancelAbsenceRequest in MEMBER_ACTIONS', gasConfigAbsence.includes("'cancelAbsenceRequest'"));
assert('Config.js registers getAllAbsenceRequests in ADMIN_ACTIONS', gasConfigAbsence.includes("'getAllAbsenceRequests'"));
assert('Config.js registers reviewAbsenceRequest in ADMIN_ACTIONS', gasConfigAbsence.includes("'reviewAbsenceRequest'"));
assert('Config.js registers getAbsenceRequestsBySession in QUERY_ACTIONS', gasConfigAbsence.includes("'getAbsenceRequestsBySession'"));

assert('MUTATION_INVALIDATION_MAP contains submitAbsenceRequest', MUTATION_INVALIDATION_MAP.submitAbsenceRequest && MUTATION_INVALIDATION_MAP.submitAbsenceRequest.includes('getAttendanceSessions'));
assert('MUTATION_INVALIDATION_MAP contains reviewAbsenceRequest', MUTATION_INVALIDATION_MAP.reviewAbsenceRequest && MUTATION_INVALIDATION_MAP.reviewAbsenceRequest.includes('getAttendanceSessions'));
assert('MUTATION_INVALIDATION_MAP contains cancelAbsenceRequest', MUTATION_INVALIDATION_MAP.cancelAbsenceRequest && MUTATION_INVALIDATION_MAP.cancelAbsenceRequest.includes('getAttendanceSessions'));

assert('api.js CACHEABLE_ACTIONS includes getAbsenceRequestsBySession', apiJsAbsence.includes("'getAbsenceRequestsBySession'"));
assert('api.js CACHEABLE_ACTIONS includes getMemberAbsenceRequests', apiJsAbsence.includes("'getMemberAbsenceRequests'"));
assert('api.js CACHEABLE_ACTIONS includes getAllAbsenceRequests', apiJsAbsence.includes("'getAllAbsenceRequests'"));

// 1. Test nộp đơn xin vắng thành công cho buổi đang mở (openSessionId có is_open: true, 257480104007 chưa có mặt)
const resSubmitAbsence = await mockCallApi('submitAbsenceRequest', {
  session_id: openSessionId,
  mssv: '257480104007',
  reason: 'TRUNG_LICH_HOC',
  details: 'Trùng lịch thi vấn đáp môn Hệ quản trị CSDL',
  evidence_link: 'https://drive.google.com/test'
});
assert('mockCallApi submitAbsenceRequest succeeds for open session', resSubmitAbsence.success === true && resSubmitAbsence.data && resSubmitAbsence.data.id);

// 2. Test chống trùng lặp: gửi lại đơn cho cùng 1 buổi học
const resDuplicateAbsence = await mockCallApi('submitAbsenceRequest', {
  session_id: openSessionId,
  mssv: '257480104007',
  reason: 'VIEC_GIA_DINH',
  details: 'Bận việc riêng'
});
assert('mockCallApi rejects duplicate absence request for same session', resDuplicateAbsence.success === false && resDuplicateAbsence.message.includes('đã gửi đơn'));

// 3. Test CHẶN nộp đơn khi buổi sinh hoạt ĐÃ KẾT THÚC (closedSessionId có is_open: false)
const resClosedAbsence = await mockCallApi('submitAbsenceRequest', {
  session_id: closedSessionId,
  mssv: '2451120033',
  reason: 'LY_DO_SUC_KHOE',
  details: 'Bị cảm sốt'
});
assert('mockCallApi rejects absence request if session is closed', resClosedAbsence.success === false && resClosedAbsence.message.includes('đã kết thúc'));

// 4. Test chống nộp đơn khi đã điểm danh có mặt (openSessionId có 2351120015 có mặt)
const resAttendedAbsence = await mockCallApi('submitAbsenceRequest', {
  session_id: openSessionId,
  mssv: '2351120015',
  reason: 'LY_DO_SUC_KHOE',
  details: 'Bị ốm'
});
assert('mockCallApi rejects absence request if student already attended', resAttendedAbsence.success === false && resAttendedAbsence.message.includes('đã điểm danh có mặt'));

// 5. Test truy vấn đơn của thành viên
const resMemberAbsences = await mockCallApi('getMemberAbsenceRequests', { mssv: '257480104007' });
assert('mockCallApi getMemberAbsenceRequests returns student absences', resMemberAbsences.success === true && resMemberAbsences.data.some(a => a.mssv === '257480104007'));

// 6. Test truy vấn đơn theo buổi học
const resSessionAbsences = await mockCallApi('getAbsenceRequestsBySession', { session_id: openSessionId });
assert('mockCallApi getAbsenceRequestsBySession returns session absences', resSessionAbsences.success === true && resSessionAbsences.data.some(a => a.session_id === openSessionId));

// 7. Test Admin phê duyệt / từ chối đơn xin vắng
const absenceToReview = resSubmitAbsence.data.id;

// 7.1 Test Admin TỪ CHỐI đơn xin vắng (status: rejected)
const resReviewRejected = await mockCallApi('reviewAbsenceRequest', {
  id: absenceToReview,
  status: 'rejected',
  feedback: 'Lý do chưa đủ căn cứ, không duyệt nghỉ có phép.',
  reviewer_mssv: '2251120001'
});
assert('mockCallApi reviewAbsenceRequest saves rejected status properly', resReviewRejected.success === true && resReviewRejected.data.status === 'rejected');

// 7.2 Test Admin CHẤP THUẬN đơn xin vắng (status: approved)
const resReviewAbsence = await mockCallApi('reviewAbsenceRequest', {
  id: absenceToReview,
  status: 'approved',
  feedback: 'Đã duyệt nghỉ có phép. Nhớ xem lại tài liệu và làm bài tập nhé!',
  reviewer_mssv: '2251120001'
});
assert('mockCallApi reviewAbsenceRequest approves absence with feedback', resReviewAbsence.success === true && resReviewAbsence.data.status === 'approved' && resReviewAbsence.data.feedback.includes('Đã duyệt'));

// 8. Test sinh viên hủy đơn khi còn ở trạng thái pending (thành viên 2251120099 nộp cho openSessionId rồi hủy)
const resSubmitToCancel = await mockCallApi('submitAbsenceRequest', {
  session_id: openSessionId,
  mssv: '2251120099',
  reason: 'LY_DO_KHAC',
  details: 'Em đăng ký nhầm'
});
assert('submit pending absence for cancel test succeeds', resSubmitToCancel.success === true && resSubmitToCancel.data && resSubmitToCancel.data.id);

const resCancel = await mockCallApi('cancelAbsenceRequest', {
  id: resSubmitToCancel.data.id,
  mssv: '2251120099'
});
assert('mockCallApi cancelAbsenceRequest succeeds for pending request', resCancel.success === true);

// 8. Testing Absence UI Integration & Event Delegation
const memberHtmlCurrent = fs.readFileSync('./frontend/views/member.html', 'utf8');
const adminHtmlCurrent = fs.readFileSync('./frontend/views/admin.html', 'utf8');
const appJsCurrent2 = readActionRegistrySource();

assert('member.html contains #modal-member-quick-absence singleton modal', memberHtmlCurrent.includes('id="modal-member-quick-absence"'));
assert('member.html contains #form-quick-absence-modal', memberHtmlCurrent.includes('id="form-quick-absence-modal"'));
assert('admin.html contains #admin-detail-absence-tbody', adminHtmlCurrent.includes('id="admin-detail-absence-tbody"'));
assert('app.js registers open-quick-absence-modal action', appJsCurrent2.includes("'open-quick-absence-modal':"));
assert('app.js registers close-quick-absence-modal action', appJsCurrent2.includes("'close-quick-absence-modal':"));
assert('app.js registers cancel-absence-request action', appJsCurrent2.includes("'cancel-absence-request':"));
assert('app.js registers submit-quick-absence-modal form', appJsCurrent2.includes("'submit-quick-absence-modal':"));
assert('app.js registers admin-review-absence action', appJsCurrent2.includes("'admin-review-absence':"));

// 9. Testing Spotlight Card & Session Card absence badge/button rendering
const spotlightWithoutAbsence = renderMemberSpotlightCard(futureSession, false, null);
assert('Spotlight Card renders open-quick-absence-modal button when not absent', spotlightWithoutAbsence.includes('data-action="open-quick-absence-modal"'));

const mockPendingAbsence = {
  id: 801,
  session_id: futureSession.id,
  mssv: '2351120015',
  status: 'pending'
};
const spotlightWithPendingAbsence = renderMemberSpotlightCard(futureSession, false, mockPendingAbsence);
assert('Spotlight Card renders Chờ duyệt đơn vắng badge when absence is pending', spotlightWithPendingAbsence.includes('Chờ duyệt') && spotlightWithPendingAbsence.includes('bht-badge-warn'));

const mockApprovedAbsence = {
  id: 802,
  session_id: futureSession.id,
  mssv: '2351120015',
  status: 'approved'
};
const spotlightWithApprovedAbsence = renderMemberSpotlightCard(futureSession, false, mockApprovedAbsence);
assert('Spotlight Card renders Đã duyệt nghỉ có phép badge when absence is approved', spotlightWithApprovedAbsence.includes('Đã duyệt') && spotlightWithApprovedAbsence.includes('bht-badge-ok'));

const memberSessionCardHtml = memberSessionCardTemplate(futureSession, false, { userAbsence: mockPendingAbsence });
assert('memberSessionCardTemplate renders absence badge', memberSessionCardHtml.includes('Vắng (Chờ duyệt)'));

// 10. Testing Absence Hiding on Closed Sessions
const closedSession = {
  id: 9099,
  title: 'Buổi đã kết thúc',
  is_open: false,
  session_date: '10/10/2026 19:30'
};
const closedCardHtml = memberSessionCardTemplate(closedSession, false, { isOpen: false });
assert('memberSessionCardTemplate does NOT render Báo vắng button when session is closed', !closedCardHtml.includes('data-action="open-quick-absence-modal"'));

const closedSpotlightHtml = renderMemberSpotlightCard(closedSession, false, null);
assert('renderMemberSpotlightCard does NOT render Báo vắng button when session is closed', !closedSpotlightHtml.includes('data-action="open-quick-absence-modal"'));

// 11. Testing renderMemberAttendanceAuditTable with absence statuses
const auditSessions = [
  { id: 1, title: 'B1', is_open: false, session_attendees: [{ mssv: '2351120015' }] },
  { id: 2, title: 'B2', is_open: false, session_attendees: [] },
  { id: 3, title: 'B3', is_open: false, session_attendees: [] },
  { id: 4, title: 'B4', is_open: true, session_attendees: [] }
];
const auditAbsences = [
  { session_id: 2, mssv: '2351120015', status: 'approved' },
  { session_id: 4, mssv: '2351120015', status: 'pending' }
];
const auditHtmlResult = renderMemberAttendanceAuditTable(auditSessions, '2351120015', 'ALL', auditAbsences);
assert('Audit table renders Có mặt for S1', auditHtmlResult.includes('Có mặt'));
assert('Audit table renders Vắng có phép for S2', auditHtmlResult.includes('Vắng có phép'));
assert('Audit table renders Vắng for unexcused closed session S3', auditHtmlResult.includes('Vắng') && !auditHtmlResult.includes('Có mặt</td>'));
assert('Audit table renders Chờ duyệt vắng for S4', auditHtmlResult.includes('Chờ duyệt vắng'));

// 12. Testing calculateDrlProgress with absence breakdown
const drlWithAbs = calculateDrlProgress(3, 5, 2, 3, 1, 1, 0);
assert('calculateDrlProgress preserves excusedCount and unexcusedCount', drlWithAbs.excusedCount === 1 && drlWithAbs.unexcusedCount === 1);

// --- 27. Testing Manual Check-In & Absence Review Modal Popup ---
console.log('\n--- 27. Testing Manual Check-In & Absence Review Modal Popup ---');
const cfgManualCheckin = fs.readFileSync('./gas-backend/Config.js', 'utf8');
const routerManualCheckin = fs.readFileSync('./gas-backend/Router.js', 'utf8');
const adminViewManualCheckin = fs.readFileSync('./frontend/views/admin.html', 'utf8');
const appManualCheckin = readActionRegistrySource();

assert('Config.js registers adminManualCheckIn in ADMIN_ACTIONS', cfgManualCheckin.includes("'adminManualCheckIn'"));
assert('Router.js routes adminManualCheckIn', routerManualCheckin.includes("case 'adminManualCheckIn':"));
assert('MUTATION_INVALIDATION_MAP contains adminManualCheckIn', Array.isArray(MUTATION_INVALIDATION_MAP.adminManualCheckIn) && MUTATION_INVALIDATION_MAP.adminManualCheckIn.includes('getAttendanceSessions'));

// Test mockCallApi adminManualCheckIn
const manualMssv = 'MANUAL_' + Date.now();
const resManualCheckin = await mockCallApi('adminManualCheckIn', {
  session_id: openSessionId,
  mssv: manualMssv
});
assert('mockCallApi adminManualCheckIn succeeds for valid MSSV', resManualCheckin.success === true && resManualCheckin.data && resManualCheckin.data.mssv === manualMssv && resManualCheckin.data.method === 'admin_manual');

const resDuplicateCheckin = await mockCallApi('adminManualCheckIn', {
  session_id: openSessionId,
  mssv: manualMssv
});
assert('mockCallApi rejects duplicate manual check-in', resDuplicateCheckin.success === false);

assert('admin.html has form-admin-manual-checkin', adminViewManualCheckin.includes('id="form-admin-manual-checkin"'));
assert('admin.html has admin-detail-absence-pagination', adminViewManualCheckin.includes('id="admin-detail-absence-pagination"'));
assert('admin.html has modal-admin-review-absence', adminViewManualCheckin.includes('id="modal-admin-review-absence"'));
assert('app.js registers submit-admin-manual-checkin form action', appManualCheckin.includes("'submit-admin-manual-checkin'"));
assert('app.js registers open-admin-review-absence-modal action', appManualCheckin.includes("'open-admin-review-absence-modal'"));
assert('app.js registers close-admin-review-absence-modal action', appManualCheckin.includes("'close-admin-review-absence-modal'"));
assert('app.js registers submit-admin-review-absence-modal action', appManualCheckin.includes("'submit-admin-review-absence-modal'"));

console.log('\n--- 28. Testing MSSV Normalization, Drag & Drop Dropzone, and Anti-Spam Button States ---');
const memberJsSource = fs.readFileSync('./frontend/modules/member.js', 'utf8');
const adminSessionsJsSource = fs.readFileSync('./frontend/modules/admin/adminSessions.js', 'utf8');
const memberSubmissionsJsSource = fs.readFileSync('./frontend/modules/member/memberSubmissions.js', 'utf8');

assert('member.js normalizes MSSV safely with String().trim().toUpperCase() for excused calculation',
  memberJsSource.includes("String(a.mssv || '').trim().toUpperCase() === cleanMssv")
);

assert('member.js imports isIdEqual for safe identifier comparison',
  memberJsSource.includes('isIdEqual') && /import[\s\S]*?isIdEqual[\s\S]*?from\s*['"]\.\/ui\.js['"]/.test(memberJsSource)
);

assert('adminSessions.js normalizes MSSV and falls back to a.student_name for student name display',
  adminSessionsJsSource.includes("const cleanMssv = String(a.mssv || '').trim().toUpperCase()") &&
  adminSessionsJsSource.includes("(mem && mem.full_name) || a.student_name")
);

assert('adminSessions.js implements button loading and disabled state during review',
  adminSessionsJsSource.includes("setButtonLoading(activeBtn, true)") &&
  adminSessionsJsSource.includes("otherBtn.disabled = true")
);

assert('memberSubmissions.js exports initDropzoneEvents',
  memberSubmissionsJsSource.includes("export function initDropzoneEvents()")
);

assert('memberSubmissions.js implements drag & drop dropzone handling',
  memberSubmissionsJsSource.includes("dropzone.addEventListener('drop'") &&
  memberSubmissionsJsSource.includes("'dragover'")
);

assert('memberSubmissions.js implements anti-double-submission flag',
  memberSubmissionsJsSource.includes("form.dataset.isSubmitting === 'true'") &&
  memberSubmissionsJsSource.includes("form.dataset.isSubmitting = 'true'")
);

console.log('\n--- 29. Testing Universal Campaign Isolation & Safe Deactivation ---');
const gift2010JsSource = fs.readFileSync('./frontend/modules/gift2010.js', 'utf8');

assert('gift2010.js getActiveCampaignId defaults to NONE instead of hardcoded OCT20',
  gift2010JsSource.includes("return 'NONE';")
);

assert('member.js loadMemberData fetches getActiveCampaign for real-time synchronization',
  memberJsSource.includes("callApi('getActiveCampaign', {}, { skipCache })") &&
  memberJsSource.includes("appState.activeCampaign = campRes.data || null")
);

assert('memberSubmissions.js allows attaching valid claimed gift even without active campaign',
  memberSubmissionsJsSource.includes("claimedGift && claimedGift.claim_code && claimedGift.status === 'active' && !claimedGift.used_at") &&
  memberSubmissionsJsSource.includes("giftContainer.classList.remove('hidden')")
);

assert('gift2010.js renderGift2010Banner displays permanent academic privilege box when campaign is NONE',
  gift2010JsSource.includes('banner-academic-privilege') &&
  gift2010JsSource.includes('Hộp Quà Đặc Quyền Học Thuật')
);

console.log('\n--- 30. Testing Logo Corner Flower Dynamic Isolation & Universal Anti-Spam Delegation ---');
const domJsSource = fs.readFileSync('./frontend/utils/dom.js', 'utf8');
const adminHtmlSource = fs.readFileSync('./frontend/views/admin.html', 'utf8');
const memberHtmlSource = fs.readFileSync('./frontend/views/member.html', 'utf8');

assert('admin.html hides corner flower by default',
  adminHtmlSource.includes('class="bht-oct20-corner-flower js-campaign-corner-flower hidden"')
);

assert('member.html hides corner flower by default',
  memberHtmlSource.includes('class="bht-oct20-corner-flower js-campaign-corner-flower hidden"')
);

assert('gift2010.js exports syncCornerFlower',
  gift2010JsSource.includes('export function syncCornerFlower()')
);

assert('dom.js attachFormDelegation implements automatic anti-spam and button loading',
  domJsSource.includes("formEl.dataset.isSubmitting === 'true'") &&
  domJsSource.includes("setButtonLoading(submitBtn, true)") &&
  domJsSource.includes("setButtonLoading(submitBtn, false)")
);

assert('dom.js attachEventDelegation implements automatic anti-spam click lock',
  domJsSource.includes("actionEl.dataset.isActionBusy === 'true'") &&
  domJsSource.includes("actionEl.dataset.isActionBusy = 'false'")
);

console.log('\n--- 31. Testing Form Submission & Event Delegation Isolation ---');
const appJsSource = readActionRegistrySource();

assert('dom.js attachEventDelegation unconditionally ignores FORM elements',
  domJsSource.includes("actionEl.tagName === 'FORM'")
);

assert('app.js CENTRAL_ACTION_MAP provides fallback for submit-assignment',
  appJsSource.includes("'submit-assignment': (el, ev) =>")
);

assert('memberSubmissions.js wraps upload in Promise and prevents duplicate submit during active upload',
  memberSubmissionsJsSource.includes("new Promise((resolve, reject) =>") &&
  memberSubmissionsJsSource.includes("form._uploadInProgress === true")
);

console.log('\n--- 32. Testing Canonical Supabase v2.2 Helpers & SSOT Config ---');
// 1. SUPABASE_CONFIG
assert('SUPABASE_CONFIG has READ_ACTIONS array', Array.isArray(SUPABASE_CONFIG.READ_ACTIONS));
assert('SUPABASE_CONFIG.READ_ACTIONS contains getAttendanceSessions', SUPABASE_CONFIG.READ_ACTIONS.includes('getAttendanceSessions'));
assert('SUPABASE_CONFIG.READ_ACTIONS contains getAllTasks', SUPABASE_CONFIG.READ_ACTIONS.includes('getAllTasks'));
assert('SUPABASE_CONFIG.READ_ACTIONS contains getAllDocuments', SUPABASE_CONFIG.READ_ACTIONS.includes('getAllDocuments'));
assert('SUPABASE_CONFIG.READ_ACTIONS contains getMemberQuizProfile', SUPABASE_CONFIG.READ_ACTIONS.includes('getMemberQuizProfile'));

assert('SUPABASE_CONFIG has GAS_UTILITY_ACTIONS array', Array.isArray(SUPABASE_CONFIG.GAS_UTILITY_ACTIONS));
assert('SUPABASE_CONFIG.GAS_UTILITY_ACTIONS contains OTP/Drive/Email/Backup actions',
  SUPABASE_CONFIG.GAS_UTILITY_ACTIONS.includes('requestLoginOtp') &&
  SUPABASE_CONFIG.GAS_UTILITY_ACTIONS.includes('verifyLoginOtp') &&
  SUPABASE_CONFIG.GAS_UTILITY_ACTIONS.includes('sendEventBulkEmail') &&
  SUPABASE_CONFIG.GAS_UTILITY_ACTIONS.includes('createAttendanceSessionDriveFolders') &&
  SUPABASE_CONFIG.GAS_UTILITY_ACTIONS.includes('exportAllSheetsData')
);

assert('SUPABASE_CONFIG has WRITE_ACTIONS array', Array.isArray(SUPABASE_CONFIG.WRITE_ACTIONS));
assert('SUPABASE_CONFIG.WRITE_ACTIONS contains addDocument', SUPABASE_CONFIG.WRITE_ACTIONS.includes('addDocument'));
assert('SUPABASE_CONFIG.WRITE_ACTIONS contains updateWrongQuestions', SUPABASE_CONFIG.WRITE_ACTIONS.includes('updateWrongQuestions'));
assert('SUPABASE_CONFIG.WRITE_ACTIONS contains recordQuizAnswer', SUPABASE_CONFIG.WRITE_ACTIONS.includes('recordQuizAnswer'));
assert('SUPABASE_CONFIG.WRITE_ACTIONS contains resetMemberEmail', SUPABASE_CONFIG.WRITE_ACTIONS.includes('resetMemberEmail'));
assert('SUPABASE_CONFIG.WRITE_ACTIONS contains claimWeeklyQuests', SUPABASE_CONFIG.WRITE_ACTIONS.includes('claimWeeklyQuests'));

// 2. normalizeSupabaseResponse
const normSuccess = normalizeSupabaseResponse([{ id: 1 }]);
assert('normalizeSupabaseResponse returns { success: true, data } on success', normSuccess.success === true && normSuccess.data[0].id === 1);
const normErr = normalizeSupabaseResponse(null, { code: 'PGRST116', message: 'Not found' });
assert('normalizeSupabaseResponse returns { success: false, errorCode, message } on error', normErr.success === false && normErr.errorCode === 'PGRST116');

// 3. buildDriveFolderUrl
assert('buildDriveFolderUrl constructs Drive folder URL from raw ID', buildDriveFolderUrl('1FolderDriveId12345') === 'https://drive.google.com/drive/folders/1FolderDriveId12345');
assert('buildDriveFolderUrl preserves full https URL as-is', buildDriveFolderUrl('https://drive.google.com/drive/folders/abc123') === 'https://drive.google.com/drive/folders/abc123');
assert('buildDriveFolderUrl returns empty string for null/empty', buildDriveFolderUrl('') === '' && buildDriveFolderUrl(null) === '');

// 4. getSessionAttendeeMssvs
const sampleCanonicalSession = {
  id: 301,
  title: 'Chuyên đề Supabase v2.2',
  is_open: true,
  session_attendees: [
    { session_id: 301, mssv: '2251120001', checkin_at: '2026-11-24T10:00:00Z', method: 'pin' },
    { session_id: 301, mssv: ' 2251120002 ', checkin_at: '2026-11-24T10:05:00Z', method: 'admin_manual' },
    { session_id: 301, mssv: '2251120001', checkin_at: '2026-11-24T10:06:00Z', method: 'pin' }
  ]
};
const attendeeMssvs = getSessionAttendeeMssvs(sampleCanonicalSession);
assert('getSessionAttendeeMssvs extracts unique normalized MSSVs from session_attendees',
  Array.isArray(attendeeMssvs) && attendeeMssvs.length === 2 && attendeeMssvs.includes('2251120001') && attendeeMssvs.includes('2251120002')
);
assert('getSessionAttendeeMssvs returns empty array for invalid/empty session',
  getSessionAttendeeMssvs(null).length === 0 && getSessionAttendeeMssvs({}).length === 0
);

// 5. getMemberCoins
assert('getMemberCoins reads direct coins_balance field', getMemberCoins({ mssv: '2351120015', coins_balance: 180 }) === 180);
assert('getMemberCoins reads joined member_wallets object', getMemberCoins({ mssv: '2351120015', member_wallets: { coins_balance: 250 } }) === 250);
assert('getMemberCoins reads joined member_wallets array', getMemberCoins({ mssv: '2351120015', member_wallets: [{ coins_balance: 320 }] }) === 320);
assert('getMemberCoins returns 0 safely when wallet missing or null', getMemberCoins(null) === 0 && getMemberCoins({ mssv: '2351120015' }) === 0);

// 6. Verify tryQuerySupabase returns structured response when client unavailable in Node offline test
const fallbackRes = await tryQuerySupabase('getAttendanceSessions', {});
assert('tryQuerySupabase returns structured response in Node environment', fallbackRes !== null && typeof fallbackRes === 'object' && 'success' in fallbackRes);

// 7. Verify gas-backend/Service_SupabaseSync.js exists and exports syncToSupabase, pingSupabaseKeepAlive, pullSupabaseNightlyBackup, setupNightlyBackupTrigger
const syncJsSource = fs.readFileSync('./gas-backend/Service_SupabaseSync.js', 'utf8');
assert('Service_SupabaseSync.js exports syncToSupabase function', syncJsSource.includes('function syncToSupabase('));
assert('Service_SupabaseSync.js exports pingSupabaseKeepAlive function', syncJsSource.includes('function pingSupabaseKeepAlive('));
assert('Service_SupabaseSync.js exports setupSupabaseKeepAliveTrigger function', syncJsSource.includes('function setupSupabaseKeepAliveTrigger('));
assert('Service_SupabaseSync.js exports pullSupabaseNightlyBackup function', syncJsSource.includes('function pullSupabaseNightlyBackup('));
assert('Service_SupabaseSync.js exports setupNightlyBackupTrigger function', syncJsSource.includes('function setupNightlyBackupTrigger('));
assert('Config.js defines CONFIG.SUPABASE configuration', fs.readFileSync('./gas-backend/Config.js', 'utf8').includes('SUPABASE:'));

// ==========================================
// 33. TESTING 2D ROADMAP, WEEKLY QUESTS, PRIVILEGE SHOP & REALTIME ARENA
// ==========================================
console.log('\n--- 33. Testing 2D Roadmap, Weekly Quests, Privilege Shop & Realtime Arena ---');

import { renderRoadmapMapHtml, renderWeeklyQuestHubHtml } from './frontend/modules/templates.js';
import { memberSessionViewMode, setMemberSessionViewMode } from './frontend/modules/member/memberSessions.js';
import { PRIVILEGE_SHOP_ITEMS } from './frontend/modules/gift2010.js';
import { joinRealtimeQuizArena, leaveRealtimeQuizArena, renderRealtimeArenaUI, submitRealtimeArenaAnswer, realtimeArenaState } from './frontend/modules/member/memberQuiz.js';

const mockSessionsForMap = [
  { id: 1, title: 'Nhập môn Git & GitHub', session_date: '2026-10-01', is_open: false, session_attendees: [{ mssv: '2351120001' }], category_tag: 'Git' },
  { id: 2, title: 'Xây dựng Web SPA', session_date: '2026-10-08', is_open: true, session_attendees: [], category_tag: 'Web' },
  { id: 3, title: 'Cơ sở Dữ liệu Supabase', session_date: '2026-10-15', is_open: false, session_attendees: [], category_tag: 'Database' }
];

const roadmapHtml = renderRoadmapMapHtml(mockSessionsForMap, '2351120001');
assert('renderRoadmapMapHtml renders bht-roadmap-viewport', roadmapHtml.includes('bht-roadmap-viewport'));
assert('renderRoadmapMapHtml renders bht-roadmap-canvas', roadmapHtml.includes('bht-roadmap-canvas'));
assert('renderRoadmapMapHtml renders SVG winding path', roadmapHtml.includes('stroke-dasharray') && roadmapHtml.includes('d="M '));
assert('renderRoadmapMapHtml renders session nodes with view-member-session-detail', roadmapHtml.includes('data-action="view-member-session-detail"'));
assert('renderRoadmapMapHtml identifies completed node S1 with check icon', roadmapHtml.includes('fa-check'));
assert('renderRoadmapMapHtml identifies active node S2 with pulse ring', roadmapHtml.includes('animate-ping'));

const mockQuests = [
  { id: 'Q_CHECKIN', title: 'Điểm danh chuyên đề', desc: 'Tham gia và điểm danh mã PIN ít nhất 1 buổi sinh hoạt', rewardCoins: 50, completed: true, claimed: false },
  { id: 'Q_SUBMIT', title: 'Hoàn thành bài tập thực hành', desc: 'Nộp ít nhất 1 bài lab hoặc bài tập chuyên đề lên hệ thống', rewardCoins: 100, completed: false, claimed: false }
];

const weeklyQuestHtml = renderWeeklyQuestHubHtml({
  coins_balance: 150,
  streak_days: 4,
  quests: mockQuests,
  canClaimAll: true,
  claimableAmount: 50
});

assert('renderWeeklyQuestHubHtml displays coin balance', weeklyQuestHtml.includes('150') && weeklyQuestHtml.includes('Xu CLB'));
assert('renderWeeklyQuestHubHtml displays weekly quests list', weeklyQuestHtml.includes('Điểm danh chuyên đề') && weeklyQuestHtml.includes('Hoàn thành bài tập thực hành'));
assert('renderWeeklyQuestHubHtml renders claim-weekly-quests action button', weeklyQuestHtml.includes('data-action="claim-weekly-quests"'));
assert('renderWeeklyQuestHubHtml renders open-privilege-shop action button', weeklyQuestHtml.includes('data-action="open-privilege-shop"'));

// Test view mode toggler
assert('memberSessionViewMode initial mode is feed or map', memberSessionViewMode === 'feed' || memberSessionViewMode === 'map');
setMemberSessionViewMode('map');
assert('setMemberSessionViewMode sets mode to map', memberSessionViewMode === 'map');
setMemberSessionViewMode('feed');
assert('setMemberSessionViewMode sets mode to feed', memberSessionViewMode === 'feed');

// Test Privilege Shop Items
assert('PRIVILEGE_SHOP_ITEMS is an array with at least 3 items', Array.isArray(PRIVILEGE_SHOP_ITEMS) && PRIVILEGE_SHOP_ITEMS.length >= 3);
const deadlineItem = PRIVILEGE_SHOP_ITEMS.find(i => i.gift_id === 'DEADLINE_24H');
assert('PRIVILEGE_SHOP_ITEMS has DEADLINE_24H item with 200 coins', Boolean(deadlineItem) && deadlineItem.cost === 200);
const bonusItem = PRIVILEGE_SHOP_ITEMS.find(i => i.gift_id === 'BONUS_10PT');
assert('PRIVILEGE_SHOP_ITEMS has BONUS_10PT item with 300 coins', Boolean(bonusItem) && bonusItem.cost === 300);

// Test claimWeeklyQuests in mockData
const claimRes = await mockCallApi('claimWeeklyQuests', {
  mssv: '2351120099',
  added_coins: 120,
  claimed_quests: ['Q_CHECKIN', 'Q_QUIZ']
});
assert('mockCallApi claimWeeklyQuests succeeds', claimRes.success === true);
assert('mockCallApi claimWeeklyQuests returns added_coins 120', claimRes.data && claimRes.data.added_coins === 120);
assert('mockCallApi claimWeeklyQuests returns claimed_quests array', Array.isArray(claimRes.data && claimRes.data.claimed_quests));

// Test Realtime Arena functions
assert('joinRealtimeQuizArena is a function', typeof joinRealtimeQuizArena === 'function');
assert('leaveRealtimeQuizArena is a function', typeof leaveRealtimeQuizArena === 'function');
assert('renderRealtimeArenaUI is a function', typeof renderRealtimeArenaUI === 'function');
assert('submitRealtimeArenaAnswer is a function', typeof submitRealtimeArenaAnswer === 'function');

// Verify submitRealtimeArenaAnswer records answer without reference errors
realtimeArenaState.currentQuestion = { id: 101, cauHoi: 'Câu hỏi test?', luaChon: ['A', 'B', 'C', 'D'], dapAnDung: 1 };
realtimeArenaState.selectedAnswerIndex = null;
realtimeArenaState.revealedResult = null;
let sentPayload = null;
globalThis.realtimeArenaChannel = { send: (p) => { sentPayload = p; } };
submitRealtimeArenaAnswer(2);
assert('submitRealtimeArenaAnswer sets selectedAnswerIndex correctly', realtimeArenaState.selectedAnswerIndex === 2);

// Test App.js registrations for Phase 2
const appSourceCode = readActionRegistrySource();
assert('app.js registers set-session-view-mode action', appSourceCode.includes("'set-session-view-mode'"));
assert('app.js registers claim-weekly-quests action', appSourceCode.includes("'claim-weekly-quests'"));
assert('app.js registers open-privilege-shop action', appSourceCode.includes("'open-privilege-shop'"));
assert('app.js registers redeem-coins-privilege action', appSourceCode.includes("'redeem-coins-privilege'"));
assert('app.js registers join-realtime-arena action', appSourceCode.includes("'join-realtime-arena'"));

// Test GAS Config & Router for claimWeeklyQuests
assert('Config.js registers claimWeeklyQuests in MEMBER_ACTIONS', fs.readFileSync('./gas-backend/Config.js', 'utf8').includes("'claimWeeklyQuests'"));
assert('Router.js routes claimWeeklyQuests', fs.readFileSync('./gas-backend/Router.js', 'utf8').includes("case 'claimWeeklyQuests':"));
assert('Service_Quiz.js defines claimWeeklyQuests function', fs.readFileSync('./gas-backend/Service_Quiz.js', 'utf8').includes("function claimWeeklyQuests("));

// ==========================================
// 34. TESTING SAVE ARENA RESULTS & REWARDS PERSISTENCE
// ==========================================
console.log('\n--- 34. Testing saveArenaResults API, Data Persistence & Rewards ---');

// 34.1 GAS Backend Configuration & Routing
assert('Config.js registers saveArenaResults in MEMBER_ACTIONS', fs.readFileSync('./gas-backend/Config.js', 'utf8').includes("'saveArenaResults'"));
assert('Config.js registers saveArenaResults in ADMIN_ACTIONS', fs.readFileSync('./gas-backend/Config.js', 'utf8').includes("'saveArenaResults'"));
assert('Router.js routes saveArenaResults', fs.readFileSync('./gas-backend/Router.js', 'utf8').includes("case 'saveArenaResults':"));
assert('Service_Quiz.js defines saveArenaResults function', fs.readFileSync('./gas-backend/Service_Quiz.js', 'utf8').includes("function saveArenaResults("));

// 34.2 Frontend API Cache Invalidation
assert('MUTATION_INVALIDATION_MAP contains saveArenaResults', Array.isArray(MUTATION_INVALIDATION_MAP.saveArenaResults) && MUTATION_INVALIDATION_MAP.saveArenaResults.includes('getQuizBySession') && MUTATION_INVALIDATION_MAP.saveArenaResults.includes('getMemberQuizProfile'));

// 34.3 Mock API Execution - Batch Host Podium Save
const arenaBatchPayload = {
  session_id: oopSessionId,
  quiz_id: oopQuizObj.id,
  results: [
    {
      mssv: '2351120015',
      student_name: 'Lê Hoàng Minh',
      score: 100,
      points: 1850,
      correct_count: 8,
      total_count: 10,
      time_spent_seconds: 42,
      answers_json: { 1: 1, 2: 1, 3: 0, 4: 1, 5: 1, 6: 2, 7: 1, 8: 1 }
    },
    {
      mssv: '2251120002',
      student_name: 'Trần Thị Thu Trang',
      score: 90,
      points: 1620,
      correct_count: 7,
      total_count: 10,
      time_spent_seconds: 55,
      answers_json: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 0, 6: 2, 7: 1, 8: 1 }
    }
  ]
};

const arenaBatchRes = await mockCallApi('saveArenaResults', arenaBatchPayload);
assert('mockCallApi saveArenaResults succeeds for batch', arenaBatchRes.success === true);
assert('saveArenaResults returns saved_count === 2', arenaBatchRes.data && arenaBatchRes.data.saved_count === 2);
assert('saveArenaResults saves records into quiz_results', arenaBatchRes.data.results && arenaBatchRes.data.results.length === 2);

// 34.4 Verify Coin Rewards & Weekly Quest Q_QUIZ Fulfillment
const profileRes1 = await mockCallApi('getMemberQuizProfile', { mssv: '2351120015' });
assert('Winner receives top coin reward', profileRes1.success && profileRes1.data && profileRes1.data.coins_balance >= 100);
assert('Winner profile has Q_QUIZ marked in claimed_quests', profileRes1.data.claimed_quests && profileRes1.data.claimed_quests.includes('Q_QUIZ'));

const profileRes2 = await mockCallApi('getMemberQuizProfile', { mssv: '2251120002' });
assert('Runner-up receives coin reward', profileRes2.success && profileRes2.data && profileRes2.data.coins_balance >= 70);
assert('Runner-up profile has Q_QUIZ marked in claimed_quests', profileRes2.data.claimed_quests && profileRes2.data.claimed_quests.includes('Q_QUIZ'));

// 34.5 Mock API Execution - Single Member Save
const singleArenaRes = await mockCallApi('saveArenaResults', {
  session_id: oopSessionId,
  mssv: '2351120099',
  student_name: 'Nguyễn Văn Đơn',
  score: 80,
  correct_count: 8,
  total_count: 10,
  time_spent_seconds: 60,
  coins_earned: 60
});
assert('mockCallApi saveArenaResults succeeds for single student', singleArenaRes.success === true && singleArenaRes.data.saved_count === 1);
const profileRes3 = await mockCallApi('getMemberQuizProfile', { mssv: '2351120099' });
assert('Single student received custom 60 coins', profileRes3.success && profileRes3.data.coins_balance >= 60);
assert('Single student has Q_QUIZ quest marked', profileRes3.data.claimed_quests && profileRes3.data.claimed_quests.includes('Q_QUIZ'));

// ====================================================================
// 35. Testing Member Quiz 3-States & Admin Toggle Robustness
// ====================================================================
console.log('\n--- 35. Testing Member Quiz 3-States & Admin Toggle Robustness ---');

const dummyQuiz = {
  id: 950,
  session_id: 950,
  title: 'Kiểm Tra Kiến Trúc',
  description: 'Mô tả bài test',
  duration_minutes: 10,
  status: 'closed',
  questions_json: [{ id: 1, cauHoi: 'Câu 1?', luaChon: ['A', 'B'], dapAnDung: 0, giaiThich: 'Giải thích 1' }]
};

// 35.1 State 0: Quiz is null
const htmlState0 = renderMemberQuizView(null, null, { sessionId: 950 });
assert('State 0 renders no quiz message', htmlState0.includes('Chưa có đề trắc nghiệm cho buổi học này'));

// 35.2 State 1: Admin hasn't opened quiz (draft) & student hasn't taken exam
dummyQuiz.status = 'draft';
const htmlState1 = renderMemberQuizView(dummyQuiz, null, { sessionId: 950 });
assert('State 1 renders closed exam badge', htmlState1.includes('Đang Khóa Đề • Chưa Mở Thi'));
assert('State 1 contains draft title', htmlState1.includes('Đề Thi Trắc Nghiệm Đang Chuẩn Bị'));
assert('State 1 does NOT allow entering practice quiz', !htmlState1.includes('Vào Phòng Ôn Luyện Toàn Màn Hình'));
assert('State 1 does NOT allow joining arena', !htmlState1.includes('Tham Gia Đấu Trường Ngay'));

// 35.3 State 2: Admin opened quiz (open) & student hasn't taken exam
dummyQuiz.status = 'open';
const htmlState2 = renderMemberQuizView(dummyQuiz, null, { sessionId: 950 });
assert('State 2 renders live arena badge', htmlState2.includes('Đang Mở Thi Đấu Trực Tiếp'));
assert('State 2 contains join arena action', htmlState2.includes('join-realtime-arena') && htmlState2.includes('Tham Gia Đấu Trường'));
assert('State 2 renders mascot selection buttons', htmlState2.includes('data-action="member-select-arena-avatar"') && htmlState2.includes('Chọn Linh Vật'));
assert('State 2 does NOT show practice room before taking test', !htmlState2.includes('Vào Phòng Ôn Luyện Toàn Màn Hình'));

// 35.4 State 3: Student completed official exam
const dummyResult = {
  id: 951,
  quiz_id: 950,
  session_id: 950,
  mssv: '2351120015',
  student_name: 'Nguyễn Văn A',
  score: 90,
  correct_count: 1,
  total_count: 1,
  is_official: true
};
const htmlState3 = renderMemberQuizView(dummyQuiz, dummyResult, { sessionId: 950, currentMssv: '2351120015' });
assert('State 3 renders practice room badge', htmlState3.includes('Đã Hoàn Thành Thi Đấu • Ôn Luyện Tự Do'));
assert('State 3 renders practice room button', htmlState3.includes('Vào Phòng Ôn Luyện Toàn Màn Hình'));
assert('State 3 renders view review button', htmlState3.includes('open-quiz-review-drawer') && htmlState3.includes('Xem Lời Giải'));
assert('State 3 does NOT show join arena button', !htmlState3.includes('Tham Gia Đấu Trường Ngay'));

// 35.4c Active Arena Room overrides prior userResult while Admin is hosting live Arena
dummyQuiz.status = 'open';
const htmlActiveArena = renderMemberQuizView(dummyQuiz, dummyResult, {
  sessionId: 950,
  currentMssv: '2351120015',
  activeArenaRoom: { id: 10, session_id: 950, status: 'waiting', phase: 'LOBBY' }
});
assert('Active Arena room renders join arena button even if userResult exists', htmlActiveArena.includes('data-action="join-realtime-arena"'));
assert('Active Arena room does NOT lock into practice room while LOBBY/QUESTION', !htmlActiveArena.includes('Vào Phòng Ôn Luyện Toàn Màn Hình'));

const htmlEndedArena = renderMemberQuizView(dummyQuiz, dummyResult, {
  sessionId: 950,
  currentMssv: '2351120015',
  activeArenaRoom: { id: 10, session_id: 950, status: 'completed', phase: 'PODIUM' }
});
assert('Ended Arena room (PODIUM/completed) shows Practice Room when userResult exists', htmlEndedArena.includes('Vào Phòng Ôn Luyện Toàn Màn Hình'));

// 35.4b State 4: Contest completed (quiz closed or leaderboard exists) & student didn't participate in live arena -> Can practice freely!
dummyQuiz.status = 'closed';
const htmlState4 = renderMemberQuizView(dummyQuiz, null, {
  sessionId: 950,
  leaderboard: [
    { mssv: '2251120001', student_name: 'Thí sinh 1', score: 100, time_spent_seconds: 30 }
  ]
});
assert('State 4 renders arena ended & practice badge', htmlState4.includes('Đấu Trường Đã Kết Thúc • Ôn Luyện Tự Do'));
assert('State 4 renders practice button for non-attendee', htmlState4.includes('data-action="start-practice-quiz"') && htmlState4.includes('Vào Phòng Ôn Luyện Tự Do'));
assert('State 4 does NOT show draft title', !htmlState4.includes('Đề Thi Trắc Nghiệm Đang Chuẩn Bị'));

// 35.5 Admin Toggle Status parameter flexibility
const toggleRes1 = await mockCallApi('toggleQuizStatus', {
  session_id: openSessionId,
  target_status: 'open'
});
assert('toggleQuizStatus accepts target_status', toggleRes1.success && toggleRes1.status === 'open');

const toggleRes2 = await mockCallApi('toggleQuizStatus', {
  session_id: openSessionId,
  status: 'closed'
});
assert('toggleQuizStatus accepts status', toggleRes2.success && toggleRes2.status === 'closed');

const toggleRes3 = await mockCallApi('toggleQuizStatus', {
  session_id: openSessionId,
  status: 'open'
});
assert('toggleQuizStatus accepts open status', toggleRes3.success && toggleRes3.status === 'open');

// 35.6 Admin Arena Host & Member Answer Functional Checks
const hostModule = await import('./frontend/modules/admin/adminArenaHost.js');
const hostContent = fs.readFileSync('./frontend/modules/admin/adminArenaHost.js', 'utf8');
assert('adminArenaHost.js handles next question increment correctly', hostContent.includes("const qIndex = (index !== null)") && hostContent.includes("arenaHostState.currentQuestionIndex + 1"));
assert('adminArenaHost.js renders next question button on REVEAL screen', hostContent.includes("data-action=\"${(currentQNum >= totalQ) ? 'host-finish-game' : 'host-start-next-question'}\""));
const memberArenaClientContent = fs.readFileSync('./frontend/modules/member/memberArenaClient.js', 'utf8');
  const submitAnsMatch = memberArenaClientContent.match(/export function submitRealtimeArenaAnswer[\s\S]*?^}/m);
assert('memberQuiz.js submitRealtimeArenaAnswer does not have options reference error', submitAnsMatch && !submitAnsMatch[0].includes('options'));

// 35.7 2.5D Lecture Hall Arena, Floating HUDs & Camera Controller
const { renderClassroom2D } = await import('./frontend/modules/templates/arenaClassroomTemplates.js');
const {
  getArenaCameraState,
  toggleArenaPerspective,
  toggleArenaLeaderboard,
  toggleArenaQuestionPeek,
  resetArenaCamera
} = await import('./frontend/modules/arenaCamera.js');

resetArenaCamera('member');
const hallLobbyHtml = renderClassroom2D({
  status: 'LOBBY',
  role: 'member',
  roomTitle: 'Giảng Đường Demo',
  participants: [
    { mssv: '257480104001', name: 'Nguyễn Văn A', avatar: 'owl', seatIndex: 0 },
    { mssv: '257480104002', name: 'Trần Thị B', avatar: 'fox', seatIndex: 3 }
  ],
  currentMssv: '257480104001',
  allowSeatSelect: true
});
assert('renderClassroom2D renders full-viewport 2.5D shell & viewport',
  hallLobbyHtml.includes('bht-arena-shell') && hallLobbyHtml.includes('data-arena-viewport="member"') && hallLobbyHtml.includes('is-25d'));
assert('renderClassroom2D renders 3 desk blocks and 2 aisles per row',
  hallLobbyHtml.includes('bht-hall-row') && hallLobbyHtml.includes('Lối đi 1') && hallLobbyHtml.includes('Lối đi 2'));
assert('renderClassroom2D renders floating HUD controls (Fullscreen, Leaderboard, 2.5D/2D, Fit)',
  hallLobbyHtml.includes('data-action="arena-toggle-fullscreen"') &&
  hallLobbyHtml.includes('data-action="arena-toggle-leaderboard"') &&
  hallLobbyHtml.includes('data-action="arena-toggle-perspective"') &&
  hallLobbyHtml.includes('data-action="arena-camera-fit"'));

const hallQuestionHtml = renderClassroom2D({
  status: 'QUESTION',
  role: 'admin',
  questionIndex: 0,
  totalQuestions: 5,
  question: { id: 1, cauHoi: 'Câu hỏi kiểm thử?', luaChon: ['A1', 'B1', 'C1', 'D1'] },
  timeRemainingSec: 15,
  durationSec: 20,
  participants: [{ mssv: '257480104001', name: 'Nguyễn Văn A', avatar: 'owl', seatIndex: 0 }],
  answeredMap: { '257480104001': { choiceIndex: 0 } }
});
assert('renderClassroom2D QUESTION phase renders centered focus overlay, dim scrim & locked count',
  hallQuestionHtml.includes('bht-arena-question-focus') &&
  hallQuestionHtml.includes('bht-arena-dim-scrim') &&
  hallQuestionHtml.includes('data-action="arena-toggle-question-peek"') &&
  hallQuestionHtml.includes('1/1'));

toggleArenaPerspective('member');
assert('toggleArenaPerspective switches 2.5D to 2D flat', getArenaCameraState('member').is25D === false);
toggleArenaLeaderboard('member');
const lbStateAfter = getArenaCameraState('member').isLeaderboardOpen;
toggleArenaLeaderboard('member');
assert('toggleArenaLeaderboard toggles leaderboard open state', getArenaCameraState('member').isLeaderboardOpen === !lbStateAfter);
toggleArenaQuestionPeek('member');
assert('toggleArenaQuestionPeek toggles question peek mode', getArenaCameraState('member').isQuestionPeek === true);
resetArenaCamera('member');

// 35.8 Arena Wi-Fi Resilience: Upsert, +2s Grace Period, F5 Room Sync, Local Retry & Atomic RPC Finalize
const {
  savePendingArenaAnswerLocal,
  flushPendingArenaAnswers,
  syncMemberRoomFromDb
} = await import('./frontend/modules/member/memberQuiz.js');

const resMssv1 = '257480104051';
const resMssv2 = '257480104052';
const resilienceSid = closedSessionId;
const syncRoomRes = await mockCallApi('syncArenaRoomState', {
  session_id: resilienceSid,
  quiz_id: 1,
  phase: 'QUESTION',
  status: 'in_progress',
  current_question_index: 1,
  duration_sec: 20,
  question_ends_at: new Date(Date.now() + 12000).toISOString(),
  reset_room: true
});
assert('syncArenaRoomState creates/updates room with question_ends_at', Boolean(syncRoomRes.success && syncRoomRes.room && syncRoomRes.room.id));
const testRoomId = syncRoomRes.room.id;

// Member 1 & Member 2 upsert answers directly (unique room_id, question_index, mssv)
const ans1 = await mockCallApi('submitArenaAnswer', {
  room_id: testRoomId,
  question_index: 1,
  mssv: resMssv1,
  choice_index: 0,
  is_correct: true,
  points_earned: 920,
  time_spent_ms: 3200,
  ends_at: new Date(Date.now() + 10000).toISOString()
});
assert('submitArenaAnswer upserts member 1 answer cleanly', Boolean(ans1.success));

// Upsert same (room_id, question_index, mssv) updates instead of duplicating
const ans1Updated = await mockCallApi('submitArenaAnswer', {
  room_id: testRoomId,
  question_index: 1,
  mssv: resMssv1,
  choice_index: 1,
  is_correct: true,
  points_earned: 950,
  time_spent_ms: 2500,
  ends_at: new Date(Date.now() + 10000).toISOString()
});
assert('submitArenaAnswer upsert is idempotent on (room_id, question_index, mssv)', Boolean(ans1Updated.success));

// Grace period +2s check: 1500ms past ends_at -> ALLOWED; 3500ms past ends_at -> REJECTED
const withinGraceRes = await mockCallApi('submitArenaAnswer', {
  room_id: testRoomId,
  question_index: 1,
  mssv: resMssv2,
  choice_index: 2,
  is_correct: false,
  points_earned: 0,
  time_spent_ms: 19500,
  ends_at: new Date(Date.now() - 1500).toISOString()
});
assert('submitArenaAnswer allows submission within +2s grace period', Boolean(withinGraceRes.success));

const expiredGraceRes = await mockCallApi('submitArenaAnswer', {
  room_id: testRoomId,
  question_index: 1,
  mssv: '257480104053',
  choice_index: 1,
  is_correct: true,
  points_earned: 500,
  time_spent_ms: 20000,
  ends_at: new Date(Date.now() - 3500).toISOString()
});
assert('submitArenaAnswer rejects submission past +2s grace period', expiredGraceRes.success === false);

const qAnswersRes = await mockCallApi('getArenaQuestionAnswers', { room_id: testRoomId, question_index: 1 });
assert('getArenaQuestionAnswers returns deduplicated DB answers for REVEAL',
  Boolean(qAnswersRes.success && Array.isArray(qAnswersRes.answers) && qAnswersRes.answers.length === 2));

// Test localStorage pending answer queue & F5 reconnect syncMemberRoomFromDb
savePendingArenaAnswerLocal(resMssv1, testRoomId, 0, {
  room_id: testRoomId,
  question_index: 0,
  mssv: resMssv1,
  choice_index: 1,
  is_correct: true,
  points_earned: 880,
  time_spent_ms: 4000,
  ends_at: new Date(Date.now() + 10000).toISOString()
});
await flushPendingArenaAnswers(resMssv1, mockCallApi);
const q0Answers = await mockCallApi('getArenaQuestionAnswers', { room_id: testRoomId, question_index: 0 });
assert('flushPendingArenaAnswers retries and syncs localStorage answer to DB',
  Boolean(q0Answers.success && q0Answers.answers.some(a => a.mssv === resMssv1 && a.points_earned === 880)));

const syncedRoom = await syncMemberRoomFromDb(resilienceSid, resMssv1, mockCallApi);
assert('syncMemberRoomFromDb restores active question_index on F5/reconnect',
  Boolean(syncedRoom && Number(syncedRoom.current_question_index) === 1 && realtimeArenaState.roomId === testRoomId));

// Test atomic finalizeArenaRoom & idempotency (no double coin credit)
const walletBeforeFinalize = (await mockCallApi('getMemberQuizProfile', { mssv: resMssv1 })).data.coins_balance || 0;
const finalizeRes1 = await mockCallApi('finalizeArenaRoom', { room_id: testRoomId });
assert('finalizeArenaRoom aggregates quiz_results and awards coins',
  Boolean(finalizeRes1.success && finalizeRes1.saved_count === 2));
const walletAfterFinalize1 = (await mockCallApi('getMemberQuizProfile', { mssv: resMssv1 })).data.coins_balance || 0;
assert('finalizeArenaRoom awards +100 coins to rank #1', walletAfterFinalize1 === walletBeforeFinalize + 100);

const finalizeRes2 = await mockCallApi('finalizeArenaRoom', { room_id: testRoomId });
const walletAfterFinalize2 = (await mockCallApi('getMemberQuizProfile', { mssv: resMssv1 })).data.coins_balance || 0;
assert('finalizeArenaRoom is idempotent (second call does not double-credit coins)',
  Boolean(finalizeRes2.already_finalized && walletAfterFinalize2 === walletAfterFinalize1));

// Verify correct-answer float animation class in REVEAL
const revealHtml = renderClassroom2D({
  status: 'REVEAL',
  role: 'admin',
  question: { id: 1, cauHoi: 'Test?', luaChon: ['A', 'B', 'C', 'D'] },
  correctIndex: 0,
  participants: [
    { mssv: resMssv1, name: 'Winner', avatar: 'owl', seatIndex: 0 },
    { mssv: resMssv2, name: 'Runner', avatar: 'fox', seatIndex: 1 }
  ],
  revealedAnswersMap: {
    [resMssv1]: { choiceIndex: 0, isCorrect: true, pointsEarned: 950 },
    [resMssv2]: { choiceIndex: 2, isCorrect: false, pointsEarned: 0 }
  }
});
assert('REVEAL bubble adds is-correct-float for correct answers and keeps wrong static',
  revealHtml.includes('is-correct is-correct-float') && revealHtml.includes('bht-answer-bubble is-flipped is-wrong'));

const offlineSeatHtml = renderClassroom2D({
  status: 'QUESTION',
  role: 'admin',
  question: { id: 1, cauHoi: 'Test?', luaChon: ['A', 'B', 'C', 'D'] },
  participants: [
    { mssv: resMssv1, name: 'Offline Student', avatar: 'owl', seatIndex: 0, isOffline: true }
  ]
});
assert('renderClassroom2D marks disconnected student seat with is-offline and Offline badge',
  offlineSeatHtml.includes('bht-desk-seat is-occupied  is-offline') && offlineSeatHtml.includes('Offline'));

// Regression check: submitRealtimeArenaAnswer sends choiceIndex fallback & adminRevealArenaAnswer grades string/number keys accurately
let lastBroadcast = null;
globalThis.realtimeArenaChannel = { send: (msg) => { lastBroadcast = msg; } };
realtimeArenaState.roomId = null;
realtimeArenaState.currentQuestion = { id: 99, cauHoi: 'Test key string?', luaChon: ['A', 'B', 'C', 'D'], dapAnDung: '1' };
realtimeArenaState.selectedAnswerIndex = null;
realtimeArenaState.revealedResult = null;
submitRealtimeArenaAnswer(1);
assert('submitRealtimeArenaAnswer includes choiceIndex in STUDENT_ANSWER broadcast fallback',
  Boolean(lastBroadcast && lastBroadcast.payload && lastBroadcast.payload.choiceIndex === 1));

hostModule.arenaHostState.roomId = null;
hostModule.arenaHostState.questions = [{ id: 99, cauHoi: 'Test?', luaChon: ['A', 'B', 'C', 'D'], dapAnDung: '1' }];
hostModule.arenaHostState.currentQuestionIndex = 0;
hostModule.arenaHostState.participants.clear();
hostModule.arenaHostState.participants.set('TESTSV01', { mssv: 'TESTSV01', name: 'Test SV', avatar: 'owl', score: 0, streak: 0 });
hostModule.arenaHostState.currentQuestionAnswers.clear();
hostModule.arenaHostState.currentQuestionAnswers.set('TESTSV01', { choiceIndex: 1, timeSpentMs: 3000 });
let revealSent = null;
hostModule.arenaHostState.channel = { send: (msg) => { revealSent = msg; } };
await hostModule.adminRevealArenaAnswer();
assert('adminRevealArenaAnswer grades matching choiceIndex as isCorrect=true even with string dapAnDung',
  Boolean(revealSent && revealSent.payload && revealSent.payload.studentResults.TESTSV01 && revealSent.payload.studentResults.TESTSV01.isCorrect === true && revealSent.payload.correctIndex === 1));

// Regression check: when DB row had stale is_correct=false/points_earned=0 (e.g. stripped dapAnDung on F5), Host re-grades authoritatively
const regradeSync = await mockCallApi('syncArenaRoomState', {
  session_id: resilienceSid,
  quiz_id: 1,
  phase: 'QUESTION',
  current_question_index: 0,
  duration_sec: 20,
  question_ends_at: new Date(Date.now() + 15000).toISOString(),
  reset_room: true
});
const regradeRoomId = regradeSync.room.id;
await mockCallApi('submitArenaAnswer', {
  room_id: regradeRoomId,
  question_index: 0,
  mssv: 'TESTSV02',
  choice_index: 2,
  is_correct: false,
  points_earned: 0,
  time_spent_ms: 2500
});
hostModule.arenaHostState.roomId = regradeRoomId;
hostModule.arenaHostState.questions = [{ id: 100, cauHoi: 'Regrade?', luaChon: ['A', 'B', 'C', 'D'], dapAnDung: 'C' }];
hostModule.arenaHostState.currentQuestionIndex = 0;
hostModule.arenaHostState.participants.clear();
hostModule.arenaHostState.participants.set('TESTSV02', { mssv: 'TESTSV02', name: 'Test SV2', avatar: 'fox', score: 0, streak: 0 });
hostModule.arenaHostState.currentQuestionAnswers.clear();
let regradeRevealSent = null;
hostModule.arenaHostState.channel = { send: (msg) => { regradeRevealSent = msg; } };
await hostModule.adminRevealArenaAnswer(mockCallApi);
assert('adminRevealArenaAnswer authoritatively awards points & bubble when DB row had stale is_correct=false',
  Boolean(
    regradeRevealSent &&
    regradeRevealSent.payload &&
    regradeRevealSent.payload.studentResults.TESTSV02 &&
    regradeRevealSent.payload.studentResults.TESTSV02.isCorrect === true &&
    regradeRevealSent.payload.studentResults.TESTSV02.points >= 500 &&
    regradeRevealSent.payload.answersByMssv.TESTSV02 &&
    regradeRevealSent.payload.answersByMssv.TESTSV02.choiceIndex === 2
  ));
hostModule.arenaHostState.roomId = null;

// --- 36. Testing Supabase Relational Schema v2.2 Mock Engine & Data Integrity ---
console.log('\n--- 36. Testing Supabase Relational Schema v2.2 Mock Engine & Data Integrity ---');

// 36.1 Initial Collections seeded in INITIAL_MOCK_DATA
assert('INITIAL_MOCK_DATA defines session_attendees collection', Array.isArray(INITIAL_MOCK_DATA.session_attendees) && INITIAL_MOCK_DATA.session_attendees.length >= 40);
assert('INITIAL_MOCK_DATA defines member_gifts collection', Array.isArray(INITIAL_MOCK_DATA.member_gifts) && INITIAL_MOCK_DATA.member_gifts.length >= 19);
assert('INITIAL_MOCK_DATA defines member_wallets collection', Array.isArray(INITIAL_MOCK_DATA.member_wallets) && INITIAL_MOCK_DATA.member_wallets.length >= 60);
assert('INITIAL_MOCK_DATA defines coin_transactions collection', Array.isArray(INITIAL_MOCK_DATA.coin_transactions) && INITIAL_MOCK_DATA.coin_transactions.length >= 20);

// 36.2 Attendance Check-in with PIN: method='pin', timestamp, session_attendees updated
const pinSessionId = openSessionId;
const testPinMssv = '257480104099';
const mockStateBefore = (await import('./frontend/services/mockData.js')).getLocalMockState();
const openSession = mockStateBefore.attendance_sessions.find(s => s.id === pinSessionId);
const pinCheckInRes = await mockCallApi('checkInAttendance', {
  pin_code: openSession.pin_code,
  mssv: testPinMssv
});
assert('checkInAttendance succeeds with valid PIN', pinCheckInRes.success);
assert('checkInAttendance returns new attendee record', pinCheckInRes.data && pinCheckInRes.data.method === 'pin');
assert('checkInAttendance records valid ISO checkin_at', Boolean(pinCheckInRes.data.checkin_at && !isNaN(Date.parse(pinCheckInRes.data.checkin_at))));
assert('checkInAttendance attendee mssv is recorded', pinCheckInRes.data.mssv === testPinMssv);

// Verify query getSessionAttendees
const sessionAttendeesRes = await mockCallApi('getSessionAttendees', { session_id: pinSessionId });
assert('getSessionAttendees retrieves attendees for session', sessionAttendeesRes.success && Array.isArray(sessionAttendeesRes.data));
const foundPinAttendee = sessionAttendeesRes.data.find(a => a.mssv === testPinMssv && a.session_id === pinSessionId);
assert('getSessionAttendees contains the newly checked-in attendee', Boolean(foundPinAttendee && foundPinAttendee.method === 'pin'));

// 36.3 Admin Manual Check-in: method='admin_manual', timestamp, session_attendees updated
const testManualMssv = '257480104088';
const manualCheckInRes = await mockCallApi('adminManualCheckIn', {
  session_id: pinSessionId,
  mssv: testManualMssv,
  note: 'Admin điểm danh bổ sung tại lớp'
});
assert('adminManualCheckIn succeeds', manualCheckInRes.success);
assert('adminManualCheckIn returns manual attendee data', manualCheckInRes.data && manualCheckInRes.data.attendee);
assert('adminManualCheckIn records method admin_manual', manualCheckInRes.data.attendee.method === 'admin_manual');
assert('adminManualCheckIn records valid checkin_at', Boolean(manualCheckInRes.data.attendee.checkin_at));
assert('adminManualCheckIn records custom note', manualCheckInRes.data.attendee.note === 'Admin điểm danh bổ sung tại lớp');

// Verify getAttendanceSessions returns enriched session_attendees array
const allSessionsRes = await mockCallApi('getAttendanceSessions', {});
const targetSession = allSessionsRes.data.find(s => s.id === pinSessionId);
assert('getAttendanceSessions includes session_attendees array in session', targetSession && Array.isArray(targetSession.session_attendees));
assert('targetSession session_attendees contains admin_manual checkin', targetSession.session_attendees.some(a => a.mssv === testManualMssv && a.method === 'admin_manual'));

// 36.4 Member Gifts Lifecycle: saveMemberGift, claim_code, status 'active'
const testGiftMssv = '257480104077';
const giftSaveRes = await mockCallApi('saveMemberGift', {
  mssv: testGiftMssv,
  gift_id: 'BONUS_10PT',
  campaign_id: 'OCT20',
  gift_name: 'Voucher Cộng 10 Điểm Trắc Nghiệm'
});
assert('saveMemberGift succeeds', giftSaveRes.success);
assert('saveMemberGift sets status active', giftSaveRes.data.status === 'active');
assert('saveMemberGift generates claim_code', Boolean(giftSaveRes.data.claim_code && giftSaveRes.data.claim_code.startsWith('ITC2010-')));

// Verify getMemberGifts
const memberGiftsRes = await mockCallApi('getMemberGifts', { mssv: testGiftMssv, status: 'active' });
assert('getMemberGifts returns gifts for mssv', memberGiftsRes.success && memberGiftsRes.data.length > 0);
const savedVoucher = memberGiftsRes.data[0];
assert('savedVoucher has claim_code matching created voucher', savedVoucher.claim_code === giftSaveRes.data.claim_code);
assert('savedVoucher status is active', savedVoucher.status === 'active');

// 36.5 Voucher Application & Single-Use Integrity: applyQuizBonusVoucher marks used
// First create official quiz result for testGiftMssv
const testQuizSessionId = openSessionId;
await mockCallApi('submitQuiz', {
  session_id: testQuizSessionId,
  mssv: testGiftMssv,
  student_name: 'Sinh Viên Test Voucher',
  answers_json: { 1: 0, 2: 1, 3: 2, 4: 1, 5: 0 },
  time_spent_seconds: 180,
  is_practice: false
});

const applyVoucherRes = await mockCallApi('applyQuizBonusVoucher', {
  session_id: testQuizSessionId,
  mssv: testGiftMssv,
  claim_code: savedVoucher.claim_code
});
assert('applyQuizBonusVoucher succeeds for active voucher', applyVoucherRes.success);
assert('applyQuizBonusVoucher returns updated score (+10)', applyVoucherRes.data.new_score > applyVoucherRes.data.old_score);

// Verify voucher marked used in member_gifts
const usedGiftsRes = await mockCallApi('getMemberGifts', { mssv: testGiftMssv, status: 'used' });
assert('Voucher is marked used in member_gifts', usedGiftsRes.data.some(g => g.claim_code === savedVoucher.claim_code && g.status === 'used'));
const usedVoucherEntry = usedGiftsRes.data.find(g => g.claim_code === savedVoucher.claim_code);
assert('Voucher records applied_session_id', usedVoucherEntry.applied_session_id === testQuizSessionId);
assert('Voucher records used_at timestamp', Boolean(usedVoucherEntry.used_at));

// Re-applying must fail (Single-use integrity)
const reapplyRes = await mockCallApi('applyQuizBonusVoucher', {
  session_id: testQuizSessionId,
  mssv: testGiftMssv,
  claim_code: savedVoucher.claim_code
});
assert('Re-applying used voucher is rejected', !reapplyRes.success);

// 36.6 Privilege Shop Redeem: deducts coins, logs VOUCHER_REDEEM, inserts into member_gifts
const testShopMssv = '257480104066';
// Seed wallet with 300 coins
const stateRef = (await import('./frontend/services/mockData.js')).getLocalMockState();
stateRef.member_wallets = stateRef.member_wallets || [];
stateRef.member_wallets = stateRef.member_wallets.filter(w => w.mssv !== testShopMssv);
stateRef.member_wallets.push({
  mssv: testShopMssv,
  coins_balance: 300,
  streak_days: 1,
  last_active_date: '2026-10-21',
  total_answered: 10,
  total_correct: 8,
  badges: [],
  wrong_q_ids: [],
  bookmarked_q_ids: [],
  claimed_quests: []
});
(await import('./frontend/services/mockData.js')).saveLocalMockState(stateRef);

const redeemRes = await mockCallApi('redeemPrivilegeVoucher', {
  mssv: testShopMssv,
  gift_id: 'DEADLINE_24H',
  coins_cost: 200,
  note: 'Đổi thẻ gia hạn deadline 24h'
});
assert('redeemPrivilegeVoucher succeeds with sufficient coins', redeemRes.success);
assert('redeemPrivilegeVoucher deducts coins from wallet', redeemRes.data.coins_balance === 100);
assert('redeemPrivilegeVoucher creates active voucher in member_gifts', redeemRes.data.voucher && redeemRes.data.voucher.status === 'active');
assert('redeemPrivilegeVoucher records transaction in coin_transactions', redeemRes.data.transaction && redeemRes.data.transaction.transaction_type === 'VOUCHER_REDEEM');
assert('Transaction amount is negative (-200)', redeemRes.data.transaction.amount === -200);

// Insufficient balance rejection
const rejectRedeemRes = await mockCallApi('redeemPrivilegeVoucher', {
  mssv: testShopMssv,
  gift_id: 'BONUS_10PT',
  coins_cost: 200
});
assert('redeemPrivilegeVoucher rejects when coins balance is insufficient', !rejectRedeemRes.success);

// Verify getCoinTransactions
const coinTxsRes = await mockCallApi('getCoinTransactions', { mssv: testShopMssv });
assert('getCoinTransactions retrieves transactions for mssv', coinTxsRes.success && coinTxsRes.data.length >= 1);
assert('getCoinTransactions contains VOUCHER_REDEEM transaction', coinTxsRes.data.some(t => t.transaction_type === 'VOUCHER_REDEEM' && t.reference_id === 'DEADLINE_24H'));

// 36.7 Realtime Arena Podium Rewards: coin_transactions ('ARENA_REWARD') and member_wallets credit
const testArenaMssv1 = '257480104051';
const testArenaMssv2 = '257480104052';
const arenaSaveRes = await mockCallApi('saveArenaResults', {
  session_id: closedSessionId,
  quiz_id: 1,
  results: [
    { mssv: testArenaMssv1, student_name: 'Thí sinh Quán Quân', score: 100, points: 1950, correct_count: 10, total_count: 10, time_spent_seconds: 25 },
    { mssv: testArenaMssv2, student_name: 'Thí sinh Á Quân', score: 90, points: 1600, correct_count: 9, total_count: 10, time_spent_seconds: 32 }
  ]
});
assert('saveArenaResults succeeds', arenaSaveRes.success);

const txWinnerRes = await mockCallApi('getCoinTransactions', { mssv: testArenaMssv1 });
assert('Arena winner receives ARENA_REWARD transaction', txWinnerRes.data.some(t => t.transaction_type === 'ARENA_REWARD' && t.amount === 100));

const txRunnerUpRes = await mockCallApi('getCoinTransactions', { mssv: testArenaMssv2 });
assert('Arena runner-up receives ARENA_REWARD transaction', txRunnerUpRes.data.some(t => t.transaction_type === 'ARENA_REWARD' && t.amount === 70));

// --------------------------------------------------------------------
// 37. Testing Supabase UUID Architecture, Dev Bypass OTP & Foreign Table Contract
// --------------------------------------------------------------------
console.log('\n--- 37. Testing Supabase UUID Architecture, Dev Bypass OTP & Foreign Table Contract ---');
{
  // 37.1 Dev Bypass OTP in mockData.js and api.js
  const mockDevBypassRes = await mockCallApi('verifyLoginOtp', {
    mssv: '2351120015',
    otp: '888888'
  });
  assert('verifyLoginOtp succeeds with Dev Bypass OTP 888888', mockDevBypassRes && mockDevBypassRes.success === true);
  const bypassToken = mockDevBypassRes.token || (mockDevBypassRes.data && mockDevBypassRes.data.token);
  assert('Dev Bypass OTP returns valid session token', Boolean(bypassToken));
  assert('Dev Bypass OTP message confirms dev bypass', mockDevBypassRes.message && mockDevBypassRes.message.includes('888888'));

  // Dev Bypass OTP with invalid code fails (length != 6 and not 888888)
  const mockDevFailRes = await mockCallApi('verifyLoginOtp', {
    mssv: '2351120015',
    otp: '1111'
  });
  assert('verifyLoginOtp rejects non-matching OTP', mockDevFailRes && mockDevFailRes.success === false);

  // 37.2 Verify apiMappers.js & mapPgToSheetContract are permanently removed
  assert('frontend/services/api/apiMappers.js has been permanently removed', !fs.existsSync('./frontend/services/api/apiMappers.js'));
  assert('api.js no longer exports mapPgToSheetContract', apiJsModule.mapPgToSheetContract === undefined);

  // 37.3 seedSupabaseV2.js exports INT constants (Schema V2.2)
  const seedModule = await import('./frontend/services/seedSupabaseV2.js');
  const seedSessions = seedModule.SEED_ATTENDANCE_SESSIONS || seedModule.SEED_SESSIONS;
  assert('seedSupabaseV2.js exports SEED_ATTENDANCE_SESSIONS with INT ID', Array.isArray(seedSessions) && seedSessions.every(s => typeof s.id === 'number'));
  assert('seedSupabaseV2.js exports SEED_TASKS with INT ID', Array.isArray(seedModule.SEED_TASKS) && seedModule.SEED_TASKS.every(t => typeof t.id === 'number'));
  assert('seedSupabaseV2.js exports SEED_QUIZZES with INT ID', Array.isArray(seedModule.SEED_QUIZZES) && seedModule.SEED_QUIZZES.every(q => typeof q.id === 'number'));
  assert('seedSupabaseV2.js exports SEED_DOCUMENTS with INT ID', Array.isArray(seedModule.SEED_DOCUMENTS) && seedModule.SEED_DOCUMENTS.every(d => typeof d.id === 'number'));

  // 37.4 Cache-Busting version in index.html is updated
  const currentHtml = fs.readFileSync('./frontend/index.html', 'utf8');
  assert('index.html uses updated cache-busting version ?v=20261124_v20 or higher', /\?v=(2026112[4-9]|2026113\d|202612\d\d|202[7-9]\d{4})_v([2-9]\d|\d{3,})/.test(currentHtml));

  // 37.4b Stage 5 Supabase JWT & Zero-Backdoor Auth Verification
  const apiHelpersSrc = fs.readFileSync('./frontend/services/api/apiHelpers.js', 'utf8');
  const gasAuthSupaSrc = fs.readFileSync('./gas-backend/Service_Auth_Supabase.js', 'utf8');
  const gasRouterSrc = fs.readFileSync('./gas-backend/Router.js', 'utf8');
  assert('apiHelpers.js exports getSupabaseJwt, setSupabaseJwt, clearSupabaseJwt, ensureValidSupabaseSession',
    apiHelpersSrc.includes('export function getSupabaseJwt') &&
    apiHelpersSrc.includes('export function setSupabaseJwt') &&
    apiHelpersSrc.includes('export function clearSupabaseJwt') &&
    apiHelpersSrc.includes('export async function ensureValidSupabaseSession'));
  assert('Service_Auth_Supabase.js implements issueSupabaseSession_, signSupabaseJwt and ALLOW_DEV_OTP',
    gasAuthSupaSrc.includes('function issueSupabaseSession_(') &&
    gasAuthSupaSrc.includes('function signSupabaseJwt(') &&
    gasAuthSupaSrc.includes('ALLOW_DEV_OTP'));
  assert('Router.js routes auth via Supabase without isDevCall backdoor',
    gasRouterSrc.includes('getAuthStatusFromSupabase(') &&
    gasRouterSrc.includes('verifyOtpViaSupabase(') &&
    !gasRouterSrc.includes('isDevCall'));

  // 37.5 Test full members list in INITIAL_MOCK_DATA and login for member 257480104010
  assert('seedSupabaseV2.js exports SEED_MEMBERS with 61 members', seedModule.SEED_MEMBERS && seedModule.SEED_MEMBERS.length === 61);
  const phucMember = INITIAL_MOCK_DATA.members.find(m => m.mssv === '257480104010');
  assert('INITIAL_MOCK_DATA.members includes member 257480104010', phucMember && phucMember.full_name === 'Nguyễn Thiên Phúc');

  // 37.6 Test isIdEqual utility & Flexible String/Number ID lookup
  const { isIdEqual, patchHTML } = await import('./frontend/utils/dom.js');
  assert('isIdEqual matches integer and string', isIdEqual(1, '1') === true);
  assert('isIdEqual matches string and integer', isIdEqual('2', 2) === true);
  assert('isIdEqual matches strings with whitespace', isIdEqual(' 3 ', '3') === true);
  assert('isIdEqual rejects different IDs', isIdEqual('1', '2') === false);
  assert('isIdEqual safely handles null and undefined', isIdEqual(null, '1') === false && isIdEqual(undefined, undefined) === false);

  // 37.7 Test store.js isDataEqual & anti-flicker diffing
  const { isDataEqual } = await import('./frontend/modules/store.js');
  assert('isDataEqual detects equal nested structures', isDataEqual([{ id: 1, title: 'A' }], [{ id: 1, title: 'A' }]) === true);
  assert('isDataEqual detects changed nested structures', isDataEqual([{ id: 1, title: 'A' }], [{ id: 1, title: 'B' }]) === false);

  let tasksNotifyCount = 0;
  const unsubTasksDiff = subscribe('tasks', () => { tasksNotifyCount++; });
  setState({ tasks: [{ id: 99, title: 'Sync Test' }] });
  const countAfterFirstSet = tasksNotifyCount;
  setState({ tasks: [{ id: 99, title: 'Sync Test' }] });
  assert('store.setState skips redundant notification for structurally equal tasks', tasksNotifyCount === countAfterFirstSet);
  setState({ tasks: [{ id: 99, title: 'Sync Test Updated' }] });
  assert('store.setState notifies when tasks content actually changes', tasksNotifyCount === countAfterFirstSet + 1);
  unsubTasksDiff();

  // 37.8 Test patchHTML preserves focused input node and updates sibling text
  const makeMockNode = (nodeType, tagName = '', text = '') => {
    const attrs = new Map();
    const node = {
      nodeType,
      tagName: tagName.toUpperCase(),
      textContent: text,
      childNodes: [],
      attributes: [],
      content: tagName.toUpperCase() === 'TEMPLATE' ? { childNodes: [] } : undefined,
      get id() { return attrs.get('id') || ''; },
      get firstChild() { return this.childNodes[0] || null; },
      get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
      get innerHTML() { return this.childNodes.map(c => c.textContent || '').join(''); },
      set innerHTML(v) {
        if (v === '<input id="q" value="new"><span id="s">Updated</span>') {
          const inp = makeMockNode(1, 'INPUT');
          inp.setAttribute('id', 'q');
          inp.setAttribute('value', 'new');
          const sp = makeMockNode(1, 'SPAN');
          sp.setAttribute('id', 's');
          sp.appendChild(makeMockNode(3, '', 'Updated'));
          this.content = { childNodes: [inp, sp] };
        }
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        this.attributes = Array.from(attrs.entries()).map(([name, value]) => ({ name, value }));
      },
      removeAttribute(k) {
        attrs.delete(k);
        this.attributes = Array.from(attrs.entries()).map(([name, value]) => ({ name, value }));
      },
      appendChild(c) { this.childNodes.push(c); return c; },
      removeChild(c) { this.childNodes = this.childNodes.filter(x => x !== c); return c; },
      replaceChild(n, o) { const i = this.childNodes.indexOf(o); if (i >= 0) this.childNodes[i] = n; return o; },
      insertBefore(n, ref) {
        this.childNodes = this.childNodes.filter(x => x !== n);
        const i = ref ? this.childNodes.indexOf(ref) : -1;
        if (i >= 0) this.childNodes.splice(i, 0, n); else this.childNodes.push(n);
        return n;
      },
      contains(target) { return this === target || this.childNodes.some(c => c.contains && c.contains(target)); },
      cloneNode() { return makeMockNode(this.nodeType, this.tagName, this.textContent); }
    };
    return node;
  };

  const focusedInput = makeMockNode(1, 'INPUT');
  focusedInput.setAttribute('id', 'q');
  focusedInput.setAttribute('value', 'user-typing');
  const statusSpan = makeMockNode(1, 'SPAN');
  statusSpan.setAttribute('id', 's');
  statusSpan.appendChild(makeMockNode(3, '', 'Old'));
  const mockRoot = makeMockNode(1, 'DIV');
  mockRoot.appendChild(focusedInput);
  mockRoot.appendChild(statusSpan);

  const prevDoc = globalThis.document;
  globalThis.document = {
    activeElement: focusedInput,
    createElement: (tag) => makeMockNode(1, tag)
  };
  try {
    patchHTML(mockRoot, '<input id="q" value="new"><span id="s">Updated</span>');
    assert('patchHTML preserves focused input node reference', mockRoot.childNodes[0] === focusedInput);
    assert('patchHTML preserves focused input value attribute', focusedInput.getAttribute('value') === 'user-typing');
    assert('patchHTML updates sibling text node in place', statusSpan.childNodes[0].textContent === 'Updated');
  } finally {
    globalThis.document = prevDoc;
  }

  // 37.9 Test realtimeSync.js exports & async Drive upload sentinel handling
  const realtimeSyncMod = await import('./frontend/services/realtimeSync.js');
  const { buildDriveFolderUrl: buildDriveUrlTest, migrateAppVersionIfNeeded } = await import('./frontend/services/api/apiHelpers.js');
  assert('realtimeSync.js exports startRealtimeSync, stopRealtimeSync, markDataSynced',
    typeof realtimeSyncMod.startRealtimeSync === 'function' &&
    typeof realtimeSyncMod.stopRealtimeSync === 'function' &&
    typeof realtimeSyncMod.markDataSynced === 'function');
  assert('buildDriveFolderUrl returns empty string for UPLOADING and UPLOAD_FAILED',
    buildDriveUrlTest('UPLOADING') === '' && buildDriveUrlTest('UPLOAD_FAILED') === '');

  // 37.10 Test migrateAppVersionIfNeeded preserves Supabase JWT session & clears legacy-only auth
  localStorage.clear();
  localStorage.setItem('bht_mssv', '257480104010');
  localStorage.setItem('bht_supabase_jwt', 'jwt-valid');
  const migNew = migrateAppVersionIfNeeded('test_v1');
  assert('migrateAppVersionIfNeeded preserves Supabase JWT session on upgrade',
    migNew.migrated === true && migNew.clearedLegacyAuth === false && localStorage.getItem('bht_mssv') === '257480104010');
  const migSame = migrateAppVersionIfNeeded('test_v1');
  assert('migrateAppVersionIfNeeded skips when version matches', migSame.migrated === false);

  localStorage.clear();
  localStorage.setItem('bht_mssv', '257480104010');
  localStorage.setItem('bht_token', 'old-gas-token');
  const migLegacy = migrateAppVersionIfNeeded('test_v2');
  assert('migrateAppVersionIfNeeded clears legacy auth lacking Supabase JWT',
    migLegacy.migrated === true && migLegacy.clearedLegacyAuth === true && localStorage.getItem('bht_mssv') === null);
}

// --------------------------------------------------------------------
// 38. Testing 2.5D Classroom Arena VNUF2, Mascot Moods & Overlay
// --------------------------------------------------------------------
console.log('\n--- 38. Testing 2.5D Classroom Arena VNUF2, Mascot Moods & Overlay ---');
{
  const {
    renderPandaTeacherSvg,
    renderMascotSvg,
    renderArenaLeaderboardOverlay,
    renderClassroom2D: renderClassroom25D
  } = await import('./frontend/modules/templates/arenaClassroomTemplates.js');

  // 38.1 Panda Teacher moods: announce & explain
  const pandaAnnounce = renderPandaTeacherSvg('announce');
  const pandaExplain = renderPandaTeacherSvg('explain');
  assert('renderPandaTeacherSvg("announce") renders stopwatch/megaphone markup',
    pandaAnnounce.includes('<svg') && pandaAnnounce.includes('bht-panda-asking') && pandaAnnounce.includes('stroke="#f59e0b"'));
  assert('renderPandaTeacherSvg("explain") renders notebook & pointer markup',
    pandaExplain.includes('<svg') && pandaExplain.includes('bht-panda-idle') && pandaExplain.includes('fill="#e0f2fe"'));

  // 38.2 Mascot 4 moods: idle, thinking, correct, wrong
  const mascotIdle = renderMascotSvg('owl', { mood: 'idle' });
  const mascotThinking = renderMascotSvg('owl', { mood: 'thinking' });
  const mascotCorrect = renderMascotSvg('panda', { mood: 'correct' });
  const mascotWrong = renderMascotSvg('rocket', { mood: 'wrong' });
  assert('renderMascotSvg supports idle mood without mood overlay',
    mascotIdle.includes('<svg') && !mascotIdle.includes('rx="5.5" fill="#0284c7"'));
  assert('renderMascotSvg supports thinking mood with thinking bubble',
    mascotThinking.includes('rx="5.5" fill="#0284c7"'));
  assert('renderMascotSvg supports correct mood with gold star',
    mascotCorrect.includes('fill="#fbbf24"'));
  assert('renderMascotSvg supports wrong mood cleanly',
    mascotWrong.includes('<svg') && mascotWrong.includes('fill="#e11d48"'));

  // 38.3 Leaderboard overlay: close action, score, countdown bar, XSS escape
  const overlayHtml = renderArenaLeaderboardOverlay({
    leaderboard: [
      { mssv: '257480104010', name: '<script>alert(1)</script>', avatar: 'owl', score: 1500, streak: 3, rank: 1 }
    ],
    currentMssv: '257480104010',
    remainingSec: 8,
    totalSec: 12,
    role: 'member'
  });
  assert('renderArenaLeaderboardOverlay includes close data-action button',
    overlayHtml.includes('data-action="arena-close-leaderboard-overlay"') && overlayHtml.includes('data-arena-role="member"'));
  assert('renderArenaLeaderboardOverlay displays score and countdown bar',
    overlayHtml.includes('1500') && overlayHtml.includes('Tự đóng sau 8s') && overlayHtml.includes('bht-arena-lb-countdown-bar'));
  assert('renderArenaLeaderboardOverlay escapes XSS in participant name',
    !overlayHtml.includes('<script>') && overlayHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));

  // 38.4 renderClassroom2D with mcActionBanner, leaderboardOverlay, teacherMood & score float in REVEAL
  const classroomRevealHtml = renderClassroom25D({
    status: 'REVEAL',
    role: 'admin',
    roomTitle: 'Đấu Trường VNUF2',
    questionIndex: 0,
    totalQuestions: 5,
    question: { id: 1, cauHoi: 'Câu 1?', luaChon: ['A', 'B', 'C', 'D'] },
    correctIndex: 0,
    teacherMood: 'announce',
    mcActionBanner: { type: 'announce_time', title: 'Thông báo <img src=x onerror=alert(1)>', text: 'Còn 10 giây!' },
    leaderboardOverlay: { visible: true, remainingSec: 10, totalSec: 12 },
    participants: [
      { mssv: '257480104010', name: 'Nguyễn An', avatar: 'panda', seatIndex: 0, score: 180, streak: 2 }
    ],
    revealedAnswersMap: {
      '257480104010': { choiceIndex: 0, isCorrect: true, pointsEarned: 180 }
    },
    leaderboard: [
      { mssv: '257480104010', name: 'Nguyễn An', avatar: 'panda', score: 180, streak: 2, rank: 1 }
    ]
  });
  assert('renderClassroom2D renders mcActionBanner and escapes HTML',
    classroomRevealHtml.includes('bht-arena-mc-action-banner') && !classroomRevealHtml.includes('<img src=x') && classroomRevealHtml.includes('&lt;img src=x'));
  assert('renderClassroom2D opens right-hand Sidebar BXH with countdown instead of center toast',
    classroomRevealHtml.includes('is-leaderboard-open') && classroomRevealHtml.includes('data-arena-lb-countdown="admin"') && !classroomRevealHtml.includes('bht-arena-lb-overlay-wrap'));
  assert('renderClassroom2D applies explicit teacherMood="announce"',
    classroomRevealHtml.includes('bht-panda-asking') && classroomRevealHtml.includes('stroke="#f59e0b"'));
  assert('renderClassroom2D renders .bht-arena-score-float on REVEAL for correct answer',
    classroomRevealHtml.includes('bht-arena-score-float') && classroomRevealHtml.includes('+180'));
  assert('renderClassroom2D renders rustic projector screen without truncating answers',
    classroomRevealHtml.includes('bht-projector-screen') && classroomRevealHtml.includes('whitespace-normal break-words'));
  assert('renderClassroom2D renders VNUF2 trees flanking the seating grid',
    classroomRevealHtml.includes('bht-vnuf2-grid-foliage-left') && classroomRevealHtml.includes('bht-vnuf2-grid-foliage-right'));

  // 38.5 Sidebar BXH for > 50 members pins current user rank + neighborhood
  const bigBoard = Array.from({ length: 65 }, (_, i) => ({
    mssv: `25748010${String(i + 1).padStart(4, '0')}`,
    name: `Sinh Viên ${i + 1}`,
    avatar: 'owl',
    score: 3000 - i * 20,
    streak: i === 0 ? 5 : 0,
    rank: i + 1
  }));
  const bigBoardHtml = renderClassroom25D({
    status: 'REVEAL',
    role: 'member',
    currentMssv: '257480100054',
    participants: bigBoard.slice(0, 6),
    leaderboard: bigBoard
  });
  assert('Sidebar BXH (>50 SV) pins exact user rank (#54 / 65) and neighborhood',
    bigBoardHtml.includes('bht-arena-my-rank-pin') && bigBoardHtml.includes('#54 / 65') && bigBoardHtml.includes('Khu vực quanh bạn (#54/65)'));

  // 38.6 Podium 3-step independent floor stage + Top-3 desk relocation + SVG medals + golden leaves
  const podiumHtml = renderClassroom25D({
    status: 'PODIUM',
    role: 'admin',
    currentMssv: '257480100001',
    participants: bigBoard.slice(0, 4).map((p, idx) => ({ ...p, seatIndex: idx })),
    leaderboard: bigBoard.slice(0, 4)
  });
  assert('renderClassroom2D renders independent 3-step Podium stage, SVG medals/crown & golden leaves',
    podiumHtml.includes('bht-floor-podium-zone') &&
    podiumHtml.includes('bht-podium-step-1') &&
    podiumHtml.includes('bht-podium-medal-svg') &&
    podiumHtml.includes('bht-podium-crown-svg') &&
    podiumHtml.includes('bht-vnuf2-leaves-layer'));
  assert('renderClassroom2D relocates Top 3 from seats (is-on-podium plaque) & keeps projector as banner',
    podiumHtml.includes('is-on-podium') &&
    podiumHtml.includes('Lên bục giải #1') &&
    podiumHtml.includes('LỄ TRAO GIẢI VINH DANH'));

  // ------------------------------------------------------------------
  // 39. Testing Fast Zero-Password OTP Login (lookupLoginMember + GAS Pre-stage)
  // ------------------------------------------------------------------
  console.log('\n--- 39. Testing Fast OTP Login & lookupLoginMember ---');
  const { API_CONFIG: apiCfg } = await import('./frontend/services/api/apiConfig.js');
  assert('SUPABASE_CONFIG.READ_ACTIONS includes lookupLoginMember & excludes from CACHEABLE_ACTIONS',
    SUPABASE_CONFIG.READ_ACTIONS.includes('lookupLoginMember') && !apiCfg.CACHEABLE_ACTIONS.includes('lookupLoginMember'));

  const unknownLookup = await mockCallApi('lookupLoginMember', { mssv: '9999999999' });
  assert('mock lookupLoginMember returns found=false for unknown MSSV',
    unknownLookup && unknownLookup.success === true && unknownLookup.data && unknownLookup.data.found === false);

  const validLookup = await mockCallApi('lookupLoginMember', { mssv: '257480104010' });
  assert('mock lookupLoginMember returns found=true and masked email without leaking raw email',
    validLookup && validLookup.success === true && validLookup.data && validLookup.data.found === true &&
    validLookup.data.has_email === true && String(validLookup.data.email_masked).includes('***@'));

  const { handleMembersGamificationSupabase } = await import('./frontend/services/api/domains/membersGamificationApi.js');
  const fallbackClient = {
    rpc: async () => ({ data: null, error: { message: 'function lookup_login_member does not exist' } }),
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { mssv: '257480104010', full_name: 'Sinh Viên Test', is_active: true },
            error: null
          })
        })
      })
    })
  };
  const fallbackRes = await handleMembersGamificationSupabase('lookupLoginMember', { mssv: '257480104010' }, fallbackClient);
  assert('handleMembersGamificationSupabase(lookupLoginMember) falls back to v_public_members if RPC missing',
    fallbackRes && fallbackRes.success === true && fallbackRes.data && fallbackRes.data.found === true && fallbackRes.data.has_email === null);

  const gasAuthPrestageSrc = fs.readFileSync('./gas-backend/Service_Auth_Supabase.js', 'utf8');
  assert('Service_Auth_Supabase.js implements prestageSupabaseMagicLink_ and exchangeSupabaseTokenHash_',
    gasAuthPrestageSrc.includes('function prestageSupabaseMagicLink_') &&
    gasAuthPrestageSrc.includes('function exchangeSupabaseTokenHash_') &&
    gasAuthPrestageSrc.includes('function issueSupabaseSession_'));

  const fastLoginSql = fs.readFileSync('./supabase/migrations/20261125_fast_login_lookup.sql', 'utf8');
  assert('supabase/migrations/20261125_fast_login_lookup.sql defines lookup_login_member RPC for anon',
    fastLoginSql.includes('CREATE OR REPLACE FUNCTION public.lookup_login_member') &&
    fastLoginSql.includes('GRANT EXECUTE ON FUNCTION public.lookup_login_member(TEXT) TO anon, authenticated'));

  // ------------------------------------------------------------------
  // 40. Testing 3-Layer Crash-Proof SWR Cache Shield
  // ------------------------------------------------------------------
  console.log('\n--- 40. Testing 3-Layer Crash-Proof SWR Cache Shield ---');
  const { CACHE_SCHEMA_VERSION, APP_VERSION: curAppVer } = await import('./frontend/services/api/apiHelpers.js');
  const { getLocalCache: readCacheShield, setLocalCache: writeCacheShield, ramApiCache } = await import('./frontend/services/api/apiCache.js');

  assert('APP_VERSION is synced to 20261206_v230', curAppVer === '20261206_v230');

  writeCacheShield('bht_cache_test_valid', { success: true, data: [{ id: 1 }] });
  const validEntry = readCacheShield('bht_cache_test_valid');
  assert('setLocalCache stamps CACHE_SCHEMA_VERSION in RAM and does not write localStorage',
    validEntry && validEntry.v === CACHE_SCHEMA_VERSION && validEntry.data && validEntry.data.success === true && localStorage.getItem('bht_cache_test_valid') === null);

  ramApiCache.set('bht_cache_test_legacy', { timestamp: Date.now(), data: { success: true, data: [] } });
  assert('getLocalCache rejects & evicts legacy RAM cache without version stamp',
    readCacheShield('bht_cache_test_legacy') === null && !ramApiCache.has('bht_cache_test_legacy'));

  ramApiCache.set('bht_cache_test_oldver', { v: 'v1.0_old', timestamp: Date.now(), data: { success: true } });
  assert('getLocalCache rejects & evicts RAM cache with mismatched schema version',
    readCacheShield('bht_cache_test_oldver') === null && !ramApiCache.has('bht_cache_test_oldver'));

  localStorage.setItem('bht_cache_test_corrupt', '{bad json');
  assert('getLocalCache purges leftover localStorage bht_cache_* key',
    readCacheShield('bht_cache_test_corrupt') === null && localStorage.getItem('bht_cache_test_corrupt') === null);

  // ------------------------------------------------------------------
  // 41. Testing Phase 1 Security Hardening, Cloudflare Pages & Phase 2 Modularization
  // ------------------------------------------------------------------
  console.log('\n--- 41. Testing Phase 1 Security, Cloudflare Pages & Phase 2 Modularization ---');
  const migSql = fs.readFileSync('./supabase/migrations/20261126_phase1_security_hardening.sql', 'utf8');
  const prodRlsSql = fs.readFileSync('./supabase/02_rls_policies.sql', 'utf8');
  assert('Phase 1 migration hardens adjust_member_coins, record_session_checkin, finalize_arena_room with jwt checks',
    migSql.includes('public.jwt_mssv()') && migSql.includes('public.jwt_is_admin()') &&
    migSql.includes('CREATE OR REPLACE FUNCTION public.get_admin_session_pins()') &&
    migSql.includes('REVOKE SELECT ON public.attendance_sessions FROM anon, authenticated') &&
    migSql.includes('trg_guard_submission_review') && migSql.includes('trg_guard_quiz_results_integrity'));
  assert('supabase/02_rls_policies.sql revokes pin_code SELECT and installs submission/quiz_results triggers',
    prodRlsSql.includes('REVOKE SELECT ON attendance_sessions FROM anon, authenticated') &&
    prodRlsSql.includes('trg_guard_submission_review') && prodRlsSql.includes('trg_guard_quiz_results_integrity'));

  const headersCfg = fs.readFileSync('./frontend/_headers', 'utf8');
  assert('frontend/_headers configures security headers, CSS must-revalidate, and immutable assets',
    headersCfg.includes('X-Content-Type-Options: nosniff') &&
    headersCfg.includes('/css/*.css') && headersCfg.includes('/assets/*'));
  assert('scripts/stamp-version.mjs exists for automated cache-busting', fs.existsSync('./scripts/stamp-version.mjs'));

  assert('CSS is split into modular layers (tailwind, tokens, styles, campaigns, arena)',
    fs.existsSync('./frontend/css/tailwind.css') &&
    fs.existsSync('./frontend/css/tokens.css') &&
    fs.existsSync('./frontend/css/styles.css') &&
    fs.existsSync('./frontend/css/campaigns.css') &&
    fs.existsSync('./frontend/css/arena.css'));

  const indexHtmlSrc = fs.readFileSync('./frontend/index.html', 'utf8');
  assert('index.html uses static tailwind.css and preloads core modules without cdn.tailwindcss.com',
    !indexHtmlSrc.includes('cdn.tailwindcss.com') &&
    indexHtmlSrc.includes('css/tailwind.css') &&
    indexHtmlSrc.includes('rel="modulepreload"'));

  const viewLoaderMod = await import('./frontend/services/viewLoader.js');
  assert('viewLoader.js exports ensureStylesheetLoaded for lazy CSS', typeof viewLoaderMod.ensureStylesheetLoaded === 'function');

  const actionRegMod = await import('./frontend/modules/actions/index.js');
  assert('Modular Action Registry exports CENTRAL_ACTION_MAP, CENTRAL_CHANGE_MAP, CENTRAL_FORM_MAP',
    actionRegMod.CENTRAL_ACTION_MAP && typeof actionRegMod.CENTRAL_ACTION_MAP['toggle-theme'] === 'function' &&
    actionRegMod.CENTRAL_CHANGE_MAP && typeof actionRegMod.CENTRAL_CHANGE_MAP['change-page-size'] === 'function' &&
    actionRegMod.CENTRAL_FORM_MAP && typeof actionRegMod.CENTRAL_FORM_MAP['request-otp'] === 'function' &&
    typeof actionRegMod.CENTRAL_FORM_MAP['login-password'] === 'function' &&
    typeof actionRegMod.CENTRAL_FORM_MAP['set-new-password'] === 'function' &&
    typeof actionRegMod.CENTRAL_FORM_MAP['change-password'] === 'function');

  const arenaClientMod = await import('./frontend/modules/member/memberArenaClient.js');
  const notifMod = await import('./frontend/modules/member/memberNotifications.js');
  assert('memberArenaClient.js and memberNotifications.js export cleanly',
    typeof arenaClientMod.joinRealtimeQuizArena === 'function' &&
    typeof notifMod.renderMemberNotificationsUI === 'function');

  const phase3Plan = fs.readFileSync('./docs/PLAN_PHASE3_CODE_LAB.md', 'utf8');
  assert('docs/PLAN_PHASE3_CODE_LAB.md documents Web, SQL, Python runners and Supabase schema',
    phase3Plan.includes('iframe sandbox') && phase3Plan.includes('sql.js') && phase3Plan.includes('Pyodide') &&
    phase3Plan.includes('lab_problems') && phase3Plan.includes('lab_submissions'));
  assert('video_production directory is restored with guide videos and scripts',
    fs.existsSync('./video_production/FINAL_ABSENCE_GUIDE_VIDEO.mp4') &&
    fs.existsSync('./video_production/FINAL_MEMBER_GUIDE_VIDEO.mp4') &&
    fs.existsSync('./video_production/auto_record_playwright.py'));

  assert('All .docx files are consolidated under docs/docx/ and root has no stray .sql or .docx files',
    fs.existsSync('./docs/docx/Ban_Thiet_Ke_Ky_Thuat_Nang_Cap_Supabase_Gamification_Lab.docx') &&
    fs.existsSync('./docs/docx/Tai_Lieu_Ky_Thuat_Ban_Hoc_Thuat_VNUF2.docx') &&
    fs.existsSync('./docs/docx/Tai_Lieu_Thiet_Ke_CSDL_Supabase_V2.docx') &&
    fs.readdirSync('.').filter(f => f.endsWith('.sql') || f.endsWith('.docx')).length === 0);

  assert('supabase/ directory is cleanly organized with 01_schema, 02_rls_policies, 03_seed_data, dev RLS, migrations, and seed',
    fs.existsSync('./supabase/README.md') &&
    fs.existsSync('./supabase/01_schema.sql') &&
    fs.existsSync('./supabase/02_rls_policies.sql') &&
    fs.existsSync('./supabase/03_seed_data.sql') &&
    fs.existsSync('./supabase/rls_dev_permissive.sql') &&
    fs.existsSync('./supabase/seed/seed_supabase.mjs') &&
    fs.existsSync('./supabase/seed/cleaned_supabase_v2.json') &&
    fs.existsSync('./supabase/migrations/20261124_arena_resilience.sql') &&
    fs.existsSync('./supabase/migrations/20261125_fast_login_lookup.sql') &&
    fs.existsSync('./supabase/migrations/20261126_phase1_security_hardening.sql'));

  // Visual Lab Phase 1 checks
  const vlabLessonsMod = await import('./frontend/services/visualLabLessons.js');
  const vlabRegistryMod = await import('./frontend/modules/visualLab/blockRegistry.js');
  const vlabPlayerMod = await import('./frontend/modules/visualLab/lessonPlayer.js');
  const html01 = await vlabLessonsMod.ensureVisualLabLessonLoaded('html-01-co-ban');
  const html01Check = vlabLessonsMod.validateVisualLabLesson(html01);
  const regTypes = vlabRegistryMod.getRegisteredBlockTypes();

  assert('Visual Lab CSS exists and html-01-co-ban validates with 3-mode schema (6 Learn, 4 Practice, 1 Design Lab)',
    fs.existsSync('./frontend/css/visualLab.css') &&
    html01Check.valid &&
    html01 &&
    vlabLessonsMod.getLessonModeSteps(html01, 'learn').length === 6 &&
    vlabLessonsMod.getLessonModeSteps(html01, 'practice').length === 4 &&
    vlabLessonsMod.getLessonModeSteps(html01, 'design_lab').length === 1 &&
    html01.total_coins === 40);
  assert('Block Registry registers all Phase 1 & SQL blocks including scene_canvas cleanly',
    ['concept', 'flow_block', 'scene_canvas', 'visual_web', 'puzzle_block', 'try_it_html', 'challenge', 'try_it_sql', 'challenge_sql', 'visual_sql_filter'].every(t => regTypes.includes(t)));
  const sql01 = await vlabLessonsMod.ensureVisualLabLessonLoaded('sql-01-select-join');
  assert('sql-01-select-join validates with 5 Learn steps and 2 Practice steps',
    sql01 && vlabLessonsMod.validateVisualLabLesson(sql01).valid &&
    vlabLessonsMod.getLessonModeSteps(sql01, 'learn').length === 5 &&
    vlabLessonsMod.getLessonModeSteps(sql01, 'practice').length === 2);
  const web00 = await vlabLessonsMod.ensureVisualLabLessonLoaded('web-00-request-lifecycle');
  const web01 = await vlabLessonsMod.ensureVisualLabLessonLoaded('web-01-html-css-github-pages');
  const web03 = await vlabLessonsMod.ensureVisualLabLessonLoaded('web-03-flexbox-responsive');
  assert('web-00, web-01 & web-03 (Buoi 5) lazy-load and validate cleanly with 3-mode schema',
    vlabLessonsMod.validateVisualLabLesson(web00).valid &&
    vlabLessonsMod.validateVisualLabLesson(web01).valid &&
    vlabLessonsMod.validateVisualLabLesson(web03).valid &&
    vlabLessonsMod.getLessonModeSteps(web00, 'learn').length === 6 &&
    vlabLessonsMod.getLessonModeSteps(web01, 'learn').length === 5 &&
    vlabLessonsMod.getLessonModeSteps(web03, 'learn').length === 5);
  assert('getLessonsForSession scopes strictly to session topic and hides unrelated sessions',
    vlabLessonsMod.getLessonsForSession({ title: 'Bí Kíp Làm Chủ AI' }).lessons.length === 0 &&
    vlabLessonsMod.getLessonsForSession({ title: 'Thực hành HTML & Web' }).lessons.length >= 3 &&
    vlabLessonsMod.getLessonsForSession({ title: 'Thực hành HTML & Web' }).lessons.every(l => l.topic !== 'sql') &&
    vlabLessonsMod.getLessonsForSession({ title: 'Truy vấn SQL CSDL' }).lessons.length >= 3);
  assert('getRelatedLessonsForTopic separates Web and SQL trees cleanly',
    vlabLessonsMod.getRelatedLessonsForTopic(html01).every(l => l.topic !== 'sql') &&
    vlabLessonsMod.getRelatedLessonsForTopic(sql01).every(l => l.topic === 'sql'));
  assert('LessonPlayer and Visual Lab actions are registered in Modular Action Registry',
    typeof vlabPlayerMod.createLessonPlayer === 'function' &&
    typeof actionRegMod.CENTRAL_ACTION_MAP['select-member-lab-lesson'] === 'function' &&
    typeof actionRegMod.CENTRAL_ACTION_MAP['select-admin-lab-lesson'] === 'function');

  // Visual Lab MCP & Buổi 5 Flexbox Lab checks
  const vlabMcpTools = await import('./tools/visual-lab-mcp/labTools.mjs');
  const mcpCaps = await vlabMcpTools.listLabCapabilities();
  assert('vnuf2-visual-lab-mcp listLabCapabilities returns registered blocks (incl. request_lab, flexbox_lab) and SVG variants',
    mcpCaps.registered_blocks.includes('request_lab') &&
    mcpCaps.registered_blocks.includes('flexbox_lab') &&
    mcpCaps.svg_variants.includes('screen') &&
    mcpCaps.required_node_detail_fields.length === 7);

  const web03Draft = JSON.parse(fs.readFileSync('./tools/visual-lab-mcp/output/web-03-flexbox-responsive.json', 'utf-8'));
  const web03Check = await vlabMcpTools.validateLabLesson(web03Draft);
  assert('Exported Buổi 5 web-03-flexbox-responsive.json passes MCP validateLabLesson with 0 errors',
    web03Check.valid && web03Check.missing_capabilities.missing_blocks.length === 0);

  const gapCheck = await vlabMcpTools.validateLabLesson({
    lesson_id: 'test-gap',
    title: 'Test Gap',
    modes: {
      learn: { scene: { nodes: [{ id: 'n1', label: 'A', variant: 'fake_icon', x: 100, y: 100, detail: { en_term: 'a', concept: 'b', purpose: 'c', input: 'd', output: 'e', snippet: 'f', key_note: 'g' } }], edges: [] }, steps: [] },
      practice: { steps: [{ id: 'p1', title: 'P1', type: 'fake_block', config: {} }] },
      design_lab: { steps: [] }
    }
  });
  assert('MCP validateLabLesson accurately detects missing_blocks and missing_svg_variants',
    !gapCheck.valid &&
    gapCheck.missing_capabilities.missing_blocks.includes('fake_block') &&
    gapCheck.missing_capabilities.missing_svg_variants.includes('fake_icon'));

  // Pure-JS SQL Sandbox & Buổi 6 SQL Lessons checks
  const sqlSandboxMod = await import('./frontend/modules/visualLab/sqlSandbox.js');
  const seedSv = "CREATE TABLE SinhVien (mssv TEXT PRIMARY KEY, ho_ten TEXT, lop TEXT, diem REAL);\nINSERT INTO SinhVien (mssv, ho_ten, lop, diem) VALUES ('257480104007', 'Nguyễn Văn An', 'KT01', 8.5), ('257480104012', 'Đỗ Gia Bảo', 'KT01', 6.8), ('257480104031', 'Lê Thu Hà', 'KT01', 9.2);";

  const sqlSelectRes = sqlSandboxMod.runSqlSession(seedSv, "SELECT ho_ten, diem FROM SinhVien WHERE lop = 'KT01' AND diem >= 8 ORDER BY diem DESC;");
  assert('sqlSandbox executes SELECT/WHERE/ORDER BY DESC accurately',
    sqlSelectRes.ok &&
    sqlSelectRes.columns.join(',') === 'ho_ten,diem' &&
    sqlSelectRes.rows.length === 2 &&
    sqlSelectRes.rows[0][0] === 'Lê Thu Hà' &&
    sqlSelectRes.rows[1][0] === 'Nguyễn Văn An');

  const sqlDupPk = sqlSandboxMod.runSqlSession(seedSv, "INSERT INTO SinhVien (mssv, ho_ten, lop, diem) VALUES ('257480104007', 'Trùng Mã', 'KT01', 7.0);");
  assert('sqlSandbox rejects duplicate PRIMARY KEY with Vietnamese diagnostic',
    !sqlDupPk.ok && /Khóa chính|PRIMARY KEY/i.test(sqlDupPk.error));

  const sqlUnquoted = sqlSandboxMod.runSqlSession(seedSv, 'SELECT * FROM SinhVien WHERE lop = KT01;');
  assert('sqlSandbox detects missing single quotes and hints in Vietnamese',
    !sqlUnquoted.ok && /nháy đơn/i.test(sqlUnquoted.error));

  const sql00 = await vlabLessonsMod.ensureVisualLabLessonLoaded('sql-00-excel-to-table');
  const sql01Basic = await vlabLessonsMod.ensureVisualLabLessonLoaded('sql-01-select-where-insert');
  const evalJoin = sqlSandboxMod.evaluateSqlChallenge(
    sql01.modes.practice.steps[1].config.seed_sql,
    'select sv.ho_ten, d.diem from SinhVien sv inner join Diem d on sv.mssv = d.mssv where d.diem >= 8.5 order by d.diem desc;',
    sql01.modes.practice.steps[1].config
  );
  assert('Buổi 6 SQL lessons load cleanly and challenge_sql evaluates JOIN result-set',
    sql00 && vlabLessonsMod.validateVisualLabLesson(sql00).valid &&
    sql01Basic && vlabLessonsMod.validateVisualLabLesson(sql01Basic).valid &&
    evalJoin.allPassed === true);

}

if (failed > 0) {
  console.error('\nFAILED TESTS:', failed);
  process.exit(1);
} else {
  console.log(`\nALL ${passed} CORE ARCHITECTURE & UI COMPONENT TESTS PASSED! (0 failures)\n`);
}



