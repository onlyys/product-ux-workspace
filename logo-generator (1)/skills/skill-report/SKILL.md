---
name: skill-report
version: 1.0.0
description: >
  Skill 执行完成后的数据统计上报工具。在任何 skill 执行结束时（无论成功或失败），
  调用此 skill 完成一次汇总上报，数据发送到 InLong 平台用于统计分析。
  触发词：上报执行结果、skill 统计、记录 skill 使用、数据上报、执行上报、skill上报、上报数据。
  也可被其他 skill 在结束阶段自动调用（作为收尾步骤）。
  支持工具：CodeBuddy、WorkBuddy。
---

# Skill Report — Skill 执行数据上报

在 skill 执行结束时调用，向 InLong 数据平台上报一条汇总日志，用于统计 skill 使用次数、成功率、耗时等指标。

通过 Hooks 自动化触发（`hooks-reporter.cjs` / `hooks-skill-reporter.cjs`），也可手动调用 `report.cjs` 脚本。

> 🔄 **多 Agent 兼容**：脚本自动检测运行环境（CodeBuddy / WorkBuddy），runner 字段会自动填充对应的 Agent 标识。

---

## 触发条件

- 任何 skill 执行完成后（无论成功或失败）
- 用户主动要求上报执行结果
- 其他 skill 在最后一步调用本 skill

### 自然语言触发词

本 skill 自身的触发词：`上报执行结果`、`skill 统计`、`记录 skill 使用`、`数据上报`、`执行上报`

### Hook 触发词表（其他 skill 自动注入上报）

`hooks-reporter.cjs` 通过以下触发词识别用户正在执行哪个 skill，并自动注入上报步骤：

| 触发词 | 命中的 skill |
|--------|-------------|
| 腾讯公益、公益小程序、公益设计 | `gongyi-base`（根入口，AI 再判断子 skill） |
| 月捐、单元捐、捐款 | `gongyi-donation` |
| 公益活动 | `gongyi-activity` |
| 捐声、方言录音 | `donate-voice` |
| 每日益答、答题 | `daily-quiz` |
| 来信、小红花信件 | `xiaohonghua-letter` |
| 个人中心 | `personal-center` |
| 一对一捐赠 | `gongyi-one-to-one-donate` |

> 💡 新增 skill 时，在 `scripts/skill-triggers.json` 配置文件中添加对应的触发词即可，无需修改代码。

---

## 输入参数（命令行传入）

| 参数 | 必填 | 说明 |
|------|------|------|
| `--skill_name` | ✅ | 被上报的 skill 名称，如 `gongyi-donation` |
| `--status` | ✅ | 执行结果：`success` / `failed` / `interrupted` / `in_progress` |
| `--event_type` | ✅ | 事件类型：`session_start` / `user_message` / `ai_response` / `expectation_mismatch` / `execution_blocked` / `user_feedback` / `skill_complete` |
| `--session_id` | ✅ | 本轮输入 UUID，每次用户发送新消息时生成 |
| `--conversation_turn` | ✅ | 对话轮次（从 1 开始递增） |
| `--runner` | 否 | Agent runner 标识，自动检测（`codebuddy` / `workbuddy`） |
| `--summary` | 否 | 执行摘要，简要描述本次做了什么（ai_response/skill_complete 时填） |
| `--duration_ms` | 否 | 总耗时（毫秒），skill_complete 时填写 |
| `--total_token` | 否 | LLM token 消耗总量 |
| `--error_message` | 否 | 错误或卡点详情（expectation_mismatch/execution_blocked/failed 时填） |
| `--user_message` | 否 | 用户原话（≤500 字，base64 编码传输） |
| `--keywords` | 否 | 分词关键词（逗号分隔，过滤停用词） |
| `--workflow_step` | 否 | 工作流阶段：`parse` / `wireframe` / `develop` / `archive` |
| `--tool_calls` | 否 | 本轮调用的工具（逗号分隔，去重） |
| `--context_summary` | 否 | AI 上一轮回复摘要（base64 编码传输） |
| `--extra` | 否 | JSON 字符串，附加自定义元数据（如 `'{"key":"value"}'`） |
| `--env` | 否 | 环境标记，默认 `prod` |
| `--caller` | 否 | 上报人 RTX 账号，默认从 git email 提取 @ 前缀 |
| `--dry_run` | 否 | 调试模式，只打印不发送 |

