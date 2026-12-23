# Módulo 05 — Carrinho, checkout e pedidos

Autorização do responsável em 23/12/2026. Base M04 em produção: 6e55aae60f8eab38f4acbb649f9c57fe3f850cc7; [ponto de retomada](https://github.com/serjaoberrantero1986/artdecor3d/blob/fe7869a87b9a6c24d70effb31f03b4d4a4b3c0d8/docs/CONTINUIDADE-PROJETO.md).

## Regra de negócio proposta, sujeita à avaliação do titular
- Carrinho e pedido pendente são solicitações sem reserva nem promessa de prazo. Preço publicado, revisão, endereço/retirada, autenticação e pedido único por revisão são preservados. Total limitado ao mesmo teto de centavos do PDV. Frete/prazo a combinar; nenhum pagamento.
- Disponibilidade usa o campo existente do produto (ready/order/unspecified) e saldo físico menos compromissos. Pronta entrega exige saldo livre no checkout e confirmação; sob encomenda e indefinido podem aguardar fabricação. Novos pedidos registram a modalidade por linha no JSON existente. Legados sem modalidade ficam a confirmar, sem reescrever histórico.
- Confirmados, em preparação e prontos comprometem a demanda; encomendas podem gerar falta a produzir. PDV só consome saldo livre. Para marcar pronto/concluir, conferir saldo físico descontado de outros pedidos prontos e compromissos explícitos de pronta entrega. Ordem sob encomenda ainda não pronta não impede outra encomenda de ficar pronta se houver saldo após essas proteções. Não há fila automática, prazo de expiração ou escolha de peças específicas.
- Cancelar libera o compromisso; concluir baixa estoque na mesma transação, uma única vez. Inventário físico continua registrando o contado mesmo se insuficiente; painel indica falta para pedidos e bloqueia entrega sem saldo. Não antecipar receita nem cobrar cliente. M06 trata vínculo financeiro e reembolso; M07 pagamentos; M08 logística.
- Usar trava transacional já existente de estoque (38008) para checkout, transição de pedido e PDV. Leituras informativas podem mudar; mutações revalidam saldo. SQL usa tabelas existentes ad_orders/ad_stock, sem migração; nenhum preenchimento de dados reais. Custo/preço publicado intocados. Sem nova dependência.
- Manter ALLOW_CHECKOUT ausente/false, ALLOW_REGISTRATION=false, ACL de INSERT revogadas em pedidos/PDV, noindex, autenticação e demais serviços. Admin pode gerenciar registros anteriores conforme permissões já existentes; não criar vendas reais nem habilitar cobrança. Testes exclusivamente sintéticos.
- Validar concorrência de confirmação, pedido pendente sem reserva, cancelamento, PDV protegido, entrega e rollback, preço/revisão/endereço, regressões e bloqueio público. Q05 adiada.

## Promoção
Merge apenas com CI aprovado, publicação ARM64 do SHA exato, auditoria Trivy, manifesto separado por digest e autorização explícita. Não executar migração. Conferir CD, backups, bloqueios, digest, rotas e saúde por Termius. H01/H02 e homologação extensa permanecem abertas.
