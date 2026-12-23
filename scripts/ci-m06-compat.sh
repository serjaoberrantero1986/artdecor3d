#!/usr/bin/env bash
# Somente runner descartável; nenhum host, banco ou segredo de produção.
set -Eeuo pipefail
umask 077
[[ "$GITHUB_ACTIONS" == true && "$RUNNER_ENVIRONMENT" == github-hosted && "$(uname -m)" == aarch64 && $# == 1 ]]
[[ ! -e .env.local && ! -L .env.local && ! -e .env.db-admin && ! -L .env.db-admin ]]
unset DATABASE_URL DATABASE_URL_FILE ADMIN_DATABASE_URL POSTGRES_PASSWORD DATABASE_APP_PASSWORD APP_ORIGIN ALLOW_CHECKOUT ALLOW_REGISTRATION
docker_local(){ docker --host unix:///var/run/docker.sock "$@"; }
new="$1"
old='ghcr.io/serjaoberrantero1986/artdecor3d@sha256:3bcdacdbae1871aa5bfa2a1c89ebb369919b3c797b0c9dcb590ae90f18137054'
[[ "$new" == artdecor-ci:local ]]
tmp=$(mktemp -d)
db='' app='' net=''
cleanup(){
  rc=$?; trap - EXIT; set +e
  if [[ -n "$app" ]]; then docker_local rm -f "$app" >/dev/null || rc=1; fi
  if [[ -n "$db" ]]; then docker_local rm -f -v "$db" >/dev/null || rc=1; fi
  if [[ -n "$net" ]]; then docker_local network rm "$net" >/dev/null || rc=1; fi
  rm -f -- .env.local .env.db-admin
  rm -rf -- "$tmp"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
owner=$(openssl rand -hex 32); apppass=$(openssl rand -hex 32); token=$(openssl rand -hex 32)
for secret in "$owner" "$apppass" "$token"; do echo "::add-mask::$secret"; done
unset secret
printf 'POSTGRES_DB=artdecor3d_dev\nPOSTGRES_USER=artdecor_owner\nPOSTGRES_PASSWORD=%s\n' "$owner" > "$tmp/db.env"
printf 'APP_ORIGIN=http://localhost:3000\nALLOW_REGISTRATION=false\nALLOW_CHECKOUT=false\nDATABASE_URL=postgresql://artdecor_app:%s@127.0.0.1:55432/artdecor3d_dev\n' "$apppass" > .env.local
printf 'POSTGRES_PASSWORD=%s\nDATABASE_APP_PASSWORD=%s\nADMIN_DATABASE_URL=postgresql://artdecor_owner:%s@127.0.0.1:55432/artdecor3d_dev\n' "$owner" "$apppass" "$owner" > .env.db-admin
printf 'APP_ORIGIN=http://localhost:3000\nALLOW_REGISTRATION=false\nALLOW_CHECKOUT=false\nDATABASE_URL=postgresql://artdecor_app:%s@db:5432/artdecor3d_dev\n' "$apppass" > "$tmp/app.env"
unset owner apppass
net=$(docker_local network create --internal "artdecor-m06-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT")
db=$(docker_local run -d --label artdecor.ci.m06=true --publish 127.0.0.1:55432:5432 --env-file "$tmp/db.env" postgres:17.12-bookworm)
docker_local network connect --alias db "$net" "$db"
ready=false
for i in $(seq 1 60); do
  if docker_local exec "$db" pg_isready -h 127.0.0.1 -U artdecor_owner -d artdecor3d_dev >/dev/null 2>&1; then ready=true; break; fi
  sleep 2
done
[[ "$ready" == true ]]
python3 - <<'PYM'
from pathlib import Path
p = Path("scripts/migrate.mjs")
s = p.read_text()
a = s.index("const orderFinance=")
b = s.index("await c.query('COMMIT')", a)
p.write_text(s[:a]+s[b:])
PYM
npm run db:migrate
git restore -- scripts/migrate.mjs
docker_local exec "$db" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_dev -c 'REVOKE INSERT ON ad_orders,ad_pos_sales FROM artdecor_app'
bash deploy/oracle-m06-probe-test.sh "$db" 12
python3 -B -c 'import sys; from pathlib import Path; sys.path.insert(0,"deploy"); m=__import__("oracle-m06-prepare"); print(m.migration_sql(Path("db/013-order-finance.sql").read_text(),"artdecor3d_dev"),end="")' | docker_local exec -i "$db" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_dev
bash deploy/oracle-m06-probe-test.sh "$db" 13
hash=$(printf %s "$token" | sha256sum | cut -d' ' -f1)
docker_local exec -i "$db" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_dev <<SQL
REVOKE INSERT ON ad_orders,ad_pos_sales FROM artdecor_app;
INSERT INTO ad_users(id,email,name,password_hash,role) VALUES('11111111-1111-1111-1111-111111111111','rollback@example.invalid','Synthetic rollback','not-real','admin');
INSERT INTO ad_sessions(token_hash,user_id,expires_at) VALUES('$hash','11111111-1111-1111-1111-111111111111',now()+interval '1 hour');
INSERT INTO ad_finance(id,source,description,category,amount,created_by,responsible) VALUES('22222222-2222-2222-2222-222222222222','manual','Synthetic rollback sentinel','Test',123,'11111111-1111-1111-1111-111111111111','Synthetic');
SQL
unset hash
docker_local pull --platform linux/arm64 "$old"
[[ "$(docker_local image inspect "$old" --format '{{.Architecture}}')" == arm64 ]]
for stage in old new rollback; do
  image="$old"; if [[ "$stage" == new ]]; then image="$new"; fi
  app=$(docker_local run -d --network "$net" --env-file "$tmp/app.env" "$image")
  ready=false
  for i in $(seq 1 45); do
    if docker_local exec "$app" node -e 'fetch("http://127.0.0.1:3000/api/health",{signal:AbortSignal.timeout(2000)}).then(r=>{if(!r.ok)process.exitCode=1}).catch(()=>process.exitCode=1)' >/dev/null 2>&1; then ready=true; break; fi
    sleep 2
  done
  [[ "$ready" == true ]]
  docker_local exec -e M06_TEST_TOKEN="$token" -e M06_STAGE="$stage" "$app" node -e '
const assert=require("node:assert/strict");
(async()=>{
 const base="http://127.0.0.1:3000";
 const me=await (await fetch(base+"/api/account/me")).json();
 assert.equal(me.user,null);assert.equal(me.registration,false);assert.equal(me.checkout,false);
 const u=await fetch(base+"/api/admin/management/financeiro");assert.equal(u.status,401);
 const r=await fetch(base+"/api/admin/management/financeiro",{headers:{Cookie:"artdecor_session="+process.env.M06_TEST_TOKEN}});
 assert.equal(r.status,200);
 const f=await r.json();
 assert.equal(f.entries.find(e=>e.id==="22222222-2222-2222-2222-222222222222").amount,123);
 if(process.env.M06_STAGE==="new")assert.ok(Array.isArray(f.orderAccounts));
 else assert.equal(f.orderAccounts,undefined);
 console.log("MOD06 ARM64 "+process.env.M06_STAGE+" OK: financeiro autenticado, sentinel preservado, checkout/cadastro bloqueados");
})().catch(e=>{console.error(e.message);process.exit(1)})'
  docker_local rm -f "$app" >/dev/null; app=''
done
docker_local exec "$db" psql -X -At -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_dev -c "SELECT (SELECT array_agg(version ORDER BY version) FROM ad_schema_migrations)=ARRAY(SELECT generate_series(1,13)) AND NOT has_any_column_privilege('artdecor_app','ad_orders','INSERT') AND NOT has_any_column_privilege('artdecor_app','ad_pos_sales','INSERT') AND (SELECT count(*) FROM ad_finance WHERE id='22222222-2222-2222-2222-222222222222' AND amount=123)=1 AND (SELECT count(*) FROM ad_order_receipts)=0" | grep -qx t
echo 'MOD06 REVERSAO ARM64 OK: M05 → M06 → M05 sobre schema 013; nenhum dado regravado.'
