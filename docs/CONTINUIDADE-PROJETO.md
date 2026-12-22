# ArtDecor 3D — Continuidade do projeto

## Checkpoint — Diretriz vigente: produção pública e desenvolvimento incremental (22/12/2026)

Responsável cancela versão local para uso próprio, aprova abertura pública imediata sem senha da vitrine e desenvolvimento contínuo em produção; preserva administração autenticada, HTTPS, dados, backups e demais serviços. Autoriza registrar roadmap e preparar/implantar módulos concluídos mediante validações essenciais e reversão. Sem contratação, exclusão de dados ou alteração em outros serviços. Cadastro público, vendas reais e indexação inicialmente desativados conforme autorização H01; divulgação comercial posterior. PUB-01 é a primeira entrega (H01 online; não confundir com H01 original de homologação de dados reais). Ver nova seção vigente em docs/auditoria-tecnica-funcional-roadmap.md, com 12 entregas ordenadas e requisitos de promoção. H00 aprovado no CI #81 (12/12), commit 055daf9c02f95d76897676ecddab7dcbae8cfab9; demonstração descartável não equivale à versão de produção. Q05.2.2-E e ensaio A/B/C adiados para homologação final, sem dispensar 31 grupos nem critérios RTO/RPO; manter backups e testes essenciais de cada mudança. Não criar novas versões locais para o proprietário. Produção aprovada e desenvolvimento original reconfirmados inalterados, sem conexão administrativa Oracle nesta sessão; URL pública não confirmada pela consulta web. Este checkpoint é somente documental, não uma liberação efetiva. Próximo objetivo: PUB-01, abertura do site após condições operacionais mínimas, com acesso administrativo autorizado sem trânsito de segredos pelo chat. Se o bloqueio comercial não estiver presente, preparar a adequação mínima e validá-la antes da abertura. As seções abaixo são históricas.

## Checkpoint — H00 (homologação particular e demonstração privada)

CI #80: instalação do navegador falhou por incompatibilidade Ubuntu 26.04/Playwright 1.58.2; ensaio H00 não iniciou. Correção restrita ao runner H00 Ubuntu 24.04 e dependência em prefixo separado; confirmar novo CI.

Responsável aprova roadmap progressivo e critérios de encerramento Q05; autoriza H00 local descartável, dados sintéticos, validação das funcionalidades, separação administrativa e bloqueio de vendas, documentação, CI contents: read e commit/push apenas nesta branch. Ver revisão em docs/auditoria-tecnica-funcional-roadmap.md e qa/h00/README.md. O CI #79 está aprovado (11/11), Q05.2.2-D comprovada em runner único. Novo job H00 prepara overlay de demonstração exclusivamente no checkout descartável, banco novo, acesso de visitante e administração local separados, escrita de negócio revogada, navegador e testes negativos. Conferir logs/CI deste SHA antes de declarar aceite. Nenhuma mudança de app/produção permanente, contratação, provisionamento, publicação, merge, implantação, Oracle, dados reais ou abertura externa. Níveis 1/2 ainda não liberados ao usuário/cliente; H00 é preparação. Próximo portão: relatório e autorização específica para homologação em ambiente acessível ao responsável. Q05.2.2-E e ensaio independente continuam pendentes.

## Checkpoint — Q05.2.2-D (integração descartável)

Responsável aprovou commit 2d640fb0fbb18915a82fc04c0d2f1f0d116e0ec4 e CI #78 (10/10), autorizando integração sintética PG/AGE/S3/app, configuração, retenção, inventário, limpeza, matriz, CI de leitura e commit/push somente nesta branch. CI #78 reconfirmado: S3, rollback Swarm e recuperação funcional aprovados nos logs. Novos arquivos em qa/q05-2/phase_d/ e matriz docs/recuperacao-q05-2-matriz-d.md. Novo job integrado, mantém dez jobs anteriores. Conferir execução e marcadores do CI associado ao HEAD, não presumir aprovação. Matriz separa evidência histórica e incremento a confirmar. Sem contratação, provisionamento, merge, publicação, implantação externa, Oracle, backups reais ou credenciais de produção. A configuração continua restrita ao runner descartável; não equivale à arquitetura de três VMs. Provisionamento bloqueado.

