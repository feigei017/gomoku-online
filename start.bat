@echo off
chcp 65001 >nul
echo 🎮 五子棋在线对战游戏启动脚本
echo ================================
echo.

REM 进入服务器目录
cd /d "%~dp0server"

REM 检查依赖
if not exist "node_modules" (
    echo 📦 正在安装依赖...
    call npm install
    echo.
)

REM 启动服务器
echo 🚀 启动服务器...
echo 📍 游戏地址: http://localhost:3000
echo.
echo 按 Ctrl+C 停止服务器
echo.

node server.js
pause
