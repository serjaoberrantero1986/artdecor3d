#!/usr/bin/env bash
# Teste descartável do rollback NATIVO do Swarm; não executa a aplicação.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
die(){ printf 'TESTE REPROVADO: %s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die 'Execute com sudo -n.'
image='ghcr.io/serjaoberrantero1986/artdecor3d@sha256:debc95c4bb2c871626c87fceb384150b30ae9149bc880576ed4878ecde87f61c'
[[ "$(docker image inspect "$image" --format '{{.Architecture}} {{.Os}}')" == 'arm64 linux' ]] || die 'Imagem local ARM64 indisponível; não baixar imagem.'
[[ "$(docker image inspect "$image" --format '{{json .Config.Volumes}}')" == null ]] || die 'Imagem declara volumes; teste suspenso.'
[[ "$(docker info --format '{{.Swarm.ControlAvailable}}')" == true ]] || die 'Nó não é manager.'
node="$(docker info --format '{{.Swarm.NodeID}}')"
[[ "$node" =~ ^[a-z0-9]{25}$ ]] || die 'ID do nó inválido.'
[[ -f /var/lib/artdecor3d-deploy/.lock ]] || die 'Lock do CI/CD indisponível.'
exec 9<>/var/lib/artdecor3d-deploy/.lock
flock -n 9 || die 'CI/CD em execução; teste suspenso.'
tmp="$(mktemp -d /var/tmp/artdecor3d-rb.XXXXXXXX)"
tag="$(cat /proc/sys/kernel/random/uuid)"
[[ "$tag" =~ ^[a-f0-9-]{36}$ ]] || die 'Identificador inválido.'
name="artdecor3d-rbtest-${tag:0:12}"
net="$name-net"
snapshot(){
  docker service ls --format '{{.Name}} {{.Replicas}}' | LC_ALL=C sort
}
snapshot > "$tmp/before"
[[ "$(docker service inspect artdecor3d_app --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}')" == "$image" ]] || die 'Imagem de produção diferente da referência; teste suspenso.'
docker service ps --filter desired-state=running --no-trunc --format '{{.ID}}' artdecor3d_app > "$tmp/app-before"
cleanup(){
  local status=$? bad=0 i id
  trap - EXIT
  set +e
  if id="$(docker service inspect "$name" --format '{{.ID}} {{index .Spec.Labels "artdecor3d.rollback-test"}}' 2>/dev/null)"; then
    if [[ "$id" == *" $tag" ]]; then
      docker service rm "${id%% *}" >/dev/null || bad=1
    else
      bad=1
    fi
  fi
  if id="$(docker network inspect "$net" --format '{{.Id}} {{index .Labels "artdecor3d.rollback-test"}}' 2>/dev/null)"; then
    if [[ "$id" == *" $tag" ]]; then
      for ((i=0;i<20;i++)); do
        if docker network rm "${id%% *}" >/dev/null 2>&1; then break; fi
        sleep 2
      done
    else
      bad=1
    fi
  fi
  if docker service inspect "$name" >/dev/null 2>&1 || docker network inspect "$net" >/dev/null 2>&1; then
    printf 'LIMPEZA PENDENTE: %s / %s\n' "$name" "$net" >&2
    bad=1
  fi
  snapshot > "$tmp/after" || bad=1
  docker service ps --filter desired-state=running --no-trunc --format '{{.ID}}' artdecor3d_app > "$tmp/app-after" || bad=1
  if ! cmp -s "$tmp/before" "$tmp/after" || ! cmp -s "$tmp/app-before" "$tmp/app-after"; then
    printf '%s\n' 'Estado de outros serviços ou tarefa de produção mudou: revisar.' >&2
    diff -u "$tmp/before" "$tmp/after" || true
    bad=1
  fi
  if [[ "$(docker service inspect artdecor3d_app --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}')" != "$image" ]]; then bad=1; fi
  rm -rf -- "$tmp"
  if ((bad)); then exit 1; fi
  printf '%s\n' 'Recursos temporários removidos; réplicas originais e tarefa da ArtDecor preservadas.'
  if ((status==0)); then printf '%s\n' 'ROLLBACK AUTOMATICO ISOLADO OK'; fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
if docker service inspect "$name" >/dev/null 2>&1 || docker network inspect "$net" >/dev/null 2>&1; then die 'Nome temporário já existe.'; fi
netid="$(docker network create --driver overlay --internal --label "artdecor3d.rollback-test=$tag" "$net")"
[[ "$(docker network inspect "$netid" --format '{{.Internal}} {{.Attachable}}')" == 'true false' ]] || die 'Rede não isolada.'
# Usa somente Node.js da imagem local. Nunca executa server.js ou código de aplicação.
sid="$(docker service create --detach=true --no-resolve-image --name "$name" \
  --label "artdecor3d.rollback-test=$tag" --label traefik.enable=false \
  --network "$netid" --constraint "node.id==$node" --replicas 1 \
  --user 1000:1000 --read-only --cap-drop ALL \
  --limit-cpu 0.10 --limit-memory 128M --reserve-memory 32M \
  --restart-condition on-failure --restart-delay 2s --restart-max-attempts 1 \
  --update-order stop-first --update-parallelism 1 --update-monitor 20s \
  --update-failure-action rollback --update-max-failure-ratio 0 \
  --rollback-order stop-first --rollback-parallelism 1 --rollback-monitor 20s \
  --rollback-failure-action pause --stop-grace-period 3s \
  --env ARTDECOR_TEST_FAIL=0 --entrypoint node "$image" \
  -e 'if(process.env.ARTDECOR_TEST_FAIL==="1")process.exit(42);setInterval(()=>{},1000)')"
[[ "$sid" =~ ^[a-z0-9]{25}$ ]] || die 'ID de serviço inválido.'
# Confirma que apenas o serviço descartável usa a rede e não tem credenciais/portas.
docker service inspect "$sid" | python3 -c '
import json,sys
s=json.load(sys.stdin)[0]; p=s["Spec"]; t=p["TaskTemplate"]; c=t["ContainerSpec"]
assert p["Name"]==sys.argv[1] and p["Labels"]["artdecor3d.rollback-test"]==sys.argv[2]
assert [n["Target"] for n in t["Networks"]]==[sys.argv[3]]
assert not any(c.get(k) for k in ("Mounts","Secrets","Configs"))
assert not s.get("Endpoint",{}).get("Ports")
assert c.get("Command")==["node"] and c.get("User")=="1000:1000"
' "$name" "$tag" "$netid"
running(){
  local cid
  cid="$(docker ps -q --filter "label=com.docker.swarm.service.id=$sid" --filter status=running)" || return 1
  [[ "$cid" =~ ^[a-f0-9]{12,64}$ ]] || return 1
  docker inspect "$cid" | python3 -c '
import json,sys
c=json.load(sys.stdin)[0]
assert c["State"]["Running"] and "ARTDECOR_TEST_FAIL=0" in c["Config"]["Env"]
assert not c.get("Mounts")
' 2>/dev/null
}
for ((i=0;i<60;i++)); do if running; then break; fi; sleep 2; done
running || die 'Serviço de referência não iniciou.'
printf '%s\n' 'Serviço descartável de referência: OK'
# Apenas o serviço descartável recebe a variável que provoca saída 42.
docker service update --detach=true --no-resolve-image --env-add ARTDECOR_TEST_FAIL=1 "$sid" >/dev/null
printf '%s\n' 'Falha simulada no serviço de teste; aguardando rollback nativo.'
for ((i=0;i<90;i++)); do
  state="$(docker service inspect "$sid" --format '{{if .UpdateStatus}}{{.UpdateStatus.State}}{{end}}')"
  case "$state" in
    rollback_completed) break;;
    paused|rollback_paused) die "Swarm interrompeu a reversão: $state";;
  esac
  sleep 2
done
[[ "$state" == rollback_completed ]] || die "Rollback não concluído: $state"
docker service inspect "$sid" | python3 -c '
import json,sys
s=json.load(sys.stdin)[0]
assert s["UpdateStatus"]["State"]=="rollback_completed"
assert "ARTDECOR_TEST_FAIL=0" in s["Spec"]["TaskTemplate"]["ContainerSpec"]["Env"]
'
mapfile -t tasks < <(docker service ps -q --no-trunc "$sid")
(( ${#tasks[@]} > 0 )) || die 'Histórico de tarefas indisponível.'
docker inspect --type task "${tasks[@]}" | python3 -c '
import json,sys
tasks=json.load(sys.stdin)
assert any(t.get("Status",{}).get("ContainerStatus",{}).get("ExitCode")==42 and "ARTDECOR_TEST_FAIL=1" in t.get("Spec",{}).get("ContainerSpec",{}).get("Env",[]) for t in tasks), "Falha simulada não comprovada."
'
running || die 'Tarefa revertida não está em execução.'
printf '%s\n' 'Falha proposital: exit 42 confirmado.' 'Swarm: rollback_completed.' 'Configuração anterior e tarefa em execução: OK.'
