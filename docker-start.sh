#!/bin/sh
echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"

# Default APP_KEY
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

# Parse DATABASE_URL into individual components
# Format: postgres://USER:PASS@HOST:PORT/DBNAME
USE_PGSQL=0
if [ -n "$DATABASE_URL" ]; then
  NOSCHEME=$(echo "$DATABASE_URL" | sed 's|^postgres://||' | sed 's|^postgresql://||')
  USERINFO=$(echo "$NOSCHEME" | cut -d'@' -f1)
  HOSTINFO=$(echo "$NOSCHEME" | cut -d'@' -f2)
  PG_USER=$(echo "$USERINFO" | cut -d':' -f1)
  PG_PASS=$(echo "$USERINFO" | cut -d':' -f2-)
  PG_HOST=$(echo "$HOSTINFO" | cut -d'/' -f1 | cut -d':' -f1)
  PG_PORT_TMP=$(echo "$HOSTINFO" | cut -d'/' -f1 | cut -d':' -f2)
  PG_DB=$(echo "$HOSTINFO" | cut -d'/' -f2 | cut -d'?' -f1)
  if [ -z "$PG_PORT_TMP" ] || [ "$PG_PORT_TMP" = "$PG_HOST" ]; then
    PG_PORT=5432
  else
    PG_PORT=$PG_PORT_TMP
  fi
  echo "==> PostgreSQL host=$PG_HOST port=$PG_PORT db=$PG_DB user=$PG_USER"
  USE_PGSQL=1
fi

# Write .env using printf only (no heredoc - avoids CRLF issues)
ENV=/var/www/.env
printf '' > $ENV

printf 'APP_NAME="Fashion Store"\n'          >> $ENV
printf 'APP_ENV=production\n'                >> $ENV
printf 'APP_KEY=%s\n' "$APP_KEY"             >> $ENV
printf 'APP_DEBUG=false\n'                   >> $ENV
printf 'APP_URL=%s\n' "${APP_URL:-https://fashion-store1234.onrender.com}" >> $ENV
printf 'LOG_CHANNEL=stderr\n'                >> $ENV
printf 'LOG_LEVEL=error\n'                   >> $ENV
printf 'SESSION_DRIVER=file\n'               >> $ENV
printf 'SESSION_LIFETIME=120\n'              >> $ENV
printf 'CACHE_STORE=file\n'                  >> $ENV
printf 'QUEUE_CONNECTION=sync\n'             >> $ENV
printf 'FILESYSTEM_DISK=local\n'             >> $ENV
printf 'CORS_ALLOWED_ORIGINS=*\n'            >> $ENV
printf 'DEFAULT_CURRENCY=USD\n'              >> $ENV
printf 'SECONDARY_CURRENCY=KHR\n'            >> $ENV
printf 'USD_TO_KHR_RATE=4100\n'              >> $ENV
printf 'BCRYPT_ROUNDS=12\n'                  >> $ENV
printf 'FRONTEND_URL=%s\n' "${APP_URL:-https://fashion-store1234.onrender.com}" >> $ENV
printf 'SANCTUM_STATEFUL_DOMAINS=fashion-store1234.onrender.com\n' >> $ENV
printf 'GOOGLE_CLIENT_ID=%s\n' "${GOOGLE_CLIENT_ID:-412750580225-apke00777tp5t6g2e3q1f8223jevkfeq.apps.googleusercontent.com}" >> $ENV
printf 'TELEGRAM_BOT_TOKEN=%s\n' "${TELEGRAM_BOT_TOKEN:-}" >> $ENV
printf 'TELEGRAM_CHAT_ID=%s\n' "${TELEGRAM_CHAT_ID:-}" >> $ENV
printf 'TELEGRAM_BOT_USERNAME=%s\n' "${TELEGRAM_BOT_USERNAME:-}" >> $ENV
printf 'MAIL_MAILER=smtp\n'                  >> $ENV
printf 'MAIL_HOST=smtp.gmail.com\n'          >> $ENV
printf 'MAIL_PORT=587\n'                     >> $ENV
printf 'MAIL_ENCRYPTION=tls\n'               >> $ENV
printf 'MAIL_USERNAME=%s\n' "${MAIL_USERNAME:-hunnengnim@gmail.com}" >> $ENV
printf 'MAIL_PASSWORD=%s\n' "${MAIL_PASSWORD:-finkaeqlsfxiomlk}" >> $ENV
printf 'MAIL_FROM_ADDRESS=%s\n' "${MAIL_FROM_ADDRESS:-hunnengnim@gmail.com}" >> $ENV
printf 'MAIL_FROM_NAME="Fashion Store"\n'    >> $ENV

if [ -z "${TELEGRAM_BOT_TOKEN:-}" ] || [ -z "${TELEGRAM_CHAT_ID:-}" ]; then
  echo "==> WARNING: Telegram order notifications require TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID."
fi

# Database
if [ "$USE_PGSQL" = "1" ]; then
  printf 'DB_CONNECTION=pgsql\n'      >> $ENV
  printf 'DB_HOST=%s\n' "$PG_HOST"   >> $ENV
  printf 'DB_PORT=%s\n' "$PG_PORT"   >> $ENV
  printf 'DB_DATABASE=%s\n' "$PG_DB" >> $ENV
  printf 'DB_USERNAME=%s\n' "$PG_USER" >> $ENV
  printf 'DB_PASSWORD=%s\n' "$PG_PASS" >> $ENV
  printf 'DB_SSLMODE=require\n'       >> $ENV
  echo "==> PostgreSQL .env written"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  printf 'DB_CONNECTION=sqlite\n'     >> $ENV
  printf 'DB_DATABASE=/var/www/database/database.sqlite\n' >> $ENV
  echo "==> SQLite .env written"
fi

echo "==> .env DB lines (no password):"
grep "^DB_" $ENV | grep -v "PASSWORD"

php artisan config:clear 2>&1 || true
php artisan cache:clear  2>&1 || true
php artisan route:clear  2>&1 || true
php artisan view:clear   2>&1 || true
php artisan storage:link 2>&1 || true

echo "==> Migrations..."
php artisan migrate --force || exit 1

echo "==> Seeding..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force 2>&1 || true
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || true

echo "==> Starting on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
