# Q05.2.2-B — implementação local parcial

Base: 62a2cdc26e686db74258c04a775485e27ee57e1d (CI #74 aprovado).
Autorização: implementação e testes descartáveis, registro exclusivamente na branch test/q05-2-laboratorio-v0.8.6. Nenhum merge, publicação, implantação, contratação, Oracle, dados reais ou credenciais reais.

## Reprodução local
Executar somente em ambiente Linux descartável, sem segredos e sem montar recursos externos. Não executar em produção.
```sh
cd qa/q05-2
env -i PATH=/usr/bin:/bin /usr/bin/python3 -B -m unittest discover -s tests -v
cd phase_b
env -i PATH=/usr/bin:/bin /usr/bin/python3 -B -m unittest discover -s . -v
```
Resultado local observado: 36 testes anteriores e 21 novos, todos aprovados, Python 3.13.5. Log novo: local-tests.log. Guard CLI executado sem política autorizada retornou 2. Nenhum identificador real é registrado. As observações positivas do check são fixtures; collect lê arquivos locais de identidade, interfaces e rotas e verifica presença do socket, sem conectar a daemon ou rede. Não instalar política real nesta fase.

## Entregas e limites
guard.py: pré-validação offline somente leitura, identidade esperada, interface loopback, rotas e socket ausente, rejeição de variáveis de ambiente. Não comprova firewall, criptografia de disco, integridade do host, identidade de máquinas remotas, Swarm ou ausência de outros canais; não é uma autorização operacional nem uma proteção contra alteração concorrente. Não usar como gate único para operações reais.
adapters.py: caminhos internos em diretório temporário, fixture fixa, criação exclusiva, SHA-256, reenvio idempotente, recuperação sem cópia de origem, limpeza do próprio diretório. CD é modelo de estados em memória, não update real. Sem cifragem, S3, pg_dump ou pg_restore; não testa durabilidade após crash, retenção ou atomicidade de publicação. Apenas para testes descartáveis.
seed.sql: 4 produtos fictícios com prefixo Q052 e preços 1000/2000/3000/4000 centavos e uma conta admin@example.test com senha não utilizável. Compatibilidade revisada estaticamente contra migrações 001–004 e migrador. A transação exige DB artdecor_q052, role q052_owner, socket Unix, marcador de sessão e versões 1–12. Ainda não executado; não fornece bootstrap de banco/role/ACL ou login funcional. O migrador original tem pressupostos de nomes e precisa de adaptação isolada. Não contornar seus guardas.
lab-plan.json: somente configuração offline, explicitamente não implantável. A stack anterior e cleanup operacional continuam bloqueados.

## Aceite
A01–A05: evidência parcial de guard e coletor local; B01/B03/B04/B05/C01/C04/E01–E04/F02: evidências parciais de modelos e arquivos locais, não equivalem a testes de infraestrutura. F03: comparação Git. Todos os 31 grupos de aceite integral continuam pendentes. Nenhum teste real de PostgreSQL, AGE, Docker, firewall ou S3 executado nesta etapa; binários ausentes no ambiente local. Não afirmar que Q05.2.2-B operacional esteja integralmente concluída. Próximo portão: revisão do código e autorização para completar os componentes de laboratório e validar em ambiente descartável com dependências disponíveis, sem contratar ou implantar. CI existente mantido intacto; não executa esta suíte Python automaticamente.
