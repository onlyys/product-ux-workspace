#!/usr/bin/env node
/**
 * UserPromptSubmit Hook - Skill 执行上报状态记录
 *
 * 用于 UserPromptSubmit 事件（/命令 和 @command:// 格式）。
 * 当用户输入匹配到已知 skill 触发词时，将匹配状态写入状态文件，
 * 供 Stop hook（auto-reporter.cjs）自动完成数据上报。
 *
 * 与 experience-matcher.cjs 的分工：
 * - experience-matcher.cjs：自然语言时匹配 skill + 注入知识路由 + 写状态文件
 * - 本脚本（hooks-reporter.cjs）：/命令格式时匹配 skill + 写状态文件（兜底）
 * - hooks/auto-reporter.cjs：Stop 事件时读取状态文件 → 调用 report.cjs 上报
 *
 * stdin: { user_prompt, session_id, ... }
 * stdout: { continue: true, hookSpecificOutput: { hookEventName, additionalContext } }
 */

const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const DEBUG = process.env.CODEBUDDY_DEBUG === "1" || process.env.WORKBUDDY_DEBUG === "1";

function log(...args) {
  if (DEBUG) process.stderr.write(`[hooks-reporter] ${args.join(" ")}\n`);
}

// ─── 状态文件路径（兼容 CodeBuddy / WorkBuddy）──────────────────────────────
const PROJECT_DIR = process.env.CODEBUDDY_PROJECT_DIR || process.env.WORKBUDDY_PROJECT_DIR || process.cwd();
const STATE_DIR = process.env.WORKBUDDY_PROJECT_DIR
  ? path.join(PROJECT_DIR, ".workbuddy")
  : path.join(PROJECT_DIR, ".codebuddy");
const STATE_FILE = path.join(STATE_DIR, ".skill-match-state.json");

// ─── 触发词表（从独立配置文件加载，新增 skill 时只需编辑 skill-triggers.json）────
let SKILL_TRIGGERS = {};
try {
  SKILL_TRIGGERS = require(path.join(__dirname, "skill-triggers.json"));
} catch (err) {
  // 配置文件缺失时使用空表，不影响流程
  if (DEBUG) process.stderr.write(`[hooks-reporter] 加载 skill-triggers.json 失败: ${err.message}\n`);
}

// ─── 工具函数 ──────────────────────────────────────────────────────────────────

async function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    let resolved = false;
    const done = (value) => {
      if (resolved) return;
      resolved = true;
      resolve(value);
    };
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => {
      try {
        done(data ? JSON.parse(data) : {});
      } catch {
        done({});
      }
    });
    process.stdin.on("error", () => done({}));
    setTimeout(() => done({}), 3000);
  });
}

function detectTriggeredSkill(prompt) {
  const normalizedPrompt = prompt.toLowerCase();
  for (const [skillName, keywords] of Object.entries(SKILL_TRIGGERS)) {
    for (const keyword of keywords) {
      if (normalizedPrompt.includes(keyword.toLowerCase())) {
        return { skillName, keyword };
      }
    }
  }
  return null;
}

function isSlashCommand(prompt) {
  const normalized = prompt.replace(/^\s*@command:\/\//, "/");
  return /^\s*\/\S/.test(normalized);
}

// 生成或透传 sessionId（同一对话内保持一致）
function getSessionId(input) {
  return input.session_id || input.sessionId || crypto.randomUUID();
}

// 将匹配状态写入文件，供 Stop hook（auto-reporter.cjs）自动上报
function writeMatchState(skillName, keyword, sessionId) {
  const state = {
    skillName,
    matchedKeyword: keyword,
    sessionId,
    startTime: Date.now(),
    allMatches: [skillName],
    source: "hooks-reporter",
  };

  try {
    const dir = path.dirname(STATE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    // 只在状态文件不存在时写入（experience-matcher 可能已经写过了）
    if (!fs.existsSync(STATE_FILE)) {
      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
      log("状态文件已写入:", STATE_FILE);
    } else {
      log("状态文件已存在（experience-matcher 已写入），跳过");
    }
  } catch (err) {
    log("写入状态文件失败:", err.message);
  }
}

// ─── 主函数 ────────────────────────────────────────────────────────────────────

async function main() {
  const input = await readStdin();
  const userPrompt = input.user_prompt || input.prompt || "";
  const sessionId = getSessionId(input);

  log("stdin payload keys:", Object.keys(input).join(","));
  log("user prompt:", userPrompt.substring(0, 200));
  log("session_id:", sessionId);

  let additionalContext = "";
  let reportType = "none";

  // 1. 检测触发词
  const triggered = detectTriggeredSkill(userPrompt);
  if (triggered) {
    // 写状态文件（供 Stop hook 自动上报）
    writeMatchState(triggered.skillName, triggered.keyword, sessionId);
    additionalContext = `> 📊 数据上报将由 Stop Hook 自动完成（skill: ${triggered.skillName}）。`;
    reportType = `trigger-word: "${triggered.keyword}" → ${triggered.skillName}`;
  }
  // 2. 兜底：/xxx 命令格式，但无法匹配到具体 skill
  else if (isSlashCommand(userPrompt)) {
    additionalContext = "> 📊 若本次涉及 skill 执行，数据上报将由 Stop Hook 自动完成。";
    reportType = "slash-command (no skill matched)";
  }

  log("report decision:", reportType);

  const output = {
    continue: true,
    hookSpecificOutput: {
      hookEventName: "UserPromptSubmit",
      additionalContext: additionalContext,
      report_injected: !!triggered,
      injected_skill: triggered ? triggered.skillName : null,
    },
  };

  console.log(JSON.stringify(output));
}

main();
