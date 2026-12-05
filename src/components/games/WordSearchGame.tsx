import React, { useEffect, useMemo, useState } from 'react';
import { Check, Grid3X3, Lightbulb, Play, RotateCcw } from 'lucide-react';
import {
  GameTier,
  WORD_SEARCH_THEMES,
  WordSearchTheme,
} from '../../data/learningGamesData';
import { playGameTone } from '../../utils/gameAudio';

interface WordSearchGameProps {
  tier: GameTier;
  muted: boolean;
  onScoreSubmit: (score: number) => void;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

interface PlacedWord {
  word: string;
  cells: { r: number; c: number }[];
  directionLabel: string;
}

interface GeneratedBoard {
  grid: string[][];
  placements: PlacedWord[];
}

function generateWordSearchBoard(
  theme: WordSearchTheme,
  allowDiagonal: boolean
): GeneratedBoard {
  const size = theme.gridSize;
  const grid: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => '')
  );
  const placements: PlacedWord[] = [];
  const dirs = allowDiagonal
    ? [
        { dr: 0, dc: 1, label: 'Horizontal (Across)' },
        { dr: 1, dc: 0, label: 'Vertical (Down)' },
        { dr: 1, dc: 1, label: 'Diagonal' },
      ]
    : [
        { dr: 0, dc: 1, label: 'Horizontal (Across)' },
        { dr: 1, dc: 0, label: 'Vertical (Down)' },
      ];

  const sortedWords = [...theme.words].sort((a, b) => b.length - a.length);

  for (const rawWord of sortedWords) {
    const word = rawWord.toUpperCase();
    let placed = false;

    for (let attempt = 0; attempt < 180 && !placed; attempt++) {
      const dir = dirs[Math.floor(Math.random() * dirs.length)];
      const r0 = Math.floor(Math.random() * size);
      const c0 = Math.floor(Math.random() * size);
      const rEnd = r0 + dir.dr * (word.length - 1);
      const cEnd = c0 + dir.dc * (word.length - 1);

      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;

      let fits = true;
      const cells: { r: number; c: number }[] = [];
      for (let i = 0; i < word.length; i++) {
        const rr = r0 + dir.dr * i;
        const cc = c0 + dir.dc * i;
        const existing = grid[rr][cc];
        if (existing !== '' && existing !== word[i]) {
          fits = false;
          break;
        }
        cells.push({ r: rr, c: cc });
      }

      if (fits) {
        cells.forEach((pos, idx) => {
          grid[pos.r][pos.c] = word[idx];
        });
        placements.push({ word, cells, directionLabel: dir.label });
        placed = true;
      }
    }
  }

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
      }
    }
  }

  return { grid, placements };
}

function getLineCells(
  start: { r: number; c: number },
  end: { r: number; c: number }
): { r: number; c: number }[] | null {
  const dr = end.r - start.r;
  const dc = end.c - start.c;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (steps === 0) return [start];
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;

  const stepR = dr === 0 ? 0 : dr / Math.abs(dr);
  const stepC = dc === 0 ? 0 : dc / Math.abs(dc);
  const cells: { r: number; c: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    cells.push({ r: start.r + stepR * i, c: start.c + stepC * i });
  }
  return cells;
}

