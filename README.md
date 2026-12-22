# ArtDecor 3D — Início e continuidade

Site definitivo: https://artdecor.educapro.site.

**Para retomar o projeto em qualquer computador ou agente, leia primeiro [AGENTS.md](AGENTS.md), [Plano de execução](docs/PLANO-EXECUCAO.md) e [Ponto de retomada](docs/CONTINUIDADE-PROJETO.md).** A [auditoria e checklist original](docs/auditoria-tecnica-funcional-roadmap.md) complementam o plano.

A branch main contém uma base histórica de código. O desenvolvimento atual ocorre em `deploy/oracle-v0.8.6`; a produção é promovida exclusivamente por manifesto revision/digest em `deploy/oracle-approved`. Não execute as instruções antigas de instalação abaixo nem faça deploy da main. O titular decidiu continuar no site em produção, com testes isolados, aprovação por etapa e Q05 na homologação final. Não ativar vendas, cadastro ou indexação sem aceite específico.

---

## Histórico — instruções anteriores, não vigentes para produção

# ArtDecor 3D — v0.5.0 (fundação de contas e persistência)

Prévia local, ainda não pronta para clientes reais. Leia `docs/persistencia-v0.5.md`. Preserva a v0.4 aprovada. Nenhuma venda, cobrança ou reserva de estoque é criada.

## Instalar a atualização no Windows

1. Encerre o servidor local (`Ctrl+C`). Faça backup dos arquivos existentes. Extraia o ZIP incremental na pasta que contém `package.json`.
2. `npm.cmd install` (nova dependência pg; atualiza o lockfile). `npm.cmd test` (30 testes). `npm.cmd run build`.
3. Confira `docker version` no PowerShell do Windows. Para usar a instalação automatizada, Docker Desktop em modo Linux precisa estar iniciado. Se não estiver instalado, obtenha-o em https://docs.docker.com/desktop/setup/install/windows-install/ (verifique requisitos, licença e autorização para instalar). Não execute no Bitvise nem na Oracle.
4. `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1` — a política vale somente para este processo. Verifique o script antes de executá-lo. O script exige contexto Docker local do Windows; cria `.env.local` com a credencial restrita e `.env.db-admin` com as credenciais administrativas aleatórias (não as compartilhe; o Next.js não carrega `.env.db-admin`), inicia exclusivamente o compose `artdecor3d-dev` com PostgreSQL 17, volume próprio e porta 55432 em loopback. Aplica migração e privilégios locais. Não substitui arquivos de configuração existentes nem apaga volumes. O usuário de runtime não é superusuário e não pode alterar o papel de contas. Se falhar, não apague volumes; envie o erro sem segredos.
5. `npm.cmd run dev`. Abra EXATAMENTE http://localhost:3000 (APP_ORIGIN configurada para este endereço; se a porta estiver ocupada, encerre a instância de desenvolvimento anterior, não use a porta 3001 sem ajustar APP_ORIGIN). O servidor dev fica em loopback.
6. Clique em Entrar / Criar conta. Crie conta de teste com senha exclusiva de pelo menos 15 caracteres (máximo 256 bytes). Faça login. Abra o Studio, importe opcionalmente o rascunho visitante, salve na conta. A lista de orçamento também tem controles próprios. Para testar persistência, abra outro navegador no mesmo computador, entre com a mesma conta e abra o projeto salvo.
7. Com o site rodando, em OUTRA janela PowerShell no diretório do projeto: `npm.cmd run test:integration`. Testa duas contas descartáveis, permissões, isolamento e revisões. Não execute contra produção.
8. Opcional: para promover uma conta local de teste já criada, `npm.cmd run db:role -- seu-email-de-teste@example.com admin` (substitua pelo e-mail da conta). Sessões revogadas: saia e entre novamente. Use `staff` ou `customer` para alterar o papel. A CLI usa o dono do banco, nunca a credencial web. Não promova uma conta de terceiro nem use e-mail real em teste.

Sem Docker Desktop, também é possível instalar PostgreSQL 17 localmente pela distribuição oficial para Windows https://www.postgresql.org/download/windows/ em uma instância dedicada na porta 55432. Crie `artdecor3d_dev` via pgAdmin com o usuário proprietário local; copie `.env.example` para `.env.local` e `.env.db-admin.example` para `.env.db-admin`. Configure `DATABASE_URL` para artdecor_app no primeiro arquivo e `ADMIN_DATABASE_URL` (proprietário) e `DATABASE_APP_PASSWORD` (senha do artdecor_app) no segundo, com credenciais fortes. O usuário proprietário deve ter capacidade de criar papéis e tabelas; a migração cria o papel de runtime. Se a senha contiver caracteres reservados na URL, codifique-os em percent-encoding. `npm.cmd run db:migrate`. Não reutilize outra base existente. Em dúvida, não instale nada no servidor Oracle.

Para parar apenas o banco local, `docker compose --env-file .env.db-admin -p artdecor3d-dev -f deploy/compose.dev.yml stop`. Para reativá-lo, execute o script local novamente. Não use `down -v`, pois remove o volume. Não coloque `.env.local`, `.env.db-admin` ou senhas no GitHub. Não faça deploy do arquivo de stack de exemplo.

## Histórico de versões anteriores
As notas a seguir são históricas e podem conter limitações que foram superadas na v0.5. Siga as instruções acima para a versão atual.

# ArtDecor 3D — v0.3.0 (coleção editorial / prévia)

Primeira base Next.js/TypeScript com catálogo real, calculadora e orçamento pelo WhatsApp. Não é ainda um e-commerce operacional. Nenhum pagamento, cadastro de cliente ou dado financeiro é coletado; o projeto é armazenado localmente no navegador quando o armazenamento está disponível. Preços não definidos. CSS próprio com animações, filtros, galeria e visualização esquemática nesta versão; Tailwind, Motion e PWA continuam planejados. As fotografias e o logotipo da v0.1 foram preservados. A calculadora mantém a regra original, agora com campos independentes para placas e molduras. Não representa paginação real nem calcula os cortes individualmente.

