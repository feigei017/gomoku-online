FROM node:18-alpine

WORKDIR /app

# 复制package文件
COPY server/package*.json ./

# 安装依赖
RUN npm install --production

# 复制服务器代码
COPY server/server.js ./

# 复制客户端文件
COPY client ./client

# 暴露端口
EXPOSE 3000

# 设置环境变量
ENV PORT=3000
ENV NODE_ENV=production

# 启动应用
CMD ["node", "server.js"]
