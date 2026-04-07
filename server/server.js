/**
 * 五子棋在线对战 - 服务器端
 * 功能：房间管理、游戏逻辑、实时通信
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

// 创建Express应用和HTTP服务器
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// 静态文件服务（前端页面）
const clientPath = path.join(__dirname, '../client');
app.use(express.static(clientPath));

// ==================== 数据存储 ====================

// 在线用户 {socketId: {id, nickname, currentRoom}}
const users = new Map();

// 游戏房间 {roomId: {id, players, spectators, board, currentTurn, gameState, chatHistory, createdAt}}
const rooms = new Map();

// 用户战绩 {userId: {wins, losses, draws}}
const stats = new Map();

// ==================== 工具函数 ====================

/**
 * 生成随机昵称
 */
function generateNickname() {
  const adjectives = ['快乐的', '聪明的', '勇敢的', '机智的', '优雅的', '淡定的', '霸气的', '淡泊的'];
  const nouns = ['棋手', '侠客', '高手', '大师', '王者', '行者', '玩家', '达人'];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 1000);
  return `${adj}${noun}${num}`;
}

/**
 * 生成房间ID（6位数字）
 */
function generateRoomId() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * 初始化棋盘（15x15）
 */
function initBoard() {
  return Array(15).fill(null).map(() => Array(15).fill(null));
}

/**
 * 检查胜负
 * @param {Array} board - 棋盘
 * @param {number} row - 行
 * @param {number} col - 列
 * @param {string} player - 玩家标识（'black' 或 'white'）
 * @returns {boolean} - 是否获胜
 */
function checkWin(board, row, col, player) {
  const directions = [
    [0, 1],   // 水平
    [1, 0],   // 垂直
    [1, 1],   // 对角线
    [1, -1]   // 反对角线
  ];

  for (const [dx, dy] of directions) {
    let count = 1;

    // 正向计数
    for (let i = 1; i < 5; i++) {
      const newRow = row + dx * i;
      const newCol = col + dy * i;
      if (newRow >= 0 && newRow < 15 && newCol >= 0 && newCol < 15 && 
          board[newRow][newCol] === player) {
        count++;
      } else {
        break;
      }
    }

    // 反向计数
    for (let i = 1; i < 5; i++) {
      const newRow = row - dx * i;
      const newCol = col - dy * i;
      if (newRow >= 0 && newRow < 15 && newCol >= 0 && newCol < 15 && 
          board[newRow][newCol] === player) {
        count++;
      } else {
        break;
      }
    }

    if (count >= 5) {
      return true;
    }
  }

  return false;
}

/**
 * 检查平局
 */
function checkDraw(board) {
  return board.every(row => row.every(cell => cell !== null));
}

/**
 * 获取在线人数
 */
function getOnlineCount() {
  return users.size;
}

/**
 * 获取房间列表信息
 */
function getRoomsList() {
  return Array.from(rooms.values()).map(room => ({
    id: room.id,
    playerCount: room.players.filter(p => p !== null).length,
    spectatorCount: room.spectators.length,
    gameState: room.gameState
  }));
}

// ==================== Socket.io 事件处理 ====================

