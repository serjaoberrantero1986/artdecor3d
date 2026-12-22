# Módulo 03 — Produtos, custos e precificação

Autorização do responsável em 22/12/2026. Base em produção: módulo 02, revisão 42f516f166daf487d3ec56898fd527ffafe43d27. Referência do roadmap vigente: [checkpoint](https://github.com/serjaoberrantero1986/artdecor3d/blob/924b937bc353329bd339b19cd0243f3faa7aa64d/docs/CONTINUIDADE-PROJETO.md).

## Escopo de entrega
- Reutiliza cadastro/edição, dimensões, disponibilidade, fichas técnicas versionadas, custo manual por peça/lote, perdas, despesas, taxas, margem, preço de equilíbrio, preço sugerido, histórico e simulação de desconto existentes. Atalho de ficha técnica no cadastro e filtro de produto no estoque. Na ficha, quantidade representa peças aproveitáveis; no modo manual por lote, perdas são descontadas da produção bruta.
- Rentabilidade sem ficha técnica: usa a precificação manual salva válida, identifica origem e não presume atualização automática de insumos. Se houver ficha, exige insumos/custos atuais válidos; não mascara dados faltantes com custo manual antigo. Preço publicado prevalece na análise, quando disponível. Sem preço/custo válido, pendente.
- Limite uniforme de preços em centavos nos três modos, com BigInt até o arredondamento; rejeitar preços de equilíbrio, sugeridos ou informados acima de R$ 99.999.999,99 e totais fora do limite seguro. O limite é proteção técnica, não sugestão comercial. Nenhuma revisão automática de histórico.
- Exibir preço interno e publicado separadamente, avisar alterações não salvas, confirmar gravação interna, manter publicação explícita no módulo Fotos e publicação; validação de preço antes de publicar. Nenhuma alteração automática de preço público.
- Regressões unitárias de limites e origem de custo; integração sintética de lote/perdas, histórico, concorrência, preço interno, publicação explícita e preço desatualizado rejeitado; manter testes existentes de ficha, rentabilidade, produção e checkout.
- Não preencher dados reais: titular deverá informar seus custos de compra, rendimento, perdas, mão de obra, taxas e margem, e validar publicação. Não declarar H01 (homologação real) concluída sem evidência do titular. Módulo 04 permanece responsável pela evolução de estoque e produção. Não é apuração fiscal ou lucro contábil.
- Sem mudança de schema, migrador, dependências runtime ou ACLs. Manter ALLOW_CHECKOUT ausente/false, ALLOW_REGISTRATION=false, bloqueios PUB-01, noindex, HTTPS, autenticação administrativa, backups, demais serviços. Q05 adiada. Nenhuma contratação ou exclusão de dados reais.

## Promoção
PR de desenvolvimento, CI aprovados, publicação ARM64 e verificação de Trivy; revisão/digest exatos, PR de manifesto separado, aprovação explícita antes de promover e verificar via Termius. Avaliação dos dados reais pelo responsável no site, sem teste de escrita em produção pelo assistente.
