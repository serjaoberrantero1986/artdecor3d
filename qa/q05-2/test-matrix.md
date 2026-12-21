# Matriz Q05.2 — 31 grupos de aceite

Todos os 31 grupos de aceite integral permanecem pendentes. A01–A05 têm evidência parcial de unidade (fixtures); F03 tem consulta inicial de Git. Os 36 testes locais não equivalem aos 31 grupos de integração.

| ID | Resultado obrigatório | Situação |
|---|---|---|
| A01 | Identidade real dos nós, clusters distintos e marca de laboratório | Parcial, fixture |
| A02 | Daemon local verificado; remoto rejeitado | Parcial, fixture |
| A03 | Referências de produção rejeitadas, sem conexão; firewall e rotas verificados | Parcial, fixture |
| A04 | Volume e serviço autorizados por ID; divergência aborta antes da escrita | Parcial, fixture |
| A05 | Credenciais desconhecidas rejeitadas sem exibir valores | Parcial, fixture |
| B01 | Dump, TOC, metadados e checksums válidos | Pendente |
| B02 | Interrupção de backup, fsync/rename falhos: preservar cópias válidas | Pendente |
| B03 | Envio S3 e hash independente conferido | Pendente |
| B04 | Reenvio idempotente, sem sobrescrita | Pendente |
| B05 | Falha de armazenamento impede retenção e atualização | Pendente |
| B06 | Retenção somente de objetos sintéticos elegíveis | Pendente |
| C01 | Origem perdida; restore sem origem nem cópia local | Pendente |
| C02 | AGE sintético correto decifra | Pendente |
| C03 | Chave sintética incorreta rejeitada | Pendente |
| C04 | Ciphertext adulterado rejeitado | Pendente |
| C05 | Tar/manifesto/metadados inválidos, links e duplicatas rejeitados | Pendente |
| C06 | Restore conflitante reverte transação integral | Pendente |
| D01 | Novo cluster PG, 12 migrações e estrutura esperada | Pendente |
| D02 | Registros e valores idênticos às fixtures | Pendente |
| D03 | ACLs e roles de menor privilégio, sem administração pela app | Pendente |
| D04 | Login/logout e cadastro desativado | Pendente |
| D05 | Loja, catálogo, estoque e pedidos sintéticos funcionais | Pendente |
| D06 | Gestão, permissões e isolamento funcionais | Pendente |
| E01 | Atualização válida: backup prévio e digest/revisão conferidos | Pendente |
| E02 | Imagem defeituosa: rollback nativo real, saúde restaurada | Pendente |
| E03 | Rollback falho: pending preservado, intervenção exigida | Pendente |
| E04 | SIGKILL/timeout: não repetir operação indevidamente | Pendente |
| E05 | Reinicialização e timers: persistência, sem concorrência | Pendente |
| F01 | Medir RTO/RPO reais do ensaio sintético | Pendente |
| F02 | Limpeza por ID, inclusive após falha persistente | Pendente |
| F03 | Manifesto idêntico no encerramento | Parcial, consulta inicial |
