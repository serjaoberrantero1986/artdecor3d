#!/bin/bash
# CI-only: two disposable PostgreSQL containers, app bound to runner loopback.
source "$(dirname "$0")/common.sh"
[[ ! -e .env.local && ! -L .env.local && ! -e .env.db-admin && ! -L .env.db-admin ]]
src='' dst='' pid='' env_created=0
stop_app(){
  if [[ -n $pid ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; pid=''; fi
}
cleanup(){
  rc=$?; trap - EXIT; set +e
  stop_app
  for id in "$src" "$dst"; do [[ -z $id ]] || remove_owned "$id" || rc=1; done
  if ((env_created)); then rm -f -- .env.local .env.db-admin || rc=1; fi
  rm -rf -- "$work" || rc=1
  if ((rc==0)); then echo 'Q052-C APP CLEANUP: owned containers and temporary files removed'; fi
  exit "$rc"
}
trap cleanup EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
owner=$(openssl rand -hex 32); app=$(openssl rand -hex 32)
openssl rand -hex 32 > "$work/password"
echo "::add-mask::$owner"; echo "::add-mask::$app"; echo "::add-mask::$(cat "$work/password")"
printf 'POSTGRES_DB=artdecor3d_dev\nPOSTGRES_USER=artdecor_owner\nPOSTGRES_PASSWORD=%s\n' "$owner" > "$work/postgres.env"
env_created=1
printf 'POSTGRES_PASSWORD=%s\nDATABASE_APP_PASSWORD=%s\nADMIN_DATABASE_URL=postgresql://artdecor_owner:%s@127.0.0.1:55432/artdecor3d_dev\n' "$owner" "$app" "$owner" > .env.db-admin
config(){
  printf 'APP_ORIGIN=http://localhost:3000\nALLOW_REGISTRATION=%s\nDATABASE_URL=postgresql://artdecor_app:%s@127.0.0.1:55432/artdecor3d_dev\nNEXT_TELEMETRY_DISABLED=1\n' "$1" "$app" > .env.local
}
new_db(){
  d run -d --name "$prefix-$1" --label "$label" --publish 127.0.0.1:55432:5432 \
     --env-file "$work/postgres.env" postgres:17.12-bookworm
}
wait_db(){
  for i in $(seq 1 60); do
    if d exec "$1" pg_isready -h 127.0.0.1 -U artdecor_owner -d artdecor3d_dev >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  return 1
}
start_app(){
  config "$1"
  node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000 > "$work/next.log" 2>&1 &
  pid=$!
  for i in $(seq 1 60); do
    kill -0 "$pid" 2>/dev/null || return 1
    if curl --noproxy '*' -fsS --max-time 3 http://127.0.0.1:3000/api/health >/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}
fixture(){ node --env-file=.env.local qa/q05-2/phase_c/fixture.mjs "$1" "$work/password"; }
src=$(new_db source); owned "$src"; wait_db "$src"
config true
npm run db:migrate
npm run build
start_app true
fixture seed
stop_app
d exec "$src" pg_dump -U artdecor_owner -Fc artdecor3d_dev > "$work/source.dump"
d exec -i "$src" pg_restore --list < "$work/source.dump" >/dev/null
hash=$(sha256sum "$work/source.dump" | cut -d' ' -f1)
remove_owned "$src"
echo 'Q052-C ORIGIN: source container and anonymous volume removed'
dst=$(new_db recovery); owned "$dst"; wait_db "$dst"
# Recreate only the cluster-level role, then restore original schema and grants.
printf "CREATE ROLE artdecor_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '%s';\n" "$app" |
  d exec -i "$dst" psql -X -q -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_dev
[[ $(sha256sum "$work/source.dump" | cut -d' ' -f1) == "$hash" ]]
d exec -i "$dst" pg_restore -U artdecor_owner -d artdecor3d_dev --single-transaction --exit-on-error < "$work/source.dump"
d exec "$dst" psql -X -At -U artdecor_owner -d artdecor3d_dev -c 'SELECT count(*) FROM ad_schema_migrations' | grep -qx 12
d exec "$dst" psql -X -At -U artdecor_owner -d artdecor3d_dev -c "SELECT count(*) FROM ad_users WHERE email='q052-recovery@example.invalid'" | grep -qx 1
d exec "$dst" psql -X -At -U artdecor_owner -d artdecor3d_dev -c "SELECT count(*) FROM ad_projects WHERE project_id='q052-recovery'" | grep -qx 1
start_app false
fixture verify
stop_app
# Existing functional suites require registration enabled, only on this restored disposable DB.
start_app true
for suite in integration shop management; do
  timeout 5m npm run "test:$suite"
  echo "Q052-C RESTORED SUITE $suite PASSED"
done
stop_app
echo 'Q052-C APP RESTORE PASSED'
