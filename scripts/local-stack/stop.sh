#!/usr/bin/env bash
source "$(dirname "$0")/env.sh"
for n in gateway postgrest gotrue; do
  [ -f "$STACK_DIR/run/$n.pid" ] && kill "$(cat "$STACK_DIR/run/$n.pid")" 2>/dev/null; rm -f "$STACK_DIR/run/$n.pid"
done
RUN_AS=""; [ "$(id -u)" = "0" ] && RUN_AS="runuser -u pgdev --"
$RUN_AS "$PG_BIN/pg_ctl" -D "$STACK_DIR/pgdata" -m fast stop 2>/dev/null || true
