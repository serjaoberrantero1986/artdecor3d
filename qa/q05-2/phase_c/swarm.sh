#!/bin/bash
# Dedicated ephemeral GitHub runner only. Never join an existing Swarm.
source "$(dirname "$0")/common.sh"
service='' node='' good="$prefix:good" bad="$prefix:bad"
cleanup(){
  rc=$?; trap - EXIT; set +e
  if [[ -n $node ]]; then
    if [[ $(d info --format '{{.Swarm.NodeID}}') != "$node" ]]; then rc=1
    else
      if [[ -n $service ]] && d service inspect "$service" >/dev/null 2>&1; then
        if [[ $(d service inspect --format '{{index .Spec.Labels "artdecor.q052.run"}}' "$service") == "${label#*=}" ]]; then
          d service rm "$service" >/dev/null || rc=1
        else rc=1; fi
      fi
      if [[ -z $(d service ls -q) ]]; then d swarm leave --force >/dev/null || rc=1; else rc=1; fi
    fi
  fi
  for image in "$good" "$bad"; do
    if d image inspect "$image" >/dev/null 2>&1; then d image rm "$image" >/dev/null || rc=1; fi
  done
  rm -rf -- "$work" || rc=1
  [[ $(d info --format '{{.Swarm.LocalNodeState}}') == inactive ]] || rc=1
  if ((rc==0)); then echo 'Q052-C SWARM CLEANUP: owned service removed, dedicated swarm left'; fi
  exit "$rc"
}
trap cleanup EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
# Local images only; no registry push, no application deployment.
printf 'FROM busybox:1.37.0\nCMD ["sleep","300"]\n' > "$work/Dockerfile"
d build --pull -t "$good" "$work" >/dev/null
printf 'FROM busybox:1.37.0\nCMD ["sh","-c","exit 1"]\n' > "$work/Dockerfile"
d build -t "$bad" "$work" >/dev/null
[[ $(d info --format '{{.Swarm.LocalNodeState}}') == inactive && -z $(d ps -aq) ]]
d swarm init --listen-addr 127.0.0.1:2377 --advertise-addr 127.0.0.1:2377 --data-path-addr 127.0.0.1 >/dev/null
node=$(d info --format '{{.Swarm.NodeID}}')
[[ -n $node && $(d node ls -q | wc -l) == 1 && -z $(d service ls -q) ]]
service=$(d service create --detach=true --name "$prefix-rollback" --label "$label" \
  --no-resolve-image --replicas 1 --update-failure-action rollback --update-monitor 8s \
  --update-max-failure-ratio 0 --rollback-monitor 8s --restart-condition on-failure "$good")
wait_good(){
  for i in $(seq 1 90); do
    [[ $(d service inspect --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}' "$service") == "$good" ]] || { sleep 1; continue; }
    if d service ps --filter desired-state=running --format '{{.CurrentState}}' "$service" | grep -q '^Running'; then return 0; fi
    sleep 1
  done
  return 1
}
wait_good
d service update --detach=true --no-resolve-image --image "$bad" "$service" >/dev/null
rolled=false
for i in $(seq 1 120); do
  state=$(d service inspect --format '{{if .UpdateStatus}}{{.UpdateStatus.State}}{{end}}' "$service")
  if [[ $state == rollback_completed ]]; then rolled=true; break; fi
  [[ $state != rollback_paused && $state != paused ]] || exit 1
  sleep 1
done
[[ $rolled == true ]]
wait_good
[[ $(d service inspect --format '{{len .Endpoint.Ports}}' "$service") == 0 ]]
echo 'Q052-C SWARM PASSED: native rollback after failed synthetic task, original image running, no published ports'
