#!/usr/bin/env bash
# Backup diário do FinanceFlow. Roda na VPS pelo cron do usuário deploy; ver README.md.
#
#   1. pg_dump do banco, conferido depois de gerado
#   2. pacote com os anexos dos lançamentos e as fotos de perfil
#   3. cópia criptografada fora da VPS (restic + Backblaze B2), que inclui também a configuração
#   4. aviso ao Better Stack: sucesso ou falha
#
# Qualquer erro interrompe o script e vira alerta. Se ele nem rodar, o Better Stack avisa pela ausência.
set -Eeuo pipefail
umask 077

APP=/home/deploy/financeflow
BASE=${BACKUP_DIR:-$HOME/backup-financeflow}
AVATARES=/var/www/financeflow/uploads/avatars
CONFIG="$BASE/backup.env"
DIAS_NA_VPS=7
LIMITE=${BACKUP_LIMITE:-30m}
RESTIC_IMAGEM=restic/restic:0.20.0
AQUI=$(cd "$(dirname "$0")" && pwd)

mkdir -p "$BASE/diarios" "$BASE/ultimo"
DIA=$(date +%F)

config() { [ -f "$CONFIG" ] && sed -n "s/^$1=//p" "$CONFIG" || true; }

avisar() {
  local codigo=$?
  local url
  url=$(config HEARTBEAT_URL)
  rm -f "$BASE"/diarios/*.parcial
  [ "$codigo" -eq 0 ] && echo "[$(date '+%F %T')] BACKUP CONCLUÍDO" || echo "[$(date '+%F %T')] BACKUP FALHOU (código $codigo)"
  # Só o código de saída vai para fora: a saída do script poderia citar dados
  [ -z "$url" ] || curl -fsS -m 20 --retry 3 -o /dev/null "$url/$codigo" || echo "Aviso ao Better Stack não enviado"
}
trap avisar EXIT

exec 9> "$BASE/.trava"
flock -n 9 || { echo "Outro backup está em andamento"; exit 1; }

echo "[$(date '+%F %T')] Banco"
BANCO="$BASE/diarios/banco-$DIA.dump"
docker exec financeflow-postgres pg_dump -U financeflow -d financeflow --format=custom > "$BANCO.parcial"
# Lê o arquivo inteiro de volta: um dump cortado ou corrompido falha aqui
docker exec -i financeflow-postgres pg_restore --file=/dev/null < "$BANCO.parcial"
TABELAS=$(docker exec -i financeflow-postgres pg_restore --list < "$BANCO.parcial" | grep -c 'TABLE DATA')
[ "$TABELAS" -ge 20 ] || { echo "O dump tem só $TABELAS tabelas"; exit 1; }
mv "$BANCO.parcial" "$BANCO"

echo "[$(date '+%F %T')] Anexos e fotos"
ARQUIVOS="$BASE/diarios/arquivos-$DIA.tar.gz"
docker run --rm -v financeflow_api_storage:/dados/anexos:ro -v "$AVATARES:/dados/avatares:ro" \
  --entrypoint tar "$RESTIC_IMAGEM" -czf - -C /dados anexos avatares > "$ARQUIVOS.parcial"
tar -tzf "$ARQUIVOS.parcial" > /dev/null
mv "$ARQUIVOS.parcial" "$ARQUIVOS"

find "$BASE/diarios" -type f -mtime +"$((DIAS_NA_VPS - 1))" -delete
cp "$BANCO" "$BASE/ultimo/banco.dump"

if [ ! -f "$CONFIG" ]; then
  echo "ATENÇÃO: sem $CONFIG, o backup ficou só na VPS"
  exit 0
fi
[ -n "$(config RESTIC_REPOSITORY)" ] || { echo "RESTIC_REPOSITORY não está em $CONFIG"; exit 1; }

restic() {
  # Sem limite, o restic insiste por muito tempo quando o B2 está fora do ar
  timeout "$LIMITE" docker run --rm --env-file "$CONFIG" --hostname financeflow-vps \
    -v financeflow_restic_cache:/root/.cache/restic \
    -v "$BASE/ultimo:/dados/banco:ro" \
    -v financeflow_api_storage:/dados/anexos:ro \
    -v "$AVATARES:/dados/avatares:ro" \
    -v "$APP:/dados/configuracao:ro" \
    "$RESTIC_IMAGEM" --retry-lock 5m "$@"
}

echo "[$(date '+%F %T')] Cópia criptografada fora da VPS"
restic backup --quiet /dados
restic forget --quiet --keep-daily 30 --keep-monthly 12 --prune

# Domingo: confere a estrutura do repositório e uma amostra do conteúdo
[ "$(date +%u)" -ne 7 ] || restic check --quiet --read-data-subset=10%

# Dia 1º: baixa a cópia externa e restaura de verdade num banco temporário
[ "$(date +%d)" -ne 01 ] || bash "$AQUI/testar-restauracao.sh"
