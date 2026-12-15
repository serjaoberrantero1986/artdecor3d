# Validação local da série v0.5 — 14/12/2026

## v0.5.3 — imagens e publicação local

- [x] O usuário confirmou o funcionamento da galeria. Alinhadas as ações Editar, Substituir e Excluir. Adicionado seletor de tema claro e escuro no topo, com preferência por navegador. Chrome confirmou alinhamento em 320, 390 e 1280 px e persistência entre páginas. Build e 37 testes passaram.
- [x] O usuário confirmou o funcionamento dos temas e do alinhamento das ações da galeria.

- [x] Migração 004 aplicada. Em Produtos → Fotos e publicação, envie até 12 imagens por modelo. Cada uma aceita JPEG, PNG ou WebP estático de até 8 MB e 32 megapixels. A conversão para WebP limita o maior lado a 1920 px. Guarde os originais externos. Os novos arquivos otimizados integram o backup do PostgreSQL. As 24 imagens iniciais continuam em public/images/premium.
- [x] Confira título, descrição e tipo. Novos uploads começam como simulação digital. A primeira imagem é a capa. A imagem intitulada Em ambiente tem prioridade no destaque e na referência do Studio. Sem ela, usamos a capa.
- [x] Salvar galeria mantém a vitrine anterior. Publicar na loja atualiza o cadastro e as fotos no site local. Exige produto ativo com imagem. Inativar ou retirar da loja interrompe a exibição. Para voltar, ative e publique novamente. Os preços permanecem sob consulta. Não houve implantação na Oracle.
- [x] Fotos de rascunho enviadas pelo painel exigem perfil administrador. Arquivos temporários não vinculados são elegíveis para limpeza após 24 horas na próxima gravação da galeria do mesmo produto. Os arquivos estáticos originais continuam acessíveis pelo caminho direto.
- [x] 37 testes, integração, TypeScript e build aprovados. Chrome com produto temporário em duas sessões validou upload múltiplo, capa, rotação, recorte, exclusão, publicação, link para o Studio, salvamento, retirada e leitura do projeto anterior. Banco final com quatro modelos publicados e seis fotos cada.
- [x] Galeria validada pelo usuário. A página inicial e as fichas dependem do PostgreSQL local em execução.
- [x] v0.6.0 autorizada e implementada. Consulte o [registro de validação da loja](progresso-v0.6.md).

## v0.5.2 — precificação

- [x] v0.5.1 validada pelo usuário. Migração 003 aplicada localmente. Em Produtos → Precificar, o administrador pode calcular por peça ou lote, informar taxas sobre a venda, margem e preço manual, simular descontos e recuperar as 50 versões mais recentes para simulação.
- [x] No lote, informar o total produzido incluindo perdas. Custos já rateados não devem ser repetidos na despesa adicional por peça. Preço sugerido arredondado para cima em centavos. Sem preço manual, Salvar usa a sugestão. Resultado estimado limitado às despesas informadas. O desconto é apenas simulação.
- [x] 34 testes, TypeScript, integração e build aprovados. Teste temporário no Chrome com cálculo por lote, duas gravações, histórico após recarga e largura de 390 px. API rejeitou cliente, equipe e atualização com versão antiga. Após limpeza, quatro produtos sem preço. Vitrine sem alterações.
- [x] O administrador confirmou que a precificação da v0.5.2 funcionou. A versão atual grava um preço de venda por produto. Tabelas de atacado e promoções separadas continuam futuras.
- [x] v0.5.3 implementada conforme registro acima.

## Atualização de 14/12/2026 — banco local e integração

- [x] Planejamento aprovado. v0.5.1 implementada localmente em /admin, acessível por Minha conta → Gerenciar produtos. Migração 002 aplicada. O código é fixo após o cadastro e os produtos podem ser inativados. Situação e destaque ainda são internos.
- [x] Build, TypeScript, 30 testes e integração passaram. Verificação temporária no Chrome e na API com cadastro, rendimento, edição, duplicação, inativação, código duplicado, medida inválida, conflito de revisão e bloqueios por perfil. Lista verificada em 390 px sem transbordamento horizontal. Restaram os quatro produtos originais ativos.
- [x] Painel validado pelo administrador.

- [x] O usuário confirmou que o novo fluxo com o botão Salvar funcionou. A aprovação geral da v0.5 ainda está pendente.

- [x] Fluxo atual substitui as orientações anteriores sobre salvamento local. O Studio e o orçamento têm um botão Salvar por seção, exclusivamente para o PostgreSQL. É preciso entrar antes de editar. Não há gravação automática. Cópias antigas do Studio podem ser importadas sem apagar os originais.
- [x] Chrome com conta temporária em duas sessões. Criação e atualização do projeto e salvamento da lista pela interface, abertura de ambos na segunda sessão e ausência de novas chaves ArtDecor no armazenamento local. TypeScript e 30 testes passaram.

