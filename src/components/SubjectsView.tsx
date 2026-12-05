import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Library, Pencil, Plus, Trash2, X } from 'lucide-react';
import { DEFAULT_SUBJECTS, SUBJECT_COLOR_PRESETS } from '../constants/plannerDefaults';
import { Assignment, Subject } from '../types/planner';
import { formatShortDate, getRelativeDueLabel } from '../utils/dateUtils';
import { TopicTrailHeader } from './TopicTrailHeader';

interface SubjectsViewProps {
  subjects: Subject[];
  assignments: Assignment[];
  onAddSubject: (name: string, color: string) => void;
  onUpdateSubject: (id: string, name: string, color: string) => void;
  onDeleteSubject: (subject: Subject) => void;
  onAddAllStandardSubjects: () => void;
  onToggleComplete: (id: string) => void;
  onAddAssignmentForSubject: (subjectId: string) => void;
  onEditAssignment: (assignment: Assignment) => void;
}

export const SubjectsView: React.FC<SubjectsViewProps> = ({
  subjects,
  assignments,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddAllStandardSubjects,
  onToggleComplete,
  onAddAssignmentForSubject,
  onEditAssignment,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id || ''
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [colorInput, setColorInput] = useState(SUBJECT_COLOR_PRESETS[0]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen]);

  const subjectStats = useMemo(() => {
    return subjects.map((subj) => {
      const tasks = assignments.filter((a) => a.subjectId === subj.id);
      const completed = tasks.filter((a) => a.completed).length;
      const pending = tasks.length - completed;
      const progress = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);
      return { subject: subj, tasks, completed, pending, progress };
    });
  }, [subjects, assignments]);

  const selectedEntry =
    subjectStats.find((entry) => entry.subject.id === selectedSubjectId) ||
    subjectStats[0] ||
    null;

  const openCreateModal = () => {
    setEditingSubject(null);
    setNameInput('');
    setColorInput(
      SUBJECT_COLOR_PRESETS[subjects.length % SUBJECT_COLOR_PRESETS.length]
    );
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (subj: Subject) => {
    setEditingSubject(subj);
    setNameInput(subj.name);
    setColorInput(subj.color);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmitSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFormError('Please enter a subject name.');
      return;
    }
    if (trimmed.length < 2 || trimmed.length > 50 || !/[A-Za-z0-9]/.test(trimmed)) {
      setFormError('Subject name must be 2–50 characters and include letters or numbers.');
      return;
    }
    const duplicate = subjects.some(
      (s) =>
        s.name.toLowerCase() === trimmed.toLowerCase() &&
        s.id !== editingSubject?.id
    );
    if (duplicate) {
      setFormError('A subject with that name already exists.');
      return;
    }

    if (editingSubject) {
      onUpdateSubject(editingSubject.id, trimmed, colorInput);
    } else {
      onAddSubject(trimmed, colorInput);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Subjects
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organize your courses, color-code deadlines, and inspect tasks per subject.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {DEFAULT_SUBJECTS.some(
            (std) =>
              !subjects.some(
                (s) => s.name.toLowerCase() === std.name.toLowerCase()
              )
          ) && (
            <button
              type="button"
              onClick={onAddAllStandardSubjects}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] hover:bg-slate-50 dark:hover:bg-[#1F2B4B] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              <Library className="h-4 w-4 text-violet-500" />
              <span>Add All School Subjects</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add Subject</span>
          </button>
        </div>
      </section>

      {subjects.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
            No subjects added yet
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create subjects like Mathematics, Biology, or History to group your assignments.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 px-5 py-2 text-sm font-semibold text-white transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Create Subject</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Subjects Cards */}
          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {subjectStats.map(({ subject, tasks, completed, pending, progress }) => {
              const isSelected = selectedEntry?.subject.id === subject.id;
              return (
                <div
                  key={subject.id}
                  onClick={() => setSelectedSubjectId(subject.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSubjectId(subject.id);
                    }
                  }}
                  className={`cursor-pointer rounded-2xl border p-5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                    isSelected
                      ? 'border-violet-500 dark:border-violet-500 bg-violet-50/40 dark:bg-[#161F3B] shadow-sm'
                      : 'border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] hover:border-slate-300 dark:hover:border-[#32436B]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: subject.color }}
                        aria-hidden="true"
                      />
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                        {subject.name}
                      </h3>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openEditModal(subject)}
                        aria-label={`Edit ${subject.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#212D4E] dark:hover:text-slate-200 transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSubject(subject)}
                        aria-label={`Delete ${subject.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                    <span>{pending} pending · {completed} completed</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {progress}%
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#0A0F1F]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${tasks.length === 0 ? 0 : progress}%`,
                        backgroundColor: subject.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Subject Assignments Detail Panel */}
          {selectedEntry && (
            <section className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className="h-4 w-4 rounded-full shrink-0"
                    style={{ backgroundColor: selectedEntry.subject.color }}
                    aria-hidden="true"
                  />
                  <TopicTrailHeader
                    key={selectedEntry.subject.id}
                    title={selectedEntry.subject.name}
                    subtitle={`${selectedEntry.pending} pending · ${selectedEntry.completed} completed`}
                    accentColor={selectedEntry.subject.color}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onAddAssignmentForSubject(selectedEntry.subject.id)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-violet-600/10 dark:bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-600/20 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Task</span>
                </button>
              </div>

              {selectedEntry.tasks.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    No assignments for {selectedEntry.subject.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Add a homework task or exam date for this course.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-[#1D2742] mt-2">
                  {selectedEntry.tasks
                    .slice()
                    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                    .map((task) => {
                      const due = getRelativeDueLabel(task.dueDate, task.completed);
                      return (
                        <li
                          key={task.id}
                          className="flex items-start justify-between gap-3 py-3.5"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => onToggleComplete(task.id)}
                              aria-label={`Toggle completion for "${task.title}"`}
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                task.completed
                                  ? 'border-violet-600 bg-violet-600 text-white'
                                  : 'border-slate-300 dark:border-[#394A74] hover:border-violet-500'
                              }`}
                            >
                              {task.completed && <Check className="h-3.5 w-3.5" />}
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onEditAssignment(task)}
                                className={`text-left text-sm font-medium hover:text-violet-600 dark:hover:text-violet-300 transition-colors ${
                                  task.completed
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </button>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                                {task.priority} · {due.label} ({formatShortDate(task.dueDate)})
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {/* Add / Edit Subject Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="subject-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#24304D] bg-white dark:bg-[#11182C] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#1E2945] pb-4">
              <h2
                id="subject-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                {editingSubject ? 'Edit Subject' : 'Add Subject'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close subject modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2440]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitSubject} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="subject-name-input"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Subject Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="subject-name-input"
                  type="text"
                  maxLength={50}
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g., Physics, Economics, Literature"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
                {formError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    {formError}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">
                  Subject Color
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {SUBJECT_COLOR_PRESETS.map((hex) => {
                    const selected = colorInput.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setColorInput(hex)}
                        aria-label={`Select color ${hex}`}
                        className={`h-8 w-8 rounded-full transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                          selected
                            ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#11182C]'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 ml-1 cursor-pointer">
                    <input
                      type="color"
                      value={colorInput}
                      onChange={(e) => setColorInput(e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                      aria-label="Choose custom subject color"
                    />
                    <span>Custom</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-[#1E2945]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20"
                >
                  {editingSubject ? 'Save Subject' : 'Create Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
