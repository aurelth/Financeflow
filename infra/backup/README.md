# Backup do FinanceFlow

Roda na VPS todo dia às 03:30 (Brasília), pelo cron do usuário `deploy`.

| O quê | Na VPS (7 dias) | Backblaze B2 (30 diários + 12 mensais) |
|---|---|---|
| Banco (`pg_dump`) | sim | sim |
| Anexos e fotos de perfil | sim | sim |
| Configuração (`.env`, `appsettings`, compose) | não | sim |

- A cópia externa é criptografada na VPS pelo [restic](https://restic.net) antes de sair. A senha fica em `backup.env` na VPS e no gerenciador de senhas. **Sem a senha, a cópia externa não abre.**
- O Better Stack avisa se o backup falhar ou se não rodar.
- Aos domingos o script confere o repositório. No dia 1º ele baixa a cópia externa e restaura num banco temporário.

## Arquivos

- `backup.sh`: o backup diário.
- `configurar.sh`: pede as chaves do B2 e a URL do heartbeat. Roda uma vez.
- `testar-restauracao.sh`: prova que a cópia externa restaura. Não altera a produção.

Na VPS os scripts ficam em `~/backup-financeflow/scripts`, e os backups dos últimos dias em `~/backup-financeflow/diarios`.

## Rodar à mão

```bash
bash ~/backup-financeflow/scripts/backup.sh
bash ~/backup-financeflow/scripts/testar-restauracao.sh
```

## Restaurar o banco de produção

Isto substitui o banco atual. O estado atual é guardado antes, em `financeflow_antes`.

```bash
cd /home/deploy/financeflow
docker compose stop api workers
docker exec financeflow-postgres psql -U financeflow -d postgres -c 'ALTER DATABASE financeflow RENAME TO financeflow_antes'
docker exec financeflow-postgres createdb -U financeflow -T template0 financeflow
docker exec -i financeflow-postgres pg_restore -U financeflow -d financeflow --exit-on-error --no-owner \
  < ~/backup-financeflow/diarios/banco-AAAA-MM-DD.dump
docker compose start api workers
```

## Recuperar tudo numa VPS nova

Com a senha dos backups e uma chave do B2, recrie o `backup.env` (`RESTIC_REPOSITORY`, `RESTIC_PASSWORD`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) e baixe a última cópia:

```bash
mkdir -p ~/recuperado
docker run --rm --env-file backup.env -v ~/recuperado:/saida restic/restic:0.20.0 restore latest --target /saida
```

Em `~/recuperado/dados` ficam `banco/banco.dump`, `anexos`, `avatares` e `configuracao`. Devolva a configuração para `/home/deploy/financeflow`, os anexos para o volume `financeflow_api_storage`, os avatares para `/var/www/financeflow/uploads/avatars`, suba o `postgres` e restaure o banco como acima.
