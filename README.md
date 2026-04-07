# 🎮 五子棋在线对战游戏

一个基于 Node.js + Socket.IO 的实时多人五子棋对战游戏。

## 功能特性

- 🎯 实时对战：支持两名玩家在线对战
- 👥 房间系统：创建/加入房间，邀请好友对战
- 💬 实时聊天：游戏过程中可以聊天交流
- 📊 战绩统计：记录胜负场次
- 👀 观战功能：支持其他玩家观战

## 技术栈

- **后端**: Node.js + Express + Socket.IO
- **前端**: HTML5 Canvas + 原生 JavaScript
- **实时通信**: WebSocket (Socket.IO)

## 快速开始

### 本地运行

```bash
# 进入服务器目录
cd server

# 安装依赖
npm install

# 启动服务器
node server.js
```

访问 http://localhost:3000 即可开始游戏

### 云平台部署

本项目支持部署到以下云平台：

- **Render.com** (推荐)
- **Railway.app**
- **Glitch.com**

#### Render 部署步骤

1. 连接 GitHub 仓库到 Render
2. 创建新的 Web Service
3. 设置构建命令: `cd server && npm install`
4. 设置启动命令: `cd server && node server.js`
5. 部署完成后获取公网链接

#### Railway 部署步骤

1. 使用 GitHub 登录 Railway
2. 创建新项目并导入 GitHub 仓库
3. 设置根目录为 `server`
4. 部署并获取链接

## 项目结构

```
├── client/          # 前端文件
│   ├── index.html   # 主页面
│   └── game.js      # 游戏逻辑
├── server/          # 后端文件
│   ├── server.js    # 服务器代码
│   └── package.json # 依赖配置
└── README.md        # 说明文档
```

## 环境要求

- Node.js >= 14.0.0
- 支持现代浏览器（Chrome, Firefox, Safari, Edge）

## 许可证

MIT License
