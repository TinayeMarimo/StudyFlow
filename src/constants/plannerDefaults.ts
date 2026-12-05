import { Assignment, Priority, StudentSettings, Subject } from '../types/planner';
import { addDays, toLocalDateString } from '../utils/dateUtils';

export const SUBJECT_COLOR_PRESETS = [
  '#8B5CF6', // Violet
  '#3B82F6', // Blue
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EC4899', // Rose
  '#06B6D4', // Cyan
  '#6366F1', // Indigo
  '#EF4444', // Red
  '#0EA5E9', // Sky
  '#14B8A6', // Teal
  '#84CC16', // Lime
  '#F97316', // Orange
];

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'subj-math', name: 'Mathematics', color: '#8B5CF6' },
  { id: 'subj-eng', name: 'English', color: '#3B82F6' },
  { id: 'subj-sci', name: 'Science', color: '#10B981' },
  { id: 'subj-phys', name: 'Physics', color: '#0EA5E9' },
  { id: 'subj-chem', name: 'Chemistry', color: '#14B8A6' },
  { id: 'subj-bio', name: 'Biology', color: '#22C55E' },
  { id: 'subj-geo', name: 'Geography', color: '#F59E0B' },
  { id: 'subj-hist', name: 'History', color: '#EC4899' },
  { id: 'subj-cs', name: 'Computer Science', color: '#06B6D4' },
  { id: 'subj-soc', name: 'Social Studies & Civics', color: '#F97316' },
  { id: 'subj-econ', name: 'Economics', color: '#84CC16' },
  { id: 'subj-lang', name: 'Foreign Languages', color: '#A855F7' },
  { id: 'subj-art', name: 'Art & Design', color: '#E11D48' },
  { id: 'subj-music', name: 'Music', color: '#6366F1' },
  { id: 'subj-pe', name: 'Physical Education', color: '#EF4444' },
  { id: 'subj-health', name: 'Health Education', color: '#059669' },
  { id: 'subj-rel', name: 'Religious & Moral Studies', color: '#D946EF' },
  { id: 'subj-bus', name: 'Business Studies', color: '#64748B' },
  { id: 'subj-psych', name: 'Psychology', color: '#7C3AED' },
  { id: 'subj-phil', name: 'Philosophy', color: '#4F46E5' },
];

export const DEFAULT_SETTINGS: StudentSettings = {
  theme: 'dark',
  profile: {
    name: 'Student',
    gradeOrProgram: 'Grade 10 · High School',
    school: 'Northbridge Academy',
    dailyGoalHours: 3,
  },
  notifications: {
    deadlineReminders: true,
    overdueAlerts: true,
    weeklySummary: true,
  },
};

export function createSampleAssignments(now = new Date()): Assignment[] {
  const todayStr = toLocalDateString(now);
  const yesterdayStr = toLocalDateString(addDays(now, -1));
  const twoDaysAgoStr = toLocalDateString(addDays(now, -2));
  const tomorrowStr = toLocalDateString(addDays(now, 1));
  const inTwoDaysStr = toLocalDateString(addDays(now, 2));
  const inThreeDaysStr = toLocalDateString(addDays(now, 3));
  const inFiveDaysStr = toLocalDateString(addDays(now, 5));
  const inSevenDaysStr = toLocalDateString(addDays(now, 7));

  return [
    {
      id: 'assign-1',
      title: 'Quadratic Equations Practice Set 4',
      subjectId: 'subj-math',
      description: 'Complete exercises 1 through 15 in Chapter 6 and show full step-by-step solutions.',
      dueDate: tomorrowStr,
      priority: Priority.High,
      completed: false,
      completedAt: null,
      createdAt: addDays(now, -4).toISOString(),
    },
    {
      id: 'assign-2',
      title: 'Literary Analysis Essay Draft',
      subjectId: 'subj-eng',
      description: 'Write a 900-word analysis examining narrative voice and symbolism in Chapters 3–5.',
      dueDate: inThreeDaysStr,
      priority: Priority.High,
      completed: false,
      completedAt: null,
      createdAt: addDays(now, -5).toISOString(),
    },
    {
      id: 'assign-3',
      title: 'Cellular Respiration Lab Report',
      subjectId: 'subj-bio',
      description: 'Summarize respirometer trial data, plot oxygen consumption rates, and answer discussion prompts.',
      dueDate: yesterdayStr,
      priority: Priority.High,
      completed: false,
      completedAt: null,
      createdAt: addDays(now, -6).toISOString(),
    },
    {
      id: 'assign-4',
      title: 'Climate Zones & Biomes Map Worksheet',
      subjectId: 'subj-geo',
      description: 'Label major precipitation belts and compare coastal versus continental temperature patterns.',
      dueDate: todayStr,
      priority: Priority.Medium,
      completed: true,
      completedAt: now.toISOString(),
      createdAt: addDays(now, -3).toISOString(),
    },
    {
      id: 'assign-5',
      title: 'Industrial Revolution Primary Source Review',
      subjectId: 'subj-hist',
      description: 'Compare two factory inspection testimonies from 1842 and outline key economic shifts.',
      dueDate: inFiveDaysStr,
      priority: Priority.Medium,
      completed: false,
      completedAt: null,
      createdAt: addDays(now, -2).toISOString(),
    },
    {
      id: 'assign-6',
      title: 'Binary Search Tree Implementation',
      subjectId: 'subj-cs',
      description: 'Implement insert, search, and in-order traversal methods with unit tests for edge cases.',
      dueDate: inTwoDaysStr,
      priority: Priority.Medium,
      completed: false,
      completedAt: null,
      createdAt: addDays(now, -3).toISOString(),
    },
    {
      id: 'assign-7',
      title: 'Newton’s Laws Motion Problems',
      subjectId: 'subj-phys',
      description: 'Draw free-body diagrams and calculate net force and acceleration for problems 1–8.',
      dueDate: twoDaysAgoStr,
      priority: Priority.Low,
      completed: true,
      completedAt: addDays(now, -2).toISOString(),
      createdAt: addDays(now, -7).toISOString(),
    },
    {
      id: 'assign-8',
      title: 'Periodic Table & Covalent Bonding Quiz Prep',
      subjectId: 'subj-chem',
      description: 'Review valence electron shells and practice Lewis dot structures.',
      dueDate: inSevenDaysStr,
      priority: Priority.Low,
      completed: true,
      completedAt: addDays(now, -1).toISOString(),
      createdAt: addDays(now, -5).toISOString(),
    },
  ];
}
