#!/bin/bash

# Znuny instance status: human-readable output and JSON helpers (sourced by instance.sh).
# Dashboard JSON entry: dev/scripts/instance/status-json.sh

set -e

# ========================================
# Instance Status Functions
# ========================================

# Function to handle status command with argument parsing
show_status() {
    # Default values
    local verbose_mode=false
    local show_header=true
    local framework=""
    local json_output=false

    # Parse command line arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --verbose|-v)
                verbose_mode=true
                shift
                ;;
            --no-header)
                show_header=false
                shift
                ;;
            --json)
                json_output=true
                shift
                ;;
            *)
                if [ -z "$framework" ]; then
                    framework="$1"
                else
                    print_error "Unknown option: $1"
                    echo ""
                    echo "Usage:"
                    print_command "${ZD_CMD:-./znuny-dev.sh} status [framework] [--verbose|-v] [--no-header] [--json]"
                    return 1
                fi
                shift
                ;;
        esac
    done

    if [[ "$json_output" == "true" ]]; then
        print_status_json_collection "$framework" "$verbose_mode"
        return 0
    fi

    # Show status for all or specific instance
    if [ -z "$framework" ] || [ "$framework" = "all" ]; then
        show_all_instance_status "$verbose_mode" "$show_header"
    else
        show_instance_status "$framework" "$verbose_mode" "$show_header"
    fi
}

