import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Mail,
  Send,
  TrendingUp,
} from 'lucide-react';
import { AuthUser } from '../types/planner';

interface WelcomePageProps {
  currentUser: AuthUser | null;
  onGetStarted: () => void;
  onLogIn: () => void;
  onOpenDashboard: () => void;
  onLogOut: () => void;
}

const FEATURES = [
  {
    index: '01.',
    title: 'Assignments Without the Scramble',
    description:
      'Capture homework, essays, and lab reports with due dates, course labels, and Low/Medium/High priority levels. Filter or search any task in seconds.',
    span: 'lg:col-span-7',
    icon: CheckCircle2,
  },
  {
    index: '02.',
    title: 'Subject Organisation',
    description:
      'Group coursework across Mathematics, Science, History, or custom classes with color-coded progress bars and per-subject task counts.',
    span: 'lg:col-span-5',
    icon: BookOpen,
  },
  {
    index: '03.',
    title: 'Deadlines & Monthly Calendar',
    description:
      'Spot busy exam weeks early on an interactive monthly calendar. Click any day to inspect due tasks or schedule new milestones.',
    span: 'lg:col-span-5',
    icon: CalendarDays,
  },
  {
    index: '04.',
    title: 'Real-Time Progress Tracking',
    description:
      'Monitor overall completion percentages, weekly study momentum, and priority breakdowns so you always know where your semester stands.',
    span: 'lg:col-span-7',
    icon: TrendingUp,
  },
];

