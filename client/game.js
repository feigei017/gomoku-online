/**
 * 五子棋在线对战 - 前端游戏逻辑
 * 功能：棋盘绘制、用户交互、Socket通信
 */

// ==================== 全局变量 ====================

let socket = null;           // Socket连接
let currentUser = null;      // 当前用户信息
let currentRoom = null;      // 当前房间ID
let board = [];              // 棋盘状态
let isMyTurn = false;        // 是否轮到我
let myColor = null;          // 我的棋子颜色
let gameOver = false;        // 游戏是否结束

// 棋盘配置
const BOARD_SIZE = 15;       // 棋盘大小
const CELL_SIZE = 40;        // 格子大小
const PADDING = 20;          // 边距
const PIECE_RADIUS = 16;     // 棋子半径

// ==================== DOM元素 ====================

const elements = {
  // 大厅
  lobbyPanel: document.getElementById('lobbyPanel'),
  onlineCount: document.getElementById('onlineCount'),
  userNickname: document.getElementById('userNickname'),
  userAvatar: document.getElementById('userAvatar'),
  wins: document.getElementById('wins'),
  losses: document.getElementById('losses'),
  draws: document.getElementById('draws'),
  createRoomBtn: document.getElementById('createRoomBtn'),
  roomCodeInput: document.getElementById('roomCodeInput'),
  joinRoomBtn: document.getElementById('joinRoomBtn'),
  roomsList: document.getElementById('roomsList'),
  
  // 房间创建成功
  roomCreatedPanel: document.getElementById('roomCreatedPanel'),
  roomCodeDisplay: document.getElementById('roomCodeDisplay'),
  inviteLinkInput: document.getElementById('inviteLinkInput'),
  copyLinkBtn: document.getElementById('copyLinkBtn'),
  cancelCreateBtn: document.getElementById('cancelCreateBtn'),
  
  // 游戏
  gamePanel: document.getElementById('gamePanel'),
  currentRoomId: document.getElementById('currentRoomId'),
  gameState: document.getElementById('gameState'),
  leaveRoomBtn: document.getElementById('leaveRoomBtn'),
  blackPlayer: document.getElementById('blackPlayer'),
  whitePlayer: document.getElementById('whitePlayer'),
  blackTurn: document.getElementById('blackTurn'),
  whiteTurn: document.getElementById('whiteTurn'),
  gameBoard: document.getElementById('gameBoard'),
  spectatorsSection: document.getElementById('spectatorsSection'),
  spectatorCount: document.getElementById('spectatorCount'),
  spectatorsList: document.getElementById('spectatorsList'),
  undoBtn: document.getElementById('undoBtn'),
  surrenderBtn: document.getElementById('surrenderBtn'),
  restartBtn: document.getElementById('restartBtn'),
  
  // 聊天
  chatMessages: document.getElementById('chatMessages'),
  chatInput: document.getElementById('chatInput'),
  sendChatBtn: document.getElementById('sendChatBtn'),
  
  // 弹窗
  gameOverModal: document.getElementById('gameOverModal'),
  gameOverIcon: document.getElementById('gameOverIcon'),
  gameOverTitle: document.getElementById('gameOverTitle'),
  gameOverMessage: document.getElementById('gameOverMessage'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  backToLobbyBtn: document.getElementById('backToLobbyBtn'),
  
  confirmModal: document.getElementById('confirmModal'),
  confirmTitle: document.getElementById('confirmTitle'),
  confirmMessage: document.getElementById('confirmMessage'),
  confirmYesBtn: document.getElementById('confirmYesBtn'),
  confirmNoBtn: document.getElementById('confirmNoBtn'),
  
  toast: document.getElementById('toast')
};

// Canvas上下文
const ctx = elements.gameBoard.getContext('2d');

// ==================== 初始化 ====================

document.addEventListener('DOMContentLoaded', () => {
  initSocket();
  initEventListeners();
  initBoard();
  drawBoard();
  
  // 检查URL参数，是否有房间号
  const urlParams = new URLSearchParams(window.location.search);
  const roomId = urlParams.get('room');
  if (roomId) {
    elements.roomCodeInput.value = roomId;
    showToast(`检测到房间号 ${roomId}，点击"加入房间"即可加入`);
  }
});

/**
 * 初始化Socket连接
 */
function initSocket() {
  socket = io();
  
  // 连接成功
  socket.on('connect', () => {
    console.log('已连接到服务器');
    showToast('已连接到服务器');
  });
  
  // 断开连接
  socket.on('disconnect', () => {
    console.log('与服务器断开连接');
    showToast('与服务器断开连接');
  });
  
  // 用户信息
  socket.on('user_info', (data) => {
    currentUser = data;
    elements.userNickname.textContent = data.nickname;
    elements.wins.textContent = data.stats.wins;
    elements.losses.textContent = data.stats.losses;
    elements.draws.textContent = data.stats.draws;
    
    // 设置随机头像emoji
    const emojis = ['😀', '😎', '🎮', '🎯', '🏆', '⭐', '🌟', '✨', '🔥', '💎'];
    elements.userAvatar.textContent = emojis[Math.floor(Math.random() * emojis.length)];
  });
  
  // 在线人数
  socket.on('online_count', (count) => {
    elements.onlineCount.textContent = count;
  });
  
  // 房间列表
  socket.on('rooms_list', (rooms) => {
    renderRoomsList(rooms);
  });
  
  // 房间创建成功
  socket.on('room_created', (data) => {
    currentRoom = data.roomId;
    elements.roomCodeDisplay.textContent = data.roomId;
    
    const baseUrl = window.location.origin;
    const inviteLink = `${baseUrl}?room=${data.roomId}`;
    elements.inviteLinkInput.value = inviteLink;
    
    showPanel('roomCreatedPanel');
    showToast('房间创建成功！');
  });
  
  // 玩家加入
  socket.on('player_joined', (data) => {
    updatePlayerInfo(data.room);
    currentRoom = data.room.id;
    
    if (data.player.id === socket.id) {
      myColor = data.player.color;
      showPanel('gamePanel');
      elements.currentRoomId.textContent = data.room.id;
    }
    
    showToast(`${data.player.nickname} 加入了游戏`);
  });
  
  // 作为观战者加入
  socket.on('joined_as_spectator', (data) => {
    currentRoom = data.room.id;
    board = data.room.board;
    showPanel('gamePanel');
    elements.currentRoomId.textContent = data.room.id;
    updatePlayerInfo(data.room);
    updateSpectators(data.room.spectators);
    drawBoard();
    
    // 加载聊天历史
    data.room.chatHistory.forEach(msg => {
      addChatMessage(msg);
    });
    
    showToast('你正在观战');
  });
  
  // 观战者加入
  socket.on('spectator_joined', (data) => {
    showToast(`${data.spectator.nickname} 开始观战`);
  });
  
  // 观战者离开
  socket.on('spectator_left', (data) => {
    showToast(`${data.spectator.nickname} 离开了观战`);
  });
  
  // 游戏开始
  socket.on('game_start', (data) => {
    gameOver = false;
    elements.gameState.textContent = '游戏进行中';
    elements.gameState.style.background = '#22c55e';
    
    isMyTurn = (data.currentTurn === myColor);
    updateTurnIndicator(data.currentTurn);
    
    enableGameControls();
    
    showToast('游戏开始！' + (isMyTurn ? '你先下！' : '对手先下'));
  });
  
  // 落子
  socket.on('move_made', (data) => {
    board[data.row][data.col] = data.player;
    drawBoard();
    drawPiece(data.row, data.col, data.player);
    
    const playerName = data.player === 'black' ? '黑棋' : '白棋';
    addSystemMessage(`${data.nickname} (${playerName}) 下了一步`);
  });
  
  // 回合切换
  socket.on('turn_changed', (data) => {
    isMyTurn = (data.currentTurn === myColor);
    updateTurnIndicator(data.currentTurn);
  });
  
  // 游戏结束
  socket.on('game_over', (data) => {
    gameOver = true;
    disableGameControls();
    
    if (data.winner) {
      const isWinner = (data.winner === myColor);
      elements.gameOverIcon.textContent = isWinner ? '🏆' : '😢';
      elements.gameOverTitle.textContent = isWinner ? '恭喜获胜！' : '游戏结束';
      elements.gameOverMessage.textContent = data.message || `${data.winnerNickname} 获胜！`;
    } else {
      elements.gameOverIcon.textContent = '🤝';
      elements.gameOverTitle.textContent = '平局！';
      elements.gameOverMessage.textContent = data.message || '势均力敌！';
    }
    
    elements.gameOverModal.classList.add('active');
    
    // 更新战绩
    if (currentUser && data.stats) {
      elements.wins.textContent = currentUser.stats.wins;
      elements.losses.textContent = currentUser.stats.losses;
      elements.draws.textContent = currentUser.stats.draws;
    }
  });
  
  // 悔棋请求
  socket.on('undo_request', (data) => {
    showConfirm('悔棋请求', `${data.from} 请求悔棋，是否同意？`, () => {
      socket.emit('accept_undo', { roomId: currentRoom });
    });
  });
  
  // 悔棋成功
  socket.on('undo_accepted', (data) => {
    board = data.board;
    drawBoard();
    isMyTurn = (data.currentTurn === myColor);
    updateTurnIndicator(data.currentTurn);
    showToast('悔棋成功');
  });
  
  // 重新开始请求
  socket.on('restart_request', (data) => {
    showConfirm('重新开始', `${data.from} 请求重新开始游戏，是否同意？`, () => {
      socket.emit('accept_restart', { roomId: currentRoom });
    });
  });
  
  // 游戏重新开始
  socket.on('game_restarted', (data) => {
    initBoard();
    board = data.board;
    drawBoard();
    gameOver = false;
    isMyTurn = (data.currentTurn === myColor);
    updateTurnIndicator(data.currentTurn);
    enableGameControls();
    elements.gameOverModal.classList.remove('active');
    showToast('新游戏开始！');
  });
  
  // 玩家离开
  socket.on('player_left', (data) => {
    showToast(`${data.nickname} 离开了游戏`);
    disableGameControls();
    
    // 重置游戏状态
    initBoard();
    drawBoard();
    gameOver = true;
    elements.gameState.textContent = '等待对手...';
    elements.gameState.style.background = '#f59e0b';
  });
  
  // 聊天消息
  socket.on('new_message', (data) => {
    addChatMessage(data);
  });
  
  // 错误
  socket.on('error', (data) => {
    showToast(data.message);
  });
}

/**
 * 初始化事件监听
 */
function initEventListeners() {
  // 创建房间
  elements.createRoomBtn.addEventListener('click', () => {
    socket.emit('create_room');
  });
  
  // 加入房间
  elements.joinRoomBtn.addEventListener('click', () => {
    const roomId = elements.roomCodeInput.value.trim();
    if (!roomId) {
      showToast('请输入房间号');
      return;
    }
    socket.emit('join_room', roomId);
  });
  
  // 房间号输入框回车
  elements.roomCodeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      elements.joinRoomBtn.click();
    }
  });
  
  // 复制邀请链接
  elements.copyLinkBtn.addEventListener('click', () => {
    elements.inviteLinkInput.select();
    document.execCommand('copy');
    showToast('链接已复制到剪贴板');
  });
  
  // 取消创建
  elements.cancelCreateBtn.addEventListener('click', () => {
    socket.emit('leave_room');
    showPanel('lobbyPanel');
    currentRoom = null;
  });
  
  // 离开房间
  elements.leaveRoomBtn.addEventListener('click', () => {
    socket.emit('leave_room');
    showPanel('lobbyPanel');
    currentRoom = null;
    resetGameState();
  });
  
  // 棋盘点击
  elements.gameBoard.addEventListener('click', handleBoardClick);
  
  // 悔棋
  elements.undoBtn.addEventListener('click', () => {
    socket.emit('request_undo', { roomId: currentRoom });
    showToast('悔棋请求已发送');
  });
  
  // 认输
  elements.surrenderBtn.addEventListener('click', () => {
    showConfirm('认输', '确定要认输吗？', () => {
      socket.emit('surrender', { roomId: currentRoom });
    });
  });
  
  // 重新开始
  elements.restartBtn.addEventListener('click', () => {
    socket.emit('restart_game', { roomId: currentRoom });
    showToast('重新开始请求已发送');
  });
  
  // 再来一局
  elements.playAgainBtn.addEventListener('click', () => {
    elements.gameOverModal.classList.remove('active');
    socket.emit('restart_game', { roomId: currentRoom });
  });
  
  // 返回大厅
  elements.backToLobbyBtn.addEventListener('click', () => {
    elements.gameOverModal.classList.remove('active');
    socket.emit('leave_room');
    showPanel('lobbyPanel');
    currentRoom = null;
    resetGameState();
  });
  
  // 发送聊天消息
  elements.sendChatBtn.addEventListener('click', sendChatMessage);
  elements.chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      sendChatMessage();
    }
  });
  
  // 请求房间列表
  socket.emit('get_rooms');
  
  // 定期刷新房间列表
  setInterval(() => {
    socket.emit('get_rooms');
  }, 10000);
}