# Function to show instance status
show_instance_status() {
    local framework="$1"
    local verbose_mode="${2:-false}"
    local show_header="${3:-true}"
    local container_name
    container_name=$(get_instance_container_name "$framework")
    local port
    port=$(get_instance_port "$framework")
    local instance_env_file="$INSTANCES_DIR/$framework/$framework.env"

    # Check if environment file exists first
    if [ ! -f "$instance_env_file" ]; then
        print_error "Framework '$framework' not found"
        print_status "Environment file not found: $instance_env_file"

        echo ""
        show_all_frameworks
        return 1
    fi

    # Show header if requested
    if [[ "$show_header" == "true" ]]; then
        print_header "Instance Status: $framework"
        print_header "=========================="
        echo ""
    fi

    # Check container status first to determine the icon
    local instance_icon="🟡"
    if docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep -q "$container_name"; then
        local health_status
        health_status=$(docker inspect --format='{{.State.Health.Status}}' "$container_name" 2>/dev/null || echo "no-health-check")
        if [[ "$health_status" == "healthy" ]]; then
            instance_icon="✅"
        elif [[ "$health_status" == "unhealthy" ]]; then
            instance_icon="⚠️"
        else
            instance_icon="✅"
        fi
    fi

    print "   $instance_icon $framework $port"
    print "      🚦 Status:"

    # Check container status
    if docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep -q "$container_name"; then
        local status
        status=$(docker ps --format "{{.Status}}" --filter "name=$container_name")
        # Check if container is healthy
        local health_status
        health_status=$(docker inspect --format='{{.State.Health.Status}}' "$container_name" 2>/dev/null || echo "no-health-check")
        if [[ "$health_status" == "healthy" ]]; then
            printf "         %-20s %s\n" "🐳 Instance:" "🟢 $container_name ($status)"
        elif [[ "$health_status" == "unhealthy" ]]; then
            printf "         %-20s %s\n" "🐳 Instance:" "🔴 $container_name ($status)"
        else
            printf "         %-20s %s\n" "🐳 Instance:" "🟢 $container_name ($status)"
        fi
    else
        printf "         %-20s %s\n" "🐳 Instance:" "🟡 $container_name not running"
    fi

    # Check database container status with health check (right after instance status)
    local instance_env_file="$INSTANCES_DIR/$framework/$framework.env"
    if [ -f "$instance_env_file" ]; then
        local db_type
        db_type=$(grep "^DB_TYPE=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "unknown")
        local instance_mode
        instance_mode=$(grep "^INSTANCE_MODE=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "shared")
        instance_mode="${instance_mode:-shared}"

        # Get database container name (shared: znuny-mariadb etc., dedicated: znuny-dev-mariadb etc.)
        local db_container_name
        db_container_name=$(get_database_container_name "$framework" "$db_type" "$instance_mode")

        if [ -n "$db_container_name" ]; then
            if docker ps --format "{{.Names}}" | grep -q "^${db_container_name}$"; then
                local db_status
                db_status=$(docker ps --format "{{.Status}}" --filter "name=$db_container_name")
                local db_health_status
                db_health_status=$(docker inspect --format='{{.State.Health.Status}}' "$db_container_name" 2>/dev/null || echo "no-health-check")

                if [[ "$db_health_status" == "healthy" ]]; then
                    printf "         %-20s %s\n" "🐳 DB:" "🟢 $db_container_name ($db_status)"
                elif [[ "$db_health_status" == "unhealthy" ]]; then
                    printf "         %-20s %s\n" "🐳 DB:" "🔴 $db_container_name ($db_status)"
                else
                    printf "         %-20s %s\n" "🐳 DB:" "🟢 $db_container_name ($db_status)"
                fi
            else
                printf "         %-20s %s\n" "🐳 DB:" "🟡 $db_container_name not running"
            fi
        fi
    fi

    # Load instance configuration (file exists, checked above)
    db_type=$(grep "^DB_TYPE=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "unknown")
    local http_port
    http_port=$(grep "^INSTANCE_PORT=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "unknown")
    local db_port
    db_port=$(grep "^DB_PORT=" "$instance_env_file" 2>/dev/null | head -1 | cut -d'=' -f2- | tr -d '"' || echo "unknown")
    local framework_name
    framework_name=$(grep "^FRAMEWORK_NAME=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "unknown")
    local db_url
    db_url=$(get_db_connection_url "$framework" 2>/dev/null || true)

    print "      ⚙️  Configuration:"
    printf "         %-20s %s\n" "📁 Framework:" "$framework_name"
    printf "         %-20s %s\n" "🌐 Web Interface:" "http://localhost:$http_port"
    printf "         %-20s %s\n" "🔌 HTTP Port:" "$http_port"
    printf "         %-24s %s\n" "🗄️  Database:" "$db_type (Port: $db_port)"
    printf "         %-20s %s\n" "🔗 Database URL:" "$db_url"
    printf "         %-20s %s\n" "🔅 Instance mode:" "$instance_mode"
    printf "         %-20s %s\n" "📁 Directory:" "$INSTANCES_DIR/$framework"

    # Show additional verbose information if requested
    if [[ "$verbose_mode" == "true" ]] && check_command docker && docker info >/dev/null 2>&1; then
        # Get containers for this instance (Docker names use lowercase framework_slug)
        local framework_slug
        framework_slug=$(get_framework_slug "$framework")
        local instance_containers
        instance_containers=$(docker ps -a --format "{{.Names}}|{{.Status}}|{{.Ports}}" | grep -E "znuny-${framework_slug}-|${framework_slug}-" 2>/dev/null || true)
        if [ -n "$instance_containers" ]; then
            print "      📦 Containers:"
            echo "$instance_containers" | while IFS='|' read -r container_name container_status _unused_ports; do
                if [[ "$container_status" == *"Up"* ]]; then
                    # Check if container is healthy
                    local health_status
                    health_status=$(docker inspect --format='{{.State.Health.Status}}' "$container_name" 2>/dev/null || echo "no-health-check")
                    if [[ "$health_status" == "healthy" ]]; then
                        print "         ✅ $container_name ($container_status) 🟢"
                    elif [[ "$health_status" == "unhealthy" ]]; then
                        print "         ⚠️  $container_name ($container_status) 🔴"
                    else
                        print "         ✅ $container_name ($container_status)"
                    fi

                    # Show container start time
                    local start_time
                    start_time=$(docker inspect --format='{{.State.StartedAt}}' "$container_name" 2>/dev/null | cut -d'T' -f1,2 | sed 's/T/ /' | cut -d'.' -f1 || echo "unknown")
                    print "            🕐 Started: $start_time"

                    # Show memory usage if available
                    local memory_usage
                    memory_usage=$(docker stats --no-stream --format "{{.MemUsage}}" "$container_name" 2>/dev/null || echo "unknown")
                    if [[ "$memory_usage" != "unknown" ]]; then
                        print "            💾 Memory: $memory_usage"
                    fi
                else
                    print "         🟡  $container_name ($container_status)"
                fi
            done
        else
            print "      📦 No containers found for this instance"
        fi

        # Get volumes for this instance (Docker volume names use lowercase framework_slug)
        local instance_volumes
        instance_volumes=$(docker volume ls --format "{{.Name}}" | grep -E "znuny_${framework_slug}-|${framework_slug}-|znuny-${framework_slug}-" 2>/dev/null || true)
        if [ -n "$instance_volumes" ]; then
            print "      💾 Volumes:"
            echo "$instance_volumes" | while read -r volume_name; do
                # Get volume size (this might not work on all systems)
                local volume_size
                volume_size=$(docker system df -v 2>/dev/null | grep "$volume_name" | awk '{print $3}' || echo "unknown")
                if [[ "$volume_size" != "unknown" ]]; then
                    print "         📁 $volume_name ($volume_size)"
                else
                    print "         📁 $volume_name"
                fi
            done
        else
            print "      💾 No volumes found for this instance"
        fi

        # Show network info (Docker network names use lowercase framework_slug)
        framework_slug=$(get_framework_slug "$framework")
        local instance_networks
        instance_networks=$(docker network ls --format "{{.Name}}" | grep -E "znuny-${framework_slug}-|${framework_slug}-" 2>/dev/null || true)
        if [ -n "$instance_networks" ]; then
            print "      🌐 Networks:"
            echo "$instance_networks" | while read -r network_name; do
                print "         🔗 $network_name"
            done
        fi
    fi
}

# Function to show all instance status
show_all_instance_status() {
    local verbose_mode="${1:-false}"
    local show_header="${2:-true}"

    if [[ "$show_header" == "true" ]]; then
        print_header "Instance Status for All Frameworks"
        print_header "=================================="
        echo ""
    fi

    # Check instances (subdirs with NAME/NAME.env)
    if [ -d "$INSTANCES_DIR" ]; then
        local instances=()
        read_lines_to_array instances < <(get_available_instances)
        if [ ${#instances[@]} -eq 0 ]; then
            print "   ❌ No instances found"
            echo ""
        else
            for instance in "${instances[@]}"; do
                show_instance_status "$instance" "$verbose_mode" "$show_header"
                echo ""
            done
        fi
    else
        print_warning "Instances directory not found: $INSTANCES_DIR"
        echo ""
        return 1
    fi
}

# --- JSON export for dashboard / zd status --json ---
# shellcheck disable=SC2034
#
# Public entry:
#   print_status_json_collection [framework] [verbose]
#     Prints {"generated_at", "instances":[...]} to stdout. Optional framework name;
#     omit or "all" for every instance under INSTANCES_DIR.
#
# Private helpers (do not call from outside this file):
#   json_escape_string              Escape a string for JSON string values.
#   _print_bool_json                 Bash true/false → JSON true/false.
#   _status_json_docker_cache_load  One docker ps/volume/network snapshot per request.
#   _status_json_docker_cache_clear Unset cache variables after the collection is emitted.
#   _sjc_ps_running_status          Docker Status column for a container name from cache.
#   _get_git_branch_display         Branch name or detached@<sha> for FRAMEWORK_DIR checkout.
#   _get_kernel_config_pm_value     Read ScriptAlias / Frontend::WebPath from Kernel/Config.pm.
#   _normalize_url_path             Ensure leading and trailing slash on URL path segments.
#   _urlencode_query_component      Percent-encode a URL query value (User, Password, …).
#   _build_znuny_login_url          Agent/customer entry URL with Action=Login query params.
#   _get_release_version            VERSION from host RELEASE or /opt/znuny/RELEASE in container.
#   _print_one_instance_json         Build one instance JSON object (used in a loop by the collector).

# Shared and dedicated database containers, plus the Selenium browser and Adminer containers.
# Selenium and Adminer are always listed so the dashboard can start them when the container is absent.
# Order: Selenium, Adminer, other non-database services later, databases last.
_service_label() {
    local name="$1"
    local engine=""
    local slug=""
    case "$name" in
        znuny-selenium)
            printf 'Selenium'
            return 0
            ;;
        znuny-adminer)
            printf 'Adminer'
            return 0
            ;;
        znuny-mariadb)
            printf 'MariaDB'
            return 0
            ;;
        znuny-mysql)
            printf 'MySQL'
            return 0
            ;;
        znuny-postgresql)
            printf 'PostgreSQL'
            return 0
            ;;
        znuny-oracle)
            printf 'Oracle'
            return 0
            ;;
        *-mariadb) engine="MariaDB" ;;
        *-mysql) engine="MySQL" ;;
        *-postgresql) engine="PostgreSQL" ;;
        *-oracle) engine="Oracle" ;;
        *)
            printf '%s' "$name"
            return 0
            ;;
    esac
    slug="${name#znuny-}"
    slug="${slug%-mariadb}"
    slug="${slug%-mysql}"
    slug="${slug%-postgresql}"
    slug="${slug%-oracle}"
    printf '%s · %s' "$engine" "$slug"
}

# Image the container was started from. Absent containers use the compose default.
_service_image() {
    local name="$1"
    local image=""
    image=$(docker inspect --format '{{.Config.Image}}' "$name" 2>/dev/null | tr -d '\n\r' || true)
    if [ -n "$image" ]; then
        printf '%s' "$image"
        return 0
    fi
    case "$name" in
        znuny-selenium)
            local major="3"
            local major_file="${ZNUNY_DEV_DIR:-}/dev/docker/.selenium-major"
            if [ -n "${ZNUNY_DEV_DIR:-}" ] && [ -f "$major_file" ]; then
                major=$(tr -d '[:space:]' < "$major_file")
            fi
            case "$major" in
                4) printf 'selenium/standalone-chrome:4.49.0' ;;
                *) printf 'selenium/standalone-chrome-debug:3.141.59-oxygen' ;;
            esac
            ;;
        znuny-adminer) printf 'adminer:latest' ;;
        *mariadb) printf 'mariadb:10.11' ;;
        *mysql) printf 'mysql:8.0' ;;
        *postgresql) printf 'postgres:15' ;;
        *oracle) printf 'gvenzl/oracle-free:23-slim' ;;
        *) printf '' ;;
    esac
}

