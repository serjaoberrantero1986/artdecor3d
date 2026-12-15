#!/usr/bin/env bash
# Habilita somente o roteamento HTTPS da ArtDecor, com BasicAuth na origem.
set -euo pipefail
die(){ printf '%s\n' "$*" >&2; exit 1; }
[[ -t 0 ]] || die 'Execute no terminal interativo.'
service=artdecor3d_app
[[ "$(sudo -n whoami)" == root ]] || die 'Acesso administrativo indisponível.'
[[ "$(sudo -n docker service inspect "$service" --format '{{index .Spec.Labels "com.docker.stack.namespace"}}')" == artdecor3d ]] || die 'Stack incorreta.'
[[ "$(sudo -n docker service inspect "$service" --format '{{index .Spec.Labels "traefik.enable"}}')" == false ]] || die 'Roteamento já alterado; não repetir.'
ports="$(sudo -n docker service inspect "$service" --format '{{json .Endpoint.Ports}}')"
[[ "$ports" == null || "$ports" == '[]' ]] || die 'Aplicação com portas publicadas.'
[[ "$(sudo -n docker network inspect EducaProNet --format '{{.Driver}} {{.Scope}}')" == 'overlay swarm' ]] || die 'Rede proxy incorreta.'
netid="$(sudo -n docker network inspect EducaProNet --format '{{.Id}}')"
sudo -n docker service inspect traefik_traefik --format '{{range .Spec.TaskTemplate.Networks}}{{println .Target}}{{end}}' | grep -Fxq "$netid" || die 'Traefik não conectado à rede proxy.'
# Não instalar pacotes: usa crypt da distribuição Ubuntu 22.04.
hash="$(python3 -W ignore::DeprecationWarning -c '
import crypt, getpass, sys, re
if crypt.METHOD_BLOWFISH not in crypt.methods: sys.exit("bcrypt indisponível.")
p=getpass.getpass("Senha de acesso externo (20 a 72 bytes, ASCII): ")
if not (20 <= len(p) <= 72 and p.isascii() and all(33 <= ord(c) <= 126 for c in p)): sys.exit("Senha inválida: use 20 a 72 caracteres ASCII sem espaços.")
if p != getpass.getpass("Confirme a senha de acesso externo: "): sys.exit("Senhas diferentes.")
h=crypt.crypt(p,crypt.mksalt(crypt.METHOD_BLOWFISH, rounds=4096))
if not h or not re.fullmatch(r"\$2[aby]\$12\$[./A-Za-z0-9]{53}",h): sys.exit("Não foi possível gerar bcrypt.")
print(h)
')"
[[ -n "$hash" ]] || die 'Hash vazio.'
sudo -n docker service update --detach=false \
  --network-add EducaProNet \
  --label-add 'traefik.enable=true' \
  --label-add 'traefik.swarm.network=EducaProNet' \
  --label-add 'traefik.http.routers.artdecor-preview.rule=Host(`artdecor.educapro.site`)' \
  --label-add 'traefik.http.routers.artdecor-preview.entrypoints=websecure' \
  --label-add 'traefik.http.routers.artdecor-preview.tls=true' \
  --label-add 'traefik.http.routers.artdecor-preview.tls.certresolver=letsencryptresolver' \
  --label-add 'traefik.http.routers.artdecor-preview.service=artdecor-preview' \
  --label-add 'traefik.http.routers.artdecor-preview.middlewares=artdecor-preview-headers,artdecor-preview-auth' \
  --label-add 'traefik.http.services.artdecor-preview.loadbalancer.server.port=3000' \
  --label-add "traefik.http.middlewares.artdecor-preview-auth.basicauth.users=preview:$hash" \
  --label-add 'traefik.http.middlewares.artdecor-preview-auth.basicauth.removeheader=true' \
  --label-add 'traefik.http.middlewares.artdecor-preview-auth.basicauth.realm=ArtDecor Homologacao' \
  --label-add 'traefik.http.middlewares.artdecor-preview-headers.headers.customresponseheaders.Cache-Control=private, no-store' \
  --label-add 'traefik.http.middlewares.artdecor-preview-headers.headers.customresponseheaders.X-Robots-Tag=noindex, nofollow, noarchive' \
  --update-failure-action rollback \
  "$service"
unset hash
printf '%s\n' 'Roteamento configurado. Valide TLS e HTTP 401 sem credenciais antes de acessar.'