// ==================== 棋盘相关 ====================

/**
 * 初始化棋盘
 */
function initBoard() {
  board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
}

/**
 * 绘制棋盘
 */
function drawBoard() {
  const canvas = elements.gameBoard;
  const width = canvas.width;
  const height = canvas.height;
  
  // 清空画布
  ctx.fillStyle = '#d4a574';
  ctx.fillRect(0, 0, width, height);
  
  // 绘制网格线
  ctx.strokeStyle = '#8b7355';
  ctx.lineWidth = 1;
  
  for (let i = 0; i < BOARD_SIZE; i++) {
    // 水平线
    ctx.beginPath();
    ctx.moveTo(PADDING, PADDING + i * CELL_SIZE);
    ctx.lineTo(width - PADDING, PADDING + i * CELL_SIZE);
    ctx.stroke();
    
    // 垂直线
    ctx.beginPath();
    ctx.moveTo(PADDING + i * CELL_SIZE, PADDING);
    ctx.lineTo(PADDING + i * CELL_SIZE, height - PADDING);
    ctx.stroke();
  }
  
  // 绘制星位（天元和四个角星）
  const starPoints = [
    [3, 3], [3, 11], [11, 3], [11, 11], [7, 7]
  ];
  
  ctx.fillStyle = '#8b7355';
  starPoints.forEach(([row, col]) => {
    ctx.beginPath();
    ctx.arc(
      PADDING + col * CELL_SIZE,
      PADDING + row * CELL_SIZE,
      4, 0, Math.PI * 2
    );
    ctx.fill();
  });
  
  // 重新绘制棋子
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (board[row][col]) {
        drawPiece(row, col, board[row][col]);
      }
    }
  }
}

