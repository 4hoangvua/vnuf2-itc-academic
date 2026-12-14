/**
 * ====================================================================
 * MODULE HIỆU ỨNG ÂM THANH ĐẤU TRƯỜNG & GAMIFICATION (SYNTHESIZER SOUND UTILS)
 * Ban Học Thuật - CLB Tin Học VNUF2
 * 
 * Sử dụng Web Audio API thuần (Zero External MP3 / Zero Assets Dependency).
 * Hoạt động mượt mà offline, không bị trễ mạng và chống lỗi autoplay chính sách trình duyệt.
 * ====================================================================
 */

let audioCtx = null;

/**
 * Khởi tạo hoặc lấy AudioContext an toàn khi có tương tác người dùng
 * @returns {AudioContext|null}
 */
function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Kiểm tra trạng thái bật/tắt âm thanh trong hệ thống
 * @returns {boolean}
 */
export function isSoundEnabled() {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem('bht_sound_enabled') !== 'false';
}

/**
 * Đặt trạng thái bật/tắt âm thanh
 * @param {boolean} enabled
 * @returns {boolean}
 */
export function setSoundEnabled(enabled) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('bht_sound_enabled', enabled ? 'true' : 'false');
  }
  return enabled;
}

/**
 * Đảo trạng thái âm thanh
 * @returns {boolean}
 */
export function toggleSound() {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  return next;
}

/**
 * 1. Tiếng TING - Chuông reo vui tươi khi trả lời đúng / Hoàn thành nhiệm vụ
 */
export function playTing() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    
    // Nốt 1 (G5: 783.99Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(783.99, now);
    gain1.gain.setValueAtTime(0.15, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Nốt 2 (C6: 1046.50Hz) reo sáng lấp lánh sau 80ms
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1046.50, now + 0.08);
    gain2.gain.setValueAtTime(0.2, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.6);
  } catch (err) {
    // Graceful fallback for non-supported browsers
  }
}

/**
 * 2. Tiếng BUZZ - Còi cảnh báo ngắn khi trả lời sai hoặc hết giờ
 */
export function playBuzz() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.28);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * 3. Tiếng TICK - Nhịp gõ đếm ngược (đặc biệt trong 5 giây cuối, tăng dần cao độ 5 -> 1)
 * @param {number|null} [sec=null]
 */
export function playTick(sec = null) {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const parsed = sec === null || sec === undefined ? NaN : Number(sec);
    const hasUrgency = Number.isFinite(parsed) && parsed >= 1 && parsed <= 5;
    const urgencyStep = hasUrgency ? (5 - Math.round(parsed)) : 0; // 0 (5s) -> 4 (1s)

    const startFreq = hasUrgency ? (900 + urgencyStep * 105) : 920;
    const endFreq = hasUrgency ? (460 + urgencyStep * 60) : 450;
    const peakGain = hasUrgency ? (0.12 + urgencyStep * 0.016) : 0.12;
    const dur = hasUrgency && Math.round(parsed) === 1 ? 0.085 : 0.06;

    osc.type = hasUrgency && urgencyStep >= 3 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur * 0.85);

    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * 3b. Nhịp đếm ngược Thổi Nến 25/12 trên Màn Chiếu (2 tầng rõ rệt)
 * - 25s -> 6s: nhịp tích tắc đồng hồ/gỗ đều, gọn
 * - 5s -> 1s: tiếng bíp to, vang và cao dần rõ rệt qua loa hội trường
 * @param {number|null} [sec=null]
 */
