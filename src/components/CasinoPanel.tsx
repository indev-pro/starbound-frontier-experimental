import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Spade,
  Sparkles,
  Coins,
  RotateCw,
  Crown,
  Ticket,
  ScrollText,
  X,
  Eraser,
  Fuel,
  Cpu,
  Hexagon,
  Zap,
  Rocket,
} from 'lucide-react';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import { PlayerState, StarSystem } from '../types/game';
import { CASINO_IMAGES } from '../data/casinoAssets';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

interface CasinoPanelProps {
  system: StarSystem;
  player: PlayerState;
  onCasinoDelta: (deltaCredits: number, summary: string) => void;
}

type CasinoGame = 'dice' | 'blackjack' | 'slots' | 'poker' | 'lotto';

interface Card {
  suit: '♠' | '♥' | '♦' | '♣';
  rank: string;
  value: number;
}

const SUITS: ('♠' | '♥' | '♦' | '♣')[] = ['♠', '♥', '♦', '♣'];
const RANKS: { rank: string; value: number }[] = [
  { rank: '2', value: 2 },
  { rank: '3', value: 3 },
  { rank: '4', value: 4 },
  { rank: '5', value: 5 },
  { rank: '6', value: 6 },
  { rank: '7', value: 7 },
  { rank: '8', value: 8 },
  { rank: '9', value: 9 },
  { rank: '10', value: 10 },
  { rank: 'J', value: 10 },
  { rank: 'Q', value: 10 },
  { rank: 'K', value: 10 },
  { rank: 'A', value: 11 },
];

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const r of RANKS) {
      deck.push({ suit, rank: r.rank, value: r.value });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handTotal(cards: Card[]): number {
  let total = cards.reduce((s, c) => s + c.value, 0);
  let aces = cards.filter((c) => c.rank === 'A').length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function pokerRankValue(rank: string): number {
  if (rank === 'A') return 14;
  if (rank === 'K') return 13;
  if (rank === 'Q') return 12;
  if (rank === 'J') return 11;
  return Number(rank);
}

interface PokerEvaluation {
  label: string;
  multiplier: number;
}

function evaluatePokerHand(cards: Card[]): PokerEvaluation {
  if (cards.length < 5) return { label: 'High Card', multiplier: 0 };
  const ranks = cards.map((c) => pokerRankValue(c.rank)).sort((a, b) => a - b);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);

  const counts = new Map<number, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const freq = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  const uniqueRanks = Array.from(new Set(ranks));
  let isStraight = false;
  if (uniqueRanks.length === 5) {
    if (ranks[4] - ranks[0] === 4) {
      isStraight = true;
    } else if (
      ranks[0] === 2 &&
      ranks[1] === 3 &&
      ranks[2] === 4 &&
      ranks[3] === 5 &&
      ranks[4] === 14
    ) {
      isStraight = true;
    }
  }

  const isRoyal =
    isFlush &&
    isStraight &&
    ranks[0] === 10 &&
    ranks[4] === 14;

  if (isRoyal) return { label: 'Royal Flush', multiplier: 250 };
  if (isFlush && isStraight) return { label: 'Straight Flush', multiplier: 50 };
  if (freq[0][1] === 4) return { label: 'Four of a Kind', multiplier: 25 };
  if (freq[0][1] === 3 && freq[1]?.[1] === 2) return { label: 'Full House', multiplier: 9 };
  if (isFlush) return { label: 'Flush', multiplier: 6 };
  if (isStraight) return { label: 'Straight', multiplier: 4 };
  if (freq[0][1] === 3) return { label: 'Three of a Kind', multiplier: 3 };
  if (freq[0][1] === 2 && freq[1]?.[1] === 2) return { label: 'Two Pair', multiplier: 2 };
  if (freq[0][1] === 2 && freq[0][0] >= 11) {
    return { label: 'Jacks or Better', multiplier: 1.5 };
  }
  if (freq[0][1] === 2) {
    return { label: 'Low Pair', multiplier: 0 };
  }
  return { label: 'High Card', multiplier: 0 };
}

const SLOT_SYMBOLS = [
  { id: 'ore', label: 'Ore', mult3: 4, mult2: 1.5, color: 'text-zinc-300' },
  { id: 'cell', label: 'Cell', mult3: 6, mult2: 1.8, color: 'text-sky-400' },
  { id: 'chip', label: 'Chip', mult3: 10, mult2: 2.2, color: 'text-emerald-400' },
  { id: 'core', label: 'Core', mult3: 18, mult2: 3.0, color: 'text-amber-400' },
  { id: 'seven', label: '777', mult3: 35, mult2: 4.5, color: 'text-rose-400' },
] as const;

interface LottoSymbolDef {
  id: 'fuel' | 'coil' | 'alloy' | 'core' | 'apex';
  label: string;
  mult: number;
  color: string;
}

const LOTTO_SYMBOLS: LottoSymbolDef[] = [
  { id: 'fuel', label: 'Fuel Cell', mult: 1, color: 'text-sky-300' },
  { id: 'coil', label: 'Ion Coil', mult: 2, color: 'text-emerald-300' },
  { id: 'alloy', label: 'Alloy Bar', mult: 4, color: 'text-violet-300' },
  { id: 'core', label: 'Quantum Core', mult: 10, color: 'text-amber-300' },
  { id: 'apex', label: 'Apex Craft', mult: 25, color: 'text-rose-300' },
];

interface LottoCell {
  id: number;
  symbol: LottoSymbolDef;
  scratched: boolean;
}

interface LottoTicket {
  cost: number;
  cells: LottoCell[];
  winningSymbolId: LottoSymbolDef['id'] | null;
  prize: number;
  settled: boolean;
}

function generateScratchTicket(cost: number): LottoTicket {
  const roll = Math.random();
  let winningSymbol: LottoSymbolDef | null = null;
  if (roll < 0.035) winningSymbol = LOTTO_SYMBOLS[4]; // 25x
  else if (roll < 0.10) winningSymbol = LOTTO_SYMBOLS[3]; // 10x
  else if (roll < 0.20) winningSymbol = LOTTO_SYMBOLS[2]; // 4x
  else if (roll < 0.33) winningSymbol = LOTTO_SYMBOLS[1]; // 2x
  else if (roll < 0.48) winningSymbol = LOTTO_SYMBOLS[0]; // 1x

  const picked: LottoSymbolDef[] = [];
  const counts: Record<string, number> = {};

  if (winningSymbol) {
    picked.push(winningSymbol, winningSymbol, winningSymbol);
    counts[winningSymbol.id] = 3;
  }

  // Fill remaining cells up to 9 ensuring no non-winning symbol appears 3 times
  const pool = LOTTO_SYMBOLS.filter((s) => s.id !== winningSymbol?.id);
  while (picked.length < 9) {
    const candidates = pool.filter((s) => (counts[s.id] ?? 0) < 2);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    picked.push(chosen);
    counts[chosen.id] = (counts[chosen.id] ?? 0) + 1;
  }

  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }

  return {
    cost,
    cells: picked.map((symbol, idx) => ({
      id: idx,
      symbol,
      scratched: false,
    })),
    winningSymbolId: winningSymbol ? winningSymbol.id : null,
    prize: winningSymbol ? Math.round(cost * winningSymbol.mult) : 0,
    settled: false,
  };
}

function renderLottoIcon(id: LottoSymbolDef['id'], className: string) {
  switch (id) {
    case 'fuel':
      return <Fuel className={className} />;
    case 'coil':
      return <Zap className={className} />;
    case 'alloy':
      return <Hexagon className={className} />;
    case 'core':
      return <Cpu className={className} />;
    case 'apex':
      return <Rocket className={className} />;
  }
}

const CHIP_STYLES: Record<
  number,
  { ring: string; inner: string; text: string }
