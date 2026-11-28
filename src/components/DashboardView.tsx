import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Plus,
} from 'lucide-react';
import {
  Assignment,
  NavTab,
  NotificationPreferences,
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

interface DashboardViewProps {
  assignments: Assignment[];
  subjects: Subject[];
  profile: StudentProfile;
  notifications: NotificationPreferences;
  onToggleComplete: (id: string) => void;
  onAddAssignment: () => void;
  onEditAssignment: (assignment: Assignment) => void;
  onNavigate: (tab: NavTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  assignments,
  subjects,
  profile,
  notifications,
  onToggleComplete,
  onAddAssignment,
  onEditAssignment,
  onNavigate,
}) => {
  const now = new Date();
  const todayStr = toLocalDateString(now);
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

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

  const weekDays = useMemo(() => getCurrentWeekDays(now), [todayStr]);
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
      return a.dueDate >= todayStr && a.dueDate <= toLocalDateString(new Date(now.getTime() + 2 * 86400000));
    }).length;
  }, [assignments, todayStr]);

  const displayName = profile.name.trim() || 'Student';

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-[#24304D] bg-white dark:bg-gradient-to-br dark:from-[#141D36] dark:via-[#121930] dark:to-[#1B1738] p-6 sm:p-7 shadow-sm">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-violet-600 dark:text-violet-300 font-mono-nums">
              {formatReadableDate(now)}
            </p>
            <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Good morning, {displayName}!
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

          <button
            type="button"
            onClick={onAddAssignment}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span>New Assignment</span>
          </button>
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

                    <div className="shrink-0 text-right">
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
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Weekly Study Overview */}
        <section className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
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
  );
};
