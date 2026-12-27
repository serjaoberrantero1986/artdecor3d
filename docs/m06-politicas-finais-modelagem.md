# M06 — desenho aditivo 014 (proposta, não aplicada)

Políticas aprovadas em 27/12/2026. A branch isolada não publica imagens.

## Modelo proposto
- Snapshot por item na conclusão: pedido, código, quantidade, preço histórico e custo total histórico em centavos. Rateio determinístico de arredondamento deve reconciliar exatamente com o custo agregado. Pedidos anteriores sem evidência por item permanecem bloqueados para devolução; apuração documental individual, sem backfill automático.
- Evento de devolução único por pedido, com linhas, condição, crédito e custo. Exclusão mútua com devolução integral existente; ambas as rotas devem adquirir stockLock, financeLock e lock do pedido na mesma ordem. Triggers devem impedir concorrência também fora da rota.
- Quarentena e perda são registros não vendáveis; apenas peça apta gera estorno de estoque, limitado à baixa original. Perda não deve duplicar custo já reconhecido. Nenhum reparo ou reintegração de quarentena nesta etapa.
- Recebimento limitado ao total líquido; reembolso devido é obrigação, não caixa. Reembolso efetivo continua imutável. Não habilitar crédito futuro.
- Renegociação versionada: saldo líquido na data, recebido acumulado na data, parcelas novas, motivo e responsável. Alocação somente dos movimentos posteriores ao marco; devolução posterior exige revisão do saldo. Juros/descontos zero até política específica.
- Contas manuais: manter liquidação integral e cancelamento somente sem pagamento; reforçar validação de payload, não alterar compras/PDV.
- Migração 014 deverá ser aditiva, sem alteração de dados existentes, com grants mínimos e compatibilidade de leitura. Não executar migrador local em produção.

## Sequência e critérios
1. Validar cálculo de custo total por linha e arredondamento com dados sintéticos.
2. Implementar persistência e invariantes SQL; testar 013→014, concorrência e rollback transacional.
3. Integrar rotas e painel; preservar autenticação e ALLOW_CHECKOUT.
4. Testar relatórios de competência/caixa, recebimento/reembolso, estoque, renegociação e regressão PDV.
5. CI ARM64 sem publicação, revisão de compatibilidade de CD e reversão. Publicação e Oracle exigem autorização separada.

Este desenho não é migração executável nem funcionalidade integrada.