- [x] Docker Desktop 4.102.0 instalado por usuário com WSL 2 e mecanismo Linux ativo.
- [x] Após timeouts TLS no Docker, imagem oficial postgres:17-bookworm baixada pelo Windows, verificada por SHA-256 e importada. Downloads futuros pelo Docker ainda precisam de verificação.
- [x] Configuração local criada pelo setup-local.ps1 e migração 001 aplicada. PostgreSQL 17.12 com quatro produtos.
- [x] npm.cmd run test:integration aprovado com cadastro, login, logout, origem, isolamento, revisões de projetos e listas e permissões. Consulta final confirmou zero contas.
- [x] Após a integração, o usuário confirmou cadastro e login no navegador. O banco local contém uma única conta com perfil de cliente.
- [x] Com autorização, a única conta local foi promovida a admin pelo script de papéis. Confirmados o registro de auditoria e zero sessões após a alteração.
- [x] O usuário confirmou novo login como administrador no navegador.
- [x] Conta original com lista preenchida e nenhum projeto no servidor. Rótulos de salvamento local e da conta diferenciados. Studio bloqueia interação até carregar o rascunho. TypeScript e 30 testes aprovados.
- [x] Chrome com conta descartável em duas sessões isoladas. Projeto salvo e aberto pela interface. Lista gravada pela API e aberta pela interface.
- [ ] Confirmar recuperação do projeto original no navegador de origem, conferir indicadores e validar importação de visitante.

## Histórico da primeira etapa

Instalação, testes unitários e compilação concluídos no workspace Windows. A v0.5 continua em validação: integração PostgreSQL e fluxos reais no navegador ainda pendentes.

## Evidências desta etapa

- CONTEXTO_ARTDECOR3D.md lido integralmente; revisados configuração, documentação de persistência, APIs de contas/projetos/orçamento/admin, camada de banco e segurança, migração SQL e scripts locais.
- `lib/studio.mjs` e `lib/studio.d.mts` presentes. O build não reproduziu o erro de importação relatado.
- Node v24.13.1, npm 11.8.0; Next.js instalado 16.5.1, React 19.3.1, pg 8.23.1 e TypeScript 5.9.3.
- `npm.cmd install --no-audit --no-fund`: concluído. Auditoria de dependências não executada nesta etapa.
- `npm.cmd test`: 30 testes aprovados, zero falhas.
- `npm.cmd run build`: compilação, TypeScript e geração de páginas concluídos, saída 0.
- As primeiras tentativas de instalação/testes/build foram bloqueadas por EPERM no sandbox; as execuções autorizadas fora dele tiveram sucesso.
- O Next.js incluiu automaticamente `.next/dev/types/**/*.ts` no tsconfig.json.
- Nenhuma alteração intencional no código funcional, layout, catálogo ou imagens.

## Checklist atualizado

- [x] Conferir arquivos do reparo do Studio e versão 0.5.0.
- [x] Validar instalação, testes unitários e build.
- [x] Revisar script de preparação local e isolamento do banco.
- [ ] Preparar PostgreSQL 17 local dedicado: Docker/psql não encontrados no PATH, serviços correspondentes não encontrados, caminhos padrão de instalação ausentes. Não foram encontrados listeners locais nas portas 3000/55432 na consulta realizada.
- [ ] Criar configuração local: `.env.local` e `.env.db-admin` ausentes; apenas exemplos presentes. Nenhuma credencial criada nesta etapa.
- [ ] Executar migração e teste de integração com aplicação e banco locais.
- [ ] Validar no navegador cadastro, login, logout, Studio, importação de visitante, revisões, lista e persistência em outra sessão.
- [ ] Criar/promover conta administrativa de teste após autorização específica e validar dashboard.
- [ ] Obter aprovação da v0.5 antes de iniciar v0.6.
- [ ] Configurar versionamento: workspace sem `.git`. O repositório remoto foi verificado nesta conversa como público e vazio; confirmar privacidade antes de publicação, pois o contexto solicita privado.

## Próximo passo

Escolher e autorizar a preparação do PostgreSQL local (Docker Desktop com contêineres Linux ou instância PostgreSQL 17 separada). Depois, revisar novamente o ambiente local, executar configuração/migração e integração. Não instalar ou reutilizar banco na Oracle.

Nenhum acesso, implantação ou alteração dos serviços Oracle foi realizado. Nenhum commit ou envio ao GitHub foi realizado. O sucesso do build e dos testes unitários não comprova persistência, funcionamento visual ou prontidão para produção.
