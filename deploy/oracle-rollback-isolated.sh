#!/usr/bin/env bash
# Teste exclusivo do rollback nativo do Swarm. Nao chama o CD nem o banco.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
die(){ printf '%s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die 'Execute com sudo -n.'
[[ "$(docker info --format '{{.Swarm.ControlAvailable}}')" == true ]] || die 'Swarm manager necessario.'
image='ghcr.io/serjaoberrantero1986/artdecor3d@sha256:debc95c4bb2c871626c87fceb384150b30ae9149bc880576ed4878ecde87f61c'
docker image inspect "$image" >/dev/null || die 'Imagem local ausente. Nenhum download efetuado.'
[[ "$(docker image inspect "$image" --format '{{.Architecture}} {{.Os}}')" == 'arm64 linux' ]] || die 'Imagem inesperada.'
exec 9>/run/lock/artdecor3d-rollback-isolated.lock
flock -n 9 || die 'Outro teste isolado em execucao.'
name="artdecor3d-rollback-test-$(date -u +%Y%m%d%H%M%S)-$$"
net="$name-net"
sid=''
nid=''
tmp="$(mktemp -d)"
cleanup(){
  local rc=$? i
  trap - EXIT INT TERM
  set +e
  if [[ -n "$sid" ]]; then
    docker service rm "$sid" >/dev/null
    if [[ $? -ne 0 ]] && docker service inspect "$sid" >/dev/null 2>&1; then
      echo "ATENCAO: remover manualmente apenas o servico de teste $name ($sid)" >&2
      rc=1
    fi
  fi
  if [[ -n "$nid" ]]; then
    for ((i=0;i<30;i++)); do
      if docker network rm "$nid" >/dev/null 2>&1; then break; fi
      if ! docker network inspect "$nid" >/dev/null 2>&1; then break; fi
      sleep 2
    done
    if docker network inspect "$nid" >/dev/null 2>&1; then
      echo "ATENCAO: rede temporaria ainda existe: $net ($nid)" >&2
      rc=1
    fi
  fi
  docker service ls --format '{{.Name}} {{.Replicas}}' | LC_ALL=C sort > "$tmp/after"
  if ! diff -u "$tmp/before" "$tmp/after"; then
    echo 'ATENCAO: lista de replicas mudou durante o teste; revisar.' >&2
    rc=1
  fi
  if [[ "$(docker service inspect artdecor3d_app --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}')" != "$(cat "$tmp/prod-image")" ]]; then
    echo 'ATENCAO: imagem de producao mudou durante o teste; revisar.' >&2
    rc=1
  fi
  if [[ "$(docker ps -q --filter label=com.docker.swarm.service.name=artdecor3d_app | sort)" != "$(cat "$tmp/prod-task")" ]]; then
    echo 'ATENCAO: tarefa de producao mudou durante o teste; revisar.' >&2
    rc=1
  fi
  rm -rf -- "$tmp"
  if ((rc==0)); then
    echo 'LIMPEZA OK: servico e rede temporarios removidos.'
    echo 'CONFERENCIA OK: imagem e tarefa ArtDecor preservadas; replicas dos servicos iguais.'
    echo 'ROLLBACK ISOLADO: APROVADO'
  else
    echo 'ROLLBACK ISOLADO: NAO APROVADO OU REQUER REVISAO.' >&2
  fi
  exit "$rc"
}
docker service ls --format '{{.Name}} {{.Replicas}}' | LC_ALL=C sort > "$tmp/before"
docker service inspect artdecor3d_app --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}' > "$tmp/prod-image"
docker ps -q --filter label=com.docker.swarm.service.name=artdecor3d_app | sort > "$tmp/prod-task"
[[ -s "$tmp/prod-task" ]] || { rm -rf "$tmp"; die 'Aplicacao em producao nao encontrada.'; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
echo "TESTE: $name"
nid="$(docker network create --driver overlay --internal --label artdecor3d.purpose=rollback-test "$net")"
[[ -n "$nid" ]] || die 'Rede nao criada.'
[[ "$(docker network inspect "$nid" --format '{{.Internal}}')" == true ]] || die 'Rede nao isolada.'
# Sobrescreve a entrada da imagem: nunca inicia Next.js.
# Nenhum secret, volume, porta ou rede de producao.
sid="$(docker service create --detach=true --no-resolve-image --name "$name" \
  --label traefik.enable=false --label artdecor3d.purpose=rollback-test \
  --container-label traefik.enable=false \
  --network "$nid" --replicas 1 --constraint "node.hostname==$(docker info --format '{{.Name}}')" \
  --user 1000:1000 --read-only --limit-cpu 0.25 --limit-memory 128M \
  --restart-condition any --restart-delay 2s \
  --update-order stop-first --update-parallelism 1 --update-monitor 90s \
  --update-failure-action rollback --rollback-monitor 90s \
  --health-cmd 'node -e "process.exit(0)"' --health-interval 3s \
  --health-timeout 2s --health-retries 2 --health-start-period 0s \
  --env ARTDECOR_ROLLBACK_TEST=ok --entrypoint /usr/local/bin/node \
  "$image" -e 'if(process.env.ARTDECOR_ROLLBACK_TEST==="fail")process.exit(42);setInterval(()=>{},1000)')"
[[ -n "$sid" ]] || die 'Servico nao criado.'
docker service inspect "$sid" | python3 -c '
import json,sys
s=json.load(sys.stdin)[0]; p=s["Spec"]; t=p["TaskTemplate"]; c=t["ContainerSpec"]
ok=(p["Name"]==sys.argv[1] and p.get("Labels",{}).get("traefik.enable")=="false"
and [n["Target"] for n in t.get("Networks",[])]==[sys.argv[2]]
and not c.get("Secrets") and not c.get("Mounts") and not c.get("Configs")
and not s.get("Endpoint",{}).get("Ports")
and c.get("Command")==["/usr/local/bin/node"]
and "ARTDECOR_ROLLBACK_TEST=ok" in c.get("Env",[]))
if not ok: sys.exit("Configuracao de isolamento inesperada.")
' "$name" "$nid"
healthy(){
  local cid
  cid="$(docker ps -q --filter "label=com.docker.swarm.service.id=$sid" --filter status=running)" || return 1
  [[ "$cid" =~ ^[a-f0-9]{12,64}$ ]] || return 1
  [[ "$(docker inspect "$cid" --format '{{.State.Health.Status}}')" == healthy ]]
}
for ((i=0;i<40;i++)); do
  if healthy; then break; fi
  sleep 3
done
healthy || die 'Servico inicial nao ficou saudavel.'
echo 'TESTE INICIAL OK: servico descartavel saudavel.'
# Somente o servico de teste recebe a variavel que provoca exit 42.
docker service update --detach=true --no-resolve-image \
  --env-add ARTDECOR_ROLLBACK_TEST=fail "$sid" >/dev/null
echo 'FALHA CONTROLADA INJETADA: aguardando estado do Swarm.'
last=''
for ((i=0;i<100;i++)); do
  st="$(docker service inspect "$sid" --format '{{if .UpdateStatus}}{{.UpdateStatus.State}}{{end}}')"
  if [[ "$st" != "$last" ]]; then printf 'ESTADO SWARM: %s\n' "$st"; last="$st"; fi
  case "$st" in
    rollback_completed) break;;
    rollback_paused|paused|completed) die "Rollback automatico nao confirmado: $st";;
  esac
  sleep 3
done
[[ "$st" == rollback_completed ]] || die 'Tempo limite do teste excedido.'
docker service inspect "$sid" | python3 -c '
import json,sys
s=json.load(sys.stdin)[0]
e=s["Spec"]["TaskTemplate"]["ContainerSpec"].get("Env",[])
if "ARTDECOR_ROLLBACK_TEST=ok" not in e or "ARTDECOR_ROLLBACK_TEST=fail" in e:
    sys.exit("Configuracao anterior nao restaurada.")
'
for ((i=0;i<20;i++)); do
  if healthy; then break; fi
  sleep 3
done
healthy || die 'Servico revertido nao saudavel.'
docker service ps --no-trunc --format 'table {{.Name}}\t{{.CurrentState}}\t{{.Error}}' "$sid"
echo 'ROLLBACK AUTOMATICO OK: configuracao anterior restaurada e saudavel.'
