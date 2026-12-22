/**
 * Minimal static server: GET /api/status, GET /api/health, POST /api/zd,
 * POST /api/dashboard/restart, GET|POST /api/open-workspace, static UI.
 * POST /api/zd command "link" | "unlink" also accepts { packages: ["Name", ...] }
 * and runs `zd link|unlink <framework> <packages...> --only`.
 * "dbinstall" | "codeinstall" | "dbuninstall" | "codeuninstall" accept exactly one package name.
 * "rebuild" runs Maint::Config::Rebuild. "delete" clears cache and loader cache.
 */
import http from "http";
import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { buildDashboardIdeConfig, resolveIdeForOpen } from "./ide.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

/** Prefer Docker mount path; host may set ZNUNY_DEV_DIR to a macOS path that breaks inside the container. */
function getZnunyDevDir() {
    const mount = "/znuny-dev";
    try {
        fs.accessSync(path.join(mount, "dev/scripts/common.sh"), fs.constants.R_OK);
        return mount;
    } catch {
        return process.env.ZNUNY_DEV_DIR || path.join(__dirname, "..", "..");
    }
}

const ZNUNY_DEV_DIR = getZnunyDevDir();
/** Dashboard API: dev/scripts/instance/status-json.sh */
const DASHBOARD_STATUS_SCRIPT = path.join(
    ZNUNY_DEV_DIR,
    "dev/scripts/instance/status-json.sh",
);
const ZD_BODY_MAX = 16384;
/** Safe framework directory basename (matches typical frameworks/* names). */
const FRAMEWORK_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
/** Package directory under packages/ — same charset status.sh `_package_name_ok` allows. */
const PACKAGE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,179}$/;
const PACKAGE_LIST_MAX = 80;
const DEFAULT_DEV_TOOL_IDS = "Fred,ZnunyCodePolicy,module-tools";
const OPENER_PORT = Number(process.env.OPENER_PORT || 9998);
const OPENER_HOST = process.env.OPENER_HOST || "host.docker.internal";

/**
 * Registered dashboard commands: extend here for sync-indices, create, remove, etc.
 * Each value builds argv passed to instance.sh (no shell interpolation).
 */
const ZD_REGISTRY = {
    start: { buildArgv: (framework) => ["start", framework] },
    stop: { buildArgv: (framework) => ["stop", framework] },
    restart: { buildArgv: (framework) => ["restart", framework] },
    build: { buildArgv: (framework) => ["build", framework] },
    remove: { buildArgv: (framework) => ["remove", framework, "--force"] },
    "db-start": { buildArgv: (framework) => ["db-start", framework] },
    "db-stop": { buildArgv: (framework) => ["db-stop", framework] },
    "db-restart": { buildArgv: (framework) => ["db-restart", framework] },
    link: {
        packages: true,
        buildArgv: (framework, packages) => [
            "link",
            framework,
            ...packages,
            "--only",
        ],
    },
    unlink: {
        packages: true,
        buildArgv: (framework, packages) => [
            "unlink",
            framework,
            ...packages,
            "--only",
        ],
    },
    "link-tool": {
        tools: true,
        buildArgv: (framework, tools) => [
            "link-tool",
            framework,
            ...tools,
            "--only",
        ],
    },
    "unlink-tool": {
        tools: true,
        buildArgv: (framework, tools) => [
            "unlink-tool",
            framework,
            ...tools,
            "--only",
        ],
    },
    dbinstall: {
        packages: true,
        buildArgv: (framework, packages) => {
            if (packages.length !== 1) {
                throw new Error("dbinstall accepts one package");
            }
            return ["dbinstall", framework, packages[0]];
        },
    },
    codeinstall: {
        packages: true,
        buildArgv: (framework, packages) => {
            if (packages.length !== 1) {
                throw new Error("codeinstall accepts one package");
            }
            return ["codeinstall", framework, packages[0]];
        },
    },
    dbuninstall: {
        packages: true,
        buildArgv: (framework, packages) => {
            if (packages.length !== 1) {
                throw new Error("dbuninstall accepts one package");
            }
            return ["dbuninstall", framework, packages[0]];
        },
    },
    codeuninstall: {
        packages: true,
        buildArgv: (framework, packages) => {
            if (packages.length !== 1) {
                throw new Error("codeuninstall accepts one package");
            }
            return ["codeuninstall", framework, packages[0]];
        },
    },
    rebuild: { buildArgv: (framework) => ["rebuild", framework] },
    delete: { buildArgv: (framework) => ["delete", framework] },
    "service-start": { service: true },
    "service-stop": { service: true },
    "service-restart": { service: true },
};

