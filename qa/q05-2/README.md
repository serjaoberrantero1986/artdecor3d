# Q05.2.2 — Preparação inicial (18/12/2026)

Referência Git: 73a6dd9d0483ddee76a7a82ed3019da35e244352 (PR #11). Pacote local, sem commit, sem PR, sem execução operacional. Custo de infraestrutura R$ 0.

## Executar somente testes locais em ambiente descartável

Python 3 em Linux, biblioteca padrão. Não instalar dependências. Não executar em servidor de produção.

```sh
env -i PATH=/usr/bin:/bin /usr/bin/python3 -B -m unittest discover -s tests -v
env -i PATH=/usr/bin:/bin ./preflight.sh
```

O ambiente limpo acima é para reproduzir testes sintéticos, não para ocultar variáveis em uma execução operacional. O retorno 0 significa exclusivamente validação das fixtures. Nenhum daemon, rede, firewall, disco, cluster ou recurso real é consultado. O arquivo stack-lab.yml é intencionalmente não implantável; faltam imagens, secrets e configuração do proxy. O cleanup está bloqueado. Os contratos de adapters ainda não são implementações.

A fixture de observação não é evidência de identidade, firewall ou criptografia reais. Não converter a flag simulation-only em modo real: implementar coletor confiável e guard independente, submetê-los a revisão e testes específicos antes de autorizar qualquer operação. Não executar scripts de deploy/ originais. Não usar chaves AGE reais nem criar credenciais de produção. A fixture catalog.json não é um seed SQL pronto; conferir o esquema e criar fixtures executáveis na etapa seguinte.

Arquitetura futura proposta: A e B ARM64 4 vCPU/8 GB/80 GB, clusters independentes; C 2 vCPU/4 GB/40 GB, S3 e registro internos. Sem peering, produção, publicação externa ou DNS público. A origem recebe só recipient AGE sintético; identidade privada efêmera fica fora da origem e de C, disponibilizada somente no resgate autorizado.

## Continuidade

Q05.1 aprovada (CI #72, 6 jobs; 50 unitários, 3 integrações, 10 grupos). Q05.2.1 aprovada pelo responsável. Q05.2.2 inicial: pacote e testes sintéticos. Aguardando aprovação para implementação de guard operacional e coleta confiável de evidências, ainda sem provisionamento. Nenhuma etapa futura implicitamente autorizada.

Produção: branch deploy/oracle-approved idêntica a bb41a4754256dfc6b262667b68f2824c4f8aec58 (PR #9); blob 00c5b88be9e6a2dea1334d03e24644f5ee2464d7, revisão 90026506e28037ef95a6379b7b9dedfa6b4451a1, digest sha256:4f94dc52b535d271c5991af53fe1eaa0307019868ae5d61a23ca93b43f0ad6f7. Consultar novamente antes de avançar; isso não comprova estado do host.
