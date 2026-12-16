# ArtDecor 3D — Plano de recuperação de desastres (DR)

**Revisão:** 2026-12-16 | **Estado:** runbook proposto, baseado nos componentes implantados e evidências operacionais disponíveis. Aprovação humana e ensaio integral em servidor substituto ainda necessários.

Este documento é público. Não incluir senhas, tokens, chaves privadas AGE/SSH, hashes de autenticação, dumps, arquivos de configuração com credenciais, endereços privados, IDs da conta OCI/Cloudflare ou dados pessoais. Identificadores de recursos e nomes de roles aqui já constam dos scripts públicos. O plano cobre exclusivamente ArtDecor 3D; não é um plano de recuperação de toda a Oracle compartilhada.

## 1. Inventário e fontes de verdade

| Componente | Configuração conhecida |
|---|---|
| Oracle | Ubuntu 22.04.5 LTS, ARM64/aarch64; Docker Swarm; um manager conhecido. Verificar inventário real e capacidade antes de agir. |
| Aplicação | Serviço artdecor3d_app, stack artdecor3d, Node 22, porta interna 3000, uma réplica, imagem GHCR por digest, usuário node. Sem portas publicadas ou volumes da aplicação. |
| Banco | artdecor3d_db, PostgreSQL 17.12-bookworm (confirmar imagem/digest efetivo), banco artdecor3d, role proprietária artdecor_owner, role artdecor_app sem poderes administrativos. Volume artdecor3d_pgdata em /var/lib/postgresql/data. |
| Redes | artdecor3d_internal (overlay interna, app+db); EducaProNet (overlay de proxy compartilhada, app+Traefik). Banco somente na interna. |
| Secrets | artdecor3d_db_owner_password; artdecor3d_app_database_url montado como /run/secrets/database_url, UID/GID 1000, modo 0400. |
| Acesso | https://artdecor.educapro.site; cadastro público desativado, BasicAuth de homologação e autenticação administrativa separada; TLS na origem, Cloudflare Full (strict) específico do domínio. |
| Backup local | /var/backups/artdecor3d, root:root 0700, arquivos artdecor3d.dump, toc.txt, metadata.txt, SHA256SUMS. |
| Backup externo | Bucket privado artdecor3d-backups, remoto Rclone artdecor-r2, objetos backup-AAAAMMDDTHHMMSSZ.tar.age; Standard; configuração /etc/artdecor3d/backup/rclone.conf 0600; recipient.txt contém a chave pública. |
| Código | GitHub serjaoberrantero1986/artdecor3d; desenvolvimento deploy/oracle-v0.8.6; promoção deploy/oracle-approved; manifesto deploy/oracle-release.json. |
| Estado CD | /var/lib/artdecor3d-deploy, root:root 0700; current, pending, failed e lock. |
| Rotinas | /usr/local/sbin/artdecor3d-backup, artdecor3d-r2, artdecor3d-deploy, artdecor3d-rollback-isolated; systemd timers próprios. |

