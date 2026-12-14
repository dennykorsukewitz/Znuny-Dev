#!/bin/bash

# Oracle Configuration Script for Znuny Framework (pilot)
#
# Runs inside the instance container (mounted at /etc/znuny/configs). Uses the shared
# Oracle Free container (znuny-oracle, pluggable database ORACLE_SERVICE, default FREEPDB1):
#   1. waits until the database answers (system user, can take a few minutes on first start)
#   2. creates the schema owner DB_USER if missing (ALTER USER password otherwise)
#   3. imports Znuny's schema.oracle.sql / initial_insert / schema-post, only if the schema is empty
#
# Constraints (pilot):
#   - DB_USER: letters, digits, underscore, max 30 chars, must start with a letter (no "-")
#   - DB_PASSWORD: letters, digits, underscore only (no quotes, '@' or '/', used in connect strings)

set -e

# Function to log messages
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Oracle Config: $1"
}

# Check if we have the required environment variables
if [ -z "$FRAMEWORK_DIR" ]; then
    log "ERROR: FRAMEWORK_DIR must be set"
    exit 1
fi

# Connection parameters
DB_HOST="${DB_HOST:-znuny-oracle}"
DB_PORT="${DB_PORT:-1521}"
DB_USER="${DB_USER:-}"
DB_PASSWORD="${DB_PASSWORD:-}"
ORACLE_SERVICE="${ORACLE_SERVICE:-FREEPDB1}"
# Admin account of the shared container (gvenzl: SYSTEM password = ORACLE_PASSWORD)
ORACLE_ROOT_PASSWORD="${ORACLE_ROOT_PASSWORD:-${ORACLE_PASSWORD:-oracle_shared}}"

if ! printf '%s' "$DB_USER" | grep -Eq '^[A-Za-z][A-Za-z0-9_]{0,29}$'; then
    log "ERROR: DB_USER '$DB_USER' is not a valid Oracle schema name (letters, digits, _; max 30; no '-')"
    exit 1
fi
if ! printf '%s' "$DB_PASSWORD" | grep -Eq '^[A-Za-z0-9_]+$'; then
    log "ERROR: DB_PASSWORD contains characters not allowed in this pilot (use letters, digits, _)"
    exit 1
fi
if ! printf '%s' "$ORACLE_ROOT_PASSWORD" | grep -Eq '^[A-Za-z0-9_]+$'; then
    log "ERROR: ORACLE_ROOT_PASSWORD contains characters not allowed in this pilot"
    exit 1
fi

# Oracle identifiers are case-insensitive when unquoted
SCHEMA_USER=$(printf '%s' "$DB_USER" | tr '[:lower:]' '[:upper:]')
ADMIN_CONNECT="system/${ORACLE_ROOT_PASSWORD}@//${DB_HOST}:${DB_PORT}/${ORACLE_SERVICE}"
SCHEMA_CONNECT="${DB_USER}/${DB_PASSWORD}@//${DB_HOST}:${DB_PORT}/${ORACLE_SERVICE}"

log "Configuring Oracle schema ${SCHEMA_USER} in ${ORACLE_SERVICE} at ${DB_HOST}:${DB_PORT}"

# Find database schema files (same layout as the Znuny framework for every DB type)
SCHEMA_FILE=$(find "$FRAMEWORK_DIR"/scripts/database -type f -name '*schema.oracle.sql' 2>/dev/null | head -1)
INITIAL_INSERT_FILE=$(find "$FRAMEWORK_DIR"/scripts/database -type f -name '*initial_insert.oracle.sql' 2>/dev/null | head -1)
SCHEMA_POST_FILE=$(find "$FRAMEWORK_DIR"/scripts/database -type f -name '*schema-post.oracle.sql' 2>/dev/null | head -1)

if [ -z "$SCHEMA_FILE" ]; then
    log "ERROR: No Oracle schema file found in $FRAMEWORK_DIR/scripts/database/"
    exit 1
fi

log "Found schema files:"
log "  Schema: $SCHEMA_FILE"
log "  Initial Insert: $INITIAL_INSERT_FILE"
log "  Post Schema: $SCHEMA_POST_FILE"

