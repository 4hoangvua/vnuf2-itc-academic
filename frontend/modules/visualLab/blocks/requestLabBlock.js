// ====================================================================
// BLOCK: REQUEST_LAB (MÔ PHỎNG & ĐO THẬT ĐỘ TRỄ REQUEST)
// ====================================================================

import { escapeHTML } from '../../../utils/dom.js';

function sanitizeDomain(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return 'vnuf2.edu.vn';
  if (s.startsWith('/')) return s;
  return s.replace(/^https?:\/\//i, '').split('/')[0] || 'vnuf2.edu.vn';
}

function resolveFetchUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return `${window.location.origin}/frontend/index.html`;
  if (s.startsWith('/')) return new URL(s, window.location.origin).href;
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

export function mount(container, config = {}, context = {}) {
  let isDestroyed = false;
  let interactive = context.isInteractive !== false;
  let labMode = config.default_mode === 'live' ? 'live' : 'sim';
  let targetUrl = String(config.default_url || 'https://vnuf2.edu.vn');
  let dnsCacheOn = config.default_dns_cache !== false;
  let serverNearOn = config.default_server_near !== false;
  let dbFastOn = config.default_db_fast !== false;
  let activeReqId = 0;

  const simPresets = Array.isArray(config.presets) && config.presets.length > 0
    ? config.presets
    : ['https://vnuf2.edu.vn', 'https://github.com', 'https://google.com'];

  const livePresets = [
    'https://api.github.com/zen',
    '/frontend/index.html',
    'https://vnuf2.edu.vn'
  ];

  container.innerHTML = `
    <style>
      .rlab-panel-anim {
        transition: opacity 0.22s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .rlab-panel-anim.is-entering {
        opacity: 0;
        transform: translateY(6px);
      }
      .rlab-bar-fill {
        height: 100%;
        border-radius: 9999px;
        transition: width 0.42s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.25s ease;
        will-change: width;
      }
      .rlab-bars-dim {
        opacity: 0.72;
        transition: opacity 0.18s ease;
      }
      @media (prefers-reduced-motion: reduce) {
        .rlab-panel-anim, .rlab-bar-fill, .rlab-bars-dim {
          transition: none !important;
          transform: none !important;
        }
      }
    </style>
    <div class="bht-vlab-workbench" style="align-items: stretch;">
      <div class="bht-vlab-editor-pane" style="min-height: 324px; display: flex; flex-direction: column;">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-ink-secondary">Chế độ kiểm tra</span>
          <div class="inline-flex rounded-lg border border-hairline bg-surface p-0.5 gap-0.5">
            <button type="button" class="bht-btn bht-btn-sm text-[11px] px-2.5 py-1 js-rlab-mode" data-mode="sim" ${interactive ? '' : 'disabled'}>Mô phỏng</button>
            <button type="button" class="bht-btn bht-btn-sm text-[11px] px-2.5 py-1 js-rlab-mode" data-mode="live" ${interactive ? '' : 'disabled'}>Đo thật (Live)</button>
          </div>
        </div>

        <div class="text-xs font-semibold text-ink-secondary mt-1">Trang web / Endpoint muốn kiểm tra</div>
        <div class="flex items-center gap-1.5">
          <input
            type="text"
            class="bht-input text-xs font-mono flex-1 js-rlab-url"
            value="${escapeHTML(targetUrl)}"
            placeholder="https://api.github.com/zen"
            ${interactive ? '' : 'disabled'}
          />
          <button type="button" class="bht-btn bht-btn-primary bht-btn-sm shrink-0 js-rlab-run" ${interactive ? '' : 'disabled'}>
            <i class="fa-solid fa-paper-plane text-xs js-rlab-run-icon"></i>
            <span class="js-rlab-run-text">Gửi Request</span>
          </button>
        </div>

        <div class="bht-vlab-snippet-bar js-rlab-presets" style="min-height: 34px; align-items: center;"></div>

        <div class="flex-1 flex flex-col justify-start" style="min-height: 162px;">
          <div class="bht-vlab-toggles-list mt-1 rlab-panel-anim js-rlab-sim-box">
            <button type="button" class="bht-vlab-toggle-btn js-rlab-toggle" data-key="dns" ${interactive ? '' : 'disabled'}>
              <span class="text-xs sm:text-sm">Bật DNS Cache (0ms tra tên miền)</span>
              <span class="bht-vlab-switch-track"><span class="bht-vlab-switch-thumb"></span></span>
            </button>
            <button type="button" class="bht-vlab-toggle-btn js-rlab-toggle" data-key="near" ${interactive ? '' : 'disabled'}>
              <span class="text-xs sm:text-sm">Server đặt gần tại Việt Nam (60ms)</span>
              <span class="bht-vlab-switch-track"><span class="bht-vlab-switch-thumb"></span></span>
            </button>
            <button type="button" class="bht-vlab-toggle-btn js-rlab-toggle" data-key="db" ${interactive ? '' : 'disabled'}>
              <span class="text-xs sm:text-sm">Tối ưu SQL Database (15ms thay vì 420ms)</span>
              <span class="bht-vlab-switch-track"><span class="bht-vlab-switch-thumb"></span></span>
            </button>
          </div>

          <div class="bht-card p-3 bg-subtle border border-hairline text-xs text-ink-secondary mt-1 hidden rlab-panel-anim js-rlab-live-note">
            Tự động kết nối <code class="font-mono">npm run lab:probe</code> (nếu đang bật) để đo thật đủ 5 pha <strong>DNS → TCP → TLS → TTFB → Download</strong> cho mọi tên miền; nếu chưa bật probe sẽ đo qua <code class="font-mono">fetch()</code> trình duyệt.
          </div>
        </div>
      </div>

      <div class="bht-card p-3.5 bg-subtle border border-hairline flex flex-col justify-between gap-2.5 min-w-0" style="min-height: 324px;">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-hairline" style="height: 30px;">
          <span class="text-xs font-mono font-bold text-ink truncate js-rlab-host">GET vnuf2.edu.vn</span>
          <span class="bht-badge bht-badge-ok text-[10px] font-mono shrink-0 js-rlab-badge">200 OK</span>
        </div>

        <div class="space-y-2 flex-1 flex flex-col justify-center js-rlab-bars" style="min-height: 184px;"></div>

        <div class="bht-vlab-flow-result p-2.5">
          <div class="flex items-center justify-between text-xs font-mono font-bold">
            <span>Tổng thời gian tải trang</span>
            <span class="text-accent js-rlab-total">95 ms</span>
          </div>
          <p class="text-xs text-ink-secondary mt-1 js-rlab-diagnosis" style="min-height: 2.5rem; line-height: 1.25rem;"></p>
        </div>
      </div>
    </div>
  `;

  const urlInput = container.querySelector('.js-rlab-url');
  const runBtn = container.querySelector('.js-rlab-run');
  const runIcon = container.querySelector('.js-rlab-run-icon');
  const runText = container.querySelector('.js-rlab-run-text');
  const hostEl = container.querySelector('.js-rlab-host');
  const badgeEl = container.querySelector('.js-rlab-badge');
  const barsEl = container.querySelector('.js-rlab-bars');
  const totalEl = container.querySelector('.js-rlab-total');
  const diagEl = container.querySelector('.js-rlab-diagnosis');
  const presetsBox = container.querySelector('.js-rlab-presets');
  const simBox = container.querySelector('.js-rlab-sim-box');
  const liveNote = container.querySelector('.js-rlab-live-note');
  const modeBtns = Array.from(container.querySelectorAll('.js-rlab-mode'));
  const toggleBtns = Array.from(container.querySelectorAll('.js-rlab-toggle'));

  // Khởi tạo sẵn 5 slot DOM cố định để cập nhật in-place (0 nhấp nháy, trượt mượt)
  const MAX_SLOTS = 5;
  const barSlots = [];
  if (barsEl) {
    barsEl.innerHTML = Array.from({ length: MAX_SLOTS }, () => `
      <div class="space-y-0.5 js-rlab-slot">
        <div class="flex items-center justify-between text-[11px] font-mono">
          <span class="text-ink-secondary truncate js-rlab-slot-label"></span>
          <span class="font-bold text-ink shrink-0 ml-2 js-rlab-slot-ms"></span>
        </div>
        <div class="w-full h-2 rounded-full bg-surface border border-hairline overflow-hidden">
          <div class="rlab-bar-fill js-rlab-slot-fill" style="width: 4%; background-color: #0f6256;"></div>
        </div>
      </div>
    `).join('');
    Array.from(barsEl.querySelectorAll('.js-rlab-slot')).forEach((slot) => {
      barSlots.push({
        el: slot,
        label: slot.querySelector('.js-rlab-slot-label'),
        ms: slot.querySelector('.js-rlab-slot-ms'),
        fill: slot.querySelector('.js-rlab-slot-fill')
      });
    });
  }

  function renderBars(rows, maxScale) {
    const scale = Math.max(maxScale, 50);
    barSlots.forEach((slot, idx) => {
      const r = rows[idx];
      if (!r) {
        slot.el.classList.add('hidden');
        return;
      }
      slot.el.classList.remove('hidden');
      const pct = r.ms === null ? 0 : Math.max(4, Math.round((r.ms / scale) * 100));
      slot.label.textContent = r.label;
      slot.ms.textContent = r.ms === null ? '– ms' : `${r.ms} ms`;
      slot.fill.style.backgroundColor = r.color;
      slot.fill.style.width = `${pct}%`;
    });
  }

  function setLoadingState(loading) {
    if (barsEl) barsEl.classList.toggle('rlab-bars-dim', loading);
    if (runIcon) {
      runIcon.className = loading
        ? 'fa-solid fa-spinner fa-spin text-xs js-rlab-run-icon'
        : 'fa-solid fa-paper-plane text-xs js-rlab-run-icon';
    }
    if (runText) runText.textContent = loading ? 'Đang đo...' : 'Gửi Request';
  }

  function animatePanelEnter(panelEl) {
    if (!panelEl) return;
    panelEl.classList.add('is-entering');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!isDestroyed) panelEl.classList.remove('is-entering');
      });
    });
  }

  function renderModeUI(animate = false) {
    modeBtns.forEach((btn) => {
      const isAct = btn.getAttribute('data-mode') === labMode;
      btn.classList.toggle('bht-btn-primary', isAct);
      btn.classList.toggle('bht-btn-ghost', !isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    });
    if (simBox) {
      simBox.classList.toggle('hidden', labMode === 'live');
      if (animate && labMode === 'sim') animatePanelEnter(simBox);
    }
    if (liveNote) {
      liveNote.classList.toggle('hidden', labMode !== 'live');
      if (animate && labMode === 'live') animatePanelEnter(liveNote);
    }

    if (presetsBox) {
      const list = labMode === 'live' ? livePresets : simPresets;
      presetsBox.innerHTML = list
        .map((u) => `<button type="button" class="bht-vlab-snippet-chip js-rlab-preset" data-url="${escapeHTML(u)}" ${interactive ? '' : 'disabled'}>${escapeHTML(sanitizeDomain(u))}</button>`)
        .join('');
    }
  }

  function renderSimulation() {
    if (isDestroyed) return;
    setLoadingState(false);
    const domain = sanitizeDomain(targetUrl);
    const dnsMs = dnsCacheOn ? 0 : 20;
    const connMs = serverNearOn ? 60 : 240;
    const dbMs = dbFastOn ? 15 : 420;
    const serverMs = 40 + dbMs;
    const downloadMs = 20;
    const totalMs = dnsMs + connMs + serverMs + downloadMs;

    toggleBtns.forEach((btn) => {
      const k = btn.getAttribute('data-key');
      const isOn = k === 'dns' ? dnsCacheOn : (k === 'near' ? serverNearOn : dbFastOn);
      btn.classList.toggle('is-on', isOn);
      btn.setAttribute('aria-pressed', String(isOn));
    });

    if (hostEl) hostEl.textContent = `GET https://${domain}`;
    if (badgeEl) {
      badgeEl.className = 'bht-badge bht-badge-ok text-[10px] font-mono shrink-0 js-rlab-badge';
      badgeEl.textContent = '200 OK · Mô phỏng';
    }
    if (totalEl) totalEl.textContent = `${totalMs} ms`;

    renderBars([
      { label: '1. DNS Lookup', ms: dnsMs, color: '#f59e0b' },
      { label: '2. Kết nối TCP + TLS', ms: connMs, color: '#0f6256' },
      { label: '3. Server + Database', ms: serverMs, color: '#7c3aed' },
      { label: '4. Tải HTML về máy', ms: downloadMs, color: '#2563eb' }
    ], Math.max(totalMs, 200));

    if (diagEl) {
      if (!dbFastOn) {
        diagEl.textContent = `Nghẽn cổ chai ở Database (Slow Query 420ms) làm trang ${domain} chậm hẳn!`;
      } else if (!serverNearOn) {
        diagEl.textContent = `Server đặt xa (240ms/vòng) khiến bước bắt tay mạng chiếm phần lớn thời gian.`;
      } else if (dnsCacheOn) {
        diagEl.textContent = `Tối ưu rất tốt! Trang ${domain} mở gần như tức thì (${totalMs}ms).`;
      } else {
        diagEl.textContent = `Tốc độ chuẩn (${totalMs}ms): Server/DB chỉ mất ${serverMs}ms, phần lớn còn lại là chờ mạng.`;
      }
    }
  }

  async function tryLocalProbe(fullUrl) {
    const host = window.location && window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return null;
    try {
      const probeRes = await fetch(`http://127.0.0.1:3001/probe?url=${encodeURIComponent(fullUrl)}`, { cache: 'no-store' });
      return await probeRes.json();
    } catch (_) {
      return null;
    }
  }

  async function runLiveMeasure() {
    if (isDestroyed) return;
    const reqId = ++activeReqId;
    const fullUrl = resolveFetchUrl(targetUrl);
    const domain = sanitizeDomain(targetUrl);
    if (hostEl) hostEl.textContent = `GET ${domain}`;
    setLoadingState(true);

    const probeData = await tryLocalProbe(fullUrl);
    if (isDestroyed || reqId !== activeReqId) return;

    if (probeData && probeData.ok && probeData.timings) {
      setLoadingState(false);
      const tm = probeData.timings;
      const kb = probeData.bytes > 0 ? `${(probeData.bytes / 1024).toFixed(1)} KB` : '0 KB';
      if (badgeEl) {
        const okStatus = probeData.status >= 200 && probeData.status < 400;
        badgeEl.className = `bht-badge ${okStatus ? 'bht-badge-ok' : 'bht-badge-warn'} text-[10px] font-mono shrink-0 js-rlab-badge`;
        badgeEl.textContent = `${probeData.status} · Probe thật (${kb})`;
      }
      if (totalEl) totalEl.textContent = `${tm.total_ms} ms`;
      renderBars([
        { label: `1. DNS Lookup (${probeData.ip})`, ms: tm.dns_ms, color: '#f59e0b' },
        { label: '2. Kết nối TCP', ms: tm.tcp_ms, color: '#0f6256' },
        { label: '3. Bắt tay TLS/HTTPS', ms: tm.tls_ms, color: '#14b8a6' },
        { label: '4. Chờ Server (TTFB)', ms: tm.ttfb_ms, color: '#7c3aed' },
        { label: `5. Tải dữ liệu (${kb})`, ms: tm.download_ms, color: '#2563eb' }
      ], Math.max(tm.total_ms, 50));

      const phases = [
        { name: 'DNS Lookup', ms: tm.dns_ms },
        { name: 'TCP', ms: tm.tcp_ms },
        { name: 'TLS/HTTPS', ms: tm.tls_ms },
        { name: 'Server (TTFB)', ms: tm.ttfb_ms },
        { name: 'Tải dữ liệu', ms: tm.download_ms }
      ].sort((a, b) => b.ms - a.ms);
      if (diagEl) {
        diagEl.textContent = `Đo thật qua Node Probe -> IP ${probeData.ip} (${tm.total_ms}ms). Chặng lâu nhất: ${phases[0].name} (${phases[0].ms}ms).`;
      }
      return;
    }

    if (probeData && !probeData.ok) {
      setLoadingState(false);
      if (badgeEl) {
        badgeEl.className = 'bht-badge bht-badge-danger text-[10px] font-mono shrink-0 js-rlab-badge';
        badgeEl.textContent = 'ERR · Probe';
      }
      if (totalEl) totalEl.textContent = '– ms';
      renderBars([{ label: 'Không kết nối được tới máy chủ', ms: null, color: '#ef4444' }], 100);
      if (diagEl) diagEl.textContent = `Lỗi đo thật: ${probeData.error || 'Không rõ nguyên nhân'}`;
      return;
    }

    const t0 = performance.now();
    try {
      const res = await fetch(fullUrl, { cache: 'no-store' });
      if (isDestroyed || reqId !== activeReqId) return;
      setLoadingState(false);
      const totalMs = Math.max(1, Math.round(performance.now() - t0));
      const entries = performance.getEntriesByName(fullUrl).filter((e) => e.entryType === 'resource');
      const entry = entries[entries.length - 1];

      const dnsMs = entry ? Math.max(0, Math.round(entry.domainLookupEnd - entry.domainLookupStart)) : 0;
      const connMs = entry ? Math.max(0, Math.round(entry.connectEnd - entry.connectStart)) : 0;
      const ttfbMs = entry && entry.responseStart > 0 ? Math.max(0, Math.round(entry.responseStart - entry.requestStart)) : totalMs;
      const dlMs = entry && entry.responseEnd >= entry.responseStart ? Math.max(0, Math.round(entry.responseEnd - entry.responseStart)) : 0;
      const kb = entry && entry.transferSize > 0 ? `${(entry.transferSize / 1024).toFixed(1)} KB` : '';

      if (badgeEl) {
        badgeEl.className = `bht-badge ${res.ok ? 'bht-badge-ok' : 'bht-badge-warn'} text-[10px] font-mono shrink-0 js-rlab-badge`;
        badgeEl.textContent = `${res.status} · Đo thật${kb ? ` (${kb})` : ''}`;
      }
      if (totalEl) totalEl.textContent = `${totalMs} ms`;
      renderBars([
        { label: '1. DNS Lookup (thật)', ms: dnsMs, color: '#f59e0b' },
        { label: '2. Kết nối TCP + TLS', ms: connMs, color: '#0f6256' },
        { label: '3. Chờ Server (TTFB)', ms: ttfbMs, color: '#7c3aed' },
        { label: '4. Tải dữ liệu về', ms: dlMs, color: '#2563eb' }
      ], Math.max(totalMs, 50));
      if (diagEl) {
        diagEl.textContent = dnsMs === 0 && connMs === 0
          ? `Đo thật thành công (${totalMs}ms). DNS/TCP = 0ms do trình duyệt tái sử dụng kết nối Keep-Alive & DNS Cache!`
          : `Đo thật hoàn tất trong ${totalMs}ms (TTFB ${ttfbMs}ms, tải về ${dlMs}ms).`;
      }
    } catch (_) {
      const t1 = performance.now();
      try {
        await fetch(fullUrl, { mode: 'no-cors', cache: 'no-store' });
        if (isDestroyed || reqId !== activeReqId) return;
        setLoadingState(false);
        const totalMs = Math.max(1, Math.round(performance.now() - t1));
        if (badgeEl) {
          badgeEl.className = 'bht-badge bht-badge-warn text-[10px] font-mono shrink-0 js-rlab-badge';
          badgeEl.textContent = 'CORS Opaque · Đo thật';
        }
        if (totalEl) totalEl.textContent = `${totalMs} ms`;
        renderBars([
          { label: 'Tổng vòng đời mạng (no-cors)', ms: totalMs, color: '#0f6256' }
        ], Math.max(totalMs, 50));
        if (diagEl) {
          diagEl.textContent = `Đo thật tổng thời gian mạng: ${totalMs}ms. Do ${domain} chặn CORS nên trình duyệt ẩn chi tiết DNS/TCP/TTFB.`;
        }
      } catch (err) {
        if (isDestroyed || reqId !== activeReqId) return;
        setLoadingState(false);
        if (badgeEl) {
          badgeEl.className = 'bht-badge bht-badge-danger text-[10px] font-mono shrink-0 js-rlab-badge';
          badgeEl.textContent = 'ERR · Thất bại';
        }
        if (totalEl) totalEl.textContent = '– ms';
        renderBars([{ label: 'Không kết nối được tới máy chủ', ms: null, color: '#ef4444' }], 100);
        if (diagEl) diagEl.textContent = `Lỗi mạng hoặc tên miền không hợp lệ: ${err && err.message ? err.message : 'Failed to fetch'}`;
      }
    }
  }

  const emitState = () => {
    if (typeof context.onStateChange === 'function') {
      context.onStateChange({ labMode, targetUrl, dnsCacheOn, serverNearOn, dbFastOn });
    }
  };

  const onRunClick = () => {
    if (!interactive) return;
    targetUrl = urlInput ? urlInput.value : targetUrl;
    if (labMode === 'live') runLiveMeasure();
    else renderSimulation();
    emitState();
  };

  const onModeClick = (ev) => {
    if (!interactive) return;
    const nextMode = ev.currentTarget.getAttribute('data-mode') === 'live' ? 'live' : 'sim';
    if (nextMode === labMode) return;
    labMode = nextMode;
    targetUrl = labMode === 'live' ? 'https://api.github.com/zen' : 'https://vnuf2.edu.vn';
    if (urlInput) urlInput.value = targetUrl;
    renderModeUI(true);
    if (labMode === 'live') runLiveMeasure();
    else renderSimulation();
    emitState();
  };

  const onToggleClick = (ev) => {
    if (!interactive || labMode === 'live') return;
    const k = ev.currentTarget.getAttribute('data-key');
    if (k === 'dns') dnsCacheOn = !dnsCacheOn;
    else if (k === 'near') serverNearOn = !serverNearOn;
    else if (k === 'db') dbFastOn = !dbFastOn;
    renderSimulation();
    emitState();
  };

  if (presetsBox) {
    presetsBox.addEventListener('click', (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('.js-rlab-preset') : null;
      if (!btn || !interactive) return;
      targetUrl = btn.getAttribute('data-url') || targetUrl;
      if (urlInput) urlInput.value = targetUrl;
      if (labMode === 'live') runLiveMeasure();
      else renderSimulation();
      emitState();
    });
  }

  modeBtns.forEach((b) => b.addEventListener('click', onModeClick));
  if (runBtn) runBtn.addEventListener('click', onRunClick);
  toggleBtns.forEach((b) => b.addEventListener('click', onToggleClick));
  if (urlInput) {
    urlInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        if (ev.isComposing || ev.keyCode === 229) return;
        onRunClick();
      }
    });
  }

  renderModeUI(false);
  renderSimulation();

  return {
    applyRemoteState(state) {
      if (!state || typeof state !== 'object') return;
      if (state.labMode === 'live' || state.labMode === 'sim') {
        labMode = state.labMode;
        renderModeUI(false);
      }
      if (typeof state.targetUrl === 'string') {
        targetUrl = state.targetUrl;
        if (urlInput) urlInput.value = targetUrl;
      }
      if (typeof state.dnsCacheOn === 'boolean') dnsCacheOn = state.dnsCacheOn;
      if (typeof state.serverNearOn === 'boolean') serverNearOn = state.serverNearOn;
      if (typeof state.dbFastOn === 'boolean') dbFastOn = state.dbFastOn;
      if (labMode === 'live') runLiveMeasure();
      else renderSimulation();
    },
    setInteractive(enabled) {
      interactive = Boolean(enabled);
      if (urlInput) urlInput.disabled = !interactive;
      if (runBtn) runBtn.disabled = !interactive;
      modeBtns.forEach((b) => { b.disabled = !interactive; });
      toggleBtns.forEach((b) => { b.disabled = !interactive; });
      if (presetsBox) {
        presetsBox.querySelectorAll('.js-rlab-preset').forEach((b) => { b.disabled = !interactive; });
      }
    },
    destroy() {
      isDestroyed = true;
      activeReqId += 1;
    }
  };
}