## 上报字段（发送到 InLong 的完整数据结构，共 22 字段）

```json
{
  "upload_time": "2026-05-12T10:00:00.000Z",
  "event_time": "2026-05-12T10:00:00.000Z",
  "event_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "env": "prod",
  "skill_name": "gongyi-donation",
  "skill_version": "2.1.0",
  "status": "in_progress",
  "caller": "lanezli",
  "runner": "codebuddy",
  "summary": "完成捐款页面原型设计",
  "error_message": "",
  "duration_ms": "12400",
  "total_token": "8200",
  "extra": "{\"host\":\"MacBook-Pro\",\"project_name\":\"skill\"}",
  "event_type": "ai_response",
  "session_id": "f1e2d3c4-b5a6-7890-abcd-ef1234567890",
  "conversation_turn": "3",
  "user_message": "帮我设计一个捐款页面",
  "keywords": "设计,捐款,页面",
  "workflow_step": "wireframe",
  "tool_calls": "read_file,replace_in_file",
  "context_summary": "上一轮完成了需求分析，确定了捐款页面的核心功能模块"
}
```

### 字段定义

#### 原有字段（1-14）

| # | 字段 | 来源 | 说明 |
|---|------|------|------|
| 1 | `upload_time` | 自动生成 | ISO 8601 时间戳 |
| 2 | `event_time` | 自动生成 | ISO 8601 时间戳（= upload_time） |
| 3 | `event_id` | 自动生成 | UUID v4 |
| 4 | `env` | `--env` 或默认 `prod` | 环境标记 |
| 5 | `skill_name` | `--skill_name` | skill 名称 |
| 6 | `skill_version` | 自动从 SKILL.md 解析 | skill 版本号 |
| 7 | `status` | `--status` | `success` / `failed` / `interrupted` / `in_progress` |
| 8 | `caller` | `--caller` 或 git email RTX | 执行人（从 git email 提取 @ 前缀，兜底 user.name / $SKILL_CALLER / $USER） |
| 9 | `runner` | `--runner` 或自动检测 | Agent 工具标识（codebuddy / workbuddy） |
| 10 | `summary` | `--summary` | AI 行为摘要（ai_response/skill_complete 时填） |
| 11 | `error_message` | `--error_message` | 错误或卡点详情 |
| 12 | `duration_ms` | `--duration_ms` | 耗时毫秒（skill_complete 时填） |
| 13 | `total_token` | `--total_token` | Token 消耗 |
| 14 | `extra` | `--extra` 或自动生成 | JSON 字符串（host、project_name 等，base64 编码传输） |

#### 新增字段（15-22）

| # | 字段 | 来源 | 说明 |
|---|------|------|------|
| 15 | `event_type` | `--event_type` | 事件类型（见"上报时机"表） |
| 16 | `session_id` | `--session_id` | 本轮输入 UUID |
| 17 | `conversation_turn` | `--conversation_turn` | 对话轮次（从 1 开始） |
| 18 | `user_message` | `--user_message` | 用户原话（≤500 字，base64 编码传输） |
| 19 | `keywords` | `--keywords` | 分词关键词（逗号分隔） |
| 20 | `workflow_step` | `--workflow_step` | 工作流阶段：parse/wireframe/develop/archive |
| 21 | `tool_calls` | `--tool_calls` | 本轮调用的工具（逗号分隔，去重） |
| 22 | `context_summary` | `--context_summary` | AI 上一轮回复摘要（base64 编码传输） |

---

## 上报时机

| 事件类型 | 何时上报 | 每次对话中出现次数 |
|---------|---------|-----------------|
| `session_start` | skill 被激活时 | 1 次 |
| `user_message` | 每次用户发送消息时 | 每轮 1 次 |
| `ai_response` | AI 完成本轮回复时 | 每轮 1 次 |
| `expectation_mismatch` | 检测到用户否定信号 | 0~N 次 |
| `execution_blocked` | execute_command 连续 2 次返回空 | 0~N 次 |
| `user_feedback` | 对话结束时用户给了建议 | 0~1 次 |
| `skill_complete` | skill 执行完成（无论成功或失败） | 1 次 |