## Checkpoint — Q05.2.2-C (incremento CI)

Autorização expressa do responsável: commit 2423e46adf74074ed4239a30bf9ad78855e77e43 e CI #77 (7/7) aprovados; preparação operacional, S3 sintético, fixtures PostgreSQL, aplicação restaurada, Swarm e rollback isolados, inventário e limpeza descartáveis, documentação, CI de leitura e commit/push somente nesta branch. Novos arquivos em qa/q05-2/phase_c/, documentação no README dessa pasta. Três jobs adicionais: aplicação restaurada, S3 compatível sintético e rollback Swarm descartável. Os sete jobs existentes permanecem; conferir o CI associado ao novo HEAD e não presumir aprovação. O ensaio de CI não representa a arquitetura A/B/C real; pendências e limites estão no README. Provisionamento continua bloqueado; sem contratação, merge, publicação, implantação, Oracle, backups reais ou credenciais de produção. A próxima autorização deverá considerar os resultados efetivos do CI.

## Checkpoint — revisão consolidada de prontidão Q05.2.2 (21/12/2026)

Responsável aprovou commit 6e0e74871dede75416e2bd775731d620f9164744 e CI #76 (7/7), autorizando exclusivamente revisão de prontidão, matriz, arquitetura/custos, documentação, commit/push nesta branch e CI de leitura. Ver relatório `docs/recuperacao-q05-2-prontidao.md` com evidências, matriz de 31 grupos (4 evidências diretas delimitadas, 25 parciais, 2 sem ensaio específico; 0/31 aceite integral), custos e portões. CI #76 reconfirmado nos logs, 57/57 Python, 50/50 unitários, três integrações, ARM64, Trivy conforme política, 10 grupos Q05.1, 12 migrações e AGE/restore sintético aprovados. O laboratório permanece NÃO PRONTO para provisionamento: guard offline, stack não implantável, adaptadores/ACLs e testes operacionais incompletos. Próximo passo proposto Q05.2.2-C, preparação operacional sem contratação, requer nova autorização. Orçamento de referência 48h R$ 67,55 incluindo 200 GB de discos e reserva ilustrativa; teto futuro R$ 100 apenas proposto. Este checkpoint é somente documental; consultar o CI associado ao HEAD e confirmar preservação após push. As seções abaixo são históricas. Nenhum merge, publicação, implantação, Oracle, dados/credenciais de produção ou provisionamento autorizado.

## Checkpoint Q05.2.2-B — complemento CI (21/12/2026)

Autorização expressa: commit 33bc5b86978fc548da6b0181f7e8a9287944a4ab e CI #75 aprovados; complementar Q05.2.2-B exclusivamente com PostgreSQL, AGE e recuperação sintéticos em ambiente descartável, CI de leitura, documentação e commit/push apenas nesta branch. Sem contratação, merge, publicação, implantação, Oracle, backups ou credenciais de produção.

Novo ensaio: `qa/q05-2/phase_b/ci/` e job `recovery-q052-ci` (somente push nesta branch, runner GitHub-hosted, contents: read). Dockerfile local com PostgreSQL 17.12 e AGE; execução sem rede, sem socket Docker, sem bind mounts, sem portas, sem root/capabilities e com limites; dependências públicas obtidas no build. O job preenche duas instâncias PostgreSQL sequenciais em diretórios distintos dentro de um mesmo contêiner, executa as 12 migrações SQL, verifica o seed sintético e ACL restrita de catálogo, gera dump e chaves efêmeras, cifra, elimina a origem descartável e restaura em outro cluster. Inclui rejeição de seed sem marcador, chave incorreta, ciphertext truncado, escrita sem ACL e restore conflitante. Não usa scripts operacionais de deploy.

