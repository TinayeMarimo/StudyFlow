export type GradeStage =
  | 'early-elementary'
  | 'upper-elementary'
  | 'middle-school'
  | 'high-school'
  | 'undergraduate'
  | 'graduate';

export interface GradeLevelOption {
  value: string;
  label: string;
  stage: GradeStage;
  stageLabel: string;
  defaultDailyGoalHours: number;
  recommendedPomodoroMinutes: number;
}

export interface GradeLevelGroup {
  groupLabel: string;
  options: GradeLevelOption[];
}

export const GRADE_LEVEL_GROUPS: GradeLevelGroup[] = [
  {
    groupLabel: 'Elementary School (K–5)',
    options: [
      {
        value: 'Kindergarten',
        label: 'Kindergarten',
        stage: 'early-elementary',
        stageLabel: 'Early Elementary',
        defaultDailyGoalHours: 0.5,
        recommendedPomodoroMinutes: 10,
      },
      {
        value: 'Grade 1 · Elementary',
        label: 'Grade 1',
        stage: 'early-elementary',
        stageLabel: 'Early Elementary',
        defaultDailyGoalHours: 1,
        recommendedPomodoroMinutes: 15,
      },
      {
        value: 'Grade 2 · Elementary',
        label: 'Grade 2',
        stage: 'early-elementary',
        stageLabel: 'Early Elementary',
        defaultDailyGoalHours: 1,
        recommendedPomodoroMinutes: 15,
      },
      {
        value: 'Grade 3 · Elementary',
        label: 'Grade 3',
        stage: 'early-elementary',
        stageLabel: 'Early Elementary',
        defaultDailyGoalHours: 1,
        recommendedPomodoroMinutes: 15,
      },
      {
        value: 'Grade 4 · Elementary',
        label: 'Grade 4',
        stage: 'upper-elementary',
        stageLabel: 'Upper Elementary',
        defaultDailyGoalHours: 1.5,
        recommendedPomodoroMinutes: 15,
      },
      {
        value: 'Grade 5 · Elementary',
        label: 'Grade 5',
        stage: 'upper-elementary',
        stageLabel: 'Upper Elementary',
        defaultDailyGoalHours: 1.5,
        recommendedPomodoroMinutes: 20,
      },
    ],
  },
  {
    groupLabel: 'Middle School (Grades 6–8)',
    options: [
      {
        value: 'Grade 6 · Middle School',
        label: 'Grade 6',
        stage: 'middle-school',
        stageLabel: 'Middle School',
        defaultDailyGoalHours: 2,
        recommendedPomodoroMinutes: 20,
      },
      {
        value: 'Grade 7 · Middle School',
        label: 'Grade 7',
        stage: 'middle-school',
        stageLabel: 'Middle School',
        defaultDailyGoalHours: 2,
        recommendedPomodoroMinutes: 20,
      },
      {
        value: 'Grade 8 · Middle School',
        label: 'Grade 8',
        stage: 'middle-school',
        stageLabel: 'Middle School',
        defaultDailyGoalHours: 2.5,
        recommendedPomodoroMinutes: 25,
      },
    ],
  },
  {
    groupLabel: 'High School (Grades 9–12 / GCSE / IB)',
    options: [
      {
        value: 'Grade 9 · Freshman',
        label: 'Grade 9 (Freshman)',
        stage: 'high-school',
        stageLabel: 'High School',
        defaultDailyGoalHours: 2.5,
        recommendedPomodoroMinutes: 25,
      },
      {
        value: 'Grade 10 · High School',
        label: 'Grade 10 (Sophomore)',
        stage: 'high-school',
        stageLabel: 'High School',
        defaultDailyGoalHours: 3,
        recommendedPomodoroMinutes: 25,
      },
      {
        value: 'Grade 11 · High School',
        label: 'Grade 11 (Junior)',
        stage: 'high-school',
        stageLabel: 'High School',
        defaultDailyGoalHours: 3.5,
        recommendedPomodoroMinutes: 25,
      },
      {
        value: 'Grade 12 · High School',
        label: 'Grade 12 (Senior)',
        stage: 'high-school',
        stageLabel: 'High School',
        defaultDailyGoalHours: 4,
        recommendedPomodoroMinutes: 30,
      },
      {
        value: 'AP / IB / A-Level',
        label: 'AP / IB / A-Level Honours',
        stage: 'high-school',
        stageLabel: 'Advanced High School',
        defaultDailyGoalHours: 4,
        recommendedPomodoroMinutes: 30,
      },
    ],
  },
  {
    groupLabel: 'College & University',
    options: [
      {
        value: 'College Year 1 · Undergraduate',
        label: 'Undergraduate · Year 1',
        stage: 'undergraduate',
        stageLabel: 'Undergraduate',
        defaultDailyGoalHours: 4,
        recommendedPomodoroMinutes: 45,
      },
      {
        value: 'College Year 2 · Undergraduate',
        label: 'Undergraduate · Year 2',
        stage: 'undergraduate',
        stageLabel: 'Undergraduate',
        defaultDailyGoalHours: 4,
        recommendedPomodoroMinutes: 45,
      },
      {
        value: 'College Year 3 · Undergraduate',
        label: 'Undergraduate · Year 3',
        stage: 'undergraduate',
        stageLabel: 'Undergraduate',
        defaultDailyGoalHours: 4.5,
        recommendedPomodoroMinutes: 45,
      },
      {
        value: 'College Year 4+ · Undergraduate',
        label: 'Undergraduate · Year 4+',
        stage: 'undergraduate',
        stageLabel: 'Undergraduate',
        defaultDailyGoalHours: 4.5,
        recommendedPomodoroMinutes: 45,
      },
      {
        value: 'Trade / Vocational / Associate',
        label: 'Trade / Vocational / Associate',
        stage: 'undergraduate',
        stageLabel: 'College & Technical',
        defaultDailyGoalHours: 3.5,
        recommendedPomodoroMinutes: 35,
      },
    ],
  },
  {
    groupLabel: 'Graduate & Professional',
    options: [
      {
        value: "Master's / Graduate Program",
        label: "Master's / Graduate Degree",
        stage: 'graduate',
        stageLabel: 'Graduate School',
        defaultDailyGoalHours: 5,
        recommendedPomodoroMinutes: 50,
      },
      {
        value: 'Doctoral / PhD Research',
        label: 'Doctoral / PhD Research',
        stage: 'graduate',
        stageLabel: 'Doctoral Research',
        defaultDailyGoalHours: 6,
        recommendedPomodoroMinutes: 50,
      },
      {
        value: 'Medical / Law / Professional',
        label: 'Medical / Law / Professional Exam',
        stage: 'graduate',
        stageLabel: 'Professional Program',
        defaultDailyGoalHours: 6,
        recommendedPomodoroMinutes: 50,
      },
    ],
  },
];

