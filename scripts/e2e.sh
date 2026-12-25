#!/usr/bin/env bash

set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

PHASE_T0=$(date +%s)
phase() { echo "e2e-phase: $1 +$(( $(date +%s) - PHASE_T0 ))s"; }
phase "start"

kill_tree() {
    local pid=$1 sig=${2:-TERM} depth=${3:-0}
    [ "$depth" -gt 6 ] && return
    local child
    for child in $(pgrep -P "$pid" 2>/dev/null); do
        kill_tree "$child" "$sig" $((depth + 1))
    done
    kill -"$sig" "$pid" 2>/dev/null || true
}

cleanup() {
    if [[ -n "$dev_pid" ]]; then
        if [[ -n "${dev_pgid:-}" ]]; then
            kill -KILL -"$dev_pgid" 2>/dev/null || true
        fi
        kill_tree "$dev_pid" KILL

        local port tries stable
        for port in "${port:-}" "${api_port:-}"; do
            [ -n "$port" ] || continue
            tries=0
            stable=0
            while [ "$stable" -lt 2 ]; do
                if lsof -ti "tcp:$port" -sTCP:LISTEN >/dev/null 2>&1; then
                    lsof -ti "tcp:$port" -sTCP:LISTEN 2>/dev/null | xargs kill -KILL 2>/dev/null || true
                    stable=0
                    tries=$((tries + 1))
                    [ "$tries" -ge 12 ] && break
                else
                    stable=$((stable + 1))
                fi
                sleep 0.5
            done
        done

        dev_pid=""
    fi
}
trap cleanup EXIT INT TERM

export E2E_SEED_ADMIN="1"
export E2E_ADMIN_COUNT="3"
export REQUEST_CODE_MIN_LATENCY_MS="0"
DB_RESET_PID=""

join_db() {
    if [ -n "${DB_RESET_PID:-}" ]; then
        wait "${DB_RESET_PID}" || { echo "e2e.sh: db reset failed" >&2; exit 1; }
        DB_RESET_PID=""
    fi
    "$ROOT/scripts/db.sh" sweep-e2e
    phase "swept"
}

if [ "${E2E_FRESH_DB:-0}" = "1" ]; then
    echo "e2e.sh: E2E_FRESH_DB=1 - dropping the sk-db-dev volume and rebuilding from migrations"
    "$ROOT/scripts/db.sh" reset &
    DB_RESET_PID=$!
    phase "db-reset-bg"
else
    echo "e2e.sh: reusing sk-db-dev; E2E_FRESH_DB=1 rebuilds it and proves the upgrade chain"
    "$ROOT/scripts/db.sh" up
    "$ROOT/scripts/db.sh" migrate
    phase "db-ready"
fi

find_port() {
    local port=$1
    while node -e '
        require("net")
            .createServer()
            .once("error", () => process.exit(0))
            .listen(Number(process.argv[1]), "0.0.0.0", function () {
                this.close(() => process.exit(1));
            });
    ' "$port" 2>/dev/null; do
        port=$((port + 1))
    done
    echo "$port"
}

port=$(find_port "${E2E_PORT:-8080}")
export VITE_PORT="$port"
export TEST_CODE_ECHO="1"
export RATE_LIMIT_MAX="1000"
export ANALYTICS_RATE_LIMIT_MAX="10000"
export VERIFY_RATE_LIMIT_MAX="1000"
export CYPRESS_BASE_URL="http://localhost:$port"
echo "e2e.sh: web on $port"

api_port=$(find_port "${API_PORT:-3000}")
export API_PORT="$api_port"
export VITE_API_ORIGIN="http://localhost:$api_port"
echo "e2e.sh: api on $api_port"
phase "ports"

set -m

if [ "${DEV_E2E:-0}" = "1" ]; then
    echo "e2e.sh: DEV_E2E=1 - dev server, watchers and hmr live"
    join_db
    npm run dev &
else
    echo "e2e.sh: serving the production build, no watchers and no hmr (DEV_E2E=1 for the dev server)"
    npm run build:e2e || {
        echo "e2e.sh: build failed" >&2
        exit 1
    }
    phase "built"
    join_db
    npm run serve:e2e &
fi
dev_pid=$!
dev_pgid=$(ps -o pgid= -p "$dev_pid" 2>/dev/null | tr -d ' ')
echo $dev_pid

tries=0
until [ "$(curl -sf "$CYPRESS_BASE_URL/api/health" 2>/dev/null)" = "OK" ]; do
    tries=$((tries + 1))
    if [ $tries -ge 90 ]; then
        echo "e2e.sh: no healthy api behind $CYPRESS_BASE_URL/api/health after ${tries}s" >&2
        exit 1
    fi
    sleep 1