export function playBirthdayCountdownTick(sec = null) {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const s = Math.round(Number(sec));
    if (!Number.isFinite(s) || s <= 0) return;

    if (s <= 5) {
      const step = Math.max(0, Math.min(4, 5 - s)); // 0 (5s) -> 4 (1s)
      const freqs = [783.99, 880.0, 987.77, 1174.66, 1318.51];
      const baseFreq = freqs[step];
      const peakGain = 0.28 + step * 0.045;
      const dur = s === 1 ? 0.24 : 0.15;

      const oscMain = ctx.createOscillator();
      const gainMain = ctx.createGain();
      oscMain.type = 'triangle';
      oscMain.frequency.setValueAtTime(baseFreq, now);
      gainMain.gain.setValueAtTime(0.001, now);
      gainMain.gain.linearRampToValueAtTime(peakGain, now + 0.01);
      gainMain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      oscMain.connect(gainMain);
      gainMain.connect(ctx.destination);
      oscMain.start(now);
      oscMain.stop(now + dur + 0.01);

      const oscHarm = ctx.createOscillator();
      const gainHarm = ctx.createGain();
      oscHarm.type = 'sine';
      oscHarm.frequency.setValueAtTime(baseFreq * 2, now);
      gainHarm.gain.setValueAtTime(0.001, now);
      gainHarm.gain.linearRampToValueAtTime(peakGain * 0.42, now + 0.008);
      gainHarm.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
      oscHarm.connect(gainHarm);
      gainHarm.connect(ctx.destination);
      oscHarm.start(now);
      oscHarm.stop(now + dur);
      return;
    }

    // 25s -> 6s: nhịp tích tắc đều đặn, gọn tiếng
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * 4. Tiếng FANFARE - Khúc nhạc khải hoàn chiến thắng vinh danh Podium Top 3
 */
export function playFanfare() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Chuỗi arpeggio C-major: C5 (523Hz), E5 (659Hz), G5 (784Hz), C6 (1046Hz)
    const notes = [
      { freq: 523.25, time: 0.00, dur: 0.15 },
      { freq: 659.25, time: 0.14, dur: 0.15 },
      { freq: 783.99, time: 0.28, dur: 0.20 },
      { freq: 1046.50, time: 0.48, dur: 0.65 }
    ];

    notes.forEach(({ freq, time, dur }) => {
      const start = now + time;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    });
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * 5. Tiếng CHUÔNG LỚP HỌC (Class Bell) - Êm dịu khi bắt đầu câu hỏi mới
 */
export function playClassBell() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const tones = [
      { freq: 659.25, time: 0.0, dur: 0.25 },
      { freq: 880.0, time: 0.14, dur: 0.35 }
    ];
    tones.forEach(({ freq, time, dur }) => {
      const start = now + time;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    });
  } catch (err) { }
}

/**
 * 6. Tiếng GIƠ TAY (Raise Hand) - Nhẹ nhàng khi sinh viên giơ tay phát biểu
 */
export function playRaiseHand() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.11);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  } catch (err) { }
}

/**
 * 7. Tiếng NHẮC NHỞ (Admin Reminder Chime) - Đinh-đong dịu khi Thầy Gấu nhắc lớp / hô giờ
 */
export function playReminderChime() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [587.33, 739.99].forEach((freq, i) => {
      const start = now + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  } catch (err) { }
}

/**
 * 8. Tiếng CLICK MỀM (Soft Click) - Khi chọn đáp án
 */
export function playSoftClick() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  } catch (err) { }
}

/**
 * 9. Tiếng VỖ TAY (Applause) - Tạo âm vỗ tay rộn ràng bằng filtered noise bursts
 */
export function playApplause() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    // 7 tiếng vỗ tay chồng nhẹ với bandpass rộng + gain đủ lớn để nghe rõ trên loa ngoài
    const offsets = [0, 0.055, 0.115, 0.17, 0.24, 0.31, 0.39];
    offsets.forEach((offset, idx) => {
      const start = now + offset;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050 + (idx % 3) * 320, start);
      filter.Q.setValueAtTime(0.85, start);

      const gain = ctx.createGain();
      const peak = (idx === 2 || idx === 4 || idx === 6) ? 0.52 : 0.38;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.105);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(start);
      src.stop(start + 0.11);
    });
  } catch (err) { }
}