_print_one_service_json() {
    local name="$1"
    local kind="database"
    local shared=false
    case "$name" in
        znuny-selenium) kind="selenium" ;;
        znuny-adminer) kind="adminer" ;;
    esac
    case "$name" in
        znuny-mariadb|znuny-mysql|znuny-postgresql|znuny-oracle|znuny-selenium|znuny-adminer) shared=true ;;
    esac

    local running=false
    local health="stopped"
    local docker_status=""
    local ports=""
    local exists=false
    local image=""
    image=$(_service_image "$name")

    if printf '%s\n' "$_SJC_PS_ALL_NAMES" | grep -qxF "$name"; then
        exists=true
    elif docker ps -a --format '{{.Names}}' 2>/dev/null | grep -qxF "$name"; then
        exists=true
    fi

    if [ "$exists" = true ]; then
        if printf '%s\n' "$_SJC_PS_NAMES" | grep -qxF "$name"; then
            running=true
            docker_status=$(_sjc_ps_running_status "$name")
        elif docker ps --format '{{.Names}}' 2>/dev/null | grep -qxF "$name"; then
            running=true
            docker_status=$(docker ps --filter "name=^/${name}$" --format '{{.Status}}' | head -1)
        else
            docker_status=$(docker ps -a --filter "name=^/${name}$" --format '{{.Status}}' | head -1)
        fi
        docker_status=$(printf '%s' "$docker_status" | tr -d '\n\r')
        ports=$(docker ps -a --filter "name=^/${name}$" --format '{{.Ports}}' | head -1 | tr -d '\n\r')
        health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{if .State.Running}}no-health-check{{else}}stopped{{end}}{{end}}' "$name" 2>/dev/null | tr -d '\n\r' || true)
        if [ "$running" != true ]; then
            health="stopped"
        fi
        [ -z "$health" ] && health="unknown"
    fi

    printf '{'
    printf '"kind":"%s",' "$(json_escape_string "$kind")"
    printf '"name":"%s",' "$(json_escape_string "$name")"
    printf '"label":"%s",' "$(json_escape_string "$(_service_label "$name")")"
    printf '"shared":%s,' "$(_print_bool_json "$shared")"
    printf '"running":%s,' "$(_print_bool_json "$running")"
    printf '"health":"%s",' "$(json_escape_string "$health")"
    printf '"docker_status":"%s",' "$(json_escape_string "$docker_status")"
    printf '"ports":"%s",' "$(json_escape_string "$ports")"
    printf '"image":"%s"' "$(json_escape_string "$image")"
    # Selenium 4 serves noVNC on 7900. Selenium 3 (debug image) gets it from the znuny-novnc sidecar on 7900.
    if [ "$kind" = "selenium" ]; then
        case "$image" in
            *:4.*)
                printf ',"url":"http://127.0.0.1:7900/"'
                ;;
            *chrome-debug:3.*)
                printf ',"url":"http://127.0.0.1:7900/vnc.html?autoconnect=1&resize=scale&password=secret"'
                ;;
        esac
    fi
    # One-click Adminer login (znuny-login.php logs in as root / postgres and redirects into Adminer).
    local adminer_base="http://127.0.0.1:${ADMINER_PORT:-9997}/"
    local adminer_login="${adminer_base}znuny-login.php?server="
    case "$name" in
        znuny-adminer)
            # Open: log in to the first running shared database (MariaDB, MySQL, PostgreSQL), else plain Adminer.
            local adminer_open="$adminer_base"
            local shared_db
            for shared_db in znuny-mariadb znuny-mysql znuny-postgresql; do
                if printf '%s\n' "$_SJC_PS_NAMES" | grep -qxF "$shared_db"; then
                    adminer_open="${adminer_login}${shared_db}"
                    break
                fi
            done
            printf ',"url":"%s"' "$(json_escape_string "$adminer_open")"
            ;;
        znuny-mariadb|znuny-mysql|znuny-postgresql)
            if [ "$running" = true ]; then
                printf ',"adminer_url":"%s"' "$(json_escape_string "${adminer_login}${name}")"
            fi
            ;;
    esac
    printf '}'
}

_print_services_json() {
    local db_names=()
    local name
    if [ -n "${_SJC_PS_ALL_NAMES:-}" ]; then
        while IFS= read -r name; do
            [ -n "$name" ] || continue
            case "$name" in
                znuny-selenium|znuny-adminer) ;;
                znuny-mariadb|znuny-mysql|znuny-postgresql|znuny-oracle) db_names+=("$name") ;;
                znuny-*-mariadb|znuny-*-mysql|znuny-*-postgresql|znuny-*-oracle) db_names+=("$name") ;;
            esac
        done <<< "$_SJC_PS_ALL_NAMES"
    fi

    local sorted=""
    if [ "${#db_names[@]}" -gt 0 ]; then
        sorted=$(printf '%s\n' "${db_names[@]}" | sort -u)
    fi

    printf '"services":['
    _print_one_service_json "znuny-selenium"
    printf ','
    _print_one_service_json "znuny-adminer"
    local db_name
    if [ -n "$sorted" ]; then
        while IFS= read -r db_name; do
            [ -n "$db_name" ] || continue
            printf ','
            _print_one_service_json "$db_name"
        done <<< "$sorted"
    fi
    printf ']'
}

# Package directory basename safe to pass to zd link/unlink (no shell metacharacters).
_package_name_ok() {
    local name="$1"
    if [ -z "$name" ] || [ "${#name}" -gt 180 ]; then
        return 1
    fi
    case "$name" in
        *[!A-Za-z0-9._+-]*) return 1 ;;
    esac
    case "$name" in
        [A-Za-z0-9]*) return 0 ;;
    esac
    return 1
}

# Host FRAMEWORK_DIR from the instance env is invisible inside the dashboard container.
# Fall back to FRAMEWORKS_DIR/<basename> (/frameworks mount or host checkout).
_resolve_framework_checkout() {
    local framework_dir="$1"
    local framework_name="$2"
    local base=""

    if [ -n "$framework_dir" ] && [ -d "$framework_dir" ]; then
        printf '%s' "$framework_dir"
        return 0
    fi

    if [ -n "$framework_dir" ]; then
        base=$(basename "$framework_dir")
    fi
    if [ -z "$base" ] || [ "$base" = "." ] || [ "$base" = "/" ]; then
        base="$framework_name"
    fi

    if [ -n "${FRAMEWORKS_DIR:-}" ] && [ -n "$base" ] && [ -d "${FRAMEWORKS_DIR}/$base" ]; then
        printf '%s' "${FRAMEWORKS_DIR}/$base"
        return 0
    fi
    if [ -n "$base" ] && [ -d "/frameworks/$base" ]; then
        printf '%s' "/frameworks/$base"
        return 0
    fi

    printf '%s' "$framework_dir"
}