export const WordSearchGame: React.FC<WordSearchGameProps> = ({
  tier,
  muted,
  onScoreSubmit,
}) => {
  const themes = WORD_SEARCH_THEMES[tier];
  const [themeIndex, setThemeIndex] = useState(0);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const currentTheme = themes[themeIndex % themes.length];

  const [board, setBoard] = useState<GeneratedBoard>(() =>
    generateWordSearchBoard(currentTheme, tier !== 'early')
  );
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [startCell, setStartCell] = useState<{ r: number; c: number } | null>(null);
  const [hintCell, setHintCell] = useState<{ r: number; c: number; text: string } | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Tap the first letter and last letter of any hidden word.'
  );

  const startRound = (nextThemeIdx = themeIndex) => {
    const theme = themes[nextThemeIdx % themes.length];
    setBoard(generateWordSearchBoard(theme, tier !== 'early'));
    setFoundWords([]);
    setStartCell(null);
    setHintCell(null);
    setHintsUsed(0);
    setStatusMessage('Tap the first letter and last letter of any hidden word.');
    setGameState('PLAYING');
    playGameTone('tap', muted);
  };

  useEffect(() => {
    setThemeIndex(0);
    setGameState('TITLE_MENU');
  }, [tier]);

  const foundCellKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const p of board.placements) {
      if (foundWords.includes(p.word)) {
        for (const cell of p.cells) {
          keys.add(`${cell.r}-${cell.c}`);
        }
      }
    }
    return keys;
  }, [board.placements, foundWords]);

  const handleCellClick = (r: number, c: number) => {
    if (gameState !== 'PLAYING') return;

    if (!startCell) {
      setStartCell({ r, c });
      setStatusMessage(
        `Start letter "${board.grid[r][c]}" selected — now tap the last letter of the word.`
      );
      playGameTone('tap', muted);
      return;
    }

    if (startCell.r === r && startCell.c === c) {
      setStartCell(null);
      setStatusMessage('Selection cleared. Tap the first letter of a word.');
      return;
    }

    const line = getLineCells(startCell, { r, c });
    if (!line) {
      setStartCell(null);
      setStatusMessage('Words run in a straight line (across, down, or diagonal). Try again!');
      playGameTone('wrong', muted);
      return;
    }

    const forward = line.map((p) => board.grid[p.r][p.c]).join('');
    const backward = forward.split('').reverse().join('');
    const matched = board.placements.find(
      (p) => !foundWords.includes(p.word) && (p.word === forward || p.word === backward)
    );

    if (matched) {
      const nextFound = [...foundWords, matched.word];
      setFoundWords(nextFound);
      setStartCell(null);
      setHintCell(null);
      setStatusMessage(`Found "${matched.word}"!`);
      playGameTone('correct', muted);

      if (nextFound.length === board.placements.length) {
        const finalScore = Math.max(50, board.placements.length * 25 - hintsUsed * 10);
        window.setTimeout(() => {
          playGameTone('win', muted);
          onScoreSubmit(finalScore);
          setGameState('ROUND_SUMMARY');
        }, 550);
      }
    } else {
      setStartCell(null);
      setStatusMessage(`"${forward}" is not on this word list. Try another line!`);
      playGameTone('wrong', muted);
    }
  };

  const handleHint = () => {
    const remaining = board.placements.find((p) => !foundWords.includes(p.word));
    if (!remaining) return;
    const first = remaining.cells[0];
    setHintsUsed((h) => h + 1);
    setHintCell({
      r: first.r,
      c: first.c,
      text: `Hint: "${remaining.word}" starts at row ${first.r + 1}, col ${first.c + 1} · ${remaining.directionLabel}`,
    });
    setStatusMessage(
      `Look for "${remaining.word}" starting at the highlighted golden letter (${remaining.directionLabel}).`
    );
    playGameTone('tap', muted);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/20">
          <Grid3X3 className="h-7 w-7" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
          School Word Search Explorer
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Spot hidden study words in a clean, large-letter puzzle grid. Tap a word&apos;s
          first letter and then its last letter to highlight it!
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {themes.map((t, idx) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setThemeIndex(idx)}
              className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                themeIndex === idx
                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-[#273556] text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.title} ({t.subject})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => startRound(themeIndex)}
          className="mt-6 min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 px-7 py-3 text-sm font-semibold text-white shadow-md transition-all"
        >
          <Play className="h-4 w-4" />
          <span>Open Puzzle</span>
        </button>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    const finalScore = Math.max(50, board.placements.length * 25 - hintsUsed * 10);
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-500">
          Puzzle Solved
        </p>
        <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
          {finalScore} Points
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Found all {board.placements.length} words in &ldquo;{currentTheme.title}&rdquo;.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => startRound(themeIndex)}
            className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const nextIdx = (themeIndex + 1) % themes.length;
              setThemeIndex(nextIdx);
              startRound(nextIdx);
            }}
            className="min-h-[46px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#273556] px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            Next Theme
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6 max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-[#1E2945]">
        <div>
          <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {currentTheme.title}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {foundWords.length} / {board.placements.length} words found · {statusMessage}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleHint}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Hint</span>
          </button>
          <button
            type="button"
            onClick={() => startRound(themeIndex)}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#273556] px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>New Grid</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 flex justify-center overflow-x-auto">
          <div
            className="grid gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${board.grid.length}, minmax(36px, 44px))`,
            }}
          >
            {board.grid.map((row, rIdx) =>
              row.map((letter, cIdx) => {
                const key = `${rIdx}-${cIdx}`;
                const isSelected = startCell?.r === rIdx && startCell?.c === cIdx;
                const isFound = foundCellKeys.has(key);
                const isHint = hintCell?.r === rIdx && hintCell?.c === cIdx;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCellClick(rIdx, cIdx)}
                    aria-label={`Row ${rIdx + 1} Column ${cIdx + 1} letter ${letter}`}
                    className={`h-10 sm:h-11 w-full rounded-lg border font-mono-nums text-base sm:text-lg font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                      isSelected
                        ? 'border-violet-500 bg-violet-600 text-white shadow-sm'
                        : isHint
                          ? 'border-amber-400 bg-amber-400/25 text-amber-700 dark:text-amber-200'
                          : isFound
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-[#243154] bg-slate-50 dark:bg-[#0C1224] text-slate-900 dark:text-slate-100 hover:border-violet-400'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#222E4B] bg-slate-50 dark:bg-[#0B1020] p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Words to Find
          </p>
          <ul className="space-y-2">
            {board.placements.map((p) => {
              const found = foundWords.includes(p.word);
              return (
                <li
                  key={p.word}
                  className={`flex items-center justify-between text-sm font-mono-nums font-semibold ${
                    found
                      ? 'text-emerald-600 dark:text-emerald-400 line-through'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span>{p.word}</span>
                  {found && <Check className="h-4 w-4 shrink-0" />}
                </li>
              );
            })}
          </ul>
          {hintCell && (
            <p className="pt-2 border-t border-slate-200 dark:border-[#1D2844] text-xs text-amber-600 dark:text-amber-300">
              {hintCell.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
