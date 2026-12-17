# Segurança do CI/CD (v0.8.6)

- Actions oficiais fixadas por SHA: checkout v7.0.1, setup-node v7.2.0. Runtime da aplicação permanece Node.js 22. Checkout sem persistência de credenciais e cache automático npm desabilitado.
- CI: npm ci obrigatório, npm audit --audit-level=high (inclui dependências de desenvolvimento), testes unitários e três integrações isoladas existentes.
- Novo job ARM64 local em CI, sem login/push no GHCR, usando permissões contents: read. Scanner Trivy 0.77.0 baixado da release oficial com SHA-256 fixo para Linux ARM64.
- Relatório HIGH/CRITICAL inclui achados sem correção; gate bloqueia achados HIGH/CRITICAL com correção disponível e falhas do scanner. Achados sem correção não equivalem a ausência de risco e devem ser revisados; não há exceções individuais nem supressão por arquivo. DB de vulnerabilidades atualizado a cada execução, sem cache compartilhado.
- Workflow de publicação mantém os gatilhos existentes de push na branch de desenvolvimento e despacho manual, com job restrito à branch de desenvolvimento; a mesma auditoria roda antes do login/push. Alterações dos scripts de auditoria e smoke test também acionam o workflow após merge autorizado. Nenhuma publicação a partir do CI ou desta branch de revisão.
- Sem mudança de código da aplicação, lockfile, migrações, manifesto autorizado, serviços ou banco Oracle. Não há garantia de ausência de vulnerabilidades: scanner baseado em advisories, sem pentest/SAST e sem varredura dos demais serviços.
- Atualizar SHA/versão apenas após nova revisão e testes. Não contornar gate para publicar imagem sem autorização e avaliação do risco.

## Correção da imagem (PR #8)

- Auditoria inicial: 63 ocorrências HIGH/CRITICAL (28 Debian, 35 módulos do npm global); 53 corrigíveis e 10 sem versão corrigida indicada. Não equivale a 63 CVEs distintos. Os dois jobs anteriores falharam corretamente; nenhum pacote da aplicação examinado apresentou HIGH/CRITICAL.
- Dockerfile: imagem oficial Node 22.24.0 Bookworm slim fixada pelo índice multiarch sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070; manifesto ARM64 sha256:f4e1c2b3f87c1fb0b5f1799f6b59dab1a847c6ad300d9476b2ccf2b7ae3b4313 (https://hub.docker.com/layers/library/node/22.24.0-bookworm-slim/images/sha256-f4e1c2b3f87c1fb0b5f1799f6b59dab1a847c6ad300d9476b2ccf2b7ae3b4313). APT upgrade dentro da imagem, sem alteração do host. O digest fixa a base, não as versões futuras do repositório APT.
- npm/npx/Corepack/Yarn e headers Node removidos do filesystem final; etapa de build mantém npm ci. Camadas herdadas ainda podem conter arquivos removidos, não devem ser tratadas como apagamento seguro. Sem exclusões do scanner. Mantidos UID 1000, usuário node, CA e bibliotecas do runtime.
- Smoke test ARM64 isolado sem rede externa, valida Node/Next exatos, UID, ausência de ferramentas, pg, conversão WebP via sharp e inicialização HTTP da imagem final. Não substitui os testes PostgreSQL de integração existentes nem a homologação em produção.
- O gate Trivy permanece inalterado; achados sem correção serão reportados, analisados e sujeitos ao aceite explícito. Debian registra CVE-2023-45853 como ignored em Bookworm porque contrib/minizip não é compilado (https://security-tracker.debian.org/tracker/CVE-2023-45853); verificar presença real e não suprimir alerta.