/**
 * 10. Tiếng STREAK CHIME - Hợp âm tăng dần khi thí sinh đạt chuỗi đúng >= 2
 * @param {number} [streak=2]
 */
export function playStreakChime(streak = 2) {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const safeStreak = Math.max(2, Math.min(8, Math.floor(Number(streak) || 2)));
    const semitoneShift = Math.pow(2, (safeStreak - 2) / 12);
    // Hợp âm trưởng sáng tăng dần theo chuỗi (C5 - E5 - G5 - C6)
    const notes = [
      { freq: 523.25 * semitoneShift, time: 0.0, dur: 0.16, type: 'sine', vol: 0.13 },
      { freq: 659.25 * semitoneShift, time: 0.075, dur: 0.18, type: 'triangle', vol: 0.15 },
      { freq: 783.99 * semitoneShift, time: 0.15, dur: 0.22, type: 'triangle', vol: 0.16 },
      { freq: 1046.5 * semitoneShift, time: 0.23, dur: 0.34, type: 'sine', vol: 0.18 }
    ];

    notes.forEach(({ freq, time, dur, type, vol }) => {
      const start = now + time;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(vol, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    });
  } catch (err) { }
}

/**
 * 11. Tiếng DRUMROLL - Hồi trống 1.2s tạo kịch tính trước khi công bố Quán Quân Podium
 */
export function playDrumroll() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const hitCount = 18;
    const totalDuration = 1.15;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * 0.055));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    for (let i = 0; i < hitCount; i++) {
      const progress = i / (hitCount - 1);
      // Tăng nhịp nhẹ về cuối (crescendo)
      const offset = Math.pow(progress, 0.92) * totalDuration;
      const start = now + offset;
      const isFinalHit = i === hitCount - 1;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isFinalHit ? 1450 : 920 + (i % 3) * 140, start);
      filter.Q.setValueAtTime(isFinalHit ? 0.7 : 1.35, start);

      const gain = ctx.createGain();
      const peak = isFinalHit ? 0.34 : (0.065 + progress * 0.18);
      const decay = isFinalHit ? 0.095 : 0.048;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, start + decay);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(start);
      src.stop(start + decay + 0.005);

      // Thêm nhịp trầm nhẹ cho trống snare ở các phách chính
      if (i % 2 === 0 || isFinalHit) {
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(isFinalHit ? 210 : 175, start);
        bodyOsc.frequency.exponentialRampToValueAtTime(95, start + 0.045);
        bodyGain.gain.setValueAtTime(isFinalHit ? 0.22 : (0.04 + progress * 0.08), start);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, start + 0.05);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        bodyOsc.start(start);
        bodyOsc.stop(start + 0.052);
      }
    }
  } catch (err) { }
}

/**
 * Helper âm thanh reaction 🔥 (Cháy quá)
 */
function playFireReaction() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 659.25, 880].forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, start + 0.09);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.115);
    });
  } catch (err) { }
}

/**
 * Helper âm thanh reaction 💡 (À há!)
 */
function playAhaReaction() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      const start = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.23);
    });
  } catch (err) { }
}

let lastArenaReactionSoundAt = 0;
const ARENA_REACTION_SOUND_THROTTLE_MS = 1200;

/**
 * 12. Phát âm thanh tương tác Đấu trường (🙋 / 👏 / 🔥 / 💡) có chống dội 1.2s
 * Dùng chung cho cả Member và Admin máy chiếu.
 * @param {string} reaction
 */
export function playArenaReactionSound(reaction) {
  if (!isSoundEnabled()) return;
  const now = Date.now();
  if (now - lastArenaReactionSoundAt < ARENA_REACTION_SOUND_THROTTLE_MS) return;
  lastArenaReactionSoundAt = now;

  if (reaction === '🙋' || reaction === '✋') {
    playRaiseHand();
  } else if (reaction === '🔥') {
    playFireReaction();
  } else if (reaction === '💡') {
    playAhaReaction();
  } else {
    playApplause();
  }
}

