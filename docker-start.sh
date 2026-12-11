#!/bin/sh
set -e

echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"
echo "==> DATABASE_URL set: $([ -n "$DATABASE_URL" ] && echo YES || echo NO)"

# Default APP_KEY
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

ENV_FILE="/var/www/.env"

# Write minimal .env — only simple values, no special chars
cat > "$ENV_FILE" << ENVEOF
APP_NAME="Fashion Store"
APP_ENV=production
APP_DEBUG=false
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
ENVEOF

# Append runtime values using printf (safe with special chars)
printf 'APP_KEY=%s\n' "$APP_KEY" >> "$ENV_FILE"
printf 'APP_URL=%s\n' "${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
printf 'FRONTEND_URL=%s\n' "${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
printf 'SANCTUM_STATEFUL_DOMAINS=fashion-store-558a.onrender.com\n' >> "$ENV_FILE"
printf 'GOOGLE_CLIENT_ID=%s\n' "${GOOGLE_CLIENT_ID:-412750580225-apke00777tp5t6g2e3q1f8223jevkfeq.apps.googleusercontent.com}" >> "$ENV_FILE"
printf 'TELEGRAM_BOT_TOKEN=%s\n' "${TELEGRAM_BOT_TOKEN:-8914044934:AAHYn5I5loQlw7L0CQv-TNbU5I8GdIkq2w8}" >> "$ENV_FILE"
printf 'TELEGRAM_CHAT_ID=%s\n' "${TELEGRAM_CHAT_ID:-8039165243}" >> "$ENV_FILE"
printf 'MAIL_MAILER=smtp\n' >> "$ENV_FILE"
printf 'MAIL_HOST=smtp.gmail.com\n' >> "$ENV_FILE"
printf 'MAIL_PORT=587\n' >> "$ENV_FILE"
printf 'MAIL_ENCRYPTION=tls\n' >> "$ENV_FILE"
printf 'MAIL_USERNAME=%s\n' "${MAIL_USERNAME:-hunnengnim@gmail.com}" >> "$ENV_FILE"
printf 'MAIL_PASSWORD=%s\n' "${MAIL_PASSWORD:-finkaeqlsfxiomlk}" >> "$ENV_FILE"
printf 'MAIL_FROM_ADDRESS=%s\n' "${MAIL_FROM_ADDRESS:-hunnengnim@gmail.com}" >> "$ENV_FILE"

# Database: if DATABASE_URL is set, tell Laravel to use pgsql
# Laravel reads DATABASE_URL directly from environment via config/database.php
# The pgsql 'url' key => env('DATABASE_URL') handles all connection details
if [ -n "$DATABASE_URL" ]; then
  printf 'DB_CONNECTION=pgsql\n' >> "$ENV_FILE"
  printf 'DB_SSLMODE=require\n' >> "$ENV_FILE"
  # Pass DATABASE_URL as DB_URL which Laravel's pgsql config reads
  printf 'DB_URL=%s\n' "$DATABASE_URL" >> "$ENV_FILE"
  echo "==> Using PostgreSQL via DATABASE_URL"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  printf 'DB_CONNECTION=sqlite\n' >> "$ENV_FILE"
  printf 'DB_DATABASE=/var/www/database/database.sqlite\n' >> "$ENV_FILE"
  echo "==> Using SQLite (fallback)"
fi

echo "==> .env DB lines:"
grep "^DB_" "$ENV_FILE" | grep -v "PASSWORD\|URL" || true

# Clear cached config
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
