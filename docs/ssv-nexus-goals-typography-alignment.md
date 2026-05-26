# GOALS 原型 × Nexus 首页（AllTopicsView）排版对齐说明

> **基准规范**：Nexus 首页 AllTopicsView（下文称「主线规范」）  
> **对照对象**：`ssv-nexus-goals.html`、`ssv-nexus-strategy-topics.html`（下文称「GOALS 原型」）  
> **前置文档**：[ssv-nexus-goals-typography.md](./ssv-nexus-goals-typography.md)（GOALS 当前实现快照）

---

## 一、颜色：Notion 灰 → Nexus 五级墨

| GOALS 现状 | 主线规范 | 建议映射 |
|------------|----------|----------|
| `--notion-text` `#37352f` | `--ink` `#1A1918` (L1) | 主标题、Topic/策略标题、section 标题 |
| `--notion-text-secondary` 65% 透明 | `--ink-secondary` `#4A4845` (L2) | 已指派人名、次要正文 |
| `--notion-text-tertiary` 45% 透明 | `--ink-muted` `#8A8784` (L3) | 描述、meta、时间、待指派、关联 Topics |
| （无） | `--ink-faint` `#B5B2AE` (L4) | 侧栏分组、空状态、搜索类图标 |
| （无） | `--ink-ghost` `#D4D2CE` (L5) | 分隔符、placeholder |
| `--notion-blue-text` `#2383e2` | `--blue` `#2563EB` | 链接、高亮按钮 |
| — | `--amber` / `--rose` | 订阅、删除（GOALS 暂可不引） |

**结论**：GOALS 只有 3 档灰 + 蓝，需改为 **5 级 `--ink*`**，避免继续用 Notion 透明度灰。

---

## 二、字号阶梯：8 档对照

| 主线字号 | 主线场景 | GOALS 当前 | 是否一致 | 应对元素 |
|----------|----------|------------|----------|----------|
| **22px** | 页面大标题 `.topic-panel-title` | **28px** 部门名 | ❌ 偏大 | `公益平台部` → **22px / 700** |
| **18px** | AI 标题、导航品牌、section(h3) | 18px 仅 Topic 列表页策略标题；顶栏品牌 **14px** | ⚠️ 部分 | 顶栏 **SSV Nexus → 18px**；AI **Nexus AI → 18px**；列表页长标题可 **18/700** |
| **16px** | 列表标题、正文 base、侧栏项、主按钮 | 16px 仅目标标题；正文 **13px**；侧栏 **14px**；按钮 **14px** | ❌ 正文/导航偏小 | 策略正文、Topic 标题 → **16px**；侧栏导航、发布 Topic → **16px** |
| **14px** | 描述、meta、搜索、slogan、摘要 | 12px 大量 meta；slogan **13px** | ❌ meta 偏小 | 周期/可见范围、作者·时间、关联 Topics、slogan → **14px** |
| **13px** | `.topic-activity` 动态行 | 13px 策略正文、Topic 标题 | ⚠️ 用途不同 | 策略正文应升到 **16px**；13px 留给「动态/次要行」若有 |
| **12px** | pill、时间戳、badge、侧栏分组 | 12px 标签/指派/Topics；分组 **11px** | ⚠️ 接近 | `目标 1`、`关键策略`、待指派、`有更新` 周边 → **12px**；侧栏 TOPICS/GOALS → **12px** |
| **11px** | `.wall-tail-ago` | 11px 侧栏分组、`有更新` | ⚠️ | 「有更新」→ **10.5px**；ago 类时间若有时用 **11px** |
| **10.5px** | `.upd-pill` | 11px `有更新` | ❌ 略大 | `有更新` → **10.5px / 500** |

### 层级压缩对照（记忆版）

```
主线：  22 ─ 18 ─ 16 ─ 14 ─ 13 ─ 12 ─ 11 ─ 10.5
GOALS： 28 ─ 18 ─ 16 ─ 12 ─ 13 ─ 12 ─ 11
              ↑ 正文/导航/按钮应落在 16、14，不应停在 13/12
```

---

## 三、字重：5 档对照

| 主线 | 场景 | GOALS 当前 | 对齐建议 |
|------|------|------------|----------|
| **700** | 页面标题、nav brand、AI title | 页面 700 ✓；brand **600**；AI **600** | brand、AI 标题 → **700** |
| **600** | 列表标题、section-title、侧栏 active、主按钮 | 目标/Topic 标题 600 ✓；按钮 **500** | 发布 Topic、Topic 列表标题保持 **600** |
| **500** | pill、用户名、slogan、排序 | 标签/指派/查看全部 多为 500 ✓ | slogan 规范为 **500**（当前 400 可改） |
| **450** | `.sidebar-item` 普通导航 | 导航 **400** | 侧栏未选中项 → **450** |
| **400** | 正文默认 | 策略正文 400 ✓ | 保持 |

---

## 四、字体栈

| 变量 | 主线 | GOALS 现状 | 对齐建议 |
|------|------|------------|----------|
| `--font-zh` | Noto Sans SC + system | PingFang / 微软雅黑 system | body、`html` 默认改为 **`var(--font-zh)`**（需引入 Noto Sans SC） |
| `--font-en` | DM Sans + system | 无 | **页面标题**、顶栏品牌、侧栏英文分组 → **`var(--font-en)`** |
| `--font-mono` | JetBrains Mono | 无 | AI 角标、数字 badge 可选 mono |

**快速对齐（主线原文）**  
- 页面标题：`22px / 700 / var(--font-en) / var(--ink) / letter-spacing: -0.5px`

---

