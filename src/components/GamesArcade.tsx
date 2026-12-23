import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Gamepad2,
  Trophy,
  Users,
  Swords,
  Zap,
  Hash,
  Hand,
  Brain,
  Grid,
  Type,
  LogOut,
  RotateCcw,
  Check,
  X,
  Clock,
  Sparkles,
} from 'lucide-react';
import { LeaderboardEntry, VerifiedTable } from '../types';
import { apiFetch, getSocket } from '../lib/api';
import { FALLBACK_LEADERBOARD } from '../lib/fallbackData';

const GAMES = [
  { id: 'tictactoe', name: 'Tic-Tac-Toe', desc: 'Classic 3×3 duel between tables', icon: Hash, color: 'from-caramel-500 to-amber-600' },
  { id: 'rps', name: 'Rock Paper Scissors', desc: 'Best of 3 with countdown reveal', icon: Hand, color: 'from-forest-800 to-emerald-600' },
  { id: 'quiz', name: 'Quiz Battle', desc: 'Food & GK trivia speed race', icon: Brain, color: 'from-espresso-900 to-espresso-700' },
  { id: 'connect4', name: 'Connect Four', desc: 'Drop discs & align 4 in a row', icon: Grid, color: 'from-rose-700 to-caramel-500' },
  { id: 'word', name: 'Word Challenge', desc: 'Unscramble cafe words fastest', icon: Type, color: 'from-indigo-800 to-violet-600' },
] as const;

type GameId = typeof GAMES[number]['id'];

interface LobbyPlayer {
  socketId: string;
  tableCode: string;
  tableLabel: string;
  nickname: string;
  status: 'lobby' | 'playing';
}

interface IncomingInvite {
  id: string;
  gameType: GameId;
  gameName: string;
  fromSocketId: string;
  fromTableLabel: string;
  fromNickname: string;
  message: string;
}

interface RoomPlayer {
  socketId: string;
  slot: 1 | 2;
  tableLabel: string;
  nickname: string;
  score: number;
}

interface LiveRoom {
  id: string;
  roomCode: string;
  gameType: GameId;
  gameName: string;
  status: 'active' | 'finished';
  players: RoomPlayer[];
  winnerSlot: number | 'draw' | null;
  winnerLabel: string | null;
  rematchVotes: string[];
  state: any;
}

interface GamesArcadeProps {
  verifiedTable: VerifiedTable | null;
}

