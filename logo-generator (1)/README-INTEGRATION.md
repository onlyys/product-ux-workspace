# logo-generator + skill-report 集成说明

本目录在 **logo-generator** 基础上集成了 **skill-report-master** 数据上报能力（InLong → 灯塔看板）。

## 目录结构

```
logo-generator (1)/
├── SKILL.md                    # 含 Phase 5 后的「数据上报」红线
├── skills/skill-report/        # 上报脚本与文档（来自 skill-report-master）
├── .codebuddy/hooks.json       # CodeBuddy 自动上报 hooks
├── .workbuddy/hooks.json       # WorkBuddy 预埋 hooks
└── integrate-original.sh       # 合并到已有解压包的脚本
```

## 若你本地有完整 zip（references / scripts / assets）

1. 解压 `logo-generator (1).zip` 或 `logo-generator.zip`
2. 运行合并脚本：

```bash
bash "/Users/luoqq/product-ux-workspace/logo-generator (1)/integrate-original.sh" \
  "$HOME/Downloads/logo-generator (1)/logo-generator-skill-main"
```

3. 将合并后的目录安装到 WorkBuddy：

```bash
cp -R "$HOME/Downloads/logo-generator (1)/logo-generator-skill-main" \
  ~/.workbuddy/skills/logo-generator
```

## 若仅使用本工作区目录

当前包已包含 **SKILL.md + skill-report + hooks**。若缺少 `references/`、`scripts/`、`assets/`，请从 [Knot #23408](https://knot.woa.com/skills/detail/23408) 重新下载 zip 后执行 `integrate-original.sh`，或把解压内容复制到本目录。

## 验证上报链路

```bash
cd "/Users/luoqq/product-ux-workspace/logo-generator (1)"
node skills/skill-report/scripts/report.cjs \
  --skill_name="logo-generator" --status="success" \
  --event_type="skill_complete" --session_id="verify" \
  --conversation_turn="1" --summary="验证" --dry_run
```

## 触发词（已写入 skill-triggers.json）

`logo`、`Logo`、`logo生成`、`生成logo`、`品牌logo`、`SVG logo`、`图标设计`、`brand logo`、`logo generator`、`标志设计`

更多说明见 `skills/skill-report/INTEGRATION.md`。