io.on('connection', (socket) => {
  console.log(`用户连接: ${socket.id}`);

  // 用户加入
  const nickname = generateNickname();
  const user = {
    id: socket.id,
    nickname: nickname,
    currentRoom: null
  };
  users.set(socket.id, user);
  
  // 初始化战绩
  if (!stats.has(socket.id)) {
    stats.set(socket.id, { wins: 0, losses: 0, draws: 0 });
  }

  // 发送用户信息
  socket.emit('user_info', {
    ...user,
    stats: stats.get(socket.id)
  });

  // 广播在线人数
  io.emit('online_count', getOnlineCount());

  // ==================== 房间相关 ====================

  /**
   * 创建房间
   */
  socket.on('create_room', () => {
    const roomId = generateRoomId();
    const room = {
      id: roomId,
      players: [null, null],  // [黑棋, 白棋]
      spectators: [],
      board: initBoard(),
      currentTurn: 'black',
      gameState: 'waiting', // waiting, playing, finished
      chatHistory: [],
      moveHistory: [],
      createdAt: Date.now()
    };

    rooms.set(roomId, room);
    
    // 更新用户当前房间
    const user = users.get(socket.id);
    if (user) {
      user.currentRoom = roomId;
    }

    console.log(`房间创建: ${roomId}`);
    
    // 返回房间创建成功
    socket.emit('room_created', {
      roomId: roomId,
      inviteLink: `${roomId}`
    });

    // 广播房间列表更新
    io.emit('rooms_list', getRoomsList());
  });

  /**
   * 加入房间
   */
  socket.on('join_room', (roomId) => {
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', { message: '房间不存在' });
      return;
    }

    const user = users.get(socket.id);
    if (!user) return;

    // 检查是否已满员
    const playerSlots = room.players.filter(p => p !== null);
    
    if (playerSlots.length < 2) {
      // 作为玩家加入
      const playerIndex = room.players[0] === null ? 0 : 1;
      const color = playerIndex === 0 ? 'black' : 'white';
      
      room.players[playerIndex] = {
        id: socket.id,
        nickname: user.nickname,
        color: color,
        stats: stats.get(socket.id)
      };

      user.currentRoom = roomId;
      socket.join(roomId);

      // 通知房间内所有人
      io.to(roomId).emit('player_joined', {
        player: room.players[playerIndex],
        room: {
          id: room.id,
          players: room.players,
          spectators: room.spectators,
          gameState: room.gameState
        }
      });

      // 如果两人都在，开始游戏
      if (room.players.filter(p => p !== null).length === 2) {
        room.gameState = 'playing';
        io.to(roomId).emit('game_start', {
          currentTurn: room.currentTurn,
          players: room.players
        });
      }

    } else {
      // 作为观战者加入
      const spectator = {
        id: socket.id,
        nickname: user.nickname
      };
      
      room.spectators.push(spectator);
      user.currentRoom = roomId;
      socket.join(roomId);

      socket.emit('joined_as_spectator', {
        room: {
          id: room.id,
          players: room.players,
          spectators: room.spectators,
          board: room.board,
          currentTurn: room.currentTurn,
          gameState: room.gameState,
          chatHistory: room.chatHistory
        }
      });

      io.to(roomId).emit('spectator_joined', { spectator });
    }

    // 广播房间列表更新
    io.emit('rooms_list', getRoomsList());
  });

  /**
   * 离开房间
   */
  socket.on('leave_room', () => {
    handleLeaveRoom(socket);
  });

  /**
   * 获取房间列表
   */
  socket.on('get_rooms', () => {
    socket.emit('rooms_list', getRoomsList());
  });

  // ==================== 游戏相关 ====================

  /**
   * 落子
   */
  socket.on('make_move', ({ roomId, row, col }) => {
    const room = rooms.get(roomId);
    const user = users.get(socket.id);
    
    if (!room || !user || room.gameState !== 'playing') {
      return;
    }

    // 检查是否轮到该玩家
    const playerIndex = room.players.findIndex(p => p && p.id === socket.id);
    if (playerIndex === -1) {
      return; // 观战者不能下棋
    }

    const player = room.players[playerIndex];
    const playerColor = player.color;
    
    if (playerColor !== room.currentTurn) {
      socket.emit('error', { message: '还没轮到你' });
      return;
    }

    // 检查落子位置是否有效
    if (row < 0 || row >= 15 || col < 0 || col >= 15 || room.board[row][col] !== null) {
      socket.emit('error', { message: '无效的落子位置' });
      return;
    }

    // 落子
    room.board[row][col] = playerColor;
    room.moveHistory.push({ row, col, player: playerColor, timestamp: Date.now() });

    // 广播落子
    io.to(roomId).emit('move_made', {
      row,
      col,
      player: playerColor,
      nickname: player.nickname
    });

    // 检查胜负
    if (checkWin(room.board, row, col, playerColor)) {
      room.gameState = 'finished';
      
      // 更新战绩
      const winnerStats = stats.get(socket.id);
      const loserId = room.players[playerIndex === 0 ? 1 : 0]?.id;
      if (winnerStats) winnerStats.wins++;
      if (loserId && stats.has(loserId)) {
        stats.get(loserId).losses++;
      }

      io.to(roomId).emit('game_over', {
        winner: playerColor,
        winnerNickname: player.nickname,
        stats: stats.get(socket.id)
      });
    } else if (checkDraw(room.board)) {
      room.gameState = 'finished';
      
      // 更新战绩（平局）
      room.players.forEach(p => {
        if (p && stats.has(p.id)) {
          stats.get(p.id).draws++;
        }
      });

      io.to(roomId).emit('game_over', {
        winner: null,
        winnerNickname: null,
        message: '平局！'
      });
    } else {
      // 切换回合
      room.currentTurn = room.currentTurn === 'black' ? 'white' : 'black';
      io.to(roomId).emit('turn_changed', { currentTurn: room.currentTurn });
    }
  });

  /**
   * 悔棋请求
   */
  socket.on('request_undo', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room || room.gameState !== 'playing') return;

    const playerIndex = room.players.findIndex(p => p && p.id === socket.id);
    if (playerIndex === -1) return;

    // 向对方发送悔棋请求
    const opponentIndex = playerIndex === 0 ? 1 : 0;
    const opponent = room.players[opponentIndex];
    
    if (opponent) {
      io.to(opponent.id).emit('undo_request', {
        from: users.get(socket.id)?.nickname
      });
    }
  });

  /**
   * 同意悔棋
   */
  socket.on('accept_undo', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room || room.gameState !== 'playing') return;

    const playerIndex = room.players.findIndex(p => p && p.id === socket.id);
    if (playerIndex === -1) return;

    // 撤销最后两步（双方各一步）
    if (room.moveHistory.length >= 2) {
      for (let i = 0; i < 2; i++) {
        const lastMove = room.moveHistory.pop();
        if (lastMove) {
          room.board[lastMove.row][lastMove.col] = null;
        }
      }

      // 切换回合回上一步
      room.currentTurn = room.currentTurn === 'black' ? 'white' : 'black';

      io.to(roomId).emit('undo_accepted', {
        board: room.board,
        currentTurn: room.currentTurn
      });
    }
  });

  /**
   * 认输
   */
  socket.on('surrender', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room || room.gameState !== 'playing') return;

    const playerIndex = room.players.findIndex(p => p && p.id === socket.id);
    if (playerIndex === -1) return;

    const player = room.players[playerIndex];
    const opponent = room.players[playerIndex === 0 ? 1 : 0];

    room.gameState = 'finished';

    // 更新战绩
    if (stats.has(socket.id)) {
      stats.get(socket.id).losses++;
    }
    if (opponent && stats.has(opponent.id)) {
      stats.get(opponent.id).wins++;
    }

    io.to(roomId).emit('game_over', {
      winner: opponent?.color,
      winnerNickname: opponent?.nickname,
      message: `${player.nickname} 认输了！`
    });
  });

  /**
   * 重新开始游戏
   */
  socket.on('restart_game', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const playerIndex = room.players.findIndex(p => p && p.id === socket.id);
    if (playerIndex === -1) return;

    const opponent = room.players[playerIndex === 0 ? 1 : 0];
    if (opponent) {
      io.to(opponent.id).emit('restart_request', {
        from: users.get(socket.id)?.nickname
      });
    }
  });

  /**
   * 接受重新开始
   */
  socket.on('accept_restart', ({ roomId }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    // 重置游戏
    room.board = initBoard();
    room.currentTurn = 'black';
    room.gameState = 'playing';
    room.moveHistory = [];

    io.to(roomId).emit('game_restarted', {
      board: room.board,
      currentTurn: room.currentTurn,
      players: room.players
    });
  });

  // ==================== 聊天相关 ====================

  /**
   * 发送消息
   */
  socket.on('send_message', ({ roomId, message }) => {
    const user = users.get(socket.id);
    if (!user) return;

    const chatMessage = {
      id: Date.now(),
      userId: socket.id,
      nickname: user.nickname,
      message: message,
      timestamp: Date.now()
    };

    const room = rooms.get(roomId);
    if (room) {
      room.chatHistory.push(chatMessage);
      io.to(roomId).emit('new_message', chatMessage);
    }
  });

  // ==================== 断开连接 ====================

  socket.on('disconnect', () => {
    console.log(`用户断开连接: ${socket.id}`);
    handleLeaveRoom(socket);
    users.delete(socket.id);
    io.emit('online_count', getOnlineCount());
  });

  /**
   * 处理离开房间
   */
  function handleLeaveRoom(socket) {
    const user = users.get(socket.id);
    if (!user || !user.currentRoom) return;

    const roomId = user.currentRoom;
    const room = rooms.get(roomId);
    
    if (!room) return;

    // 检查是否是玩家
    const playerIndex = room.players.findIndex(p => p && p.id === socket.id);
    
    if (playerIndex !== -1) {
      // 玩家离开
      const player = room.players[playerIndex];
      room.players[playerIndex] = null;

      // 如果游戏进行中，对手获胜
      if (room.gameState === 'playing') {
        const opponent = room.players[playerIndex === 0 ? 1 : 0];
        if (opponent && stats.has(opponent.id)) {
          stats.get(opponent.id).wins++;
        }
        if (stats.has(socket.id)) {
          stats.get(socket.id).losses++;
        }
        room.gameState = 'finished';
        io.to(roomId).emit('game_over', {
          winner: opponent?.color,
          winnerNickname: opponent?.nickname,
          message: `${player.nickname} 离开了游戏！`
        });
      }

      socket.leave(roomId);
      io.to(roomId).emit('player_left', {
        playerId: socket.id,
        nickname: player.nickname
      });

      // 如果房间空了，删除房间
      if (room.players.every(p => p === null) && room.spectators.length === 0) {
        rooms.delete(roomId);
      }
    } else {
      // 观战者离开
      const spectatorIndex = room.spectators.findIndex(s => s.id === socket.id);
      if (spectatorIndex !== -1) {
        const spectator = room.spectators.splice(spectatorIndex, 1)[0];
        socket.leave(roomId);
        io.to(roomId).emit('spectator_left', { spectator });
      }
    }

    user.currentRoom = null;
    io.emit('rooms_list', getRoomsList());
  }
});

// ==================== 启动服务器 ====================

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🎮 五子棋服务器运行在 http://localhost:${PORT}`);
  console.log(`📁 静态文件目录: ${clientPath}`);
});
