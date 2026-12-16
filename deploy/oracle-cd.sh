#!/usr/bin/env bash
# CD por consulta de manifesto aprovado. Nunca executa scripts baixados.
# Sem migrações automáticas; somente substituição da imagem ArtDecor.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
repo=serjaoberrantero1986/artdecor3d
registry=ghcr.io/$repo
api=https://api.github.com/repos/$repo
service=artdecor3d_app
state=/var/lib/artdecor3d-deploy
baseline=f812f0e88911f3dca979f71fac6429a4606b1226
baseline_image="$registry@sha256:debc95c4bb2c871626c87fceb384150b30ae9149bc880576ed4878ecde87f61c"
die(){ printf '%s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die 'Execute com sudo -n.'
[[ ! -L "$state" ]] || die 'Diretório inválido.'
install -d -m 0700 -o root -g root "$state"
[[ "$(stat -c '%u:%g:%a' "$state")" == 0:0:700 ]] || die 'Permissões incorretas.'
exec 9>"$state/.lock"
flock -n 9 || die 'Outra implantação em execução.'
tmp="$(mktemp -d "$state/.work.XXXXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
get(){ curl --proto '=https' --tlsv1.2 --fail --silent --show-error --connect-timeout 10 --max-time 45 --retry 2 -H 'Accept: application/vnd.github+json' "$1"; }
current(){ docker service inspect "$service" --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}'; }
guard(){
  # Não imprime secrets, labels de autenticação nem configuração completa.
  docker service inspect "$service" | python3 -c '
import json,sys
s=json.load(sys.stdin)[0]; spec=s["Spec"]; c=spec["TaskTemplate"]["ContainerSpec"]
labels=spec.get("Labels",{}); e=set(c.get("Env",[])); secret=c.get("Secrets",[])
ok=(spec["Name"]=="artdecor3d_app" and labels.get("com.docker.stack.namespace")=="artdecor3d"
and labels.get("traefik.enable")=="true" and labels.get("traefik.swarm.network")=="EducaProNet"
and labels.get("traefik.http.routers.artdecor-preview.rule")=="Host(\x60artdecor.educapro.site\x60)"
and labels.get("traefik.http.routers.artdecor-preview.tls")=="true"
and labels.get("traefik.http.routers.artdecor-preview.middlewares")=="artdecor-preview-headers,artdecor-preview-auth"
and labels.get("traefik.http.middlewares.artdecor-preview-auth.basicauth.users","").startswith("preview:$2")
and spec.get("Mode",{}).get("Replicated",{}).get("Replicas")==1
and not s.get("Endpoint",{}).get("Ports")
and {"ALLOW_REGISTRATION=false","APP_ORIGIN=https://artdecor.educapro.site","DATABASE_URL_FILE=/run/secrets/database_url"}<=e
and any(x.get("SecretName")=="artdecor3d_app_database_url" and x.get("File",{}).get("Name")=="database_url" for x in secret)
and not c.get("Mounts"))
if not ok: sys.exit("Configuração de segurança do serviço divergente.")
' || return 1
  a="$(docker network inspect artdecor3d_internal --format '{{.Id}}')" || return 1
  p="$(docker network inspect EducaProNet --format '{{.Id}}')" || return 1
  # Compare JSON, not Go-template lines (Docker adds a trailing newline).
  docker service inspect "$service" | python3 -c '
import json,sys
s=json.load(sys.stdin)[0]
actual=[n["Target"] for n in s["Spec"]["TaskTemplate"].get("Networks",[])]
if sorted(actual)!=sorted(sys.argv[1:]):
    sys.exit("Redes divergentes: esperado exatamente o par autorizado.")
' "$a" "$p" || return 1
  printf '%s\n' 'Protecoes e redes: OK'
}
manifest(){
  get "$api/contents/deploy/oracle-release.json?ref=deploy%2Foracle-approved" > "$tmp/manifest.json"
  python3 - "$tmp/manifest.json" > "$tmp/approved" <<'PY'
import base64,json,re,sys
x=json.load(open(sys.argv[1]))
if x.get("type")!="file" or x.get("encoding")!="base64" or not 0<x.get("size",0)<=2048:
    sys.exit("Manifesto inválido.")
d=json.loads(base64.b64decode(x["content"]))
if not isinstance(d,dict) or set(d)!={"revision","digest"} or not isinstance(d["revision"],str) or not isinstance(d["digest"],str) or not re.fullmatch(r"[a-f0-9]{40}",d["revision"]) or not re.fullmatch(r"sha256:[a-f0-9]{64}",d["digest"]):
    sys.exit("Manifesto inválido.")
print(d["revision"]);print(d["digest"])
PY
  mapfile -t vals < "$tmp/approved"
  [[ "${#vals[@]}" == 2 ]] || die 'Manifesto inválido.'
  revision="${vals[0]}"
  target="$registry@${vals[1]}"
}
verify_ci(){
  for workflow in oracle-image.yml ci.yml; do
    get "$api/actions/workflows/$workflow/runs?branch=deploy%2Foracle-v0.8.6&head_sha=$revision&event=push&status=success&per_page=10" |
      python3 -c 'import json,sys; s=sys.argv[1]; x=json.load(sys.stdin); sys.exit(0 if any(r.get("head_sha")==s and r.get("conclusion")=="success" and r.get("head_branch")=="deploy/oracle-v0.8.6" for r in x.get("workflow_runs",[])) else "CI aprovada não encontrada.")' "$revision"
  done
  # Igualdade de todos os arquivos SQL e do migrador com a versão atual conhecida.
  for ref in "$baseline" "$revision"; do
    get "$api/contents/db?ref=$ref" > "$tmp/db-$ref.json"
    get "$api/contents/scripts/migrate.mjs?ref=$ref" > "$tmp/migrate-$ref.json"
    python3 - "$tmp/db-$ref.json" "$tmp/migrate-$ref.json" > "$tmp/schema-$ref" <<'PY'
import json,sys
x=json.load(open(sys.argv[1])); m=json.load(open(sys.argv[2]))
if not isinstance(x,list) or len(x)<12 or any(i.get("type")!="file" for i in x) or m.get("type")!="file": sys.exit("Estrutura de migração divergente.")
for i in sorted(x,key=lambda i:i["path"]): print(i["path"],i["sha"])
print(m["path"],m["sha"])
PY
  done
  cmp -s "$tmp/schema-$baseline" "$tmp/schema-$revision" || die 'Migrações alteradas. Implantação automática bloqueada; planeje a migração manual.'
}
probe(){
  local wanted="$1" cid expected
  [[ "$(current)" == "$wanted" ]] || { echo "Probe: digest do servico divergente." >&2; return 1; }
  expected="$(docker image inspect "$wanted" --format '{{.Id}}')" || return 1
  cid="$(docker ps -q --filter label=com.docker.swarm.service.name="$service" --filter status=running)" || return 1
  [[ "$cid" =~ ^[a-f0-9]{12,64}$ ]] || return 1
  [[ "$(docker inspect "$cid" --format '{{.Image}}')" == "$expected" ]] || return 1
  [[ "$(docker inspect "$cid" --format '{{.State.Health.Status}}')" == healthy ]] || { echo "Probe: container nao saudavel." >&2; return 1; }
  timeout 25s docker exec "$cid" node -e '
const fs=require("fs"), {Client}=require("pg");
(async()=>{
 const c=new Client({connectionString:fs.readFileSync(process.env.DATABASE_URL_FILE,"utf8").trim(),connectionTimeoutMillis:5000,statement_timeout:5000});
 await c.connect();
 try {
 const r=await c.query("SELECT current_database() db,current_user usr,(SELECT count(*) FROM ad_products) products,(SELECT count(*) FROM ad_users WHERE role=$1) admins",["admin"]);
 const v=r.rows[0]; if(v.db!=="artdecor3d"||v.usr!=="artdecor_app"||+v.products<4||+v.admins<1)throw Error("db");
 for(const p of ["/","/api/health","/api/account/me"]){
  const res=await fetch("http://127.0.0.1:3000"+p,{signal:AbortSignal.timeout(5000)});
  if(!res.ok)throw Error("http");
  if(p==="/api/health"){const j=await res.json();if(j.status!=="ok"||j.service!=="artdecor3d")throw Error("health");}
  if(p==="/api/account/me"){const j=await res.json();if(j.user!==null||j.registration!==false)throw Error("account");}
 }
 }finally{await c.end();}
})().catch(()=>{console.error("Probe: falha na verificacao interna do banco ou HTTP.");process.exit(1)})
' || return 1
  [[ "$(curl --proto '=https' --max-time 15 -sS -o /dev/null -w '%{http_code}' --resolve artdecor.educapro.site:443:127.0.0.1 https://artdecor.educapro.site/)" == 401 ]] || return 1
  [[ "$(curl --proto '=https' --max-time 15 -sS -o /dev/null -w '%{http_code}' https://artdecor.educapro.site/)" == 401 ]] || return 1
}
wait_probe(){
  local wanted="$1" i
  for ((i=0;i<12;i++)); do
    if probe "$wanted"; then return 0; fi
    sleep 10
  done
  return 1
}
update_image(){
  timeout 10m docker service update --detach=false --no-resolve-image \
    --update-order stop-first --update-parallelism 1 --update-monitor 90s \
    --update-failure-action rollback --rollback-monitor 90s \
    --image "$1" "$service"
}
check(){
  guard || die 'Configuração de segurança divergente.'
  [[ ! -e "$state/pending" ]] || die 'Implantação anterior interrompida; revisão manual obrigatória.'
  manifest
  previous="$(current)"
  [[ "$previous" =~ ^ghcr\.io/serjaoberrantero1986/artdecor3d@sha256:[a-f0-9]{64}$ ]] || die 'Imagem atual não fixada por digest.'
  if [[ ! -s "$state/current" ]]; then
    [[ "$previous" == "$baseline_image" && "$target" == "$baseline_image" && "$revision" == "$baseline" ]] || die 'Versão inicial divergente; não alterar serviço.'
    wait_probe "$previous" || die 'Validação inicial falhou.'
    printf '%s\n' "$previous" > "$state/current"
    printf '%s\n' 'CD OK: versao aprovada ja instalada; nenhum servico atualizado.'
    return
  fi
  [[ "$previous" == "$(cat "$state/current")" ]] || die 'Imagem alterada fora da automação; revisar manualmente.'
  if [[ "$target" == "$previous" ]]; then
    wait_probe "$previous" || die 'Versão atual falhou na validação.'
    printf '%s\n' 'CD OK: versão aprovada já instalada; nenhum serviço atualizado.'
    return
  fi
  if [[ -s "$state/failed" && "$(cat "$state/failed")" == "$target" ]]; then die 'Versão já falhou; não repetir automaticamente.'; fi
  verify_ci
  wait_probe "$previous" || die 'Versão anterior não saudável; atualização suspensa.'
  timeout 5m docker pull "$target"
  [[ "$(docker image inspect "$target" --format '{{.Architecture}} {{.Os}}')" == 'arm64 linux' ]] || die 'Arquitetura incorreta.'
  [[ "$(docker image inspect "$target" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')" == "$revision" ]] || die 'Revisão da imagem divergente.'
  [[ "$(docker image inspect "$target" --format '{{index .Config.Labels "org.opencontainers.image.source"}}')" == "https://github.com/$repo" ]] || die 'Origem da imagem divergente.'
  [[ "$(docker image inspect "$target" --format '{{.Config.User}}')" == node ]] || die 'Imagem não utiliza usuário node.'
  # Falha no backup impede a implantação. Sem restauração automática do banco.
  timeout 15m /usr/local/sbin/artdecor3d-backup backup
  timeout 15m /usr/local/sbin/artdecor3d-r2 send
  printf '%s\n%s\n' "$previous" "$target" > "$state/pending"
  sync -f "$state"
  if update_image "$target" && wait_probe "$target" && guard; then
    printf '%s\n' "$target" > "$state/current.tmp"
    mv -T "$state/current.tmp" "$state/current"
    rm -- "$state/pending"
    sync -f "$state"
    printf 'CD IMPLANTACAO OK: %s\n' "$target"
  else
    printf '%s\n' "$target" > "$state/failed"
    printf '%s\n' 'Falha na implantação. Verificando versão anterior.' >&2
    if [[ "$(current)" != "$previous" ]]; then
      update_image "$previous" || die 'Reversão falhou; intervenção manual necessária.'
    fi
    wait_probe "$previous" || die 'Versão anterior não saudável; intervenção manual necessária.'
    guard || die 'Configuração de segurança divergente após reversão.'
    rm -- "$state/pending"
    sync -f "$state"
    die 'CD: nova versão rejeitada; imagem anterior restaurada e validada.'
  fi
}
enable_timer(){
  [[ -s "$state/current" && ! -e "$state/pending" ]] || die 'Execute check antes de habilitar.'
  [[ -x /usr/local/sbin/artdecor3d-deploy ]] || die 'Script não instalado.'
  for unit in artdecor3d-deploy.service artdecor3d-deploy.timer; do
    [[ ! -e "/etc/systemd/system/$unit" ]] || die "Unidade já existe: $unit."
  done
  cat > /etc/systemd/system/artdecor3d-deploy.service <<'UNIT'
[Unit]
Description=Implantacao controlada ArtDecor 3D
Requires=docker.service
Wants=network-online.target
After=docker.service network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/artdecor3d-deploy check
TimeoutStartSec=80min
UMask=0077
Nice=10
UNIT
  cat > /etc/systemd/system/artdecor3d-deploy.timer <<'UNIT'
[Unit]
Description=Consultar versao ArtDecor aprovada a cada 15 minutos

[Timer]
OnBootSec=5min
OnUnitInactiveSec=15min
AccuracySec=1min

[Install]
WantedBy=timers.target
UNIT
  systemd-analyze verify /etc/systemd/system/artdecor3d-deploy.service /etc/systemd/system/artdecor3d-deploy.timer
  systemctl daemon-reload
  systemctl enable --now artdecor3d-deploy.timer
  systemctl list-timers --all artdecor3d-deploy.timer --no-pager
}
case "${1:-}" in
  diagnose)
    guard || die 'Configuracao de seguranca divergente.'
    manifest
    [[ "$(current)" == "$target" ]] || die 'Versao aprovada diferente da atual; diagnostico nao implanta.'
    probe "$target" || die 'Verificacao da aplicacao falhou.'
    printf '%s\n' 'DIAGNOSTICO CD OK: nenhuma alteracao no servico.'
    ;;
  check) check;;
  enable-timer) enable_timer;;
  *) die 'Uso: artdecor3d-deploy {diagnose|check|enable-timer}';;
esac
