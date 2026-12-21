#!/bin/bash
# Disposable S3-compatible service, no external endpoint or real credentials.
source "$(dirname "$0")/common.sh"
store='' net=''
cleanup(){
  rc=$?; trap - EXIT; set +e
  [[ -z $store ]] || remove_owned "$store" || rc=1
  if [[ -n $net ]]; then
    if [[ $(d network inspect --format '{{index .Labels "artdecor.q052.run"}}' "$net") == "${label#*=}" ]]; then
      d network rm "$net" >/dev/null || rc=1
    else rc=1; fi
  fi
  rm -rf -- "$work" || rc=1
  if ((rc==0)); then echo 'Q052-C S3 CLEANUP: owned container and network removed'; fi
  exit "$rc"
}
trap cleanup EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
command -v aws >/dev/null
access="q052$(openssl rand -hex 8)"
secret=$(openssl rand -hex 32)
echo "::add-mask::$access"; echo "::add-mask::$secret"
printf 'AWS_ACCESS_KEY_ID=%s\nAWS_SECRET_ACCESS_KEY=%s\nS3_BUCKET=artdecor-q052-synthetic\n' "$access" "$secret" > "$work/store.env"
# Pull public dependency before creating isolated network.
d pull chrislusf/seaweedfs:4.52 >/dev/null
net=$(d network create --internal --label "$label" "$prefix-s3")
[[ $(d network inspect --format '{{.Internal}}' "$net") == true ]]
store=$(d run -d --name "$prefix-store" --label "$label" --network "$net" --env-file "$work/store.env" \
  --tmpfs /data:rw,nosuid,nodev,size=512m,mode=1777 --memory 1g --cpus 2 \
  chrislusf/seaweedfs:4.52 mini -dir=/data)
owned "$store"
ip=$(d inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$store")
[[ $ip =~ ^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)[0-9.]+$ ]]
endpoint="http://$ip:8333"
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
ready=false
for i in $(seq 1 60); do
  if s3 head-bucket --bucket "$bucket" >/dev/null 2>&1; then ready=true; break; fi
  sleep 2
done
[[ $ready == true ]]
printf 'Q052 synthetic backup fixture only\n' > "$work/payload"
printf 'Q052 independent sentinel\n' > "$work/keep"
key=backups/q052-test.bin
s3 put-object --bucket "$bucket" --key "$key" --body "$work/payload" >/dev/null
s3 put-object --bucket "$bucket" --key keep/sentinel --body "$work/keep" >/dev/null
s3 get-object --bucket "$bucket" --key "$key" "$work/received" >/dev/null
cmp "$work/payload" "$work/received"
[[ $(sha256sum "$work/payload" | cut -d' ' -f1) == $(sha256sum "$work/received" | cut -d' ' -f1) ]]
# Single-writer idempotence: existing object verified, never overwritten by this adapter.
send_once(){
  if s3 head-object --bucket "$bucket" --key "$key" >/dev/null 2>&1; then
    s3 get-object --bucket "$bucket" --key "$key" "$work/compare" >/dev/null || return 1
    cmp -s "$1" "$work/compare" || return 1
  else
    return 1 # fail closed on missing/failed HEAD; no implicit write
  fi
}
send_once "$work/payload"
printf 'different synthetic bytes\n' > "$work/different"
if send_once "$work/different"; then echo 'ERROR: conflicting replay accepted'; exit 1; fi
# Simulate actual unavailable service by pausing only our container.
d pause "$store" >/dev/null
if send_once "$work/payload"; then d unpause "$store" >/dev/null; exit 1; fi
d unpause "$store" >/dev/null
send_once "$work/payload"
# Delete only exact test object; confirm separate sentinel is untouched.
s3 delete-object --bucket "$bucket" --key "$key" >/dev/null
if s3 head-object --bucket "$bucket" --key "$key" >/dev/null 2>&1; then exit 1; fi
s3 get-object --bucket "$bucket" --key keep/sentinel "$work/sentinel" >/dev/null
cmp "$work/keep" "$work/sentinel"
echo 'Q052-C S3 PASSED: put/get SHA256, idempotent replay, conflicting replay rejected, outage blocked, exact deletion preserved sentinel'
