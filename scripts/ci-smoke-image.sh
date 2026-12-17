#!/usr/bin/env bash
# Testa o contêiner final local, sem conexão externa, banco ou publicação.
set -Eeuo pipefail
[[ "$GITHUB_ACTIONS" == true && "$RUNNER_ENVIRONMENT" == github-hosted ]]
[[ "$(uname -m)" == aarch64 && $# == 1 ]]
image="$1"
[[ "$(docker image inspect "$image" --format '{{.Architecture}}')" == arm64 ]]
[[ "$(docker image inspect "$image" --format '{{.Config.User}}')" == node ]]
docker run --rm --network none --entrypoint node "$image" -e '
const assert = require("node:assert/strict");
const fs = require("node:fs");
assert.equal(process.arch, "arm64");
assert.equal(process.version, "v22.24.0");
assert.equal(process.getuid(), 1000);
assert.equal(require("next/package.json").version, "16.5.2");
for (const p of ["/usr/local/lib/node_modules/npm", "/usr/local/lib/node_modules/corepack",
"/usr/local/bin/npm", "/usr/local/bin/npx", "/usr/local/bin/yarn", "/usr/local/bin/yarnpkg",
"/usr/local/bin/corepack", "/opt/yarn-v1.22.22"]) {
  assert.equal(fs.existsSync(p), false, p);
}
assert.equal(typeof require("pg").Pool, "function");
const sharp = require("sharp");
(async () => {
  const buf = await sharp({create:{width:2,height:2,channels:3,background:"#ffffff"}}).webp().toBuffer();
  assert.equal((await sharp(buf).metadata()).format,"webp");
  console.log("RUNTIME ARM64: Node, Next, pg, sharp, UID e ferramentas: OK");
})().catch(e => { console.error(e); process.exitCode=1; });
'
cid=''
cleanup() {
  rc=$?
  trap - EXIT
  if [[ -n "$cid" ]]; then
    if (( rc != 0 )); then docker logs --tail 60 "$cid" || true; fi
    docker rm -f "$cid" >/dev/null || rc=1
  fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
cid=$(docker run -d --network none -e ALLOW_REGISTRATION=false "$image")
ready=false
for i in $(seq 1 30); do
  [[ "$(docker inspect --format '{{.State.Running}}' "$cid")" == true ]] || break
  if docker exec "$cid" node -e '
    fetch("http://127.0.0.1:3000/api/health",{signal:AbortSignal.timeout(2000)})
      .then(async r=>{const x=await r.json(); if(!r.ok||x.status!=="ok"||x.service!=="artdecor3d")process.exitCode=1;})
      .catch(()=>{process.exitCode=1;});' >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 2
done
[[ "$ready" == true ]]
echo 'RUNTIME ARM64 HTTP HEALTH: OK'
