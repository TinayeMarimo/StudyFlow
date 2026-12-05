import React from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  CheckSquare,
  Gamepad2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  X,
} from 'lucide-react';
import { NavTab, StudentProfile } from '../types/planner';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingCount: number;
  overdueCount: number;
  profile: StudentProfile;
  onLogout: () => void;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: NavTab.Dashboard, label: 'Dashboard', icon: LayoutDashboard },
  { id: NavTab.Assignments, label: 'Assignments', icon: CheckSquare },
  { id: NavTab.Subjects, label: 'Subjects', icon: BookOpen },
  { id: NavTab.Calendar, label: 'Calendar', icon: CalendarDays },
  { id: NavTab.Statistics, label: 'Statistics', icon: BarChart3 },
  { id: NavTab.Tutor, label: 'AI Study Helper', icon: Bot },
  { id: NavTab.Games, label: 'Learning Games', icon: Gamepad2 },
  { id: NavTab.Settings, label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  pendingCount,
  overdueCount,
  profile,
  onLogout,
}) => {
  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0D1326] border-r border-slate-200 dark:border-[#1D2844] px-4 py-6">
      <div>
        <div className="flex items-center justify-between px-2 pb-6 border-b border-slate-100 dark:border-[#1B2540]">
          <button
            type="button"
            onClick={() => handleSelect(NavTab.Dashboard)}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-xl"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-600/25">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              StudyFlow
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#18223D]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-6 space-y-1.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600/15 to-indigo-600/10 text-violet-700 dark:from-violet-600/25 dark:to-indigo-600/15 dark:text-white border border-violet-500/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#161F38] hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive
                        ? 'text-violet-600 dark:text-violet-400'
                        : 'text-slate-400 dark:text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === NavTab.Assignments && pendingCount > 0 && (
                  <span className="font-mono-nums text-xs text-slate-500 dark:text-slate-400">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-[#1B2540] space-y-2">
        <button
          type="button"
          onClick={() => handleSelect(NavTab.Settings)}
          className="w-full flex items-center gap-3 rounded-xl p-2.5 text-left hover:bg-slate-100 dark:hover:bg-[#161F38] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
            {(profile.name.trim()[0] || 'S').toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {profile.name.trim() || 'Student'}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {overdueCount > 0
                ? `${overdueCount} overdue · ${pendingCount} pending`
                : `${pendingCount} pending tasks`}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          className="w-full min-h-[40px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/10 dark:hover:text-red-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
};
