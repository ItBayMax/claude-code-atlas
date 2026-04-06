# 10 - Bridge 远程控制协议

## 目录

1. [Bridge 架构概述](#1-bridge-架构概述)
2. [协议类型 (bridge/types.ts)](#2-协议类型)
3. [REPL Bridge (本地 IDE 集成)](#3-repl-bridge)
4. [远程 Bridge 核心](#4-远程-bridge-核心)
5. [会话管理](#5-会话管理)
6. [认证与安全](#6-认证与安全)
7. [消息流](#7-消息流)
8. [权限回调](#8-权限回调)
9. [容量与扩展](#9-容量与扩展)

---

## 1. Bridge 架构概述

Bridge 子系统（31 文件）实现 Claude Code 会话的**远程控制**，允许从 claude.ai、IDE 和移动端操控本地 CLI 会话。

**两种模式：**
| 模式 | 用途 | 连接方式 |
|------|------|----------|
| REPL Bridge | 本地 IDE 集成 | UDS/IPC |
| Remote Bridge | claude.ai 远程控制 | WebSocket |

---

## 2. 协议类型

**源文件：** `src/bridge/types.ts`

```typescript
// Bridge 配置
type BridgeConfig = {
  dir: string
  machineName: string
  branch?: string
  spawnMode: 'single-session' | 'worktree' | 'same-dir'
  maxSessions: number
  workerType: 'claude_code' | 'claude_code_assistant'
}

// 工作项协议
type WorkData = { sessionId, prompt, sources, ... }
type WorkResponse = { response, usage, ... }
type WorkSecret = { version, session_ingress_token, api_base_url, ... }

// 会话句柄
type SessionHandle = {
  sessionId: string
  done: Promise<void>
  kill: () => Promise<void>
  activities: Activity[]
  writeStdin: (data: string) => void
}
```

---

## 3. REPL Bridge

**源文件：** `bridge/replBridge.ts`, `bridge/initReplBridge.ts`

```
状态生命周期:
disabled → enabled → connected → sessionActive
           ↑           ↑
    用户启用     WebSocket 连接建立
```

- 状态追踪在 `AppState.replBridge*` 字段
- IDE 扩展连接后转发消息
- `useReplBridge.tsx` Hook 管理 React 状态

---

## 4. 远程 Bridge 核心

**源文件：** `bridge/remoteBridgeCore.ts`

```
远程 Bridge 流程:

1. 注册环境 (registerBridgeEnvironment)
2. 轮询工作项 (pollForWork)
3. 收到工作 → 创建会话 (createSession)
4. 心跳续约 (heartbeatWork)
5. 会话完成 → 确认工作 (acknowledgeWork)
6. 断开 → 注销环境 (deregisterEnvironment)
```

---

## 5. 会话管理

- `SessionSpawner` 接口支持依赖注入
- CLI 子进程生成（SDK 标志）
- 多会话支持（worktree 隔离）
- 会话超时强制

---

## 6. 认证与安全

- JWT Token 处理 (`jwtUtils.ts`)
- 设备信任管理 (`trustedDevice.ts`)
- 工作密钥解码 (`workSecret.ts`)
- OAuth 集成

---

## 7. 消息流

```
入站: inboundMessages.ts → 处理远程客户端消息
附件: inboundAttachments.ts → 处理附件数据
路由: bridgeMessaging.ts → 消息分发
控制: flushGate.ts → 输出刷新协调
```

---

## 8. 权限回调

`bridgePermissionCallbacks.ts` 实现远程权限提示：
- 转发到远程客户端
- 等待响应（带超时）
- 路由决策回会话

---

## 9. 容量与扩展

- `capacityWake.ts` - 基于容量的唤醒信号
- 最大会话数配置
- 生成模式选择（单会话/worktree/同目录）
- 指数退避轮询

---

**交叉引用：**
- Bridge 状态 → 详见 [06-state-management.md](06-state-management.md) §8
- Bridge UI → 详见 [07-ui-components.md](07-ui-components.md)
- 远程会话 → `src/remote/RemoteSessionManager.ts`
