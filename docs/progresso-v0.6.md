# ArtDecor 3D v0.6.0 — loja local, 14/12/2026

Implementação concluída e aguardando avaliação do usuário. Migração 005 aplicada no Windows local. Nenhuma publicação na Oracle ou no GitHub.

## Como validar

1. Em /admin, escolha um modelo e clique em Precificar. Salve o valor interno. Em Fotos e publicação, marque Exibir preço na loja e clique em Publicar na loja. A publicação também aplica as alterações de fotos e cadastro. Para voltar a sob consulta, desmarque e publique novamente.
2. Entre na conta antes de editar o Studio. Adicione itens pela vitrine, ficha, Studio ou lista de orçamento. Apenas modelos com preço publicado vão para o carrinho. O orçamento por WhatsApp continua independente.
3. Em /carrinho, ajuste quantidades, salve nome e telefone fictícios e, para entrega, um endereço fictício. O cadastro aceita até oito endereços. Confira o total dos produtos. Frete, região e prazo dependem de confirmação. Envie um pedido de teste.
4. Verifique /pedidos e altere a situação em /admin/pedidos com uma conta administradora. O comprador vê apenas os próprios pedidos. O histórico preserva preços, quantidades e dados de recebimento da ocasião.

## Checklist

- [x] Removida a recuperação de projetos antigos do navegador no Studio, sem apagar dados. O resumo e Meu projeto mostram o botão do carrinho desabilitado quando todos os itens estão sob consulta. A ação de orçamento é independente. TypeScript, 37 testes e fluxo de compra no Chrome aprovados.

- [x] Carrinho por conta, preço público opcional, cadastro, endereços, retirada, entrega, histórico e gestão. Sem pagamento, reserva de estoque ou venda real.
- [x] Compilação, TypeScript, 37 testes e npm.cmd run test:integration aprovados.
- [x] npm.cmd run test:shop aprovado. Somente com banco e site locais, cria temporariamente um produto visível e duas contas fictícias. Testa isolamento, entrega, preço alterado, revisão, repetição da finalização e autorização. Auditoria e contadores podem permanecer.
- [x] Chrome com dados temporários validou publicação de preço, Studio, alteração e recarga do carrinho, retirada, confirmação administrativa e histórico. Após limpeza restaram quatro produtos, nenhum preço público e nenhum pedido, cadastro comercial ou carrinho de teste.
- [x] O usuário confirmou a finalização de um pedido de teste da ME01 com retirada combinada e visualização em Meus pedidos, aguardando confirmação.
- [x] O usuário confirmou a atualização do pedido pelo painel administrativo e a nova situação em Meus pedidos. Fluxo local da v0.6.0 validado.
- [x] Gestão administrativa e fornecedores implementados. Consulte o [registro da v0.7.0](progresso-v0.7.md).
