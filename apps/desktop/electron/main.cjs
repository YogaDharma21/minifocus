const {
    app,
    BrowserWindow,
    ipcMain,
    Tray,
    Menu,
    Notification,
    globalShortcut,
    nativeImage,
    screen,
} = require("electron");
const path = require("path");
const fs = require("fs");
const { execFile, spawn } = require("child_process");

const APP_USER_MODEL_ID = "com.yogacode.minifocus-desktop";
app.setName("MiniFocus Desktop");
if (process.platform === "win32") {
    app.setAppUserModelId(APP_USER_MODEL_ID);
}

let mainWindow = null;
let shieldWindow = null;
let shieldWindowReady = false;
let shieldPendingViolations = [];
let tray = null;
let trayMinimizeHintShown = false;
let isMiniMode = false;
let savedNormalBounds = null;
let savedAlwaysOnTop = false;

const MINI_MODE_WIDTH = 300;
const MINI_MODE_HEIGHT = 82;

function enterMiniMode() {
    if (!mainWindow || isMiniMode) return;
    isMiniMode = true;

    if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
    }

    savedNormalBounds = mainWindow.getBounds();
    savedAlwaysOnTop = mainWindow.isAlwaysOnTop();

    mainWindow.setMinimumSize(MINI_MODE_WIDTH, MINI_MODE_HEIGHT);
    mainWindow.setResizable(false);

    try {
        const currentDisplay = screen.getDisplayMatching(savedNormalBounds);
        const workArea = currentDisplay.workArea;
        const x = Math.round(workArea.x + workArea.width - MINI_MODE_WIDTH - 24);
        const y = Math.round(workArea.y + workArea.height - MINI_MODE_HEIGHT - 24);
        mainWindow.setBounds({ x, y, width: MINI_MODE_WIDTH, height: MINI_MODE_HEIGHT });
    } catch {
        mainWindow.setSize(MINI_MODE_WIDTH, MINI_MODE_HEIGHT);
    }

    mainWindow.setAlwaysOnTop(true, "screen-saver");
    mainWindow.webContents.send("mini-mode-changed", true);
}

function exitMiniMode() {
    if (!mainWindow || !isMiniMode) return;
    isMiniMode = false;

    mainWindow.setResizable(true);
    mainWindow.setMinimumSize(380, 500);

    if (savedNormalBounds) {
        mainWindow.setBounds(savedNormalBounds);
    } else {
        mainWindow.setSize(1200, 800);
        mainWindow.center();
    }

    mainWindow.setAlwaysOnTop(savedAlwaysOnTop || false);
    mainWindow.webContents.send("mini-mode-changed", false);
}

function toggleMiniMode() {
    if (isMiniMode) {
        exitMiniMode();
    } else {
        enterMiniMode();
    }
}

