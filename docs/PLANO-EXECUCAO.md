# ArtDecor 3D — Plano de execução e continuidade até v1.0.0

**27/12/2026 — adaptação operacional M06 concluída (9/9):** evidência Termius às 14:16:04 -03 confirma primeira execução automática 14:13:35–36, Result=success, ExecMainStatus=0, serviço oneshot inactive normal, proteções/redes OK, versão aprovada já instalada, nenhum serviço atualizado, pending ausente, próximo disparo 14:28:36. Timer active/enabled conforme verificação anterior. Schema 013 e CD corrigido SHA256 55a9cbcb0b2fa86d7e2c1c5b467948e831174997b63c20f3faa113d2d23f60c3 validados; M05 permanece em produção. M06 integral ainda parcial: PR #21/promoção M06 exigem autorização específica posterior, após revisão viva do PR, manifesto, digest, CI e plano de reversão. M07 não autorizado; Q05 extensa M11. Sem nova migração, vendas/pagamentos reais ou alterações em outros serviços.

**27/12/2026 — CD operacional e timer reativado:** Termius confirmou execução manual do serviço às 14:12:52–53 -03, Result=success, ExecMainStatus=0, versão aprovada já instalada, nenhum serviço atualizado, diagnose antes/depois OK. Timer existente reativado, active/enabled, M05 e PostgreSQL 1/1. Primeira ativação automática indicada por LAST 22ms ago; NEXT n/a durante consulta, conclusão do disparo e próximo horário ainda pendentes de conferência. Não declarar encerramento operacional até validar journal, Result e próximo agendamento. PR #21 e promoção M06 bloqueados; M06 parcial, Q05 extensa M11.

**27/12/2026 — instalação CD concluída:** evidência Termius confirma pré-verificação 14:09:39 -03, M05 e PostgreSQL 1/1, timer e serviço inativos, pending ausente. Instalação atômica sob trava, cópia cd-before-fix.sh preservada, SHA256 instalado 55a9cbcb0b2fa86d7e2c1c5b467948e831174997b63c20f3faa113d2d23f60c3, diagnose antes/depois OK sem alteração de serviço. Timer ainda inativo; próxima etapa verificar unidades, manifesto M05, estado current, executar check sem mudança de imagem e reativar timer existente. PR #21 e promoção M06 bloqueados. M06 parcial; Q05 extensa M11.

**27/12/2026 — M06:** logs CI #143 conferidos, 7/7 jobs, 64/64 unitários, regressão real 012/013 e reversão ARM64 aprovadas. Instalação CD e timer pendentes de revalidação Oracle; promoção bloqueada. Ver continuidade.

**Checkpoint vigente (23/12/2026):** M01–05 concluídos tecnicamente; M06 parcial, migração 013 real concluída, M05 preservado, CD corrigido validado em diagnóstico, commit c769927d0de05a7f9b0ead00b621b29b9f5b78f4 e CI #143 7/7 aprovados. Instalação definitiva do CD e reativação do timer pendentes; PR #21/promoção M06 bloqueados, M07 não autorizado, Q05 extensa adiada para M11. Conferir logs e estado vivo antes de instalar. Regra do titular: atualizar cronograma, checklist, continuidade main e histórico após cada commit de desenvolvimento, sem novo pedido, preservando histórico. Ver [checkpoint detalhado](CONTINUIDADE-PROJETO.md).