export const WelcomePage: React.FC<WelcomePageProps> = ({
  currentUser,
  onGetStarted,
  onLogIn,
  onOpenDashboard,
  onLogOut,
}) => {
  const [imageError, setImageError] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = contactEmail.trim();
    const trimmedMessage = contactMessage.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setContactFeedback({
        type: 'error',
        text: 'Please enter a valid email address so we can reply.',
      });
      return;
    }
    if (trimmedMessage.length < 10) {
      setContactFeedback({
        type: 'error',
        text: 'Please write a short message (at least 10 characters).',
      });
      return;
    }

    setContactEmail('');
    setContactMessage('');
    setContactFeedback({
      type: 'success',
      text: 'Thanks for reaching out! Our student support team will follow up shortly.',
    });
  };

  return (
    <div className="min-h-screen bg-[#070B16] text-slate-100 flex flex-col">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-[#1A2442] bg-[#070B16]/90 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-xl"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-md shadow-violet-600/25">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              StudyFlow
            </span>
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
            aria-label="Primary"
          >
            <a
              href="#features"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#about"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <a
              href="#contact"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
            {!currentUser ? (
              <button
                type="button"
                onClick={onLogIn}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>
            ) : (
              <button
                type="button"
                onClick={onLogOut}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log Out
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 px-4 sm:px-5 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onGetStarted}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 px-4 sm:px-5 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#151F3B]">
          <div
            className="pointer-events-none absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-violet-600/15 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-1/6 h-80 w-80 rounded-full bg-blue-600/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold tracking-wide text-violet-300">
                  Built for focused students
                </p>
                <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-white leading-[1.08] text-balance">
                  Your studies. Your goals. Your future.
                </h1>
                <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-300 max-w-xl">
                  Organise your schoolwork, manage deadlines, track your progress,
                  and stay on top of your academic life — all in one place.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  {currentUser ? (
                    <>
                      <button
                        type="button"
                        onClick={onOpenDashboard}
                        className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-violet-600/25 transition-all hover:-translate-y-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        <span>Go to My Dashboard</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onLogOut}
                        className="min-h-[48px] inline-flex items-center justify-center rounded-xl border border-[#2B3963] bg-[#101830] hover:bg-[#162142] px-6 py-3 text-base font-semibold text-slate-200 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        Log Out
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={onGetStarted}
                        className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 px-7 py-3 text-base font-semibold text-white shadow-lg shadow-violet-600/25 transition-all hover:-translate-y-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        <span>Get Started</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onLogIn}
                        className="min-h-[48px] inline-flex items-center justify-center rounded-xl border border-[#2B3963] bg-[#101830] hover:bg-[#162142] px-7 py-3 text-base font-semibold text-slate-100 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        Log In
                      </button>
                    </>
                  )}
                </div>

                <div className="mt-8 pt-6 border-t border-[#1A2442] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-400">
                  <span>Every grade (K–12 to PhD)</span>
                  <span aria-hidden="true">·</span>
                  <span>20+ School subjects</span>
                  <span aria-hidden="true">·</span>
                  <span>Strict Focus &amp; Pomodoro</span>
                  <span aria-hidden="true">·</span>
                  <span>Grade-aware AI Study Helper</span>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="relative w-full overflow-hidden rounded-2xl border border-[#24325B] bg-[#0E152B] shadow-2xl">
                  {!imageError ? (
                    <img
                      src="/src/assets/images/hero_student_studying_1795858820379.jpg"
                      alt="A focused university student studying at a desk with a laptop, notebook, and warm desk lamp light"
                      referrerPolicy="no-referrer"
                      onError={() => setImageError(true)}
                      className="h-full w-full min-h-[280px] object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-[#121B36] via-[#0E152B] to-[#1A143B] p-8 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600/20 text-violet-300 border border-violet-500/30">
                        <GraduationCap className="h-8 w-8" />
                      </div>
                      <p className="mt-4 font-display text-lg font-semibold text-white">
                        Calm, structured study planning
                      </p>
                      <p className="mt-1 text-sm text-slate-400 max-w-xs">
                        Keep every assignment, course, and deadline organized in one distraction-free workspace.
                      </p>
                    </div>
                  )}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B16]/55 via-transparent to-transparent"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-violet-300">Core Capabilities</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Everything you need for a calmer semester
            </h2>
            <p className="mt-3 text-base text-slate-300 leading-relaxed">
              Designed for beginner students and busy schedules alike—turn scattered
              syllabi into clear daily action.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.index}
                  className={`${feature.span} rounded-2xl border border-[#1E2A4D] bg-[#0D1326] p-7 transition-colors hover:border-violet-500/40`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono-nums text-sm font-semibold text-violet-300">
                      {feature.index}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/20 to-blue-600/20 text-violet-300 border border-violet-500/20">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-300">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* About & Contact Split */}
        <section
          id="about"
          className="border-t border-[#151F3B] bg-[#090E1C]"
        >
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 space-y-4">
              <p className="text-sm font-semibold text-violet-300">About StudyFlow</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white text-balance">
                Built to replace sticky notes and missed deadlines
              </h2>
              <p className="text-base leading-relaxed text-slate-300">
                Most planners either feel like complex corporate project tools or
                bare-bones to-do lists. StudyFlow brings your coursework, deadlines,
                calendar, and completion stats together in a clean workspace you can
                learn in under two minutes.
              </p>
              <div className="pt-4 grid grid-cols-3 gap-4 border-t border-[#1A2442]">
                <div>
                  <p className="font-display text-2xl font-bold text-white font-mono-nums">
                    K–PhD
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Every grade level supported</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-white font-mono-nums">
                    20+
                  </p>
                  <p className="mt-1 text-xs text-slate-400">School subjects ready</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-white font-mono-nums">
                    7
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Integrated planning views</p>
                </div>
              </div>
            </div>

            <div
              id="contact"
              className="lg:col-span-6 rounded-2xl border border-[#1E2A4D] bg-[#0E152B] p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5">
                <Mail className="h-5 w-5 text-violet-400" />
                <h3 className="font-display text-xl font-bold text-white">
                  Questions or feedback?
                </h3>
              </div>
              <p className="mt-1.5 text-sm text-slate-300">
                Send a note to the StudyFlow team and we&apos;ll help you get settled in.
              </p>

              <form onSubmit={handleContactSubmit} noValidate className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Your Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@university.edu"
                    className="w-full min-h-[42px] rounded-xl border border-[#27355E] bg-[#080D1B] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={3}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="Ask a question about StudyFlow..."
                    className="w-full rounded-xl border border-[#27355E] bg-[#080D1B] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-none"
                  />
                </div>

                {contactFeedback && (
                  <p
                    className={`text-xs font-medium ${
                      contactFeedback.type === 'error'
                        ? 'text-red-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {contactFeedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 px-5 py-2 text-sm font-semibold text-white transition-all"
                >
                  <Send className="h-4 w-4" />
                  <span>Send Message</span>
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#182240] bg-[#070B16]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-bold text-white">
              StudyFlow
            </span>
            <span className="text-xs text-slate-400 ml-2">
              Student Academic Planner
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-400" aria-label="Footer">
            <a href="#about" className="hover:text-white transition-colors">
              About
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#contact" className="hover:text-white transition-colors">
              Contact
            </a>
            {!currentUser && (
              <>
                <button
                  type="button"
                  onClick={onLogIn}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Sign Up
                </button>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
};