/** Shared DB containers and per-instance DB containers, plus Selenium and Adminer. */
const SERVICE_NAME_RE =
    /^znuny-(mariadb|mysql|postgresql|oracle|selenium|adminer)$|^znuny-[a-z0-9][a-z0-9._-]{0,80}-(mariadb|mysql|postgresql|oracle)$/;

function jsonError(res, status, error, detail) {
    const payload = { error };
    if (detail) {
        payload.detail = detail;
    }
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(payload));
}

function runInstanceScript(argv, res) {
    const root = getZnunyDevDir();
    const scriptPath = path.join(root, "dev/scripts/instance.sh");
    const child = spawn("bash", [scriptPath, ...argv], {
        env: { ...process.env, ZNUNY_DEV_DIR: root },
        cwd: root,
        stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    let finished = false;
    function finish(fn) {
        if (finished) {
            return;
        }
        finished = true;
        fn();
    }
    child.stdout.on("data", (c) => {
        out += c;
    });
    child.stderr.on("data", (c) => {
        err += c;
    });
    child.on("error", (e) => {
        finish(function () {
            jsonError(
                res,
                500,
                "spawn failed",
                String(e && e.message ? e.message : e).slice(0, 500),
            );
        });
    });
    child.on("close", (code) => {
        finish(function () {
            const combined = (err + "\n" + out).trim();
            const detail = combined.slice(0, 8000);
            if (code !== 0) {
                jsonError(
                    res,
                    500,
                    "instance.sh failed",
                    detail || `exit ${code}`,
                );
                return;
            }
            res.writeHead(200, {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ ok: true }));
        });
    });
}

function getPackagesDir() {
    const candidates = ["/packages", path.join(getZnunyDevDir(), "..", "packages")];
    for (const dir of candidates) {
        try {
            fs.accessSync(dir, fs.constants.R_OK);
            return dir;
        } catch {
            /* next candidate */
        }
    }
    return null;
}

function parsePackageNames(body) {
    const raw = body && body.packages;
    if (!Array.isArray(raw) || raw.length === 0) {
        return { error: "packages must be a non-empty array" };
    }
    if (raw.length > PACKAGE_LIST_MAX) {
        return { error: "too many packages" };
    }
    const seen = new Set();
    const names = [];
    for (const item of raw) {
        if (typeof item !== "string" || !PACKAGE_NAME_RE.test(item)) {
            return { error: "invalid package name" };
        }
        if (seen.has(item)) {
            continue;
        }
        seen.add(item);
        names.push(item);
    }
    if (names.length === 0) {
        return { error: "packages must be a non-empty array" };
    }
    return { names };
}

function assertPackageDirectories(names) {
    const root = getPackagesDir();
    if (!root) {
        return "packages directory not found";
    }
    let rootReal;
    try {
        rootReal = fs.realpathSync(root);
    } catch {
        return "packages directory not found";
    }
    for (const name of names) {
        const dir = path.join(root, name);
        let stat;
        try {
            stat = fs.statSync(dir);
        } catch {
            return "package not found: " + name;
        }
        if (!stat.isDirectory()) {
            return "package is not a directory: " + name;
        }
        let real;
        try {
            real = fs.realpathSync(dir);
        } catch {
            return "package not found: " + name;
        }
        if (real !== rootReal && !real.startsWith(rootReal + path.sep)) {
            return "package path escapes packages directory";
        }
    }
    return null;
}

function getToolsDir() {
    const candidates = ["/tools", path.join(getZnunyDevDir(), "..", "tools")];
    for (const dir of candidates) {
        try {
            fs.accessSync(dir, fs.constants.R_OK);
            return dir;
        } catch {
            /* next candidate */
        }
    }
    return null;
}

function readEnvAssignment(filePath, key) {
    let raw;
    try {
        raw = fs.readFileSync(filePath, "utf8");
    } catch {
        return undefined;
    }
    const match = raw.match(new RegExp("^" + key + "=(.*)$", "m"));
    if (!match) {
        return undefined;
    }
    let value = match[1].trim();
    if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
    ) {
        value = value.slice(1, -1);
    }
    return value;
}

