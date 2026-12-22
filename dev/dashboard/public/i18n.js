/**
 * Dashboard language. English is the source, German is looked up by the English text.
 * A text without an entry stays English. Loaded before app.js.
 */
(function () {
    var storageKey = "znuny-dashboard-language";

    var DE = {
        // Header
        "Local development instances": "Lokale Entwicklungsinstanzen",
        "Last updated:": "Stand:",
        View: "Ansicht",
        Cards: "Karten",
        Table: "Tabelle",
        Layout: "Darstellung",
        "Sort by": "Sortieren nach",
        "Sort direction": "Sortierrichtung",
        Name: "Name",
        Instance: "Instanz",
        Database: "Datenbank",
        Created: "Erstellt",
        Status: "Status",
        Port: "Port",
        Ascending: "Aufsteigend",
        Descending: "Absteigend",
        "Oldest first": "Älteste zuerst",
        "Newest first": "Neueste zuerst",
        "Lowest first": "Niedrigste zuerst",
        "Highest first": "Höchste zuerst",
        "Order by created time: oldest or newest first":
            "Nach Erstellzeit: älteste oder neueste zuerst",
        "Sort A to Z or Z to A": "Von A bis Z oder Z bis A sortieren",
        "Order by port number: lowest or highest first":
            "Nach Portnummer: niedrigste oder höchste zuerst",
        "Sort direction (status: worse health first when ascending)":
            "Sortierrichtung (Status: aufsteigend zeigt Probleme zuerst)",
        Refresh: "Aktualisieren",
        Language: "Sprache",
        "Switch to light theme": "Zum hellen Design wechseln",
        "Switch to dark theme": "Zum dunklen Design wechseln",
        Menu: "Menü",
        Settings: "Einstellungen",
        "Restart dashboard": "Dashboard neu starten",
        "Stop dashboard": "Dashboard beenden",

        // Settings view
        Back: "Zurück",
        General: "Allgemein",
        Specific: "Spezifisch",
        Data: "Daten",
        Storage: "Speicherort",
        Fetching: "Abruf",
        "Settings: ports, paths, and default editor are in .env and configs/instance/my.env.":
            "Einstellungen: Ports, Pfade und Standard-Editor liegen in .env und configs/instance/my.env.",
        "Tokens: the dashboard stores none. Database passwords for local instances are in the .env files.":
            "Tokens: Das Dashboard speichert keine. Datenbank-Passwörter der lokalen Instanzen liegen in den .env-Dateien.",
        "App data: none. Instance and container state comes live from Docker.":
            "App-Daten: keine. Status von Instanzen und Containern kommt live von Docker.",
        "Browser: theme, language, view, sort, and editor choice.":
            "Browser: Design, Sprache, Ansicht, Sortierung und Editor-Auswahl.",
        "The dashboard queries the local Docker daemon and host opener via /api/status automatically in the background.":
            "Das Dashboard fragt den lokalen Docker-Daemon und den Host-Opener über /api/status automatisch im Hintergrund ab.",
        "You can also trigger a refresh manually via Refresh in the header.":
            "Zusätzlich kannst du den Abruf manuell über Aktualisieren im Kopf auslösen.",
        Appearance: "Darstellung",
        Editor: "Editor",
        "Host opener": "Host-Opener",
        "Saved in this browser.": "In diesem Browser gespeichert.",
        "Saving…": "Speichert…",
        Saved: "Gespeichert",
        Theme: "Design",
        System: "System",
        Light: "Hell",
        Dark: "Dunkel",
        "Default editor": "Standard-Editor",
        "No editor found": "Kein Editor gefunden",
        "From .env": "Aus .env",
        "Host opener is running": "Host-Opener läuft",
        "Host opener is down. Run zd dashboard restart":
            "Host-Opener läuft nicht. Führe zd dashboard restart aus",
        "Docker is running": "Docker läuft",
        "Docker is not running": "Docker läuft nicht",
        "Docker is running — click for details": "Docker läuft — Klick für Details",
        "Docker is not running — click for details":
            "Docker läuft nicht — Klick für Details",
        "Host opener is running — click for details":
            "Host-Opener läuft — Klick für Details",
        "Host opener is down. Run zd dashboard restart — click for details":
            "Host-Opener läuft nicht. Führe zd dashboard restart aus — Klick für Details",
        "Server version": "Server-Version",
        "Client version": "Client-Version",
        "Operating system": "Betriebssystem",
        Architecture: "Architektur",
        "Containers running": "Laufende Container",
        Images: "Images",
        Address: "Adresse",
        "Process ID": "Prozess-ID",
        "Node.js": "Node.js",
        Platform: "Plattform",
        Started: "Gestartet",
        Uptime: "Laufzeit",
        Supervised: "Überwacht",
        "Editors found": "Gefundene Editoren",
        Yes: "Ja",
        No: "Nein",
        Unknown: "Unbekannt",
        "Start Docker Desktop on the host, then click Refresh.":
            "Starte Docker Desktop auf dem Host und klicke dann auf Aktualisieren.",
        "Opens folders and editors on this host. Restart picks up opener changes without restarting the dashboard.":
            "Öffnet Ordner und Editoren auf diesem Host. Neustart übernimmt Opener-Änderungen ohne Dashboard-Neustart.",
        "Run zd dashboard restart — the supervisor then respawns the opener.":
            "Führe zd dashboard restart aus — der Supervisor startet den Opener dann neu.",

        // Restart, stop
        "Restart dashboard?": "Dashboard neu starten?",
        "The dashboard restarts and the page reloads. Instances keep running.":
            "Das Dashboard startet neu und die Seite lädt neu. Instanzen laufen weiter.",
        "Stop dashboard?": "Dashboard beenden?",
        "The page is offline until you run zd dashboard start. Instances keep running.":
            "Die Seite ist danach offline, bis du zd dashboard start ausführst. Instanzen laufen weiter.",
        "Dashboard · restarting": "Dashboard · startet neu",
        "Dashboard · stopping": "Dashboard · wird beendet",
        "Dashboard restart timed out. Try: zd dashboard restart":
            "Dashboard kam nicht zurück. Versuche: zd dashboard restart",
        "Dashboard has stopped. Start it again with: zd dashboard start":
            "Dashboard ist beendet. Starte es wieder mit: zd dashboard start",
        "Dashboard is still running. Try: zd dashboard stop":
            "Dashboard läuft noch. Versuche: zd dashboard stop",

        // Tooltips
        "Reload the dashboard page": "Dashboard-Seite neu laden",
        "Restart dashboard container (pick up UI / server changes — same as zd dashboard restart)":
            "Dashboard-Container neu starten (übernimmt UI- und Server-Änderungen, wie zd dashboard restart)",
        "Stop dashboard container (same as zd dashboard stop)":
            "Dashboard-Container beenden (wie zd dashboard stop)",
        "Fetch latest instance status (zd status JSON — Docker health, ports, paths)":
            "Aktuellen Instanzstatus holen (zd status JSON: Docker-Health, Ports, Pfade)",
        "Toggle light / dark dashboard theme (saved in browser)":
            "Helles oder dunkles Design (im Browser gespeichert)",
        "Switch to dark theme (saved in browser)":
            "Zum dunklen Design wechseln (im Browser gespeichert)",
        "Switch to light theme (saved in browser)":
            "Zum hellen Design wechseln (im Browser gespeichert)",
        "Card layout — one instance per card, click card to expand details":
            "Karten: eine Instanz pro Karte, Klick zeigt Details",
        "Table layout — compact rows, click a row to expand details":
            "Tabelle: kompakte Zeilen, Klick zeigt Details",
        "Choose what to sort instances by": "Wonach die Instanzen sortiert werden",
        "Ascending (A→Z, oldest first) or descending":
            "Aufsteigend (A→Z, älteste zuerst) oder absteigend",
        "Sort by {column}": "Nach {column} sortieren",
        "Toggle sort direction ({column})": "Sortierrichtung umkehren ({column})",
        "Open legend — instance and database container colors and Docker health labels":
            "Legende öffnen: Farben der Container und Docker-Health",
        "About Znuny-Dev — what it is, repository and support links":
            "Über Znuny-Dev: was es ist, Repository und Unterstützung",
        "Click to copy to clipboard": "Klick kopiert in die Zwischenablage",
        Copied: "Kopiert",
        "Copy failed": "Kopieren fehlgeschlagen",
        "Directory copied": "Verzeichnis kopiert",
        "Host workspace copied": "Host-Workspace kopiert",
        "DB URL copied": "DB-URL kopiert",
        "Instance container": "Instanz-Container",
        "Database container": "Datenbank-Container",
        "is stopped. Use Start or zd start to run it again.":
            "ist gestoppt. Starte ihn mit Starten oder zd start.",
        "is not running. Shared database containers are started with zd start on any instance.":
            "läuft nicht. Geteilte Datenbank-Container starten mit zd start auf einer beliebigen Instanz.",
        "is running. Docker health check passed — service responds as expected.":
            "läuft. Docker-Healthcheck bestanden, der Dienst antwortet wie erwartet.",
        "is running but Docker health check failed. Check logs (zd log / container-log).":
            "läuft, aber der Docker-Healthcheck schlug fehl. Prüfe die Logs (zd log / container-log).",
        "reports stopped state.": "meldet den Status gestoppt.",
        "is running. No Docker health check configured for this container.":
            "läuft. Für diesen Container ist kein Docker-Healthcheck eingerichtet.",
        "is running.": "läuft.",
        "status: {health}.": "Status: {health}.",
        "zd start — start Docker containers for this framework instance.":
            "zd start: startet die Docker-Container dieser Instanz.",
        "zd stop — stop containers. Instance data and volumes are kept.":
            "zd stop: stoppt die Container. Daten und Volumes bleiben.",
        "zd restart — stop and start containers (reload Apache / services).":
            "zd restart: stoppt und startet die Container (lädt Apache und Dienste neu).",
        "zd build — rebuild the Docker image for this instance (after Dockerfile changes).":
            "zd build: baut das Docker-Image dieser Instanz neu (nach Änderungen am Dockerfile).",
        "zd remove — delete instance, containers, volumes, and the framework folder (irreversible).":
            "zd remove: löscht Instanz, Container, Volumes und den Framework-Ordner (unwiderruflich).",
        "Start the database Docker container for this instance.":
            "Startet den Datenbank-Container dieser Instanz.",
        "Stop the database Docker container for this instance.":
            "Stoppt den Datenbank-Container dieser Instanz.",
        "Restart the database Docker container for this instance.":
            "Startet den Datenbank-Container dieser Instanz neu.",
        "Shared database — start/stop/restart affects all instances using this container.":
            "Geteilte Datenbank: Starten, Stoppen und Neustart betreffen alle Instanzen mit diesem Container.",
        "Shared database {container} is used by multiple instances. Continue?":
            "Die geteilte Datenbank {container} wird von mehreren Instanzen genutzt. Fortfahren?",
        "Open instance actions": "Instanz-Aktionen öffnen",
        "Open database container actions": "Aktionen des Datenbank-Containers öffnen",
        "Open in new tab: {url}": "In neuem Tab öffnen: {url}",
        "Open in Finder / Explorer: {path}": "Im Finder / Explorer öffnen: {path}",
        "Run zd dashboard restart": "Führe zd dashboard restart aus",
        "Open in {ide}: {path}": "In {ide} öffnen: {path}",
        "Open in another editor": "In anderem Editor öffnen",
        "Other editors on this system": "Andere Editoren auf diesem System",
        "Open Znuny web interface: {url}": "Znuny-Weboberfläche öffnen: {url}",
        "Linked packages and tools. Instance is stopped, so this list is read-only":
            "Verlinkte Pakete und Tools. Die Instanz ist gestoppt, daher nur lesbar",
        "Link or unlink packages and dev tools":
            "Pakete und Dev-Tools verlinken oder lösen",
        "Apply link and unlink changes": "Änderungen an den Links anwenden",
        "Filter the package list": "Paketliste filtern",
        "Uncheck every linked package and tool that still exists on disk":
            "Alle verlinkten Pakete und Tools abwählen, die noch auf der Platte liegen",
        "Module::Database::Install for each newly linked package (zd dbinstall)":
            "Module::Database::Install für jedes neu verlinkte Paket (zd dbinstall)",
        "Module::Code::Install for each newly linked package (zd codeinstall)":
            "Module::Code::Install für jedes neu verlinkte Paket (zd codeinstall)",
        "Module::Database::Uninstall for each unlinked package (zd dbuninstall)":
            "Module::Database::Uninstall für jedes gelöste Paket (zd dbuninstall)",
        "Module::Code::Uninstall for each unlinked package (zd codeuninstall)":
            "Module::Code::Uninstall für jedes gelöste Paket (zd codeuninstall)",
        "Rebuild Config — Maint::Config::Rebuild (zd rebuild)":
            "Config neu bauen: Maint::Config::Rebuild (zd rebuild)",
        "Delete Cache — Maint::Cache::Delete and Maint::Loader::CacheCleanup (zd delete)":
            "Cache löschen: Maint::Cache::Delete und Maint::Loader::CacheCleanup (zd delete)",
        "Login · ": "Login · ",
        "company: ": "Firma: ",
        "OK — instance and database running, no failed health checks":
            "OK: Instanz und Datenbank laufen, kein Healthcheck schlug fehl",
        "Warning — instance or database stopped or not running":
            "Warnung: Instanz oder Datenbank läuft nicht",
        "Error — instance or database Docker health check failed":
            "Fehler: Docker-Healthcheck von Instanz oder Datenbank schlug fehl",
        "Database OK — running, Docker health passed or not configured":
            "Datenbank OK: läuft, Docker-Healthcheck bestanden oder nicht eingerichtet",
        "Database warning — container not running or reports stopped":
            "Datenbank-Warnung: Container läuft nicht oder meldet gestoppt",
        "Database error — Docker health check failed":
            "Datenbank-Fehler: Docker-Healthcheck schlug fehl",
        Legend: "Legende",
        "Close legend": "Legende schließen",
        "Summary dot": "Statuspunkt",
        "Docker health pill": "Docker-Health",
        Indicator: "Zeichen",
        Description: "Bedeutung",
        "Container is running. Docker health check passed.":
            "Container läuft. Docker-Healthcheck bestanden.",
        "Container is running but Docker health check failed.":
            "Container läuft, aber der Docker-Healthcheck schlug fehl.",
        "Container is running. No Docker health check configured.":
            "Container läuft. Kein Docker-Healthcheck eingerichtet.",
        "Container is running.": "Container läuft.",
        "Unknown health status reported by Docker.":
            "Docker meldet einen unbekannten Health-Status.",
        "Container is stopped.": "Container ist gestoppt.",
        "Click card to show or hide details (DB URL, paths, git branch, …)":
            "Klick zeigt oder versteckt Details (DB-URL, Pfade, Git-Branch, …)",
        "Click row to show or hide details (DB URL, paths, git branch, …)":
            "Klick auf die Zeile zeigt oder versteckt Details (DB-URL, Pfade, Git-Branch, …)",
        "Status snapshot from last Refresh: {time}":
            "Stand der letzten Aktualisierung: {time}",
        "Close dialog, nothing changes": "Dialog schließen, nichts ändert sich",
        "Confirm delete — runs zd remove (irreversible)":
            "Löschen bestätigen: führt zd remove aus (unwiderruflich)",
        "Close about dialog": "Dialog schließen",
        "Instance and container status meanings": "Bedeutung der Statusanzeigen",

        // Instances
        Framework: "Framework",
        Login: "Login",
        Workspace: "Workspace",
        Packages: "Pakete",
        Actions: "Aktionen",
        "Instance and database actions": "Aktionen für Instanz und Datenbank",
        Start: "Starten",
        Stop: "Stoppen",
        Restart: "Neu starten",
        Build: "Bauen",
        Delete: "Löschen",
        Cancel: "Abbrechen",
        Close: "Schließen",
        Manage: "Verwalten",
        Folder: "Ordner",
        running: "läuft",
        stopped: "gestoppt",
        "Instance index": "Instanz-Index",
        "Git branch": "Git-Branch",
        Directory: "Verzeichnis",
        "Host workspace": "Host-Workspace",
        "Customer:": "Kunde:",
        "Public:": "Öffentlich:",
        Paths: "Pfade",
        Mode: "Modus",
        "Instance (Docker)": "Instanz (Docker)",
        "Database (Docker)": "Datenbank (Docker)",
        "No instances": "Keine Instanzen",
        "Create a framework instance with": "Lege eine Framework-Instanz an mit",
        "Delete instance?": "Instanz löschen?",
        "Delete {framework}?\nThis permanently removes containers, database, instance config, and the framework folder (frameworks/{framework}).":
            "{framework} löschen?\nDas entfernt Container, Datenbank, Instanz-Konfiguration und den Framework-Ordner (frameworks/{framework}) endgültig.",

        // Services
        Services: "Dienste",
        "Database, Selenium and Adminer containers":
            "Container für Datenbank, Selenium und Adminer",
        "DB-Client": "DB-Client",
        Kind: "Art",
        Container: "Container",
        Scope: "Nutzung",
        Image: "Image",
        Ports: "Ports",
        Shared: "Geteilt",
        Dedicated: "Eigene",
        Watch: "Ansehen",
        Open: "Öffnen",
        "Open noVNC": "noVNC öffnen",
        "Open Adminer (logged in automatically)":
            "Adminer öffnen (automatisch angemeldet)",
        "Open in Adminer (logged in automatically)":
            "In Adminer öffnen (automatisch angemeldet)",

        // Packages dialog
        "Close dialog without changing packages": "Schließen, ohne Pakete zu ändern",
        "File link and unlink stay": "Dateien verlinken und lösen läuft mit",
        "Filter packages": "Pakete filtern",
        "Steps after link or unlink": "Schritte nach dem Verlinken oder Lösen",
        "Afterwards, if checked": "Danach, wenn angehakt",
        "each new package": "je neuem Paket",
        "each unlinked package": "je gelöstem Paket",
        "Rebuild Config": "Config neu bauen",
        "Delete Cache": "Cache löschen",
        once: "einmal",
        "Unlink all": "Alle lösen",
        Apply: "Anwenden",
        Link: "Verlinken",
        Unlink: "Lösen",
        "Maint::Config::Rebuild (zd rebuild)": "Maint::Config::Rebuild (zd rebuild)",
        "Maint::Cache::Delete and Maint::Loader::CacheCleanup (zd delete)":
            "Maint::Cache::Delete und Maint::Loader::CacheCleanup (zd delete)",
        "not in tools/": "nicht in tools/",
        "not in packages/": "nicht in packages/",
        tool: "Tool",
        "No linked packages.": "Keine verlinkten Pakete.",
        "No packages in packages/.": "Keine Pakete in packages/.",
        "Instance is stopped. Linked packages only.":
            "Die Instanz ist gestoppt. Nur verlinkte Pakete.",

        // Messages
        "Status · loading": "Status · lädt",
        "Could not run command.": "Befehl konnte nicht ausgeführt werden.",
        "Could not update packages.": "Pakete konnten nicht geändert werden.",
        "Could not load /api/status.": "/api/status konnte nicht geladen werden.",
        "Could not open host workspace. Run: zd dashboard start":
            "Host-Workspace konnte nicht geöffnet werden. Führe aus: zd dashboard start",
        "Could not open IDE. Run: zd dashboard restart":
            "IDE konnte nicht geöffnet werden. Führe aus: zd dashboard restart",
        "Open this app over HTTP (e.g. zd dashboard start), not as a local HTML file.":
            "Öffne die Seite über HTTP (z. B. zd dashboard start), nicht als lokale HTML-Datei.",
        "Open this app over HTTP (e.g. zd dashboard start → http://127.0.0.1:9999/), not as a local HTML file.":
            "Öffne die Seite über HTTP (z. B. zd dashboard start → http://127.0.0.1:9999/), nicht als lokale HTML-Datei.",
        "Failed to fetch Is the dashboard running? Try: zd dashboard start (then http://127.0.0.1:9999/).":
            "Keine Antwort. Läuft das Dashboard? Versuche: zd dashboard start (dann http://127.0.0.1:9999/).",

        // About, footer
        "About Znuny-Dev": "Über Znuny-Dev",
        "Znuny-Dev is a local development environment for":
            "Znuny-Dev ist eine lokale Entwicklungsumgebung für",
        "It creates and manages containerized framework instances, links packages and development tools, and provides this dashboard to start, stop, inspect and open your instances.":
            "Es erstellt und verwaltet Framework-Instanzen in Containern, verlinkt Pakete und Entwicklungstools und bietet dieses Dashboard, um Instanzen zu starten, zu stoppen, zu prüfen und zu öffnen.",
        "Everything runs on your machine via Docker Compose and the":
            "Alles läuft auf deinem Rechner über Docker Compose und das Kommandozeilen-Tool",
        "command line helper.": ".",
        Contribute: "Mitmachen",
        Docs: "Doku",
        Contributors: "Mitwirkende",
        Donate: "Spenden",
        "Website of Denny Korsukewitz": "Website von Denny Korsukewitz",
        "Znuny Development Environment ·": "Znuny-Entwicklungsumgebung ·",
        "· Powered by": "· Läuft mit",
    };

    /** Texts with a changing part. */
    var DE_PATTERNS = [
        [/^Packages — (.+)$/, "Pakete — $1"],
        [/^Packages · (.+)$/, "Pakete · $1"],
        [/^Still linked \(missing on disk\): (.+)$/, "Noch verlinkt (fehlt auf der Platte): $1"],
        [/^Invalid response \(not JSON\): ([\s\S]*)$/, "Ungültige Antwort (kein JSON): $1"],
        [/^Dashboard restart failed: ([\s\S]+)$/, "Neustart fehlgeschlagen: $1"],
        [/^Dashboard stop failed: ([\s\S]+)$/, "Beenden fehlgeschlagen: $1"],
        [/^From \.env \((.+)\)$/, "Aus .env ($1)"],
    ];

    var ATTRIBUTES = ["title", "aria-label", "placeholder"];
    var SKIP = "code, pre, script, style, [translate='no']";

    var language = "en";
    try {
        if (localStorage.getItem(storageKey) === "de") {
            language = "de";
        }
    } catch (e) {}

    function translate(text) {
        if (language !== "de") {
            return text;
        }
        if (Object.prototype.hasOwnProperty.call(DE, text)) {
            return DE[text];
        }
        var core = text.trim().replace(/\s+/g, " ");
        if (!core) {
            return text;
        }
        var found = Object.prototype.hasOwnProperty.call(DE, core) ? DE[core] : null;
        var i;
        for (i = 0; found === null && i < DE_PATTERNS.length; i++) {
            if (DE_PATTERNS[i][0].test(core)) {
                found = core.replace(DE_PATTERNS[i][0], DE_PATTERNS[i][1]);
            }
        }
        if (found === null) {
            return text;
        }
        return text.match(/^\s*/)[0] + found + text.match(/\s*$/)[0];
    }

    function translateText(node) {
        if (node.parentElement && node.parentElement.closest(SKIP)) {
            return;
        }
        var next = translate(node.data);
        if (next !== node.data) {
            node.data = next;
        }
    }

    function translateAttributes(el) {
        if (el.closest(SKIP)) {
            return;
        }
        ATTRIBUTES.forEach(function (name) {
            var value = el.getAttribute(name);
            var next = value ? translate(value) : value;
            if (next !== value) {
                el.setAttribute(name, next);
            }
        });
    }

    function translateTree(root) {
        if (root.nodeType === Node.TEXT_NODE) {
            translateText(root);
            return;
        }
        if (root.nodeType !== Node.ELEMENT_NODE) {
            return;
        }
        translateAttributes(root);
        var walker = document.createTreeWalker(
            root,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
        );
        while (walker.nextNode()) {
            if (walker.currentNode.nodeType === Node.TEXT_NODE) {
                translateText(walker.currentNode);
            } else {
                translateAttributes(walker.currentNode);
            }
        }
    }

    /** Replaces every string in a nested object, e.g. the tooltip templates. */
    function translateObject(object) {
        Object.keys(object).forEach(function (key) {
            if (typeof object[key] === "string") {
                object[key] = translate(object[key]);
            } else if (object[key] && typeof object[key] === "object") {
                translateObject(object[key]);
            }
        });
    }

    document.documentElement.lang = language;

    if (language === "de") {
        translateTree(document.body);
        // Runs before the next paint, so app.js can keep rendering English markup.
        new MutationObserver(function (records) {
            records.forEach(function (record) {
                if (record.type === "childList") {
                    record.addedNodes.forEach(translateTree);
                } else if (record.type === "characterData") {
                    translateText(record.target);
                } else {
                    translateAttributes(record.target);
                }
            });
        }).observe(document.body, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: ATTRIBUTES,
        });
    }

    window.ZnunyDashboardI18n = {
        language: language,
        translate: translate,
        translateObject: translateObject,
        setLanguage: function (next) {
            try {
                localStorage.setItem(storageKey, next);
            } catch (e) {}
            window.location.reload();
        },
    };
})();
