import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { isValidCalendarDateString } from '../constants/gradeLevels';
import { Assignment, Priority, Subject } from '../types/planner';
import { toLocalDateString } from '../utils/dateUtils';

interface AssignmentModalProps {
  open: boolean;
  subjects: Subject[];
  existingAssignments?: Assignment[];
  initialAssignment: Assignment | null;
  defaultDueDate?: string;
  defaultSubjectId?: string;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    title: string;
    subjectId: string;
    description: string;
    dueDate: string;
    priority: Priority;
  }) => void;
  onOpenSubjectsPage?: () => void;
}

export const AssignmentModal: React.FC<AssignmentModalProps> = ({
  open,
  subjects,
  existingAssignments = [],
  initialAssignment,
  defaultDueDate,
  defaultSubjectId,
  onClose,
  onSave,
  onOpenSubjectsPage,
}) => {
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<Priority>(Priority.Medium);
  const [errors, setErrors] = useState<{
    title?: string;
    subjectId?: string;
    dueDate?: string;
  }>({});

  useEffect(() => {
    if (!open) return;
    if (initialAssignment) {
      setTitle(initialAssignment.title);
      setSubjectId(initialAssignment.subjectId);
      setDescription(initialAssignment.description);
      setDueDate(initialAssignment.dueDate);
      setPriority(initialAssignment.priority);
    } else {
      setTitle('');
      setSubjectId(defaultSubjectId || subjects[0]?.id || '');
      setDescription('');
      setDueDate(defaultDueDate || toLocalDateString(new Date()));
      setPriority(Priority.Medium);
    }
    setErrors({});
  }, [open, initialAssignment, defaultDueDate, defaultSubjectId, subjects]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const validateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { title?: string; subjectId?: string; dueDate?: string } = {};
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      nextErrors.title = 'Please enter an assignment title.';
    } else if (trimmedTitle.length < 2 || trimmedTitle.length > 120) {
      nextErrors.title = 'Title must be between 2 and 120 characters.';
    } else if (!/[A-Za-z0-9]/.test(trimmedTitle)) {
      nextErrors.title = 'Title must include letters or numbers.';
    } else if (
      existingAssignments.some(
        (a) =>
          a.id !== initialAssignment?.id &&
          !a.completed &&
          a.subjectId === subjectId &&
          a.dueDate === dueDate &&
          a.title.trim().toLowerCase() === trimmedTitle.toLowerCase()
      )
    ) {
      nextErrors.title =
        'An active assignment with this exact title and due date already exists.';
    }

    if (!subjectId || (subjects.length > 0 && !subjects.some((s) => s.id === subjectId))) {
      nextErrors.subjectId = 'Please choose a valid subject.';
    }

    if (!dueDate) {
      nextErrors.dueDate = 'Please select a due date.';
    } else if (!isValidCalendarDateString(dueDate)) {
      nextErrors.dueDate = 'Please select a valid calendar date.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      id: initialAssignment?.id,
      title: trimmedTitle,
      subjectId,
      description: description.trim().slice(0, 1500),
      dueDate,
      priority,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assignment-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#24304D] bg-white dark:bg-[#11182C] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-[#1E2945] pb-4">
          <div>
            <h2
              id="assignment-modal-title"
              className="text-xl font-bold text-slate-900 dark:text-white"
            >
              {initialAssignment ? 'Edit Assignment' : 'New Assignment'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {initialAssignment
                ? 'Update task details, deadline, or priority.'
                : 'Add homework, projects, or upcoming exams to your planner.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assignment modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1A2440] dark:hover:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={validateAndSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="assignment-title"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Assignment Title <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] font-mono-nums text-slate-400">
                {title.length}/120
              </span>
            </div>
            <input
              id="assignment-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g., Calculus Problem Set 5"
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
            {errors.title && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                {errors.title}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="assignment-subject"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Subject <span className="text-red-500">*</span>
              </label>
              {subjects.length > 0 ? (
                <select
                  id="assignment-subject"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    if (errors.subjectId) {
                      setErrors((prev) => ({ ...prev, subjectId: undefined }));
                    }
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  <option value="">Select a subject</option>
                  {subjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl border border-amber-300/60 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                  No subjects available yet.{' '}
                  {onOpenSubjectsPage && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSubjectsPage();
                      }}
                      className="font-semibold underline hover:text-amber-900 dark:hover:text-amber-200"
                    >
                      Create a subject first
                    </button>
                  )}
                </div>
              )}
              {errors.subjectId && (
                <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.subjectId}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="assignment-due-date"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Due Date <span className="text-red-500">*</span>
              </label>
              <input
                id="assignment-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  if (errors.dueDate) setErrors((prev) => ({ ...prev, dueDate: undefined }));
                }}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white font-mono-nums focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
              {errors.dueDate && (
                <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.dueDate}
                </p>
              )}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Priority
            </span>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 dark:bg-[#0B1020] p-1 border border-slate-200 dark:border-[#24304D]">
              {[Priority.Low, Priority.Medium, Priority.High].map((level) => {
                const active = priority === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-sm font-medium transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                      active
                        ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="assignment-description"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Description <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <span className="text-[11px] font-mono-nums text-slate-400">
                {description.length}/1500
              </span>
            </div>
            <textarea
              id="assignment-description"
              rows={3}
              maxLength={1500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Chapters to review, rubric notes, or submission instructions..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-[#1E2945]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2B4B] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {initialAssignment ? 'Save Changes' : 'Add Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