// ====================================================================
// 13. BỘ ÂM THANH LỄ SINH NHẬT 25/12 PREMIUM (WEB AUDIO SYNTH ENGINE)
//     - Chuông gió ngũ cung + tiếng bén lửa nhẹ (playCandleChime)
//     - Tiếng gửi thư bay lên (playEnvelopeSend) & mở niêm phong 3D (playEnvelopeOpen)
//     - Tiếng gió thổi 2 lớp chân thực (playWindWhoosh)
//     - Tiếng pháo hoa bắn & nổ bung (playFireworkPop)
//     - Bản phối Happy Birthday 2 vòng Waltz 3/4 (~24s) với Melody + Chords + Bass + Shimmer
// ====================================================================

const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
let lastCandleChimeAt = 0;
let lastFireworkPopAt = 0;
let activeBirthdayAudioEl = null;
let birthdayMelodyTimers = [];
let activeMelodyNodes = [];

function registerMelodyNode(node) {
  if (node) activeMelodyNodes.push(node);
}

/**
 * Chuông gió ngũ cung pha lê + tiếng bén lửa ấm áp khi thắp nến (throttle 110ms)
 * @param {number} [index=0]
 */
export function playCandleChime(index = 0) {
  if (!isSoundEnabled()) return;
  const nowMs = Date.now();
  if (nowMs - lastCandleChimeAt < 110) return;
  lastCandleChimeAt = nowMs;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = PENTATONIC_FREQS[Math.abs(Math.floor(Number(index) || 0)) % PENTATONIC_FREQS.length];

    // Lớp 1: Tiếng bén lửa rất nhẹ (40ms filtered puff)
    const puffLen = Math.max(1, Math.floor(ctx.sampleRate * 0.055));
    const puffBuf = ctx.createBuffer(1, puffLen, ctx.sampleRate);
    const puffData = puffBuf.getChannelData(0);
    for (let i = 0; i < puffLen; i++) {
      puffData[i] = (Math.random() * 2 - 1) * (1 - i / puffLen);
    }
    const puffSrc = ctx.createBufferSource();
    puffSrc.buffer = puffBuf;
    const puffFilter = ctx.createBiquadFilter();
    puffFilter.type = 'bandpass';
    puffFilter.frequency.setValueAtTime(1400, now);
    puffFilter.Q.setValueAtTime(1.1, now);
    const puffGain = ctx.createGain();
    puffGain.gain.setValueAtTime(0.06, now);
    puffGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    puffSrc.connect(puffFilter);
    puffFilter.connect(puffGain);
    puffGain.connect(ctx.destination);
    puffSrc.start(now);
    puffSrc.stop(now + 0.06);

    // Lớp 2: Chuông pha lê ngũ cung + bội âm lấp lánh (Celesta shimmer)
    const layers = [
      { type: 'sine', mult: 1, vol: 0.14, dur: 0.85, delay: 0.01 },
      { type: 'triangle', mult: 2, vol: 0.042, dur: 0.55, delay: 0.01 },
      { type: 'sine', mult: 3, vol: 0.018, dur: 0.35, delay: 0.025 }
    ];
    layers.forEach(({ type, mult, vol, dur, delay }) => {
      const start = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * mult, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(vol, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0006, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  } catch (_) {}
}

/**
 * Tiếng gửi phong bì lời chúc bay lên (paper whoosh + harp sparkle đi lên)
 */
export function playEnvelopeSend() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tiếng gió lướt giấy bay lên
    const dur = 0.22;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.45;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + dur);
    filter.Q.setValueAtTime(1.4, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.09, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);

    // 4 nốt đàn hạc bay lên (C5 - E5 - G5 - D6)
    [523.25, 659.25, 783.99, 1174.66].forEach((freq, idx) => {
      const start = now + 0.04 + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 3 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(idx === 3 ? 0.13 : 0.095, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0006, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  } catch (_) {}
}

/**
 * Tiếng mở phong bì & bóc niêm phong sáp 3D (mềm ấm, sang trọng)
 */
export function playEnvelopeOpen() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tiếng sột soạt mở giấy rất dịu
    const dur = 0.16;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.055, now + 0.03);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Hợp âm Cmaj7 ấm áp trải nhẹ (G4 - B4 - E5 - G5)
    [392.0, 493.88, 659.25, 783.99].forEach((freq, idx) => {
      const start = now + 0.05 + idx * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0006, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.68);
    });
  } catch (_) {}
}