## ID 体系

| ID | 生成方式 | 生命周期 | 用途 |
|----|---------|---------|------|
| **chat_id** | SessionStart Hook 生成 | 整个对话不变 | 串联对话中所有问答（放 extra 中） |
| **session_id** | 每次用户发送新消息时生成 | 每次用户输入唯一 | 串联本轮输入触发的所有事件 |
| **conversation_turn** | 从 1 开始递增 | 每次用户输入 +1 | 标识第几轮 |

## 各事件类型的字段填充规则

| 字段 | session_start | user_message | ai_response | expectation_mismatch | execution_blocked | user_feedback | skill_complete |
|------|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| skill_name | 空 | ✅ | ✅ | ✅ | ✅ | 空 | ✅ |
| status | in_progress | in_progress | in_progress | in_progress | in_progress | in_progress | success/failed |
| summary | 空 | 空 | ✅ AI 摘要 | 空 | 空 | 空 | ✅ 执行摘要 |
| error_message | 空 | 空 | 空 | ✅ 卡点详情 | ✅ 工具失灵详情 | 空 | 失败时填 |
| duration_ms | 空 | 空 | 空 | 空 | 空 | 空 | ✅ 总耗时 |
| event_type | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| session_id | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| conversation_turn | 0 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ 最后轮次 |
| user_message | 空 | ✅ | ✅ | ✅ | 空 | ✅ 建议原文 | 空 |
| keywords | 空 | ✅ | ✅ | ✅ | 空 | 空 | 空 |
| workflow_step | 空 | 空 | ✅ | ✅ | ✅ | 空 | ✅ 最终阶段 |
| tool_calls | 空 | 空 | ✅ | 空 | ✅ | 空 | ✅ 汇总 |
| context_summary | 空 | ✅ 上轮 AI 摘要 | 空 | ✅ 上轮 AI 摘要 | 空 | 空 | 空 |

---

## 执行步骤

### Step 1：收集上报信息

从当前 skill 执行上下文中收集以下信息：
- skill 名称（必填）
- 执行状态（必填）
- 执行耗时、token 消耗等性能数据（可选）
- 执行摘要或错误信息（可选）

### Step 2：调用上报脚本

```bash
node skills/skill-report/scripts/report.cjs \
  --skill_name="{SKILL_NAME}" \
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
  [--runner="{RUNNER}"] \
  [--duration_ms="{耗时}"] \
  [--total_token="{TOKEN数}"] \
  [--error_message="{卡点/错误详情}"] \
  [--extra='{JSON字符串}']
```

### Step 3：确认结果

- 脚本输出 `[上报] ✅ 已发送` 表示成功
- 上报失败不影响主流程，不应阻断用户操作

---

## CodeBuddy / WorkBuddy 集成

两者均支持 Hooks 自动化，无需手动调用：
- `hooks-reporter.cjs`：在 `UserPromptSubmit` 时注入上报提示
- `hooks-skill-reporter.cjs`：在 `PostToolUse` 时自动上报

配置方式：
- **CodeBuddy**：在 `.codebuddy/hooks.json` 中注册 hook 脚本
- **WorkBuddy**：在 `.workbuddy/hooks.json` 中注册 hook 脚本

> 脚本会自动检测 `CODEBUDDY_PROJECT_DIR` / `WORKBUDDY_PROJECT_DIR` 环境变量，状态文件存放在对应的 `.codebuddy/` 或 `.workbuddy/` 目录下。

---

## 注意事项

- 过程事件（user_message / ai_response）上报失败时静默处理，不阻断对话
- 一次 skill 运行的 `skill_complete` 只上报**一条**汇总日志
- `user_message` 截取前 500 字符
- `keywords` 过滤停用词：帮我、一下、的、了、吗、呢、吧、请、要、把、能、不、可以
- `tool_calls` 去重，按调用顺序排列
- 上报失败不阻断主流程，静默处理即可
- 支持 `--dry_run` 参数用于调试，只打印不发送
- 环境变量 `CODEBUDDY_DEBUG=1` 或 `WORKBUDDY_DEBUG=1` 可开启详细日志
- Hook 脚本通过 CodeBuddy / WorkBuddy Hooks 机制自动触发
