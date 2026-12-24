#!/usr/bin/env bash
# Configura a cópia externa (Backblaze B2) e o alerta (Better Stack). Roda uma vez, na VPS.
# As chaves são digitadas aqui e ficam só em backup.env (leitura só do dono); nada vai para o histórico do terminal.
set -Eeuo pipefail
umask 077

BASE=${BACKUP_DIR:-$HOME/backup-financeflow}
CONFIG="$BASE/backup.env"
RESTIC_IMAGEM=restic/restic:0.20.0
mkdir -p "$BASE"

[ ! -f "$CONFIG" ] || { echo "$CONFIG já existe. Não sobrescrevo: ele guarda a senha que abre os backups."; exit 1; }

read -rp  "Endpoint do bucket (ex.: s3.us-east-005.backblazeb2.com): " endpoint
read -rp  "Nome do bucket: " bucket
read -rp  "keyID: " key_id
read -rsp "applicationKey (não aparece ao colar): " key; echo
read -rsp "URL do heartbeat do Better Stack (não aparece ao colar): " heartbeat; echo

endpoint=${endpoint#https://}
for valor in "$endpoint" "$bucket" "$key_id" "$key" "$heartbeat"; do
  [[ -n "$valor" && "$valor" != *[[:space:]]* ]] || { echo "Algum campo ficou vazio ou com espaço. Rode de novo."; exit 1; }
done
[[ "$heartbeat" == https://* ]] || { echo "A URL do heartbeat precisa começar com https://"; exit 1; }

senha=$(openssl rand -base64 33 | tr '+/' '-_')
cat > "$CONFIG.novo" <<FIM
RESTIC_REPOSITORY=s3:${RESTIC_ESQUEMA:-https}://$endpoint/$bucket
RESTIC_PASSWORD=$senha
AWS_ACCESS_KEY_ID=$key_id
AWS_SECRET_ACCESS_KEY=$key
HEARTBEAT_URL=${heartbeat%/}
FIM

echo "Criando o repositório criptografado..."
if ! docker run --rm --env-file "$CONFIG.novo" "$RESTIC_IMAGEM" init; then
  rm -f "$CONFIG.novo"
  echo "Não foi possível criar o repositório. Confira endpoint, bucket e chave e rode de novo."
  exit 1
fi
mv "$CONFIG.novo" "$CONFIG"

echo
echo "SENHA DOS BACKUPS (guarde agora no seu gerenciador de senhas):"
echo
echo "    $senha"
echo
echo "Sem ela a cópia externa não abre, nem por você nem pelo Backblaze. Não cole essa senha em conversas."
