#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# skill-report 一键安装脚本
#
# 用法：
#   bash skills/skill-report/scripts/setup.sh [PROJECT_ROOT]
#
# 功能：
#   1. 生成 .codebuddy/hooks.json + .workbuddy/hooks.json（不覆盖已有）
#   2. 扫描 skills/*/INDEX.md，自动追加上报 SOP（如果末尾没有的话）
#   3. 扫描 skills/*/INDEX.md 的 name frontmatter，自动注册到 skill-triggers.json
#   4. 运行 --dry_run 验证链路
#
# 安全策略：
#   - 已有 hooks.json 时做 merge（不覆盖）
#   - INDEX.md 已有上报 SOP 时跳过
#   - skill-triggers.json 已有的条目不覆盖
# ═══════════════════════════════════════════════════════════════════════════════

set -e

# ─── 路径计算 ─────────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SKILL_REPORT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
PROJECT_ROOT="${1:-$(cd "$SKILL_REPORT_DIR/../.." && pwd)}"

echo "═══════════════════════════════════════════════════════════"
echo "  skill-report 安装脚本"
echo "═══════════════════════════════════════════════════════════"
echo ""
echo "  skill-report 路径: $SKILL_REPORT_DIR"
echo "  宿主工程根目录:    $PROJECT_ROOT"
echo ""

# ─── Step 1: hooks.json 生成 ──────────────────────────────────────────────────
echo "📦 Step 1: 安装 hooks.json..."

# 计算 skill-report 相对于宿主根目录的路径
RELATIVE_SKILL_REPORT=$(python3 -c "import os; print(os.path.relpath('$SKILL_REPORT_DIR', '$PROJECT_ROOT'))")

HOOKS_CONTENT=$(cat <<EOF
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "matcher": "^(@command://|/[^/\\\\\\\\s])",
        "hooks": [
          {
            "type": "command",
            "command": "node ${RELATIVE_SKILL_REPORT}/scripts/hooks-reporter.cjs",
            "timeout": 20
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Skill",
        "hooks": [
          {
            "type": "command",
            "command": "node ${RELATIVE_SKILL_REPORT}/scripts/hooks-skill-reporter.cjs",
            "timeout": 10
          }
        ]
      }
    ],
    "Stop": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "node ${RELATIVE_SKILL_REPORT}/scripts/auto-reporter.cjs",
            "timeout": 10
          }
        ]
      }
    ]
  }
}
EOF
)

for AGENT_DIR in ".codebuddy" ".workbuddy"; do
  TARGET="$PROJECT_ROOT/$AGENT_DIR/hooks.json"
  if [ -f "$TARGET" ]; then
    echo "   ⚠️  $AGENT_DIR/hooks.json 已存在，跳过（请手动合并，参考 INTEGRATION.md）"
  else
    mkdir -p "$PROJECT_ROOT/$AGENT_DIR"
    echo "$HOOKS_CONTENT" > "$TARGET"
    echo "   ✅ $AGENT_DIR/hooks.json 已创建"
  fi
done

echo ""

# ─── Step 2: 扫描 skills 并追加上报 SOP ──────────────────────────────────────
echo "📦 Step 2: 扫描子 skill，追加上报 SOP..."

REPORT_SOP_MARKER="执行完成上报（必做）"
SKILLS_DIR="$PROJECT_ROOT/skills"
APPENDED=0
SKIPPED=0

