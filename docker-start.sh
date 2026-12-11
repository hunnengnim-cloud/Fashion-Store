#!/bin/sh
set -e

echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"
echo "==> DB_HOST: ${DB_HOST:-not set}"
echo "==> DATABASE_URL set: $([ -n "$DATABASE_URL" ] && echo YES || echo NO)"

# Default APP_KEY
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

# If DB_HOST is not set but DATABASE_URL is, parse it
if [ -z "$DB_HOST" ] && [ -n "$DATABASE_URL" ]; then
  DB_REST=$(echo "$DATABASE_URL" | sed 's|^postgresql://||' | sed 's|^postgres://||')
  DB_USERPASS=$(echo "$DB_REST" | cut -d@ -f1)
  DB_HOSTPATH=$(echo "$DB_REST" | cut -d@ -f2)
  export DB_USERNAME=$(echo "$DB_USERPASS" | cut -d: -f1)
  export DB_PASSWORD=$(echo "$DB_USERPASS" | cut -d: -f2-)
  export DB_HOST=$(echo "$DB_HOSTPATH" | cut -d/ -f1 | cut -d: -f1)
  export DB_PORT=$(echo "$DB_HOSTPATH" | cut -d/ -f1 | cut -d: -f2)
  export DB_DATABASE=$(echo "$DB_HOSTPATH" | cut -d/ -f2 | cut -d? -f1)
  if [ -z "$DB_PORT" ] || [ "$DB_PORT" = "$DB_HOST" ]; then
    export DB_PORT=5432
  fi
  echo "==> Parsed from DATABASE_URL: host=$DB_HOST db=$DB_DATABASE"
fi

# Write .env
cat > /var/www/.env << EOF
APP_NAME="Fashion Store"
APP_ENV=production
APP_KEY=${APP_KEY}
APP_DEBUG=false
APP_URL=${APP_URL:-https://fashion-store-558a.onrender.com}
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
SHIPPING_FALLBACK_RATE=2.00
BCRYPT_ROUNDS=12
FRONTEND_URL=${APP_URL:-https://fashion-store-558a.onrender.com}
SANCTUM_STATEFUL_DOMAINS=fashion-store-558a.onrender.com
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
EOF

# Append database config
if [ -n "$DB_HOST" ]; then
  cat >> /var/www/.env << EOF
DB_CONNECTION=pgsql
DB_HOST=${DB_HOST}
DB_PORT=${DB_PORT:-5432}
DB_DATABASE=${DB_DATABASE}
DB_USERNAME=${DB_USERNAME}
DB_PASSWORD=${DB_PASSWORD}
DB_SSLMODE=require
EOF
  echo "==> Using PostgreSQL: host=${DB_HOST} db=${DB_DATABASE}"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  cat >> /var/www/.env << EOF
DB_CONNECTION=sqlite
DB_DATABASE=/var/www/database/database.sqlite
EOF
  echo "==> Using SQLite (fallback)"
fi

echo "==> .env DB config:"
grep "^DB_" /var/www/.env | grep -v "PASSWORD" || true

# Clear cache
php artisan config:clear
php artisan cache:clear
php artisan route:clear
php artisan view:clear

php artisan storage:link || true

echo "==> Running migrations..."
php artisan migrate --force 2>&1 || true

echo "==> Seeding roles..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force 2>&1 || true
echo "==> Seeding admin..."
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || true

echo "==> Starting on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
