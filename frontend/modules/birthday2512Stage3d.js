// ====================================================================
// SÂN KHẤU BÁNH KEM 3D & CHỮ HẠT PHÁT SÁNG HAPPY BIRTHDAY 25/12 (THREE.JS)
// Dành riêng cho Màn Chiếu MC (Admin Projector) — Ban Học Thuật VNUF2-ITC
// ====================================================================
// Kiến trúc Không gian Rừng Cây Đêm VNUF2 360°:
// - Lazy-load Three.js r128 cục bộ từ assets/vendor/three.min.js (0 phụ thuộc CDN)
// - Vòng rừng cây thật VNUF2 360° (MirroredRepeatWrapping, hòa sương mượt) + mặt sân 3D
// - 6 dây đèn treo vòng cung quanh hàng cây sáng ấm dần khi thắp nến
// - 160 đom đóm bay lượn 3D trong rừng cây xa + 4 đốm sáng truyền giữa hai bên
// - Chữ hạt 3D thanh mảnh (size=0.115, renderOrder=20, fog=false) trên trời đêm
// - Bánh kem 3D nguyên khối PBR ngay từ Chặng 1 + lửa nến shader + tuyết bokeh
// - Lớp DOM persistent (detach/attachTo), ResizeObserver, dispose() sạch VRAM
// ====================================================================

const THREE_VENDOR_SRC = 'assets/vendor/three.min.js';
const VNUF2_BACKDROP_SRC = 'assets/images/birthday2512/vnuf2-forest-night.jpg';
const MOON_TEXTURE_SRC = 'assets/images/birthday2512/moon-full.png';

const CANDLE_PALETTE_MAP = {
  amber:   { hex: 0xF59E0B, css: '#F59E0B' },
  rose:    { hex: 0xF43F5E, css: '#F43F5E' },
  emerald: { hex: 0x10B981, css: '#10B981' },
  sky:     { hex: 0x38BDF8, css: '#38BDF8' },
  violet:  { hex: 0xA855F7, css: '#A855F7' }
};

const CANDLE_PALETTE_LIST = [
  CANDLE_PALETTE_MAP.amber,
  CANDLE_PALETTE_MAP.rose,
  CANDLE_PALETTE_MAP.emerald,
  CANDLE_PALETTE_MAP.sky,
  CANDLE_PALETTE_MAP.violet
];

const CORE_COUNT = 5600;
const FIREFLY_IDLE_COUNT = 70;
const SNOW_FAR_COUNT = 420;
const SNOW_NEAR_COUNT = 180;
const WARM_SPARK_COUNT = 160;
const MAX_CANDLES = 36;

let threeLoadPromise = null;

/**
 * Tải lười Three.js r128 từ file cục bộ assets/vendor/three.min.js (chỉ tải 1 lần)
 * @returns {Promise<Object>} Đối tượng THREE
 */
export function loadThreeLibrary() {
  if (typeof window !== 'undefined' && window.THREE) {
    return Promise.resolve(window.THREE);
  }
  if (threeLoadPromise) return threeLoadPromise;

  threeLoadPromise = new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('No DOM environment'));
      return;
    }
    const existing = document.querySelector('script[data-bday-three="1"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.THREE) resolve(window.THREE);
        else reject(new Error('THREE global missing after script load'));
      }, { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load local Three.js')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = THREE_VENDOR_SRC;
    script.async = true;
    script.dataset.bdayThree = '1';
    script.onload = () => {
      if (window.THREE) {
        resolve(window.THREE);
      } else {
        threeLoadPromise = null;
        reject(new Error('THREE global not found'));
      }
    };
    script.onerror = () => {
      threeLoadPromise = null;
      reject(new Error('Cannot load assets/vendor/three.min.js'));
    };
    document.head.appendChild(script);
  });

  return threeLoadPromise;
}

function resolvePalette(colorId, fallbackIdx = 0) {
  const key = String(colorId || '').trim().toLowerCase();
  if (CANDLE_PALETTE_MAP[key]) return CANDLE_PALETTE_MAP[key];
  return CANDLE_PALETTE_LIST[fallbackIdx % CANDLE_PALETTE_LIST.length];
}

// ====================================================================
// PROCEDURAL TEXTURES & IBL
// ====================================================================

function createCrispDotTexture(THREE) {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.96)');
  g.addColorStop(0.75, 'rgba(255,248,220,0.45)');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createBokehSnowTexture(THREE) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.0, 'rgba(255,255,255,0.82)');
  g.addColorStop(0.42, 'rgba(241,245,249,0.44)');
  g.addColorStop(0.70, 'rgba(226,232,240,0.26)');
  g.addColorStop(0.84, 'rgba(255,255,255,0.40)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSoftGlowTexture(THREE) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(251, 191, 36, 0.65)');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSmokeTexture(THREE) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(226,232,240,0.62)');
  g.addColorStop(0.35, 'rgba(148,163,184,0.16)');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(THREE) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(2, 6, 15, 0.80)');
  g.addColorStop(0.45, 'rgba(2, 6, 15, 0.42)');
  g.addColorStop(0.8, 'rgba(2, 6, 15, 0.12)');
  g.addColorStop(1.0, 'rgba(2, 6, 15, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createCakePlaqueTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 200;
  const ctx = c.getContext('2d');
  const bgGrad = ctx.createLinearGradient(0, 0, 640, 200);
  bgGrad.addColorStop(0, '#1C070F');
  bgGrad.addColorStop(0.5, '#2A0B16');
  bgGrad.addColorStop(1, '#14040A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 640, 200);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 620, 180);
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 596, 156);
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '700 66px ui-monospace, "JetBrains Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VNUF2 · 25/12', 320, 104);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.needsUpdate = true;
  return tex;
}

function createNightCampusEnvMap(THREE, renderer) {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#050C1A');
  g.addColorStop(0.40, '#0D1C33');
  g.addColorStop(0.55, '#091614');
  g.addColorStop(0.72, '#131D2B');
  g.addColorStop(1.0, '#090E17');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const warmSpot = ctx.createRadialGradient(w * 0.5, h * 0.62, 4, w * 0.5, h * 0.62, w * 0.30);
  warmSpot.addColorStop(0.0, 'rgba(254, 240, 138, 0.62)');
  warmSpot.addColorStop(0.45, 'rgba(245, 158, 11, 0.24)');
  warmSpot.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = warmSpot;
  ctx.fillRect(0, 0, w, h);

  const moonSpot = ctx.createRadialGradient(w * 0.28, h * 0.22, 2, w * 0.28, h * 0.22, 34);
  moonSpot.addColorStop(0.0, 'rgba(186, 230, 253, 0.52)');
  moonSpot.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = moonSpot;
  ctx.fillRect(0, 0, w, h);

  const equirectTex = new THREE.CanvasTexture(c);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.encoding = THREE.sRGBEncoding;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(equirectTex);
  equirectTex.dispose();
  pmrem.dispose();
  return rt;
}

function createGroundTextures(THREE) {
  const s = 512;
  const diffC = document.createElement('canvas');
  diffC.width = s;
  diffC.height = s;
  const dCtx = diffC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = s;
  bumpC.height = s;
  const bCtx = bumpC.getContext('2d');

  dCtx.fillStyle = '#0D1E18';
  dCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, s, s);

  const pathLeft = s * 0.36;
  const pathWidth = s * 0.28;
  dCtx.fillStyle = '#18212E';
  dCtx.fillRect(pathLeft, 0, pathWidth, s);

  const tileSize = 14;
  for (let y = 0; y < s; y += tileSize) {
    for (let x = Math.floor(pathLeft); x < Math.ceil(pathLeft + pathWidth); x += tileSize) {
      const tone = 24 + Math.floor(Math.random() * 10);
      dCtx.fillStyle = `rgb(${tone + 4}, ${tone + 9}, ${tone + 16})`;
      dCtx.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
      bCtx.fillStyle = 'rgb(155,155,155)';
      bCtx.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
    }
  }

  dCtx.fillStyle = '#0B281B';
  dCtx.fillRect(pathLeft - 8, 0, 8, s);
  dCtx.fillRect(pathLeft + pathWidth, 0, 8, s);

  for (let i = 0; i < 6000; i++) {
    const px = Math.random() * s;
    const py = Math.random() * s;
    const onPath = px >= pathLeft && px <= pathLeft + pathWidth;
    dCtx.fillStyle = onPath
      ? `rgba(148, 163, 184, ${0.04 + Math.random() * 0.06})`
      : `rgba(34, 90, 56, ${0.10 + Math.random() * 0.14})`;
    dCtx.fillRect(px, py, 2, 2);
  }

  const groundTex = new THREE.CanvasTexture(diffC);
  groundTex.encoding = THREE.sRGBEncoding;

  const groundBumpTex = new THREE.CanvasTexture(bumpC);
  groundBumpTex.wrapS = groundBumpTex.wrapT = THREE.RepeatWrapping;
  groundBumpTex.repeat.set(6, 6);

  return { groundTex, groundBumpTex };
}

