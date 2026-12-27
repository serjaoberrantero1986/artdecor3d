# ArtDecor 3D — Auditoria técnica e funcional e roadmap até v1.0.0

**27/12/2026 — CI 52179435910 aprovado 7/7:** testes de invariantes SQL aprovados. Commit 1fc9c6219f2282f8af165dec3e2e1c928dbb45f1 enviado à dev/m06-politicas-finais: postOrder grava snapshot por item na mesma transação da conta quando custo disponível e schema 014 presente; rateio por arredondamento acumulado, referência de versão de preço, trigger confere código/quantidade/preço originais, grants SELECT/INSERT sem UPDATE/DELETE. Fixture ajustada. Novo CI pendente; evidência de custo ainda não contém todos os insumos históricos e teste específico da persistência pela rota pendente. Devolução parcial, estoque, renegociação, manual e UI ainda não integrados. 7/14 etapas concluídas. Sem publicação, Oracle ou M07; Q05 extensa M11.

**27/12/2026 — CIs 52179014055 e 52179173660 aprovados 7/7 cada:** logs confirmam upgrade 013→014, rollback DDL, sentinelas e ACL, Q05.1 11 testes, devolução integral e reembolso sem duplicidade. Commit 3f1441a21ee1185a2ea4693ff2c9fa2e2b9963f6 enviado à dev/m06-politicas-finais: teste sintético de cinco rejeições de fechamento diferido e uma devolução válida em quarentena; CI pendente. Fixture usa snapshot sintético agregado, não prova correspondência com itens originais nem integração da aplicação. 7/14 etapas concluídas (migração base validada); persistência, funcionalidades, UI e invariantes adicionais pendentes. Sem publicação, Oracle ou M07; Q05 extensa M11.

**27/12/2026 — invariantes SQL de devolução:** CI 52179014055: test=success; Integração PostgreSQL (integration)=success; Integração PostgreSQL (management)=success; Integração PostgreSQL (public)=success; Q05.1 Recuperação sintética isolada=success; Integração PostgreSQL (shop)=success; Imagem ARM64 sem publicação=in_progress. Shop aprovado, logs confirmam devolução e reembolso sem duplicidade. Commit b98cef52dd5a5241c1e4372570b65c47320ab86e enviado à dev/m06-politicas-finais: triggers diferidos validam fechamento de cabeçalho/linhas, custo histórico agregado, quantidade, crédito, rateio e custo restaurado. Sem grants de escrita; testes específicos das invariantes, persistência, rotas e UI ainda pendentes. 6/14 etapas mantidas até validação integral. Sem publicação, Oracle ou M07; Q05 extensa M11.

**27/12/2026 — CI 52178714781 e correção ACL 014:** 6/7 jobs aprovados, Q05.1 corrigida, ARM64 sem publicação aprovado, migração 014 executada nas quatro integrações; shop falhou na devolução integral legada HTTP 503/SQLSTATE 42501. Hipótese técnica: trigger consulta tabela parcial sem SELECT. Commit daafda40d190ba26a68b2f55a0814e28f349eee3 enviado à dev/m06-politicas-finais: concede somente SELECT na tabela de devoluções parciais e adiciona clone sintético 013→014, rollback DDL, sentinelas, ACL e tabelas vazias, preservando recuperação 013. Novo CI pendente; 6/14 etapas concluídas. Persistência, invariantes completas, funcionalidades e UI pendentes. Sem publicação, Oracle ou M07; Q05 extensa M11.

**27/12/2026 — integração 014 ao laboratório:** CI 52178510166: unitário e quatro integrações aprovados, Q05.1 falhou por contagem fixa 13 vs 14 arquivos, ARM64 ainda em execução na consulta. Commit 2101f21efb6f5db5c44a58902741afd847abc288 enviado à dev/m06-politicas-finais: migrador local aplica 014, CI exige versões 1–14, tabelas vazias e ausência de INSERT da aplicação na devolução parcial; Q05.1 mantém cenário histórico 013 explicitamente, validando sequência dos 14 arquivos. Novo CI pendente; não comprova ainda upgrade 013→014 com dados, persistência, invariantes completas, interface ou funcionalidades. 6/14 etapas concluídas. Sem publicação, Oracle ou M07; Q05 extensa M11.

**27/12/2026 — fundação SQL 014 isolada:** commit 08c30d4f39b6235b1b11141361ac5618c609a096 enviado à dev/m06-politicas-finais. db/014-order-policy.sql cria quatro tabelas de custos históricos, devolução parcial, linhas e renegociação versionada, com exclusão mútua de devoluções por trigger e sem grants da aplicação. Ainda não conectado ao migrador, não executado nem validado em PostgreSQL; invariantes de totais/linhas, ACL, integração, UI e testes pendentes. 6/14 etapas concluídas. Regra permanente de entrega: apresentar evidências, progresso, pendências e botão de continuidade para trabalho autorizado, autorização para operação não autorizada, conclusão quando validada. Atualizar documentação/checklist/cronograma/histórico a cada commit de desenvolvimento e marco, sem recursão documental. Sem publicação, Oracle ou M07; Q05 extensa M11.

**27/12/2026 — CI inicial M06 aprovado e desenho aditivo:** execução 52175921769, 7/7 jobs, 69/69 testes, zero falhas, quatro integrações, ARM64 sem publicação e Q05.1 aprovados; único workflow push Validar aplicação. Manifesto e1a534ed173e380d3b002517642849506d6ebe3f inalterado. Commit 039686eae7077da060fe02972c08848d0a41eaf1 enviado à dev/m06-politicas-finais: docs/m06-politicas-finais-modelagem.md define snapshot de custo por linha, exclusão mútua devoluções, quarentena/perda, saldo líquido, renegociação versionada e validação manual. É desenho, não SQL executável. 6/14 etapas do ciclo complementar concluídas; persistência, migração 014, rotas, interface e testes integrados pendentes. Nenhuma publicação, Oracle ou M07; Q05 extensa M11. Autorização de desenvolvimento permanece válida.

**27/12/2026 — políticas M06 aprovadas e desenvolvimento isolado iniciado:** uma devolução parcial por pedido, somente loja; danificados quarentena/perda, sem recuperação; custo histórico indisponível bloqueia; renegociação prevê juros/descontos apenas após política específica; crédito futuro também bloqueado até política; contas manuais somente liquidação integral, sem cancelamento após pagamento. Revisadas rotas shop/management, stockLock antes de financeLock, retorno integral e estoque original, workflow oracle-image publica automaticamente em push de app/lib/tests/db na branch deploy/oracle-v0.8.6. Para respeitar proibição de publicação, criada dev/m06-politicas-finais a partir de c769927, commit 688606094cc3ee7f27d481293db96b405355aef0 com lib/m06-policy.mjs e tests/m06-policy.test.mjs (cinco testes sintéticos); núcleo puro sem integração, migração ou UI. CI a verificar. Falta modelagem de custo histórico verificável, exclusão mútua retorno integral/parcial, quarentena/perda, persistência transacional, renegociação versionada, ACL e integração. M06 parcial, produção preservada, M07 bloqueado, Q05 extensa M11.

**27/12/2026 — auditoria funcional M06 e plano, sem implementação:** revisão c769927d0de05a7f9b0ead00b621b29b9f5b78f4; consultados docs/modulo-06-pdv-financeiro.md, db/012-finance.sql, db/013-order-finance.sql, lib/order-finance.mjs, lib/server/finance.mjs, lib/server/order-stock.mjs, app/admin/gestao/finance.tsx e tests/modulo-06-finance.test.mjs. F01: retorno único por pedido, custo agregado e teto de recebimento original; propor eventos por item, preço histórico, limite cumulativo, saldo líquido e obrigação de reembolso sem caixa automático; custo por item somente com evidência, senão pendente. F02: classificação apta/recuperável/irrecuperável/aguardando avaliação, quarentena não vendável, perda auditada, sem exclusão. F03: plano único atual; propor versões imutáveis, renegociar saldo líquido em 1–24 parcelas, sem juros/multas/descontos inicialmente, preservar pagamentos e motivo. F04: ad_finance quitação única; propor movimentos parciais imutáveis de contas manuais, limite saldo, caixa físico somente dinheiro, cancelamento sem movimentos ou ajuste auditado do saldo remanescente, sem apagar pagamentos. Gestão manual existente não usa mesmo bloqueio comercial de pedidos; novas operações devem ter controle explícito. Proposta de migração aditiva 014, numeração a confirmar, sem backfill fictício, sem alterar migrações anteriores. Etapas: aprovação das políticas e escopo pedido/PDV, revisão de rotas/estoque/ACL, desenho de schema e compatibilidade, autorização separada de desenvolvimento, testes sintéticos unitários/HTTP/PostgreSQL/concorrência/idempotência/ARM64/Trivy/rollback de imagem, revisão antes de qualquer publicação/migração/promoção. Não executados testes novos, código ou Oracle; auditoria estática focal, não certificação integral. M06 operacional 9/9, funcional parcial; M07 bloqueado, Q05 extensa M11. Aguardando decisões do titular.