function createFallbackTrayIcon() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
    <circle cx="8" cy="8" r="7" fill="#506384" />
    <circle cx="8" cy="8" r="4" fill="#14141b" />
    <circle cx="8" cy="8" r="2" fill="#93add4" />
  </svg>`;
    return nativeImage.createFromBuffer(Buffer.from(svg));
}

function createWindow() {
    const iconPath = path.join(__dirname, "../public/favicon.ico");
    mainWindow = new BrowserWindow({
        title: "MiniFocus Desktop",
        icon: iconPath,
        width: 1200,
        height: 800,
        minWidth: 380,
        minHeight: 500,
        frame: false,
        backgroundColor: "#14141b",
        show: false,
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: true,
            backgroundThrottling: false,
        },
    });

    const isDev =
        process.env.VITE_DEV_SERVER_URL || process.argv.includes("--dev");
    const devUrl = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";

    if (isDev) {
        let isLoaded = false;
        const loadDevServer = () => {
            if (isLoaded || !mainWindow) return;
            mainWindow.loadURL(devUrl).catch(() => {
                if (!isLoaded && mainWindow) {
                    setTimeout(loadDevServer, 500);
                }
            });
        };

        mainWindow.webContents.on(
            "did-fail-load",
            (_event, _errorCode, _errorDescription, _validatedURL, isMainFrame) => {
                if (isMainFrame && !isLoaded && mainWindow) {
                    setTimeout(loadDevServer, 500);
                }
            }
        );

        mainWindow.webContents.on("did-finish-load", () => {
            isLoaded = true;
            if (mainWindow && !mainWindow.isVisible()) {
                mainWindow.show();
            }
        });

        loadDevServer();
    } else {
        mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
    }

    mainWindow.once("ready-to-show", () => {
        mainWindow.show();
    });

    mainWindow.on("maximize", () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("window-maximize");
        }
    });

    mainWindow.on("unmaximize", () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("window-unmaximize");
        }
    });

    // Closing hides to the tray. Quit from the tray menu sets app.isQuitting first.
    mainWindow.on("close", (event) => {
        if (!app.isQuitting) {
            event.preventDefault();
            mainWindow.hide();
            if (!trayMinimizeHintShown && Notification.isSupported()) {
                trayMinimizeHintShown = true;
                new Notification({
                    title: "MiniFocus Desktop",
                    body: "Minimized to tray. MiniFocus keeps running in the background.",
                }).show();
            }
        }
    });

    mainWindow.on("closed", () => {
        mainWindow = null;
        isMiniMode = false;
        savedNormalBounds = null;
    });
}

function formatTrayMinutes(seconds) {
    return Math.floor(Math.max(0, seconds || 0) / 60);
}

function updateTrayMenu() {
    if (!tray) return;

    let statusLabel = "MiniFocus Desktop idle";
    let tooltip = "MiniFocus Desktop";

    if (shieldSession.isActive) {
        if (shieldSession.timerState === "BREAK") {
            const minutesLeft = Math.ceil(Math.max(0, shieldSession.timeLeft || 0) / 60);
            statusLabel = `Break ${minutesLeft}m remaining`;
            tooltip = `MiniFocus Break ${minutesLeft}m left`;
        } else {
            const minutes = formatTrayMinutes(shieldSession.flowTimeElapsed);
            statusLabel = `Flow ${minutes}m elapsed`;
            tooltip = `MiniFocus Flow ${minutes}m elapsed`;
        }
    } else if (shieldSession.flowTimeElapsed > 0) {
        const minutes = formatTrayMinutes(shieldSession.flowTimeElapsed);
        statusLabel = `Paused ${minutes}m`;
        tooltip = `MiniFocus Paused ${minutes}m`;
    }

    try {
        tray.setToolTip(tooltip);
    } catch {
        // Ignore tray tooltip errors if destroyed.
    }

    const timerActionLabel = shieldSession.isActive
        ? "Pause Timer"
        : (shieldSession.flowTimeElapsed > 0 ? "Resume Timer" : "Start Timer");

    const shieldActionLabel = shieldConfig.enabled ? "Disable Shield" : "Enable Shield";

    const contextMenu = Menu.buildFromTemplate([
        {
            label: statusLabel,
            enabled: false,
        },
        { type: "separator" },
        {
            label: "Show or hide app",
            click: () => {
                if (!mainWindow) return;
                if (mainWindow.isVisible()) {
                    mainWindow.hide();
                } else {
                    mainWindow.show();
                    mainWindow.focus();
                }
            },
        },
        {
            label: timerActionLabel,
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.send("timer-action", "toggle");
                }
            },
        },
        {
            label: shieldActionLabel,
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.send("shield-action", "toggle");
                }
            },
        },
        {
            label: "Toggle Mini Mode",
            click: () => {
                toggleMiniMode();
            },
        },
        { type: "separator" },
        {
            label: "Quit MiniFocus",
            click: () => {
                app.isQuitting = true;
                app.quit();
            },
        },
    ]);

    try {
        tray.setContextMenu(contextMenu);
    } catch (err) {
        console.error("Failed to update tray context menu:", err);
    }
}

function createTray() {
    try {
        const trayIconPath = path.join(__dirname, "../public/icon16.png");
        let icon = nativeImage.createFromPath(trayIconPath);
        if (icon.isEmpty()) {
            icon = createFallbackTrayIcon();
        }
        tray = new Tray(icon);
        tray.on("click", () => {
            if (!mainWindow) return;
            if (mainWindow.isVisible()) {
                mainWindow.hide();
            } else {
                mainWindow.show();
                mainWindow.focus();
            }
        });
        updateTrayMenu();
    } catch (err) {
        console.error("Tray creation failed:", err);
    }
}

function setupIPC() {
    ipcMain.on("minimize-window", () => {
        if (mainWindow) mainWindow.minimize();
    });

    ipcMain.on("maximize-window", () => {
        if (!mainWindow) return;
        if (mainWindow.isMaximized()) {
            mainWindow.unmaximize();
        } else {
            mainWindow.maximize();
        }
    });

    ipcMain.on("close-window", () => {
        if (mainWindow) mainWindow.close();
    });

    ipcMain.handle("is-maximized", () => {
        return mainWindow ? mainWindow.isMaximized() : false;
    });

    ipcMain.on("set-window-size", (_event, { width, height }) => {
        if (mainWindow) mainWindow.setSize(width, height);
    });

    ipcMain.on("set-mini-mode", (_event, enabled) => {
        if (enabled) {
            enterMiniMode();
        } else {
            exitMiniMode();
        }
    });

    ipcMain.handle("is-mini-mode", () => {
        return isMiniMode;
    });

    ipcMain.on("show-notification", (_event, { title, body }) => {
        if (Notification.isSupported()) {
            new Notification({
                title: title || "MiniFocus Desktop",
                body: body || "",
            }).show();
        }
    });

    ipcMain.on("shield:sync", (_event, payload) => {
        updateShieldState(payload);
    });

    ipcMain.handle("shield:terminate-process", async (_event, imageName) => {
        return terminateBlockedProcess(imageName);
    });

    ipcMain.on("shield:overlay-action", (_event, payload) => {
        const action = typeof payload === "string" ? payload : payload?.action;
        const keys = typeof payload === "object" && Array.isArray(payload?.keys)
            ? payload.keys
            : [];
        if (action === "dismiss") {
            const until = Date.now() + SHIELD_SNOOZE_MS;
            for (const key of keys) {
                if (key) shieldSnoozedKeys.set(String(key), until);
            }
        }
        if (action === "terminate-cooldown") {
            const until = Date.now() + SHIELD_TERMINATE_COOLDOWN_MS;
            for (const key of keys) {
                if (key) shieldCooldownKeys.set(String(key), until);
            }
            return;
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("shield-overlay-action", { action, keys });
        }
        hideShieldOverlay();
    });
}

// Focus Shield enforcement polls processes and window titles while Flow runs.
const SHIELD_POLL_INTERVAL_MS = 5000;
const SHIELD_NOTIFY_COOLDOWN_MS = 60000;
const SHIELD_SNOOZE_MS = 10 * 60 * 1000;
const SHIELD_TERMINATE_COOLDOWN_MS = 30 * 1000;
const SHIELD_SETTLE_MS = 2000;

let shieldConfig = {
    enabled: false,
    blockedSites: [],
    blockedApps: [],
};
let shieldSession = { isActive: false, timerState: "FLOW", flowTimeElapsed: 0, timeLeft: 0 };
let shieldPollTimer = null;
const shieldLastNotified = new Map();
const shieldSnoozedKeys = new Map();
const shieldCooldownKeys = new Map();
const shieldVisibleKeys = new Set();
let shieldCalmUntil = 0;

function isShieldKeySnoozed(key) {
    const until = shieldSnoozedKeys.get(key) ?? 0;
    if (Date.now() < until) return true;
    shieldSnoozedKeys.delete(key);
    return false;
}

function isShieldKeyCoolingDown(key) {
    const until = shieldCooldownKeys.get(key) ?? 0;
    if (Date.now() < until) return true;
    shieldCooldownKeys.delete(key);
    return false;
}

function sanitizeBlockedApps(entries) {
    if (!Array.isArray(entries)) return [];
    const clean = [];
    for (const entry of entries) {
        if (typeof entry !== "string") continue;
        const trimmed = entry.trim();
        if (
            !trimmed ||
            trimmed.length > 128 ||
            trimmed.startsWith("-") ||
            /[/\\]/.test(trimmed) ||
            /[\x00-\x1f\x7f]/.test(trimmed)
        ) {
            continue;
        }
        clean.push(trimmed);
    }
    return clean;
}

function updateShieldState(payload) {
    if (!payload || typeof payload !== "object") return;
    if (payload.shield && typeof payload.shield === "object") {
        const s = payload.shield;
        shieldConfig = {
            enabled: !!s.enabled,
            blockedSites: Array.isArray(s.blockedSites) ? s.blockedSites : [],
            blockedApps: sanitizeBlockedApps(s.blockedApps),
        };
    }
    if (payload.session && typeof payload.session === "object") {
        shieldSession = {
            isActive: !!payload.session.isActive,
            timerState: payload.session.timerState === "BREAK" ? "BREAK" : "FLOW",
            flowTimeElapsed: Number(payload.session.flowTimeElapsed) || 0,
            timeLeft: Number(payload.session.timeLeft) || 0,
        };
    }
    if (!isShieldBlockingRequired()) {
        shieldCalmUntil = Date.now() + SHIELD_SETTLE_MS;
        hideShieldOverlay();
        stopWin32ProcessMonitor();
    } else {
        startWin32ProcessMonitor();
    }
    updateTrayMenu();
}

function isShieldBlockingRequired() {
    return (
        shieldConfig.enabled &&
        shieldSession.isActive &&
        shieldSession.timerState === "FLOW" &&
        (shieldConfig.blockedApps.length > 0 || shieldConfig.blockedSites.length > 0)
    );
}

function normalizeSiteEntry(site) {
    return String(site || "")
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split(/[/:?#]/)[0]
        .trim();
}

const MULTI_PART_TLDS = new Set([
    "co.uk",
    "org.uk",
    "gov.uk",
    "ac.uk",
    "com.au",
    "net.au",
    "org.au",
    "co.jp",
    "ne.jp",
    "or.jp",
    "com.br",
    "co.nz",
    "co.in",
    "co.za",
    "co.kr",
    "com.cn",
    "com.sg",
    "com.mx",
    "com.ar",
    "com.tw",
    "com.hk",
    "co.id",
    "com.tr",
]);

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function siteKeyword(site) {
    const clean = normalizeSiteEntry(site);
    const labels = clean.split(".").filter(Boolean);
    if (labels.length < 2) return null;
    const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
    const brandIndex =
        labels.length >= 3 && MULTI_PART_TLDS.has(lastTwo)
            ? labels.length - 3
            : labels.length - 2;
    const name = labels[brandIndex];
    return name && name.length >= 3 ? name : null;
}

function titleMatchesBlockedSite(title) {
    if (!title) return null;
    const lowerTitle = String(title).toLowerCase();

    for (const site of shieldConfig.blockedSites) {
        const clean = normalizeSiteEntry(site);
        if (!clean) continue;
        const domainPattern = new RegExp(`(?:^|[^a-z0-9-])${escapeRegExp(clean)}(?:$|[^a-z0-9-])`, "i");
        if (domainPattern.test(lowerTitle)) {
            return clean;
        }
        const keyword = siteKeyword(site);
        if (keyword !== null) {
            const keywordPattern = new RegExp(`\\b${escapeRegExp(keyword)}\\b`, "i");
            if (keywordPattern.test(lowerTitle)) {
                return clean;
            }
        }
    }
    return null;
}

function matchBlockedApp(processImage) {
    const proc = String(processImage || "").trim().toLowerCase();
    if (!proc) return null;
    const procBase = proc.split(/[/\\]/).pop();
    const stripExe = (s) => s.replace(/\.exe$/, "");
    for (const entry of shieldConfig.blockedApps) {
        const clean = String(entry || "").trim().toLowerCase();
        if (!clean) continue;
        const cleanBase = clean.split(/[/\\]/).pop();
        if (procBase === cleanBase || stripExe(procBase) === stripExe(cleanBase)) {
            return entry;
        }
    }
    return null;
}

function execFileAsync(file, args, env) {
    return new Promise((resolve) => {
        execFile(
            file,
            args,
            {
                timeout: 8000,
                windowsHide: true,
                ...(env ? { env: { ...process.env, ...env } } : {}),
            },
            (err, stdout) => {
                if (err) return resolve("");
                resolve(stdout || "");
            }
        );
    });
}

// Native Win32 process and window monitor using win32-process-helper.exe.
let win32ProcessHelperProc = null;
let win32HelperBuffer = "";
let win32ProcessSnapshot = null;

function getWin32ProcessHelperPath() {
    let helperPath = path.join(__dirname, "win32-process-helper.exe");
    if (app.isPackaged) {
        helperPath = helperPath.replace("app.asar", "app.asar.unpacked");
    }
    return fs.existsSync(helperPath) ? helperPath : null;
}

function startWin32ProcessMonitor() {
    if (process.platform !== "win32") return;
    if (win32ProcessHelperProc) return;

    const helperPath = getWin32ProcessHelperPath();
    if (!helperPath) return;

    try {
        const child = spawn(
            helperPath,
            [String(SHIELD_POLL_INTERVAL_MS)],
            { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] }
        );
        win32ProcessHelperProc = child;
        win32HelperBuffer = "";

        child.stdout.on("data", (chunk) => {
            win32HelperBuffer += chunk.toString("utf8");
            let idx;
            while ((idx = win32HelperBuffer.indexOf("\n")) !== -1) {
                const line = win32HelperBuffer.slice(0, idx).trim();
                win32HelperBuffer = win32HelperBuffer.slice(idx + 1);
                if (line) {
                    try {
                        const parsed = JSON.parse(line);
                        if (parsed && Array.isArray(parsed.processes) && Array.isArray(parsed.windows)) {
                            win32ProcessSnapshot = {
                                processes: parsed.processes,
                                windows: parsed.windows,
                                timestamp: Date.now(),
                            };
                        }
                    } catch (err) {
                        console.warn("Failed to parse Win32 process helper payload:", err);
                    }
                }
            }
        });

        child.on("exit", () => {
            if (win32ProcessHelperProc === child) win32ProcessHelperProc = null;
        });

        child.on("error", () => {
            win32ProcessHelperProc = null;
        });
    } catch {
        win32ProcessHelperProc = null;
    }
}

function stopWin32ProcessMonitor() {
    if (win32ProcessHelperProc) {
        try {
            win32ProcessHelperProc.stdin.end();
            win32ProcessHelperProc.kill();
        } catch {}
        win32ProcessHelperProc = null;
    }
}

async function listRunningProcesses() {
    if (process.platform === "win32") {
        if (win32ProcessSnapshot && Date.now() - win32ProcessSnapshot.timestamp < 15000) {
            return win32ProcessSnapshot.processes;
        }
        const helperPath = getWin32ProcessHelperPath();
        if (helperPath) {
            const out = await execFileAsync(helperPath, ["0", "--once"]);
            try {
                const parsed = JSON.parse(out);
                if (Array.isArray(parsed.processes)) return parsed.processes;
            } catch {}
        }
        const out = await execFileAsync("tasklist", ["/FO", "CSV", "/NH"]);
        return out
            .split(/\r?\n/)
            .map((line) => {
                const m = line.match(/^"([^"]+)"/);
                return m ? m[1] : "";
            })
            .filter(Boolean);
    }
    const out = await execFileAsync("ps", ["-ax", "-o", "comm="]);
    return out
        .split(/\r?\n/)
        .map((line) => line.trim().split("/").pop())
        .filter(Boolean);
}

async function listWindowTitles() {
    if (process.platform !== "win32") return [];
    if (win32ProcessSnapshot && Date.now() - win32ProcessSnapshot.timestamp < 15000) {
        return win32ProcessSnapshot.windows.map((w) => ({
            process: w.process,
            title: w.title,
        }));
    }
    const helperPath = getWin32ProcessHelperPath();
    if (helperPath) {
        const out = await execFileAsync(helperPath, ["0", "--once"]);
        try {
            const parsed = JSON.parse(out);
            if (Array.isArray(parsed.windows)) {
                return parsed.windows.map((w) => ({
                    process: w.process,
                    title: w.title,
                }));
            }
        } catch {}
    }
    const script =
        "Get-Process | Where-Object { $_.MainWindowTitle } | ForEach-Object { \"$($_.ProcessName)`t$($_.MainWindowTitle)\" }";
    const out = await execFileAsync("powershell", [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        script,
    ]);
    return out
        .split(/\r?\n/)
        .map((line) => {
            const tab = line.indexOf("\t");
            if (tab === -1) return null;
            return {
                process: line.slice(0, tab).trim(),
                title: line.slice(tab + 1).trim(),
            };
        })
        .filter((w) => w && w.title);
}

