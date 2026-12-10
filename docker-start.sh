#!/bin/sh
set -e

echo "==> Fashion Store startup"
echo "==> PORT: ${PORT:-10000}"

# Default APP_KEY if not set
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI="
fi

# Database connection — prefer DATABASE_URL (Render PostgreSQL)
if [ -n "$DATABASE_URL" ]; then
  export DB_CONNECTION=pgsql
  echo "==> Using PostgreSQL (DATABASE_URL)"
else
  export DB_CONNECTION=sqlite
  export DB_DATABASE=/var/www/database/database.sqlite
  mkdir -p /var/www/database
  touch /var/www/database/database.sqlite
  echo "==> Using SQLite (local fallback)"
fi

# File-based session/cache — no Redis needed
export SESSION_DRIVER=file
export CACHE_STORE=file
export QUEUE_CONNECTION=sync

# Clear stale config
php artisan config:clear
php artisan cache:clear
php artisan route:clear
php artisan view:clear

# Storage symlink
php artisan storage:link || true

# Run migrations
echo "==> Running migrations..."
php artisan migrate --force || true

# Seed
echo "==> Seeding..."
php artisan db:seed --class=RolesAndPermissionsSeeder --force || true
php artisan db:seed --class=AdminUserSeeder --force || true
php artisan db:seed --force || true

echo "==> Starting server on port ${PORT:-10000}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT:-10000}"