/**
 * 绘制棋子
 */
function drawPiece(row, col, color) {
  const x = PADDING + col * CELL_SIZE;
  const y = PADDING + row * CELL_SIZE;
  
  ctx.beginPath();
  ctx.arc(x, y, PIECE_RADIUS, 0, Math.PI * 2);
  
  // 渐变效果
  const gradient = ctx.createRadialGradient(x - 5, y - 5, 0, x, y, PIECE_RADIUS);
  
  if (color === 'black') {
    gradient.addColorStop(0, '#4a4a4a');
    gradient.addColorStop(1, '#000000');
  } else {
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(1, '#d0d0d0');
  }
  
  ctx.fillStyle = gradient;
  ctx.fill();
  
  // 阴影效果
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  
  ctx.fill();
  
  // 重置阴影
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/**
 * 处理棋盘点击
 */
function handleBoardClick(event) {
  if (gameOver || !isMyTurn || !myColor) {
    return;
  }
  
  const rect = elements.gameBoard.getBoundingClientRect();
  const scaleX = elements.gameBoard.width / rect.width;
  const scaleY = elements.gameBoard.height / rect.height;
  
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  
  const col = Math.round((x - PADDING) / CELL_SIZE);
  const row = Math.round((y - PADDING) / CELL_SIZE);
  
  if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) {
    if (board[row][col] === null) {
      socket.emit('make_move', {
        roomId: currentRoom,
        row: row,
        col: col
      });
    }
  }
}

