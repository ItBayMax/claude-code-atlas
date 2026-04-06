# Claude Code Visualizer 部署指南

## 部署方式

| 方式 | 说明 |
|------|------|
| **Docker (推荐)** | 一键部署，自包含环境 |
| PM2 + Nginx | 传统方式，需要手动配置 |

---

## 方式一：Docker 部署（推荐）

### 前置要求

- Docker >= 20.10
- Docker Compose >= 2.0

### 快速启动

```bash
cd visualizer

# 设置 Claude Code 源码和文档路径
export CLAUDE_SRC_PATH=/path/to/claude-code/src
export CLAUDE_DOC_PATH=/path/to/claude-code/doc

# 一键启动
docker-compose up -d

# 查看状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

访问 http://localhost:8080

### 目录说明

| 主机目录 | 容器内目录 | 说明 |
|---------|-----------|------|
| `./data` | `/app/data` | 数据持久化 |
| `./logs` | `/app/logs` | 日志持久化 |
| `./config` | `/app/config` | 配置文件（可选） |
| `$CLAUDE_SRC_PATH` | `/app/src` | Claude Code 源码 |
| `$CLAUDE_DOC_PATH` | `/app/doc` | Claude Code 文档 |

### 自定义配置

创建 `docker-compose.override.yml`:

```yaml
services:
  claude-code-visualizer:
    environment:
      - CORS_ORIGIN=https://your-domain.com
    ports:
      - "80:80"
```

### 常用命令

```bash
# 停止
docker-compose down

# 重新构建并启动
docker-compose up -d --build

# 进入容器
docker exec -it claude-code-visualizer sh

# 查看日志
docker-compose logs -f

# 查看 API 健康状态
curl http://localhost:8080/api/health
```

---

## 方式二：PM2 + Nginx 部署

### 架构概述

```
┌─────────────┐      ┌─────────────────┐      ┌──────────────────┐
│   浏览器    │─────▶│  Nginx (端口 80) │─────▶│  Node.js API     │
│  React 前端  │      │  静态文件服务    │      │  (端口 3001)     │
└─────────────┘      └─────────────────┘      └──────────────────┘
```

### 前置要求

- Node.js >= 18.0.0
- Nginx
- PM2 (用于进程管理)

## 部署步骤

### 1. 构建前端

```bash
cd visualizer

# 设置生产环境 API 地址
echo "VITE_API_BASE=https://your-domain.com" > .env.production

# 构建
npm run build
```

构建产物在 `dist/` 目录。

### 2. 配置并启动 API 服务

```bash
cd server

# 复制配置文件
cp .env.example .env

# 编辑 .env，设置正确的路径
# DEFAULT_SRC_ROOT=/var/www/claude-code/src
# DEFAULT_DOC_ROOT=/var/www/claude-code/doc

# 安装依赖
npm install

# 使用 PM2 启动
pm2 start index.js --name visualizer-api

# 设置开机自启
pm2 save
pm2 startup
```

### 3. 配置 Nginx

创建 `/etc/nginx/sites-available/visualizer`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 前端静态文件
    root /path/to/visualizer/dist;
    index index.html;

    # 前端路由
    location / {
        try_files $uri $uri/ /index.html;
    }

    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # API 代理到 Node.js 服务
    location /api/ {
        proxy_pass http://127.0.0.1:3001/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

启用站点：

```bash
# 创建软链接
sudo ln -s /etc/nginx/sites-available/visualizer /etc/nginx/sites-enabled/

# 测试配置
sudo nginx -t

# 重载 Nginx
sudo systemctl reload nginx
```

### 4. 配置 HTTPS (可选但推荐)

使用 Let's Encrypt:

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### 5. 配置防火墙

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 环境变量说明

### API 服务 (.env)

| 变量 | 说明 | 示例 |
|------|------|------|
| `PORT` | 服务端口 | `3001` |
| `DEFAULT_SRC_ROOT` | 默认源代码目录 | `/home/user/claude-code/src` |
| `DEFAULT_DOC_ROOT` | 默认文档目录 | `/home/user/claude-code/doc` |
| `CORS_ORIGIN` | CORS 允许的来源 | `https://your-domain.com` |

### 前端 (.env.production)

| 变量 | 说明 | 示例 |
|------|------|------|
| `VITE_API_BASE` | API 服务地址 | `https://api.your-domain.com` |

## 常用命令

```bash
# 查看 API 服务状态
pm2 status visualizer-api

# 查看日志
pm2 logs visualizer-api

# 重启服务
pm2 restart visualizer-api

# 重载配置 (不改端口的情况下)
pm2 reload visualizer-api
```

## 故障排查

### API 请求返回 502
- 检查 Node.js 服务是否运行: `pm2 status`
- 检查端口是否正确: `curl http://localhost:3001/api/health`

### CORS 错误
- 检查 `CORS_ORIGIN` 环境变量是否正确设置
- 确保前端请求的域名在允许列表中

### 文件读取失败
- 检查 `DEFAULT_SRC_ROOT` 和 `DEFAULT_DOC_ROOT` 路径是否存在
- 检查目录权限: `ls -la /path/to/directory`
