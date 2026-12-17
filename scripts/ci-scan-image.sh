#!/usr/bin/env bash
# Auditoria local em runner descartável; nunca publica imagens.
set -Eeuo pipefail
umask 077
[[ "$GITHUB_ACTIONS" == true && "$RUNNER_ENVIRONMENT" == github-hosted ]]
[[ "$(uname -m)" == aarch64 ]]
[[ $# == 1 ]]
image="$1"
[[ "$(docker image inspect "$image" --format '{{.Architecture}}')" == arm64 ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
version=0.77.0
archive="trivy_${version}_Linux-ARM64.tar.gz"
curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
  --retry 3 --connect-timeout 15 --max-time 120 \
  "https://github.com/aquasecurity/trivy/releases/download/v${version}/$archive" -o "$tmp/$archive"
printf '%s  %s\n' fd74c0251b136a68532f1cdbe38c3a52c2da1b4f11b0b81f643babfbc36ca595 "$tmp/$archive" | sha256sum -c -
tar -xzf "$tmp/$archive" -C "$tmp" trivy
"$tmp/trivy" --version
# Relatório de todas as HIGH/CRITICAL, inclusive sem correção disponível.
# Gate bloqueia HIGH/CRITICAL corrigíveis e erros operacionais do scanner.
common=(--cache-dir "$tmp/cache" image --image-src docker --scanners vuln
  --severity HIGH,CRITICAL --ignorefile /dev/null --timeout 8m --format table)
"$tmp/trivy" "${common[@]}" --exit-code 0 "$image"
"$tmp/trivy" "${common[@]}" --skip-db-update --skip-java-db-update --ignore-unfixed --exit-code 1 "$image"
echo 'AUDITORIA ARM64 APROVADA (HIGH/CRITICAL corrigíveis)'
