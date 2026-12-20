/**
 * Four small games to pass the time while the kitchen makes the order. Part of the page itself, not loaded
 * on opening: an app left open across an update would look for a file that is gone.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Gamepad2, RotateCcw, X } from 'lucide-react';
import { BoardStage, STAGES } from '../../utils/boardStages';
import { StageName } from './OrderTracker';
import { playAdd, playRemove, playSuccess } from './sounds';
import { DISPLAY_FONT } from './ui';

/** The best result of each game, kept on this phone. */
const useBest = (game: string, better: (now: number, best: number) => boolean) => {
  const key = `kridha_game_${game}`;
  const [best, setBest] = useState<number | null>(() => {
    try {
      return Number(localStorage.getItem(key)) || null;
    } catch {
      return null;
    }
  });
  const tell = (now: number) => {
    if (now <= 0 || (best !== null && !better(now, best))) return;
    setBest(now);
    try {
      localStorage.setItem(key, String(now));
    } catch {
      // storage blocked: just for this visit
    }
  };
  return [best, tell] as const;
};
const higher = (now: number, best: number) => now > best;
const lower = (now: number, best: number) => now < best;

const Score: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="min-w-20 rounded-2xl bg-white/10 px-4 py-2 text-center">
    <p className="text-[11px] font-bold text-night-782">{label}</p>
    <p className="text-xl font-black tabular-nums text-glow-881">{value}</p>
  </div>
);

const GoldButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="mx-auto flex items-center justify-center gap-2 rounded-2xl bg-glow-881 px-6 py-3 text-sm font-extrabold text-night-227 active:scale-95">
    {children}
  </button>
);
const Again: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <GoldButton onClick={onClick}>
    <RotateCcw className="h-4 w-4" /> <span>Play again</span>
  </GoldButton>
);
const Message: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p role="status" className="min-h-7 text-center text-lg font-extrabold text-white">{children}</p>
);

/* ───────── Match the pairs ───────── */

const PICTURES = ['☕', '🍦', '🥤', '🍓', '🥭', '🍫', '🍌', '🍩'];
const shuffled = () => {
  const cards = [...PICTURES, ...PICTURES];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};

