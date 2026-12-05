import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Compass,
  Gamepad2,
  Grid3X3,
  Layers,
  SpellCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GAME_TIER_OPTIONS,
  GameTier,
  gradeToGameTier,
} from '../data/learningGamesData';
import { StudentProfile } from '../types/planner';
import { TopicTrailHeader } from './TopicTrailHeader';
import { MathSprintGame } from './games/MathSprintGame';
import { MemoryMatchGame } from './games/MemoryMatchGame';
import { TriviaQuestGame } from './games/TriviaQuestGame';
import { WordScrambleGame } from './games/WordScrambleGame';
import { WordSearchGame } from './games/WordSearchGame';

export type SchoolGameId =
  | 'math-sprint'
  | 'word-scramble'
  | 'memory-match'
  | 'word-search'
  | 'trivia-quest';

interface LearningGamesViewProps {
  profile: StudentProfile;
}

const GAMES_CATALOG: {
  id: SchoolGameId;
  title: string;
  subject: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  gradient: string;
}[] = [
  {
    id: 'math-sprint',
    title: 'Math Speed Sprint',
    subject: 'Mathematics',
    description:
      'Practice mental arithmetic, multiplication, percentages, and algebra with instant feedback.',
    icon: Calculator,
    accent: '#8B5CF6',
    gradient: 'from-violet-600 to-indigo-600',
  },
  {
    id: 'word-scramble',
    title: 'Word Scramble & Spelling',
    subject: 'English & Vocabulary',
    description:
      'Unscramble key school terms from helpful clues with keyboard support and smart hints.',
    icon: SpellCheck,
    accent: '#10B981',
    gradient: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'memory-match',
    title: 'Science & Study Match',
    subject: 'Science & Geography',
    description:
      'Flip cards to match elements, capitals, formulas, and biology concepts in minimal moves.',
    icon: Layers,
    accent: '#0EA5E9',
    gradient: 'from-sky-500 to-indigo-600',
  },
  {
    id: 'word-search',
    title: 'Word Search Explorer',
    subject: 'Reading & Focus',
    description:
      'Discover hidden curriculum vocabulary across themed letter grids with guided hints.',
    icon: Grid3X3,
    accent: '#F59E0B',
    gradient: 'from-amber-500 to-orange-600',
  },
  {
    id: 'trivia-quest',
    title: 'World & Science Trivia',
    subject: 'History & Science',
    description:
      'Test your knowledge across Africa, Earth science, and math with "Did You Know?" facts.',
    icon: Compass,
    accent: '#D946EF',
    gradient: 'from-fuchsia-600 to-violet-600',
  },
];

const BEST_SCORES_STORAGE_KEY = 'studyflow_game_best_scores_v1';

export const LearningGamesView: React.FC<LearningGamesViewProps> = ({ profile }) => {
  const [tier, setTier] = useState<GameTier>(() =>
    gradeToGameTier(profile.gradeOrProgram)
  );
  const [activeGameId, setActiveGameId] = useState<SchoolGameId | null>(null);
  const [muted, setMuted] = useState(false);
  const [bestScores, setBestScores] = useState<Partial<Record<SchoolGameId, number>>>(() => {
    try {
      const raw = localStorage.getItem(BEST_SCORES_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Partial<Record<SchoolGameId, number>>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    setTier(gradeToGameTier(profile.gradeOrProgram));
  }, [profile.gradeOrProgram]);

  const handleScoreSubmit = (gameId: SchoolGameId, newScore: number) => {
    setBestScores((prev) => {
      const existing = prev[gameId] || 0;
      if (newScore <= existing) return prev;
      const updated = { ...prev, [gameId]: newScore };
      try {
        localStorage.setItem(BEST_SCORES_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });
  };

  const activeGame = GAMES_CATALOG.find((g) => g.id === activeGameId) || null;
  const activeTierMeta = GAME_TIER_OPTIONS.find((t) => t.id === tier) || GAME_TIER_OPTIONS[1];

  return (
    <div className="space-y-6">
      {/* Header & Grade Tier Switcher */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/20">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <TopicTrailHeader
              key={activeGame ? activeGame.id : 'arcade-lobby'}
              title={activeGame ? activeGame.title : 'Learning Games'}
              subtitle={
                activeGame
                  ? `${activeGame.subject} · ${activeTierMeta.label} (${activeTierMeta.grades})`
                  : `Fun school challenges calibrated for ${activeTierMeta.label} (${activeTierMeta.grades})`
              }
              accentColor={activeGame?.accent || '#8B5CF6'}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label htmlFor="games-tier-select" className="sr-only">
              Select game difficulty level
            </label>
            <select
              id="games-tier-select"
              value={tier}
              onChange={(e) => setTier(e.target.value as GameTier)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#273556] bg-slate-50 dark:bg-[#0B1020] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-violet-500 focus:outline-none"
            >
              {GAME_TIER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.grades})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute game sound effects' : 'Mute game sound effects'}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#273556] bg-white dark:bg-[#172038] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1F2B4B]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>

            {activeGame && (
              <button
                type="button"
                onClick={() => setActiveGameId(null)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-600/10 px-3.5 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-600/20"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All Games</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Active Game Stage or Arcade Catalog */}
      {!activeGame ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {GAMES_CATALOG.map((game) => {
            const Icon = game.icon;
            const best = bestScores[game.id];
            return (
              <article
                key={game.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 transition-all hover:border-violet-500/45 hover:-translate-y-0.5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${game.gradient} text-white shadow-md`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    {best !== undefined && best > 0 && (
                      <span className="font-mono-nums text-xs font-semibold text-amber-600 dark:text-amber-300">
                        Best: {best} pts
                      </span>
                    )}
                  </div>

                  <p className="mt-4 text-xs font-semibold text-violet-600 dark:text-violet-300">
                    {game.subject}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                    {game.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {game.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveGameId(game.id)}
                  className={`mt-6 w-full min-h-[44px] rounded-xl bg-gradient-to-r ${game.gradient} px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500`}
                >
                  Play {game.title}
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <div>
          {activeGame.id === 'math-sprint' && (
            <MathSprintGame
              tier={tier}
              muted={muted}
              onScoreSubmit={(s) => handleScoreSubmit('math-sprint', s)}
            />
          )}
          {activeGame.id === 'word-scramble' && (
            <WordScrambleGame
              tier={tier}
              muted={muted}
              onScoreSubmit={(s) => handleScoreSubmit('word-scramble', s)}
            />
          )}
          {activeGame.id === 'memory-match' && (
            <MemoryMatchGame
              tier={tier}
              muted={muted}
              onScoreSubmit={(s) => handleScoreSubmit('memory-match', s)}
            />
          )}
          {activeGame.id === 'word-search' && (
            <WordSearchGame
              tier={tier}
              muted={muted}
              onScoreSubmit={(s) => handleScoreSubmit('word-search', s)}
            />
          )}
          {activeGame.id === 'trivia-quest' && (
            <TriviaQuestGame
              tier={tier}
              muted={muted}
              onScoreSubmit={(s) => handleScoreSubmit('trivia-quest', s)}
            />
          )}
        </div>
      )}
    </div>
  );
};