function shouldNotify(key) {
    const now = Date.now();
    const last = shieldLastNotified.get(key) || 0;
    if (now - last < SHIELD_NOTIFY_COOLDOWN_MS) return false;
    shieldLastNotified.set(key, now);
    return true;
}

function reportShieldViolation(violation) {
    const key = `${violation.kind}:${violation.match}`;
    if (!isShieldBlockingRequired()) return;
    if (Date.now() < shieldCalmUntil) return;
    if (isShieldKeySnoozed(key)) return;
    if (isShieldKeyCoolingDown(key)) return;
    if (shieldVisibleKeys.has(key) && shieldWindow && !shieldWindow.isDestroyed() && shieldWindow.isVisible()) {
        return;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("shield-violation", violation);
    }
    showShieldOverlay(violation);
    if (shouldNotify(key) && Notification.isSupported()) {
        const label =
            violation.kind === "app"
                ? `Blocked app detected: ${violation.match}`
                : `Blocked site detected: ${violation.match}`;
        new Notification({
            title: "MiniFocus Shield",
            body: `${label}. Open the Shield overlay to respond.`,
        }).show();
    }
}

async function pollShield() {
    if (!isShieldBlockingRequired()) {
        stopWin32ProcessMonitor();
        return;
    }
    startWin32ProcessMonitor();
    try {
        const violations = [];

        if (shieldConfig.blockedApps.length > 0) {
            const seen = new Set();
            const processes = await listRunningProcesses();
            for (const image of processes) {
                const matched = matchBlockedApp(image);
                if (matched && !seen.has(matched.toLowerCase())) {
                    seen.add(matched.toLowerCase());
                    violations.push({
                        kind: "app",
                        match: matched,
                        process: image,
                        timestamp: new Date().toISOString(),
                    });
                }
            }
        }

        if (shieldConfig.blockedSites.length > 0) {
            const seenTitles = new Set();
            const windows = await listWindowTitles();
            for (const w of windows) {
                const matched = titleMatchesBlockedSite(w.title);
                if (matched && !seenTitles.has(matched)) {
                    seenTitles.add(matched);
                    violations.push({
                        kind: "site",
                        match: matched,
                        process: w.process,
                        title: w.title,
                        timestamp: new Date().toISOString(),
                    });
                }
            }
        }

        for (const v of violations) reportShieldViolation(v);
    } catch (err) {
        console.error("Shield poll failed:", err);
    }
}

