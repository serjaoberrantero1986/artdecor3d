# ArtDecor 3D — Ponto de retomada para qualquer agente

Atualizado em 22/12/2026. Este arquivo é a entrada atualizável na branch principal, não substitui o [histórico técnico completo](https://github.com/serjaoberrantero1986/artdecor3d/blob/test/q05-2-laboratorio-v0.8.6/docs/CONTINUIDADE-PROJETO.md). Leia [PLANO-EXECUCAO.md](PLANO-EXECUCAO.md) e [auditoria/checklist](auditoria-tecnica-funcional-roadmap.md) antes de atuar.

## Estado confirmado

- Repositório público https://github.com/serjaoberrantero1986/artdecor3d; não guardar segredos nem dados privados em arquivos.
- Etapas 01, 02, 03 concluídas no escopo de entrega/implantação. H01 de dados reais, homologação extensa e Q05 não encerradas.
- Última produção confirmada pelo Termius (M03): revisão `ab8eedb0d1d993d07b006f725312f424bd65d3bc`; digest `sha256:645def30cff2cfeafe849d033464ef2f1e60692ebf369ffefabfebefe82aac96`. Manifesto aprovado em `31bc34d07f6272d57923604ae1640b5ac901117c`. App/db 1/1; HTTPS vitrine/Studio/admin 200, APIs administrativas sem sessão 401; registration/checkout false, noindex, backups local/R2 com resultado success e timer active. Evidência do titular, não nova inspeção independente.
- M04 desenvolvido e validado no [PR #16](https://github.com/serjaoberrantero1986/artdecor3d/pull/16), merge `6e55aae60f8eab38f4acbb649f9c57fe3f850cc7` na branch `deploy/oracle-v0.8.6`. CI #98/99 falharam por declaração duplicada; fix `8e567a6645dd9901d3811760c75e09c54199ef1d`; [CI #100](https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/51152989124), [#101](https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/51153006003), [#102](https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/51153625122) 7/7 cada, 58 unitários, quatro integrações, ARM64, regressão Q05.1. Sem mudança de schema/dependências.
- [Publicação ARM64 #9](https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/51153625167) aprovada, digest `sha256:afb93c75b86b9994c1180fcf4f4c171544e07e001fc4169eb4ba7e0fde705ab6`. Trivy 11 HIGH + 1 CRITICAL residuais, zero corrigíveis pelo gate; registros comparados iguais à publicação #8, não certificação de segurança.
- [PR #17](https://github.com/serjaoberrantero1986/artdecor3d/pull/17) de promoção aberto (head `e7fbf4dd5a2d274faca5699b89a1636daace6191`), somente manifesto revision/digest; [CI #104](https://github.com/serjaoberrantero1986/artdecor3d/actions/runs/51154034037) concluído com sucesso. Não integrado. Produção aprovada segue M03. Nenhuma autorização de implantação M04 foi concedida neste pedido documental.

## Próxima ação autorizável

M04 **parcialmente executado**: solicitar autorização expressa para promover PR #17, revisão e digest acima, condicionada a reconferência do PR, CI #104, riscos residuais e proteções. Se o estado vivo mudou, reconciliar com GitHub e titular antes de agir. Após merge autorizado, acionar CD/obter evidências Termius, confirmar digest/réplicas/rotas/segurança/backups/timer e registrar encerramento. Somente depois, apresentar botão para autorizar M05 (carrinho, checkout e pedidos). Não iniciar M05 nem encerrar M04 com base apenas na imagem publicada.

## Arquivos de referência e atualização

- [Histórico completo na branch de continuidade](https://github.com/serjaoberrantero1986/artdecor3d/blob/test/q05-2-laboratorio-v0.8.6/docs/CONTINUIDADE-PROJETO.md), [snapshot M03](https://github.com/serjaoberrantero1986/artdecor3d/blob/e00a0582f0dbb7888e526e225d5f220a9cefed8e/docs/CONTINUIDADE-PROJETO.md).
- [Módulo 04: escopo e critérios](https://github.com/serjaoberrantero1986/artdecor3d/blob/deploy/oracle-v0.8.6/docs/modulo-04-estoque-producao.md).
- [Manifesto vigente](https://github.com/serjaoberrantero1986/artdecor3d/blob/deploy/oracle-approved/deploy/oracle-release.json).
- [Auditoria completa e checklist](https://github.com/serjaoberrantero1986/artdecor3d/blob/test/q05-2-laboratorio-v0.8.6/docs/auditoria-tecnica-funcional-roadmap.md).
- [Plano DR](https://github.com/serjaoberrantero1986/artdecor3d/blob/deploy/oracle-v0.8.6/docs/recuperacao-de-desastres.md).

A cada encerramento, atualizar este checkpoint e o status do plano na main (documentação somente) e registrar o histórico detalhado na branch de continuidade; links vivos e commits exatos. Acrescentar novo registro sem apagar evidências anteriores. Não promover imagem só por atualizar documentação. Verificar CI documental da main separadamente; o código histórico da main não é a versão implantada.