> = {
  50: {
    ring: 'border-cyan-400/90 bg-cyan-950/90 shadow-[0_0_12px_rgba(34,211,238,0.3)]',
    inner: 'border-cyan-300/60',
    text: 'text-cyan-100',
  },
  100: {
    ring: 'border-rose-400/90 bg-rose-950/90 shadow-[0_0_12px_rgba(251,113,133,0.3)]',
    inner: 'border-rose-300/60',
    text: 'text-rose-100',
  },
  250: {
    ring: 'border-sky-400/90 bg-slate-900/95 shadow-[0_0_12px_rgba(56,189,248,0.3)]',
    inner: 'border-sky-300/60',
    text: 'text-sky-100',
  },
  500: {
    ring: 'border-emerald-400/90 bg-emerald-950/90 shadow-[0_0_12px_rgba(52,211,153,0.3)]',
    inner: 'border-emerald-300/60',
    text: 'text-emerald-100',
  },
  1000: {
    ring: 'border-amber-400/90 bg-amber-950/90 shadow-[0_0_14px_rgba(251,191,36,0.35)]',
    inner: 'border-amber-300/60',
    text: 'text-amber-100',
  },
  2500: {
    ring: 'border-violet-400/90 bg-violet-950/90 shadow-[0_0_14px_rgba(167,139,250,0.35)]',
    inner: 'border-violet-300/60',
    text: 'text-violet-100',
  },
};

const CosmicCardView: React.FC<{
  card?: Card;
  hidden?: boolean;
  held?: boolean;
  clickable?: boolean;
  onClick?: () => void;
  cardBackUrl: string;
  cardBackFailed: boolean;
  onCardBackError: () => void;
  compact?: boolean;
}> = ({
  card,
  hidden = false,
  held = false,
  clickable = false,
  onClick,
  cardBackUrl,
  cardBackFailed,
  onCardBackError,
  compact = false,
}) => {
  const sizeClass = compact ? 'w-14 h-20' : 'w-16 h-24 sm:w-20 sm:h-28';
  const isRed = card?.suit === '♥' || card?.suit === '♦';

  if (hidden || !card) {
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden border border-cyan-400/50 bg-[#0A1022] shadow-[0_8px_20px_rgba(0,0,0,0.65)] relative shrink-0`}
      >
        {!cardBackFailed && cardBackUrl ? (
          <img
            src={cardBackUrl}
            alt="Cosmic card back"
            referrerPolicy="no-referrer"
            onError={onCardBackError}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-950 via-slate-900 to-cyan-950 text-cyan-300 text-lg">
            ✦
          </div>
        )}
      </div>
    );
  }

  const Tag = clickable ? 'button' : 'div';

  return (
    <Tag
      {...(clickable ? { type: 'button' as const, onClick } : {})}
      className={`${sizeClass} rounded-xl relative flex flex-col justify-between p-1.5 sm:p-2 shrink-0 select-none transition-transform duration-150 ${
        held
          ? '-translate-y-2 border-2 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
          : isRed
          ? 'border border-rose-400/60 shadow-[0_8px_20px_rgba(0,0,0,0.6)]'
          : 'border border-cyan-400/60 shadow-[0_8px_20px_rgba(0,0,0,0.6)]'
      } ${
        clickable
          ? 'cursor-pointer hover:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-amber-400'
          : ''
      } bg-gradient-to-br from-[#0F172A] via-[#090D1A] to-[#121C36]`}
    >
      {held && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-amber-400 text-zinc-950 text-[9px] font-mono font-bold tracking-wider uppercase shadow">
          Hold
        </span>
      )}
      <div className="flex items-start justify-between w-full leading-none">
        <span
          className={`font-mono font-bold ${
            compact ? 'text-xs' : 'text-sm sm:text-base'
          } ${isRed ? 'text-rose-300' : 'text-cyan-200'}`}
        >
          {card.rank}
        </span>
        <span
          className={`${compact ? 'text-xs' : 'text-xs sm:text-sm'} ${
            isRed ? 'text-rose-400' : 'text-cyan-300'
          }`}
        >
          {card.suit}
        </span>
      </div>

      <div
        className={`self-center leading-none ${
          compact ? 'text-xl' : 'text-2xl sm:text-3xl'
        } ${
          isRed
            ? 'text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.65)]'
            : 'text-cyan-300 drop-shadow-[0_0_8px_rgba(103,232,249,0.65)]'
        }`}
      >
        {card.suit}
      </div>

      <div className="flex items-end justify-end w-full leading-none">
        <span
          className={`font-mono font-bold rotate-180 ${
            compact ? 'text-xs' : 'text-xs sm:text-sm'
          } ${isRed ? 'text-rose-300' : 'text-cyan-200'}`}
        >
          {card.rank}
        </span>
      </div>
    </Tag>
  );
};

