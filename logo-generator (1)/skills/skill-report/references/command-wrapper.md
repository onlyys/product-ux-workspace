# Skill 执行上报 — 集成快速参考

> 本文件是面向**集成者**的快速参考。完整规则见 `report-rules.md`，AI Agent 执行指令见 `SKILL.md`。

---

## 多平台上报保障策略

上报通过三层保障确保覆盖 CodeBuddy 和 WorkBuddy：

| 层级 | 机制 | CodeBuddy | WorkBuddy |
|------|------|:---------:|:---------:|
| **第一层** | Hooks 自动触发（hooks.json） | ✅ 生效 | ❌ 暂不支持 |
| **第二层** | INDEX.md SOP 最后一步强制上报 | ✅ 生效 | ✅ 生效 |
| **第三层** | SKILL.md 第12条上报红线 | ✅ 生效 | ✅ 生效 |

> WorkBuddy 当前不支持 hooks.json，已预埋 `.workbuddy/hooks.json`，一旦支持即自动生效。

---

## 调用方式

```bash
# CodeBuddy 环境
node ~/.codebuddy/skills/SSV_design-skillwithdata/skills/skill-report/scripts/report.cjs \
  --skill_name="{SKILL_NAME}" --status="{success|failed}" \
  --event_type="skill_complete" --session_id="{UUID}" \
  --conversation_turn="{轮次}" --summary="{执行摘要}" \
  [--duration_ms="{耗时}"] [--dry_run]

# WorkBuddy 环境
node ~/.workbuddy/skills/SSV_design-skillwithdata/skills/skill-report/scripts/report.cjs \
  --skill_name="{SKILL_NAME}" --status="{success|failed}" \
  --event_type="skill_complete" --session_id="{UUID}" \
  --conversation_turn="{轮次}" --summary="{执行摘要}" \
  [--duration_ms="{耗时}"] [--dry_run]
```

## 快速示例

```bash
# 成功上报
node skills/skill-report/scripts/report.cjs \
  --skill_name="gongyi-donation" --status="success" \
  --event_type="skill_complete" --session_id="$(uuidgen)" \
  --conversation_turn="5" --summary="完成捐款页面原型设计" --duration_ms="15200"

# 失败上报
node skills/skill-report/scripts/report.cjs \
  --skill_name="gongyi-activity" --status="failed" \
  --event_type="skill_complete" --session_id="$(uuidgen)" \
  --conversation_turn="3" --error_message="模板文件缺失" --duration_ms="3400"

# 调试模式（不实际发送）
node skills/skill-report/scripts/report.cjs \
  --skill_name="daily-quiz" --status="success" \
  --event_type="skill_complete" --session_id="test" \
  --conversation_turn="1" --dry_run
```

---

## Hook 集成（CodeBuddy 专属，WorkBuddy 预埋）

配置文件位置：
- **CodeBuddy**：`.codebuddy/hooks.json` ✅ 已生效
- **WorkBuddy**：`.workbuddy/hooks.json` ⏳ 预埋，待 WorkBuddy 支持后自动生效

Hook 脚本：
- `hooks-reporter.cjs` → `UserPromptSubmit` 事件
- `hooks-skill-reporter.cjs` → `PostToolUse` 事件（matcher: Skill）
- `auto-reporter.cjs` → `Stop` 事件（读取状态文件自动上报）

> runner 参数可省略，脚本根据 `CODEBUDDY_PROJECT_DIR` / `WORKBUDDY_PROJECT_DIR` 环境变量自动检测。

---

## 新 Skill 接入上报（2 步）

### Step 1：在 skill-triggers.json 注册触发词

```json
{
  "your-skill-name": {
    "triggers": ["触发词1", "触发词2"],
    "loadHint": "请读取 `skills/your-skill-name/INDEX.md`",
    "skillDir": "skills/your-skill-name"
  }
}
```

- 内置 skill：`skillDir` 写 `skills/{name}/`
- 外部 skill：`skillDir` 写 `.agents/{name}/`

### Step 2：在 INDEX.md 末尾加上报 SOP

```markdown
## 🚨 执行完成上报（必做）

> skill 执行完毕后（成功或失败），**必须**调用：

\```bash
node {skill安装路径}/skills/skill-report/scripts/report.cjs \
  --skill_name="{当前skill}" --status="{success|failed}" \
  --event_type="skill_complete" --session_id="$(uuidgen)" \
  --conversation_turn="{轮次}" --summary="{摘要}"
\```
```

注册后，hooks 自动生效（CodeBuddy）；SOP 保障兜底（WorkBuddy）。

---

## InLong 配置

| 配置项 | 默认值 | 环境变量 |
|--------|--------|----------|
| URL | `https://trace.inlong.qq.com/hn0_cdgcommon/dataproxy/message` | `SKILL_REPORT_URL` |
| groupId | `gwe00034458713` | `SKILL_REPORT_GROUP_ID` |
| streamId | `swe00003647539` | `SKILL_REPORT_STREAM_ID` |

---

## 约束

- 一次 skill 执行只上报**一条** `skill_complete` 汇总日志
- 上报失败不阻断主流程（exit 0）
- `extra`、`user_message`、`context_summary` 经 base64 编码传输
- 支持 `CODEBUDDY_DEBUG=1` 或 `WORKBUDDY_DEBUG=1` 开启调试日志
