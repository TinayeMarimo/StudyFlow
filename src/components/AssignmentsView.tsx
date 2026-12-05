import React, { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Assignment,
  AssignmentStatusFilter,
  Priority,
  Subject,
} from '../types/planner';
import {
  formatShortDate,
  getRelativeDueLabel,
  isAssignmentOverdue,
  toLocalDateString,
} from '../utils/dateUtils';

interface AssignmentsViewProps {
  assignments: Assignment[];
  subjects: Subject[];
  onToggleComplete: (id: string) => void;
  onAddAssignment: () => void;
  onEditAssignment: (assignment: Assignment) => void;
  onDeleteAssignment: (assignment: Assignment) => void;
  onAskAiHelp: (assignment: Assignment) => void;
}

export const AssignmentsView: React.FC<AssignmentsViewProps> = ({
  assignments,
  subjects,
  onToggleComplete,
  onAddAssignment,
  onEditAssignment,
  onDeleteAssignment,
  onAskAiHelp,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<AssignmentStatusFilter>(
    AssignmentStatusFilter.All
  );
  const [priorityFilter, setPriorityFilter] = useState<string>('all');

  const todayStr = toLocalDateString(new Date());
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const filteredAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignments
      .filter((item) => {
        if (q) {
          const inTitle = item.title.toLowerCase().includes(q);
          const inDesc = item.description.toLowerCase().includes(q);
          if (!inTitle && !inDesc) return false;
        }
        if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) {
          return false;
        }
        if (priorityFilter !== 'all' && item.priority !== priorityFilter) {
          return false;
        }
        if (statusFilter === AssignmentStatusFilter.Pending) {
          return !item.completed;
        }
        if (statusFilter === AssignmentStatusFilter.Completed) {
          return item.completed;
        }
        if (statusFilter === AssignmentStatusFilter.Overdue) {
          return isAssignmentOverdue(item, todayStr);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [assignments, searchQuery, subjectFilter, priorityFilter, statusFilter, todayStr]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    subjectFilter !== 'all' ||
    statusFilter !== AssignmentStatusFilter.All ||
    priorityFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setSubjectFilter('all');
    setStatusFilter(AssignmentStatusFilter.All);
    setPriorityFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Assignments
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 font-mono-nums">
              Showing {filteredAssignments.length} of {assignments.length}{' '}
              {assignments.length === 1 ? 'assignment' : 'assignments'}
            </p>
          </div>

          <button
            type="button"
            onClick={onAddAssignment}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add Assignment</span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assignments by name..."
              aria-label="Search assignments by name"
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] pl-10 pr-9 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="lg:col-span-3">
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            >
              <option value="all">All Subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            >
              <option value="all">All Priorities</option>
              <option value={Priority.High}>High Priority</option>
              <option value={Priority.Medium}>Medium Priority</option>
              <option value={Priority.Low}>Low Priority</option>
            </select>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0B1020] p-1 border border-slate-200 dark:border-[#222E4B]">
            {[
              { id: AssignmentStatusFilter.All, label: 'All' },
              { id: AssignmentStatusFilter.Pending, label: 'Pending' },
              { id: AssignmentStatusFilter.Completed, label: 'Completed' },
              { id: AssignmentStatusFilter.Overdue, label: 'Overdue' },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[34px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    active
                      ? 'bg-white dark:bg-[#1B2544] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[36px] text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline px-2 whitespace-nowrap"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Assignment List */}
      {filteredAssignments.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {assignments.length === 0
              ? 'No assignments yet'
              : 'No matching assignments found'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {assignments.length === 0
              ? 'Start organizing your semester by adding your first homework task, essay, or exam.'
              : 'Try adjusting your search term or clearing one of the active filters.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2B4B] transition-colors"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddAssignment}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Assignment</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] divide-y divide-slate-100 dark:divide-[#1D2742]">
          {filteredAssignments.map((item) => {
            const subject = subjectMap.get(item.subjectId);
            const dueInfo = getRelativeDueLabel(item.dueDate, item.completed);
            const overdue = isAssignmentOverdue(item, todayStr);

            return (
              <article
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 hover:bg-slate-50/70 dark:hover:bg-[#151E37]/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onToggleComplete(item.id)}
                    aria-label={
                      item.completed
                        ? `Mark "${item.title}" as pending`
                        : `Mark "${item.title}" as completed`
                    }
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                      item.completed
                        ? 'border-violet-600 bg-violet-600 text-white'
                        : 'border-slate-300 dark:border-[#394A74] hover:border-violet-500 dark:hover:border-violet-400'
                    }`}
                  >
                    {item.completed && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <h3
                      className={`text-base font-semibold leading-snug ${
                        item.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.title}
                    </h3>

                    {item.description && (
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.description}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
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
                            ? 'font-medium text-red-600 dark:text-red-400'
                            : item.priority === Priority.Medium
                            ? 'font-medium text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {item.priority} priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono-nums ${
                          overdue
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : dueInfo.tone === 'soon'
                            ? 'font-medium text-amber-600 dark:text-amber-400'
                            : ''
                        }`}
                      >
                        {dueInfo.label} ({formatShortDate(item.dueDate)})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => onAskAiHelp(item)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>Ask AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleComplete(item.id)}
                    className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                      item.completed
                        ? 'border border-slate-200 dark:border-[#293659] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1B2544]'
                        : 'bg-violet-600/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300 hover:bg-violet-600/20'
                    }`}
                  >
                    {item.completed ? 'Reopen' : 'Complete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditAssignment(item)}
                    aria-label={`Edit "${item.title}"`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#263354] text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1B2544] hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAssignment(item)}
                    aria-label={`Delete "${item.title}"`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#263354] text-slate-500 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-500/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