function configuredDevToolIdSet() {
    const root = getZnunyDevDir();
    const fromDot = readEnvAssignment(path.join(root, ".env"), "DEV_TOOL_IDS");
    const raw =
        fromDot !== undefined
            ? fromDot
            : process.env.DEV_TOOL_IDS || DEFAULT_DEV_TOOL_IDS;
    const ids = new Set();
    for (const part of String(raw).split(",")) {
        const name = part.trim();
        if (PACKAGE_NAME_RE.test(name)) {
            ids.add(name);
        }
    }
    return ids;
}

function parseToolNames(body) {
    const raw = body && body.tools;
    const allowed = configuredDevToolIdSet();
    if (!Array.isArray(raw) || raw.length === 0) {
        return { error: "tools must be a non-empty array" };
    }
    if (raw.length > allowed.size) {
        return { error: "too many tools" };
    }
    const seen = new Set();
    const names = [];
    for (const item of raw) {
        if (typeof item !== "string" || !allowed.has(item)) {
            return { error: "invalid tool name" };
        }
        if (seen.has(item)) {
            continue;
        }
        seen.add(item);
        names.push(item);
    }
    if (names.length === 0) {
        return { error: "tools must be a non-empty array" };
    }
    return { names };
}

function assertToolDirectories(names) {
    const root = getToolsDir();
    if (!root) {
        return "tools directory not found";
    }
    let rootReal;
    try {
        rootReal = fs.realpathSync(root);
    } catch {
        return "tools directory not found";
    }
    for (const name of names) {
        const dir = path.join(root, name);
        let stat;
        try {
            stat = fs.statSync(dir);
        } catch {
            return "tool not found: " + name;
        }
        if (!stat.isDirectory()) {
            return "tool is not a directory: " + name;
        }
        let real;
        try {
            real = fs.realpathSync(dir);
        } catch {
            return "tool not found: " + name;
        }
        if (real !== rootReal && !real.startsWith(rootReal + path.sep)) {
            return "tool path escapes tools directory";
        }
    }
    return null;
}

function readFrameworkDirFromEnv(framework) {
    const envFile = path.join(
        ZNUNY_DEV_DIR,
        "instances",
        framework,
        `${framework}.env`,
    );
    let raw;
    try {
        raw = fs.readFileSync(envFile, "utf8");
    } catch {
        return null;
    }
    const match = raw.match(/^FRAMEWORK_DIR=(.+)$/m);
    if (!match) {
        return null;
    }
    let dir = match[1].trim().replace(/^["']|["']$/g, "");
    if (!dir || dir.includes("..")) {
        return null;
    }
    return path.resolve(dir);
}

function openPathNative(hostPath) {
    if (process.platform === "darwin") {
        spawn("open", [hostPath], { detached: true, stdio: "ignore" }).unref();
        return true;
    }
    if (process.platform === "win32") {
        spawn("explorer.exe", [hostPath], {
            detached: true,
            stdio: "ignore",
        }).unref();
        return true;
    }
    if (process.platform === "linux") {
        spawn("xdg-open", [hostPath], {
            detached: true,
            stdio: "ignore",
        }).unref();
        return true;
    }
    return false;
}

async function proxyOpener(pathSuffix, res, fallbackBody) {
    const url =
        "http://" +
        OPENER_HOST +
        ":" +
        OPENER_PORT +
        pathSuffix;
    try {
        const upstream = await fetch(url, {
            method: "GET",
            signal: AbortSignal.timeout(30000),
        });
        const text = await upstream.text();
        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                jsonError(
                    res,
                    502,
                    "opener invalid response",
                    text.slice(0, 300),
                );
                return;
            }
        }
        if (!upstream.ok) {
            jsonError(
                res,
                upstream.status >= 400 ? upstream.status : 502,
                (data && data.error) || "opener failed",
                data && data.detail,
            );
            return;
        }
        res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        });
        res.end(JSON.stringify(data || fallbackBody || { ok: true }));
    } catch (e) {
        jsonError(
            res,
            503,
            "opener unavailable",
            "Start the dashboard with zd dashboard start (opener on 127.0.0.1:" +
                OPENER_PORT +
                "). " +
                String(e && e.message ? e.message : e).slice(0, 200),
        );
    }
}

function openIdeNative(hostPath, ide) {
    spawn(ide.exec || ide.cmd, [hostPath], {
        detached: true,
        stdio: "ignore",
        shell: process.platform === "win32",
    }).unref();
}

async function openerIsReachable() {
    try {
        const health = await fetch(openerBaseUrl() + "/health", {
            method: "GET",
            signal: AbortSignal.timeout(800),
        });
        return health.ok;
    } catch {
        return false;
    }
}

