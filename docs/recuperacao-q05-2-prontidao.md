# Revisão consolidada de prontidão Q05.2.2 — 21/12/2026

**Decisão: NÃO PRONTO para provisionamento.** Revisão documental autorizada, não autorização de execução. Base aprovada 6e0e74871dede75416e2bd775731d620f9164744 e CI #76. Branch exclusiva test/q05-2-laboratorio-v0.8.6. Sem contratação, provisionamento, merge, publicação, implantação, acesso à Oracle, backups reais ou credenciais de produção.

## Evidências verificadas

CI #76 https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/50868509671 — conclusão success, 7/7 jobs. Logs conferidos novamente:
- test 157008904861: 50/50 unitários, zero falhas, build aprovado.
- integration 157008904828, shop 157008904743, management 157008904606: suítes aprovadas.
- ARM64 157008904176: runtime HTTP e gate Trivy aprovados; nove HIGH e uma CRITICAL residuais; não significa ausência de vulnerabilidades.
- Q05.1 157008904722: dez grupos aprovados; chamadas operacionais simuladas conforme docs/recuperacao-q05-1.md.
- Q05.2.2-B 157008904618: 36+21 Python, PG 17.12, 12 migrações, seed sem marcador rejeitado, quatro produtos e administrador sintético, ACL restrita; dump cifrado AGE, remoção da origem e dump em claro, chave errada e ciphertext truncado rejeitados, hash igual, restore em novo cluster, conflito rejeitado atomicamente, limpeza. Fonte: https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/50868509671/job/157008904618.

O roteiro usa dois clusters sequenciais dentro de um contêiner, não duas VMs. O usuário sintético tem senha inutilizável, a role q052_app é NOLOGIN, e ACL é de catálogo, não a completa do migrador. Sem rede durante ensaio, sem root/capabilities/socket Docker/bind mounts/portas; build obtém dependências públicas. Logs e configuração não provam isolamento físico ou durabilidade do armazenamento. O CI anterior está aprovado, não há evidência de RTO/RPO medido. Não reexecutamos scripts nesta revisão documental.

## Matriz consolidada dos 31 grupos

Preserva IDs e critérios do arquivo original qa/q05-2/test-matrix.md (histórico com SHA256SUMS). D = evidência direta do critério delimitado no CI; P = evidência parcial (simulação, verificação parcial ou ambiente diferente); N = sem ensaio específico suficiente. D não é aceite integral. Total 4 D, 25 P, 2 N, **0/31 grupos aceitos no ambiente final independente**. Classificação conservadora, não pontuação de prontidão.

| ID | Classe | Evidência | Pendente para aceite integral |
|---|---|---|---|
| A01 | P | Guard offline e dois clusters PG distintos em um contêiner | Identificar A/B/C e Swarms por IDs independentes |
| A02 | P | Daemon local do runner, sem socket no contêiner; rejeição em fixture | Validar daemon e contexto nas VMs autorizadas |
| A03 | P | Execução sem rede no CI e rejeições de configuração | Rotas, DNS e firewall efetivos da rede privada |
| A04 | P | Rejeições de volume/serviço em fixtures | Inventário por ID e revalidação antes de escrita |
| A05 | P | Guard de ambiente e canários sem exposição | Provar origem, escopo e segregação das credenciais sintéticas |
| B01 | P | Dump custom, TOC e SHA-256 reais; Q05.1 valida manifesto | Metadados e artefatos completos no adaptador independente |
| B02 | P | Q05.1 simula falhas de dump e preservação | Falhas reais de I/O, fsync/rename e interrupção |
| B03 | P | Checksum local/AGE e Rclone simulado | Upload/download S3 privado, hash independente |
| B04 | P | Reenvio local idempotente e Rclone simulado | Idempotência no serviço S3 real de laboratório |
| B05 | P | Falhas de armazenamento simuladas bloqueiam promoção/retenção | Falha real no S3 privado e bloqueio operacional |
| B06 | P | Retenção simulada Q05.1 | Política real restrita ao bucket e objetos sintéticos |
| C01 | P | Origem PG e dump em claro removidos, restore em novo cluster | Perda de VM A e resgate por B a partir de C |
| C02 | D | AGE real decifra dump sintético e SHA-256 confere | Repetir em B com custódia separada da chave sintética |
| C03 | D | AGE real rejeita a identidade sintética incorreta | Repetir no ambiente independente |
| C04 | P | AGE real rejeita ciphertext truncado; alteração testada em Q05.1 | Repetir conjunto de alterações e recuperação a partir de C |
| C05 | P | Q05.1 testa validadores do manual: tar, links, duplicatas e manifesto | Integrar validador estrito ao adaptador do laboratório |
| C06 | D | Restore conflitante rejeitado em transação única, snapshot preservado | Repetir no cluster de resgate independente |
| D01 | P | Novo cluster PG, 12 migrações SQL e dump restaurado | Validar estrutura completa e migrador adaptado na VM B |
| D02 | D | Quatro produtos, preços/IDs/nomes e admin fictício conferidos | Expandir fixtures funcionais e repetir em B |
| D03 | P | ACL de catálogo NOLOGIN, SELECT aceito e UPDATE negado | Roles/ACLs completas do migrador e login de aplicação |
| D04 | P | Integrações normais aprovadas; usuário do seed sem senha utilizável | Login/logout/cadastro desativado na aplicação restaurada |
| D05 | P | Integração shop e catálogo sintético aprovados | Loja, estoque e pedidos após recuperação |
| D06 | P | Integração management aprovada em outro ambiente | Gestão, permissões e isolamento na aplicação restaurada |
| E01 | P | CD modelado e backup prévio em simulação Q05.1 | Promoção real no Swarm de laboratório e digest/revisão |
| E02 | P | Rollback modelado e simulado | Rollback nativo e saúde funcional do serviço isolado |
| E03 | P | Estado pending/failed preservado em modelos | Falha real de rollback com intervenção controlada |
| E04 | P | Pending bloqueia repetição em modelos; sem SIGKILL real | Interrupções reais e persistência |
| E05 | N | Sem ensaio real de reboot/timers | Reinício, timers e locks persistentes no laboratório |
| F01 | N | Sem medição de RTO/RPO de desastre | Marcar instantes, perda de origem, ponto recuperado e aceite funcional |
| F02 | P | Limpeza de workspace e contêiner no CI | Limpeza por ID de recursos de nuvem e falhas persistentes |
| F03 | P | Manifesto e branches comparados no checkpoint | Comparar ao encerramento do ensaio integral |

