# ArtDecor 3D — Contexto de continuidade do desenvolvimento

**Data de transferência:** 14/12/2026  
**Idioma:** português do Brasil  
**Último pacote entregue:** v0.5.0 — reparo cumulativo completo (`ArtDecor3D_v0.5_reparo_completo.zip`).  
**Finalidade:** iniciar ou retomar uma sessão de desenvolvimento no VS Code (Codex, Copilot ou outro assistente), sem perder decisões, escopo, histórico e cuidados operacionais.

## 1. Instruções para a próxima sessão

Leia este documento, depois inspecione os arquivos efetivamente presentes no workspace. O código local e os resultados dos testes têm prioridade sobre descrições históricas. Não recrie o projeto do zero. Não suponha que a última atualização foi extraída, que o GitHub está sincronizado, que o banco está funcionando ou que existe uma autorização de implantação.

- Trabalhe por versões e módulos, com validação e aprovação do usuário a cada etapa. Responda em português, com comandos simples, específicos para o terminal correto e explicação de onde executá-los.
- Preserve a identidade visual e o catálogo aprovados da v0.3.0 e as funcionalidades do Studio aprovadas na v0.4.0. Alterações visuais não solicitadas devem ser evitadas; não refaça o layout a cada módulo.
- Antes de editar, verifique `git status`, a versão em `package.json`, as dependências, os arquivos existentes e as instruções do repositório. Preserve modificações locais e dados existentes. Não force push nem sobrescreva mudanças de terceiros.
- Não invente preços, peso, espessura, estoque, vendas, margens, prazos de entrega, domínio, perfis de redes sociais ou resultados de testes. Dados demonstrativos devem ser explicitamente identificados e separados da produção.
- Teste código, build, fluxos reais no navegador e integração com o banco quando o ambiente permitir. Informe claramente o que não conseguiu validar. Não declare sucesso apenas por ter escrito código.
- Nunca solicite que o usuário cole chaves SSH privadas, senhas, tokens, credenciais ou conteúdo de `.env`. Não inclua segredos em commits, logs, relatórios ou mensagens. Evite expor dados pessoais nos exemplos.
- O servidor Oracle já atende outros projetos. Não altere, reinicie, atualize, exclua ou reconfigure seus serviços sem autorização e plano de manutenção/rollback. Não implante a ArtDecor 3D automaticamente nesta fase.
- Após cada tarefa, apresente **Status**, **Checklist atualizado** (concluído, pendente ou aguardando aprovação) e **Próximo passo**. Mantenha este documento ou uma nota de progresso atualizada para futuras sessões.
- O usuário prefere instruções passo a passo e alterações pontuais. Sempre faça distinção entre a execução local Windows e o terminal SSH Bitvise/Ubuntu. Não peça novamente dados já fornecidos, exceto para validar uma situação que pode ter mudado.

## 2. Negócio, objetivo e marca

A ArtDecor 3D fabrica artefatos decorativos, inicialmente placas de revestimento 3D em gesso e molduras de teto. Não é uma empresa de impressão 3D. Fabricação residencial, com entrega própria regional e retirada pelos clientes mediante combinação. Linha futura de objetos em concreto: ainda não divulgar como disponível.

O usuário aprovou a ampliação de um site institucional para **e-commerce próprio + ERP + PDV**, com banco de dados centralizado, integração do catálogo às calculadoras, gestão de produção e vendas de todos os canais (site, presencial e WhatsApp). A proposta é um monólito modular, desenvolvido gradualmente. Nomes sugeridos, não marcas separadas obrigatórias: ArtDecor Shop, ArtDecor Studio, ArtDecor Gestão, ArtDecor PDV, ArtDecor Produção e ArtDecor Logística.

| Informação | Valor |
|---|---|
| Nome oficial | ArtDecor 3D |
| Subtítulo | Artefatos Decorativos |
| Slogan | Onde a arte ganha forma. |
| Responsável comercial | Gustavo Gabriel |
| WhatsApp comercial | (15) 99778-1470 |
| Link de atendimento | https://wa.me/5515997781470 |
| E-mail comercial | artdecor3d@gmail.com |
| Localidade | Salto de Pirapora/SP |
| Instagram | Nome de exibição ArtDecor 3D; @ não confirmado |
| Redes | Gmail, Instagram, Facebook, TikTok criados; WhatsApp disponível, configuração Business não confirmada |