async function readOpenerConfig() {
    const upstream = await fetch(openerBaseUrl() + "/config", {
        method: "GET",
        signal: AbortSignal.timeout(3000),
    });
    if (!upstream.ok) {
        return null;
    }
    const data = await upstream.json();
    if (!data || typeof data !== "object") {
        return null;
    }
    return data;
}

function runDockerJson(args) {
    return new Promise((resolve) => {
        let settled = false;
        let out = "";
        const done = (data) => {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                resolve(data);
            }
        };
        const child = spawn("docker", args, { stdio: ["ignore", "pipe", "ignore"] });
        const timer = setTimeout(() => {
            try {
                child.kill("SIGKILL");
            } catch {}
            done(null);
        }, 3000);
        child.stdout.on("data", (chunk) => {
            out += chunk;
        });
        child.on("error", () => done(null));
        child.on("close", (code) => {
            if (code !== 0) {
                done(null);
                return;
            }
            try {
                done(JSON.parse(out));
            } catch {
                done(null);
            }
        });
    });
}

/** Docker engine + client facts for the header Docker dialog. Never throws. */
async function dockerStatus() {
    const empty = {
        available: false,
        server_version: null,
        client_version: null,
        operating_system: null,
        architecture: null,
        containers_running: null,
        containers_total: null,
        images: null,
    };
    const [version, info] = await Promise.all([
        runDockerJson(["version", "--format", "{{json .}}"]),
        runDockerJson(["info", "--format", "{{json .}}"]),
    ]);
    if (!version || !version.Server) {
        return empty;
    }
    return {
        available: true,
        server_version: version.Server.Version || null,
        client_version: version.Client ? version.Client.Version || null : null,
        operating_system:
            version.Server.Os || (info && info.OSType) || null,
        architecture:
            version.Server.Arch || (info && info.Architecture) || null,
        containers_running:
            info && typeof info.ContainersRunning === "number"
                ? info.ContainersRunning
                : null,
        containers_total:
            info && typeof info.Containers === "number" ? info.Containers : null,
        images: info && typeof info.Images === "number" ? info.Images : null,
    };
}

async function readOpenerStatus() {
    try {
        const upstream = await fetch(openerBaseUrl() + "/health", {
            method: "GET",
            signal: AbortSignal.timeout(1500),
        });
        if (!upstream.ok) {
            return null;
        }
        const data = await upstream.json();
        return data && typeof data === "object" ? data : null;
    } catch {
        return null;
    }
}

async function handleDashboardConfig(res) {
    const inDocker = fs.existsSync("/.dockerenv");
    let openerAvailable = !inDocker;
    let body = null;
    let openerStatus = null;
    const dockerCheck = dockerStatus();
    if (inDocker) {
        openerAvailable = await openerIsReachable();
        if (openerAvailable) {
            try {
                [body, openerStatus] = await Promise.all([
                    readOpenerConfig(),
                    readOpenerStatus(),
                ]);
            } catch {
                body = null;
            }
        }
    } else {
        // Host-direct mode: opener (if any) is reachable via OPENER_HOST.
        openerStatus = await readOpenerStatus();
    }
    if (!body) {
        body = buildDashboardIdeConfig(getZnunyDevDir());
    }
    body.opener_available = openerAvailable;
    body.opener_status = openerStatus;
    body.opener_port = OPENER_PORT;
    const docker = await dockerCheck;
    body.docker_available = docker.available;
    body.docker_status = docker;
    res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(body));
}

/** RELEASE (repo root) holds VERSION / BUILD_DATE / BUILD_COMMIT / BUILD_BRANCH for the about dialog. */
function readReleaseInfo() {
    const info = {
        version: null,
        build_date: null,
        build_commit: null,
        build_branch: null,
    };
    let raw;
    try {
        raw = fs.readFileSync(path.join(ZNUNY_DEV_DIR, "RELEASE"), "utf8");
    } catch {
        return info;
    }
    const keys = {
        VERSION: "version",
        BUILD_DATE: "build_date",
        BUILD_COMMIT: "build_commit",
        BUILD_BRANCH: "build_branch",
    };
    for (const line of raw.split("\n")) {
        const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/);
        if (m && keys[m[1]]) {
            info[keys[m[1]]] = m[2].trim() || null;
        }
    }
    return info;
}

function handleVersion(res) {
    res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(readReleaseInfo()));
}