**27/12/2026 — ENCERRAMENTO DA PROMOÇÃO OPERACIONAL M06 (9/9, 100%):** Termius 17:12:23 -03 confirmou primeira execução automática CD 17:00:05–17:00:06, Result=success, ExecMainStatus=0, serviço inactive normal, timer active, log 'CD OK: versão aprovada já instalada; nenhum serviço atualizado.', diagnose OK, app/db 1/1, digest sha256:7c5be61a1ec569b812326bae7a7cd0c556d4a8f286159f14822645d96d5f7171, pending ausente. Próximos timers CD 17:15:06, backup 28/12 03:00, R2 03:30. Schema 013, ACL pedidos/PDV bloqueadas, backups local/R2 verificados e scripts originais restaurados nas auditorias anteriores. PR21 merge e1a534ed173e380d3b002517642849506d6ebe3f; implantação 16:44:53. Promoção operacional concluída; M06 funcionalmente parcial (devoluções parciais/danificadas, renegociação, políticas contas manuais pendentes), 5/12 módulos integralmente concluídos (41,7%). M07 não autorizado, Q05 extensa M11. Nenhuma restauração real executada; não liberar vendas/pagamentos. Nenhuma alteração adicional Oracle necessária nesta etapa.

**27/12/2026 — normalização operacional 16:52:17 -03:** hashes originais backup/R2 OK, stamps diários preservados, três timers active/enabled; próximos CD 16:59:53, backup 28/12 03:00, R2 28/12 03:30. Serviços backup/R2 inactive, Result=success ExecMainStatus=0, sem disparo imediato observado. Diagnose M06 OK, app/db 1/1, digest autorizado. ACL comercial anteriormente confirmada. Falta primeira execução automática CD M06 para encerrar promoção 9/9. M06 parcial por políticas funcionais; M07 bloqueado, Q05 extensa M11. Sem restauração real de backup.

**27/12/2026 — ACL e timers auditados 16:51:04 -03:** INSERT artdecor_app negado ad_orders/ad_pos_sales, permitido nas cinco tabelas financeiras 013 conforme previsto. Timers backup/R2 Persistent=true, OnCalendar 03:00/03:30 America/Sao_Paulo, stamps de hoje 03:00:05/03:30:05, serviços Result=success ExecMainStatus=0; nenhuma execução diária perdida identificada. CD próximo 16:59:53, pending ausente. Reativação dos backups condicionada a nova conferência da data/stamps e ausência de execução perdida; primeira execução automática CD M06 ainda pendente. M06 parcial, M07 bloqueado, Q05 extensa M11.

**27/12/2026 — normalização parcial 16:49:04 -03:** script backup original restaurado atomicamente, SHA256 98da0738338c548aebe82e50dde19508c060ba3214681c3a8ceff53f285a0f88 OK; diagnose M06 OK; artdecor3d|artdecor_owner|13; timer CD active/enabled, próximo 16:59:53; timers backup/R2 ainda inativos, últimas ativações 03:00:05/03:30:05. Falta verificar timestamps persistentes antes de reativar backups, ACL explícitas e primeira execução automática CD. Sem execução de retenção nesta etapa. M06 parcial, M07 não autorizado, Q05 extensa M11.

**27/12/2026 — auditoria pós-implantação M06 16:47:37 -03:** backup efetivo CD backup-20261227T194310Z às 16:43:10, retenção suspensa, R2 upload 16:43:13 (112856 bytes), SHA remoto OK, dump/TOC/metadados OK, ciphertext SHA256 bbbcf73f4c42f996a3ab61e2f4c111aa0495b40b5cb060300f76195d1aae681a. Schema 13, diagnose OK, container healthy, app/db 1/1, digest M06 autorizado, pending ausente. Três timers inativos. Homologação técnica inicial aprovada; falta normalizar timers e script original sem disparar retenção durante promoção, conferir ACL comercial explicitamente e primeira execução automática CD. M06 parcial por políticas funcionais pendentes; M07 não autorizado, Q05 extensa M11.

**27/12/2026 — M06 implantado na Oracle, homologação pendente (8/9):** evidência Termius 16:43:02–16:44:53 -03, hashes CD/backup temporário/R2 aprovados, backup preventivo íntegro, schema 013 pré-CD, Result=success, ExecMainStatus=0, ActiveState=inactive normal, Swarm converged, proteções/redes OK, CD IMPLANTACAO OK digest sha256:7c5be61a1ec569b812326bae7a7cd0c556d4a8f286159f14822645d96d5f7171, diagnose pós-CD OK, app/db 1/1, pending ausente. Três timers mantidos suspensos; backup local sem retenção ainda instalado. Falta conferir logs do backup efetivo CD e integridade R2, schema/ACL pós-CD, saúde e bloqueios comerciais, normalizar script/timers sem exclusões durante promoção. M06 em produção mas homologação e políticas funcionais pendentes; M07 não autorizado, Q05 extensa M11. Sem downgrade ou vendas reais.

**27/12/2026 — PR #21 integrado sob autorização específica:** Termius confirmou retenção protegida, três timers ArtDecor suspensos, serviços inativos durante instalação, script backup temporário SHA256 6315ac829d0e14cec0d3d7f01f166b8b699106765bbbbcdc901c712be024a350, original preservado SHA256 98da0738338c548aebe82e50dde19508c060ba3214681c3a8ceff53f285a0f88, M05/db 1/1. GitHub revalidou head/base autorizados, único manifesto, sem reviews impeditivas; PR retirado de draft e merge realizado com expected_head_sha, commit e1a534ed173e380d3b002517642849506d6ebe3f. Manifesto relido confirma revisão 2a58eb4551974db4eba5e2969681aebd615a7471 e digest sha256:7c5be61a1ec569b812326bae7a7cd0c556d4a8f286159f14822645d96d5f7171. Implantação Oracle ainda pendente, timers suspensos; executar CD manualmente somente após revalidar hashes, schema 13, backup e ausência pending. Em falha manter timers suspensos e avaliar reversão manifesto M05 sem downgrade. Após homologação restaurar script original e timers com atenção à retenção. M06 parcial, M07 não autorizado, Q05 extensa M11.

**27/12/2026 — promoção M06 autorizada condicionalmente, pré-verificações:** PR #21 head/base autorizados intactos, CI #136/#138/#143 e publicação #12 aprovados. Oracle 14:19:22 -03: CD SHA256 55a9cbcb0b2fa86d7e2c1c5b467948e831174997b63c20f3faa113d2d23f60c3, diagnose OK, schema 13, M05/db 1/1, timer active/enabled, pending ausente, GHCR manifest inspect OK, 171G livres, hashes backup/R2 originais. Backup preventivo 14:21:08 backup-20261227T172108Z, dump 84K, dump/TOC/metadados OK, R2 ciphertext 112856 bytes, SHA remoto OK, retenção local omitida apenas na cópia backup-promotion.sh, R2 send sem retenção, serviços diários Result success/ExecMainStatus 0. Próxima etapa: suspender temporariamente timers exclusivos ArtDecor, validar serviços inativos e travas, instalar atomicamente cópia local sem retenção preservando original, antes de merge. R2 script intacto. Merge/implantação ainda não realizados; M05 preservada. Restaurar rotina original e timers após homologação ou reversão, sem exclusão durante promoção. Q05 extensa M11, M07 não autorizado.