# Rows are "P<TAB>package" or "T<TAB>tool". Tool names come from DEV_TOOL_IDS.
# Module::File::Link stores absolute symlink targets under /opt/packages/ or /opt/tools/.
_emit_link_rows() {
    local framework_dir="$1"
    local packages_dir="$2"
    local tools_dir="$3"

    if [ -z "$framework_dir" ] || [ ! -d "$framework_dir" ]; then
        return 0
    fi

    if command -v node >/dev/null 2>&1; then
        LINK_ROOT="$framework_dir" LINK_HOST="${packages_dir:-}" LINK_TOOLS="${tools_dir:-}" LINK_TOOL_IDS="${DEV_TOOL_IDS:-Fred,ZnunyCodePolicy,module-tools}" node <<'EOF'
const fs = require("fs");
const path = require("path");
const root = process.env.LINK_ROOT || "";
const hostRaw = process.env.LINK_HOST || "";
const toolsRaw = process.env.LINK_TOOLS || "";
const hostPrefix = hostRaw ? hostRaw.replace(/\/+$/, "") + "/" : "";
const toolsPrefix = toolsRaw ? toolsRaw.replace(/\/+$/, "") + "/" : "";
const seen = new Set();
const seenTools = new Set();
const nameRe = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,179}$/;
const toolAllow = {};
String(process.env.LINK_TOOL_IDS || "Fred,ZnunyCodePolicy,module-tools").split(",").forEach(function (part) {
    var toolName = part.trim();
    if (nameRe.test(toolName)) {
        toolAllow[toolName] = 1;
    }
});

function consider(target) {
    var rest = "";
    if (target.indexOf("/opt/packages/") === 0) {
        rest = target.slice("/opt/packages/".length);
    } else if (target.indexOf("/packages/") === 0) {
        rest = target.slice("/packages/".length);
    } else if (hostPrefix && target.indexOf(hostPrefix) === 0) {
        rest = target.slice(hostPrefix.length);
    }
    if (rest) {
        var name = rest.split("/")[0];
        if (nameRe.test(name)) {
            seen.add(name);
        }
    }
    rest = "";
    if (target.indexOf("/opt/tools/") === 0) {
        rest = target.slice("/opt/tools/".length);
    } else if (toolsPrefix && target.indexOf(toolsPrefix) === 0) {
        rest = target.slice(toolsPrefix.length);
    }
    if (rest) {
        var toolName = rest.split("/")[0];
        if (toolAllow[toolName]) {
            seenTools.add(toolName);
        }
    }
}

function walk(dir) {
    var entries;
    try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (error) {
        return;
    }
    var i;
    for (i = 0; i < entries.length; i++) {
        var ent = entries[i];
        var full = path.join(dir, ent.name);
        if (ent.isSymbolicLink()) {
            try {
                consider(fs.readlinkSync(full));
            } catch (error) {
                /* dangling or unreadable link */
            }
            continue;
        }
        if (ent.name === ".git" || ent.name === "node_modules") {
            continue;
        }
        if (ent.isDirectory()) {
            walk(full);
        }
    }
}

if (root) {
    walk(root);
}
seen.forEach(function (name) {
    process.stdout.write("P\t" + name + "\n");
});
seenTools.forEach(function (name) {
    process.stdout.write("T\t" + name + "\n");
});
EOF
        return 0
    fi

    find "$framework_dir" -name .git -prune -o -type l -exec readlink {} + 2>/dev/null \
        | awk -v host="$packages_dir" -v tools="$tools_dir" -v tool_ids="${DEV_TOOL_IDS:-Fred,ZnunyCodePolicy,module-tools}" '
            function tool_ok(name,   n, i, part) {
                n = split(tool_ids, parts, ",")
                for (i = 1; i <= n; i++) {
                    part = parts[i]
                    gsub(/^[ \t]+|[ \t]+$/, "", part)
                    if (part == name) {
                        return 1
                    }
                }
                return 0
            }
            function take(kind, rest,   slash, name) {
                slash = index(rest, "/")
                if (slash == 0) {
                    name = rest
                } else {
                    name = substr(rest, 1, slash - 1)
                }
                if (kind == "P" && name ~ /^[A-Za-z0-9][A-Za-z0-9._+-]*$/ && length(name) <= 180) {
                    seen[kind "\t" name] = 1
                }
                if (kind == "T" && tool_ok(name)) {
                    seen[kind "\t" name] = 1
                }
            }
            {
                if (index($0, "/opt/packages/") == 1) {
                    take("P", substr($0, 15))
                } else if (index($0, "/packages/") == 1) {
                    take("P", substr($0, 11))
                } else if (host != "" && index($0, host "/") == 1) {
                    take("P", substr($0, length(host) + 2))
                } else if (index($0, "/opt/tools/") == 1) {
                    take("T", substr($0, 12))
                } else if (tools != "" && index($0, tools "/") == 1) {
                    take("T", substr($0, length(tools) + 2))
                }
            }
            END {
                for (row in seen) {
                    print row
                }
            }
        '
}

# One symlink walk per checkout. Later calls with the same directory reuse it.
_ensure_link_scan() {
    local framework_dir="$1"
    if [ "${_SCAN_DIR:-}" = "$framework_dir" ]; then
        return 0
    fi
    _SCAN_DIR="$framework_dir"
    _SCAN_RAW=""
    if [ -z "$framework_dir" ] || [ ! -d "$framework_dir" ]; then
        return 0
    fi
    _SCAN_RAW=$(_emit_link_rows "$framework_dir" "${PACKAGES_DIR:-}" "${TOOLS_DIR:-}" | sort -u)
}

_print_scanned_kind_json() {
    local kind="$1"
    local names=()
    local k n
    if [ -n "${_SCAN_RAW:-}" ]; then
        while IFS=$'\t' read -r k n; do
            [ "$k" = "$kind" ] || continue
            [ -n "$n" ] || continue
            names+=("$n")
        done <<< "$_SCAN_RAW"
    fi
    if [ "${#names[@]}" -eq 0 ]; then
        printf '[]'
        return 0
    fi
    _print_json_string_list "${names[@]}"
}

_print_linked_packages_json() {
    local checkout_dir="$1"
    _ensure_link_scan "$checkout_dir"
    _print_scanned_kind_json "P"
}

