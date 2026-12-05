import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Menu, Moon, Plus, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AssignmentModal } from './components/AssignmentModal';
import { AssignmentsView } from './components/AssignmentsView';
import { CalendarView } from './components/CalendarView';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { LearningGamesView } from './components/LearningGamesView';
import { LoginPage } from './components/LoginPage';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { SignUpPage } from './components/SignUpPage';
import { StatisticsView } from './components/StatisticsView';
import { StudyTutorView } from './components/StudyTutorView';
import { SubjectsView } from './components/SubjectsView';
import { WelcomePage } from './components/WelcomePage';
import {
  LaunchAnimationVariant,
  WelcomeSplashAnimation,
} from './components/WelcomeSplashAnimation';
import { DEFAULT_SETTINGS, DEFAULT_SUBJECTS } from './constants/plannerDefaults';
import {
  AppRoute,
  Assignment,
  AuthUser,
  NavTab,
  NotificationPreferences,
  Priority,
  StudentProfile,
  StudentSettings,
  Subject,
} from './types/planner';
import {
  fetchCurrentUser,
  fetchPlannerData,
  logoutAccount,
  savePlannerDataToServer,
} from './utils/api';
import { isAssignmentOverdue, toLocalDateString } from './utils/dateUtils';
import { restoreSamplePlannerData } from './utils/storage';

const TAB_TITLES: Record<NavTab, string> = {
  [NavTab.Dashboard]: 'Dashboard',
  [NavTab.Assignments]: 'Assignments',
  [NavTab.Subjects]: 'Subjects',
  [NavTab.Calendar]: 'Calendar',
  [NavTab.Statistics]: 'Statistics',
  [NavTab.Tutor]: 'AI Study Helper',
  [NavTab.Games]: 'Learning Games',
  [NavTab.Settings]: 'Settings',
};

type ConfirmAction =
  | { type: 'delete-assignment'; assignment: Assignment }
  | { type: 'delete-subject'; subject: Subject }
  | { type: 'clear-all' }
  | null;

function pathToRoute(pathname: string): AppRoute {
  if (pathname === '/login') return AppRoute.Login;
  if (pathname === '/signup') return AppRoute.SignUp;
  if (pathname === '/dashboard') return AppRoute.Dashboard;
  return AppRoute.Welcome;
}