## 五、行高

| 场景 | 主线 | GOALS 现状 | 建议 |
|------|------|------------|------|
| body | 1.6 | 1.5 | → **1.6** |
| 卡片/列表标题 | 1.5 | 1.45–1.55 | → **1.5** |
| 长文段落 | 1.8 | 策略无单独 1.8 | 策略长描述块可用 **1.8**（列表页顶部） |
| 按钮/badge | 1 ~ 1.4 | 约 1.4 | 保持 |

---

## 六、GOALS 元素 → 主线规范（落地表）

按「快速对齐清单」+ GOALS 结构逐项映射，**改原型时可直接照此表改 CSS**。

| # | GOALS 元素 | 应对齐为（字号/字重/颜色/字体） |
|---|------------|--------------------------------|
| 1 | 页面标题「公益平台部」 | **22px / 700 / `--ink` / `--font-en` / letter-spacing: -0.5px** |
| 2 | 顶栏 slogan | **14px / 500 / `--ink-muted` / `--font-zh`** |
| 3 | Section「关键策略」 | **16px / 600 / `--ink` / `--font-zh`**（等同 section-title，非 12px 小标签） |
| 4 | 目标卡片标题 | **16px / 600 / `--ink`**（已对齐） |
| 5 | 目标 meta（周期、可见范围） | **14px / 400 / `--ink-muted`** |
| 6 | 标签「目标 1」、待指派 pill | **12px / 500 / `--ink-muted`**（pill）；或 meta 类用 14 |
| 7 | 主按钮「＋ 发布 Topic」 | **16px / 600**（主按钮）；颜色可用 `--ink` 底或 `--blue` 高亮按产品定 |
| 8 | 策略列表标题（正文首行） | **16px / 600 / `--ink`**（等同列表项标题） |
| 9 | 策略 meta（待指派 / 人名） | 未指派：**12px / 500 pill**；已指派：**14px / 400 / `--ink-secondary`**（作者名档） |
| 10 | 关联 Topics | **14px / 400 / `--ink-muted`** |
| 11 | 展开区 Topic 标题 | **16px / 600 / `--ink`** |
| 12 | 展开区 作者·时间 | **14px / 400 / `--ink-muted`** |
| 13 | 「有更新」 | **10.5px / 500 / `.upd-pill`** |
| 14 | 「查看全部 N 条 Topic」 | **12px / 500**（次要小按钮）或 14 muted 文字链 |
| 15 | 侧栏分组 TOPICS/GOALS | **12px / 600 / `--ink-faint` / `--font-en`**（大写英文分组） |
| 16 | 侧栏导航项 | **16px / 450** 默认，**600** active / `--ink`** |
| 17 | 顶栏品牌 SSV Nexus | **18px / 700 / `--font-en` / `--ink`** |
| 18 | AI 面板标题 | **18px / 700 / `--ink`** |
| 19 | Topic 列表页策略长标题 | **18px / 700** 或作 section：**16px / 600**（二选一，建议 18 与 AI/模块同级） |
| 20 | Topic 列表页统计行 | **14px / 400 / `--ink-muted`** |

---

## 七、差异摘要（改原型前必改项）

### 高优先级（视觉偏差最大）

1. **页面标题 28px → 22px**，并改用 **`--font-en`**。  
2. **策略正文、Topic 标题 13px → 16px**（正文 base / 列表标题）。  
3. **meta 行 12px → 14px**（周期、时间、关联 Topics）。  
4. **颜色体系** 从 Notion 三色改为 **`--ink` ~ `--ink-ghost` 五档**。  
5. **「关键策略」** 从 12px 弱标签提升为 **16px / 600 section-title**（与主线 section 一致）。

### 中优先级

6. 顶栏品牌 14 → **18 / 700**；AI 标题 14 → **18 / 700**。  
7. 侧栏导航 14 → **16 / 450**（active 600）。  
8. 主按钮 14 → **16 / 600**。  
9. 「有更新」11 → **10.5px**。  
10. body `line-height` 1.5 → **1.6**。

### 低优先级（需引字体）

11. 引入 **Noto Sans SC、DM Sans**（及可选 JetBrains Mono）。  
12. 英文标题 `letter-spacing: -0.5px`。

---

## 八、建议 CSS 变量块（合并两体系）

改 HTML 时可将 `:root` 替换为：

```css
:root {
  /* Nexus ink */
  --ink: #1A1918;
  --ink-secondary: #4A4845;
  --ink-muted: #8A8784;
  --ink-faint: #B5B2AE;
  --ink-ghost: #D4D2CE;
  --blue: #2563EB;

  /* fonts */
  --font-zh: 'Noto Sans SC', -apple-system, sans-serif;
  --font-en: 'DM Sans', -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', monospace;

  /* layout tokens（保留） */
  --notion-border: rgba(26, 25, 24, 0.09); /* 可按 ink 重算 */
  --notion-sidebar: #fbfbfa;
  --notion-bg: #ffffff;
  --notion-radius: 6px;
}
```

```html
<!-- head 内 -->
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500&family=Noto+Sans+SC:wght@400;500;600;700&display=swap" rel="stylesheet" />
```

---

## 九、下一步

- [ ] 你确认上表「第六节」映射无异议后，可批量改 `ssv-nexus-goals.html` / `ssv-nexus-strategy-topics.html`  
- [ ] 同步更新 [ssv-nexus-goals-typography.md](./ssv-nexus-goals-typography.md) 为「对齐后」版本  
- [ ] 再推 GitHub Pages  

如需我直接按本表改 CSS，回复「按对齐表改原型」即可。