done
echo "e2e.sh: stack healthy, running cypress"
phase "stack-healthy"

wait_shared_build_quiet() {
	local SHARED_BUILD="$ROOT/app/shared/build/index.js" last="" stable=0 tries=0 now
	modified() {
		stat -f %m "$SHARED_BUILD" 2>/dev/null || stat -c %Y "$SHARED_BUILD" 2>/dev/null || echo ""
	}

	while [ "$stable" -lt 3 ]; do
		if [ ! -f "$SHARED_BUILD" ]; then
			echo "e2e.sh: waiting for $SHARED_BUILD to appear" >&2
		else
			now=$(modified)
			if [ -n "$now" ] && [ "$now" = "$last" ]; then
				stable=$((stable + 1))
			else
				stable=0
			fi
			last="$now"
		fi
		tries=$((tries + 1))
		if [ $tries -ge 90 ]; then
			echo "e2e.sh: $SHARED_BUILD still changing after 90s - starting anyway" >&2
			break
		fi
		sleep 1
	done
	echo "e2e.sh: shared build quiet for 3s, cypress may start"
}

if [ "${DEV_E2E:-0}" = "1" ]; then
	wait_shared_build_quiet
fi

SHARD_1="cypress/e2e/a11y-contrast.cy.ts,cypress/e2e/account-tracking.cy.ts,cypress/e2e/analytics.cy.ts,cypress/e2e/nav.cy.ts,cypress/e2e/patch/escape-focus-scroll.cy.ts,cypress/e2e/patch/infinite-canvas.cy.ts,cypress/e2e/patch/init.cy.ts,cypress/e2e/patch/insert-in-place-geometry.cy.ts,cypress/e2e/patch/overview.cy.ts,cypress/e2e/patch/toolbar.cy.ts"
SHARD_2="cypress/e2e/account.cy.ts,cypress/e2e/auth-modal.cy.ts,cypress/e2e/auth.cy.ts,cypress/e2e/dashboard-preview.cy.ts,cypress/e2e/dashboard.cy.ts,cypress/e2e/index.cy.ts,cypress/e2e/patch/cloud.cy.ts,cypress/e2e/patch/draft-revert-feedback.cy.ts,cypress/e2e/patch/drafts.cy.ts,cypress/e2e/patch/epoch-reactive-modules.cy.ts,cypress/e2e/patch/modules.cy.ts,cypress/e2e/patch/reorder-stability.cy.ts,cypress/e2e/spacebar-playback.cy.ts"
SHARD_3="cypress/e2e/admin-stats.cy.ts,cypress/e2e/auth-form-focus.cy.ts,cypress/e2e/patch/add-module.cy.ts,cypress/e2e/patch/cables.cy.ts,cypress/e2e/patch/connector-affordance.cy.ts,cypress/e2e/patch/drag-select.cy.ts,cypress/e2e/patch/error-boundary.cy.ts,cypress/e2e/patch/fork-deletion.cy.ts,cypress/e2e/patch/insert-undo-save.cy.ts,cypress/e2e/patch/new-patch-revert.cy.ts,cypress/e2e/patch/random.cy.ts,cypress/e2e/patch/seeded-upgrade.cy.ts,cypress/e2e/patch/toasts.cy.ts,cypress/e2e/patch/undo-redo.cy.ts"

phase "cypress-start"
shard_logs=$(mktemp -d)
CYPRESS_shardIndex=1 npx cypress run -q --spec "$SHARD_1" --env shardIndex=1 >"$shard_logs/1" 2>&1 &
shard1_pid=$!
CYPRESS_shardIndex=2 npx cypress run -q --spec "$SHARD_2" --env shardIndex=2 >"$shard_logs/2" 2>&1 &
shard2_pid=$!
CYPRESS_shardIndex=3 npx cypress run -q --spec "$SHARD_3" --env shardIndex=3 >"$shard_logs/3" 2>&1 &
shard3_pid=$!
wait "$shard1_pid"
rc1=$?
wait "$shard2_pid"
rc2=$?
wait "$shard3_pid"
rc3=$?
cat "$shard_logs/1" "$shard_logs/2" "$shard_logs/3"
rm -rf "$shard_logs"
test_exit_code=0
if [ "$rc1" -ne 0 ] || [ "$rc2" -ne 0 ] || [ "$rc3" -ne 0 ]; then
    test_exit_code=1
fi
phase "cypress-done rc=$test_exit_code"

cleanup

exit $test_exit_code