async function handleOpenWorkspace(req, res, framework) {
    const hostPath = readFrameworkDirFromEnv(framework);
    if (!hostPath) {
        jsonError(res, 404, "framework not found");
        return;
    }

    const inDocker = fs.existsSync("/.dockerenv");

    if (!inDocker) {
        try {
            fs.accessSync(hostPath, fs.constants.R_OK);
        } catch {
            jsonError(res, 404, "host workspace path not found");
            return;
        }
        if (!openPathNative(hostPath)) {
            jsonError(res, 500, "unsupported platform for open");
            return;
        }
        res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        });
        res.end(JSON.stringify({ ok: true, path: hostPath }));
        return;
    }

    await proxyOpener(
        "/open?framework=" + encodeURIComponent(framework),
        res,
        { ok: true, path: hostPath },
    );
}

async function handleOpenIde(req, res, framework, ideId) {
    const hostPath = readFrameworkDirFromEnv(framework);
    if (!hostPath) {
        jsonError(res, 404, "framework not found");
        return;
    }

    const inDocker = fs.existsSync("/.dockerenv");

    if (inDocker) {
        await proxyOpener(
            "/open-ide?framework=" +
                encodeURIComponent(framework) +
                (ideId ? "&ide=" + encodeURIComponent(ideId) : ""),
            res,
        );
        return;
    }

    const ide = resolveIdeForOpen(ideId || null, getZnunyDevDir());
    if (!ide) {
        jsonError(
            res,
            503,
            ideId ? "IDE not available" : "no IDE available",
            ideId
                ? "Requested editor is not installed or not on PATH"
                : "Set DEFAULT_IDE in configs/instance/my.env (e.g. cursor or code)",
        );
        return;
    }

    try {
        fs.accessSync(hostPath, fs.constants.R_OK);
    } catch {
        jsonError(res, 404, "host workspace path not found");
        return;
    }

    res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    res.end(
        JSON.stringify({
            ok: true,
            path: hostPath,
            framework,
            ide: ide.id,
            label: ide.label,
        }),
    );
    setImmediate(() => {
        try {
            openIdeNative(hostPath, ide);
        } catch (spawnErr) {
            console.error(
                "[dashboard] IDE spawn failed:",
                spawnErr && spawnErr.message ? spawnErr.message : spawnErr,
            );
        }
    });
}

function handleServiceCommand(res, command, name) {
    if (typeof name !== "string" || !SERVICE_NAME_RE.test(name)) {
        jsonError(res, 400, "unknown service");
        return;
    }
    const action = command.slice("service-".length);
    if (name === "znuny-selenium") {
        runInstanceScript(["selenium", action], res);
        return;
    }
    if (name === "znuny-adminer") {
        runInstanceScript(["adminer", action], res);
        return;
    }
    const child = spawn("docker", [action, name], {
        stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (c) => {
        out += c;
    });
    child.stderr.on("data", (c) => {
        err += c;
    });
    child.on("error", (e) => {
        if (!res.headersSent) {
            jsonError(
                res,
                500,
                "docker spawn failed",
                String(e && e.message ? e.message : e).slice(0, 500),
            );
        }
    });
    child.on("close", (code) => {
        if (res.headersSent) {
            return;
        }
        if (code !== 0) {
            jsonError(
                res,
                500,
                "docker " + action + " failed",
                (err || out || "exit " + code).trim().slice(0, 2000),
            );
            return;
        }
        res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        });
        res.end(JSON.stringify({ ok: true, name, action }));
    });
}

function handlePostZd(req, res) {
    let raw = "";
    let tooBig = false;
    req.on("error", () => {
        if (!res.headersSent) {
            res.destroy();
        }
    });
    req.on("data", (chunk) => {
        raw += chunk;
        if (raw.length > ZD_BODY_MAX) {
            tooBig = true;
        }
    });
    req.on("end", () => {
        if (tooBig) {
            jsonError(res, 413, "request body too large");
            return;
        }
        let body;
        try {
            body = raw ? JSON.parse(raw) : {};
        } catch {
            jsonError(res, 400, "invalid JSON");
            return;
        }
        const command = body.command;
        if (typeof command !== "string" || !ZD_REGISTRY[command]) {
            jsonError(res, 400, "unknown or missing command");
            return;
        }
        if (ZD_REGISTRY[command].service) {
            handleServiceCommand(res, command, body.name);
            return;
        }
        const framework = body.framework;
        if (typeof framework !== "string" || !FRAMEWORK_NAME_RE.test(framework)) {
            jsonError(res, 400, "invalid or missing framework");
            return;
        }
        const entry = ZD_REGISTRY[command];
        let extra = null;
        if (entry.packages) {
            const parsed = parsePackageNames(body);
            if (parsed.error) {
                jsonError(res, 400, parsed.error);
                return;
            }
            const packageError = assertPackageDirectories(parsed.names);
            if (packageError) {
                jsonError(res, 400, packageError);
                return;
            }
            extra = parsed.names;
        }
        if (entry.tools) {
            const parsed = parseToolNames(body);
            if (parsed.error) {
                jsonError(res, 400, parsed.error);
                return;
            }
            const toolError = assertToolDirectories(parsed.names);
            if (toolError) {
                jsonError(res, 400, toolError);
                return;
            }
            extra = parsed.names;
        }
        let argv;
        try {
            argv = extra
                ? entry.buildArgv(framework, extra)
                : entry.buildArgv(framework);
        } catch (e) {
            jsonError(
                res,
                500,
                "command build failed",
                String(e && e.message ? e.message : e).slice(0, 500),
            );
            return;
        }
        runInstanceScript(argv, res);
    });
}