_dev_tool_ids() {
    REPLY_DEV_TOOL_IDS=()
    local raw="${DEV_TOOL_IDS:-Fred,ZnunyCodePolicy,module-tools}"
    local part rest
    rest="$raw"
    while [ -n "$rest" ]; do
        part="${rest%%,*}"
        if [ "$part" = "$rest" ]; then
            rest=""
        else
            rest="${rest#*,}"
        fi
        part=$(printf '%s' "$part" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
        if _package_name_ok "$part"; then
            REPLY_DEV_TOOL_IDS+=("$part")
        fi
    done
}

_print_linked_tools_json() {
    local checkout_dir="$1"
    local first=true
    local id k n found
    _ensure_link_scan "$checkout_dir"
    _dev_tool_ids
    printf '['
    if [ "${#REPLY_DEV_TOOL_IDS[@]}" -eq 0 ]; then
        printf ']'
        return 0
    fi
    for id in "${REPLY_DEV_TOOL_IDS[@]}"; do
        found=false
        if [ -n "${_SCAN_RAW:-}" ]; then
            while IFS=$'\t' read -r k n; do
                if [ "$k" = "T" ] && [ "$n" = "$id" ]; then
                    found=true
                    break
                fi
            done <<< "$_SCAN_RAW"
        fi
        if [ "$found" = true ]; then
            if [ "$first" = false ]; then
                printf ','
            fi
            first=false
            printf '"%s"' "$(json_escape_string "$id")"
        fi
    done
    printf ']'
}

# Configured dev tools when those checkouts exist under TOOLS_DIR.
_print_dev_tools_json() {
    local dir="${TOOLS_DIR:-}"
    local first=true
    local id
    if [ -z "$dir" ] || [ ! -d "$dir" ]; then
        if [ -d /tools ]; then
            dir=/tools
        fi
    fi
    _dev_tool_ids
    printf '['
    if [ "${#REPLY_DEV_TOOL_IDS[@]}" -eq 0 ]; then
        printf ']'
        return 0
    fi
    for id in "${REPLY_DEV_TOOL_IDS[@]}"; do
        if [ -z "$dir" ] || [ ! -d "$dir/$id" ]; then
            continue
        fi
        if [ "$first" = false ]; then
            printf ','
        fi
        first=false
        printf '{"id":"%s","label":"%s"}' "$(json_escape_string "$id")" "$(json_escape_string "$id")"
    done
    printf ']'
}

# Print a JSON string array. Caller must pass at least one name (bash 3.2 + set -u).
_print_json_string_list() {
    local first=true
    local name
    printf '['
    for name in "$@"; do
        if [ "$first" = true ]; then
            first=false
        else
            printf ','
        fi
        printf '"%s"' "$(json_escape_string "$name")"
    done
    printf ']'
}

_read_lines_to_name_array() {
    local _line
    REPLY_NAMES=()
    while IFS= read -r _line; do
        [ -n "$_line" ] || continue
        REPLY_NAMES+=("$_line")
    done
}

# Top-level directories in PACKAGES_DIR (what `zd link <framework> <package>` accepts).
_print_available_packages_json() {
    local dir="${PACKAGES_DIR:-}"
    local path base
    local names=()

    if [ -n "$dir" ] && [ -d "$dir" ]; then
        for path in "$dir"/*; do
            [ -d "$path" ] || continue
            base=$(basename "$path")
            if _package_name_ok "$base"; then
                names+=("$base")
            fi
        done
    fi

    if [ "${#names[@]}" -eq 0 ]; then
        printf '[]'
        return 0
    fi

    _read_lines_to_name_array < <(printf '%s\n' "${names[@]}" | sort -u)
    _print_json_string_list "${REPLY_NAMES[@]}"
}

print_status_json_collection() {
    local framework="${1:-}"
    local verbose_mode="${2:-false}"

    if ! check_command docker || ! docker info >/dev/null 2>&1; then
        printf '{"error":"%s","instances":[]}' "$(json_escape_string "Docker is not available or not running")"
        printf '\n'
        return 0
    fi

    if [ -z "$INSTANCES_DIR" ] || [ ! -d "$INSTANCES_DIR" ]; then
        printf '{"error":"%s","instances":[]}' "$(json_escape_string "Instances directory not found")"
        printf '\n'
        return 0
    fi

    local generated_at
    generated_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

    if [ -n "$framework" ] && [ "$framework" != "all" ]; then
        local instance_env_file="$INSTANCES_DIR/$framework/$framework.env"
        if [ ! -f "$instance_env_file" ]; then
            printf '{"error":"%s","framework":"%s","instances":[]}' "$(json_escape_string "Framework not found")" "$(json_escape_string "$framework")"
            printf '\n'
            return 1
        fi
        printf '{"generated_at":"%s",' "$generated_at"
        printf '"available_packages":'
        _print_available_packages_json
        printf ',"dev_tools":'
        _print_dev_tools_json
        printf ',"instances":['
        _status_json_docker_cache_load "$verbose_mode"
        _print_one_instance_json "$framework" "$verbose_mode"
        printf '],'
        _print_services_json
        printf '}\n'
        _status_json_docker_cache_clear
        return 0
    fi

    local instances=()
    read_lines_to_array instances < <(get_available_instances)
    _status_json_docker_cache_load "$verbose_mode"
    printf '{"generated_at":"%s",' "$generated_at"
    printf '"available_packages":'
    _print_available_packages_json
    printf ',"dev_tools":'
    _print_dev_tools_json
    printf ',"instances":['
    local first=true
    local inst
    for inst in "${instances[@]}"; do
        [ "$first" = true ] || printf ','
        first=false
        _print_one_instance_json "$inst" "$verbose_mode"
    done
    printf '],'
    _print_services_json
    printf '}\n'
    _status_json_docker_cache_clear
}

# znuny-dev default development credentials (keep in sync with dev/docker/startup-instance.sh).
ZNUNY_DEV_ROOT_LOGIN='root@localhost'
ZNUNY_DEV_ROOT_PASSWORD='root'
ZNUNY_DEV_AGENT_LOGIN='agent'
ZNUNY_DEV_AGENT_PASSWORD='agent'
ZNUNY_DEV_CUSTOMER_LOGIN='customer'
ZNUNY_DEV_CUSTOMER_PASSWORD='customer'
ZNUNY_DEV_CUSTOMER_COMPANY_ID='DevCompany'
ZNUNY_DEV_APACHE_SCRIPT_ALIAS='/znuny/'

# Escape a string for use inside JSON string values.
json_escape_string() {
    local Input="$1"
    local Output=""
    local I Len Char Ord
    Len=${#Input}
    for ((I = 0; I < Len; I++)); do
        Char="${Input:I:1}"
        case "$Char" in
        \\) Output+="\\\\" ;;
        \") Output+="\\\"" ;;
        $'\n') Output+="\\n" ;;
        $'\r') Output+="\\r" ;;
        $'\t') Output+="\\t" ;;
        *)
            printf -v Ord '%d' "'$Char"
            if [ "${Ord:-0}" -lt 32 ]; then
                Output+=$(printf '\\u%04x' "'$Char")
            else
                Output+="$Char"
            fi
            ;;
        esac
    done
    printf '%s' "$Output"
}

# Bash true/false → JSON true/false.
_print_bool_json() {
    if [ "$1" = "true" ] || [ "$1" = "1" ]; then
        printf 'true'
    else
        printf 'false'
    fi
}

# One docker ps/volume/network snapshot per JSON request.
_status_json_docker_cache_load() {
    local verbose="$1"
    _SJC_PS_NAMES=$(docker ps --format '{{.Names}}' 2>/dev/null || true)
    _SJC_PS_NAME_STATUS=$(docker ps --format '{{.Names}}\t{{.Status}}' 2>/dev/null || true)
    _SJC_PS_ALL_NAMES=$(docker ps -a --format '{{.Names}}' 2>/dev/null || true)
    if [ "$verbose" = "true" ]; then
        _SJC_PS_ALL_LINES=$(docker ps -a --format '{{.Names}}|{{.Status}}|{{.Ports}}' 2>/dev/null || true)
        _SJC_VOL_ALL=$(docker volume ls --format '{{.Name}}' 2>/dev/null || true)
        _SJC_NET_ALL=$(docker network ls --format '{{.Name}}' 2>/dev/null || true)
    else
        _SJC_PS_ALL_LINES=""
        _SJC_VOL_ALL=""
        _SJC_NET_ALL=""
    fi
}

# Unset docker cache variables after print_status_json_collection finishes.
_status_json_docker_cache_clear() {
    unset _SJC_PS_NAMES _SJC_PS_NAME_STATUS _SJC_PS_ALL_NAMES _SJC_PS_ALL_LINES _SJC_VOL_ALL _SJC_NET_ALL
}

# Docker Status column for a container name (from _status_json_docker_cache_load).
_sjc_ps_running_status() {
    local n="$1"
    printf '%s\n' "$_SJC_PS_NAME_STATUS" | awk -F'\t' -v name="$n" '$1 == name { print $2; exit }'
}

# Branch name or detached@<short_sha> for a framework checkout directory.
_get_git_branch_display() {
    local dir="${1:-}"
    if [ -z "$dir" ] || [ ! -d "$dir" ]; then
        printf ''
        return 0
    fi
    if [ ! -e "$dir/.git" ]; then
        printf ''
        return 0
    fi
    if ! command -v git >/dev/null 2>&1; then
        printf ''
        return 0
    fi
    local br
    br=$(git -C "$dir" branch --show-current 2>/dev/null || true)
    br=$(printf '%s' "$br" | tr -d '\n\r')
    if [ -n "$br" ]; then
        printf '%s' "$br"
        return 0
    fi
    local sha
    sha=$(git -C "$dir" rev-parse --short HEAD 2>/dev/null || true)
    sha=$(printf '%s' "$sha" | tr -d '\n\r')
    if [ -n "$sha" ]; then
        printf 'detached@%s' "$sha"
        return 0
    fi
    printf ''
}

# Read ScriptAlias, Frontend::WebPath, etc. from Kernel/Config.pm on disk.
_get_kernel_config_pm_value() {
    local config_file="$1"
    local setting_key="$2"
    if [ -z "$config_file" ] || [ ! -f "$config_file" ]; then
        printf ''
        return 0
    fi
    grep -E "^\s*\\\$Self->\{'${setting_key}'\}" "$config_file" 2>/dev/null \
        | sed -n "s/.*= '\([^']*\)'.*/\1/p" \
        | head -1 \
        | tr -d '\n\r'
}

# Percent-encode a URL query component (login, password, …).
_urlencode_query_component() {
    local value="$1"
    if [ -z "$value" ]; then
        printf ''
        return 0
    fi
    if command -v python3 >/dev/null 2>&1; then
        python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "$value" 2>/dev/null && return 0
    fi
    if command -v perl >/dev/null 2>&1; then
        perl -MURI::Escape -e 'print uri_escape($ARGV[0]);' "$value" 2>/dev/null && return 0
    fi
    printf '%s' "$value"
}

# Agent/customer login URL with User and Password query params (Action=Login).
_build_znuny_login_url() {
    local entry_url="$1"
    local login="$2"
    local password="$3"
    if [ -z "$entry_url" ] || [ -z "$login" ]; then
        printf ''
        return 0
    fi
    local sep='?'
    case "$entry_url" in
    *\?*) sep='&' ;;
    esac
    local url
    url="${entry_url}${sep}Action=Login&User=$(_urlencode_query_component "$login")"
    if [ -n "$password" ]; then
        url="${url}&Password=$(_urlencode_query_component "$password")"
    fi
    printf '%s' "$url"
}