### Identidade aprovada

- Logo original: wordmark metálico, `Art` em prata/champagne, `Decor` dourado e selo `3D` em cápsula dourada; há versão principal com ilustração de placas e versão complementar somente textual. A ilustração de placas não é símbolo independente oficial. Usar o arquivo existente `public/images/logo.png`, sem redesenhar nem substituir arbitrariamente.
- Paleta: preto ônix `#151515`, dourado metálico `#D4AF37`, dourado luminoso `#F4C45B`, champagne `#D6C9B8`, branco gesso `#F5F2EB`, cinza concreto `#85817C`.
- Tipografia de referência: Montserrat Extra Bold para títulos, Poppins Regular/Medium para textos e Playfair Display Italic para slogan. Verificar a implementação real antes de alterar fontes.
- Estética premium editorial, ampla, com ambientes sofisticados, iluminação quente, animações suaves, responsividade e acessibilidade. Fotos improvisadas sobre sofá foram rejeitadas como material principal; a reformulação v0.3.0 foi aprovada.
- Materiais comerciais já aprovados: identidade, foto de perfil, marca-d'água 35%, capa, publicações individuais/conjuntas, ofertas, antes/depois, inspiração decorativa, cartão digital e etiquetas premium/térmica 100 × 70 mm para quatro produtos.

### Produtos oficiais

| Código | Nome | Dimensões reais | Aplicação | Rendimento teórico |
|---|---|---|---|---|
| PD01 | Placa Diamante | 38 × 38 cm | Parede interna | 0,1444 m²/un.; ~6,93 un./m² |
| PR01 | Placa Ripado | 39 × 39 cm | Parede interna | 0,1521 m²/un.; ~6,57 un./m² |
| MM01 | Moldura Moderna | 49,5 × 16,5 cm | Teto | 0,495 m/un.; ~2,02 un./m |
| ME01 | Moldura Escadinha | 49,5 × 8 cm | Teto | 0,495 m/un.; ~2,02 un./m |

PD01 tem facetas triangulares irregulares (não uma estrela regular repetida). PR01 tem sete faixas verticais largas e retas. MM01 tem faixa inferior larga/lisa e friso arredondado superior, não degraus. ME01 tem três degraus retos. MM02 foi apenas exemplo, não produto disponível. Não inventar espessuras. Molduras são de teto, não rodapé. Preços, pesos, custo e estoque ainda não definidos.

As galerias premium em `public/images/premium/{pd01,pr01,mm01,me01}/` possuem seis arquivos por produto: `catalogo.webp`, `ambiente.webp`, `detalhe.webp` (recriações digitais ilustrativas), e `real-1.webp`, `real-2.webp`, `real-3.webp` (fotografias reais). Identificar claramente simulações; não alegar instalações reais. As fichas técnicas são HTML com dimensões confirmadas.

## 3. Ambiente e repositório

- Exemplo de pasta no Windows: `C:\Projetos\ArtDecor3D`. Ajuste o caminho conforme a instalação.
- Node.js local v24.13.1, npm 11.8.0, Git 2.55.0.windows.5 — verificados pelo usuário antes das primeiras versões. Revalidar se necessário.
- Repositório público confirmado pelo proprietário: https://github.com/serjaoberrantero1986/artdecor3d. Consulte `docs/progresso-v0.8.md` para o histórico até a v0.8.5.
- Site de desenvolvimento: `http://localhost:3000` (não a Oracle). O script `dev` da v0.5 usa loopback `127.0.0.1`; não expor a rede por conveniência. Acesso pelo celular/PWA será implementado e testado de modo seguro posteriormente.
- Se o terminal mostrar `C:\Windows\System32`, navegar primeiro ao workspace. Já ocorreu erro `ENOENT` por executar npm no diretório errado. No PowerShell, usar `npm.cmd`.
- Ferramentas planejadas inicialmente: Next.js, TypeScript, React, Tailwind, Motion, Three.js, PostgreSQL, Prisma, Auth.js, Docker, Cloudflare e GitHub. **Implementação real atual:** Next.js/React, TypeScript/JS, CSS próprio, driver `pg`, autenticação própria com sessões opacas. Não instalar Tailwind/Motion/Three.js/Prisma/Auth.js só por aparecerem no plano; são possibilidades futuras, não dependências atuais.