export const CasinoPanel: React.FC<CasinoPanelProps> = ({
  system,
  player,
  onCasinoDelta,
}) => {
  const [activeGame, setActiveGame] = useState<CasinoGame>('dice');
  const [ledgerOpen, setLedgerOpen] = useState(false);

  useRightClickBack(
    ledgerOpen,
    () => {
      soundFX.playClick();
      setLedgerOpen(false);
    },
    60
  );
  const [history, setHistory] = useState<
    { id: string; game: string; result: string; delta: number }[]
  >([]);

  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const markImgError = (key: string) =>
    setImgErrors((prev) => ({ ...prev, [key]: true }));

  const tableMax =
    system.security === 'Lawless'
      ? 10000
      : system.security === 'Contested'
      ? 5000
      : 2500;

  const pushHistory = (game: string, result: string, delta: number) => {
    setHistory((prev) => [
      { id: `${Date.now()}_${Math.random()}`, game, result, delta },
      ...prev.slice(0, 11),
    ]);
  };

  // --- 1. NEBULA DICE STATE ---
  const [diceBet, setDiceBet] = useState(100);
  const [dicePick, setDicePick] = useState<'under' | 'seven' | 'over' | 'doubles'>('over');
  const [diceRolling, setDiceRolling] = useState(false);
  const [diceValues, setDiceValues] = useState<[number, number]>([4, 5]);
  const [diceOutcomeText, setDiceOutcomeText] = useState<string | null>(null);
  const [diceEngaged, setDiceEngaged] = useState(false);

  const diceTimerRef = useRef<number | null>(null);
  const slotTimerRef = useRef<number | null>(null);
  const pokerOutcomeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    soundFX.startCasinoAmbience();
    return () => {
      soundFX.stopCasinoAmbience();
      if (diceTimerRef.current !== null) {
        window.clearTimeout(diceTimerRef.current);
      }
      if (slotTimerRef.current !== null) {
        window.clearTimeout(slotTimerRef.current);
      }
      if (pokerOutcomeTimerRef.current !== null) {
        window.clearTimeout(pokerOutcomeTimerRef.current);
      }
    };
  }, []);

  const handleRollDice = () => {
    const wager = Math.min(diceBet, player.credits, tableMax);
    if (wager <= 0 || diceRolling) return;
    soundFX.playDiceRoll();
    setDiceEngaged(true);
    setDiceRolling(true);
    setDiceOutcomeText(null);

    if (diceTimerRef.current !== null) {
      window.clearTimeout(diceTimerRef.current);
    }
    diceTimerRef.current = window.setTimeout(() => {
      diceTimerRef.current = null;
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const sum = d1 + d2;
      setDiceValues([d1, d2]);
      setDiceRolling(false);

      let mult = 0;
      if (dicePick === 'under' && sum < 7) mult = 2.1;
      else if (dicePick === 'over' && sum > 7) mult = 2.1;
      else if (dicePick === 'seven' && sum === 7) mult = 5.0;
      else if (dicePick === 'doubles' && d1 === d2) mult = 5.2;

      if (mult > 0) {
        const profit = Math.round(wager * (mult - 1));
        const msg = `Rolled ${d1} + ${d2} (${sum}) — Won +${profit.toLocaleString()} cr`;
        setDiceOutcomeText(msg);
        soundFX.playCasinoWin();
        onCasinoDelta(profit, `Nebula Dice win (+${profit.toLocaleString()} cr) at ${system.name}`);
        pushHistory('Nebula Dice', `${d1}+${d2}=${sum} (${dicePick})`, profit);
      } else {
        const msg = `Rolled ${d1} + ${d2} (${sum}) — Lost ${wager.toLocaleString()} cr`;
        setDiceOutcomeText(msg);
        soundFX.playCasinoLoss();
        onCasinoDelta(-wager, `Nebula Dice loss (-${wager.toLocaleString()} cr) at ${system.name}`);
        pushHistory('Nebula Dice', `${d1}+${d2}=${sum} (${dicePick})`, -wager);
      }
    }, 320);
  };

  // --- 2. MERIDIAN BLACKJACK STATE ---
  const [bjBet, setBjBet] = useState(100);
  const [bjDeck, setBjDeck] = useState<Card[]>([]);
  const [bjPlayerCards, setBjPlayerCards] = useState<Card[]>([]);
  const [bjDealerCards, setBjDealerCards] = useState<Card[]>([]);
  const [bjPhase, setBjPhase] = useState<'betting' | 'playing' | 'resolved'>('betting');
  const [bjActiveWager, setBjActiveWager] = useState(0);
  const [bjMessage, setBjMessage] = useState<string>('Select a chip stake and deal.');

  const resolveBlackjack = (
    pCards: Card[],
    dCards: Card[],
    wager: number,
    deckLeft: Card[]
  ) => {
    const currDealer = [...dCards];
    let idx = 0;
    while (handTotal(currDealer) < 17 && idx < deckLeft.length) {
      currDealer.push(deckLeft[idx]);
      idx++;
    }
    setBjDealerCards(currDealer);
    setBjPhase('resolved');

    const pScore = handTotal(pCards);
    const dScore = handTotal(currDealer);

    if (pScore > 21) {
      setBjMessage(`Bust at ${pScore} — Dealer takes ${wager.toLocaleString()} cr.`);
      soundFX.playCasinoLoss();
      onCasinoDelta(-wager, `Blackjack bust (-${wager.toLocaleString()} cr)`);
      pushHistory('Blackjack', `Bust (${pScore} vs ${dScore})`, -wager);
    } else if (dScore > 21 || pScore > dScore) {
      const isNatural = pCards.length === 2 && pScore === 21;
      const profit = isNatural ? Math.round(wager * 1.5) : wager;
      setBjMessage(
        isNatural
          ? `Blackjack! Paid +${profit.toLocaleString()} cr (3:2).`
          : `You win ${pScore} vs ${dScore} — +${profit.toLocaleString()} cr.`
      );
      soundFX.playCasinoWin();
      onCasinoDelta(profit, `Blackjack win (+${profit.toLocaleString()} cr)`);
      pushHistory('Blackjack', `Win (${pScore} vs ${dScore})`, profit);
    } else if (pScore === dScore) {
      setBjMessage(`Push at ${pScore} — Wager returned.`);
      soundFX.playCasinoChip();
      pushHistory('Blackjack', `Push (${pScore})`, 0);
    } else {
      setBjMessage(`Dealer wins ${dScore} vs ${pScore} — Lost ${wager.toLocaleString()} cr.`);
      soundFX.playCasinoLoss();
      onCasinoDelta(-wager, `Blackjack loss (-${wager.toLocaleString()} cr)`);
      pushHistory('Blackjack', `Loss (${pScore} vs ${dScore})`, -wager);
    }
  };

  const handleDealBlackjack = () => {
    const wager = Math.min(bjBet, player.credits, tableMax);
    if (wager <= 0) return;
    const deck = createDeck();
    const pCards = [deck[0], deck[2]];
    const dCards = [deck[1], deck[3]];
    const rest = deck.slice(4);

    soundFX.playCardShuffle();
    setBjDeck(rest);
    setBjPlayerCards(pCards);
    setBjDealerCards(dCards);
    setBjActiveWager(wager);

    const pScore = handTotal(pCards);
    const dScore = handTotal(dCards);

    if (pScore === 21 || dScore === 21) {
      resolveBlackjack(pCards, dCards, wager, rest);
    } else {
      setBjPhase('playing');
      setBjMessage(`Your hand: ${pScore} — Hit, Stand, or Double Down.`);
    }
  };

  const handleBjHit = () => {
    if (bjPhase !== 'playing' || bjDeck.length === 0) return;
    const nextCard = bjDeck[0];
    const rest = bjDeck.slice(1);
    const nextP = [...bjPlayerCards, nextCard];
    setBjPlayerCards(nextP);
    setBjDeck(rest);
    soundFX.playCardSnap();
    const score = handTotal(nextP);
    if (score >= 21) {
      resolveBlackjack(nextP, bjDealerCards, bjActiveWager, rest);
    } else {
      setBjMessage(`Your hand: ${score} — Hit or Stand.`);
    }
  };

  const handleBjStand = () => {
    if (bjPhase !== 'playing') return;
    soundFX.playCasinoChip();
    resolveBlackjack(bjPlayerCards, bjDealerCards, bjActiveWager, bjDeck);
  };

  const handleBjDouble = () => {
    if (
      bjPhase !== 'playing' ||
      bjPlayerCards.length !== 2 ||
      player.credits < bjActiveWager * 2
    ) {
      return;
    }
    const doubledWager = bjActiveWager * 2;
    const nextCard = bjDeck[0];
    const rest = bjDeck.slice(1);
    const nextP = [...bjPlayerCards, nextCard];
    soundFX.playCardSnap();
    setBjPlayerCards(nextP);
    setBjDeck(rest);
    setBjActiveWager(doubledWager);
    resolveBlackjack(nextP, bjDealerCards, doubledWager, rest);
  };

  // --- 3. VOID SPINNER (SLOTS) STATE ---
  const [slotBet, setSlotBet] = useState(100);
  const [slotSpinning, setSlotSpinning] = useState(false);
  const [reels, setReels] = useState<[number, number, number]>([0, 2, 3]);
  const [slotResult, setSlotResult] = useState<string | null>(null);
  const [slotEngaged, setSlotEngaged] = useState(false);

  const pickWeightedSymbol = () => {
    const r = Math.random();
    if (r < 0.36) return 0;
    if (r < 0.64) return 1;
    if (r < 0.83) return 2;
    if (r < 0.94) return 3;
    return 4;
  };

  const handleSpinSlots = () => {
    const wager = Math.min(slotBet, player.credits, tableMax);
    if (wager <= 0 || slotSpinning) return;
    soundFX.playSlotSpin();
    setSlotEngaged(true);
    setSlotSpinning(true);
    setSlotResult(null);

    if (slotTimerRef.current !== null) {
      window.clearTimeout(slotTimerRef.current);
    }
    slotTimerRef.current = window.setTimeout(() => {
      slotTimerRef.current = null;
      const r1 = pickWeightedSymbol();
      const r2 = pickWeightedSymbol();
      const r3 = pickWeightedSymbol();
      setReels([r1, r2, r3]);
      setSlotSpinning(false);

      let mult = 0;
      if (r1 === r2 && r2 === r3) {
        mult = SLOT_SYMBOLS[r1].mult3;
      } else if (r1 === r2 || r2 === r3 || r1 === r3) {
        const matchIdx = r1 === r2 ? r1 : r2 === r3 ? r2 : r1;
        mult = SLOT_SYMBOLS[matchIdx].mult2;
      }

      if (mult > 0) {
        const profit = Math.round(wager * (mult - 1));
        const label =
          r1 === r2 && r2 === r3
            ? `Triple ${SLOT_SYMBOLS[r1].label}!`
            : 'Matched Pair!';
        setSlotResult(`${label} Won +${profit.toLocaleString()} cr (${mult}x).`);
        soundFX.playCasinoWin();
        onCasinoDelta(profit, `Void Spinner ${label} (+${profit.toLocaleString()} cr)`);
        pushHistory(
          'Void Spinner',
          `${SLOT_SYMBOLS[r1].label}-${SLOT_SYMBOLS[r2].label}-${SLOT_SYMBOLS[r3].label}`,
          profit
        );
      } else {
        setSlotResult(`No match — Lost ${wager.toLocaleString()} cr.`);
        soundFX.playCasinoLoss();
        onCasinoDelta(-wager, `Void Spinner spin (-${wager.toLocaleString()} cr)`);
        pushHistory(
          'Void Spinner',
          `${SLOT_SYMBOLS[r1].label}-${SLOT_SYMBOLS[r2].label}-${SLOT_SYMBOLS[r3].label}`,
          -wager
        );
      }
    }, 360);
  };

  // --- 4. COSMIC POKER (5-CARD DRAW) STATE ---
  const [pokerBet, setPokerBet] = useState(250);
  const [pokerDeck, setPokerDeck] = useState<Card[]>([]);
  const [pokerHand, setPokerHand] = useState<Card[]>([]);
  const [pokerHeld, setPokerHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [pokerPhase, setPokerPhase] = useState<'betting' | 'holding' | 'resolved'>('betting');
  const [pokerActiveWager, setPokerActiveWager] = useState(0);
  const [pokerMessage, setPokerMessage] = useState<string>('Select a chip stake and deal 5 cosmic cards.');

  const handleDealPoker = () => {
    const wager = Math.min(pokerBet, player.credits, tableMax);
    if (wager <= 0 || pokerPhase === 'holding') return;
    if (pokerOutcomeTimerRef.current !== null) {
      window.clearTimeout(pokerOutcomeTimerRef.current);
      pokerOutcomeTimerRef.current = null;
    }
    const deck = createDeck();
    const dealt = deck.slice(0, 5);
    const rest = deck.slice(5);

    soundFX.playCardShuffle();
    onCasinoDelta(-wager, `Cosmic Poker ante (-${wager.toLocaleString()} cr)`);
    setPokerDeck(rest);
    setPokerHand(dealt);
    setPokerHeld([false, false, false, false, false]);
    setPokerActiveWager(wager);
    setPokerPhase('holding');

    const preview = evaluatePokerHand(dealt);
    setPokerMessage(
      preview.multiplier > 0
        ? `Current: ${preview.label} (${preview.multiplier}x) — Tap cards to Hold, then Draw.`
        : 'Tap cards to Hold, then Draw replacements.'
    );
  };

  const togglePokerHold = (index: number) => {
    if (pokerPhase !== 'holding') return;
    soundFX.playCardSnap();
    setPokerHeld((prev) => prev.map((v, i) => (i === index ? !v : v)));
  };

  const handleDrawPoker = () => {
    if (pokerPhase !== 'holding') return;
    let deckIdx = 0;
    const finalHand = pokerHand.map((card, i) => {
      if (pokerHeld[i] || deckIdx >= pokerDeck.length) return card;
      const replacement = pokerDeck[deckIdx];
      deckIdx++;
      return replacement;
    });

    soundFX.playCardDraw(deckIdx);

    const evalResult = evaluatePokerHand(finalHand);
    const payout =
      evalResult.multiplier > 0
        ? Math.round(pokerActiveWager * evalResult.multiplier)
        : 0;
    const net = payout - pokerActiveWager;

    setPokerHand(finalHand);
    setPokerPhase('resolved');

    if (pokerOutcomeTimerRef.current !== null) {
      window.clearTimeout(pokerOutcomeTimerRef.current);
    }

    if (payout > 0) {
      pokerOutcomeTimerRef.current = window.setTimeout(() => {
        pokerOutcomeTimerRef.current = null;
        soundFX.playCasinoWin();
      }, 210);
      onCasinoDelta(
        payout,
        `Cosmic Poker ${evalResult.label} (+${payout.toLocaleString()} cr return)`
      );
      setPokerMessage(
        `${evalResult.label} (${evalResult.multiplier}x) — Returned ${payout.toLocaleString()} cr (+${net.toLocaleString()} cr net)!`
      );
      pushHistory('Cosmic Poker', evalResult.label, net);
    } else {
      pokerOutcomeTimerRef.current = window.setTimeout(() => {
        pokerOutcomeTimerRef.current = null;
        soundFX.playCasinoLoss();
      }, 210);
      setPokerMessage(`${evalResult.label} — Lost ${pokerActiveWager.toLocaleString()} cr.`);
      pushHistory('Cosmic Poker', evalResult.label, -pokerActiveWager);
    }
  };

  // --- 5. SCRATCH LOTTO STATE ---
  const [lottoBet, setLottoBet] = useState(100);
  const [lottoTicket, setLottoTicket] = useState<LottoTicket | null>(null);
  const [lottoMessage, setLottoMessage] = useState<string>(
    'Match 3 identical fleet emblems to win up to 25x ticket value.'
  );
  const pointerDownRef = useRef(false);

  const lottoTicketRef = useRef<LottoTicket | null>(null);
  lottoTicketRef.current = lottoTicket;

  const applyLottoSettlement = (ticket: LottoTicket): LottoTicket => {
    if (ticket.settled) return ticket;
    pointerDownRef.current = false;
    const settledTicket: LottoTicket = { ...ticket, settled: true };
    if (ticket.prize > 0 && ticket.winningSymbolId) {
      const sym = LOTTO_SYMBOLS.find((s) => s.id === ticket.winningSymbolId);
      const net = ticket.prize - ticket.cost;
      soundFX.playCasinoWin();
      onCasinoDelta(
        ticket.prize,
        `Scratch Lotto 3× ${sym?.label ?? 'Match'} (+${ticket.prize.toLocaleString()} cr)`
      );
      setLottoMessage(
        `3× ${sym?.label ?? 'Winner'}! Ticket paid ${ticket.prize.toLocaleString()} cr (+${net.toLocaleString()} cr net).`
      );
      pushHistory('Scratch Lotto', `3× ${sym?.label ?? 'Match'} (${ticket.cost} cr)`, net);
    } else {
      soundFX.playCasinoLoss();
      setLottoMessage(`No 3-of-a-kind match — Lost ${ticket.cost.toLocaleString()} cr.`);
      pushHistory('Scratch Lotto', `No match (${ticket.cost} cr)`, -ticket.cost);
    }
    return settledTicket;
  };

  const handleBuyLottoTicket = () => {
    const cost = Math.min(Math.max(100, lottoBet), player.credits, tableMax);
    if (cost < 50 || player.credits < cost) return;
    pointerDownRef.current = false;
    soundFX.playCasinoChip();
    onCasinoDelta(-cost, `Scratch Lotto ticket (-${cost.toLocaleString()} cr)`);
    const fresh = generateScratchTicket(cost);
    lottoTicketRef.current = fresh;
    setLottoTicket(fresh);
    setLottoMessage('Click or drag across the 9 foil panels to scratch.');
  };

  const scratchLottoCell = (cellIdx: number) => {
    const curr = lottoTicketRef.current;
    if (!curr || curr.settled || curr.cells[cellIdx]?.scratched) return;
    soundFX.playCasinoChip();
    const updatedCells = curr.cells.map((c, idx) =>
      idx === cellIdx ? { ...c, scratched: true } : c
    );

    const scratchedSymbolCounts: Record<string, number> = {};
    let hitThreeOfAKind = false;
    for (const c of updatedCells) {
      if (c.scratched) {
        const nextCount = (scratchedSymbolCounts[c.symbol.id] ?? 0) + 1;
        scratchedSymbolCounts[c.symbol.id] = nextCount;
        if (nextCount >= 3) {
          hitThreeOfAKind = true;
        }
      }
    }

    const allScratched = updatedCells.every((c) => c.scratched);
    if (hitThreeOfAKind || allScratched) {
      const autoCompletedTicket: LottoTicket = {
        ...curr,
        cells: updatedCells.map((c) => ({ ...c, scratched: true })),
      };
      const settled = applyLottoSettlement(autoCompletedTicket);
      lottoTicketRef.current = settled;
      setLottoTicket(settled);
    } else {
      const nextTicket: LottoTicket = { ...curr, cells: updatedCells };
      lottoTicketRef.current = nextTicket;
      setLottoTicket(nextTicket);
    }
  };

  const handleScratchAllLotto = () => {
    const curr = lottoTicketRef.current;
    if (!curr || curr.settled) return;
    const revealed: LottoTicket = {
      ...curr,
      cells: curr.cells.map((c) => ({ ...c, scratched: true })),
    };
    const settled = applyLottoSettlement(revealed);
    lottoTicketRef.current = settled;
    setLottoTicket(settled);
  };

  // --- SHARED CHIP & TABLE STAGE HELPERS ---
  const betPresets = useMemo(() => {
    const base = [50, 100, 250, 500, 1000];
    if (tableMax >= 5000) base.push(2500);
    return base.filter((b) => b <= tableMax);
  }, [tableMax]);

  const currentBet =
    activeGame === 'dice'
      ? diceBet
      : activeGame === 'blackjack'
      ? bjBet
      : activeGame === 'slots'
      ? slotBet
      : activeGame === 'poker'
      ? pokerBet
      : lottoBet;

  const setCurrentBet = (amt: number) => {
    soundFX.playCasinoChip();
    if (activeGame === 'dice') setDiceBet(amt);
    else if (activeGame === 'blackjack') setBjBet(amt);
    else if (activeGame === 'slots') setSlotBet(amt);
    else if (activeGame === 'poker') setPokerBet(amt);
    else setLottoBet(Math.max(100, amt));
  };

  const chipsLocked =
    (activeGame === 'blackjack' && bjPhase === 'playing') ||
    (activeGame === 'poker' && pokerPhase === 'holding') ||
    (activeGame === 'lotto' && lottoTicket !== null && !lottoTicket.settled);

  const isGameTableActive =
    (activeGame === 'dice' && (diceEngaged || diceRolling)) ||
    (activeGame === 'blackjack' && bjPhase !== 'betting') ||
    (activeGame === 'slots' && (slotEngaged || slotSpinning)) ||
    (activeGame === 'poker' && pokerPhase !== 'betting') ||
    (activeGame === 'lotto' && lottoTicket !== null);

  const handleClearTable = () => {
    if (activeGame === 'blackjack' || activeGame === 'poker') {
      soundFX.playCardShuffle();
    } else {
      soundFX.playCasinoChip();
    }
    if (activeGame === 'dice') {
      setDiceEngaged(false);
      setDiceOutcomeText(null);
    } else if (activeGame === 'blackjack' && bjPhase === 'resolved') {
      setBjPhase('betting');
      setBjPlayerCards([]);
      setBjDealerCards([]);
      setBjMessage('Select a chip stake and deal.');
    } else if (activeGame === 'slots') {
      setSlotEngaged(false);
      setSlotResult(null);
    } else if (activeGame === 'poker' && pokerPhase === 'resolved') {
      setPokerPhase('betting');
      setPokerHand([]);
      setPokerHeld([false, false, false, false, false]);
      setPokerMessage('Select a chip stake and deal 5 cosmic cards.');
    } else if (activeGame === 'lotto' && lottoTicket?.settled) {
      setLottoTicket(null);
      setLottoMessage('Match 3 identical fleet emblems to win up to 25x ticket value.');
    }
  };

  const canClearTable =
    (activeGame === 'dice' && diceEngaged && !diceRolling) ||
    (activeGame === 'blackjack' && bjPhase === 'resolved') ||
    (activeGame === 'slots' && slotEngaged && !slotSpinning) ||
    (activeGame === 'poker' && pokerPhase === 'resolved') ||
    (activeGame === 'lotto' && Boolean(lottoTicket?.settled));

  const casinoNet = player.casinoNetProfit ?? 0;

  // Lotto live match telemetry while scratching
  const lottoScratchedCounts = useMemo(() => {
    if (!lottoTicket) return {} as Record<string, number>;
    const counts: Record<string, number> = {};
    for (const c of lottoTicket.cells) {
      if (c.scratched) {
        counts[c.symbol.id] = (counts[c.symbol.id] ?? 0) + 1;
      }
    }
    return counts;
  }, [lottoTicket]);

  const pokerLiveEval = useMemo(
    () => (pokerHand.length === 5 ? evaluatePokerHand(pokerHand) : null),
    [pokerHand]
  );

  return (
    <div
      className="relative flex-1 min-h-0 overflow-hidden bg-transparent flex flex-col select-none"
      onPointerUp={() => {
        pointerDownRef.current = false;
      }}
      onPointerLeave={() => {
        pointerDownRef.current = false;
      }}
    >
      {/* Full-bleed Cantina + Hexagonal Felt Table Backdrops */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {CASINO_IMAGES.emptyTable && !imgErrors.emptyTable ? (
          <img
            src={CASINO_IMAGES.emptyTable}
            alt="Station casino empty felt table"
            referrerPolicy="no-referrer"
            onError={() => markImgError('emptyTable')}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-300 ${
              isGameTableActive ? 'opacity-0' : 'opacity-90'
            }`}
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_65%,rgba(15,79,72,0.85)_0%,rgba(7,37,38,0.8)_45%,rgba(3,7,14,0.8)_85%)]" />
        )}

        {CASINO_IMAGES.gameTable && !imgErrors.gameTable && (
          <img
            src={CASINO_IMAGES.gameTable}
            alt="Station casino active gaming table"
            referrerPolicy="no-referrer"
            onError={() => markImgError('gameTable')}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-300 ${
              isGameTableActive ? 'opacity-95' : 'opacity-0'
            }`}
          />
        )}

        {/* Measured scrim for crisp WCAG AA HUD contrast while keeping the center felt vivid */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(3,7,14,0.88) 0%, rgba(3,7,14,0.42) 26%, rgba(3,7,14,0.18) 56%, rgba(3,7,14,0.58) 100%)',
          }}
        />
      </div>

      {/* Compact Top Floating Header & Game Selector */}
      <div className="relative z-20 shrink-0 px-4 lg:px-6 pt-3 pb-2 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-zinc-300/90 flex items-center gap-2">
              <span>{system.name} Cantina</span>
              <span aria-hidden="true">·</span>
              <span>{formatSecurityLabel(system.security)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-200">
                Max Table Bet: {tableMax.toLocaleString()} cr
              </span>
            </div>
            <h1
              className="text-xl lg:text-2xl font-bold text-zinc-50 leading-tight drop-shadow"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Station Casino &amp; Lounge
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-zinc-300 font-sans">Bankroll:</span>
              <span className="text-amber-300 font-semibold">
                {player.credits.toLocaleString()} cr
              </span>
            </div>
            <span className="text-zinc-600" aria-hidden="true">|</span>
            <div>
              <span className="text-zinc-300 font-sans">Casino Net: </span>
              <span
                className={
                  casinoNet >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                }
              >
                {casinoNet >= 0 ? '+' : ''}
                {casinoNet.toLocaleString()} cr
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setLedgerOpen((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[12px] border text-[11px] font-sans font-medium transition-colors ${
                ledgerOpen
                  ? 'bg-[#081322] border-amber-400 text-amber-200'
                  : 'bg-[#040810] border-cyan-500/30 text-zinc-300 hover:border-cyan-400/55 hover:text-cyan-100'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5 text-amber-400" />
              <span>Ledger</span>
              {history.length > 0 && (
                <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                  {history.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Single Horizontal Game Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] shadow-lg">
            {[
              { id: 'dice', label: 'Nebula Dice', Icon: Dices },
              { id: 'blackjack', label: 'Blackjack 21', Icon: Spade },
              { id: 'slots', label: 'Void Spinner', Icon: Sparkles },
              { id: 'poker', label: 'Cosmic Poker', Icon: Crown },
              { id: 'lotto', label: 'Scratch Lotto', Icon: Ticket },
            ].map(({ id, label, Icon }) => {
              const active = activeGame === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setActiveGame(id as CasinoGame);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[8px] transition-colors ${
                    active
                      ? 'bg-[#081322] text-cyan-100 border border-cyan-400/45 shadow-inner'
                      : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {canClearTable && (
            <button
              type="button"
              onClick={handleClearTable}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[12px] bg-[#040810]/95 border border-cyan-500/30 text-[11px] font-medium text-zinc-300 hover:text-cyan-100 hover:border-cyan-400/55 transition-colors"
            >
              <Eraser className="w-3.5 h-3.5 text-zinc-400" />
              <span>Clear Table</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Floating Table Ledger Popover (Unobtrusive) */}
      {ledgerOpen && (
        <aside className="absolute top-24 right-4 lg:right-6 z-30 w-72 max-h-72 bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] py-[14px] px-4 shadow-[0_0_28px_rgba(6,182,212,0.18)] flex flex-col gap-2.5">
          <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2 shrink-0">
            <div>
              <h3 className="text-xs font-semibold text-zinc-100">Table Ledger</h3>
              <p className="text-[11px] text-zinc-400">Recent wagers this session</p>
            </div>
            <button
              type="button"
              onClick={() => setLedgerOpen(false)}
              className="p-1 rounded text-zinc-400 hover:text-cyan-100 hover:bg-[#070E18]"
              aria-label="Close ledger"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="text-xs text-zinc-500 py-4 text-center">
              No wagers placed yet.
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-200 truncate">{item.game}</div>
                    <div className="text-[11px] text-zinc-500 truncate">{item.result}</div>
                  </div>
                  <span
                    className={`font-mono tabular-nums font-semibold shrink-0 ${
                      item.delta > 0
                        ? 'text-emerald-400'
                        : item.delta < 0
                        ? 'text-rose-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    {item.delta > 0 ? '+' : ''}
                    {item.delta.toLocaleString()} cr
                  </span>
                </div>
              ))}
            </div>
          )}
        </aside>
      )}

      {/* Center Felt Play Stage — Clean, Open, Non-Scrolling */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-4 pb-4 lg:pb-6">
        {/* GAME 1: NEBULA DICE (2d6) */}
        {activeGame === 'dice' && (
          <div className="w-full max-w-xl flex flex-col items-center gap-3.5">
            {/* Holo-Dice Center Stage */}
            <div className="flex items-center justify-center gap-5 sm:gap-7 py-[14px] px-4 rounded-[12px] bg-[#040810]/95 border border-cyan-500/30 shadow-[0_0_24px_rgba(6,182,212,0.12)]">
              {diceValues.map((val, idx) => (
                <div key={idx} className="relative flex flex-col items-center gap-1.5">
                  <div
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-[12px] overflow-hidden border border-cyan-500/30 bg-[#070E18] flex items-center justify-center transition-transform duration-150 ${
                      diceRolling ? 'scale-95 rotate-6 opacity-75' : 'scale-100 rotate-0 opacity-100'
                    }`}
                  >
                    {CASINO_IMAGES.holoDice && !imgErrors.holoDice && (
                      <img
                        src={CASINO_IMAGES.holoDice}
                        alt="Holographic crystal die"
                        referrerPolicy="no-referrer"
                        onError={() => markImgError('holoDice')}
                        className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
                      />
                    )}
                    <span className="relative z-10 text-3xl sm:text-4xl font-mono font-bold text-amber-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] tabular-nums">
                      {diceRolling ? '?' : val}
                    </span>
                  </div>
                </div>
              ))}

              <div className="pl-5 border-l border-cyan-500/20 text-left">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  Sum
                </div>
                <div className="text-3xl font-mono font-bold text-zinc-50 tabular-nums drop-shadow">
                  {diceRolling ? '--' : diceValues[0] + diceValues[1]}
                </div>
              </div>
            </div>

            {/* Prediction Buttons directly on the felt */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
              {[
                { id: 'under', label: 'Under 7 (2–6)', mult: '2.1x' },
                { id: 'seven', label: 'Exact 7', mult: '5.0x' },
                { id: 'over', label: 'Over 7 (8–12)', mult: '2.1x' },
                { id: 'doubles', label: 'Doubles', mult: '5.2x' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundFX.playCasinoChip();
                    setDicePick(opt.id as typeof dicePick);
                  }}
                  className={`py-[14px] px-4 rounded-[12px] border text-left transition-colors ${
                    dicePick === opt.id
                      ? 'bg-[#081322] border-amber-400 text-zinc-50 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                      : 'bg-[#040810]/95 border-cyan-500/25 text-zinc-300 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] font-mono text-amber-300 tabular-nums">
                    Pays {opt.mult}
                  </div>
                </button>
              ))}
            </div>

            {/* Action & Outcome */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={player.credits < 1 || diceRolling}
                onClick={handleRollDice}
                className="px-7 py-2.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors shadow-lg tabular-nums"
              >
                {diceRolling
                  ? 'Rolling Holo-Dice...'
                  : `Roll Dice (${Math.min(diceBet, player.credits, tableMax).toLocaleString()} cr)`}
              </button>
              {diceOutcomeText && (
                <div className="text-xs font-medium text-zinc-100 bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] py-[14px] px-4 tabular-nums">
                  {diceOutcomeText}
                </div>
              )}
            </div>
          </div>
        )}

        {/* GAME 2: BLACKJACK 21 */}
        {activeGame === 'blackjack' && (
          <div className="w-full max-w-2xl flex flex-col items-center gap-3">
            {/* Dealer Zone */}
            <div className="w-full flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-3 text-xs text-zinc-300 bg-[#040810]/95 px-3 py-1 rounded-[12px] border border-cyan-500/30">
                <span>Station Dealer</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {bjPhase === 'betting'
                    ? 'Ready'
                    : bjPhase === 'playing'
                    ? `Showing ${bjDealerCards[0]?.value ?? 0}`
                    : `Total: ${handTotal(bjDealerCards)}`}
                </span>
              </div>
              <div className="flex items-center justify-center gap-2 min-h-[82px]">
                {bjDealerCards.length === 0 ? (
                  <CosmicCardView
                    hidden
                    compact
                    cardBackUrl={CASINO_IMAGES.cardBack}
                    cardBackFailed={Boolean(imgErrors.cardBack)}
                    onCardBackError={() => markImgError('cardBack')}
                  />
                ) : (
                  bjDealerCards.map((c, idx) => (
                    <CosmicCardView
                      key={idx}
                      card={c}
                      hidden={bjPhase === 'playing' && idx === 1}
                      compact
                      cardBackUrl={CASINO_IMAGES.cardBack}
                      cardBackFailed={Boolean(imgErrors.cardBack)}
                      onCardBackError={() => markImgError('cardBack')}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Player Zone */}
            <div className="w-full flex flex-col items-center gap-1.5">
              <div className="flex items-center justify-center gap-2 min-h-[96px]">
                {bjPlayerCards.length === 0 ? (
                  <div className="py-[14px] px-4 rounded-[12px] border border-cyan-500/30 text-xs text-zinc-300 bg-[#040810]/95">
                    Dealer stands on 17 · Natural Blackjack pays 3:2
                  </div>
                ) : (
                  bjPlayerCards.map((c, idx) => (
                    <CosmicCardView
                      key={idx}
                      card={c}
                      cardBackUrl={CASINO_IMAGES.cardBack}
                      cardBackFailed={Boolean(imgErrors.cardBack)}
                      onCardBackError={() => markImgError('cardBack')}
                    />
                  ))
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-zinc-200 bg-[#040810]/95 px-3 py-1 rounded-[12px] border border-cyan-500/30">
                <span>Your Hand</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-zinc-50 font-semibold">
                  {bjPlayerCards.length > 0 ? `Total: ${handTotal(bjPlayerCards)}` : '--'}
                </span>
                {bjPhase !== 'betting' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      Stake: {bjActiveWager.toLocaleString()} cr
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Blackjack Action Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {bjPhase === 'playing' ? (
                <>
                  <button
                    type="button"
                    onClick={handleBjHit}
                    className="px-5 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors shadow-lg"
                  >
                    Hit
                  </button>
                  <button
                    type="button"
                    onClick={handleBjStand}
                    className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 transition-colors shadow-lg"
                  >
                    Stand
                  </button>
                  <button
                    type="button"
                    disabled={
                      bjPlayerCards.length !== 2 ||
                      player.credits < bjActiveWager * 2
                    }
                    onClick={handleBjDouble}
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-400/50 text-cyan-200 hover:bg-cyan-950/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors shadow-lg"
                  >
                    Double Down
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={player.credits < 1}
                  onClick={handleDealBlackjack}
                  className="px-7 py-2.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors shadow-lg tabular-nums"
                >
                  Deal Hand ({Math.min(bjBet, player.credits, tableMax).toLocaleString()} cr)
                </button>
              )}

              <div className="text-xs text-zinc-100 bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] py-[14px] px-4">
                {bjMessage}
              </div>
            </div>
          </div>
        )}

        {/* GAME 3: VOID SPINNER (SLOTS) */}
        {activeGame === 'slots' && (
          <div className="w-full max-w-xl flex flex-col items-center gap-3.5">
            <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full py-[14px] px-4 rounded-[12px] bg-[#040810]/95 border border-cyan-500/30 shadow-[0_0_24px_rgba(6,182,212,0.12)]">
              {reels.map((symIdx, idx) => {
                const sym = SLOT_SYMBOLS[symIdx];
                return (
                  <div
                    key={idx}
                    className={`h-24 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex flex-col items-center justify-center transition-opacity ${
                      slotSpinning ? 'opacity-50' : 'opacity-100'
                    }`}
                  >
                    <span className={`text-xl sm:text-2xl font-mono font-bold ${sym.color}`}>
                      {slotSpinning ? '---' : sym.label}
                    </span>
                    <span className="text-[11px] text-zinc-400 font-mono mt-1 tabular-nums">
                      {slotSpinning ? 'Spinning' : `3× ${sym.mult3}x`}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono tabular-nums bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] py-[14px] px-4">
              {SLOT_SYMBOLS.map((s) => (
                <div key={s.id} className="flex items-center gap-1">
                  <span className={`font-semibold ${s.color}`}>{s.label}</span>
                  <span className="text-zinc-400">
                    3× {s.mult3}x · 2× {s.mult2}x
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={player.credits < 1 || slotSpinning}
                onClick={handleSpinSlots}
                className="inline-flex items-center gap-2 px-7 py-2.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors shadow-lg tabular-nums"
              >
                <RotateCw className={`w-3.5 h-3.5 ${slotSpinning ? 'animate-spin' : ''}`} />
                <span>
                  {slotSpinning
                    ? 'Spinning...'
                    : `Spin (${Math.min(slotBet, player.credits, tableMax).toLocaleString()} cr)`}
                </span>
              </button>
              {slotResult && (
                <div className="text-xs font-medium text-zinc-100 bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] py-[14px] px-4 tabular-nums">
                  {slotResult}
                </div>
              )}
            </div>
          </div>
        )}

        {/* GAME 4: COSMIC POKER (5-CARD DRAW) */}
        {activeGame === 'poker' && (
          <div className="w-full max-w-2xl flex flex-col items-center gap-3">
            {/* Compact Paytable Strip */}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] py-[14px] px-4 text-zinc-300">
              <span><strong className="text-amber-300">Royal</strong> 250x</span>
              <span><strong className="text-cyan-300">Str Flush</strong> 50x</span>
              <span><strong className="text-emerald-300">4-Kind</strong> 25x</span>
              <span><strong className="text-zinc-100">Full House</strong> 9x</span>
              <span><strong className="text-zinc-100">Flush</strong> 6x</span>
              <span><strong className="text-zinc-100">Straight</strong> 4x</span>
              <span><strong className="text-zinc-100">3-Kind</strong> 3x</span>
              <span><strong className="text-zinc-100">2-Pair</strong> 2x</span>
              <span><strong className="text-zinc-100">J+ Pair</strong> 1.5x</span>
            </div>

            {/* 5 Cosmic Cards on the Center Felt */}
            <div className="flex items-center justify-center gap-2 sm:gap-3 py-2">
              {pokerHand.length === 0
                ? Array.from({ length: 5 }).map((_, idx) => (
                    <CosmicCardView
                      key={idx}
                      hidden
                      cardBackUrl={CASINO_IMAGES.cardBack}
                      cardBackFailed={Boolean(imgErrors.cardBack)}
                      onCardBackError={() => markImgError('cardBack')}
                    />
                  ))
                : pokerHand.map((card, idx) => (
                    <CosmicCardView
                      key={idx}
                      card={card}
                      held={pokerHeld[idx]}
                      clickable={pokerPhase === 'holding'}
                      onClick={() => togglePokerHold(idx)}
                      cardBackUrl={CASINO_IMAGES.cardBack}
                      cardBackFailed={Boolean(imgErrors.cardBack)}
                      onCardBackError={() => markImgError('cardBack')}
                    />
                  ))}
            </div>

            {/* Live Hand Readout Banner */}
            {pokerPhase !== 'betting' && pokerLiveEval && (
              <div className="py-[14px] px-4 rounded-[12px] bg-[#040810]/95 border border-cyan-500/30 text-xs font-medium text-amber-200 tabular-nums">
                Cosmic Poker: {pokerLiveEval.label}
                {pokerLiveEval.multiplier > 0 ? ` · ${pokerLiveEval.multiplier}x` : ''}
                {pokerPhase === 'holding' ? ` · Stake ${pokerActiveWager.toLocaleString()} cr` : ''}
              </div>
            )}

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {pokerPhase === 'holding' ? (
                <>
                  <button
                    type="button"
                    onClick={handleDrawPoker}
                    className="px-7 py-2.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors shadow-lg"
                  >
                    Draw Cards ({pokerHeld.filter(Boolean).length}/5 Held)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playCardSnap();
                      setPokerHeld([true, true, true, true, true]);
                    }}
                    className="px-3.5 py-2.5 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 transition-colors"
                  >
                    Hold All
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={player.credits < 1}
                  onClick={handleDealPoker}
                  className="px-7 py-2.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors shadow-lg tabular-nums"
                >
                  Deal Cosmic Hand ({Math.min(pokerBet, player.credits, tableMax).toLocaleString()} cr)
                </button>
              )}

              <div className="text-xs text-zinc-100 bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] py-[14px] px-4">
                {pokerMessage}
              </div>
            </div>
          </div>
        )}

        {/* GAME 5: SCRATCH LOTTO */}
        {activeGame === 'lotto' && (
          <div className="w-full max-w-xl flex flex-col items-center gap-3">
            {/* Metallic Scratch Lotto Ticket Card */}
            <div className="w-full max-w-md rounded-[12px] bg-[#040810]/95 border border-cyan-500/30 shadow-[0_14px_34px_rgba(0,0,0,0.7)] py-[14px] px-4">
              <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2 mb-2.5">
                <div>
                  <div
                    className="text-xs font-bold tracking-wider uppercase text-zinc-100"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Scratch Lotto
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                    Match 3 identical symbols · 1x to 25x Jackpot
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-[10px] uppercase text-zinc-400">Ticket</div>
                  <div className="text-xs font-bold text-amber-300">
                    {(lottoTicket ? lottoTicket.cost : Math.max(100, lottoBet)).toLocaleString()} cr
                  </div>
                </div>
              </div>

              {/* 3x3 Foil Grid */}
              <div className="grid grid-cols-3 gap-2">
                {lottoTicket ? (
                  lottoTicket.cells.map((cell, idx) => {
                    const isWinningCell =
                      lottoTicket.settled &&
                      lottoTicket.winningSymbolId === cell.symbol.id;
                    const pairPending =
                      !lottoTicket.settled &&
                      cell.scratched &&
                      (lottoScratchedCounts[cell.symbol.id] ?? 0) >= 2;
                    const cellPrize = Math.round(lottoTicket.cost * cell.symbol.mult);

                    if (!cell.scratched) {
                      return (
                        <button
                          key={cell.id}
                          type="button"
                          onPointerDown={() => {
                            pointerDownRef.current = true;
                            scratchLottoCell(idx);
                          }}
                          onPointerEnter={() => {
                            if (pointerDownRef.current) {
                              scratchLottoCell(idx);
                            }
                          }}
                          className="relative h-16 sm:h-[70px] rounded-lg overflow-hidden border border-cyan-500/40 hover:border-amber-300/80 transition-transform active:scale-95 cursor-crosshair shadow-inner group"
                          aria-label={`Scratch panel ${idx + 1}`}
                        >
                          {CASINO_IMAGES.scratchFoil && !imgErrors.scratchFoil ? (
                            <img
                              src={CASINO_IMAGES.scratchFoil}
                              alt="Scratch foil panel"
                              referrerPolicy="no-referrer"
                              onError={() => markImgError('scratchFoil')}
                              draggable={false}
                              className="w-full h-full object-cover brightness-95 group-hover:brightness-110 transition-all"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-zinc-500 via-zinc-400 to-zinc-600 flex items-center justify-center text-zinc-800 font-mono text-xs font-bold">
                              SCRATCH
                            </div>
                          )}
                          <span className="absolute bottom-1 right-1.5 text-[9px] font-mono font-bold text-zinc-900/75 bg-white/40 px-1 rounded">
                            {(lottoTicket.cost).toLocaleString()}
                          </span>
                        </button>
                      );
                    }

                    return (
                      <div
                        key={cell.id}
                        className={`h-16 sm:h-[70px] rounded-lg border flex flex-col items-center justify-center px-1.5 transition-all ${
                          isWinningCell
                            ? 'bg-emerald-950/90 border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                            : pairPending
                            ? 'bg-[#081322] border-cyan-400/70'
                            : 'bg-[#070E18] border-cyan-500/25'
                        }`}
                      >
                        {renderLottoIcon(
                          cell.symbol.id,
                          `w-4 h-4 mb-0.5 ${cell.symbol.color}`
                        )}
                        <span className={`text-[10px] font-medium leading-tight ${cell.symbol.color}`}>
                          {cell.symbol.label}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-zinc-100 tabular-nums">
                          {cellPrize.toLocaleString()} cr
                        </span>
                      </div>
                    );
                  })
                ) : (
                  Array.from({ length: 9 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="relative h-16 sm:h-[70px] rounded-lg overflow-hidden border border-cyan-500/25 opacity-85"
                    >
                      {CASINO_IMAGES.scratchFoil && !imgErrors.scratchFoil ? (
                        <img
                          src={CASINO_IMAGES.scratchFoil}
                          alt="Unpurchased lotto foil preview"
                          referrerPolicy="no-referrer"
                          onError={() => markImgError('scratchFoil')}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-zinc-600 to-zinc-700" />
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Ticket Footer */}
              <div className="mt-2.5 pt-2 border-t border-cyan-500/20 flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
                <span>1x Fuel · 2x Coil · 4x Alloy · 10x Core · 25x Apex</span>
              </div>
            </div>

            {/* Ticket Actions */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {lottoTicket && !lottoTicket.settled ? (
                <button
                  type="button"
                  onClick={handleScratchAllLotto}
                  className="px-6 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors shadow-lg"
                >
                  Scratch All Panels
                </button>
              ) : (
                <button
                  type="button"
                  disabled={player.credits < Math.min(Math.max(100, lottoBet), tableMax)}
                  onClick={handleBuyLottoTicket}
                  className="px-6 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors shadow-lg tabular-nums"
                >
                  {lottoTicket ? 'Buy Next Ticket' : 'Buy Ticket'} (
                  {Math.min(Math.max(100, lottoBet), tableMax).toLocaleString()} cr)
                </button>
              )}

              <div className="text-xs text-zinc-100 bg-[#040810]/95 border border-cyan-500/30 rounded-[12px] py-[14px] px-4">
                {lottoMessage}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Left Tactile Chip Tray (Matches Mockup Rail Placement) */}
      <div className="relative sm:absolute sm:bottom-3.5 sm:left-5 z-20 px-4 pb-3 sm:p-0 flex items-center justify-center sm:justify-start">
        <div className="inline-flex items-center gap-2 py-[14px] px-4 rounded-[12px] bg-[#040810]/95 border border-cyan-500/30 shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
          <div className="flex items-center gap-1.5">
            {betPresets
              .filter((amt) => (activeGame === 'lotto' ? amt >= 100 : true))
              .map((amt) => {
                const style = CHIP_STYLES[amt] ?? CHIP_STYLES[100];
                const selected =
                  activeGame === 'lotto'
                    ? Math.max(100, currentBet) === amt
                    : currentBet === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    disabled={chipsLocked}
                    onClick={() => setCurrentBet(amt)}
                    title={`Set wager to ${amt.toLocaleString()} cr`}
                    className={`w-9 h-9 rounded-full border-2 flex items-center justify-center font-mono text-[10px] font-bold tabular-nums transition-transform ${
                      style.ring
                    } ${style.text} ${
                      selected
                        ? 'scale-110 ring-2 ring-amber-300/90'
                        : 'opacity-80 hover:opacity-100 hover:scale-105'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full border border-dashed ${style.inner} flex items-center justify-center`}
                    >
                      {amt >= 1000 ? `${amt / 1000}k` : amt}
                    </span>
                  </button>
                );
              })}
          </div>
          <div className="pl-2 border-l border-cyan-500/20 text-right">
            <div className="text-[9px] uppercase tracking-wider text-zinc-400">
              {chipsLocked ? 'Locked' : activeGame === 'lotto' ? 'Ticket' : 'Wager'}
            </div>
            <div className="text-xs font-mono font-bold text-amber-300 tabular-nums">
              {Math.min(
                activeGame === 'lotto' ? Math.max(100, currentBet) : currentBet,
                tableMax
              ).toLocaleString()}{' '}
              cr
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};