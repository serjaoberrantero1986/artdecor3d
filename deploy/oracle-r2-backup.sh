#!/usr/bin/env bash
# Envio e recuperação de teste dos backups ArtDecor 3D no R2.
set -Eeuo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
base=/var/backups/artdecor3d
cfg=/etc/artdecor3d/backup
remote=artdecor-r2:artdecor3d-backups
rclone=/usr/local/lib/artdecor3d/rclone
die(){ printf '%s\n' "$*" >&2; exit 1; }
[[ $EUID == 0 ]] || die 'Execute com sudo -n.'
[[ "$(stat -c '%u:%g:%a' "$base")" == 0:0:700 ]] || die 'Diretório de backup incorreto.'
[[ "$(stat -c '%u:%g:%a' "$cfg")" == 0:0:700 ]] || die 'Diretório de configuração incorreto.'
[[ "$(stat -c '%u:%g:%a' "$cfg/rclone.conf")" == 0:0:600 ]] || die 'Permissões Rclone incorretas.'
[[ -x "$rclone" ]] || die 'Rclone dedicado indisponível.'
exec 9>"$base/.lock"
flock -n 9 || die 'Outra operação de backup em execução.'
tmp="$(mktemp -d "$base/.r2-work.XXXXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
rc(){ "$rclone" --config "$cfg/rclone.conf" --contimeout 15s --timeout 2m --retries 3 "$@"; }
b="$(find "$base" -mindepth 1 -maxdepth 1 -type d -regextype posix-extended -regex '.*/backup-[0-9]{8}T[0-9]{6}Z' -printf '%f\n' | LC_ALL=C sort | tail -n 1)"
[[ "$b" =~ ^backup-[0-9]{8}T[0-9]{6}Z$ ]] || die 'Nenhum backup concluído.'
src="$base/$b"
obj="$b.tar.age"
cipher="$src/$obj"
check_local(){
  (cd "$src"; sha256sum -c SHA256SUMS)
}
send(){
  check_local
  recipient="$(cat "$cfg/recipient.txt")"
  [[ "$recipient" =~ ^age1[0-9a-z]{58}$ ]] || die 'Chave pública inválida.'
  # Preserva o mesmo ciphertext para permitir repetição segura sem sobrescrever objetos.
  if [[ ! -e "$cipher" ]]; then
    tar -C "$src" -cf - artdecor3d.dump toc.txt metadata.txt SHA256SUMS |
      age -r "$recipient" -o "$tmp/$obj"
    [[ -s "$tmp/$obj" ]] || die 'Criptografia falhou.'
    sync -f "$tmp/$obj"
    mv -T -- "$tmp/$obj" "$cipher"
    sync -f "$src"
  fi
  [[ -f "$cipher" && ! -L "$cipher" && -s "$cipher" ]] || die 'Arquivo criptografado inválido.'
  bytes="$(stat -c %s "$cipher")"
  used="$(rc size "$remote" --json | python3 -c 'import json,sys; print(int(json.load(sys.stdin)["bytes"]))')"
  [[ "$used" =~ ^[0-9]+$ && "$bytes" =~ ^[0-9]+$ ]] || die 'Não foi possível medir uso.'
  (( used + bytes <= 8000000000 )) || die 'Limite preventivo de 8 GB no bucket atingido. Verifique consumo.'
  rc copyto --immutable "$cipher" "$remote/$obj"
  localsha="$(sha256sum "$cipher" | cut -d' ' -f1)"
  remotesh="$(rc cat "$remote/$obj" | sha256sum | cut -d' ' -f1)"
  [[ "$localsha" == "$remotesh" ]] || die 'Checksum remoto divergente.'
  printf 'R2 UPLOAD OK: %s (%s bytes)\nSHA-256 remoto: OK\n' "$obj" "$bytes"
}
test_recovery(){
  [[ -t 0 ]] || die 'Execute no terminal interativo.'
  check_local
  [[ -s "$cipher" ]] || die 'Execute send primeiro.'
  rc copyto "$remote/$obj" "$tmp/$obj"
  cmp -s "$cipher" "$tmp/$obj" || die 'Arquivo remoto divergente.'
  printf '%s\n' 'Download R2 e integridade do arquivo criptografado: OK'
  # Pede a chave guardada fora da Oracle; não usa a cópia local.
  python3 -c '
import getpass, re, sys
key=getpass.getpass("Cole a chave AGE-SECRET-KEY guardada fora da Oracle: ").strip()
if not re.fullmatch(r"AGE-SECRET-KEY-1[0-9A-Z]{58}",key):
    sys.exit("Formato de chave inválido.")
with open(sys.argv[1],"x") as f:
    f.write(key+"\n")
' "$tmp/recovery.agekey"
  [[ "$(age-keygen -y "$tmp/recovery.agekey")" == "$(cat "$cfg/recipient.txt")" ]] || die 'Chave não corresponde ao destinatário.'
  age -d -i "$tmp/recovery.agekey" -o "$tmp/recovered.tar" "$tmp/$obj"
  for name in artdecor3d.dump toc.txt metadata.txt SHA256SUMS; do
    tar -xOf "$tmp/recovered.tar" "$name" | cmp -s - "$src/$name" || die "Conteúdo recuperado divergente: $name"
    printf '%s: OK\n' "$name"
  done
  printf '%s\n' "$b" > "$cfg/.r2-recovery-verified"
  printf 'RECUPERACAO R2 OK: %s\n' "$obj"
}
daily(){
  export LC_ALL=C
  stamp="${b#backup-}"
  iso="${stamp:0:4}-${stamp:4:2}-${stamp:6:2}T${stamp:9:2}:${stamp:11:2}:${stamp:13:2}Z"
  [[ "$(TZ=America/Sao_Paulo date -d "$iso" +%F)" == "$(TZ=America/Sao_Paulo date +%F)" ]] || die 'Nenhum backup local do dia; envio e limpeza suspensos.'
  [[ "$(date -d "$iso" +%s)" -le "$(date +%s)" ]] || die 'Data do backup no futuro.'
  send
  # Só remove objetos de formato conhecido, após validar a cópia nova.
  # Não usa sync, purge, delete recursivo nem altera outros buckets.
  cutoff="backup-$(date -u -d '30 days ago' +%Y%m%dT%H%M%SZ).tar.age"
  rc lsf --files-only --max-depth 1 "$remote" > "$tmp/objects.txt"
  grep -Fxq "$obj" "$tmp/objects.txt" || die 'Cópia atual não aparece na listagem; limpeza suspensa.'
  while IFS= read -r old; do
    [[ "$old" =~ ^backup-[0-9]{8}T[0-9]{6}Z\.tar\.age$ ]] || continue
    [[ "$old" != "$obj" && "$old" < "$cutoff" && "$old" < "$obj" ]] || continue
    rc deletefile "$remote/$old"
    printf 'Retencao: removido %s\n' "$old"
  done < "$tmp/objects.txt"
  printf '%s\n' "$b" > "$cfg/.r2-daily-verified"
  printf 'R2 DIARIO OK: %s\n' "$obj"
}
enable_timer(){
  [[ -s "$cfg/.r2-recovery-verified" ]] || die 'Teste a recuperação externa primeiro.'
  [[ -x /usr/local/sbin/artdecor3d-r2 ]] || die 'Instale o script.'
  systemd-analyze calendar '*-*-* 03:30:00 America/Sao_Paulo'
  for unit in artdecor3d-r2.service artdecor3d-r2.timer; do
    [[ ! -e "/etc/systemd/system/$unit" ]] || die "Unidade já existe: $unit. Não sobrescrever."
  done
  cat > /etc/systemd/system/artdecor3d-r2.service <<'UNIT'
[Unit]
Description=Backup externo criptografado ArtDecor 3D
Wants=network-online.target
After=network-online.target artdecor3d-backup.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/artdecor3d-r2 daily
TimeoutStartSec=30min
Nice=10
UMask=0077
UNIT
  cat > /etc/systemd/system/artdecor3d-r2.timer <<'UNIT'
[Unit]
Description=Envio diario ArtDecor 3D R2 as 03h30 Sao Paulo

[Timer]
OnCalendar=*-*-* 03:30:00 America/Sao_Paulo
Persistent=true
AccuracySec=1min

[Install]
WantedBy=timers.target
UNIT
  systemd-analyze verify /etc/systemd/system/artdecor3d-r2.service /etc/systemd/system/artdecor3d-r2.timer
  systemctl daemon-reload
  systemctl enable --now artdecor3d-r2.timer
  systemctl list-timers --all artdecor3d-r2.timer artdecor3d-backup.timer --no-pager
}
case "${1:-}" in
  send) send;;
  daily) daily;;
  enable-timer) enable_timer;;
  recovery-test) test_recovery;;
  *) die 'Uso: artdecor3d-r2 {send|recovery-test|daily|enable-timer}';;
esac
