#!/bin/sh
set -e

echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"
echo "==> DATABASE_URL set: $([ -n "$DATABASE_URL" ] && echo YES || echo NO)"

# Default APP_KEY if not set
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

ENV_FILE="/var/www/.env"

# Write base .env without any database lines first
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
SHIPPING_FALLBACK_RATE=2.00
ENVEOF

# Append runtime values safely (no special chars in keys)
echo "APP_KEY=${APP_KEY}" >> "$ENV_FILE"
echo "APP_URL=${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
echo "FRONTEND_URL=${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
echo "SANCTUM_STATEFUL_DOMAINS=fashion-store-558a.onrender.com" >> "$ENV_FILE"
echo "MAIL_MAILER=smtp" >> "$ENV_FILE"
echo "MAIL_HOST=smtp.gmail.com" >> "$ENV_FILE"
echo "MAIL_PORT=587" >> "$ENV_FILE"
echo "MAIL_ENCRYPTION=tls" >> "$ENV_FILE"
echo "MAIL_USERNAME=${MAIL_USERNAME:-hunnengnim@gmail.com}" >> "$ENV_FILE"
echo "MAIL_PASSWORD=${MAIL_PASSWORD:-finkaeqlsfxiomlk}" >> "$ENV_FILE"
echo "MAIL_FROM_ADDRESS=${MAIL_FROM_ADDRESS:-hunnengnim@gmail.com}" >> "$ENV_FILE"
echo 'MAIL_FROM_NAME="Fashion Store"' >> "$ENV_FILE"
echo "GOOGLE_CLIENT_ID=${GOOGLE_CLIENT_ID:-412750580225-apke00777tp5t6g2e3q1f8223jevkfeq.apps.googleusercontent.com}" >> "$ENV_FILE"
echo "TELEGRAM_BOT_TOKEN=${TELEGRAM_BOT_TOKEN:-8914044934:AAHYn5I5loQlw7L0CQv-TNbU5I8GdIkq2w8}" >> "$ENV_FILE"
echo "TELEGRAM_CHAT_ID=${TELEGRAM_CHAT_ID:-8039165243}" >> "$ENV_FILE"
echo "TELEGRAM_BOT_USERNAME=${TELEGRAM_BOT_USERNAME:-ClothingOnlineShop_bot}" >> "$ENV_FILE"

# Database config
if [ -n "$DATABASE_URL" ]; then
  echo "DB_CONNECTION=pgsql" >> "$ENV_FILE"
  echo "DB_SSLMODE=require" >> "$ENV_FILE"
  # Write DATABASE_URL as a shell export instead — Laravel reads it via getenv()
  export DB_CONNECTION=pgsql
  export DB_SSLMODE=require
  echo "==> Using PostgreSQL with SSL"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  echo "DB_CONNECTION=sqlite" >> "$ENV_FILE"
  echo "DB_DATABASE=/var/www/database/database.sqlite" >> "$ENV_FILE"
  echo "==> Using SQLite (no DATABASE_URL found)"
fi

# Clear cached config (reads the new .env + environment variables)
php artisan config:clear
php artisan cache:clear
php artisan route:clear
php artisan view:clear

# Storage symlink
php artisan storage:link || true

# Run migrations
echo "==> Running migrations..."
php artisan migrate --force 2>&1 || true

# Seed
echo "==> Seeding roles..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force 2>&1 || true
echo "==> Seeding admin user..."
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || true
php artisan db:seed --force 2>&1 || true

echo "==> Starting server on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
