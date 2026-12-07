// ====================================================================
// ACTION REGISTRY: ĐẤU TRƯỜNG REALTIME 2.5D & CAMERA CONTROLLER
// ====================================================================

import { getMemberArena, getArenaHost, getArenaCam } from './loaders.js';

export const ARENA_ACTIONS = {
  'join-realtime-arena': (el, ev, ds) => getMemberArena().then(m => m.joinRealtimeQuizArena(ds.sessionId, ds.quizId)),
  'leave-realtime-arena': () => getMemberArena().then(m => m.leaveRealtimeQuizArena()),
  'select-arena-choice': (el, ev, ds) => getMemberArena().then(m => m.submitRealtimeArenaAnswer(Number(ds.choiceIndex))),
  'member-select-arena-avatar': (el, ev, ds) => getMemberArena().then(m => m.setMemberArenaAvatar(ds.avatarId)),
  'member-select-arena-seat': (el, ev, ds) => getMemberArena().then(m => m.selectMemberArenaSeat(ds.seatIndex)),
  'member-send-arena-reaction': (el, ev, ds) => getMemberArena().then(m => m.sendMemberArenaReaction(ds.reaction)),
  'member-toggle-arena-sound': () => getMemberArena().then(m => m.memberToggleArenaSound()),
  'arena-toggle-fullscreen': (el, ev, ds) => getArenaCam().then(c => c.toggleArenaFullscreen(ds.arenaRole)),
  'arena-toggle-leaderboard': (el, ev, ds) => getArenaCam().then(c => c.toggleArenaLeaderboard(ds.arenaRole)),
  'arena-toggle-controls': (el, ev, ds) => getArenaCam().then(c => c.toggleArenaControls(ds.arenaRole)),
  'arena-toggle-perspective': (el, ev, ds) => getArenaCam().then(c => c.toggleArenaPerspective(ds.arenaRole)),
  'arena-toggle-question-peek': (el, ev, ds) => (
    ds.arenaRole === 'admin'
      ? getArenaHost().then(h => h.adminHandleToggleQuestionPeek())
      : getMemberArena().then(m => m.memberHandleToggleQuestionPeek())
  ),
  'arena-projector-zoom': (el, ev, ds) => (
    ds.arenaRole === 'admin'
      ? getArenaHost().then(h => h.adminToggleProjectorZoom(true))
      : getMemberArena().then(m => m.memberOpenProjectorZoom())
  ),
  'arena-camera-zoom-in': (el, ev, ds) => getArenaCam().then(c => c.zoomArenaCamera(ds.arenaRole, 0.15)),
  'arena-camera-zoom-out': (el, ev, ds) => getArenaCam().then(c => c.zoomArenaCamera(ds.arenaRole, -0.15)),
  'arena-camera-fit': (el, ev, ds) => getArenaCam().then(c => c.fitArenaCamera(ds.arenaRole)),
  'open-admin-arena-host': (el, ev, ds) => getArenaHost().then(h => h.openAdminArenaHost(ds.sessionId, ds.quizId)),
  'close-admin-arena-host': () => getArenaHost().then(h => h.closeAdminArenaHost()),
  'host-start-first-question': () => getArenaHost().then(h => h.adminStartArenaQuestion(0)),
  'host-lock-and-reveal': () => getArenaHost().then(h => h.adminRevealArenaAnswer()),
  'host-view-leaderboard': () => getArenaHost().then(h => h.adminShowLeaderboard()),
  'host-start-next-question': () => getArenaHost().then(h => h.adminStartArenaQuestion(null)),
  'host-finish-game': () => getArenaHost().then(h => h.adminShowPodium()),
  'host-set-duration': (el, ev, ds) => getArenaHost().then(h => h.adminSetArenaDuration(ds.duration)),
  'admin-set-arena-team-mode': (el, ev, ds) => getArenaHost().then(h => h.adminSetArenaTeamMode(ds.teamMode || el?.value || 'off')),
  'host-toggle-streak-bonus': () => getArenaHost().then(h => h.adminToggleStreakBonus()),
  'host-toggle-sound': () => getArenaHost().then(h => h.adminToggleHostSound()),
  'host-kick-member': (el, ev, ds) => getArenaHost().then(h => h.adminKickArenaMember(ds.mssv)),
  'host-toggle-pause': () => getArenaHost().then(h => h.adminTogglePauseArena()),
  'host-save-arena-rewards': (el) => getArenaHost().then(h => h.adminSaveAndRewardArena(el)),
  'host-set-arena-theme': () => {},
  'arena-host-start-question': () => getMemberArena().then(m => m.hostBroadcastNextQuestion()),
  'arena-host-reveal': () => getMemberArena().then(m => m.hostBroadcastReveal()),
  'arena-host-finish': () => getMemberArena().then(m => m.hostBroadcastFinish()),
  'arena-host-announce-time': () => getArenaHost().then(a => a.adminAnnounceArenaTime()),
  'arena-host-remind': () => getArenaHost().then(a => a.adminRemindArenaClass()),
  'arena-host-explain': () => getArenaHost().then(a => a.adminExplainArenaAnswer()),
  'arena-close-leaderboard-overlay': (el) => (
    (el && el.dataset && el.dataset.arenaRole === 'admin')
      ? getArenaHost().then(a => a.adminCloseLeaderboardOverlay())
      : getMemberArena().then(m => m.memberCloseLeaderboardOverlay())
  )
};

export const ARENA_CHANGE_ACTIONS = {
  'host-set-arena-theme': (el) => getArenaHost().then(h => h.adminSetArenaTheme(el?.value || 'auto'))
};