export const GamesArcade: React.FC<GamesArcadeProps> = ({ verifiedTable }) => {
  const socketRef = useRef(getSocket());
  const [nickname, setNickname] = useState(
    () => localStorage.getItem('allen_cafe_nickname') || `Foodie${Math.floor(10 + Math.random() * 89)}`
  );
  const [joinedLobby, setJoinedLobby] = useState(false);
  const [selectedGame, setSelectedGame] = useState<GameId>('tictactoe');
  const [lobby, setLobby] = useState<LobbyPlayer[]>([]);
  const [invite, setInvite] = useState<IncomingInvite | null>(null);
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [queueing, setQueueing] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [wordGuess, setWordGuess] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());

  const mySocketId = socketRef.current.id;
  const mySlot = room?.players.find((p) => p.socketId === mySocketId)?.slot || null;

  const fetchLeaderboard = () => {
    apiFetch<{ leaderboard: LeaderboardEntry[] }>('/api/games/leaderboard')
      .then((d) => setLeaderboard(d.leaderboard?.length ? d.leaderboard : FALLBACK_LEADERBOARD))
      .catch(() => setLeaderboard(FALLBACK_LEADERBOARD));
  };

  useEffect(() => {
    fetchLeaderboard();
    const sock = socketRef.current;

    const onLobby = (players: LobbyPlayer[]) => setLobby(players);
    const onInvited = (inv: IncomingInvite) => setInvite(inv);
    const onInviteSent = (d: any) => setStatusMsg(`Challenge sent to ${d.toTableLabel} for ${d.gameName}!`);
    const onError = (d: any) => {
      setStatusMsg(d.message || 'Game notice');
      setQueueing(null);
    };
    const onQueueing = (d: any) => {
      setQueueing(d.gameName);
      setStatusMsg(`Searching for another online table to play ${d.gameName}...`);
    };
    const onState = (nextRoom: LiveRoom) => {
      setRoom(nextRoom);
      setQueueing(null);
      setInvite(null);
      setStatusMsg('');
    };
    const onOpponentLeft = (d: any) => {
      setRoom(null);
      setStatusMsg(d.message);
    };
    const onWrongGuess = () => setStatusMsg('Not quite — try again!');
    const onLeaderboardUpdated = () => fetchLeaderboard();

    sock.on('game:lobby', onLobby);
    sock.on('game:invited', onInvited);
    sock.on('game:invite-sent', onInviteSent);
    sock.on('game:error', onError);
    sock.on('game:queueing', onQueueing);
    sock.on('game:state', onState);
    sock.on('game:opponent-left', onOpponentLeft);
    sock.on('game:wrong-guess', onWrongGuess);
    sock.on('game:leaderboard-updated', onLeaderboardUpdated);

    return () => {
      sock.off('game:lobby', onLobby);
      sock.off('game:invited', onInvited);
      sock.off('game:invite-sent', onInviteSent);
      sock.off('game:error', onError);
      sock.off('game:queueing', onQueueing);
      sock.off('game:state', onState);
      sock.off('game:opponent-left', onOpponentLeft);
      sock.off('game:wrong-guess', onWrongGuess);
      sock.off('game:leaderboard-updated', onLeaderboardUpdated);
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const joinLobby = () => {
    const clean = nickname.trim() || 'CafeGuest';
    localStorage.setItem('allen_cafe_nickname', clean);
    socketRef.current.emit('game:join-lobby', {
      nickname: clean,
      tableCode: verifiedTable?.code || 'guest',
      tableLabel: verifiedTable?.label || 'Guest Table',
    });
    setJoinedLobby(true);
    setStatusMsg('');
  };

  const challengeTable = (target: LobbyPlayer) => {
    if (!joinedLobby) joinLobby();
    socketRef.current.emit('game:invite', { toSocketId: target.socketId, gameType: selectedGame });
  };

  const findRandomMatch = () => {
    if (!joinedLobby) joinLobby();
    socketRef.current.emit('game:random-match', { gameType: selectedGame });
  };

  const respondInvite = (accept: boolean) => {
    if (!invite) return;
    socketRef.current.emit('game:respond-invite', { inviteId: invite.id, accept });
    setInvite(null);
  };

  const leaveRoom = () => {
    socketRef.current.emit('game:leave');
    setRoom(null);
    setWordGuess('');
  };

  const secondsLeft = room?.state?.deadlineAt
    ? Math.max(0, Math.ceil((room.state.deadlineAt - nowMs) / 1000))
    : null;

  const otherPlayers = lobby.filter((p) => p.socketId !== mySocketId);

  return (
    <section id="games" className="scroll-mt-24 py-16 sm:py-24 bg-espresso-900 text-cream-50 relative overflow-hidden">
      {/* Decorative warm glow */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-caramel-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-forest-700/25 blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-caramel-500/20 border border-caramel-400/30 text-caramel-400 text-xs font-extrabold uppercase tracking-wider">
              <Gamepad2 className="w-3.5 h-3.5" /> Live Table-to-Table Multiplayer
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-5xl mt-3 tracking-tight">
              Play While You Wait
            </h2>
            <p className="text-cream-300 text-sm sm:text-base mt-2 max-w-xl">
              Challenge customers at other Allen Cafe tables in real time — using nicknames only, zero accounts required! Open this page in two tabs or on two phones to play live.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs bg-espresso-800/90 border border-cream-100/10 rounded-2xl px-4 py-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>
              <strong>{lobby.length}</strong> {lobby.length === 1 ? 'table' : 'tables'} online in Game Lobby
            </span>
          </div>
        </div>

        {/* Incoming Challenge Toast */}
        <AnimatePresence>
          {invite && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-4 rounded-3xl bg-caramel-500 text-white shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <Swords className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs uppercase font-extrabold tracking-wider opacity-90">Incoming Challenge!</div>
                  <div className="font-bold text-base">{invite.message}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => respondInvite(true)}
                  className="px-5 py-2.5 rounded-full bg-white text-espresso-900 font-extrabold text-xs inline-flex items-center gap-1.5 hover:scale-105 transition"
                >
                  <Check className="w-4 h-4" /> Accept Challenge
                </button>
                <button
                  type="button"
                  onClick={() => respondInvite(false)}
                  className="px-4 py-2.5 rounded-full bg-espresso-900/40 text-white font-bold text-xs inline-flex items-center gap-1"
                >
                  <X className="w-4 h-4" /> Decline
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Status banner */}
        {statusMsg && (
          <div className="px-4 py-3 rounded-2xl bg-espresso-800 border border-caramel-400/30 text-cream-100 text-xs font-semibold flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-caramel-400 shrink-0" />
              {statusMsg}
            </span>
            {queueing && (
              <button
                type="button"
                onClick={() => {
                  socketRef.current.emit('game:cancel-queue');
                  setQueueing(null);
                  setStatusMsg('');
                }}
                className="text-caramel-400 underline"
              >
                Cancel
              </button>
            )}
          </div>
        )}

        {/* Active Live Game Room */}
        {room ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-cream-50 text-espresso-900 rounded-[28px] p-5 sm:p-8 shadow-2xl space-y-6"
          >
            {/* Room Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cream-200 pb-4">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-caramel-600">
                  Room #{room.roomCode} • Live Match
                </span>
                <h3 className="font-display font-extrabold text-2xl sm:text-3xl">{room.gameName}</h3>
              </div>
              <div className="flex items-center gap-2">
                {secondsLeft !== null && room.status === 'active' && (
                  <span className="px-3.5 py-1.5 rounded-full bg-caramel-100 text-caramel-600 font-extrabold text-xs inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {secondsLeft}s
                  </span>
                )}
                <button
                  type="button"
                  onClick={leaveRoom}
                  className="px-4 py-2 rounded-full bg-cream-200 hover:bg-cream-300 text-espresso-900 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Leave
                </button>
              </div>
            </div>

            {/* Scoreboard */}
            <div className="grid grid-cols-2 gap-3">
              {room.players.map((p) => {
                const isMe = p.socketId === mySocketId;
                const isTurn =
                  room.status === 'active' &&
                  (room.gameType === 'tictactoe' || room.gameType === 'connect4') &&
                  room.state.turnSlot === p.slot;
                return (
                  <div
                    key={p.slot}
                    className={`p-3.5 rounded-2xl border-2 flex items-center justify-between transition ${
                      isTurn
                        ? 'border-caramel-500 bg-caramel-100/50'
                        : 'border-cream-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-espresso-500">
                        {p.tableLabel} {isMe ? '• YOU' : ''}
                      </div>
                      <div className="font-bold text-sm sm:text-base truncate">{p.nickname}</div>
                      {isTurn && <div className="text-[10px] font-bold text-caramel-600">Your Turn!</div>}
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-espresso-900 text-cream-50 font-extrabold text-lg flex items-center justify-center shrink-0">
                      {p.score}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Winner Banner */}
            {room.status === 'finished' && (
              <div className="p-5 rounded-3xl bg-forest-800 text-cream-50 text-center space-y-3">
                <Trophy className="w-10 h-10 mx-auto text-amber-400" />
                <div className="font-display font-bold text-2xl">{room.winnerLabel}</div>
                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => socketRef.current.emit('game:rematch')}
                    className="px-6 py-2.5 rounded-full bg-caramel-500 hover:bg-caramel-400 text-white font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Play Again ({room.rematchVotes.length}/2)
                  </button>
                  <button
                    type="button"
                    onClick={leaveRoom}
                    className="px-5 py-2.5 rounded-full bg-cream-100/15 text-cream-50 font-bold text-xs"
                  >
                    Back to Lobby
                  </button>
                </div>
              </div>
            )}

            {/* Game 1: Tic-Tac-Toe */}
            {room.gameType === 'tictactoe' && (
              <div className="max-w-xs mx-auto grid grid-cols-3 gap-2.5">
                {room.state.board.map((cell: number | null, idx: number) => {
                  const isWin = room.state.winLine?.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={room.status !== 'active' || cell !== null || room.state.turnSlot !== mySlot}
                      onClick={() => socketRef.current.emit('game:move', { index: idx })}
                      className={`aspect-square rounded-2xl border-2 text-4xl font-extrabold flex items-center justify-center transition ${
                        isWin
                          ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                          : 'bg-white border-cream-300 hover:border-caramel-500 disabled:hover:border-cream-300'
                      }`}
                    >
                      {cell === 1 ? (
                        <span className="text-caramel-500">X</span>
                      ) : cell === 2 ? (
                        <span className="text-forest-800">O</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Game 2: Rock Paper Scissors */}
            {room.gameType === 'rps' && (
              <div className="max-w-md mx-auto text-center space-y-5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-espresso-600">
                  Round {room.state.round} of {room.state.maxRounds}
                </div>
                {room.state.lastReveal && (
                  <div className="p-4 rounded-2xl bg-cream-100 border border-cream-300 text-sm font-bold">
                    Last Round: {room.state.lastReveal.choices[1]} vs {room.state.lastReveal.choices[2]} —{' '}
                    <span className="text-caramel-600">
                      {room.state.lastReveal.roundWinner === 'draw'
                        ? 'Draw!'
                        : `${room.players[room.state.lastReveal.roundWinner - 1]?.nickname} scored!`}
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'rock', emoji: '✊', label: 'Rock' },
                    { id: 'paper', emoji: '✋', label: 'Paper' },
                    { id: 'scissors', emoji: '✌️', label: 'Scissors' },
                  ].map((opt) => {
                    const locked = room.state.committedSlots?.includes(mySlot);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={room.status !== 'active' || locked}
                        onClick={() => socketRef.current.emit('game:move', { choice: opt.id })}
                        className="p-4 rounded-3xl bg-white border-2 border-cream-300 hover:border-caramel-500 hover:-translate-y-1 transition disabled:opacity-50"
                      >
                        <div className="text-4xl mb-1">{opt.emoji}</div>
                        <div className="text-xs font-extrabold">{opt.label}</div>
                      </button>
                    );
                  })}
                </div>
                {room.state.committedSlots?.includes(mySlot) && room.status === 'active' && (
                  <p className="text-xs font-semibold text-forest-700">Move locked! Waiting for opponent...</p>
                )}
              </div>
            )}

            {/* Game 3: Quiz Battle */}
            {room.gameType === 'quiz' && room.state.question && (
              <div className="max-w-xl mx-auto space-y-4">
                <div className="flex items-center justify-between text-xs font-extrabold uppercase text-espresso-500">
                  <span>Question {room.state.index + 1} / {room.state.total}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cream-200 text-espresso-800">{room.state.question.topic}</span>
                </div>
                <h4 className="font-display font-bold text-xl sm:text-2xl text-espresso-900">
                  {room.state.question.q}
                </h4>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {room.state.question.options.map((opt: string, idx: number) => {
                    const answered = room.state.answeredSlots?.includes(mySlot);
                    const reveal = room.state.lastReveal;
                    const isCorrect = reveal && reveal.correctIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={room.status !== 'active' || answered || Boolean(reveal)}
                        onClick={() => socketRef.current.emit('game:move', { answerIndex: idx })}
                        className={`p-3.5 rounded-2xl border-2 text-left text-sm font-bold transition ${
                          isCorrect
                            ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                            : 'bg-white border-cream-300 hover:border-caramel-500'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {room.state.lastReveal && (
                  <div className="text-center text-xs font-bold text-forest-800 bg-forest-100 rounded-xl p-2.5">
                    Correct Answer: {room.state.lastReveal.correctText}
                  </div>
                )}
              </div>
            )}

            {/* Game 4: Connect Four */}
            {room.gameType === 'connect4' && (
              <div className="max-w-md mx-auto space-y-2">
                <div className="grid grid-cols-7 gap-1.5">
                  {[0, 1, 2, 3, 4, 5, 6].map((col) => (
                    <button
                      key={col}
                      type="button"
                      disabled={room.status !== 'active' || room.state.turnSlot !== mySlot}
                      onClick={() => socketRef.current.emit('game:move', { col })}
                      className="py-1.5 rounded-lg bg-espresso-900 text-cream-50 text-[10px] font-bold hover:bg-caramel-500 disabled:opacity-40"
                    >
                      Drop ↓
                    </button>
                  ))}
                </div>
                <div className="bg-espresso-900 p-2.5 rounded-2xl grid grid-cols-7 gap-1.5">
                  {room.state.grid.map((row: (number | null)[], rIdx: number) =>
                    row.map((cell: number | null, cIdx: number) => {
                      const isWin = room.state.winCells?.some(
                        ([wr, wc]: [number, number]) => wr === rIdx && wc === cIdx
                      );
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className={`aspect-square rounded-full border-2 transition-colors ${
                            cell === 1
                              ? 'bg-caramel-500 border-amber-300'
                              : cell === 2
                              ? 'bg-emerald-500 border-emerald-200'
                              : 'bg-cream-100/20 border-transparent'
                          } ${isWin ? 'ring-4 ring-white' : ''}`}
                        />
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Game 5: Word Challenge */}
            {room.gameType === 'word' && (
              <div className="max-w-md mx-auto text-center space-y-4">
                <div className="text-xs font-extrabold uppercase text-espresso-500">
                  Word {room.state.index + 1} / {room.state.total}
                </div>
                <div className="p-6 rounded-3xl bg-espresso-900 text-cream-50">
                  <div className="font-mono font-extrabold text-3xl tracking-[0.28em] text-caramel-400">
                    {room.state.scrambled}
                  </div>
                  <p className="text-xs text-cream-300 mt-3">Hint: {room.state.hint}</p>
                </div>
                {room.state.lastReveal ? (
                  <div className="p-3 rounded-2xl bg-forest-100 text-forest-900 text-sm font-bold">
                    {room.state.lastReveal.message || `Answer: ${room.state.lastReveal.word}`}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!wordGuess.trim()) return;
                      socketRef.current.emit('game:move', { guess: wordGuess });
                      setWordGuess('');
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={wordGuess}
                      onChange={(e) => setWordGuess(e.target.value)}
                      placeholder="Type the unscrambled word..."
                      className="flex-1 rounded-full border-2 border-cream-300 bg-white px-4 py-2.5 text-sm font-bold uppercase focus:outline-none focus:border-caramel-500"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-full bg-caramel-500 hover:bg-caramel-600 text-white font-bold text-sm"
                    >
                      Submit
                    </button>
                  </form>
                )}
              </div>
            )}
          </motion.div>
        ) : (
          /* Lobby & Game Selector */
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left: Game Picker */}
            <div className="lg:col-span-7 space-y-5">
              {/* Nickname Join Bar */}
              <div className="p-4 sm:p-5 rounded-3xl bg-espresso-800/90 border border-cream-100/10 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <div className="flex-1">
                  <label className="block text-[10px] font-extrabold uppercase tracking-wider text-caramel-400 mb-1">
                    Your Privacy-Safe Nickname ({verifiedTable ? verifiedTable.label : 'Guest Table'})
                  </label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={22}
                    placeholder="e.g., EspressoKing"
                    className="w-full rounded-xl bg-espresso-950/60 border border-cream-100/15 px-3.5 py-2 text-sm font-bold text-cream-50 focus:outline-none focus:border-caramel-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={joinLobby}
                  className="px-6 py-3 rounded-full bg-caramel-500 hover:bg-caramel-400 text-white font-extrabold text-xs uppercase tracking-wider transition whitespace-nowrap"
                >
                  {joinedLobby ? 'Update Lobby Name' : 'Join Game Lobby'}
                </button>
              </div>

              {/* 5 Game Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {GAMES.map((g) => {
                  const Icon = g.icon;
                  const active = selectedGame === g.id;
                  return (
                    <button
                      type="button"
                      key={g.id}
                      onClick={() => setSelectedGame(g.id)}
                      className={`p-4 rounded-3xl border text-left transition-all flex items-start gap-3.5 ${
                        active
                          ? 'bg-cream-50 text-espresso-900 border-caramel-400 shadow-xl scale-[1.01]'
                          : 'bg-espresso-800/70 text-cream-50 border-cream-100/10 hover:bg-espresso-800'
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${g.color} text-white flex items-center justify-center shrink-0 shadow-md`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-base leading-tight">{g.name}</div>
                        <div className={`text-xs mt-1 ${active ? 'text-espresso-600' : 'text-cream-300'}`}>
                          {g.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {/* Quick Random Match Card */}
                <button
                  type="button"
                  onClick={findRandomMatch}
                  className="p-4 rounded-3xl bg-gradient-to-br from-caramel-500 to-caramel-600 text-white text-left flex items-center justify-between gap-3 hover:brightness-110 transition shadow-lg"
                >
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-90">Instant Match</div>
                    <div className="font-extrabold text-base">Play Random Table</div>
                    <div className="text-xs opacity-90 mt-0.5">
                      {GAMES.find((x) => x.id === selectedGame)?.name}
                    </div>
                  </div>
                  <Zap className="w-8 h-8 shrink-0" />
                </button>
              </div>
            </div>

            {/* Right: Online Tables + Leaderboard */}
            <div className="lg:col-span-5 space-y-5">
              {/* Online Tables */}
              <div className="p-5 rounded-3xl bg-espresso-800/80 border border-cream-100/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm uppercase tracking-wider text-cream-100 flex items-center gap-2">
                    <Users className="w-4 h-4 text-caramel-400" /> Online Tables
                  </h3>
                  <span className="text-[11px] text-cream-300">Click to challenge</span>
                </div>
                {otherPlayers.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-espresso-950/40 text-xs text-cream-300 text-center">
                    No other tables in the lobby yet. Join the lobby or open a second browser tab / phone to challenge yourself live!
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {otherPlayers.map((op) => (
                      <div
                        key={op.socketId}
                        className="p-3 rounded-2xl bg-espresso-950/50 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-sm text-cream-50">{op.nickname}</div>
                          <div className="text-[11px] text-cream-300">{op.tableLabel}</div>
                        </div>
                        <button
                          type="button"
                          disabled={op.status !== 'lobby'}
                          onClick={() => challengeTable(op)}
                          className="px-3.5 py-1.5 rounded-full bg-caramel-500 hover:bg-caramel-400 disabled:bg-espresso-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Swords className="w-3 h-3" />
                          {op.status === 'lobby' ? 'Challenge' : 'Playing'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Leaderboard */}
              <div className="p-5 rounded-3xl bg-espresso-800/80 border border-cream-100/10 space-y-3">
                <h3 className="font-bold text-sm uppercase tracking-wider text-cream-100 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" /> Cafe Champions
                </h3>
                <div className="space-y-2">
                  {leaderboard.slice(0, 5).map((entry, idx) => (
                    <div
                      key={`${entry.tableLabel}-${entry.nickname}`}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-espresso-950/40"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-caramel-500/25 text-caramel-400 font-extrabold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-bold text-cream-50">{entry.nickname}</span>
                          <span className="text-cream-300 ml-1.5">• {entry.tableLabel}</span>
                        </div>
                      </div>
                      <span className="font-extrabold text-amber-400">{entry.points} pts</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
