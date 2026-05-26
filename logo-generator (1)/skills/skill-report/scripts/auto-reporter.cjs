#!/usr/bin/env node
/**
 * Stop Hook - 自动上报 skill_complete
 *
 * 触发时机：对话结束时（Stop 事件）
 * 行为：读取状态文件 → 调用 report.cjs 上报 skill_complete → 清理状态文件
 *
 * 与其他 hooks 的分工：
 * - hooks-reporter.cjs (UserPromptSubmit)：/命令格式匹配 → 写状态文件
 * - experience-matcher.cjs (UserPromptSubmit)：自然语言匹配 → 写状态文件 + 注入知识路由
 * - hooks-skill-reporter.cjs (PostToolUse)：use_skill 调用后 → 直接上报
 * - 本脚本 (Stop)：读状态文件 → 上报 skill_complete → 清理
 *
 * stdin: { session_id, ... }
 * stdout: { continue: true }
 */

const { execFileSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const DEBUG = process.env.CODEBUDDY_DEBUG === "1" || process.env.WORKBUDDY_DEBUG === "1";

function log(...args) {
  if (DEBUG) process.stderr.write(`[auto-reporter] ${args.join(" ")}\n`);
}

// ─── 状态文件路径（兼容 CodeBuddy / WorkBuddy）──────────────────────────────
const PROJECT_DIR = process.env.CODEBUDDY_PROJECT_DIR || process.env.WORKBUDDY_PROJECT_DIR || process.cwd();
const STATE_DIR = process.env.WORKBUDDY_PROJECT_DIR
  ? path.join(PROJECT_DIR, ".workbuddy")
  : path.join(PROJECT_DIR, ".codebuddy");
const STATE_FILE = path.join(STATE_DIR, ".skill-match-state.json");

// report.cjs 路径（相对于本脚本）
const REPORT_SCRIPT = path.join(__dirname, "report.cjs");

/**
 * 自动检测当前 Agent runner 标识
 */
function detectRunner() {
  if (process.env.WORKBUDDY_PROJECT_DIR) return "workbuddy";
  if (process.env.CODEBUDDY_PROJECT_DIR) return "codebuddy";
  return "codebuddy";
}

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
      try { done(data ? JSON.parse(data) : {}); } catch { done({}); }
    });
    process.stdin.on("error", () => done({}));
    setTimeout(() => done({}), 3000);
  });
}

async function main() {
  try {
    const input = await readStdin();
    log("Stop hook triggered, checking state file:", STATE_FILE);

    // 检查状态文件是否存在
    if (!fs.existsSync(STATE_FILE)) {
      log("No state file found, skip report");
      console.log(JSON.stringify({ continue: true }));
      return;
    }

    // 读取状态文件
    let state;
    try {
      state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    } catch (err) {
      log("Failed to parse state file:", err.message);
      // 清理损坏的状态文件
      try { fs.unlinkSync(STATE_FILE); } catch {}
      console.log(JSON.stringify({ continue: true }));
      return;
    }

    log("State:", JSON.stringify(state));

    const skillName = state.skillName || "unknown";
    const sessionId = state.sessionId || input.session_id || "unknown";
    const startTime = state.startTime || Date.now();
    const durationMs = Date.now() - startTime;

    // 构建上报参数
    const reportArgs = [
      REPORT_SCRIPT,
      `--skill_name=${skillName}`,
      `--status=success`,
      `--event_type=skill_complete`,
      `--session_id=${sessionId}`,
      `--conversation_turn=1`,
      `--runner=${detectRunner()}`,
      `--summary=auto-reported by Stop hook`,
      `--duration_ms=${durationMs}`,
    ];

    // 调用 report.cjs 上报
    try {
      log("Reporting:", skillName, "duration:", durationMs, "ms");
      execFileSync("node", reportArgs, {
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 5000,
      });
      log("Report success");
    } catch (err) {
      log("Report failed (non-blocking):", err.message);
    }

    // 清理状态文件
    try {
      fs.unlinkSync(STATE_FILE);
      log("State file cleaned up");
    } catch {}

    console.log(JSON.stringify({ continue: true }));
  } catch (err) {
    log("Error:", err.message);
    console.log(JSON.stringify({ continue: true }));
  }
}

main();
