import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, CheckCircle2, Flame, Play, RotateCcw, Timer, XCircle } from 'lucide-react';
import { GameTier, generateMathQuestion, MathQuestion } from '../../data/learningGamesData';
import { playGameTone } from '../../utils/gameAudio';

interface MathSprintGameProps {
  tier: GameTier;
  muted: boolean;
  onScoreSubmit: (score: number) => void;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

export const MathSprintGame: React.FC<MathSprintGameProps> = ({
  tier,
  muted,
  onScoreSubmit,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [practiceUntimed, setPracticeUntimed] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [question, setQuestion] = useState<MathQuestion>(() => generateMathQuestion(tier));
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);

  const startRound = useCallback(() => {
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setAnsweredCount(0);
    setCorrectCount(0);
    setTimeLeft(60);
    setSelectedChoice(null);
    setFeedback(null);
    setQuestion(generateMathQuestion(tier));
    setGameState('PLAYING');
    playGameTone('tap', muted);
  }, [tier, muted]);

  useEffect(() => {
    if (gameState !== 'PLAYING' || practiceUntimed) return;
    if (timeLeft <= 0) {
      playGameTone('win', muted);
      onScoreSubmit(score);
      setGameState('ROUND_SUMMARY');
      return;
    }
    const timer = window.setTimeout(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [gameState, practiceUntimed, timeLeft, score, muted, onScoreSubmit]);

  const handleAnswer = useCallback(
    (choice: number) => {
      if (gameState !== 'PLAYING' || selectedChoice !== null) return;
      setSelectedChoice(choice);
      const isCorrect = choice === question.answer;
      setAnsweredCount((c) => c + 1);

      if (isCorrect) {
        const nextStreak = streak + 1;
        const pointsEarned = 10 + Math.min(nextStreak * 2, 20);
        const nextScore = score + pointsEarned;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setScore(nextScore);
        setCorrectCount((c) => c + 1);
        setFeedback({ correct: true, text: `Correct! +${pointsEarned} pts` });
        playGameTone('correct', muted);

        if (practiceUntimed && answeredCount + 1 >= 10) {
          window.setTimeout(() => {
            playGameTone('win', muted);
            onScoreSubmit(nextScore);
            setGameState('ROUND_SUMMARY');
          }, 700);
          return;
        }
      } else {
        setStreak(0);
        setFeedback({ correct: false, text: question.explanation });
        playGameTone('wrong', muted);

        if (practiceUntimed && answeredCount + 1 >= 10) {
          window.setTimeout(() => {
            playGameTone('win', muted);
            onScoreSubmit(score);
            setGameState('ROUND_SUMMARY');
          }, 1250);
          return;
        }
      }

      window.setTimeout(() => {
        setSelectedChoice(null);
        setFeedback(null);
        setQuestion(generateMathQuestion(tier));
      }, isCorrect ? 520 : 1250);
    },
    [
      gameState,
      selectedChoice,
      question,
      streak,
      score,
      muted,
      practiceUntimed,
      answeredCount,
      onScoreSubmit,
      tier,
    ]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1 && question.choices[idx] !== undefined) {
        handleAnswer(question.choices[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, question.choices, handleAnswer]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/20">
          <Calculator className="h-7 w-7" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
          Math Speed Sprint
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Solve mental math and equations matched to your grade tier. Build streaks for bonus
          points, and learn from instant explanations if you miss one.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPracticeUntimed(false)}
            className={`min-h-[42px] rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
              !practiceUntimed
                ? 'border-violet-500 bg-violet-600/15 text-violet-700 dark:text-violet-300'
                : 'border-slate-200 dark:border-[#263457] text-slate-600 dark:text-slate-300'
            }`}
          >
            60s Arcade Sprint
          </button>
          <button
            type="button"
            onClick={() => setPracticeUntimed(true)}
            className={`min-h-[42px] rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
              practiceUntimed
                ? 'border-emerald-500 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-[#263457] text-slate-600 dark:text-slate-300'
            }`}
          >
            Untimed 10-Question Practice
          </button>
        </div>

        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-7 py-3 text-sm font-semibold text-white shadow-md shadow-violet-600/25 transition-all"
        >
          <Play className="h-4 w-4" />
          <span>Start Game</span>
        </button>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    const accuracy = answeredCount === 0 ? 0 : Math.round((correctCount / answeredCount) * 100);
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-500 dark:text-amber-300">
          Round Complete
        </p>
        <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
          {score} Points
        </h3>
        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-slate-200 dark:border-[#222E4B] bg-slate-50 dark:bg-[#0B1020] p-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Correct</p>
            <p className="mt-1 font-mono-nums text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {correctCount}/{answeredCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Accuracy</p>
            <p className="mt-1 font-mono-nums text-lg font-bold text-slate-900 dark:text-white">
              {accuracy}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Best Streak</p>
            <p className="mt-1 font-mono-nums text-lg font-bold text-amber-500">
              {bestStreak}×
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Play Again</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
      {/* Unobtrusive HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
        <div className="flex items-center gap-4 text-sm font-mono-nums">
          <span className="font-bold text-slate-900 dark:text-white">
            Score: <span className="text-violet-600 dark:text-violet-400">{score}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-300">
            <Flame className="h-4 w-4" />
            <span>{streak}× streak</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          {practiceUntimed ? (
            <span className="text-xs font-semibold font-mono-nums text-emerald-600 dark:text-emerald-300">
              Question {Math.min(answeredCount + 1, 10)} / 10
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 text-sm font-bold font-mono-nums ${
                timeLeft <= 10
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              <Timer className="h-4 w-4" />
              <span>{timeLeft}s</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              onScoreSubmit(score);
              setGameState('ROUND_SUMMARY');
            }}
            className="rounded-lg border border-slate-200 dark:border-[#273556] px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            Finish
          </button>
        </div>
      </div>

      {/* Question Prompt */}
      <div className="py-4 text-center">
        <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white font-mono-nums">
          {question.prompt}
        </p>
        <p className="mt-2 text-xs text-slate-400">
          Pick an answer or press keys 1–4
        </p>
      </div>

      {/* Answer Tiles */}
      <div className="grid grid-cols-2 gap-3.5">
        {question.choices.map((choice, idx) => {
          const isPicked = selectedChoice === choice;
          const isRight = choice === question.answer;
          let tileClass =
            'border-slate-200 dark:border-[#263457] bg-slate-50 dark:bg-[#0D1428] hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-[#162040] text-slate-900 dark:text-white';
          if (selectedChoice !== null) {
            if (isRight) {
              tileClass =
                'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200';
            } else if (isPicked) {
              tileClass =
                'border-red-500 bg-red-50 dark:bg-red-500/20 text-red-800 dark:text-red-200';
            } else {
              tileClass = 'border-slate-200 dark:border-[#1E2945] opacity-55';
            }
          }

          return (
            <button
              key={`${choice}-${idx}`}
              type="button"
              disabled={selectedChoice !== null}
              onClick={() => handleAnswer(choice)}
              className={`min-h-[64px] relative flex items-center justify-center rounded-xl border-2 px-4 py-3 font-mono-nums text-2xl font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${tileClass}`}
            >
              <span className="absolute left-3 top-2 text-[11px] font-medium text-slate-400">
                {idx + 1}
              </span>
              <span>{choice}</span>
            </button>
          );
        })}
      </div>

      {/* Explicit Feedback */}
      <div className="min-h-[36px] flex items-center justify-center">
        {feedback && (
          <div
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${
              feedback.correct
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300'
            }`}
          >
            {feedback.correct ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>
    </div>
  );
};