export const ALL_GRADE_LEVEL_OPTIONS: GradeLevelOption[] = GRADE_LEVEL_GROUPS.flatMap(
  (g) => g.options
);

export function getGradeMeta(rawGrade: string | undefined): GradeLevelOption {
  const normalized = (rawGrade || '').trim();
  const exact = ALL_GRADE_LEVEL_OPTIONS.find(
    (opt) => opt.value.toLowerCase() === normalized.toLowerCase()
  );
  if (exact) return exact;

  const lower = normalized.toLowerCase();
  if (/kinder|pre-?k|grade\s*[1-3]\b/.test(lower)) {
    return ALL_GRADE_LEVEL_OPTIONS[2]; // Grade 2
  }
  if (/grade\s*[4-5]\b|elementary/.test(lower)) {
    return ALL_GRADE_LEVEL_OPTIONS[4]; // Grade 4
  }
  if (/grade\s*[6-8]\b|middle/.test(lower)) {
    return ALL_GRADE_LEVEL_OPTIONS[7]; // Grade 7
  }
  if (/phd|doctor|master|grad|med|law/.test(lower)) {
    return ALL_GRADE_LEVEL_OPTIONS[ALL_GRADE_LEVEL_OPTIONS.length - 3];
  }
  if (/college|univ|undergrad|bachelor|freshman|sophomore|junior|senior|major/.test(lower) && !/grade\s*9/.test(lower)) {
    return ALL_GRADE_LEVEL_OPTIONS[14]; // College Year 1
  }

  return (
    ALL_GRADE_LEVEL_OPTIONS.find((opt) => opt.value === 'Grade 10 · High School') ||
    ALL_GRADE_LEVEL_OPTIONS[10]
  );
}

const WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'letmein1',
  'welcome1',
  'admin123',
  'studyflow1',
]);

export function checkPasswordRules(password: string) {
  return {
    minLength: password.length >= 8 && password.length <= 128,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasDigit: /\d/.test(password),
    noSpaces: !/\s/.test(password),
    notCommon: !WEAK_PASSWORDS.has(password.toLowerCase()),
  };
}

export function isValidCalendarDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(y, m - 1, d);
  return (
    check.getFullYear() === y &&
    check.getMonth() === m - 1 &&
    check.getDate() === d
  );
}
