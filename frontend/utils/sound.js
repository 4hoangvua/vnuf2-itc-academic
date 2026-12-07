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
