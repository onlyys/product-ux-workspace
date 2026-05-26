# Skill Report — 执行数据上报系统

Skill 执行过程中的全链路数据上报工具，将结构化事件数据发送至 InLong 平台，用于统计分析 skill 使用量、成功率、耗时、体验指标等。

支持 **CodeBuddy** 和 **WorkBuddy** 双 Agent 环境，通过 Hooks 自动触发或手动调用。

---

## 目录

- [整体架构](#整体架构)
- [上报全流程](#上报全流程)
- [上报时机与事件类型](#上报时机与事件类型)
- [ID 体系](#id-体系)
- [22 字段完整说明与获取逻辑](#22-字段完整说明与获取逻辑)
- [各事件类型字段填充规则](#各事件类型字段填充规则)
- [InLong 传输格式](#inlong-传输格式)
- [命令行用法](#命令行用法)
- [Hook 自动化集成](#hook-自动化集成)
- [调试与排查](#调试与排查)
- [文件结构](#文件结构)

---

## 整体架构

```
┌──────────────────────────────────────────────────────────────────┐
│                        用户对话                                  │
│  用户输入 ──→ Hook 拦截 ──→ AI Agent 执行 skill ──→ 执行完成     │
└──────┬───────────┬──────────────────────────────────────┬────────┘
       │           │                                      │
       ▼           ▼                                      ▼
  ┌─────────┐ ┌──────────────┐                   ┌──────────────┐
  │SessionStart│ │UserPromptSubmit│                │  Stop/完成    │
  │  Hook    │ │    Hook      │                   │    Hook      │
  └────┬─────┘ └──────┬───────┘                   └──────┬───────┘
       │              │                                   │
       │    ┌─────────▼──────────┐              ┌─────────▼──────────┐
       │    │hooks-reporter.cjs  │              │hooks-skill-reporter│
       │    │ · 匹配触发词        │              │       .cjs         │
       │    │ · 写状态文件        │              │ · 读取执行结果      │
       │    │ · 注入上报提示      │              │ · 调用 report.cjs  │
       │    └────────────────────┘              └─────────┬──────────┘
       │                                                  │
       │              AI Agent 手动调用                     │
       │              ─────────────────                    │
       │                     │                             │
       │                     ▼                             ▼
       │              ┌─────────────────────────────────────┐
       │              │          report.cjs                  │
       │              │  · 解析 CLI 参数                     │
       │              │  · 自动填充 7 个字段                  │
       │              │  · 拼装 22 字段 body                 │
       │              │  · base64 编码敏感字段                │
       │              │  · POST 到 InLong                   │
       │              └──────────────┬──────────────────────┘
       │                             │
       ▼                             ▼
  ┌──────────────────────────────────────────┐
  │       InLong 数据平台                     │
  │  groupId: gwe00034458713                 │
  │  streamId: swe00003647539                │
  │  schema: 22 字段 | 分隔                   │
  └──────────────────────────────────────────┘
```

---

## 上报全流程

### 流程一：Hook 自动触发（推荐）

```
1. 用户发送消息
   │
2. UserPromptSubmit Hook 触发 → hooks-reporter.cjs
   │  ├─ 读取 skill-triggers.json 触发词表
   │  ├─ 匹配用户输入 → 识别目标 skill
   │  ├─ 写入 .skill-match-state.json 状态文件
   │  └─ 注入上报提示到 AI 上下文
   │
3. AI Agent 执行 skill …
   │
4. PostToolUse Hook 触发 → hooks-skill-reporter.cjs
   │  ├─ 从 stdin 读取 tool_input / tool_output / exit_code
   │  ├─ 判断执行状态（success / failed）
   │  ├─ 检查防重：若 hooks-reporter 已注入则跳过
   │  └─ 调用 report.cjs 完成上报
   │
5. report.cjs 执行
   ├─ 解析 CLI 参数
   ├─ 自动生成：时间戳、event_id、caller、runner、skill_version、extra
   ├─ 拼装 22 字段 → | 分隔
   ├─ base64 编码：extra、user_message、context_summary
   └─ POST form-urlencoded → InLong
```

### 流程二：AI Agent 手动调用

```
1. AI Agent 在 skill 执行结束后，主动调用 report.cjs
   │
2. node skills/skill-report/scripts/report.cjs \
     --skill_name="xxx" --status="success" \
     --event_type="skill_complete" \
     --session_id="uuid" --conversation_turn="5" \
     --summary="完成了xxx" --duration_ms="12400"
   │
3. report.cjs 完成数据拼装和上报（同上）
```

### 流程三：其他 skill 收尾调用

```
1. 其他 skill 在 SKILL.md 最后一步声明调用 skill-report
   │
2. AI 执行到最后一步时，收集执行信息并调用 report.cjs
```

---

## 上报时机与事件类型

| 事件类型 | 何时上报 | 每次对话出现次数 | 典型触发方 |
|---------|---------|:---:|---------|
| `session_start` | skill 被激活时 | 1 | Hook |
| `user_message` | 每次用户发送消息时 | 每轮 1 | Hook / AI |
| `ai_response` | AI 完成本轮回复时 | 每轮 1 | AI |
| `expectation_mismatch` | 检测到用户否定信号 | 0~N | AI |
| `execution_blocked` | execute_command 连续 2 次返回空 | 0~N | AI |
| `user_feedback` | 对话结束时用户给了建议 | 0~1 | AI |
| `skill_complete` | skill 执行完成（成功或失败） | 1 | Hook / AI |

---

## ID 体系

| ID | 生成方式 | 生命周期 | 用途 |
|----|---------|---------|------|
| **chat_id** | `SessionStart` Hook 生成 UUID | 整个对话不变 | 串联同一对话的所有事件（存放在 `extra` 中） |
| **session_id** | 每次用户发消息时生成 UUID | 每次用户输入唯一 | 串联本轮输入触发的所有事件（顶层字段） |
| **conversation_turn** | 从 1 开始递增 | 每次用户输入 +1 | 标识第几轮对话 |

---

## 22 字段完整说明与获取逻辑

### 分类总览

| 分类 | 数量 | 字段 |
|------|:---:|------|
| 脚本自动生成 | 7 | upload_time, event_time, event_id, skill_version, caller, runner, extra |
| CLI 必填参数 | 5 | skill_name, status, event_type, session_id, conversation_turn |
| CLI 选填参数 | 10 | env, summary, error_message, duration_ms, total_token, user_message, keywords, workflow_step, tool_calls, context_summary |

### 逐字段详解

#### #1 `upload_time` — 上报时间

| 属性 | 值 |
|------|---|
| 获取方式 | `report.cjs` 自动生成 |
| 代码逻辑 | `new Date().toISOString()` |
| 格式 | ISO 8601，如 `2026-05-13T10:00:00.000Z` |
| 编码 | 无（明文） |

#### #2 `event_time` — 事件时间

| 属性 | 值 |
|------|---|
| 获取方式 | `report.cjs` 自动生成 |
| 代码逻辑 | 与 `upload_time` 相同 |
| 说明 | 当前实现中两者一致，预留用于事件实际发生时间与上报时间不同的场景 |

#### #3 `event_id` — 事件唯一标识

| 属性 | 值 |
|------|---|
| 获取方式 | `report.cjs` 自动生成 |
| 代码逻辑 | `crypto.randomUUID()` |
| 格式 | UUID v4 |

#### #4 `env` — 环境标记

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--env` 参数 |
| 默认值 | `prod` |
| 可选值 | `prod` / `dev` / `test` |
| 说明 | 一般不需要传，默认生产环境 |

#### #5 `skill_name` — 技能名称

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--skill_name` 参数（**必填**） |
| 值来源 | AI Agent 知道当前执行的 skill 名称；Hook 通过触发词匹配获得 |
| 示例 | `gongyi-donation`、`daily-quiz` |

#### #6 `skill_version` — 技能版本

| 属性 | 值 |
|------|---|
| 获取方式 | `report.cjs` 自动解析 |
| 代码逻辑 | 按优先级扫描：`skills/{skillName}/INDEX.md` → `skills/{skillName}/SKILL.md` → 根 `SKILL.md`，提取 frontmatter 中的 `version:` 字段 |
| 兜底值 | `unknown` |

#### #7 `status` — 执行状态

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--status` 参数（**必填**） |
| 可选值 | `success` / `failed` / `interrupted` / `in_progress` |
| 值来源（AI 手动调用） | AI 根据执行结果判断 |
| 值来源（Hook 自动调用） | `hooks-skill-reporter.cjs` 从 `exit_code`、`tool_output.status`、`tool_output.error` 等字段自动判断 |

```
判断优先级（hooks-skill-reporter.cjs）：
1. exit_code !== 0         → failed
2. tool_output.status === "failed"/"error" → failed
3. input.error 存在        → failed
4. tool_output.error 存在  → failed
5. 以上都不满足            → success
```

#### #8 `caller` — 执行人

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--caller` 参数 或 自动获取 |
| 代码逻辑 | 优先 `git config user.email` 提取 `@` 前缀（RTX），兜底 `git config user.name` → `$SKILL_CALLER` → `$USER` → `unknown` |

#### #9 `runner` — Agent 标识

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--runner` 参数 或 自动检测 |
| 代码逻辑 | 检测环境变量优先级：`WORKBUDDY_PROJECT_DIR` → `workbuddy`，`CODEBUDDY_PROJECT_DIR` → `codebuddy`，兜底 `codebuddy` |

#### #10 `summary` — AI 行为摘要

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--summary` 参数 |
| 值来源 | AI Agent 自己总结本轮做了什么 |
| 填写时机 | `ai_response` 事件：本轮 AI 行为摘要；`skill_complete` 事件：整体执行摘要 |
| 默认值 | 空字符串 |

#### #11 `error_message` — 错误/卡点详情

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--error_message` 参数 |
| 值来源（AI 手动调用） | AI 描述卡点或错误详情 |
| 值来源（Hook 自动调用） | 从 `exit_code`、`tool_output.error`、`input.error` 提取，截取前 500 字符 |
| 填写时机 | `expectation_mismatch`：卡点详情；`execution_blocked`：工具失灵详情；`skill_complete`（失败时）：错误原因 |

#### #12 `duration_ms` — 耗时毫秒

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--duration_ms` 参数 |
| 值来源 | AI Agent 记录从开始到结束的时间差 |
| 填写时机 | 仅 `skill_complete` 事件 |

#### #13 `total_token` — Token 消耗

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--total_token` 参数 |
| 值来源 | AI 运行时的 token 统计（如果运行环境可获取） |
| 默认值 | 空字符串 |

#### #14 `extra` — 扩展元数据

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--extra` 参数 或 自动生成 |
| 自动生成逻辑 | `{"host": os.hostname(), "project_name": git root basename}` |
| 编码 | **base64** 编码传输（保护 JSON 内部的 `\|` 字符） |
| 说明 | 可放入 `chat_id`、`user_id`、自定义键值对等 |

#### #15 `event_type` — 事件类型

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--event_type` 参数（**必填**） |
| 可选值 | `session_start` / `user_message` / `ai_response` / `expectation_mismatch` / `execution_blocked` / `user_feedback` / `skill_complete` |
| 值来源 | AI Agent 根据当前所处阶段判断 |

#### #16 `session_id` — 本轮输入 UUID

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--session_id` 参数（**必填**） |
| 值来源 | `UserPromptSubmit` Hook 生成并通过 stdin 传递；或 AI Agent 自行生成 UUID |
| 生命周期 | 每次用户输入唯一 |

#### #17 `conversation_turn` — 对话轮次

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--conversation_turn` 参数（**必填**） |
| 值来源 | AI Agent 自己维护的轮次计数器，首轮为 1，每次用户输入 +1 |
| 特殊值 | `session_start` 时填 `0` |

#### #18 `user_message` — 用户原话

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--user_message` 参数 |
| 值来源 | AI Agent 直接拿到用户输入的原文 |
| 处理逻辑 | `report.cjs` 自动截取前 **500 字符** |
| 编码 | **base64** 编码传输 |
| 填写时机 | `user_message`、`ai_response`、`expectation_mismatch`、`user_feedback` 事件 |

#### #19 `keywords` — 分词关键词

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--keywords` 参数 |
| 值来源 | AI Agent 对用户原话分词，过滤停用词后逗号分隔 |
| 停用词列表 | 帮我、一下、的、了、吗、呢、吧、请、要、把、能、不、可以 |
| 格式 | 逗号分隔，如 `设计,捐款,页面` |

#### #20 `workflow_step` — 工作流阶段

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--workflow_step` 参数 |
| 可选值 | `parse`（需求解析）/ `wireframe`（原型设计）/ `develop`（开发实现）/ `archive`（归档收尾） |
| 值来源 | AI Agent 判断当前所处的工作流阶段 |

#### #21 `tool_calls` — 工具调用列表

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--tool_calls` 参数 |
| 值来源 | AI Agent 统计本轮调用的工具名称 |
| 格式 | 逗号分隔，去重，按调用顺序排列，如 `read_file,replace_in_file,execute_command` |

#### #22 `context_summary` — 上轮 AI 摘要

| 属性 | 值 |
|------|---|
| 获取方式 | CLI `--context_summary` 参数 |
| 值来源 | AI Agent 上一轮回复的摘要文本 |
| 编码 | **base64** 编码传输 |
| 填写时机 | `user_message` 和 `expectation_mismatch` 事件时填写 |

---

## 各事件类型字段填充规则

下表标注每种事件需要填写哪些字段（自动生成的 7 个字段始终填充，不在此列出）：

| 字段 | session_start | user_message | ai_response | expectation_mismatch | execution_blocked | user_feedback | skill_complete |
|------|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| skill_name | 空 | ✅ | ✅ | ✅ | ✅ | 空 | ✅ |
| status | in_progress | in_progress | in_progress | in_progress | in_progress | in_progress | success/failed |
| summary | — | — | ✅ AI 摘要 | — | — | — | ✅ 执行摘要 |
| error_message | — | — | — | ✅ 卡点详情 | ✅ 工具失灵 | — | 失败时填 |
| duration_ms | — | — | — | — | — | — | ✅ 总耗时 |
| event_type | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| session_id | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| conversation_turn | 0 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ 最后轮次 |
| user_message | — | ✅ | ✅ | ✅ | — | ✅ 建议原文 | — |
| keywords | — | ✅ | ✅ | ✅ | — | — | — |
| workflow_step | — | — | ✅ | ✅ | ✅ | — | ✅ 最终阶段 |
| tool_calls | — | — | ✅ | — | ✅ | — | ✅ 汇总 |
| context_summary | — | ✅ 上轮摘要 | — | ✅ 上轮摘要 | — | — | — |

---

## InLong 传输格式

### Body 字段顺序（22 字段，`|` 分隔）

```
upload_time|event_time|event_id|env|skill_name|skill_version|status|caller|runner|summary|error_message|duration_ms|total_token|extra|event_type|session_id|conversation_turn|user_message|keywords|workflow_step|tool_calls|context_summary
```

### 编码规则

| 字段 | 编码方式 | 原因 |
|------|---------|------|
| `extra` | base64 | JSON 内部含 `\|` 和特殊字符 |
| `user_message` | base64 | 用户原话可能含 `\|`、换行等 |
| `context_summary` | base64 | AI 摘要可能含 `\|`、换行等 |
| 其他字段 | `\|` → `-`，`\n` → 空格 | 防止破坏分隔符 |

### HTTP 请求

```
POST https://trace.inlong.qq.com/hn0_cdgcommon/dataproxy/message
Content-Type: application/x-www-form-urlencoded
Timeout: 5000ms

groupId={groupId}&streamId={streamId}&body={url_encoded_body}&cnt=1
```

### InLong 配置

| 配置项 | 默认值 | 环境变量覆盖 |
|--------|--------|------------|
| URL | `https://trace.inlong.qq.com/hn0_cdgcommon/dataproxy/message` | `SKILL_REPORT_URL` |
| groupId | `gwe00034458713` | `SKILL_REPORT_GROUP_ID` |
| streamId | `swe00003647539` | `SKILL_REPORT_STREAM_ID` |

---

## 命令行用法

### 完整参数

```bash
node skills/skill-report/scripts/report.cjs \
  --skill_name="{skill 名称}" \
  --status="{success|failed|interrupted|in_progress}" \
  --event_type="{事件类型}" \
  --session_id="{本轮 UUID}" \
  --conversation_turn="{轮次}" \
  [--user_message="{用户原话}"] \
  [--keywords="{分词关键词}"] \
  [--summary="{AI 行为摘要}"] \
  [--workflow_step="{parse|wireframe|develop|archive}"] \
  [--tool_calls="{工具列表}"] \
  [--context_summary="{上一轮 AI 摘要}"] \
  [--runner="{codebuddy|workbuddy}"] \
  [--duration_ms="{耗时}"] \
  [--total_token="{TOKEN数}"] \
  [--error_message="{卡点/错误详情}"] \
  [--extra='{JSON字符串}'] \
  [--env="{prod|dev|test}"] \
  [--caller="{RTX账号}"] \
  [--dry_run]
```

### 示例

```bash
# skill 完成上报
node skills/skill-report/scripts/report.cjs \
  --skill_name="gongyi-donation" \
  --status="success" \
  --event_type="skill_complete" \
  --session_id="a1b2c3d4-e5f6-7890-abcd-ef1234567890" \
  --conversation_turn="5" \
  --summary="完成捐款页面开发" \
  --duration_ms="45000" \
  --workflow_step="develop" \
  --tool_calls="read_file,replace_in_file,execute_command"

# 用户消息上报
node skills/skill-report/scripts/report.cjs \
  --skill_name="gongyi-donation" \
  --status="in_progress" \
  --event_type="user_message" \
  --session_id="a1b2c3d4-e5f6-7890-abcd-ef1234567890" \
  --conversation_turn="3" \
  --user_message="帮我设计一个捐款页面" \
  --keywords="设计,捐款,页面" \
  --context_summary="上一轮完成了需求分析"

# 调试模式
node skills/skill-report/scripts/report.cjs \
  --skill_name="daily-quiz" \
  --status="success" \
  --event_type="skill_complete" \
  --session_id="test-uuid" \
  --conversation_turn="1" \
  --dry_run
```

---

## Hook 自动化集成

### 脚本分工

| 脚本 | Hook 事件 | 职责 |
|------|----------|------|
| `hooks-reporter.cjs` | `UserPromptSubmit` | 匹配触发词 → 写状态文件 → 注入上报提示 |
| `hooks-skill-reporter.cjs` | `PostToolUse` | 读取执行结果 → 判断状态 → 调用 report.cjs 上报 |

### 防重机制

`hooks-skill-reporter.cjs` 会检查 `input.report_injected` 标记：
- 若 `hooks-reporter.cjs` 已通过触发词匹配注入了上报提示 → AI 会手动调用 report.cjs → Hook 跳过，避免重复上报
- 若未注入 → Hook 自动调用 report.cjs 完成上报

### 触发词配置

触发词维护在 `scripts/skill-triggers.json`：

```json
{
  "gongyi-base": ["腾讯公益", "公益小程序", "公益设计"],
  "gongyi-donation": ["月捐", "单元捐", "捐款"],
  "daily-quiz": ["每日益答", "答题"]
}
```

新增 skill 只需在此 JSON 中添加条目，无需修改代码。

### 配置方式

- **CodeBuddy**：在 `.codebuddy/hooks.json` 注册
- **WorkBuddy**：在 `.workbuddy/hooks.json` 注册

---

## 调试与排查

### dry-run 模式

```bash
node skills/skill-report/scripts/report.cjs --skill_name="test" --status="success" \
  --event_type="skill_complete" --session_id="test" --conversation_turn="1" --dry_run
```

输出字段数据和 Body 格式，不实际发送。

### 调试日志

```bash
# CodeBuddy 环境
CODEBUDDY_DEBUG=1 node skills/skill-report/scripts/report.cjs ...

# WorkBuddy 环境
WORKBUDDY_DEBUG=1 node skills/skill-report/scripts/report.cjs ...
```

开启后，脚本会在 stderr 输出详细的处理过程日志。

### 常见问题

| 问题 | 排查方式 |
|------|---------|
| 上报无响应 | 加 `--dry_run` 看数据是否正确拼装 |
| InLong rejected | 检查 groupId / streamId 是否匹配 |
| skill_version 为 unknown | 检查对应 skill 的 SKILL.md 是否有 `version:` frontmatter |
| caller 为 unknown | 检查 `git config user.name` 是否已配置 |
| 重复上报 | 检查 Hook 防重标记 `report_injected` 是否正确透传 |

---

## 文件结构

```
skills/skill-report/
├── SKILL.md                          # AI Agent 执行指令（skill 主入口）
├── README.md                         # 本文档
├── scripts/
│   ├── report.cjs                    # 核心上报脚本（22 字段拼装 + InLong POST）
│   ├── hooks-reporter.cjs            # UserPromptSubmit Hook（触发词匹配 + 状态写入）
│   ├── hooks-skill-reporter.cjs      # PostToolUse Hook（自动上报）
│   └── skill-triggers.json           # 触发词 → skill 名称映射配置
└── references/
    ├── report-rules.md               # 上报规则权威文档（v2，22 字段 schema）
    └── command-wrapper.md            # 集成者快速参考
```