# Run a query as the given connect string, print the single-value result
query_value() {
    local connect="$1"
    local sql="$2"
    printf 'SET HEADING OFF FEEDBACK OFF PAGESIZE 0\n%s\nEXIT\n' "$sql" \
        | sqlplus -S -L "$connect" 2>/dev/null | tr -d '[:space:]' || true
}

# Wait for Oracle to be ready (first start of gvenzl/oracle-free can take several minutes)
log "Waiting for Oracle to be ready..."
max_attempts=150
attempt=1
while [ $attempt -le $max_attempts ]; do
    if [ "$(query_value "$ADMIN_CONNECT" "SELECT 1 FROM dual;")" = "1" ]; then
        log "Oracle is ready!"
        break
    fi
    log "Oracle not ready yet (attempt $attempt/$max_attempts)..."
    sleep 2
    attempt=$((attempt + 1))
done

if [ $attempt -gt $max_attempts ]; then
    log "ERROR: Oracle not available after $max_attempts attempts!"
    exit 1
fi

# Create schema owner (or reset its password on restart), as admin in the pluggable database
log "Creating or updating schema owner ${SCHEMA_USER}..."
if ! sqlplus -S -L "$ADMIN_CONNECT" > /tmp/oracle-create-user.log 2>&1 << EOF
WHENEVER SQLERROR EXIT SQL.SQLCODE
DECLARE
    n NUMBER;
BEGIN
    SELECT COUNT(*) INTO n FROM dba_users WHERE username = '${SCHEMA_USER}';
    IF n = 0 THEN
        EXECUTE IMMEDIATE 'CREATE USER ${SCHEMA_USER} IDENTIFIED BY ${DB_PASSWORD} QUOTA UNLIMITED ON USERS';
        EXECUTE IMMEDIATE 'GRANT CREATE SESSION, CREATE TABLE, CREATE SEQUENCE, CREATE VIEW, CREATE PROCEDURE, CREATE TRIGGER, CREATE SYNONYM TO ${SCHEMA_USER}';
    ELSE
        EXECUTE IMMEDIATE 'ALTER USER ${SCHEMA_USER} IDENTIFIED BY ${DB_PASSWORD}';
    END IF;
END;
/
EXIT
EOF
then
    log "ERROR: Failed to create or update schema owner ${SCHEMA_USER}"
    cat /tmp/oracle-create-user.log
    exit 1
fi
log "Schema owner ready"

# Import schema only if Znuny tables are missing (restart-safe)
table_count=$(query_value "$SCHEMA_CONNECT" "SELECT COUNT(*) FROM user_tables WHERE table_name = 'VALID';")
if [ "$table_count" = "1" ]; then
    log "Schema already present in ${SCHEMA_USER}, skipping import"
    exit 0
fi

# Run one SQL*Plus script; Znuny's oracle files use "/" terminators and SQL*Plus directives
import_file() {
    local file="$1"
    local out
    out=$(mktemp)
    log "Importing $(basename "$file")..."
    sqlplus -S -L "$SCHEMA_CONNECT" "@$file" < /dev/null > "$out" 2>&1 || true
    local errors
    errors=$(grep -cE '^(ORA-|SP2-)' "$out" || true)
    if [ "${errors:-0}" -gt 0 ]; then
        log "WARNING: ${errors} Oracle error(s) while importing $(basename "$file"):"
        grep -E '^(ORA-|SP2-)' "$out" | head -20
    fi
    rm -f "$out"
}

import_file "$SCHEMA_FILE"
if [ -n "$INITIAL_INSERT_FILE" ] && [ -f "$INITIAL_INSERT_FILE" ]; then
    import_file "$INITIAL_INSERT_FILE"
fi
if [ -n "$SCHEMA_POST_FILE" ] && [ -f "$SCHEMA_POST_FILE" ]; then
    import_file "$SCHEMA_POST_FILE"
fi

table_count=$(query_value "$SCHEMA_CONNECT" "SELECT COUNT(*) FROM user_tables WHERE table_name = 'VALID';")
if [ "$table_count" != "1" ]; then
    log "ERROR: Schema import failed, table VALID missing in ${SCHEMA_USER}"
    exit 1
fi

log "Oracle schema import completed"
