#!/usr/bin/env bash
# Cria exclusivamente a primeira conta administrativa no banco ArtDecor Oracle.
set -euo pipefail
umask 077
die(){ printf '%s\n' "$*" >&2; exit 1; }
[[ -t 0 ]] || die 'Execute em um terminal interativo.'
[[ "$(git -C /opt/artdecor3d rev-parse HEAD)" == e94e15fe6fe90298c75b022fccfb36f9ce9129c7 ]] || die 'Versão base divergente.'
git -C /opt/artdecor3d diff --quiet HEAD -- lib/server/security.mjs || die 'Módulo de segurança modificado.'
[[ "$(sudo docker service inspect artdecor3d_db --format '{{index .Spec.Labels "com.docker.stack.namespace"}}')" == artdecor3d ]] || die 'Stack incorreta.'
cid="$(sudo docker ps -q --filter label=com.docker.swarm.service.name=artdecor3d_db --filter status=running)"
[[ "$cid" =~ ^[a-f0-9]{12,64}$ ]] || die 'Esperado um contêiner ArtDecor.'
[[ "$(sudo docker inspect "$cid" --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}')" == artdecor3d_pgdata ]] || die 'Volume incorreto.'
check="$(sudo docker exec "$cid" psql -X -At -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d -c "SELECT current_database()||':'||current_user||':'||(SELECT count(*) FROM ad_schema_migrations)||':'||(SELECT count(*) FROM ad_users)")"
[[ "$check" == artdecor3d:artdecor_owner:12:0 ]] || die 'Banco divergente ou já possui contas; não repetir.'
image='ghcr.io/serjaoberrantero1986/artdecor3d@sha256:62c315d8d37b9ec34008d993c90829bc4d869fac9c52619f07dc1087edc8c296'
sudo docker image inspect "$image" >/dev/null
read -r -p 'E-mail da conta administrativa: ' email
read -r -s -p 'Senha exclusiva (mínimo 15 caracteres): ' password
printf '\n'
read -r -s -p 'Repita a senha: ' confirmation
printf '\n'
[[ "$password" == "$confirmation" ]] || die 'Senhas diferentes; nenhuma conta criada.'
unset confirmation
# Senha entra somente pelo stdin do Node. Não vai ao argv, ambiente ou disco.
sql="$(
  printf '%s\n%s' "$email" "$password" |
  sudo docker run --rm -i --pull=never --network none --read-only --cap-drop ALL --security-opt no-new-privileges --memory 512m --cpus 0.5 \
    --mount type=bind,source=/opt/artdecor3d/lib/server/security.mjs,target=/tmp/security.mjs,readonly \
    --entrypoint node "$image" --input-type=module -e '
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { emailOf, validEmail, validPassword, hashPassword } from "/tmp/security.mjs";
const input=readFileSync(0,"utf8"), pos=input.indexOf("\n");
const email=emailOf(input.slice(0,pos)), password=input.slice(pos+1);
if(pos<0 || !validEmail(email) || email.includes("\u0000") || !validPassword(password)){console.error("E-mail ou senha inválidos.");process.exit(1);}
const hex=s=>Buffer.from(s,"utf8").toString("hex");
const val=s=>"convert_from(decode("+String.fromCharCode(39)+hex(s)+String.fromCharCode(39)+", "+String.fromCharCode(39)+"hex"+String.fromCharCode(39)+"), "+String.fromCharCode(39)+"UTF8"+String.fromCharCode(39)+")";
const id=randomUUID();
const q=String.fromCharCode(39);
const hash=await hashPassword(password);
console.log("SET LOCAL log_statement = "+q+"none"+q+"; SET LOCAL log_min_error_statement = "+q+"panic"+q+";");
console.log("LOCK TABLE ad_users IN SHARE ROW EXCLUSIVE MODE;");
console.log("DO $$ BEGIN IF current_database() <> "+q+"artdecor3d"+q+" OR current_user <> "+q+"artdecor_owner"+q+" OR (SELECT count(*) FROM ad_schema_migrations) <> 12 OR EXISTS (SELECT 1 FROM ad_users) THEN RAISE EXCEPTION "+q+"Banco incorreto ou conta existente"+q+"; END IF; END $$;");
console.log("WITH created AS (INSERT INTO ad_users(id,email,name,password_hash,role) VALUES ("+val(id)+"::uuid,"+val(email)+","+val("Administrador ArtDecor 3D")+","+val(hash)+","+q+"admin"+q+") RETURNING id) INSERT INTO ad_audit(actor_id,event,details) SELECT id,"+q+"account.created.oracle"+q+",jsonb_build_object("+q+"role"+q+","+q+"admin"+q+") FROM created;");
'
)"
unset password email
[[ -n "$sql" ]] || die 'Falha na preparação da conta.'
# Não reproduzir SQL em mensagens de erro, pois contém o hash de senha.
if ! printf '%s\n' "$sql" | sudo docker exec -i "$cid" psql -X -q -v ON_ERROR_STOP=1 --single-transaction -U artdecor_owner -d artdecor3d --file=- >/dev/null 2>&1; then
  unset sql
  die 'Falha na gravação. Não repita antes de verificar o estado da conta.'
fi
unset sql
sudo docker exec "$cid" psql -X -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d -c "SELECT role, count(*) AS contas FROM ad_users GROUP BY role"
printf '%s\n' 'Conta administrativa criada. Nenhuma aplicação foi publicada.'