const Pairs: React.FC = () => {
  const [cards, setCards] = useState(shuffled);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [best, tellBest] = useBest('pairs', lower);
  const won = found.length === PICTURES.length;

  useEffect(() => {
    if (open.length < 2) return;
    const timer = setTimeout(() => setOpen([]), 750);
    return () => clearTimeout(timer);
  }, [open]);

  const turn = (i: number) => {
    if (open.length === 2 || open.includes(i) || found.includes(cards[i])) return;
    const now = [...open, i];
    setOpen(now);
    if (now.length < 2) return;
    setMoves(moves + 1);
    if (cards[now[0]] !== cards[now[1]]) return;
    const all = [...found, cards[i]];
    setFound(all);
    if (all.length === PICTURES.length) {
      playSuccess();
      tellBest(moves + 1);
    } else playAdd();
  };
  const restart = () => {
    setCards(shuffled());
    setOpen([]);
    setFound([]);
    setMoves(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-center gap-3">
        <Score label="Moves" value={moves} />
        <Score label="Best" value={best ?? '-'} />
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {cards.map((picture, i) => {
          const matched = found.includes(picture);
          const up = matched || open.includes(i);
          return (
            <button
              key={i}
              type="button"
              aria-label={up ? picture : 'Hidden card'}
              onClick={() => turn(i)}
              className={`flex aspect-square items-center justify-center rounded-2xl text-4xl transition-all duration-200 active:scale-95 ${
                matched ? 'bg-emerald-200' : up ? 'bg-paper-971' : 'bg-night-354 ring-1 ring-glow-881/30'
              }`}
            >
              {up ? picture : <span className="text-xl font-black text-glow-881/60">?</span>}
            </button>
          );
        })}
      </div>
      <Message>{won ? 'You found them all!' : ''}</Message>
      {won && <Again onClick={restart} />}
    </div>
  );
};

/* ───────── Three in a row ───────── */

type Mark = 'you' | 'phone' | null;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const lineOf = (board: Mark[], who: Mark) => LINES.find((l) => l.every((i) => board[i] === who));
const emptyOf = (board: Mark[]) => board.flatMap((m, i) => (m ? [] : [i]));

const phoneMove = (board: Mark[]): number => {
  const free = emptyOf(board);
  const finishes = (who: Mark) => free.find((i) => lineOf(board.map((m, j) => (j === i ? who : m)), who));
  const win = finishes('phone');
  if (win !== undefined) return win;
  const block = finishes('you');
  if (block !== undefined && Math.random() < 0.85) return block; // it can be beaten
  if (free.includes(4) && Math.random() < 0.6) return 4;
  return free[Math.floor(Math.random() * free.length)];
};

const ThreeInRow: React.FC = () => {
  const [board, setBoard] = useState<Mark[]>(Array(9).fill(null));
  const [yourTurn, setYourTurn] = useState(true);
  const [wins, setWins] = useState({ you: 0, phone: 0 });
  const line = lineOf(board, 'you') ?? lineOf(board, 'phone');
  const winner = line ? board[line[0]] : null;
  const over = !!line || emptyOf(board).length === 0;

  const put = (at: number, who: 'you' | 'phone') => {
    const next = board.map((m, i) => (i === at ? who : m));
    setBoard(next);
    setYourTurn(who === 'phone');
    if (lineOf(next, who)) {
      setWins((w) => ({ ...w, [who]: w[who] + 1 }));
      if (who === 'you') playSuccess();
      else playRemove();
    } else if (who === 'you') playAdd();
  };
  useEffect(() => {
    if (yourTurn || over) return;
    const timer = setTimeout(() => put(phoneMove(board), 'phone'), 550);
    return () => clearTimeout(timer);
  }, [yourTurn, over, board]);

  const restart = () => {
    setBoard(Array(9).fill(null));
    setYourTurn(winner !== 'you'); // the loser starts
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-center gap-3">
        <Score label="You 🥤" value={wins.you} />
        <Score label="Phone ☕" value={wins.phone} />
      </div>
      <div className="mx-auto grid max-w-xs grid-cols-3 gap-2.5">
        {board.map((mark, i) => (
          <button
            key={i}
            type="button"
            aria-label={mark ? (mark === 'you' ? 'You' : 'Phone') : 'Empty box'}
            onClick={() => yourTurn && !over && !mark && put(i, 'you')}
            className={`flex aspect-square items-center justify-center rounded-2xl text-5xl active:scale-95 ${
              line?.includes(i) ? 'bg-glow-881' : 'bg-night-354 ring-1 ring-glow-881/30'
            }`}
          >
            {mark === 'you' ? '🥤' : mark === 'phone' ? '☕' : ''}
          </button>
        ))}
      </div>
      <Message>{winner === 'you' ? 'You win!' : winner === 'phone' ? 'The phone wins!' : over ? 'It is a draw!' : yourTurn ? 'Your turn' : 'Phone is thinking…'}</Message>
      {over && <Again onClick={restart} />}
    </div>
  );
};

/* ───────── Catch the treats ───────── */

const TREATS = ['🍓', '🥭', '🍫', '🍌', '🍦', '🍒'];
const CHILLI = '🌶️';
const W = 320;
const H = 400;

const CatchTreats: React.FC = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cup = useRef(W / 2);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(false);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [best, tellBest] = useBest('catch', higher);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!playing || !ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.current!.width = W * ratio;
    canvas.current!.height = H * ratio;
    ctx.scale(ratio, ratio);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let falling: { x: number; y: number; speed: number; picture: string }[] = [];
    let points = 0;
    let left = 3;
    let wait = 0;
    let last = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const dt = Math.min(now - last, 50) / 1000; // a pause (another app) does not drop everything at once
      last = now;
      wait -= dt;
      if (wait <= 0) {
        wait = Math.max(0.42, 1 - points * 0.015);
        falling.push({
          x: 24 + Math.random() * (W - 48),
          y: -20,
          speed: 120 + Math.min(points * 4, 200) + Math.random() * 40,
          picture: Math.random() < 0.22 ? CHILLI : TREATS[Math.floor(Math.random() * TREATS.length)],
        });
      }
      falling = falling.filter((f) => {
        f.y += f.speed * dt;
        const bad = f.picture === CHILLI;
        if (f.y > H - 58 && f.y < H - 18 && Math.abs(f.x - cup.current) < 36) {
          if (bad) {
            left--;
            playRemove();
          } else {
            points++;
            playAdd();
          }
          return false;
        }
        if (f.y < H + 20) return true;
        if (!bad) left--;
        return false;
      });
      setScore(points);
      setLives(Math.max(0, left));
      ctx.clearRect(0, 0, W, H);
      ctx.font = '32px sans-serif';
      falling.forEach((f) => ctx.fillText(f.picture, f.x, f.y));
      ctx.font = '52px sans-serif';
      ctx.fillText('🥤', cup.current, H - 34);
      if (left > 0) frame = requestAnimationFrame(step);
      else {
        tellBest(points);
        setPlayed(true);
        setPlaying(false);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const follow = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    cup.current = Math.min(W - 24, Math.max(24, ((e.clientX - box.left) / box.width) * W));
  };
  const start = () => {
    cup.current = W / 2;
    setScore(0);
    setLives(3);
    setPlaying(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-center gap-3">
        <Score label="Score" value={score} />
        <Score label="Lives" value={lives} />
        <Score label="Best" value={best ?? '-'} />
      </div>
      <div
        onPointerDown={follow}
        onPointerMove={follow}
        className="relative mx-auto w-full max-w-[min(20rem,46dvh)] touch-none select-none overflow-hidden rounded-3xl bg-night-354 ring-1 ring-glow-881/30"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <canvas ref={canvas} className="h-full w-full" />
        {!playing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-night-227/80 p-6 text-center">
            {played ? (
              <Message>Game over!</Message>
            ) : (
              <p className="text-sm font-semibold text-night-855">Move the cup with your finger. Catch the treats, but not the chilli!</p>
            )}
            {played ? <Again onClick={start} /> : <GoldButton onClick={start}><span>Start</span></GoldButton>}
          </div>
        )}
      </div>
    </div>
  );
};

