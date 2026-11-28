import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Assignment, Subject } from '../types/planner';
import {
  formatFullDate,
  getMonthCalendarCells,
  isAssignmentOverdue,
  toLocalDateString,
} from '../utils/dateUtils';

interface CalendarViewProps {
  assignments: Assignment[];
  subjects: Subject[];
  onToggleComplete: (id: string) => void;
  onAddAssignmentOnDate: (dateStr: string) => void;
  onEditAssignment: (assignment: Assignment) => void;
  onDeleteAssignment: (assignment: Assignment) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  assignments,
  subjects,
  onToggleComplete,
  onAddAssignmentOnDate,
  onEditAssignment,
  onDeleteAssignment,
}) => {
  const now = new Date();
  const todayStr = toLocalDateString(now);

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const assignmentsByDate = useMemo(() => {
    const map = new Map<string, Assignment[]>();
    for (const item of assignments) {
      const list = map.get(item.dueDate) || [];
      list.push(item);
      map.set(item.dueDate, list);
    }
    return map;
  }, [assignments]);

  const calendarCells = useMemo(
    () => getMonthCalendarCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthTitle = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const selectedDayTasks = useMemo(() => {
    return (assignmentsByDate.get(selectedDate) || []).slice().sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return a.title.localeCompare(b.title);
    });
  }, [assignmentsByDate, selectedDate]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDate(toLocalDateString(d));
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select any date to inspect due assignments or schedule new deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2B4B] transition-colors whitespace-nowrap"
          >
            Today
          </button>
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] p-1">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#222F52]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap min-w-[132px] text-center">
              {monthTitle}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#222F52]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar Grid */}
        <section className="xl:col-span-8 rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-4 sm:p-6">
          <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2 text-xs font-semibold text-slate-500 dark:text-slate-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              const dayTasks = assignmentsByDate.get(cell.dateStr) || [];
              const pendingTasks = dayTasks.filter((t) => !t.completed);
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;
              const hasDeadlines = dayTasks.length > 0;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  aria-label={`${formatFullDate(cell.dateStr)}, ${dayTasks.length} assignments`}
                  className={`min-h-[68px] sm:min-h-[82px] flex flex-col items-start justify-between rounded-xl border p-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    isSelected
                      ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-600/20 shadow-xs'
                      : hasDeadlines
                      ? 'border-slate-200 dark:border-[#283558] bg-slate-50/60 dark:bg-[#151E37] hover:border-violet-400/60'
                      : 'border-slate-100 dark:border-[#1B243E] hover:bg-slate-50 dark:hover:bg-[#141C33]'
                  } ${!cell.inCurrentMonth ? 'opacity-40' : ''}`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-mono-nums font-semibold ${
                        isToday
                          ? 'bg-violet-600 text-white'
                          : isSelected
                          ? 'text-violet-700 dark:text-violet-300'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cell.day}
                    </span>

                    {pendingTasks.length > 0 && (
                      <span className="text-[11px] font-mono-nums font-semibold text-violet-600 dark:text-violet-300">
                        {pendingTasks.length}
                      </span>
                    )}
                  </div>

                  {dayTasks.length > 0 && (
                    <div className="mt-1.5 flex w-full flex-wrap items-center gap-1">
                      {dayTasks.slice(0, 4).map((task) => {
                        const subj = subjectMap.get(task.subjectId);
                        return (
                          <span
                            key={task.id}
                            className={`h-1.5 flex-1 min-w-[6px] max-w-[18px] rounded-full ${
                              task.completed ? 'opacity-35' : ''
                            }`}
                            style={{ backgroundColor: subj?.color || '#8B5CF6' }}
                          />
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Details */}
        <section className="xl:col-span-4 rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
            <div>
              <p className="text-xs font-medium text-violet-600 dark:text-violet-400">
                Selected Date
              </p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                {formatFullDate(selectedDate)}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onAddAssignmentOnDate(selectedDate)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>

          {selectedDayTasks.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No deadlines on this date
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Click &ldquo;Add&rdquo; above to schedule an assignment for this day.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1D2742] mt-2">
              {selectedDayTasks.map((task) => {
                const subj = subjectMap.get(task.subjectId);
                const overdue = isAssignmentOverdue(task, todayStr);
                return (
                  <li key={task.id} className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(task.id)}
                          aria-label={`Toggle "${task.title}" completion`}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            task.completed
                              ? 'border-violet-600 bg-violet-600 text-white'
                              : 'border-slate-300 dark:border-[#394A74] hover:border-violet-500'
                          }`}
                        >
                          {task.completed && <Check className="h-3.5 w-3.5" />}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold ${
                              task.completed
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            <span
                              className="inline-block h-2 w-2 rounded-full mr-1.5"
                              style={{ backgroundColor: subj?.color || '#8B5CF6' }}
                              aria-hidden="true"
                            />
                            {subj?.name || 'General'} · {task.priority} priority
                            {overdue ? ' · Overdue' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditAssignment(task)}
                          aria-label={`Edit "${task.title}"`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1B2544] dark:hover:text-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAssignment(task)}
                          aria-label={`Delete "${task.title}"`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {task.description && (
                      <p className="pl-7 text-xs text-slate-500 dark:text-slate-400">
                        {task.description}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