## 4. Histórico e ponto exato de retomada

| Versão | Entrega e status |
|---|---|
| v0.1.0 | Fundação Next.js, catálogo, cálculos simples, lista de orçamento WhatsApp; execução local confirmada. |
| v0.2.0 | Filtros, galeria, layout e animações, persistência local; usuário considerou o resultado visual simples e fotos amadoras. |
| v0.3.0 | Home editorial premium, 24 imagens, quatro páginas individuais, inspirações, fichas técnicas; compilação e execução relatadas como bem-sucedidas, visual explicitamente aprovado. |
| v0.4.0 | Studio avançado: múltiplos ambientes e superfícies, portas/janelas, paginação proporcional, cores, perspectiva 3D esquemática, projetos locais e impressão PDF; aprovado pelo usuário. |
| v0.5.0 | PostgreSQL, contas, permissões, sessões, armazenamento central e dashboard inicial. **Em validação, não aprovado.** |

Na primeira tentativa de visualizar a v0.5.0 ocorreu `Module not found: Can't resolve '../lib/studio.mjs'` em `app/studio.tsx`. O pacote incremental dependia de arquivos anteriores que possivelmente não estavam presentes na instalação. Foi entregue um ZIP cumulativo de reparo com 75 arquivos, incluindo `lib/studio.mjs` e `lib/studio.d.mts`. **Ainda não houve confirmação do usuário de que esse reparo foi aplicado ou compilado.** A última ação do usuário foi pedir a transferência para o chat do VS Code.

Em 14/12/2026, o pacote de reparo foi reaberto e conferido: contém os arquivos de Studio, API, SQL, scripts, imagens e documentação. Executei `node --test tests/*.test.mjs` diretamente nos arquivos extraídos com Node 22.16.0: **30 testes, 30 aprovados, zero falhas**. Isso não valida o workspace do usuário, o build Next.js, a integração com PostgreSQL ou o browser. O ZIP não contém `package-lock.json`; o npm install local deve criá-lo/atualizá-lo e ele deverá ser versionado depois de validado. Não substituir o workspace automaticamente se ele contiver alterações mais recentes.

### Próxima tarefa prioritária — concluir v0.5, não começar v0.6 ainda

1. Inspecionar workspace: `git status --short`, `Get-Content package.json`, verificar `Test-Path .\lib\studio.mjs` e `Test-Path .\lib\studio.d.mts`. Confirmar também demais importações. Se faltarem arquivos, comparar com o ZIP de reparo e restaurar apenas o necessário após backup. Usar pacote cumulativo se necessário, sem sobrescrever alterações locais sem autorização.
2. Com o dev server parado, instalar dependências (`npm.cmd install`), executar `npm.cmd test` (esperados 30 testes na base v0.5.0) e `npm.cmd run build`. Corrigir eventuais erros antes de prosseguir. Se necessário, limpar somente `.next` depois de verificar diretório e parar o servidor.
3. Conferir Docker **local**: `docker version`, `docker context show` e endpoint/engine local. A existência de Docker no Ubuntu Oracle não prova existência de Docker Desktop no Windows. Validar requisitos, licença e autorização de instalação se necessário. Não executar comandos de instalação na Oracle.
4. Configurar PostgreSQL de desenvolvimento conforme `README.md` e `docs/persistencia-v0.5.md`, somente após revisar o script e confirmar autorização/ambiente local. Se Docker Desktop Linux estiver funcionando e for o contexto local correto, há script pronto. Se não, avaliar PostgreSQL 17 instalado localmente em instância separada, ou preparar ambiente de desenvolvimento autorizado; não reutilizar o banco remoto existente.
5. Testar cadastro, login, logout, acesso negado por papel, salvamento/carregamento de projetos e lista, importação de visitante, conflito de revisão e persistência em outro navegador no mesmo computador. Executar teste de integração local.
6. Criar primeira conta de teste administrativa apenas com autorização, via CLI local (não criar admin por padrão, não habilitar promoção pública). Validar dashboard e autorização servidor-side.
7. Validar comportamento visual/funcional e pedir aprovação da v0.5. Atualizar documentação, versionar com segurança no GitHub. Só então avançar para v0.6 (e-commerce e carrinho persistente).