## Arquitetura candidata e requisitos

Manter A (origem ARM64 4 vCPU/8 GB/80 GB), B (resgate ARM64 4 vCPU/8 GB/80 GB, cluster Swarm separado), C (armazenamento S3 compatível, registro e API internos, 2 vCPU/4 GB/40 GB). C deve sobreviver à perda de A; B não deve ingressar no Swarm de A. Três VMs distintas não garantem hosts físicos distintos: verificar domínio de falha conforme disponibilidade. Rede privada exclusiva sem peering/VPN/rota para Oracle; administração restrita; sem exposição pública de app, DB ou S3. DNS .test, certificados de laboratório, saída negada por padrão após instalação verificada; sem credenciais reais. Chave AGE sintética privada fora de A/C, custódia independente, origem apenas recipient público. Inventário de IDs, escopo e prazo; sem operações nos recursos originais.

Bloqueios: guard.py é offline somente leitura (não autoriza operação); stack-lab.yml deliberadamente sem imagens; lab-plan.json deployable=false; cleanup.sh bloqueado; adaptadores locais não são clientes S3/Swarm; bootstrap e ACL completos/login não implementados; falta validação do ciclo real de serviços e armazenamento.

## Próximo portão proposto: preparação operacional Q05.2.2-C (não autorizada)

1. Elaborar configuração de laboratório executável exclusivamente em ambiente descartável autorizado, sem modificar deploy/ ou produção; inventário, identidades, política de rede, validação de configuração e limpeza por IDs.
2. Validar adaptadores S3 compatíveis, armazenamento e retorno de hashes com credenciais efêmeras; testes de idempotência/retenção e falhas, sem R2 real.
3. Preparar bootstrap PostgreSQL e ACLs completas de laboratório, fixtures funcionais, autenticação e testes da aplicação restaurada; teste de migrações e integridade.
4. Preparar stack Swarm independente e adaptadores de atualização/rollback, sem implantação em servidor externo; testar em ambiente descartável se disponível, declarar limitações.
5. Elaborar procedimento de provisionamento/isolamento/encerramento e checklist de aceitação com estimativa final. Apresentar revisão e evidências antes de solicitar contratação separada.

Não liberar provisionamento enquanto faltarem componentes executáveis revisados, plano de rede e identidade, prova de que nenhum recurso de produção é referenciado nas configurações efetivas, inventário e plano de remoção, cotação disponível com orçamento/prazo e autorização humana específica. Testes que dependem de VMs reais ficam para o ensaio posterior, nunca como evidência já obtida.

## Custos de referência (consulta pública 21/12/2026)

Scaleway: https://www.scaleway.com/en/pricing/virtual-instances/?cpu_type=shared — BASIC2-A4C-8G EUR 0,0517/h cada, BASIC2-A2C-4G EUR 0,023/h. Total compute EUR 0,1264/h. https://www.scaleway.com/en/pricing/storage/ — Block Storage 5K EUR 0,000130/GB/h; 200 GB EUR 0,026/h. Total compute+discos EUR 0,1524/h antes de impostos. Câmbio ilustrativo R$ 6,50/EUR (não cotação atual). Reserva ilustrativa R$ 20 para demais custos, não cotação de IP/gateway/impostos/rede/IOF. Disponibilidade regional e custo final não verificados em conta.

| Horas | Compute+discos em BRL | Com reserva |
|---|---:|---:|
| 24 | 23,77 | 43,77 |
| 48 | 47,55 | 67,55 |
| 72 | 71,32 | 91,32 |

Recomendar inicialmente até 48h, teto futuro proposto R$ 100, não autorização nem limite automático de cobrança. Rever todos os itens e margem antes de contratar, inclusive recursos desligados mas ainda alocados. Se a cotação final exceder o teto, não contratar. Alternativas: virtualização local com hardware existente (sem mensalidade adicional, não inclui energia), CI conforme franquia (não consultada), Hetzner CAX21 indisponível na página pública https://www.hetzner.com/cloud/cost-optimized/ (não é consulta de estoque em conta). Nenhum servidor contratado. Não afirmar que CI é gratuito sem confirmar franquia.

## Preservação e continuidade

Antes deste registro: branch de promoção idêntica a bb41a4754256dfc6b262667b68f2824c4f8aec58; branch de desenvolvimento original idêntica a 73a6dd9d0483ddee76a7a82ed3019da35e244352. Manifesto esperado blob 00c5b88be9e6a2dea1334d03e24644f5ee2464d7; revisão 90026506e28037ef95a6379b7b9dedfa6b4451a1; digest sha256:4f94dc52b535d271c5991af53fe1eaa0307019868ae5d61a23ca93b43f0ad6f7. Somente documentação neste commit; workflows e código preservados. Validar CI de leitura do novo SHA e branches após push; a conclusão deste registro depende da verificação, sem presumir resultado. Sem acesso à Oracle. Próximo passo requer aprovação expressa, sem autorização implícita de gasto ou implantação.
