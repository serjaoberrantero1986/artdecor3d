# Q05.2 — Proposta técnica e preparação inicial

Registro da proposta Q05.2.1 (aprovada pelo responsável) e do estado Q05.2.2 inicial. Base: 73a6dd9d0483ddee76a7a82ed3019da35e244352. Não executar este documento como runbook operacional. Ver também docs/recuperacao-de-desastres.md e docs/recuperacao-q05-1.md.

## Arquitetura proposta

A: origem ARM64, 4 vCPU/8 GB/80 GB, Swarm, PostgreSQL e aplicação com dados fictícios. B: resgate ARM64, 4 vCPU/8 GB/80 GB, cluster independente e novos volumes. C: armazenamento independente, 2 vCPU/4 GB/40 GB, S3 compatível local (ex.: MinIO), registro e API de teste internos. C sobrevive à perda de A. B não ingressa no cluster A. Alternativas: virtualização local para preparação e CI descartável complementar; ARM64 nativo para aceite. Nenhuma máquina foi contratada. Sem DNS público, peering, VPN, rota para Oracle ou acesso ao R2 real.

## Barreiras e achados

Scripts originais têm nomes/caminhos fixos, manifesto e endpoints de produção; não executar diretamente. CD inicializa current somente na baseline histórica e depende de rede/proxy e API reais; criar variantes de laboratório sem tocar deploy/. O recovery-test compara cópia local e não basta para perda total. Validar estritamente arquivos, nomes, metadados, checksums, contagens, ACLs; testar falhas abruptas, limpeza, timers e rollback real em instância independente. Autoria de backup não é garantida por AGE; registrar hash em inventário independente e avaliar procedência de imagens. Não alterar scripts operacionais nesta fase.

Controles propostos: projeto separado, firewall com saída negada por padrão, dependências verificadas em etapa autorizada, daemon Docker local, identidade de VMs e clusters verificada e inventário por IDs, sem portas públicas nem volumes importados, domínio .test, armazenamento e credenciais exclusivos, discos protegidos. Guard fail-closed antes de qualquer escrita; revalidar identidade e recursos. Prefixo artdecor-q052; marca q052-lab; configuração detalhada em qa/q05-2/lab-config.example.json. Nenhum controle real foi comprovado pelas fixtures.

## AGE

Chave privada de produção fora do escopo, nunca em chat, GitHub, logs ou laboratório. Manter duas cópias offline protegidas e separadas sob custódia do responsável. No futuro ensaio usar somente chaves efêmeras sintéticas; origem recebe recipient público; chave privada de teste protegida fora de A e C até o resgate, arquivo 0600 temporário e destruição ao fim. Segunda chave sintética para teste negativo. Não criar chaves reais nesta fase.

## Matriz e critérios

Matriz adotada: 31 grupos, A 5 + B 6 + C 6 + D 6 + E 5 + F 3, em qa/q05-2/test-matrix.md. Os 36 testes de unidade locais não equivalem à aprovação de 31 grupos. A01–A05 e F03 têm evidência parcial. Metas do runbook, não SLA: RPO até 24h em rotina saudável; rollback 15 min; perda total 4–8h. Medir diferença entre perda e ponto recuperado, tempo até aplicação funcional, contagens e permissões; demonstrar recuperação sem origem, testes negativos, rollback nativo, timers, limpeza e preservação Git. Sem inferir desempenho com dados reais.

## Custos

Planejamento anterior: alternativa local sem mensalidade adicional (exclui energia/equipamento); CI conforme franquia; nuvem ARM64 sujeita a preço e disponibilidade. Simulação histórica para três instâncias: 2 x EUR 0,0517/h + EUR 0,023/h = EUR 0,1264/h; 48h, câmbio ilustrativo BRL 6,50/EUR, computação BRL 39,44 e reserva BRL 20, total BRL 59,44. Valores ilustrativos não são cotação atual; impostos/discos/rede podem alterar resultado. Teto futuro proposto BRL 100, não garantia de limite de cobrança nem autorização de contratação. Nenhum custo de infraestrutura realizado. Conferir preços e prazo, condições de cobrança e limpeza antes de autorização futura.

## Sequência

Preparação inicial concluída com arquivos e testes de fixtures. Q05.2.2-B proposta: guard operacional, adaptadores, fixtures SQL, configuração e testes adicionais locais; requer autorização. Só depois de evidências e autorização própria, considerar provisionamento independente. Etapas posteriores: banco/app sintéticos, backup e cifragem, perda simulada, restauração em B, validação funcional, CD/rollback, medição e encerramento. Preservar produção, nenhum merge ou publicação implicitamente autorizado.

Arquivos originais da preparação de 18/12 e evidências em qa/q05-2/. Para estado e autorização atual, ver CONTINUIDADE-PROJETO.md. Não substituir documentação operacional vigente.
