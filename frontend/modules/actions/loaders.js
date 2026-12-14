// ====================================================================
// BỘ NẠP LƯỜI DÙNG CHUNG CHO ACTION REGISTRY (SHARED LAZY LOADERS)
// ====================================================================

let _memberModP = null;
let _memberQuizModP = null;
let _memberArenaModP = null;
let _adminModP = null;
let _adminCampaignsModP = null;
let _adminQuizModP = null;
let _projectorModP = null;
let _arenaHostModP = null;
let _paginationModP = null;
let _giftModP = null;
let _arenaCamModP = null;
let _memberVisualLabModP = null;
let _adminVisualLabModP = null;
let _birthdayLiveModP = null;
let _birthdayProjectorModP = null;
let _memberComicsModP = null;
let _adminComicsModP = null;

export const getMember = () => (_memberModP ??= import('../member.js'));
export const getMemberQuiz = () => (_memberQuizModP ??= import('../member/memberQuiz.js'));
export const getMemberArena = () => (_memberArenaModP ??= (async () => {
  const [memberMod, arenaMod] = await Promise.all([
    getMember(),
    import('../member/memberArenaClient.js')
  ]);
  if (typeof arenaMod.setArenaMemberBridge === 'function') {
    arenaMod.setArenaMemberBridge({
      getUser: () => memberMod.getCurrentMemberUser(),
      switchSubTab: (tab) => memberMod.switchMemberSessionSubTab(tab),
      getDetailSessionId: () => memberMod.getCurrentMemberDetailSessionId()
    });
  }
  return arenaMod;
})());
export const getAdmin = () => (_adminModP ??= import('../admin.js'));
export const getAdminCampaigns = () => (_adminCampaignsModP ??= import('../admin/adminCampaigns.js'));
export const getAdminQuiz = () => (_adminQuizModP ??= import('../admin/adminQuiz.js'));
export const getProjector = () => (_projectorModP ??= import('../projector.js'));
export const getArenaHost = () => (_arenaHostModP ??= import('../admin/adminArenaHost.js'));
export const getPagination = () => (_paginationModP ??= import('../pagination.js'));
export const getGift = () => (_giftModP ??= import('../gift2010.js'));
export const getArenaCam = () => (_arenaCamModP ??= import('../arenaCamera.js'));
export const getMemberVisualLab = () => (_memberVisualLabModP ??= import('../member/memberVisualLab.js'));
export const getAdminVisualLab = () => (_adminVisualLabModP ??= import('../admin/adminVisualLab.js'));
export const getBirthdayLive = () => (_birthdayLiveModP ??= import('../birthday2512Live.js'));
export const getBirthdayProjector = () => (_birthdayProjectorModP ??= import('../birthday2512Projector.js'));
export const getMemberComics = () => (_memberComicsModP ??= import('../member/memberComics.js'));
export const getAdminComics = () => (_adminComicsModP ??= import('../admin/adminComics.js'));