Evidência local antes do push: 36 + 21 testes Python aprovados novamente; sintaxe Bash validada. Docker, PostgreSQL e AGE não estavam disponíveis localmente. A execução integral do novo job deve ser confirmada nos logs do CI associado a este commit; não presumir aprovação. Os seis jobs anteriores e o workflow de publicação são preservados. Verificar a produção e o CI após push.

Limites: o contêiner único não equivale a VMs A/B/C independentes, não testa R2/S3, firewall de VMs, Swarm, timers, ACL completa do migrador, login funcional, RTO/RPO de desastre ou guard operacional. Nenhuma autorização para provisionamento. Os 31 grupos de aceite continuam dependentes de ensaio integral; evidências CI são parciais. Próximo portão: revisar logs e resultados e aprovar separadamente qualquer avanço. O plano de stack e a limpeza operacional permanecem bloqueados.

## Checkpoint mais recente — Q05.2.2-B (implementação local parcial)

O registro anterior (abaixo) é histórico. O responsável aprovou o commit 62a2cdc26e686db74258c04a775485e27ee57e1d e CI #74 (https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/50864200087), autorizando exclusivamente Q05.2.2-B e commit/push nesta mesma branch. A etapa foi iniciada: novos componentes sob qa/q05-2/phase_b/; documentação e log em README.md e local-tests.log nessa pasta. 36 testes anteriores + 21 novos = 57 aprovados localmente, Python 3.13.5. A consulta inicial comprovou branch de produção idêntica ao PR #9, branch de laboratório idêntica ao commit autorizado e CI #74 aprovado. Consultar o CI associado ao HEAD deste checkpoint e verificar novamente a produção após push. Arquivos originais da preparação inicial e workflows preservados.

Q05.2.2-B permanece **parcial**: guard offline somente leitura, adaptadores locais de arquivos e modelo CD, seed SQL revisado estaticamente, configuração não implantável. Ausência de PostgreSQL, AGE e Docker no ambiente impede execução real. Inventário operacional de VMs/Swarm, firewall, TLS/S3, cifragem, bootstrap PostgreSQL/ACL, validação SQL e login, rollback real e limpeza operacional continuam pendentes. Nenhum dos 31 grupos de aceite integral está concluído. Próximo passo: revisão dos resultados e autorização específica para complementar Q05.2.2-B e validar em ambiente descartável com ferramentas disponíveis. Sem contratação, merge, publicação, implantação ou acesso à produção. Não habilitar execução real com os arquivos atuais.


Checkpoint de 21/12/2026. Escopo deste registro: exclusivamente Q05.1, Q05.2.1 e preparação inicial Q05.2.2; não representa inventário integral de toda a infraestrutura nem autorização operacional.

## Como retomar

