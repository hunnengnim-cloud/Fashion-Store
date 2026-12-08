# Multi-stage Dockerfile: Frontend Builder + Laravel Backend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

FROM php:8.3-cli-alpine
WORKDIR /var/www

# Install system dependencies & PHP extensions
RUN apk add --no-cache \
    postgresql-dev \
    libzip-dev \
    zip \
    unzip \
    git \
    curl \
    sqlite-dev \
    icu-dev \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install pdo pdo_pgsql pdo_sqlite zip gd bcmath intl opcache

# Install Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Copy backend application
COPY backend/ ./

# Install backend dependencies
RUN composer install --no-dev --optimize-autoloader --no-interaction

# Copy built frontend SPA into Laravel public/ so it is served for all routes
COPY --from=frontend-builder /app/frontend/dist/ ./public/

# Ensure storage directories exist and have correct permissions
RUN mkdir -p \
        /var/www/storage/framework/cache/data \
        /var/www/storage/framework/sessions \
        /var/www/storage/framework/views \
        /var/www/storage/logs \
        /var/www/storage/app/public/uploads \
        /var/www/public/uploads \
        /var/www/public/avatars \
        /var/www/bootstrap/cache \
    && chmod -R 777 \
        /var/www/storage \
        /var/www/public/uploads \
        /var/www/public/avatars \
        /var/www/bootstrap/cache

EXPOSE 10000

# Startup:
#   1. Set APP_KEY if missing
#   2. Detect DATABASE_URL → use pgsql, else sqlite (local dev)
#   3. Use file driver for sessions & cache (no Redis needed)
#   4. Clear cached config, run migrations, seed, then serve
CMD sh -c "\
    [ -z \"$APP_KEY\" ] && export APP_KEY='base64:75WSEAs0S+DK1FMABurulhDtMo5tVV+qPV4z1ShSKJI=' ; \
    if [ -n \"$DATABASE_URL\" ]; then \
        export DB_CONNECTION=pgsql ; \
    else \
        export DB_CONNECTION=sqlite ; \
        export DB_DATABASE=/var/www/database/database.sqlite ; \
        mkdir -p /var/www/database && touch /var/www/database/database.sqlite ; \
    fi && \
    export SESSION_DRIVER=file && \
    export CACHE_STORE=file && \
    php artisan config:clear && \
    php artisan cache:clear && \
    php artisan route:clear && \
    (php artisan storage:link || true) && \
    (php artisan migrate --force || true) && \
    (php artisan db:seed --class=RolesAndPermissionsSeeder --force || true) && \
    (php artisan db:seed --class=AdminUserSeeder --force || true) && \
    (php artisan db:seed --force || true) && \
    php artisan serve --host=0.0.0.0 --port=${PORT:-10000}"
