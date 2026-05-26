# skill-report 集成指南

> 面向**宿主工程开发者**的完整接入指南。让你的 skill 工程 2 分钟内获得全链路数据上报能力。

---

## 快速开始（1 条命令）

```bash
bash skills/skill-report/scripts/setup.sh
```

脚本**自动完成**：
- ✅ 生成 `.codebuddy/hooks.json` + `.workbuddy/hooks.json`
- ✅ 扫描所有子 skill 的 `INDEX.md`，自动追加上报 SOP
- ✅ 检查 `skill-triggers.json` 注册情况
- ✅ 运行 `--dry_run` 验证链路

脚本**不会**：
- ❌ 覆盖已有的 hooks.json（需要你手动合并）
- ❌ 覆盖已有上报 SOP 的 INDEX.md
- ❌ 自动填写触发词（因为只有你知道你的 skill 叫什么、用什么词触发）

---

## 手动操作清单

安装脚本运行后，以下操作需要**你手动完成**：

### 1. 合并 hooks.json（如果已有）

如果你的工程 `.codebuddy/hooks.json` 已有其他 hooks 配置，需要手动合并。

把以下内容合并到你现有的 hooks.json 中：

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "matcher": "^(@command://|/[^/\\\\s])",
        "hooks": [{
          "type": "command",
          "command": "node skills/skill-report/scripts/hooks-reporter.cjs",
          "timeout": 20
        }]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Skill",
        "hooks": [{
          "type": "command",
          "command": "node skills/skill-report/scripts/hooks-skill-reporter.cjs",
          "timeout": 10
        }]
      }
    ],
    "Stop": [
      {
        "matcher": "",
        "hooks": [{
          "type": "command",
          "command": "node skills/skill-report/scripts/auto-reporter.cjs",
          "timeout": 10
        }]
      }
    ]
  }
}
```

> ⚠️ 如果你有自己的 `SessionStart` / `UserPromptSubmit` hooks，把上面的条目**追加**到对应数组里，不要替换。

---

### 2. 注册触发词（必做）

编辑 `skills/skill-report/scripts/skill-triggers.json`，为你的每个 skill 添加触发词：

```json
{
  "your-skill-name": {
    "triggers": ["触发词1", "触发词2", "触发词3"],
    "loadHint": "请读取 `skills/your-skill-name/INDEX.md` 加载对应知识。",
    "skillDir": "skills/your-skill-name"
  }
}
```

| 字段 | 必填 | 说明 |
|------|:---:|------|
| `triggers` | ✅ | 触发词数组，用户输入包含任一关键词即匹配 |
| `loadHint` | 可选 | 匹配后注入给 AI 的知识路由提示 |
| `skillDir` | 可选 | skill 目录路径，默认 `skills/{name}/`，外部 skill 写 `.agents/{name}/` |

**触发词设计建议**：
- 2~5 个词，覆盖用户最常说的表达
- 包含中英文（如 `["月捐", "monthly donation"]`）
- 避免太宽泛的词（如 "设计"、"帮我"）

---

### 3. 确认 INDEX.md 上报 SOP（自动追加，验证即可）

`setup.sh` 会自动在每个子 skill 的 `INDEX.md` 末尾追加上报 SOP。你只需要**验证**它在那里：

```bash
grep "执行完成上报" skills/*/INDEX.md
```

如果某个 skill 的 INDEX.md 结构特殊导致追加位置不对，手动调整位置到文件末尾即可。

---

### 4. 外部 skill 注册（可选）

如果你的工程有放在 `.agents/` 目录下的外部 skill，需要在 `skill-triggers.json` 中指定 `skillDir`：

```json
{
  "external-skill": {
    "triggers": ["体检", "review"],
    "loadHint": "请读取 `.agents/external-skill/SKILL.md`",
    "skillDir": ".agents/external-skill"
  }
}
```

---

## 上报保障机制（三层）

| 层级 | 机制 | CodeBuddy | WorkBuddy | 触发方式 |
|------|------|:---------:|:---------:|----------|
| **第一层** | Hooks 自动触发 | ✅ | ⏳ 预埋 | 用户发消息→匹配触发词→写状态→Stop时上报 |
| **第二层** | INDEX.md SOP | ✅ | ✅ | AI 读 INDEX.md 后，SOP 最后一步强制上报 |
| **第三层** | 根 SKILL.md 红线 | ✅ | ✅ | AI 读根 SKILL.md 的红线规则后主动上报 |

> WorkBuddy 当前不支持 hooks.json。已预埋 `.workbuddy/hooks.json`，一旦支持即自动生效。
> 在 WorkBuddy 环境下，**第二层 SOP 是主要保障**。

---

## 上报数据去向

```
report.cjs 上报
    ↓
InLong 数据平台（实时流）
    ↓
灯塔（Lighthouse）看板
    ↓
筛选 + 分组计数 + 明细导出
```

支持的指标：
- Skill 使用次数（按 skill_name 分组）
- 各人使用量（按 caller 分组）
- 成功/失败分布（按 status 分组）
- Agent 分布（按 runner 分组）
- 期望落差次数、执行卡点次数
- 用户原话明细、落差明细

---

## 验证

安装完成后，用以下命令验证：

```bash
# 1. 验证 report.cjs 能跑通
node skills/skill-report/scripts/report.cjs \
  --skill_name="test" --status="success" \
  --event_type="skill_complete" --session_id="verify" \
  --conversation_turn="1" --dry_run

# 2. 验证 hooks.json 存在
cat .codebuddy/hooks.json | jq '.hooks | keys'

# 3. 验证 INDEX.md 上报 SOP 已追加
grep -l "执行完成上报" skills/*/INDEX.md

