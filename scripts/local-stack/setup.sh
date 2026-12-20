#!/usr/bin/env bash
# One-time setup of the LOCAL Supabase-compatible stack used for development and automated tests:
#   PostgREST (static binary) + GoTrue / Supabase Auth (built from source with Go).
# Requires: PostgreSQL 15+ server binaries, Go 1.22+, curl, git. No Docker needed.
# (Alternative: install the Supabase CLI + Docker and run `supabase start` — the migrations are identical.)
set -euo pipefail
source "$(dirname "$0")/env.sh"
POSTGREST_VERSION="${POSTGREST_VERSION:-v14.1}"
GOTRUE_VERSION="${GOTRUE_VERSION:-v2.200.0}"
BIN="$STACK_DIR/bin"
mkdir -p "$BIN" "$STACK_DIR/src"

if [ ! -x "$BIN/postgrest" ]; then
  arch=$(uname -m); case "$arch" in x86_64) pa=linux-static-x86-64 ;; aarch64) pa=ubuntu-aarch64 ;; *) echo "unsupported arch $arch"; exit 1 ;; esac
  echo "→ downloading PostgREST $POSTGREST_VERSION"
  curl -fsSL "https://github.com/PostgREST/postgrest/releases/download/$POSTGREST_VERSION/postgrest-$POSTGREST_VERSION-$pa.tar.xz" | tar -xJ -C "$BIN" postgrest
fi

if [ ! -x "$BIN/gotrue" ]; then
  echo "→ building GoTrue $GOTRUE_VERSION"
  rm -rf "$STACK_DIR/src/auth"
  git clone --depth 1 --branch "$GOTRUE_VERSION" https://github.com/supabase/auth.git "$STACK_DIR/src/auth"
  (cd "$STACK_DIR/src/auth" && go build -o "$BIN/gotrue" .)
  mkdir -p "$STACK_DIR/auth" && rm -rf "$STACK_DIR/auth/migrations" && cp -r "$STACK_DIR/src/auth/migrations" "$STACK_DIR/auth/migrations"
fi
echo "✔ local stack binaries ready in $BIN — next: pnpm db:stack:start && pnpm db:migrate"