function startShieldMonitor() {
    if (isShieldBlockingRequired()) {
        startWin32ProcessMonitor();
    }
    if (shieldPollTimer) return;
    shieldPollTimer = setInterval(pollShield, SHIELD_POLL_INTERVAL_MS);
    if (typeof shieldPollTimer.unref === "function") shieldPollTimer.unref();
}

// Terminate a blocked app process only when it matches the active allowlist.
async function terminateBlockedProcess(imageName) {
    const matched = matchBlockedApp(imageName);
    if (!matched) {
        return { success: false, error: "Process is not in the blocked apps list." };
    }
    try {
        const base = String(matched).split(/[/\\]/).pop();
        if (process.platform === "win32") {
            await execFileAsync("taskkill", ["/F", "/IM", base]);
        } else {
            await execFileAsync("pkill", ["-x", "--", base.replace(/\.exe$/, "")]);
        }
        return { success: true };
    } catch (err) {
        return { success: false, error: String((err && err.message) || err) };
    }
}

function createShieldWindow() {
    if (shieldWindow && !shieldWindow.isDestroyed()) return shieldWindow;

    shieldWindowReady = false;

    shieldWindow = new BrowserWindow({
        fullscreen: true,
        frame: false,
        transparent: true,
        backgroundColor: "#00000000",
        show: false,
        skipTaskbar: true,
        resizable: false,
        minimizable: false,
        maximizable: false,
        closable: true,
        focusable: true,
        alwaysOnTop: true,
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: true,
        },
    });
    shieldWindow.setAlwaysOnTop(true, "screen-saver");

    const isDev =
        process.env.VITE_DEV_SERVER_URL || process.argv.includes("--dev");
    const devUrl = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
    if (isDev) {
        shieldWindow.loadURL(`${devUrl}?overlay=shield`).catch(() => {});
    } else {
        shieldWindow.loadFile(path.join(__dirname, "../dist/index.html"), {
            query: { overlay: "shield" },
        });
    }

    shieldWindow.on("closed", () => {
        shieldWindow = null;
        shieldWindowReady = false;
        shieldPendingViolations = [];
        shieldVisibleKeys.clear();
    });

    shieldWindow.once("ready-to-show", () => {
        shieldWindowReady = true;
        flushShieldPending();
    });
    shieldWindow.webContents.on("did-finish-load", () => {
        if (shieldWindow && !shieldWindow.isDestroyed() && shieldWindow.isVisible()) {
            shieldWindowReady = true;
        }
    });

    return shieldWindow;
}

