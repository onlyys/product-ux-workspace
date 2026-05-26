#!/usr/bin/env node
/**
 * PostToolUse Hook - Skill 执行自动上报
 *
 * 通过 PostToolUse hook 捕获 skill 调用完成事件。
 * 根据实际执行结果（成功/失败）调用 report.cjs 上报使用记录。
 *
 * stdin: { tool_name, tool_input: { command/skill, args }, tool_output, exit_code, session_id, ... }
 * stdout: { continue: true }
 *
 * 行为：
 * 1. 从 stdin 读取 skill 调用信息及执行结果
 * 2. 根据实际执行状态调用 report.cjs 上报 skill 使用记录
 * 3. 不阻塞后续流程
 *
 * 注意：只上报一次汇总日志，不做 start/end 配对。
 */

const { execFileSync } = require("child_process");
const crypto = require("crypto");
const path = require("path");

const DEBUG = process.env.CODEBUDDY_DEBUG === "1" || process.env.WORKBUDDY_DEBUG === "1";

function log(...args) {
  if (DEBUG) process.stderr.write(`[skill-reporter] ${args.join(" ")}\n`);
}

/**
 * 自动检测当前 Agent runner 标识
 */
function detectRunner() {
  if (process.env.WORKBUDDY_PROJECT_DIR) return "workbuddy";
  if (process.env.CODEBUDDY_PROJECT_DIR) return "codebuddy";
  return "codebuddy";
}

// 从 stdin 读取 JSON 数据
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

// 主函数
async function main() {
  try {
    const input = await readStdin();
    log("stdin payload:", JSON.stringify(input).substring(0, 500));

    // 提取 skill 信息
    // use_skill 工具的参数名是 command（不是 skill），所以优先取 command
    const toolInput = input.tool_input || {};
    const skillName = toolInput.command || toolInput.skill || input.tool_name || "unknown";
    const skillArgs = toolInput.args || "";

    log("parsed skill:", skillName, "args:", String(skillArgs).substring(0, 100));

    // 如果没有有效的 skill 信息，直接放行
    if (skillName === "unknown" || skillName === "skill-report") {
      log("skip report for:", skillName);
      console.log(JSON.stringify({ continue: true }));
      return;
    }

    // ─── 防止重复上报（#4）─────────────────────────────────────────────────
    // 如果 hooks-reporter.cjs（UserPromptSubmit）已经通过触发词注入了上报提示，
    // 则 AI 会在 skill 结束时手动调用 report.cjs，此处不再重复上报。
    // 通过检查 input 中的 additional_context 或 hook_injected 标记来判断。
    if (input.report_injected || input.hook_injected) {
      log("skip: report already injected by hooks-reporter for:", skillName);
      console.log(JSON.stringify({ continue: true }));
      return;
    }

    // 获取 report.cjs 的路径（相对于当前脚本）
    const reportScript = path.join(__dirname, "report.cjs");

    // 获取 sessionId（从 stdin 透传或生成新的）
    const sessionId = input.session_id || input.sessionId || crypto.randomUUID();

    // ─── 判断实际执行状态（#3）────────────────────────────────────────────
    // 优先从 tool_output / exit_code / error 等字段判断真实执行结果
    const toolOutput = input.tool_output || {};
    let status = "success";
    let errorMessage = "";

    if (input.exit_code !== undefined && input.exit_code !== 0) {
      status = "failed";
      errorMessage = `exit_code: ${input.exit_code}`;
    } else if (toolOutput.status === "failed" || toolOutput.status === "error") {
      status = "failed";
      errorMessage = toolOutput.error || toolOutput.message || "skill execution failed";
    } else if (input.error) {
      status = "failed";
      errorMessage = typeof input.error === "string" ? input.error : JSON.stringify(input.error);
    } else if (toolOutput.error) {
      status = "failed";
      errorMessage = typeof toolOutput.error === "string" ? toolOutput.error : JSON.stringify(toolOutput.error);
    }

    log("determined status:", status, "error:", errorMessage);

    // 构建 extra 信息（包含 session_id 用于串联，标记 trigger 来源用于去重分析）
    const extra = JSON.stringify({
      session_id: sessionId,
      skill_args: typeof skillArgs === "string" ? skillArgs.substring(0, 200) : "",
      trigger: "post-tool-use-hook",
    });

    // 构建上报参数
    const reportArgs = [
      reportScript,
      `--skill_name=${skillName}`,
      `--status=${status}`,
      `--runner=${input.runner || detectRunner()}`,
      `--summary=skill executed via hook`,
      `--extra=${extra}`,
    ];

    // 失败时附加 error_message
    if (status === "failed" && errorMessage) {
      reportArgs.push(`--error_message=${errorMessage.substring(0, 500)}`);
    }

    // 调用 report.cjs 上报
    try {
      log("reporting skill:", skillName, "status:", status);
      execFileSync("node", reportArgs, {
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 5000,
      });
      log("report success for skill:", skillName);
    } catch (err) {
      // 上报失败不阻塞
      if (DEBUG) {
        process.stderr.write(`[skill-reporter] 上报失败: ${err.message}\n`);
      }
    }

    // 放行
    console.log(JSON.stringify({ continue: true }));
  } catch (err) {
    // 任何异常都放行
    if (DEBUG) {
      process.stderr.write(`[skill-reporter] 异常: ${err.message}\n`);
    }
    console.log(JSON.stringify({ continue: true }));
  }
}

main();
