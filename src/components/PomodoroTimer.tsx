import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export type PomodoroStatus = 'idle' | 'running' | 'paused' | 'completed';

const PRESET_MINUTES = [15, 25, 45, 60] as const;

function playCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.18 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.48);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore audio playback errors when browser audio is restricted
  }
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface PomodoroTimerState {
  durationMinutes: number;
  remainingSeconds: number;
  status: PomodoroStatus;
  soundEnabled: boolean;
  completedSessions: number;
  setDuration: (minutes: number) => void;
  start: () => void;
  restartSession: () => void;
  pause: () => void;
  reset: () => void;
  dismissAlert: () => void;
  toggleSound: () => void;
}

export function usePomodoroTimer(defaultMinutes = 25): PomodoroTimerState {
  const [durationMinutes, setDurationMinutes] = useState(defaultMinutes);
  const [remainingSeconds, setRemainingSeconds] = useState(defaultMinutes * 60);
  const [status, setStatus] = useState<PomodoroStatus>('idle');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [completedSessions, setCompletedSessions] = useState(0);

  const endTimeMsRef = useRef<number | null>(null);
  const remainingSecondsRef = useRef(remainingSeconds);
  const soundEnabledRef = useRef(soundEnabled);
  const baseTitleRef = useRef<string | null>(null);

  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds;
  }, [remainingSeconds]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (baseTitleRef.current === null) {
      baseTitleRef.current = document.title;
    }
    return () => {
      if (baseTitleRef.current) {
        document.title = baseTitleRef.current;
      }
    };
  }, []);

  useEffect(() => {
    if (!baseTitleRef.current) return;
    if (status === 'running') {
      document.title = `${formatCountdown(remainingSeconds)} · Focus · StudyFlow`;
    } else if (status === 'completed') {
      document.title = `Session Complete! · StudyFlow`;
    } else {
      document.title = baseTitleRef.current;
    }
  }, [status, remainingSeconds]);

  useEffect(() => {
    if (status !== 'running') {
      endTimeMsRef.current = null;
      return;
    }

    endTimeMsRef.current = Date.now() + remainingSecondsRef.current * 1000;

    const tick = () => {
      if (endTimeMsRef.current === null) return;
      const secsLeft = Math.max(
        0,
        Math.ceil((endTimeMsRef.current - Date.now()) / 1000)
      );
      setRemainingSeconds(secsLeft);

      if (secsLeft <= 0) {
        endTimeMsRef.current = null;
        setStatus('completed');
        setCompletedSessions((prev) => prev + 1);
        if (soundEnabledRef.current) {
          playCompletionChime();
        }
      }
    };

    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [status]);

  const setDuration = useCallback((minutes: number) => {
    const clamped = Math.max(1, Math.min(180, Math.round(minutes)));
    setDurationMinutes(clamped);
    setRemainingSeconds(clamped * 60);
    remainingSecondsRef.current = clamped * 60;
    setStatus('idle');
  }, []);

  const start = useCallback(() => {
    setRemainingSeconds((prev) => {
      const next = prev <= 0 ? durationMinutes * 60 : prev;
      remainingSecondsRef.current = next;
      return next;
    });
    setStatus('running');
  }, [durationMinutes]);

  const restartSession = useCallback(() => {
    const next = durationMinutes * 60;
    remainingSecondsRef.current = next;
    setRemainingSeconds(next);
    setStatus('running');
  }, [durationMinutes]);

  const pause = useCallback(() => {
    if (endTimeMsRef.current !== null) {
      const secsLeft = Math.max(
        0,
        Math.ceil((endTimeMsRef.current - Date.now()) / 1000)
      );
      remainingSecondsRef.current = secsLeft;
      setRemainingSeconds(secsLeft);
    }
    setStatus('paused');
  }, []);

  const reset = useCallback(() => {
    const next = durationMinutes * 60;
    remainingSecondsRef.current = next;
    setRemainingSeconds(next);
    setStatus('idle');
  }, [durationMinutes]);

  const dismissAlert = useCallback(() => {
    const next = durationMinutes * 60;
    remainingSecondsRef.current = next;
    setRemainingSeconds(next);
    setStatus('idle');
  }, [durationMinutes]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev);
  }, []);

  return {
    durationMinutes,
    remainingSeconds,
    status,
    soundEnabled,
    completedSessions,
    setDuration,
    start,
    restartSession,
    pause,
    reset,
    dismissAlert,
    toggleSound,
  };
}

interface PomodoroTimerProps {
  timer: PomodoroTimerState;
  compact?: boolean;
}

