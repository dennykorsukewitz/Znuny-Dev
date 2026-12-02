#!/bin/bash

# Adminer (web DB client) on znuny-network, themed like the dashboard.
# Reaches shared DB containers by name (znuny-mariadb, znuny-mysql, znuny-postgresql).

set -e

adminer_url() {
    echo "http://127.0.0.1:${ADMINER_PORT:-9997}/"
}

show_usage_adminer() {
    print_header "znuny-dev adminer"
    echo ""
    print_status "$(adminer_url)"
    print_status "Shared DB containers on znuny-network: server znuny-mariadb, znuny-mysql or znuny-postgresql"
    print_status "One-click login: $(adminer_url)znuny-login.php?server=znuny-mariadb (or znuny-mysql / znuny-postgresql)"
    print_status "Uses MariaDB/MySQL user root (MARIADB_ROOT_PASSWORD / MYSQL_ROOT_PASSWORD), PostgreSQL user postgres"
    echo ""
    print_command "${ZD_CMD:-./znuny-dev.sh} adminer start      # Start container"
    print_command "${ZD_CMD:-./znuny-dev.sh} adminer stop       # Stop container"
    print_command "${ZD_CMD:-./znuny-dev.sh} adminer restart    # Restart container (reloads adminer.css)"
    print_command "${ZD_CMD:-./znuny-dev.sh} adminer status     # Show container state"
    print_command "${ZD_CMD:-./znuny-dev.sh} adminer remove     # Stop and remove container"
    echo ""
    print_status "Dedicated instance databases are not on znuny-network and are not reachable from Adminer."
    echo ""
}

get_adminer_compose_file() {
    echo "${ZNUNY_DEV_DIR:?}/dev/docker/compose-adminer.yml"
}

# Ensure the shared network exists. It is external: instances may have created it
# under another Compose project, and this file must not try to own it.
adminer_ensure_network() {
    if docker network inspect znuny-network >/dev/null 2>&1; then
        return 0
    fi
    print_status "Creating network znuny-network"
    docker network create znuny-network
}

# Run docker compose for Adminer from the compose file directory (relative paths).
compose_adminer() {
    local compose_file
    compose_file=$(get_adminer_compose_file)
    local compose_dir
    compose_dir=$(dirname "$compose_file")
    local dc
    dc=$(get_compose_cmd 2>/dev/null) || dc="docker compose"
    (
        cd "$compose_dir" && $dc -f "$(basename "$compose_file")" -p znuny "$@"
    )
}

adminer() {
    local action="${1:-}"
    shift || true

    case "$action" in
    ""|help|-h|--help)
        show_usage_adminer
        ;;
    start)
        if ! check_command docker; then
            print_error "docker not found"
            return 1
        fi
        print_status "Starting Adminer..."
        adminer_ensure_network
        compose_adminer up -d --no-deps adminer
        print_success "Adminer: $(adminer_url)"
        ;;
    stop)
        if ! check_command docker; then
            print_error "docker not found"
            return 1
        fi
        print_status "Stopping Adminer container..."
        compose_adminer stop adminer
        print_success "Adminer stopped."
        ;;
    restart)
        if ! check_command docker; then
            print_error "docker not found"
            return 1
        fi
        print_status "Restarting Adminer container..."
        if docker ps -a --format '{{.Names}}' | grep -qx 'znuny-adminer'; then
            compose_adminer restart adminer
            print_success "Adminer restarted: $(adminer_url)"
        else
            adminer_ensure_network
            compose_adminer up -d --no-deps adminer
            print_success "Adminer: $(adminer_url)"
        fi
        ;;
    remove)
        if ! check_command docker; then
            print_error "docker not found"
            return 1
        fi
        print_status "Removing Adminer container..."
        # Stop and delete only this container. Do not `compose down` the shared
        # znuny-network while instance containers are still attached.
        compose_adminer stop adminer || true
        docker rm -f znuny-adminer 2>/dev/null || true
        print_success "Adminer removed. Run: ${ZD_CMD:-./znuny-dev.sh} adminer start"
        ;;
    status)
        if ! check_command docker; then
            print_error "docker not found"
            return 1
        fi
        if docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^znuny-adminer$'; then
            print_success "Adminer container is running."
            print_status "$(adminer_url)"
        else
            print_status "Adminer container is not running."
            print_status "Use: ${ZD_CMD:-./znuny-dev.sh} adminer start"
        fi
        ;;
    *)
        print_error "Unknown adminer action: $action"
        show_usage_adminer
        return 1
        ;;
    esac
}