## Alterações v0.3.0

Home editorial com ambientes em destaque, catálogo com imagens ilustrativas, coleção de inspirações, quatro rotas individuais `/produtos/pd01`, `/produtos/pr01`, `/produtos/mm01`, `/produtos/me01`, galerias com três recriações e três fotos reais por produto, fichas técnicas HTML e integração com a calculadora por código. Mantém a chave de armazenamento local da v0.2 e as regras de cálculo. Nenhuma alteração nas dependências, nenhum serviço de servidor modificado. As imagens ilustrativas são recortes das composições aprovadas (exceto o catálogo PD01, que é a imagem isolada); não são fotos de instalações reais. Não informamos espessuras não medidas. Os cards técnicos são HTML, não imagens prontas para impressão.

## Rodar localmente (Windows, PowerShell)

Instale Node.js 22 LTS se necessário (https://nodejs.org/). Extraia o ZIP para uma pasta local. Dentro da pasta que contém package.json:

```powershell
npm.cmd install
npm.cmd test
npm.cmd run dev
```

Abra http://localhost:3000. Para encerrar, Ctrl+C. Para testar o build: `npm.cmd run build`. O npm install gera package-lock.json, que deve ser versionado. As versões semver são iniciais; verificar avisos e vulnerabilidades antes de publicar. A CI verifica testes e build; não publica nada.

## GitHub

Repositório: https://github.com/serjaoberrantero1986/artdecor3d. Não inclua segredos nem arquivos .env. Suba os arquivos da pasta, incluindo .github e .gitignore; use uma branch e PR se já houver conteúdo. Não force push.

## Oracle Cloud

ARM64, Swarm de nó único, Traefik existente. O Dockerfile prepara a aplicação; deploy/stack.example.yml é apenas modelo com placeholders, não executar agora. Antes de implantar: validar imagem ARM64, domínio, acesso privado ao registro, backup, regras OCI/firewall e roteamento Traefik. Não altere stacks existentes. Banco dedicado e rede interna serão configurados na fase de persistência. Não publique banco de dados na internet.

## Próximos módulos

Veja docs/arquitetura.md. Antes de vendas reais: formalização e obrigações fiscais e comerciais, privacidade, logística, testes de pagamentos, backups externos e segurança.

## ArtDecor Studio — v0.4.0

Atualização incremental sobre a v0.3.0. Não altera as imagens, a home editorial fora do Studio, as páginas individuais, o Docker ou a infraestrutura existente. Não acrescenta dependências. O `package-lock.json` local deve ser atualizado com `npm.cmd install --package-lock-only` e versionado quando enviarmos o projeto ao GitHub.

- Crie ambientes e superfícies independentes, misturando placas e molduras. Renomeie ambientes e superfícies, edite medidas e selecione o produto. Até 20 ambientes, 30 superfícies por ambiente e 20 aberturas por parede. Dimensões individuais entre 0,001 e 30 m. Margem entre 0 e 30%.
- Aberturas retangulares: indique largura, altura e posições X e Y em metros a partir do canto superior esquerdo. Aberturas que ultrapassam a parede ou se sobrepõem são rejeitadas. Não são descontadas duas vezes.
- A estimativa mínima usa a área líquida dividida pela área de uma peça, arredondada para cima. A paginação usa uma malha ancorada no canto superior esquerdo; bordas não são esticadas. Exclui células completamente cobertas pelas aberturas. Cada célula que ainda ocupa alguma área requer uma peça, mesmo quando cortada. Não otimiza sobras, juntas ou alinhamento de padrões. A recomendação aplica a reserva à quantidade de posições ocupadas. Por isso pode superar a calculadora antiga, especialmente em recortes e bordas.
- Molduras por comprimento ou perímetro retangular. Perímetro arredonda cada lado separadamente; descontos sem localização não reduzem a contagem conservadora dos lados. Para estimar com mais precisão um perímetro interrompido, cadastre cada trecho como superfície independente.
- Paginação 2D com aberturas proporcionais, perspectiva CSS 3D com rotação, inclinação e iluminação, paleta e cor personalizada. Não é um modelo geométrico fiel em WebGL, não simula a espessura do produto, nem importa fotos do cliente. Os relevos são esquemáticos; a foto de referência é uma simulação digital estática e não muda de cor.
- Rascunho automático e até 20 projetos salvos por navegador (`artdecor3d:studio:v1`). Sem conta, sem sincronização entre dispositivos. Limpar dados do navegador pode apagar os projetos.
- O botão Imprimir / PDF abre o diálogo nativo de impressão. Escolha Salvar como PDF (ou Microsoft Print to PDF), escala padrão. Inclui ambientes, superfícies, medidas, aberturas, paginação e quantidades consolidadas. A aparência pode variar por navegador. Não usa serviço externo.
- Somar quantidades ao Meu Projeto adiciona a lista consolidada à lista de orçamento existente (`artdecor3d:projeto:v1`), sem apagar itens anteriores. Não sincroniza automaticamente alterações posteriores; confira a lista e ajuste quantidades antes de enviar. Não gera venda, não reserva estoque, não cobra.

Validação no Windows: encerre o servidor de desenvolvimento, faça backup, extraia o ZIP incremental sobre a pasta que contém package.json, execute `npm.cmd test`, `npm.cmd run build`, `npm.cmd run dev`. Testes de lógica e presença de imagens: 21 no total. Compilação completa e testes de navegador ainda precisam ser executados no ambiente local com dependências instaladas.