function routeToPath(route: AppRoute): string {
  switch (route) {
    case AppRoute.Login:
      return '/login';
    case AppRoute.SignUp:
      return '/signup';
    case AppRoute.Dashboard:
      return '/dashboard';
    case AppRoute.Welcome:
    default:
      return '/';
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    pathToRoute(window.location.pathname)
  );
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [settings, setSettings] = useState<StudentSettings>(DEFAULT_SETTINGS);
  const [plannerLoaded, setPlannerLoaded] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>(NavTab.Dashboard);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [defaultDueDate, setDefaultDueDate] = useState<string | undefined>(undefined);
  const [defaultSubjectId, setDefaultSubjectId] = useState<string | undefined>(undefined);
  const [selectedTutorAssignmentId, setSelectedTutorAssignmentId] = useState<
    string | null
  >(null);

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [welcomeSplash, setWelcomeSplash] = useState<{
    triggerKey: number;
    variant: LaunchAnimationVariant;
    sectionTitle?: string;
    user: AuthUser;
    gradeOrProgram: string;
    school: string;
    isNewUser: boolean;
  } | null>(null);

  const skipNextPersistRef = useRef(false);

  const navigate = useCallback((nextRoute: AppRoute, replace = false) => {
    const nextPath = routeToPath(nextRoute);
    if (window.location.pathname !== nextPath) {
      if (replace) {
        window.history.replaceState({}, '', nextPath);
      } else {
        window.history.pushState({}, '', nextPath);
      }
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const loadUserWorkspace = useCallback(
    async (user: AuthUser, token: string | null): Promise<StudentSettings> => {
      const data = await fetchPlannerData(token);
      const nextSettings: StudentSettings = {
        ...DEFAULT_SETTINGS,
        ...data.settings,
        profile: {
          ...DEFAULT_SETTINGS.profile,
          ...(data.settings?.profile || {}),
          name: data.settings?.profile?.name || user.fullName || 'Student',
        },
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(data.settings?.notifications || {}),
        },
      };
      skipNextPersistRef.current = true;
      setSubjects(data.subjects);
      setAssignments(data.assignments);
      setSettings(nextSettings);
      setPlannerLoaded(true);
      return nextSettings;
    },
    []
  );

  // Verify existing session cookie on startup & handle browser Back/Forward navigation
  useEffect(() => {
    let active = true;

    const bootstrapAuth = async () => {
      try {
        const user = await fetchCurrentUser(null);
        if (!active) return;

        if (user) {
          setCurrentUser(user);
          await loadUserWorkspace(user, null);
        } else {
          setCurrentUser(null);
          setPlannerLoaded(false);
          if (pathToRoute(window.location.pathname) === AppRoute.Dashboard) {
            setAuthNotice('Please log in to access your Student Planner dashboard.');
            navigate(AppRoute.Login, true);
          }
        }
      } catch {
        if (!active) return;
        setCurrentUser(null);
        if (pathToRoute(window.location.pathname) === AppRoute.Dashboard) {
          setAuthNotice('Please log in to access your Student Planner dashboard.');
          navigate(AppRoute.Login, true);
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    };

    bootstrapAuth();

    const handlePopState = () => {
      const target = pathToRoute(window.location.pathname);
      setRoute(target);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      active = false;
      window.removeEventListener('popstate', handlePopState);
    };
  }, [loadUserWorkspace, navigate]);

  // Route guard: prevent logged-out users from ever rendering /dashboard
  useEffect(() => {
    if (authChecking) return;
    if (route === AppRoute.Dashboard && !currentUser) {
      setAuthNotice('Please log in to access your Student Planner dashboard.');
      navigate(AppRoute.Login, true);
    }
  }, [authChecking, route, currentUser, navigate]);

  useEffect(() => {
    const handleExpired = () => {
      setFocusMode(false);
      setWelcomeSplash(null);
      setCurrentUser(null);
      setAuthToken(null);
      setPlannerLoaded(false);
      setAuthNotice('Your session has expired. Please log in again.');
      navigate(AppRoute.Login, true);
    };
    window.addEventListener('studyflow:auth-expired', handleExpired);
    return () => window.removeEventListener('studyflow:auth-expired', handleExpired);
  }, [navigate]);

  // Sync theme class on <html>
  useEffect(() => {
    if (route !== AppRoute.Dashboard) {
      document.documentElement.classList.add('dark');
      return;
    }
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [route, settings.theme]);

  // Persist planner changes to the authenticated user's server store
  useEffect(() => {
    if (!currentUser || !plannerLoaded) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      savePlannerDataToServer(authToken, {
        subjects,
        assignments,
        settings,
      }).catch(() => {
        // Ignore transient save errors silently or retry on next mutation
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [currentUser, authToken, plannerLoaded, subjects, assignments, settings]);

  const handleAuthSuccess = async (
    user: AuthUser,
    token: string,
    meta?: { isNewUser?: boolean }
  ) => {
    try {
      const loadedSettings = await loadUserWorkspace(user, token);
      setAuthNotice(null);
      setCurrentUser(user);
      setAuthToken(token);
      setActiveTab(NavTab.Dashboard);
      setWelcomeSplash({
        triggerKey: Date.now(),
        variant: 'welcome',
        user,
        gradeOrProgram: loadedSettings.profile.gradeOrProgram,
        school: loadedSettings.profile.school,
        isNewUser: Boolean(meta?.isNewUser),
      });
      navigate(AppRoute.Dashboard);
    } catch {
      showToast('Could not load planner data. Please try again.');
    }
  };

  const triggerSectionTrail = useCallback(
    (tab: NavTab, customTitle?: string) => {
      if (!currentUser) return;
      setWelcomeSplash({
        triggerKey: Date.now(),
        variant: 'section',
        sectionTitle: customTitle || TAB_TITLES[tab],
        user: currentUser,
        gradeOrProgram: settings.profile.gradeOrProgram,
        school: settings.profile.school,
        isNewUser: false,
      });
    },
    [currentUser, settings.profile.gradeOrProgram, settings.profile.school]
  );

  const handleSelectTab = useCallback(
    (tab: NavTab, customTitle?: string) => {
      setActiveTab(tab);
      triggerSectionTrail(tab, customTitle);
    },
    [triggerSectionTrail]
  );

  const handleLogout = async () => {
    setFocusMode(false);
    setWelcomeSplash(null);
    try {
      await logoutAccount(authToken);
    } catch {
      // Proceed with local logout even if network call fails
    }
    setCurrentUser(null);
    setAuthToken(null);
    setPlannerLoaded(false);
    setSelectedTutorAssignmentId(null);
    setSubjects([]);
    setAssignments([]);
    setSettings(DEFAULT_SETTINGS);
    setAuthNotice(null);
    navigate(AppRoute.Welcome);
  };

  const todayStr = toLocalDateString(new Date());
  const pendingCount = useMemo(
    () => assignments.filter((a) => !a.completed).length,
    [assignments]
  );
  const overdueCount = useMemo(
    () => assignments.filter((a) => isAssignmentOverdue(a, todayStr)).length,
    [assignments, todayStr]
  );

  const openNewAssignmentModal = (opts?: { dueDate?: string; subjectId?: string }) => {
    setEditingAssignment(null);
    setDefaultDueDate(opts?.dueDate);
    setDefaultSubjectId(opts?.subjectId);
    setAssignmentModalOpen(true);
  };

  const openEditAssignmentModal = (assignment: Assignment) => {
    setEditingAssignment(assignment);
    setDefaultDueDate(undefined);
    setDefaultSubjectId(undefined);
    setAssignmentModalOpen(true);
  };

  const handleSaveAssignment = (data: {
    id?: string;
    title: string;
    subjectId: string;
    description: string;
    dueDate: string;
    priority: Priority;
  }) => {
    if (data.id) {
      setAssignments((prev) =>
        prev.map((item) =>
          item.id === data.id
            ? {
                ...item,
                title: data.title,
                subjectId: data.subjectId,
                description: data.description,
                dueDate: data.dueDate,
                priority: data.priority,
              }
            : item
        )
      );
      showToast('Assignment updated.');
    } else {
      const newAssignment: Assignment = {
        id: `assign-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: data.title,
        subjectId: data.subjectId,
        description: data.description,
        dueDate: data.dueDate,
        priority: data.priority,
        completed: false,
        completedAt: null,
        createdAt: new Date().toISOString(),
      };
      setAssignments((prev) => [newAssignment, ...prev]);
      showToast('Assignment added.');
    }
    setAssignmentModalOpen(false);
  };

  const handleToggleComplete = (id: string) => {
    setAssignments((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextCompleted = !item.completed;
        return {
          ...item,
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : null,
        };
      })
    );
  };

  const handleAddSubject = (name: string, color: string) => {
    const newSubject: Subject = {
      id: `subj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      color,
    };
    setSubjects((prev) => [...prev, newSubject]);
    showToast(`Subject "${name}" added.`);
  };

  const handleUpdateSubject = (id: string, name: string, color: string) => {
    setSubjects((prev) =>
      prev.map((s) => (s.id === id ? { ...s, name, color } : s))
    );
    showToast(`Subject "${name}" updated.`);
  };

  const handleAddAllStandardSubjects = () => {
    setSubjects((prev) => {
      const existingNames = new Set(prev.map((s) => s.name.toLowerCase()));
      const missing = DEFAULT_SUBJECTS.filter(
        (std) => !existingNames.has(std.name.toLowerCase())
      );
      if (missing.length === 0) return prev;
      showToast(`Added ${missing.length} school ${missing.length === 1 ? 'subject' : 'subjects'}.`);
      return [...prev, ...missing];
    });
  };

  const handleAskAiHelp = (assignment: Assignment) => {
    setFocusMode(false);
    setSelectedTutorAssignmentId(assignment.id);
    handleSelectTab(NavTab.Tutor);
  };

  useEffect(() => {
    if (activeTab !== NavTab.Dashboard && focusMode) {
      setFocusMode(false);
    }
  }, [activeTab, focusMode]);

  const handleConfirmAction = () => {
    if (!confirmAction) return;

    if (confirmAction.type === 'delete-assignment') {
      const target = confirmAction.assignment;
      setAssignments((prev) => prev.filter((a) => a.id !== target.id));
      if (selectedTutorAssignmentId === target.id) {
        setSelectedTutorAssignmentId(null);
      }
      showToast('Assignment deleted.');
    } else if (confirmAction.type === 'delete-subject') {
      const target = confirmAction.subject;
      if (
        selectedTutorAssignmentId &&
        assignments.some(
          (a) => a.id === selectedTutorAssignmentId && a.subjectId === target.id
        )
      ) {
        setSelectedTutorAssignmentId(null);
      }
      setSubjects((prev) => prev.filter((s) => s.id !== target.id));
      setAssignments((prev) => prev.filter((a) => a.subjectId !== target.id));
      showToast(`Deleted "${target.name}".`);
    } else if (confirmAction.type === 'clear-all') {
      setSelectedTutorAssignmentId(null);
      setSubjects([]);
      setAssignments([]);
      setSettings({
        ...DEFAULT_SETTINGS,
        profile: {
          ...DEFAULT_SETTINGS.profile,
          name: currentUser?.fullName || 'Student',
        },
      });
      showToast('All stored planner data cleared.');
    }

    setConfirmAction(null);
  };

  const handleRestoreSampleData = () => {
    const restored = restoreSamplePlannerData();
    setSelectedTutorAssignmentId(null);
    setSubjects(restored.subjects);
    setAssignments(restored.assignments);
    showToast('Sample subjects and assignments restored.');
  };

  const handleUpdateTheme = (theme: 'dark' | 'light') => {
    setSettings((prev) => ({ ...prev, theme }));
  };

  const handleUpdateProfile = (profile: StudentProfile) => {
    setSettings((prev) => ({ ...prev, profile }));
  };

  const handleUpdateNotifications = (notifications: NotificationPreferences) => {
    setSettings((prev) => ({ ...prev, notifications }));
  };

  const confirmDialogProps = useMemo(() => {
    if (!confirmAction) return null;
    if (confirmAction.type === 'delete-assignment') {
      return {
        title: 'Delete Assignment',
        message: `Are you sure you want to delete "${confirmAction.assignment.title}"? This action cannot be undone.`,
        confirmLabel: 'Delete',
        destructive: true,
      };
    }
    if (confirmAction.type === 'delete-subject') {
      const count = assignments.filter(
        (a) => a.subjectId === confirmAction.subject.id
      ).length;
      return {
        title: 'Delete Subject',
        message:
          count > 0
            ? `Deleting "${confirmAction.subject.name}" will also remove ${count} linked ${count === 1 ? 'assignment' : 'assignments'}. Continue?`
            : `Are you sure you want to remove "${confirmAction.subject.name}" from your subjects?`,
        confirmLabel: 'Delete Subject',
        destructive: true,
      };
    }
    return {
      title: 'Clear All Stored Data',
      message:
        'This will permanently remove all saved subjects and assignments from your account.',
      confirmLabel: 'Clear Everything',
      destructive: true,
    };
  }, [confirmAction, assignments]);

  if (authChecking && route === AppRoute.Dashboard) {
    return (
      <div className="min-h-screen bg-[#070B16] text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          <p className="text-sm text-slate-400">Verifying your StudyFlow session...</p>
        </div>
      </div>
    );
  }

  if (route === AppRoute.Welcome) {
    return (
      <WelcomePage
        currentUser={currentUser}
        onGetStarted={() => {
          setAuthNotice(null);
          navigate(AppRoute.SignUp);
        }}
        onLogIn={() => {
          setAuthNotice(null);
          navigate(AppRoute.Login);
        }}
        onOpenDashboard={() => {
          setActiveTab(NavTab.Dashboard);
          triggerSectionTrail(NavTab.Dashboard);
          navigate(AppRoute.Dashboard);
        }}
        onLogOut={handleLogout}
      />
    );
  }

  if (route === AppRoute.Login) {
    return (
      <LoginPage
        noticeMessage={authNotice}
        onSuccess={handleAuthSuccess}
        onGoToSignUp={() => {
          setAuthNotice(null);
          navigate(AppRoute.SignUp);
        }}
        onBackToWelcome={() => {
          setAuthNotice(null);
          navigate(AppRoute.Welcome);
        }}
      />
    );
  }

  if (route === AppRoute.SignUp) {
    return (
      <SignUpPage
        onSuccess={handleAuthSuccess}
        onGoToLogin={() => {
          setAuthNotice(null);
          navigate(AppRoute.Login);
        }}
        onBackToWelcome={() => {
          setAuthNotice(null);
          navigate(AppRoute.Welcome);
        }}
      />
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#070B16] text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          <p className="text-sm text-slate-400">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  const isDashboardFocusMode = focusMode && activeTab === NavTab.Dashboard;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#090D1A] dark:text-slate-100">
      {!isDashboardFocusMode && (
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          pendingCount={pendingCount}
          overdueCount={overdueCount}
          profile={settings.profile}
          onLogout={handleLogout}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        {!isDashboardFocusMode && (
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1D2844] bg-white/90 dark:bg-[#0B1020]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-[#24304D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#172038]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                StudyFlow
              </span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-bold text-slate-900 dark:text-white truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleUpdateTheme(settings.theme === 'dark' ? 'light' : 'dark')
              }
              aria-label={
                settings.theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-[#24304D] bg-white dark:bg-[#131B32] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1B2544] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#24304D] bg-white dark:bg-[#131B32] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1B2544] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>

            <button
              type="button"
              onClick={() => openNewAssignmentModal()}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm shadow-violet-600/20 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New Assignment</span>
              <span className="sm:hidden">New Task</span>
            </button>
          </div>
        </header>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === NavTab.Dashboard && (
                <DashboardView
                  assignments={assignments}
                  subjects={subjects}
                  profile={settings.profile}
                  notifications={settings.notifications}
                  focusMode={isDashboardFocusMode}
                  modalOpen={assignmentModalOpen || confirmAction !== null}
                  onToggleFocusMode={() => setFocusMode((prev) => !prev)}
                  onToggleComplete={handleToggleComplete}
                  onAddAssignment={() => openNewAssignmentModal()}
                  onEditAssignment={openEditAssignmentModal}
                  onNavigate={handleSelectTab}
                  onAskAiHelp={handleAskAiHelp}
                />
              )}

              {activeTab === NavTab.Assignments && (
                <AssignmentsView
                  assignments={assignments}
                  subjects={subjects}
                  onToggleComplete={handleToggleComplete}
                  onAddAssignment={() => openNewAssignmentModal()}
                  onEditAssignment={openEditAssignmentModal}
                  onDeleteAssignment={(assignment) =>
                    setConfirmAction({ type: 'delete-assignment', assignment })
                  }
                  onAskAiHelp={handleAskAiHelp}
                />
              )}

              {activeTab === NavTab.Subjects && (
                <SubjectsView
                  subjects={subjects}
                  assignments={assignments}
                  onAddSubject={handleAddSubject}
                  onUpdateSubject={handleUpdateSubject}
                  onDeleteSubject={(subject) =>
                    setConfirmAction({ type: 'delete-subject', subject })
                  }
                  onAddAllStandardSubjects={handleAddAllStandardSubjects}
                  onToggleComplete={handleToggleComplete}
                  onAddAssignmentForSubject={(subjectId) =>
                    openNewAssignmentModal({ subjectId })
                  }
                  onEditAssignment={openEditAssignmentModal}
                />
              )}

              {activeTab === NavTab.Calendar && (
                <CalendarView
                  assignments={assignments}
                  subjects={subjects}
                  onToggleComplete={handleToggleComplete}
                  onAddAssignmentOnDate={(dueDate) =>
                    openNewAssignmentModal({ dueDate })
                  }
                  onEditAssignment={openEditAssignmentModal}
                  onDeleteAssignment={(assignment) =>
                    setConfirmAction({ type: 'delete-assignment', assignment })
                  }
                />
              )}

              {activeTab === NavTab.Statistics && (
                <StatisticsView
                  assignments={assignments}
                  subjects={subjects}
                  dailyGoalHours={settings.profile.dailyGoalHours}
                />
              )}

              {activeTab === NavTab.Tutor && (
                <StudyTutorView
                  authToken={authToken}
                  subjects={subjects}
                  assignments={assignments}
                  profile={settings.profile}
                  initialAssignmentId={selectedTutorAssignmentId}
                />
              )}

              {activeTab === NavTab.Games && (
                <LearningGamesView profile={settings.profile} />
              )}

              {activeTab === NavTab.Settings && (
                <SettingsView
                  settings={settings}
                  onUpdateTheme={handleUpdateTheme}
                  onUpdateProfile={handleUpdateProfile}
                  onUpdateNotifications={handleUpdateNotifications}
                  onRequestClearAll={() => setConfirmAction({ type: 'clear-all' })}
                  onRestoreSampleData={handleRestoreSampleData}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Add / Edit Assignment Modal */}
      <AssignmentModal
        open={assignmentModalOpen}
        subjects={subjects}
        existingAssignments={assignments}
        initialAssignment={editingAssignment}
        defaultDueDate={defaultDueDate}
        defaultSubjectId={defaultSubjectId}
        onClose={() => setAssignmentModalOpen(false)}
        onSave={handleSaveAssignment}
        onOpenSubjectsPage={() => handleSelectTab(NavTab.Subjects)}
      />

      {/* Confirmation Dialog */}
      <ConfirmModal
        open={confirmDialogProps !== null}
        title={confirmDialogProps?.title || ''}
        message={confirmDialogProps?.message || ''}
        confirmLabel={confirmDialogProps?.confirmLabel}
        destructive={confirmDialogProps?.destructive}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />

      {/* Student Welcome Trail & Graduation Hat Section Trail Animations */}
      <AnimatePresence>
        {welcomeSplash && (
          <WelcomeSplashAnimation
            key={welcomeSplash.triggerKey}
            variant={welcomeSplash.variant}
            sectionTitle={welcomeSplash.sectionTitle}
            studentName={welcomeSplash.user.fullName}
            gradeOrProgram={welcomeSplash.gradeOrProgram}
            school={welcomeSplash.school}
            isNewUser={welcomeSplash.isNewUser}
            onComplete={() => setWelcomeSplash(null)}
          />
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-violet-500/30 bg-slate-900 dark:bg-[#182240] px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