// ==================== UI更新 ====================

/**
 * 显示面板
 */
function showPanel(panelId) {
  document.querySelectorAll('.panel').forEach(panel => {
    panel.classList.remove('active');
  });
  document.getElementById(panelId).classList.add('active');
}

/**
 * 更新玩家信息
 */
function updatePlayerInfo(room) {
  // 黑棋玩家
  if (room.players[0]) {
    elements.blackPlayer.querySelector('.player-name').textContent = room.players[0].nickname;
    elements.blackPlayer.querySelector('.player-status').textContent = 
      `胜: ${room.players[0].stats?.wins || 0} 负: ${room.players[0].stats?.losses || 0}`;
  } else {
    elements.blackPlayer.querySelector('.player-name').textContent = '等待中...';
    elements.blackPlayer.querySelector('.player-status').textContent = '';
  }
  
  // 白棋玩家
  if (room.players[1]) {
    elements.whitePlayer.querySelector('.player-name').textContent = room.players[1].nickname;
    elements.whitePlayer.querySelector('.player-status').textContent = 
      `胜: ${room.players[1].stats?.wins || 0} 负: ${room.players[1].stats?.losses || 0}`;
  } else {
    elements.whitePlayer.querySelector('.player-name').textContent = '等待中...';
    elements.whitePlayer.querySelector('.player-status').textContent = '';
  }
  
  updateSpectators(room.spectators);
}