Branch de trabalho: test/q05-2-laboratorio-v0.8.6. Base imutável: 73a6dd9d0483ddee76a7a82ed3019da35e244352 (PR #11). Consultar o HEAD da branch e este documento antes de agir. O SHA do checkpoint é o do commit que contém este arquivo; consultar também os Actions associados ao SHA, sem presumir conclusão. Não confundir a branch de trabalho com deploy/oracle-v0.8.6 ou deploy/oracle-approved.

| Etapa | Estado |
|---|---|
| Q05.1 | Concluída: PR #11, merge 73a6dd9d0483ddee76a7a82ed3019da35e244352; CI pré e pós-merge 6+6 jobs; 50 unitários, três integrações PostgreSQL, ARM64, 10 grupos de laboratório. |
| Q05.2.1 | Proposta técnica concluída e aprovada pelo responsável em conversa; ver recuperacao-q05-2.md. |
| Q05.2.2 inicial | Pacote local preparado e submetido a revisão; 36 testes sintéticos aprovados, 31 grupos de aceite planejados; registro Git autorizado separadamente. |
| Q05.2.2-B | Não iniciada, requer autorização explícita. |
| Provisionamento, ensaio integral, merge, publicação e implantação | Não autorizados. |

Evidências Q05.1: https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/50260639573 e https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/50275258998. Trivy: gate de HIGH/CRITICAL corrigíveis aprovado; 9 HIGH e 1 CRITICAL residuais relatados, não afirmar ausência de vulnerabilidades. O runbook DR e docs/recuperacao-q05-1.md preservam o escopo e limitações da etapa.

## Autorizações e limites

Q05.2.1: revisão de código, documentação, matriz, critérios de isolamento, custos e proposta técnica. Q05.2.2 inicial: arquivos preliminares, guardas sintéticos e testes locais descartáveis; matriz de 31 grupos adotada. Registro de 21/12: criação exclusiva da branch de trabalho e commit/push da documentação, arquivos e evidências, revisão prévia e verificação do CI de leitura. Nenhuma dessas autorizações inclui merge, publicação de imagens, implantação, contratação, acesso à Oracle, backups reais, credenciais de produção ou chaves privadas AGE. A autorização do registro não autoriza Q05.2.2-B. Preservar dados e demais serviços.

## Evidências e reprodução

Pacote original de 18/12 preservado byte a byte em qa/q05-2/ (16 arquivos, incluindo SHA256SUMS). As referências a “pacote local, sem commit” no README e no aceite são registros históricos daquele momento. O registro Git posterior está documentado aqui. Conferência de 21/12: 15 entradas SHA256SUMS OK, 36/36 testes locais novamente aprovados (Python 3.13.5; 0,136 s), preflight retornou SIMULATION_OK_NOT_AUTHORIZED_FOR_LIVE_USE, sintaxe shell OK, 31 linhas de grupos na matriz. Testes com fixtures, sem uso de daemon, rede, AGE, PostgreSQL real, firewall ou host. Ver qa/q05-2/evidence/local-tests.log para log original. O CI existente valida Q05.1/aplicação; não executa automaticamente a nova suíte Python de Q05.2.2. Não modificar workflows nesta regularização. Antes de aceitar o registro verificar jobs do push e ausência de publicação.

## Produção (referência Git, não inspeção do host)

Em 21/12, antes do registro, deploy/oracle-approved idêntica a bb41a4754256dfc6b262667b68f2824c4f8aec58 (PR #9); revisão aprovada 90026506e28037ef95a6379b7b9dedfa6b4451a1; digest sha256:4f94dc52b535d271c5991af53fe1eaa0307019868ae5d61a23ca93b43f0ad6f7; blob do manifesto 00c5b88be9e6a2dea1334d03e24644f5ee2464d7. A branch deploy/oracle-v0.8.6 estava idêntica ao commit-base. Revalidar após o push e antes de cada avanço. Não acessar a Oracle para confirmar o estado efetivo.

## Próxima etapa proposta (bloqueada)

Q05.2.2-B: implementar guard operacional e coleta confiável de identidade/inventário, firewall e rotas, adaptadores isolados, fixtures PostgreSQL executáveis, stack de teste e limpeza por identidade; testes locais descartáveis e evidências. Ainda sem contratação, publicação, merge, implantação, credenciais ou acesso real. O preflight atual não autoriza operações reais; stack-lab.yml não é implantável, cleanup bloqueado, adaptadores são contratos. Todos os 31 grupos de aceite integral ainda pendentes (A01–A05 e F03 com evidência parcial). Não avançar sem autorização explícita. Custo de infraestrutura realizado até aqui: R$ 0. Teto futuro sugerido R$ 100, não autorização de gasto.

Manter registro a cada etapa, com SHA, evidências verificáveis, pendências e limites. Solicitar aprovação específica para cada próximo passo, merge, publicação ou implantação. Não incluir segredos nem dados reais nos commits.