/* ───────── 2048 ───────── */

const TILE: Record<number, string> = {
  2: '#faf5ea', 4: '#f4e6c4', 8: '#ffd9a0', 16: '#ffc470', 32: '#ffab5c', 64: '#ff8f4d',
  128: '#f7d354', 256: '#f2c230', 512: '#a7e3b5', 1024: '#6fd39a', 2048: '#34d399',
};
const withTile = (board: number[]) => {
  const free = board.flatMap((n, i) => (n ? [] : [i]));
  if (free.length === 0) return board;
  const at = free[Math.floor(Math.random() * free.length)];
  return board.map((n, i) => (i === at ? (Math.random() < 0.9 ? 2 : 4) : n));
};
const newBoard = () => withTile(withTile(Array(16).fill(0)));

type Way = 'left' | 'right' | 'up' | 'down';
/** The cells of each row or column, starting at the side the tiles slide to. */
const lanes = (way: Way) =>
  [0, 1, 2, 3].map((a) => {
    const lane = [0, 1, 2, 3].map((b) => (way === 'left' || way === 'right' ? a * 4 + b : b * 4 + a));
    return way === 'right' || way === 'down' ? lane.reverse() : lane;
  });
const slide = (board: number[], way: Way) => {
  const next = Array<number>(16).fill(0);
  let gained = 0;
  for (const lane of lanes(way)) {
    const tiles = lane.map((i) => board[i]).filter(Boolean);
    let to = 0;
    for (let i = 0; i < tiles.length; i++) {
      let n = tiles[i];
      if (n === tiles[i + 1]) {
        n *= 2;
        gained += n;
        i++;
      }
      next[lane[to++]] = n;
    }
  }
  return { next, gained, moved: next.some((n, i) => n !== board[i]) };
};
const WAYS: Way[] = ['left', 'right', 'up', 'down'];

