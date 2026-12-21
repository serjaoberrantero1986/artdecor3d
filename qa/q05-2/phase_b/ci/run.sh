#!/bin/bash
# Exclusively for the disposable networkless CI image. No host paths or endpoints.
set -Eeuo pipefail
umask 077
[[ $# == 0 && ${Q052_MODE:-} == synthetic-ci-only && $(id -u) != 0 ]]
[[ -f /lab/.q052-disposable && -e /sys/class/net/lo ]]
[[ ! -e /var/run/docker.sock && ! -L /var/run/docker.sock && ! -e /run/docker.sock && ! -L /run/docker.sock ]]
for nic in /sys/class/net/*; do [[ ${nic##*/} == lo ]]; done
awk 'NR>1 && $1!="lo" {exit 1}' /proc/net/route
awk '$NF!="lo" {exit 1}' /proc/net/ipv6_route
for name in $(compgen -e); do
  case "$name" in DOCKER_*|AWS_*|OCI_*|RCLONE_*|AGE_*|CLOUDFLARE_*|PG*|DATABASE_*|ADMIN_DATABASE_*|GH_TOKEN|GITHUB_TOKEN|*PROXY|*proxy) exit 2;; esac
done
printf '%s\n' 'Q052 CI: non-root, loopback only, no Docker socket'
postgres --version
age --version
cd /lab/qa/q05-2
python3 -B -m unittest discover -s tests -v
cd phase_b
python3 -B -m unittest discover -s . -v
printf '%s\n' 'Q052 PYTHON: 36+21 tests passed'
work=$(mktemp -d /tmp/artdecor-q052-ci.XXXXXXXX)
active=''
cleanup() {
  rc=$?
  trap - EXIT
  set +e
  if [[ -n $active ]] && pg_ctl -D "$active" status >/dev/null 2>&1; then
    pg_ctl -D "$active" -m fast -w stop >/dev/null 2>&1 || rc=1
  fi
  rm -rf -- "$work" || rc=1
  [[ ! -e $work ]] || rc=1
  if ((rc == 0)); then echo 'Q052 CLEANUP: temporary workspace removed'; fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
mkdir -m 700 "$work/source" "$work/target" "$work/storage" "$work/keys" "$work/socket"
sock=$work/socket
port=55432
p() { psql -X -q -w -h "$sock" -p "$port" -U q052_owner -v ON_ERROR_STOP=1 "$@"; }
db() { p -d artdecor_q052 "$@"; }
start_cluster() {
  local data=$1
  [[ $data == "$work/source/data" || $data == "$work/target/data" ]]
  initdb -D "$data" -U q052_owner --auth=trust --no-locale --encoding=UTF8 > /dev/null
  active=$data
  pg_ctl -D "$data" -l "$work/pg.log" -o "-c listen_addresses= -c unix_socket_directories=$sock -p $port" -w start >/dev/null
  p -d postgres -c 'CREATE ROLE q052_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;'
  p -d postgres -c 'CREATE DATABASE artdecor_q052 OWNER q052_owner;'
  [[ $(db -Atc 'SELECT inet_server_addr() IS NULL AND current_database()=$$artdecor_q052$$ AND current_user=$$q052_owner$$') == t ]]
}
stop_cluster() {
  pg_ctl -D "$active" -m fast -w stop >/dev/null
  active=''
}
assert_state() {
  [[ $(db -Atc 'SELECT array_agg(version ORDER BY version)=ARRAY[1,2,3,4,5,6,7,8,9,10,11,12] FROM ad_schema_migrations') == t ]]
  [[ $(db -Atc "SELECT count(*)=4 AND sum(price_cents)=10000 AND array_agg(price_cents ORDER BY code)=ARRAY[1000,2000,3000,4000]::bigint[] FROM ad_products WHERE code LIKE 'Q052-P%'") == t ]]
  [[ $(db -Atc "SELECT count(*)=1 FROM ad_users WHERE email='admin@example.test' AND role='admin' AND password_hash='!q052-disabled'") == t ]]
  [[ $(db -Atc "SELECT has_table_privilege('q052_app','ad_products','SELECT') AND NOT has_table_privilege('q052_app','ad_products','UPDATE') AND NOT has_schema_privilege('q052_app','public','CREATE') AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole FROM pg_roles WHERE rolname='q052_app'") == t ]]
  [[ $(db -Atc "SET ROLE q052_app; SELECT count(*) FROM ad_products WHERE code LIKE 'Q052-P%';") == 4 ]]
}
snapshot() {
  db -At -c "SELECT code,id,name,price_cents FROM ad_products WHERE code LIKE 'Q052-P%' ORDER BY code" \
    -c "SELECT id,email,role FROM ad_users WHERE email='admin@example.test'" \
    -c "SELECT version FROM ad_schema_migrations ORDER BY version"
}
start_cluster "$work/source/data"
db -c 'CREATE TABLE ad_schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());'
files=(/lab/db/[0-9][0-9][0-9]-*.sql)
[[ ${#files[@]} == 12 ]]
for ((i=1;i<=12;i++)); do
  f=${files[i-1]}
  [[ ${f##*/} == "$(printf '%03d' "$i")-"*.sql ]]
  db --single-transaction -f "$f" -c "INSERT INTO ad_schema_migrations(version) VALUES ($i);"
done
db -c 'REVOKE CREATE ON SCHEMA public FROM PUBLIC; GRANT USAGE ON SCHEMA public TO q052_app; GRANT SELECT ON ad_products TO q052_app;'
if db -f seed.sql > /dev/null 2>&1; then echo 'ERROR: seed without marker accepted'; exit 1; fi
[[ $(db -Atc "SELECT count(*) FROM ad_products WHERE code LIKE 'Q052-P%'") == 0 ]]
db -c "SET q052.synthetic='yes';" -f seed.sql
assert_state
snapshot > "$work/storage/expected.tsv"
echo 'Q052 PG: 12 migrations, seed guard, 4 products, 1 synthetic admin, restricted ACL OK'
pg_dump -w -h "$sock" -p "$port" -U q052_owner -Fc -f "$work/source/source.dump" artdecor_q052
pg_restore --list "$work/source/source.dump" > /dev/null
hash=$(sha256sum "$work/source/source.dump" | cut -d' ' -f1)
age-keygen -o "$work/keys/identity.agekey" >/dev/null 2>&1
age-keygen -o "$work/keys/wrong.agekey" >/dev/null 2>&1
recipient=$(age-keygen -y "$work/keys/identity.agekey")
age -r "$recipient" -o "$work/storage/backup.age" "$work/source/source.dump"
unset recipient
cipher_hash=$(sha256sum "$work/storage/backup.age" | cut -d' ' -f1)
stop_cluster
rm -rf -- "$work/source"
[[ ! -e $work/source ]]
echo 'Q052 ORIGIN: source cluster and plaintext dump removed from disposable workspace'
if age -d -i "$work/keys/wrong.agekey" -o "$work/target/wrong.dump" "$work/storage/backup.age" >/dev/null 2>&1; then echo 'ERROR: wrong key accepted'; exit 1; fi
head -c -1 "$work/storage/backup.age" > "$work/target/truncated.age"
if age -d -i "$work/keys/identity.agekey" -o "$work/target/truncated.dump" "$work/target/truncated.age" >/dev/null 2>&1; then echo 'ERROR: truncated ciphertext accepted'; exit 1; fi
[[ $(sha256sum "$work/storage/backup.age" | cut -d' ' -f1) == "$cipher_hash" ]]
age -d -i "$work/keys/identity.agekey" -o "$work/target/restored.dump" "$work/storage/backup.age"
[[ $(sha256sum "$work/target/restored.dump" | cut -d' ' -f1) == "$hash" ]]
rm -f -- "$work/keys/identity.agekey" "$work/keys/wrong.agekey"
echo 'Q052 AGE: valid key accepted; wrong key and truncated ciphertext rejected; SHA256 OK'
start_cluster "$work/target/data"
restore() { pg_restore -w -h "$sock" -p "$port" -U q052_owner -d artdecor_q052 --single-transaction --exit-on-error "$work/target/restored.dump"; }
restore
assert_state
snapshot > "$work/target/actual.tsv"
cmp "$work/storage/expected.tsv" "$work/target/actual.tsv"
if db -c "SET ROLE q052_app; UPDATE ad_products SET price_cents=1 WHERE code='Q052-P01';" > /dev/null 2>&1; then echo 'ERROR: prohibited UPDATE accepted'; exit 1; fi
if restore > /dev/null 2>&1; then echo 'ERROR: conflicting restore accepted'; exit 1; fi
assert_state
snapshot > "$work/target/actual.tsv"
cmp "$work/storage/expected.tsv" "$work/target/actual.tsv"
echo 'Q052 RESTORE: independent PostgreSQL cluster, data and ACL match; conflicting restore rejected atomically'
stop_cluster
echo 'Q052 RECOVERY TEST PASSED (single disposable container, no external services)'
