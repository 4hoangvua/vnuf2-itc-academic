// ============================================================================
// HIỆU ỨNG BÔNG TUYẾT RƠI 25/12 (HTML5 CANVAS 2D OVERLAY THUẦN)
// - Tự bật khi activeCampaign.campaign_id === 'BIRTHDAY_2512'
// - Tự ẩn & tạm dừng rAF ở Admin, Thi, Đấu trường, Phòng Lab, Đọc truyện, Projector 3D
// - Tự thích ứng màu sắc theo Light/Dark mode và tôn trọng prefers-reduced-motion
// ============================================================================

const CANVAS_ID = 'bht-snowfall-2512';

const EXCLUDED_ACTIVE_SELECTORS = [
  '#view-admin:not(.hidden)',
  '#modal-quiz-zen-arena:not(.hidden)',
  '#realtime-arena-container:not(.hidden)',
  '#member-tab-labs:not(.hidden)',
  '.bht-comic-reader-backdrop:not(.hidden)',
  '#modal-birthday-projector:not(.hidden)'
];

let state = {
  enabled: false,
  paused: false,
  canvas: null,
  ctx: null,
  width: 0,
  height: 0,
  dpr: 1,
  flakes: [],
  rafId: 0,
  lastTime: 0,
  observer: null,
  syncTimer: 0,
  motionMql: null,
  onResize: null,
  onVisibility: null,
  onMotionChange: null
};

function isReducedMotionPreferred() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isExcludedContextActive() {
  if (typeof document === 'undefined') return true;
  for (let i = 0; i < EXCLUDED_ACTIVE_SELECTORS.length; i++) {
    if (document.querySelector(EXCLUDED_ACTIVE_SELECTORS[i])) return true;
  }
  return false;
}

function getTargetFlakeCount(width) {
  if (width < 640) return 26;
  if (width < 1024) return 34;
  return 42;
}

function createFlake(width, height, randomY = false) {
  const isCrystal = Math.random() < 0.3;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -12 - Math.random() * 40,
    isCrystal,
    radius: isCrystal ? (3.6 + Math.random() * 2.6) : (1.5 + Math.random() * 2.1),
    vy: 18 + Math.random() * 24,
    vxDrift: (Math.random() - 0.5) * 6,
    swayAmp: 8 + Math.random() * 14,
    swayFreq: 0.6 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.7,
    alpha: isCrystal ? (0.38 + Math.random() * 0.34) : (0.28 + Math.random() * 0.42)
  };
}

function syncFlakePool() {
  const target = getTargetFlakeCount(state.width || 1024);
  while (state.flakes.length < target) {
    state.flakes.push(createFlake(state.width, state.height, true));
  }
  if (state.flakes.length > target) {
    state.flakes.length = target;
  }
}

