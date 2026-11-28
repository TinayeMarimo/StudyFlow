import {
  createSampleAssignments,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECTS,
} from '../data/sampleData';
import { Assignment, StudentSettings, Subject } from '../types/planner';

const KEYS = {
  INITIALIZED: 'studyflow_initialized',
  SUBJECTS: 'studyflow_subjects',
  ASSIGNMENTS: 'studyflow_assignments',
  SETTINGS: 'studyflow_settings',
} as const;

export function loadInitialPlannerData(): {
  subjects: Subject[];
  assignments: Assignment[];
  settings: StudentSettings;
} {
  try {
    const isInitialized = localStorage.getItem(KEYS.INITIALIZED) === 'true';

    if (!isInitialized) {
      const subjects = DEFAULT_SUBJECTS;
      const assignments = createSampleAssignments();
      const settings = DEFAULT_SETTINGS;

      localStorage.setItem(KEYS.INITIALIZED, 'true');
      localStorage.setItem(KEYS.SUBJECTS, JSON.stringify(subjects));
      localStorage.setItem(KEYS.ASSIGNMENTS, JSON.stringify(assignments));
      localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));

      return { subjects, assignments, settings };
    }

    const rawSubjects = localStorage.getItem(KEYS.SUBJECTS);
    const rawAssignments = localStorage.getItem(KEYS.ASSIGNMENTS);
    const rawSettings = localStorage.getItem(KEYS.SETTINGS);

    const subjects: Subject[] = rawSubjects ? JSON.parse(rawSubjects) : [];
    const assignments: Assignment[] = rawAssignments ? JSON.parse(rawAssignments) : [];
    const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};

    const settings: StudentSettings = {
      theme: parsedSettings.theme === 'light' ? 'light' : 'dark',
      profile: {
        ...DEFAULT_SETTINGS.profile,
        ...(parsedSettings.profile || {}),
      },
      notifications: {
        ...DEFAULT_SETTINGS.notifications,
        ...(parsedSettings.notifications || {}),
      },
    };

    return { subjects, assignments, settings };
  } catch {
    return {
      subjects: DEFAULT_SUBJECTS,
      assignments: createSampleAssignments(),
      settings: DEFAULT_SETTINGS,
    };
  }
}

export function saveSubjects(subjects: Subject[]): void {
  try {
    localStorage.setItem(KEYS.INITIALIZED, 'true');
    localStorage.setItem(KEYS.SUBJECTS, JSON.stringify(subjects));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveAssignments(assignments: Assignment[]): void {
  try {
    localStorage.setItem(KEYS.INITIALIZED, 'true');
    localStorage.setItem(KEYS.ASSIGNMENTS, JSON.stringify(assignments));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveSettings(settings: StudentSettings): void {
  try {
    localStorage.setItem(KEYS.INITIALIZED, 'true');
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAllPlannerData(): void {
  try {
    localStorage.setItem(KEYS.INITIALIZED, 'true');
    localStorage.setItem(KEYS.SUBJECTS, JSON.stringify([]));
    localStorage.setItem(KEYS.ASSIGNMENTS, JSON.stringify([]));
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
  } catch {
    // Ignore
  }
}

export function restoreSamplePlannerData(): {
  subjects: Subject[];
  assignments: Assignment[];
} {
  const subjects = DEFAULT_SUBJECTS;
  const assignments = createSampleAssignments();
  try {
    localStorage.setItem(KEYS.INITIALIZED, 'true');
    localStorage.setItem(KEYS.SUBJECTS, JSON.stringify(subjects));
    localStorage.setItem(KEYS.ASSIGNMENTS, JSON.stringify(assignments));
  } catch {
    // Ignore
  }
  return { subjects, assignments };
}
