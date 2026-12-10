// ====================================================================
// BLOCK: FLOW_BLOCK (SƠ ĐỒ ISOMETRIC 2.5D SVG + GSAP PACKET ANIMATION)
// ====================================================================
// Dựng theo phong cách Designed to Scale:
// - 3 khối Isometric 2.5D vẽ bằng SVG thuần (File HTML -> Trình duyệt -> Màn hình).
// - Hạt sáng Request/Response chạy dọc đường SVG bằng GSAP (fallback timer khi offline).
// - Hỗ trợ Replay / Pause và đồng bộ trạng thái Admin -> SV.
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';

const GSAP_CDN = 'https://esm.sh/gsap@3.12.5';

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} config
 * @param {Record<string, any>} context
 */
export function mount(container, config = {}, context = {}) {
  let interactive = context.isInteractive !== false;
  let isCompleted = Boolean(context.initialDraft && context.initialDraft.completed);
  let isPaused = false;
  let isDestroyed = false;
  let gsapTween = null;
  let fallbackTimer = null;

  const nodes = Array.isArray(config.nodes) && config.nodes.length >= 3
    ? config.nodes
    : [
        { id: 'code', label: 'File HTML', sub: 'Chỉ là các dòng chữ' },
        { id: 'browser', label: 'Trình duyệt', sub: 'Đọc và dịch thẻ' },
        { id: 'screen', label: 'Màn hình', sub: 'Hiện nút, chữ, ảnh' }
      ];

  const packetText = String(config.packetText || '<h1>Xin chào</h1>');

  container.innerHTML = `
    <div class="bht-dts-iso-stage">
      <!-- Thanh điều khiển Replay / Pause & Telemetry nhỏ gọn trên sân khấu -->
      <div class="bht-dts-stage-toolbar">
        <div class="bht-dts-metric-strip">
          <div class="bht-dts-metric-chip">
            <span class="bht-dts-metric-k">Gói tin</span>
            <span class="bht-dts-metric-v font-mono">${escapeHTML(packetText)}</span>
          </div>
          <div class="bht-dts-metric-chip">
            <span class="bht-dts-metric-k">Trạng thái</span>
            <span class="bht-dts-metric-v js-flow-status-text">${isCompleted ? 'Đã hiển thị' : 'Sẵn sàng'}</span>
          </div>
        </div>

        <div class="flex items-center gap-1.5">
          <button type="button" class="bht-btn bht-btn-secondary bht-btn-xs js-flow-pause-btn hidden" title="Tạm dừng / Tiếp tục">
            <i class="fa-solid fa-pause text-[11px]"></i>
            <span class="js-flow-pause-label">Pause</span>
          </button>
          <button type="button" class="bht-btn bht-btn-primary bht-btn-sm js-flow-run-btn">
            <i class="fa-solid fa-play text-xs"></i>
            <span>${escapeHTML(config.actionLabel || 'Gửi file HTML tới trình duyệt')}</span>
          </button>
        </div>
      </div>

      <!-- Sân khấu SVG Isometric 2.5D -->
      <svg class="bht-dts-iso-svg" viewBox="0 0 680 330" role="img" aria-label="Sơ đồ luồng xử lý HTML Isometric 2.5D">
        <defs>
          <pattern id="bht-dts-dot-pattern" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="var(--border-strong)" opacity="0.4" />
          </pattern>
          <marker id="bht-iso-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--accent-base)" />
          </marker>
          <filter id="bht-iso-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="0" y="0" width="680" height="330" rx="14" fill="url(#bht-dts-dot-pattern)" />

        <!-- Dây nối Isometric có mũi tên & hiệu ứng dòng chảy -->
        <path
          class="bht-iso-wire-base js-flow-wire-1"
          d="M 192 178 L 292 122"
          fill="none"
          marker-end="url(#bht-iso-arrow)"
        />
        <path
          class="bht-iso-wire-base js-flow-wire-2"
          d="M 388 122 L 488 178"
          fill="none"
          marker-end="url(#bht-iso-arrow)"
        />

        <!-- Đường liền mạch cho chuyển động GSAP getPointAtLength -->
        <path
          class="js-flow-motion-path"
          d="M 168 190 L 340 94 L 512 190"
          fill="none"
          stroke="var(--accent-base)"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
          opacity="0.16"
        />

        <!-- Nhãn trên đường truyền -->
        <g transform="translate(216, 124)">
          <rect x="-56" y="-13" width="112" height="24" rx="7" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1.5" />
          <text x="0" y="3" text-anchor="middle" font-size="11" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--text-primary)">1. Đọc mã HTML</text>
        </g>
        <g transform="translate(464, 124)">
          <rect x="-50" y="-13" width="100" height="24" rx="7" fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1.5" />
          <text x="0" y="3" text-anchor="middle" font-size="11" font-family="JetBrains Mono, monospace" font-weight="700" fill="var(--text-primary)">2. Dựng DOM</text>
        </g>

        <!-- KHỐI ISOMETRIC 1: FILE HTML (Trái dưới) -->
        <g class="bht-dts-iso-node js-flow-node" data-node-idx="0" transform="translate(150, 200)">
          <polygon points="0,-32 66,1 0,34 -66,1" fill="#F1F5F9" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <polygon points="-66,1 0,34 0,50 -66,17" fill="#CBD5E1" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <polygon points="66,1 0,34 0,50 66,17" fill="#94A3B8" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <!-- Thẻ Code nổi 2.5D -->
          <polygon points="-28,-22 24,-48 24,-10 -28,16" fill="#FFFFFF" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <line x1="-18" y1="-12" x2="14" y2="-28" stroke="#0F6256" stroke-width="3" stroke-linecap="round" />
          <line x1="-18" y1="-3" x2="8" y2="-16" stroke="#64748B" stroke-width="2.2" stroke-linecap="round" />
          <rect x="20" y="-44" width="38" height="18" rx="5" fill="#0F6256" />
          <text x="39" y="-32" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">HTML</text>
          <!-- Nhãn nằm ngoài khối, rõ nét cả Light & Dark -->
          <rect x="-72" y="58" width="144" height="44" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)" stroke-width="1.2" />
          <text x="0" y="76" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-primary)">${escapeHTML(nodes[0].label)}</text>
          <text x="0" y="93" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${escapeHTML(nodes[0].sub || '')}</text>
        </g>

        <!-- KHỐI ISOMETRIC 2: TRÌNH DUYỆT (Giữa trên - Vàng hổ phách) -->
        <g class="bht-dts-iso-node js-flow-node" data-node-idx="1" transform="translate(340, 88)">
          <polygon points="0,-36 62,-5 0,26 -62,-5" fill="#FEF3C7" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <polygon points="-62,-5 0,26 0,46 -62,15" fill="#FDE68A" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <polygon points="62,-5 0,26 0,46 62,15" fill="#F59E0B" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <!-- Biểu tượng Engine bên trong -->
          <circle cx="0" cy="-6" r="14" fill="#FFFBEB" stroke="#B45309" stroke-width="2" />
          <path d="M -5 -6 L -1 -2 L 6 -10" fill="none" stroke="#B45309" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          <rect x="28" y="-36" width="38" height="18" rx="5" fill="#D97706" />
          <text x="47" y="-24" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">PARSE</text>
          <!-- Nhãn rõ nét phía trên/dưới khối -->
          <rect x="-72" y="-76" width="144" height="36" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)" stroke-width="1.2" />
          <text x="0" y="-59" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--text-primary)">${escapeHTML(nodes[1].label)}</text>
          <text x="0" y="-45" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)">${escapeHTML(nodes[1].sub || '')}</text>
        </g>

        <!-- KHỐI ISOMETRIC 3: MÀN HÌNH HIỂN THỊ (Phải dưới - Xanh lam) -->
        <g class="bht-dts-iso-node js-flow-node" data-node-idx="2" transform="translate(530, 200)">
          <polygon points="0,-32 66,1 0,34 -66,1" fill="#DBEAFE" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <polygon points="-66,1 0,34 0,50 -66,17" fill="#93C5FD" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <polygon points="66,1 0,34 0,50 66,17" fill="#3B82F6" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <!-- Thẻ UI nổi trên bục -->
          <polygon points="-24,-22 28,-48 28,-12 -24,14" fill="#EFF6FF" stroke="var(--bht-iso-stroke, #1e293b)" stroke-width="2" stroke-linejoin="round" />
          <rect x="-12" y="-20" width="24" height="8" rx="3" fill="#2563EB" transform="skewY(-26)" />
          <rect x="26" y="-44" width="32" height="18" rx="5" fill="#2563EB" />
          <text x="42" y="-32" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">UI</text>
          <!-- Nhãn rõ nét bên dưới -->
          <rect x="-74" y="58" width="148" height="44" rx="8" fill="var(--bg-surface)" stroke="var(--border-subtle)" stroke-width="1.2" />
          <text x="0" y="76" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-primary)">${escapeHTML(nodes[2].label)}</text>
          <text x="0" y="93" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${escapeHTML(nodes[2].sub || '')}</text>
        </g>

        <!-- Hạt sáng gói tin chạy dọc SVG path -->
        <g class="js-flow-packet-group" opacity="0" transform="translate(168, 190)" filter="url(#bht-iso-glow)">
          <circle r="15" fill="var(--accent-base)" opacity="0.28" />
          <circle r="8.5" fill="var(--accent-base)" stroke="#FFFFFF" stroke-width="2.5" />
        </g>
      </svg>

      <!-- Chú thích màu sắc dưới đáy sân khấu -->
      <div class="bht-dts-legend-row">
        <span class="bht-dts-legend-item"><span class="bht-dts-dot is-request"></span> Gói mã HTML</span>
        <span class="bht-dts-legend-item"><span class="bht-dts-dot is-parser"></span> Trình duyệt phân tích</span>
        <span class="bht-dts-legend-item"><span class="bht-dts-dot is-dom"></span> Kết quả trên màn hình</span>
      </div>
    </div>

    <div class="bht-vlab-flow-result js-flow-result ${isCompleted ? '' : 'hidden'}">
      <div class="bht-vlab-section-label text-accent mb-1">
        Kết quả hiển thị trên màn hình
      </div>
      <div class="text-lg sm:text-xl font-bold text-ink">${escapeHTML(config.resultPreview || '')}</div>
    </div>

    ${
      config.takeaway
        ? `<div class="bht-vlab-takeaway">
            <div class="bht-vlab-takeaway-head">
              <i class="fa-solid fa-lightbulb"></i>
              <span>Khái niệm cốt lõi</span>
            </div>
            <div>${escapeHTML(config.takeaway)}</div>
          </div>`
        : ''
    }
  `;

  const runBtn = container.querySelector('.js-flow-run-btn');
  const pauseBtn = container.querySelector('.js-flow-pause-btn');
  const pauseLabel = container.querySelector('.js-flow-pause-label');
  const statusEl = container.querySelector('.js-flow-status-text');
  const resultEl = container.querySelector('.js-flow-result');
  const motionPath = container.querySelector('.js-flow-motion-path');
  const packetGroup = container.querySelector('.js-flow-packet-group');
  const nodeEls = Array.from(container.querySelectorAll('.js-flow-node'));

  const stopAnimation = () => {
    if (gsapTween && typeof gsapTween.kill === 'function') {
      gsapTween.kill();
      gsapTween = null;
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    isPaused = false;
    if (pauseBtn) pauseBtn.classList.add('hidden');
  };

  const setNodeHighlight = (idx, done = false) => {
    nodeEls.forEach((el, nIdx) => {
      el.classList.toggle('is-active', nIdx === idx && !done);
      el.classList.toggle('is-done', done || nIdx < idx);
    });
  };

  const positionPacketAt = (progress) => {
    if (!motionPath || !packetGroup || typeof motionPath.getTotalLength !== 'function') return;
    const totalLen = motionPath.getTotalLength();
    const pt = motionPath.getPointAtLength(Math.max(0, Math.min(1, progress)) * totalLen);
    packetGroup.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
    packetGroup.setAttribute('opacity', '1');

    if (progress < 0.45) {
      setNodeHighlight(0, false);
      if (statusEl) statusEl.textContent = `Đang đọc ${nodes[0].label}...`;
    } else if (progress < 0.85) {
      setNodeHighlight(1, false);
      if (statusEl) statusEl.textContent = `${nodes[1].label} đang dịch thẻ...`;
    } else {
      setNodeHighlight(2, false);
      if (statusEl) statusEl.textContent = `Đang vẽ lên ${nodes[2].label}...`;
    }
  };

  const finishFlow = (shouldEmit) => {
    isCompleted = true;
    setNodeHighlight(2, true);
    if (packetGroup) packetGroup.setAttribute('opacity', '0');
    if (pauseBtn) pauseBtn.classList.add('hidden');
    if (statusEl) statusEl.textContent = 'Đã hiển thị';
    if (resultEl) resultEl.classList.remove('hidden');

    if (typeof context.onSaveDraft === 'function') {
      context.onSaveDraft({ completed: true });
    }
    if (shouldEmit && typeof context.onEmitState === 'function') {
      context.onEmitState({ phase: 'done', activeNodeIndex: 2, completed: true });
    }
    if (typeof context.onComplete === 'function') {
      context.onComplete({
        passed: true,
        earnedCoins: Number(context.step && context.step.coins) || 0
      });
    }
  };

  const playSimulation = async (shouldEmit) => {
    stopAnimation();
    isCompleted = false;
    if (resultEl) resultEl.classList.add('hidden');

    if (shouldEmit && typeof context.onEmitState === 'function') {
      context.onEmitState({ phase: 'playing', activeNodeIndex: 0, completed: false });
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReduced && typeof window !== 'undefined') {
      try {
        const mod = await import(GSAP_CDN);
        if (isDestroyed) return;
        const gsap = mod && (mod.gsap || mod.default);
        if (gsap && typeof gsap.to === 'function') {
          if (pauseBtn) pauseBtn.classList.remove('hidden');
          if (pauseLabel) pauseLabel.textContent = 'Pause';
          const proxy = { t: 0 };
          gsapTween = gsap.to(proxy, {
            t: 1,
            duration: 1.35,
            ease: 'power2.inOut',
            onUpdate: () => positionPacketAt(proxy.t),
            onComplete: () => finishFlow(shouldEmit)
          });
          return;
        }
      } catch (_) {}
    }

    // Fallback gọn nhẹ khi offline hoặc reduced-motion
    positionPacketAt(0.5);
    fallbackTimer = setTimeout(() => {
      if (!isDestroyed) finishFlow(shouldEmit);
    }, 450);
  };

  const syncControls = () => {
    if (runBtn) runBtn.disabled = !interactive;
    if (pauseBtn) pauseBtn.disabled = !interactive;
  };

  const handleRunClick = () => {
    if (!interactive) return;
    playSimulation(true);
  };

  const handlePauseClick = () => {
    if (!interactive || !gsapTween) return;
    isPaused = !isPaused;
    if (isPaused) {
      gsapTween.pause();
      if (pauseLabel) pauseLabel.textContent = 'Tiếp tục';
    } else {
      gsapTween.resume();
      if (pauseLabel) pauseLabel.textContent = 'Pause';
    }
  };

  if (runBtn) runBtn.addEventListener('click', handleRunClick);
  if (pauseBtn) pauseBtn.addEventListener('click', handlePauseClick);

  if (isCompleted) {
    setNodeHighlight(2, true);
  } else {
    setNodeHighlight(-1, false);
  }
  syncControls();

  return {
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      stopAnimation();
      isCompleted = Boolean(state.completed);
      if (isCompleted) {
        setNodeHighlight(2, true);
        if (statusEl) statusEl.textContent = 'Đã hiển thị';
        if (resultEl) resultEl.classList.remove('hidden');
      } else {
        const idx = typeof state.activeNodeIndex === 'number' ? state.activeNodeIndex : -1;
        setNodeHighlight(idx, false);
        if (resultEl) resultEl.classList.add('hidden');
      }
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      syncControls();
    },
    destroy() {
      isDestroyed = true;
      stopAnimation();
      if (runBtn) runBtn.removeEventListener('click', handleRunClick);
      if (pauseBtn) pauseBtn.removeEventListener('click', handlePauseClick);
      container.replaceChildren();
    }
  };
}