/**
 * Serve UI from the repo mount when available (Compose binds ../../ → /znuny-dev),
 * so CSS/JS changes apply without `zd dashboard build`. Fallback: files baked into /app/public.
 */
function getStaticDir() {
    const fromMount = path.join(ZNUNY_DEV_DIR, "dev/dashboard/public");
    try {
        fs.accessSync(path.join(fromMount, "index.html"), fs.constants.R_OK);
        return fromMount;
    } catch {
        return path.join(__dirname, "public");
    }
}

const MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".png": "image/png",
};

function sendFile(res, filePath, contentType) {
    fs.readFile(filePath, (err, data) => {
        if (err) {
            const code = err.code === "ENOENT" ? 404 : 500;
            res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" });
            res.end(code === 404 ? "Not found" : "Server error");
            return;
        }
        const headers = { "Content-Type": contentType };
        if (
            contentType.includes("text/html") ||
            contentType.includes("text/css") ||
            contentType.includes("javascript")
        ) {
            headers["Cache-Control"] = "no-store";
        }
        res.writeHead(200, headers);
        res.end(data);
    });
}

function normalizePathname(p) {
    if (!p || p === "/") {
        return "/";
    }
    return p.replace(/\/+$/, "") || "/";
}

function openerBaseUrl() {
    return "http://" + OPENER_HOST + ":" + OPENER_PORT;
}

function openerWakePath() {
    return path.join(getZnunyDevDir(), ".opener-wake");
}

/** Ask host supervisor to (re)start opener via bind-mounted wake file. */
function writeOpenerWake() {
    try {
        fs.writeFileSync(openerWakePath(), String(Date.now()) + "\n");
        return true;
    } catch {
        return false;
    }
}

async function waitOpenerHealth(maxMs) {
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
        try {
            const health = await fetch(openerBaseUrl() + "/health", {
                method: "GET",
                signal: AbortSignal.timeout(800),
            });
            if (health.ok) {
                return true;
            }
        } catch {
            /* retry */
        }
        await new Promise((resolve) => setTimeout(resolve, 400));
    }
    return false;
}

/**
 * Soft-restart opener when up; if down, write .opener-wake for host supervisor.
 * Supervisor dead → hint for CLI (container cannot cold-start host processes).
 */
async function tryRestartOpener() {
    const hint =
        "Host opener/supervisor down — run: zd dashboard restart (opener on 127.0.0.1:" +
        OPENER_PORT +
        ")";
    try {
        const health = await fetch(openerBaseUrl() + "/health", {
            method: "GET",
            signal: AbortSignal.timeout(2000),
        });
        if (health.ok) {
            const restart = await fetch(openerBaseUrl() + "/restart", {
                method: "POST",
                signal: AbortSignal.timeout(3000),
            });
            if (restart.ok) {
                const up = await waitOpenerHealth(6000);
                if (up) {
                    return { opener: "restarted" };
                }
                return {
                    opener: "restarted",
                    detail: "restart accepted; waiting for opener",
                };
            }
        }
    } catch {
        /* fall through to wake file */
    }

    if (!writeOpenerWake()) {
        return { opener: "unavailable", hint };
    }
    const up = await waitOpenerHealth(8000);
    if (up) {
        return { opener: "restarted", via: "wake" };
    }
    return {
        opener: "unavailable",
        hint,
        detail: "wake file written but opener did not come up",
    };
}

/**
 * Ask the host helper to run `zd dashboard restart` or `zd dashboard stop`
 * (container + opener). Returns true when the helper acks.
 */