/**
 * Tiếng gió thoảng 2 lớp chân thực khi thổi tắt nến (Low rush + Airy sweep)
 */
export function playWindWhoosh() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 1.05;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }

    // Lớp gió trầm mạnh
    const noiseLow = ctx.createBufferSource();
    noiseLow.buffer = buffer;
    const filterLow = ctx.createBiquadFilter();
    filterLow.type = 'bandpass';
    filterLow.frequency.setValueAtTime(620, now);
    filterLow.frequency.exponentialRampToValueAtTime(150, now + duration);
    filterLow.Q.setValueAtTime(1.1, now);
    const gainLow = ctx.createGain();
    gainLow.gain.setValueAtTime(0.001, now);
    gainLow.gain.linearRampToValueAtTime(0.24, now + 0.16);
    gainLow.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    noiseLow.connect(filterLow);
    filterLow.connect(gainLow);
    gainLow.connect(ctx.destination);
    noiseLow.start(now);
    noiseLow.stop(now + duration + 0.03);

    // Lớp gió rít nhẹ ở dải cao
    const noiseHigh = ctx.createBufferSource();
    noiseHigh.buffer = buffer;
    const filterHigh = ctx.createBiquadFilter();
    filterHigh.type = 'bandpass';
    filterHigh.frequency.setValueAtTime(1850, now);
    filterHigh.frequency.exponentialRampToValueAtTime(680, now + duration * 0.85);
    filterHigh.Q.setValueAtTime(2.6, now);
    const gainHigh = ctx.createGain();
    gainHigh.gain.setValueAtTime(0.001, now);
    gainHigh.gain.linearRampToValueAtTime(0.08, now + 0.12);
    gainHigh.gain.exponentialRampToValueAtTime(0.0008, now + duration * 0.85);
    noiseHigh.connect(filterHigh);
    filterHigh.connect(gainHigh);
    gainHigh.connect(ctx.destination);
    noiseHigh.start(now);
    noiseHigh.stop(now + duration);
  } catch (_) {}
}

/**
 * Tiếng pháo hoa nổ bung lấp lánh (throttle 280ms)
 */
export function playFireworkPop() {
  if (!isSoundEnabled()) return;
  const nowMs = Date.now();
  if (nowMs - lastFireworkPopAt < 280) return;
  lastFireworkPopAt = nowMs;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tiếng bụp trầm (punch)
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(165, now);
    boom.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    boomGain.gain.setValueAtTime(0.22, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    boom.connect(boomGain);
    boomGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.26);

    // Tiếng lách tách hạt sao (crackle)
    const dur = 0.45;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, 1.7);
      data[i] = (Math.random() > 0.72 ? (Math.random() * 2 - 1) : 0) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.18, now + 0.02);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(cGain);
    cGain.connect(ctx.destination);
    src.start(now + 0.02);
    src.stop(now + dur + 0.03);
  } catch (_) {}
}

/**
 * Dừng giai điệu Happy Birthday đang phát (cả Audio element lẫn timer/node Web Audio)
 */
export function stopHappyBirthdayMelody() {
  if (activeBirthdayAudioEl) {
    try {
      activeBirthdayAudioEl.pause();
      activeBirthdayAudioEl.currentTime = 0;
    } catch (_) {}
    activeBirthdayAudioEl = null;
  }
  birthdayMelodyTimers.forEach((t) => clearTimeout(t));
  birthdayMelodyTimers = [];
  activeMelodyNodes.forEach((node) => {
    try {
      if (typeof node.stop === 'function') node.stop();
      if (typeof node.disconnect === 'function') node.disconnect();
    } catch (_) {}
  });
  activeMelodyNodes = [];
}

