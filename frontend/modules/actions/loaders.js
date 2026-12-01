// ====================================================================
// BỘ NẠP LƯỜI DÙNG CHUNG CHO ACTION REGISTRY (SHARED LAZY LOADERS)
// ====================================================================

let _memberModP = null;
let _adminModP = null;
let _projectorModP = null;
let _arenaHostModP = null;
let _paginationModP = null;
let _giftModP = null;
let _arenaCamModP = null;
let _memberVisualLabModP = null;
let _adminVisualLabModP = null;

export const getMember = () => (_memberModP ??= import('../member.js'));
export const getAdmin = () => (_adminModP ??= import('../admin.js'));
export const getProjector = () => (_projectorModP ??= import('../projector.js'));
export const getArenaHost = () => (_arenaHostModP ??= import('../admin/adminArenaHost.js'));
export const getPagination = () => (_paginationModP ??= import('../pagination.js'));
export const getGift = () => (_giftModP ??= import('../gift2010.js'));
export const getArenaCam = () => (_arenaCamModP ??= import('../arenaCamera.js'));
export const getMemberVisualLab = () => (_memberVisualLabModP ??= import('../member/memberVisualLab.js'));
export const getAdminVisualLab = () => (_adminVisualLabModP ??= import('../admin/adminVisualLab.js'));
