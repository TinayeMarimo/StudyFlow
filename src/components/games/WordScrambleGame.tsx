import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  SpellCheck,
} from 'lucide-react';
import {
  GameTier,
  WORD_SCRAMBLE_BANK,
  WordScrambleItem,
} from '../../data/learningGamesData';
import { playGameTone } from '../../utils/gameAudio';

interface WordScrambleGameProps {
  tier: GameTier;
  muted: boolean;
  onScoreSubmit: (score: number) => void;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

interface LetterTile {
  id: string;
  char: string;
  used: boolean;
}

function scrambleLetters(word: string): LetterTile[] {
  const letters = word.split('').map((char, idx) => ({
    id: `${idx}-${char}`,
    char,
    used: false,
  }));
  for (let attempt = 0; attempt < 6; attempt++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    if (letters.map((l) => l.char).join('') !== word) break;
  }
  return letters;
}

function pickRoundWords(tier: GameTier): WordScrambleItem[] {
  const pool = [...WORD_SCRAMBLE_BANK[tier]];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 6);
}

export const WordScrambleGame: React.FC<WordScrambleGameProps> = ({
  tier,
  muted,
  onScoreSubmit,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [words, setWords] = useState<WordScrambleItem[]>(() => pickRoundWords(tier));
  const [wordIndex, setWordIndex] = useState(0);
  const [tiles, setTiles] = useState<LetterTile[]>(() =>
    scrambleLetters(words[0].word)
  );
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solvedFeedback, setSolvedFeedback] = useState(false);

  const currentItem = words[wordIndex];

  const loadWord = useCallback((item: WordScrambleItem) => {
    setTiles(scrambleLetters(item.word));
    setPickedIds([]);
    setSolvedFeedback(false);
  }, []);

  const startRound = () => {
    const nextWords = pickRoundWords(tier);
    setWords(nextWords);
    setWordIndex(0);
    setScore(0);
    setHintsUsed(0);
    loadWord(nextWords[0]);
    setGameState('PLAYING');
    playGameTone('tap', muted);
  };

  const advanceWord = useCallback(
    (earnedScore: number) => {
      if (wordIndex + 1 >= words.length) {
        playGameTone('win', muted);
        onScoreSubmit(earnedScore);
        setGameState('ROUND_SUMMARY');
      } else {
        const nextIdx = wordIndex + 1;
        setWordIndex(nextIdx);
        loadWord(words[nextIdx]);
      }
    },
    [wordIndex, words, muted, onScoreSubmit, loadWord]
  );

  const handlePickTile = useCallback(
    (tileId: string) => {
      if (solvedFeedback || gameState !== 'PLAYING') return;
      const targetTile = tiles.find((t) => t.id === tileId && !t.used);
      if (!targetTile) return;

      const nextTiles = tiles.map((t) =>
        t.id === tileId ? { ...t, used: true } : t
      );
      const nextPicked = [...pickedIds, tileId];
      setTiles(nextTiles);
      setPickedIds(nextPicked);

      const formed = nextPicked
        .map((id) => nextTiles.find((t) => t.id === id)?.char || '')
        .join('');

      if (formed.length === currentItem.word.length) {
        if (formed === currentItem.word) {
          const pts = 20;
          const nextScore = score + pts;
          setScore(nextScore);
          setSolvedFeedback(true);
          playGameTone('correct', muted);
          window.setTimeout(() => advanceWord(nextScore), 850);
        } else {
          playGameTone('wrong', muted);
        }
      } else {
        playGameTone('tap', muted);
      }
    },
    [solvedFeedback, gameState, tiles, pickedIds, currentItem, score, muted, advanceWord]
  );

  const handleRemoveLast = useCallback(() => {
    if (solvedFeedback || pickedIds.length === 0) return;
    const lastId = pickedIds[pickedIds.length - 1];
    setPickedIds((prev) => prev.slice(0, -1));
    setTiles((prev) =>
      prev.map((t) => (t.id === lastId ? { ...t, used: false } : t))
    );
  }, [solvedFeedback, pickedIds]);

  const handleClearSlots = () => {
    if (solvedFeedback) return;
    setPickedIds([]);
    setTiles((prev) => prev.map((t) => ({ ...t, used: false })));
  };

  const handleHint = () => {
    if (solvedFeedback || pickedIds.length >= currentItem.word.length) return;
    // Find first mismatched position or next expected character
    let prefixLen = 0;
    for (let i = 0; i < pickedIds.length; i++) {
      const ch = tiles.find((t) => t.id === pickedIds[i])?.char;
      if (ch === currentItem.word[i]) {
        prefixLen++;
      } else {
        break;
      }
    }

    const validIds = pickedIds.slice(0, prefixLen);
    const neededChar = currentItem.word[prefixLen];
    const nextTile = tiles.find(
      (t) => t.char === neededChar && !validIds.includes(t.id)
    );
    if (!nextTile) return;

    const updatedPicked = [...validIds, nextTile.id];
    const updatedTiles = tiles.map((t) => ({
      ...t,
      used: updatedPicked.includes(t.id),
    }));

    setHintsUsed((h) => h + 1);
    setPickedIds(updatedPicked);
    setTiles(updatedTiles);

    const formed = updatedPicked
      .map((id) => updatedTiles.find((t) => t.id === id)?.char || '')
      .join('');
    if (formed === currentItem.word) {
      const nextScore = score + 10;
      setScore(nextScore);
      setSolvedFeedback(true);
      playGameTone('correct', muted);
      window.setTimeout(() => advanceWord(nextScore), 850);
    } else {
      playGameTone('tap', muted);
    }
  };

  const handleReshuffleAvailable = () => {
    if (solvedFeedback) return;
    setTiles((prev) => {
      const unused = prev.filter((t) => !t.used);
      const used = prev.filter((t) => t.used);
      for (let i = unused.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [unused[i], unused[j]] = [unused[j], unused[i]];
      }
      return [...used, ...unused];
    });
  };

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleRemoveLast();
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        const upper = e.key.toUpperCase();
        const match = tiles.find((t) => !t.used && t.char === upper);
        if (match) {
          handlePickTile(match.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, tiles, handlePickTile, handleRemoveLast]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/20">
          <SpellCheck className="h-7 w-7" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
          Word Scramble &amp; Spelling Bee
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Unscramble curriculum vocabulary using the clue. Tap letters or type on your
          keyboard to spell all 6 words!
        </p>
        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-7 py-3 text-sm font-semibold text-white shadow-md transition-all"
        >
          <Play className="h-4 w-4" />
          <span>Start Spelling Round</span>
        </button>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
          Spelling Mastery
        </p>
        <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
          {score} Points
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Completed {words.length} vocabulary words using {hintsUsed}{' '}
          {hintsUsed === 1 ? 'hint' : 'hints'}.
        </p>
        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Play Again</span>
        </button>
      </div>
    );
  }

  const formedWord = pickedIds
    .map((id) => tiles.find((t) => t.id === id)?.char || '')
    .join('');
  const isWrongAttempt =
    !solvedFeedback && formedWord.length === currentItem.word.length;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#1E2945]">
        <div className="flex items-center gap-4 text-sm font-mono-nums">
          <span className="font-bold text-slate-900 dark:text-white">
            Score: <span className="text-emerald-600 dark:text-emerald-400">{score}</span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Word {wordIndex + 1} / {words.length}
          </span>
        </div>
        <span className="text-xs font-semibold text-violet-600 dark:text-violet-300">
          Subject: {currentItem.subject}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#222E4B] bg-slate-50 dark:bg-[#0B1020] p-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Clue
        </p>
        <p className="mt-1 text-base font-medium text-slate-900 dark:text-white">
          {currentItem.clue}
        </p>
      </div>

      {/* Answer Slots */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {currentItem.word.split('').map((_, slotIdx) => {
          const id = pickedIds[slotIdx];
          const ch = id ? tiles.find((t) => t.id === id)?.char : '';
          return (
            <div
              key={slotIdx}
              className={`flex h-12 w-11 sm:h-13 sm:w-12 items-center justify-center rounded-xl border-2 font-mono-nums text-xl font-bold transition-colors ${
                solvedFeedback
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : isWrongAttempt
                    ? 'border-red-500 bg-red-50 dark:bg-red-500/20 text-red-700 dark:text-red-300'
                    : ch
                      ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/15 text-slate-900 dark:text-white'
                      : 'border-dashed border-slate-300 dark:border-[#2B3B63] text-slate-400'
              }`}
            >
              {ch}
            </div>
          );
        })}
      </div>

      {/* Scrambled Letter Pool */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            disabled={tile.used || solvedFeedback}
            onClick={() => handlePickTile(tile.id)}
            className={`min-h-[48px] min-w-[48px] rounded-xl border font-mono-nums text-lg font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
              tile.used
                ? 'border-slate-200 dark:border-[#1B243E] bg-slate-100 dark:bg-[#0A0F1D] text-transparent opacity-30'
                : 'border-slate-300 dark:border-[#2D3D67] bg-white dark:bg-[#17213E] text-slate-900 dark:text-white hover:border-violet-500 hover:-translate-y-0.5 shadow-sm'
            }`}
          >
            {tile.char}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={handleRemoveLast}
          disabled={pickedIds.length === 0 || solvedFeedback}
          className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#273556] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2442] disabled:opacity-40"
        >
          Undo Letter
        </button>
        <button
          type="button"
          onClick={handleClearSlots}
          disabled={pickedIds.length === 0 || solvedFeedback}
          className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#273556] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2442] disabled:opacity-40"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={handleReshuffleAvailable}
          disabled={solvedFeedback}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#273556] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2442]"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span>Shuffle</span>
        </button>
        <button
          type="button"
          onClick={handleHint}
          disabled={solvedFeedback}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          <span>Hint</span>
        </button>
      </div>

      {solvedFeedback && (
        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
          <span>Well spelled! +20 points</span>
        </div>
      )}
      {isWrongAttempt && (
        <p className="text-center text-xs font-medium text-red-500 dark:text-red-400">
          Not quite right—tap Clear or Undo Letter to adjust your spelling!
        </p>
      )}
    </div>
  );
};
