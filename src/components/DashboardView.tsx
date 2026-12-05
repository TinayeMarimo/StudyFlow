import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bot,
  Calendar,
  Check,
  Clock,
  Lock,
  Minimize2,
  Pencil,
  Plus,
  Target,
  Unlock,
} from 'lucide-react';
import { getGradeMeta } from '../constants/gradeLevels';
import {
  Assignment,
  NavTab,
  NotificationPreferences,
  Priority,
  StudentProfile,
  Subject,
} from '../types/planner';
import {
  formatReadableDate,
  formatShortDate,
  getCurrentWeekDays,
  getRelativeDueLabel,
  isAssignmentOverdue,
  toLocalDateString,
} from '../utils/dateUtils';
import { PomodoroTimer, usePomodoroTimer } from './PomodoroTimer';

type FocusFilter = 'all' | 'urgent' | 'high';

const PRIORITY_RANK: Record<Priority, number> = {
  [Priority.High]: 0,
  [Priority.Medium]: 1,
  [Priority.Low]: 2,
};

interface DashboardViewProps {
  assignments: Assignment[];
  subjects: Subject[];
  profile: StudentProfile;
  notifications: NotificationPreferences;
  focusMode: boolean;
  modalOpen?: boolean;
  onToggleFocusMode: () => void;
  onToggleComplete: (id: string) => void;
  onAddAssignment: () => void;
  onEditAssignment: (assignment: Assignment) => void;
  onNavigate: (tab: NavTab) => void;
  onAskAiHelp: (assignment: Assignment) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  assignments,
  subjects,
  profile,
  notifications,
  focusMode,
  modalOpen = false,
  onToggleFocusMode,
  onToggleComplete,
  onAddAssignment,
  onEditAssignment,
  onNavigate,
  onAskAiHelp,
}) => {
  const now = new Date();
  const todayStr = toLocalDateString(now);
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );
  const gradeMeta = useMemo(
    () => getGradeMeta(profile.gradeOrProgram),
    [profile.gradeOrProgram]
  );
  const pomodoro = usePomodoroTimer(gradeMeta.recommendedPomodoroMinutes);
  const [strictFocusLock, setStrictFocusLock] = useState(true);
  const [confirmEarlyExit, setConfirmEarlyExit] = useState(false);

  const attemptExitFocus = useCallback(() => {
    if (strictFocusLock && pomodoro.status === 'running') {
      setConfirmEarlyExit(true);
      return;
    }
    setConfirmEarlyExit(false);
    onToggleFocusMode();
  }, [strictFocusLock, pomodoro.status, onToggleFocusMode]);

  useEffect(() => {
    if (!focusMode) {
      setConfirmEarlyExit(false);
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || modalOpen) return;
      if (confirmEarlyExit) {
        setConfirmEarlyExit(false);
        return;
      }
      attemptExitFocus();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [focusMode, modalOpen, confirmEarlyExit, attemptExitFocus]);

  const stats = useMemo(() => {
    const total = assignments.length;
    const completed = assignments.filter((a) => a.completed).length;
    const pending = assignments.filter((a) => !a.completed).length;
    const overdue = assignments.filter((a) => isAssignmentOverdue(a, todayStr)).length;
    const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pending, overdue, completionRate };
  }, [assignments, todayStr]);

  const upcomingDeadlines = useMemo(() => {
    return assignments
      .filter((a) => !a.completed)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [assignments]);

  const activeAssignments = useMemo(() => {
    return assignments
      .filter((a) => !a.completed)
      .sort((a, b) => {
        const dateOrder = a.dueDate.localeCompare(b.dueDate);
        if (dateOrder !== 0) return dateOrder;
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      });
  }, [assignments]);

  const [focusFilter, setFocusFilter] = useState<FocusFilter>('all');

  const urgentLimitStr = useMemo(
    () => toLocalDateString(new Date(Date.now() + 2 * 86400000)),
    [todayStr]
  );

  const urgentActiveCount = useMemo(
    () => activeAssignments.filter((a) => a.dueDate <= urgentLimitStr).length,
    [activeAssignments, urgentLimitStr]
  );

  const highPriorityActiveCount = useMemo(
    () => activeAssignments.filter((a) => a.priority === Priority.High).length,
    [activeAssignments]
  );

  const filteredFocusAssignments = useMemo(() => {
    if (focusFilter === 'urgent') {
      return activeAssignments.filter((a) => a.dueDate <= urgentLimitStr);
    }
    if (focusFilter === 'high') {
      return activeAssignments.filter((a) => a.priority === Priority.High);
    }
    return activeAssignments;
  }, [activeAssignments, focusFilter, urgentLimitStr]);

  const weekDays = useMemo(() => getCurrentWeekDays(new Date()), [todayStr]);
  const [selectedWeekDay, setSelectedWeekDay] = useState<string>(todayStr);

  const weeklySummary = useMemo(() => {
    const dayCounts = weekDays.map((day) => {
      const dueTasks = assignments.filter((a) => a.dueDate === day.dateStr);
      const completedTasks = dueTasks.filter((a) => a.completed).length;
      return {
        ...day,
        totalDue: dueTasks.length,
        completedDue: completedTasks,
        tasks: dueTasks,
      };
    });
    const maxCount = Math.max(1, ...dayCounts.map((d) => d.totalDue));
    const weekTotal = dayCounts.reduce((acc, d) => acc + d.totalDue, 0);
    const weekCompleted = dayCounts.reduce((acc, d) => acc + d.completedDue, 0);
    return { dayCounts, maxCount, weekTotal, weekCompleted };
  }, [assignments, weekDays]);

  const selectedDayInfo =
    weeklySummary.dayCounts.find((d) => d.dateStr === selectedWeekDay) ||
    weeklySummary.dayCounts[0];

  const dueSoonCount = useMemo(() => {
    return assignments.filter((a) => {
      if (a.completed) return false;
      return a.dueDate >= todayStr && a.dueDate <= urgentLimitStr;
    }).length;
  }, [assignments, todayStr, urgentLimitStr]);

  const displayName = profile.name.trim() || 'Student';
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <div
        aria-hidden={focusMode}
        className={`space-y-6 transition-all duration-200 ${
          focusMode ? 'blur-md opacity-25 pointer-events-none select-none' : ''
        }`}
      >
        {/* Welcome Banner */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-[#24304D] bg-white dark:bg-gradient-to-br dark:from-[#141D36] dark:via-[#121930] dark:to-[#1B1738] p-6 sm:p-7 shadow-sm">
          <div
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-violet-600 dark:text-violet-300">
                <span className="font-mono-nums">{formatReadableDate(now)}</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span>{gradeMeta.value}</span>
                {profile.school.trim() && (
                  <>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {profile.school.trim()}
                    </span>
                  </>
                )}
              </div>
              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                {greeting}, {displayName}!
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
                {stats.total === 0
                  ? 'Your planner is clear. Add your first assignment to start tracking deadlines and progress.'
                  : stats.overdue > 0 && notifications.overdueAlerts
                  ? `You have ${stats.overdue} overdue ${stats.overdue === 1 ? 'task' : 'tasks'} and ${stats.pending} pending overall. Let’s tackle your top priority first.`
                  : dueSoonCount > 0 && notifications.deadlineReminders
                  ? `You have ${dueSoonCount} ${dueSoonCount === 1 ? 'deadline' : 'deadlines'} arriving in the next 48 hours. Keep up the steady momentum.`
                  : `You’ve completed ${stats.completed} of ${stats.total} assignments. Keep building your study rhythm.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onToggleFocusMode}
                aria-pressed={focusMode}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 dark:border-violet-500/35 bg-violet-50 dark:bg-violet-500/10 hover:bg-violet-100 dark:hover:bg-violet-500/20 px-4 py-2.5 text-sm font-semibold text-violet-700 dark:text-violet-200 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <Target className="h-4 w-4" />
                <span>Focus Mode</span>
              </button>

              <button
                type="button"
                onClick={onAddAssignment}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <Plus className="h-4 w-4" />
                <span>New Assignment</span>
              </button>
            </div>
          </div>

        {/* Overall Completion Progress Bar */}
        <div className="relative mt-6 pt-5 border-t border-slate-100 dark:border-[#232F4D]">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Overall Completion Progress
            </span>
            <span className="font-mono-nums font-semibold text-violet-700 dark:text-violet-300">
              {stats.completionRate}% ({stats.completed}/{stats.total})
            </span>
          </div>
          <div
            className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0A0F1F] border border-slate-200/70 dark:border-[#222D4A]"
            role="progressbar"
            aria-valuenow={stats.completionRate}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Overall assignment completion percentage"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-500 transition-all duration-300"
              style={{ width: `${stats.completionRate}%` }}
            />
          </div>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Assignment summary">
        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Assignments
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white font-mono-nums">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Tasks
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-amber-600 dark:text-amber-400 font-mono-nums">
            {stats.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {dueSoonCount} due within 48h
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completed
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-nums">
            {stats.completed}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.completionRate}% completion rate
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Overdue
          </p>
          <p
            className={`mt-2 font-display text-3xl font-bold font-mono-nums ${
              stats.overdue > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {stats.overdue}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.overdue > 0 ? 'Needs immediate review' : 'All caught up'}
          </p>
        </div>
      </section>

      {/* Main Content Split: Upcoming Deadlines & Weekly Study Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Upcoming Deadlines */}
        <section className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Upcoming Deadlines
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Next pending tasks ordered by due date
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(NavTab.Assignments)}
              className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-lg px-2"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No upcoming deadlines
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                You have completed all current assignments or haven&apos;t added any yet.
              </p>
              <button
                type="button"
                onClick={onAddAssignment}
                className="mt-4 min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Add Assignment</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1D2742]">
              {upcomingDeadlines.map((item) => {
                const subject = subjectMap.get(item.subjectId);
                const dueInfo = getRelativeDueLabel(item.dueDate, item.completed);
                return (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-3.5 first:pt-4 last:pb-0"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleComplete(item.id)}
                        aria-label={`Mark "${item.title}" as completed`}
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-slate-300 dark:border-[#364770] hover:border-violet-500 dark:hover:border-violet-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        {item.completed && <Check className="h-3.5 w-3.5 text-violet-500" />}
                      </button>

                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditAssignment(item)}
                          className="text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-300 transition-colors line-clamp-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded"
                        >
                          {item.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: subject?.color || '#8B5CF6' }}
                              aria-hidden="true"
                            />
                            {subject?.name || 'General'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.priority} priority</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-nums">{formatShortDate(item.dueDate)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-1.5 text-right">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                          dueInfo.tone === 'overdue'
                            ? 'text-red-600 dark:text-red-400'
                            : dueInfo.tone === 'soon'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {dueInfo.tone === 'overdue' ? (
                          <AlertCircle className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {dueInfo.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAskAiHelp(item)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline whitespace-nowrap"
                      >
                        <Bot className="h-3 w-3" />
                        <span>Ask AI</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Column: Pomodoro Focus Timer & Weekly Study Overview */}
        <div className="xl:col-span-5 space-y-6">
          <PomodoroTimer timer={pomodoro} />

          {/* Weekly Study Overview */}
          <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Weekly Study Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-nums">
                {weeklySummary.weekCompleted} of {weeklySummary.weekTotal} tasks due this week completed
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(NavTab.Calendar)}
              className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-lg px-2"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Calendar</span>
            </button>
          </div>

          {/* 7-day interactive workload bars */}
          <div className="mt-5 grid grid-cols-7 gap-2 items-end h-36 pt-2">
            {weeklySummary.dayCounts.map((day) => {
              const totalHeightPct =
                day.totalDue === 0 ? 8 : Math.max(20, Math.round((day.totalDue / weeklySummary.maxCount) * 100));
              const doneRatio = day.totalDue === 0 ? 0 : day.completedDue / day.totalDue;
              const isSelected = selectedWeekDay === day.dateStr;

              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => setSelectedWeekDay(day.dateStr)}
                  className={`group flex flex-col items-center justify-end h-full rounded-xl p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    isSelected
                      ? 'bg-violet-500/10 dark:bg-violet-500/15'
                      : 'hover:bg-slate-50 dark:hover:bg-[#17203A]'
                  }`}
                >
                  <span className="text-[11px] font-mono-nums text-slate-500 dark:text-slate-400 mb-1.5">
                    {day.totalDue}
                  </span>
                  <div className="w-full max-w-[26px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-md overflow-hidden transition-all ${
                        day.totalDue === 0
                          ? 'bg-slate-200 dark:bg-[#232F4D]'
                          : 'bg-indigo-200 dark:bg-[#29375C]'
                      }`}
                      style={{ height: `${totalHeightPct}%` }}
                    >
                      {day.totalDue > 0 && (
                        <div
                          className="w-full bg-gradient-to-t from-violet-600 to-purple-500 transition-all"
                          style={{ height: `${Math.round(doneRatio * 100)}%` }}
                        />
                      )}
                    </div>
                  </div>
                  <span
                    className={`mt-2 text-xs font-medium ${
                      day.isToday
                        ? 'text-violet-600 dark:text-violet-400 font-bold'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {day.shortDay}
                  </span>
                  <span className="text-[10px] font-mono-nums text-slate-400 dark:text-slate-500">
                    {day.dayNumber}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Day Tasks */}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-[#1E2945]">
            <div className="flex items-center justify-between text-xs mb-2.5">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {selectedDayInfo.isToday
                  ? 'Scheduled for Today'
                  : `${selectedDayInfo.shortDay}, ${formatShortDate(selectedDayInfo.dateStr)}`}
              </span>
              <span className="font-mono-nums text-slate-500 dark:text-slate-400">
                {selectedDayInfo.tasks.length}{' '}
                {selectedDayInfo.tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            {selectedDayInfo.tasks.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No deadlines scheduled on this day. Use this window for reading or exam prep.
              </p>
            ) : (
              <ul className="space-y-2">
                {selectedDayInfo.tasks.map((task) => {
                  const subj = subjectMap.get(task.subjectId);
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-2 text-xs py-1"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleComplete(task.id)}
                        className="flex items-center gap-2 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            task.completed
                              ? 'border-violet-600 bg-violet-600 text-white'
                              : 'border-slate-300 dark:border-[#394A74]'
                          }`}
                        >
                          {task.completed && <Check className="h-3 w-3" />}
                        </span>
                        <span
                          className={`truncate ${
                            task.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-200 font-medium'
                          }`}
                        >
                          {task.title}
                        </span>
                      </button>
                      <span className="shrink-0 text-slate-500 dark:text-slate-400">
                        {subj?.name || 'General'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
        </div>
      </div>
      </div>

      {/* Focus Mode Distraction-Free Overlay */}
      {focusMode && (
        <div
          role="region"
          aria-label="Focus Mode — Active Assignments"
          className="fixed inset-0 z-40 overflow-y-auto bg-slate-900/35 dark:bg-[#050814]/75 backdrop-blur-md p-4 sm:p-6 lg:p-8 flex items-start sm:items-center justify-center"
        >
          <div className="w-full max-w-3xl my-auto rounded-2xl border border-slate-200 dark:border-[#253252] bg-white/95 dark:bg-[#10172B]/95 shadow-2xl p-5 sm:p-7">
            {/* Focus Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-100 dark:border-[#1F2A47]">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white shadow-sm shadow-violet-600/30">
                  <Target className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Focus Mode
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-nums">
                    {activeAssignments.length}{' '}
                    {activeAssignments.length === 1 ? 'active assignment' : 'active assignments'}{' '}
                    for {displayName}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setStrictFocusLock((prev) => !prev)}
                  aria-pressed={strictFocusLock}
                  title="Require confirmation before exiting Focus Mode while a Pomodoro session is running"
                  className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    strictFocusLock
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-[#273454] bg-white dark:bg-[#151F38] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {strictFocusLock ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                  <span>{strictFocusLock ? 'Strict Lock On' : 'Strict Lock Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={onAddAssignment}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#273454] bg-white dark:bg-[#151F38] hover:bg-slate-50 dark:hover:bg-[#1B2746] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Assignment</span>
                </button>

                <button
                  type="button"
                  onClick={attemptExitFocus}
                  aria-pressed={focusMode}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-violet-600/25 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>Exit Focus</span>
                  <span className="hidden sm:inline text-violet-200/90 font-normal">
                    (Esc)
                  </span>
                </button>
              </div>
            </div>

            {confirmEarlyExit && (
              <div
                role="alertdialog"
                aria-label="Confirm early focus exit"
                className="mt-4 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed font-medium">
                    Strict Focus Lock is active while your Pomodoro timer is running. Stay locked in, or confirm if you must leave early.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmEarlyExit(false)}
                    className="min-h-[34px] rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    Keep Studying
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmEarlyExit(false);
                      onToggleFocusMode();
                    }}
                    className="min-h-[34px] rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/15 whitespace-nowrap"
                  >
                    Leave Anyway
                  </button>
                </div>
              </div>
            )}

            {/* Compact Pomodoro Timer inside Focus Mode */}
            <div className="mt-4">
              <PomodoroTimer timer={pomodoro} compact />
            </div>

            {/* Progress Strip + Quick Filter Tabs */}
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div
                  className="h-2.5 flex-1 max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-[#0A0F1F] border border-slate-200/70 dark:border-[#222D4A]"
                  role="progressbar"
                  aria-valuenow={stats.completionRate}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Overall completion progress"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-500 transition-all duration-300"
                    style={{ width: `${stats.completionRate}%` }}
                  />
                </div>
                <span className="text-xs font-mono-nums font-semibold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                  {stats.completionRate}% ({stats.completed}/{stats.total})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter active assignments">
                <button
                  type="button"
                  onClick={() => setFocusFilter('all')}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    focusFilter === 'all'
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-[#17213B] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1E2B4D]'
                  }`}
                >
                  All Active ({activeAssignments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFocusFilter('urgent')}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    focusFilter === 'urgent'
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-[#17213B] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1E2B4D]'
                  }`}
                >
                  Due Soon ({urgentActiveCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFocusFilter('high')}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    focusFilter === 'high'
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-[#17213B] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1E2B4D]'
                  }`}
                >
                  High Priority ({highPriorityActiveCount})
                </button>
              </div>
            </div>

            {/* Active Assignments List */}
            <div className="mt-5">
              {activeAssignments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#24304D] py-12 px-6 text-center">
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    All active assignments completed
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Nothing pending right now. Exit Focus Mode to review your overview or add a new task.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={onToggleFocusMode}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition-colors"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Return to Dashboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAddAssignment}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#273454] bg-white dark:bg-[#151F38] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2746] transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Assignment</span>
                    </button>
                  </div>
                </div>
              ) : filteredFocusAssignments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#24304D] py-10 px-6 text-center">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    No active assignments match this filter
                  </p>
                  <button
                    type="button"
                    onClick={() => setFocusFilter('all')}
                    className="mt-3 min-h-[36px] inline-flex items-center rounded-lg bg-violet-600 hover:bg-violet-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors"
                  >
                    Show all active ({activeAssignments.length})
                  </button>
                </div>
              ) : (
                <ul className="max-h-[56vh] overflow-y-auto pr-1 divide-y divide-slate-100 dark:divide-[#1D2742]">
                  {filteredFocusAssignments.map((item) => {
                    const subject = subjectMap.get(item.subjectId);
                    const dueInfo = getRelativeDueLabel(item.dueDate, item.completed);
                    return (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-4 py-4 first:pt-2 last:pb-1"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onToggleComplete(item.id)}
                            aria-label={`Mark "${item.title}" as completed`}
                            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-slate-300 dark:border-[#364770] hover:border-violet-500 dark:hover:border-violet-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                          >
                            {item.completed && <Check className="h-3.5 w-3.5 text-violet-500" />}
                          </button>

                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onEditAssignment(item)}
                              className="text-left text-sm sm:text-base font-semibold text-slate-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded"
                            >
                              {item.title}
                            </button>

                            {item.description.trim() && (
                              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                                {item.description}
                              </p>
                            )}

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: subject?.color || '#8B5CF6' }}
                                  aria-hidden="true"
                                />
                                {subject?.name || 'General'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  item.priority === Priority.High
                                    ? 'font-semibold text-rose-600 dark:text-rose-400'
                                    : ''
                                }
                              >
                                {item.priority} priority
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-nums">{formatShortDate(item.dueDate)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col items-end gap-2 text-right">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                              dueInfo.tone === 'overdue'
                                ? 'text-red-600 dark:text-red-400'
                                : dueInfo.tone === 'soon'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {dueInfo.tone === 'overdue' ? (
                              <AlertCircle className="h-3.5 w-3.5" />
                            ) : (
                              <Clock className="h-3.5 w-3.5" />
                            )}
                            {dueInfo.label}
                          </span>

                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onEditAssignment(item)}
                              aria-label={`Edit "${item.title}"`}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onAskAiHelp(item)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline whitespace-nowrap"
                            >
                              <Bot className="h-3 w-3" />
                              <span>Ask AI</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
