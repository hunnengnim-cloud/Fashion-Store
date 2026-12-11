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

# Write .env with ONLY simple values — no database URLs
# DATABASE_URL stays as a shell env var, Laravel reads it via getenv()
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

# Append safe runtime values
printf 'APP_KEY=%s\n'              "$APP_KEY"                                                                                 >> "$ENV_FILE"
printf 'APP_URL=%s\n'              "${APP_URL:-https://fashion-store-558a.onrender.com}"                                      >> "$ENV_FILE"
printf 'FRONTEND_URL=%s\n'         "${APP_URL:-https://fashion-store-558a.onrender.com}"                                      >> "$ENV_FILE"
printf 'SANCTUM_STATEFUL_DOMAINS=%s\n' "fashion-store-558a.onrender.com"                                                     >> "$ENV_FILE"
printf 'GOOGLE_CLIENT_ID=%s\n'     "${GOOGLE_CLIENT_ID:-412750580225-apke00777tp5t6g2e3q1f8223jevkfeq.apps.googleusercontent.com}" >> "$ENV_FILE"
printf 'TELEGRAM_BOT_TOKEN=%s\n'   "${TELEGRAM_BOT_TOKEN:-8914044934:AAHYn5I5loQlw7L0CQv-TNbU5I8GdIkq2w8}"                   >> "$ENV_FILE"
printf 'TELEGRAM_CHAT_ID=%s\n'     "${TELEGRAM_CHAT_ID:-8039165243}"                                                          >> "$ENV_FILE"
printf 'MAIL_MAILER=smtp\n'                                                                                                    >> "$ENV_FILE"
printf 'MAIL_HOST=smtp.gmail.com\n'                                                                                            >> "$ENV_FILE"
printf 'MAIL_PORT=587\n'                                                                                                       >> "$ENV_FILE"
printf 'MAIL_ENCRYPTION=tls\n'                                                                                                 >> "$ENV_FILE"
printf 'MAIL_USERNAME=%s\n'        "${MAIL_USERNAME:-hunnengnim@gmail.com}"                                                    >> "$ENV_FILE"
printf 'MAIL_PASSWORD=%s\n'        "${MAIL_PASSWORD:-finkaeqlsfxiomlk}"                                                        >> "$ENV_FILE"
printf 'MAIL_FROM_ADDRESS=%s\n'    "${MAIL_FROM_ADDRESS:-hunnengnim@gmail.com}"                                                >> "$ENV_FILE"

# Database configuration
# When DATABASE_URL is set: tell Laravel to use pgsql, it reads DATABASE_URL
# from the shell environment directly (Laravel checks getenv() before .env)
if [ -n "$DATABASE_URL" ]; then
  printf 'DB_CONNECTION=pgsql\n' >> "$ENV_FILE"
  printf 'DB_SSLMODE=require\n'  >> "$ENV_FILE"
  # Export DATABASE_URL explicitly so Laravel's config reads it via env()
  export DATABASE_URL="$DATABASE_URL"
  echo "==> Using PostgreSQL (DATABASE_URL from shell env)"
  echo "==> DATABASE_URL prefix: $(echo "$DATABASE_URL" | cut -c1-40)..."
else
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  printf 'DB_CONNECTION=sqlite\n'                                   >> "$ENV_FILE"
  printf 'DB_DATABASE=/var/www/database/database.sqlite\n'          >> "$ENV_FILE"
  echo "==> Using SQLite (no DATABASE_URL)"
fi

echo "==> .env DB lines (no secrets):"
grep "^DB_CONNECTION\|^DB_SSLMODE\|^DB_HOST" "$ENV_FILE" || true

# Clear all cached config so Laravel re-reads everything fresh
php artisan config:clear
php artisan cache:clear
php artisan route:clear
php artisan view:clear

php artisan storage:link || true

echo "==> Running migrations..."
php artisan migrate --force 2>&1 || true

echo "==> Seeding roles..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force 2>&1 || true
echo "==> Seeding admin user..."
php artisan db:seed --class=AdminUserSeeder --force 2>&1 || true

echo "==> Starting on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
