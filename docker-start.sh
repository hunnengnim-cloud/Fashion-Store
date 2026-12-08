#!/bin/sh
set -e

echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"
echo "==> DB: ${DATABASE_URL:+pgsql (from DATABASE_URL)}"

# Default APP_KEY if not set
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

# Database connection
if [ -n "$DATABASE_URL" ]; then
  export DB_CONNECTION=pgsql
  echo "==> Using PostgreSQL"
else
  export DB_CONNECTION=sqlite
  export DB_DATABASE=/var/www/database/database.sqlite
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  echo "==> Using SQLite (local fallback)"
fi

# Use file drivers — no Redis needed
export SESSION_DRIVER=file
export CACHE_STORE=file
export QUEUE_CONNECTION=sync

# Clear stale config/routes
php artisan config:clear
php artisan cache:clear
php artisan route:clear
php artisan view:clear

# Storage symlink
php artisan storage:link || true

# Run migrations
echo "==> Running migrations..."
php artisan migrate --force || true

# Seed database
echo "==> Seeding..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force || true
php artisan db:seed --class=AdminUserSeeder --force || true
php artisan db:seed --force || true

echo "==> Starting Laravel on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
