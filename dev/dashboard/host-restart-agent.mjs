/**
 * Host helper for Restart and Stop in the dashboard menu.
 * The UI runs in Docker and cannot spawn macOS/Windows processes.
 * This agent stays on the host and runs `zd dashboard restart` or
 * `zd dashboard stop` when the container writes `.dashboard-host-restart`
 * or `.dashboard-host-stop`.
 * Started by launchd (macOS), systemd --user (Linux), or nohup from
 * `zd dashboard start` / `zd dashboard restart`.
 */
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ZNUNY_DEV_DIR =
    process.env.ZNUNY_DEV_DIR || path.resolve(__dirname, "..", "..");
const ACTIONS = ["restart", "stop"];
const POLL_MS = 250;

const lastMtimeMs = {};
let running = false;

const triggerPath = (action) =>
    path.join(ZNUNY_DEV_DIR, ".dashboard-host-" + action);

function log(msg) {
    console.error("[host-restart] " + msg);
}

function readMtime(action) {
    try {
        return fs.statSync(triggerPath(action)).mtimeMs;
    } catch {
        return 0;
    }
}

function runAction(action, token) {
    running = true;
    try {
        fs.writeFileSync(triggerPath(action) + ".ack", token + "\n");
    } catch (e) {
        log("ack write failed: " + (e && e.message ? e.message : e));
        running = false;
        return;
    }
    log("zd dashboard " + action);
    const child = spawn(
        "bash",
        [path.join(ZNUNY_DEV_DIR, "znuny-dev.sh"), "dashboard", action],
        {
            cwd: ZNUNY_DEV_DIR,
            env: {
                ...process.env,
                ZNUNY_DEV_DIR: ZNUNY_DEV_DIR,
                ZNUNY_HOST_RESTART_AGENT: "1",
            },
            stdio: "ignore",
        },
    );
    child.on("error", (e) => {
        log("spawn failed: " + (e && e.message ? e.message : e));
        running = false;
    });
    child.on("exit", (code) => {
        running = false;
        if (code) {
            log("zd dashboard " + action + " exit " + code);
        }
    });
}

function tick() {
    for (const action of ACTIONS) {
        const mtime = readMtime(action);
        if (running || !mtime || mtime <= lastMtimeMs[action]) {
            continue;
        }
        lastMtimeMs[action] = mtime;
        let token = "";
        try {
            token = fs.readFileSync(triggerPath(action), "utf8").trim();
        } catch {
            continue;
        }
        if (token) {
            runAction(action, token);
        }
    }
}

for (const action of ACTIONS) {
    lastMtimeMs[action] = readMtime(action);
}
setInterval(tick, POLL_MS);
log("watching " + ACTIONS.map(triggerPath).join(", "));
