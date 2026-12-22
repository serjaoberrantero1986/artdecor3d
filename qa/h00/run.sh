#!/bin/bash
# Dedicated GitHub-hosted runner only. No external deployment.
source "$(dirname "$0")/../q05-2/phase_c/common.sh"
[[ ! -e .env.local && ! -L .env.local && ! -e .env.db-admin && ! -L .env.db-admin ]]
export H00_DISPOSABLE=yes NEXT_TELEMETRY_DISABLED=1
cid='' app_pid='' proxy_pid='' env_created=0
cleanup(){
  rc=$?;trap - EXIT;set +e
  for pid in "$proxy_pid" "$app_pid";do if [[ -n $pid ]];then kill "$pid" 2>/dev/null;wait "$pid" 2>/dev/null;fi;done
  [[ -z $cid ]] || remove_owned "$cid" || rc=1
  if ((env_created));then rm -f -- .env.local .env.db-admin || rc=1;fi
  rm -rf -- "$work" || rc=1
  [[ -z $(d ps -aq --filter "label=$label") ]] || rc=1
  if ((rc==0));then echo 'H00 CLEANUP: local services, temporary credentials and database removed';fi
  exit "$rc"
}
trap cleanup EXIT;trap 'exit 130' INT;trap 'exit 143' TERM
owner=$(openssl rand -hex 32);app=$(openssl rand -hex 32)
openssl rand -hex 32 > "$work/password"
echo "::add-mask::$owner";echo "::add-mask::$app";echo "::add-mask::$(cat "$work/password")"
printf 'POSTGRES_DB=artdecor3d_dev\nPOSTGRES_USER=artdecor_owner\nPOSTGRES_PASSWORD=%s\n' "$owner" > "$work/postgres.env"
env_created=1
printf 'APP_ORIGIN=http://127.0.0.1:3002\nALLOW_REGISTRATION=false\nDATABASE_URL=postgresql://artdecor_app:%s@127.0.0.1:55432/artdecor3d_dev\nNEXT_TELEMETRY_DISABLED=1\n' "$app" > .env.local
printf 'POSTGRES_PASSWORD=%s\nDATABASE_APP_PASSWORD=%s\nADMIN_DATABASE_URL=postgresql://artdecor_owner:%s@127.0.0.1:55432/artdecor3d_dev\n' "$owner" "$app" "$owner" > .env.db-admin
cid=$(d run -d --name "$prefix-h00" --label "$label" --publish 127.0.0.1:55432:5432 --env-file "$work/postgres.env" postgres:17.12-bookworm)
owned "$cid"
ready=false
for i in $(seq 1 60);do if d exec "$cid" pg_isready -h 127.0.0.1 -U artdecor_owner -d artdecor3d_dev >/dev/null 2>&1;then ready=true;break;fi;sleep 2;done
[[ $ready == true ]]
npm run db:migrate
node --env-file=.env.local --env-file=.env.db-admin qa/h00/seed.mjs "$work/password"
node qa/h00/prepare.mjs
npm run build
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000 > "$work/next.log" 2>&1 &
app_pid=$!
node qa/h00/proxy.mjs > "$work/proxy.log" 2>&1 &
proxy_pid=$!
ready=false
for i in $(seq 1 60);do
  kill -0 "$app_pid";kill -0 "$proxy_pid"
  if curl --noproxy '*' -fsS --max-time 4 http://localhost:3001/ >/dev/null;then ready=true;break;fi;sleep 2
done
[[ $ready == true ]]
node qa/h00/browser.mjs "$work/password"
if d exec -e PGPASSWORD="$app" "$cid" psql -h 127.0.0.1 -U artdecor_app -d artdecor3d_dev -v ON_ERROR_STOP=1 -c "UPDATE ad_products SET price_cents=1 WHERE code='PD01'" >/dev/null 2>&1;then echo 'H00 ERROR: unexpected database write';exit 1;fi
d exec "$cid" psql -X -At -U artdecor_owner -d artdecor3d_dev -c "SELECT (SELECT count(*) FROM ad_users)=1 AND (SELECT count(*) FROM ad_orders)=0 AND (SELECT count(*) FROM ad_pos_sales)=0 AND (SELECT count(*) FROM ad_stock_events)=0 AND (SELECT count(*) FROM ad_finance)=0 AND (SELECT count(*) FROM ad_projects)=0 AND (SELECT count(*) FROM ad_products WHERE price_cents=1000)=4" | grep -qx t
echo 'H00 DATABASE: commercial write denied, no orders, sales, stock movements, finance or projects persisted'
echo 'H00 DEMONSTRATION PASSED'