Referência: 22/12/2026. Base: diretriz de desenvolvimento contínuo em produção aprovada pelo responsável em 22/12/2026 e [auditoria técnica original com matriz de prioridades e checklist](https://github.com/serjaoberrantero1986/artdecor3d/blob/test/q05-2-laboratorio-v0.8.6/docs/auditoria-tecnica-funcional-roadmap.md). Este é o roteiro operacional por marcos e dependências, não um calendário com datas-limite aprovadas. Não inventar prazo, custo, orçamento ou percentual de esforço. Não substituir as exigências do checklist original. A versão local para uso do proprietário foi cancelada; testes isolados continuam obrigatórios.

## 1. Onde trabalhar e onde consultar

- Repositório: https://github.com/serjaoberrantero1986/artdecor3d. Site definitivo: https://artdecor.educapro.site.
- `main`: entrada documental e instruções de retomada; a aplicação desta branch é histórica. Não usar como base de código para uma nova entrega.
- `deploy/oracle-v0.8.6`: branch de integração do código atual e base das novas features.
- `deploy/oracle-approved`: somente manifesto `deploy/oracle-release.json` (revision e digest); não integrar código de aplicação nessa branch.
- `test/q05-2-laboratorio-v0.8.6`: histórico detalhado de continuidade, auditoria, H00 e Q05.2; não promover seu código de laboratório.
- [Ponto de retomada](CONTINUIDADE-PROJETO.md) e [auditoria/checklist](auditoria-tecnica-funcional-roadmap.md). Ler também os documentos do módulo afetado na branch de desenvolvimento e as instruções de DR antes de qualquer promoção. Conferir estado vivo das branches, PRs, CI e manifesto; os SHAs deste documento são referências históricas, não permissões de execução.

## 2. Cronograma por módulos (ordem aprovada)

| Ordem | Entrega / IDs originais | Situação em 23/12/2026 | Dependência / marco de aceite |
|---|---|---|---|
| 01 | PUB-01: liberação pública sem divulgação | Concluída em produção | HTTPS, saúde, vitrine HTTP 200, APIs administrativas 401 sem sessão, cadastro/checkout/noindex controlados, backups e CD |
| 02 | Vitrine, catálogo, calculadora, Studio (H03) | Concluída em produção | M01; catálogo publicado, Studio sem persistência pública, estimativa/impressão e regressão desktop/mobile |
| 03 | Produtos, custos e precificação (C05/H01) | Concluída em produção no escopo técnico | M02; preço interno separado de publicação, fichas e custos, margem, histórico, dados reais por aceite H01 |
| 04 | Estoque e produção (C03/C04) | Concluído em produção no escopo técnico (23/12/2026) | M03; lotes/perdas/consumo/previsão validados; digest/réplicas/rotas/backups/timer confirmados pelo Termius; avaliação autenticada e dados reais pendentes |
| 05 | Carrinho, checkout e pedidos (C01–C03/L01) | Concluído em produção no escopo técnico (23/12/2026) | M04; regra de disponibilidade e reserva, revalidação de preço, idempotência, estados e cancelamento, sem vendas reais |
| 06 | PDV e integração financeira (C01/C02/H02) | Parcial; migração 013 real concluída, CI #143 7/7, CD definitivo instalado, timer e primeira execução automática validados; promoção bloqueada | M05; vínculo pedido/PDV/financeiro e recebimento único, conciliação, reembolso e caixa |
| 07 | Pagamentos (L01/F01) | Pendente | M06; integração sandbox, conciliação/estorno, notificações verificadas, aceite antes de habilitar pagamentos reais |
| 08 | Fretes, entregas e notificações (L01/L03) | Pendente | M05–07; regras de retirada/entrega, preço/prazo, rastreio e consentimento |
| 09 | Contas, segurança e privacidade (S01–S03/L02) | Pendente | Aplicar proteção mínima desde cada módulo; perfis, recuperação, MFA, sessões, limites, políticas e testes negativos |
| 10 | Relatórios e gestão empresarial (F01–F03) | Pendente | Dados e regras de M03–09; indicadores reconciliados, exportações, saldo inicial, parcelas/recebíveis e requisitos fiscais |
| 11 | Homologação extensa e Q05 (Q02–Q05/H01–H03) | Adiada para etapa final, não concluída | M01–10; testes integrais, dados reais aceitos, acessibilidade/carga/concorrência, DR independente |
| 12 | Lançamento comercial v1.0.0 (R01) | Pendente | Todos os gates obrigatórios, operação monitorada, aprovação expressa para cadastro/vendas/indexação/divulgação |

### Detalhamento de execução e critérios por módulo

**M01.** Manter vitrine pública sem BasicAuth de entrada; preservar autenticação administrativa, HTTPS, bloqueio comercial, cadastro fechado e noindex. Não confundir abertura técnica com lançamento comercial.

**M02.** Navegação entre home, catálogo e produtos; calculadora, ambientes, paginação, perspectiva 3D e impressão; preços publicados como estimativas; Studio público sem salvar projetos na conta; conservar administração autenticada. Avaliação visual e H03 integral ao final.

**M03.** Cadastro e dimensões, ficha e custo unitário/lote, perdas, taxas, margem, equilíbrio e preço sugerido, histórico e desconto. Rentabilidade manual identificada quando sem ficha; custo atual da ficha quando aplicável. Publicação separada e controlada. Não inventar custos, preços ou insumos; H01 depende do titular.

**M04.** Cadastros e compras, estoque mínimo e inventário, ficha versionada, ordens e secagem, lote direto, total bruto/perdas, consumo transacional, somente peças boas no estoque, custo conhecido ou pendente, prevenção de duplicidade, rollback por falta de saldo. Previsão consolidada sem reserva, não promessa de disponibilidade. Validar interrupção de ordens e duplicidade entre lote direto e OP no fechamento do checklist C04. Ponto atual: implantação confirmada pelo Termius; não refazer o desenvolvimento. M05 implantado e confirmado; M06 complementado e ensaiado; migração 013 concluída; CD definitivo, timer e promoção pendentes.

**M05.** Entrega validada nos CIs #111–113 e publicação ARM64 #10. PR #19 integrado após autorização; implantação confirmada pelo Termius e CI #118 aprovado. M06 complementado e ensaiado; migração 013 concluída; CD definitivo, timer e promoção pendentes. Escopo: levantar fluxo existente e regras de pronta entrega/sob encomenda; definir política de reserva/liberação e disponibilidade; testar carrinho, quantidade/preço alterado, revisão, endereço, retirada/entrega, criação idempotente, estados, confirmação e cancelamento. Concorrência pedido/PDV e saldo insuficiente sem baixa parcial. Definir vínculo único pedido/financeiro sem antecipar recebimento. Se precisar de schema, propor migração isolada e baseline CD revisada antes de promoção. Manter bloqueios comerciais de produção.

**M06.** Núcleo e complemento aprovados nos CIs #134–136, 64 unitários, imagem ARM64 #12 publicada; migração transacional, CD simulado e reversão ARM64 real M05→M06→M05 em schema 013 validados em CI. PR #21 rascunho atualizado, sem promoção. Migração 013 concluída e M05 validado; conferir CI #143, instalar CD corrigido e reativar timer conforme autorização vigente; promoção exige autorização separada. Reembolso, adiantamento, devolução integral apta, parcelas e conciliação manual implementados; limites de política e integração bancária M07 documentados. Escopo: unificar venda web/PDV/financeiro; evitar dupla receita e dupla baixa; conferir pagamento, troco, descontos, cancelamento/reembolso, caixa físico e lançamentos; comprovante não fiscal; testes de reenvio e conciliação. Nenhum lançamento fictício em produção.

**M07.** Definir provedor, método e requisitos com autorização separada de contratação/credenciais. Pix/cartão ou procedimento manual aprovado; sandbox, estados e verificação de notificações, idempotência, conciliação, falhas e estornos. Sem cobrança real sem aceite específico.

**M08.** Definir retirada, regiões, frete, prazo e regras de entrega; validar cálculo e mudança de estado, rastreamento e notificações com consentimento. Não contratar serviços, usar dados pessoais de clientes ou disparar mensagens reais sem autorização.

**M09.** Matriz admin/staff/customer e funções no servidor; recuperação de acesso e MFA, revogação/expiração de sessão, isolamento A/B, limites de abuso, auditoria sem segredos; privacidade, tratamento de dados e políticas comerciais. Segurança essencial não pode ser adiada até este módulo.

**M10.** Saldo inicial, parcelamento, contas a receber/pagar, conciliação, relatórios de vendas/estoque/produção/financeiro; indicadores verificáveis, filtros/paginação/CSV com autorização; definir obrigações fiscais e contábeis com profissional competente. Não presumir valores nem adequação legal.

**M11.** Executar matriz original de homologação: Q01–Q04 (CI/segurança/backups, preservados durante entregas), H01 dados reais conferidos pelo titular, H02 fluxo sintético integral compra → produção → estoque → pedido/PDV → financeiro, H03 mobile/desktop/teclado/acessibilidade, projetos antigos, carga e falhas de rede. Encerrar Q05 conforme plano original, retomando Q05.2.2-E e ensaio independente A/B/C; 31/31 grupos aceitos, RPO ≤24 h em rotina saudável, RTO rollback ≤15 min, perda total ≤8 h após recursos disponíveis. CI de um runner não comprova recuperação independente. Provisionamento separado exige cotação/teto e autorização. Não acessar backup real ou chave privada pelo chat.

**M12.** Cumprir integralmente checklist R01 na auditoria (regras comerciais/financeiras, dados reais, segurança, privacidade/fiscal, desempenho, DR, migração/reversão, monitoramento e suporte). Registrar aceite do titular, versão e evidências. Somente então habilitar cadastro, vendas, indexação e divulgação por autorização específica, com plano de retorno.

## 3. Protocolo obrigatório em cada etapa

1. Ler a continuidade e os requisitos aplicáveis; conferir heads, PRs abertos, CIs e manifesto atual. Identificar último marco confirmado e autorização vigente. Não repetir trabalho nem reabrir Q05 por padrão.
2. Apresentar escopo e obter autorização do responsável para o próximo marco. A autorização documental ou de desenvolvimento não autoriza implantação, custos, exclusões ou contratação.
3. Criar feature branch sobre a revisão atual de desenvolvimento; alterações pequenas, reutilizar código e preservar marca, dados e comportamento aprovado. Commit e push sem force; PR para a branch de desenvolvimento.
4. Executar testes unitários, regressões e integrações em PostgreSQL descartável, build ARM64, smoke e scanner. Corrigir falhas; merge apenas após CI aprovado do SHA exato. Manter as suítes existentes, inclusive regressão Q05.1; homologação extensa inédita fica para M11.
5. Conferir CI pós-merge, publicação ARM64, digest e revisão OCI, riscos residuais, compatibilidade de schema/migrador; preparar PR de manifesto separado, sem merge automático. Se houver migração, ensaiar e aprovar procedimento/baseline CD e reversão separadamente.
6. Apresentar evidências, pendências e botão de autorização da promoção (ou texto de autorização quando o cliente não oferecer botões). Validar CI do manifesto e autorização exata antes de integrar.
7. CD existente com backup preventivo local/R2, verificação de saúde e rollback; verificar via Termius ou acesso administrativo autorizado: digest em execução, réplicas, HTTPS, rotas afetadas, APIs sem sessão, registro/checkout desativados, noindex, diagnóstico e timers. Não presumir implantação com base em merge/publicação. Não restaurar banco automaticamente.
8. Encerrar com status **executada totalmente** somente no escopo comprovado, **parcialmente** ou **bloqueada**, evidências, limitações, riscos e próximo passo. Registrar no histórico, atualizar o ponto de retomada na main e o status deste plano via commit/push documental, preservando registros anteriores. Aguardar autorização para o próximo módulo.

## 4. Limites permanentes

Preservar identidade visual, autenticação/autorizações, HTTPS, dados, preços/custos/estoques, backups e serviços compartilhados da Oracle. Não inventar dados comerciais; não contratar, excluir dados ou alterar outros serviços. Não usar secrets, chaves AGE, dumps, tokens, credenciais ou dados pessoais em commits/logs/chat. Não fazer prune, reboot, upgrade global, restart do Docker, alterações de Traefik/DNS/rede compartilhada, migração ou bootstrap na Oracle sem plano específico. O atualizador instalado foi adaptado na PUB-01; não reinstalar o script histórico que exige BasicAuth. Manter ALLOW_REGISTRATION=false, ALLOW_CHECKOUT ausente/false, ACL de INSERT bloqueada nas tabelas de pedidos/PDV, noindex e autenticação. Não remover barreiras comerciais até aceite específico. Não afirmar que testes de CI, HTTP 200, replicação ou resultado de backup provam homologação integral.

## 5. Fonte de verdade

O [checkpoint atual](CONTINUIDADE-PROJETO.md), os dados vivos do GitHub e as evidências operacionais fornecidas pelo titular prevalecem sobre snapshots antigos. O roadmap original conserva IDs, critérios e histórico; a ordem vigente está na seção de 22/12/2026. Nenhum calendário civil ou estimativa de duração foi aprovado. O agente pode propor um calendário em uma etapa separada, sem transformar estimativas em compromissos.
