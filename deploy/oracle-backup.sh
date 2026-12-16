#!/usr/bin/env bash
# Backup lógico e teste de recuperação exclusivos da ArtDecor 3D.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
base=/var/backups/artdecor3d
db=artdecor3d
service=artdecor3d_db
die(){ printf '%s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die 'Execute com sudo -n.'
[[ ! -L "$base" ]] || die 'Diretório de backup é link simbólico.'
install -d -m 0700 -o root -g root "$base"
[[ "$(stat -c '%u:%g:%a' "$base")" == 0:0:700 ]] || die 'Permissões do backup incorretas.'
exec 9>"$base/.lock"
flock -n 9 || die 'Outra operação de backup está em execução.'
tmp=''
testid=''
cleanup(){
  if [[ -n "$testid" ]]; then
    docker stop -t 10 "$testid" >/dev/null 2>&1 || true
  fi
  if [[ -n "$tmp" && -d "$tmp" ]]; then rm -rf -- "$tmp"; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
source_db(){
  [[ "$(docker service inspect "$service" --format '{{index .Spec.Labels "com.docker.stack.namespace"}}')" == artdecor3d ]] || die 'Stack incorreta.'
  cid="$(docker ps -q --filter label=com.docker.swarm.service.name="$service" --filter status=running)"
  [[ "$cid" =~ ^[a-f0-9]{12,64}$ ]] || die 'Esperado exatamente um contêiner ArtDecor.'
  [[ "$(docker inspect "$cid" --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}')" == artdecor3d_pgdata ]] || die 'Volume incorreto.'
  [[ "$(docker exec "$cid" psql -X -At -w -v ON_ERROR_STOP=1 -U artdecor_owner -d "$db" -c "SELECT current_database()||':'||current_user")" == artdecor3d:artdecor_owner ]] || die 'Banco incorreto.'
}
latest(){
  find "$base" -mindepth 1 -maxdepth 1 -type d -name 'backup-????????T??????Z' -printf '%f\n' | LC_ALL=C sort | tail -n 1
}
backup(){
  source_db
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  final="$base/backup-$stamp"
  [[ ! -e "$final" ]] || die 'Backup com mesmo horário já existe.'
  tmp="$(mktemp -d "$base/.partial.XXXXXXXX")"
  docker exec "$cid" pg_dump -w -U artdecor_owner -d "$db" --format=custom --compress=6 --lock-wait-timeout=10s > "$tmp/artdecor3d.dump"
  [[ -s "$tmp/artdecor3d.dump" ]] || die 'Arquivo vazio.'
  docker exec -i "$cid" pg_restore --list < "$tmp/artdecor3d.dump" > "$tmp/toc.txt"
  # Percorre também o conteúdo dos dados, não apenas o índice.
  docker exec -i "$cid" pg_restore --exit-on-error --file=/dev/null < "$tmp/artdecor3d.dump"
  {
    printf 'created_utc=%s\ndatabase=artdecor3d\n' "$stamp"
    printf 'app_image='
    docker service inspect artdecor3d_app --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}'
    printf 'db_image='
    docker service inspect "$service" --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}'
  } > "$tmp/metadata.txt"
  (cd "$tmp"; sha256sum artdecor3d.dump toc.txt metadata.txt > SHA256SUMS; sha256sum -c SHA256SUMS)
  sync -f "$tmp"
  mv -T -- "$tmp" "$final"
  tmp=''
  sync -f "$base"
  printf 'BACKUP OK: %s\n' "$final"
  du -h "$final/artdecor3d.dump"
  # Retenção exclusivamente de diretórios concluídos, depois de um novo backup válido.
  find "$base" -mindepth 1 -maxdepth 1 -type d -regextype posix-extended \
    -regex '.*/backup-[0-9]{8}T[0-9]{6}Z' -mtime +29 -exec rm -rf -- {} +
}
restore_test(){
  b="$(latest)"
  [[ "$b" =~ ^backup-[0-9]{8}T[0-9]{6}Z$ ]] || die 'Nenhum backup concluído.'
  archive="$base/$b"
  (cd "$archive"; sha256sum -c SHA256SUMS)
  # Contêiner descartável, sem rede, portas ou montagem de volumes de produção.
  # O volume anônimo do PostgreSQL é removido por --rm.
  image='postgres:17.12-bookworm'
  docker image inspect "$image" >/dev/null
  testid="$(docker run --detach --rm --pull=never --network none --memory 1024m --cpus 0.5 \
    --label artdecor3d.purpose=restore-test \
    -e POSTGRES_DB=artdecor3d_restore_test -e POSTGRES_USER=artdecor_owner \
    -e POSTGRES_HOST_AUTH_METHOD=trust "$image")"
  [[ "$testid" =~ ^[a-f0-9]{64}$ ]] || die 'Contêiner de teste inválido.'
  for ((i=0;i<60;i++)); do
    if docker exec "$testid" pg_isready -h 127.0.0.1 -U artdecor_owner -d artdecor3d_restore_test >/dev/null 2>&1; then break; fi
    sleep 2
  done
  docker exec "$testid" pg_isready -h 127.0.0.1 -U artdecor_owner -d artdecor3d_restore_test
  docker exec "$testid" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_restore_test \
    -c 'CREATE ROLE artdecor_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;'
  # Mantém proprietários e GRANTs do arquivo. Não cria nem altera banco de produção.
  tmp="$(mktemp -d "$base/.restore.XXXXXXXX")"
  if ! docker exec -i "$testid" pg_restore -w --exit-on-error --single-transaction -U artdecor_owner -d artdecor3d_restore_test < "$archive/artdecor3d.dump" > "$tmp/restore.log" 2>&1; then
    die 'Falha na restauração de teste. Nenhum dado de produção foi alterado.'
  fi
  docker exec "$testid" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_restore_test \
    -c "SELECT count(*) AS migracoes FROM ad_schema_migrations" \
    -c "SELECT count(*) AS produtos FROM ad_products" \
    -c "SELECT count(*) AS administradores FROM ad_users WHERE role='admin'" \
    -c "SELECT has_table_privilege('artdecor_app','ad_products','SELECT') AS leitura_catalogo"
  result="$(docker exec "$testid" psql -X -At -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_restore_test -c "SELECT (SELECT count(*) FROM ad_schema_migrations)>=12 AND has_table_privilege('artdecor_app','ad_products','SELECT')")"
  [[ "$result" == t ]] || die 'Validação estrutural não passou.'
  docker stop -t 10 "$testid" >/dev/null
  testid=''
  printf '%s\n' "$b" > "$base/.restore-verified"
  printf 'RESTAURACAO ISOLADA OK: %s\n' "$b"
}
enable_timer(){
  [[ -s "$base/.restore-verified" ]] || die 'Realize primeiro o teste de restauração.'
  [[ "$(cat "$base/.restore-verified")" == "$(latest)" ]] || die 'Teste o backup mais recente antes de habilitar.'
  [[ -x /usr/local/sbin/artdecor3d-backup ]] || die 'Instale o script em /usr/local/sbin.'
  systemd-analyze calendar '*-*-* 03:00:00 America/Sao_Paulo'
  for unit in artdecor3d-backup.service artdecor3d-backup.timer; do
    [[ ! -e "/etc/systemd/system/$unit" ]] || die "Unidade já existe: $unit. Não sobrescrever."
  done
  cat > /etc/systemd/system/artdecor3d-backup.service <<'UNIT'
[Unit]
Description=Backup logico exclusivo ArtDecor 3D
After=docker.service
Requires=docker.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/artdecor3d-backup backup
TimeoutStartSec=30min
Nice=10
UMask=0077
UNIT
  cat > /etc/systemd/system/artdecor3d-backup.timer <<'UNIT'
[Unit]
Description=Backup diario ArtDecor 3D as 03h Sao Paulo

[Timer]
OnCalendar=*-*-* 03:00:00 America/Sao_Paulo
Persistent=true
AccuracySec=1min

[Install]
WantedBy=timers.target
UNIT
  systemd-analyze verify /etc/systemd/system/artdecor3d-backup.service /etc/systemd/system/artdecor3d-backup.timer
  systemctl daemon-reload
  systemctl enable --now artdecor3d-backup.timer
  systemctl list-timers --all artdecor3d-backup.timer --no-pager
}
case "${1:-}" in
  backup) backup;;
  restore-test) restore_test;;
  enable-timer) enable_timer;;
  *) die 'Uso: artdecor3d-backup {backup|restore-test|enable-timer}';;
esac
