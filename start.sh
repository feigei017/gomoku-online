#!/bin/bash

echo "🎮 五子棋在线对战游戏启动脚本"
echo "================================"
echo ""

# 进入服务器目录
cd "$(dirname "$0")/server"

# 检查依赖
if [ ! -d "node_modules" ]; then
    echo "📦 正在安装依赖..."
    npm install
    echo ""
fi

# 启动服务器
echo "🚀 启动服务器..."
echo "📍 游戏地址: http://localhost:3000"
echo ""
echo "按 Ctrl+C 停止服务器"
echo ""

node server.js
