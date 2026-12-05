import React, { useEffect, useState } from 'react';
import { Check, Layers, Play, RotateCcw } from 'lucide-react';
import { GameTier, MATCH_PAIRS_BANK } from '../../data/learningGamesData';
import { playGameTone } from '../../utils/gameAudio';

interface MemoryMatchGameProps {
  tier: GameTier;
  muted: boolean;
  onScoreSubmit: (score: number) => void;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

interface CardItem {
  uid: string;
  pairId: string;
  label: string;
  subject: string;
  matched: boolean;
}

function buildDeck(tier: GameTier): CardItem[] {
  const pairs = MATCH_PAIRS_BANK[tier];
  const cards: CardItem[] = [];
  for (const p of pairs) {
    cards.push({ uid: `${p.id}-L`, pairId: p.id, label: p.left, subject: p.subject, matched: false });
    cards.push({ uid: `${p.id}-R`, pairId: p.id, label: p.right, subject: p.subject, matched: false });
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export const MemoryMatchGame: React.FC<MemoryMatchGameProps> = ({
  tier,
  muted,
  onScoreSubmit,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [cards, setCards] = useState<CardItem[]>(() => buildDeck(tier));
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const totalPairs = MATCH_PAIRS_BANK[tier].length;
  const matchedPairs = cards.filter((c) => c.matched).length / 2;

  const startRound = () => {
    setCards(buildDeck(tier));
    setFlippedUids([]);
    setMoves(0);
    setLocked(false);
    setGameState('PLAYING');
    playGameTone('tap', muted);
  };

  useEffect(() => {
    setCards(buildDeck(tier));
    setFlippedUids([]);
    setMoves(0);
    setLocked(false);
    setGameState('TITLE_MENU');
  }, [tier]);

  const handleFlip = (card: CardItem) => {
    if (gameState !== 'PLAYING' || locked || card.matched) return;
    if (flippedUids.includes(card.uid)) return;

    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);
    playGameTone('tap', muted);

    if (nextFlipped.length === 2) {
      setLocked(true);
      const nextMoves = moves + 1;
      setMoves(nextMoves);

      const first = cards.find((c) => c.uid === nextFlipped[0]);
      const second = cards.find((c) => c.uid === nextFlipped[1]);

      if (first && second && first.pairId === second.pairId) {
        const updated = cards.map((c) =>
          c.pairId === first.pairId ? { ...c, matched: true } : c
        );
        setCards(updated);
        setFlippedUids([]);
        setLocked(false);
        playGameTone('correct', muted);

        if (updated.every((c) => c.matched)) {
          const finalScore = Math.max(40, totalPairs * 25 - Math.max(0, nextMoves - totalPairs) * 5);
          window.setTimeout(() => {
            playGameTone('win', muted);
            onScoreSubmit(finalScore);
            setGameState('ROUND_SUMMARY');
          }, 500);
        }
      } else {
        window.setTimeout(() => {
          setFlippedUids([]);
          setLocked(false);
        }, 850);
      }
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-600/20">
          <Layers className="h-7 w-7" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
          Science &amp; Knowledge Memory Match
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Flip two cards at a time to pair {totalPairs} school concepts with their meanings,
          capitals, formulas, or symbols in as few moves as possible.
        </p>
        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 px-7 py-3 text-sm font-semibold text-white shadow-md transition-all"
        >
          <Play className="h-4 w-4" />
          <span>Deal Cards</span>
        </button>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    const finalScore = Math.max(40, totalPairs * 25 - Math.max(0, moves - totalPairs) * 5);
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-6 sm:p-8 text-center max-w-xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-500">
          All Pairs Matched
        </p>
        <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900 dark:text-white font-mono-nums">
          {finalScore} Points
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 font-mono-nums">
          Matched all {totalPairs} study pairs in {moves} moves!
        </p>
        <button
          type="button"
          onClick={startRound}
          className="mt-6 min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Play Again</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#222E4B] bg-white dark:bg-[#11182C] p-5 sm:p-6 max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-[#1E2945]">
        <div className="flex items-center gap-4 text-sm font-mono-nums">
          <span className="font-bold text-slate-900 dark:text-white">
            Pairs: <span className="text-sky-600 dark:text-sky-400">{matchedPairs}/{totalPairs}</span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">Moves: {moves}</span>
        </div>
        <button
          type="button"
          onClick={startRound}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#273556] px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#19233E]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restart</span>
        </button>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {cards.map((card) => {
          const isFaceUp = card.matched || flippedUids.includes(card.uid);
          return (
            <button
              key={card.uid}
              type="button"
              disabled={card.matched || locked}
              onClick={() => handleFlip(card)}
              aria-label={isFaceUp ? `${card.label} (${card.subject})` : 'Hidden study card'}
              className={`min-h-[96px] sm:min-h-[106px] rounded-xl border-2 p-3 flex flex-col items-center justify-center text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                card.matched
                  ? 'border-emerald-500/70 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                  : isFaceUp
                    ? 'border-sky-500 bg-sky-50 dark:bg-[#18264A] text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-[#263458] bg-gradient-to-br from-slate-100 to-slate-200/70 dark:from-[#161F3B] dark:to-[#0F162D] text-slate-400 hover:border-violet-400 hover:-translate-y-0.5'
              }`}
            >
              {isFaceUp ? (
                <>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                    {card.subject}
                  </span>
                  <span className="mt-1 font-display text-sm sm:text-base font-bold leading-snug">
                    {card.label}
                  </span>
                  {card.matched && (
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                      <Check className="h-3 w-3" /> Matched
                    </span>
                  )}
                </>
              ) : (
                <span className="font-display text-xl font-bold text-slate-400 dark:text-slate-500">
                  ?
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