# VERSION from {host_workspace}/RELEASE or /opt/znuny/RELEASE via docker exec when running.
_get_release_version() {
    local framework_dir="$1"
    local container_name="$2"
    local inst_running="$3"
    local version=""

    if [ -n "$framework_dir" ] && [ -f "$framework_dir/RELEASE" ]; then
        version=$(grep -E '^\s*VERSION\s*=' "$framework_dir/RELEASE" 2>/dev/null \
            | sed -e 's/VERSION = //' \
            | head -1 \
            | tr -d '\n\r' \
            || true)
    elif [ "$inst_running" = true ] && [ -n "$container_name" ]; then
        version=$(docker exec "$container_name" grep -E '^\s*VERSION\s*=' /opt/znuny/RELEASE 2>/dev/null \
            | sed -e 's/VERSION = //' \
            | head -1 \
            | tr -d '\n\r' \
            || true)
    fi
    printf '%s' "$version"
}

# Ensure leading and trailing slash on URL path segments (e.g. /znuny/).
_normalize_url_path() {
    local path="$1"
    path=$(printf '%s' "$path" | tr -d '\n\r')
    [ -z "$path" ] && printf '' && return 0
    case "$path" in
    /*) ;;
    *) path="/$path" ;;
    esac
    case "$path" in
    */) ;;
    *) path="${path}/" ;;
    esac
    printf '%s' "$path"
}