async function requestHostDashboard(action) {
    const root = getZnunyDevDir();
    const trigger = path.join(root, ".dashboard-host-" + action);
    const ack = trigger + ".ack";
    const token = String(Date.now());
    try {
        fs.unlinkSync(ack);
    } catch {
        /* no previous ack */
    }
    try {
        fs.writeFileSync(trigger, token + "\n");
    } catch {
        return false;
    }
    const deadline = Date.now() + 2000;
    while (Date.now() < deadline) {
        try {
            const got = fs.readFileSync(ack, "utf8").trim();
            if (got === token) {
                return true;
            }
        } catch {
            /* helper has not acked yet */
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return false;
}

/** Restart via host `zd dashboard restart` when the helper is up; else container-only. */
async function handleDashboardRestart(res) {
    const inDocker = fs.existsSync("/.dockerenv");
    if (inDocker && (await requestHostDashboard("restart"))) {
        res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        });
        res.end(
            JSON.stringify({
                ok: true,
                restarting: true,
                via: "zd dashboard restart",
            }),
        );
        return;
    }

    const containerName =
        process.env.DASHBOARD_CONTAINER_NAME || "znuny-dashboard";
    const openerResult = await tryRestartOpener();
    const body = {
        ok: true,
        restarting: true,
        opener: openerResult.opener,
    };
    if (openerResult.hint) {
        body.hint = openerResult.hint;
    }
    if (openerResult.detail) {
        body.detail = openerResult.detail;
    }
    res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(body));
    setTimeout(() => {
        const child = spawn("docker", ["restart", containerName], {
            stdio: "ignore",
            detached: true,
        });
        child.on("error", (e) => {
            console.error(
                "[dashboard] restart spawn failed:",
                e && e.message ? e.message : e,
            );
        });
        child.unref();
    }, 250);
}

/** Stop via host `zd dashboard stop` when the helper is up; else container-only. */
async function handleDashboardStop(res) {
    const viaHost =
        fs.existsSync("/.dockerenv") && (await requestHostDashboard("stop"));
    res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ ok: true, stopping: true }));
    if (viaHost) {
        return;
    }
    setTimeout(() => {
        const child = spawn(
            "docker",
            ["stop", process.env.DASHBOARD_CONTAINER_NAME || "znuny-dashboard"],
            { stdio: "ignore", detached: true },
        );
        child.on("error", (e) => {
            console.error("[dashboard] stop spawn failed:", e.message);
        });
        child.unref();
    }, 250);
}

