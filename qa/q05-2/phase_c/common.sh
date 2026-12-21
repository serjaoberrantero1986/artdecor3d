#!/bin/bash
# Sourced only by phase C scripts on dedicated GitHub-hosted push jobs.
set -Eeuo pipefail
umask 077
[[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted &&
   ${GITHUB_EVENT_NAME:-} == push && ${GITHUB_REF:-} == refs/heads/test/q05-2-laboratorio-v0.8.6 ]]
[[ ${GITHUB_RUN_ID:-} =~ ^[0-9]+$ && ${GITHUB_RUN_ATTEMPT:-} =~ ^[0-9]+$ ]]
[[ $# == 0 ]]
for key in $(compgen -e); do
  case "$key" in DOCKER_HOST|DOCKER_CONTEXT|DOCKER_TLS_VERIFY|DOCKER_CERT_PATH|AWS_*|OCI_*|RCLONE_*|AGE_*|CLOUDFLARE_*|PGHOST|PGPASSWORD|PGDATABASE|PGUSER|DATABASE_*|ADMIN_DATABASE_*|GH_TOKEN|GITHUB_TOKEN) echo 'Q052-C: unexpected environment'; exit 2;; esac
done
d() { docker --host unix:///var/run/docker.sock "$@"; }
[[ $(d info --format '{{.Swarm.LocalNodeState}}') == inactive ]]
[[ -z $(d ps -aq) ]] # dedicated runner, refuse any existing container
prefix="q052c-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
work=$(mktemp -d)
label="artdecor.q052.run=$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
owned() { [[ $(d inspect --format '{{index .Config.Labels "artdecor.q052.run"}}' "$1") == "${label#*=}" ]]; }
remove_owned() {
  local id=$1
  if d container inspect "$id" >/dev/null 2>&1; then
    owned "$id" || return 1
    d rm -f -v "$id" >/dev/null || return 1
  fi
  ! d container inspect "$id" >/dev/null 2>&1
}