function flushShieldPending() {
    if (
        !shieldWindow ||
        shieldWindow.isDestroyed() ||
        !shieldWindowReady ||
        shieldPendingViolations.length === 0
    ) {
        return;
    }
    if (!isShieldBlockingRequired()) {
        shieldPendingViolations = [];
        return;
    }
    for (const v of shieldPendingViolations) {
        shieldWindow.webContents.send("shield-violation", v);
        shieldVisibleKeys.add(`${v.kind}:${v.match}`);
    }
    shieldPendingViolations = [];
    revealShieldWindow();
}

function revealShieldWindow() {
    if (!shieldWindow || shieldWindow.isDestroyed() || shieldWindow.isVisible()) return;
    shieldWindow.show();
    shieldWindow.moveTop();
    shieldWindow.focus();
}

function showShieldOverlay(violation) {
    try {
        if (!isShieldBlockingRequired()) return;
        const win = createShieldWindow();
        if (win.isDestroyed()) return;
        if (!shieldWindowReady) {
            shieldPendingViolations.push(violation);
            return;
        }
        win.webContents.send("shield-violation", violation);
        shieldVisibleKeys.add(`${violation.kind}:${violation.match}`);
        revealShieldWindow();
    } catch (err) {
        console.error("Shield overlay show failed:", err);
    }
}

function hideShieldOverlay() {
    shieldVisibleKeys.clear();
    try {
        if (shieldWindow && !shieldWindow.isDestroyed() && shieldWindow.isVisible()) {
            shieldWindow.hide();
        }
    } catch (err) {
        console.error("Shield overlay hide failed:", err);
    }
}

function registerShortcuts() {
    try {
        globalShortcut.register("CommandOrControl+Alt+P", () => {
            if (mainWindow) {
                mainWindow.webContents.send("global-shortcut", "toggle-timer");
            }
        });

        globalShortcut.register("CommandOrControl+Alt+M", () => {
            toggleMiniMode();
        });
    } catch (err) {
        console.error("Failed to register global shortcuts:", err);
    }
}

app.whenReady().then(() => {
    createWindow();
    createTray();
    setupIPC();
    startShieldMonitor();
    registerShortcuts();

    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on("will-quit", () => {
    globalShortcut.unregisterAll();
    stopWin32ProcessMonitor();
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
