# Módulo 04 — Estoque e produção

Autorização do responsável em 22/12/2026. Base de produção: módulo 03, revisão ab8eedb0d1d993d07b006f725312f424bd65d3bc. Roadmap vigente: [checkpoint](https://github.com/serjaoberrantero1986/artdecor3d/blob/e00a0582f0dbb7888e526e225d5f220a9cefed8e/docs/CONTINUIDADE-PROJETO.md).

## Entrega
- Preserva cadastros, compras, estornos, inventário, estoque mínimo, fichas versionadas, ordens, fabricação, secagem e histórico existentes.
- Lote direto e ordem de produção aceitam total fabricado e perdas inteiras com justificativa. Apenas peças boas entram no saldo; consumo e relatório de custo são transacionais. Perda total não aumenta produtos acabados; custo por peça é inaplicável. Chamadas legadas de lote direto sem perdas mantêm o contrato anterior.
- Previsão de insumos agrega ordens planejadas/em fabricação/em secagem pela versão de ficha fixada, arredondamento por linha em milésimos, compara saldo e indica falta estimada; ordens sem ficha ou previsão incompleta ficam sinalizadas. Não reserva materiais nem peças, não é promessa de disponibilidade. Estoque movimentado apenas ao confirmar consumo.
- Validação de escala e custos sem aceitar números inválidos; insumo sem custo permanece pendente. Preço interno e público não são alterados pela produção. Valoração continua estimativa baseada na última compra válida e precificação salva, não custo contábil médio.
- Testes sintéticos de rendimento, previsão, escala, custo, perda total direta, repetição e rollback por falta de saldo; manter regressões existentes de estoque, compras, produção, precificação e vitrine.
- Sem migração, alteração de dependências, mudança de ACL, dados fictícios em produção, contratação ou exclusão de dados reais. Reserva comercial de estoque permanece no módulo 05. Inventário e dados reais requerem lançamento/aceite do titular. Q05 adiada.

## Promoção
PR, CI, publicação ARM64, Trivy e digest exato, PR separado de manifesto e aprovação explícita antes da promoção; verificar via Termius. Manter HTTPS, cadastro/checkout desativados, noindex, autenticação, ACL comerciais PUB-01, backups, rollback e demais serviços.