## 5. Referência técnica do código entregue

`package.json` v0.5.0: Next `^16.4.0`, React/React DOM `^19.2.0`, pg `^8.16.3`, TypeScript `^5.9.0`, Node >=22. As versões resolvidas podem diferir no computador; verificar `package-lock.json`, avisos e vulnerabilidades, sem atualizar tudo indiscriminadamente.

| Arquivo ou caminho | Função |
|---|---|
| `app/page.tsx`, `app/globals.css`, `app/layout.tsx` | Home, catálogo, layout, identidade visual |
| `app/produtos/[codigo]/page.tsx`, `gallery.tsx` | Páginas individuais e galerias |
| `app/studio.tsx` | Interface do ArtDecor Studio |
| `lib/studio.mjs`, `lib/studio.d.mts` | Regras de cálculo, tipos e paginação |
| `lib/catalog.mjs`, `lib/visuals.ts` | Catálogo oficial e imagens |
| `app/account-context.tsx`, `app/cloud-controls.tsx` | Sessão na interface, armazenamento por conta |
| `app/conta/page.tsx` | Minha Conta, login, cadastro e visão administrativa inicial |
| `app/api/account/[action]/route.js` | API de contas |
| `app/api/admin/overview/route.js` | Indicadores administrativos |
| `app/api/cloud/projects/route.js`, `app/api/cloud/quote/route.js` | Persistência dos projetos e da lista de orçamento |
| `app/api/health/route.ts` | Health check |
| `lib/server/{db,http,security,validation}.mjs` | Banco, HTTP, segurança e validação |
| `db/001-foundation.sql` | Migração inicial SQL |
| `scripts/{dev-db,integration,migrate,role}.mjs` | Scripts de banco, testes e papéis |
| `scripts/setup-local.ps1` | Preparação do PostgreSQL local Windows |
| `deploy/compose.dev.yml` | PostgreSQL de desenvolvimento local |
| `deploy/stack.example.yml` | Exemplo de roteamento Swarm, **não é stack pronta para deploy** |
| `Dockerfile`, `.dockerignore`, `.github/workflows/ci.yml` | Build e CI; workflow atual testa/compila, não publica automaticamente |
| `tests/*.test.mjs` | Testes de catálogo, imagens, Studio e segurança |
| `README.md`, `docs/persistencia-v0.5.md`, `docs/arquitetura.md` | Documentação (arquitetura contém trechos históricos desatualizados) |

### Studio: regras existentes que devem ser preservadas

- Cálculo de placas por área e molduras por comprimento; múltiplos ambientes, paredes e recortes posicionados, união de aberturas sobrepostas, bordas parciais e perímetro retangular.
- Distinguir mínimo teórico e quantidade conservadora por posição ocupada na paginação, sem presumir reaproveitamento das sobras; incluir reserva configurável. Explicar que juntas, cantos, cortes e instalação real podem alterar resultado.
- Perspectiva interativa atual é CSS/texturas esquemáticas, não geometria exata 3D nem simulação de fotografia real. Three.js/3D fiel continua futuro.
- Relatório em PDF é impressão do navegador (Salvar como PDF), não geração automática de arquivo por backend.
- Rascunho visitante e projetos locais já existem; v0.5 acrescenta salvamento explícito no banco por conta, não sincronização em tempo real. Preservar dados locais antigos e importação explícita. Não limpar localStorage para corrigir bugs antes de verificar os dados.

### Banco e autenticação atuais

