# Contratos propostos (não implementados)

- Backup: preservar lógica do original, substituir nomes/caminhos por configuração fechada do laboratório; validar inventário e arquivos regulares antes de checksums; testar falhas reais de I/O em VM descartável.
- S3: endpoint exclusivo, credenciais sintéticas, TLS com CA de teste, token de resgate somente leitura e retenção limitada ao bucket próprio; separar hash de upload do armazenamento.
- CD: API e registro locais, digest e revisão sintéticos verificáveis, baseline de laboratório e procedimento de inicialização revisado; nenhuma consulta à branch de promoção. Testar backup antes de update, rollback e pending/failed.
- Rollback: substituir imagem histórica fixa e verificações do serviço de produção por IDs inventariados do laboratório. Testar Swarm real apenas com autorização futura.
- Pré-condição de execução futura: coleta confiável de identidade do host/cluster, firewall, rotas, mounts, credenciais, manifesto local e prova de independência; vincular cada operação aos IDs autorizados e revalidar antes de escrita. O preflight atual valida somente fixtures e não serve como guard operacional.
