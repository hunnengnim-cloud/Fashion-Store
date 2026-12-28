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
    libwebp-dev \
    libavif-dev \
    freetype-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp --with-avif \
    && docker-php-ext-install pdo pdo_pgsql pdo_sqlite zip gd bcmath intl opcache

# Install Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Copy backend application
COPY backend/ ./

# Install backend dependencies
RUN composer install --no-dev --optimize-autoloader --no-interaction

# Copy built frontend SPA into Laravel public/
COPY --from=frontend-builder /app/frontend/dist/ ./public/

# Ensure directories exist with correct permissions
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

# Copy startup script
COPY docker-start.sh /var/www/docker-start.sh
RUN chmod +x /var/www/docker-start.sh

EXPOSE 10000

CMD ["/var/www/docker-start.sh"]
