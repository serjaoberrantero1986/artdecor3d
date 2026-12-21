# Q05.2.2-B — complemento de CI sintético

Este ensaio é exclusivo da branch de laboratório. O job usa runner GitHub-hosted, token contents: read, checkout sem persistência de credenciais, imagem local sem publicação e contexto limitado a qa/q05-2 e db. O build precisa de imagens/pacotes públicos; a execução do ensaio não tem rede. Não executar em produção ou runner próprio.

## Evidências a confirmar no CI

- 36 testes iniciais e 21 testes da fase B.
- PostgreSQL 17.12: dois clusters sequenciais com dados e sockets privados em workspace efêmero; 12 migrações; quatro produtos e administrador fictício com senha inutilizável; ACL mínima de catálogo. Seed sem marcador rejeitado.
- Dump custom, TOC legível e SHA-256; AGE com duas identidades geradas no teste. Somente ciphertext preservado para o resgate (além de expectativas de comparação); origem descartável e dump em claro removidos.
- Chave errada e ciphertext truncado rejeitados; decriptação válida e hash igual; restauração transacional no cluster novo, comparação de dados e ACL; escrita não autorizada e restore conflitante rejeitados.
- Remoção do workspace, chaves sintéticas, contêiner e imagem local; nenhum upload de artefato nem imagem.

Antes do push: 57 testes Python locais aprovados; bash -n do roteiro aprovado. A execução PostgreSQL/AGE depende do CI; consultar o resultado e os logs correspondentes ao SHA do checkpoint.

Não é um ensaio de três VMs, S3, Swarm, firewall de produção ou migração funcional da aplicação. A role q052_app é NOLOGIN e a ACL é apenas a do catálogo. A role de inicialização do cluster é superusuária exclusivamente dentro do contêiner descartável, com autenticação trust limitada ao socket privado e sem TCP. Nenhum mecanismo operacional de produção está habilitado. O uso do mesmo contêiner não demonstra independência física do armazenamento. Os 31 grupos de aceite integral não estão aprovados por este teste.

Não provisionar, publicar, implantar ou avançar sem autorização específica.
