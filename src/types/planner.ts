export enum Priority {
  Low = 'Low',
  Medium = 'Medium',
  High = 'High',
}

export enum AssignmentStatusFilter {
  All = 'all',
  Pending = 'pending',
  Completed = 'completed',
  Overdue = 'overdue',
}

export enum NavTab {
  Dashboard = 'dashboard',
  Assignments = 'assignments',
  Subjects = 'subjects',
  Calendar = 'calendar',
  Statistics = 'statistics',
  Tutor = 'tutor',
  Games = 'games',
  Settings = 'settings',
}

export type TutorHelpMode =
  | 'explain'
  | 'step-by-step'
  | 'hint'
  | 'check-work'
  | 'quiz'
  | 'study-tips';

export interface TutorSource {
  title: string;
  url: string;
}

export interface TutorChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: TutorSource[];
  createdAt: string;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
}

export interface Assignment {
  id: string;
  title: string;
  subjectId: string;
  description: string;
  dueDate: string; // YYYY-MM-DD
  priority: Priority;
  completed: boolean;
  completedAt: string | null; // ISO string
  createdAt: string; // ISO string
}

export interface StudentProfile {
  name: string;
  gradeOrProgram: string;
  school: string;
  dailyGoalHours: number;
}

export interface NotificationPreferences {
  deadlineReminders: boolean;
  overdueAlerts: boolean;
  weeklySummary: boolean;
}

export interface StudentSettings {
  theme: 'dark' | 'light';
  profile: StudentProfile;
  notifications: NotificationPreferences;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
}

export enum AppRoute {
  Welcome = 'welcome',
  Login = 'login',
  SignUp = 'signup',
  Dashboard = 'dashboard',
}