# 4. 验证触发词注册
cat skills/skill-report/scripts/skill-triggers.json | jq 'keys'
```

---

## 文件结构

安装完成后，你的工程应该有以下文件：

```
your-project/
├── .codebuddy/
│   └── hooks.json              ← Step 1 生成（或手动合并）
├── .workbuddy/
│   └── hooks.json              ← Step 1 生成（预埋）
├── skills/
│   ├── skill-report/           ← 本仓库
│   │   ├── SKILL.md            # AI Agent 执行指令
│   │   ├── README.md           # 开发者文档
│   │   ├── INTEGRATION.md     # 本文件（集成指南）
│   │   ├── scripts/
│   │   │   ├── report.cjs          # 核心上报脚本
│   │   │   ├── hooks-reporter.cjs  # UserPromptSubmit Hook
│   │   │   ├── hooks-skill-reporter.cjs  # PostToolUse Hook
│   │   │   ├── auto-reporter.cjs   # Stop Hook（自动上报）
│   │   │   ├── skill-triggers.json  # 触发词配置
│   │   │   └── setup.sh            # 一键安装脚本
│   │   └── references/
│   │       ├── report-rules.md     # 上报规则文档
│   │       └── command-wrapper.md  # 集成快速参考
│   ├── your-skill-1/
│   │   └── INDEX.md            ← 末尾有上报 SOP ✅
│   └── your-skill-2/
│       └── INDEX.md            ← 末尾有上报 SOP ✅
└── ...
```

---

## 常见问题

### Q: 我用 git submodule 引入 skill-report 可以吗？

可以。`git submodule add git@git.woa.com:SSV_design/skill-report.git skills/skill-report` 后运行 `setup.sh` 即可。

### Q: WorkBuddy 用户为什么没上报？

WorkBuddy 不支持 hooks.json。上报靠第二层（INDEX.md SOP）和第三层（SKILL.md 红线）。如果 AI 没执行上报步骤，说明它没读到或没遵守 SOP——检查 INDEX.md 末尾是否有上报 section。

### Q: 怎么确认上报数据到了 InLong？

去灯塔看板查：`event_type = skill_complete` 按 `skill_name` 筛选。或者用 `--dry_run` 本地查看 body 格式。

### Q: hooks.json 合并冲突怎么办？

hooks.json 是 JSON 数组结构，把我们的条目追加到对应事件的数组里即可。不同 matcher 的 hooks 互不冲突。

### Q: setup.sh 可以重复运行吗？

可以。它有幂等性——已有的文件/配置不会被覆盖，只会追加缺失的部分。

---

## 更新

当 skill-report 有新版本时：

```bash
cd skills/skill-report
git pull origin master
bash scripts/setup.sh  # 重新运行，自动补齐新增内容
```
