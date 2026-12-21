# Portões de aprovação

1. Pacote inicial: testes locais aprovados; nenhuma escrita Git, gasto ou acesso operacional; revisar arquivos.
2. Guard operacional: autorização separada; implementar coleta confiável da identidade e inventário, bloqueio de rede e endpoints, verificação de credenciais, daemon e recursos; provar rejeições e impedir TOCTOU/revalidar antes de operações. Nenhum uso do preflight sintético como autorização real.
3. Provisionamento: autorização específica, preços finais, projeto independente, prazo, orçamento e plano de exclusão. Não provisionar agora. Sem aprovação, parar.
4. Ensaio integral: 31 grupos com evidências, IDs, tempos UTC, resultados e logs sem segredos. RPO alvo 24h, rollback 15 min e desastre 4–8h conforme runbook, não SLA. Medir ponto efetivamente recuperado e intervalo até aceite funcional.
5. Encerramento: destruir somente recursos inventariados, revogar tokens sintéticos, verificar ausência de resíduos e custos, comparar manifesto Git novamente. Não confirmar produção real sem autorização e inspeção específica.
