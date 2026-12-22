# Módulo 02 — Studio público e vitrine

Autorização em 22/12/2026: evolução em produção, preservação da identidade visual, dados, autenticação administrativa, backups, bloqueio comercial e demais serviços. Referência da PUB-01 e roadmap: [continuidade](https://github.com/serjaoberrantero1986/artdecor3d/blob/35b467c88bcb01e7906b6e7c2871bdf349167d03/docs/CONTINUIDADE-PROJETO.md). Q05 adiada.

- /studio público usa somente catálogo publicado e o cálculo original; sem gravação de projetos nessa rota, mesmo autenticado. Administração conserva Studio com persistência. Estimativas de peças, valores quando todos os preços publicados são válidos, impressão/PDF, navegação e ajustes responsivos.
- ALLOW_CHECKOUT ausente ou diferente de true bloqueia add/cart/profile/checkout no servidor e esconde controles comerciais. Apenas CI isolado habilita true para regressões existentes. Não habilitar em produção. Permanecem REVOKE INSERT em ad_orders/ad_pos_sales, cadastro fechado e noindex da PUB-01.
- Nenhuma alteração de SQL, migrador, dependências de runtime ou grants. Não executar bootstrap/migrador nem reinstalar atualizador histórico (a Oracle tem adaptação da PUB-01).
- CI usa PostgreSQL descartável e Chromium desktop/mobile em Ubuntu 24.04, Playwright isolado das dependências da aplicação. Validação da estimativa, impressão, conta administrativa e bloqueios HTTP, sem fixtures no banco real.
- Promoção: PR aprovado, CI e publicação ARM64 com scan/smoke no SHA exato, digest conferido, PR de manifesto, CD existente com backup e retorno. Conferir na Oracle via Termius versão, saúde, HTTPS, /studio, cadastro e checkout, diagnóstico CD. Não confundir imagem publicada com implantação. Avaliação visual do responsável após implantação. Nenhuma venda real ou divulgação autorizada.
