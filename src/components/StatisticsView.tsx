import React, { useMemo } from 'react';
import { Assignment, Priority, Subject } from '../types/planner';
import { getCurrentWeekDays, toLocalDateString } from '../utils/dateUtils';

interface StatisticsViewProps {
  assignments: Assignment[];
  subjects: Subject[];
  dailyGoalHours: number;
}

export const StatisticsView: React.FC<StatisticsViewProps> = ({
  assignments,
  subjects,
  dailyGoalHours,
}) => {
  const todayStr = toLocalDateString(new Date());
  const weekDays = useMemo(() => getCurrentWeekDays(new Date()), [todayStr]);
  const weekDateSet = useMemo(() => new Set(weekDays.map((d) => d.dateStr)), [weekDays]);

  const metrics = useMemo(() => {
    const total = assignments.length;
    const completed = assignments.filter((a) => a.completed).length;
    const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);

    const completedThisWeek = assignments.filter((a) => {
      if (!a.completed) return false;
      if (a.completedAt) {
        const completedDate = toLocalDateString(new Date(a.completedAt));
        if (weekDateSet.has(completedDate)) return true;
      }
      return weekDateSet.has(a.dueDate);
    }).length;

    return { total, completed, completionRate, completedThisWeek };
  }, [assignments, weekDateSet]);

  const weeklyChartData = useMemo(() => {
    const rows = weekDays.map((day) => {
      const completedOnDay = assignments.filter((a) => {
        if (!a.completed) return false;
        if (a.completedAt) {
          return toLocalDateString(new Date(a.completedAt)) === day.dateStr;
        }
        return a.dueDate === day.dateStr;
      }).length;
      const dueOnDay = assignments.filter((a) => a.dueDate === day.dateStr).length;
      return {
        ...day,
        completedCount: completedOnDay,
        dueCount: dueOnDay,
      };
    });
    const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.completedCount, r.dueCount)));
    return { rows, maxVal };
  }, [assignments, weekDays]);

  const subjectProgress = useMemo(() => {
    return subjects.map((subject) => {
      const items = assignments.filter((a) => a.subjectId === subject.id);
      const completed = items.filter((a) => a.completed).length;
      const pending = items.length - completed;
      const pct = items.length === 0 ? 0 : Math.round((completed / items.length) * 100);
      return { subject, total: items.length, completed, pending, pct };
    });
  }, [assignments, subjects]);

  const priorityBreakdown = useMemo(() => {
    return [Priority.High, Priority.Medium, Priority.Low].map((level) => {
      const items = assignments.filter((a) => a.priority === level);
      const completed = items.filter((a) => a.completed).length;
      return { level, total: items.length, completed, pending: items.length - completed };
    });
  }, [assignments]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Study Statistics
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Track completion rates, weekly momentum, and course-by-course progress.
        </p>
      </section>

      {/* Primary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Tasks Completed
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-nums">
            {metrics.completed}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            Out of {metrics.total} total tasks
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completion Rate
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-violet-600 dark:text-violet-400 font-mono-nums">
            {metrics.completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Overall assignment progress
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completed This Week
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white font-mono-nums">
            {metrics.completedThisWeek}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Monday through Sunday
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Daily Study Target
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white font-mono-nums">
            {dailyGoalHours}h
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configured in Settings
          </p>
        </div>
      </section>

      {/* Visual Progress Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Weekly Completion Visual Chart */}
        <section className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Weekly Activity Chart
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tasks completed vs. scheduled deadlines across the week
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-violet-600" aria-hidden="true" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-300 dark:bg-[#31416B]" aria-hidden="true" />
                Due
              </span>
            </div>
          </div>

          <div className="mt-6">
            <svg
              viewBox="0 0 560 220"
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Weekly assignment completion and due date bar chart"
            >
              {/* Subtle horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                const y = 175 - step * 145;
                return (
                  <line
                    key={step}
                    x1="24"
                    y1={y}
                    x2="544"
                    y2={y}
                    className="stroke-slate-200 dark:stroke-[#1E2945]"
                    strokeWidth="1"
                  />
                );
              })}

              {weeklyChartData.rows.map((row, idx) => {
                const groupX = 44 + idx * 72;
                const dueHeight = Math.round((row.dueCount / weeklyChartData.maxVal) * 135);
                const compHeight = Math.round((row.completedCount / weeklyChartData.maxVal) * 135);

                return (
                  <g key={row.dateStr}>
                    {/* Due bar */}
                    <rect
                      x={groupX}
                      y={175 - Math.max(4, dueHeight)}
                      width="18"
                      height={Math.max(4, dueHeight)}
                      rx="4"
                      className="fill-indigo-200 dark:fill-[#2C3A62]"
                    />
                    {/* Completed bar */}
                    <rect
                      x={groupX + 22}
                      y={175 - Math.max(4, compHeight)}
                      width="18"
                      height={Math.max(4, compHeight)}
                      rx="4"
                      className="fill-violet-600 dark:fill-violet-500"
                    />
                    {/* Value labels */}
                    <text
                      x={groupX + 9}
                      y={168 - Math.max(4, dueHeight)}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                    >
                      {row.dueCount}
                    </text>
                    <text
                      x={groupX + 31}
                      y={168 - Math.max(4, compHeight)}
                      textAnchor="middle"
                      className="fill-violet-600 dark:fill-violet-300 text-[10px] font-mono font-semibold"
                    >
                      {row.completedCount}
                    </text>
                    {/* Day label */}
                    <text
                      x={groupX + 20}
                      y="198"
                      textAnchor="middle"
                      className={`text-[12px] font-medium ${
                        row.isToday
                          ? 'fill-violet-600 dark:fill-violet-400 font-bold'
                          : 'fill-slate-600 dark:fill-slate-300'
                      }`}
                    >
                      {row.shortDay}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Priority & Completion Ring */}
        <section className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Completion Ring
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Overall progress & priority distribution
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  strokeWidth="10"
                  className="stroke-slate-100 dark:stroke-[#1C2642]"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 40}
                  strokeDashoffset={
                    2 * Math.PI * 40 * (1 - metrics.completionRate / 100)
                  }
                  className="stroke-violet-600 dark:stroke-violet-500 transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl font-bold text-slate-900 dark:text-white font-mono-nums">
                  {metrics.completionRate}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Done
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-3">
              {priorityBreakdown.map((item) => (
                <div key={item.level}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {item.level} Priority
                    </span>
                    <span className="font-mono-nums text-slate-500 dark:text-slate-400">
                      {item.completed}/{item.total}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#0B1020] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.level === Priority.High
                          ? 'bg-red-500'
                          : item.level === Priority.Medium
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${item.total === 0 ? 0 : Math.round((item.completed / item.total) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Subject Progress */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
        <div className="pb-4 border-b border-slate-100 dark:border-[#1E2945]">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Subject Progress
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Completion breakdown across all active subjects
          </p>
        </div>

        {subjectProgress.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No subjects available yet. Add subjects to track course progress.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
            {subjectProgress.map(({ subject, total, completed, pending, pct }) => (
              <div key={subject.id}>
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                      aria-hidden="true"
                    />
                    {subject.name}
                  </span>
                  <span className="font-mono-nums text-xs text-slate-500 dark:text-slate-400">
                    {completed}/{total} completed · {pending} pending ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0B1020]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: subject.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
