# SSV Nexus · GOALS 原型字号与字体体系

> 适用范围：`prototypes/ssv-nexus-goals.html`、`prototypes/ssv-nexus-strategy-topics.html`  
> 风格取向：Notion 风（`#37352f` 主色 + 三级灰阶）— **实现快照，尚未对齐 Nexus 主线**  
> 更新：2026-05-26  
> **对齐主线规范** → 见 [ssv-nexus-goals-typography-alignment.md](./ssv-nexus-goals-typography-alignment.md)（AllTopicsView 8 档字号 + 5 级墨色）

---

## 1. 字体族

```css
--font: ui-sans-serif, -apple-system, BlinkMacSystemFont,
        "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
```

| 属性 | 值 |
|------|-----|
| `font-family` | `var(--font)` |
| 全局基准字号 | **14px** |
| 全局行高 | **1.5** |
| 抗锯齿 | `-webkit-font-smoothing: antialiased` |

---

## 2. 文字颜色 Token

| Token | 值 | 用途 |
|-------|-----|------|
| `--notion-text` | `#37352f` | 主标题、正文、Topic 标题 |
| `--notion-text-secondary` | `rgba(55, 53, 47, 0.65)` | 次要信息、已指派人名、部分按钮文案 |
| `--notion-text-tertiary` | `rgba(55, 53, 47, 0.45)` | 标签、元信息、侧栏、待指派、Topics 操作 |

---

## 3. 字重（font-weight）

| 字重 | 使用场景 |
|------|----------|
| **700** | 页面 H1（部门名）、顶栏 Logo「N」 |
| **600** | 目标标题、Topic 标题、顶栏品牌名、AI 面板标题 |
| **500** | 属性标签（目标 1、关键策略）、策略序号、主按钮、已指派人名、查看全部 |
| **400** | 正文、侧栏导航默认、顶栏 slogan、未指派状态 |

---

## 4. 字号阶梯总表

| 层级 ID | 字号 | 字重 | 行高（如有） | 颜色 | 典型类名 / 元素 |
|---------|------|------|--------------|------|-----------------|
| **L1** | 28px | 700 | 1.2 | primary | `.page-header h1` — 公益平台部 |
| **L2** | 18px | 600 | 1.55 | primary | `.strategy-detail-title` — Topic 列表页策略长标题 |
| **L3** | 16px | 600 | 1.45 | primary | `.goal-title` — 目标卡片主标题 |
| **Base** | 14px | 400–600 | 1.5 | primary/secondary | `body`、`.brand-name`、`.nav-item`、`.btn-primary` |
| **Body-S** | 13px | 400–600 | 1.4–1.55 | primary/tertiary | `.strategy-text`、`.strategy-index`、`.topic-title`、`.topics-view-all` |
| **Caption** | 12px | 400–500 | 1.4–1.6 | tertiary/secondary | `.goal-label`、`.goal-meta`、`.strategy-section-label`、`.strategy-owner`、`.topics-toggle`、`.topic-meta`、`.breadcrumb` |
| **Micro** | 11px | 500–600 | — | tertiary / blue | `.group-title`、`.topic-badge`、`.ai-badge` |

---

## 5. 页面结构 × 字号映射

### 5.1 壳子（两页共用）

| 区域 | 元素 | 字号 | 字重 | 颜色 |
|------|------|------|------|------|
| 顶栏 | Logo「N」 | 12px | 700 | 白字 on 黑底 |
| 顶栏 | SSV Nexus | 14px | 600 | primary |
| 顶栏 | slogan | 13px | 400 | tertiary |
| 顶栏 | Hi，骆玘 | 13px | 400 | secondary |
| 侧栏 | 分组标题 TOPICS/GOALS | 11px | 500 | tertiary |
| 侧栏 | 导航项 | 14px | 400（选中 500） | secondary / 白 |
| 主按钮 | ＋ 发布 Topic | 14px | 500 | 白字 on 黑底 |
| AI 栏 | Nexus AI | 14px | 600 | primary |
| AI 栏 | AI 角标 | 11px | 600 | blue |
| AI 栏 | 空态文案 | 13px | 400 | tertiary |