- PostgreSQL 17 local dedicado; `artdecor3d_dev`, runtime restrito `artdecor_app`, proprietário `artdecor_owner`, porta `127.0.0.1:55432`. Compose com nome `artdecor3d-dev`, imagem `postgres:17-bookworm`, volume próprio e limite 768 MiB.
- Tabelas: `ad_users`, `ad_sessions`, `ad_projects`, `ad_quotes`, `ad_products`, `ad_audit`, `ad_auth_limits`, `ad_schema_migrations`.
- `ad_users`: e-mail único normalizado, hash scrypt com sal individual (N=2^17, r=8, p=1), senha de pelo menos 15 caracteres, máximo 256 bytes. Papéis `customer`, `staff`, `admin`.
- Sessões opacas com token aleatório de 32 bytes, digest SHA-256 persistido, cookie HttpOnly/SameSite=Lax (Secure em HTTPS), validade de 12h, revogação no logout e mudança de papel.
- Cadastro público gera somente cliente; autorização servidor-side. Staff consulta indicadores agregados; admin também contas recentes (até 100). Todos acessam somente os próprios projetos/listas. Alteração de papel exclusivamente via CLI com credencial do dono do banco. Não há administrador padrão.
- Projetos JSONB com revisão otimista e chave composta `(owner_id, project_id)`; 100 projetos por conta, limite de 1 MiB por requisição. Lista de orçamento JSONB por conta; conflito de revisão retorna 409; proprietário vem da sessão, nunca de campos enviados pelo cliente.
- Consultas parametrizadas, verificação de origem nas mutações e limitação inicial de tentativas de autenticação (8 por e-mail / 60 global em 10 min; máximo dois hashes concorrentes por processo). Auditoria inicial de criação de conta e alterações de papel, não auditoria completa.
- Catálogo estático aprovado ainda alimenta vitrine. `ad_products` sem preço/peso definidos, ainda sem CRUD administrativo. Lista de orçamento não cria pedido, pagamento, receita nem reserva de estoque.
- **Pendências de segurança:** verificação de e-mail, recuperação de senha, MFA, revisão aprofundada de autenticação, rate limiting de borda/IP, monitoramento, política de retenção, proteção de dados locais em dispositivo compartilhado, backups e restauração. Não usar dados reais de clientes ainda.

### Comandos de referência (PowerShell Windows)

```powershell
Set-Location -LiteralPath "C:\Projetos\ArtDecor3D"
Get-Content package.json
Test-Path .\lib\studio.mjs
Test-Path .\lib\studio.d.mts
npm.cmd install
npm.cmd test
npm.cmd run build
docker version
docker context show
```

Quando for autorizado, e **somente** após confirmar o Docker Desktop local Linux e revisar o script:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1
npm.cmd run dev
```

O script valida contexto/endpoint local, gera credenciais aleatórias se ambos os arquivos de ambiente não existirem, preserva configurações existentes, sobe apenas o Compose local e aplica migração. `.env.local` recebe credencial de runtime e `APP_ORIGIN=http://localhost:3000`; `.env.db-admin` recebe credenciais administrativas e é usado apenas pelos scripts. Se só existir um dos arquivos, o script interrompe para evitar perder credenciais. Não gerar novas senhas sobre um banco existente. A política de execução Bypass vale somente para o processo invocado.

Abra exatamente `http://localhost:3000`. Se a porta estiver ocupada, identificar/encerrar apenas a instância dev anterior da ArtDecor ou ajustar origem deliberadamente. Não usar outra origem sem revisar `APP_ORIGIN`. Em outro PowerShell no mesmo workspace, com app e banco locais em execução:

```powershell
npm.cmd run test:integration
```

O teste cria duas contas descartáveis, testa isolamento e revisões, e remove as contas ao final (auditoria/contadores podem permanecer). **Nunca executar em produção.** Para promover uma conta local de teste já existente, após autorização e substituição do endereço pelo e-mail fictício escolhido:

```powershell
npm.cmd run db:role -- seu-email-de-teste@example.com admin
```

Saia e entre novamente depois da mudança de papel. Não compartilhar os arquivos `.env` nem seus conteúdos. Se precisar parar apenas o banco local: `docker compose --env-file .env.db-admin -p artdecor3d-dev -f deploy/compose.dev.yml stop`. Nunca usar `down -v` sem intenção explícita de destruir o volume. Para PostgreSQL sem Docker, seguir a alternativa documentada no README; scripts locais rejeitam banco remoto/diferente do ambiente de desenvolvimento.

## 6. Infraestrutura Oracle existente — preservar integralmente

