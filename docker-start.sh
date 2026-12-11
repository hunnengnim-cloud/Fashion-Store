#!/bin/sh

# Do NOT use set -e — we handle errors manually
echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"
echo "==> DATABASE_URL set: $([ -n "$DATABASE_URL" ] && echo YES || echo NO)"

# Default APP_KEY
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

ENV_FILE="/var/www/.env"

# Write .env — only simple values, no URLs with special chars
cat > "$ENV_FILE" << 'ENVEOF'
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
MAIL_MAILER=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_ENCRYPTION=tls
ENVEOF

# Append dynamic values safely
printf 'APP_KEY=%s\n' "$APP_KEY" >> "$ENV_FILE"
printf 'APP_URL=%s\n' "${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
printf 'FRONTEND_URL=%s\n' "${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
printf 'SANCTUM_STATEFUL_DOMAINS=fashion-store-558a.onrender.com\n' >> "$ENV_FILE"
printf 'GOOGLE_CLIENT_ID=%s\n' "${GOOGLE_CLIENT_ID:-412750580225-apke00777tp5t6g2e3q1f8223jevkfeq.apps.googleusercontent.com}" >> "$ENV_FILE"
printf 'TELEGRAM_BOT_TOKEN=%s\n' "${TELEGRAM_BOT_TOKEN:-8914044934:AAHYn5I5loQlw7L0CQv-TNbU5I8GdIkq2w8}" >> "$ENV_FILE"
printf 'TELEGRAM_CHAT_ID=%s\n' "${TELEGRAM_CHAT_ID:-8039165243}" >> "$ENV_FILE"
printf 'MAIL_USERNAME=%s\n' "${MAIL_USERNAME:-hunnengnim@gmail.com}" >> "$ENV_FILE"
printf 'MAIL_PASSWORD=%s\n' "${MAIL_PASSWORD:-finkaeqlsfxiomlk}" >> "$ENV_FILE"
printf 'MAIL_FROM_ADDRESS=%s\n' "${MAIL_FROM_ADDRESS:-hunnengnim@gmail.com}" >> "$ENV_FILE"
printf 'MAIL_FROM_NAME="Fashion Store"\n' >> "$ENV_FILE"

# Database: only write connection type, let DATABASE_URL stay as shell env
if [ -n "$DATABASE_URL" ]; then
  printf 'DB_CONNECTION=pgsql\n' >> "$ENV_FILE"
  printf 'DB_SSLMODE=require\n' >> "$ENV_FILE"
  echo "==> Using PostgreSQL"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  printf 'DB_CONNECTION=sqlite\n' >> "$ENV_FILE"
  printf 'DB_DATABASE=/var/www/database/database.sqlite\n' >> "$ENV_FILE"
  echo "==> Using SQLite"
fi

echo "==> Clearing config cache..."
php artisan config:clear 2>&1 || echo "config:clear failed (ok)"
php artisan cache:clear 2>&1 || echo "cache:clear failed (ok)"
php artisan route:clear 2>&1 || echo "route:clear failed (ok)"
php artisan view:clear 2>&1 || echo "view:clear failed (ok)"

echo "==> Storage link..."
php artisan storage:link 2>&1 || echo "storage:link already exists"

echo "==> Running migrations..."
php artisan migrate --force 2>&1 || echo "migrate had warnings (ok)"

echo "==> Seeding..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force 2>&1 || echo "RolesSeeder failed (ok)"
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || echo "AdminSeeder failed (ok)"

echo "==> Starting server on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
