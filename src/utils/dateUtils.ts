import { Assignment } from '../types/planner';

export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(base: Date, days: number): Date {
  const result = new Date(base);
  result.setDate(result.getDate() + days);
  return result;
}

export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function formatReadableDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function isAssignmentOverdue(assignment: Assignment, todayStr = toLocalDateString(new Date())): boolean {
  return !assignment.completed && assignment.dueDate < todayStr;
}

export function getRelativeDueLabel(dueDateStr: string, completed: boolean): {
  label: string;
  tone: 'overdue' | 'soon' | 'normal' | 'done';
} {
  if (completed) {
    return { label: `Completed · Due ${formatShortDate(dueDateStr)}`, tone: 'done' };
  }

  const todayStr = toLocalDateString(new Date());
  const today = parseLocalDate(todayStr);
  const due = parseLocalDate(dueDateStr);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return {
      label: abs === 1 ? '1 day overdue' : `${abs} days overdue`,
      tone: 'overdue',
    };
  }
  if (diffDays === 0) {
    return { label: 'Due today', tone: 'soon' };
  }
  if (diffDays === 1) {
    return { label: 'Due tomorrow', tone: 'soon' };
  }
  if (diffDays <= 3) {
    return { label: `Due in ${diffDays} days`, tone: 'soon' };
  }
  return { label: `Due ${formatShortDate(dueDateStr)}`, tone: 'normal' };
}

export function getCurrentWeekDays(referenceDate = new Date()): {
  dateStr: string;
  shortDay: string;
  dayNumber: string;
  isToday: boolean;
}[] {
  const dayOfWeek = referenceDate.getDay(); // 0 = Sun
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDays(referenceDate, mondayOffset);
  const todayStr = toLocalDateString(referenceDate);

  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const dateStr = toLocalDateString(d);
    return {
      dateStr,
      shortDay: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: String(d.getDate()),
      isToday: dateStr === todayStr,
    };
  });
}

export function getMonthCalendarCells(year: number, monthIndex: number): {
  dateStr: string;
  day: number;
  inCurrentMonth: boolean;
}[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sun
  const startDate = addDays(firstOfMonth, -startDayOfWeek);

  return Array.from({ length: 42 }, (_, idx) => {
    const d = addDays(startDate, idx);
    return {
      dateStr: toLocalDateString(d),
      day: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
    };
  });
}