Diagnósticos enviados em 13/12/2026 (fotografia de um momento, não monitoramento atual): Oracle Cloud Ampere A1 ARM, região São Paulo, conta informada Always Free; Ubuntu 22.04.5 LTS/aarch64, 4 CPUs ARM Neoverse-N1, ~23 GiB RAM (~20 GiB disponíveis na primeira leitura), ~194 GiB disco (~178 GiB livres), sem swap. Cerca de 187 dias de uptime naquela medição; 32 atualizações pendentes e aviso de reinicialização necessária. Não presumir gratuidade futura nem estabilidade/alta disponibilidade: verificar limites e cobrança na OCI antes de aumentar recursos. Não iniciar manutenção não autorizada.

Docker 29.5.3, Compose 5.1.4, Git 2.34.1 no servidor. Docker Swarm de nó único `EducaPro`, Ready/Active/Leader; Portainer CE e Traefik v3.5.3 ativos. 8 stacks/14 serviços com réplicas ativas na última consulta: `evolution`, `minio`, `mysql`, `n8n`, `portainer`, `postgres`, `traefik`, `wordpress_souzaimoveis`. Há PostgreSQL 14, Percona 8.0, MinIO, Redis, n8n e Evolution API em uso por outros sistemas. Não reutilizar suas credenciais, volumes ou bancos. Não presumir integração automática com WhatsApp; avaliar API oficial da Meta posteriormente.

### Publicação futura (ainda não autorizada nem realizada)

- Arquitetura: GitHub privado -> imagem ARM64 versionada -> Swarm/Portainer -> Traefik existente -> Cloudflare/DNS/HTTPS -> usuário. Vercel não é necessária; plano Hobby não deve ser assumido como permitido para comércio. Domínio sugerido `artdecor3d.com.br` **não confirmado/registrado**.
- Nova stack `artdecor3d`, aplicação `artdecor3d_app`, PostgreSQL dedicado, volume `artdecor3d_pgdata` e rede interna privada `artdecor3d_internal` (nomes propostos). Diretório sugerido `/opt/artdecor3d`. Não expor 5432 publicamente; somente app conecta à rede de proxy compartilhada.
- Rede overlay do Traefik confirmada: `EducaProNet`. Entrypoint HTTPS `websecure` e certresolver `letsencryptresolver`, confirmados a partir do roteamento WordPress. Usar labels de serviço em `deploy.labels`: `traefik.enable=true`, `traefik.swarm.network=EducaProNet`, router Host do domínio real, `entrypoints=websecure`, `tls=true`, `tls.certresolver=letsencryptresolver`, porta interna da aplicação 3000. Validar regras efetivas antes do deploy. Não instalar outro proxy nem publicar portas 80/443 concorrentes.
- UFW estava inativo; isso não prova exposição externa. Verificar OCI security lists/NSGs, iptables/nftables e exposição de portas internas (111, 2377, 7946, 4789). Não ligar UFW às cegas, pois poderia interromper SSH/serviços.
- Stack de exemplo incompleta: exige imagem ARM64, domínio, registro privado, banco dedicado, migrações e secrets, HTTPS e revisão antes de implantação. Usar `DATABASE_URL_FILE`/Docker secrets e origem HTTPS conforme documentação; credencial de dono/migração nunca vai no runtime web. Sem publicação de cadastro ou pagamento real nesta etapa.
- Backups externos independentes, teste de restauração, monitoramento, limites CPU/RAM, plano de rollback e manutenção planejada. Uma única VM gratuita não oferece alta disponibilidade garantida. Recursos ociosos podem ser recuperados pelo provedor; não depender de uma única cópia.

## 7. Roadmap de módulos aprovados (não confundir com implementados)

| Versão planejada | Escopo | Situação |
|---|---|---|
| v0.5.0 | PostgreSQL, contas, permissões e persistência | Código entregue; validar localmente |
| v0.6.0 | E-commerce, carrinho persistente, clientes e pedidos | Pendente |
| v0.7.0 | ERP administrativo, catálogo CRUD, fornecedores, indicadores | Pendente |
| v0.8.0 | Estoque, matéria-prima, produção, custos, precificação e PDV | Pendente |
| v0.9.0 | Pagamentos, logística, financeiro, relatórios, marketing, automações | Pendente |
| v1.0.0 | Segurança, PWA, testes finais, backups, implantação e lançamento | Pendente |