/**
 * Phát giai điệu Happy Birthday Premium (~24 giây, 2 vòng phối khí Waltz 3/4)
 * Ưu tiên customAudioUrl nếu cấu hình, fallback bản phối Web Audio đa lớp (Music Box + Electric Piano + Bass + Shimmer)
 * @param {string} [customAudioUrl='']
 */
export function playHappyBirthdayMelody(customAudioUrl = '', options = {}) {
  stopHappyBirthdayMelody();
  if (!isSoundEnabled()) return;
  const minDurationSec = Math.max(24, Number(options && options.minDurationSec) || 24);

  const cleanUrl = String(customAudioUrl || '').trim();
  if (cleanUrl && /^https?:\/\//i.test(cleanUrl) && typeof Audio === 'function') {
    try {
      const audio = new Audio(cleanUrl);
      audio.volume = 0.75;
      audio.loop = true;
      activeBirthdayAudioEl = audio;
      const stopTimer = setTimeout(() => {
        if (activeBirthdayAudioEl === audio) stopHappyBirthdayMelody();
      }, minDurationSec * 1000);
      birthdayMelodyTimers.push(stopTimer);
      const playP = audio.play();
      if (playP && typeof playP.catch === 'function') {
        playP.catch(() => {
          if (activeBirthdayAudioEl === audio) {
            activeBirthdayAudioEl = null;
            clearTimeout(stopTimer);
            playHappyBirthdaySynth(minDurationSec);
          }
        });
      }
      return;
    } catch (_) {}
  }

  playHappyBirthdaySynth(minDurationSec);
}

function playSynthTone(ctx, { freq, dur, type = 'triangle', vol = 0.12, attack = 0.018, detune = 0 }) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (detune) osc.detune.setValueAtTime(detune, t);

  gain.gain.setValueAtTime(0.0008, t);
  gain.gain.linearRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0006, t + Math.max(0.16, dur));

  osc.connect(gain);
  gain.connect(ctx.destination);
  registerMelodyNode(osc);
  osc.start(t);
  osc.stop(t + Math.max(0.18, dur) + 0.03);
}

