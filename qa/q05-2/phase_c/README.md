# Q05.2.2-C — preparação operacional, incremento CI

Autorização: commit 2423e46adf74074ed4239a30bf9ad78855e77e43 e CI #77 aprovados. Escopo somente branch test/q05-2-laboratorio-v0.8.6, ambientes descartáveis, CI contents: read, sem contratação, provisionamento externo, merge, publicação, implantação, Oracle, backups reais ou credenciais de produção.

## Componentes adicionados

- common.sh: condições de execução exclusivas de push da branch e runner GitHub-hosted; daemon Unix local, Swarm inicialmente inativo, nenhum contêiner preexistente; rejeição de variáveis de credenciais e endpoints; nomes e labels vinculados ao run/attempt, remoção de contêiner por ID e label.
- restore-app.sh e fixture.mjs: duas instâncias PostgreSQL descartáveis e sequenciais, portas loopback, migrador original e suas ACLs, conta/projeto sintéticos antes do backup, dump custom e SHA-256, remoção da origem, role sintética e restore transacional no destino, verificação de login/projeto/logout e cadastro desativado; três suítes existentes no banco restaurado, com cadastro habilitado apenas para os testes. Não altera migrador, schema de produção ou aplicação.
- storage.sh: serviço S3 compatível SeaweedFS 4.52, dependência pública em tag versionada, rede Docker interna e sem portas publicadas, credenciais aleatórias de teste e AWS CLI com endpoint restrito e ambiente limpo. Put/get, SHA-256, replay idempotente de escritor único, conflito, indisponibilidade temporária e exclusão exata preservando objeto sentinela.
- swarm.sh: runner dedicado, imagens BusyBox 1.37.0 construídas localmente, Swarm descartável de um nó iniciado em loopback, serviço fictício sem portas publicadas, falha de candidato e rollback nativo, conferência de imagem/tarefa anterior e remoção do serviço/cluster temporário. Não executa deploy/ nem utiliza serviços existentes.

## Evidência e critérios

Os três jobs novos são exclusivos da branch e mantêm os sete jobs anteriores. Verificar conclusão dos 10 jobs no novo SHA, incluindo os marcadores de conclusão/limpeza nos logs de cada roteiro. Antes do CI não declarar aprovação. Build e dependências públicas podem usar rede; a aplicação roda em loopback e PostgreSQL no runner descartável. O serviço S3 usa rede interna sem mapeamento de portas. O Swarm é de um nó em runner exclusivo e não comprova isolamento entre VMs. Não executar os roteiros manualmente em hosts reais.

## Limites e pendências

Este incremento não fornece stack A/B/C pronta para VMs, guard operacional de firewall/identidade remota, S3 com TLS/retention completa/credencial segregada, envio do dump AGE ao S3 (ensaio separado), política concorrente de put condicional, timers, SIGKILL, falha persistente de cleanup ou medidas RTO/RPO. O dump sintético do ensaio funcional fica local até a limpeza; não é backup de produção. As tags de dependências adicionais não são digests imutáveis; rever procedência antes de uso além do CI descartável. As fixtures funcionais pós-restore não cobrem todos os registros de negócio anteriores ao backup. O plano anterior não implantável e cleanup operacional continuam bloqueados. Nenhum dos 31 grupos é aceito integralmente antes do ensaio final. Sem liberação de provisionamento.

Próximo portão: revisar resultados e completar configuração independente e adaptadores operacionais de laboratório, com autorização separada. Preservar serviços e produção. Referência matriz: docs/recuperacao-q05-2-prontidao.md.
