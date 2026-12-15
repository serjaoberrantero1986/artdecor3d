# ArtDecor Gestão v0.7.0 — 15/12/2026

Versão local em avaliação. Acesse Minha conta → ArtDecor Gestão com perfil administrador.

- [x] Migração 006 aplicada. Visão geral com dados do banco e total mensal das compras válidas. Os pedidos de teste não geram faturamento.
- [x] Clientes manuais e da loja, fornecedores e insumos. Clientes manuais não recebem login. Para clientes da loja, a edição altera nome e telefone do cadastro de compras.
- [x] Compras por insumo com histórico, cancelamento e referência comum para itens da mesma nota. Sem movimentação de estoque ou caixa.
- [x] Relatórios com filtros, média ponderada, comparação entre os dois últimos preços por fornecedor e insumo e exportação CSV.
- [x] Compilação, TypeScript, 37 testes unitários e três integrações locais aprovados. Comandos npm.cmd run test:integration, npm.cmd run test:shop e npm.cmd run test:management.
- [x] Chrome local com dados temporários. Duas compras de 2 kg a R$ 4 e 3 kg a R$ 6 resultaram em média de R$ 5,20/kg e aumento de 50%. CSV com dois lançamentos de R$ 8 e R$ 18. Relatório sem transbordamento horizontal em 390 px. Registros temporários removidos ao final.
- [x] Avaliação do administrador antes da v0.8.0.

## v0.7.6 — 15/12/2026

- [x] Calculadora abaixo da ficha do produto, com entrada por medidas ou quantidade. Sem Studio ou lista de orçamento na loja. Projetos anteriores preservados.
- [x] Carrinho lateral com migração local 007. O carrinho de visitante dura sete dias e se soma ao da conta ao entrar ou se cadastrar.
- [x] Atendimento com mensagem editável e redirecionamento para o WhatsApp comercial. O cliente confirma o envio no WhatsApp.
- [x] Menu comum da Gestão em Pedidos e Studio. Impressão do relatório do Studio verificada no Chrome.
- [x] Compilação, 37 testes unitários e integrações de conta, loja e gestão. No Chrome a 390 px, 18 peças calculadas e transferidas no cadastro, chegando a 20 ao entrar com outras duas. Dados de teste temporários.
- [x] Validação visual aprovada pelo administrador. Sem implantação na Oracle Cloud.
