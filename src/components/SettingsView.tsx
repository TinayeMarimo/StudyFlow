import React, { useEffect, useRef, useState } from 'react';
import { Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import {
  ALL_GRADE_LEVEL_OPTIONS,
  getGradeMeta,
  GRADE_LEVEL_GROUPS,
} from '../constants/gradeLevels';
import { NotificationPreferences, StudentProfile, StudentSettings } from '../types/planner';

interface SettingsViewProps {
  settings: StudentSettings;
  onUpdateTheme: (theme: 'dark' | 'light') => void;
  onUpdateProfile: (profile: StudentProfile) => void;
  onUpdateNotifications: (notifications: NotificationPreferences) => void;
  onRequestClearAll: () => void;
  onRestoreSampleData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateTheme,
  onUpdateProfile,
  onUpdateNotifications,
  onRequestClearAll,
  onRestoreSampleData,
}) => {
  const [name, setName] = useState(settings.profile.name);
  const [gradeOrProgram, setGradeOrProgram] = useState(settings.profile.gradeOrProgram);
  const [school, setSchool] = useState(settings.profile.school);
  const [dailyGoalHours, setDailyGoalHours] = useState(
    String(settings.profile.dailyGoalHours)
  );
  const [profileError, setProfileError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const savedNoticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedNoticeTimerRef.current !== null) {
        window.clearTimeout(savedNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setName(settings.profile.name);
    setGradeOrProgram(settings.profile.gradeOrProgram);
    setSchool(settings.profile.school);
    setDailyGoalHours(String(settings.profile.dailyGoalHours));
  }, [settings.profile]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedGrade = gradeOrProgram.trim();
    const hours = Number(dailyGoalHours);

    if (trimmedName.length < 2 || trimmedName.length > 60 || !/[A-Za-z]/.test(trimmedName)) {
      setProfileError('Display name must be 2–60 characters and include letters.');
      return;
    }
    if (!trimmedGrade) {
      setProfileError('Please select a grade or education level.');
      return;
    }
    if (!Number.isFinite(hours) || hours < 0.5 || hours > 14) {
      setProfileError('Daily study goal must be between 0.5 and 14 hours.');
      return;
    }

    const snappedHours = Math.round(hours * 2) / 2;
    setProfileError('');
    onUpdateProfile({
      name: trimmedName,
      gradeOrProgram: trimmedGrade,
      school: school.trim().slice(0, 120),
      dailyGoalHours: snappedHours,
    });
    setDailyGoalHours(String(snappedHours));
    setSavedNotice(true);
    if (savedNoticeTimerRef.current !== null) {
      window.clearTimeout(savedNoticeTimerRef.current);
    }
    savedNoticeTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedNoticeTimerRef.current = null;
    }, 2500);
  };

  const toggleNotif = (key: keyof NotificationPreferences) => {
    onUpdateNotifications({
      ...settings.notifications,
      [key]: !settings.notifications[key],
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Customize your StudyFlow appearance, student profile, reminders, and local data.
        </p>
      </section>

      {/* Theme Toggle */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Appearance
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Switch between Dark Navy & Purple mode and Light mode.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1020] p-1 border border-slate-200 dark:border-[#222E4B] shrink-0">
            <button
              type="button"
              onClick={() => onUpdateTheme('dark')}
              className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-all whitespace-nowrap ${
                settings.theme === 'dark'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateTheme('light')}
              className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-all whitespace-nowrap ${
                settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>Light</span>
            </button>
          </div>
        </div>
      </section>

      {/* Student Profile */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
        <div className="pb-4 border-b border-slate-100 dark:border-[#1E2945]">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Student Profile
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Personalize your dashboard greeting and study goal.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} noValidate className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-goal"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Daily Study Goal (hours)
              </label>
              <input
                id="profile-goal"
                type="number"
                step="0.5"
                min="0.5"
                max="14"
                value={dailyGoalHours}
                onChange={(e) => setDailyGoalHours(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white font-mono-nums focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-school"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                School or University
              </label>
              <input
                id="profile-school"
                type="text"
                maxLength={120}
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder="e.g., Northbridge Academy"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-program"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Grade / Education Level
              </label>
              <select
                id="profile-program"
                value={
                  ALL_GRADE_LEVEL_OPTIONS.some((o) => o.value === gradeOrProgram)
                    ? gradeOrProgram
                    : '__custom__'
                }
                onChange={(e) => {
                  const chosen = e.target.value;
                  if (chosen === '__custom__') return;
                  setGradeOrProgram(chosen);
                  const meta = getGradeMeta(chosen);
                  setDailyGoalHours(String(meta.defaultDailyGoalHours));
                }}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              >
                {!ALL_GRADE_LEVEL_OPTIONS.some((o) => o.value === gradeOrProgram) &&
                  gradeOrProgram && (
                    <option value="__custom__">{gradeOrProgram}</option>
                  )}
                {GRADE_LEVEL_GROUPS.map((group) => (
                  <optgroup key={group.groupLabel} label={group.groupLabel}>
                    {group.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Calibrates the AI Study Helper, Pomodoro defaults, and recommended study goal.
              </p>
            </div>
          </div>

          {profileError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {profileError}
            </p>
          )}

          <div className="flex items-center gap-4 pt-2">
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-all"
            >
              Save Profile
            </button>
            {savedNotice && (
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Profile updated
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Notification Preferences */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
        <div className="pb-4 border-b border-slate-100 dark:border-[#1E2945]">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Notification Preferences
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Choose which deadline and progress reminders appear in your dashboard.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-[#1D2742]">
          {[
            {
              key: 'deadlineReminders' as const,
              title: 'Upcoming Deadline Reminders',
              desc: 'Highlight assignments due within the next 48 hours on your dashboard.',
            },
            {
              key: 'overdueAlerts' as const,
              title: 'Overdue Task Alerts',
              desc: 'Show priority callouts whenever an assignment passes its due date.',
            },
            {
              key: 'weeklySummary' as const,
              title: 'Weekly Study Digest',
              desc: 'Include weekly completion progress summaries across your overview.',
            },
          ].map((item) => {
            const enabled = settings.notifications[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-4 first:pt-4 last:pb-0"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.title}
                  onClick={() => toggleNotif(item.key)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    enabled
                      ? 'bg-violet-600'
                      : 'bg-slate-200 dark:bg-[#232F4D]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
        <div className="pb-4 border-b border-slate-100 dark:border-[#1E2945]">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Data &amp; Storage
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Your subjects, assignments, and settings are synced securely to your StudyFlow account.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRestoreSampleData}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2B4B] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restore Sample Data</span>
          </button>

          <button
            type="button"
            onClick={onRequestClearAll}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear All Stored Data</span>
          </button>
        </div>
      </section>
    </div>
  );
};
