# 13 - MCP 协议集成

## 目录

1. [MCP 架构概述](#1-mcp-架构概述)
2. [传输类型与协议 (services/mcp/types.ts)](#2-传输类型)
3. [连接管理](#3-连接管理)
4. [客户端生命周期 (services/mcp/client.ts)](#4-客户端生命周期)
5. [工具集成 (tools/MCPTool)](#5-工具集成)
6. [资源系统](#6-资源系统)
7. [配置 (services/mcp/config.ts)](#7-配置)
8. [权限与安全](#8-权限与安全)
9. [Elicitation 处理](#9-elication-处理)
10. [Agent 作用域](#10-agent-作用域)

11. [官方注册表](#11-官方注册表)

---

## 1. MCP 架构概述

Claude Code 作为 **MCP 客户端** 连接外部 MCP 服务器，动态发现和使用工具。

**核心特点：**
- 多传输协议支持（stdio, SSE, HTTP, WebSocket, SDK）
- 动态工具发现与注册
- 巯 MCP 工具适配到统一 Tool 接口
- 连接状态管理与自动重连
- 资源系统（列表/读取）
- OAuth 认证支持

---

## 2. 传输类型 (services/mcp/types.ts)

```typescript
type TransportType = 'stdio' | 'sse' | 'sse-ide' | 'http' | 'ws' | 'ws-ide' | 'sdk'

type McpServerConfig =
  | McpStdioServerConfig    // 子进程 stdin/stdout
  | McpSSEServerConfig       // Server-Sent Events
  | McpHTTPServerConfig      // Streamable HTTP
  | McpWebSocketServerConfig // WebSocket
  | McpSDKServerConfig       // 进程内 SDK

type ConfigScope = 'local' | 'user' | 'project' | 'dynamic' | 'enterprise' | 'claudeai' | 'managed'
```

---

## 3. 连接管理

`MCPConnectionManager.tsx` (React 组件)：
- 连接状态: pending → connected / failed
- 自动重连
- 优雅降级
- 资源预取

---

## 4. 客户端生命周期

`client.ts`:
```typescript
connectToServer(config) → MCPConnection
fetchToolsForClient(client) → Tool[]
getMcpToolsCommandsAndResources(client) → { tools, commands, resources }
prefetchAllMcpResources() → void
```

---

## 5. 工具集成
`MCPTool.ts` 将 MCP 工具适配到 Tool 接口：

```typescript
{
  isMcp: true,
  mcpInfo: { serverName, toolName },
  inputJSONSchema: { ... },  // JSON Schema（非 Zod）
  name: `mcp__${serverName}__${toolName}`,  // 标准化命名
}
```

---

## 6. 资源系统
- `ListMcpResourcesTool` - 列出服务器资源
- `ReadMcpResourceTool` - 读取资源内容
- 资源缓存
- 服务器作用域管理