**27/12/2026 — preparação de promoção M06 (sem autorização de merge):** titular aprovou adaptação operacional e autorizou somente revisão/preparação. PR #21 aberto draft mergeable, head 966364484a60c164dc155e503db53e5328db03a5, base ac582a8e5f28c966302e7186dfc4bd8d81658857, único arquivo deploy/oracle-release.json. M05 revision f13f9b370403701c1bddb870906f419cd656f8d7 digest sha256:3bcdacdbae1871aa5bfa2a1c89ebb369919b3c797b0c9dcb590ae90f18137054; M06 revision 2a58eb4551974db4eba5e2969681aebd615a7471 digest sha256:7c5be61a1ec569b812326bae7a7cd0c556d4a8f286159f14822645d96d5f7171 confirmado no log publicação #12 (51262837668), CI #136 7/7; PR CIs #137/#138 1/1 cada; CD corretivo CI #143 7/7. Trivy residual 11 HIGH/1 CRITICAL, gate corrigíveis aprovado. CD fixa revisão M06, exige schema 013, CI e publicação da revisão; não substituir pelo commit corretivo c769927d0de05a7f9b0ead00b621b29b9f5b78f4 que não publicou imagem. Última evidência Oracle 14:16:04 timer operacional M05; antes de merge revalidar schema exatamente 13, hashes, backups, current, pending/failed, espaço, saúde e manifesto. CD realiza backup local/R2 antes de atualizar imagem; revisar retenção antes de autorizar execução (sem exclusão de dados/backups). Reversão automática de imagem se probe falhar, sem restaurar banco; se falha, parar timer e revisar, restaurar manifesto M05 por commit autorizado, sem force, sem downgrade SQL. Nenhum merge, implantação ou publicação nesta revisão; acesso SSH indisponível, registro GHCR vivo não consultado diretamente. M06 parcial; Q05 extensa M11.

**27/12/2026 — adaptação operacional M06 concluída (9/9):** evidência Termius às 14:16:04 -03 confirma primeira execução automática 14:13:35–36, Result=success, ExecMainStatus=0, serviço oneshot inactive normal, proteções/redes OK, versão aprovada já instalada, nenhum serviço atualizado, pending ausente, próximo disparo 14:28:36. Timer active/enabled conforme verificação anterior. Schema 013 e CD corrigido SHA256 55a9cbcb0b2fa86d7e2c1c5b467948e831174997b63c20f3faa113d2d23f60c3 validados; M05 permanece em produção. M06 integral ainda parcial: PR #21/promoção M06 exigem autorização específica posterior, após revisão viva do PR, manifesto, digest, CI e plano de reversão. M07 não autorizado; Q05 extensa M11. Sem nova migração, vendas/pagamentos reais ou alterações em outros serviços.

**27/12/2026 — CD operacional e timer reativado:** Termius confirmou execução manual do serviço às 14:12:52–53 -03, Result=success, ExecMainStatus=0, versão aprovada já instalada, nenhum serviço atualizado, diagnose antes/depois OK. Timer existente reativado, active/enabled, M05 e PostgreSQL 1/1. Primeira ativação automática indicada por LAST 22ms ago; NEXT n/a durante consulta, conclusão do disparo e próximo horário ainda pendentes de conferência. Não declarar encerramento operacional até validar journal, Result e próximo agendamento. PR #21 e promoção M06 bloqueados; M06 parcial, Q05 extensa M11.

**27/12/2026 — instalação CD concluída:** evidência Termius confirma pré-verificação 14:09:39 -03, M05 e PostgreSQL 1/1, timer e serviço inativos, pending ausente. Instalação atômica sob trava, cópia cd-before-fix.sh preservada, SHA256 instalado 55a9cbcb0b2fa86d7e2c1c5b467948e831174997b63c20f3faa113d2d23f60c3, diagnose antes/depois OK sem alteração de serviço. Timer ainda inativo; próxima etapa verificar unidades, manifesto M05, estado current, executar check sem mudança de imagem e reativar timer existente. PR #21 e promoção M06 bloqueados. M06 parcial; Q05 extensa M11.

**27/12/2026 — M06:** logs CI #143 conferidos, 7/7 jobs, 64/64 unitários, regressão real 012/013 e reversão ARM64 aprovadas. Instalação CD e timer pendentes de revalidação Oracle; promoção bloqueada. Ver continuidade.

**Checkpoint vigente (23/12/2026):** M01–05 concluídos tecnicamente; M06 parcial, migração 013 real concluída, M05 preservado, CD corrigido validado em diagnóstico, commit c769927d0de05a7f9b0ead00b621b29b9f5b78f4 e CI #143 7/7 aprovados. Instalação definitiva do CD e reativação do timer pendentes; PR #21/promoção M06 bloqueados, M07 não autorizado, Q05 extensa adiada para M11. Conferir logs e estado vivo antes de instalar. Regra do titular: atualizar cronograma, checklist, continuidade main e histórico após cada commit de desenvolvimento, sem novo pedido, preservando histórico. Ver [checkpoint detalhado](CONTINUIDADE-PROJETO.md).

## Diretriz vigente aprovada — 22/12/2026: desenvolvimento contínuo em produção

O responsável cancela definitivamente a preparação de versão local para seu uso e aprova o site público em https://artdecor.educapro.site, sem senha de entrada da vitrine, como primeira prioridade, antes da divulgação comercial. Autoriza registrar o planejamento, preparar e implantar módulos concluídos progressivamente, mediante validações essenciais e possibilidade de reversão. Preservar autenticação administrativa, HTTPS, dados, backups e todos os demais serviços. Não autoriza contratação, exclusão de dados ou alterações nos outros serviços. Esta decisão substitui a sequência de liberação local/convidados da revisão H00 abaixo, que permanece como histórico e evidência; não elimina requisitos funcionais nem o checklist R01.

### Separação de acesso público e lançamento comercial

- Publicar a vitrine sem BasicAuth de entrada, após verificação mínima das condições operacionais autorizadas. Administração continua autenticada, autorizada por função e protegida no servidor.
- Inicialmente manter cadastro público, vendas reais e indexação desativados, conforme autorização H01 anterior; divulgar e habilitar transações somente por decisão expressa posterior, após requisitos aplicáveis. Site não divulgado é público e pode ser descoberto. Noindex não constitui controle de acesso.
- H00 foi aprovado no CI #81 (12/12), commit 055daf9c02f95d76897676ecddab7dcbae8cfab9. Seu overlay descartável não é código de produção; não promover o overlay nem assumir que seu bloqueio de vendas já existe na aplicação implantada.
- Para evitar colisão de identificadores, chamar a primeira entrega operacional de PUB-01 (H01 online, denominação utilizada na conversa); o ID histórico H01 da matriz continua significando homologação de dados reais. O marco H00 permanece concluído no escopo descartável, sem nova instalação local para o proprietário.

### Ordem de implantação aprovada

**Atualização de complemento (23/12/2026, Módulo 06):** PR #22 integrado, CIs #134–136 7/7 cada, 64 unitários, migração 013 transacional, 11 cenários CD, reversão real ARM64 M05→M06→M05 em schema 013, publicação #12 aprovada. Adiantamento, parcelas, devolução integral apta, reembolso e conciliação manual implementados. PR #21 rascunho atualizado, sem merge. Preflight real e autorização específica de migração/CD pendentes; M05 permanece no manifesto aprovado; Q05 extensa adiada. Ver checkpoint e limites comerciais.

**Histórico de execução (23/12/2026, Módulo 06):** M06 parcial: PR #20 integrado, CIs #127–129 aprovados, 62 unitários, upgrade sintético 012→013 aprovado, publicação ARM64 #11 concluída. PR #21 rascunho bloqueado por migração 013/CD. M05 permanece em produção, etapas 01–05 concluídas. Pendências de devolução/estorno/adiantamento, preparação operacional e autorização específica; M07 não autorizado. Q05 extensa adiada. Evidências no checkpoint de continuidade.

**Atualização de execução (23/12/2026, Módulo 05 concluído):** etapas 01–05 concluídas no escopo técnico. Termius confirmou digest autorizado, app/db 1/1, rotas HTTP 200, APIs sem sessão HTTP 401, checkout/cadastro desativados, noindex, backups success e timer active; CI #118 aprovado. M06 aguarda autorização. H01/H02, avaliação autenticada, riscos residuais e Q05 pendentes. Evidências no checkpoint de continuidade.

**Histórico de promoção (23/12/2026, Módulo 05):** PR #19 integrado após autorização e CI #115 aprovado, commit ac582a8e5f28c966302e7186dfc4bd8d81658857. Manifesto aprovado conferido; implantação efetiva pendente de evidência Termius. M05 parcial. M06 não autorizado. Q05 adiada.

