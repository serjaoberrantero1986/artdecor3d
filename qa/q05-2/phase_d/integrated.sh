#!/bin/bash
# CI-only integrated recovery. No real infrastructure or credentials.
source "$(dirname "$0")/../phase_c/common.sh"
[[ ! -e .env.local && ! -L .env.local && ! -e .env.db-admin && ! -L .env.db-admin ]]
src='' dst='' pid='' env_created=0 store='' net='' vol='' srcvol='' dstvol=''
stop_app(){
  if [[ -n $pid ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; pid=''; fi
}
cleanup(){
  rc=$?; trap - EXIT; set +e
  stop_app
  for id in "$src" "$dst" "$store"; do [[ -z $id ]] || remove_owned "$id" || rc=1; done
  for id in "$srcvol" "$dstvol"; do
    if [[ -n $id ]] && d volume inspect "$id" >/dev/null 2>&1; then rc=1; fi
  done
  if [[ -n $net ]]; then
    [[ $(d network inspect --format '{{index .Labels "artdecor.q052.run"}}' "$net") == "${label#*=}" ]] &&
      d network rm "$net" >/dev/null || rc=1
  fi
  if [[ -n $vol ]]; then
    [[ $(d volume inspect --format '{{index .Labels "artdecor.q052.run"}}' "$vol") == "${label#*=}" ]] &&
      d volume rm "$vol" >/dev/null || rc=1
  fi
  d info >/dev/null || rc=1
  [[ -z $(d ps -aq --filter "label=$label") && -z $(d network ls -q --filter "label=$label") && -z $(d volume ls -q --filter "label=$label") ]] || rc=1
  if ((env_created)); then rm -f -- .env.local .env.db-admin || rc=1; fi
  rm -rf -- "$work" || rc=1
  if ((rc==0)); then echo 'Q052-D CLEANUP: owned containers, volumes, network and workspace removed'; fi
  exit "$rc"
}
trap cleanup EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
python3 -B qa/q05-2/phase_d/policy.py
command -v age >/dev/null; command -v age-keygen >/dev/null
command -v aws >/dev/null
access="q052$(openssl rand -hex 8)"
secret=$(openssl rand -hex 32)
echo "::add-mask::$access"; echo "::add-mask::$secret"
printf 'AWS_ACCESS_KEY_ID=%s\nAWS_SECRET_ACCESS_KEY=%s\nS3_BUCKET=artdecor-q052-synthetic\n' "$access" "$secret" > "$work/store.env"
# Pull public dependency before creating isolated network.
d pull chrislusf/seaweedfs:4.52 >/dev/null
net=$(d network create --internal --label "$label" "$prefix-s3")
vol=$(d volume create --label "$label" "$prefix-store-data")
[[ $(d network inspect --format '{{.Internal}}' "$net") == true ]]
store=$(d run -d --name "$prefix-store" --label "$label" --network "$net" --env-file "$work/store.env" \
  --mount type=volume,src="$vol",dst=/data --memory 1g --cpus 2 \
  chrislusf/seaweedfs:4.52 mini -dir=/data)
owned "$store"
storage_endpoint(){
  owned "$store"
  [[ $(d network inspect --format '{{.Internal}}' "$net") == true ]]
  ip=$(d inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$store")
[[ $ip =~ ^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)[0-9.]+$ ]]
endpoint="http://$ip:8333"
}
storage_endpoint
bucket=artdecor-q052-synthetic
# No ambient profile, metadata, proxies or fallback endpoints.
mkdir "$work/home"
s3(){
  env -i PATH="$PATH" HOME="$work/home" AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null \
    AWS_ACCESS_KEY_ID="$access" AWS_SECRET_ACCESS_KEY="$secret" AWS_DEFAULT_REGION=us-east-1 \
    AWS_EC2_METADATA_DISABLED=true AWS_MAX_ATTEMPTS=1 AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
    AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    aws --no-cli-pager --endpoint-url "$endpoint" --cli-connect-timeout 3 --cli-read-timeout 3 s3api "$@"
}
wait_storage(){
ready=false
for i in $(seq 1 60); do
  if s3 head-bucket --bucket "$bucket" >/dev/null 2>&1; then ready=true; break; fi
  sleep 2
done
[[ $ready == true ]]
}
wait_storage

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
srcvol=$(d inspect --format '{{range .Mounts}}{{if eq .Type "volume"}}{{println .Name}}{{end}}{{end}}' "$src")
[[ $srcvol =~ ^[a-f0-9]{64}$ ]]
echo 'Q052-D INVENTORY: source and storage identities recorded'
config true
npm run db:migrate
npm run build
start_app true
fixture seed
stop_app
d exec "$src" pg_dump -U artdecor_owner -Fc artdecor3d_dev > "$work/source.dump"
d exec -i "$src" pg_restore --list < "$work/source.dump" >/dev/null
hash=$(sha256sum "$work/source.dump" | cut -d' ' -f1)
mkdir "$work/keys"
age-keygen -o "$work/keys/rescue.agekey" >/dev/null 2>&1
age-keygen -o "$work/keys/wrong.agekey" >/dev/null 2>&1
recipient=$(age-keygen -y "$work/keys/rescue.agekey")
age -r "$recipient" -o "$work/upload.age" "$work/source.dump"
unset recipient
cipher_hash=$(sha256sum "$work/upload.age" | cut -d' ' -f1)
current=backups/2026-12-21.age
old=backups/2026-12-01.age
recent=backups/2026-12-20.age
sentinel=keep/sentinel
printf 'Q052 unrelated synthetic sentinel\n' > "$work/keep"
# Three dated synthetic entries, all containing the same encrypted fixture.
for key in "$current" "$old" "$recent"; do
  s3 put-object --bucket "$bucket" --key "$key" --body "$work/upload.age" >/dev/null
done
s3 put-object --bucket "$bucket" --key "$sentinel" --body "$work/keep" >/dev/null
s3 get-object --bucket "$bucket" --key "$current" "$work/check.age" >/dev/null
[[ $(sha256sum "$work/check.age" | cut -d' ' -f1) == "$cipher_hash" ]]
remove_owned "$src"
! d volume inspect "$srcvol" >/dev/null 2>&1
rm -f -- "$work/source.dump" "$work/upload.age" "$work/check.age"
[[ ! -e $work/source.dump && ! -e $work/upload.age && ! -e $work/check.age ]]
echo 'Q052-D ORIGIN REMOVED: source container, volume, plaintext and local ciphertext absent'
# Restart the same storage service with its labeled persistent volume.
owned "$store"; d restart "$store" >/dev/null
storage_endpoint; wait_storage
s3 get-object --bucket "$bucket" --key "$current" "$work/recovered.age" >/dev/null
[[ $(sha256sum "$work/recovered.age" | cut -d' ' -f1) == "$cipher_hash" ]]
echo 'Q052-D S3 RESTART: ciphertext retrieved after storage restart, SHA256 matches'
if age -d -i "$work/keys/wrong.agekey" -o "$work/wrong.dump" "$work/recovered.age" >/dev/null 2>&1; then exit 1; fi
head -c -1 "$work/recovered.age" > "$work/truncated.age"
if age -d -i "$work/keys/rescue.agekey" -o "$work/truncated.dump" "$work/truncated.age" >/dev/null 2>&1; then exit 1; fi
age -d -i "$work/keys/rescue.agekey" -o "$work/recovered.dump" "$work/recovered.age"
[[ $(sha256sum "$work/recovered.dump" | cut -d' ' -f1) == "$hash" ]]
rm -rf -- "$work/keys"
echo 'Q052-D AGE: correct identity recovered dump; wrong identity and truncation rejected'
dst=$(new_db recovery); owned "$dst"; wait_db "$dst"
dstvol=$(d inspect --format '{{range .Mounts}}{{if eq .Type "volume"}}{{println .Name}}{{end}}{{end}}' "$dst")
[[ $dstvol =~ ^[a-f0-9]{64}$ && $dstvol != "$srcvol" ]]
# Recreate only the cluster-level role, then restore original schema and grants.
printf "CREATE ROLE artdecor_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '%s';\n" "$app" |
  d exec -i "$dst" psql -X -q -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_dev
[[ $(sha256sum "$work/recovered.dump" | cut -d' ' -f1) == "$hash" ]]
d exec -i "$dst" pg_restore -U artdecor_owner -d artdecor3d_dev --single-transaction --exit-on-error < "$work/recovered.dump"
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
  echo "Q052-D RESTORED SUITE $suite PASSED"
done
stop_app
echo 'Q052-D APP RESTORE PASSED'
# Retention only after functional recovery. Exact allowlisted dated fixtures.
s3 list-objects-v2 --no-paginate --bucket "$bucket" --output json > "$work/objects.json"
python3 -B qa/q05-2/phase_d/policy.py "$work/objects.json" > "$work/eligible"
[[ $(cat "$work/eligible") == "$old" ]]
s3 delete-object --bucket "$bucket" --key "$old" >/dev/null
s3 list-objects-v2 --no-paginate --bucket "$bucket" --output json > "$work/remaining.json"
python3 -B qa/q05-2/phase_d/policy.py "$work/remaining.json" after
for key in "$recent" "$current"; do
  s3 get-object --bucket "$bucket" --key "$key" "$work/verify.age" >/dev/null
  [[ $(sha256sum "$work/verify.age" | cut -d' ' -f1) == "$cipher_hash" ]]
done
s3 get-object --bucket "$bucket" --key "$sentinel" "$work/sentinel" >/dev/null
cmp "$work/keep" "$work/sentinel"
echo 'Q052-D RETENTION PASSED: only eligible old fixture removed; recent, current and sentinel preserved'
echo 'Q052-D INTEGRATED RECOVERY PASSED'
