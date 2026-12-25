#!/usr/bin/env bash
# Prova que o backup serve: baixa a última cópia externa, restaura num banco temporário e compara com a produção.
# Não toca no banco de produção (só lê) e apaga o banco temporário no fim.
set -Eeuo pipefail
umask 077

BASE=${BACKUP_DIR:-$HOME/backup-financeflow}
CONFIG="$BASE/backup.env"
RESTIC_IMAGEM=restic/restic:0.20.0
TEMPORARIO=financeflow_teste_restauracao

limpar() {
  docker exec financeflow-postgres dropdb -U financeflow --if-exists "$TEMPORARIO" > /dev/null 2>&1 || true
}
trap limpar EXIT
limpar

sql() { docker exec financeflow-postgres psql -U financeflow -d "$1" -v ON_ERROR_STOP=1 -Atc "$2"; }

echo "Baixando a última cópia externa e restaurando num banco temporário..."
docker exec financeflow-postgres createdb -U financeflow -T template0 "$TEMPORARIO"
docker run --rm --env-file "$CONFIG" "$RESTIC_IMAGEM" --quiet dump latest /dados/banco/banco.dump \
  | docker exec -i financeflow-postgres pg_restore -U financeflow -d "$TEMPORARIO" --exit-on-error --no-owner

TABELAS=$(sql "$TEMPORARIO" "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")
[ "$(wc -l <<< "$TABELAS")" -ge 20 ] || { echo "RESTAURAÇÃO FALHOU: faltam tabelas"; exit 1; }

printf '\n%-28s%12s%12s\n' Tabela Restaurado Produção
while read -r tabela; do
  printf '%-28s%12s%12s\n' "$tabela" \
    "$(sql "$TEMPORARIO" "SELECT count(*) FROM \"$tabela\"")" "$(sql financeflow "SELECT count(*) FROM \"$tabela\"")"
done <<< "$TABELAS"

[ "$(sql "$TEMPORARIO" 'SELECT count(*) FROM "Users"')" -gt 0 ] || { echo "RESTAURAÇÃO FALHOU: sem usuários"; exit 1; }
echo
echo "RESTAURAÇÃO TESTADA COM SUCESSO (diferenças pequenas são o que mudou desde o último backup)"
