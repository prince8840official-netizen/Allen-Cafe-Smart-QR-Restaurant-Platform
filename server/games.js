import { QUIZ_QUESTIONS, WORD_BANK } from './seedData.js';
import { getDb, saveDb } from './db.js';
import { generateId, sanitizeText } from './security.js';

const GAME_NAMES = {
  tictactoe: 'Tic-Tac-Toe',
  rps: 'Rock Paper Scissors',
  quiz: 'Quiz Battle',
  connect4: 'Connect Four',
  word: 'Word Challenge',
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function scrambleWord(word) {
  let letters = word.split('');
  for (let tries = 0; tries < 8; tries++) {
    letters = shuffle(letters);
    if (letters.join('') !== word) return letters.join('');
  }
  return word.split('').reverse().join('');
}

function checkTicTacToeWinner(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  if (board.every(Boolean)) return { winner: 'draw', line: [] };
  return null;
}

function checkConnect4Winner(grid) {
  const rows = 6;
  const cols = 7;
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (!cell) continue;
      for (const [dr, dc] of dirs) {
        const coords = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] !== cell) break;
          coords.push([nr, nc]);
        }
        if (coords.length === 4) return { winner: cell, cells: coords };
      }
    }
  }
  const full = grid.every((row) => row.every(Boolean));
  if (full) return { winner: 'draw', cells: [] };
  return null;
}

