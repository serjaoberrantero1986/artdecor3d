# ArtDecor Gestão v0.8.0 — 15/12/2026

## Controle de estoque local

- [x] Migração 008 aplicada no PostgreSQL local. A aplicação pode consultar e inserir movimentos, sem editar ou apagar o histórico.
- [x] Gestão → Estoque reúne produtos e insumos. Para iniciar, escolha Inventário e registre o total físico atual e a justificativa. Compras e pedidos já finalizados antes da atualização não geram lançamentos retroativos.
- [x] Definir mínimo configura alertas para itens ativos com saldo registrado igual ou inferior ao limite. A visão geral soma os alertas.
- [x] Compras novas dão entrada. O cancelamento estorna a entrada quando há saldo suficiente.
- [x] Registrar produção recebe as peças boas e o consumo total informado para cada insumo. A entrada e o consumo são gravados juntos sob o mesmo identificador de operação. Ainda não há ficha técnica para sugerir consumo.
- [x] Concluir um pedido, inclusive de teste, baixa as peças no ambiente local. Sem cobrança ou reserva. Saldo insuficiente mantém o pedido pronto e preserva os saldos.
- [x] Histórico paginado por item com data, responsável, motivo, variação e saldo resultante.
- [x] O valor estimado usa a compra válida mais recente do insumo e o custo unitário da última precificação do produto. Esse valor varia quando os custos são atualizados. Itens sem custo ficam fora da soma.
- [x] Compilação, 37 testes unitários, integrações de conta, gestão e loja aprovados. Dois inventários com a mesma revisão resultaram em uma gravação e um conflito. Teste com dados temporários no Chrome a 390 px confirmou saldo, produção e alerta. Sem implantação na Oracle Cloud.
- [ ] Avaliação do administrador no ambiente local.

## v0.8.1 — Fichas técnicas de fabricação

- [x] Migração 009 aplicada somente no PostgreSQL local. Acesse Gestão → Estoque → Ficha técnica em um produto ativo.
- [x] Cada versão registra rendimento em peças, quantidades totais dos insumos, custos adicionais do lote, responsável e data. Salvar a ficha não dá baixa em insumos.
- [x] Registrar produção preenche os consumos e as despesas na proporção das peças boas. A quantidade sugerida é arredondada ao milésimo da unidade e os custos adicionais ao centavo. Para doses muito pequenas, use uma unidade adequada ao cadastrar o insumo.
- [x] Após uma edição manual os valores permanecem fixos até selecionar Recalcular pela ficha. A confirmação movimenta apenas os valores conferidos. Sem ficha, continua disponível o lançamento manual.
- [x] Histórico do produto com versão, consumo previsto e registrado, estimativa do lote e por peça. Custos usam preços da última compra válida de cada insumo no momento do lançamento. Na ausência de preço o custo fica pendente. A precificação comercial continua independente.
- [x] Chrome local a 390 px com dados temporários. Para 3 peças, uma ficha de 2 peças com 1 kg e R$ 1,50 adicionais preencheu 1,5 kg e R$ 2,25. Recalcular restaurou os valores após edição manual.
- [ ] Avaliação do administrador com um modelo e consumos conhecidos.

## v0.8.2 — Precificação e rentabilidade

- [x] Gestão → Rentabilidade consulta a ficha vigente e a compra válida mais recente de cada insumo, por data da compra e depois por ordem de registro. Não exige nova migração. Compras canceladas ficam fora do cálculo.
- [x] O painel usa o preço publicado quando disponível e, na ausência dele, o preço interno. Custos de produção incluem despesas da ficha. As taxas e despesas adicionais da última precificação entram no cálculo do resultado. Evite informar a mesma despesa nos dois locais.
- [x] A margem é o lucro estimado dividido pela venda. O equilíbrio e a sugestão são arredondados para cima. O desconto máximo é calculado a partir do equilíbrio. A queda em pontos percentuais compara o último preço de compra do insumo atualizado mais recentemente ao anterior, mantendo as demais condições.
- [x] Alertas na visão geral, em Compras após salvar e em Rentabilidade. O painel recalcula ao abrir e ao recuperar o foco. Sem notificações externas. Produtos sem ficha, custo válido ou configuração inicial ficam pendentes.
- [x] Revisar preço carrega os custos da ficha. Salvar cria uma versão interna e verifica alterações concorrentes da ficha e do custo total. Para atualizar a loja, use Fotos e publicação. Permanecem disponíveis os cálculos manuais por peça e lote.
- [x] Integração local com aumento de custo, preço publicado diferente do interno, cálculo desatualizado rejeitado e cancelamento. No Chrome a 390 px, custo de R$ 4,75 e venda a R$ 4,00 resultaram em margem de −18,75% e prejuízo de R$ 1,50 em duas peças. Dados temporários removidos.
- [ ] Avaliação do administrador antes da v0.8.3.

## v0.8.3 — Ordens de produção e perdas

