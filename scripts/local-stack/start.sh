#!/usr/bin/env bash
# Starts PostgreSQL + GoTrue + PostgREST + gateway for local development and automated tests.
set -euo pipefail
source "$(dirname "$0")/env.sh"
cd "$STACK_DIR/.."
ROOT="$PWD"
mkdir -p "$STACK_DIR/logs" "$STACK_DIR/run"
PGDATA="$STACK_DIR/pgdata"
RUN_AS=""
if [ "$(id -u)" = "0" ]; then
  id pgdev >/dev/null 2>&1 || useradd -m pgdev
  chown -R pgdev "$STACK_DIR/pgdata" 2>/dev/null || true
  mkdir -p "$STACK_DIR/pgdata" "$STACK_DIR/pgsock" && chown -R pgdev "$STACK_DIR/pgdata" "$STACK_DIR/pgsock"
  # pgdev must be able to traverse the path to the data dir
  p="$STACK_DIR"; while [ "$p" != "/" ]; do chmod o+x "$p" 2>/dev/null || true; p=$(dirname "$p"); done
  RUN_AS="runuser -u pgdev --"
else
  mkdir -p "$STACK_DIR/pgsock"
fi
if [ ! -f "$PGDATA/PG_VERSION" ]; then
  $RUN_AS "$PG_BIN/initdb" -D "$PGDATA" -U postgres --auth=trust >/dev/null
  echo "initialised cluster"
fi
if ! $RUN_AS "$PG_BIN/pg_isready" -h 127.0.0.1 -p "$PG_PORT" -q; then
  $RUN_AS "$PG_BIN/pg_ctl" -D "$PGDATA" -o "-p $PG_PORT -k $STACK_DIR/pgsock -c listen_addresses=127.0.0.1 -c fsync=off -c synchronous_commit=off -c full_page_writes=off" -l "$STACK_DIR/pgsock/postgres.log" -w start >/dev/null
fi
PSQL="$PG_BIN/psql -h 127.0.0.1 -p $PG_PORT -U postgres -v ON_ERROR_STOP=1 -q"
$PSQL -d postgres -f "$ROOT/scripts/local-stack/roles.sql"

start_bg() { # name, command...
  local name=$1; shift
  if [ -f "$STACK_DIR/run/$name.pid" ] && kill -0 "$(cat "$STACK_DIR/run/$name.pid")" 2>/dev/null; then return; fi
  nohup "$@" >"$STACK_DIR/logs/$name.log" 2>&1 &
  echo $! >"$STACK_DIR/run/$name.pid"
}

# GoTrue (Supabase Auth)
export GOTRUE_DB_DRIVER=postgres
export DATABASE_URL="postgres://supabase_auth_admin:postgres@127.0.0.1:$PG_PORT/postgres?search_path=auth"
export GOTRUE_DB_MIGRATIONS_PATH="$STACK_DIR/auth/migrations"
export GOTRUE_API_HOST=127.0.0.1 GOTRUE_API_PORT="$GOTRUE_PORT" PORT="$GOTRUE_PORT"
export API_EXTERNAL_URL="http://127.0.0.1:$GATEWAY_PORT" GOTRUE_SITE_URL="http://localhost:3000"
export GOTRUE_JWT_SECRET="$LOCAL_JWT_SECRET" GOTRUE_JWT_EXP=3600 GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
export GOTRUE_DISABLE_SIGNUP=true GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true
export GOTRUE_SMTP_HOST=127.0.0.1 GOTRUE_SMTP_PORT=2500 GOTRUE_SMTP_USER=x GOTRUE_SMTP_PASS=x GOTRUE_SMTP_ADMIN_EMAIL=admin@example.com
export GOTRUE_RATE_LIMIT_EMAIL_SENT=1000 GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED=true GOTRUE_LOG_LEVEL=warn
export GOTRUE_MAILER_URLPATHS_INVITE=/auth/v1/verify GOTRUE_MAILER_URLPATHS_CONFIRMATION=/auth/v1/verify GOTRUE_MAILER_URLPATHS_RECOVERY=/auth/v1/verify GOTRUE_MAILER_URLPATHS_EMAIL_CHANGE=/auth/v1/verify
(cd "$STACK_DIR/auth" && start_bg gotrue "$STACK_DIR/bin/gotrue")

# PostgREST — config via env
export PGRST_DB_URI="postgres://authenticator:postgres@127.0.0.1:$PG_PORT/postgres"
export PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$LOCAL_JWT_SECRET"
export PGRST_SERVER_HOST=127.0.0.1 PGRST_SERVER_PORT="$POSTGREST_PORT" PGRST_DB_MAX_ROWS=1000
export PGRST_DB_POOL=10 PGRST_DB_EXTRA_SEARCH_PATH=extensions
# Wait for GoTrue migrations before PostgREST (it needs only public, but be tidy)
for i in $(seq 1 60); do curl -fsS "http://127.0.0.1:$GOTRUE_PORT/health" >/dev/null 2>&1 && break; sleep 1; done
start_bg postgrest "$STACK_DIR/bin/postgrest"
start_bg gateway node "$ROOT/scripts/local-stack/gateway.mjs"
for i in $(seq 1 30); do curl -fsS "http://127.0.0.1:$GATEWAY_PORT/auth/v1/health" >/dev/null 2>&1 && break; sleep 1; done
echo "stack up: gateway http://127.0.0.1:$GATEWAY_PORT  postgres 127.0.0.1:$PG_PORT"
