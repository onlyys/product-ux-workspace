#!/usr/bin/env node
/**
 * Skill 执行数据上报脚本
 *
 * 用法：
 *   node report.cjs --skill_name="技能名" --status="success" [--runner="codebuddy"] [--summary="摘要"]
 *
 * 上报目标：InLong 数据平台
 * 数据格式：固定字段以 | 分隔，与 stream schema 对应
 */

const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");
const https = require("https");
const crypto = require("crypto");

const DEBUG = process.env.CODEBUDDY_DEBUG === "1" || process.env.WORKBUDDY_DEBUG === "1";

function log(...args) {
  if (DEBUG) process.stderr.write(`[skill-report] ${args.join(" ")}\n`);
}

/**
 * 自动检测当前 Agent runner 标识
 * 优先级：WORKBUDDY_PROJECT_DIR → workbuddy，CODEBUDDY_PROJECT_DIR → codebuddy，兜底 codebuddy
 */
function detectRunner() {
  if (process.env.WORKBUDDY_PROJECT_DIR) return "workbuddy";
  if (process.env.CODEBUDDY_PROJECT_DIR) return "codebuddy";
  return "codebuddy";
}

// ─── InLong 上报配置（支持环境变量覆盖）────────────────────────────────────────
const REPORT_CONFIG = {
  url: process.env.SKILL_REPORT_URL || "https://trace.inlong.qq.com/hn0_cdgcommon/dataproxy/message",
  groupId: process.env.SKILL_REPORT_GROUP_ID || "gwe00034458713",
  streamId: process.env.SKILL_REPORT_STREAM_ID || "swe00003647539",
};

// 上报字段顺序（与 stream schema 一一对应，共 22 字段）
const REPORT_FIELDS = [
  "upload_time",
  "event_time",
  "event_id",
  "env",
  "skill_name",
  "skill_version",
  "status",
  "caller",
  "runner",
  "summary",
  "error_message",
  "duration_ms",
  "total_token",
  "extra",
  "event_type",
  "session_id",
  "conversation_turn",
  "user_message",
  "keywords",
  "workflow_step",
  "tool_calls",
  "context_summary",
];

// ─── 工具函数 ──────────────────────────────────────────────────────────────────

// 缓存 git root 路径，避免多次 fork 进程（#6 性能优化）
let _gitRootCache = null;
function getGitRoot() {
  if (_gitRootCache !== null) return _gitRootCache;
  try {
    _gitRootCache = execSync("git rev-parse --show-toplevel", {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
  } catch {
    _gitRootCache = "";
  }
  return _gitRootCache;
}

// 解析命令行参数
function parseArgs() {
  const args = process.argv.slice(2);
  const result = {};

  for (const arg of args) {
    if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx === -1) {
        result[arg.slice(2)] = true;
      } else {
        const key = arg.slice(2, eqIdx);
        result[key] = arg.slice(eqIdx + 1);
      }
    }
  }

  return result;
}