function resizeCanvas() {
  if (!state.canvas) return;
  const w = window.innerWidth || 1024;
  const h = window.innerHeight || 768;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = w;
  state.height = h;
  state.dpr = dpr;
  state.canvas.width = Math.floor(w * dpr);
  state.canvas.height = Math.floor(h * dpr);
  if (state.ctx) {
    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  syncFlakePool();
}

function drawCrystalFlake(ctx, x, y, radius, angle, strokeStyle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = Math.max(1, radius * 0.2);
  ctx.lineCap = 'round';

  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.stroke();

    const tip = radius * 0.58;
    const branch = radius * 0.28;
    ctx.beginPath();
    ctx.moveTo(tip, 0);
    ctx.lineTo(tip + branch * 0.7, -branch * 0.7);
    ctx.moveTo(tip, 0);
    ctx.lineTo(tip + branch * 0.7, branch * 0.7);
    ctx.moveTo(-tip, 0);
    ctx.lineTo(-tip - branch * 0.7, -branch * 0.7);
    ctx.moveTo(-tip, 0);
    ctx.lineTo(-tip - branch * 0.7, branch * 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

function renderFrame(now) {
  if (!state.enabled || state.paused || !state.ctx) {
    state.rafId = 0;
    return;
  }

  const dt = state.lastTime ? Math.min((now - state.lastTime) / 1000, 0.05) : 0.016;
  state.lastTime = now;

  const ctx = state.ctx;
  const w = state.width;
  const h = state.height;
  const t = now * 0.001;
  const isDark = document.documentElement.classList.contains('dark');

  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < state.flakes.length; i++) {
    const f = state.flakes[i];
    f.y += f.vy * dt;
    f.x += (f.vxDrift + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp) * dt;
    f.angle += f.spin * dt;

    if (f.y > h + 16) {
      state.flakes[i] = createFlake(w, h, false);
      continue;
    }
    if (f.x < -16) f.x = w + 14;
    else if (f.x > w + 16) f.x = -14;

    const alpha = isDark ? f.alpha : f.alpha * 0.72;
    const color = isDark
      ? `rgba(240, 249, 255, ${alpha.toFixed(3)})`
      : `rgba(56, 130, 210, ${alpha.toFixed(3)})`;

    if (f.isCrystal) {
      drawCrystalFlake(ctx, f.x, f.y, f.radius, f.angle, color);
    } else {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  state.rafId = window.requestAnimationFrame(renderFrame);
}

function updatePauseState() {
  if (!state.enabled || !state.canvas) return;
  const shouldPause = document.hidden || isReducedMotionPreferred() || isExcludedContextActive();
  state.paused = shouldPause;
  state.canvas.style.opacity = shouldPause ? '0' : '1';

  if (shouldPause) {
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    if (state.ctx) {
      state.ctx.clearRect(0, 0, state.width, state.height);
    }
  } else if (!state.rafId) {
    state.lastTime = 0;
    state.rafId = window.requestAnimationFrame(renderFrame);
  }
}

function schedulePauseCheck() {
  if (state.syncTimer) return;
  state.syncTimer = window.setTimeout(() => {
    state.syncTimer = 0;
    updatePauseState();
  }, 80);
}

function mountSnowfall() {
  if (state.enabled || typeof document === 'undefined' || !document.body) return;
  if (isReducedMotionPreferred()) return;

  let canvas = document.getElementById(CANVAS_ID);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = CANVAS_ID;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:45;opacity:0;transition:opacity 280ms ease;';
    document.body.appendChild(canvas);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  state.enabled = true;
  state.canvas = canvas;
  state.ctx = ctx;
  resizeCanvas();

  state.onResize = () => resizeCanvas();
  state.onVisibility = () => updatePauseState();
  state.onMotionChange = () => {
    if (isReducedMotionPreferred()) destroySnowfall2512();
    else updatePauseState();
  };

  window.addEventListener('resize', state.onResize, { passive: true });
  document.addEventListener('visibilitychange', state.onVisibility);

  if (window.matchMedia) {
    state.motionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (typeof state.motionMql.addEventListener === 'function') {
      state.motionMql.addEventListener('change', state.onMotionChange);
    }
  }

  state.observer = new MutationObserver(() => schedulePauseCheck());
  state.observer.observe(document.body, {
    attributes: true,
    attributeFilter: ['class'],
    childList: true,
    subtree: true
  });

  updatePauseState();
}

export function destroySnowfall2512() {
  state.enabled = false;
  state.paused = true;

  if (state.rafId) {
    window.cancelAnimationFrame(state.rafId);
    state.rafId = 0;
  }
  if (state.syncTimer) {
    window.clearTimeout(state.syncTimer);
    state.syncTimer = 0;
  }
  if (state.observer) {
    state.observer.disconnect();
    state.observer = null;
  }
  if (state.onResize) {
    window.removeEventListener('resize', state.onResize);
    state.onResize = null;
  }
  if (state.onVisibility) {
    document.removeEventListener('visibilitychange', state.onVisibility);
    state.onVisibility = null;
  }
  if (state.motionMql && state.onMotionChange && typeof state.motionMql.removeEventListener === 'function') {
    state.motionMql.removeEventListener('change', state.onMotionChange);
  }
  state.motionMql = null;
  state.onMotionChange = null;

  if (state.canvas) {
    state.canvas.remove();
    state.canvas = null;
  }
  state.ctx = null;
  state.flakes = [];
}

/**
 * Đồng bộ hiệu ứng bông tuyết rơi theo chiến dịch đang kích hoạt.
 * Chỉ bật khi campaign_id === 'BIRTHDAY_2512'.
 * @param {Object|null} campaign
 */
export function syncSnowfall2512(campaign) {
  const cid = String((campaign && (campaign.campaign_id || campaign.id)) || '').trim().toUpperCase();
  if (cid === 'BIRTHDAY_2512') {
    mountSnowfall();
  } else {
    destroySnowfall2512();
  }
}
