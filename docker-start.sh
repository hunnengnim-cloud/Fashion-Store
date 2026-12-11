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

# Parse DATABASE_URL into components if set
# Format: postgresql://USER:PASS@HOST:PORT/DBNAME
if [ -n "$DATABASE_URL" ]; then
  # Strip protocol
  DB_REST=$(echo "$DATABASE_URL" | sed 's|^postgresql://||' | sed 's|^postgres://||')
  # Extract user:pass
  DB_USERPASS=$(echo "$DB_REST" | cut -d@ -f1)
  DB_HOSTPATH=$(echo "$DB_REST" | cut -d@ -f2)
  # Parse user and password
  PG_USER=$(echo "$DB_USERPASS" | cut -d: -f1)
  PG_PASS=$(echo "$DB_USERPASS" | cut -d: -f2-)
  # Parse host:port/dbname
  PG_HOSTPORT=$(echo "$DB_HOSTPATH" | cut -d/ -f1)
  PG_DBNAME=$(echo "$DB_HOSTPATH" | cut -d/ -f2 | cut -d? -f1)
  PG_HOST=$(echo "$PG_HOSTPORT" | cut -d: -f1)
  PG_PORT=$(echo "$PG_HOSTPORT" | cut -d: -f2)
  if [ -z "$PG_PORT" ] || [ "$PG_PORT" = "$PG_HOST" ]; then
    PG_PORT=5432
  fi
  echo "==> PostgreSQL: host=$PG_HOST port=$PG_PORT db=$PG_DBNAME user=$PG_USER"
fi

# Write .env file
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
BCRYPT_ROUNDS=12
ENVEOF

# Append dynamic values
printf 'APP_KEY=%s\n' "$APP_KEY" >> "$ENV_FILE"
printf 'APP_URL=%s\n' "${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
printf 'FRONTEND_URL=%s\n' "${APP_URL:-https://fashion-store-558a.onrender.com}" >> "$ENV_FILE"
printf 'SANCTUM_STATEFUL_DOMAINS=%s\n' "fashion-store-558a.onrender.com" >> "$ENV_FILE"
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

# Database config
if [ -n "$DATABASE_URL" ] && [ -n "$PG_HOST" ]; then
  printf 'DB_CONNECTION=pgsql\n' >> "$ENV_FILE"
  printf 'DB_HOST=%s\n' "$PG_HOST" >> "$ENV_FILE"
  printf 'DB_PORT=%s\n' "$PG_PORT" >> "$ENV_FILE"
  printf 'DB_DATABASE=%s\n' "$PG_DBNAME" >> "$ENV_FILE"
  printf 'DB_USERNAME=%s\n' "$PG_USER" >> "$ENV_FILE"
  printf 'DB_PASSWORD=%s\n' "$PG_PASS" >> "$ENV_FILE"
  printf 'DB_SSLMODE=require\n' >> "$ENV_FILE"
  echo "==> Using PostgreSQL with SSL (parsed credentials)"
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  printf 'DB_CONNECTION=sqlite\n' >> "$ENV_FILE"
  printf 'DB_DATABASE=/var/www/database/database.sqlite\n' >> "$ENV_FILE"
  echo "==> Using SQLite (no DATABASE_URL found)"
fi

# Show first few DB lines for debugging
echo "==> .env DB lines:"
grep "^DB_" "$ENV_FILE" | grep -v "PASSWORD" || true

# Clear cached config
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
echo "==> Seeding admin..."
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || true

echo "==> Starting server on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
