FROM php:8.2-apache

RUN apt-get update && apt-get install -y \
    libzip-dev zip unzip git && \
    docker-php-ext-install zip

COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
COPY composer.json ./
RUN composer install --no-dev --optimize-autoloader

COPY . .

RUN a2enmod rewrite
COPY apache.conf /etc/apache2/sites-available/000-default.conf

EXPOSE 80