export const PomodoroTimer: React.FC<PomodoroTimerProps> = ({
  timer,
  compact = false,
}) => {
  const {
    durationMinutes,
    remainingSeconds,
    status,
    soundEnabled,
    completedSessions,
    setDuration,
    start,
    restartSession,
    pause,
    reset,
    dismissAlert,
    toggleSound,
  } = timer;

  const [customInput, setCustomInput] = useState(String(durationMinutes));

  useEffect(() => {
    setCustomInput(String(durationMinutes));
  }, [durationMinutes]);

  const totalSeconds = durationMinutes * 60;
  const elapsedPct =
    totalSeconds === 0
      ? 0
      : Math.min(100, Math.max(0, Math.round(((totalSeconds - remainingSeconds) / totalSeconds) * 100)));

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customInput);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setCustomInput(String(durationMinutes));
      return;
    }
    setDuration(parsed);
  };

  if (compact) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#243254] bg-slate-50 dark:bg-[#0B1124] p-3.5">
        {status === 'completed' && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
          >
            <div className="flex items-center gap-2 font-semibold">
              <BellRing className="h-4 w-4 shrink-0" />
              <span>
                {durationMinutes}-minute focus session complete! Great sustained work.
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={restartSession}
                className="rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors"
              >
                Start Another
              </button>
              <button
                type="button"
                onClick={dismissAlert}
                aria-label="Dismiss session complete alert"
                className="rounded-md p-1 hover:bg-emerald-500/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600/15 text-violet-600 dark:text-violet-300">
              <Timer className="h-4 w-4" />
            </div>
            <div>
              <p className="font-mono-nums text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                {formatCountdown(remainingSeconds)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono-nums">
                Pomodoro · {durationMinutes}m goal
                {completedSessions > 0 ? ` · ${completedSessions} done` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {status !== 'running' &&
              PRESET_MINUTES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDuration(mins)}
                  className={`min-h-[30px] rounded-lg px-2 py-1 text-[11px] font-semibold font-mono-nums transition-colors ${
                    durationMinutes === mins
                      ? 'bg-violet-600 text-white'
                      : 'bg-white dark:bg-[#151F3A] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#273456]'
                  }`}
                >
                  {mins}m
                </button>
              ))}

            {status === 'running' ? (
              <button
                type="button"
                onClick={pause}
                className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={start}
                className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-violet-600 hover:bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{status === 'paused' ? 'Resume' : 'Start'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={reset}
              aria-label="Reset Pomodoro timer"
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#273456] bg-white dark:bg-[#151F3A] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1C284A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute completion alert sound' : 'Unmute completion alert sound'}
              className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#273456] bg-white dark:bg-[#151F3A] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1C284A]"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Pomodoro Focus Timer"
      className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6"
    >
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-300">
            <Timer className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Pomodoro Focus Timer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
              {completedSessions === 0
                ? 'Set a duration for deep study'
                : `${completedSessions} ${completedSessions === 1 ? 'session' : 'sessions'} completed today`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
          title={soundEnabled ? 'Alert chime enabled' : 'Alert chime muted'}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#273456] bg-slate-50 dark:bg-[#0B1020] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#17203A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Completion Alert Banner */}
      {status === 'completed' && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-emerald-800 dark:text-emerald-200"
        >
          <div className="flex items-start gap-3">
            <BellRing className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">
                Focus session complete!
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
                Nice work staying focused for {durationMinutes}{' '}
                {durationMinutes === 1 ? 'minute' : 'minutes'}. Take a 5-minute break or start another round.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={restartSession}
                  className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start Another</span>
                </button>
                <button
                  type="button"
                  onClick={dismissAlert}
                  className="min-h-[34px] inline-flex items-center rounded-lg border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold hover:bg-emerald-500/15 transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Countdown Readout */}
      <div className="mt-5 text-center">
        <p
          aria-live="off"
          className="font-mono-nums text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white"
        >
          {formatCountdown(remainingSeconds)}
        </p>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          {status === 'running'
            ? 'Session in progress — stay locked in'
            : status === 'paused'
            ? 'Session paused'
            : status === 'completed'
            ? 'Session complete'
            : `${durationMinutes} minute work session ready`}
        </p>

        {/* Session Progress Bar */}
        <div
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0A0F1F] border border-slate-200/70 dark:border-[#222D4A]"
          role="progressbar"
          aria-valuenow={elapsedPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Pomodoro session progress"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all duration-300"
            style={{ width: `${elapsedPct}%` }}
          />
        </div>
      </div>

      {/* Primary Timer Controls */}
      <div className="mt-5 flex items-center justify-center gap-2.5">
        {status === 'running' ? (
          <button
            type="button"
            onClick={pause}
            className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <Pause className="h-4 w-4" />
            <span>Pause</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Play className="h-4 w-4" />
            <span>
              {status === 'paused'
                ? 'Resume'
                : status === 'completed'
                ? 'Restart'
                : 'Start Session'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={reset}
          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] hover:bg-slate-50 dark:hover:bg-[#1E2A4A] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reset</span>
        </button>
      </div>

      {/* Session Duration Presets + Custom Input */}
      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-[#1E2945] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Session Duration
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {status === 'running' ? 'Pause to change' : 'Minutes'}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {PRESET_MINUTES.map((mins) => {
            const active = durationMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                disabled={status === 'running'}
                onClick={() => setDuration(mins)}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-semibold font-mono-nums transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                  active
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] text-slate-700 dark:text-slate-300 hover:border-violet-400/60'
                }`}
              >
                {mins}m
              </button>
            );
          })}
        </div>

        <form onSubmit={handleApplyCustom} className="flex items-center gap-2">
          <label htmlFor="pomodoro-custom-minutes" className="sr-only">
            Custom work session duration in minutes
          </label>
          <input
            id="pomodoro-custom-minutes"
            type="number"
            min={1}
            max={180}
            disabled={status === 'running'}
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Custom mins"
            className="flex-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono-nums disabled:opacity-50 focus:border-violet-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/20"
          />
          <button
            type="submit"
            disabled={status === 'running'}
            className="min-h-[38px] rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] hover:bg-slate-50 dark:hover:bg-[#1E2A4A] disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            Set Duration
          </button>
        </form>
      </div>
    </section>
  );
};
