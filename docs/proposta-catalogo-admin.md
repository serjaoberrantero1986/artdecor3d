# Gestão de produtos e preços — proposta para aprovação

Antecipar o catálogo administrativo antes do carrinho. A v0.5.0 segue em validação. Nenhuma migração ou publicação faz parte desta proposta.

## Primeira entrega

1. Em Minha Conta, o administrador abre Produtos e pesquisa por código, nome, categoria e situação. Pode cadastrar, duplicar como rascunho, editar e arquivar. Validar a autorização no servidor a cada operação. Registrar autor, data e alterações.
2. Usar identificador interno permanente, código comercial único normalizado, sugestão de próximo código e opção manual. Preservar PD01, PR01, MM01 e ME01 e os vínculos antigos. Não reutilizar código arquivado.
3. Registrar nome, descrição, material, aplicação, medidas em cm, peso opcional, unidade de venda e modo de cálculo. Para placas, calcular rendimento pela área. Para molduras, usar o comprimento útil. Manter medidas desconhecidas em branco.
4. Aceitar custo unitário informado ou custo total do lote dividido pelas peças boas. Considerar materiais, mão de obra, energia, embalagem e rateio de despesas. Evitar cobrar perdas duas vezes. Não calcular com rendimento zero.
5. Mostrar preço sugerido, preço escolhido, resultado estimado por peça e margem resultante. Separar custo e margem dos dados públicos. Registrar histórico e exigir confirmação antes de mudar o preço publicado.

## Regra de preço

Com valores monetários em centavos e taxas em frações, o preço sugerido é (custo por peça + despesa fixa por peça) / (1 − taxas sobre a venda − margem desejada). Arredondar o preço sugerido para cima ao centavo. Bloquear denominador não positivo. Não presumir que despesas desconhecidas sejam zero. Uma taxa fixa por pedido depende de rateio explícito.

Resultado unitário estimado = preço escolhido × (1 − taxas) − custo unitário − despesa fixa por peça. Margem estimada = resultado / preço escolhido, para preço positivo. Não chamar de lucro líquido se houver despesas não incluídas. Simular descontos sem alterar o valor publicado.

## Fotos e publicação

Permitir upload, ordenação, capa, texto alternativo e identificação de foto real ou simulação. Validar formato, tamanho e dimensões no servidor. Armazenar imagens em local persistente com backup e referências no PostgreSQL. Preservar as galerias aprovadas.

Oferecer prévia e publicação explícita, inclusive sob consulta. Vitrine, páginas individuais, Studio e validação de projetos devem consultar o mesmo catálogo público. O perfil de execução hoje só tem leitura de ad_products. Planejar permissões mínimas e migração compatível. Manter versões das medidas usadas em projetos antigos. Arquivar retira o produto de novas seleções sem impedir a leitura de projetos anteriores.

## Critérios de aceite

Testar cadastro e edição concorrente, código duplicado, acesso negado a clientes e equipe, ausência de custos nas respostas públicas, arredondamento, fotos inválidas, publicação e arquivamento. Comparar cálculos dos quatro modelos e reabrir projetos antigos. Usar dados fictícios em ambiente local.