export function attachGameEngine(io) {
  // socketId -> { socketId, tableCode, tableLabel, nickname, status: 'lobby'|'playing', roomId }
  const players = new Map();
  // gameType -> array of socketIds waiting for random opponent
  const matchQueues = new Map();
  // inviteId -> { id, gameType, fromSocketId, toSocketId, createdAt }
  const invites = new Map();
  // roomId -> live room object
  const rooms = new Map();

  function getLobbySnapshot() {
    return Array.from(players.values()).map((p) => ({
      socketId: p.socketId,
      tableCode: p.tableCode,
      tableLabel: p.tableLabel,
      nickname: p.nickname,
      status: p.status,
      roomId: p.roomId,
    }));
  }

  function broadcastLobby() {
    io.to('game-lobby').emit('game:lobby', getLobbySnapshot());
  }

  function serializeRoom(room) {
    const base = {
      id: room.id,
      roomCode: room.roomCode,
      gameType: room.gameType,
      gameName: GAME_NAMES[room.gameType],
      status: room.status,
      players: room.players.map((p) => ({
        socketId: p.socketId,
        slot: p.slot,
        tableLabel: p.tableLabel,
        nickname: p.nickname,
        score: p.score,
      })),
      winnerSlot: room.winnerSlot,
      winnerLabel: room.winnerLabel,
      rematchVotes: Array.from(room.rematchVotes || []),
      state: {},
    };

    if (room.gameType === 'tictactoe') {
      base.state = {
        board: room.state.board,
        turnSlot: room.state.turnSlot,
        winLine: room.state.winLine || [],
      };
    } else if (room.gameType === 'connect4') {
      base.state = {
        grid: room.state.grid,
        turnSlot: room.state.turnSlot,
        winCells: room.state.winCells || [],
      };
    } else if (room.gameType === 'rps') {
      base.state = {
        round: room.state.round,
        maxRounds: room.state.maxRounds,
        committedSlots: Object.keys(room.state.choices || {}).map(Number),
        lastReveal: room.state.lastReveal || null,
        deadlineAt: room.state.deadlineAt || null,
      };
    } else if (room.gameType === 'quiz') {
      const q = room.state.questions[room.state.index];
      base.state = {
        index: room.state.index,
        total: room.state.questions.length,
        question: q ? { q: q.q, options: q.options, topic: q.topic } : null,
        answeredSlots: Object.keys(room.state.answers || {}).map(Number),
        lastReveal: room.state.lastReveal || null,
        deadlineAt: room.state.deadlineAt || null,
      };
    } else if (room.gameType === 'word') {
      const item = room.state.words[room.state.index];
      base.state = {
        index: room.state.index,
        total: room.state.words.length,
        scrambled: item ? item.scrambled : '',
        hint: item ? item.hint : '',
        lastReveal: room.state.lastReveal || null,
        deadlineAt: room.state.deadlineAt || null,
      };
    }
    return base;
  }

  function emitRoom(room) {
    io.to(room.id).emit('game:state', serializeRoom(room));
  }

  function clearRoomTimer(room) {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
  }

  function recordMatchResult(room) {
    try {
      const db = getDb();
      const now = new Date().toISOString();
      const savedRoom = {
        id: room.id,
        roomCode: room.roomCode,
        gameType: room.gameType,
        status: 'finished',
        winnerTableLabel:
          room.winnerSlot && room.winnerSlot !== 'draw'
            ? room.players.find((p) => p.slot === room.winnerSlot)?.tableLabel || null
            : 'Draw',
        winnerNickname:
          room.winnerSlot && room.winnerSlot !== 'draw'
            ? room.players.find((p) => p.slot === room.winnerSlot)?.nickname || null
            : null,
        createdAt: room.createdAt,
        finishedAt: now,
      };
      db.gameRooms.unshift(savedRoom);
      db.gameRooms = db.gameRooms.slice(0, 100);

      for (const p of room.players) {
        const isWin = room.winnerSlot === p.slot;
        const pts = isWin ? Math.max(20, p.score * 10 || 20) : Math.max(5, p.score * 10 || 5);
        db.gameScores.unshift({
          id: generateId('gs'),
          roomId: room.id,
          gameType: room.gameType,
          tableLabel: p.tableLabel,
          nickname: p.nickname,
          points: pts,
          isWin,
          recordedAt: now,
        });
      }
      db.gameScores = db.gameScores.slice(0, 200);
      saveDb();
      io.emit('game:leaderboard-updated');
    } catch (err) {
      console.error('[Games] Error saving match score:', err.message);
    }
  }

  function initGameState(room) {
    clearRoomTimer(room);
    room.status = 'active';
    room.winnerSlot = null;
    room.winnerLabel = null;
    room.rematchVotes = new Set();
    room.players.forEach((p) => { p.score = 0; });

    if (room.gameType === 'tictactoe') {
      room.state = { board: Array(9).fill(null), turnSlot: 1, winLine: [] };
    } else if (room.gameType === 'connect4') {
      room.state = {
        grid: Array.from({ length: 6 }, () => Array(7).fill(null)),
        turnSlot: 1,
        winCells: [],
      };
    } else if (room.gameType === 'rps') {
      room.state = {
        round: 1,
        maxRounds: 3,
        choices: {},
        lastReveal: null,
        deadlineAt: Date.now() + 15000,
      };
      scheduleRpsTimeout(room);
    } else if (room.gameType === 'quiz') {
      room.state = {
        questions: shuffle(QUIZ_QUESTIONS).slice(0, 5),
        index: 0,
        answers: {},
        lastReveal: null,
        deadlineAt: Date.now() + 14000,
      };
      scheduleQuizTimeout(room);
    } else if (room.gameType === 'word') {
      const selected = shuffle(WORD_BANK).slice(0, 5).map((item) => ({
        ...item,
        scrambled: scrambleWord(item.word),
      }));
      room.state = {
        words: selected,
        index: 0,
        lastReveal: null,
        deadlineAt: Date.now() + 20000,
      };
      scheduleWordTimeout(room);
    }
  }

  function finishRoom(room, winnerSlot) {
    clearRoomTimer(room);
    room.status = 'finished';
    room.winnerSlot = winnerSlot;
    if (winnerSlot === 'draw') {
      room.winnerLabel = "It's a Draw! Well played!";
    } else {
      const w = room.players.find((p) => p.slot === winnerSlot);
      room.winnerLabel = w ? `${w.nickname} (${w.tableLabel}) wins!` : 'Game Over';
    }
    recordMatchResult(room);
    emitRoom(room);
  }

  function resolveRpsRound(room) {
    clearRoomTimer(room);
    if (room.status !== 'active') return;
    const c1 = room.state.choices[1] || 'timeout';
    const c2 = room.state.choices[2] || 'timeout';
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    let roundWinner = 'draw';
    if (c1 !== 'timeout' && c2 === 'timeout') roundWinner = 1;
    else if (c2 !== 'timeout' && c1 === 'timeout') roundWinner = 2;
    else if (c1 !== c2 && c1 !== 'timeout' && c2 !== 'timeout') {
      roundWinner = beats[c1] === c2 ? 1 : 2;
    }

    if (roundWinner === 1) room.players[0].score += 1;
    if (roundWinner === 2) room.players[1].score += 1;

    room.state.lastReveal = {
      round: room.state.round,
      choices: { 1: c1, 2: c2 },
      roundWinner,
    };
    emitRoom(room);

    const p1 = room.players[0].score;
    const p2 = room.players[1].score;
    if (room.state.round >= room.state.maxRounds || p1 >= 2 || p2 >= 2) {
      room.timer = setTimeout(() => {
        if (room.status !== 'active') return;
        const winner = p1 > p2 ? 1 : p2 > p1 ? 2 : 'draw';
        finishRoom(room, winner);
      }, 1800);
    } else {
      room.timer = setTimeout(() => {
        if (room.status !== 'active') return;
        room.state.round += 1;
        room.state.choices = {};
        room.state.deadlineAt = Date.now() + 15000;
        emitRoom(room);
        scheduleRpsTimeout(room);
      }, 2000);
    }
  }

  function scheduleRpsTimeout(room) {
    clearRoomTimer(room);
    room.timer = setTimeout(() => resolveRpsRound(room), 15200);
  }

  function resolveQuizQuestion(room) {
    clearRoomTimer(room);
    if (room.status !== 'active') return;
    const q = room.state.questions[room.state.index];
    if (!q) return;

    const a1 = room.state.answers[1];
    const a2 = room.state.answers[2];
    if (a1 === q.answer) room.players[0].score += 10;
    if (a2 === q.answer) room.players[1].score += 10;

    room.state.lastReveal = {
      questionIndex: room.state.index,
      correctIndex: q.answer,
      correctText: q.options[q.answer],
      answers: { 1: a1 ?? null, 2: a2 ?? null },
    };
    emitRoom(room);

    room.timer = setTimeout(() => {
      if (room.status !== 'active') return;
      if (room.state.index + 1 >= room.state.questions.length) {
        const s1 = room.players[0].score;
        const s2 = room.players[1].score;
        finishRoom(room, s1 > s2 ? 1 : s2 > s1 ? 2 : 'draw');
      } else {
        room.state.index += 1;
        room.state.answers = {};
        room.state.lastReveal = null;
        room.state.deadlineAt = Date.now() + 14000;
        emitRoom(room);
        scheduleQuizTimeout(room);
      }
    }, 2000);
  }

  function scheduleQuizTimeout(room) {
    clearRoomTimer(room);
    room.timer = setTimeout(() => resolveQuizQuestion(room), 14200);
  }

  function advanceWordRound(room, reveal) {
    clearRoomTimer(room);
    if (room.status !== 'active') return;
    room.state.lastReveal = reveal;
    emitRoom(room);

    room.timer = setTimeout(() => {
      if (room.status !== 'active') return;
      if (room.state.index + 1 >= room.state.words.length) {
        const s1 = room.players[0].score;
        const s2 = room.players[1].score;
        finishRoom(room, s1 > s2 ? 1 : s2 > s1 ? 2 : 'draw');
      } else {
        room.state.index += 1;
        room.state.lastReveal = null;
        room.state.deadlineAt = Date.now() + 20000;
        emitRoom(room);
        scheduleWordTimeout(room);
      }
    }, 2000);
  }

  function scheduleWordTimeout(room) {
    clearRoomTimer(room);
    room.timer = setTimeout(() => {
      const item = room.state.words[room.state.index];
      advanceWordRound(room, { word: item?.word || '', winnerSlot: null, message: "Time's up!" });
    }, 20200);
  }

  function createMatch(p1, p2, gameType) {
    const roomId = generateId('room');
    const roomCode = roomId.slice(-6).toUpperCase();
    const room = {
      id: roomId,
      roomCode,
      gameType,
      status: 'active',
      players: [
        { socketId: p1.socketId, slot: 1, tableLabel: p1.tableLabel, nickname: p1.nickname, score: 0 },
        { socketId: p2.socketId, slot: 2, tableLabel: p2.tableLabel, nickname: p2.nickname, score: 0 },
      ],
      winnerSlot: null,
      winnerLabel: null,
      rematchVotes: new Set(),
      createdAt: new Date().toISOString(),
      state: {},
      timer: null,
    };

    rooms.set(roomId, room);
    p1.status = 'playing';
    p1.roomId = roomId;
    p2.status = 'playing';
    p2.roomId = roomId;

    const s1 = io.sockets.sockets.get(p1.socketId);
    const s2 = io.sockets.sockets.get(p2.socketId);
    if (s1) s1.join(roomId);
    if (s2) s2.join(roomId);

    initGameState(room);
    emitRoom(room);
    broadcastLobby();
    return room;
  }

  function leaveCurrentRoom(socketId, notifyOpponent = true) {
    const p = players.get(socketId);
    if (!p || !p.roomId) return;
    const room = rooms.get(p.roomId);
    p.roomId = null;
    p.status = 'lobby';
    const sock = io.sockets.sockets.get(socketId);
    if (sock && room) sock.leave(room.id);

    if (room) {
      clearRoomTimer(room);
      if (notifyOpponent) {
        io.to(room.id).emit('game:opponent-left', {
          message: `${p.nickname} (${p.tableLabel}) left the match.`,
        });
      }
      for (const member of room.players) {
        const mp = players.get(member.socketId);
        if (mp && mp.roomId === room.id) {
          mp.roomId = null;
          mp.status = 'lobby';
          const ms = io.sockets.sockets.get(mp.socketId);
          if (ms) ms.leave(room.id);
        }
      }
      rooms.delete(room.id);
    }
    broadcastLobby();
  }

  function removeFromQueues(socketId) {
    for (const [gameType, list] of matchQueues.entries()) {
      matchQueues.set(gameType, list.filter((id) => id !== socketId));
    }
  }

  io.on('connection', (socket) => {
    socket.on('game:join-lobby', (payload = {}) => {
      const nickname = sanitizeText(payload.nickname || 'CafeGuest', 22) || 'CafeGuest';
      const tableCode = sanitizeText(payload.tableCode || 'guest', 20);
      const tableLabel = sanitizeText(payload.tableLabel || 'Guest', 24);

      players.set(socket.id, {
        socketId: socket.id,
        tableCode,
        tableLabel,
        nickname,
        status: players.get(socket.id)?.roomId ? 'playing' : 'lobby',
        roomId: players.get(socket.id)?.roomId || null,
      });
      socket.join('game-lobby');
      broadcastLobby();
    });

    socket.on('game:invite', ({ toSocketId, gameType } = {}) => {
      if (!GAME_NAMES[gameType]) return;
      const from = players.get(socket.id);
      const to = players.get(toSocketId);
      if (!from || !to || from.socketId === to.socketId) return;
      if (to.status !== 'lobby') {
        socket.emit('game:error', { message: `${to.tableLabel} is currently in another game.` });
        return;
      }
      const id = generateId('inv');
      invites.set(id, { id, gameType, fromSocketId: from.socketId, toSocketId: to.socketId, createdAt: Date.now() });
      io.to(to.socketId).emit('game:invited', {
        id,
        gameType,
        gameName: GAME_NAMES[gameType],
        fromSocketId: from.socketId,
        fromTableLabel: from.tableLabel,
        fromNickname: from.nickname,
        message: `${from.tableLabel} (${from.nickname}) is challenging ${to.tableLabel} to ${GAME_NAMES[gameType]}!`,
      });
      socket.emit('game:invite-sent', { toTableLabel: to.tableLabel, toNickname: to.nickname, gameName: GAME_NAMES[gameType] });
    });

    socket.on('game:respond-invite', ({ inviteId, accept } = {}) => {
      const inv = invites.get(inviteId);
      if (!inv || inv.toSocketId !== socket.id) return;
      invites.delete(inviteId);

      const from = players.get(inv.fromSocketId);
      const to = players.get(inv.toSocketId);
      if (!from || !to) return;

      if (!accept) {
        io.to(from.socketId).emit('game:error', { message: `${to.tableLabel} declined the challenge.` });
        return;
      }
      removeFromQueues(from.socketId);
      removeFromQueues(to.socketId);
      createMatch(from, to, inv.gameType);
    });

    socket.on('game:random-match', ({ gameType } = {}) => {
      if (!GAME_NAMES[gameType]) return;
      const me = players.get(socket.id);
      if (!me) return;
      removeFromQueues(socket.id);
      const queue = (matchQueues.get(gameType) || []).filter((id) => {
        const p = players.get(id);
        return p && p.status === 'lobby' && id !== socket.id;
      });

      if (queue.length > 0) {
        const oppId = queue.shift();
        matchQueues.set(gameType, queue);
        const opp = players.get(oppId);
        if (opp) {
          createMatch(opp, me, gameType);
          return;
        }
      }
      queue.push(socket.id);
      matchQueues.set(gameType, queue);
      socket.emit('game:queueing', { gameType, gameName: GAME_NAMES[gameType] });
    });

    socket.on('game:cancel-queue', () => {
      removeFromQueues(socket.id);
    });

    socket.on('game:move', (payload = {}) => {
      const p = players.get(socket.id);
      if (!p || !p.roomId) return;
      const room = rooms.get(p.roomId);
      if (!room || room.status !== 'active') return;
      const rp = room.players.find((m) => m.socketId === socket.id);
      if (!rp) return;

      if (room.gameType === 'tictactoe') {
        const idx = Number(payload.index);
        if (!Number.isInteger(idx) || idx < 0 || idx > 8) return;
        if (room.state.turnSlot !== rp.slot || room.state.board[idx]) return;
        room.state.board[idx] = rp.slot;
        const result = checkTicTacToeWinner(room.state.board);
        if (result) {
          room.state.winLine = result.line;
          if (result.winner !== 'draw') {
            const wp = room.players.find((m) => m.slot === result.winner);
            if (wp) wp.score = 1;
          }
          finishRoom(room, result.winner);
        } else {
          room.state.turnSlot = rp.slot === 1 ? 2 : 1;
          emitRoom(room);
        }
      } else if (room.gameType === 'connect4') {
        const col = Number(payload.col);
        if (!Number.isInteger(col) || col < 0 || col > 6) return;
        if (room.state.turnSlot !== rp.slot) return;
        let placedRow = -1;
        for (let r = 5; r >= 0; r--) {
          if (!room.state.grid[r][col]) {
            room.state.grid[r][col] = rp.slot;
            placedRow = r;
            break;
          }
        }
        if (placedRow === -1) return;
        const result = checkConnect4Winner(room.state.grid);
        if (result) {
          room.state.winCells = result.cells;
          if (result.winner !== 'draw') {
            const wp = room.players.find((m) => m.slot === result.winner);
            if (wp) wp.score = 1;
          }
          finishRoom(room, result.winner);
        } else {
          room.state.turnSlot = rp.slot === 1 ? 2 : 1;
          emitRoom(room);
        }
      } else if (room.gameType === 'rps') {
        const choice = payload.choice;
        if (!['rock', 'paper', 'scissors'].includes(choice)) return;
        if (room.state.choices[rp.slot]) return;
        room.state.choices[rp.slot] = choice;
        emitRoom(room);
        if (room.state.choices[1] && room.state.choices[2]) {
          resolveRpsRound(room);
        }
      } else if (room.gameType === 'quiz') {
        const answerIndex = Number(payload.answerIndex);
        if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) return;
        if (room.state.answers[rp.slot] !== undefined) return;
        room.state.answers[rp.slot] = answerIndex;
        emitRoom(room);
        if (room.state.answers[1] !== undefined && room.state.answers[2] !== undefined) {
          resolveQuizQuestion(room);
        }
      } else if (room.gameType === 'word') {
        if (room.state.lastReveal) return;
        const guess = sanitizeText(payload.guess || '', 30).toUpperCase().replace(/[^A-Z]/g, '');
        const item = room.state.words[room.state.index];
        if (!item) return;
        if (guess === item.word) {
          rp.score += 10;
          advanceWordRound(room, {
            word: item.word,
            winnerSlot: rp.slot,
            message: `${rp.nickname} (${rp.tableLabel}) solved "${item.word}" first!`,
          });
        } else {
          socket.emit('game:wrong-guess', { guess });
        }
      }
    });

    socket.on('game:rematch', () => {
      const p = players.get(socket.id);
      if (!p || !p.roomId) return;
      const room = rooms.get(p.roomId);
      if (!room || room.status !== 'finished') return;
      room.rematchVotes.add(socket.id);
      emitRoom(room);
      if (room.rematchVotes.size >= 2) {
        initGameState(room);
        emitRoom(room);
      }
    });

    socket.on('game:leave', () => {
      removeFromQueues(socket.id);
      leaveCurrentRoom(socket.id, true);
    });

    socket.on('disconnect', () => {
      removeFromQueues(socket.id);
      leaveCurrentRoom(socket.id, true);
      players.delete(socket.id);
      broadcastLobby();
    });
  });
}