function playHappyBirthdaySynth(minDurationSec = 24) {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // Hợp âm đệm C Major / G7 / F Major
    const CHORDS = {
      C:  [130.81, 261.63, 329.63, 392.00],
      G7: [196.00, 246.94, 293.66, 349.23],
      F:  [174.61, 261.63, 349.23, 440.00],
      Am: [220.00, 261.63, 329.63, 440.00]
    };

    // 25 nốt Happy Birthday To You kèm hợp âm tại các phách nhấn: [freq, durSec, chordKey|null]
    const verse = [
      [392.00, 0.30, null], [392.00, 0.15, null], [440.00, 0.44, 'C'],  [392.00, 0.44, null], [523.25, 0.44, null], [493.88, 0.86, 'G7'],
      [392.00, 0.30, null], [392.00, 0.15, null], [440.00, 0.44, 'G7'], [392.00, 0.44, null], [587.33, 0.44, null], [523.25, 0.86, 'C'],
      [392.00, 0.30, null], [392.00, 0.15, null], [783.99, 0.44, 'C'],  [659.25, 0.44, 'Am'], [523.25, 0.44, 'F'],  [493.88, 0.44, null], [440.00, 0.84, 'F'],
      [698.46, 0.30, null], [698.46, 0.15, null], [659.25, 0.44, 'C'],  [523.25, 0.44, 'G7'], [587.33, 0.44, null], [523.25, 1.05, 'C']
    ];

    let offsetMs = 0;
    const totalRounds = Math.max(2, Math.min(6, Math.ceil((Number(minDurationSec) || 24) / 11.8)));

    // Chạy nhiều vòng tự giãn theo thời lượng Thước phim: Vòng 0 (ấm áp) -> Vòng >= 1 (thêm quãng 8 lấp lánh + arpeggio)
    for (let round = 0; round < totalRounds; round++) {
      const isSparkleRound = round >= 1;
      verse.forEach(([baseFreq, durSec, chordKey]) => {
        const freq = baseFreq;
        const timer = setTimeout(() => {
          if (!isSoundEnabled()) return;
          try {
            const c = getAudioContext();
            if (!c) return;

            // Giai điệu chính (Electric Piano ấm + detune nhẹ tạo độ dày stereo)
            playSynthTone(c, { freq, dur: durSec * 1.35, type: 'triangle', vol: isSparkleRound ? 0.13 : 0.115 });
            playSynthTone(c, { freq, dur: durSec * 1.15, type: 'sine', vol: 0.06, detune: 5 });

            // Từ vòng 2 trở đi thêm tiếng chuông pha lê quãng 8 cao (Music Box shimmer)
            if (isSparkleRound) {
              playSynthTone(c, { freq: freq * 2, dur: durSec * 0.9, type: 'sine', vol: 0.035, attack: 0.008 });
            }

            // Đệm hợp âm Waltz ở các phách chính
            if (chordKey && CHORDS[chordKey]) {
              const notes = CHORDS[chordKey];
              // Nốt bass ấm
              playSynthTone(c, { freq: notes[0], dur: durSec * 2.1, type: 'sine', vol: 0.075, attack: 0.025 });
              // Hợp âm rải nhẹ (arpeggio)
              notes.slice(1).forEach((chFreq, idx) => {
                const subTimer = setTimeout(() => {
                  if (!isSoundEnabled()) return;
                  try {
                    const cc = getAudioContext();
                    if (cc) {
                      playSynthTone(cc, {
                        freq: chFreq,
                        dur: durSec * 1.7,
                        type: 'sine',
                        vol: isSparkleRound ? 0.036 : 0.028,
                        attack: 0.02
                      });
                    }
                  } catch (_) {}
                }, idx * (isSparkleRound ? 35 : 55));
                birthdayMelodyTimers.push(subTimer);
              });
            }
          } catch (_) {}
        }, offsetMs);
        birthdayMelodyTimers.push(timer);
        offsetMs += Math.round(durSec * 1000);
      });

      // Khoảng nghỉ chuyển vòng 420ms + dạo chuông ngắn giữa các vòng
      if (round < totalRounds - 1) {
        const bridgeTimer = setTimeout(() => {
          if (!isSoundEnabled()) return;
          try {
            const c = getAudioContext();
            if (!c) return;
            [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
              const t2 = setTimeout(() => {
                if (isSoundEnabled()) playSynthTone(c, { freq: f, dur: 0.45, type: 'sine', vol: 0.045 });
              }, i * 70);
              birthdayMelodyTimers.push(t2);
            });
          } catch (_) {}
        }, offsetMs);
        birthdayMelodyTimers.push(bridgeTimer);
        offsetMs += 420;
      }
    }

    // Kết thúc hoành tráng bằng hợp âm Cmaj9 ngân vang
    const finaleTimer = setTimeout(() => {
      if (!isSoundEnabled()) return;
      try {
        const c = getAudioContext();
        if (!c) return;
        [261.63, 329.63, 392.0, 493.88, 587.33, 1046.5].forEach((f, i) => {
          const t3 = setTimeout(() => {
            if (isSoundEnabled()) playSynthTone(c, { freq: f, dur: 1.9, type: i % 2 === 0 ? 'sine' : 'triangle', vol: 0.055 });
          }, i * 55);
          birthdayMelodyTimers.push(t3);
        });
      } catch (_) {}
    }, offsetMs + 80);
    birthdayMelodyTimers.push(finaleTimer);
  } catch (_) {}
}