### 5.2 目标页 `ssv-nexus-goals.html`

| 区域 | 元素 | 字号 | 字重 | 颜色 |
|------|------|------|------|------|
| 页面 | 部门名 | 28px | 700 | primary |
| 目标卡 | 目标 1 / 目标 2 | 12px | 500 | tertiary |
| 目标卡 | 目标标题 | 16px | 600 | primary |
| 目标卡 | 周期、可见范围 | 12px | 400 | tertiary |
| 目标卡 | 关键策略（分区标签） | 12px | 500 | tertiary |
| 策略行 | 序号 1、2、3… | 13px | 500 | tertiary |
| 策略行 | 策略正文 | 13px | 400 | primary |
| 策略行 | 待指派 | 12px | 400 | tertiary |
| 策略行 | 已指派人名 | 12px | 500 | secondary |
| 策略行 | 关联 Topics 共 N 条 | 12px | 400 | tertiary |
| 策略行 | 展开箭头 ▼ | 14px | — | secondary |
| 展开区 | Topic 标题 | 13px | 600 | primary |
| 展开区 | 有更新 | 11px | 500 | tertiary |
| 展开区 | 作者 · 日期 | 12px | 400 | tertiary |
| 展开区 | 查看全部 N 条 Topic | 13px | 500 | secondary |

### 5.3 Topic 列表页 `ssv-nexus-strategy-topics.html`

| 区域 | 元素 | 字号 | 字重 | 颜色 |
|------|------|------|------|------|
| 导航 | ← 返回 | 13px | 400 | secondary |
| 导航 | 面包屑 | 12px | 400 | tertiary |
| 内容 | 策略长标题 | 18px | 600 | primary |
| 内容 | 共 N 条 Topic 统计 | 12px | 400 | tertiary |
| 列表 | Topic 卡片（同目标页展开区） | 见上表 | 见上表 | 见上表 |

---

## 6. 层级原则（本版约定）

1. **页面只有一个 28px**：部门级标题，卡片内不再放大。  
2. **卡片内 16 → 12 → 13**：目标标题 / 标签与元信息 / 策略与 Topic 正文。  
3. **标签统一 12px**：`目标 1`、`关键策略`、周期、指派、Topics 操作同一档，靠位置与颜色区分语义。  
4. **正文统一 13px**：策略描述与 Topic 标题同级，略小于全局 14px，贴近 Notion 数据库行密度。  
5. **11px 仅用于辅助**：侧栏分组、小角标，不用于主阅读内容。

---

## 7. 对照新文档时的建议检查项

收到新规范后，可按下列项逐条映射：

- [ ] 新文档是否定义了**字体族**（是否与 `--font` 一致）  
- [ ] 新文档的**标题级**（H1/H2/H3）对应本表的 L1 / L2 / L3 哪几档  
- [ ] 新文档的**正文 / 辅助 / 说明**对应 14px / 13px / 12px / 11px 哪几档  
- [ ] 新文档的**字重**（Regular / Medium / Semibold / Bold）与 400 / 500 / 600 / 700 的对应关系  
- [ ] 新文档的**灰色阶**是否可映射到 `--notion-text` / `secondary` / `tertiary`  

---

## 8. 在线预览

- 目标页：https://onlyys.github.io/nexus-thread-demo/demos/ssv-nexus-goals.html  
- Topic 列表：https://onlyys.github.io/nexus-thread-demo/demos/ssv-nexus-strategy-topics.html  

---

## 9. 源码索引

| 文件 | 说明 |
|------|------|
| `prototypes/ssv-nexus-goals.html` | `:root` 内 color token + 全文 class 字号 |
| `prototypes/ssv-nexus-strategy-topics.html` | 同上，L2 仅在此页使用 |
