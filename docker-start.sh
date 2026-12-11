#!/bin/sh
set -e

echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"
echo "==> DATABASE_URL set: $([ -n "$DATABASE_URL" ] && echo YES || echo NO)"

# Default APP_KEY if not set
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

# Write a .env file so Laravel reads env vars correctly
# This ensures DATABASE_URL is picked up before config:clear
ENV_FILE="/var/www/.env"

cat > "$ENV_FILE" << EOF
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

MAIL_MAILER=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=${MAIL_USERNAME:-hunnengnim@gmail.com}
MAIL_PASSWORD=${MAIL_PASSWORD:-finkaeqlsfxiomlk}
MAIL_ENCRYPTION=tls
MAIL_FROM_ADDRESS=${MAIL_FROM_ADDRESS:-hunnengnim@gmail.com}
MAIL_FROM_NAME="Fashion Store"

SANCTUM_STATEFUL_DOMAINS=fashion-store-558a.onrender.com
FRONTEND_URL=${APP_URL:-https://fashion-store-558a.onrender.com}
CORS_ALLOWED_ORIGINS=*

DEFAULT_CURRENCY=USD
SECONDARY_CURRENCY=KHR
USD_TO_KHR_RATE=4100
SHIPPING_FALLBACK_RATE=2.00

GOOGLE_CLIENT_ID=${GOOGLE_CLIENT_ID:-412750580225-apke00777tp5t6g2e3q1f8223jevkfeq.apps.googleusercontent.com}

TELEGRAM_BOT_TOKEN=${TELEGRAM_BOT_TOKEN:-8914044934:AAHYn5I5loQlw7L0CQv-TNbU5I8GdIkq2w8}
TELEGRAM_CHAT_ID=${TELEGRAM_CHAT_ID:-8039165243}
TELEGRAM_BOT_USERNAME=${TELEGRAM_BOT_USERNAME:-ClothingOnlineShop_bot}
EOF

# Database — PostgreSQL if DATABASE_URL is set, else SQLite
if [ -n "$DATABASE_URL" ]; then
  # Ensure sslmode=require is in the URL for Render PostgreSQL
  if echo "$DATABASE_URL" | grep -q "sslmode="; then
    PG_URL="$DATABASE_URL"
  else
    PG_URL="${DATABASE_URL}?sslmode=require"
  fi
  echo "DB_CONNECTION=pgsql" >> "$ENV_FILE"
  echo "DATABASE_URL=${PG_URL}" >> "$ENV_FILE"
  echo "DB_SSLMODE=require" >> "$ENV_FILE"
  echo "==> Using PostgreSQL with SSL"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  echo "DB_CONNECTION=sqlite" >> "$ENV_FILE"
  echo "DB_DATABASE=/var/www/database/database.sqlite" >> "$ENV_FILE"
  echo "==> Using SQLite (no DATABASE_URL found)"
fi

# Now clear cached config (reads the new .env)
php artisan config:clear
php artisan cache:clear
php artisan route:clear
php artisan view:clear

# Verify which DB is being used
php artisan tinker --execute "echo config('database.default');" 2>/dev/null || true

# Storage symlink
php artisan storage:link || true

# Run migrations
echo "==> Running migrations..."
php artisan migrate --force || true

# Seed — run individually with error details
echo "==> Seeding roles..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force 2>&1 || true
echo "==> Seeding admin user..."
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || true
echo "==> Running all seeders..."
php artisan db:seed --force 2>&1 || true

# Verify admin user exists
php artisan tinker --execute "echo 'Admin exists: ' . (App\Models\User::where('email','adminstore@clothingshop.com')->exists() ? 'YES' : 'NO');" 2>/dev/null || true

echo "==> Starting server on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
