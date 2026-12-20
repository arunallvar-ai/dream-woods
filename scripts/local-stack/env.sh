# Shared settings for the local Supabase-compatible stack (dev & test only).
# Never use these values in production.
export STACK_DIR="${STACK_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/.local-stack}"
export PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"
export PG_PORT="${PG_PORT:-54322}"
export GOTRUE_PORT="${GOTRUE_PORT:-54324}"
export POSTGREST_PORT="${POSTGREST_PORT:-54323}"
export GATEWAY_PORT="${GATEWAY_PORT:-54321}"
# 32+ chars, local only
export LOCAL_JWT_SECRET="${LOCAL_JWT_SECRET:-dream-woods-local-only-jwt-secret-0123456789}"
export LOCAL_DB_PASSWORD="${LOCAL_DB_PASSWORD:-postgres}"
export NO_PROXY="localhost,127.0.0.1,${NO_PROXY:-}"
export no_proxy="$NO_PROXY"
