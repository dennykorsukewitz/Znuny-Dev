(function () {
    var themeKey = "znuny-dashboard-theme";
    var storageView = "znuny-dashboard-view";
    var storageSortKey = "znuny-dashboard-sort";
    var storageSortDir = "znuny-dashboard-sort-dir";
    var storageIde = "znuny-dashboard-ide";
    var i18n = window.ZnunyDashboardI18n;

    var lastData = null;
    var nextOperationId = 1;
    var dashboardConfig = {
        default_ide: null,
        default_ide_cmd: null,
        default_ide_label: null,
        available_ides: [],
        opener_available: true,
        docker_available: true,
        docker_status: null,
        opener_status: null,
        opener_port: 9998,
    };
    var serviceDialogKind = null;
    var serviceDialogReturnId = null;

    /**
     * All UI tooltips (title attributes and brief messages). Dynamic values use {placeholders}.
     */
    var TOOLTIPS = {
        ui: {
            reloadPage: "Reload the dashboard page",
            restartDashboard:
                "Restart dashboard container (pick up UI / server changes — same as zd dashboard restart)",
            stopDashboard:
                "Stop dashboard container (same as zd dashboard stop)",
            refreshStatus:
                "Fetch latest instance status (zd status JSON — Docker health, ports, paths)",
            themeDark:
                "Toggle light / dark dashboard theme (saved in browser)",
            themeSwitchToDark: "Switch to dark theme (saved in browser)",
            themeSwitchToLight: "Switch to light theme (saved in browser)",
            viewCards:
                "Card layout — one instance per card, click card to expand details",
            viewTable:
                "Table layout — compact rows, click a row to expand details",
            sortKey: "Choose what to sort instances by",
            sortDir: "Ascending (A→Z, oldest first) or descending",
            tableSortBy: "Sort by {column}",
            tableSortToggle: "Toggle sort direction ({column})",
            statusLegend:
                "Open legend — instance and database container colors and Docker health labels",
            about: "About Znuny-Dev — what it is, repository and support links",
        },
        copy: {
            clickToCopy: "Click to copy to clipboard",
            copiedDefault: "Copied",
            copyFailed: "Copy failed",
            directoryCopied: "Directory copied",
            hostWorkspaceCopied: "Host workspace copied",
            dbUrlCopied: "DB URL copied",
        },
        health: {
            targetInstance: "Instance container",
            targetDatabase: "Database container",
            instanceStopped:
                "is stopped. Use Start or zd start to run it again.",
            databaseStopped:
                "is not running. Shared database containers are started with zd start on any instance.",
            healthy:
                "is running. Docker health check passed — service responds as expected.",
            unhealthy:
                "is running but Docker health check failed. Check logs (zd log / container-log).",
            stoppedState: "reports stopped state.",
            noHealthCheck:
                "is running. No Docker health check configured for this container.",
            running: "is running.",
            statusUnknown: "status: {health}.",
        },
        action: {
            start:
                "zd start — start Docker containers for this framework instance.",
            stop: "zd stop — stop containers. Instance data and volumes are kept.",
            restart:
                "zd restart — stop and start containers (reload Apache / services).",
            build:
                "zd build — rebuild the Docker image for this instance (after Dockerfile changes).",
            remove:
                "zd remove — delete instance, containers, volumes, and the framework folder (irreversible).",
            dbStart: "Start the database Docker container for this instance.",
            dbStop: "Stop the database Docker container for this instance.",
            dbRestart: "Restart the database Docker container for this instance.",
            dbSharedNote:
                "Shared database — start/stop/restart affects all instances using this container.",
            dbSharedConfirm:
                "Shared database {container} is used by multiple instances. Continue?",
            instanceActionsMenu: "Open instance actions",
            dbActionsMenu: "Open database container actions",
        },
        link: {
            openNewTab: "Open in new tab: {url}",
            openFinder: "Open in Finder / Explorer: {path}",
            openerDown: "Run zd dashboard restart",
            openIde: "Open in {ide}: {path}",
            moreIdes: "Open in another editor",
            moreIdesMenu: "Other editors on this system",
            frameworkWeb: "Open Znuny web interface: {url}",
        },
        packages: {
            view: "Linked packages and tools. Instance is stopped, so this list is read-only",
            manage: "Link or unlink packages and dev tools",
            apply:
                "Apply link and unlink changes",
            filter: "Filter the package list",
            unlinkAll:
                "Uncheck every linked package and tool that still exists on disk",
            dbinstall:
                "Module::Database::Install for each newly linked package (zd dbinstall)",
            codeinstall:
                "Module::Code::Install for each newly linked package (zd codeinstall)",
            dbuninstall:
                "Module::Database::Uninstall for each unlinked package (zd dbuninstall)",
            codeuninstall:
                "Module::Code::Uninstall for each unlinked package (zd codeuninstall)",
            rebuild: "Rebuild Config — Maint::Config::Rebuild (zd rebuild)",
            config:
                "Delete Cache — Maint::Cache::Delete and Maint::Loader::CacheCleanup (zd delete)",
        },
        login: {
            titlePrefix: "Login · ",
            titleSeparator: " / ",
            companyPrefix: "company: ",
        },
        statusDot: {
            instance: {
                healthy:
                    "OK — instance and database running, no failed health checks",
                warning:
                    "Warning — instance or database stopped or not running",
                error:
                    "Error — instance or database Docker health check failed",
            },
            container: {
                healthy:
                    "Database OK — running, Docker health passed or not configured",
                warning:
                    "Database warning — container not running or reports stopped",
                error: "Database error — Docker health check failed",
            },
        },
        legend: {
            dialogTitle: "Legend",
            close: "Close legend",
            dotHeading: "Summary dot",
            pillHeading: "Docker health pill",
            colIndicator: "Indicator",
            colDescription: "Description",
            dotOk:
                "OK — instance and database running, no failed health checks",
            dotWarning:
                "Warning — instance or database stopped or not running",
            dotError:
                "Error — instance or database Docker health check failed",
            pillHealthy:
                "Container is running. Docker health check passed.",
            pillUnhealthy:
                "Container is running but Docker health check failed.",
            pillNoHealthCheck:
                "Container is running. No Docker health check configured.",
            pillRunning: "Container is running.",
            pillUnknown: "Unknown health status reported by Docker.",
            pillStopped: "Container is stopped.",
        },
        expand: {
            card: "Click card to show or hide details (DB URL, paths, git branch, …)",
            tableRow:
                "Click row to show or hide details (DB URL, paths, git branch, …)",
        },
        generatedAt: "Status snapshot from last Refresh: {time}",
        confirm: {
            cancel: "Close dialog, nothing changes",
            delete: "Confirm delete — runs zd remove (irreversible)",
        },
        about: {
            close: "Close about dialog",
        },
    };

    i18n.translateObject(TOOLTIPS);

    function setElementTooltip(el, text) {
        if (el && text) {
            el.title = text;
        }
    }

    function tooltipFormat(template, vars) {
        var out = String(template);
        vars = vars || {};
        Object.keys(vars).forEach(function (key) {
            out = out.split("{" + key + "}").join(String(vars[key]));
        });
        return out;
    }

    function applyStaticTooltips() {
        setElementTooltip(
            document.getElementById("site-title-reload"),
            TOOLTIPS.ui.reloadPage
        );
        setElementTooltip(
            document.getElementById("btn-dashboard-restart"),
            TOOLTIPS.ui.restartDashboard
        );
        setElementTooltip(
            document.getElementById("btn-dashboard-stop"),
            TOOLTIPS.ui.stopDashboard
        );
        setElementTooltip(
            document.getElementById("btn-refresh"),
            TOOLTIPS.ui.refreshStatus
        );

        setElementTooltip(
            document.getElementById("view-cards"),
            TOOLTIPS.ui.viewCards
        );
        setElementTooltip(
            document.getElementById("view-table"),
            TOOLTIPS.ui.viewTable
        );
        setElementTooltip(
            document.getElementById("sort-key"),
            TOOLTIPS.ui.sortKey
        );
        setElementTooltip(
            document.getElementById("sort-dir"),
            TOOLTIPS.ui.sortDir
        );

        setElementTooltip(
            document.querySelector("#confirm-dialog [data-confirm='0']"),
            TOOLTIPS.confirm.cancel
        );
        setElementTooltip(
            document.getElementById("btn-status-legend"),
            TOOLTIPS.ui.statusLegend
        );
        setElementTooltip(
            document.querySelector("#status-legend-dialog .app-dialog-x"),
            TOOLTIPS.legend.close
        );
        setElementTooltip(document.getElementById("btn-about"), TOOLTIPS.ui.about);
        setElementTooltip(
            document.querySelector("#about-dialog .app-dialog-x"),
            TOOLTIPS.about.close
        );
    }

    function syncAppDialogBodyClass() {
        var ids = [
            "confirm-dialog",
            "about-dialog",
            "status-legend-dialog",
            "service-dialog",
            "packages-dialog",
        ];
        var i;
        var open = false;
        for (i = 0; i < ids.length; i++) {
            var el = document.getElementById(ids[i]);
            if (el && !el.hidden) {
                open = true;
                break;
            }
        }
        if (open) {
            document.body.classList.add("app-dialog-open");
        } else {
            document.body.classList.remove("app-dialog-open");
        }
    }

    function openAboutDialog() {
        var dlg = document.getElementById("about-dialog");
        if (!dlg) {
            return;
        }
        dlg.hidden = false;
        document.body.classList.add("app-dialog-open");
        var closeBtn = dlg.querySelector(".app-dialog-x");
        if (closeBtn) {
            closeBtn.focus();
        }
    }

    function closeAboutDialog() {
        var dlg = document.getElementById("about-dialog");
        if (!dlg || dlg.hidden) {
            return;
        }
        dlg.hidden = true;
        syncAppDialogBodyClass();
        var btn = document.getElementById("btn-about");
        if (btn) {
            btn.focus();
        }
    }

    function bindAppMenu() {
        var menu = document.getElementById("app-menu");
        function close() {
            if (menu.matches(":popover-open")) {
                menu.hidePopover();
            }
        }
        menu.addEventListener("beforetoggle", function (e) {
            if (e.newState !== "open") {
                return;
            }
            var button = document
                .getElementById("menu-button")
                .getBoundingClientRect();
            var width = document.documentElement.clientWidth;
            menu.style.top = button.bottom + 6 + "px";
            menu.style.right =
                Math.max(8, Math.min(width - button.right, width - 216)) + "px";
        });
        menu.addEventListener("click", close);
        window.addEventListener("scroll", close, { passive: true });
        window.addEventListener("resize", close);
    }

    function renderSettingsView() {
        var stored = getStoredTheme();
        document.getElementById("settings-theme").value =
            stored === "light" || stored === "dark" ? stored : "";
        document.getElementById("settings-lang").value =
            (window.ZnunyDashboardI18n && window.ZnunyDashboardI18n.language) || "en";

        var ides = dashboardConfig.available_ides || [];
        var select = document.getElementById("settings-ide");
        var fromEnv = getConfiguredIde();
        select.textContent = "";
        select.appendChild(
            new Option(
                fromEnv ? "From .env (" + fromEnv.label + ")" : "No editor found",
                ""
            )
        );
        ides.forEach(function (ide) {
            select.appendChild(new Option(ide.label, ide.id));
        });
        var chosen = getStoredIde();
        select.value = chosen ? chosen.id : "";
        select.disabled = !ides.length;
    }

    function syncPageView() {
        var onSettings = window.location.hash === "#settings";
        document.getElementById("dashboard-main").hidden = onSettings;
        var toolbar = document.getElementById("instances-toolbar");
        toolbar.classList.toggle("is-settings", onSettings);
        toolbar.querySelector(".sort-group").hidden = onSettings;
        document.getElementById("settings-view").hidden = !onSettings;
        var menuItem = document.getElementById("btn-settings");
        if (onSettings) {
            menuItem.setAttribute("aria-current", "page");
            renderSettingsView();
        } else {
            menuItem.removeAttribute("aria-current");
        }
    }

    function openSettingsView() {
        if (window.location.hash !== "#settings") {
            window.location.hash = "#settings";
        } else {
            syncPageView();
        }
    }

    function closeSettingsView() {
        if (window.location.hash === "#settings") {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
        syncPageView();
    }

    function showSavedFeedback() {
        var id = beginOperation("Saving…");
        window.setTimeout(function () {
            endOperation(id);
            showBriefMessage("Saved", { durationMs: 1800 });
        }, 260);
    }

    function onSettingsThemeChange() {
        var mode = document.getElementById("settings-theme").value;
        try {
            if (mode) {
                localStorage.setItem(themeKey, mode);
            } else {
                localStorage.removeItem(themeKey);
            }
        } catch (e) {}
        applyTheme(mode);
        syncThemeSwitch();
        showSavedFeedback();
    }

    function onSettingsIdeChange() {
        setStored(storageIde, document.getElementById("settings-ide").value);
        if (lastData) {
            renderView();
        }
        showSavedFeedback();
    }

    function openStatusLegendDialog() {
        var dlg = document.getElementById("status-legend-dialog");
        if (!dlg) {
            return;
        }
        dlg.hidden = false;
        document.body.classList.add("app-dialog-open");
        var closeBtn = dlg.querySelector(".app-dialog-x");
        if (closeBtn) {
            closeBtn.focus();
        }
    }

    function closeStatusLegendDialog() {
        var dlg = document.getElementById("status-legend-dialog");
        if (!dlg || dlg.hidden) {
            return;
        }
        dlg.hidden = true;
        syncAppDialogBodyClass();
        var btn = document.getElementById("btn-status-legend");
        if (btn) {
            btn.focus();
        }
    }

    var STATUS_LEGEND_PILL_STATES = [
        { health: "healthy", running: true, descKey: "pillHealthy" },
        { health: "no-health-check", running: true, descKey: "pillNoHealthCheck" },
        { health: "", running: true, descKey: "pillRunning" },
        { health: "unknown", running: true, descKey: "pillUnknown" },
        { health: "stopped", running: false, descKey: "pillStopped" },
        { health: "unhealthy", running: true, descKey: "pillUnhealthy" },
    ];

    var STATUS_LEGEND_DOT_STATES = [
        { cls: "", key: "dotOk" },
        { cls: "warning", key: "dotWarning" },
        { cls: "error", key: "dotError" },
    ];

    function statusLegendGridHeadHtml() {
        return (
            '<li class="status-legend-grid-head">' +
            '<span class="status-legend-col-label">' +
            escapeHtml(TOOLTIPS.legend.colIndicator) +
            "</span>" +
            '<span class="status-legend-col-label">' +
            escapeHtml(TOOLTIPS.legend.colDescription) +
            "</span>" +
            "</li>"
        );
    }

    function statusLegendDotsHtml() {
        var html = '<div class="status-legend-block status-legend-block-dots">';
        html +=
            '<h4 class="status-legend-subheading">' +
            escapeHtml(TOOLTIPS.legend.dotHeading) +
            "</h4>";
        html += '<ul class="status-legend-grid status-legend-grid-dots">';
        html += statusLegendGridHeadHtml();
        var dotTips = TOOLTIPS.statusDot.instance;
        var i;
        for (i = 0; i < STATUS_LEGEND_DOT_STATES.length; i++) {
            var dotState = STATUS_LEGEND_DOT_STATES[i];
            var dotExtra = dotState.cls ? " " + dotState.cls : "";
            var dotTip =
                dotState.cls === "error"
                    ? dotTips.error
                    : dotState.cls === "warning"
                      ? dotTips.warning
                      : dotTips.healthy;
            html += '<li class="status-legend-grid-row">';
            html += '<span class="status-legend-col-mark">';
            html +=
                '<span class="instance-status status-dot status-legend-dot' +
                dotExtra +
                '" title="' +
                escapeHtml(dotTip) +
                '"></span>';
            html += "</span>";
            html +=
                '<span class="status-legend-col-desc">' +
                escapeHtml(TOOLTIPS.legend[dotState.key]) +
                "</span>";
            html += "</li>";
        }
        html += "</ul></div>";
        return html;
    }

    function statusLegendPillsHtml() {
        var html = '<div class="status-legend-block status-legend-block-pills">';
        html +=
            '<h4 class="status-legend-subheading">' +
            escapeHtml(TOOLTIPS.legend.pillHeading) +
            "</h4>";
        html += '<ul class="status-legend-grid status-legend-grid-pills">';
        html += statusLegendGridHeadHtml();
        var i;
        for (i = 0; i < STATUS_LEGEND_PILL_STATES.length; i++) {
            var pillState = STATUS_LEGEND_PILL_STATES[i];
            html += '<li class="status-legend-grid-row">';
            html += '<span class="status-legend-col-mark">';
            html +=
                healthPill(pillState.health, pillState.running, "instance");
            html += "</span>";
            html +=
                '<span class="status-legend-col-desc">' +
                escapeHtml(TOOLTIPS.legend[pillState.descKey]) +
                "</span>";
            html += "</li>";
        }
        html += "</ul></div>";
        return html;
    }

    function renderStatusLegend() {
        var root = document.getElementById("status-legend-body");
        if (!root) {
            return;
        }
        var html = '<div class="status-legend-sections status-legend-sections-stack">';
        html += statusLegendDotsHtml();
        html += statusLegendPillsHtml();
        html += "</div>";
        root.innerHTML = html;
    }

    function statusDotTooltipForKind(dotClass, kind) {
        var tips =
            kind === "database"
                ? TOOLTIPS.statusDot.container
                : TOOLTIPS.statusDot.instance;
        if (dotClass === "error") {
            return tips.error;
        }
        if (dotClass === "warning") {
            return tips.warning;
        }
        return tips.healthy;
    }

    function instanceStatusDotTooltip(row) {
        return statusDotTooltipForKind(
            instanceStatusDotClass(row),
            "instance"
        );
    }

    function instanceStatusDotHtml(row) {
        var dotClass = instanceStatusDotClass(row);
        var extra = dotClass ? " " + dotClass : "";
        return (
            '<span class="instance-status status-dot' +
            extra +
            '" title="' +
            escapeHtml(instanceStatusDotTooltip(row)) +
            '"></span>'
        );
    }

    /** Message card (bottom-right): concurrent zd / status — returns id for endOperation. */
    function beginOperation(label, opt) {
        opt = opt || {};
        var id = nextOperationId++;
        var panel = document.getElementById("global-message-panel");
        if (!panel) {
            return id;
        }
        var item = document.createElement("div");
        item.className = "zd-message";
        if (opt.tone === "ok") {
            item.classList.add("zd-message-ok");
        } else if (opt.tone === "error") {
            item.classList.add("zd-message-error");
        }
        item.setAttribute("data-op-id", String(id));
        if (opt.spinner !== false) {
            var spin = document.createElement("span");
            spin.className = "zd-message-spinner";
            spin.setAttribute("aria-hidden", "true");
            item.appendChild(spin);
        }
        var lab = document.createElement("span");
        lab.className = "zd-message-label";
        lab.textContent = label;
        item.appendChild(lab);
        panel.appendChild(item);
        panel.hidden = false;
        panel.setAttribute("aria-hidden", "false");
        return id;
    }

    /** Short message in the same message stack as loadStatus (no spinner). */
    function showBriefMessage(label, opt) {
        opt = opt || {};
        var id = beginOperation(label, {
            spinner: false,
            tone: opt.tone || "ok",
        });
        window.setTimeout(function () {
            endOperation(id);
        }, opt.durationMs || 2000);
        return id;
    }

    function endOperation(id) {
        var panel = document.getElementById("global-message-panel");
        if (!panel) {
            return;
        }
        var item = panel.querySelector('[data-op-id="' + String(id) + '"]');
        if (item) {
            item.remove();
        }
        if (panel.children.length === 0) {
            panel.hidden = true;
            panel.setAttribute("aria-hidden", "true");
        }
    }

    function setOperationLabel(id, label) {
        var panel = document.getElementById("global-message-panel");
        if (!panel) {
            return;
        }
        var item = panel.querySelector(
            '[data-op-id="' + String(id) + '"] .zd-message-label'
        );
        if (item) {
            item.textContent = label;
        }
    }

    function getStoredTheme() {
        try {
            return localStorage.getItem(themeKey);
        } catch (e) {
            return null;
        }
    }

    function applyTheme(mode) {
        document.body.classList.remove("theme-light", "theme-dark");
        if (mode === "light") {
            document.body.classList.add("theme-light");
        } else if (mode === "dark") {
            document.body.classList.add("theme-dark");
        }
    }

    var themePreferenceListenerBound = false;

    function syncThemeSwitch() {
        var input = document.getElementById("theme-toggle");
        if (!input) {
            return;
        }
        var prefersDark = window.matchMedia("(prefers-color-scheme: dark)")
            .matches;
        var hasLight = document.body.classList.contains("theme-light");
        var hasDark = document.body.classList.contains("theme-dark");
        var isDark;
        if (hasDark) {
            isDark = true;
        } else if (hasLight) {
            isDark = false;
        } else {
            isDark = prefersDark;
        }
        input.checked = isDark;
        var themeLabel = document.querySelector("label.toggle-switch-theme");
        var themeTip = isDark
            ? TOOLTIPS.ui.themeSwitchToLight
            : TOOLTIPS.ui.themeSwitchToDark;
        input.setAttribute(
            "aria-label",
            isDark ? "Switch to light theme" : "Switch to dark theme"
        );
        setElementTooltip(themeLabel, themeTip);
    }

    function initTheme() {
        var stored = getStoredTheme();
        if (stored === "light" || stored === "dark") {
            applyTheme(stored);
        } else {
            applyTheme("");
        }
        syncThemeSwitch();
        if (!themePreferenceListenerBound) {
            themePreferenceListenerBound = true;
            var mq = window.matchMedia("(prefers-color-scheme: dark)");
            var onPrefChange = function () {
                var s = getStoredTheme();
                if (s !== "light" && s !== "dark") {
                    syncThemeSwitch();
                }
            };
            if (mq.addEventListener) {
                mq.addEventListener("change", onPrefChange);
            } else {
                mq.addListener(onPrefChange);
            }
        }
    }

    function onThemeSwitchChange() {
        var input = document.getElementById("theme-toggle");
        var mode = input.checked ? "dark" : "light";
        try {
            localStorage.setItem(themeKey, mode);
        } catch (e) {}
        applyTheme(mode);
        syncThemeSwitch();
        if (!document.getElementById("settings-view").hidden) {
            document.getElementById("settings-theme").value = mode;
        }
    }

    function escapeHtml(s) {
        return String(s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function copyTextToClipboard(text) {
        if (!text) {
            return Promise.reject(new Error("empty"));
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
            var ta = document.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            try {
                if (document.execCommand("copy")) {
                    resolve();
                } else {
                    reject(new Error("copy failed"));
                }
            } catch (err) {
                reject(err);
            } finally {
                document.body.removeChild(ta);
            }
        });
    }

    function copyableValueHtml(text, opt) {
        opt = opt || {};
        var t = text && String(text).trim();
        if (!t) {
            return '<span class="cell-muted">—</span>';
        }
        var messageLabel = opt.label || TOOLTIPS.copy.copiedDefault;
        return (
            '<button type="button" class="copy-on-click" data-copy-text="' +
            escapeHtml(t) +
            '" data-copy-label="' +
            escapeHtml(messageLabel) +
            '" title="' +
            escapeHtml(TOOLTIPS.copy.clickToCopy) +
            '">' +
            "<code>" +
            escapeHtml(t) +
            "</code></button>"
        );
    }

    function copyableDetailRow(label, text, copyMessageLabel) {
        return detailRow(
            label,
            copyableValueHtml(text, {
                label: copyMessageLabel || label + " copied",
            })
        );
    }

    function handleCopyClick(btn) {
        var copyText = btn.getAttribute("data-copy-text") || "";
        var messageLabel = btn.getAttribute("data-copy-label") || TOOLTIPS.copy.copiedDefault;
        return copyTextToClipboard(copyText)
            .then(function () {
                showBriefMessage(messageLabel, { tone: "ok" });
            })
            .catch(function () {
                showBriefMessage(TOOLTIPS.copy.copyFailed, { tone: "error" });
            });
    }

    function getStored(key, allowed, fallback) {
        try {
            var v = localStorage.getItem(key);
            if (allowed.indexOf(v) !== -1) {
                return v;
            }
        } catch (e) {}
        return fallback;
    }

    function setStored(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {}
    }

    function healthStatusTooltip(health, running, kind) {
        kind = kind || "instance";
        var target =
            kind === "database"
                ? TOOLTIPS.health.targetDatabase
                : TOOLTIPS.health.targetInstance;

        if (!running) {
            return (
                target +
                " " +
                (kind === "database"
                    ? TOOLTIPS.health.databaseStopped
                    : TOOLTIPS.health.instanceStopped)
            );
        }

        var h = (health || "").toLowerCase();
        if (h === "healthy") {
            return target + " " + TOOLTIPS.health.healthy;
        }
        if (h === "unhealthy") {
            return target + " " + TOOLTIPS.health.unhealthy;
        }
        if (h === "stopped") {
            return target + " " + TOOLTIPS.health.stoppedState;
        }
        if (h === "no-health-check") {
            return target + " " + TOOLTIPS.health.noHealthCheck;
        }
        if (h === "running" || !h) {
            return target + " " + TOOLTIPS.health.running;
        }
        return tooltipFormat(TOOLTIPS.health.statusUnknown, { health: health });
    }

    function healthPill(health, running, kind) {
        var h = (health || "").toLowerCase();
        var cls = "neutral";
        if (!running) {
            cls = "warn";
        } else if (h === "healthy") {
            cls = "ok";
        } else if (h === "unhealthy") {
            cls = "bad";
        } else if (h === "stopped") {
            cls = "warn";
        } else {
            cls = "ok";
        }
        var label = running ? health || "running" : "stopped";
        var tooltip = healthStatusTooltip(health, running, kind);
        var statusKindClass =
            kind === "database" ? "container-status" : "instance-status";
        return (
            '<span class="pill ' +
            cls +
            " " +
            statusKindClass +
            '" title="' +
            escapeHtml(tooltip) +
            '">' +
            escapeHtml(label) +
            "</span>"
        );
    }

    /** Single-container state for summary dot (instance or database). */
    function containerSummaryState(container) {
        if (!container || !container.running) {
            return "stopped";
        }
        var h = (container.health || "").toLowerCase();
        if (h === "unhealthy") {
            return "unhealthy";
        }
        if (h === "stopped") {
            return "stopped";
        }
        return "ok";
    }

    /**
     * Summary dot for a framework row: instance + database combined.
     * Error if either health check failed; warning if either stopped; OK only if both running.
     */
    function instanceStatusDotClass(row) {
        var inst = row.instance || {};
        var db = row.database || {};
        var hasDb = !!(db.container && String(db.container).trim());
        var instState = containerSummaryState(inst);
        var dbState = hasDb ? containerSummaryState(db) : "ok";
        if (instState === "unhealthy" || dbState === "unhealthy") {
            return "error";
        }
        if (instState === "stopped" || dbState === "stopped") {
            return "warning";
        }
        return "";
    }

    /** Numeric rank for status sort: lower = worse / less healthy */
    function statusRank(row) {
        var dotClass = instanceStatusDotClass(row);
        if (dotClass === "error") {
            return 0;
        }
        if (dotClass === "warning") {
            return 1;
        }
        return 4;
    }

    /** Parse Docker / ISO time (RFC3339, optional nano fraction). */
    function dockerTimeMs(s) {
        if (!s) {
            return null;
        }
        s = String(s).trim();
        if (!s) {
            return null;
        }
        var t = Date.parse(s);
        if (isNaN(t)) {
            var relaxed = s.replace(/(\.\d{3})\d+/, "$1");
            if (relaxed !== s) {
                t = Date.parse(relaxed);
            }
        }
        if (isNaN(t)) {
            return null;
        }
        return t;
    }

    function isDockerZeroStartedAt(s) {
        return String(s || "").indexOf("0001-01-01") === 0;
    }

    function effectiveCreatedMs(inst) {
        var st = inst.started_at;
        if (st && !isDockerZeroStartedAt(st)) {
            var ms = dockerTimeMs(st);
            if (ms !== null) {
                return ms;
            }
        }
        return dockerTimeMs(inst.created_at);
    }

    /** Numeric host port for sort; missing or invalid values sort last. */
    function effectivePortNum(row) {
        var port = String(row.port || "").trim();
        if (port) {
            var n = parseInt(port, 10);
            if (!isNaN(n)) {
                return n;
            }
        }
        var web = ((row.configuration || {}).web_interface || "").trim();
        if (web) {
            try {
                var u = new URL(web);
                if (u.port) {
                    var p = parseInt(u.port, 10);
                    if (!isNaN(p)) {
                        return p;
                    }
                }
                if (u.protocol === "http:") {
                    return 80;
                }
                if (u.protocol === "https:") {
                    return 443;
                }
            } catch (ignore) {}
        }
        return null;
    }

    function cmpLocaleField(valueA, valueB, asc) {
        var sa = String(valueA || "").trim();
        var sb = String(valueB || "").trim();
        var aMissing = !sa;
        var bMissing = !sb;
        if (aMissing !== bMissing) {
            return aMissing ? 1 : -1;
        }
        var d = sa.localeCompare(sb, undefined, { sensitivity: "base" });
        return asc ? d : -d;
    }

    function createdDateObj(inst) {
        var st = inst.started_at;
        if (st && !isDockerZeroStartedAt(st)) {
            var d = new Date(String(st).trim());
            if (!isNaN(d.getTime())) {
                return d;
            }
        }
        if (inst.created_at) {
            var dc = new Date(String(inst.created_at).trim());
            if (!isNaN(dc.getTime())) {
                return dc;
            }
        }
        return null;
    }

    function formatCreated(inst) {
        var d = createdDateObj(inst);
        if (d) {
            return escapeHtml(d.toLocaleString());
        }
        if (inst.created_at) {
            return formatStartedAt(inst.created_at);
        }
        return formatStartedAt(inst.started_at || "");
    }

    function formatCreatedShort(inst) {
        var d = createdDateObj(inst);
        if (!d) {
            return formatCreated(inst);
        }
        var day = String(d.getDate()).padStart(2, "0");
        var month = String(d.getMonth() + 1).padStart(2, "0");
        var dateText = day + "." + month + "." + d.getFullYear();
        return (
            '<span class="cell-created" title="' +
            escapeHtml(d.toLocaleString()) +
            '">' +
            escapeHtml(dateText) +
            "</span>"
        );
    }

    function formatStartedAt(s) {
        if (!s) {
            return "—";
        }
        var d = new Date(s);
        if (isNaN(d.getTime())) {
            return escapeHtml(String(s));
        }
        return escapeHtml(d.toLocaleString());
    }

    function detailRow(label, valueHtml) {
        return (
            "<tr>" +
            '<th scope="row" class="detail-label">' +
            escapeHtml(label) +
            "</th>" +
            '<td class="detail-value">' +
            valueHtml +
            "</td>" +
            "</tr>"
        );
    }

    function actionDropdownItemHtml(cmd, fw, label, tooltip, opt) {
        opt = opt || {};
        var cls = "actions-menu-item zd-action-btn";
        if (opt.danger) {
            cls += " actions-menu-item-danger";
        }
        var html =
            '<button type="button" class="' +
            cls +
            '" role="menuitem" data-zd-command="' +
            escapeHtml(cmd) +
            '" data-framework="' +
            fw +
            '"';
        if (opt.sharedDb) {
            html += ' data-shared-db="1"';
        }
        if (opt.dbContainer) {
            html += ' data-db-container="' + escapeHtml(opt.dbContainer) + '"';
        }
        html +=
            ' title="' +
            escapeHtml(tooltip) +
            '">' +
            escapeHtml(label) +
            "</button>";
        return html;
    }

    function renderActionsDropdown(kind, label, ariaLabel, bodyHtml) {
        return (
            '<div class="actions-menu actions-menu-' +
            kind +
            '" role="group" aria-label="' +
            escapeHtml(ariaLabel) +
            '">' +
            '<button type="button" class="btn btn-secondary btn-compact actions-menu-toggle" aria-expanded="false" aria-haspopup="menu" title="' +
            escapeHtml(ariaLabel) +
            '">' +
            escapeHtml(label) +
            "</button>" +
            '<div class="actions-menu-dropdown" role="menu" hidden>' +
            bodyHtml +
            "</div></div>"
        );
    }

    function renderTableInstanceActionsDropdown(row) {
        var fw = row.framework || "";
        var inst = row.instance || {};
        var running = !!inst.running;
        var safeFw = escapeHtml(fw);
        var body = "";
        if (running) {
            body += actionDropdownItemHtml(
                "stop",
                safeFw,
                "Stop",
                TOOLTIPS.action.stop
            );
            body += actionDropdownItemHtml(
                "restart",
                safeFw,
                "Restart",
                TOOLTIPS.action.restart
            );
        } else {
            body += actionDropdownItemHtml(
                "start",
                safeFw,
                "Start",
                TOOLTIPS.action.start
            );
        }
        body += actionDropdownItemHtml(
            "build",
            safeFw,
            "Build",
            TOOLTIPS.action.build
        );
        body += actionDropdownItemHtml(
            "remove",
            safeFw,
            "Delete",
            TOOLTIPS.action.remove,
            { danger: true }
        );
        return renderActionsDropdown(
            "instance",
            "Instance",
            TOOLTIPS.action.instanceActionsMenu,
            body
        );
    }

    function renderTableDbActionsDropdown(row) {
        var fw = row.framework || "";
        var db = row.database || {};
        var cfg = row.configuration || {};
        var dbRunning = !!db.running;
        var sharedDb =
            String(cfg.instance_mode || "shared").toLowerCase() === "shared";
        var safeFw = escapeHtml(fw);
        var body = "";
        if (sharedDb) {
            body +=
                '<p class="actions-menu-note">' +
                escapeHtml(TOOLTIPS.action.dbSharedNote) +
                "</p>";
        }
        var dbOpt = {
            sharedDb: sharedDb,
            dbContainer: db.container || "",
        };
        if (dbRunning) {
            body += actionDropdownItemHtml(
                "db-stop",
                safeFw,
                "Stop",
                TOOLTIPS.action.dbStop,
                dbOpt
            );
            body += actionDropdownItemHtml(
                "db-restart",
                safeFw,
                "Restart",
                TOOLTIPS.action.dbRestart,
                dbOpt
            );
        } else {
            body += actionDropdownItemHtml(
                "db-start",
                safeFw,
                "Start",
                TOOLTIPS.action.dbStart,
                dbOpt
            );
        }
        return renderActionsDropdown(
            "database",
            "Database",
            TOOLTIPS.action.dbActionsMenu,
            body
        );
    }

    function renderActionsCell(row) {
        var db = row.database || {};
        var hasDb = !!(db.container && String(db.container).trim());
        var html =
            '<div class="cell-actions-toolbar instance-actions" role="group" aria-label="Instance and database actions">';
        html += renderTableInstanceActionsDropdown(row);
        if (hasDb) {
            html += renderTableDbActionsDropdown(row);
        }
        html += "</div>";
        return html;
    }

    function clearTableDropdownPadding() {
        var wraps = document.querySelectorAll(".instances-table-wrap");
        var i;
        for (i = 0; i < wraps.length; i++) {
            wraps[i].style.paddingBottom = "";
        }
    }

    function resetActionsDropdownPlacement(menu) {
        var panel = menu.querySelector(".actions-menu-dropdown");
        if (panel) {
            panel.classList.remove("actions-menu-dropdown-up");
        }
    }

    function placeActionsDropdown(menu, panel) {
        panel.classList.remove("actions-menu-dropdown-up");
        clearTableDropdownPadding();
        var toggle = menu.querySelector(".actions-menu-toggle");
        if (!toggle) {
            return;
        }
        var toggleRect = toggle.getBoundingClientRect();
        var panelHeight = panel.offsetHeight;
        var gap = 6;
        var limitBottom = window.innerHeight - 8;
        var limitTop = 8;
        var wrap = menu.closest(".instances-table-wrap");
        if (wrap) {
            var wrapRect = wrap.getBoundingClientRect();
            if (wrapRect.bottom < limitBottom) {
                limitBottom = wrapRect.bottom;
            }
            if (wrapRect.top > limitTop) {
                limitTop = wrapRect.top;
            }
        }
        var spaceBelow = limitBottom - toggleRect.bottom - gap;
        var spaceAbove = toggleRect.top - limitTop - gap;
        if (spaceBelow >= panelHeight) {
            return;
        }
        if (spaceAbove >= panelHeight) {
            panel.classList.add("actions-menu-dropdown-up");
            return;
        }
        if (wrap && spaceBelow < panelHeight) {
            wrap.style.paddingBottom = panelHeight - spaceBelow + gap + "px";
        }
    }

    function closeAllActionsDropdowns() {
        var openMenus = document.querySelectorAll(".actions-menu-open");
        var i;
        for (i = 0; i < openMenus.length; i++) {
            var menu = openMenus[i];
            var panel = menu.querySelector(".actions-menu-dropdown");
            var toggle = menu.querySelector(".actions-menu-toggle");
            if (panel) {
                panel.hidden = true;
            }
            if (toggle) {
                toggle.setAttribute("aria-expanded", "false");
            }
            resetActionsDropdownPlacement(menu);
            menu.classList.remove("actions-menu-open");
        }
        clearTableDropdownPadding();
    }

    function toggleActionsDropdown(toggleBtn) {
        if (
            toggleBtn.disabled ||
            toggleBtn.getAttribute("aria-disabled") === "true"
        ) {
            return;
        }
        var menu = toggleBtn.closest(".actions-menu");
        if (!menu) {
            return;
        }
        var panel = menu.querySelector(".actions-menu-dropdown");
        if (!panel) {
            return;
        }
        var willOpen = panel.hidden;
        closeAllActionsDropdowns();
        if (willOpen) {
            panel.hidden = false;
            toggleBtn.setAttribute("aria-expanded", "true");
            menu.classList.add("actions-menu-open");
            placeActionsDropdown(menu, panel);
        }
    }

    function confirmSharedDbAction(containerName) {
        return Promise.resolve(
            window.confirm(
                tooltipFormat(TOOLTIPS.action.dbSharedConfirm, {
                    container: containerName || "database",
                })
            )
        );
    }

    function runZdActionFromButton(zdBtn) {
        var cmd = zdBtn.getAttribute("data-zd-command") || "";
        var fw = zdBtn.getAttribute("data-framework") || "";
        var actions =
            zdBtn.closest(".cell-actions-toolbar") ||
            zdBtn.closest(".actions-menu") ||
            zdBtn.closest(".instance-actions");
        if (!cmd || !fw || !actions) {
            return;
        }

        function execute() {
            closeAllActionsDropdowns();
            postZdCommand(cmd, fw, actions);
        }

        if (cmd === "remove") {
            confirmDelete(fw).then(function (ok) {
                if (ok) {
                    execute();
                }
            });
            return;
        }

        if (
            zdBtn.getAttribute("data-shared-db") === "1" &&
            (cmd === "db-stop" || cmd === "db-restart")
        ) {
            confirmSharedDbAction(
                zdBtn.getAttribute("data-db-container") || ""
            ).then(function (ok) {
                if (ok) {
                    execute();
                }
            });
            return;
        }

        execute();
    }

    var confirmDone = null;

    /** options: title, html (trusted markup), action, tip */
    function openConfirm(options) {
        var dlg = document.getElementById("confirm-dialog");
        var ok = dlg.querySelector("button[data-confirm='1']");
        document.getElementById("confirm-dialog-title").textContent =
            options.title;
        document.getElementById("confirm-dialog-message").innerHTML =
            options.html;
        ok.textContent = options.action;
        ok.title = options.tip;
        var iconName = options.icon || "trash";
        dlg.querySelectorAll(".confirm-icon svg").forEach(function (node) {
            node.toggleAttribute(
                "hidden",
                !node.classList.contains("confirm-icon-" + iconName)
            );
        });
        dlg.hidden = false;
        document.body.classList.add("app-dialog-open");
        dlg.querySelector("button.btn[data-confirm='0']").focus();
        return new Promise(function (resolve) {
            confirmDone = resolve;
        });
    }

    function confirmDelete(framework) {
        var name =
            '<span class="confirm-dialog-framework" translate="no">' +
            escapeHtml(framework) +
            "</span>";
        return openConfirm({
            title: "Delete instance?",
            html: tooltipFormat(
                i18n.translate(
                    "Delete {framework}?\nThis permanently removes containers, database, instance config, and the framework folder (frameworks/{framework})."
                ),
                { framework: name }
            ),
            action: "Delete",
            tip: TOOLTIPS.confirm.delete,
        });
    }

    function finishConfirm(ok) {
        var dlg = document.getElementById("confirm-dialog");
        dlg.hidden = true;
        syncAppDialogBodyClass();
        if (confirmDone) {
            var done = confirmDone;
            confirmDone = null;
            done(!!ok);
        }
    }

    function setInstanceActionsBusy(actionsEl, busy) {
        var buttons = actionsEl.querySelectorAll(
            ".zd-action-btn, .actions-menu-toggle"
        );
        var i;
        for (i = 0; i < buttons.length; i++) {
            buttons[i].disabled = !!busy;
        }
        if (busy) {
            actionsEl.classList.add("instance-actions--busy");
            closeAllActionsDropdowns();
        } else {
            actionsEl.classList.remove("instance-actions--busy");
        }
    }

    function detachInstanceZdProgress(actionsEl) {
        if (!actionsEl) {
            return;
        }
        var card = actionsEl.closest(".instance-card");
        var row = actionsEl.closest("tr.instance-table-main-row");
        var host = null;
        if (card) {
            host = card.querySelector(".instance-header");
        } else if (row) {
            host = row.querySelector("td.cell-actions");
        }
        if (!host) {
            host = actionsEl;
        }
        var ex = host.querySelector(".instance-zd-progress");
        if (ex) {
            ex.remove();
        }
    }

    /**
     * Indeterminate bar while zd runs: in cards between .instance-name and
     * .instance-status; in table view above .instance-actions in the actions cell.
     */
    function attachInstanceZdProgress(actionsEl, command, framework) {
        detachInstanceZdProgress(actionsEl);
        var wrap = document.createElement("div");
        wrap.className = "instance-zd-progress";
        wrap.setAttribute("role", "status");
        wrap.setAttribute("aria-label", "zd " + command + " " + framework);
        var lab = document.createElement("div");
        lab.className = "instance-zd-progress-label";
        lab.textContent = "zd " + command + " · " + framework;
        var track = document.createElement("div");
        track.className = "instance-zd-progress-track";
        var bar = document.createElement("div");
        bar.className = "instance-zd-progress-bar";
        bar.setAttribute("aria-hidden", "true");
        track.appendChild(bar);
        wrap.appendChild(lab);
        wrap.appendChild(track);

        var card = actionsEl.closest(".instance-card");
        var tableRow = actionsEl.closest("tr.instance-table-main-row");
        if (card) {
            var header = card.querySelector(".instance-header");
            var statusDot = header
                ? header.querySelector(".instance-status.status-dot")
                : null;
            if (header && statusDot) {
                header.insertBefore(wrap, statusDot);
                return;
            }
            if (header) {
                header.appendChild(wrap);
                return;
            }
        }
        if (tableRow) {
            var cell = tableRow.querySelector("td.cell-actions");
            var ia = tableRow.querySelector("td.cell-actions .instance-actions");
            if (cell && ia) {
                cell.insertBefore(wrap, ia);
                return;
            }
            if (cell) {
                cell.appendChild(wrap);
                return;
            }
        }
        actionsEl.appendChild(wrap);
    }

    function postZdCommand(command, framework, actionsEl) {
        var banner = document.getElementById("error-banner");
        if (window.location.protocol === "file:") {
            banner.hidden = false;
            banner.textContent =
                "Open this app over HTTP (e.g. zd dashboard start), not as a local HTML file.";
            return Promise.resolve();
        }
        banner.hidden = true;
        banner.textContent = "";
        setInstanceActionsBusy(actionsEl, true);
        attachInstanceZdProgress(actionsEl, command, framework);
        return fetch("/api/zd", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                command: command,
                framework: framework,
            }),
        })
            .then(function (r) {
                return r.text().then(function (text) {
                    var data = null;
                    if (text) {
                        try {
                            data = JSON.parse(text);
                        } catch (ignore) {
                            throw new Error(
                                "Invalid response (not JSON): " +
                                    text.trim().slice(0, 280)
                            );
                        }
                    }
                    if (!r.ok) {
                        var detail =
                            (data && (data.detail || data.error)) || "";
                        throw new Error(
                            detail
                                ? "HTTP " +
                                      r.status +
                                      ": " +
                                      detail
                                : "HTTP " + r.status
                        );
                    }
                    return data;
                });
            })
            .then(function () {
                return loadStatus({ showProgress: false });
            })
            .catch(function (e) {
                banner.hidden = false;
                var msg =
                    (e && e.message) || "Could not run command.";
                if (
                    e &&
                    (e.message === "Failed to fetch" ||
                        (e.name === "TypeError" &&
                            String(e.message).indexOf("fetch") !== -1))
                ) {
                    msg +=
                        " Is the dashboard running? Try: zd dashboard start (then http://127.0.0.1:9999/).";
                }
                banner.textContent = msg;
            })
            .finally(function () {
                detachInstanceZdProgress(actionsEl);
                setInstanceActionsBusy(actionsEl, false);
            });
    }

    function hasInstanceExtra(row) {
        var cfg = row.configuration || {};
        var inst = row.instance || {};
        var db = row.database || {};
        if (row.verbose) {
            return true;
        }
        if (inst.docker_status || db.docker_status) {
            return true;
        }
        if (
            (cfg.framework_index !== undefined &&
                cfg.framework_index !== null &&
                String(cfg.framework_index).trim() !== "") ||
            (cfg.framework_name && String(cfg.framework_name).trim()) ||
            (cfg.database_url && String(cfg.database_url).trim()) ||
            (cfg.database && String(cfg.database).trim()) ||
            (cfg.instance_mode && String(cfg.instance_mode).trim()) ||
            (cfg.git_branch && String(cfg.git_branch).trim()) ||
            (cfg.directory && String(cfg.directory).trim()) ||
            (cfg.host_workspace && String(cfg.host_workspace).trim()) ||
            (row.paths && (row.paths.agent || row.paths.customer)) ||
            (row.access && (row.access.root || row.access.agent || row.access.customer))
        ) {
            return true;
        }
        return false;
    }

    /** Agent/customer/public URL in detail view — opens in new tab. */
    function pathLineHtml(label, url) {
        if (!url) {
            return "";
        }
        return (
            escapeHtml(label) +
            ': <a href="' +
            escapeHtml(url) +
            '" target="_blank" rel="noopener noreferrer" title="' +
            escapeHtml(tooltipFormat(TOOLTIPS.link.openNewTab, { url: url })) +
            '"><code>' +
            escapeHtml(url) +
            "</code></a><br>"
        );
    }

    function renderInstanceExtraHtml(row) {
        var inst = row.instance || {};
        var db = row.database || {};
        var cfg = row.configuration || {};
        var html = "";
        html += '<table class="instance-detail-table"><tbody>';
        html += detailRow(
            "Instance index",
            cfg.framework_index !== undefined &&
                cfg.framework_index !== null &&
                String(cfg.framework_index).trim() !== ""
                ? escapeHtml(String(cfg.framework_index))
                : '<span class="cell-muted">—</span>'
        );
        html += detailRow(
            "Framework",
            escapeHtml(cfg.framework_name || "")
        );
        html += detailRow(
            "Git branch",
            cfg.git_branch && String(cfg.git_branch).trim()
                ? "<code>" + escapeHtml(cfg.git_branch) + "</code>"
                : '<span class="cell-muted">—</span>'
        );
        html += copyableDetailRow(
            "Directory",
            cfg.directory || "",
            TOOLTIPS.copy.directoryCopied
        );
        if (cfg.host_workspace && String(cfg.host_workspace).trim()) {
            html += copyableDetailRow(
                "Host workspace",
                String(cfg.host_workspace).trim(),
                TOOLTIPS.copy.hostWorkspaceCopied
            );
        }
        var paths = row.paths || {};
        if (paths.agent || paths.customer || paths.public) {
            var pathLines = [
                pathLineHtml("Agent", paths.agent),
                pathLineHtml("Customer", paths.customer),
                pathLineHtml("Public", paths.public),
            ]
                .filter(Boolean)
                .join("");
            html += detailRow("Paths", pathLines);
        }
        html += detailRow("Mode", escapeHtml(cfg.instance_mode || ""));
        if (cfg.database && String(cfg.database).trim()) {
            html += detailRow(
                "DB (host)",
                escapeHtml(cfg.database)
            );
        }
        if (inst.docker_status) {
            html += detailRow(
                "Instance (Docker)",
                escapeHtml(inst.docker_status)
            );
        }
        if (db.docker_status) {
            html += detailRow(
                "Database (Docker)",
                escapeHtml(db.docker_status)
            );
        }
        html += copyableDetailRow(
            "DB URL",
            cfg.database_url || "",
            TOOLTIPS.copy.dbUrlCopied
        );
        html += "</tbody></table>";
        if (row.verbose) {
            html += '<div class="verbose-block">';
            html += "<h3>Docker (verbose JSON)</h3>";
            html +=
                "<pre>" +
                escapeHtml(JSON.stringify(row.verbose, null, 2)) +
                "</pre>";
            html += "</div>";
        }
        return html;
    }

    function defaultSortDirForKey(sortKey) {
        if (sortKey === "created" || sortKey === "age") {
            return "desc";
        }
        if (sortKey === "name") {
            return "asc";
        }
        if (sortKey === "instance" || sortKey === "database") {
            return "asc";
        }
        if (sortKey === "port") {
            return "asc";
        }
        return "asc";
    }

    function persistSortAndRender() {
        updateSortDirectionLabels();
        var s = getToolbarState();
        setStored(storageSortKey, s.sortKey);
        setStored(storageSortDir, s.sortDir);
        renderView();
        renderServices(lastData);
    }

    function handleTableSortHeaderClick(sortKey) {
        var sk = document.getElementById("sort-key");
        var sd = document.getElementById("sort-dir");
        if (!sk || !sd || !sortKey) {
            return;
        }
        if (sk.value === sortKey) {
            sd.value = sd.value === "asc" ? "desc" : "asc";
        } else {
            sk.value = sortKey;
            sd.value = defaultSortDirForKey(sortKey);
        }
        persistSortAndRender();
    }

    function tableSortIndicatorHtml(active, sortDir) {
        if (active) {
            return (
                '<span class="table-sort-indicator" aria-hidden="true">' +
                (sortDir === "asc" ? "▲" : "▼") +
                "</span>"
            );
        }
        return (
            '<span class="table-sort-indicator table-sort-indicator-idle" aria-hidden="true">↕</span>'
        );
    }

    function tableSortHeaderHtml(sortKey, label, extraClass) {
        var state = getToolbarState();
        var active = state.sortKey === sortKey;
        var dir = state.sortDir;
        var ariaSort = "none";
        var tip;
        if (active) {
            ariaSort = dir === "asc" ? "ascending" : "descending";
            tip = tooltipFormat(TOOLTIPS.ui.tableSortToggle, { column: label });
        } else {
            tip = tooltipFormat(TOOLTIPS.ui.tableSortBy, { column: label });
        }
        return (
            '<th scope="col" class="table-sort-header' +
            (extraClass ? " " + extraClass : "") +
            (active ? " table-sort-active" : "") +
            '" data-sort-key="' +
            escapeHtml(sortKey) +
            '" aria-sort="' +
            ariaSort +
            '">' +
            '<button type="button" class="table-sort-btn" title="' +
            escapeHtml(tip) +
            '">' +
            escapeHtml(label) +
            tableSortIndicatorHtml(active, dir) +
            "</button></th>"
        );
    }

    function tableStaticHeaderHtml(label, extraClass) {
        return (
            '<th scope="col" class="table-static-header' +
            (extraClass ? " " + extraClass : "") +
            '">' +
            '<span class="table-sort-btn table-sort-btn-static">' +
            escapeHtml(label) +
            '<span class="table-sort-indicator-spacer" aria-hidden="true"></span>' +
            "</span></th>"
        );
    }

    function sortInstances(list, sortKey, sortDir) {
        var out = list.slice();
        var asc = sortDir === "asc";
        var mult = asc ? 1 : -1;

        function cmpNum(a, b) {
            if (a === b) {
                return 0;
            }
            return a < b ? -mult : mult;
        }

        out.sort(function (ra, rb) {
            var fa = ra.framework || "";
            var fb = rb.framework || "";
            var ia = ra.instance || {};
            var ib = rb.instance || {};
            var d = 0;

            if (sortKey === "name") {
                d = fa.localeCompare(fb, undefined, {
                    sensitivity: "base",
                });
                if (!asc) {
                    d = -d;
                }
                return d;
            }

            if (sortKey === "instance") {
                d = cmpLocaleField(ra.container_name, rb.container_name, asc);
                if (d !== 0) {
                    return d;
                }
                return fa.localeCompare(fb, undefined, { sensitivity: "base" });
            }

            var da = ra.database || {};
            var dbRow = rb.database || {};
            if (sortKey === "database") {
                d = cmpLocaleField(da.container, dbRow.container, asc);
                if (d !== 0) {
                    return d;
                }
                return fa.localeCompare(fb, undefined, { sensitivity: "base" });
            }

            // created: instance.started_at or instance.created_at — asc = oldest first, desc = newest; missing last
            if (sortKey === "created" || sortKey === "age") {
                var ta = effectiveCreatedMs(ia);
                var tb = effectiveCreatedMs(ib);
                var aMissing = ta === null;
                var bMissing = tb === null;
                if (aMissing !== bMissing) {
                    return aMissing ? 1 : -1;
                }
                if (!aMissing) {
                    if (ta < tb) {
                        d = -1;
                    } else if (ta > tb) {
                        d = 1;
                    } else {
                        d = 0;
                    }
                    if (d !== 0 && !asc) {
                        d = -d;
                    }
                    if (d !== 0) {
                        return d;
                    }
                }
                var nameCmpAge = fa.localeCompare(fb, undefined, {
                    sensitivity: "base",
                });
                return asc ? nameCmpAge : -nameCmpAge;
            }

            if (sortKey === "status") {
                d = cmpNum(statusRank(ra), statusRank(rb));
                if (d !== 0) {
                    return d;
                }
                return fa.localeCompare(fb, undefined, { sensitivity: "base" });
            }

            if (sortKey === "port") {
                var pa = effectivePortNum(ra);
                var pb = effectivePortNum(rb);
                var aPortMissing = pa === null;
                var bPortMissing = pb === null;
                if (aPortMissing !== bPortMissing) {
                    return aPortMissing ? 1 : -1;
                }
                if (!aPortMissing) {
                    d = cmpNum(pa, pb);
                    if (d !== 0) {
                        return d;
                    }
                }
                return fa.localeCompare(fb, undefined, { sensitivity: "base" });
            }

            return fa.localeCompare(fb, undefined, { sensitivity: "base" });
        });

        return out;
    }

    /** ISO UTC string -> readable string in the browser locale and timezone. */
    function formatGeneratedAtLocal(isoString) {
        var d = new Date(isoString);
        if (isNaN(d.getTime())) {
            return isoString;
        }
        return d.toLocaleString(i18n.language === "de" ? "de" : undefined, {
            dateStyle: "medium",
            timeStyle: "medium",
        });
    }

    function updateMetaFromData(data) {
        var err = document.getElementById("error-banner");
        var gen = document.getElementById("generated-at");

        err.hidden = true;
        err.textContent = "";

        if (data.error) {
            err.hidden = false;
            err.textContent = data.error;
        }

        if (data.generated_at) {
            var iso = escapeHtml(String(data.generated_at));
            var local = escapeHtml(formatGeneratedAtLocal(data.generated_at));
            gen.innerHTML =
                '<span class="hero-meta-prefix">Last updated:</span> ' +
                '<time class="hero-meta-datetime" datetime="' +
                iso +
                '">' +
                local +
                "</time>";
            setElementTooltip(
                gen,
                tooltipFormat(TOOLTIPS.generatedAt, {
                    time: formatGeneratedAtLocal(data.generated_at),
                })
            );
        } else {
            gen.textContent = "";
            gen.removeAttribute("title");
        }
    }

    function getToolbarState() {
        var viewTable = document.getElementById("view-table").classList.contains(
            "segment-active"
        );
        return {
            view: viewTable ? "table" : "cards",
            sortKey: (document.getElementById("sort-key").value || "").trim(),
            sortDir: (document.getElementById("sort-dir").value || "").trim(),
        };
    }

    function applyToolbarToDom(state) {
        var btnCards = document.getElementById("view-cards");
        var btnTable = document.getElementById("view-table");
        var sk = document.getElementById("sort-key");
        var sd = document.getElementById("sort-dir");

        if (state.view === "table") {
            btnCards.classList.remove("segment-active");
            btnCards.setAttribute("aria-pressed", "false");
            btnTable.classList.add("segment-active");
            btnTable.setAttribute("aria-pressed", "true");
        } else {
            btnTable.classList.remove("segment-active");
            btnTable.setAttribute("aria-pressed", "false");
            btnCards.classList.add("segment-active");
            btnCards.setAttribute("aria-pressed", "true");
        }

        sk.value = state.sortKey;
        sd.value = state.sortDir;
        updateSortDirectionLabels();
    }

    /** Option text for sort direction depends on sort key (values asc/desc unchanged). */
    function updateSortDirectionLabels() {
        var key = document.getElementById("sort-key").value;
        var sel = document.getElementById("sort-dir");
        var oAsc = sel.options[0];
        var oDesc = sel.options[1];
        if (key === "created" || key === "age") {
            oAsc.textContent = "Oldest first";
            oDesc.textContent = "Newest first";
            sel.setAttribute(
                "aria-label",
                "Order by created time: oldest or newest first"
            );
        } else if (key === "name" || key === "instance" || key === "database") {
            oAsc.textContent = "A → Z";
            oDesc.textContent = "Z → A";
            sel.setAttribute("aria-label", "Sort A to Z or Z to A");
        } else if (key === "port") {
            oAsc.textContent = "Lowest first";
            oDesc.textContent = "Highest first";
            sel.setAttribute(
                "aria-label",
                "Order by port number: lowest or highest first"
            );
        } else {
            oAsc.textContent = "Ascending";
            oDesc.textContent = "Descending";
            sel.setAttribute(
                "aria-label",
                "Sort direction (status: worse health first when ascending)"
            );
        }
    }

    /** Grid column layout class: 1–5 columns by count; 6+ uses max 5 per row. */
    function instancesGridColsClass(count) {
        if (count <= 0) {
            return "";
        }
        if (count >= 6) {
            return "instances-grid-cols-5";
        }
        return "instances-grid-cols-" + String(count);
    }

    function renderView() {
        var el = document.getElementById("instances");
        var data = lastData;
        if (!data) {
            el.innerHTML = "";
            return;
        }

        var list = data.instances || [];
        if (list.length === 0 && !data.error) {
            el.className = "instances-view instances-grid";
            el.innerHTML =
                '<div class="no-instances">' +
                "<h2>No instances</h2>" +
                "<p>Create a framework instance with <code>zd create &lt;framework&gt;</code>.</p>" +
                "</div>";
            return;
        }

        var t = getToolbarState();
        var sorted = sortInstances(list, t.sortKey, t.sortDir);

        if (t.view === "table") {
            el.className = "instances-view instances-table-wrap";
            el.innerHTML = renderTable(sorted);
        } else {
            var colsCls = instancesGridColsClass(sorted.length);
            el.className =
                "instances-view instances-grid" +
                (colsCls ? " " + colsCls : "");
            var html = "";
            var i;
            for (i = 0; i < sorted.length; i++) {
                html += renderCard(sorted[i], i);
            }
            el.innerHTML = html;
        }
    }

    function renderTable(rows) {
        var h =
            '<table class="instances-table"><thead><tr>' +
            tableSortHeaderHtml("status", "Status", "cell-status") +
            tableSortHeaderHtml("name", "Framework") +
            tableSortHeaderHtml("instance", "Instance") +
            tableSortHeaderHtml("database", "Database") +
            tableSortHeaderHtml("created", "Created") +
            tableSortHeaderHtml("port", "Port") +
            tableStaticHeaderHtml("Login") +
            tableStaticHeaderHtml("Workspace") +
            tableStaticHeaderHtml("Packages") +
            tableStaticHeaderHtml("Actions", "cell-actions") +
            "</tr></thead><tbody>";

        var i;
        for (i = 0; i < rows.length; i++) {
            h += renderTableRow(rows[i], i);
        }

        h += "</tbody></table>";
        return h;
    }

    function renderTableRow(row, rowIndex) {
        var inst = row.instance || {};
        var db = row.database || {};
        var cfg = row.configuration || {};
        var web = cfg.web_interface || "";
        var fw = row.framework || "";
        var expandable = hasInstanceExtra(row);

        var lines =
            '<tr class="instance-table-main-row' +
            (expandable ? " instance-table-row-expandable" : "") +
            '"' +
            (expandable
                ? ' title="' + escapeHtml(TOOLTIPS.expand.tableRow) + '"'
                : "") +
            ">";
        lines +=
            '<td class="cell-status">' + instanceStatusDotHtml(row) + "</td>";
        lines += "<td><strong>" + frameworkNameLinkHtml(fw, web) + "</strong></td>";
        lines +=
            "<td>" +
            healthPill(inst.health, inst.running, "instance") +
            ' <code class="cell-muted">' +
            escapeHtml(row.container_name || "") +
            "</code></td>";
        lines += "<td>";
        if (db.container) {
            lines +=
                healthPill(db.health, db.running, "database") +
                ' <code class="cell-muted">' +
                escapeHtml(db.container) +
                "</code>";
        } else {
            lines += '<span class="cell-muted">—</span>';
        }
        lines += "</td>";
        lines += "<td>" + formatCreatedShort(inst) + "</td>";
        lines += "<td>" + portStackHtml(row) + "</td>";
        lines += '<td class="cell-login">' + renderLoginLinksHtml(row) + "</td>";
        lines +=
            '<td class="cell-workspace">' +
            hostWorkspaceButtonsHtml(row) +
            "</td>";
        lines +=
            '<td class="cell-packages">' +
            renderPackagesHtml(row) +
            "</td>";
        lines +=
            '<td class="cell-actions">' +
            renderActionsCell(row) +
            "</td>";
        lines += "</tr>";

        var moreId = "table-more-panel-" + String(rowIndex);
        if (expandable) {
            lines +=
                '<tr class="table-more-row" id="' +
                moreId +
                '" hidden>' +
                '<td colspan="10">' +
                '<div class="table-more-inner">' +
                renderInstanceExtraHtml(row) +
                "</div></td></tr>";
        }

        return lines;
    }

    function renderInstances(data) {
        lastData = data;
        updateMetaFromData(data);
        renderView();
        renderServices(data);
    }

    function serviceStatusDotHtml(service) {
        var running = !!service.running;
        var health = service.health || "";
        var dotClass = "stopped";
        if (running) {
            var h = String(health).toLowerCase();
            if (h === "unhealthy") {
                dotClass = "error";
            } else if (h === "healthy" || h === "no-health-check" || h === "") {
                dotClass = "";
            } else {
                dotClass = "warning";
            }
        }
        var kind = serviceKind(service) === "database" ? "database" : "instance";
        return (
            '<span class="container-status status-dot' +
            (dotClass ? " " + dotClass : "") +
            '" title="' +
            escapeHtml(healthStatusTooltip(health, running, kind)) +
            '"></span>'
        );
    }

    /** Service kind for styling: selenium, adminer, or database (default). */
    function serviceKind(service) {
        var kind = service && service.kind;
        return kind === "selenium" || kind === "adminer" ? kind : "database";
    }

    function serviceKindLabel(kind) {
        if (kind === "selenium") {
            return "Selenium";
        }
        if (kind === "adminer") {
            return "DB-Client";
        }
        return "Database";
    }

    /** Health pill / dot wording: only database containers use the database tooltips. */
    function servicePillKind(kind) {
        return kind === "database" ? "database" : "instance";
    }

    /**
     * Login link: noVNC for Selenium, Adminer UI for Adminer, Adminer login (server + user
     * prefilled) for shared databases. Tooltip includes a password only when one is set.
     */
    function serviceLoginHtml(service) {
        if (!service) {
            return '<span class="cell-muted">—</span>';
        }
        var kind = serviceKind(service);
        var url = "";
        var label = "Watch";
        var title = "Open noVNC";
        if (kind === "selenium") {
            url = service.url || "";
        } else if (kind === "adminer") {
            url = service.url || "";
            label = "Open";
            title = "Open Adminer (logged in automatically)";
        } else {
            url = service.adminer_url || "";
            label = "Adminer";
            title = "Open in Adminer (logged in automatically)";
        }
        if (!url || !service.running) {
            return '<span class="cell-muted">—</span>';
        }
        var password = service.password || "";
        if (password) {
            title = TOOLTIPS.login.titlePrefix + password;
        }
        return (
            '<span class="login-links">' +
            '<a class="btn btn-accent btn-compact login-link" href="' +
            escapeHtml(url) +
            '" target="_blank" rel="noopener noreferrer" title="' +
            escapeHtml(title) +
            '">' +
            escapeHtml(label) +
            "</a></span>"
        );
    }

    function renderServiceCard(service) {
        var kind = serviceKind(service);
        var kindLabel = serviceKindLabel(kind);
        var scope = service.shared ? "Shared" : "Dedicated";
        var lines = "";
        lines +=
            '<article class="instance-card service-card service-card-' +
            kind +
            '">';
        lines += '<div class="instance-header">';
        lines += '<div class="instance-name">';
        lines += "<h2>" + escapeHtml(service.label || service.name || "") + "</h2>";
        lines += '<span class="service-kind">' + escapeHtml(kindLabel) + "</span>";
        lines += "</div>";
        lines += serviceStatusDotHtml(service);
        lines += "</div>";
        lines += '<div class="instance-details">';
        lines += '<table class="instance-detail-table"><tbody>';
        lines += detailRow(
            "Container",
            healthPill(service.health, service.running, servicePillKind(kind)) +
                " <code>" +
                escapeHtml(service.name || "") +
                "</code>"
        );
        lines += detailRow("Scope", escapeHtml(scope));
        lines += detailRow(
            "Image",
            "<code>" + escapeHtml(service.image || "—") + "</code>"
        );
        if (service.ports) {
            lines += detailRow("Ports", "<code>" + escapeHtml(service.ports) + "</code>");
        }
        if (kind !== "database" || (service.adminer_url && service.running)) {
            lines += detailRow("Login", serviceLoginHtml(service));
        }
        lines += "</tbody></table></div>";
        lines += '<div class="service-actions">';
        lines += serviceCommandButtonsHtml(service);
        lines += "</div></article>";
        return lines;
    }

    function renderServiceGroup(title, services) {
        if (!services.length) {
            return "";
        }
        var html = '<div class="services-group">';
        if (title) {
            html +=
                '<h3 class="services-group-title">' +
                escapeHtml(title) +
                "</h3>";
        }
        html +=
            '<div class="services-grid ' +
            instancesGridColsClass(services.length) +
            '">';
        var i;
        for (i = 0; i < services.length; i++) {
            html += renderServiceCard(services[i]);
        }
        html += "</div></div>";
        return html;
    }

    /**
     * Service command buttons. Running: Stop + Restart (no Start).
     * Stopped: Start only (no Stop / Restart).
     */
    function serviceCommandButtonsHtml(service) {
        var name = escapeHtml(service.name || "");
        if (!service.running) {
            return (
                '<button type="button" class="actions-menu-item" data-service-command="service-start" data-service-name="' +
                name +
                '">Start</button>'
            );
        }
        return (
            '<button type="button" class="actions-menu-item" data-service-command="service-stop" data-service-name="' +
            name +
            '">Stop</button>' +
            '<button type="button" class="actions-menu-item" data-service-command="service-restart" data-service-name="' +
            name +
            '">Restart</button>'
        );
    }

    function serviceActionsHtml(service) {
        return (
            '<div class="service-actions service-actions-menu">' +
            serviceCommandButtonsHtml(service) +
            "</div>"
        );
    }

    function renderServicesTable(services) {
        var html =
            '<div class="instances-view instances-table-wrap services-table-wrap">' +
            '<table class="instances-table services-table"><thead><tr>' +
            tableStaticHeaderHtml("Status", "cell-status") +
            tableStaticHeaderHtml("Name") +
            tableStaticHeaderHtml("Kind") +
            tableStaticHeaderHtml("Container") +
            tableStaticHeaderHtml("Image") +
            tableStaticHeaderHtml("Scope") +
            tableStaticHeaderHtml("Ports") +
            tableStaticHeaderHtml("Login") +
            tableStaticHeaderHtml("Actions", "cell-actions") +
            "</tr></thead><tbody>";
        var i;
        for (i = 0; i < services.length; i++) {
            html += renderServiceTableRow(services[i]);
        }
        html += "</tbody></table></div>";
        return html;
    }

    function renderServiceTableRow(service) {
        var kind = serviceKind(service);
        var kindLabel = serviceKindLabel(kind);
        var scope = service.shared ? "Shared" : "Dedicated";
        var pillKind = servicePillKind(kind);
        var nameHtml =
            "<strong>" + escapeHtml(service.label || service.name || "") + "</strong>";
        return (
            '<tr class="instance-table-main-row service-table-row service-table-row-' +
            kind +
            '">' +
            '<td class="cell-status">' +
            serviceStatusDotHtml(service) +
            "</td>" +
            "<td>" +
            nameHtml +
            "</td>" +
            "<td>" +
            escapeHtml(kindLabel) +
            "</td>" +
            "<td>" +
            healthPill(service.health, service.running, pillKind) +
            ' <code class="cell-muted">' +
            escapeHtml(service.name || "") +
            "</code></td>" +
            "<td><code>" +
            escapeHtml(service.image || "—") +
            "</code></td>" +
            "<td>" +
            escapeHtml(scope) +
            "</td>" +
            "<td><code>" +
            escapeHtml(service.ports || "—") +
            "</code></td>" +
            '<td class="cell-login">' +
            serviceLoginHtml(service) +
            "</td>" +
            '<td class="cell-actions">' +
            serviceActionsHtml(service) +
            "</td></tr>"
        );
    }

    /** Selenium first, Adminer next, other non-database kinds after, databases last. */
    function orderedServices(data) {
        var list = (data && data.services) || [];
        var selenium = [];
        var adminer = [];
        var others = [];
        var databases = [];
        var i;
        var kind;
        for (i = 0; i < list.length; i++) {
            if (!list[i]) {
                continue;
            }
            kind = list[i].kind;
            if (kind === "selenium") {
                selenium.push(list[i]);
            } else if (kind === "adminer") {
                adminer.push(list[i]);
            } else if (kind && kind !== "database") {
                others.push(list[i]);
            } else {
                databases.push(list[i]);
            }
        }
        return selenium.concat(adminer, others, databases);
    }

    function renderServices(data) {
        var el = document.getElementById("services");
        if (!el) {
            return;
        }
        var rows = orderedServices(data);
        if (!rows.length) {
            el.hidden = true;
            el.innerHTML = "";
            el.className = "services-section";
            return;
        }
        el.hidden = false;
        var view = "cards";
        if (document.getElementById("view-table")) {
            view = getToolbarState().view;
        }
        if (view === "table") {
            el.className = "services-section services-section-table";
            el.innerHTML =
                '<h2 class="services-heading">Services</h2>' +
                renderServicesTable(rows);
            return;
        }
        el.className = "services-section";
        el.innerHTML =
            '<h2 class="services-heading">Services</h2>' +
            renderServiceGroup("", rows);
    }

    function postServiceCommand(command, name, actionsEl) {
        var banner = document.getElementById("error-banner");
        banner.hidden = true;
        banner.textContent = "";
        if (actionsEl) {
            actionsEl.classList.add("instance-actions--busy");
        }
        return fetch("/api/zd", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                command: command,
                name: name,
            }),
        })
            .then(function (r) {
                return r.text().then(function (text) {
                    var data = null;
                    if (text) {
                        try {
                            data = JSON.parse(text);
                        } catch (ignore) {
                            throw new Error(
                                "Invalid response (not JSON): " +
                                    text.trim().slice(0, 280)
                            );
                        }
                    }
                    if (!r.ok) {
                        var detail = (data && (data.detail || data.error)) || "";
                        throw new Error(
                            detail
                                ? "HTTP " + r.status + ": " + detail
                                : "HTTP " + r.status
                        );
                    }
                    return data;
                });
            })
            .then(function () {
                return loadStatus({ showProgress: false });
            })
            .catch(function (e) {
                banner.hidden = false;
                banner.textContent = (e && e.message) || "Could not run command.";
            })
            .finally(function () {
                if (actionsEl) {
                    actionsEl.classList.remove("instance-actions--busy");
                }
            });
    }

    function portStackHtml(row) {
        var cfg = row.configuration || {};
        var web = cfg.web_interface || "";
        var port = String(row.port || "").trim();
        if (!port && !web) {
            return "—";
        }
        if (web) {
            var label = port ? escapeHtml(port) : escapeHtml(web);
            return (
                '<a class="cell-port-link" href="' +
                escapeHtml(web) +
                '" target="_blank" rel="noopener noreferrer" title="' +
                escapeHtml(tooltipFormat(TOOLTIPS.link.openNewTab, { url: web })) +
                '">' +
                label +
                "</a>"
            );
        }
        return '<span class="cell-port-num">' + escapeHtml(port) + "</span>";
    }

    function frameworkNameLinkHtml(fw, web) {
        if (web) {
            return (
                '<a class="framework-name-link" href="' +
                escapeHtml(web) +
                '" target="_blank" rel="noopener" title="' +
                escapeHtml(tooltipFormat(TOOLTIPS.link.frameworkWeb, { url: web })) +
                '">' +
                escapeHtml(fw) +
                "</a>"
            );
        }
        return escapeHtml(fw);
    }

    /** Editor chosen in the settings dialog, if it still exists on this system. */
    function getStoredIde() {
        var id = null;
        try {
            id = localStorage.getItem(storageIde);
        } catch (e) {}
        return (
            (dashboardConfig.available_ides || []).filter(function (ide) {
                return id && ide.id === id;
            })[0] || null
        );
    }

    function getPrimaryIde() {
        return getStoredIde() || getConfiguredIde();
    }

    /** Folder + IDE buttons (DEFAULT_IDE from configs/instance/my.env). */
    function getConfiguredIde() {
        var list = dashboardConfig.available_ides || [];
        var defId = dashboardConfig.default_ide;
        var defCmd = dashboardConfig.default_ide_cmd;
        var defLabel = dashboardConfig.default_ide_label;
        var i;
        if (list.length) {
            for (i = 0; i < list.length; i++) {
                if (defId && list[i].id === defId) {
                    return list[i];
                }
                if (defCmd && list[i].cmd === defCmd) {
                    return list[i];
                }
            }
            return list[0];
        }
        if (defCmd && defLabel) {
            return {
                id: defId || defCmd,
                cmd: defCmd,
                label: defLabel,
            };
        }
        return null;
    }

    function getOtherIdes(primary) {
        var list = dashboardConfig.available_ides || [];
        if (!primary) {
            return list.slice();
        }
        return list.filter(function (ide) {
            return ide.id !== primary.id;
        });
    }

    function renderIdeMoreDropdownHtml(fw, wsTrim, others, openerDown) {
        if (!others.length) {
            return "";
        }
        var safeFw = escapeHtml(fw);
        var body = "";
        var i;
        var itemTitle;
        for (i = 0; i < others.length; i++) {
            itemTitle = openerDown
                ? TOOLTIPS.link.openerDown
                : tooltipFormat(TOOLTIPS.link.openIde, {
                      ide: others[i].label,
                      path: wsTrim,
                  });
            body +=
                '<button type="button" class="actions-menu-item open-ide-link' +
                (openerDown ? " is-opener-down" : "") +
                '" role="menuitem" data-framework="' +
                safeFw +
                '" data-ide="' +
                escapeHtml(others[i].id) +
                '"' +
                (openerDown ? ' aria-disabled="true"' : "") +
                ' title="' +
                escapeHtml(itemTitle) +
                '">' +
                escapeHtml(others[i].label) +
                "</button>";
        }
        return (
            '<div class="actions-menu actions-menu-ide-more" role="group" aria-label="' +
            escapeHtml(TOOLTIPS.link.moreIdesMenu) +
            '">' +
            '<button type="button" class="btn btn-accent-secondary btn-compact actions-menu-toggle ide-more-toggle' +
            (openerDown ? " is-opener-down" : "") +
            '" aria-expanded="false" aria-haspopup="menu"' +
            (openerDown ? ' aria-disabled="true"' : "") +
            ' title="' +
            escapeHtml(
                openerDown ? TOOLTIPS.link.openerDown : TOOLTIPS.link.moreIdes
            ) +
            '">+</button>' +
            '<div class="actions-menu-dropdown" role="menu" hidden>' +
            body +
            "</div></div>"
        );
    }

    function renderHostIdeButtonsHtml(fw, wsTrim) {
        var primary = getPrimaryIde();
        if (!primary) {
            return "";
        }
        var openerDown = dashboardConfig.opener_available === false;
        var others = getOtherIdes(primary);
        var safeFw = escapeHtml(fw);
        var ideTitle = openerDown
            ? TOOLTIPS.link.openerDown
            : tooltipFormat(TOOLTIPS.link.openIde, {
                  ide: primary.label,
                  path: wsTrim,
              });
        var html =
            '<span class="ide-actions-group">' +
            '<button type="button" class="btn btn-accent-secondary btn-compact open-ide-link' +
            (openerDown ? " is-opener-down" : "") +
            '" data-framework="' +
            safeFw +
            '" data-ide="' +
            escapeHtml(primary.id) +
            '"' +
            (openerDown ? ' aria-disabled="true"' : "") +
            ' title="' +
            escapeHtml(ideTitle) +
            '">' +
            escapeHtml(primary.label) +
            "</button>";
        html += renderIdeMoreDropdownHtml(fw, wsTrim, others, openerDown);
        html += "</span>";
        return html;
    }

    function hostWorkspaceButtonsHtml(row) {
        var cfg = row.configuration || {};
        var ws = cfg.host_workspace;
        var fw = row.framework || "";
        if (!ws || !String(ws).trim() || !fw) {
            return '<span class="cell-muted">—</span>';
        }
        var wsTrim = String(ws).trim();
        var openerDown = dashboardConfig.opener_available === false;
        var folderTitle = openerDown
            ? TOOLTIPS.link.openerDown
            : tooltipFormat(TOOLTIPS.link.openFinder, { path: wsTrim });
        var html =
            '<span class="host-workspace-actions">' +
            '<button type="button" class="btn btn-accent-folder btn-compact open-workspace-link' +
            (openerDown ? " is-opener-down" : "") +
            '" data-framework="' +
            escapeHtml(fw) +
            '"' +
            (openerDown ? ' aria-disabled="true"' : "") +
            ' title="' +
            escapeHtml(folderTitle) +
            '">Folder</button>';
        html += renderHostIdeButtonsHtml(fw, wsTrim);
        html += "</span>";
        return html;
    }

    function openHostWorkspace(framework) {
        var banner = document.getElementById("error-banner");
        if (!framework) {
            return Promise.resolve();
        }
        return fetch(
            "/api/open-workspace?framework=" +
                encodeURIComponent(framework),
            { method: "POST" }
        )
            .then(function (r) {
                return r.text().then(function (text) {
                    var data = null;
                    if (text) {
                        try {
                            data = JSON.parse(text);
                        } catch (ignore) {
                            throw new Error(
                                "Invalid response: " + text.trim().slice(0, 200)
                            );
                        }
                    }
                    if (!r.ok) {
                        throw new Error(
                            (data && (data.detail || data.error)) ||
                                "HTTP " + r.status
                        );
                    }
                    return data;
                });
            })
            .then(function () {
                if (banner) {
                    banner.hidden = true;
                    banner.textContent = "";
                }
            })
            .catch(function (e) {
                if (banner) {
                    banner.hidden = false;
                    banner.textContent =
                        (e && e.message) ||
                        "Could not open host workspace. Run: zd dashboard start";
                }
            });
    }

    function openHostIde(framework, ideId) {
        var banner = document.getElementById("error-banner");
        if (!framework) {
            return Promise.resolve();
        }
        closeAllActionsDropdowns();
        var url =
            "/api/open-ide?framework=" + encodeURIComponent(framework);
        if (ideId) {
            url += "&ide=" + encodeURIComponent(ideId);
        }
        return fetch(url, { method: "GET", cache: "no-store" })
            .then(function (r) {
                return r.text().then(function (text) {
                    var data = null;
                    if (text) {
                        try {
                            data = JSON.parse(text);
                        } catch (ignore) {
                            throw new Error(
                                "Invalid response: " + text.trim().slice(0, 200)
                            );
                        }
                    }
                    if (!r.ok) {
                        throw new Error(
                            (data && (data.detail || data.error)) ||
                                "HTTP " + r.status
                        );
                    }
                    return data;
                });
            })
            .then(function () {
                if (banner) {
                    banner.hidden = true;
                    banner.textContent = "";
                }
            })
            .catch(function (e) {
                if (banner) {
                    var msg = (e && e.message) || "";
                    if (msg === "Failed to fetch") {
                        banner.hidden = true;
                        banner.textContent = "";
                        return;
                    }
                    banner.hidden = false;
                    banner.textContent =
                        msg || "Could not open IDE. Run: zd dashboard restart";
                }
            });
    }

    /** RELEASE info (version, build) shown as a small meta line in the about dialog. */
    function loadVersionInfo() {
        if (window.location.protocol === "file:") {
            return Promise.resolve();
        }
        return fetch("/api/version")
            .then(function (r) {
                if (!r.ok) {
                    throw new Error("HTTP " + r.status);
                }
                return r.json();
            })
            .then(function (info) {
                if (!info || !info.version) {
                    return;
                }
                var versionTag = String(info.version).replace(/^v/i, "");
                var releaseUrl =
                    "https://github.com/dennykorsukewitz/Znuny-Dev/releases/tag/" +
                    encodeURIComponent(versionTag);
                var versionTip = "Znuny-Dev " + versionTag;
                if (info.build_branch) {
                    versionTip += " · " + info.build_branch;
                }
                if (info.build_commit) {
                    versionTip += " · " + info.build_commit;
                }
                if (info.build_date) {
                    versionTip += " · " + info.build_date;
                }
                var aboutEl = document.getElementById("about-dialog-version");
                if (aboutEl) {
                    aboutEl.textContent = "v" + versionTag;
                    aboutEl.href = releaseUrl;
                    aboutEl.hidden = false;
                    setElementTooltip(aboutEl, versionTip);
                }
                var heroEl = document.getElementById("hero-version");
                if (heroEl) {
                    heroEl.textContent = "v" + versionTag;
                    heroEl.href = releaseUrl;
                    heroEl.hidden = false;
                    setElementTooltip(heroEl, versionTip);
                }
            })
            .catch(function () {});
    }

    function loadDashboardConfig() {
        if (window.location.protocol === "file:") {
            return Promise.resolve();
        }
        return fetch("/api/config")
            .then(function (r) {
                if (!r.ok) {
                    throw new Error("HTTP " + r.status);
                }
                return r.json();
            })
            .then(function (cfg) {
                if (!cfg || typeof cfg !== "object") {
                    return;
                }
                dashboardConfig.default_ide =
                    cfg.default_ide != null
                        ? cfg.default_ide
                        : dashboardConfig.default_ide;
                dashboardConfig.default_ide_cmd =
                    cfg.default_ide_cmd != null
                        ? cfg.default_ide_cmd
                        : dashboardConfig.default_ide_cmd;
                dashboardConfig.default_ide_label =
                    cfg.default_ide_label != null
                        ? cfg.default_ide_label
                        : dashboardConfig.default_ide_label;
                if (Array.isArray(cfg.available_ides)) {
                    dashboardConfig.available_ides = cfg.available_ides;
                }
                if (typeof cfg.opener_available === "boolean") {
                    dashboardConfig.opener_available = cfg.opener_available;
                }
                if (typeof cfg.docker_available === "boolean") {
                    dashboardConfig.docker_available = cfg.docker_available;
                }
                if (cfg.docker_status && typeof cfg.docker_status === "object") {
                    dashboardConfig.docker_status = cfg.docker_status;
                }
                if (cfg.opener_status && typeof cfg.opener_status === "object") {
                    dashboardConfig.opener_status = cfg.opener_status;
                }
                if (typeof cfg.opener_port === "number") {
                    dashboardConfig.opener_port = cfg.opener_port;
                }
                renderHeaderStatus();
                renderServiceDialog();
            })
            .catch(function () {
                dashboardConfig.docker_available = false;
                dashboardConfig.opener_available = false;
                dashboardConfig.docker_status = null;
                dashboardConfig.opener_status = null;
                renderHeaderStatus();
                renderServiceDialog();
            });
    }

    function renderHeaderStatus() {
        var dotDocker = document.getElementById("dot-docker");
        var connDocker = document.getElementById("conn-docker");
        if (dotDocker) {
            dotDocker.classList.toggle("ok", Boolean(dashboardConfig.docker_available));
            dotDocker.classList.toggle("bad", !dashboardConfig.docker_available);
        }
        if (connDocker) {
            connDocker.title = dashboardConfig.docker_available
                ? "Docker is running — click for details"
                : "Docker is not running — click for details";
        }
        var dotOpener = document.getElementById("dot-opener");
        var connOpener = document.getElementById("conn-opener");
        if (dotOpener) {
            dotOpener.classList.toggle("ok", Boolean(dashboardConfig.opener_available));
            dotOpener.classList.toggle("bad", !dashboardConfig.opener_available);
        }
        if (connOpener) {
            connOpener.title = dashboardConfig.opener_available
                ? "Host opener is running — click for details"
                : "Host opener is down. Run zd dashboard restart — click for details";
        }
    }

    function serviceDetailRowsHtml(rows) {
        var html = '<dl class="service-details">';
        var i;
        for (i = 0; i < rows.length; i++) {
            if (rows[i][1] === null || rows[i][1] === undefined || rows[i][1] === "") {
                continue;
            }
            html +=
                "<dt>" +
                escapeHtml(rows[i][0]) +
                "</dt><dd>" +
                escapeHtml(String(rows[i][1])) +
                "</dd>";
        }
        return html + "</dl>";
    }

    function formatServiceUptime(totalSeconds) {
        var s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
        if (s < 60) {
            return s + "s";
        }
        var m = Math.floor(s / 60);
        if (m < 60) {
            return m + "m " + (s % 60) + "s";
        }
        return Math.floor(m / 60) + "h " + (m % 60) + "m";
    }

    function formatServiceWhen(iso) {
        var d = new Date(iso);
        return isNaN(d.getTime()) ? String(iso) : d.toLocaleString();
    }

    function dockerDetailRows() {
        var d = dashboardConfig.docker_status || {};
        var rows = [
            [
                "Status",
                dashboardConfig.docker_available
                    ? "Docker is running"
                    : "Docker is not running",
            ],
        ];
        if (d.server_version) rows.push(["Server version", d.server_version]);
        if (d.client_version) rows.push(["Client version", d.client_version]);
        if (d.operating_system) rows.push(["Operating system", d.operating_system]);
        if (d.architecture) rows.push(["Architecture", d.architecture]);
        if (d.containers_running !== null && d.containers_running !== undefined) {
            rows.push([
                "Containers running",
                d.containers_total !== null && d.containers_total !== undefined
                    ? d.containers_running + " / " + d.containers_total
                    : String(d.containers_running),
            ]);
        }
        if (d.images !== null && d.images !== undefined) {
            rows.push(["Images", String(d.images)]);
        }
        return rows;
    }

    function openerDetailRows() {
        var s = dashboardConfig.opener_status || {};
        var port = s.port || dashboardConfig.opener_port || 9998;
        var rows = [
            [
                "Status",
                dashboardConfig.opener_available
                    ? "Host opener is running"
                    : "Host opener is down. Run zd dashboard restart",
            ],
            ["Address", "127.0.0.1:" + port],
        ];
        if (s.pid) rows.push(["Process ID", String(s.pid)]);
        if (s.node) rows.push(["Node.js", s.node]);
        if (s.platform) rows.push(["Platform", s.platform]);
        if (s.started_at) rows.push(["Started", formatServiceWhen(s.started_at)]);
        if (typeof s.uptime_s === "number") {
            rows.push(["Uptime", formatServiceUptime(s.uptime_s)]);
        }
        rows.push([
            "Supervised",
            s.supervised === true ? "Yes" : s.supervised === false ? "No" : "Unknown",
        ]);
        if (s.znuny_dev_dir) rows.push(["Workspace", s.znuny_dev_dir]);
        rows.push([
            "Default editor",
            dashboardConfig.default_ide_label ||
                dashboardConfig.default_ide ||
                "No editor found",
        ]);
        var ides = dashboardConfig.available_ides || [];
        if (ides.length) {
            rows.push([
                "Editors found",
                ides
                    .map(function (ide) {
                        return ide.label || ide.id;
                    })
                    .join(", "),
            ]);
        }
        return rows;
    }

    function setServiceHint(text) {
        var hint = document.getElementById("service-dialog-hint");
        if (hint) {
            hint.textContent = text || "";
        }
    }

    function renderServiceDialog() {
        var dlg = document.getElementById("service-dialog");
        if (!dlg || dlg.hidden || !serviceDialogKind) {
            return;
        }
        var isDocker = serviceDialogKind === "docker";
        var available = isDocker
            ? dashboardConfig.docker_available
            : dashboardConfig.opener_available;
        document.getElementById("service-dialog-title").textContent = isDocker
            ? "Docker"
            : "Host opener";
        var dot = document.getElementById("service-dialog-dot");
        dot.classList.toggle("ok", Boolean(available));
        dot.classList.toggle("bad", !available);
        document.getElementById("service-dialog-status-text").textContent = isDocker
            ? available
                ? "Docker is running"
                : "Docker is not running"
            : available
              ? "Host opener is running"
              : "Host opener is down. Run zd dashboard restart";
        document.getElementById("service-dialog-details").innerHTML =
            serviceDetailRowsHtml(isDocker ? dockerDetailRows() : openerDetailRows());
        document.getElementById("service-dialog-restart-dashboard").hidden =
            isDocker || Boolean(dashboardConfig.opener_available);
    }

    function openServiceDialog(kind) {
        var dlg = document.getElementById("service-dialog");
        if (!dlg) {
            return;
        }
        serviceDialogKind = kind;
        serviceDialogReturnId = kind === "docker" ? "conn-docker" : "conn-opener";
        dlg.hidden = false;
        document.body.classList.add("app-dialog-open");
        if (kind === "docker") {
            setServiceHint(
                dashboardConfig.docker_available
                    ? ""
                    : "Start Docker Desktop on the host, then click Refresh."
            );
        } else {
            setServiceHint(
                dashboardConfig.opener_available
                    ? "Opens folders and editors on this host. Restart picks up opener changes without restarting the dashboard."
                    : "Run zd dashboard restart — the supervisor then respawns the opener."
            );
        }
        renderServiceDialog();
        var closeBtn = dlg.querySelector(".app-dialog-x");
        if (closeBtn) {
            closeBtn.focus();
        }
        loadDashboardConfig();
    }

    function closeServiceDialog() {
        var dlg = document.getElementById("service-dialog");
        if (!dlg || dlg.hidden) {
            return;
        }
        dlg.hidden = true;
        syncAppDialogBodyClass();
        var btn = serviceDialogReturnId
            ? document.getElementById(serviceDialogReturnId)
            : null;
        if (btn) {
            btn.focus();
        }
    }

    /** Agent/customer login URL with User and Password query params (Action=Login). */
    function znunyLoginUrl(entryUrl, cred) {
        if (!entryUrl || !cred || !cred.login) {
            return "";
        }
        var sep = String(entryUrl).indexOf("?") >= 0 ? "&" : "?";
        var url =
            String(entryUrl) +
            sep +
            "Action=Login&User=" +
            encodeURIComponent(String(cred.login));
        if (cred.password) {
            url +=
                "&Password=" + encodeURIComponent(String(cred.password));
        }
        return url;
    }

    function loginLinkTitle(cred) {
        if (!cred || !cred.login) {
            return "";
        }
        var parts = [String(cred.login)];
        if (cred.password) {
            parts.push(String(cred.password));
        }
        if (cred.company_id) {
            parts.push(
                TOOLTIPS.login.companyPrefix + String(cred.company_id)
            );
        }
        return TOOLTIPS.login.titlePrefix + parts.join(TOOLTIPS.login.titleSeparator);
    }

    /** root / agent / customer — opens Znuny login with User prefilled; tooltip shows dev password. */
    function renderLoginLinksHtml(row) {
        var paths = row.paths || {};
        var access = row.access || {};
        var agentBase = paths.agent || "";
        var customerBase = paths.customer || "";
        var parts = [];

        function pushLink(label, url, cred) {
            if (!url || !cred || !cred.login) {
                return;
            }
            parts.push(
                '<a class="btn btn-accent btn-compact login-link" href="' +
                    escapeHtml(url) +
                    '" target="_blank" rel="noopener noreferrer" title="' +
                    escapeHtml(loginLinkTitle(cred)) +
                    '">' +
                    escapeHtml(label) +
                    "</a>"
            );
        }

        pushLink("root", znunyLoginUrl(agentBase, access.root), access.root);
        pushLink(
            "agent",
            znunyLoginUrl(agentBase, access.agent),
            access.agent
        );
        pushLink(
            "customer",
            znunyLoginUrl(customerBase, access.customer),
            access.customer
        );

        if (parts.length === 0) {
            return '<span class="cell-muted">—</span>';
        }
        return '<span class="login-links">' + parts.join("") + "</span>";
    }

    function linkedPackageList(row) {
        var list = row && row.linked_packages;
        if (!list || !list.length) {
            return [];
        }
        return list;
    }

    function linkedToolList(row) {
        var list = row && row.linked_tools;
        if (!list || !list.length) {
            return [];
        }
        return list;
    }

    function linkedItemCount(row) {
        return linkedPackageList(row).length + linkedToolList(row).length;
    }

    function devToolLabel(id) {
        return id;
    }

    function findInstanceRow(framework) {
        if (!lastData || !lastData.instances) {
            return null;
        }
        var i;
        for (i = 0; i < lastData.instances.length; i++) {
            if (lastData.instances[i].framework === framework) {
                return lastData.instances[i];
            }
        }
        return null;
    }

    function renderPackagesHtml(row) {
        var count = linkedItemCount(row);
        var fw = row.framework || "";
        var running = !!(row.instance && row.instance.running);
        var html = '<div class="package-summary">';
        html +=
            '<button type="button" class="package-count" data-framework="' +
            escapeHtml(fw) +
            '" title="' +
            escapeHtml(
                running ? TOOLTIPS.packages.manage : TOOLTIPS.packages.view
            ) +
            '">' +
            String(count) +
            "</button>";
        if (running) {
            html +=
                '<button type="button" class="btn packages-manage-btn" data-framework="' +
                escapeHtml(fw) +
                '" title="' +
                escapeHtml(TOOLTIPS.packages.manage) +
                '">Manage</button>';
        }
        html += "</div>";
        return html;
    }

    var packageDialogState = null;

    function packageSelectionDiff() {
        var toLink = [];
        var toUnlink = [];
        var toLinkTools = [];
        var toUnlinkTools = [];
        if (!packageDialogState) {
            return {
                toLink: toLink,
                toUnlink: toUnlink,
                toLinkTools: toLinkTools,
                toUnlinkTools: toUnlinkTools,
            };
        }
        var boxes = document.querySelectorAll(
            "#packages-dialog-list input[data-package-name], #packages-dialog-list input[data-tool-name]"
        );
        var i;
        for (i = 0; i < boxes.length; i++) {
            var toolName = boxes[i].getAttribute("data-tool-name") || "";
            var name = toolName || boxes[i].getAttribute("data-package-name") || "";
            var wasLinked = toolName
                ? !!packageDialogState.linkedTools[name]
                : !!packageDialogState.linked[name];
            var nowLinked = !!boxes[i].checked;
            if (boxes[i].disabled) {
                continue;
            }
            if (nowLinked && !wasLinked) {
                if (toolName) {
                    toLinkTools.push(name);
                } else {
                    toLink.push(name);
                }
            }
            if (!nowLinked && wasLinked) {
                if (toolName) {
                    toUnlinkTools.push(name);
                } else {
                    toUnlink.push(name);
                }
            }
        }
        return {
            toLink: toLink,
            toUnlink: toUnlink,
            toLinkTools: toLinkTools,
            toUnlinkTools: toUnlinkTools,
        };
    }

    function updatePackageApplyButton() {
        var busy = !!(packageDialogState && packageDialogState.busy);
        setPackageFollowupDisabled(busy);
        updateUnlinkAllButton();
        var btn = document.getElementById("packages-dialog-apply");
        if (!btn) {
            return;
        }
        var diff = packageSelectionDiff();
        var newPackageLinks = diff.toLink.length;
        var newLinks = newPackageLinks + diff.toLinkTools.length;
        var packageUnlinks = diff.toUnlink.length;
        var unlinks = packageUnlinks + diff.toUnlinkTools.length;
        var followup = document.querySelector(
            "#packages-dialog .packages-dialog-followup"
        );
        var showFollowup = newLinks > 0 || unlinks > 0;
        if (followup) {
            followup.hidden = !showFollowup;
        }
        setFollowupRow("packages-row-dbinstall", newPackageLinks > 0);
        setFollowupRow("packages-row-codeinstall", newPackageLinks > 0);
        setFollowupRow("packages-row-dbuninstall", packageUnlinks > 0);
        setFollowupRow("packages-row-codeuninstall", packageUnlinks > 0);
        setFollowupRow("packages-row-rebuild", showFollowup);
        setFollowupRow("packages-row-config", showFollowup);
        syncPackageDeltaMarks();
        updatePackageApplyPlan(diff, showFollowup);
        if (
            !packageDialogState ||
            packageDialogState.busy ||
            !showFollowup
        ) {
            btn.disabled = true;
            btn.textContent = "Apply";
            return;
        }
        btn.disabled = false;
        btn.textContent = "Apply";
    }

    function updatePackageApplyPlan(diff, visible) {
        var el = document.getElementById("packages-apply-plan");
        if (!el) {
            return;
        }
        if (!visible) {
            el.hidden = true;
            el.textContent = "";
            return;
        }
        var linkNames = diff.toLink.concat(diff.toLinkTools);
        var unlinkNames = diff.toUnlink.concat(diff.toUnlinkTools);
        function planGroup(label, names, kind) {
            if (!names.length) {
                return "";
            }
            var items = "";
            var i;
            for (i = 0; i < names.length; i++) {
                items += "<li>" + escapeHtml(names[i]) + "</li>";
            }
            return (
                '<div class="packages-apply-plan-group packages-apply-plan-' +
                kind +
                '">' +
                '<p class="packages-apply-plan-label">' +
                label +
                "</p><ul>" +
                items +
                "</ul></div>"
            );
        }
        var html =
            planGroup("Link", linkNames, "link") +
            planGroup("Unlink", unlinkNames, "unlink");
        el.innerHTML = html;
        el.hidden = !html;
    }

    function syncPackageDeltaMarks() {
        if (!packageDialogState) {
            return;
        }
        var boxes = document.querySelectorAll(
            "#packages-dialog-list input[data-package-name], #packages-dialog-list input[data-tool-name]"
        );
        var i;
        for (i = 0; i < boxes.length; i++) {
            var toolName = boxes[i].getAttribute("data-tool-name") || "";
            var name =
                toolName || boxes[i].getAttribute("data-package-name") || "";
            var wasLinked = toolName
                ? !!packageDialogState.linkedTools[name]
                : !!packageDialogState.linked[name];
            var mark = boxes[i].parentElement
                ? boxes[i].parentElement.querySelector(".package-delta")
                : null;
            if (!mark) {
                continue;
            }
            var add = boxes[i].checked && !wasLinked;
            var remove = !boxes[i].checked && wasLinked;
            mark.hidden = !add && !remove;
            mark.textContent = add ? "+" : "-";
            if (add) {
                mark.className = "package-delta package-delta-add";
            } else if (remove) {
                mark.className = "package-delta package-delta-remove";
            } else {
                mark.className = "package-delta";
            }
        }
    }

    function setFollowupRow(id, show) {
        var el = document.getElementById(id);
        if (el) {
            el.hidden = !show;
        }
    }

    function linkedDialogCount() {
        if (!packageDialogState) {
            return 0;
        }
        return (
            Object.keys(packageDialogState.linked).length +
            Object.keys(packageDialogState.linkedTools).length
        );
    }

    function updateUnlinkAllButton() {
        var btn = document.getElementById("packages-dialog-unlink-all");
        if (!btn) {
            return;
        }
        btn.hidden = linkedDialogCount() === 0;
        btn.disabled = !!(packageDialogState && packageDialogState.busy);
        var closeX = document.querySelector("#packages-dialog .app-dialog-x");
        if (closeX) {
            closeX.disabled = !!(packageDialogState && packageDialogState.busy);
        }
    }

    function setPackageFollowupDisabled(disabled) {
        var ids = [
            "packages-opt-dbinstall",
            "packages-opt-codeinstall",
            "packages-opt-dbuninstall",
            "packages-opt-codeuninstall",
            "packages-opt-rebuild",
            "packages-opt-config",
        ];
        var i;
        for (i = 0; i < ids.length; i++) {
            var el = document.getElementById(ids[i]);
            if (el) {
                el.disabled = disabled;
            }
        }
    }

    function writePackageFollowupOptions(saved) {
        var pairs = [
            ["packages-opt-dbinstall", !saved || !!saved.dbinstall],
            ["packages-opt-codeinstall", !saved || !!saved.codeinstall],
            ["packages-opt-dbuninstall", !!(saved && saved.dbuninstall)],
            ["packages-opt-codeuninstall", !!(saved && saved.codeuninstall)],
            ["packages-opt-rebuild", !saved || !!saved.rebuild],
            ["packages-opt-config", !saved || !!saved.config],
        ];
        var i;
        for (i = 0; i < pairs.length; i++) {
            var el = document.getElementById(pairs[i][0]);
            if (el) {
                el.checked = pairs[i][1];
                el.disabled = false;
            }
        }
    }

    function packageFollowupSelection() {
        function checked(id) {
            var el = document.getElementById(id);
            return !!(el && el.checked);
        }
        return {
            dbinstall: checked("packages-opt-dbinstall"),
            codeinstall: checked("packages-opt-codeinstall"),
            dbuninstall: checked("packages-opt-dbuninstall"),
            codeuninstall: checked("packages-opt-codeuninstall"),
            rebuild: checked("packages-opt-rebuild"),
            config: checked("packages-opt-config"),
        };
    }

    function clearPackageDialogLog() {
        var logEl = document.getElementById("packages-dialog-log");
        if (!logEl) {
            return;
        }
        logEl.hidden = true;
        logEl.textContent = "";
    }

    function showPackageDialogError(message) {
        var text = message || "Could not update packages.";
        var lines = String(text).split("\n");
        var statusLine = lines[0];
        if (lines.length > 1 && lines[1]) {
            statusLine = lines[1];
        }
        var logEl = document.getElementById("packages-dialog-log");
        showBriefMessage(statusLine, { tone: "error", durationMs: 6000 });
        if (logEl) {
            logEl.hidden = false;
            logEl.textContent = text;
        }
        var banner = document.getElementById("error-banner");
        if (banner) {
            banner.hidden = false;
            banner.textContent = statusLine.slice(0, 240);
        }
    }

    function unlinkAllPackageOptions() {
        if (
            !packageDialogState ||
            packageDialogState.busy ||
            packageDialogState.readonly
        ) {
            return;
        }
        var boxes = document.querySelectorAll(
            "#packages-dialog-list input[data-package-name], #packages-dialog-list input[data-tool-name]"
        );
        var skipped = [];
        var i;
        for (i = 0; i < boxes.length; i++) {
            var toolName = boxes[i].getAttribute("data-tool-name") || "";
            var name =
                toolName || boxes[i].getAttribute("data-package-name") || "";
            var wasLinked = toolName
                ? !!packageDialogState.linkedTools[name]
                : !!packageDialogState.linked[name];
            if (!wasLinked) {
                continue;
            }
            if (boxes[i].disabled) {
                skipped.push(name);
                continue;
            }
            boxes[i].checked = false;
        }
        if (skipped.length) {
            showBriefMessage(
                "Still linked (missing on disk): " + skipped.join(", "),
                { durationMs: 6000 }
            );
        }
        updatePackageApplyButton();
    }

    function renderToolOption(id, label, linkedTools, isMissing) {
        var html =
            '<label class="package-option' +
            (isMissing ? " package-option-missing" : "") +
            '">';
        html +=
            '<input type="checkbox" data-tool-name="' +
            escapeHtml(id) +
            '"';
        if (linkedTools[id]) {
            html += " checked";
        }
        if (isMissing) {
            html += " disabled";
        }
        html += ">";
        html += "<span>" + escapeHtml(label) + "</span>";
        if (isMissing) {
            html += '<span class="cell-muted">not in tools/</span>';
        }
        html += '<span class="package-option-spacer"></span>';
        html += '<span class="pill package-tool-pill">tool</span>';
        html += '<span class="package-delta" hidden></span>';
        html += "</label>";
        return html;
    }

    function renderPackageOptions(available, missing, linked, tools, linkedTools) {
        var list = document.getElementById("packages-dialog-list");
        var combined = available.slice();
        var i;
        for (i = 0; i < missing.length; i++) {
            combined.push(missing[i]);
        }
        combined.sort(function (a, b) {
            var aLinked = linked[a] ? 0 : 1;
            var bLinked = linked[b] ? 0 : 1;
            if (aLinked !== bLinked) {
                return aLinked - bLinked;
            }
            return String(a).localeCompare(String(b));
        });
        if (combined.length === 0 && (!tools || tools.length === 0)) {
            list.innerHTML =
                '<p class="cell-muted">' +
                (packageDialogState && packageDialogState.readonly
                    ? "No linked packages."
                    : "No packages in packages/.") +
                "</p>";
            return;
        }
        var html = "";
        for (i = 0; i < tools.length; i++) {
            html += renderToolOption(
                tools[i].id,
                tools[i].label,
                linkedTools,
                !!tools[i].missing
            );
        }
        for (i = 0; i < combined.length; i++) {
            var name = combined[i];
            var isMissing = false;
            var j;
            for (j = 0; j < missing.length; j++) {
                if (missing[j] === name) {
                    isMissing = true;
                    break;
                }
            }
            html +=
                '<label class="package-option' +
                (isMissing ? " package-option-missing" : "") +
                '">';
            html +=
                '<input type="checkbox" data-package-name="' +
                escapeHtml(name) +
                '"';
            if (linked[name]) {
                html += " checked";
            }
            if (isMissing) {
                html += " disabled";
            }
            html += ">";
            html += "<span>" + escapeHtml(name) + "</span>";
            if (isMissing) {
                html += '<span class="cell-muted">not in packages/</span>';
            }
            html += '<span class="package-option-spacer"></span>';
            html += '<span class="package-delta" hidden></span>';
            html += "</label>";
        }
        list.innerHTML = html;
    }

    function filterPackageOptions() {
        var filter = document.getElementById("packages-dialog-filter");
        var q = filter ? String(filter.value || "").trim().toLowerCase() : "";
        var options = document.querySelectorAll(
            "#packages-dialog-list .package-option"
        );
        var i;
        for (i = 0; i < options.length; i++) {
            var text = String(options[i].textContent || "").toLowerCase();
            if (!q || text.indexOf(q) !== -1) {
                options[i].hidden = false;
            } else {
                options[i].hidden = true;
            }
        }
    }

    function closePackagesDialog() {
        var dlg = document.getElementById("packages-dialog");
        if (!dlg || dlg.hidden) {
            return;
        }
        dlg.hidden = true;
        packageDialogState = null;
        syncAppDialogBodyClass();
    }

    function openPackagesDialog(framework, opt) {
        var row = findInstanceRow(framework);
        if (!row) {
            return;
        }
        var running = !!(row.instance && row.instance.running);
        var names = linkedPackageList(row);
        var linked = {};
        var i;
        for (i = 0; i < names.length; i++) {
            linked[names[i]] = true;
        }
        var toolNames = linkedToolList(row);
        var linkedTools = {};
        for (i = 0; i < toolNames.length; i++) {
            linkedTools[toolNames[i]] = true;
        }
        var available = [];
        if (lastData && lastData.available_packages) {
            available = lastData.available_packages.slice();
        }
        var missing = [];
        for (i = 0; i < names.length; i++) {
            var found = false;
            var j;
            for (j = 0; j < available.length; j++) {
                if (available[j] === names[i]) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                missing.push(names[i]);
            }
        }
        var tools = [];
        var catalog = (lastData && lastData.dev_tools) || [];
        for (i = 0; i < catalog.length; i++) {
            if (!catalog[i] || !catalog[i].id) {
                continue;
            }
            tools.push({
                id: catalog[i].id,
                label: catalog[i].label || devToolLabel(catalog[i].id),
                missing: false,
            });
        }
        for (i = 0; i < toolNames.length; i++) {
            var inCatalog = false;
            for (j = 0; j < tools.length; j++) {
                if (tools[j].id === toolNames[i]) {
                    inCatalog = true;
                    break;
                }
            }
            if (!inCatalog) {
                tools.push({
                    id: toolNames[i],
                    label: devToolLabel(toolNames[i]),
                    missing: true,
                });
            }
        }
        packageDialogState = {
            framework: framework,
            linked: linked,
            linkedTools: linkedTools,
            readonly: !running,
            busy: false,
            applyToken: null,
        };
        var title = document.getElementById("packages-dialog-title");
        if (title) {
            title.textContent = "Packages — " + framework;
        }
        var note = document.querySelector("#packages-dialog .packages-dialog-note");
        if (note) {
            if (running) {
                note.innerHTML =
                    "File link and unlink stay <code>--only</code>.";
            } else {
                note.textContent =
                    "Instance is stopped. Linked packages only.";
            }
        }
        var filter = document.getElementById("packages-dialog-filter");
        if (filter) {
            filter.value = "";
            filter.hidden = !running;
        }
        if (running) {
            renderPackageOptions(available, missing, linked, tools, linkedTools);
        } else {
            var readonlyTools = [];
            for (i = 0; i < toolNames.length; i++) {
                readonlyTools.push({
                    id: toolNames[i],
                    label: devToolLabel(toolNames[i]),
                    missing: false,
                });
            }
            renderPackageOptions(
                names.slice(),
                [],
                linked,
                readonlyTools,
                linkedTools
            );
            var locked = document.querySelectorAll(
                "#packages-dialog-list input"
            );
            for (i = 0; i < locked.length; i++) {
                locked[i].disabled = true;
                locked[i].checked = true;
            }
        }
        writePackageFollowupOptions(opt && opt.followup);
        clearPackageDialogLog();
        updatePackageApplyButton();
        var dlg = document.getElementById("packages-dialog");
        dlg.classList.toggle("is-readonly", !running);
        dlg.hidden = false;
        document.body.classList.add("app-dialog-open");
        if (filter && running) {
            filter.focus();
        }
    }

    function readZdJsonResponse(r) {
        return r.text().then(function (text) {
            var data = null;
            if (text) {
                try {
                    data = JSON.parse(text);
                } catch (ignore) {
                    throw new Error(
                        "Invalid response (not JSON): " +
                            text.trim().slice(0, 280)
                    );
                }
            }
            if (!r.ok) {
                var detail = (data && (data.detail || data.error)) || "";
                throw new Error(
                    detail
                        ? "HTTP " + r.status + ": " + detail
                        : "HTTP " + r.status
                );
            }
            return data;
        });
    }

    function postZdItems(command, framework, field, names) {
        var body = {
            command: command,
            framework: framework,
        };
        body[field] = names;
        return fetch("/api/zd", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        }).then(readZdJsonResponse);
    }

    function postZdFramework(command, framework) {
        return fetch("/api/zd", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                command: command,
                framework: framework,
            }),
        }).then(readZdJsonResponse);
    }

    function packageJobStatusLine(job, framework) {
        var line = "zd " + job.command + " " + framework;
        if (job.names && job.names.length) {
            line += " " + job.names.join(" ");
        }
        if (
            job.command === "link" ||
            job.command === "unlink" ||
            job.command === "link-tool" ||
            job.command === "unlink-tool"
        ) {
            line += " --only";
        }
        return line;
    }

    function applyPackageDialog() {
        if (
            !packageDialogState ||
            packageDialogState.busy ||
            packageDialogState.readonly
        ) {
            return;
        }
        var diff = packageSelectionDiff();
        if (
            diff.toLink.length === 0 &&
            diff.toUnlink.length === 0 &&
            diff.toLinkTools.length === 0 &&
            diff.toUnlinkTools.length === 0
        ) {
            return;
        }
        var framework = packageDialogState.framework;
        var applyToken = {};
        var follow = packageFollowupSelection();
        packageDialogState.busy = true;
        packageDialogState.applyToken = applyToken;
        clearPackageDialogLog();
        updatePackageApplyButton();
        var jobs = [];
        var p;
        if (follow.dbuninstall) {
            for (p = 0; p < diff.toUnlink.length; p++) {
                jobs.push({
                    command: "dbuninstall",
                    field: "packages",
                    names: [diff.toUnlink[p]],
                });
            }
        }
        if (follow.codeuninstall) {
            for (p = 0; p < diff.toUnlink.length; p++) {
                jobs.push({
                    command: "codeuninstall",
                    field: "packages",
                    names: [diff.toUnlink[p]],
                });
            }
        }
        if (diff.toUnlink.length) {
            jobs.push({
                command: "unlink",
                field: "packages",
                names: diff.toUnlink,
            });
        }
        if (diff.toUnlinkTools.length) {
            jobs.push({
                command: "unlink-tool",
                field: "tools",
                names: diff.toUnlinkTools,
            });
        }
        if (diff.toLink.length) {
            jobs.push({
                command: "link",
                field: "packages",
                names: diff.toLink,
            });
        }
        if (diff.toLinkTools.length) {
            jobs.push({
                command: "link-tool",
                field: "tools",
                names: diff.toLinkTools,
            });
        }
        if (follow.dbinstall) {
            for (p = 0; p < diff.toLink.length; p++) {
                jobs.push({
                    command: "dbinstall",
                    field: "packages",
                    names: [diff.toLink[p]],
                });
            }
        }
        if (follow.codeinstall) {
            for (p = 0; p < diff.toLink.length; p++) {
                jobs.push({
                    command: "codeinstall",
                    field: "packages",
                    names: [diff.toLink[p]],
                });
            }
        }
        if (follow.rebuild) {
            jobs.push({ command: "rebuild" });
        }
        if (follow.config) {
            jobs.push({ command: "delete" });
        }
        var chain = Promise.resolve();
        var i;
        var opId = beginOperation(
            jobs.length
                ? packageJobStatusLine(jobs[0], framework)
                : "Packages · " + framework
        );
        for (i = 0; i < jobs.length; i++) {
            (function (job) {
                chain = chain.then(function () {
                    var line = packageJobStatusLine(job, framework);
                    setOperationLabel(opId, line);
                    var request = job.names
                        ? postZdItems(
                              job.command,
                              framework,
                              job.field,
                              job.names
                          )
                        : postZdFramework(job.command, framework);
                    return request.catch(function (err) {
                        if (err && typeof err === "object") {
                            err.zdCommand = line;
                        }
                        throw err;
                    });
                });
            })(jobs[i]);
        }
        chain
            .then(function () {
                return new Promise(function (resolve) {
                    window.setTimeout(resolve, 1000);
                });
            })
            .then(function () {
                endOperation(opId);
                closePackagesDialog();
                return loadStatus({ showProgress: false });
            })
            .catch(function (e) {
                endOperation(opId);
                var message = (e && e.message) || "Could not update packages.";
                if (e && e.zdCommand) {
                    message = e.zdCommand + "\n" + message;
                }
                return loadStatus({ showProgress: false }).then(function () {
                    if (
                        !packageDialogState ||
                        packageDialogState.applyToken !== applyToken
                    ) {
                        showPackageDialogError(message);
                        return;
                    }
                    var fw = packageDialogState.framework;
                    openPackagesDialog(fw, { followup: follow });
                    showPackageDialogError(message);
                });
            });
    }

    /** Toggle extra-details panel on a card (card background click). */
    function toggleInstanceExtraPanel(card) {
        var panel = card.querySelector(".instance-extra");
        if (!panel) {
            return;
        }
        var isClosed = panel.hasAttribute("hidden");
        if (isClosed) {
            panel.removeAttribute("hidden");
        } else {
            panel.setAttribute("hidden", "");
        }
    }

    function renderCard(row, cardIndex) {
        var inst = row.instance || {};
        var db = row.database || {};
        var cfg = row.configuration || {};
        var web = cfg.web_interface || "";
        var fw = row.framework || "";
        var expandable = hasInstanceExtra(row);
        var lines = "";
        lines +=
            '<article class="instance-card' +
            (expandable ? " instance-card-expandable" : "") +
            '"' +
            (expandable ? ' title="' + escapeHtml(TOOLTIPS.expand.card) + '"' : "") +
            ">";
        lines += '<div class="instance-header">';
        lines += '<div class="instance-name">';
        lines += "<h2>" + frameworkNameLinkHtml(fw, web) + "</h2>";
        lines += "</div>";
        lines += instanceStatusDotHtml(row);
        lines += "</div>";

        lines += '<div class="instance-details">';
        lines += '<table class="instance-detail-table"><tbody>';
        lines += detailRow(
            "Instance",
            healthPill(inst.health, inst.running, "instance") +
                " <code>" +
                escapeHtml(row.container_name || "") +
                "</code>"
        );
        if (db.container) {
            lines += detailRow(
                "Database",
                healthPill(db.health, db.running, "database") +
                    " <code>" +
                    escapeHtml(db.container) +
                    "</code>"
            );
        } else {
            lines += detailRow("Database", '<span class="pill neutral">n/a</span>');
        }
        lines += detailRow("Created", formatCreated(inst));
        lines += detailRow("Port", portStackHtml(row));
        lines += detailRow("Login", renderLoginLinksHtml(row));
        lines += detailRow("Packages", renderPackagesHtml(row));
        if (cfg.host_workspace && String(cfg.host_workspace).trim()) {
            lines += detailRow("Workspace", hostWorkspaceButtonsHtml(row));
        }
        lines += "</tbody></table></div>";

        lines += renderActionsCell(row);

        var extraPanelId = "instance-extra-" + String(cardIndex);
        if (expandable) {
            lines +=
                '<div class="instance-extra" id="' +
                extraPanelId +
                '" hidden>' +
                renderInstanceExtraHtml(row) +
                "</div>";
        }

        lines += "</article>";
        return lines;
    }

    function waitForDashboardDown(maxMs) {
        var started = Date.now();
        var delayMs = 300;
        function attempt() {
            return fetch("/api/health", { cache: "no-store" })
                .then(function (r) {
                    if (!r.ok) {
                        return true;
                    }
                    if (Date.now() - started >= maxMs) {
                        return true;
                    }
                    return new Promise(function (resolve) {
                        window.setTimeout(function () {
                            resolve(attempt());
                        }, delayMs);
                    });
                })
                .catch(function () {
                    return true;
                });
        }
        return attempt();
    }

    function waitForDashboardReady(maxMs) {
        var started = Date.now();
        var delayMs = 400;
        function attempt() {
            return fetch("/api/health", { cache: "no-store" })
                .then(function (r) {
                    if (r.ok) {
                        return true;
                    }
                    throw new Error("not ready");
                })
                .catch(function () {
                    if (Date.now() - started >= maxMs) {
                        return false;
                    }
                    return new Promise(function (resolve) {
                        window.setTimeout(function () {
                            resolve(attempt());
                        }, delayMs);
                    });
                });
        }
        return attempt();
    }

    function setDashboardButtonsBusy(busy) {
        document.getElementById("btn-dashboard-restart").disabled = busy;
        document.getElementById("btn-dashboard-stop").disabled = busy;
    }

    function stopDashboard() {
        openConfirm({
            title: "Stop dashboard?",
            html: "The page is offline until you run zd dashboard start. Instances keep running.",
            action: "Stop dashboard",
            tip: TOOLTIPS.ui.stopDashboard,
        }).then(function (ok) {
            if (!ok) {
                return;
            }
            var banner = document.getElementById("error-banner");
            var opId = beginOperation("Dashboard · stopping");
            banner.hidden = true;
            setDashboardButtonsBusy(true);
            fetch("/api/dashboard/stop", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: "{}",
            })
                .then(function (r) {
                    if (!r.ok) {
                        throw new Error("HTTP " + r.status);
                    }
                    return waitForDashboardDown(30000);
                })
                .then(function () {
                    return fetch("/api/health", { cache: "no-store" }).then(
                        function (r) {
                            return r.ok;
                        },
                        function () {
                            return false;
                        }
                    );
                })
                .then(function (running) {
                    if (running) {
                        setDashboardButtonsBusy(false);
                    }
                    banner.textContent = running
                        ? "Dashboard is still running. Try: zd dashboard stop"
                        : "Dashboard has stopped. Start it again with: zd dashboard start";
                })
                .catch(function (e) {
                    setDashboardButtonsBusy(false);
                    banner.textContent =
                        "Dashboard stop failed: " +
                        (e && e.message ? e.message : String(e));
                })
                .finally(function () {
                    endOperation(opId);
                    banner.hidden = false;
                });
        });
    }

    function confirmDashboardRestart() {
        openConfirm({
            title: "Restart dashboard?",
            html: "The dashboard restarts and the page reloads. Instances keep running.",
            action: "Restart dashboard",
            tip: TOOLTIPS.ui.restartDashboard,
            icon: "restart",
        }).then(function (ok) {
            if (ok) {
                restartDashboard();
            }
        });
    }

    function restartDashboard() {
        var btn = document.getElementById("btn-dashboard-restart");
        var banner = document.getElementById("error-banner");
        if (window.location.protocol === "file:") {
            banner.hidden = false;
            banner.textContent =
                "Open this app over HTTP (e.g. zd dashboard start), not as a local HTML file.";
            return;
        }
        if (btn && btn.disabled) {
            return;
        }
        banner.hidden = true;
        banner.textContent = "";
        if (btn) {
            setDashboardButtonsBusy(true);
        }
        var opId = beginOperation("Dashboard · restarting");
        fetch("/api/dashboard/restart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
        })
            .then(function (r) {
                return r.text().then(function (text) {
                    var data = null;
                    if (text) {
                        try {
                            data = JSON.parse(text);
                        } catch (ignore) {
                            throw new Error(
                                "Invalid response (not JSON): " +
                                    text.trim().slice(0, 280)
                            );
                        }
                    }
                    if (!r.ok) {
                        var detail =
                            (data && (data.detail || data.error)) || "";
                        throw new Error(
                            detail
                                ? "HTTP " + r.status + ": " + detail
                                : "HTTP " + r.status
                        );
                    }
                    return data;
                });
            })
            .then(function () {
                return waitForDashboardDown(12000);
            })
            .then(function () {
                return waitForDashboardReady(45000);
            })
            .then(function (ready) {
                endOperation(opId);
                if (!ready) {
                    if (btn) {
                        setDashboardButtonsBusy(false);
                    }
                    banner.hidden = false;
                    banner.textContent =
                        "Dashboard restart timed out. Try: zd dashboard restart";
                    return;
                }
                location.reload();
            })
            .catch(function (e) {
                endOperation(opId);
                if (btn) {
                    setDashboardButtonsBusy(false);
                }
                banner.hidden = false;
                banner.textContent =
                    "Dashboard restart failed: " +
                    (e && e.message ? e.message : String(e));
            });
    }

    function loadStatus(opt) {
        var banner = document.getElementById("error-banner");
        var hideProgress = opt && opt.showProgress === false;

        if (typeof getZnunyDashboardStatusMock === "function") {
            banner.hidden = true;
            banner.textContent = "";
            var mockOpId = null;
            if (!hideProgress) {
                mockOpId = beginOperation("Status · loading");
            }
            return Promise.resolve(getZnunyDashboardStatusMock())
                .then(renderInstances)
                .finally(function () {
                    if (!hideProgress && mockOpId !== null) {
                        endOperation(mockOpId);
                    }
                });
        }

        // verbose=0 keeps /api/status fast with many instances (Docker details JSON is omitted).
        var url = "/api/status?verbose=0";

        if (window.location.protocol === "file:") {
            banner.hidden = false;
            banner.textContent =
                "Open this app over HTTP (e.g. zd dashboard start → http://127.0.0.1:9999/), not as a local HTML file.";
            return Promise.resolve();
        }

        var statusOpId = null;
        if (!hideProgress) {
            statusOpId = beginOperation("Status · loading");
        }
        return fetch(url)
            .then(function (r) {
                return r.text().then(function (text) {
                    var data = null;
                    if (text) {
                        try {
                            data = JSON.parse(text);
                        } catch (ignore) {
                            throw new Error(
                                "Invalid response (not JSON): " +
                                    text.trim().slice(0, 280)
                            );
                        }
                    }
                    if (!r.ok) {
                        var detail =
                            (data && (data.detail || data.error)) || "";
                        throw new Error(
                            detail
                                ? "HTTP " +
                                      r.status +
                                      ": " +
                                      detail
                                : "HTTP " + r.status
                        );
                    }
                    return data;
                });
            })
            .then(renderInstances)
            .catch(function (e) {
                banner.hidden = false;
                var msg =
                    (e && e.message) ||
                    "Could not load /api/status.";
                if (
                    e &&
                    (e.message === "Failed to fetch" ||
                        (e.name === "TypeError" &&
                            String(e.message).indexOf("fetch") !== -1))
                ) {
                    msg +=
                        " Is the dashboard running? Try: zd dashboard start (then http://127.0.0.1:9999/).";
                }
                banner.textContent = msg;
            })
            .finally(function () {
                if (!hideProgress && statusOpId !== null) {
                    endOperation(statusOpId);
                }
            });
    }

    function initToolbar() {
        try {
            if (localStorage.getItem(storageSortKey) === "age") {
                localStorage.setItem(storageSortKey, "created");
            }
        } catch (e) {}
        var state = {
            view: getStored(storageView, ["cards", "table"], "cards"),
            sortKey: getStored(
                storageSortKey,
                ["name", "instance", "database", "created", "status", "port"],
                "name"
            ),
            sortDir: getStored(storageSortDir, ["asc", "desc"], "desc"),
        };
        applyToolbarToDom(state);

        function persistAndRender() {
            persistSortAndRender();
        }

        document.getElementById("view-cards").addEventListener("click", function () {
            applyToolbarToDom({
                view: "cards",
                sortKey: document.getElementById("sort-key").value,
                sortDir: document.getElementById("sort-dir").value,
            });
            setStored(storageView, "cards");
            closeSettingsView();
            persistSortAndRender();
        });
        document.getElementById("view-table").addEventListener("click", function () {
            applyToolbarToDom({
                view: "table",
                sortKey: document.getElementById("sort-key").value,
                sortDir: document.getElementById("sort-dir").value,
            });
            setStored(storageView, "table");
            closeSettingsView();
            persistSortAndRender();
        });
        document.getElementById("sort-key").addEventListener("change", persistAndRender);
        document.getElementById("sort-dir").addEventListener("change", persistAndRender);
    }

    document.getElementById("btn-refresh").addEventListener("click", function () {
        loadDashboardConfig();
        loadStatus();
    });
    document.getElementById("conn-docker").addEventListener("click", function () {
        openServiceDialog("docker");
    });
    document.getElementById("conn-opener").addEventListener("click", function () {
        openServiceDialog("opener");
    });
    document.getElementById("service-dialog").addEventListener("click", function (e) {
        if (e.target.closest("[data-service-close='1']")) {
            closeServiceDialog();
        }
    });
    document
        .getElementById("service-dialog-restart-dashboard")
        .addEventListener("click", function () {
            closeServiceDialog();
            confirmDashboardRestart();
        });
    document
        .getElementById("btn-status-legend")
        .addEventListener("click", openStatusLegendDialog);
    document.getElementById("status-legend-dialog").addEventListener("click", function (e) {
        if (e.target.closest("[data-legend-close='1']")) {
            closeStatusLegendDialog();
        }
    });
    document.getElementById("btn-about").addEventListener("click", openAboutDialog);
    document.getElementById("about-dialog").addEventListener("click", function (e) {
        if (e.target.closest("[data-about-close='1']")) {
            closeAboutDialog();
        }
    });
    document.getElementById("site-title-reload").addEventListener("click", function (e) {
        e.preventDefault();
        if (window.location.hash === "#settings") {
            closeSettingsView();
            return;
        }
        location.reload();
    });
    document
        .getElementById("btn-dashboard-restart")
        .addEventListener("click", confirmDashboardRestart);
    document
        .getElementById("btn-dashboard-stop")
        .addEventListener("click", stopDashboard);
    bindAppMenu();
    document
        .getElementById("btn-settings")
        .addEventListener("click", openSettingsView);
    window.addEventListener("hashchange", syncPageView);
    document
        .getElementById("settings-theme")
        .addEventListener("change", onSettingsThemeChange);
    document
        .getElementById("settings-lang")
        .addEventListener("change", function () {
            var next = this.value;
            if (window.ZnunyDashboardI18n) {
                beginOperation("Saving…");
                window.setTimeout(function () {
                    window.ZnunyDashboardI18n.setLanguage(next);
                }, 220);
            }
        });
    document
        .getElementById("settings-ide")
        .addEventListener("change", onSettingsIdeChange);
    document.getElementById("confirm-dialog").addEventListener("click", function (e) {
        var t = e.target.closest("[data-confirm]");
        if (t) {
            finishConfirm(t.getAttribute("data-confirm") === "1");
        }
    });
    document.getElementById("packages-dialog").addEventListener("click", function (e) {
        var t = e.target.closest("[data-packages-close]");
        if (t) {
            if (packageDialogState && packageDialogState.busy) {
                return;
            }
            closePackagesDialog();
        }
    });
    document.getElementById("packages-dialog-apply").addEventListener("click", function () {
        applyPackageDialog();
    });
    document
        .getElementById("packages-dialog-unlink-all")
        .addEventListener("click", function () {
            unlinkAllPackageOptions();
        });
    document.getElementById("packages-dialog-filter").addEventListener("input", function () {
        filterPackageOptions();
    });
    document.getElementById("packages-dialog-list").addEventListener("change", function () {
        updatePackageApplyButton();
    });
    document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") {
            return;
        }
        closeAllActionsDropdowns();
        var aboutDlg = document.getElementById("about-dialog");
        if (aboutDlg && !aboutDlg.hidden) {
            closeAboutDialog();
            return;
        }
        var legendDlg = document.getElementById("status-legend-dialog");
        if (legendDlg && !legendDlg.hidden) {
            closeStatusLegendDialog();
            return;
        }
        var serviceDlg = document.getElementById("service-dialog");
        if (serviceDlg && !serviceDlg.hidden) {
            closeServiceDialog();
            return;
        }
        var packagesDlg = document.getElementById("packages-dialog");
        if (packagesDlg && !packagesDlg.hidden) {
            if (packageDialogState && packageDialogState.busy) {
                return;
            }
            closePackagesDialog();
            return;
        }
        var dlg = document.getElementById("confirm-dialog");
        if (!dlg.hidden) {
            finishConfirm(false);
        }
    });
    document
        .getElementById("theme-toggle")
        .addEventListener("change", onThemeSwitchChange);

    document.addEventListener("click", function (e) {
        if (!e.target.closest(".actions-menu")) {
            closeAllActionsDropdowns();
        }
    });

    document.getElementById("services").addEventListener("click", function (e) {
        var btn = e.target.closest("[data-service-command]");
        if (!btn || btn.disabled) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        var actions = btn.closest(".service-actions");
        postServiceCommand(
            btn.getAttribute("data-service-command") || "",
            btn.getAttribute("data-service-name") || "",
            actions
        );
    });

    document.getElementById("instances").addEventListener("click", function (e) {
        var sortHeader = e.target.closest(".table-sort-header");
        if (sortHeader) {
            e.preventDefault();
            e.stopPropagation();
            handleTableSortHeaderClick(
                sortHeader.getAttribute("data-sort-key") || ""
            );
            return;
        }

        var copyBtn = e.target.closest(".copy-on-click");
        if (copyBtn) {
            e.preventDefault();
            e.stopPropagation();
            handleCopyClick(copyBtn);
            return;
        }

        var wsLink = e.target.closest(".open-workspace-link");
        if (wsLink) {
            e.preventDefault();
            e.stopPropagation();
            if (wsLink.getAttribute("aria-disabled") === "true") {
                return;
            }
            openHostWorkspace(wsLink.getAttribute("data-framework") || "");
            return;
        }

        var ideBtn = e.target.closest(".open-ide-link");
        if (ideBtn) {
            e.preventDefault();
            e.stopPropagation();
            if (ideBtn.getAttribute("aria-disabled") === "true") {
                return;
            }
            openHostIde(
                ideBtn.getAttribute("data-framework") || "",
                ideBtn.getAttribute("data-ide") || ""
            );
            return;
        }

        var packagesBtn = e.target.closest(
            ".packages-manage-btn, button.package-count"
        );
        if (packagesBtn) {
            e.preventDefault();
            e.stopPropagation();
            if (!packagesBtn.disabled) {
                openPackagesDialog(
                    packagesBtn.getAttribute("data-framework") || ""
                );
            }
            return;
        }

        var toggleBtn = e.target.closest(".actions-menu-toggle");
        if (toggleBtn) {
            e.preventDefault();
            e.stopPropagation();
            toggleActionsDropdown(toggleBtn);
            return;
        }

        var zdBtn = e.target.closest(".zd-action-btn");
        if (zdBtn) {
            e.preventDefault();
            e.stopPropagation();
            runZdActionFromButton(zdBtn);
            return;
        }

        var cardHit = e.target.closest(".instance-card");
        if (cardHit) {
            if (
                e.target.closest("a") ||
                e.target.closest("button") ||
                e.target.closest(".instance-extra")
            ) {
                return;
            }
            if (cardHit.querySelector(".instance-extra")) {
                toggleInstanceExtraPanel(cardHit);
            }
            return;
        }

        var tableMain = e.target.closest("tr.instance-table-main-row");
        if (
            tableMain &&
            tableMain.classList.contains("instance-table-row-expandable") &&
            !e.target.closest("a") &&
            !e.target.closest("button")
        ) {
            var expandRow = tableMain.nextElementSibling;
            if (expandRow && expandRow.classList.contains("table-more-row")) {
                if (expandRow.hasAttribute("hidden")) {
                    expandRow.removeAttribute("hidden");
                } else {
                    expandRow.setAttribute("hidden", "");
                }
            }
        }
    });

    initTheme();
    applyStaticTooltips();
    renderStatusLegend();
    initToolbar();
    loadVersionInfo();
    loadDashboardConfig().then(function () {
        syncPageView();
        loadStatus();
    });
})();
