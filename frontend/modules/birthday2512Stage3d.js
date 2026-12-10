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
const FIREFLY_COUNT = 750;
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
  let ffPoints = null;
  let ffPosAttr = null;
  let ffColAttr = null;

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

  const coreDrift = new Float32Array(CORE_COUNT * 3);
  const coreText = new Float32Array(CORE_COUNT * 3);
  const coreBurst = new Float32Array(CORE_COUNT * 3);
  const coreLayer = new Uint8Array(CORE_COUNT);
  const coreRow = new Uint8Array(CORE_COUNT);
  const coreSeed = new Float32Array(CORE_COUNT * 2);

  const ffDrift = new Float32Array(FIREFLY_COUNT * 3);
  const ffOrbit = new Float32Array(FIREFLY_COUNT * 3);
  const ffBurst = new Float32Array(FIREFLY_COUNT * 3);
  const ffSeed = new Float32Array(FIREFLY_COUNT * 3);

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
              y: (H / 2 - y) * 0.0108 + 3.15,
              row: rowId
            });
          }
        }
      }
      return pts;
    };

    const rowTop = extractRow((c) => {
      c.font = '800 56px "Plus Jakarta Sans", Inter, Arial, sans-serif';
      if ('letterSpacing' in c) c.letterSpacing = '6px';
      c.fillText('HAPPY BIRTHDAY', W / 2, 58);
      if ('letterSpacing' in c) c.letterSpacing = '0px';
    }, 3, 3, 0);

    const rowMid = extractRow((c) => {
      c.font = '900 128px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
      if ('letterSpacing' in c) c.letterSpacing = '8px';
      c.fillText('25 / 12', W / 2, 180);
      if ('letterSpacing' in c) c.letterSpacing = '0px';
    }, 3, 3, 1);

    const rowBot = extractRow((c) => {
      c.font = '800 46px ui-monospace, "JetBrains Mono", Menlo, monospace';
      if ('letterSpacing' in c) c.letterSpacing = '4px';
      c.fillText('VNUF2 · ITC', W / 2, 300);
      if ('letterSpacing' in c) c.letterSpacing = '0px';
    }, 3, 3, 2);

    // Xáo trộn đều từng dòng (Fisher-Yates) để khi phân bổ hạt luôn phủ 100% từ trên xuống dưới mọi ký tự
    const shufflePts = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    };
    shufflePts(rowTop);
    shufflePts(rowMid);
    shufflePts(rowBot);

    // Chia quota hạt hợp lý cho 3 dòng (tổng 5.600 hạt) để mọi dòng đều đặc nét, không dòng nào bị cắt cụt
    const merged = [];
    const pickUniform = (pts, quota, fallbackRow) => {
      if (!pts.length) {
        for (let k = 0; k < quota; k++) merged.push({ x: 0, y: 3.15, row: fallbackRow });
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

    const textZ = -3.4;
    for (let i = 0; i < CORE_COUNT; i++) {
      const i3 = i * 3;
      const pt = merged[i] || { x: 0, y: 3.15, row: 1 };
      const isBackExtrude = i % 6 === 5;

      coreLayer[i] = isBackExtrude ? 1 : 0;
      coreRow[i] = pt.row;

      coreText[i3]     = pt.x + (Math.random() - 0.5) * 0.02 + (isBackExtrude ? 0.06 : 0);
      coreText[i3 + 1] = pt.y + (Math.random() - 0.5) * 0.02 - (isBackExtrude ? 0.06 : 0);
      coreText[i3 + 2] = textZ + (isBackExtrude ? -0.28 : (Math.random() - 0.5) * 0.05);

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

    for (let i = 0; i < FIREFLY_COUNT; i++) {
      const i3 = i * 3;
      const ang = Math.random() * Math.PI * 2;
      const isGroundFirefly = i % 3 === 0;

      if (isGroundFirefly) {
        const rad = 2.4 + Math.random() * 6.5;
        ffOrbit[i3]     = Math.cos(ang) * rad * 1.25;
        ffOrbit[i3 + 1] = -1.45 + Math.random() * 1.65;
        ffOrbit[i3 + 2] = 0.5 + Math.sin(ang) * rad * 0.85;
      } else {
        const rx = 4.6 + Math.random() * 3.6;
        const ry = 2.0 + Math.random() * 1.8;
        ffOrbit[i3]     = Math.cos(ang) * rx;
        ffOrbit[i3 + 1] = 3.15 + Math.sin(ang) * ry;
        ffOrbit[i3 + 2] = textZ + (Math.random() - 0.5) * 3.2;
      }

      ffDrift[i3]     = (Math.random() - 0.5) * 14;
      ffDrift[i3 + 1] = -1.2 + Math.random() * 6.5;
      ffDrift[i3 + 2] = -1.5 + (Math.random() - 0.5) * 8.5;

      const br = 6.0 + Math.random() * 5.8;
      const phi = Math.acos(2 * Math.random() - 1);
      ffBurst[i3]     = br * Math.sin(phi) * Math.cos(ang) * 1.35;
      ffBurst[i3 + 1] = 2.8 + br * Math.cos(phi);
      ffBurst[i3 + 2] = textZ + br * Math.sin(phi) * Math.sin(ang);

      ffSeed[i3]     = Math.random() * Math.PI * 2;
      ffSeed[i3 + 1] = 0.7 + Math.random() * 1.5;
      ffSeed[i3 + 2] = Math.random();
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
          vec3 darkHorizon = vec3(0.035, 0.062, 0.115);
          vec3 darkZenith  = vec3(0.010, 0.016, 0.032);
          vec3 litHorizon  = vec3(0.16, 0.14, 0.18);
          vec3 litZenith   = vec3(0.035, 0.075, 0.135);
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
          float spread = mix(3.5, 16.5, uLitRatio);
          float radial = exp(-pow(dist / spread, 1.55));
          float outerGlow = exp(-pow(dist / 26.0, 1.8)) * (0.18 + uLitRatio * 0.48);

          vec3 baseDark   = vec3(0.035, 0.065, 0.115);
          vec3 warmGold   = vec3(0.42, 0.27, 0.10) * (0.25 + uLitRatio * 0.95);
          vec3 emeraldRim = vec3(0.06, 0.24, 0.22) * (0.20 + uLitRatio * 0.75);

          float wave = sin(dist * 2.2 - uTime * 1.4) * 0.03 * uLitRatio;
          vec3 col = baseDark + emeraldRim * outerGlow + warmGold * (radial + wave);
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
    textBackdropGlow.position.set(0, 3.15, -3.9);
    scene.add(textBackdropGlow);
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
      size: 0.162,
      map: crispDotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    corePoints = new THREE.Points(coreGeo, coreMat);
    scene.add(corePoints);

    const ffGeo = new THREE.BufferGeometry();
    const ffCur = new Float32Array(FIREFLY_COUNT * 3);
    const ffCol = new Float32Array(FIREFLY_COUNT * 3);
    for (let i = 0; i < FIREFLY_COUNT * 3; i++) ffCur[i] = ffDrift[i];

    ffPosAttr = new THREE.BufferAttribute(ffCur, 3);
    ffColAttr = new THREE.BufferAttribute(ffCol, 3);
    ffGeo.setAttribute('position', ffPosAttr);
    ffGeo.setAttribute('color', ffColAttr);

    const ffMat = new THREE.PointsMaterial({
      size: 0.28,
      map: softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    ffPoints = new THREE.Points(ffGeo, ffMat);
    scene.add(ffPoints);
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

    // 1. Bừng sáng dần bầu trời & mặt sàn theo số nến đã thắp
    const sceneBrightness = isFull ? 1.0 : (lit === 0 ? 0.08 : (0.15 + litRatio * 0.85));
    skyMat.uniforms.uLitRatio.value = sceneBrightness;
    floorMat.uniforms.uLitRatio.value = sceneBrightness;
    ambientLight.intensity = 0.65 + sceneBrightness * 0.75;
    textBackdropGlow.material.opacity = isFull ? 0.34 : (0.05 + litRatio * 0.28);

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

    // 4. Tô màu 2.350 Hạt Lõi Chữ
    const cArr = coreColAttr.array;
    const activeCore = isFull
      ? CORE_COUNT
      : Math.floor(CORE_COUNT * (lit === 0 ? 0.14 : (0.24 + litRatio * 0.76)));

    const cFrontMain = new THREE.Color(0xFFFFFF);
    const cFrontSub  = new THREE.Color(0xFEF08A);
    const cBackDepth = new THREE.Color(0x34D399);
    const cDimSleep  = new THREE.Color(0x233248);

    for (let i = 0; i < CORE_COUNT; i++) {
      const i3 = i * 3;
      if (i < activeCore && (lit > 0 || isFull)) {
        if (coreLayer[i] === 1) {
          cArr[i3]     = cBackDepth.r;
          cArr[i3 + 1] = cBackDepth.g;
          cArr[i3 + 2] = cBackDepth.b;
        } else {
          const cPick = coreRow[i] === 1 ? cFrontMain : cFrontSub;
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

    // 5. Tô màu 850 Đốm Sáng Đom Đóm
    const fArr = ffColAttr.array;
    const activeFF = isFull
      ? FIREFLY_COUNT
      : Math.floor(FIREFLY_COUNT * (0.20 + litRatio * 0.80));
    const tmpCol = new THREE.Color();

    for (let i = 0; i < FIREFLY_COUNT; i++) {
      const i3 = i * 3;
      if (i < activeFF && (lit > 0 || isFull)) {
        const pal = CANDLE_PALETTE_LIST[(i % Math.max(1, lit)) % CANDLE_PALETTE_LIST.length];
        tmpCol.setHex(pal.hex);
        fArr[i3]     = tmpCol.r;
        fArr[i3 + 1] = tmpCol.g;
        fArr[i3 + 2] = tmpCol.b;
      } else {
        fArr[i3]     = 0.16;
        fArr[i3 + 1] = 0.28;
        fArr[i3 + 2] = 0.26;
      }
    }
    ffColAttr.needsUpdate = true;

    // 6. Tia truyền lửa nối 2 ngọn nến thắp gần nhất ở Chặng 2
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

    cakeWarmLight.intensity = extinguished ? 1.1 : (1.1 + litRatio * 2.2);
    cakeTopLight.intensity = extinguished ? 0.6 : (0.8 + litRatio * 2.0);
  }

  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (paused || !renderer || !scene || !camera) return;

    const dt = Math.min(0.05, clock.getDelta());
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

    // 2. Giảm dần xung pháo hoa đầu Chặng 4
    if (stageState.burstPulse > 0.004) {
      stageState.burstPulse *= 0.935;
    } else {
      stageState.burstPulse = 0;
    }

    // 3. Mức độ tụ chữ (Chặng 2 tụ dần 22% -> 100%, Chặng 4 tụ 100%)
    const formFactor = isCeleb
      ? 1.0
      : (stageState.roomStatus === 'open_wishes' || stageState.roomStatus === 'closed'
          ? 0.0
          : Math.min(1.0, 0.22 + litRatio * 0.78));

    // 4. Cập nhật 2.350 Hạt Lõi Chữ
    const cPos = corePosAttr.array;
    for (let i = 0; i < CORE_COUNT; i++) {
      const i3 = i * 3;
      const phase = coreSeed[i * 2];
      const spd = coreSeed[i * 2 + 1];

      let tx = coreDrift[i3]     * (1 - formFactor) + coreText[i3]     * formFactor;
      let ty = coreDrift[i3 + 1] * (1 - formFactor) + coreText[i3 + 1] * formFactor;
      let tz = coreDrift[i3 + 2] * (1 - formFactor) + coreText[i3 + 2] * formFactor;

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

    // 5. Cập nhật 850 Đốm Sáng Đom Đóm
    const fPos = ffPosAttr.array;
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      const i3 = i * 3;
      const phase = ffSeed[i3];
      const spd = ffSeed[i3 + 1];

      let tx = ffDrift[i3]     * (1 - formFactor) + ffOrbit[i3]     * formFactor;
      let ty = ffDrift[i3 + 1] * (1 - formFactor) + ffOrbit[i3 + 1] * formFactor;
      let tz = ffDrift[i3 + 2] * (1 - formFactor) + ffOrbit[i3 + 2] * formFactor;

      if (stageState.burstPulse > 0.01) {
        tx = tx * (1 - stageState.burstPulse) + ffBurst[i3] * stageState.burstPulse;
        ty = ty * (1 - stageState.burstPulse) + ffBurst[i3 + 1] * stageState.burstPulse;
        tz = tz * (1 - stageState.burstPulse) + ffBurst[i3 + 2] * stageState.burstPulse;
      }

      tx += Math.sin(t * spd + phase) * 0.42 * motionScale + wind * 2.8;
      ty += Math.cos(t * spd * 0.85 + phase) * 0.32 * motionScale + wind * Math.sin(t * 4 + phase) * 0.4;
      tz += Math.sin(t * spd * 0.7 + phase) * 0.3 * motionScale;

      fPos[i3]     += (tx - fPos[i3]) * 0.06;
      fPos[i3 + 1] += (ty - fPos[i3 + 1]) * 0.06;
      fPos[i3 + 2] += (tz - fPos[i3 + 2]) * 0.06;
    }
    ffPosAttr.needsUpdate = true;
    ffPoints.material.size = 0.26 + Math.sin(t * 3.2) * 0.04 * motionScale;

    // 6. Sao băng & sóng ánh sáng trên sàn (dispose sạch sau khi xong)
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