- [x] PostgreSQL local atualizado com a migração 010. Sem implantação na Oracle Cloud.
- [x] Gestão → Produção → Nova ordem permite reposição ou vínculo com um pedido confirmado ou em preparação. Cada ordem cobre um produto, preserva a versão planejada da ficha e aceita consumo manual quando não há ficha.
- [x] A visão geral exibe ordens abertas. Produção mostra atrasos, histórico das etapas, responsáveis e perdas. É possível cancelar uma ordem planejada. Depois de iniciar, registre o resultado, mesmo se houver perda total. A secagem é opcional.
- [x] Informe o total fabricado incluindo defeitos, as perdas e o motivo. Confira os insumos e as despesas. Confirmar desconta o consumo realizado e soma apenas peças boas em uma transação. O registro rápido de produção em Estoque permanece separado. Não registre o mesmo lote pelos dois caminhos.
- [x] Não há reserva automática. A conclusão não altera o status do pedido. Quando há perdas, a quantidade pendente pode ser planejada novamente. Se o pedido for cancelado após o início, as peças produzidas ficam no estoque livre.
- [x] A estimativa usa a última compra válida e os custos adicionais do lote. Na perda total o custo por peça não se aplica. Sem preço de insumo o custo fica pendente.
- [x] Compilação, 40 testes unitários e integrações de conta, loja e gestão passaram. Verificados vínculo, limite por pedido, ficha anterior, falha por saldo, conclusão duplicada e perda total. Chrome em 390 px com dados temporários registrou 4 fabricadas, 1 perdida, 3 boas e R$ 2,67 por peça em um lote de R$ 8,00.
- [ ] Avaliação do administrador antes da v0.8.4.

## v0.8.4 — Ponto de venda

- [x] Migração 011 aplicada ao PostgreSQL local. Gestão → PDV é exclusiva do administrador. Nenhuma implantação na Oracle Cloud.
- [x] Vendas presenciais ou originadas no WhatsApp com cliente opcional, busca por nome e código e preço interno de produtos ativos. Não registre novamente pedidos da loja. O canal indica a origem da venda e não envia mensagens.
- [x] Desconto percentual sobre o subtotal, com arredondamento único em centavos. Alerta de prejuízo por item com confirmação e aviso quando falta referência de custo.
- [x] Registro do recebimento em dinheiro com troco, Pix, cartão de débito ou crédito. O operador deve verificar o recebimento antes de registrar. O sistema não processa cobranças ou reembolsos.
- [x] Baixa transacional, histórico paginado, comprovante não fiscal, reimpressão e cancelamento integral com motivo, responsável e devolução única ao estoque.
- [x] Compilação, 42 testes unitários e integrações de conta, gestão e loja aprovados. Chrome a 390 px com dados temporários confirmou R$ 8,50 de subtotal, 10% de desconto, R$ 7,65 de total, R$ 10,00 em dinheiro e R$ 2,35 de troco. Comprovante em PDF e saldo após cancelamento conferidos.
- [ ] Avaliação do administrador antes da v0.8.5.

## v0.8.5 — Financeiro

- [x] Migração 012 aplicada no PostgreSQL local. Gestão → Financeiro é exclusiva do administrador. Nenhuma implantação na Oracle Cloud.
- [x] Visão geral com entradas, saídas, saldo mensal e acumulado a partir de zero, comparativo de seis meses, categorias e resultado estimado. O extrato usa a data da confirmação, no horário de São Paulo. Contas pendentes aparecem em todos os meses.
- [x] O PDV registra a venda recebida pelo valor líquido de desconto. Pagamentos em cartão entram na data do registro, sem conciliação com a operadora. Pedidos de teste do site não geram receita. Vendas anteriores do PDV foram incluídas sem inventar custos históricos. Reembolsos de vendas canceladas exigem confirmação.
- [x] Novas compras geram contas a pagar, com vencimento a definir. Cancelamentos anulam pendências ou geram devolução a receber se a compra já foi paga. Compras anteriores à migração não geram pendências retroativas.
- [x] Receitas e despesas manuais com categoria e vencimento. Conferir permite atualizar a data, cancelar uma conta manual ainda aberta ou confirmar a baixa integral. O painel sinaliza contas vencidas. Sem movimentação bancária.
- [x] A conferência de caixa físico soma o fundo inicial e os movimentos em dinheiro registrados entre abertura e fechamento. Abertura e contagem não alteram receitas. Divergências exigem justificativa. Movimentos fora do período aberto permanecem no extrato.
- [x] Lucro estimado pelas vendas líquidas de cancelamentos, custos de produção e taxas previstos na venda, mais receitas e menos despesas manuais liquidadas. Não repita custos da ficha nas despesas. Compras de insumos entram no fluxo após pagamento. Quando falta custo, o resultado fica pendente.
- [x] Compilação, 42 testes unitários e três suítes de integração aprovadas. No Chrome a 390 px, fundo de R$ 100,00, entrada de R$ 30,25 e saída de R$ 8,50 em dinheiro resultaram em R$ 121,75 esperados. Pix e cartões ficaram fora da contagem. Diferença de −R$ 1,75 justificada e cinco lançamentos conferidos. Dados temporários removidos.
- [ ] Avaliação do administrador antes da v0.8.6.
