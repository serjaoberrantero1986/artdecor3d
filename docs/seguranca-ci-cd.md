# Segurança do CI/CD (v0.8.6)

- Actions oficiais fixadas por SHA: checkout v7.0.1, setup-node v7.2.0. Runtime da aplicação permanece Node.js 22. Checkout sem persistência de credenciais e cache automático npm desabilitado.
- CI: npm ci obrigatório, npm audit --audit-level=high (inclui dependências de desenvolvimento), testes unitários e três integrações isoladas existentes.
- Novo job ARM64 local em CI, sem login/push no GHCR, usando permissões contents: read. Scanner Trivy 0.77.0 baixado da release oficial com SHA-256 fixo para Linux ARM64.
- Relatório HIGH/CRITICAL inclui achados sem correção; gate bloqueia achados HIGH/CRITICAL com correção disponível e falhas do scanner. Achados sem correção não equivalem a ausência de risco e devem ser revisados; não há exceções individuais nem supressão por arquivo. DB de vulnerabilidades atualizado a cada execução, sem cache compartilhado.
- Workflow de publicação mantém os gatilhos existentes de push na branch de desenvolvimento e despacho manual, com job restrito à branch de desenvolvimento; a mesma auditoria roda antes do login/push. Alterações de script de auditoria também acionam o workflow após merge autorizado. Nenhuma publicação a partir do CI ou desta branch de revisão.
- Sem mudança de Dockerfile, código da aplicação, lockfile, migrações, manifesto autorizado, serviços ou banco Oracle. Não há garantia de ausência de vulnerabilidades: scanner baseado em advisories, sem pentest/SAST e sem varredura dos demais serviços.
- Atualizar SHA/versão apenas após nova revisão e testes. Não contornar gate para publicar imagem sem autorização e avaliação do risco.