As versões podem ser subdivididas. Requisitos transversais: interface desktop/mobile responsiva, possibilidade de PWA pública/administrativa, câmera e QR/barcode conforme compatibilidade, notificações e eventual operação offline específica. Não prometer offline/sincronização automática sem implementação e testes.

### Regras para próximos módulos

- E-commerce: cadastro de produtos, categorias/filtros, favoritos, calculadora -> carrinho, projeto salvo, orçamento em PDF, conta do cliente, pedidos, checkout, promoções e avaliações. Preços só quando reais. Compra sem login pode ser avaliada. Não habilitar pagamento real antes de cumprir requisitos.
- Uma central de pedidos para loja, WhatsApp e PDV; registrar manualmente vendas externas quando necessário. Origem do pedido, preços históricos nos itens, centavos inteiros/decimal exato para dinheiro. Separar pedido, pagamento, entrega e fabricação. Evitar dupla contagem de receitas; tratar estornos/cancelamentos. Transações e idempotência para reservas e webhooks. Controle de concorrência para não vender a mesma peça duas vezes.
- ERP/PDV: ficha técnica versionada, gesso/água/aditivos/embalagens, fornecedores, compras, movimentações e reservas de estoque auditáveis, lotes, perdas, produção sob encomenda, custos e margens, caixa, despesas/receitas, conciliação, clientes, relatórios PDF/XLSX/CSV, emissão de etiquetas 100 × 70 mm e QR com URL real quando disponível. Não apresentar indicadores fictícios como dados reais.
- Logística: entrega própria regional e retirada combinada, áreas/valores/prazos configuráveis depois de confirmados. Fragilidade e peso das peças devem ser considerados; não inventar frete.
- Gateway de pagamento externo (Mercado Pago Checkout Pro foi sugerido; Asaas, PagBank e Stripe são alternativas). Não armazenar dados de cartão. Sandbox primeiro; validar assinatura de webhooks, idempotência, taxas e conciliação antes de vendas.
- Segurança e LGPD desde o início, segredos fora do GitHub, papéis de menor privilégio, logs sem dados sensíveis, exportação e backups, auditoria e testes de autorização. Revisar autenticação antes de exposição pública.

## 8. Pendências comerciais separadas da programação

- Formalização da empresa e registro da marca no INPI são distintos e foram adiados pelo usuário. Pesquisa preliminar não confirmou disponibilidade jurídica de ArtDecor 3D; classe 19 sugerida para revestimentos/molduras, a confirmar. Nenhum protocolo ou pagamento confirmado.
- Perfil da Empresa no Google adiado; fabricação residencial com entregas e retiradas informada. Verificar elegibilidade e privacidade antes de publicar endereço.
- Linha de artefatos em concreto e divulgação adiadas até haver produtos reais.
- Domínio próprio, perfis @ reais, WhatsApp Business, preços, pesos, capacidade de produção, estoque, custos, catálogo comercial definitivo, logística e lançamento ainda devem ser confirmados.
- Antes de vendas reais: avaliar formalização/fiscal, documentação, identificação do fornecedor, LGPD, políticas de entrega/devolução, direitos do consumidor, gateway, segurança, backup e suporte. Não confundir construir software com autorização para iniciar atividade comercial.

## 9. Resumo de entrega para a próxima IA

**Concluído/aprovado:** marca e materiais; escopo da plataforma integrada; infraestrutura diagnosticada; v0.1 a v0.4 aprovadas conforme histórico (v0.3 visual e v0.4 Studio explicitamente). Código v0.5 entregue e 30 testes unitários do pacote cumulativo reexecutados com sucesso.

**Em andamento:** corrigir/validar instalação v0.5 no workspace local; build Next.js; Docker Desktop/PG local; integração, conta administrativa de teste e persistência; GitHub. Nenhum deploy Oracle confirmado.

**Primeira ação:** analisar o workspace existente e dar continuidade ao reparo `lib/studio.mjs`/validação da v0.5. Não repetir a fase de planejamento nem desenvolver v0.6 antes de concluir a validação. Não modificar a infraestrutura de produção.

Este documento é um handoff consolidado, não uma exportação integral da conversa nem prova de que as ações pendentes já foram realizadas. Atualize-o conforme os resultados do próximo ambiente.
