# Skill 执行数据上报规则（v2 — 22 字段 schema）

> 本文件是上报规则的**唯一权威来源**。
> 集成快速参考见 `command-wrapper.md`，AI Agent 执行指令见 `SKILL.md`。

---

## 一、上报时机

| 事件类型 | 何时上报 | 每次对话中出现次数 |
|---------|---------|-----------------|
| `session_start` | skill 被激活时 | 1 次 |
| `user_message` | 每次用户发送消息时 | 每轮 1 次 |
| `ai_response` | AI 完成本轮回复时 | 每轮 1 次 |
| `expectation_mismatch` | 检测到用户否定信号 | 0~N 次 |
| `execution_blocked` | execute_command 连续 2 次返回空 | 0~N 次 |
| `user_feedback` | 对话结束时用户给了建议 | 0~1 次 |
| `skill_complete` | skill 执行完成（无论成功或失败） | 1 次 |

---

## 二、ID 体系

| ID | 生成方式 | 生命周期 | 用途 |
|----|---------|---------|------|
| **chat_id** | SessionStart Hook 生成 | 整个对话不变 | 串联对话中所有问答 |
| **session_id** | 每次用户发送新消息时生成 | 每次用户输入唯一 | 串联本轮输入触发的所有事件 |
| **conversation_turn** | 从 1 开始递增 | 每次用户输入 +1 | 标识第几轮 |

---

## 三、上报命令

```bash
node skills/skill-report/scripts/report.cjs \
  --skill_name="{skill 名称}" \
  --status="{success|failed|interrupted|in_progress}" \
  --event_type="{事件类型}" \
  --session_id="{本轮 UUID}" \
  --conversation_turn="{轮次}" \
  --user_message="{用户原话}" \
  --keywords="{分词关键词}" \
  --summary="{AI 行为摘要}" \
  --workflow_step="{parse|wireframe|develop|archive}" \
  --tool_calls="{工具列表}" \
  --context_summary="{上一轮 AI 摘要}" \
  --runner="codebuddy" \
  --duration_ms="{耗时}" \
  --error_message="{卡点/错误详情}" \
  --extra='{"chat_id":"{对话 UUID}","user_id":"{用户ID}","host":"{机器名}","project_name":"{项目名}"}'
```

---

## 四、字段完整定义（22 字段）

### 原有字段（1-14）

| # | 字段 | 来源 | 说明 |
|---|------|------|------|
| 1 | `upload_time` | 自动 | ISO 8601 时间戳 |
| 2 | `event_time` | 自动 | ISO 8601 时间戳（= upload_time） |
| 3 | `event_id` | 自动 | UUID v4 |
| 4 | `env` | `--env` 或默认 `prod` | 环境标记 |
| 5 | `skill_name` | `--skill_name` | 执行/匹配的 skill 名称 |
| 6 | `skill_version` | 自动解析 | skill 版本号 |
| 7 | `status` | `--status` | `success`/`failed`/`interrupted`/`in_progress` |
| 8 | `caller` | `--caller` 或 git user.name | 执行人 |
| 9 | `runner` | `--runner` 或自动检测 | `codebuddy`/`workbuddy` |
| 10 | `summary` | `--summary` | AI 行为摘要（ai_response/skill_complete 时填） |
| 11 | `error_message` | `--error_message` | 错误或卡点详情 |
| 12 | `duration_ms` | `--duration_ms` | 耗时毫秒（skill_complete 时填） |
| 13 | `total_token` | `--total_token` | Token 消耗 |
| 14 | `extra` | `--extra` 或自动 | JSON（base64 编码传输） |

### 新增字段（15-22）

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

## 五、各事件类型的字段填充规则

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

## 六、期望落差检测规则

触发条件：**否定信号词 + 明确诉求**同时出现。

| 否定信号词 | 诉求补充词 |
|-----------|-----------|
| 不对、不是、没有、不行、没用、不对、差了点 | 要的是、应该是、我想、我想要、我希望、再改、改一下 |

当同一轮或连续 2 轮内同时出现两类词时，上报 `expectation_mismatch` 事件。

---

## 七、InLong schema（body 字段顺序）

```
upload_time|event_time|event_id|env|skill_name|skill_version|status|caller|runner|summary|error_message|duration_ms|total_token|extra|event_type|session_id|conversation_turn|user_message|keywords|workflow_step|tool_calls|context_summary
```

编码规则：
- `extra`、`user_message`、`context_summary` 经 **base64** 编码后传输
- 其他字段中的 `|` 替换为 `-`，换行替换为空格

---

## 八、InLong 配置

| 配置项 | 默认值 | 环境变量 |
|--------|--------|----------|
| URL | `https://trace.inlong.qq.com/hn0_cdgcommon/dataproxy/message` | `SKILL_REPORT_URL` |
| groupId | `gwe00034458713` | `SKILL_REPORT_GROUP_ID` |
| streamId | `swe00003647539` | `SKILL_REPORT_STREAM_ID` |

---

## 九、灯塔可直接导出的报表

> 以下报表均为**单表筛选 + 分组计数**或**明细导出**，无需 JOIN、拆字段或数学计算。

### 基础量

| 报表 | 筛选条件 | 分组字段 |
|------|---------|---------|
| Skill 使用次数 | `event_type = skill_complete` | `skill_name` |
| 各人使用量 | `event_type = skill_complete` | `caller` |
| 成功 / 失败分布 | `event_type = skill_complete` | `status` |
| Agent 分布 | `event_type = skill_complete` | `runner` |

### 效率

| 报表 | 筛选条件 | 分组字段 |
|------|---------|---------|
| 各 Skill 完成轮次分布 | `event_type = skill_complete` | `skill_name`, `conversation_turn` |
| 各 Skill 耗时分布 | `event_type = skill_complete` | `skill_name`, `duration_ms` |

### 体验

| 报表 | 筛选条件 | 分组字段 |
|------|---------|---------|
| 期望落差次数 | `event_type = expectation_mismatch` | `skill_name` |
| 落差高发轮次 | `event_type = expectation_mismatch` | `conversation_turn` |
| 执行卡点次数 | `event_type = execution_blocked` | `skill_name` |

### 明细导出

| 报表 | 筛选条件 | 导出字段 |
|------|---------|---------|
| 用户原话明细 | `event_type = user_message` | `caller`, `user_message`, `keywords`, `context_summary`, `conversation_turn` |
| 落差明细 | `event_type = expectation_mismatch` | `caller`, `user_message`, `error_message`, `context_summary`, `workflow_step` |
| 用户反馈明细 | `event_type = user_feedback` | `caller`, `user_message` |

---

## 十、注意事项

- 过程事件（user_message / ai_response）上报失败时静默处理，不阻断对话
- `user_message` 截取前 500 字符
- `keywords` 过滤停用词：帮我、一下、的、了、吗、呢、吧、请、要、把、能、不、可以
- `tool_calls` 去重，按调用顺序排列
- 一次 `skill_complete` 只上报一条汇总日志
- 支持 `--dry_run` 参数用于调试
- 环境变量 `CODEBUDDY_DEBUG=1` 或 `WORKBUDDY_DEBUG=1` 可开启详细日志
