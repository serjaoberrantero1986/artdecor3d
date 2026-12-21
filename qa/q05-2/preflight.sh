#!/bin/sh
set -eu
[ "$#" -eq 0 ] || { printf '%s\n' 'BLOCKED: argumentos não permitidos'; exit 2; }
# Não consulta Docker, rede ou infraestrutura. Não remove variáveis para mascarar rejeições.
HERE=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd -P)
exec /usr/bin/python3 -I -B "$HERE/preflight.py"