function createFrostingBumpTexture(THREE) {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 3) {
    const shade = 114 + Math.floor(Math.sin(y * 0.45) * 14 + Math.random() * 12);
    ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (Math.random() - 0.5) * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 650; i++) {
    const v = 100 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

function createMoonTexture(THREE) {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;
  const r = s * 0.44;

  // Đĩa trăng tròn sáng trắng bạc rạng rỡ với limb darkening tự nhiên
  const baseGrad = ctx.createRadialGradient(cx - r * 0.15, cx - r * 0.15, r * 0.08, cx, cx, r);
  baseGrad.addColorStop(0.0, 'rgba(255, 255, 252, 1.0)');
  baseGrad.addColorStop(0.68, 'rgba(244, 249, 255, 0.98)');
  baseGrad.addColorStop(0.92, 'rgba(226, 238, 252, 0.92)');
  baseGrad.addColorStop(1.0, 'rgba(186, 214, 244, 0.0)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.fill();

  // Cắt mask tròn bên trong để vẽ các vùng biển trăng & miệng hố mờ
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.95, 0, Math.PI * 2);
  ctx.clip();

  const maria = [
    { x: -0.22, y: -0.18, rx: 0.34, ry: 0.26, a: 0.20 },
    { x:  0.18, y: -0.22, rx: 0.28, ry: 0.22, a: 0.17 },
    { x: -0.10, y:  0.18, rx: 0.38, ry: 0.24, a: 0.15 },
    { x:  0.26, y:  0.12, rx: 0.22, ry: 0.20, a: 0.16 }
  ];
  maria.forEach((m) => {
    const mx = cx + m.x * r;
    const my = cx + m.y * r;
    const mg = ctx.createRadialGradient(mx, my, r * 0.02, mx, my, m.rx * r);
    mg.addColorStop(0.0, `rgba(115, 134, 158, ${m.a})`);
    mg.addColorStop(1.0, 'rgba(115, 134, 158, 0.0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(mx, my, m.rx * r, m.ry * r, 0.35, 0, Math.PI * 2);
    ctx.fill();
  });

  // Miệng hố nhỏ mờ nhẹ
  for (let i = 0; i < 28; i++) {
    const ang = (i * 2.399) % (Math.PI * 2);
    const dist = Math.sqrt((i + 1) / 30) * r * 0.78;
    const hx = cx + Math.cos(ang) * dist;
    const hy = cx + Math.sin(ang) * dist;
    const hr = (0.03 + (i % 4) * 0.018) * r;
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
    hg.addColorStop(0.0, 'rgba(120, 140, 165, 0.14)');
    hg.addColorStop(0.75, 'rgba(200, 215, 232, 0.05)');
    hg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.needsUpdate = true;
  return tex;
}

function createMistTexture(THREE) {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Dải sương ngang nhiều thùy mềm mại mờ hoàn toàn ra 4 biên
  const lobes = [
    { x: 0.28, y: 0.54, r: 0.34, a: 0.42 },
    { x: 0.50, y: 0.48, r: 0.42, a: 0.55 },
    { x: 0.72, y: 0.55, r: 0.34, a: 0.40 }
  ];
  lobes.forEach((lb) => {
    const lx = lb.x * w;
    const ly = lb.y * h;
    const lr = lb.r * w;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(1.0, 0.44);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, lr);
    g.addColorStop(0.0, `rgba(203, 213, 225, ${lb.a})`);
    g.addColorStop(0.55, `rgba(148, 163, 184, ${lb.a * 0.42})`);
    g.addColorStop(1.0, 'rgba(148, 163, 184, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, lr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createFlameShaderMaterial(THREE, phaseOffset = 0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: 0 },
      uPhase: { value: phaseOffset }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uWind;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float pinch = mix(1.0, 0.18, pow(h, 1.5));
        pos.x *= pinch;
        pos.z *= pinch;
        float flicker = sin(uTime * 14.0 + uPhase + h * 5.0) * 0.018 * h;
        pos.x += flicker + uWind * 0.14 * h * h;
        pos.z += cos(uTime * 11.0 + uPhase) * 0.012 * h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        vec3 blueBase = vec3(0.22, 0.55, 1.0);
        vec3 whiteCore = vec3(1.0, 0.98, 0.88);
        vec3 amberTip = vec3(1.0, 0.52, 0.08);
        vec3 col = mix(blueBase, whiteCore, smoothstep(0.05, 0.35, h));
        col = mix(col, amberTip, smoothstep(0.45, 0.95, h));
        float alpha = smoothstep(0.0, 0.14, h) * (1.0 - smoothstep(0.68, 1.0, h));
        gl_FragColor = vec4(col, alpha * 0.82);
      }
    `
  });
}

// ====================================================================
// STAGE CONTROLLER FACTORY
// ====================================================================

/**
 * Tạo controller Sân Khấu 3D Bánh Kem & Chữ Hạt Phát Sáng cho Màn Chiếu MC
 * @param {Object} [options]
 * @param {Function} [options.onContextLost] Callback khi trình duyệt mất WebGL context
 */
export function createBirthdayStage3D(options = {}) {
  const onContextLost = typeof options.onContextLost === 'function' ? options.onContextLost : () => {};

  let THREE = null;
  let initialized = false;
  let disposed = false;
  let paused = false;
  let rafId = null;

  let hostEl = null;
  let wrapperEl = null;
  let resizeObserver = null;

  let scene = null;
  let camera = null;
  let renderer = null;
  let clock = null;

  // Textures & RenderTargets
  let crispDotTex = null;
  let bokehSnowTex = null;
  let softGlowTex = null;
  let smokeTex = null;
  let plaqueTex = null;
  let backdropTex = null;
  let envMapRT = null;
  let groundTex = null;
  let groundBumpTex = null;
  let frostingBumpTex = null;
  let contactShadowTex = null;
  let moonTex = null;
  let mistTex = null;

  let corePoints = null;
  let corePosAttr = null;
  let coreColAttr = null;
  let snowFarPoints = null;
  let snowFarPosAttr = null;
  let snowNearPoints = null;
  let snowNearPosAttr = null;
  let warmSparkPoints = null;
  let warmSparkPosAttr = null;
  let warmSparkMat = null;

  const stringLightBulbs = [];
  const forestSideLights = [];
  const treeTravelOrbs = [];
  const mistLayers = [];
  let starMat = null;
  let rearGlowPulse = 0;

  let skyMat = null;
  let backdropMat = null;
  let warmPoolMat = null;
  let textBackdropGlow = null;
  let cakeGroup = null;
  let cakeWarmLight = null;
  let cakeTopLight = null;
  let ambientLight = null;
  let keyLight = null;
  let passFlameLine = null;
  let passFlameSpark = null;

  const candleSlots = [];
  const flameShaderMats = [];
  const activeRipples = [];
  const activeMeteors = [];
  let frameTick = 0;
  let slowFrameStreak = 0;
  let lowPowerMode = (typeof navigator !== 'undefined' && Number(navigator.hardwareConcurrency) > 0 && Number(navigator.hardwareConcurrency) <= 4);

  const coreDrift = new Float32Array(CORE_COUNT * 3);
  const coreTextLight = new Float32Array(CORE_COUNT * 3);
  const coreTextBlow  = new Float32Array(CORE_COUNT * 3);
  const coreTextCeleb = new Float32Array(CORE_COUNT * 3);
  const coreBurst = new Float32Array(CORE_COUNT * 3);
  const coreLayer = new Uint8Array(CORE_COUNT);
  const coreRowLight = new Uint8Array(CORE_COUNT);
  const coreRowBlow  = new Uint8Array(CORE_COUNT);
  const coreRowCeleb = new Uint8Array(CORE_COUNT);
  const coreSeed = new Float32Array(CORE_COUNT * 2);

  const snowFarSeed = new Float32Array(SNOW_FAR_COUNT * 3);
  const snowNearSeed = new Float32Array(SNOW_NEAR_COUNT * 3);
  const warmSparkBase = new Float32Array(WARM_SPARK_COUNT * 3);
  const warmSparkSeed = new Float32Array(WARM_SPARK_COUNT * 3); // [phase, speed, radius]

  const stageState = {
    roomStatus: 'open_wishes',
    plantedCount: 0,
    litCount: 0,
    goal: 20,
    windTilt: 0,
    burstPulse: 0,
    cameraPreset: 'full',
    wishes: []
  };

  const camOrbit = {
    targetTheta: 0,
    targetPhi: 0.13,
    targetRadius: 11.8,
    targetLookY: 2.05,
    theta: 0,
    phi: 0.13,
    radius: 11.8,
    lookY: 2.05,
    isDragging: false,
    lastX: 0,
    lastY: 0
  };

  const reducedMotion = typeof window !== 'undefined'
    && window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let boundMouseDown = null;
  let boundMouseMove = null;
  let boundMouseUp = null;
  let boundTouchStart = null;
  let boundTouchMove = null;
  let boundTouchEnd = null;
  let boundWindowResize = null;
  let boundContextLost = null;

  function sampleTypographyPoints() {
    const W = 980;
    const H = 360;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const textZ = -4.2;

    const extractRow = (drawFn, stepX, stepY, rowId) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawFn(ctx);

      const data = ctx.getImageData(0, 0, W, H).data;
      const pts = [];
      for (let y = 0; y < H; y += stepY) {
        for (let x = 0; x < W; x += stepX) {
          if (data[(y * W + x) * 4] > 125) {
            pts.push({
              x: (x - W / 2) * 0.0082,
              y: (H / 2 - y) * 0.0085 + 3.85,
              row: rowId
            });
          }
        }
      }
      return pts;
    };

    const shufflePts = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    };

    const fillTypographySet = (targetPos, targetRow, topText, midText, botText) => {
      const rowTop = extractRow((c) => {
        c.font = '800 56px "Plus Jakarta Sans", Inter, Arial, sans-serif';
        if ('letterSpacing' in c) c.letterSpacing = '6px';
        c.fillText(topText, W / 2, 58);
        if ('letterSpacing' in c) c.letterSpacing = '0px';
      }, 3, 3, 0);

      const rowMid = extractRow((c) => {
        c.font = '900 128px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
        if ('letterSpacing' in c) c.letterSpacing = '8px';
        c.fillText(midText, W / 2, 180);
        if ('letterSpacing' in c) c.letterSpacing = '0px';
      }, 3, 3, 1);

      const rowBot = extractRow((c) => {
        c.font = '800 44px ui-monospace, "JetBrains Mono", Menlo, monospace';
        if ('letterSpacing' in c) c.letterSpacing = '4px';
        c.fillText(botText, W / 2, 300);
        if ('letterSpacing' in c) c.letterSpacing = '0px';
      }, 3, 3, 2);

      shufflePts(rowTop);
      shufflePts(rowMid);
      shufflePts(rowBot);

      const merged = [];
      const pickUniform = (pts, quota, fallbackRow) => {
        if (!pts.length) {
          for (let k = 0; k < quota; k++) merged.push({ x: 0, y: 3.85, row: fallbackRow });
          return;
        }
        for (let k = 0; k < quota; k++) {
          merged.push(pts[k % pts.length]);
        }
      };
      pickUniform(rowTop, 1850, 0);
      pickUniform(rowMid, 2450, 1);
      pickUniform(rowBot, CORE_COUNT - 1850 - 2450, 2);
      shufflePts(merged);

      for (let i = 0; i < CORE_COUNT; i++) {
        const i3 = i * 3;
        const pt = merged[i] || { x: 0, y: 3.85, row: 1 };
        const isBackExtrude = i % 6 === 5;
        targetRow[i] = pt.row;
        targetPos[i3]     = pt.x + (Math.random() - 0.5) * 0.006 + (isBackExtrude ? 0.04 : 0);
        targetPos[i3 + 1] = pt.y + (Math.random() - 0.5) * 0.006 - (isBackExtrude ? 0.04 : 0);
        targetPos[i3 + 2] = textZ + (isBackExtrude ? -0.20 : (Math.random() - 0.5) * 0.02);
      }
    };

    fillTypographySet(coreTextLight, coreRowLight, 'MERRY CHRISTMAS', '25 / 12', 'VNUF2 · ITC');
    fillTypographySet(coreTextBlow,  coreRowBlow,  'MAKE A WISH',     '25 / 12', 'CÙNG THỔI NẾN');
    fillTypographySet(coreTextCeleb, coreRowCeleb, 'HAPPY BIRTHDAY',  '25 / 12', 'VNUF2 · ITC');

    for (let i = 0; i < CORE_COUNT; i++) {
      const i3 = i * 3;
      const isBackExtrude = i % 6 === 5;
      coreLayer[i] = isBackExtrude ? 1 : 0;

      const r = 3.2 + Math.random() * 5.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      coreDrift[i3]     = r * Math.sin(phi) * Math.cos(theta) * 1.1;
      coreDrift[i3 + 1] = 1.6 + Math.random() * 3.8;
      coreDrift[i3 + 2] = textZ + r * Math.sin(phi) * Math.sin(theta) * 0.45;

      const br = 4.8 + Math.random() * 5.6;
      coreBurst[i3]     = br * Math.sin(phi) * Math.cos(theta) * 1.25;
      coreBurst[i3 + 1] = 3.4 + br * Math.cos(phi) * 0.85;
      coreBurst[i3 + 2] = textZ + br * Math.sin(phi) * Math.sin(theta) * 0.65;

      coreSeed[i * 2]     = Math.random() * Math.PI * 2;
      coreSeed[i * 2 + 1] = 0.8 + Math.random() * 1.4;
    }
  }

  function buildDynamicLitEnvironment() {
    const floorY = -1.65;

    // 1. Sky Dome sao & mây đêm 360°
    const skyGeo = new THREE.SphereGeometry(72, 40, 24);
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uLitRatio: { value: 0.1 },
        uTime: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uLitRatio;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp((dir.y + 0.05) * 1.4, 0.0, 1.0);
          vec3 darkHorizon = vec3(0.022, 0.044, 0.086);
          vec3 darkZenith  = vec3(0.005, 0.012, 0.028);
          vec3 litHorizon  = vec3(0.058, 0.098, 0.175);
          vec3 litZenith   = vec3(0.015, 0.034, 0.074);

          vec3 col = mix(mix(darkHorizon, litHorizon, uLitRatio), mix(darkZenith, litZenith, uLitRatio), smoothstep(0.0, 0.85, h));

          // Dải ngân hà mờ tinh tế nghiêng chéo trên vòm trời
          vec2 bandUv = vec2(dir.x * 2.2 + dir.y * 1.1, dir.z * 2.0 - dir.x * 0.7);
          float bandMask = exp(-pow((dir.y - 0.36 + dir.x * 0.18) * 3.4, 2.0)) * smoothstep(0.08, 0.38, dir.y);
          float mw = noise2(bandUv * 3.5) * 0.65 + noise2(bandUv * 7.2 + 2.1) * 0.35;
          col += vec3(0.032, 0.052, 0.095) * smoothstep(0.35, 0.88, mw) * bandMask;

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.renderOrder = -20;
    scene.add(skyMesh);

    // 2. Vòng rừng cây thật VNUF2 360° không viền (rõ nét, chiều sâu tự nhiên)
    const ringGeo = new THREE.CylinderGeometry(34, 34, 20, 64, 1, true);
    backdropMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.BackSide,
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0.0 },
        uLitRatio: { value: 0.1 },
        uPulse: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uHasMap;
        uniform float uLitRatio;
        uniform float uPulse;
        varying vec2 vUv;

        void main() {
          if (uHasMap < 0.5) discard;
          vec2 uv = vec2(vUv.x * 3.0, vUv.y);
          vec3 texCol = texture2D(uMap, uv).rgb;

          float fadeBottom = smoothstep(0.0, 0.12, vUv.y);
          float fadeTop = 1.0 - smoothstep(0.72, 0.98, vUv.y);
          float alpha = fadeBottom * fadeTop;

          float brightness = mix(0.62, 1.02, uLitRatio) + uPulse * 0.14;
          vec3 fogTint = vec3(0.025, 0.048, 0.088);
          vec3 finalCol = mix(texCol * brightness, fogTint, 0.15);

          gl_FragColor = vec4(finalCol, alpha * 0.95);
        }
      `
    });
    const ringMesh = new THREE.Mesh(ringGeo, backdropMat);
    ringMesh.position.set(0, floorY + 7.8, 0);
    ringMesh.renderOrder = -10;
    scene.add(ringMesh);

    const loader = new THREE.TextureLoader();
    loader.load(
      VNUF2_BACKDROP_SRC,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.encoding = THREE.sRGBEncoding;
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        backdropTex = tex;
        if (backdropMat) {
          backdropMat.uniforms.uMap.value = tex;
          backdropMat.uniforms.uHasMap.value = 1.0;
        }
      },
      undefined,
      () => {}
    );

    // 3. Mặt sân 3D thật liền mạch trải kín tới chân trời
    const groundTextures = createGroundTextures(THREE);
    groundTex = groundTextures.groundTex;
    groundBumpTex = groundTextures.groundBumpTex;

    const floorGeo = new THREE.PlaneGeometry(96, 96, 32, 32);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: groundBumpTex,
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.03
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = floorY;
    floor.receiveShadow = true;
    floor.renderOrder = -5;
    scene.add(floor);

    warmPoolMat = new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: 0xF59E0B,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const warmPool = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), warmPoolMat);
    warmPool.rotation.x = -Math.PI / 2;
    warmPool.position.set(0, floorY + 0.012, 1.25);
    warmPool.renderOrder = -4;
    scene.add(warmPool);

    const cakeContactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.80,
        depthWrite: false
      })
    );
    cakeContactShadow.rotation.x = -Math.PI / 2;
    cakeContactShadow.position.set(0, floorY + 0.015, 1.25);
    cakeContactShadow.renderOrder = -3;
    scene.add(cakeContactShadow);

    textBackdropGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xF59E0B,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    textBackdropGlow.scale.set(11.5, 4.2, 1);
    textBackdropGlow.position.set(0, 3.85, -4.5);
    textBackdropGlow.renderOrder = 6;
    scene.add(textBackdropGlow);
  }

  function buildStarfieldAndMoon(dpr) {
    // 1. Trường sao 3D thật 1.800 ngôi sao siêu nét (tâm sáng mịn bằng smoothstep)
    const starCount = 1800;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starPhase = new Float32Array(starCount);
    const palette = [
      new THREE.Color(0xFFFFFF),
      new THREE.Color(0xBAE6FD),
      new THREE.Color(0xFEF3C7)
    ];

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const r = 60 + Math.random() * 6;
      const theta = Math.random() * Math.PI * 2;
      // Tập trung nửa cầu trời phía trên (y > 4.0)
      const sinPhi = 0.08 + Math.random() * 0.90;
      const cosPhi = Math.sqrt(Math.max(0, 1 - sinPhi * sinPhi));

      starPos[i3]     = r * cosPhi * Math.cos(theta);
      starPos[i3 + 1] = Math.max(4.0, r * sinPhi);
      starPos[i3 + 2] = r * cosPhi * Math.sin(theta);

      const cPick = palette[i % 5 === 0 ? 1 : (i % 7 === 0 ? 2 : 0)];
      const bright = 0.65 + Math.random() * 0.35;
      starCol[i3]     = cPick.r * bright;
      starCol[i3 + 1] = cPick.g * bright;
      starCol[i3 + 2] = cPick.b * bright;

      starSize[i] = i % 18 === 0 ? (2.6 + Math.random() * 1.4) : (0.9 + Math.random() * 1.5);
      starPhase[i] = Math.random() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));

    starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 color;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = color;
          vAlpha = 0.65 + 0.35 * sin(uTime * 1.8 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (110.0 / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = 1.0 - smoothstep(0.0, 0.22, d);
          float glow = (1.0 - smoothstep(0.0, 0.5, d)) * 0.55;
          float strength = clamp(core + glow, 0.0, 1.0);
          gl_FragColor = vec4(vColor, strength * vAlpha);
        }
      `
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    starPoints.renderOrder = -15;
    scene.add(starPoints);

    // 2. Mặt trăng tròn thật & 2 lớp quầng sáng bạc dịch sang trái vào khoảng trời mở sâu phía sau
    moonTex = createMoonTexture(THREE);
    const moonPos = new THREE.Vector3(-2.2, 21.2, -54.0);

    const moonHaloOuter = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0x93C5FD,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      })
    );
    moonHaloOuter.position.copy(moonPos);
    moonHaloOuter.scale.set(15.0, 15.0, 1);
    moonHaloOuter.renderOrder = -12;
    scene.add(moonHaloOuter);

    const moonHaloInner = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xE0F2FE,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      })
    );
    moonHaloInner.position.copy(moonPos);
    moonHaloInner.scale.set(7.8, 7.8, 1);
    moonHaloInner.renderOrder = -12;
    scene.add(moonHaloInner);

    const moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonTex,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        fog: false
      })
    );
    moonSprite.position.copy(moonPos);
    moonSprite.scale.set(3.8, 3.8, 1);
    moonSprite.renderOrder = -11;
    scene.add(moonSprite);

    const moonLoader = new THREE.TextureLoader();
    moonLoader.load(
      MOON_TEXTURE_SRC,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.encoding = THREE.sRGBEncoding;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        const oldFallback = moonTex;
        moonTex = tex;
        if (moonSprite && moonSprite.material) {
          moonSprite.material.map = tex;
          moonSprite.material.needsUpdate = true;
        }
        if (oldFallback && typeof oldFallback.dispose === 'function') {
          oldFallback.dispose();
        }
      },
      undefined,
      () => {}
    );
  }

  function buildForestMistLayers() {
    mistTex = createMistTexture(THREE);
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mistTex,
          color: i % 2 === 0 ? 0xCBD5E1 : 0x94A3B8,
          transparent: true,
          opacity: 0.06 + Math.random() * 0.07,
          depthWrite: false
        })
      );
      const sx = 10 + Math.random() * 10;
      const sy = 2.0 + Math.random() * 1.4;
      sp.scale.set(sx, sy, 1);
      sp.position.set(
        -22 + Math.random() * 44,
        -0.6 + Math.random() * 1.5,
        -24 + Math.random() * 14
      );
      sp.renderOrder = -2;
      scene.add(sp);
      mistLayers.push({
        sprite: sp,
        speed: (0.12 + Math.random() * 0.16) * (i % 2 === 0 ? 1 : -1)
      });
    }
  }

  function buildForestStringLightsAndFireflies() {
    // 1. 6 dây đèn treo vòng cung quanh hàng cây hai bên & phía sau (bật sáng ấm khi thắp nến)
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x1E293B,
      transparent: true,
      opacity: 0.65
    });
    const bulbGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const bulbPalette = [0xFEF08A, 0xFCD34D, 0xFFFBEB, 0xF59E0B];

    const stringSpecs = [
      // Bên trái
      { p0: [-12.5, 2.7, -4.5], p1: [-8.6, 1.75, -6.2], p2: [-4.8, 2.5, -7.8], count: 10 },
      { p0: [-13.8, 2.9, -8.5], p1: [-9.8, 1.95, -10.5], p2: [-5.6, 2.7, -12.0], count: 10 },
      // Bên phải
      { p0: [4.8, 2.5, -7.8], p1: [8.6, 1.75, -6.2], p2: [12.5, 2.7, -4.5], count: 10 },
      { p0: [5.6, 2.7, -12.0], p1: [9.8, 1.95, -10.5], p2: [13.8, 2.9, -8.5], count: 10 },
      // Vòng cung phía sau nối hai bên rừng cây
      { p0: [-7.5, 2.5, -13.5], p1: [0.0, 1.55, -15.2], p2: [7.5, 2.5, -13.5], count: 11 },
      { p0: [-11.0, 3.1, -11.5], p1: [0.0, 2.05, -16.8], p2: [11.0, 3.1, -11.5], count: 11 }
    ];

    stringSpecs.forEach((spec, sIdx) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...spec.p0),
        new THREE.Vector3(...spec.p1),
        new THREE.Vector3(...spec.p2)
      );
      const wireGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
      scene.add(new THREE.Line(wireGeo, wireMat));

      for (let i = 1; i <= spec.count; i++) {
        const u = i / (spec.count + 1);
        const pt = curve.getPoint(u);
        const hex = bulbPalette[(i + sIdx) % bulbPalette.length];

        const bMat = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.05,
          roughness: 0.25,
          metalness: 0.1
        });
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        bulb.position.copy(pt);
        scene.add(bulb);

        const haloSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: hex,
            transparent: true,
            opacity: 0.02,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false
          })
        );
        haloSprite.position.copy(pt);
        haloSprite.scale.set(0.55, 0.55, 1);
        haloSprite.renderOrder = 9;
        scene.add(haloSprite);

        stringLightBulbs.push({
          mat: bMat,
          haloSprite,
          phase: Math.random() * Math.PI * 2,
          speed: 1.5 + Math.random() * 1.4,
          threshold: (i - 1) / spec.count
        });
      }
    });

    // 2 PointLight vàng ấm hai bên hắt sáng nhẹ khi dây đèn bật
    [-7.5, 7.5].forEach((lx) => {
      const lt = new THREE.PointLight(0xFBBF24, 0.12, 14);
      lt.position.set(lx, 2.2, -7.5);
      scene.add(lt);
      forestSideLights.push(lt);
    });

    // 2. 4 đốm sáng vàng ấm bay truyền phía xa trong rừng cây
    const orbCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-10.5, 1.6, -7.5),
        new THREE.Vector3(-6.2, 2.4, -11.5),
        new THREE.Vector3(0.0, 1.4, -15.0),
        new THREE.Vector3(6.2, 2.4, -11.5),
        new THREE.Vector3(10.5, 1.6, -7.5),
        new THREE.Vector3(0.0, 2.6, -12.5)
      ], true),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(11.0, 2.2, -9.5),
        new THREE.Vector3(5.5, 1.2, -13.8),
        new THREE.Vector3(-5.5, 1.2, -13.8),
        new THREE.Vector3(-11.0, 2.2, -9.5),
        new THREE.Vector3(0.0, 1.8, -11.0)
      ], true),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-8.5, 2.8, -6.5),
        new THREE.Vector3(-12.0, 1.5, -10.5),
        new THREE.Vector3(0.0, 2.2, -16.5),
        new THREE.Vector3(12.0, 1.5, -10.5),
        new THREE.Vector3(8.5, 2.8, -6.5)
      ], true),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(7.0, 1.5, -8.5),
        new THREE.Vector3(12.5, 2.5, -12.5),
        new THREE.Vector3(-12.5, 2.5, -12.5),
        new THREE.Vector3(-7.0, 1.5, -8.5),
        new THREE.Vector3(0.0, 1.2, -14.2)
      ], true)
    ];

    const orbSpeeds = [0.036, 0.032, 0.042, 0.035];
    const orbOffsets = [0.0, 0.25, 0.5, 0.75];
    const trailScales = [0.22, 0.15, 0.10];

    orbCurves.forEach((curve, idx) => {
      const coreSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: 0xFFFBEB,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      coreSprite.scale.set(0.36, 0.36, 1);
      coreSprite.renderOrder = 14;
      scene.add(coreSprite);

      const auraSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: 0xFBBF24,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      auraSprite.scale.set(1.05, 1.05, 1);
      auraSprite.renderOrder = 13;
      scene.add(auraSprite);

      const trailSprites = trailScales.map((sc) => {
        const ts = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: 0xFDE68A,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        ts.scale.set(sc, sc, 1);
        ts.renderOrder = 13;
        scene.add(ts);
        return ts;
      });

      treeTravelOrbs.push({
        curve,
        speed: orbSpeeds[idx],
        offset: orbOffsets[idx],
        coreSprite,
        auraSprite,
        trailSprites
      });
    });
  }

  function buildParticleTypographySystem() {
    sampleTypographyPoints();

    const coreGeo = new THREE.BufferGeometry();
    const coreCur = new Float32Array(CORE_COUNT * 3);
    const coreCol = new Float32Array(CORE_COUNT * 3);
    for (let i = 0; i < CORE_COUNT * 3; i++) coreCur[i] = coreDrift[i];

    corePosAttr = new THREE.BufferAttribute(coreCur, 3);
    coreColAttr = new THREE.BufferAttribute(coreCol, 3);
    coreGeo.setAttribute('position', corePosAttr);
    coreGeo.setAttribute('color', coreColAttr);

    const coreMat = new THREE.PointsMaterial({
      size: 0.115,
      map: crispDotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      fog: false
    });
    corePoints = new THREE.Points(coreGeo, coreMat);
    corePoints.renderOrder = 20;
    scene.add(corePoints);
  }

  function buildSnowfallSystem() {
    const farGeo = new THREE.BufferGeometry();
    const farPos = new Float32Array(SNOW_FAR_COUNT * 3);
    for (let i = 0; i < SNOW_FAR_COUNT; i++) {
      const i3 = i * 3;
      farPos[i3]     = (Math.random() - 0.5) * 30;
      farPos[i3 + 1] = -1.5 + Math.random() * 11.2;
      farPos[i3 + 2] = -10.5 + Math.random() * 12.0;
      snowFarSeed[i3]     = Math.random() * Math.PI * 2;
      snowFarSeed[i3 + 1] = 0.36 + Math.random() * 0.48;
      snowFarSeed[i3 + 2] = 0.12 + Math.random() * 0.22;
    }
    snowFarPosAttr = new THREE.BufferAttribute(farPos, 3);
    farGeo.setAttribute('position', snowFarPosAttr);
    snowFarPoints = new THREE.Points(farGeo, new THREE.PointsMaterial({
      size: 0.11,
      map: crispDotTex,
      color: 0xF8FAFC,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    snowFarPoints.renderOrder = 15;
    scene.add(snowFarPoints);

    const nearGeo = new THREE.BufferGeometry();
    const nearPos = new Float32Array(SNOW_NEAR_COUNT * 3);
    for (let i = 0; i < SNOW_NEAR_COUNT; i++) {
      const i3 = i * 3;
      nearPos[i3]     = (Math.random() - 0.5) * 24;
      nearPos[i3 + 1] = -1.5 + Math.random() * 10.6;
      nearPos[i3 + 2] = -1.5 + Math.random() * 8.5;
      snowNearSeed[i3]     = Math.random() * Math.PI * 2;
      snowNearSeed[i3 + 1] = 0.52 + Math.random() * 0.58;
      snowNearSeed[i3 + 2] = 0.18 + Math.random() * 0.28;
    }
    snowNearPosAttr = new THREE.BufferAttribute(nearPos, 3);
    nearGeo.setAttribute('position', snowNearPosAttr);
    snowNearPoints = new THREE.Points(nearGeo, new THREE.PointsMaterial({
      size: 0.25,
      map: bokehSnowTex,
      color: 0xFFFFFF,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    snowNearPoints.renderOrder = 25;
    scene.add(snowNearPoints);

    // 160 đốm sáng đom đóm bay lượn 3D trong rừng cây phía xa
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(WARM_SPARK_COUNT * 3);
    for (let i = 0; i < WARM_SPARK_COUNT; i++) {
      const i3 = i * 3;
      const bx = (Math.random() - 0.5) * 36;
      const by = 0.2 + Math.random() * 5.3;
      const bz = -18.0 + Math.random() * 13.0;
      sparkPos[i3]     = bx;
      sparkPos[i3 + 1] = by;
      sparkPos[i3 + 2] = bz;
      warmSparkBase[i3]     = bx;
      warmSparkBase[i3 + 1] = by;
      warmSparkBase[i3 + 2] = bz;
      warmSparkSeed[i3]     = Math.random() * Math.PI * 2;
      warmSparkSeed[i3 + 1] = 0.45 + Math.random() * 0.85;
      warmSparkSeed[i3 + 2] = 0.28 + Math.random() * 0.52;
    }
    warmSparkPosAttr = new THREE.BufferAttribute(sparkPos, 3);
    sparkGeo.setAttribute('position', warmSparkPosAttr);
    warmSparkMat = new THREE.PointsMaterial({
      size: 0.20,
      map: softGlowTex,
      color: 0xFDE68A,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false
    });
    warmSparkPoints = new THREE.Points(sparkGeo, warmSparkMat);
    warmSparkPoints.renderOrder = 12;
    scene.add(warmSparkPoints);
  }

  function buildStudio3DCake() {
    cakeGroup = new THREE.Group();
    cakeGroup.position.set(0, -1.62, 1.25);
    scene.add(cakeGroup);

    const daisMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.28, metalness: 0.68 });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.85, 0.16, 64), daisMat);
    dais.position.y = 0.08;
    dais.castShadow = true;
    dais.receiveShadow = true;
    cakeGroup.add(dais);

    const goldRimMat = new THREE.MeshStandardMaterial({
      color: 0xF59E0B,
      emissive: 0x78350F,
      emissiveIntensity: 0.24,
      metalness: 0.88,
      roughness: 0.20
    });
    const daisRing = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.042, 14, 64), goldRimMat);
    daisRing.rotation.x = Math.PI / 2;
    daisRing.position.y = 0.16;
    cakeGroup.add(daisRing);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.02, 0.12, 56), goldRimMat);
    plate.position.y = 0.22;
    plate.castShadow = true;
    plate.receiveShadow = true;
    cakeGroup.add(plate);

    const tierSpecs = [
      { radius: 1.92, height: 0.78, y: 0.67, color: 0x6B0F2B, frosting: 0xFAF3E0 },
      { radius: 1.38, height: 0.72, y: 1.42, color: 0xF3D9A4, frosting: 0x7F1D3A },
      { radius: 0.88, height: 0.66, y: 2.11, color: 0xFAF3E0, frosting: 0xB45309 }
    ];

    const dripStemGeo = new THREE.CylinderGeometry(0.036, 0.032, 1, 8);
    const dripDropGeo = new THREE.SphereGeometry(0.045, 10, 10);
    const rosetteGeo = new THREE.SphereGeometry(0.062, 10, 8);
    const pearlGeo = new THREE.SphereGeometry(0.034, 8, 8);
    const berryGeo = new THREE.SphereGeometry(0.062, 10, 10);

    const pearlMat = new THREE.MeshStandardMaterial({ color: 0xFEF3C7, metalness: 0.62, roughness: 0.22 });
    const strawberryMat = new THREE.MeshStandardMaterial({ color: 0xB91C1C, roughness: 0.34, metalness: 0.04 });
    const blueberryMat = new THREE.MeshStandardMaterial({ color: 0x1E3A8A, roughness: 0.28, metalness: 0.08 });

    tierSpecs.forEach((spec, tIdx) => {
      const solidMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        bumpMap: frostingBumpTex,
        bumpScale: 0.024,
        roughnessMap: frostingBumpTex,
        roughness: 0.62,
        metalness: 0.03
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius * 1.015, spec.height, 56), solidMat);
      cyl.position.y = spec.y;
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      cakeGroup.add(cyl);

      const frostMat = new THREE.MeshStandardMaterial({
        color: spec.frosting,
        roughness: 0.22,
        metalness: 0.05
      });
      const topY = spec.y + spec.height / 2;
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius * 1.006, spec.radius * 1.006, 0.065, 56), frostMat);
      topCap.position.y = topY - 0.015;
      topCap.receiveShadow = true;
      cakeGroup.add(topCap);

      const dripCount = 18 + (2 - tIdx) * 8;
      for (let d = 0; d < dripCount; d++) {
        const ang = (d / dripCount) * Math.PI * 2 + (d % 2) * 0.04;
        const dropLen = 0.09 + ((d * 7) % 5) * 0.042;
        const dx = Math.cos(ang) * (spec.radius + 0.008);
        const dz = Math.sin(ang) * (spec.radius + 0.008);

        const stem = new THREE.Mesh(dripStemGeo, frostMat);
        stem.scale.set(1, dropLen, 1);
        stem.position.set(dx, topY - 0.02 - dropLen * 0.5, dz);
        cakeGroup.add(stem);

        const drop = new THREE.Mesh(dripDropGeo, frostMat);
        drop.position.set(dx, topY - 0.02 - dropLen, dz);
        cakeGroup.add(drop);
      }

      const rosetteCount = Math.round(spec.radius * 18);
      for (let r = 0; r < rosetteCount; r++) {
        const ang = (r / rosetteCount) * Math.PI * 2;
        const ros = new THREE.Mesh(rosetteGeo, frostMat);
        ros.scale.set(1, 0.72, 1);
        ros.position.set(
          Math.cos(ang) * (spec.radius + 0.025),
          spec.y - spec.height / 2 + 0.042,
          Math.sin(ang) * (spec.radius + 0.025)
        );
        cakeGroup.add(ros);

        if (r % 2 === 0) {
          const pearl = new THREE.Mesh(pearlGeo, pearlMat);
          pearl.position.set(
            Math.cos(ang) * (spec.radius + 0.024),
            topY + 0.018,
            Math.sin(ang) * (spec.radius + 0.024)
          );
          cakeGroup.add(pearl);
        }
      }

      if (tIdx >= 1) {
        const fruitCount = tIdx === 2 ? 6 : 8;
        const fruitR = spec.radius * 0.84;
        for (let f = 0; f < fruitCount; f++) {
          const ang = (f / fruitCount) * Math.PI * 2 + tIdx * 0.5;
          const isStraw = f % 2 === 0;
          const berry = new THREE.Mesh(berryGeo, isStraw ? strawberryMat : blueberryMat);
          berry.scale.set(isStraw ? 0.95 : 0.72, isStraw ? 1.25 : 0.72, isStraw ? 0.95 : 0.72);
          berry.position.set(
            Math.cos(ang) * fruitR,
            topY + (isStraw ? 0.055 : 0.03),
            Math.sin(ang) * fruitR
          );
          cakeGroup.add(berry);
        }
      }
    });

    plaqueTex = createCakePlaqueTexture(THREE);
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.38, 0.05),
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.48,
        metalness: 0.14
      })
    );
    plaque.position.set(0, 0.64, 1.94);
    plaque.castShadow = true;
    cakeGroup.add(plaque);

    const candleOrder = [
      { count: 8,  radius: 0.62, topY: 2.45 },
      { count: 12, radius: 1.15, topY: 1.79 },
      { count: 16, radius: 1.68, topY: 1.07 }
    ];

    const waxGeo = new THREE.CylinderGeometry(0.050, 0.054, 0.44, 12);
    const wickGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.07, 6);
    const wickMat = new THREE.MeshBasicMaterial({ color: 0x18181B });
    const flameGeo = new THREE.SphereGeometry(0.082, 12, 14);
    flameGeo.scale(0.85, 2.25, 0.85);
    flameGeo.translate(0, 0.14, 0);

    let globalIdx = 0;
    candleOrder.forEach((ring) => {
      for (let i = 0; i < ring.count; i++) {
        const angle = (i / ring.count) * Math.PI * 2 + Math.PI / 2;
        const cx = Math.cos(angle) * ring.radius;
        const cz = Math.sin(angle) * ring.radius;
        const palette = CANDLE_PALETTE_LIST[globalIdx % CANDLE_PALETTE_LIST.length];

        const group = new THREE.Group();
        group.position.set(cx, ring.topY, cz);
        group.visible = false;

        const waxMat = new THREE.MeshStandardMaterial({ color: palette.hex, roughness: 0.36, metalness: 0.04 });
        const wax = new THREE.Mesh(waxGeo, waxMat);
        wax.position.y = 0.22;
        wax.castShadow = true;
        group.add(wax);

        const wick = new THREE.Mesh(wickGeo, wickMat);
        wick.position.y = 0.46;
        group.add(wick);

        const flamePivot = new THREE.Group();
        flamePivot.position.y = 0.48;
        flamePivot.visible = false;

        const flameMat = createFlameShaderMaterial(THREE, globalIdx * 0.73);
        flameShaderMats.push(flameMat);
        const flameMesh = new THREE.Mesh(flameGeo, flameMat);
        flamePivot.add(flameMesh);

        const innerHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: 0xFEF08A,
            transparent: true,
            opacity: 0.40,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        innerHalo.scale.set(0.48, 0.54, 1);
        innerHalo.position.y = 0.16;
        flamePivot.add(innerHalo);

        const outerHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: palette.hex,
            transparent: true,
            opacity: 0.24,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        outerHalo.scale.set(0.85, 0.85, 1);
        outerHalo.position.y = 0.16;
        flamePivot.add(outerHalo);

        group.add(flamePivot);

        const smokeSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: smokeTex,
            color: 0xE2E8F0,
            transparent: true,
            opacity: 0.62,
            depthWrite: false
          })
        );
        smokeSprite.scale.set(0.32, 0.56, 1);
        smokeSprite.position.y = 0.62;
        smokeSprite.visible = false;
        group.add(smokeSprite);

        cakeGroup.add(group);
        candleSlots.push({
          idx: globalIdx,
          group,
          waxMat,
          flamePivot,
          innerHalo,
          outerHalo,
          smokeSprite,
          palette,
          localPos: new THREE.Vector3(cx, ring.topY + 0.62, cz),
          worldPos: new THREE.Vector3(cx, -1.62 + ring.topY + 0.62, 1.25 + cz)
        });
        globalIdx++;
      }
    });
  }

  function buildPassFlameArc() {
    const arcGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()
    ]);
    const arcMat = new THREE.LineBasicMaterial({
      color: 0xFEF08A,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    passFlameLine = new THREE.Line(arcGeo, arcMat);
    passFlameLine.visible = false;
    cakeGroup.add(passFlameLine);

    passFlameSpark = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xFFFFFF,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    passFlameSpark.scale.set(0.75, 0.75, 1);
    passFlameSpark.visible = false;
    cakeGroup.add(passFlameSpark);
  }

  function handleResize() {
    if (!initialized || disposed || !renderer || !camera || !hostEl) return;
    const nw = hostEl.clientWidth || 760;
    const nh = hostEl.clientHeight || 480;
    if (nw <= 0 || nh <= 0) return;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  }

  function bindOrbitControls() {
    const onDown = (x, y) => {
      camOrbit.isDragging = true;
      camOrbit.lastX = x;
      camOrbit.lastY = y;
    };
    const onMove = (x, y) => {
      if (!camOrbit.isDragging) return;
      const dx = x - camOrbit.lastX;
      const dy = y - camOrbit.lastY;
      camOrbit.lastX = x;
      camOrbit.lastY = y;
      camOrbit.targetTheta = Math.max(-0.55, Math.min(0.55, camOrbit.targetTheta - dx * 0.0055));
      camOrbit.targetPhi = Math.max(0.06, Math.min(0.36, camOrbit.targetPhi + dy * 0.0045));
    };
    const onUp = () => {
      camOrbit.isDragging = false;
    };

    boundMouseDown = (e) => onDown(e.clientX, e.clientY);
    boundMouseMove = (e) => onMove(e.clientX, e.clientY);
    boundMouseUp = () => onUp();
    boundTouchStart = (e) => {
      if (e.touches && e.touches.length === 1) onDown(e.touches[0].clientX, e.touches[0].clientY);
    };
    boundTouchMove = (e) => {
      if (e.touches && e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
    };
    boundTouchEnd = () => onUp();
    boundWindowResize = () => handleResize();

    wrapperEl.addEventListener('mousedown', boundMouseDown);
    window.addEventListener('mousemove', boundMouseMove);
    window.addEventListener('mouseup', boundMouseUp);
    wrapperEl.addEventListener('touchstart', boundTouchStart, { passive: true });
    window.addEventListener('touchmove', boundTouchMove, { passive: true });
    window.addEventListener('touchend', boundTouchEnd);
    window.addEventListener('resize', boundWindowResize);
  }

  function spawnFloorRipple(colorHex) {
    if (!initialized || disposed || !scene) return;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.68, 56),
      new THREE.MeshBasicMaterial({
        color: colorHex || 0xF59E0B,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, -1.63, 1.25);
    scene.add(ring);
    activeRipples.push({ mesh: ring, scale: 1, opacity: 0.9 });
  }

  function triggerCandleImpact(candleIdx = 0, colorId = '') {
    if (!initialized || disposed || !scene) return;
    const clampedIdx = Math.max(0, Math.min(candleSlots.length - 1, Number(candleIdx) || 0));
    const slot = candleSlots[clampedIdx];
    const palette = colorId ? resolvePalette(colorId, clampedIdx) : (slot ? slot.palette : CANDLE_PALETTE_MAP.amber);

    const start = new THREE.Vector3((Math.random() - 0.5) * 5, 0.1, 7.6);
    const end = slot ? slot.worldPos.clone() : new THREE.Vector3(0, 1.0, 1.25);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y += 1.8;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

    const meteorMat = new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0xFEF9C3,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const meteor = new THREE.Sprite(meteorMat);
    meteor.scale.set(0.85, 0.85, 1);
    scene.add(meteor);
    activeMeteors.push({ sprite: meteor, mat: meteorMat, curve, t: 0 });

    const sideSign = clampedIdx % 2 === 0 ? -1 : 1;
    const tStart = end.clone();
    const tEnd = new THREE.Vector3(sideSign * 8.0, 2.2, -8.5);
    const tMid = new THREE.Vector3().addVectors(tStart, tEnd).multiplyScalar(0.5);
    tMid.y += 1.45;
    const tCurve = new THREE.QuadraticBezierCurve3(tStart, tMid, tEnd);
    const tMat = new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0xFDE68A,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const tSprite = new THREE.Sprite(tMat);
    tSprite.scale.set(0.75, 0.75, 1);
    scene.add(tSprite);
    activeMeteors.push({ sprite: tSprite, mat: tMat, curve: tCurve, t: 0 });

    rearGlowPulse = Math.min(1, rearGlowPulse + 0.65);
    spawnFloorRipple(palette.hex);
  }

  function triggerCelebrationBurst() {
    if (!initialized || disposed) return;
    stageState.burstPulse = 1.0;
    spawnFloorRipple(0xFBBF24);
  }

  function setCameraPreset(preset = 'full') {
    stageState.cameraPreset = preset;
    if (preset === 'text') {
      camOrbit.targetTheta = 0;
      camOrbit.targetPhi = 0.06;
      camOrbit.targetRadius = 9.8;
      camOrbit.targetLookY = 3.15;
    } else if (preset === 'cake') {
      camOrbit.targetTheta = -0.10;
      camOrbit.targetPhi = 0.24;
      camOrbit.targetRadius = 6.6;
      camOrbit.targetLookY = 0.65;
    } else {
      camOrbit.targetTheta = 0;
      camOrbit.targetPhi = 0.13;
      camOrbit.targetRadius = 11.8;
      camOrbit.targetLookY = 2.05;
    }
  }

  function updateState(snap = {}) {
    if (!initialized || disposed) return;
    const prevStatus = stageState.roomStatus;
    const wishes = Array.isArray(snap.visibleWishes) ? snap.visibleWishes.slice(0, MAX_CANDLES) : [];
    const n = wishes.length;
    const lit = Math.max(0, Number(snap.litCount) || 0);
    const goal = Math.max(1, Number(snap.goal) || 20);
    const roomStatus = String(snap.roomStatus || 'open_wishes');
    const windTilt = Math.max(0, Math.min(1, Number(snap.windTilt) || 0));

    stageState.roomStatus = roomStatus;
    stageState.plantedCount = n;
    stageState.litCount = lit;
    stageState.goal = goal;
    stageState.windTilt = windTilt;
    stageState.wishes = wishes;

    if (prevStatus !== 'celebration' && roomStatus === 'celebration') {
      stageState.burstPulse = 1.0;
      spawnFloorRipple(0xFBBF24);
    }

    const litRatio = Math.min(1, lit / goal);
    const isFull = roomStatus === 'celebration' || litRatio >= 1;
    const extinguished = roomStatus === 'celebration';
    const isIdleStage = roomStatus === 'open_wishes' || roomStatus === 'closed';

    // 1. Ánh sáng tổng thể & rừng xa
    const sceneBrightness = isFull ? 1.0 : (lit === 0 ? 0.08 : (0.16 + litRatio * 0.84));
    skyMat.uniforms.uLitRatio.value = sceneBrightness;
    if (backdropMat) backdropMat.uniforms.uLitRatio.value = sceneBrightness;
    if (warmPoolMat) warmPoolMat.opacity = 0.10 + sceneBrightness * 0.34;
    ambientLight.intensity = 0.44 + sceneBrightness * 0.34;
    textBackdropGlow.material.opacity = isIdleStage ? 0.0 : (0.05 + litRatio * 0.09);

    // 2. Cập nhật 36 cây nến theo đúng màu & trạng thái is_lit thực tế từ DB
    const litSlotIndices = [];
    candleSlots.forEach((slot, idx) => {
      const wish = wishes[idx] || null;
      const isPlanted = Boolean(wish);
      const isLit = isPlanted && Boolean(wish.is_lit);
      slot.group.visible = isPlanted;
      if (isPlanted) {
        const pal = resolvePalette(wish.candle_color, idx);
        if (slot.palette.hex !== pal.hex) {
          slot.palette = pal;
          slot.waxMat.color.setHex(pal.hex);
          slot.outerHalo.material.color.setHex(pal.hex);
        }
      }
      slot.flamePivot.visible = isLit && !extinguished;
      slot.smokeSprite.visible = isLit && extinguished;
      if (isLit) {
        litSlotIndices.push({
          idx,
          litAt: wish && wish.lit_at ? new Date(wish.lit_at).getTime() : idx
        });
      }
    });

    // 3. Tô màu 5.600 Hạt Lõi Chữ: Chặng 1 chỉ hiện ~70 đom đóm mờ dịu, Chặng 2-4 hiện chữ sắc nét
    const cArr = coreColAttr.array;
    const activeRows = roomStatus === 'blow_countdown'
      ? coreRowBlow
      : (roomStatus === 'celebration' ? coreRowCeleb : coreRowLight);

    const cFrontMain = new THREE.Color(
      roomStatus === 'blow_countdown' ? 0xFFFBEB : (roomStatus === 'celebration' ? 0xFFFBEB : 0xFEF08A)
    );
    const cFrontSub = new THREE.Color(
      roomStatus === 'blow_countdown' ? 0xBAE6FD : (roomStatus === 'celebration' ? 0xFDE68A : 0xF59E0B)
    );
    const cBackDepth = new THREE.Color(
      roomStatus === 'blow_countdown' ? 0x38BDF8 : (roomStatus === 'celebration' ? 0x38BDF8 : 0x10B981)
    );
    const cIdleFirefly = new THREE.Color(0xD97706);

    const activeCore = isIdleStage
      ? FIREFLY_IDLE_COUNT
      : (isFull ? CORE_COUNT : Math.floor(CORE_COUNT * (0.45 + litRatio * 0.55)));

    for (let i = 0; i < CORE_COUNT; i++) {
      const i3 = i * 3;
      if (isIdleStage) {
        if (i < FIREFLY_IDLE_COUNT) {
          cArr[i3]     = cIdleFirefly.r;
          cArr[i3 + 1] = cIdleFirefly.g;
          cArr[i3 + 2] = cIdleFirefly.b;
        } else {
          cArr[i3] = 0;
          cArr[i3 + 1] = 0;
          cArr[i3 + 2] = 0;
        }
      } else if (i < activeCore || isFull) {
        if (coreLayer[i] === 1) {
          cArr[i3]     = cBackDepth.r * 0.65;
          cArr[i3 + 1] = cBackDepth.g * 0.65;
          cArr[i3 + 2] = cBackDepth.b * 0.65;
        } else {
          const cPick = activeRows[i] === 1 ? cFrontMain : cFrontSub;
          cArr[i3]     = cPick.r * 0.92;
          cArr[i3 + 1] = cPick.g * 0.92;
          cArr[i3 + 2] = cPick.b * 0.92;
        }
      } else {
        cArr[i3] = 0;
        cArr[i3 + 1] = 0;
        cArr[i3 + 2] = 0;
      }
    }
    coreColAttr.needsUpdate = true;

    // 4. Đèn hắt sáng hai bên rừng cây khi dây đèn treo bật sáng
    const isLitStage = !isIdleStage;
    forestSideLights.forEach((lt) => {
      lt.intensity = isLitStage ? (isFull ? 1.35 : (0.35 + litRatio * 1.0)) : 0.12;
    });

    // 5. Tia truyền lửa nối 2 ngọn nến thắp gần nhất ở Chặng 2
    if (roomStatus === 'lighting' && litSlotIndices.length >= 2) {
      litSlotIndices.sort((a, b) => b.litAt - a.litAt);
      const p1 = candleSlots[litSlotIndices[1].idx].localPos;
      const p2 = candleSlots[litSlotIndices[0].idx].localPos;
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mid.y += 0.95;
      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const oldGeo = passFlameLine.geometry;
      passFlameLine.geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
      if (oldGeo) oldGeo.dispose();
      passFlameLine.visible = true;
      passFlameSpark.visible = true;
      passFlameLine.userData.curve = curve;
    } else {
      passFlameLine.visible = false;
      passFlameSpark.visible = false;
    }

    cakeWarmLight.intensity = extinguished ? 0.75 : (0.75 + litRatio * 0.85);
    cakeWarmLight.distance = 14 + litRatio * 8;
    cakeTopLight.intensity = extinguished ? 0.40 : (0.45 + litRatio * 0.65);
  }

  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (paused || !renderer || !scene || !camera) return;

    const rawDt = clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    if (!lowPowerMode) {
      slowFrameStreak = rawDt > 0.045 ? (slowFrameStreak + 1) : 0;
      if (slowFrameStreak >= 12) {
        lowPowerMode = true;
        if (renderer && renderer.shadowMap) {
          renderer.shadowMap.enabled = false;
        }
      }
    }
    frameTick += 1;
    const runParticleCpuUpdate = !lowPowerMode || (frameTick % 2 === 0);
    const t = clock.elapsedTime;
    const wind = stageState.roomStatus === 'blow_countdown' ? stageState.windTilt : 0;
    const isCeleb = stageState.roomStatus === 'celebration';
    const isIdleStage = stageState.roomStatus === 'open_wishes' || stageState.roomStatus === 'closed';
    const litRatio = Math.min(1, stageState.litCount / stageState.goal);
    const motionScale = reducedMotion ? 0.2 : 1.0;

    if (skyMat) skyMat.uniforms.uTime.value = t;
    if (starMat) starMat.uniforms.uTime.value = t * motionScale;
    if (backdropMat) backdropMat.uniforms.uPulse.value = rearGlowPulse;

    for (let i = 0; i < mistLayers.length; i++) {
      const ml = mistLayers[i];
      ml.sprite.position.x += ml.speed * dt * motionScale;
      if (ml.sprite.position.x > 24) ml.sprite.position.x = -24;
      else if (ml.sprite.position.x < -24) ml.sprite.position.x = 24;
    }

    // 1. Camera lướt mượt 360°
    if (!camOrbit.isDragging) {
      const sway = Math.sin(t * 0.16) * 0.07 * motionScale;
      camOrbit.theta += (camOrbit.targetTheta + sway - camOrbit.theta) * 0.04;
    } else {
      camOrbit.theta += (camOrbit.targetTheta - camOrbit.theta) * 0.12;
    }
    camOrbit.phi += (camOrbit.targetPhi - camOrbit.phi) * 0.06;
    camOrbit.radius += (camOrbit.targetRadius - camOrbit.radius) * 0.06;
    camOrbit.lookY += (camOrbit.targetLookY - camOrbit.lookY) * 0.06;

    camera.position.x = Math.sin(camOrbit.theta) * Math.cos(camOrbit.phi) * camOrbit.radius;
    camera.position.y = 0.78 + Math.sin(camOrbit.phi) * camOrbit.radius * 0.72;
    camera.position.z = Math.cos(camOrbit.theta) * Math.cos(camOrbit.phi) * camOrbit.radius;
    camera.lookAt(0, camOrbit.lookY, -1.0);

    // 2. Giảm dần xung pháo hoa & xung sáng hậu cảnh
    if (stageState.burstPulse > 0.004) {
      stageState.burstPulse *= 0.935;
    } else {
      stageState.burstPulse = 0;
    }
    if (rearGlowPulse > 0.004) {
      rearGlowPulse *= 0.94;
    } else {
      rearGlowPulse = 0;
    }

    // 3. Mức độ tụ chữ
    const formFactor = isIdleStage
      ? 0.0
      : (isCeleb ? 1.0 : Math.min(1.0, 0.85 + litRatio * 0.15));

    // 4. Cập nhật 5.600 Hạt Lõi Chữ morphing theo chặng
    if (runParticleCpuUpdate) {
      const cPos = corePosAttr.array;
      const activeText = stageState.roomStatus === 'blow_countdown'
        ? coreTextBlow
        : (stageState.roomStatus === 'celebration' ? coreTextCeleb : coreTextLight);
      const loopLimit = isIdleStage ? FIREFLY_IDLE_COUNT : CORE_COUNT;
      for (let i = 0; i < loopLimit; i++) {
        const i3 = i * 3;
        const phase = coreSeed[i * 2];
        const spd = coreSeed[i * 2 + 1];

        let tx = coreDrift[i3]     * (1 - formFactor) + activeText[i3]     * formFactor;
        let ty = coreDrift[i3 + 1] * (1 - formFactor) + activeText[i3 + 1] * formFactor;
        let tz = coreDrift[i3 + 2] * (1 - formFactor) + activeText[i3 + 2] * formFactor;

        if (stageState.burstPulse > 0.01) {
          tx = tx * (1 - stageState.burstPulse) + coreBurst[i3] * stageState.burstPulse;
          ty = ty * (1 - stageState.burstPulse) + coreBurst[i3 + 1] * stageState.burstPulse;
          tz = tz * (1 - stageState.burstPulse) + coreBurst[i3 + 2] * stageState.burstPulse;
        }

        const amp = (0.006 + (1 - formFactor) * 0.18) * motionScale;
        tx += Math.sin(t * spd + phase) * amp;
        ty += Math.cos(t * spd * 0.9 + phase) * amp;

        if (wind > 0.01) {
          tx += wind * (1.5 + Math.sin(t * 6 + ty * 1.2) * 0.4);
          ty += wind * Math.sin(t * 5 + tx * 0.8) * 0.2;
        }

        cPos[i3]     += (tx - cPos[i3]) * 0.12;
        cPos[i3 + 1] += (ty - cPos[i3 + 1]) * 0.12;
        cPos[i3 + 2] += (tz - cPos[i3 + 2]) * 0.12;
      }
      corePosAttr.needsUpdate = true;
    }

    // 4a. Dây đèn treo quanh hàng cây bật sáng ấm dần khi thắp nến
    const isLitStage = !isIdleStage;
    const bulbActiveRatio = isLitStage ? (isCeleb ? 1.0 : Math.min(1, 0.28 + litRatio * 0.72)) : 0.0;
    stringLightBulbs.forEach((b) => {
      const twinkle = 0.65 + 0.35 * Math.sin(t * b.speed * motionScale + b.phase);
      if (!isLitStage) {
        b.mat.emissiveIntensity = 0.04;
        b.haloSprite.material.opacity = 0.015;
      } else if (b.threshold > bulbActiveRatio) {
        b.mat.emissiveIntensity = 0.12;
        b.haloSprite.material.opacity = 0.06;
      } else {
        b.mat.emissiveIntensity = twinkle * (1.0 + litRatio * 0.95);
        b.haloSprite.material.opacity = twinkle * (0.38 + litRatio * 0.48);
      }
    });

    // 4b. 160 đom đóm bay lượn 3D trong rừng cây phía xa
    if (warmSparkPoints && warmSparkPosAttr) {
      if (runParticleCpuUpdate) {
        const spArr = warmSparkPosAttr.array;
        for (let i = 0; i < WARM_SPARK_COUNT; i++) {
          const i3 = i * 3;
          const phase = warmSparkSeed[i3];
          const spd = warmSparkSeed[i3 + 1];
          const rad = warmSparkSeed[i3 + 2];
          spArr[i3]     = warmSparkBase[i3]     + Math.sin(t * spd * motionScale + phase) * rad;
          spArr[i3 + 1] = warmSparkBase[i3 + 1] + Math.cos(t * spd * 0.85 * motionScale + phase * 1.3) * (rad * 0.65);
          spArr[i3 + 2] = warmSparkBase[i3 + 2] + Math.sin(t * spd * 0.7 * motionScale + phase * 0.7) * rad;
        }
        warmSparkPosAttr.needsUpdate = true;
      }
      if (warmSparkMat) {
        const pulse = 0.85 + 0.15 * Math.sin(t * 1.8);
        warmSparkMat.opacity = (isLitStage ? (0.45 + litRatio * 0.40) : 0.22) * pulse;
      }
    }

    const showOrbs = isLitStage && (stageState.plantedCount >= 1 || stageState.litCount >= 1 || isCeleb);
    const orbAlpha = showOrbs ? Math.min(1, 0.35 + litRatio * 0.65) : 0;
    treeTravelOrbs.forEach((orb) => {
      if (!showOrbs) {
        orb.coreSprite.material.opacity = 0;
        orb.auraSprite.material.opacity = 0;
        orb.trailSprites.forEach((ts) => { ts.material.opacity = 0; });
        return;
      }
      const u = (t * orb.speed * motionScale + orb.offset) % 1;
      const pt = orb.curve.getPointAt(u);
      orb.coreSprite.position.copy(pt);
      orb.auraSprite.position.copy(pt);
      orb.coreSprite.material.opacity = 0.88 * orbAlpha;
      orb.auraSprite.material.opacity = 0.42 * orbAlpha;
      orb.trailSprites.forEach((ts, k) => {
        const tu = (u - 0.014 * (k + 1) + 1) % 1;
        ts.position.copy(orb.curve.getPointAt(tu));
        ts.material.opacity = (0.48 - k * 0.14) * orbAlpha;
      });
    });

    // 4c. Tuyết rơi trắng 2 lớp (xa & bokeh gần)
    if (runParticleCpuUpdate) {
      const snowDt = lowPowerMode ? dt * 2 : dt;
      const updateSnowLayer = (posAttr, seedArr, count, halfW) => {
        if (!posAttr) return;
        const sPos = posAttr.array;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const phase = seedArr[i3];
          const fallSpd = seedArr[i3 + 1];
          const swayAmp = seedArr[i3 + 2];

          sPos[i3]     += (Math.sin(t * 0.9 + phase) * swayAmp + wind * (4.8 + fallSpd * 2.4)) * snowDt * motionScale;
          sPos[i3 + 1] -= fallSpd * snowDt * motionScale;
          sPos[i3 + 2] += Math.cos(t * 0.7 + phase) * 0.12 * snowDt * motionScale;

          if (sPos[i3 + 1] < -1.65) {
            sPos[i3 + 1] = 8.8 + Math.random() * 1.4;
            sPos[i3]     = (Math.random() - 0.5) * halfW * 2;
          }
          if (sPos[i3] > halfW + 0.5) {
            sPos[i3] = -halfW;
          } else if (sPos[i3] < -halfW - 0.5) {
            sPos[i3] = halfW;
          }
        }
        posAttr.needsUpdate = true;
      };
      updateSnowLayer(snowFarPosAttr, snowFarSeed, SNOW_FAR_COUNT, 15);
      updateSnowLayer(snowNearPosAttr, snowNearSeed, SNOW_NEAR_COUNT, 12);
    }

    // 5. Sao băng & sóng ánh sáng trên sàn
    for (let i = activeMeteors.length - 1; i >= 0; i--) {
      const m = activeMeteors[i];
      m.t += dt * 2.6;
      if (m.t >= 1) {
        scene.remove(m.sprite);
        if (m.mat) m.mat.dispose();
        activeMeteors.splice(i, 1);
      } else {
        m.sprite.position.copy(m.curve.getPointAt(m.t));
      }
    }

    for (let i = activeRipples.length - 1; i >= 0; i--) {
      const rp = activeRipples[i];
      rp.scale += dt * 8.5;
      rp.opacity -= dt * 0.72;
      if (rp.opacity <= 0) {
        scene.remove(rp.mesh);
        rp.mesh.geometry.dispose();
        rp.mesh.material.dispose();
        activeRipples.splice(i, 1);
      } else {
        rp.mesh.scale.set(rp.scale, rp.scale, 1);
        rp.mesh.material.opacity = rp.opacity;
      }
    }

    // 6. Ngọn lửa nến shader rung & nghiêng theo gió
    for (let i = 0; i < flameShaderMats.length; i++) {
      flameShaderMats[i].uniforms.uTime.value = t * motionScale;
      flameShaderMats[i].uniforms.uWind.value = wind;
    }

    const crowdFactor = 1.0 - litRatio * 0.32;
    candleSlots.forEach((slot, idx) => {
      if (!slot.group.visible) return;
      if (slot.flamePivot.visible) {
        slot.innerHalo.material.opacity = (0.38 + Math.sin(t * 12 + idx) * 0.08) * crowdFactor;
        slot.outerHalo.material.opacity = (0.22 + Math.cos(t * 9 + idx) * 0.06) * crowdFactor;
      }
      if (slot.smokeSprite.visible) {
        const cyc = (t * 0.56 + idx * 0.19) % 1;
        slot.smokeSprite.position.y = 0.55 + cyc * 1.05;
        slot.smokeSprite.position.x = Math.sin(t * 2.8 + idx) * 0.09;
        slot.smokeSprite.material.opacity = Math.sin(cyc * Math.PI) * 0.6;
      }
    });

    if (passFlameLine.visible && passFlameLine.userData.curve) {
      const u = (t * 1.1) % 1;
      passFlameSpark.position.copy(passFlameLine.userData.curve.getPoint(u));
    }

    renderer.render(scene, camera);
  }

  async function init(containerEl) {
    if (disposed || !containerEl) return false;
    if (initialized) {
      attachTo(containerEl);
      return true;
    }

    try {
      THREE = await loadThreeLibrary();
      if (disposed) return false;

      hostEl = containerEl;
      const w = hostEl.clientWidth || 760;
      const h = hostEl.clientHeight || 480;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      wrapperEl = document.createElement('div');
      wrapperEl.className = 'bday-3d-canvas-wrap';

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x060D1A);
      scene.fog = new THREE.FogExp2(0x060D1A, 0.014);

      camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 140);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(w, h, false);
      renderer.setPixelRatio(dpr);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.98;
      renderer.shadowMap.enabled = !lowPowerMode;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      boundContextLost = (ev) => {
        ev.preventDefault();
        onContextLost();
      };
      renderer.domElement.addEventListener('webglcontextlost', boundContextLost, false);

      wrapperEl.appendChild(renderer.domElement);
      hostEl.replaceChildren();
      hostEl.appendChild(wrapperEl);

      envMapRT = createNightCampusEnvMap(THREE, renderer);
      scene.environment = envMapRT.texture;

      crispDotTex = createCrispDotTexture(THREE);
      bokehSnowTex = createBokehSnowTexture(THREE);
      softGlowTex = createSoftGlowTexture(THREE);
      smokeTex = createSmokeTexture(THREE);
      contactShadowTex = createContactShadowTexture(THREE);
      frostingBumpTex = createFrostingBumpTexture(THREE);

      ambientLight = new THREE.AmbientLight(0x64748B, 0.44);
      scene.add(ambientLight);

      keyLight = new THREE.DirectionalLight(0xFFFBEB, 0.85);
      keyLight.position.set(4.5, 11.5, 8.5);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = lowPowerMode ? 512 : 1024;
      keyLight.shadow.mapSize.height = lowPowerMode ? 512 : 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.camera.left = -7.5;
      keyLight.shadow.camera.right = 7.5;
      keyLight.shadow.camera.top = 7.5;
      keyLight.shadow.camera.bottom = -7.5;
      keyLight.shadow.bias = -0.0006;
      keyLight.shadow.radius = 2.8;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xBAE6FD, 0.52);
      rimLight.position.set(-4, 15, -20);
      scene.add(rimLight);

      cakeWarmLight = new THREE.PointLight(0xF59E0B, 1.5, 16);
      cakeWarmLight.position.set(0, 1.8, 2.2);
      scene.add(cakeWarmLight);

      cakeTopLight = new THREE.PointLight(0xFEF08A, 1.2, 10);
      cakeTopLight.position.set(0, 2.2, 1.25);
      scene.add(cakeTopLight);

      buildDynamicLitEnvironment();
      buildStarfieldAndMoon(dpr);
      buildForestMistLayers();
      buildForestStringLightsAndFireflies();
      buildParticleTypographySystem();
      buildSnowfallSystem();
      buildStudio3DCake();
      buildPassFlameArc();
      bindOrbitControls();

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => handleResize());
        resizeObserver.observe(hostEl);
      }

      clock = new THREE.Clock();
      initialized = true;
      animate();
      return true;
    } catch (err) {
      console.warn('[BirthdayStage3D] Không thể khởi tạo WebGL 3D, tự động chuyển về SVG 2D:', err);
      return false;
    }
  }

  function detach() {
    if (!initialized || !wrapperEl) return;
    if (resizeObserver && hostEl) {
      try { resizeObserver.unobserve(hostEl); } catch (_) {}
    }
    if (wrapperEl.parentNode) {
      wrapperEl.parentNode.removeChild(wrapperEl);
    }
    hostEl = null;
  }

  function attachTo(containerEl) {
    if (!initialized || disposed || !wrapperEl || !containerEl) return;
    if (hostEl === containerEl && wrapperEl.parentNode === containerEl) {
      handleResize();
      return;
    }
    detach();
    hostEl = containerEl;
    hostEl.replaceChildren();
    hostEl.appendChild(wrapperEl);
    if (resizeObserver) {
      resizeObserver.observe(hostEl);
    }
    handleResize();
  }

  function setPaused(nextPaused) {
    paused = Boolean(nextPaused);
    if (!paused && clock) {
      clock.getDelta();
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (resizeObserver) {
      try { resizeObserver.disconnect(); } catch (_) {}
      resizeObserver = null;
    }
    if (wrapperEl) {
      if (boundMouseDown) wrapperEl.removeEventListener('mousedown', boundMouseDown);
      if (boundTouchStart) wrapperEl.removeEventListener('touchstart', boundTouchStart);
      if (wrapperEl.parentNode) wrapperEl.parentNode.removeChild(wrapperEl);
    }
    if (typeof window !== 'undefined') {
      if (boundMouseMove) window.removeEventListener('mousemove', boundMouseMove);
      if (boundMouseUp) window.removeEventListener('mouseup', boundMouseUp);
      if (boundTouchMove) window.removeEventListener('touchmove', boundTouchMove);
      if (boundTouchEnd) window.removeEventListener('touchend', boundTouchEnd);
      if (boundWindowResize) window.removeEventListener('resize', boundWindowResize);
    }

    if (renderer && renderer.domElement && boundContextLost) {
      renderer.domElement.removeEventListener('webglcontextlost', boundContextLost);
    }

    if (scene) {
      scene.traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
        }
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m && typeof m.dispose === 'function' && m.dispose());
          } else if (typeof obj.material.dispose === 'function') {
            obj.material.dispose();
          }
        }
      });
    }
    [
      crispDotTex,
      bokehSnowTex,
      softGlowTex,
      smokeTex,
      plaqueTex,
      backdropTex,
      envMapRT,
      groundTex,
      groundBumpTex,
      frostingBumpTex,
      contactShadowTex,
      moonTex,
      mistTex
    ].forEach((res) => {
      if (res && typeof res.dispose === 'function') res.dispose();
    });
    if (renderer) {
      try { renderer.dispose(); } catch (_) {}
    }

    activeMeteors.length = 0;
    activeRipples.length = 0;
    stringLightBulbs.length = 0;
    forestSideLights.length = 0;
    treeTravelOrbs.length = 0;
    mistLayers.length = 0;
    candleSlots.length = 0;
    flameShaderMats.length = 0;
    scene = null;
    camera = null;
    renderer = null;
    wrapperEl = null;
    hostEl = null;
    initialized = false;
  }

  return {
    init,
    attachTo,
    detach,
    updateState,
    setCameraPreset,
    triggerCandleImpact,
    triggerCelebrationBurst,
    setPaused,
    resize: handleResize,
    dispose,
    isReady: () => initialized && !disposed
  };
}