/**
 * 更新观战者列表
 */
function updateSpectators(spectators) {
  elements.spectatorCount.textContent = spectators.length;
  elements.spectatorsList.innerHTML = spectators
    .map(s => `<span class="spectator-tag">${s.nickname}</span>`)
    .join('');
}

/**
 * 更新回合指示器
 */
function updateTurnIndicator(currentTurn) {
  elements.blackPlayer.classList.toggle('active', currentTurn === 'black');
  elements.whitePlayer.classList.toggle('active', currentTurn === 'white');
}

/**
 * 渲染房间列表
 */
function renderRoomsList(rooms) {
  if (rooms.length === 0) {
    elements.roomsList.innerHTML = '<div class="empty-state">暂无房间，创建一个吧！</div>';
    return;
  }
  
  elements.roomsList.innerHTML = rooms.map(room => {
    const stateText = room.gameState === 'waiting' ? '等待中' : 
                     room.gameState === 'playing' ? '游戏中' : '已结束';
    const stateClass = room.gameState === 'waiting' ? 'success' : 
                      room.gameState === 'playing' ? 'warning' : 'muted';
    
    return `
      <div class="room-item" onclick="joinRoomById('${room.id}')">
        <span class="room-id">房间 ${room.id}</span>
        <span class="room-status">
          <span>${room.playerCount}/2 玩家</span>
          <span>${room.spectatorCount} 观战</span>
          <span class="${stateClass}">${stateText}</span>
        </span>
      </div>
    `;
  }).join('');
}

/**
 * 加入指定房间
 */
function joinRoomById(roomId) {
  elements.roomCodeInput.value = roomId;
  socket.emit('join_room', roomId);
}

/**
 * 启用游戏控制
 */
function enableGameControls() {
  elements.undoBtn.disabled = false;
  elements.surrenderBtn.disabled = false;
  elements.restartBtn.disabled = false;
}

/**
 * 禁用游戏控制
 */
function disableGameControls() {
  elements.undoBtn.disabled = true;
  elements.surrenderBtn.disabled = true;
  elements.restartBtn.disabled = true;
}

/**
 * 重置游戏状态
 */
function resetGameState() {
  initBoard();
  drawBoard();
  gameOver = false;
  isMyTurn = false;
  myColor = null;
  elements.gameState.textContent = '等待对手...';
  elements.gameState.style.background = '#f59e0b';
  elements.chatMessages.innerHTML = '<div class="system-message">欢迎来到五子棋在线对战！</div>';
  disableGameControls();
}

// ==================== 聊天相关 ====================

/**
 * 发送聊天消息
 */
function sendChatMessage() {
  const message = elements.chatInput.value.trim();
  if (!message || !currentRoom) return;
  
  socket.emit('send_message', {
    roomId: currentRoom,
    message: message
  });
  
  elements.chatInput.value = '';
}

/**
 * 添加聊天消息
 */
function addChatMessage(data) {
  const messageHtml = `
    <div class="chat-message">
      <div class="sender">${data.nickname}</div>
      <div class="text">${escapeHtml(data.message)}</div>
    </div>
  `;
  elements.chatMessages.insertAdjacentHTML('beforeend', messageHtml);
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

/**
 * 添加系统消息
 */
function addSystemMessage(text) {
  const messageHtml = `<div class="system-message">${text}</div>`;
  elements.chatMessages.insertAdjacentHTML('beforeend', messageHtml);
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

/**
 * HTML转义
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ==================== 工具函数 ====================

/**
 * 显示Toast提示
 */
function showToast(message, duration = 3000) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  
  setTimeout(() => {
    elements.toast.classList.remove('show');
  }, duration);
}

/**
 * 显示确认弹窗
 */
function showConfirm(title, message, onConfirm) {
  elements.confirmTitle.textContent = title;
  elements.confirmMessage.textContent = message;
  elements.confirmModal.classList.add('active');
  
  const handleYes = () => {
    elements.confirmModal.classList.remove('active');
    onConfirm();
    cleanup();
  };
  
  const handleNo = () => {
    elements.confirmModal.classList.remove('active');
    cleanup();
  };
  
  const cleanup = () => {
    elements.confirmYesBtn.removeEventListener('click', handleYes);
    elements.confirmNoBtn.removeEventListener('click', handleNo);
  };
  
  elements.confirmYesBtn.addEventListener('click', handleYes);
  elements.confirmNoBtn.addEventListener('click', handleNo);
}

// 暴露全局函数
window.joinRoomById = joinRoomById;
