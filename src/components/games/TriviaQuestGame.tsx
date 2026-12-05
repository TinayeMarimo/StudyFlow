import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { GameTier, TRIVIA_BANK, TriviaQuestion } from '../../data/learningGamesData';
import { playGameTone } from '../../utils/gameAudio';

interface TriviaQuestGameProps {
  tier: GameTier;
  muted: boolean;
  onScoreSubmit: (score: number) => void;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

function shuffleQuestions(tier: GameTier): TriviaQuestion[] {
  const list = [...TRIVIA_BANK[tier]];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export const TriviaQuestGame: React.FC<TriviaQuestGameProps> = ({
  tier,
  muted,
  onScoreSubmit,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [questions, setQuestions] = useState<TriviaQuestion[]>(() => shuffleQuestions(tier));
  const [qIndex, setQIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const current = questions[qIndex];

  const startRound = () => {
    setQuestions(shuffleQuestions(tier));
    setQIndex(0);
    setSelectedIdx(null);
    setScore(0);
    setCorrectCount(0);
    setGameState('PLAYING');
    playGameTone('tap', muted);
  };

  useEffect(() => {
    setQuestions(shuffleQuestions(tier));
    setGameState('TITLE_MENU');
  }, [tier]);

  const handleSelectOption = (idx: number) => {
    if (selectedIdx !== null || gameState !== 'PLAYING') return;
    setSelectedIdx(idx);
    if (idx === current.correctIndex) {
      setScore((s) => s + 25);
      setCorrectCount((c) => c + 1);
      playGameTone('correct', muted);
    } else {
      playGameTone('wrong', muted);
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= questions.length) {
      playGameTone('win', muted);
      onScoreSubmit(score);
      setGameState('ROUND_SUMMARY');
    } else {
      setQIndex((i) => i + 1);
      setSelectedIdx(null);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-600 to-violet-600 text-white shadow-lg shadow-fuchsia-600/20">
          <Compass className="h-7 w-7" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
          World &amp; Science Trivia Quest
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Answer school trivia across Science, Geography, History, and Math—with a
          &ldquo;Did You Know?&rdquo; discovery fact after every question!
        </p>
        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-violet-600 hover:from-fuchsia-500 hover:to-violet-500 px-7 py-3 text-sm font-semibold text-white shadow-md transition-all"
        >
          <Play className="h-4 w-4" />
          <span>Start Trivia Quest</span>
        </button>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-500">
          Quest Complete
        </p>
        <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
          {score} Points
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 font-mono-nums">
          Answered {correctCount} out of {questions.length} questions accurately!
        </p>
        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Play Again</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-[#1E2945] text-sm font-mono-nums">
        <span className="font-bold text-slate-900 dark:text-white">
          Score: <span className="text-fuchsia-600 dark:text-fuchsia-400">{score}</span>
        </span>
        <span className="text-xs font-semibold text-violet-600 dark:text-violet-300">
          {current.subject} · Question {qIndex + 1}/{questions.length}
        </span>
      </div>

      <h4 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
        {current.question}
      </h4>

      <div className="space-y-2.5">
        {current.options.map((opt, idx) => {
          const isPicked = selectedIdx === idx;
          const isRight = idx === current.correctIndex;
          let cls =
            'border-slate-200 dark:border-[#263457] bg-slate-50 dark:bg-[#0D1428] hover:border-violet-500 text-slate-900 dark:text-white';
          if (selectedIdx !== null) {
            if (isRight) {
              cls =
                'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200';
            } else if (isPicked) {
              cls =
                'border-red-500 bg-red-50 dark:bg-red-500/15 text-red-800 dark:text-red-200';
            } else {
              cls = 'border-slate-200 dark:border-[#1E2945] opacity-55';
            }
          }

          return (
            <button
              key={opt}
              type="button"
              disabled={selectedIdx !== null}
              onClick={() => handleSelectOption(idx)}
              className={`w-full min-h-[50px] flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm sm:text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${cls}`}
            >
              <span>{opt}</span>
              {selectedIdx !== null && isRight && (
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              )}
              {selectedIdx !== null && isPicked && !isRight && (
                <XCircle className="h-5 w-5 text-red-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {selectedIdx !== null && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-50 dark:bg-violet-500/10 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-300 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                Did You Know?
              </p>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {current.fact}
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white"
            >
              <span>{qIndex + 1 >= questions.length ? 'See Results' : 'Next Question'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
