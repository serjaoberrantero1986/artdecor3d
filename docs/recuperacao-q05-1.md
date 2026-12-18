# Q05.1 — Laboratório de recuperação e falhas (v0.8.6)

Referência: `c124182b98a555ea079a77bc3ca4ca929bf77121`; Q05/P1 no roadmap, plano DR nas seções 4–6 e 11–14. Os scripts originais em deploy/ permanecem intactos. Nenhum segredo, backup, volume, endpoint, credencial ou banco real é utilizado. O laboratório CI roda em contêiner descartável sem rede (somente loopback), sem socket Docker do host, sem bind mounts, sem credenciais, sem portas, com limites de recursos; dependências são instaladas na imagem de laboratório a partir de repositórios públicos durante build, não no host de produção. O daemon do runner é explicitamente local. O contexto de build contém somente arquivos necessários, sem .git/.env. Chaves AGE efêmeras geradas no laboratório são fictícias e nunca impressas ou armazenadas como artefato. O workflow tem contents: read; não usa GHCR, secrets ou publicação. Não executar os scripts operacionais fora do laboratório.

| Área/caso | Resultado obrigatório | Método |
|---|---|---|
| Backup: stack, volume, identidade, contêiner ausente | abortar antes do dump | script original + Docker simulado |
| Dump parcial/vazio, TOC e leitura falhos | não publicar diretório nem remover cópia antiga; limpar temporário | original + simulação |
| Backup válido/trava/retenção | checksums válidos; exclusão limitada a backups antigos; lock impede execução | original + filesystem real isolado |
| Restore: checksum, imagem ausente, readiness, restore e estrutura | rejeitar, limpar contêiner simulado, sem marcador falso | original + simulação |
| R2: checksum local, recipient, capacidade, upload, checksum remoto, listagem, data antiga | bloquear retenção/marcador | original + Rclone simulado e AGE real |
| R2 válido | ciphertext estável, checksum, retenção limitada, marcador diário | original + filesystem/AGE real |
| CD: guard/rede, manifesto/digest, CI, schema/migrador | não puxar/atualizar candidato inválido | original + respostas sintéticas |
| CD: imagem anterior doente, pull, arquitetura, revisão, origem, root | bloquear antes de backup/update | original + Docker simulado |
| CD: backup local/R2 falha | não registrar pending nem atualizar | original + falhas simuladas |
| CD: pending/failed/lock/drift | bloquear sem alterar estado | original + filesystem real isolado |
| CD: versão igual e sucesso | no-op / backup antes do update e promoção current | original + simulação |
| CD: falha nativa/update/probe/HTTP/guard e rollback falho | failed registrado, versão anterior validada ou pending preservado para intervenção | original + simulação |
| Resgate independente sintético | excluir fonte e cópia local, abrir ciphertext, executar validadores Python exatos do manual, restaurar 12 SQLs, catálogo e ACL | AGE/PG reais; bucket simulado |
| Chave errada, ciphertext alterado, tar com traversal/link/duplicata, manifesto inválido, dump inválido | rejeição | AGE/PG reais e validadores do manual |
| Restore com conflito | transação revertida, sem tabelas parciais | PG real |

## Limites e achados de auditoria

- O recovery-test existente exige a cópia local e um TTY; ensaio independente usa os trechos de validação do manual, não comprova o R2 real nem executa o prompt interativo com chave real. AGE autentica integridade do ciphertext, não autoria. O token de rotina pode apagar objetos. Retenção do R2 é simulada; política/custo real não medidos.
- Backup original usa sha256sum -c sem restringir os nomes no manifesto local; o manual independente faz validação estrita. Validar origem dos arquivos, symlinks e metadados em futura revisão autorizada; não apontar o restore-test a arquivos não confiáveis.
- restore-test original valida estruturalmente >=12 migrações e ACL SELECT, mas as contagens de produtos/admin são exibidas, não obrigatórias no predicado; endurecimento futuro. A limpeza ignora falha do docker stop no trap. Não confundir teste estrutural com funcional. O laboratório exige limpeza do estado simulado e testa o restore real com quatro produtos e um admin fictício.
- CD valida CI aprovado para a revisão, digest e labels; não verifica criptograficamente autoria/atestado da imagem nem revalida a tag no registro. Em falha de rollback mantém pending; revisão manual obrigatória. Não remove pending/failed em produção. Guardas não são uma auditoria completa da infraestrutura.
- O teste real PostgreSQL executa os 12 SQLs e ACL de leitura de catálogo sintética, não todos os GRANTs do migrador nem valida aplicação restaurada; as integrações normais validam o migrador. Fonte e destino são bancos descartáveis no mesmo cluster isolado; não é reconstrução de nova instância. RTO/RPO não medidos.
- O script oracle-rollback-isolated.sh recebe validação de sintaxe, não execução; Docker/Swarm, GitHub, R2 e chamadas de rede são simulados no laboratório. Cenários não cobertos: SIGKILL/timeout real, falha de fsync/rename, cleanup com erro persistente do daemon, ataque a metadados/manifesto local, timer/systemd real, rollback nativo real em laboratório novo e autenticação funcional da app restaurada. A próxima Q05.2 depende de autorização e ambiente independente protegido.
- Não promover produção nem disparar workflow de publicação. Alterações em qa/q05, docs e ci.yml não estão nos filtros atuais de publicação ARM64 (rever antes de qualquer merge autorizado). A aprovação do CI não comprova recuperação de dados reais.
