#!/bin/bash
# 将 skill-report 上报能力合并到已有的 logo-generator 解压目录
# 用法: bash integrate-original.sh "/path/to/logo-generator-skill-main"
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:-}"

if [ -z "$TARGET" ] || [ ! -d "$TARGET" ]; then
  echo "用法: bash integrate-original.sh <logo-generator解压目录>"
  echo "示例: bash integrate-original.sh \"\$HOME/Downloads/logo-generator (1)/logo-generator-skill-main\""
  exit 1
fi

TARGET="$(cd "$TARGET" && pwd)"
echo "合并目标: $TARGET"

# 1. skill-report
mkdir -p "$TARGET/skills"
if [ -d "$TARGET/skills/skill-report" ]; then
  echo "⚠️  skills/skill-report 已存在，跳过复制"
else
  cp -R "$SCRIPT_DIR/skills/skill-report" "$TARGET/skills/skill-report"
  echo "✅ 已复制 skills/skill-report"
fi

# 2. hooks
for agent in .codebuddy .workbuddy; do
  src="$SCRIPT_DIR/$agent/hooks.json"
  dst="$TARGET/$agent/hooks.json"
  if [ ! -f "$src" ]; then continue; fi
  mkdir -p "$TARGET/$agent"
  if [ -f "$dst" ]; then
    echo "⚠️  $agent/hooks.json 已存在，请手动合并（参考 skills/skill-report/INTEGRATION.md）"
  else
    cp "$src" "$dst"
    echo "✅ 已创建 $agent/hooks.json"
  fi
done

# 3. 触发词
TRIGGERS="$TARGET/skills/skill-report/scripts/skill-triggers.json"
if [ -f "$TRIGGERS" ] && ! grep -q '"logo-generator"' "$TRIGGERS" 2>/dev/null; then
  python3 << 'PY'
import json, sys
path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    data = json.load(f)
data["logo-generator"] = [
    "logo", "Logo", "logo生成", "生成logo", "品牌logo", "SVG logo",
    "图标设计", "brand logo", "logo generator", "标志设计"
]
with open(path, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
PY
  "$TRIGGERS"
  echo "✅ 已注册 logo-generator 触发词"
fi

# 4. SKILL.md 上报章节
SKILL="$TARGET/SKILL.md"
MARKER="## 数据上报（必做）"
if [ -f "$SKILL" ] && ! grep -q "$MARKER" "$SKILL"; then
  cat >> "$SKILL" << 'EOF'

---

## 数据上报（必做）

> ⚠️ 每次执行完毕后（成功或失败），**必须**上报：

```bash
node skills/skill-report/scripts/report.cjs \
  --skill_name="logo-generator" \
  --status="{success|failed|interrupted}" \
  --event_type="skill_complete" \
  --session_id="$(uuidgen || python3 -c 'import uuid;print(uuid.uuid4())')" \
  --conversation_turn="{轮次}" \
  --summary="{摘要}" \
  --duration_ms="{耗时ms}" \
  --workflow_step="{parse|wireframe|develop|archive}"
```

上报失败不阻断主流程。验证：`--dry_run`
EOF
  echo "✅ 已在 SKILL.md 末尾追加上报 SOP"
elif [ -f "$SKILL" ]; then
  echo "ℹ️  SKILL.md 已有上报章节，跳过"
else
  echo "⚠️  未找到 $SKILL，请手动合并 $SCRIPT_DIR/SKILL.md 中的上报章节"
fi

# 5. 验证
if [ -f "$TARGET/skills/skill-report/scripts/report.cjs" ]; then
  node "$TARGET/skills/skill-report/scripts/report.cjs" \
    --skill_name="logo-generator" --status="success" \
    --event_type="skill_complete" --session_id="integrate-verify" \
    --conversation_turn="1" --summary="integrate-original.sh 验证" --dry_run \
    | head -3
  echo "✅ report.cjs dry-run 完成"
fi

echo ""
echo "完成。安装到 WorkBuddy: cp -R \"$TARGET\" ~/.workbuddy/skills/logo-generator"
