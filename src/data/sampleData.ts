import {
  Assignment,
  NotificationPreferences,
  Priority,
  StudentSettings,
  Subject,
} from '../types/planner';

export const SUBJECT_COLOR_PRESETS = [
  '#8B5CF6',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#06B6D4',
  '#84CC16',
];

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'subject-math', name: 'Mathematics', color: '#8B5CF6' },
  { id: 'subject-science', name: 'Science', color: '#10B981' },
  { id: 'subject-english', name: 'English', color: '#3B82F6' },
 
 { id: 'subject-history', name: 'History', color: '#F59E0B' },
];

export const DEFAULT_SETTINGS: StudentSettings = {
  theme: 'dark',
  profile: {
    name: 'Student',
    gradeOrProgram: '',
    school: '',
    dailyGoalHours: 2,
  },
  notifications: {
    deadlineReminders: true,
    overdueAlerts: true,
    weeklySummary: false,
  },
};

export function createSampleAssignments(): Assignment[] {
  const today = new Date();

  const dateFromToday = (days: number): string => {
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const createdAt = today.toISOString();

  return [
    {
      id: 'sample-1',
      title: 'Algebra exercises',
      subjectId: 'subject-math',
      description: 'Complete the assigned algebra practice questions.',
      dueDate: dateFromToday(2),
      priority: Priority.High,
      completed: false,
      completedAt: null,
      createdAt,
    },
    {
      id: 'sample-2',
      title: 'Science research',
      subjectId: 'subject-science',
      description: 'Research the topic and prepare short notes.',
      dueDate: dateFromToday(4),
      priority: Priority.Medium,
      completed: false,
      completedAt: null,
      createdAt,
    },
    {
      id: 'sample-3',
      title: 'English reading',
      subjectId: 'subject-english',
      description: 'Read the assigned chapter and write a summary.',
      dueDate: dateFromToday(5),
      priority: Priority.Low,
      completed: false,
      completedAt: null,
      createdAt,
    },
    {
      id: 'sample-4',
      title: 'History revision',
      subjectId: 'subject-history',
      description: 'Revise the latest topic covered in class.',
      dueDate: dateFromToday(-1),
      priority: Priority.Medium,
      completed: true,
      completedAt: createdAt,
      createdAt,
    },
  ];
}
