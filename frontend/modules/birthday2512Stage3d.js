// ====================================================================
// SÂN KHẤU BÁNH KEM 3D & CHỮ HẠT PHÁT SÁNG HAPPY BIRTHDAY 25/12 (THREE.JS)
// Dành riêng cho Màn Chiếu MC (Admin Projector) — Ban Học Thuật VNUF2-ITC
// ====================================================================
// Thiết kế chuẩn Production:
// - Lazy-load Three.js r128 cục bộ từ assets/vendor/three.min.js (0 phụ thuộc CDN)
// - Lớp DOM persistent (detach/attachTo khi shell re-render, giữ 1 WebGL context duy nhất)
// - ResizeObserver tự khớp khung khi MC bấm "Thu gọn cột thư"
// - Tự động fallback về SVG 2D nếu trình duyệt không hỗ trợ WebGL hoặc mất context
// - Hỗ trợ pause/resume khi Cinema Reel toàn màn hình chạy, dispose() sạch VRAM khi đóng
// ====================================================================

const THREE_VENDOR_SRC = 'assets/vendor/three.min.js';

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
const SNOW_FAR_COUNT = 600;
const SNOW_NEAR_COUNT = 250;
const WARM_SPARK_COUNT = 140;
const MAX_CANDLES = 36;
const SCENE_REVEAL_GOAL = 10;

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

function createCakePlaqueTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1C060E';
  ctx.fillRect(0, 0, 640, 200);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 620, 180);
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '700 68px ui-monospace, "JetBrains Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VNUF2 · 25/12', 320, 104);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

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

  let crispDotTex = null;
  let softGlowTex = null;
  let smokeTex = null;
  let plaqueTex = null;

  let corePoints = null;
  let corePosAttr = null;
  let coreColAttr = null;
  let snowFarPoints = null;
  let snowFarPosAttr = null;
  let snowNearPoints = null;
  let snowNearPosAttr = null;
  let warmSparkPoints = null;
  let warmSparkPosAttr = null;
  const forestTrees = [];
  const treeBulbMats = [];
  const mainTreeLights = [];
  const rearHorizonGlows = [];
  const treeTravelOrbs = [];
  let rearGlowPulse = 0;

  let skyMat = null;
  let floorMat = null;
  let textBackdropGlow = null;
  let cakeGroup = null;
  let cakeWarmLight = null;
  let cakeTopLight = null;
  let ambientLight = null;
  let passFlameLine = null;
  let passFlameSpark = null;

  const tierMeshes = [];
  const wireframeMeshes = [];
  const candleSlots = [];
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

  const snowFarSeed = new Float32Array(SNOW_FAR_COUNT * 3);   // [phase, fallSpeed, swayAmp]
  const snowNearSeed = new Float32Array(SNOW_NEAR_COUNT * 3); // [phase, fallSpeed, swayAmp]
  const warmSparkSeed = new Float32Array(WARM_SPARK_COUNT * 3); // [phase, speed, baseY]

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
    targetPhi: 0.14,
    targetRadius: 10.2,
    targetLookY: 1.75,
    theta: 0,
    phi: 0.14,
    radius: 10.2,
    lookY: 1.75,
    isDragging: false,
    lastX: 0,
    lastY: 0
  };

  const reducedMotion = typeof window !== 'undefined'
    && window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Event handlers lưu tham chiếu để tháo sạch khi dispose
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
    const textZ = -3.4;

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
              x: (x - W / 2) * 0.0112,
              y: (H / 2 - y) * 0.0108 + 3.70,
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
          for (let k = 0; k < quota; k++) merged.push({ x: 0, y: 3.70, row: fallbackRow });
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
        const pt = merged[i] || { x: 0, y: 3.70, row: 1 };
        const isBackExtrude = i % 6 === 5;
        targetRow[i] = pt.row;
        targetPos[i3]     = pt.x + (Math.random() - 0.5) * 0.008 + (isBackExtrude ? 0.06 : 0);
        targetPos[i3 + 1] = pt.y + (Math.random() - 0.5) * 0.008 - (isBackExtrude ? 0.06 : 0);
        targetPos[i3 + 2] = textZ + (isBackExtrude ? -0.28 : (Math.random() - 0.5) * 0.03);
      }
    };

    fillTypographySet(coreTextLight, coreRowLight, 'MERRY CHRISTMAS', '25 / 12', 'VNUF2 · ITC');
    fillTypographySet(coreTextBlow,  coreRowBlow,  'MAKE A WISH',     '25 / 12', 'CÙNG THỔI NẾN');
    fillTypographySet(coreTextCeleb, coreRowCeleb, 'HAPPY BIRTHDAY',  '25 / 12', 'VNUF2 · ITC');

    for (let i = 0; i < CORE_COUNT; i++) {
      const i3 = i * 3;
      const isBackExtrude = i % 6 === 5;
      coreLayer[i] = isBackExtrude ? 1 : 0;

      const r = 3.8 + Math.random() * 6.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      coreDrift[i3]     = r * Math.sin(phi) * Math.cos(theta) * 1.25;
      coreDrift[i3 + 1] = 0.8 + Math.random() * 4.8;
      coreDrift[i3 + 2] = textZ + r * Math.sin(phi) * Math.sin(theta) * 0.6;

      const br = 5.2 + Math.random() * 6.0;
      coreBurst[i3]     = br * Math.sin(phi) * Math.cos(theta) * 1.3;
      coreBurst[i3 + 1] = 3.1 + br * Math.cos(phi) * 0.85;
      coreBurst[i3 + 2] = textZ + br * Math.sin(phi) * Math.sin(theta) * 0.7;

      coreSeed[i * 2]     = Math.random() * Math.PI * 2;
      coreSeed[i * 2 + 1] = 0.8 + Math.random() * 1.4;
    }
  }

  function buildDynamicLitEnvironment() {
    const floorY = -1.65;

    const skyGeo = new THREE.SphereGeometry(68, 40, 24);
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uLitRatio: { value: 0.1 } },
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
        varying vec3 vWorldPos;
        void main() {
          float h = clamp((vWorldPos.y + 2.0) / 34.0, 0.0, 1.0);
          vec3 darkHorizon = vec3(0.026, 0.048, 0.088);
          vec3 darkZenith  = vec3(0.008, 0.014, 0.028);
          vec3 litHorizon  = vec3(0.15, 0.18, 0.28);
          vec3 litZenith   = vec3(0.038, 0.068, 0.125);
          vec3 horizonCol = mix(darkHorizon, litHorizon, uLitRatio);
          vec3 zenithCol  = mix(darkZenith, litZenith, uLitRatio);
          vec3 col = mix(horizonCol, zenithCol, smoothstep(0.0, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    floorMat = new THREE.ShaderMaterial({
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
        void main() {
          float dist = length(vWorldPos.xz - vec2(0.0, 1.25));
          float spread = mix(2.6, 7.6, uLitRatio);
          float radial = exp(-pow(dist / spread, 1.75));
          float snowMist = exp(-pow(dist / 24.0, 1.6)) * (0.14 + uLitRatio * 0.16);

          vec3 baseDark   = vec3(0.036, 0.058, 0.096);
          vec3 snowCool   = vec3(0.075, 0.118, 0.175);
          vec3 warmGold   = vec3(0.32, 0.20, 0.075) * (0.10 + uLitRatio * 0.44);

          float wave = sin(dist * 2.0 - uTime * 1.2) * 0.012 * uLitRatio;
          vec3 col = clamp(baseDark + snowCool * snowMist + warmGold * (radial + wave), 0.0, 0.52);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(65, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    scene.add(floor);

    [3.15, 4.45, 5.9].forEach((r, i) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.024, 72),
        new THREE.MeshBasicMaterial({
          color: i === 0 ? 0xfbbf24 : 0x34d399,
          transparent: true,
          opacity: 0.36 - i * 0.07,
          side: THREE.DoubleSide
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, floorY + 0.008, 1.25);
      scene.add(ring);
    });

    textBackdropGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    textBackdropGlow.scale.set(13.5, 5.2, 1);
    textBackdropGlow.position.set(0, 3.70, -3.9);
    scene.add(textBackdropGlow);

    // Hào quang rộng phía sau rừng thông (sáng hai bên rừng thông, giữ nền giữa gọn sạch cho chữ)
    const rearSpecs = [
      { color: 0xf59e0b, x: 0, y: 2.3, z: -12.8, sx: 32, sy: 12, baseOpacity: 0.15 },
      { color: 0x38bdf8, x: 0, y: 4.8, z: -13.6, sx: 40, sy: 14, baseOpacity: 0.14 },
      { color: 0xfde68a, x: -7.5, y: 1.8, z: -12.4, sx: 18, sy: 9, baseOpacity: 0.24 },
      { color: 0xfde68a, x:  7.5, y: 1.8, z: -12.4, sx: 18, sy: 9, baseOpacity: 0.24 }
    ];
    rearSpecs.forEach((rs) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: rs.color,
          transparent: true,
          opacity: 0.02,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      sp.position.set(rs.x, rs.y, rs.z);
      sp.scale.set(rs.sx, rs.sy, 1);
      sp.userData.baseOpacity = rs.baseOpacity;
      scene.add(sp);
      rearHorizonGlows.push(sp);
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
      size: 0.15,
      map: crispDotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    corePoints = new THREE.Points(coreGeo, coreMat);
    scene.add(corePoints);
  }

  function buildChristmasBackdropSystem() {
    const floorY = -1.62;

    // 1. Gò tuyết nhấp nhô tự nhiên quanh gốc cây và rìa rừng thông (ăn khớp sàn tuyết đêm, không lóe)
    const snowMoundMat = new THREE.MeshStandardMaterial({
      color: 0x3A516B,
      roughness: 0.94,
      metalness: 0.02
    });
    const moundGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const moundSpecs = [
      { x: -5.4, z: -1.5, sx: 2.5, sy: 0.46, sz: 2.1 },
      { x:  5.5, z: -1.7, sx: 2.4, sy: 0.42, sz: 2.0 },
      { x: -8.4, z: -4.6, sx: 3.1, sy: 0.58, sz: 2.5 },
      { x:  8.5, z: -4.8, sx: 3.0, sy: 0.55, sz: 2.4 },
      { x: -11.5, z: -7.2, sx: 4.0, sy: 0.72, sz: 3.2 },
      { x:  11.6, z: -7.5, sx: 3.8, sy: 0.68, sz: 3.0 },
      { x: -5.8, z: -9.4, sx: 3.6, sy: 0.62, sz: 2.8 },
      { x:  6.0, z: -9.6, sx: 3.5, sy: 0.60, sz: 2.8 },
      { x:  0.0, z: -11.2, sx: 5.2, sy: 0.54, sz: 2.9 }
    ];
    moundSpecs.forEach((m) => {
      const mound = new THREE.Mesh(moundGeo, snowMoundMat);
      mound.position.set(m.x, floorY - 0.03, m.z);
      mound.scale.set(m.sx, m.sy, m.sz);
      scene.add(mound);
    });

    // 2. Vật liệu dùng chung cho rừng thông khối 3D thật (màu xanh thẫm mờ, có thân gỗ, phủ tuyết mép lá)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3D2618, roughness: 0.92, metalness: 0.02 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x0E3A2C, roughness: 0.88, metalness: 0.03 });
    const leafMidMat  = new THREE.MeshStandardMaterial({ color: 0x154F3B, roughness: 0.86, metalness: 0.03 });
    const leafFarMat  = new THREE.MeshStandardMaterial({ color: 0x0B2C24, roughness: 0.92, metalness: 0.02 });
    const snowCapMat  = new THREE.MeshStandardMaterial({ color: 0xB8CADE, roughness: 0.90, metalness: 0.02 });
    const starMat     = new THREE.MeshStandardMaterial({
      color: 0xEAB308,
      emissive: 0xB45309,
      emissiveIntensity: 0.15,
      metalness: 0.68,
      roughness: 0.26
    });
    const bulbGeo = new THREE.SphereGeometry(0.068, 8, 8);
    const bulbPalette = [0xFCD34D, 0xFEF3C7, 0xFB7185, 0x34D399];

    // 16 cây thông: 2 cây chính hai bên bánh + 2 cây phụ so le phía sau + 12 cây rừng thông nhỏ xung quanh
    const treeSpecs = [
      // 2 cây chính nổi bật (tách xa hai bên bánh, không che chữ 3D)
      { x: -5.35, z: -1.55, h: 4.25, r: 1.48, tiers: 5, bulbs: 22, hasStar: true,  isFar: false, revealAt: 1 },
      { x:  5.45, z: -1.70, h: 4.00, r: 1.40, tiers: 5, bulbs: 20, hasStar: true,  isFar: false, revealAt: 2 },
      // 2 cây trung bình đứng xa phía sau so le ra ngoài (không chồng lên 2 cây chính)
      { x: -8.35, z: -4.55, h: 3.45, r: 1.22, tiers: 4, bulbs: 12, hasStar: false, isFar: false, revealAt: 3 },
      { x:  8.45, z: -4.70, h: 3.30, r: 1.18, tiers: 4, bulbs: 12, hasStar: false, isFar: false, revealAt: 4 },
      // Rừng thông nhỏ bao quanh phía xa & hai bên rìa sân khấu (đều có bóng đèn bật sáng)
      { x: -11.4, z: -3.20, h: 2.75, r: 1.00, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 5 },
      { x:  11.5, z: -3.40, h: 2.65, r: 0.96, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 5 },
      { x: -10.8, z: -7.40, h: 3.10, r: 1.12, tiers: 4, bulbs: 5,  hasStar: false, isFar: true,  revealAt: 6 },
      { x:  10.9, z: -7.60, h: 2.95, r: 1.08, tiers: 4, bulbs: 5,  hasStar: false, isFar: true,  revealAt: 6 },
      { x: -6.80, z: -8.80, h: 2.60, r: 0.95, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 7 },
      { x:  6.95, z: -8.95, h: 2.55, r: 0.92, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 7 },
      { x: -4.10, z: -10.4, h: 2.15, r: 0.80, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 8 },
      { x:  4.25, z: -10.6, h: 2.10, r: 0.78, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 8 },
      { x: -1.65, z: -11.6, h: 1.85, r: 0.72, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 9 },
      { x:  1.80, z: -11.8, h: 1.90, r: 0.74, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 9 },
      { x: -13.4, z: -6.10, h: 2.40, r: 0.88, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 10 },
      { x:  13.5, z: -6.30, h: 2.35, r: 0.86, tiers: 3, bulbs: 4,  hasStar: false, isFar: true,  revealAt: 10 }
    ];

    treeSpecs.forEach((spec, tIdx) => {
      const group = new THREE.Group();
      group.position.set(spec.x, floorY, spec.z);

      // Thân gỗ
      const trunkH = spec.h * 0.22;
      const trunkR = spec.r * 0.14;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(trunkR * 0.78, trunkR, trunkH, 8),
        trunkMat
      );
      trunk.position.y = trunkH * 0.5;
      group.add(trunk);

      // Các tầng lá hình nón xanh thẫm + lớp tuyết phủ nhẹ trên mép tầng
      const foliageStart = trunkH * 0.75;
      const foliageSpan = spec.h - foliageStart;
      for (let tier = 0; tier < spec.tiers; tier++) {
        const frac = tier / Math.max(1, spec.tiers);
        const coneH = (foliageSpan / spec.tiers) * 1.48;
        const coneR = spec.r * (1 - frac * 0.72);
        const yCenter = foliageStart + frac * (foliageSpan * 0.86) + coneH * 0.42;

        const mat = spec.isFar ? leafFarMat : (tier % 2 === 0 ? leafDarkMat : leafMidMat);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 9), mat);
        cone.position.y = yCenter;
        cone.rotation.y = tier * 0.45 + tIdx * 0.3;
        group.add(cone);

        // Lớp tuyết mỏng phủ chóp & mép trên của từng tầng lá
        const snowCone = new THREE.Mesh(
          new THREE.ConeGeometry(coneR * 0.74, coneH * 0.42, 9),
          snowCapMat
        );
        snowCone.position.y = yCenter + coneH * 0.30;
        snowCone.rotation.y = cone.rotation.y;
        group.add(snowCone);
      }

      // Ngôi sao kim loại vàng nhỏ gọn trên đỉnh 2 cây chính + PointLight hắt sáng & Halo dịu
      let starMesh = null;
      let starHalo = null;
      let tipHalo = null;
      if (spec.hasStar) {
        starMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), starMat.clone());
        starMesh.scale.set(1, 1.25, 0.42);
        starMesh.position.y = spec.h + 0.14;
        group.add(starMesh);

        starHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: 0xFEF08A,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        starHalo.position.y = spec.h + 0.16;
        starHalo.scale.set(1.15, 1.15, 1);
        group.add(starHalo);

        const treeLight = new THREE.PointLight(0xFBBF24, 0, 8.0);
        treeLight.position.set(spec.x * 0.92, floorY + spec.h * 0.62, spec.z + 1.55);
        scene.add(treeLight);
        mainTreeLights.push(treeLight);
      } else {
        tipHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: 0xFDE68A,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        tipHalo.position.y = spec.h + 0.06;
        tipHalo.scale.set(0.45, 0.45, 1);
        group.add(tipHalo);
      }

      // Đèn bóng nhỏ màu ấm rải xoắn ốc nổi ra mép tán lá (tắt ở Chặng 1, bật dịu khi thắp nến)
      const bulbs = [];
      for (let b = 0; b < spec.bulbs; b++) {
        const u = (b + 0.5) / spec.bulbs;
        const angle = u * Math.PI * 2 * 3.8 + tIdx * 1.1;
        const rad = spec.r * (1 - u * 0.72) * 1.04;
        const by = foliageStart + 0.18 + u * (foliageSpan * 0.84);
        const hex = bulbPalette[(b + tIdx) % bulbPalette.length];

        const bMat = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.0,
          roughness: 0.35,
          metalness: 0.1
        });
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        bulb.position.set(Math.cos(angle) * rad, by, Math.sin(angle) * rad);
        group.add(bulb);

        let haloSprite = null;
        if (!spec.isFar) {
          haloSprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: softGlowTex,
              color: hex,
              transparent: true,
              opacity: 0,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            })
          );
          haloSprite.position.copy(bulb.position);
          haloSprite.scale.set(0.36, 0.36, 1);
          group.add(haloSprite);
        }

        const bulbEntry = {
          mat: bMat,
          haloSprite,
          phase: Math.random() * Math.PI * 2,
          speed: 1.8 + Math.random() * 1.4,
          threshold: b / Math.max(1, spec.bulbs)
        };
        bulbs.push(bulbEntry);
        treeBulbMats.push(bulbEntry);
      }

      group.scale.setScalar(0.001);
      group.visible = false;
      scene.add(group);
      forestTrees.push({
        group,
        revealAt: spec.revealAt,
        currentScale: 0.001,
        topWorldPos: new THREE.Vector3(spec.x, floorY + spec.h + 0.15, spec.z),
        starMesh,
        starHalo,
        tipHalo,
        bulbs
      });
    });

    // 3. Tạo 5 đốm sáng vàng ấm bay truyền liên tục giữa các cây trong rừng thông
    const orbCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-5.35, floorY + 4.4, -1.55),
        new THREE.Vector3(-8.35, floorY + 3.6, -4.55),
        new THREE.Vector3(-10.8, floorY + 3.2, -7.40),
        new THREE.Vector3(-6.80, floorY + 2.7, -8.80),
        new THREE.Vector3(-1.65, floorY + 2.0, -11.6),
        new THREE.Vector3(1.80, floorY + 2.1, -11.8),
        new THREE.Vector3(6.95, floorY + 2.7, -8.95),
        new THREE.Vector3(10.9, floorY + 3.1, -7.60),
        new THREE.Vector3(8.45, floorY + 3.5, -4.70),
        new THREE.Vector3(5.45, floorY + 4.15, -1.70),
        new THREE.Vector3(0.0, floorY + 5.2, -4.2)
      ], true),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.45, floorY + 3.6, -1.70),
        new THREE.Vector3(11.5, floorY + 2.8, -3.40),
        new THREE.Vector3(13.5, floorY + 2.5, -6.30),
        new THREE.Vector3(4.25, floorY + 2.3, -10.6),
        new THREE.Vector3(-4.10, floorY + 2.3, -10.4),
        new THREE.Vector3(-13.4, floorY + 2.6, -6.10),
        new THREE.Vector3(-11.4, floorY + 2.9, -3.20),
        new THREE.Vector3(-5.35, floorY + 3.8, -1.55),
        new THREE.Vector3(0.0, floorY + 4.4, -3.5)
      ], true),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-8.35, floorY + 3.5, -4.55),
        new THREE.Vector3(-5.35, floorY + 2.9, -1.55),
        new THREE.Vector3(-1.65, floorY + 2.1, -11.6),
        new THREE.Vector3(8.45, floorY + 3.4, -4.70),
        new THREE.Vector3(5.45, floorY + 2.8, -1.70),
        new THREE.Vector3(6.95, floorY + 2.8, -8.95),
        new THREE.Vector3(-6.80, floorY + 2.8, -8.80)
      ], true),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-11.4, floorY + 2.8, -3.20),
        new THREE.Vector3(-6.80, floorY + 2.6, -8.80),
        new THREE.Vector3(0.0, floorY + 2.4, -10.2),
        new THREE.Vector3(6.95, floorY + 2.6, -8.95),
        new THREE.Vector3(11.5, floorY + 2.7, -3.40),
        new THREE.Vector3(5.45, floorY + 4.2, -1.70),
        new THREE.Vector3(-5.35, floorY + 4.3, -1.55)
      ], true),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(13.5, floorY + 2.6, -6.30),
        new THREE.Vector3(8.45, floorY + 3.4, -4.70),
        new THREE.Vector3(1.80, floorY + 2.2, -11.8),
        new THREE.Vector3(-4.10, floorY + 2.4, -10.4),
        new THREE.Vector3(-10.8, floorY + 3.1, -7.40),
        new THREE.Vector3(-5.35, floorY + 3.5, -1.55),
        new THREE.Vector3(5.45, floorY + 3.4, -1.70)
      ], true)
    ];

    const orbSpeeds = [0.042, 0.036, 0.048, 0.039, 0.045];
    const orbOffsets = [0.0, 0.2, 0.4, 0.6, 0.8];
    const trailScales = [0.24, 0.17, 0.11];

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
      coreSprite.scale.set(0.42, 0.42, 1);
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
      auraSprite.scale.set(1.25, 1.25, 1);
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

  function buildSnowfallSystem() {
    // Lớp 1: 600 bông tuyết trắng mịn ở nền xa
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
      size: 0.12,
      map: crispDotTex,
      color: 0xF8FAFC,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    scene.add(snowFarPoints);

    // Lớp 2: 250 bông tuyết trắng lớn hơn nhẹ ở lớp gần tạo chiều sâu 3D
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
      size: 0.21,
      map: crispDotTex,
      color: 0xFFFFFF,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    scene.add(snowNearPoints);

    // Lớp 3: 140 điểm sao vàng ấm lơ lửng phía sau và quanh rừng thông (chỉ sáng khi thắp nến)
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(WARM_SPARK_COUNT * 3);
    for (let i = 0; i < WARM_SPARK_COUNT; i++) {
      const i3 = i * 3;
      const by = 0.2 + Math.random() * 7.0;
      sparkPos[i3]     = (Math.random() - 0.5) * 26;
      sparkPos[i3 + 1] = by;
      sparkPos[i3 + 2] = -12.0 + Math.random() * 10.0;
      warmSparkSeed[i3]     = Math.random() * Math.PI * 2;
      warmSparkSeed[i3 + 1] = 0.6 + Math.random() * 1.1;
      warmSparkSeed[i3 + 2] = by;
    }
    warmSparkPosAttr = new THREE.BufferAttribute(sparkPos, 3);
    sparkGeo.setAttribute('position', warmSparkPosAttr);
    warmSparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
      size: 0.16,
      map: softGlowTex,
      color: 0xFDE68A,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    scene.add(warmSparkPoints);
  }

  function buildStudio3DCake() {
    cakeGroup = new THREE.Group();
    cakeGroup.position.set(0, -1.62, 1.25);
    scene.add(cakeGroup);

    const daisMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.22, metalness: 0.7 });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.85, 0.16, 64), daisMat);
    dais.position.y = 0.08;
    cakeGroup.add(dais);

    const goldRimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x92400e,
      emissiveIntensity: 0.45,
      metalness: 0.88,
      roughness: 0.18
    });
    const daisRing = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.042, 14, 64), goldRimMat);
    daisRing.rotation.x = Math.PI / 2;
    daisRing.position.y = 0.16;
    cakeGroup.add(daisRing);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.02, 0.12, 56), goldRimMat);
    plate.position.y = 0.22;
    cakeGroup.add(plate);

    const tierSpecs = [
      { radius: 1.92, height: 0.78, y: 0.67, color: 0x881337, frosting: 0xFFFBEB },
      { radius: 1.38, height: 0.72, y: 1.42, color: 0xFDE68A, frosting: 0x9F1239 },
      { radius: 0.88, height: 0.66, y: 2.11, color: 0xFFFBEB, frosting: 0xD97706 }
    ];

    const dripGeo = new THREE.SphereGeometry(0.075, 10, 10);

    tierSpecs.forEach((spec, tIdx) => {
      const solidMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.38,
        metalness: 0.06,
        transparent: true,
        opacity: 1
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius * 1.015, spec.height, 56), solidMat);
      cyl.position.y = spec.y;
      cakeGroup.add(cyl);

      const frostMat = new THREE.MeshStandardMaterial({
        color: spec.frosting,
        roughness: 0.25,
        metalness: 0.05,
        transparent: true,
        opacity: 1
      });
      const topRim = new THREE.Mesh(new THREE.TorusGeometry(spec.radius * 0.985, 0.065, 14, 56), frostMat);
      topRim.rotation.x = Math.PI / 2;
      topRim.position.y = spec.y + spec.height / 2 - 0.02;
      cakeGroup.add(topRim);

      const dripCount = 16 + (2 - tIdx) * 8;
      for (let d = 0; d < dripCount; d++) {
        const ang = (d / dripCount) * Math.PI * 2;
        const drip = new THREE.Mesh(dripGeo, frostMat);
        const dropLen = 0.07 + (d % 3) * 0.05;
        drip.scale.set(0.85, 1.3 + (d % 3) * 0.55, 0.85);
        drip.position.set(
          Math.cos(ang) * (spec.radius + 0.01),
          spec.y + spec.height / 2 - 0.06 - dropLen * 0.45,
          Math.sin(ang) * (spec.radius + 0.01)
        );
        cakeGroup.add(drip);
      }

      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        wireframe: true,
        transparent: true,
        opacity: 0
      });
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius + 0.025, spec.radius + 0.025, spec.height + 0.02, 20, 2), wireMat);
      wire.position.y = spec.y;
      cakeGroup.add(wire);

      tierMeshes.push({ solidMat, frostMat });
      wireframeMeshes.push(wireMat);
    });

    plaqueTex = createCakePlaqueTexture(THREE);
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.38, 0.05),
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.65,
        metalness: 0.1
      })
    );
    plaque.position.set(0, 0.64, 1.94);
    cakeGroup.add(plaque);

    const candleOrder = [
      { count: 8,  radius: 0.62, topY: 2.44 },
      { count: 12, radius: 1.15, topY: 1.78 },
      { count: 16, radius: 1.68, topY: 1.06 }
    ];

    const waxGeo = new THREE.CylinderGeometry(0.052, 0.056, 0.44, 12);
    const wickGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.07, 6);
    const wickMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
    const outerBulbGeo = new THREE.SphereGeometry(0.088, 12, 12);
    const outerBulbMat = new THREE.MeshBasicMaterial({ color: 0xF59E0B });
    const innerCoreGeo = new THREE.SphereGeometry(0.052, 10, 10);
    const innerCoreMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });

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

        const waxMat = new THREE.MeshStandardMaterial({ color: palette.hex, roughness: 0.3 });
        const wax = new THREE.Mesh(waxGeo, waxMat);
        wax.position.y = 0.22;
        group.add(wax);

        const wick = new THREE.Mesh(wickGeo, wickMat);
        wick.position.y = 0.46;
        group.add(wick);

        const flamePivot = new THREE.Group();
        flamePivot.position.y = 0.48;
        flamePivot.visible = false;

        const outerBulb = new THREE.Mesh(outerBulbGeo, outerBulbMat);
        outerBulb.scale.set(0.85, 1.95, 0.85);
        outerBulb.position.y = 0.14;
        flamePivot.add(outerBulb);

        const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
        innerCore.scale.set(0.8, 1.85, 0.8);
        innerCore.position.y = 0.11;
        flamePivot.add(innerCore);

        const innerHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: 0xFEF08A,
            transparent: true,
            opacity: 0.98,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        innerHalo.scale.set(0.88, 0.96, 1);
        innerHalo.position.y = 0.15;
        flamePivot.add(innerHalo);

        const outerHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: softGlowTex,
            color: palette.hex,
            transparent: true,
            opacity: 0.82,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        outerHalo.scale.set(1.55, 1.55, 1);
        outerHalo.position.y = 0.15;
        flamePivot.add(outerHalo);

        group.add(flamePivot);

        const smokeSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: smokeTex,
            color: 0xe2e8f0,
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
      camOrbit.targetTheta -= dx * 0.007;
      camOrbit.targetPhi = Math.max(0.02, Math.min(0.65, camOrbit.targetPhi + dy * 0.005));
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

    // Phóng thêm 1 tia sáng vàng từ ngọn nến vừa thắp bay sang rừng thông làm bừng nhẹ vùng phía sau
    const visibleTrees = forestTrees.filter((tr) => tr.group && tr.group.visible && tr.topWorldPos);
    const pool = visibleTrees.length ? visibleTrees : forestTrees;
    if (pool.length) {
      const targetTree = pool[clampedIdx % pool.length];
      if (targetTree && targetTree.topWorldPos) {
        const tStart = end.clone();
        const tEnd = targetTree.topWorldPos.clone();
        const tMid = new THREE.Vector3().addVectors(tStart, tEnd).multiplyScalar(0.5);
        tMid.y += 1.65;
        const tCurve = new THREE.QuadraticBezierCurve3(tStart, tMid, tEnd);
        const tMat = new THREE.SpriteMaterial({
          map: softGlowTex,
          color: 0xFDE68A,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const tSprite = new THREE.Sprite(tMat);
        tSprite.scale.set(0.85, 0.85, 1);
        scene.add(tSprite);
        activeMeteors.push({ sprite: tSprite, mat: tMat, curve: tCurve, t: 0 });
      }
    }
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
      camOrbit.targetTheta = 0.06;
      camOrbit.targetPhi = 0.05;
      camOrbit.targetRadius = 9.4;
      camOrbit.targetLookY = 2.85;
    } else if (preset === 'cake') {
      camOrbit.targetTheta = -0.14;
      camOrbit.targetPhi = 0.30;
      camOrbit.targetRadius = 6.4;
      camOrbit.targetLookY = 0.55;
    } else {
      camOrbit.targetTheta = 0;
      camOrbit.targetPhi = 0.14;
      camOrbit.targetRadius = 10.6;
      camOrbit.targetLookY = 1.55;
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
    const isPlanting = roomStatus === 'open_wishes' || roomStatus === 'closed';
    const plantRatio = Math.min(1, n / 16);

    // 1. Giữ không khí đêm tuyết: chỉ sáng nhẹ bầu trời & mở rộng vệt sáng ấm dưới chân bánh có giới hạn trần
    const sceneBrightness = isFull ? 1.0 : (lit === 0 ? 0.06 : (0.14 + litRatio * 0.86));
    skyMat.uniforms.uLitRatio.value = sceneBrightness;
    floorMat.uniforms.uLitRatio.value = sceneBrightness;
    ambientLight.intensity = 0.62 + sceneBrightness * 0.52;
    textBackdropGlow.material.opacity = isFull ? 0.08 : (0.03 + litRatio * 0.07);

    // 2. Bánh kem 3 tầng: Blueprint -> Hiện rõ
    const opacities = isPlanting
      ? [
          n === 0 ? 0.14 : Math.min(1, 0.45 + plantRatio * 0.7),
          n === 0 ? 0.10 : (n < 3 ? 0.35 : Math.min(1, 0.40 + plantRatio * 0.7)),
          n === 0 ? 0.08 : (n < 6 ? 0.25 : Math.min(1, 0.35 + plantRatio * 0.8))
        ]
      : [1, 1, 1];

    tierMeshes.forEach((tm, idx) => {
      tm.solidMat.opacity = opacities[idx];
      tm.frostMat.opacity = opacities[idx];
      wireframeMeshes[idx].opacity = isPlanting && n < 4 ? 0.48 : 0;
    });

    // 3. Cập nhật 36 cây nến theo đúng màu & trạng thái is_lit thực tế từ DB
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

    // 4. Tô màu 5.600 Hạt Lõi Chữ theo từng chặng (Chặng 2 vàng-xanh Noel -> Chặng 3 trắng-xanh băng -> Chặng 4 trắng-vàng rực)
    const cArr = coreColAttr.array;
    const activeCore = isFull
      ? CORE_COUNT
      : Math.floor(CORE_COUNT * (lit === 0 ? 0.14 : (0.24 + litRatio * 0.76)));

    const activeRows = roomStatus === 'blow_countdown'
      ? coreRowBlow
      : (roomStatus === 'celebration' ? coreRowCeleb : coreRowLight);

    const cFrontMain = new THREE.Color(
      roomStatus === 'blow_countdown' ? 0xFFFFFF : (roomStatus === 'celebration' ? 0xFFFFFF : 0xFEF08A)
    );
    const cFrontSub  = new THREE.Color(
      roomStatus === 'blow_countdown' ? 0xBAE6FD : (roomStatus === 'celebration' ? 0xFEF08A : 0xFBBF24)
    );
    const cBackDepth = new THREE.Color(
      roomStatus === 'blow_countdown' ? 0x38BDF8 : (roomStatus === 'celebration' ? 0x1E3A5F : 0x10B981)
    );
    const cDimSleep  = new THREE.Color(0x233248);

    for (let i = 0; i < CORE_COUNT; i++) {
      const i3 = i * 3;
      if (i < activeCore && (lit > 0 || isFull)) {
        if (coreLayer[i] === 1) {
          cArr[i3]     = cBackDepth.r;
          cArr[i3 + 1] = cBackDepth.g;
          cArr[i3 + 2] = cBackDepth.b;
        } else {
          const cPick = activeRows[i] === 1 ? cFrontMain : cFrontSub;
          cArr[i3]     = cPick.r;
          cArr[i3 + 1] = cPick.g;
          cArr[i3 + 2] = cPick.b;
        }
      } else {
        cArr[i3]     = cDimSleep.r;
        cArr[i3 + 1] = cDimSleep.g;
        cArr[i3 + 2] = cDimSleep.b;
      }
    }
    coreColAttr.needsUpdate = true;

    // 4b. Cập nhật 2 PointLight cây chính, ngôi sao đỉnh & halo các cây khi thắp nến
    const isLitStage = roomStatus === 'lighting' || roomStatus === 'blow_countdown' || roomStatus === 'celebration';
    mainTreeLights.forEach((lt) => {
      lt.intensity = isLitStage ? (isFull ? 1.45 : (0.25 + litRatio * 1.2)) : 0;
    });
    forestTrees.forEach((tr) => {
      if (tr.starMesh && tr.starMesh.material) {
        tr.starMesh.material.emissiveIntensity = isLitStage
          ? (isFull ? 0.85 : (0.25 + litRatio * 0.6))
          : 0.08;
      }
      if (tr.starHalo && tr.starHalo.material) {
        tr.starHalo.material.opacity = isLitStage ? (0.18 + litRatio * 0.58) : 0;
      }
      if (tr.tipHalo && tr.tipHalo.material) {
        tr.tipHalo.material.opacity = isLitStage ? (0.12 + litRatio * 0.36) : 0;
      }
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

    cakeWarmLight.intensity = extinguished ? 1.0 : (1.0 + litRatio * 2.1);
    cakeWarmLight.distance = 14 + litRatio * 8;
    cakeTopLight.intensity = extinguished ? 0.65 : (0.75 + litRatio * 1.8);
  }

  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (paused || !renderer || !scene || !camera) return;

    const rawDt = clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    if (!lowPowerMode) {
      slowFrameStreak = rawDt > 0.045 ? (slowFrameStreak + 1) : 0;
      if (slowFrameStreak >= 12) lowPowerMode = true;
    }
    frameTick += 1;
    const runParticleCpuUpdate = !lowPowerMode || (frameTick % 2 === 0);
    const t = clock.elapsedTime;
    const wind = stageState.roomStatus === 'blow_countdown' ? stageState.windTilt : 0;
    const isCeleb = stageState.roomStatus === 'celebration';
    const litRatio = Math.min(1, stageState.litCount / stageState.goal);
    const motionScale = reducedMotion ? 0.2 : 1.0;

    floorMat.uniforms.uTime.value = t;

    // 1. Camera lướt mượt
    if (!camOrbit.isDragging) {
      const sway = Math.sin(t * 0.16) * 0.11 * motionScale;
      camOrbit.theta += (camOrbit.targetTheta + sway - camOrbit.theta) * 0.04;
    } else {
      camOrbit.theta += (camOrbit.targetTheta - camOrbit.theta) * 0.12;
    }
    camOrbit.phi += (camOrbit.targetPhi - camOrbit.phi) * 0.06;
    camOrbit.radius += (camOrbit.targetRadius - camOrbit.radius) * 0.06;
    camOrbit.lookY += (camOrbit.targetLookY - camOrbit.lookY) * 0.06;

    camera.position.x = Math.sin(camOrbit.theta) * Math.cos(camOrbit.phi) * camOrbit.radius;
    camera.position.y = 0.72 + Math.sin(camOrbit.phi) * camOrbit.radius * 0.72;
    camera.position.z = Math.cos(camOrbit.theta) * Math.cos(camOrbit.phi) * camOrbit.radius;
    camera.lookAt(0, camOrbit.lookY, -1.0);

    // 2. Giảm dần xung pháo hoa đầu Chặng 4 & xung sáng vùng hậu cảnh rừng thông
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

    // 3. Mức độ tụ chữ (Chặng 2 tụ dần 22% -> 100%, Chặng 4 tụ 100%)
    const formFactor = isCeleb
      ? 1.0
      : (stageState.roomStatus === 'open_wishes' || stageState.roomStatus === 'closed'
          ? 0.0
          : Math.min(1.0, 0.22 + litRatio * 0.78));

    // 4. Cập nhật 5.600 Hạt Lõi Chữ morphing theo chặng (MERRY CHRISTMAS -> MAKE A WISH -> HAPPY BIRTHDAY)
    if (runParticleCpuUpdate) {
      const cPos = corePosAttr.array;
      const activeText = stageState.roomStatus === 'blow_countdown'
        ? coreTextBlow
        : (stageState.roomStatus === 'celebration' ? coreTextCeleb : coreTextLight);
      for (let i = 0; i < CORE_COUNT; i++) {
        const i3 = i * 3;
        const phase = coreSeed[i * 2];
        const spd = coreSeed[i * 2 + 1];

        let tx = coreDrift[i3]     * (1 - formFactor) + activeText[i3]     * formFactor;
        let ty = coreDrift[i3 + 1] * (1 - formFactor) + activeText[i3 + 1] * formFactor;
        let tz = coreDrift[i3 + 2] * (1 - formFactor) + activeText[i3 + 2] * formFactor;

        if (formFactor > 0.02 && formFactor < 0.98) {
          const swirl = (1 - formFactor) * 1.3;
          const relZ = tz + 3.4;
          const cosS = Math.cos(swirl);
          const sinS = Math.sin(swirl);
          const rx = tx * cosS - relZ * sinS;
          const rz = tx * sinS + relZ * cosS - 3.4;
          tx = rx;
          tz = rz;
        }

        if (stageState.burstPulse > 0.01) {
          tx = tx * (1 - stageState.burstPulse) + coreBurst[i3] * stageState.burstPulse;
          ty = ty * (1 - stageState.burstPulse) + coreBurst[i3 + 1] * stageState.burstPulse;
          tz = tz * (1 - stageState.burstPulse) + coreBurst[i3 + 2] * stageState.burstPulse;
        }

        const amp = (0.012 + (1 - formFactor) * 0.22) * motionScale;
        tx += Math.sin(t * spd + phase) * amp;
        ty += Math.cos(t * spd * 0.9 + phase) * amp;

        if (wind > 0.01) {
          tx += wind * (1.5 + Math.sin(t * 6 + ty * 1.2) * 0.4);
          ty += wind * Math.sin(t * 5 + tx * 0.8) * 0.2;
        }

        cPos[i3]     += (tx - cPos[i3]) * 0.095;
        cPos[i3 + 1] += (ty - cPos[i3 + 1]) * 0.095;
        cPos[i3 + 2] += (tz - cPos[i3 + 2]) * 0.095;
      }
      corePosAttr.needsUpdate = true;
    }

    // 4a. Mọc dần 16 cây thông khối 3D từ tuyết lên (0 -> 10 người cắm) & nhấp nháy đèn bóng dịu khi thắp nến
    const participantCount = isCeleb
      ? SCENE_REVEAL_GOAL
      : Math.max(stageState.plantedCount, stageState.litCount);
    const isLitStage = stageState.roomStatus === 'lighting' || stageState.roomStatus === 'blow_countdown' || isCeleb;
    const activeBulbRatio = isLitStage ? (isCeleb ? 1 : Math.min(1, 0.18 + litRatio * 0.82)) : 0;

    forestTrees.forEach((tr) => {
      const targetScale = participantCount >= tr.revealAt ? 1 : 0.001;
      tr.currentScale += (targetScale - tr.currentScale) * 0.085;
      if (tr.currentScale <= 0.015) {
        tr.group.visible = false;
      } else {
        tr.group.visible = true;
        tr.group.scale.setScalar(tr.currentScale);
        if (tr.starMesh) {
          tr.starMesh.rotation.y = t * 0.55 * motionScale;
        }
      }
    });

    treeBulbMats.forEach((b) => {
      if (!isLitStage || b.threshold > activeBulbRatio) {
        b.mat.emissiveIntensity = 0.0;
        if (b.haloSprite) b.haloSprite.material.opacity = 0;
      } else {
        const twinkle = 0.55 + 0.35 * Math.sin(t * b.speed * motionScale + b.phase);
        b.mat.emissiveIntensity = twinkle * (0.75 + litRatio * 0.65);
        if (b.haloSprite) {
          b.haloSprite.material.opacity = twinkle * (0.28 + litRatio * 0.34);
        }
      }
    });

    // Cập nhật ánh sáng nền phía sau rừng thông, 140 sao vàng ấm & 5 đốm sáng vàng bay truyền giữa các cây
    rearHorizonGlows.forEach((sp) => {
      sp.material.opacity = isLitStage
        ? (sp.userData.baseOpacity * (0.35 + litRatio * 0.65) + rearGlowPulse * 0.18)
        : 0.02;
    });

    if (warmSparkPoints && warmSparkPosAttr) {
      if (runParticleCpuUpdate) {
        const spArr = warmSparkPosAttr.array;
        for (let i = 0; i < WARM_SPARK_COUNT; i++) {
          const i3 = i * 3;
          const phase = warmSparkSeed[i3];
          const spd = warmSparkSeed[i3 + 1];
          const baseY = warmSparkSeed[i3 + 2];
          spArr[i3 + 1] = baseY + Math.sin(t * spd * motionScale + phase) * 0.18;
        }
        warmSparkPosAttr.needsUpdate = true;
      }
      warmSparkPoints.material.opacity = isLitStage
        ? (0.25 + litRatio * 0.57)
        : 0;
    }

    const showOrbs = isLitStage && participantCount >= 1;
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
      orb.coreSprite.material.opacity = 0.92 * orbAlpha;
      orb.auraSprite.material.opacity = 0.44 * orbAlpha;
      orb.trailSprites.forEach((ts, k) => {
        const tu = (u - 0.014 * (k + 1) + 1) % 1;
        ts.position.copy(orb.curve.getPointAt(tu));
        ts.material.opacity = (0.52 - k * 0.14) * orbAlpha;
      });
    });

    // 4b. Tuyết rơi trắng 2 lớp (xa & gần) có chiều sâu & bay tạt ngang theo lực thổi cộng đồng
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

    // 5. Sao băng & sóng ánh sáng trên sàn (dispose sạch sau khi xong)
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

    // 7. Ngọn lửa nến rung & nghiêng theo gió
    candleSlots.forEach((slot, idx) => {
      if (!slot.group.visible) return;
      if (slot.flamePivot.visible) {
        const fl = 0.92 + Math.sin(t * 15 + idx * 1.9) * 0.16 * motionScale;
        slot.flamePivot.scale.set(1, fl, 1);
        slot.flamePivot.rotation.z = -wind * 0.9 + Math.sin(t * 9 + idx) * 0.06 * motionScale;
        slot.innerHalo.material.opacity = 0.85 + Math.sin(t * 12 + idx) * 0.15;
        slot.outerHalo.material.opacity = 0.65 + Math.cos(t * 9 + idx) * 0.18;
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
      scene.background = new THREE.Color(0x060b14);
      scene.fog = new THREE.FogExp2(0x070d18, 0.011);

      camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 140);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(w, h, false);
      renderer.setPixelRatio(dpr);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = false; // Tắt shadowMap nặng để giữ 60fps ổn định trên laptop máy chiếu

      boundContextLost = (ev) => {
        ev.preventDefault();
        onContextLost();
      };
      renderer.domElement.addEventListener('webglcontextlost', boundContextLost, false);

      wrapperEl.appendChild(renderer.domElement);
      hostEl.replaceChildren();
      hostEl.appendChild(wrapperEl);

      crispDotTex = createCrispDotTexture(THREE);
      softGlowTex = createSoftGlowTexture(THREE);
      smokeTex = createSmokeTexture(THREE);

      ambientLight = new THREE.AmbientLight(0x64748b, 0.9);
      scene.add(ambientLight);

      const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
      keyLight.position.set(4.5, 11, 8.5);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.6);
      rimLight.position.set(-6, 9, -8);
      scene.add(rimLight);

      cakeWarmLight = new THREE.PointLight(0xf59e0b, 2.0, 16);
      cakeWarmLight.position.set(0, 1.8, 2.2);
      scene.add(cakeWarmLight);

      cakeTopLight = new THREE.PointLight(0xfef08a, 1.6, 10);
      cakeTopLight.position.set(0, 2.2, 1.25);
      scene.add(cakeTopLight);

      buildDynamicLitEnvironment();
      buildParticleTypographySystem();
      buildChristmasBackdropSystem();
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

  /**
   * Tạm tách wrapper chứa WebGL canvas trước khi shell HTML re-render (giữ nguyên 1 WebGL context)
   */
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

  /**
   * Gắn lại wrapper WebGL canvas vào container mới sau khi shell re-render
   */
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
      clock.getDelta(); // Reset delta để tránh bước nhảy lớn khi resume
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

    // Dọn sạch scene geometries, materials, textures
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
    [crispDotTex, softGlowTex, smokeTex, plaqueTex].forEach((tex) => {
      if (tex && typeof tex.dispose === 'function') tex.dispose();
    });
    if (renderer) {
      try { renderer.dispose(); } catch (_) {}
    }

    activeMeteors.length = 0;
    activeRipples.length = 0;
    forestTrees.length = 0;
    treeBulbMats.length = 0;
    mainTreeLights.length = 0;
    rearHorizonGlows.length = 0;
    treeTravelOrbs.length = 0;
    candleSlots.length = 0;
    tierMeshes.length = 0;
    wireframeMeshes.length = 0;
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
