# Q05.2 — Matriz consolidada após CI 78 e plano D

Base aprovada: 2d640fb0fbb18915a82fc04c0d2f1f0d116e0ec4, CI #78 10/10, https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/50877827573. Logs dos jobs S3, Swarm e aplicação restaurada reconsultados. Preserva a matriz original qa/q05-2/test-matrix.md e os critérios históricos da revisão de prontidão. Classes: D = evidência direta delimitada, P = parcial, N = sem ensaio específico suficiente. Até CI 78: 6 D, 23 P, 2 N. Nenhum dos 31 grupos está aceito no laboratório independente. A coluna D (incremento) é **plano executável, resultado condicionado ao CI associado ao SHA deste arquivo**; conferir logs antes de atribuir evidência. A letra D da classificação não significa aprovação da fase D.

| ID | Classe até CI 78 | Evidência anterior | Incremento D a confirmar | Pendente no ambiente independente |
|---|---|---|---|---|
| A01 | P | Dois containers PG sequenciais, S3 em container separado, runner único | Inventário de origem, destino e armazenamento no mesmo runner | Identificar A/B/C e Swarms por IDs independentes |
| A02 | P | Daemon local, runner exclusivo, CI 78 | Reutiliza guard de runner local; não valida VMs | Validar daemon e contexto nas VMs autorizadas |
| A03 | P | S3 em rede interna e app/DB em loopback, CI 78 | Rede interna e endpoint restrito; não valida firewall de VMs | Rotas, DNS e firewall efetivos da rede privada |
| A04 | P | Limpeza por ID/label de contêineres, CI 78 | Inventário de volumes PG e volume S3 identificado | Inventário por ID e revalidação antes de escrita |
| A05 | P | Credenciais sintéticas efêmeras e AWS CLI com ambiente limpo | Chaves AGE e credenciais aleatórias, sem credenciais de produção | Provar origem, escopo e segregação das credenciais sintéticas |
| B01 | P | Dump custom, TOC, SHA256, CI 76/78 | Dump integrado e hashes do plaintext/ciphertext | Metadados e artefatos completos no adaptador independente |
| B02 | P | Falhas simuladas no Q05.1 | Não testa fsync/rename ou interrupção abrupta | Falhas reais de I/O, fsync/rename e interrupção |
| B03 | D | S3 privado put/get, SHA256 comprovados no CI 78 | Upload do dump cifrado e download após restart | Upload/download S3 privado, hash independente |
| B04 | P | Replay idempotente de escritor único e conflito rejeitado no CI 78 | Não testa concorrência ou put condicional | Idempotência no serviço S3 real de laboratório |
| B05 | P | Indisponibilidade bloqueia replay no CI 78, CD simulado | Retenção somente após recuperação funcional; não testa promoção real | Falha real no S3 privado e bloqueio operacional |
| B06 | P | Exclusão seletiva e sentinela preservado, CI 78 | Política de datas fixas, inventário exato e exclusão somente elegível | Política real restrita ao bucket e objetos sintéticos |
| C01 | P | Origem e volume removidos no CI 78; backup local | Origem e cópias locais removidas antes do resgate via S3 | Perda de VM A e resgate por B a partir de C |
| C02 | D | AGE real e hash do dump conferidos no CI 76/78 | Decifragem de objeto recebido do S3 | Repetir em B com custódia separada da chave sintética |
| C03 | D | Chave incorreta rejeitada no CI 76/78 | Chave incorreta rejeitada após download | Repetir no ambiente independente |
| C04 | P | Ciphertext truncado rejeitado no CI 76/78 | Rejeição de truncamento do objeto recebido | Repetir conjunto de alterações e recuperação a partir de C |
| C05 | P | Q05.1 valida tar, manifesto, links e duplicatas | Inventário JSON rejeita duplicatas; não integra tar do runbook | Integrar validador estrito ao adaptador do laboratório |
| C06 | D | Restore conflitante rejeitado atomicamente CI 76/78 | Restore transacional; ensaio anterior preservado | Repetir no cluster de resgate independente |
| D01 | P | 12 migrações e novo PG com migrador original, CI 78 | Novo PG restaurado via AGE/S3 | Validar estrutura completa e migrador adaptado na VM B |
| D02 | D | Registros fictícios e projeto recuperados CI 76/78 | Conta/projeto pré-backup e teste funcional pós-restore | Expandir fixtures funcionais e repetir em B |
| D03 | P | ACLs do migrador e suítes aprovadas no banco restaurado CI 78 | Repetir as suítes usando dump recebido do S3 | Roles/ACLs completas do migrador e login de aplicação |
| D04 | D | Login/logout e flag cadastro desativado na app restaurada CI 78 | Repetir após resgate S3 | Login/logout/cadastro desativado na aplicação restaurada |
| D05 | P | Suíte shop pós-restore CI 78, fixtures criadas depois da recuperação | Repetir pós-resgate; pedidos/estoque pré-backup ainda pendentes | Loja, estoque e pedidos após recuperação |
| D06 | P | Suíte management pós-restore CI 78 | Repetir pós-resgate; registros de negócio pré-backup pendentes | Gestão, permissões e isolamento na aplicação restaurada |
| E01 | P | CD modelado, backup prévio em simulação | Não integra promoção com backup | Promoção real no Swarm de laboratório e digest/revisão |
| E02 | P | Rollback nativo de serviço fictício em Swarm de um nó CI 78 | Sem ensaio de rollback da aplicação | Rollback nativo e saúde funcional do serviço isolado |
| E03 | P | Pending/failed em modelo | Não testa falha real de rollback | Falha real de rollback com intervenção controlada |
| E04 | P | Bloqueio de repetição em modelos | Não testa SIGKILL/timeout real | Interrupções reais e persistência |
| E05 | N | Sem ensaio de reboot/timers persistentes | Restart de storage previsto, não reboot/timers | Reinício, timers e locks persistentes no laboratório |
| F01 | N | Sem medição RTO/RPO de desastre | Não mede SLA nem desastre independente | Marcar instantes, perda de origem, ponto recuperado e aceite funcional |
| F02 | P | Limpeza CI 78 por ID/label | Conferência de volumes, rede e contêineres removidos | Limpeza por ID de recursos de nuvem e falhas persistentes |
| F03 | P | Branches/manifesto preservados no CI 78 | Comparar Git após push e encerramento | Comparar ao encerramento do ensaio integral |

## Marcadores de aceite do incremento

No job Q05.2.2-D Recuperação integrada AGE e S3, conferir cinco testes de política, Q052-D CONFIG, INVENTORY, ORIGIN REMOVED, S3 RESTART, AGE, três RESTORED SUITE, APP RESTORE PASSED, RETENTION PASSED, INTEGRATED RECOVERY PASSED e CLEANUP. Somente logs efetivos permitem confirmar a execução. Se aprovado, B06 e C01 ganham evidência direta do cenário delimitado, mas continuam parciais no aceite final; E05 ganha evidência parcial de restart de serviço, sem reboot/timers. Nenhum grupo de aceite integral é automaticamente aprovado. RTO/RPO permanecem pendentes.
