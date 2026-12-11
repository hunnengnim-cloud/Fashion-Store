#!/bin/sh
echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"

# Default APP_KEY
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

# Parse DATABASE_URL into components
# Format: postgres://USER:PASS@HOST:PORT/DBNAME
if [ -n "$DATABASE_URL" ]; then
  echo "==> Parsing DATABASE_URL..."
  # Remove protocol
  NOSCHEME=$(echo "$DATABASE_URL" | sed 's|^postgres://||' | sed 's|^postgresql://||')
  # Split user:pass and host:port/db
  USERINFO=$(echo "$NOSCHEME" | cut -d'@' -f1)
  HOSTINFO=$(echo "$NOSCHEME" | cut -d'@' -f2)
  # Parse user and password
  PG_USER=$(echo "$USERINFO" | cut -d':' -f1)
  PG_PASS=$(echo "$USERINFO" | cut -d':' -f2-)
  # Parse host, port, dbname
  PG_HOST=$(echo "$HOSTINFO" | cut -d'/' -f1 | cut -d':' -f1)
  PG_PORT_RAW=$(echo "$HOSTINFO" | cut -d'/' -f1 | cut -d':' -f2)
  PG_DB=$(echo "$HOSTINFO" | cut -d'/' -f2 | cut -d'?' -f1)
  # Default port
  if [ -z "$PG_PORT_RAW" ] || [ "$PG_PORT_RAW" = "$PG_HOST" ]; then
    PG_PORT=5432
  else
    PG_PORT=$PG_PORT_RAW
  fi
  echo "==> DB Host: $PG_HOST"
  echo "==> DB Port: $PG_PORT"
  echo "==> DB Name: $PG_DB"
  echo "==> DB User: $PG_USER"
  USE_PGSQL=1
else
  echo "==> No DATABASE_URL — using SQLite"
  USE_PGSQL=0
fi

# Write .env file
cat > /var/www/.env << ENVEOF
APP_NAME="Fashion Store"
APP_ENV=production
APP_KEY=${APP_KEY}
APP_DEBUG=false
APP_URL=${APP_URL:-https://fashion-store1234.onrender.com}
LOG_CHANNEL=stderr
LOG_LEVEL=error
SESSION_DRIVER=file
SESSION_LIFETIME=120
CACHE_STORE=file
QUEUE_CONNECTION=sync
FILESYSTEM_DISK=local
CORS_ALLOWED_ORIGINS=*
DEFAULT_CURRENCY=USD
SECONDARY_CURRENCY=KHR
USD_TO_KHR_RATE=4100
BCRYPT_ROUNDS=12
FRONTEND_URL=${APP_URL:-https://fashion-store1234.onrender.com}
SANCTUM_STATEFUL_DOMAINS=fashion-store1234.onrender.com
GOOGLE_CLIENT_ID=${GOOGLE_CLIENT_ID:-412750580225-apke00777tp5t6g2e3q1f8223jevkfeq.apps.googleusercontent.com}
TELEGRAM_BOT_TOKEN=${TELEGRAM_BOT_TOKEN:-8914044934:AAHYn5I5loQlw7L0CQv-TNbU5I8GdIkq2w8}
TELEGRAM_CHAT_ID=${TELEGRAM_CHAT_ID:-8039165243}
MAIL_MAILER=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_ENCRYPTION=tls
MAIL_USERNAME=${MAIL_USERNAME:-hunnengnim@gmail.com}
MAIL_PASSWORD=${MAIL_PASSWORD:-finkaeqlsfxiomlk}
MAIL_FROM_ADDRESS=${MAIL_FROM_ADDRESS:-hunnengnim@gmail.com}
MAIL_FROM_NAME="Fashion Store"
ENVEOF

# Append database config
if [ "$USE_PGSQL" = "1" ]; then
  cat >> /var/www/.env << DBEOF
DB_CONNECTION=pgsql
DB_HOST=${PG_HOST}
DB_PORT=${PG_PORT}
DB_DATABASE=${PG_DB}
DB_USERNAME=${PG_USER}
DB_PASSWORD=${PG_PASS}
DB_SSLMODE=require
DBEOF
  echo "==> PostgreSQL config written to .env"
  echo "==> DB_HOST=${PG_HOST}"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  cat >> /var/www/.env << DBEOF
DB_CONNECTION=sqlite
DB_DATABASE=/var/www/database/database.sqlite
DBEOF
  echo "==> SQLite config written to .env"
fi

# Verify .env DB section
echo "==> .env DB config:"
grep "^DB_" /var/www/.env | grep -v "PASSWORD"

# Clear Laravel config cache
php artisan config:clear 2>&1 || true
php artisan cache:clear 2>&1 || true
php artisan route:clear 2>&1 || true
php artisan view:clear 2>&1 || true

php artisan storage:link 2>&1 || true

echo "==> Running migrations..."
php artisan migrate --force 2>&1 || true

echo "==> Seeding..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force 2>&1 || true
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || true

echo "==> Starting on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