const server = http.createServer((req, res) => {
    const host = req.headers.host || "localhost";
    let u;
    try {
        u = new URL(req.url || "/", `http://${host}`);
    } catch {
        res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Bad request");
        return;
    }

    const pathname = normalizePathname(u.pathname);

    if (pathname === "/api/zd") {
        if (req.method === "POST") {
            handlePostZd(req, res);
            return;
        }
        res.writeHead(405, {
            "Content-Type": "application/json; charset=utf-8",
            Allow: "POST",
            "Cache-Control": "no-store",
        });
        res.end(JSON.stringify({ error: "method not allowed" }));
        return;
    }

    if (pathname === "/api/health") {
        res.writeHead(req.method === "GET" || req.method === "HEAD" ? 200 : 405, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        });
        res.end(JSON.stringify({ ok: true }));
        return;
    }

    if (pathname === "/api/dashboard/restart") {
        if (req.method === "POST") {
            handleDashboardRestart(res).catch((e) => {
                if (!res.headersSent) {
                    jsonError(
                        res,
                        500,
                        "dashboard restart failed",
                        String(e && e.message ? e.message : e).slice(0, 300),
                    );
                }
            });
            return;
        }
        res.writeHead(405, {
            "Content-Type": "application/json; charset=utf-8",
            Allow: "POST",
            "Cache-Control": "no-store",
        });
        res.end(JSON.stringify({ error: "method not allowed" }));
        return;
    }

    if (pathname === "/api/dashboard/stop") {
        if (req.method !== "POST") {
            res.writeHead(405, {
                "Content-Type": "application/json; charset=utf-8",
                Allow: "POST",
                "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ error: "method not allowed" }));
            return;
        }
        // Foreign pages cannot send JSON without a preflight, which is never answered.
        if (!String(req.headers["content-type"]).startsWith("application/json")) {
            jsonError(res, 415, "JSON expected");
            return;
        }
        handleDashboardStop(res).catch((e) => {
            if (!res.headersSent) {
                jsonError(res, 500, "dashboard stop failed", e.message);
            }
        });
        return;
    }

    if (pathname === "/api/config") {
        if (req.method !== "GET") {
            res.writeHead(405, {
                "Content-Type": "application/json; charset=utf-8",
                Allow: "GET",
                "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ error: "method not allowed" }));
            return;
        }
        handleDashboardConfig(res).catch((e) => {
            if (!res.headersSent) {
                jsonError(
                    res,
                    500,
                    "config failed",
                    String(e && e.message ? e.message : e).slice(0, 300),
                );
            }
        });
        return;
    }

    if (pathname === "/api/version") {
        if (req.method !== "GET") {
            res.writeHead(405, {
                "Content-Type": "application/json; charset=utf-8",
                Allow: "GET",
                "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ error: "method not allowed" }));
            return;
        }
        handleVersion(res);
        return;
    }

    if (pathname === "/api/open-workspace") {
        if (req.method !== "GET" && req.method !== "POST") {
            res.writeHead(405, {
                "Content-Type": "application/json; charset=utf-8",
                Allow: "GET, POST",
                "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ error: "method not allowed" }));
            return;
        }
        const framework = u.searchParams.get("framework") || "";
        if (!FRAMEWORK_NAME_RE.test(framework)) {
            jsonError(res, 400, "invalid or missing framework");
            return;
        }
        handleOpenWorkspace(req, res, framework);
        return;
    }

    if (pathname === "/api/open-ide") {
        if (req.method !== "GET" && req.method !== "POST") {
            res.writeHead(405, {
                "Content-Type": "application/json; charset=utf-8",
                Allow: "GET, POST",
                "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ error: "method not allowed" }));
            return;
        }
        const framework = u.searchParams.get("framework") || "";
        if (!FRAMEWORK_NAME_RE.test(framework)) {
            jsonError(res, 400, "invalid or missing framework");
            return;
        }
        const ideId = u.searchParams.get("ide") || "";
        handleOpenIde(req, res, framework, ideId);
        return;
    }

    if (pathname === "/api/status") {
        const verbose =
            u.searchParams.get("verbose") === "1" ||
            u.searchParams.get("verbose") === "true";
        const args = verbose
            ? [DASHBOARD_STATUS_SCRIPT, "--verbose"]
            : [DASHBOARD_STATUS_SCRIPT];
        const child = spawn("bash", args, {
            env: { ...process.env, ZNUNY_DEV_DIR: getZnunyDevDir() },
            stdio: ["ignore", "pipe", "pipe"],
        });
        let out = "";
        let err = "";
        child.stdout.on("data", (c) => {
            out += c;
        });
        child.stderr.on("data", (c) => {
            err += c;
        });
        child.on("close", (code) => {
            if (code !== 0) {
                res.writeHead(500, {
                    "Content-Type": "application/json; charset=utf-8",
                });
                res.end(
                    JSON.stringify({
                        error: "status script failed",
                        detail: err.slice(0, 2000),
                    }),
                );
                return;
            }
            res.writeHead(200, {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
            });
            res.end(out.trim());
        });
        return;
    }

    // Browsers request /favicon.ico by default; serve SVG via redirect if no .ico on disk.
    if (pathname === "/favicon.ico") {
        const staticDir = getStaticDir();
        const icoPath = path.join(staticDir, "favicon.ico");
        if (!fs.existsSync(icoPath)) {
            const svgPath = path.join(staticDir, "favicon.svg");
            if (fs.existsSync(svgPath)) {
                res.writeHead(302, { Location: "/favicon.svg" });
                res.end();
                return;
            }
        }
    }

    const rel = pathname === "/" ? "index.html" : pathname.slice(1);
    if (rel.includes("..") || path.isAbsolute(rel)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }
    const staticDir = getStaticDir();
    let staticRoot;
    try {
        staticRoot = fs.realpathSync(staticDir);
    } catch {
        staticRoot = path.resolve(staticDir);
    }
    const filePath = path.resolve(staticRoot, rel);
    if (
        filePath !== staticRoot &&
        !filePath.startsWith(staticRoot + path.sep)
    ) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }
    const ext = path.extname(filePath);
    const ct = MIME[ext] || "application/octet-stream";
    sendFile(res, filePath, ct);
});

const _staticDir = getStaticDir();
console.error(
    "[dashboard] http://0.0.0.0:" + PORT,
    "ui=" + _staticDir,
    fs.existsSync(path.join(_staticDir, "index.html")) ? "ok" : "MISSING index.html",
);

server.listen(PORT, "0.0.0.0");