const Join2048: React.FC = () => {
  const [board, setBoard] = useState(newBoard);
  const [score, setScore] = useState(0);
  const [best, tellBest] = useBest('2048', higher);
  const from = useRef<{ x: number; y: number } | null>(null);
  const stuck = WAYS.every((way) => !slide(board, way).moved);

  const move = (way: Way) => {
    const { next, gained, moved } = slide(board, way);
    if (!moved) return;
    setBoard(withTile(next));
    setScore(score + gained);
    tellBest(score + gained);
    if (next.includes(2048) && !board.includes(2048)) playSuccess();
    else if (gained) playAdd();
  };
  const latest = useRef(move);
  latest.current = move;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const way = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key] as Way | undefined;
      if (!way) return;
      e.preventDefault();
      latest.current(way);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const end = (e: React.PointerEvent) => {
    if (!from.current) return;
    const dx = e.clientX - from.current.x;
    const dy = e.clientY - from.current.y;
    from.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-center gap-3">
        <Score label="Score" value={score} />
        <Score label="Best" value={best ?? '-'} />
      </div>
      <div
        onPointerDown={(e) => {
          from.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={end}
        onPointerCancel={() => (from.current = null)}
        className="mx-auto grid max-w-xs touch-none select-none grid-cols-4 gap-2 rounded-3xl bg-night-354 p-2.5 ring-1 ring-glow-881/30"
      >
        {board.map((n, i) => (
          <div
            key={i}
            className={`flex aspect-square items-center justify-center rounded-xl font-black text-night-227 ${n >= 1024 ? 'text-lg' : 'text-2xl'}`}
            style={{ background: n ? TILE[n] ?? '#34d399' : 'rgba(255,255,255,0.07)' }}
          >
            {n || ''}
          </div>
        ))}
      </div>
      {stuck ? (
        <>
          <Message>Game over!</Message>
          <Again
            onClick={() => {
              setBoard(newBoard());
              setScore(0);
            }}
          />
        </>
      ) : (
        <p className="text-center text-sm font-semibold text-night-855">Swipe to slide. Two of the same number join into one.</p>
      )}
    </div>
  );
};

/* ───────── the ways in ───────── */

/** On the order's own pages. */
export const GamesCard: React.FC<{ onPlay: () => void }> = ({ onPlay }) => (
  <button type="button" onClick={onPlay} className="flex w-full items-center gap-3 rounded-2xl bg-night-247 p-3.5 text-left text-white active:scale-[0.98]">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-glow-881 text-night-227">
      <Gamepad2 className="h-6 w-6" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-extrabold text-glow-881">Play while you wait</span>
      <span className="block text-xs font-semibold text-night-855">4 quick games</span>
    </span>
  </button>
);

/** On every other page, while an order is on its way. */
export const GamesButton: React.FC<{ onPlay: () => void; at?: 'top' | 'bottom' | 'aboveCart' }> = ({ onPlay, at = 'bottom' }) => (
  <div className={`pointer-events-none fixed inset-x-0 z-10 mx-auto flex max-w-md justify-end px-4 transition-[bottom] duration-300 ${at === 'top' ? 'top-[40%]' : at === 'aboveCart' ? 'bottom-28' : 'bottom-4'}`}>
    <button
      type="button"
      onClick={onPlay}
      className="pointer-events-auto flex items-center gap-2 rounded-full bg-glow-881 px-4 py-3 text-sm font-extrabold text-night-227 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.7)] active:scale-95"
    >
      <Gamepad2 className="h-5 w-5" /> <span>Games</span>
    </button>
  </div>
);

/* ───────── the games page ───────── */

const GAMES = [
  { id: 'pairs', name: 'Match the pairs', hint: 'Find the two that are the same', picture: '🍓', tint: '#fbd5dc', Game: Pairs },
  { id: 'catch', name: 'Catch the treats', hint: 'Fill your cup, avoid the chilli', picture: '🥤', tint: '#d3ecfa', Game: CatchTreats },
  { id: 'row', name: 'Three in a row', hint: 'Play against the phone', picture: '☕', tint: '#fde2cb', Game: ThreeInRow },
  { id: '2048', name: '2048', hint: 'Join the numbers', picture: '🔢', tint: '#cff1e0', Game: Join2048 },
] as const;

const Games: React.FC<{ stage: BoardStage | null; token?: number; onClose: () => void }> = ({ stage, token, onClose }) => {
  const [id, setId] = useState<string | null>(null);
  const game = GAMES.find((g) => g.id === id);
  const now = STAGES.find((s) => s.id === stage);

  // the phone's Back button goes from a game to the list, and from the list out of the games (not out of the app)
  const closing = useRef(false);
  const goBack = useRef(onClose);
  goBack.current = () => {
    if (!id || closing.current) return onClose();
    window.history.pushState({ kridhaGames: true }, '');
    setId(null);
  };
  const leave = () => {
    if (!window.history.state?.kridhaGames) return onClose();
    closing.current = true;
    window.history.back();
  };
  useEffect(() => {
    if (!window.history.state?.kridhaGames) window.history.pushState({ kridhaGames: true }, '');
    const back = (e: PopStateEvent) => {
      e.stopImmediatePropagation(); // the page under the games stays where it is
      goBack.current();
    };
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('popstate', back, true);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener('popstate', back, true);
    };
  }, []);

  return createPortal(
    // under the order status banner, which must always be seen
    <div role="dialog" aria-modal="true" aria-label="Games" className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-night-227 text-white">
      <div className="mx-auto flex min-h-full max-w-md flex-col gap-5 px-5 pb-8 pt-5">
        <header className="flex items-center gap-3">
          {game && (
            <button type="button" aria-label="All games" onClick={() => setId(null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10">
              <ArrowLeft className="h-5 w-5 text-glow-881" />
            </button>
          )}
          <h1 className="min-w-0 flex-1 text-2xl font-semibold leading-tight text-glow-881" style={DISPLAY_FONT}>
            {game ? game.name : 'Play while you wait'}
          </h1>
          <button type="button" aria-label="Close" onClick={leave} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </header>

        {now && (
          <div className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[#14231c]" style={{ background: now.tint }}>
            {now.icon}
            <StageName stage={now} className="min-w-0 flex-1 text-sm font-extrabold leading-snug" />
            {token != null && <span className="shrink-0 text-sm font-black">Token {token}</span>}
          </div>
        )}

        {game ? (
          <game.Game key={game.id} />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {GAMES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setId(g.id)}
                className="flex flex-col items-start gap-2 rounded-3xl p-4 text-left text-[#14231c] active:scale-95"
                style={{ background: g.tint }}
              >
                <span className="text-4xl" aria-hidden>{g.picture}</span>
                <span className="text-base font-extrabold leading-tight">{g.name}</span>
                <span className="text-xs font-semibold text-night-454">{g.hint}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default Games;
