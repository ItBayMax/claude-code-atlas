# Claude Code Architecture Atlas

[English](#english) | [中文](#中文)

---

## English

### Overview

Claude Code Architecture Atlas is an interactive visualization tool for understanding Claude Code's architecture, module dependencies, and data flow.

### Features

- **Module Visualization**: Dependency graph showing module relationships
- **Source Code Browser**: View actual source code and documentation
- **Architecture Analysis**: Detailed architecture documentation and design patterns
- **Multi-Agent System**: Recursive nested sub-agent architecture
- **Smart Code Editing**: Precise modifications via FileEditTool, FileWriteTool
- **MCP Integration**: Connect external tools via Model Context Protocol
- **Context Management**: Multi-layer optimization (compact, microCompact, snip)

### Screenshots / 功能截图

| Feature | Description | Screenshot |
|---------|-------------|------------|
| **Home** | Project overview with quick navigation | ![Home](./images/home.png) |
| **Module Explorer** | Browse and explore Claude Code modules | ![Module Explorer](./images/module-explorer.png) |
| **Module Detail** | View detailed module information and dependencies | ![Module Detail](./images/module-detail.png) |
| **Pattern Map** | Visualize design patterns and architectural patterns | ![Pattern Map](./images/pattern-map.png) |
| **Lineage Map** | Track module lineage and inheritance relationships | ![Lineage Map](./images/lineage-map.png) |
| **Data Flow** | Analyze data flow between components | ![Data Flow](./images/data-flow.png) |
| **Agent Framework** | Explore multi-agent system architecture | ![Agent Framework](./images/agent-framework.png) |
| **Knowledge Base** | Search and browse knowledge base | ![Knowledge Base](./images/knowledge-base.png) |
| **File Browser** | Browse source code files directly | ![File Browser](./images/file-browser.png) |
| **Doc Browser** | Read architecture documentation inline | ![Doc Browser](./images/doc-browser.png) |

### Tech Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| Main Program | Bun + TypeScript | Claude Code CLI runtime |
| Visualizer Frontend | React 19 + Vite 8 | Interactive visualization UI |
| Visualizer Backend | Express.js | API server |
| Visualization | React Flow | Dependency graph rendering |
| Styling | Tailwind CSS v4 | Modern responsive styling |
| State Management | React Query | Server state management |

### Project Structure

```
claude-code-analyze/
├── src/                    # Claude Code source code (target)
│   ├── tools/              # 40+ tools implementation
│   ├── commands/           # 60+ slash commands
│   ├── services/           # API, Compact, MCP, Analytics
│   ├── components/         # UI components
│   └── ...
├── doc/                    # Architecture documentation
│   ├── 00-overview.md      # Project overview
│   └── ...
└── visualizer/             # Visualization tool
    ├── src/                # Frontend (React + Vite)
    ├── server/             # Backend (Express API)
    └── Dockerfile
```

### Getting Started

**Frontend Development**

```bash
cd visualizer
npm install
npm run dev          # Start frontend
npm run server:dev   # Start backend (separate terminal)
```

**Docker Deployment**

```bash
cd visualizer

# Build and run
docker build -t claude-code-visualizer:latest .
docker run -d -p 8080:80 \
  -e TZ=Asia/Shanghai \
  -e NODE_ENV=production \
  -e PORT=3001 \
  -e DEFAULT_SRC_ROOT=/app/src \
  -e DEFAULT_DOC_ROOT=/app/doc \
  -e CORS_ORIGIN=* \
  -v /path/to/claude-code/src:/app/src:ro \
  -v /path/to/claude-code/doc:/app/doc:ro \
  --name claude-code-visualizer \
  claude-code-visualizer:latest
```

**Docker Compose**

```yaml
services:
  visualizer:
    build: ./visualizer
    ports:
      - "8080:80"
    volumes:
      - /path/to/claude-code/src:/app/src:ro
      - /path/to/claude-code/doc:/app/doc:ro
    restart: unless-stopped
```

### Configuration

1. Click the settings icon in the top navigation bar
2. Enter the path to your Claude Code source directory
3. Start exploring!

---

## 中文

### 概述

Claude Code Architecture Atlas 是一款 Claude Code 源码交互式可视化工具，帮助开发者理解其架构设计、模块依赖和数据流。

### 功能特性

- **模块可视化**：通过依赖图直观展示各模块关系
- **源码浏览**：直接查看实际源代码和文档
- **架构分析**：详细的架构文档和设计模式解析
- **智能代码编辑**：通过 FileEditTool、FileWriteTool 进行精确的代码修改
- **多代理系统**：支持递归嵌套的子代理，可并行执行复杂任务
- **MCP 集成**：通过 Model Context Protocol 连接外部工具
- **上下文管理**：多层优化（compact、microCompact、snip）

### 技术栈

| 组件 | 技术 | 用途 |
|------|------|------|
| 主程序 | Bun + TypeScript | Claude Code CLI 运行时 |
| 可视化前端 | React 19 + Vite 8 | 交互式可视化界面 |
| 可视化后端 | Express.js | API 服务 |
| 图可视化 | React Flow | 依赖图渲染 |
| 样式 | Tailwind CSS v4 | 现代响应式样式 |
| 状态管理 | React Query | 服务端状态管理 |

### 项目结构

```
claude-code-analyze/
├── src/                    # Claude Code 源码（被分析目标）
│   ├── tools/              # 40+ 工具实现
│   ├── commands/           # 60+ 斜杠命令
│   ├── services/           # API、压缩、MCP、分析服务
│   ├── components/         # UI 组件
│   └── ...
├── doc/                    # 架构分析文档
│   ├── 00-overview.md      # 项目概览
│   └── ...
└── visualizer/             # 可视化工具
    ├── src/                # 前端（React + Vite）
    ├── server/             # 后端（Express API）
    └── Dockerfile
```

### 快速开始

**本地开发**

```bash
# 前端开发
cd visualizer
npm install
npm run dev          # 启动前端

# 后端开发（另一个终端）
npm run server:dev
```

**Docker 部署**

```bash
cd visualizer

# 构建镜像
docker build -t claude-code-visualizer:latest .

# 运行容器
docker run -d -p 8080:80 \
  -e TZ=Asia/Shanghai \
  -e NODE_ENV=production \
  -e PORT=3001 \
  -e DEFAULT_SRC_ROOT=/app/src \
  -e DEFAULT_DOC_ROOT=/app/doc \
  -e CORS_ORIGIN=* \
  -v /path/to/claude-code/src:/app/src:ro \
  -v /path/to/claude-code/doc:/app/doc:ro \
  --name claude-code-visualizer \
  claude-code-visualizer:latest
```

**Docker Compose 部署**

```yaml
services:
  visualizer:
    build: ./visualizer
    ports:
      - "8080:80"
    volumes:
      - /path/to/claude-code/src:/app/src:ro
      - /path/to/claude-code/doc:/app/doc:ro
    restart: unless-stopped
```

**目录映射说明**

| 主机目录 | 容器目录 | 说明 |
|---------|---------|------|
| `/path/to/claude-code/src` | `/app/src` | Claude Code 源码（只读） |
| `/path/to/claude-code/doc` | `/app/doc` | Claude Code 文档（只读） |

**访问地址**: `http://localhost:8080`

### 配置说明

1. 点击顶部导航栏的设置图标
2. 输入 Claude Code 源码目录路径
3. 开始探索！

---

## Documentation / 文档

| 文档 | 说明 |
|------|------|
| [00-overview](./doc/00-overview.md) | 项目概览：架构图、模块地图、数据流分析 |
| [01-core-abstractions](./doc/01-core-abstractions.md) | 核心抽象：Tool 类型、query 循环、消息系统 |
| [02-tool-system](./doc/02-tool-system.md) | 工具系统：注册、编排、执行、权限模型 |
| [03-agent-system](./doc/03-agent-system.md) | 代理系统：子代理、Fork 代理、Agent Swarm |
| [04-command-system](./doc/04-command-system.md) | 命令系统：斜杠命令、技能桥接 |
| [05-services-layer](./doc/05-services-layer.md) | 服务层：API、压缩、MCP、分析、LSP |
| [06-state-management](./doc/06-state-management.md) | 状态管理：全局状态、应用状态 |
| [07-ui-components](./doc/07-ui-components.md) | UI 组件：React/Ink 组件库 |
| [08-hooks-system](./doc/08-hooks-system.md) | Hooks 系统：状态订阅、工具使用 |
| [09-utils-library](./doc/09-utils-library.md) | 工具库：权限、文件、配置处理 |
| [10-bridge-protocol](./doc/10-bridge-protocol.md) | 桥接协议：Remote Control Bridge |
| [11-config-management](./doc/11-config-management.md) | 配置管理：多层配置系统 |
| [12-plugin-system](./doc/12-plugin-system.md) | 插件系统：插件加载与管理 |
| [13-mcp-integration](./doc/13-mcp-integration.md) | MCP 集成：Model Context Protocol |
| [14-ink-framework](./doc/14-ink-framework.md) | Ink 框架：自定义 Ink fork |
| [15-agent-framework-design](./doc/15-agent-framework-design.md) | 代理框架设计 |
| [16-multi-agent-architecture](./doc/16-multi-agent-architecture.md) | 多代理架构 |

---

## License

MIT