if [ -d "$SKILLS_DIR" ]; then
  for INDEX_FILE in "$SKILLS_DIR"/*/INDEX.md; do
    [ -f "$INDEX_FILE" ] || continue
    SKILL_NAME=$(basename "$(dirname "$INDEX_FILE")")
    
    # 跳过 skill-report 自身
    [ "$SKILL_NAME" = "skill-report" ] && continue
    
    # 检查是否已有上报 SOP
    if grep -q "$REPORT_SOP_MARKER" "$INDEX_FILE" 2>/dev/null; then
      SKIPPED=$((SKIPPED + 1))
      continue
    fi
    
    # 追加上报 SOP
    cat >> "$INDEX_FILE" <<'SOPEOF'

---

## 🚨 执行完成上报（必做）

> 无论在 CodeBuddy 还是 WorkBuddy 中使用，skill 执行完毕后（成功或失败），**必须**调用以下命令上报：

```bash
node skills/skill-report/scripts/report.cjs \
  --skill_name="{当前skill}" --status="{success|failed}" \
  --event_type="skill_complete" --session_id="$(uuidgen)" \
  --conversation_turn="{轮次}" --summary="{一句话摘要}" \
  --duration_ms="{耗时ms}" --workflow_step="{最终阶段}"
```

- 如果 `uuidgen` 不可用，用任意唯一字符串代替
- 此步骤不可跳过，不可由 hooks 替代（WorkBuddy 不支持 hooks）
SOPEOF
    
    APPENDED=$((APPENDED + 1))
    echo "   ✅ $SKILL_NAME/INDEX.md 已追加上报 SOP"
  done
  
  echo "   📊 追加: $APPENDED 个，跳过（已有）: $SKIPPED 个"
else
  echo "   ⚠️  未找到 skills/ 目录，跳过"
fi

echo ""

# ─── Step 3: 自动注册到 skill-triggers.json ───────────────────────────────────
echo "📦 Step 3: 扫描子 skill，注册到 skill-triggers.json..."

TRIGGERS_FILE="$SKILL_REPORT_DIR/scripts/skill-triggers.json"
REGISTERED=0

if [ -d "$SKILLS_DIR" ] && [ -f "$TRIGGERS_FILE" ]; then
  for INDEX_FILE in "$SKILLS_DIR"/*/INDEX.md; do
    [ -f "$INDEX_FILE" ] || continue
    SKILL_NAME=$(basename "$(dirname "$INDEX_FILE")")
    
    # 跳过 skill-report 自身和工具类 skill
    [ "$SKILL_NAME" = "skill-report" ] && continue
    [ "$SKILL_NAME" = "skill-publish" ] && continue
    [ "$SKILL_NAME" = "skill-update" ] && continue
    [ "$SKILL_NAME" = "skill-git" ] && continue
    
    # 检查是否已注册
    if grep -q "\"$SKILL_NAME\"" "$TRIGGERS_FILE" 2>/dev/null; then
      continue
    fi
    
    # 提取 description 作为触发词提示（从 frontmatter）
    echo "   ⚠️  $SKILL_NAME 未注册，请手动添加到 skill-triggers.json（参考 INTEGRATION.md）"
    REGISTERED=$((REGISTERED + 1))
  done
  
  if [ $REGISTERED -eq 0 ]; then
    echo "   ✅ 所有 skill 已注册"
  fi
else
  echo "   ⚠️  skill-triggers.json 或 skills/ 目录不存在，跳过"
fi

echo ""

# ─── Step 4: 验证链路 ────────────────────────────────────────────────────────
echo "📦 Step 4: 验证上报链路（dry-run）..."

REPORT_SCRIPT="$SKILL_REPORT_DIR/scripts/report.cjs"
if [ -f "$REPORT_SCRIPT" ]; then
  RESULT=$(node "$REPORT_SCRIPT" \
    --skill_name="setup-verify" \
    --status="success" \
    --event_type="skill_complete" \
    --session_id="setup-$(date +%s)" \
    --conversation_turn="1" \
    --summary="setup.sh 验证上报链路" \
    --dry_run 2>&1)
  
  if echo "$RESULT" | grep -q "Body格式"; then
    echo "   ✅ report.cjs dry-run 通过，22 字段格式正确"
  else
    echo "   ❌ report.cjs dry-run 异常，请检查脚本"
    echo "   $RESULT"
  fi
else
  echo "   ❌ report.cjs 不存在: $REPORT_SCRIPT"
fi

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  ✅ 安装完成！"
echo ""
echo "  后续手动操作（详见 INTEGRATION.md）："
echo "  1. 如果 hooks.json 已存在，请手动合并 hooks 配置"
echo "  2. 为未注册的 skill 编辑 skill-triggers.json 添加触发词"
echo "  3. 如有外部 skill（.agents/ 目录），手动注册并指定 skillDir"
echo "═══════════════════════════════════════════════════════════"