# Build one instance JSON object; caller adds comma separation between instances.
_print_one_instance_json() {
    local framework="$1"
    local verbose_mode="${2:-false}"
    local container_name
    container_name=$(get_instance_container_name "$framework")
    local port
    port=$(get_instance_port "$framework")
    local instance_env_file="$INSTANCES_DIR/$framework/$framework.env"

    local inst_running=false
    local inst_status=""
    local inst_health="unknown"
    local inst_started_at=""
    local inst_created_at=""

    if printf '%s\n' "$_SJC_PS_NAMES" | grep -qxF "$container_name"; then
        inst_running=true
        inst_status=$(_sjc_ps_running_status "$container_name")
        inst_status=$(printf '%s' "$inst_status" | tr -d '\n\r')
    else
        inst_health="stopped"
    fi
    if printf '%s\n' "$_SJC_PS_ALL_NAMES" | grep -qxF "$container_name"; then
        local _inst_triple
        _inst_triple=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}no-health-check{{end}}|{{.State.StartedAt}}|{{.Created}}' "$container_name" 2>/dev/null | tr -d '\n\r' || true)
        IFS='|' read -r _inst_h inst_started_at inst_created_at <<< "$_inst_triple"
        if [ "$inst_running" = true ]; then
            inst_health="$_inst_h"
            [ -z "$inst_health" ] && inst_health="no-health-check"
        fi
    fi

    local db_type=""
    local instance_mode="shared"
    local db_container_name=""
    local db_running=false
    local db_status=""
    local db_health="unknown"

    if [ -f "$instance_env_file" ]; then
        db_type=$(grep "^DB_TYPE=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "unknown")
        instance_mode=$(grep "^INSTANCE_MODE=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "shared")
        instance_mode="${instance_mode:-shared}"
        db_container_name=$(get_database_container_name "$framework" "$db_type" "$instance_mode")
        if [ -n "$db_container_name" ]; then
            if printf '%s\n' "$_SJC_PS_NAMES" | grep -qxF "$db_container_name"; then
                db_running=true
                db_status=$(_sjc_ps_running_status "$db_container_name")
                db_status=$(printf '%s' "$db_status" | tr -d '\n\r')
                if printf '%s\n' "$_SJC_PS_ALL_NAMES" | grep -qxF "$db_container_name"; then
                    db_health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}no-health-check{{end}}' "$db_container_name" 2>/dev/null | tr -d '\n\r' || echo "no-health-check")
                    [ -z "$db_health" ] && db_health="no-health-check"
                fi
            else
                db_health="stopped"
            fi
        fi
    fi

    local http_port=""
    local db_port=""
    local framework_name=""
    local db_url=""
    local db_label=""
    http_port=$(grep "^INSTANCE_PORT=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "unknown")
    db_port=$(grep "^DB_PORT=" "$instance_env_file" 2>/dev/null | head -1 | cut -d'=' -f2- | tr -d '"' || echo "unknown")
    framework_name=$(grep "^FRAMEWORK_NAME=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || echo "unknown")
    db_url=$(get_db_connection_url "$framework" 2>/dev/null || true)
    db_label="${db_type:-unknown} (Port: ${db_port:-unknown})"

    local framework_dir=""
    local git_branch=""
    if [ -f "$instance_env_file" ]; then
        framework_dir=$(grep "^FRAMEWORK_DIR=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || true)
        framework_dir=$(printf '%s' "$framework_dir" | tr -d '\n\r')
    fi
    if [ -z "$framework_dir" ]; then
        framework_dir="${INSTANCES_DIR}/${framework}"
    fi
    git_branch=$(_get_git_branch_display "$framework_dir")
    if [ -z "$git_branch" ] && [ -f "$instance_env_file" ]; then
        git_branch=$(grep "^FRAMEWORK_BRANCH=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || true)
        git_branch=$(printf '%s' "$git_branch" | tr -d '\n\r')
    fi

    local framework_index=""
    local znuny_script_alias=""
    local fqdn=""
    if [ -f "$instance_env_file" ]; then
        framework_index=$(grep "^FRAMEWORK_INDEX=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d ' "' || true)
        framework_index=$(printf '%s' "$framework_index" | tr -d '\n\r')
        znuny_script_alias=$(grep "^ZNUNY_SCRIPT_ALIAS=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || true)
        znuny_script_alias=$(printf '%s' "$znuny_script_alias" | tr -d '\n\r')
        fqdn=$(grep "^FQDN=" "$instance_env_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"' || true)
        fqdn=$(printf '%s' "$fqdn" | tr -d '\n\r')
    fi

    local host_workspace="$framework_dir"
    local config_script_alias=""
    local frontend_web_path=""
    local config_pm_file=""
    if [ -n "$framework_dir" ]; then
        config_pm_file="$framework_dir/Kernel/Config.pm"
        config_script_alias=$(_get_kernel_config_pm_value "$config_pm_file" 'ScriptAlias')
        frontend_web_path=$(_get_kernel_config_pm_value "$config_pm_file" 'Frontend::WebPath')
    fi
    if [ "$inst_running" = true ] && { [ -z "$config_script_alias" ] || [ -z "$frontend_web_path" ]; }; then
        local container_config_pm="/opt/znuny/Kernel/Config.pm"
        if [ -z "$config_script_alias" ]; then
            config_script_alias=$(docker exec "$container_name" grep -E "^\s*\\\$Self->\{'ScriptAlias'\}" "$container_config_pm" 2>/dev/null \
                | sed -n "s/.*= '\([^']*\)'.*/\1/p" \
                | head -1 \
                | tr -d '\n\r' || true)
        fi
        if [ -z "$frontend_web_path" ]; then
            frontend_web_path=$(docker exec "$container_name" grep -E "^\s*\\\$Self->\{'Frontend::WebPath'\}" "$container_config_pm" 2>/dev/null \
                | sed -n "s/.*= '\([^']*\)'.*/\1/p" \
                | head -1 \
                | tr -d '\n\r' || true)
        fi
    fi
    [ -z "$znuny_script_alias" ] && znuny_script_alias="/${framework}/"
    local apache_script_alias
    apache_script_alias=$(_normalize_url_path "${ZNUNY_DEV_APACHE_SCRIPT_ALIAS:-/znuny/}")
    local web_interface="http://localhost:${http_port:-}"
    if [ -n "$fqdn" ] && [ "$fqdn" != "localhost" ]; then
        web_interface="http://${fqdn}:${http_port:-}"
    fi
    local agent_url="${web_interface}${apache_script_alias}index.pl"
    local customer_url="${web_interface}${apache_script_alias}customer.pl"
    local public_url="${web_interface}${apache_script_alias}public.pl"

    local framework_version
    framework_version=$(_get_release_version "$framework_dir" "$container_name" "$inst_running")

    local zd_cmd="${ZD_CMD:-zd}"
    local cli_console="${zd_cmd} console ${framework}"
    local cli_shell="${zd_cmd} shell ${framework}"

    local root_login_url
    local agent_login_url
    local customer_login_url
    root_login_url=$(_build_znuny_login_url "$agent_url" "$ZNUNY_DEV_ROOT_LOGIN" "$ZNUNY_DEV_ROOT_PASSWORD")
    agent_login_url=$(_build_znuny_login_url "$agent_url" "$ZNUNY_DEV_AGENT_LOGIN" "$ZNUNY_DEV_AGENT_PASSWORD")
    customer_login_url=$(_build_znuny_login_url "$customer_url" "$ZNUNY_DEV_CUSTOMER_LOGIN" "$ZNUNY_DEV_CUSTOMER_PASSWORD")

    printf '{'
    printf '"framework":"%s",' "$(json_escape_string "$framework")"
    printf '"port":"%s",' "$(json_escape_string "${port:-}")"
    printf '"container_name":"%s",' "$(json_escape_string "$container_name")"
    printf '"instance":{'
    printf '"running":%s,' "$(_print_bool_json "$inst_running")"
    printf '"docker_status":"%s",' "$(json_escape_string "${inst_status:-}")"
    printf '"started_at":"%s",' "$(json_escape_string "${inst_started_at:-}")"
    printf '"created_at":"%s",' "$(json_escape_string "${inst_created_at:-}")"
    printf '"health":"%s"' "$(json_escape_string "${inst_health:-}")"
    printf '},'
    printf '"database":{'
    if [ -n "$db_container_name" ]; then
        printf '"container":"%s",' "$(json_escape_string "$db_container_name")"
    else
        printf '"container":null,'
    fi
    printf '"running":%s,' "$(_print_bool_json "$db_running")"
    printf '"docker_status":"%s",' "$(json_escape_string "${db_status:-}")"
    printf '"health":"%s"' "$(json_escape_string "${db_health:-}")"
    printf '},'
    printf '"configuration":{'
    printf '"framework_index":"%s",' "$(json_escape_string "${framework_index:-}")"
    printf '"framework_name":"%s",' "$(json_escape_string "$framework_name")"
    printf '"web_interface":"%s",' "$(json_escape_string "${web_interface:-}")"
    printf '"http_port":"%s",' "$(json_escape_string "${http_port:-}")"
    printf '"database":"%s",' "$(json_escape_string "$db_label")"
    printf '"database_url":"%s",' "$(json_escape_string "${db_url:-}")"
    printf '"instance_mode":"%s",' "$(json_escape_string "${instance_mode:-}")"
    printf '"git_branch":"%s",' "$(json_escape_string "${git_branch:-}")"
    printf '"directory":"%s",' "$(json_escape_string "${INSTANCES_DIR}/${framework}")"
    printf '"host_workspace":"%s",' "$(json_escape_string "${host_workspace:-}")"
    printf '"framework_version":"%s"' "$(json_escape_string "${framework_version:-}")"
    printf '},'
    printf '"paths":{'
    printf '"znuny_script_alias":"%s",' "$(json_escape_string "${znuny_script_alias:-}")"
    printf '"apache_script_alias":"%s",' "$(json_escape_string "${apache_script_alias:-}")"
    printf '"config_script_alias":"%s",' "$(json_escape_string "${config_script_alias:-}")"
    printf '"frontend_web_path":"%s",' "$(json_escape_string "${frontend_web_path:-}")"
    printf '"agent":"%s",' "$(json_escape_string "${agent_url:-}")"
    printf '"customer":"%s",' "$(json_escape_string "${customer_url:-}")"
    printf '"public":"%s"' "$(json_escape_string "${public_url:-}")"
    printf '},'
    printf '"access":{'
    printf '"root":{'
    printf '"login":"%s",' "$(json_escape_string "$ZNUNY_DEV_ROOT_LOGIN")"
    printf '"password":"%s",' "$(json_escape_string "$ZNUNY_DEV_ROOT_PASSWORD")"
    printf '"login_url":"%s"' "$(json_escape_string "${root_login_url:-}")"
    printf '},'
    printf '"agent":{'
    printf '"login":"%s",' "$(json_escape_string "$ZNUNY_DEV_AGENT_LOGIN")"
    printf '"password":"%s",' "$(json_escape_string "$ZNUNY_DEV_AGENT_PASSWORD")"
    printf '"login_url":"%s"' "$(json_escape_string "${agent_login_url:-}")"
    printf '},'
    printf '"customer":{'
    printf '"login":"%s",' "$(json_escape_string "$ZNUNY_DEV_CUSTOMER_LOGIN")"
    printf '"password":"%s",' "$(json_escape_string "$ZNUNY_DEV_CUSTOMER_PASSWORD")"
    printf '"company_id":"%s",' "$(json_escape_string "$ZNUNY_DEV_CUSTOMER_COMPANY_ID")"
    printf '"login_url":"%s"' "$(json_escape_string "${customer_login_url:-}")"
    printf '}'
    printf '},'
    printf '"cli":{'
    printf '"zd_cmd":"%s",' "$(json_escape_string "${zd_cmd:-}")"
    printf '"console":"%s",' "$(json_escape_string "${cli_console:-}")"
    printf '"shell":"%s"' "$(json_escape_string "${cli_shell:-}")"
    printf '}'

    local checkout_dir
    checkout_dir=$(_resolve_framework_checkout "$framework_dir" "$framework_name")
    printf ',"linked_packages":'
    _print_linked_packages_json "$checkout_dir"
    printf ',"linked_tools":'
    _print_linked_tools_json "$checkout_dir"

    if [[ "$verbose_mode" == "true" ]] && check_command docker && docker info >/dev/null 2>&1; then
        local framework_slug
        framework_slug=$(get_framework_slug "$framework")
        printf ','
        printf '"verbose":{'
        printf '"containers":['
        local first_c=true
        local instance_containers
        instance_containers=$(printf '%s\n' "$_SJC_PS_ALL_LINES" | grep -E "znuny-${framework_slug}-|${framework_slug}-" 2>/dev/null || true)
        if [ -n "$instance_containers" ]; then
            local stats_map=""
            local names
            names=()
            while IFS='|' read -r cname0 _c0 _c1; do
                [ -z "$cname0" ] && continue
                names+=("$cname0")
            done <<<"$instance_containers"
            if [ ${#names[@]} -gt 0 ]; then
                stats_map=$(docker stats --no-stream --format '{{.Name}}\t{{.MemUsage}}' "${names[@]}" 2>/dev/null || true)
            fi
            while IFS='|' read -r cname cstatus _ports; do
                [ -z "$cname" ] && continue
                [ "$first_c" = true ] || printf ','
                first_c=false
                local ch started mem
                local _verb_ins
                _verb_ins=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}no-health-check{{end}}|{{.State.StartedAt}}' "$cname" 2>/dev/null | tr -d '\n\r' || true)
                IFS='|' read -r ch started <<< "$_verb_ins"
                [ -z "$ch" ] && ch="no-health-check"
                started=$(printf '%s' "$started" | cut -d'T' -f1,2 | sed 's/T/ /' | cut -d'.' -f1 | tr -d '\n\r')
                mem=$(printf '%s\n' "$stats_map" | awk -F'\t' -v n="$cname" '$1 == n { print $2; exit }')
                if [ -z "$mem" ]; then
                    mem=$(printf '%s\n' "$stats_map" | awk -F'\t' -v n="/$cname" '$1 == n { print $2; exit }')
                fi
                printf '{'
                printf '"name":"%s",' "$(json_escape_string "$cname")"
                printf '"status":"%s",' "$(json_escape_string "$cstatus")"
                printf '"health":"%s",' "$(json_escape_string "$ch")"
                printf '"started_at":"%s",' "$(json_escape_string "$started")"
                printf '"memory":"%s"' "$(json_escape_string "$mem")"
                printf '}'
            done <<<"$instance_containers"
        fi
        printf '],'
        printf '"volumes":['
        local first_v=true
        local instance_volumes
        instance_volumes=$(printf '%s\n' "$_SJC_VOL_ALL" | grep -E "znuny_${framework_slug}-|${framework_slug}-|znuny-${framework_slug}-" 2>/dev/null || true)
        if [ -n "$instance_volumes" ]; then
            while read -r vname; do
                [ -z "$vname" ] && continue
                [ "$first_v" = true ] || printf ','
                first_v=false
                printf '{"name":"%s"}' "$(json_escape_string "$vname")"
            done <<<"$instance_volumes"
        fi
        printf '],'
        printf '"networks":['
        local first_n=true
        local instance_networks
        instance_networks=$(printf '%s\n' "$_SJC_NET_ALL" | grep -E "znuny-${framework_slug}-|${framework_slug}-" 2>/dev/null || true)
        if [ -n "$instance_networks" ]; then
            while read -r nname; do
                [ -z "$nname" ] && continue
                [ "$first_n" = true ] || printf ','
                first_n=false
                printf '{"name":"%s"}' "$(json_escape_string "$nname")"
            done <<<"$instance_networks"
        fi
        printf ']'
        printf '}'
    else
        printf ','
        printf '"verbose":null'
    fi
    printf '}'
}
