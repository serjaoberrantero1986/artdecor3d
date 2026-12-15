# Arquitetura planejada

Monólito modular Next.js + PostgreSQL dedicado; identidade, catálogo, projetos, pedidos, estoque, produção, compras, custos, financeiro, PDV, logística e pagamentos. O banco e autenticação ainda não estão implementados. Prisma/Auth.js previstos, versões serão validadas quando implementados.

## Regras de domínio

- Produtos: dimensões em unidades explícitas, códigos únicos, preços em centavos, ficha técnica versionada; dados desconhecidos nulos.
- Pedidos: origem (site, PDV, WhatsApp), itens com preço histórico, status de pedido separado de status de pagamento e entrega. Reservas de estoque transacionais, idempotência para notificações e estornos.
- Estoque: movimentações auditáveis, reservas e baixas distintas; lotes de fabricação, perdas e insumos.
- Financeiro: receitas, despesas, taxas, contas e conciliação; evitar dupla contagem de pedido e pagamento.
- Acesso: autenticação server-side e autorização por função; registros de auditoria; segredos fora do código. Dados pessoais mínimos, backups criptografados e restauração testada.

## Fases
1. Base local, catálogo e calculadora (esta versão).
2. Interface premium, testes responsivos, páginas e PWA.
3. Banco, autenticação e catálogo administrativo.
4. Projetos, orçamentos, carrinho persistente, clientes e pedidos.
5. Estoque, produção, custos, fornecedores e PDV.
6. Pagamentos em sandbox, entrega, financeiro, relatórios e marketing.
7. Segurança, testes, backup, publicação e habilitação comercial quando apropriado.