**Histórico de execução (23/12/2026, Módulo 05):** desenvolvimento validado (PR #18, CI #111–113, 60 unitários), publicação ARM64 #10 concluída e PR #19 de promoção aberto. M05 parcial, aguardando autorização e implantação. M04 segue em produção; etapas 01–04 concluídas. Sem migração, vendas reais, pagamento ou dados reais alterados. Q05 adiada. Evidências e regra de negócio no checkpoint de continuidade.

**Atualização de execução (23/12/2026, Módulo 04):** ordens 01 a 04 concluídas no escopo técnico de entrega e implantação. PRs #16 e #17 integrados, CI #100–102 7/7 cada, 58 unitários, publicação ARM64 #9, CI #104/#106 aprovados. Termius confirmou digest autorizado, app/db 1/1, rotas de estoque/produção 200, APIs administrativas 401, cadastro/checkout desativados, noindex, backups success e timer active. M05 aguarda autorização. Dados reais/H01, avaliação autenticada, riscos residuais e Q05 permanecem pendentes. Evidências no checkpoint de continuidade.

**Atualização de execução (22/12/2026, Módulo 03):** ordens 01 a 03 concluídas no escopo de implantação. Revisão ab8eedb0d1d993d07b006f725312f424bd65d3bc, PRs #14 e #15 integrados, CI #93 7/7, publicação ARM64 #8 aprovada na segunda tentativa; Termius confirmou digest, serviços, vitrine e administração, APIs administrativas protegidas, cadastro/checkout desativados, noindex, backups com resultado de sucesso e timer ativo. H01 real não encerrada. Próxima ordem 04, aguardando autorização. Evidências, riscos residuais e limites no checkpoint de continuidade.

**Atualização de execução (22/12/2026):** ordens 01 (PUB-01) e 02 concluídas. Módulo 02 implantado e confirmado pelo Termius: revisão 42f516f166daf487d3ec56898fd527ffafe43d27, PRs #12 e #13 integrados, CI #86 7/7, Studio público HTTP 200, administração HTTP 401 sem sessão, checkout/cadastro desativados, backups com resultado de sucesso e timer ativo. Próxima ordem 03, aguardando autorização do responsável. Evidências e limites no checkpoint de continuidade. A avaliação do usuário e homologação extensa não se confundem com implantação concluída.

| Ordem | Entrega | Relação com checklist original |
|---|---|---|
| 01 | Liberação pública sem divulgação | PUB-01: HTTPS, saúde, autenticação administrativa, cadastro/checkout inicialmente bloqueados, noindex, backup e reversão |
| 02 | Vitrine, catálogo, calculadora e Studio | H03; navegação, imagens, responsividade e simulador público sem exposição de dados privados |
| 03 | Produtos, custos e precificação | C05, H01; publicação explícita, custos e preços conferidos |
| 04 | Estoque e produção | C03/C04; insumos, fornecedores, compras, fichas, lotes, perdas e disponibilidade |
| 05 | Carrinho, checkout e pedidos | C01–C03 e parte de L01; endereço, retirada/entrega, reserva, confirmação, cancelamento, idempotência; sem venda real antes do aceite |
| 06 | PDV e integração financeira | C01/C02, H02; recebimento único, reembolso, conciliação e fluxo integrado |
| 07 | Pagamentos | L01, F01; Pix/cartões em sandbox antes de habilitação real, conciliação, estornos e validação de notificações |
| 08 | Fretes, entregas e notificações | L01/L03; prazo, logística, rastreio, consentimento |
| 09 | Contas, segurança e privacidade | S01–S03, L02; recuperação, MFA, permissões, sessões, políticas; proteção mínima de acesso exigida desde PUB-01, não adiada |
| 10 | Relatórios e gestão empresarial | F01–F03; indicadores, caixa, recebíveis, escopo fiscal e contábil |
| 11 | Homologação extensa e encerramento Q05 | Q02–Q05, H01–H03; regressões integrais, concorrência, carga, acessibilidade, DR A/B/C, RTO/RPO e 31 grupos |
| 12 | Lançamento comercial v1.0.0 | R01 integral, aceite do responsável, ativação comercial, indexação e divulgação |

A ordem é de entregas, não dispensa dependências. Se uma alteração exigir segurança, integridade ou migração prévia, resolver essa dependência antes de promover o módulo. Reutilizar código existente, manter identidade visual, evitar reescrita. Identificar versões por commit/digest real; não prometer datas. O responsável avalia cada módulo no site definitivo, sem instalação no computador.

### Regra de promoção incremental

Para cada entrega: mudança de escopo pequeno em branch de desenvolvimento, testes unitários e regressões pertinentes em CI descartável, build e imagem ARM64 do SHA candidato, verificação de segurança proporcional, compatibilidade de schema, backup preventivo verificado e plano de retorno. Preservar os gates do CD, proteção da branch de promoção e aprovação da revisão/digest; não automatizar promoção silenciosa. Migração de schema requer ensaio e procedimento próprio compatível com a baseline do CD. Após promoção: confirmar saúde, revisão/digest, HTTPS, fluxos afetados, limites de acesso, demais serviços e possibilidade de retorno; registrar evidências. Não executar suítes destrutivas, carga ou fixtures no banco real. Não confundir autorização geral de desenvolvimento com aprovação de alterações fora do escopo. Os testes extensos inéditos são adiados; testes existentes e verificações essenciais não são suprimidos.

### Q05 adiada, não encerrada

Preservar Q05.1, Q05.2.2-B/C/D, matriz e evidências até CI #81; não criar novos laboratórios de demonstração para o responsável. Retomar Q05.2.2-E e ensaio independente na etapa 11. Permanecem os critérios aprovados de 31/31 grupos, RPO <=24h, RTO rollback <=15min, perda total <=8h após recursos disponíveis, recuperação funcional, persistência, isolamento e limpeza. Q04 (backups efetivos) e retorno mínimo são condições das promoções, não atividades adiadas. Se backup/saúde/reversão indispensáveis não puderem ser confirmados, bloquear a intervenção específica, não o desenvolvimento inteiro. Nenhuma contratação autorizada.

### Situação operacional atualizada — PUB-01 concluída em 22/12/2026

O responsável executou a intervenção na Oracle via Termius. O retorno do terminal confirma HTTP 200 público, HTTP 401 para API administrativa sem autenticação, cadastro desativado, noindex mantido, bloqueio de INSERT de novos pedidos e vendas PDV, diagnóstico CD OK e timer CD ativo, com cópia privada de reversão. Versão aprovada preservada, sem troca de imagem ou migração. Detalhes e limites em docs/CONTINUIDADE-PROJETO.md. Status da ordem 01: concluída no escopo de abertura pública; ordem 02: próxima. O site definitivo está acessível ao responsável sem senha externa, mas administração exige login. Não equivale à homologação comercial R01; botões comerciais e Studio público ainda requerem adequação. Q05 permanece programada para a etapa final.

### Situação operacional anterior à PUB-01 (histórico)

CI #81 confirmado no GitHub; manifesto aprovado segue na revisão 90026506e28037ef95a6379b7b9dedfa6b4451a1, digest sha256:4f94dc52b535d271c5991af53fe1eaa0307019868ae5d61a23ca93b43f0ad6f7. Isso não comprova a versão em execução. Configuração histórica de preview usa middleware BasicAuth e HTTPS; o código aprovado contém checkout capaz de criar pedidos de conta autenticada. O bloqueio de negócio do H00 não é permanente. Não remover senha sem confirmar ou implementar a proteção comercial inicialmente autorizada, isolamento, saúde, HTTPS e reversão. Não há conexão administrativa Oracle nesta sessão; consulta web do domínio não confirmou disponibilidade. Não foi realizada abertura, promoção ou alteração no servidor. Próximo trabalho: obter acesso administrativo autorizado sem compartilhar segredos pelo chat, concluir PUB-01 com verificação e alteração exclusiva da ArtDecor 3D. Não alterar Traefik global, outros serviços, banco alheio ou rede compartilhada. Este commit é documental, em test/q05-2-laboratorio-v0.8.6, sem publicação de imagem.

As seções seguintes registram revisões históricas; em caso de conflito de sequência de liberação, prevalece a diretriz vigente acima. Os requisitos do checklist original continuam válidos para lançamento comercial.

## Revisão aprovada — 22/12/2026: utilização progressiva (H00)

O responsável aprova a priorização de uso particular e demonstração privada, sem alterar os gates de lançamento público. Base Q05.2.2-D, commit 5465d0ef656bdcf9a624fde0c230a0b990b74c03, CI #79 (11/11), recuperação integrada sintética. O planejamento original abaixo é histórico e continua aplicável aos requisitos de negócio; esta seção reordena as entregas. Não autoriza implantação, publicação, contratação, Oracle, dados reais ou abertura externa.

| Nível | Escopo | Critérios mínimos para autorizar liberação |
|---|---|---|
| 1 Particular | Avaliação local de catálogo, Studio, calculadora e gestão | Revisão identificada e testada, dados sintéticos, administração autenticada, ambiente separado, desktop/mobile, sem operações reais; aprovação do responsável em ambiente específico |
| 2 Convidados | Catálogo, imagens, cálculo e Studio sem persistência pessoal | Acesso controlado individual/revogável, separação de administração, cadastro público fechado, proibição no servidor de vendas/pagamentos/carrinho/estoque e coleta pessoal; aviso de valores ilustrativos; verificar proteção, TLS, noindex e ausência de acesso à produção; autorização explícita antes de compartilhar |
| 3 Piloto comercial | Clientes selecionados, pedidos e pagamentos manuais conferidos | Q05 encerrada, C01–C05 e S01–S03 aplicáveis homologados; H01–H03, inventário/preços reais autorizados, não duplicar pedido/PDV/financeiro, reserva/disponibilidade, regras de pagamento/entrega/reembolso, privacidade, fiscal e atendimento definidos; aceite específico |
| 4 Público v1.0.0 | Cadastro aberto e loja | Checklist de R01 integral, operação monitorada, plano de retorno, aprovação expressa; nenhum bloqueio de lançamento dispensado por H00 |

H00 é a preparação descartável dos níveis 1/2, não a sua liberação externa. A gestão nesta demonstração é somente leitura; uso interno de escrita com dados fictícios poderá ser homologado separadamente. Pagamentos online, frete automático, relatórios avançados e 3D avançado não são exigidos para demonstração, nem para piloto se houver procedimento manual seguro e aceito quando aplicável. Não inventar datas nem estimativa de percentual de conclusão.

Q05 em paralelo: Q05.2.2-E é a última preparação planejada, seguida de ensaio independente A/B/C e aceite final. Critérios: configuração executável e revisada, isolamento/TLS/credenciais segregadas, perda completa da origem, recuperação integral de banco e aplicação, rollback e falhas, timers/reboot/persistência, RPO <=24h em rotina saudável, RTO rollback <=15 min e perda total <=8h após recursos disponíveis, 31/31 grupos aceitos com evidências, limpeza/revogação/custos, zero impacto não autorizado, relatório e aceite do responsável. Não criar subdivisões preparatórias sem falha relevante ou requisito objetivo. Não reduzir a matriz nem tratar CI único como prova de três máquinas. Provisionamento exige aprovação separada, cotação atualizada e teto aprovado. H00 não encerra Q05.

**Data de referência:** 16/12/2026  
**Estado:** proposta de planejamento para revisão do responsável; não constitui homologação comercial.  
**Escopo:** aplicação ArtDecor 3D, processos industriais e comerciais, segurança, qualidade, infraestrutura e recuperação. Nenhuma alteração operacional autorizada por este documento.

## 1. Resumo executivo

A ArtDecor 3D — Onde a arte ganha forma — combina vitrine de placas e molduras decorativas de gesso, calculadora de materiais, Studio de projetos e gestão de fabricação e comercialização. A base deve ser preservada: não há justificativa identificada para reescrever a arquitetura ou redesenhar a identidade visual.

A principal prioridade é consolidar a qualidade da aplicação existente: automatizar os testes de integração com PostgreSQL descartável. Em seguida, resolver a integração dos pedidos do site com estoque, PDV e financeiro, antes de registrar vendas reais. A expansão de funcionalidades deve ser incremental e depender de critérios de aceite verificáveis.

A infraestrutura já demonstrou implantação e retorno planejado por manifesto aprovado, backup preventivo local e remoto e rollback nativo do Swarm em serviço isolado. Ainda não há prova de todos os caminhos de falha do CD, ensaio integral de recuperação sem o servidor antigo ou confirmação dos primeiros ciclos de backup agendados. Não confundir funcionamento da infraestrutura com homologação da gestão comercial.

## 2. Base, metodologia e limites

| Referência | Valor auditado |
|---|---|
| Versão declarada | 0.8.5 em package.json |
| Revisão autorizada | f812f0e88911f3dca979f71fac6429a4606b1226 |
| Digest autorizado | sha256:debc95c4bb2c871626c87fceb384150b30ae9149bc880576ed4878ecde87f61c |
| Branch de desenvolvimento | deploy/oracle-v0.8.6, f3018a44c532c8c5f39163cbf510c2680b68eff7 antes deste documento |
| Branch de promoção | deploy/oracle-approved |
| Arquitetura | Next.js, React, TypeScript/JavaScript, Node 22, PostgreSQL 17, Docker Swarm ARM64 |
| Schema | 12 migrações, db/001 a db/012 |
| Validação histórica | 42 testes unitários aprovados e build ARM64; três integrações reportadas como aprovadas localmente |

Fontes de evidência:
- [Árvore imutável da aplicação auditada](https://github.com/serjaoberrantero1986/artdecor3d/tree/f812f0e88911f3dca979f71fac6429a4606b1226).
- [Manifesto autorizado](https://github.com/serjaoberrantero1986/artdecor3d/blob/deploy/oracle-approved/deploy/oracle-release.json), consultado em 16/12/2026; pode mudar em promoções futuras.
- [Comparação entre revisão de produção e desenvolvimento](https://github.com/serjaoberrantero1986/artdecor3d/compare/f812f0e88911f3dca979f71fac6429a4606b1226...f3018a44c532c8c5f39163cbf510c2680b68eff7): marcador da API de saúde, cinco scripts operacionais adicionados e documentação DR; sem alterações nos módulos comerciais.
- [CI da aplicação](https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/49665177546) e [build ARM64](https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/49665177536) da revisão autorizada.
- [Histórico v0.8](progresso-v0.8.md) e [plano de recuperação](recuperacao-de-desastres.md).

Método: leitura dos arquivos, rotas, regras de negócio, estrutura das migrações, scripts de integração e registros disponíveis; comparação de revisões. Os caminhos relativos apontam para a branch que contém este documento; a árvore imutável acima é a referência histórica.

Não foram executados novos testes, scanners de dependências, testes de carga, inspeções de dados, navegação autenticada ou verificação dinâmica de vulnerabilidades. Não houve acesso à Oracle ou ao banco para esta auditoria. A identidade visual foi avaliada por componentes e recursos de código, sem julgamento de capturas recentes. Não é uma certificação de segurança, acessibilidade, adequação fiscal ou conformidade legal. Ausências significam funcionalidade não identificada no código revisado, não prova absoluta de inexistência fora dele.

**Legenda:** implementado = código encontrado; parcial = fluxo existente com lacunas explícitas; validar = regras presentes que exigem ensaio; pendente = capacidade não encontrada ou decisão em aberto. Nenhuma classificação equivale a aceite de produção.

## 3. Inventário funcional

| Módulo | Estado | Recursos encontrados | Lacuna / validação |
|---|---|---|---|
| Site e vitrine | Implementado | Coleção dinâmica, filtros, inspiração, contatos, temas e layout responsivo | Testar mobile real, acessibilidade, desempenho, estados vazios e falha de banco; políticas comerciais antes da abertura |
| Produtos | Implementado | Cadastro, duplicação, medidas, materiais, categorias, status, publicação | Distinguir alterações internas e públicas; validar dados comerciais |
| Fotos | Implementado | Upload, recorte, rotação, capa, galeria e indicação de foto real/ilustrativa | Validar qualidade, limites e concorrência de upload; acompanhar crescimento dos backups |
| Precificação | Implementado | Custo unitário, lote, receita técnica, taxas, margem, histórico e desconto | Custos reais, limites monetários e justificativas de venda abaixo do equilíbrio |
| Rentabilidade | Validar | Custos recentes de insumos, margem e alertas | Diferenciar preço interno e publicado, regras de custo e alertas de dados incompletos |
| Studio e calculadora | Implementado | Ambientes, superfícies, aberturas, perdas, paginação, perspectiva, cores e impressão | Desempenho, precisão física e compatibilidade de projetos antigos |
| Projetos e orçamentos | Implementado | Persistência por conta, revisões e lista de materiais | Salvamento de modelos desativados, recuperação de edição e cotação comercial formal |
| Contas | Parcial | Login, logout, cadastro configurável, sessão e proteção de origem | Recuperação de senha, MFA, gestão de sessões e permissões |
| Loja e carrinho | Parcial | Visitante, conta, quantidades, revisão, endereço, retirada/entrega | Frete, prazo, disponibilidade e pagamento |
| Pedidos | Parcial | Criação, histórico, estados, vínculo produtivo, baixa no encerramento | Recebimento, reserva, cancelamento/retorno após entrega |
| Painel | Implementado | Compras, pedidos, alertas de margem, vencidos, produção e estoque | Precisão dos indicadores e definição de métricas |
| Clientes | Implementado | Cadastro manual e perfis da loja | Deduplicação, controle de dados pessoais e permissões |
| Fornecedores e insumos | Implementado | Cadastros, status, unidades, categorias e notas | Homologar unidades, compras e mudanças de cadastro |
| Compras | Implementado | Histórico, lançamento e cancelamento com estoque e financeiro | Conciliação de compras antigas, vencimentos e duplicidade |
| Estoque | Validar | Inventário, saldo, mínimo, histórico, entrada, consumo e proteção contra negativo | Reserva, rastreabilidade, inventário inicial e custo |
| Fichas técnicas | Implementado | Versões, rendimento, consumo, custos adicionais | Validar fórmulas reais, perdas, rendimento e histórico |
| Produção | Validar | Ordens, etapas, vínculo com pedido, consumo real e perdas | Duplicidade entre produção rápida e OP, ordens iniciadas interrompidas |
| PDV | Validar | Loja/WhatsApp, desconto, troco, comprovante, cancelamento | Recebimento conferido pelo operador, sem integração fiscal ou bancária |
| Financeiro | Parcial | Contas, extrato, caixa físico, reembolsos, resultado estimado | Pedidos web, parcelamento, saldo inicial, conciliação e recebíveis |
| Relatórios | Parcial | Histórico de compras, filtros, CSV e comparativos | Indicadores de venda, produção, estoque e financeiro |
| Infraestrutura | Implementado, validar | HTTPS, preview, ARM64, backups e CI/CD | Ciclos agendados, alertas, DR integral e caminhos de falha do CD |

## 4. Análise por domínio e evidências

### 4.1 Identidade visual, vitrine e catálogo
[home.tsx](../app/home.tsx), [página do produto](../app/produtos/%5Bcodigo%5D/page.tsx), [storefront](../lib/server/storefront.ts), [cadastro](../app/api/admin/products/route.js), [publicação](../app/api/admin/gallery/route.js).

Preservar marca, slogan, imagens aprovadas, composição editorial, temas e navegação. A aplicação inclui metadados por produto, alternativas textuais e recursos de acessibilidade, mas não há auditoria WCAG concluída. Homologação exige navegação por teclado, foco, contraste, zoom, mobile e teclado virtual, sem mudanças estéticas desnecessárias. Indexação está intencionalmente bloqueada no preview; não remover BasicAuth, noindex ou cadastro fechado antecipadamente.

Modelos iniciais documentados, sem nova leitura do banco:
| Código | Produto | Dimensões | Cobertura teórica |
|---|---|---|---|
| PD01 | Placa Diamante | 38 × 38 cm | 0,1444 m² |
| PR01 | Placa Ripado | 39 × 39 cm | 0,1521 m² |
| MM01 | Moldura Moderna | 49,5 × 16,5 cm | 0,495 m linear |
| ME01 | Moldura Escadinha | 49,5 × 8 cm | 0,495 m linear |

A edição interna não publica automaticamente os dados comerciais. A versão publicada deve permanecer controlada; adicionar indicação clara de divergência e revisão antes da publicação. Confirmar preços, fotos, dimensões, disponibilidade e condições de entrega com o responsável, sem inventar dados de catálogo.

### 4.2 Precificação e rentabilidade
[pricing.mjs](../lib/pricing.mjs), [API de preços](../app/api/admin/pricing/route.js), [profit.mjs](../lib/server/profit.mjs).

Cálculos principais em BigInt, com custo por peça, lote ou ficha; taxas, margem, perdas, histórico e preço manual. Fórmula de referência: equilíbrio = custo total por peça / (1 - taxas); sugestão = custo total por peça / (1 - taxas - margem), arredondamento para cima em centavos. Não confundir margem com markup.

Validar limites de conversão para Number, valores extremos, arredondamento, custo incompleto, descontos, mudanças de ficha e publicação concorrente. Distinguir margem projetada da margem realizada e preço interno do público. Confirmar taxas e rateios com dados reais. Venda com prejuízo pode ser autorizada no fluxo atual; propor permissão e justificativa auditada.

### 4.3 Studio, calculadora e projetos
[studio.mjs](../lib/studio.mjs), [studio.tsx](../app/studio.tsx), [visualizer.tsx](../app/visualizer.tsx), [calculadora](../app/calculator.tsx), [projetos](../app/api/cloud/projects/route.js), [validação](../lib/server/validation.mjs).

Implementa paginação de área e comprimento, aberturas sem sobreposição, reserva e total por superfície/ambiente. Perspectiva por SVG/CSS não é um motor tridimensional fotorealista; estimativa conservadora não garante otimização de recortes ou exatidão de obra. Projetos guardam referências de modelo; testar abertura e salvamento quando produto é alterado, desativado ou não publicado. Testar limites de superfície, dimensões e desempenho, exportação/impressão, edição simultânea e isolamento por conta. Melhorias futuras: rascunhos locais seguros, histórico e cotação comercial versionada, sem prometer realidade aumentada.

### 4.4 Loja, pedido e recebimento
[API shop](../app/api/shop/%5Baction%5D/route.js), [transições](../lib/shop.ts), [carrinho](../app/carrinho/page.tsx), [pedidos](../app/orders.tsx).

Checkout valida revisão do carrinho, preço publicado, perfil e endereço; repetição de checkout usa pedido da mesma revisão. Pedido passa por pending, confirmed, preparing, ready, completed ou cancelled. Conclusão executa baixa de estoque na mesma transação da mudança de estado, com proteção de saldo; não gera receita financeira. Não há reserva na confirmação. Cancelamento após completed não é fluxo previsto.

**Lacuna confirmada, não falha oculta:** pedidos de teste do site foram explicitamente excluídos da receita em v0.8.5. Antes de vendas reais, escolher regra de recebimento, vínculo único por pedido, pagamento/estorno e prevenção de registro duplo no PDV. Definir ciclo de disponibilidade para pronta entrega e sob encomenda. Pagamento online, conciliação, cálculo de frete e prazo automatizado não foram encontrados. Não confundir pedido confirmado com dinheiro recebido.

### 4.5 Gestão, compras, estoque e produção
[API gestão](../app/api/admin/management/%5Bmodule%5D/route.js), [stock.mjs](../lib/server/stock.mjs), [production.mjs](../lib/server/production.mjs), [relatórios](../app/admin/gestao/history.tsx).

Compras integram entrada de insumos e contas a pagar em transação; cancelamento reverte estoque e anula pendência ou cria crédito quando pago. Estoque usa movimentos, revisões, bloqueio transacional compartilhado e restrição de saldo. Fichas técnicas versionadas e OP preservam versão planejada, consumo real e perdas. A conclusão de produção não altera automaticamente pedido.

Produção rápida pelo estoque e OP são caminhos separados, explicitamente documentados: registrar o mesmo lote nos dois caminhos pode duplicar movimentos com identificadores diferentes. Propor referência única de lote e prevenção de duplicidade, preservando operações legítimas. OP iniciada ou em secagem não tem caminho de cancelamento previsto no estado atual; definir interrupção, perda e destinação de insumos antes de implementar. Validar corrida entre pedidos, compras, PDV e fabricação. O modelo de custo recente é gerencial, não um método contábil de avaliação certificado.

Histórico de compras possui CSV, filtros e comparativos; considerar paginação em listas extensas e exportações com permissão e proteção de dados. Indicadores podem contabilizar cliente manual e web separadamente; definir deduplicação e semântica.

### 4.6 PDV e financeiro
[pos.mjs](../lib/server/pos.mjs), [cálculo PDV](../lib/pos.mjs), [finance.mjs](../lib/server/finance.mjs), [interface financeiro](../app/admin/gestao/finance.tsx).

PDV registra venda e recebimento, desconto, troco, cliente opcional, estoque, comprovante não fiscal e cancelamento. Cancelamento recompõe estoque e cria obrigação de reembolso, sem marcar devolução financeira automaticamente. Pix e cartões são formas registradas, não processamento de cobrança. Transação e identificador de venda oferecem proteção contra reenvio. Validar concorrência e limites.

Financeiro apresenta contas a pagar/receber, vencimentos, extrato, caixa físico, entradas e saídas, comparativos de seis meses e resultado estimado. Saldo acumulado parte de zero. Compras afetam fluxo no pagamento; resultado usa custos e taxas estimados na venda e despesas manuais liquidadas. Cartões entram na data do registro, sem calendário de recebíveis ou conciliação. Vendas web não integram receita. Não tratar como DRE contábil completa nem inventar custos históricos.

Definir saldo inicial, parcelamento, recebimentos parciais, conciliação e eventual exportação fiscal/contábil com responsável competente. Distinguir pagamento efetivo de previsão. Proibir lançamento duplicado de compra, venda web e PDV. Testar cancelamentos em mês diferente, reembolso pendente, custo ausente, caixa fora do período e arredondamento.

### 4.7 Contas, autorização e segurança
[security.mjs](../lib/server/security.mjs), [http.mjs](../lib/server/http.mjs), [API de conta](../app/api/account/%5Baction%5D/route.js), [layout admin](../app/admin/layout.tsx), [overview](../app/api/admin/overview/route.js).

Pontos positivos: scrypt com salt aleatório, tokens aleatórios armazenados por hash, cookies HttpOnly/Secure em HTTPS, origem exata em mutações, consultas parametrizadas para valores, limites de corpo, rate limit, sessões com expiração e APIs de gestão protegidas. Galeria converte imagens para WebP e restringe tamanho e formato.

Perfis customer, staff e admin existem, mas a gestão principal exige admin; a API overview permite staff com dados limitados. Definir matriz de permissões de menor privilégio por função, sem contas administrativas compartilhadas. Não confiar somente em bloqueio visual: impor autorização em servidor para cada ação e objeto. Recuperação segura de senha, MFA administrativo, gestão de sessões e auditoria consultável não estão completas. O limite global de login pode causar bloqueio coletivo temporário; revisar com testes de abuso e consumo de memória. Rever dependências, cabeçalhos, logs, política de dados, retenção e exclusão. Nenhum CVE específico foi confirmado nesta auditoria; não alegar ausência de vulnerabilidades.

### 4.8 Qualidade, arquitetura e operação
[package.json](../package.json), [CI](../.github/workflows/ci.yml), [build ARM64](../.github/workflows/oracle-image.yml), [scripts](../scripts/), [DR](recuperacao-de-desastres.md).

CI executa npm test e npm run build. Existem três integrações (test:integration, test:shop, test:management), documentadas como aprovadas localmente, mas não executadas no workflow atual. Esta é a primeira lacuna técnica a resolver. As suítes modificam dados de teste e exigem banco artdecor3d_dev em localhost:55432 com cadastro habilitado; nunca executá-las na Oracle. Revisar scripts e garantir isolamento, fixtures, limpeza e execução determinística. Preservar teste unitário, build e geração ARM64; analisar dependências e adicionar testes de navegador.

CD atual aceita somente imagens cuja estrutura db e migrador coincidem com a baseline aprovada, e faz backup antes de atualizar. Mudança de schema exige procedimento de migração manual e revisão da baseline/CD; não desabilitar guardas para promover. Uma réplica stop-first permite breve indisponibilidade; não prometer zero downtime. Backups diários, retenção aproximada de 30 dias e chave AGE externa. Ausência da chave no caminho local previsto foi confirmada pelo operador; não é prova de ausência em todos os discos. Validar primeiros agendamentos, restauração independente e demais limites do DR. Outros serviços ficam fora de escopo.

## 5. Matriz de prioridades

Classificação qualitativa, não CVSS nem estimativa de esforço. P1 = base de segurança/qualidade; P2 = bloquear vendas reais até resolver ou aceitar risco formalmente; P3 = operação interna; P4 = expansão. ID estável para referência em futuras issues/PRs. Estado inicial de todos os itens: planejado, salvo evidência histórica indicada.

| ID | Prioridade | Trabalho | Critério mínimo de aceite | Versão proposta |
|---|---|---|---|---|
| Q01 | P1 | CI com três integrações | PostgreSQL descartável local do runner; três suítes, unitários e build verdes; sem secrets Oracle | 0.8.6 |
| Q02 | P1 | Regressões comerciais | Cenários de concorrência, duplicidade, cancelamento, saldo, centavos e autorização | 0.8.6 |
| Q03 | P1 | Dependências e segurança técnica | Revisão de versões fixadas, scan e triagem; nenhuma pendência crítica sem decisão | 0.8.6 |
| Q04 | P1 | Backups agendados | Logs do primeiro ciclo local/R2 e evidência de integridade | 0.8.6 |
| Q05 | P1 | Recuperação e falhas CD | Ensaio isolado de resgate R2/AGE e schema; revisar tratamento pending/failed e cleanup | 0.8.6–1.0.0 |
| C01 | P2 | Pedido web ↔ financeiro | Vínculo único, regra de recebimento e reembolso; sem receita duplicada | 0.8.7 |
| C02 | P2 | Pedido ↔ PDV | Não registrar novamente venda da loja; trilha auditável e testes de reenvio | 0.8.7 |
| C03 | P2 | Reserva/disponibilidade | Política pronta entrega/sob encomenda; concorrência sem venda indevida | 0.8.7 |
| C04 | P2 | Fabricação e perdas | Referência de lote, prevenção de duplicidade e tratamento de interrupção | 0.8.7 |
| C05 | P2 | Preço e publicação | Mostrar divergências, validar limites e publicação explícita | 0.8.7–0.8.9 |
| S01 | P3 (bloqueia abertura) | Perfis de funcionários | Matriz aprovada, enforcement no servidor e testes negativos | 0.8.8 |
| S02 | P3 (bloqueia abertura) | Recuperação de acesso e MFA | Fluxo seguro, revogação, testes e recuperação administrativa | 0.8.8 |
| S03 | P3 | Sessões, auditoria e abuso | Revogação, limites de autenticação revisados e logs sem segredos | 0.8.8 |
| H01 | P2 | Dados reais homologados | Inventário físico, custos, fichas, preços e fotos aprovados pelo responsável | 0.8.9 |
| H02 | P2 | Homologação operacional | Compra → produção → estoque → pedido/PDV → financeiro com dados fictícios | 0.8.9 |
| H03 | P3 | Usabilidade e Studio | Mobile, teclado, acessibilidade, relatórios e projetos antigos | 0.8.9 |
| F01 | P3 | Financeiro ampliado | Saldo inicial, parcelas, recebíveis e conciliação conforme regras aprovadas | 0.9.0 |
| F02 | P3 | Relatórios empresariais | Indicadores reconciliados, filtros, paginação e exportação autorizada | 0.9.0 |
| F03 | P3 | Fiscal/contábil | Definir requisitos com profissional competente; comprovantes rotulados corretamente | 0.9.0–0.9.5 |
| L01 | P4 | Pagamento e entrega | Integração ou procedimento manual aprovado; validação de recebimento, frete e prazo | 0.9.5 |
| L02 | P4 (bloqueia abertura) | Privacidade e políticas comerciais | Conteúdo aprovado, controles de dados e atendimento | 0.9.5 |
| L03 | P4 | Notificações e evolução Studio | Consentimento/entrega confiável; protótipo 3D somente se aprovado | 0.9.5+ |
| R01 | P1 (gate final) | Lançamento comercial | Todos os gates obrigatórios, aceite do responsável, DR ensaiado e plano de reversão | 1.0.0 |

Dependências: Q01 antecede alterações comerciais; C01/C02/C03/C04 antecedem H02; S01/S02/S03 e L02 antecedem abertura pública; H01 exige dados reais autorizados; Q05 e R01 não são substituídos por testes nativos isolados já realizados. P3/P4 não significam dispensáveis quando marcados como bloqueadores de abertura. Alterar prioridade exige registrar motivo.

## 6. Roadmap de versões (proposta sem calendário ou promessa)

| Versão | Objetivo | Escopo principal | Gate de saída |
|---|---|---|---|
| 0.8.5 atual | Baseline | Aplicação e infraestrutura conhecidas | Evidências históricas registradas, não homologação final |
| 0.8.6 | Qualidade e estabilidade | Q01–Q04; começar Q05 | Integrações automatizadas em CI, unitários/build, triagem de segurança e backup agendado confirmado |
| 0.8.7 | Integração comercial | C01–C05 | Pedido, estoque, produção, PDV e financeiro reconciliados em laboratório; migração revisada se necessária |
| 0.8.8 | Segurança e usuários | S01–S03 | Permissões verificadas por API, recuperação/MFA e sessões homologadas |
| 0.8.9 | Homologação operacional | H01–H03, C05 | Fluxos com dados fictícios aprovados; dados reais autorizados e validados separadamente; mobile e acessibilidade |
| 0.9.0 | Gestão empresarial | F01–F03 | Relatórios reconciliados, regras de caixa/recebíveis e escopo fiscal aprovados |
| 0.9.5 | Preparação comercial | L01–L03, F03, Q05 | Checkout e operação comercial seguros, políticas, atendimento, privacidade e ensaio DR |
| 1.0.0 | Lançamento comercial | R01 | Checklist final e autorização explícita de abertura |

Numeração proposta pelo planejamento; não altera package.json, tags ou manifesto. Não prometer datas sem estimar capacidade, dependências, custos e decisões do responsável. Entregas menores podem ser reordenadas por risco. Versões 0.9.1–0.9.4, 0.9.6–0.9.9 podem ser usadas para correções sem inventar funcionalidades. Realidade aumentada/3D avançado, automação industrial e outras expansões não são obrigatórias para 1.0.0 salvo decisão explícita.

## 7. Plano de execução da v0.8.6 — próxima etapa recomendada

1. Revisar compose.dev.yml, scripts/dev-db.mjs, migrate.mjs, role.mjs e as três suítes; documentar pré-condições de banco e porta.
2. Criar branch de trabalho separada após autorização. Configurar PostgreSQL 17 descartável no runner do GitHub Actions, localhost:55432, artdecor3d_dev, credenciais exclusivamente de teste, ambiente sem conexão Oracle. Ativar cadastro somente no processo de teste.
3. Aplicar migrações e permissões no banco descartável, iniciar aplicação local, aguardar readiness HTTP, executar as três suítes na ordem validada e limpar processos/containers mesmo em erro.
4. Preservar npm test e npm run build. Coletar logs sem credenciais; falha de qualquer suíte deve reprovar a execução, não mascarar com continue-on-error. Evitar concorrência entre testes que compartilham fixtures.
5. Testar novamente com fixtures limpas e validar regressões. Se houver falha, corrigir em PR próprio, não alterar expectativa para encobrir defeito.
6. Revisar CI e proteção de promoção: resultado global do workflow deve incluir a integração. O CD consulta sucesso de ci.yml e oracle-image.yml no commit exato; não remover esse gate. Mudança somente de docs/workflow pode não disparar o build ARM64 por filtro de caminhos; não promover imagem sem evidência correspondente. Não inventar digest.
7. Conferir backup agendado e pendências de DR por procedimento independente, somente leitura quando possível. Não executar testes de integração no servidor compartilhado.

Critério de aceite: workflow realmente executado com resultado verde das três integrações, testes unitários e build, sem alteração no app de produção, banco ou outros serviços. A primeira entrega pode ser somente CI; promoção de nova versão não é necessária para validar essa melhoria.

## 8. Cenários obrigatórios de homologação

| Cenário | Resultado esperado |
|---|---|
| Login, logout, sessão expirada, origem inválida | Autorização correta; nenhuma mutação indevida |
| Contas A/B, staff/admin | Isolamento de projetos, carrinhos, pedidos e funções administrativas |
| Criar/editar/duplicar produto, galeria, preço | Revisão controlada; vitrine só muda na publicação autorizada |
| Medidas, aberturas, perdas, projeto antigo | Cálculo consistente, mensagens úteis e preservação da referência de modelo |
| Compra e cancelamento | Estoque e financeiro mudam juntos ou nenhum muda |
| Inventário concorrente e saldo insuficiente | Conflito controlado e nenhuma movimentação parcial |
| Ficha e OP com perda total/parcial | Consumo correto, peças boas e custo coerentes, sem duplicidade |
| Pedido web com preço alterado e reenvio | Revalidação de preço e idempotência; sem pedido duplicado |
| Pedido concorrente com venda PDV | Política de disponibilidade respeitada; sem saldo negativo |
| Recebimento web, cancelamento e reembolso | Lançamento único e estado financeiro coerente |
| PDV dinheiro/Pix/cartão, desconto e troco | Centavos corretos, baixa única e comprovante não fiscal |
| Fechamento de caixa e reembolso | Dinheiro físico reconciliado; reembolso não presumido |
| Relatório e exportação | Totais conferidos, autorização e dados pessoais protegidos |
| Upload, mobile, teclado e erro de rede | Sem perda inesperada de edição; experiência acessível e recursos limitados |
| Backup, recuperação e rollback | Verificações do plano DR, proteção de outras aplicações e aceite registrado |

Executar primeiro em ambiente local/CI descartável com dados fictícios. Testes de escrita em homologação isolada exigem aprovação separada e plano de limpeza. Nunca usar clientes, pedidos ou dados financeiros reais como fixtures. Casos novos de negócio precisam de expectativa definida pelo responsável antes de implementação.

## 9. Governança de mudanças e preservação da Oracle

- Uma mudança pequena por branch/PR, descrição de escopo, evidências, riscos, compatibilidade, testes e reversão. Não misturar documentação e alteração funcional sem necessidade.
- Preservar identidade visual e dados existentes; mudanças de interface, schema, regras de negócio ou infraestrutura exigem revisão e autorização correspondente.
- Branch de desenvolvimento para código/testes; deploy/oracle-approved somente manifesto revision/digest aprovado por PR. Não contornar proteção nem habilitar automerge de produção.
- Migrações futuras: scripts novos versionados, ensaio em banco descartável e cópia restaurada autorizada; compatibilidade anterior/posterior e rollback de aplicação; evitar restauração automática do banco. CD bloqueia mudança de schema atual; planejar atualização da baseline sem remover proteção.
- Antes de promover: testes, imagem ARM64 por digest, origem e revisão, backup local/R2 verificado, saúde anterior, compatibilidade, janela e aprovação humana. Depois: logs, imagem, probes, estado CD e réplicas. Réplicas não certificam funcionalidade de outros serviços.
- Não executar comandos globais de prune, reboot, upgrade, restart Docker, mudanças compartilhadas no Traefik, DNS ou rede. Não acessar PostgreSQL de outros projetos. Não publicar credenciais, dados pessoais, dumps ou chaves. DR é documento complementar obrigatório.
- Preparar correções de segurança com prioridade, mas sem promover silenciosamente. Plano, implementação, homologação e autorização de produção são eventos distintos.

## 10. Critérios de lançamento v1.0.0

Checklist inicial, ainda não concluído:
- [ ] CI completo, integrações e build ARM64 aprovados para revisão candidata.
- [ ] Regras comerciais e financeiras aceitas, sem duplicidade e com reconciliação.
- [ ] Inventário, fichas, custos, preços, fotos e disponibilidade conferidos pelo responsável.
- [ ] Perfis de acesso, recuperação de senha, MFA, sessões e autorização verificados.
- [ ] Política de privacidade, atendimento, condições comerciais, entrega e requisitos fiscais definidos.
- [ ] Homologação mobile/desktop, acessibilidade, desempenho e falhas de rede.
- [ ] Dependências avaliadas e riscos críticos/altos resolvidos ou formalmente tratados sem comprometer segurança.
- [ ] Backup diário e remoto verificados, recuperação independente ensaiada, RPO/RTO medidos e aceitos.
- [ ] Migração e reversão aprovadas quando aplicável; infraestrutura e serviços compartilhados preservados.
- [ ] Monitoramento operacional, responsáveis, resposta a incidente e suporte definidos.
- [ ] Aprovação expressa do responsável para abertura pública e política de cadastro.
- [ ] Registro de versão, evidências e plano de retorno; observar operação após lançamento.

Não remover preview, BasicAuth, noindex ou desativação de cadastro com base somente no merge deste documento.

## 11. Registro e manutenção

Revisar este documento a cada versão, mudança de schema ou descoberta relevante. Manter IDs de prioridade, responsável, estado (planejado/em andamento/em revisão/validado/bloqueado), PR e evidência objetiva. Evitar percentuais arbitrários; progresso é gate concluído com registro. Propostas de funcionalidade não são compromissos de entrega.

**Decisão imediata proposta:** aprovar este documento e iniciar Q01 (automação das integrações) em PR independente, sem mudança de aplicação ou produção. Nenhuma issue, release, migração ou alteração de configuração é criada por este manual.
