# Q02 — Regressões comerciais (v0.8.6)

Baseline de produção e desenvolvimento: `90026506e28037ef95a6379b7b9dedfa6b4451a1`. O item Q02/P1 do roadmap exige concorrência, duplicidade, cancelamento, saldo, centavos e autorização. Auditoria por cenários, não por percentual de linhas: 42 testes em oito arquivos e três suítes HTTP/PostgreSQL existentes.

| Área | Cobertura anterior | Complemento Q02 |
|---|---|---|
| Precificação | margem, taxa, perdas, receita e desconto | menor centavo admissível em 288 combinações, prejuízo e limites |
| Ficha técnica | escala e arredondamento | milésimos, consumo inválido e despesa negativa |
| PDV | desconto, reenvio, pagamento e cancelamento | divisão de centavos, ID conflitante, concorrência por saldo, inexistência de efeitos da venda rejeitada |
| Pedidos | preço, revisão, histórico e repetição | checkout simultâneo, entrega sem estoque preserva status e eventos |
| Estoque/produção | inventário concorrente, versão, perdas | rollback multi-insumo com falha na segunda linha, saldo/revisão/custo/eventos preservados |
| Compras | duplicidade, estorno e crédito | cancelamento sem saldo preserva compra, conta pendente e estoque |
| Financeiro | baixa única, vencimento, estornos | caixa único, dinheiro versus Pix, pendências, divergência, fechamento repetido |
| Segurança | papéis, origem, login/logout, revisões | limites UTF-8 e IDs, cookie, HTTP 415/400/413, expiração, rate limit e origem ausente |

Novos testes unitários: oito casos nomeados. Integrações ampliadas sem modificar o código funcional, migrações, lockfile ou workflows. Suites executadas exclusivamente pelo CI em runners GitHub descartáveis, PostgreSQL local 55432 artdecor3d_dev, credenciais geradas e aplicação localhost:3000. Novos cenários de caixa global, expiração e rate limit exigem GITHUB_ACTIONS=true e RUNNER_ENVIRONMENT=github-hosted; nenhuma execução contra a Oracle. Testes negativos verificam também efeitos persistidos; a limpeza do runner e do banco é preservada.

Limites ainda abertos: preços extremos fora da faixa segura em modo não receita (investigar contrato e limites antes de corrigir); OP acima da quantidade planejada e possível registro duplicado por fluxos distintos; reserva de estoque e receita de pedidos web (escopo 0.8.7); isolamento/merge de carrinho visitante, concorrência cruzada pedido/PDV, reembolso de pedidos, carga e cobertura de linhas/branches, homologação visual e pentest. Não congelar comportamento incorreto como contrato. Os testes não provam ausência de bugs, nem a recuperação integral em produção. Resultados CI devem ser verificados no SHA do PR antes de autorizar merge; merge de tests/** dispara publicação ARM64 e exige autorização.
