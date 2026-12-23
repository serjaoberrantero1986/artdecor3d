#!/usr/bin/env bash
set -Eeuo pipefail
[[ "$GITHUB_ACTIONS" == true && "$RUNNER_ENVIRONMENT" == github-hosted && $# == 2 ]]
db="$1"
expected="$2"
[[ "$db" =~ ^[a-f0-9]{64}$ ]]
[[ "$expected" == 12 || "$expected" == 13 ]]
docker_local(){ docker --host unix:///var/run/docker.sock "$@"; }
[[ "$(docker_local inspect -f '{{index .Config.Labels "artdecor.ci.m06"}}' "$db")" == true ]]
fn=$(python3 -B deploy/oracle-m06-probe-extract.py)
eval "$fn"
[[ "$(schema_state)" == "$expected" ]]
echo "CD REAL SCHEMA $expected: OK"
old=$(printf '%s\n' "$fn" | sed 's/^schema_state()/schema_old()/;s/psql -X -q /psql -X /')
eval "$old"
[[ "$(schema_old)" == $'BEGIN\n'"$expected" ]]
echo "REGRESSAO SEM QUIET REPRODUZIDA: OK"
query=$(python3 -B deploy/oracle-m06-prepare.py state)
result=$(printf 'BEGIN;\nGRANT INSERT ON ad_orders TO artdecor_app;\n%s\nROLLBACK;\n' "$query" |
  docker_local exec -i "$db" psql -X -q -At -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_dev)
[[ "$result" == invalid ]]
echo "SCHEMA INVALIDO: OK"
bad=$(printf '%s\n' "$fn" | sed 's/^schema_state()/schema_error()/;s/-d artdecor3d_dev /-d artdecor3d_missing /')
eval "$bad"
if schema_error >/dev/null 2>&1; then exit 1; fi
[[ "$(schema_state)" == "$expected" ]]
echo "ERRO SQL REJEITADO E ESTADO PRESERVADO: OK"
