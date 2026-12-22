# H00 — homologação particular e demonstração privada descartável

Autorização de 22/12/2026: roadmap progressivo e H00 sintético; branch test/q05-2-laboratorio-v0.8.6, CI de leitura, documentação e commit/push. Não autoriza implantação, publicação, merge, Oracle, contratação, dados reais ou abertura pública.

## O que o ensaio faz

Runner GitHub-hosted dedicado, guard da fase C, PostgreSQL 17.12 novo em loopback, migrador original e 12 migrações. Quatro produtos de referência do catálogo versionado (nome, dimensões, imagens públicas aprovadas da aplicação) e preço ilustrativo R$10,00 por peça; uma conta admin fictícia @example.invalid com senha aleatória. Nenhum dado de cliente, estoque, pedido ou financeiro real. Revoke de escrita comercial do papel runtime, mantendo somente bookkeeping de autenticação. Sem cadastro.

Overlay temporário gerado apenas no checkout do runner: banner explícito de demonstração; rota /studio reutiliza Studio original; remove carrinho, envio WhatsApp/e-mail e persistência em conta nas superfícies de demonstração. Código original permanece no Git. Gateway Node em loopback, visitante localhost:3001 e administração 127.0.0.1:3002, backend 127.0.0.1:3000. Visitante só recebe catálogo, produto, calculadora, Studio, assets, sessão anônima e cesta vazia; bloqueio de rotas privadas, verbos de escrita e cookies. Admin tem login/logout de conta sintética e APIs de consulta, demais escritas rejeitadas. Proxy encaminha apenas para backend local, sem redirecionamentos, no-store/noindex e CSP de demonstração. Não é um gateway para internet ou controle de rede de produção. O backend local pode ser acessado diretamente por usuário do runner; banco restringe escrita de negócio. Nenhuma porta exposta externamente; não compartilhar URLs/credenciais do CI.

Testes: seis casos unitários do classificador; Playwright Chromium descartável, desktop 1280x800 e mobile 390x844; catálogo, medidas, cálculo, perspectiva e Studio; bloqueio de URLs administrativas/checkout/cadastro/salvamento, inclusive cookie admin no visitante; autenticação admin, consulta de gestão, bloqueio de escrita e logout; ausência de pedidos, PDV, estoque, financeiro e projetos gravados; tentativa direta de UPDATE negada pelo banco; limpeza de contêiner e arquivos temporários. Dependência de navegador instalada apenas no runner, sem alteração de package.json/lockfile no Git. Verificar logs do job associado ao SHA, não declarar aprovação antes da execução.

## Limites e próximo portão

Não é uma versão implantável, acesso para o responsável ou convite de clientes. Não implementa controle de convites externos, HTTPS de demonstração ou MFA; nenhum teste de produção, dados reais, pagamentos, estoque real, performance em rede externa, todos os navegadores ou WCAG completa. Gestão é consulta, não homologação de escrita. A demonstração não usa a conta admin de produção. Os botões administrativos podem estar visíveis, mas as mutações são bloqueadas no gateway/banco. Não publicar artefatos com credenciais. Os testes existentes Q05 não são substituídos e Q05.2.2-E permanece pendente. Para próxima etapa propor ambiente dedicado acessível ao responsável, isolamento, autorização de acesso, aprovação de convite e verificação de TLS/noindex, sem mudanças implícitas na Oracle.

## Correção de ambiente do CI

CI #80 (497fa25ef558c0c6b688ce9ce18bcfdcc22824cf) encontrou incompatibilidade de Playwright 1.58.2 com Ubuntu 26.04 em ubuntu-latest antes do ensaio H00. Fixado somente o runner H00 em ubuntu-24.04, com Playwright instalado em prefixo separado para preservar dependências travadas da aplicação. Resultado do novo CI a confirmar; não houve liberação externa.
