let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playGameTone(
  type: 'correct' | 'wrong' | 'win' | 'tap',
  muted: boolean
): void {
  if (muted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scheduleNote = (freq: number, startOffset: number, duration: number, gainPeak = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'wrong' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (type === 'tap') {
      scheduleNote(520, 0, 0.06, 0.04);
    } else if (type === 'correct') {
      scheduleNote(523.25, 0, 0.12, 0.07);
      scheduleNote(659.25, 0.08, 0.16, 0.07);
    } else if (type === 'wrong') {
      scheduleNote(260, 0, 0.14, 0.06);
      scheduleNote(210, 0.09, 0.18, 0.06);
    } else if (type === 'win') {
      scheduleNote(523.25, 0, 0.14, 0.08);
      scheduleNote(659.25, 0.11, 0.14, 0.08);
      scheduleNote(783.99, 0.22, 0.16, 0.08);
      scheduleNote(1046.5, 0.34, 0.3, 0.09);
    }
  } catch {
    // Ignore audio context restrictions cleanly
  }
}