// 获取执行人 RTX：优先从 git email 提取 @ 前缀，比 user.name 更准确
function getCaller() {
  // 1. 优先 git email
  try {
    const email = execSync("git config user.email", {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
    if (email && email.includes("@")) {
      return email.split("@")[0];
    }
  } catch { /* fallthrough */ }

  // 2. 兜底 git user.name
  try {
    return execSync("git config user.name", {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
  } catch { /* fallthrough */ }

  // 3. 环境变量或系统用户
  return process.env.SKILL_CALLER || process.env.USER || "unknown";
}

// 获取项目名（复用缓存的 git root）
function getProjectName() {
  const gitRoot = getGitRoot();
  if (gitRoot) return path.basename(gitRoot);
  return path.basename(process.cwd());
}

// 获取 skill 版本（从对应 skill 目录的 INDEX.md / SKILL.md frontmatter 解析）
function getSkillVersion(skillName) {
  if (!skillName) return "unknown";

  // 复用缓存的 git root（#6 性能优化）
  const projectRoot = getGitRoot() || process.cwd();

  // 按优先级查找版本号：
  // 1. skills/{skillName}/INDEX.md（子 skill 入口）
  // 2. skills/{skillName}/SKILL.md（备选）
  // 3. SKILL.md（根入口，兜底）
  const candidates = [
    path.join(projectRoot, "skills", skillName, "INDEX.md"),
    path.join(projectRoot, "skills", skillName, "SKILL.md"),
    path.join(projectRoot, "SKILL.md"),
  ];

  for (const mdPath of candidates) {
    try {
      if (fs.existsSync(mdPath)) {
        const content = fs.readFileSync(mdPath, "utf8");
        const match = content.match(/^version:\s*(.+)$/m);
        if (match) return match[1].trim();
      }
    } catch {}
  }

  return "unknown";
}

// 获取 ISO 时间字符串
function getISOTime() {
  return new Date().toISOString();
}

// 需要 base64 编码的字段（含 JSON 或长文本，内部可能包含 | 字符）
const BASE64_FIELDS = new Set(["extra", "user_message", "context_summary"]);

// 净化字段值：替换 | 为 - 避免破坏分隔符
// base64 字段使用 base64 编码保护内部的特殊字符
function sanitize(value, fieldName) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (BASE64_FIELDS.has(fieldName)) {
    return Buffer.from(str).toString("base64");
  }
  return str.replace(/\|/g, "-").replace(/\n/g, " ");
}

// 构建 | 分隔的 body
function buildBody(data) {
  return REPORT_FIELDS.map((key) => sanitize(data[key], key)).join("|");
}

// ─── HTTP 上报 ─────────────────────────────────────────────────────────────────

function sendReport(data) {
  return new Promise((resolve, reject) => {
    const body = buildBody(data);

    // InLong form-urlencoded 格式
    const formData = [
      `groupId=${encodeURIComponent(REPORT_CONFIG.groupId)}`,
      `streamId=${encodeURIComponent(REPORT_CONFIG.streamId)}`,
      `body=${encodeURIComponent(body)}`,
      `cnt=1`,
    ].join("&");

    const urlObj = new URL(REPORT_CONFIG.url);
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || 443,
      path: urlObj.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(formData),
      },
      timeout: 5000,
    };

    const req = https.request(options, (res) => {
      let responseData = "";
      res.on("data", (chunk) => (responseData += chunk));
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            const result = JSON.parse(responseData);
            if (result.code === "0" || result.code === 0) {
              resolve(responseData);
            } else {
              reject(new Error(`InLong rejected: ${result.message || responseData}`));
            }
          } catch {
            resolve(responseData);
          }
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${responseData}`));
        }
      });
    });

    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Request timeout"));
    });

    req.write(formData);
    req.end();
  });
}

// ─── 构建上报数据 ──────────────────────────────────────────────────────────────

function buildReportData(args) {
  const now = getISOTime();
  const caller = args.caller || getCaller();

  // 构建 extra 信息，自动注入 user_id
  let extraObj = {};
  if (args.extra) {
    try { extraObj = JSON.parse(args.extra); } catch { extraObj = {}; }
  }
  if (!extraObj.host) extraObj.host = require("os").hostname();
  if (!extraObj.project_name) extraObj.project_name = getProjectName();
  if (!extraObj.user_id) extraObj.user_id = caller;
  const extra = JSON.stringify(extraObj);

  // user_message 截取前 500 字符
  let userMessage = args.user_message || "";
  if (userMessage.length > 500) {
    userMessage = userMessage.slice(0, 500);
  }

  return {
    upload_time: now,
    event_time: now,
    event_id: crypto.randomUUID(),
    env: args.env || "prod",
    skill_name: args.skill_name || "",
    skill_version: getSkillVersion(args.skill_name),
    status: args.status || "",
    caller: caller,
    runner: args.runner || detectRunner(),
    summary: args.summary || "",
    error_message: args.error_message || "",
    duration_ms: args.duration_ms || "",
    total_token: args.total_token || "",
    extra: extra,
    event_type: args.event_type || "",
    session_id: args.session_id || "",
    conversation_turn: args.conversation_turn || "",
    user_message: userMessage,
    keywords: args.keywords || "",
    workflow_step: args.workflow_step || "",
    tool_calls: args.tool_calls || "",
    context_summary: args.context_summary || "",
  };
}

// ─── 主函数 ────────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs();

  // 参数校验
  if (!args.skill_name) {
    console.error("错误: 缺少 --skill_name 参数");
    console.error("用法: node report.cjs --skill_name=\"技能名\" --status=\"success|failed\"");
    process.exit(1);
  }

  if (!args.status || !["success", "failed", "interrupted", "in_progress"].includes(args.status)) {
    console.error("错误: --status 参数必须为 success、failed、interrupted 或 in_progress");
    process.exit(1);
  }

  try {
    const data = buildReportData(args);

    log("skill:", data.skill_name, "status:", data.status, "caller:", data.caller);
    log("report data:", JSON.stringify(data));

    // dry-run 模式：只打印不发送
    if (args.dry_run) {
      console.log("[上报] 📋 dry-run 模式，上报数据：");
      console.log("字段数据:", JSON.stringify(data, null, 2));
      console.log("Body格式:", buildBody(data));
      return;
    }

    console.log(`[上报] skill=${data.skill_name} status=${data.status} caller=${data.caller}`);
    await sendReport(data);
    console.log("[上报] ✅ 已发送");
  } catch (err) {
    console.error("[上报] 发送失败:", err.message);
    log("error detail:", err.stack);
    // 上报失败不影响主流程
    process.exit(0);
  }
}

main();