Referência imutável do código operacional analisado: [9d2cfe955f0fba79325f5741d3bfec087d2407d3](https://github.com/serjaoberrantero1986/artdecor3d/tree/9d2cfe955f0fba79325f5741d3bfec087d2407d3/deploy). Scripts: [backup](../deploy/oracle-backup.sh), [R2](../deploy/oracle-r2-backup.sh), [CD](../deploy/oracle-cd.sh), [app privada](../deploy/stack-app-private.yml), [proxy de homologação](../deploy/oracle-enable-preview.sh), [rollback isolado](../deploy/oracle-rollback-isolated.sh). Os arquivos históricos de bootstrap e primeiro administrador **não são ferramentas de restauração de dados**. O stack-app-private.yml histórico fixa uma imagem antiga e um hostname específico: nunca implantá-lo sem ajustar e revisar uma cópia. stack.example.yml não é um manifesto pronto.

Versão aprovada em 16/12/2026 (confirmada na branch de promoção):
- revisão f812f0e88911f3dca979f71fac6429a4606b1226
- imagem ghcr.io/serjaoberrantero1986/artdecor3d@sha256:debc95c4bb2c871626c87fceb384150b30ae9149bc880576ed4878ecde87f61c
- versão de teste anterior: revisão 12f27bbf62abe5423aa1073ccc5958262bab0647, digest sha256:1a4ef41dd618270dfcd446450b8c1bbfc6a7ac3d87e5f7c4fcec88221ae4492e.

Em incidente futuro, não assumir esses digests como atuais. Consultar manifesto, metadata do backup, histórico de PRs e CI, e compatibilidade de schema.

## 2. Responsabilidade, objetivos e limites

O responsável pela infraestrutura autoriza mudança de produção, seleciona ponto de recuperação, guarda credenciais, confirma resultados e aprova reabertura. O operador registra hora UTC, serviço afetado, sintomas, último backup íntegro, comandos sem segredos, resultados e mudanças de configuração. Em incidente de segurança, preservar evidências antes de apagar recursos; avaliar obrigações legais e de notificação conforme dados afetados.

| Objetivo | Meta proposta, não SLA |
|---|---|
| RPO (perda máxima de dados desejada) | Até 24h em rotina saudável de backup diário; cópia externa normalmente 30 min depois. Pode exceder 24h por atraso, falha, perda antes de envio ou ausência de cópia utilizável. Calcular pela hora UTC do dump escolhido, não pela hora de download. |
| RTO rollback de app | Meta inicial 15 min após decisão, considerando autorização, backups, fila e convergência; ciclo automático pode acrescentar até cerca de 15 min ou mais. Não há garantia. |
| RTO perda total | Meta inicial 4–8h após disponibilidade de instância ARM64, credenciais e acesso aos artefatos; não medido, depende de provisionamento, volume, DNS e testes. |

Não há replicação contínua, PITR/WAL arquivado nem garantia de zero perda de dados. O dump lógico não inclui roles globais/senhas, secrets Swarm, sistema operacional, configuração Cloudflare/Traefik, estado systemd ou configuração dos outros projetos. Fotos e registros armazenados no PostgreSQL estão no dump; arquivos estáticos empacotados vêm da imagem. Sessões do backup podem voltar: invalidar sessões antigas se houver risco de segurança, por procedimento exclusivo aprovado, antes de expor a aplicação.

## 3. Primeira resposta (servidor existente)

Comandos de leitura; não imprimir inspect completo de secrets, serviços ou configuração Rclone. Não colar logs com dados pessoais. Executar cada bloco separadamente. Em blocos de recuperação que alteram recursos, usar um shell bash dedicado com set -euo pipefail (falha interrompe a sessão); não continuar após erro.

```bash
sudo -n docker service ls --format 'table {{.Name}}\t{{.Replicas}}'
sudo -n docker service inspect artdecor3d_app --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}'
sudo -n docker service inspect artdecor3d_app --format '{{json .UpdateStatus}}'
sudo -n systemctl list-timers --all 'artdecor3d-*' --no-pager
sudo -n systemctl show artdecor3d-deploy.service -p ActiveState -p SubState -p Result
sudo -n journalctl -u artdecor3d-deploy.service -n 100 --no-pager | grep -vE 'verify: Waiting|overall progress'
```

Se há instabilidade ou suspeita de mudança, com autorização suspender **somente** o timer de CD:

```bash
sudo -n systemctl stop artdecor3d-deploy.timer
sudo -n systemctl show artdecor3d-deploy.service -p ActiveState -p SubState -p Result
```

Parar o timer não cancela uma execução em andamento. Não matar o processo, editar pending ou forçar uma segunda atualização. Se houver implantação ativa, observar logs/UpdateStatus e escalar se necessário. Em ataque ativo, isolamento do host/rota ou suspensão de escrita é decisão do responsável, com avaliação de impacto aos demais projetos. Se o banco estiver comprometido, não executar backups/retention automaticamente sobre evidências sem decidir preservação; parar apenas os timers artdecor3d-backup.timer e artdecor3d-r2.timer quando autorizado.

Proibições no host compartilhado: docker system/volume/network prune, docker stack rm artdecor3d como atalho de recuperação, docker swarm leave/init, docker stack deploy --prune, reinício do Docker, upgrade do Ubuntu, alteração global DNS/TLS/firewall/Traefik ou apagar volumes/roles de produção. Nunca usar o PostgreSQL de outro projeto como destino. Mudança inevitável de infraestrutura compartilhada exige plano independente aprovado.

## 4. Backup normal e escolha do ponto de recuperação

- Local: 03:00 America/Sao_Paulo, Persistent=true, pg_dump custom compress 6, verificações de TOC, leitura do conteúdo e SHA-256. Retenção aproximada 30 dias (mtime); limpeza após novo backup válido.
- R2: 03:30 America/Sao_Paulo, Persistent=true, somente backup local do dia. AGE cifra tar com chave pública; copyto --immutable, comparação SHA-256 do objeto baixado; retenção de objetos conhecidos com mais de 30 dias após novo envio válido. Limite preventivo de 8 GB no bucket, não teto de cobrança, nem proteção contra exclusão pelo token. O CD faz backup local e envio externo antes de trocar imagem. Falha impede promoção.
- Manter chave privada offline em duas cópias protegidas e separadas. Confirmar que a cópia da Oracle foi removida sem revelar conteúdo.
- Em corrupção, escolher backup comprovadamente anterior ao início do incidente; o mais recente nem sempre é seguro. Confirmar hora UTC, metadados, checksum, integridade estrutural e compatibilidade. Preservar o backup selecionado fora da retenção automática, em armazenamento protegido.

```bash
sudo -n journalctl -u artdecor3d-backup.service -u artdecor3d-r2.service --since today --no-pager
sudo -n find /var/backups/artdecor3d -maxdepth 1 -type d -name 'backup-*' -printf '%f\n'
sudo -n test ! -e /etc/artdecor3d/backup/recovery.agekey && echo 'CHAVE PRIVADA LOCAL AUSENTE'
```

Operações manuais normais, somente quando autorizadas e não concorrentes com CD/timers:
```bash
sudo -n /usr/local/sbin/artdecor3d-backup backup
sudo -n /usr/local/sbin/artdecor3d-backup restore-test
sudo -n /usr/local/sbin/artdecor3d-r2 send
sudo -n /usr/local/sbin/artdecor3d-r2 recovery-test
```

restore-test usa último backup local, PostgreSQL descartável sem rede, sem volumes de produção, cria artdecor_app NOLOGIN e restaura mantendo ACLs. recovery-test baixa o objeto remoto correspondente ao último backup local, usa chave digitada sem eco e compara arquivos com a cópia local. **Não serve sozinho para perda total**, pois exige a cópia original. O fluxo independente abaixo é necessário.

## 5. Recuperação externa independente da Oracle antiga

Executar em **máquina de recuperação confiável**, preferencialmente nova e isolada, disco criptografado, com espaço para ciphertext, tar, dump e banco restaurado. Não baixar dados em celular ou computador público. Obter age/age-keygen e Rclone de origem oficial com assinatura/checksum conferidos; a instalação existente usa Rclone dedicado v1.76.1. Não atualizar pacotes no host compartilhado como parte deste ensaio.

Na Cloudflare, confirmar conta e bucket corretos. Emitir token S3 Object Read Only restrito ao bucket para resgate (o token de rotina requer leitura/escrita, incluindo deleção). Configurar remoto artdecor-r2 via rclone config, tipo S3, provider Cloudflare, endpoint da conta R2, região auto, credenciais fornecidas interativamente; não usar argv, GitHub ou chat. Bucket não precisa ser público. Proteger o arquivo rclone.conf 0600. Revogar token temporário ao terminar.

Bloco de recuperação em shell bash dedicado do operador nessa máquina, não no servidor antigo; ativar set -euo pipefail antes dos comandos e interromper em qualquer erro. Substituir o nome de objeto pelo escolhido na listagem:

```bash
set -euo pipefail
umask 077
WORK="$(mktemp -d "$HOME/artdecor-recovery.XXXXXXXX")"
CFG="$WORK/rclone.conf"
rclone --config "$CFG" config
chmod 600 "$CFG"
rclone --config "$CFG" lsf --files-only --max-depth 1 artdecor-r2:artdecor3d-backups
```

```bash
# Substituir somente pelo nome exato escolhido.
OBJ='backup-AAAAMMDDTHHMMSSZ.tar.age'
[[ "$OBJ" =~ ^backup-[0-9]{8}T[0-9]{6}Z\.tar\.age$ ]] || { echo 'Nome invalido'; false; }
```

Somente após validar o nome, continuar no mesmo shell:

```bash
rclone --config "$CFG" copyto "artdecor-r2:artdecor3d-backups/$OBJ" "$WORK/$OBJ"
sha256sum "$WORK/$OBJ"
rclone --config "$CFG" cat "artdecor-r2:artdecor3d-backups/$OBJ" | sha256sum
```

Comparar hashes; se houver registro independente do SHA-256 de upload, comparar com ele. Duas leituras do mesmo objeto confirmam consistência de transferência, não autenticidade histórica contra invasor com acesso ao bucket. AGE verifica integridade criptográfica durante a abertura, mas criptografia com chave pública não autentica autoria do backup.

Colar chave privada a partir do cofre por prompt sem eco; não escrever o valor no terminal como comando. O arquivo temporário fica em disco protegido, com permissão 0600. Evitar set -x. Confirmar chave pública derivada contra cópia independente do destinatário.

```bash
python3 - "$WORK/recovery.agekey" <<'PY'
import getpass, re, sys
key=getpass.getpass("Chave AGE privada (sem eco): ").strip()
if not re.fullmatch(r"AGE-SECRET-KEY-1[0-9A-Z]{58}",key):
    raise SystemExit("Formato invalido")
with open(sys.argv[1],"x") as f:
    f.write(key+"\n")
PY
chmod 600 "$WORK/recovery.agekey"
age-keygen -y "$WORK/recovery.agekey"
```

Depois de conferir o destinatário, abrir o arquivo. Não usar tar -xf diretamente em conteúdo recebido: limitar nomes e rejeitar links e tipos inesperados.

```bash
age -d -i "$WORK/recovery.agekey" -o "$WORK/recovered.tar" "$WORK/$OBJ"
rm -- "$WORK/recovery.agekey"
mkdir -m 700 "$WORK/files"
python3 - "$WORK/recovered.tar" "$WORK/files" <<'PY'
import sys,tarfile,pathlib,shutil
expected={"artdecor3d.dump","toc.txt","metadata.txt","SHA256SUMS"}
out=pathlib.Path(sys.argv[2])
with tarfile.open(sys.argv[1],"r:") as t:
    members=t.getmembers()
    if len(members)!=4 or {m.name for m in members}!=expected or not all(m.isfile() for m in members):
        raise SystemExit("Conteudo inesperado; interromper.")
    for m in members:
        with t.extractfile(m) as src, (out/m.name).open("xb") as dst:
            shutil.copyfileobj(src,dst)
PY
python3 - "$WORK/files/SHA256SUMS" <<'PY'
import pathlib,re,sys
lines=pathlib.Path(sys.argv[1]).read_text(encoding="ascii").splitlines()
names=[]
for line in lines:
    m=re.fullmatch(r"[0-9a-f]{64} [ *](artdecor3d\.dump|toc\.txt|metadata\.txt)",line)
    if not m:
        raise SystemExit("Checksum com nome ou formato inesperado.")
    names.append(m.group(1))
if len(names)!=3 or set(names)!={"artdecor3d.dump","toc.txt","metadata.txt"}:
    raise SystemExit("Lista de checksums incompleta ou duplicada.")
PY
(cd "$WORK/files" && sha256sum -c SHA256SUMS)
cat "$WORK/files/metadata.txt"
```

A validação acima rejeita entradas inesperadas em SHA256SUMS antes de ler arquivos; não executar conteúdo do tar. Um dump PostgreSQL também pode conter código SQL: restaurar somente backup de origem confiável e fazer a primeira restauração no laboratório isolado. Se qualquer comando falhar, parar. Remover chave temporária também em caso de erro; exclusão normal de arquivo não garante apagamento físico em SSD, por isso usar armazenamento criptografado. Manter arquivo recuperado protegido até encerramento e revogação do token.

## 6. Validação do dump sem acessar produção

No host de recuperação, instalar Docker de fonte oficial; baixar imagem PostgreSQL 17 compatível (preferir digest original registrado e verificado). Não misturar com instância existente. O exemplo seguinte usa 17.12-bookworm, mesma versão usada nos testes conhecidos. Usar diretório WORK da etapa 5. Nenhuma porta, nenhum volume existente, rede none. A autenticação trust é aceitável **somente neste contêiner descartável sem rede**.

```bash
docker pull postgres:17.12-bookworm
TEST="$(docker run -d --rm --network none --memory 1024m --cpus 0.5 \
  --label artdecor3d.purpose=dr-restore-test \
  -e POSTGRES_DB=artdecor3d_restore_test -e POSTGRES_USER=artdecor_owner \
  -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17.12-bookworm)"
docker exec "$TEST" pg_isready -h 127.0.0.1 -U artdecor_owner -d artdecor3d_restore_test || echo "Ainda inicializando; nao restaurar antes de ficar pronto."
```

Se ainda inicializando, repetir apenas pg_isready (a inicialização pode levar alguns segundos; nesse teste de prontidão, retorno não zero é esperado). Confirmar destino. A role proprietária foi criada pelo entrypoint; a role referenciada nos GRANTs precisa existir antes do restore.

```bash
docker exec "$TEST" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_restore_test \
  -c 'CREATE ROLE artdecor_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;'
docker exec -i "$TEST" pg_restore -w --exit-on-error --single-transaction \
  -U artdecor_owner -d artdecor3d_restore_test < "$WORK/files/artdecor3d.dump"
docker exec "$TEST" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d_restore_test \
  -c 'SELECT count(*) AS migracoes FROM ad_schema_migrations' \
  -c 'SELECT count(*) AS produtos FROM ad_products' \
  -c "SELECT count(*) AS administradores FROM ad_users WHERE role='admin'" \
  -c "SELECT has_table_privilege('artdecor_app','ad_products','SELECT') AS leitura_catalogo"
```

Esperado para schema conhecido: 12 migrações, pelo menos 4 produtos e 1 administrador, leitura de catálogo true. Se schema evoluir, usar expectativas da revisão correspondente. Conferir também tabelas críticas (pedidos, estoque, finanças, fotos), índices, ACLs, consistência de valores e contagens contra registros seguros; não imprimir linhas de clientes. Teste estrutural não substitui teste funcional. Preservar relatório sem dados pessoais. Remover somente TEST após identificação:

```bash
docker inspect "$TEST" --format '{{index .Config.Labels "artdecor3d.purpose"}}'
docker stop -t 10 "$TEST"
```

Não repetir restore sobre banco parcialmente preenchido; se erro, descartar apenas o contêiner de teste e recomeçar em ambiente vazio.

## 7. Reconstrução em instância Oracle substituta

**Não executar esta seção no manager compartilhado atual.** Usar instância nova, sem projetos existentes, isolada da produção e sem publicação de DNS até aprovação. Para incidente apenas de banco no host atual, restaurar em ambiente separado e elaborar plano de migração/cutover exclusivo depois; não aplicar os comandos de criação diretamente no volume existente.

1. No console OCI, criar instância ARM64 compatível (capacidade depende da região), Ubuntu suportado, disco criptografado dimensionado para crescimento e restauração, SSH por chave, acesso restrito à administração, regras de rede mínimas. Não abrir PostgreSQL 5432, Docker API ou portas Swarm à internet. Guardar chaves fora da instância. Verificar data UTC, arquitetura e espaço.
2. Instalar Docker Engine com suporte a Swarm, Git, curl, Python3, openssl, age, Rclone verificado, CA e systemd. Não copiar /var/lib/docker ou estado Swarm de servidor possivelmente corrompido. Inicializar Swarm somente no host novo, após verificar que não pertence a cluster e escolher IP privado de anúncio. Se infraestrutura compartilhada precisar ser recuperada, ela tem plano próprio.
3. Clonar repositório e revisar scripts por commits imutáveis. Preservar o checkout da versão do dump; o código dos scripts pode ficar em checkout separado. Confirmar manifesto aprovado, compatibilidade schema, labels OCI, arquitetura e digest. Não iniciar aplicação até restaurar banco.
4. Criar rede overlay interna artdecor3d_internal, volume vazio artdecor3d_pgdata e secret proprietário com senha nova aleatória. Criar rede proxy EducaProNet apenas em cluster novo e conforme configuração do proxy; não conectar o banco a ela.

Modelo de criação inicial (shell privilegiado exclusivamente no NOVO host, após confirmação de que não existe nenhum recurso artdecor3d):

```bash
docker network create --driver overlay --internal artdecor3d_internal
docker volume create --label artdecor3d.purpose=database artdecor3d_pgdata
openssl rand -hex 32 | tr -d '\n' | docker secret create artdecor3d_db_owner_password -
```

Salvar senha do proprietário de forma independente se a política exigir recuperação de credencial; caso contrário gerar/rotacionar em nova reconstrução. O secret Docker não pode ser recuperado em texto pela API. A role artdecor_owner é a conta de bootstrap do PostgreSQL; não usar como login da aplicação.

Modelo YAML de banco **para revisão e uso em cluster novo**, com placement e capacidade a confirmar, imagem 17.12 a substituir pelo digest verificado no metadado. Arquivo separado, nunca incluir segredos. Não é cópia certificada do spec ao vivo.

```yaml
version: "3.8"
services:
  db:
    image: postgres:17.12-bookworm
    environment:
      POSTGRES_DB: artdecor3d
      POSTGRES_USER: artdecor_owner
      POSTGRES_PASSWORD_FILE: /run/secrets/artdecor3d_db_owner_password
    secrets:
      - artdecor3d_db_owner_password
    volumes:
      - pgdata:/var/lib/postgresql/data
    networks:
      - internal
    healthcheck:
      test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "artdecor_owner", "-d", "artdecor3d"]
      interval: 30s
      timeout: 5s
      retries: 3
    deploy:
      replicas: 1
      placement:
        constraints:
          - node.hostname == SUBSTITUIR_HOST_VALIDADO
      labels:
        - traefik.enable=false
networks:
  internal:
    external: true
    name: artdecor3d_internal
volumes:
  pgdata:
    external: true
    name: artdecor3d_pgdata
secrets:
  artdecor3d_db_owner_password:
    external: true
```

Após substituir hostname e imagem, revisar YAML e fazer deploy somente da stack artdecor3d no host novo, sem --prune. Confirmar uma réplica, volume, rede e nenhum publish. Não executar bootstrap histórico: ele cria schema e dados em vez de restaurar.

## 8. Restaurar PostgreSQL no destino definitivo novo

Pré-condições: dump aprovado na seção 6, volume comprovadamente novo, DB artdecor3d vazio, apenas role proprietária inicial e sem app em execução. Usar root no host de recuperação ou acesso Docker autorizado. Transferir dump validado por canal seguro; conferir novamente SHA256SUMS. Não prosseguir se qualquer identidade divergir.

```bash
CID="$(docker ps -q --filter label=com.docker.swarm.service.name=artdecor3d_db --filter status=running)"
[[ "$CID" =~ ^[a-f0-9]{12,64}$ ]] || { echo 'Destino ambiguo'; false; }
docker inspect "$CID" --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}'
docker service inspect artdecor3d_db --format '{{json .Endpoint.Ports}}'
docker exec "$CID" psql -X -w -At -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d \
  -c "SELECT current_database(),current_user,(SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'),(SELECT count(*) FROM pg_roles WHERE rolname='artdecor_app')"
```

Esperado artdecor3d|artdecor_owner|0|0, volume artdecor3d_pgdata, portas null/[]; se diferente, interromper. Criar role restrita NOLOGIN para preservar permissões do dump. Restaurar em transação única sem --clean, --create ou --no-acl.

```bash
docker exec "$CID" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d \
  -c 'CREATE ROLE artdecor_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;'
docker exec -i "$CID" pg_restore -w --exit-on-error --single-transaction \
  -U artdecor_owner -d artdecor3d < "$WORK/files/artdecor3d.dump"
```

Conferir schema, catálogo, contas, GRANTs e contagens conforme seção 6. Configurar senha nova exclusiva da role artdecor_app (preferir 64 caracteres hex gerados por cofre) interativamente via psql, sem registrá-la na linha de comando:

```bash
docker exec -it "$CID" psql -X -w -v ON_ERROR_STOP=1 -U artdecor_owner -d artdecor3d
```

No prompt psql, executar ALTER ROLE artdecor_app LOGIN; depois \password artdecor_app (digitar senha do cofre duas vezes) e \q. Se operação falhar, não publicar app. Não exibir query de senha ou hash em logs. Verificar privilégios restritos.

Em bash, criar secret de conexão com a mesma senha, via stdin sem eco. Usar senha hexadecimal, que não exige URL encoding:

```bash
read -r -s -p 'Senha hex da role artdecor_app: ' APPPASS
printf '\n'
if [[ "$APPPASS" =~ ^[a-f0-9]{64}$ ]]; then
  printf 'postgresql://artdecor_app:%s@artdecor3d_db:5432/artdecor3d' "$APPPASS" |
    docker secret create artdecor3d_app_database_url -
else
  echo 'Formato invalido; nenhum secret criado.'
fi
unset APPPASS
```

Nunca usar secret duplicado, credencial de outro projeto ou conexão de proprietário na aplicação. Se o secret já existir, parar para revisão, não removê-lo cegamente. Confirmar conexão restrita pelo aplicativo antes de publicar. Restaurar contas do dump; não usar oracle-first-admin.sh se já houver contas. Recuperação de senha administrativa perdida exige procedimento próprio auditado.

## 9. Aplicação privada, proxy, DNS e reabertura

Preparar cópia revisada de deploy/stack-app-private.yml com imagem compatível fixada por digest, hostname do nó novo, recursos confirmados e secrets/rede interna corretos. Manter traefik.enable=false, cadastro desativado, sem portas publicadas. Implantar somente artdecor3d app, sem --prune (para não remover db da stack). Confirmar healthcheck e execução como node. Testar dentro do contêiner:
- GET /, /api/health e /api/account/me; status ok, serviço artdecor3d, sem usuário, registration=false.
- conexão PostgreSQL com secret restrito; confirmar banco/role, catálogo e admin, sem imprimir URL.
- teste funcional privado de autenticação, catálogo, gestão e fotos, com autorização e sem criar registros comerciais reais. Usar dados fictícios ou clone.

Restabelecer proxy Traefik em novo cluster apenas com configuração revisada. O repositório ArtDecor não contém manifesto completo do Traefik compartilhado, credenciais ACME, DNS OCI ou configuração de outros sites. Guardar inventário privado/exportações dessa infraestrutura separadamente; não tentar reconstruí-la por suposição. No cluster novo, confirmar rede EducaProNet, entrypoint websecure e resolver letsencryptresolver; TLS válido para o domínio. Usar oracle-enable-preview.sh revisado somente quando app ainda privada, proxy presente e hostname/domínio compatíveis. Criar senha BasicAuth nova, distinta da conta admin, por prompt. Labels de autenticação ficam acessíveis a administradores Docker; não exportar inspect completo.

Antes de mudar DNS, garantir ambiente antigo isolado de escritas (evitar split-brain). Fazer teste de origem com SNI/Host correto, sem -k, por IP novo conhecido, usando estação autorizada e regras de acesso restritas. Validar 401 sem credenciais e depois acesso autorizado, Cache-Control private,no-store e X-Robots-Tag noindex,nofollow,noarchive. No Cloudflare, alterar apenas registro A/AAAA pertinente ao subdomínio ArtDecor para IP validado, preservar proxy e regra Full (strict) específica; não alterar zona inteira, certificado ou roteadores dos demais projetos. Confirmar resolução, TLS público e origem, 401 sem autenticação. Não reabrir cadastro público.

Para cutover de banco com host antigo acessível, planejar pausa de escrita exclusiva ArtDecor, backup final e restauração validada, autorização explícita de troca e reconciliação. Não executar restore sobre produção nem apagar volume antigo. Retorno ao host antigo depois de novas escritas exige reconciliação; DNS rollback sozinho pode perder dados.

## 10. Reativar backups e CI/CD

Instalar scripts root:root 0700 a partir de revisões aprovadas e verificadas (não executar curl | bash). Referência dos scripts no commit da seção 1. Criar diretórios exclusivos com 0700; rclone.conf 0600; configurar token de rotina restrito ao bucket e recipient.txt com destinatário verificado, sem chave privada persistente na Oracle. Binário Rclone no caminho esperado /usr/local/lib/artdecor3d/rclone. Evitar reutilizar tokens comprometidos.

Em host novo após validar banco e app, executar backup, restore-test, send, recovery-test e então enable-timer para cada script conforme seção 4. Antes de enviar ao bucket de produção, garantir que a rotina antiga não está ativa e que não há colisão de nomes; em ensaio usar bucket separado ou download somente leitura. enable-timer recusa sobrescrever units existentes; não apagar units às cegas. Confirmar systemd timers e primeiro ciclo diário, horários e retenção. A marca local de teste não prova todos os backups futuros.

CI: branches de desenvolvimento e promoção, workflows ci.yml e oracle-image.yml com push na branch de desenvolvimento, compilação ARM64, testes, publicação por digest e labels de origem/revisão. Proteger branch de promoção com PR, resolução de conversas e sem bypass; verificar configurações efetivas no GitHub e acesso de recuperação da conta/MFA. A proteção foi configurada pelo responsável, detalhes não foram auditados via API administrativa. Não mudar workflow ou branch aprovada para recuperar um servidor sem revisão.

CD: instala somente script local revisado, não executa código remoto. Consulta manifesto via HTTPS/GitHub API, valida CI, schema/migrador iguais à baseline, imagem ARM64, labels, usuário node, segurança/redes; backup local+R2 obrigatório antes de update; stop-first, uma réplica, monitor 90s, rollback nativo e probes de saúde. O timer é OnBootSec=5min e OnUnitInactiveSec=15min. Probes acessam o banco para leitura e HTTPS; não usar quando requisito for nenhum acesso ao banco.

**Estado novo:** o script atual só inicializa current automaticamente quando app e manifesto correspondem exatamente à baseline f812f0e.../debc95c4.... Se recuperar outra versão, não inventar current nem mudar manifesto para forçar inicialização. Requer revisão de versão e procedimento de reseed auditado, com app validada e PR correspondente; manter timer desligado. Se houver estado recuperado, reconciliar current/pending/failed com imagem real, manifesto e histórico. IDs de rede são resolvidos por nome.

Para baseline coincidente, após HTTPS/proxy/banco e backups validados:
```bash
sudo -n /usr/local/sbin/artdecor3d-deploy diagnose
sudo -n /usr/local/sbin/artdecor3d-deploy check
sudo -n /usr/local/sbin/artdecor3d-deploy enable-timer
sudo -n systemctl list-timers --all 'artdecor3d-*' --no-pager
```
O check pode atualizar se manifesto mudar entre verificações: autorização de mudança e congelamento de promoção durante recuperação são necessários. Não habilitar timer antes de aceite final.

## 11. Rollback e falhas de CD

Retorno planejado: PR na branch de promoção altera apenas revision/digest do manifesto para imagem anteriormente validada, CI push sucesso em ambos workflows e schema compatível; responsável revisa e faz merge. Aguardar ciclo ou, após autorização e ausência de execução concorrente, disparar apenas artdecor3d-deploy.service. Confirmar logs CD IMPLANTACAO OK, digest exato, health, banco, TLS, backups e réplicas.

Falha durante update: Swarm pode fazer rollback nativo; script registra failed, tenta restaurar imagem anterior se necessário, testa saúde/proteções e remove pending após sucesso. Rejeita repetir automaticamente o digest que falhou; não restaura banco automaticamente. Se versão anterior restaurada, serviço systemd pode terminar com falha intencional para sinalizar rejeição da candidata.

Se pending persistir, imagem divergir de current, rollback pausado ou timeout, suspender timer, verificar serviço/UpdateStatus e histórico, e escalar. Não apagar pending/failed/current nem chamar docker service rollback às cegas: PreviousSpec pode não ser a versão desejada, e Swarm pode ainda estar convergindo. Recuperação manual excepcional exige autorização, backup se possível, digest conhecido, reconciliação de estado e validação. Mudança de schema não é suportada pelo CD atual; migration rollback exige plano próprio, não usar dump antigo automaticamente.

Teste nativo isolado: oracle-rollback-isolated.sh utiliza rede overlay interna temporária, imagem local, entrypoint Node artificial, falha exit 42, sem banco/secrets, limite 0.25 CPU/128 MB. A execução real comprovou rollback_completed e recuperação saudável; cleanup inicialmente excedeu timeout de remoção da rede, inspeção posterior confirmou rede ausente e serviço removido. Não usar prune; conferir apenas IDs temporários e comparar réplicas. Teste não cobre todos os caminhos de exceção do CD nem uma implantação real com falha em produção.

## 12. Segurança, credenciais e cópias independentes

Manter cofre privado com: acesso OCI/MFA e recuperação, chaves SSH, GitHub/MFA e recuperação, acesso Cloudflare/MFA, dados para gerar tokens R2, destinatário AGE e duas cópias privadas da chave AGE, senha de homologação e admin, inventário das secrets do banco e procedimentos de rotação, configuração privada de Traefik/ACME/DNS e inventário de regras OCI. Nunca publicar valores. Recriar senhas do banco no destino novo; não depender da antiga. A perda da chave AGE torna objetos antigos indecifráveis; rotação de chave exige conservar chaves necessárias aos backups antigos até expiração segura. Não colocar chave privada no host de rotina.

Se suspeita de comprometimento: preservar evidências e cópias independentes; rotacionar SSH, OCI/GitHub/Cloudflare, tokens R2, credenciais DB e app/BasicAuth conforme escopo; invalidar sessões quando necessário; verificar PRs, imagens, artefatos e data anterior ao comprometimento. Token R2 de rotina pode apagar objetos. Considerar segunda cópia offline/conta independente com retenção protegida, exportação privada de configs e preservação de imagens por digest. Não afirmar que --immutable protege contra exclusão maliciosa. Não ativar retenção imutável no bucket sem planejar compatibilidade com limpeza/custos.

## 13. Evidências e critérios de aceite

| Verificação | Estado conhecido em 16/12/2026 |
|---|---|
| Backup local e restauração descartável | Realizados anteriormente; marker indica backup testado, não todos. |
| R2 envio criptografado, hash remoto, recuperação com chave externa | Realizados; comparação de quatro arquivos com backup local. |
| Primeira implantação | 13:33:01–13:34:52 BRT, digest 1a4ef41d, backup R2 e guard OK; 16/16 réplicas na conferência. |
| Retorno planejado | 13:50:05–13:51:51 BRT, digest debc95c4, backup R2 e guard OK; 16/16 réplicas. |
| Falha isolada | Exit 42, rollback_completed, configuração saudável; rede ausente e serviço descartável removido na conferência posterior, 16/16 réplicas. |
| Primeiro ciclo diário agendado, expiração real >30 dias | Ainda não confirmados. |
| Remoção definitiva da chave privada local | Verificar com test ! -e; chave externa foi testada, remoção não reconfirmada nesta revisão. |
| Recuperação completa sem Oracle antiga, TLS/DNS cutover | Não ensaiada. |
| Todos os caminhos de falha do CD e RPO/RTO medidos | Não validados integralmente. |

Aceite de recuperação: responsável confirma backup escolhido e perda estimada; SHA e decrypt OK; restauração íntegra, schema/ACLs/contagens, catálogo e admin; app com digest compatível e saudável; acesso privado, DNS/TLS/401, cadastro desativado; backup pós-recuperação e testes externos; timers ativos sem concorrência; estado CD coerente; sem recursos temporários, sem segredos em logs, nenhum impacto não autorizado nos demais projetos. Réplicas 1/1 são indicador operacional, não prova de funcionalidade de todos os serviços. Registrar aprovação e tempos reais, preservar cópia anterior protegida até aceite.

## 14. Rotina de revisão e pendências

- Diariamente: conferir execução backup/R2 e data do objeto mais recente. Se falha, corrigir causa antes de qualquer promoção; acompanhar consumo e alertas de custo.
- Mensalmente: restaurar backup recente em ambiente descartável, testar acesso a chave externa e revisar permissões/tokens, capacidade e logs.
- Trimestralmente e após mudanças relevantes: ensaio de recuperação em máquina nova usando somente R2, GitHub e cofre; medir RPO/RTO, testar proxy privado, validar checklist. Sem mudança DNS de produção no ensaio.
- Após cada release/migração/mudança de infraestrutura: atualizar inventário, baseline e plano; preservar compatibilidade de backups e artefatos.
- Pendências prioritárias: verificar primeiros ciclos agendados e ausência da chave privada local; registrar exportação privada do spec real do banco/proxy/OCI (redigir segredos), testar fluxo de resgate independente e procedimentos de erro, revisar cleanup do laboratório; definir alertas, segunda cópia independente, política de retenção/custo e metas RPO/RTO aprovadas. Este documento não instala rotinas nem cria alertas.

Referências técnicas oficiais para consulta durante revisão: [PostgreSQL pg_restore 17](https://www.postgresql.org/docs/17/app-pgrestore.html), [Docker Swarm serviços](https://docs.docker.com/engine/swarm/services/), [Cloudflare R2 S3](https://developers.cloudflare.com/r2/api/s3/), [Rclone S3](https://rclone.org/s3/), [age](https://github.com/FiloSottile/age). Sempre verificar versão e condições atuais antes de mudança.
