<?php

return [
    'name' => env('APP_NAME', 'Laravel'),
    'env' => env('APP_ENV', 'production'),
    'debug' => (bool) env('APP_DEBUG', false),
    'dbdebug' => (bool) env('APP_DBDEBUG', false),
    'url' => env('APP_URL', 'http://localhost'),

    'mx_cdn' => 'https://cdn.mobixsys.com/',

    // Otomatik ürün yükleme (AutoScript) proxy adresi — .env'den değiştirilir
    'mx_webapp_url' => env('MX_WEBAPP_URL', 'https://webproxy.mobixsys.com'),
    // Sunucu proxy tokenı (yerel istemci tokenından farklı olabilir)
    'mx_webapp_token' => env('MX_WEBAPP_TOKEN', ''),

    'version' => '1.0.0.0001',

    'timezone' => env('APP_TIMEZONE', 'Europe/Istanbul'),

    'locale' => env('APP_LOCALE', 'en'),
    'fallback_locale' => env('APP_FALLBACK_LOCALE', 'en'),
    'faker_locale' => env('APP_FAKER_LOCALE', 'en_US'),

    'cipher' => 'AES-256-CBC',

    'key' => env('APP_KEY'),

    'previous_keys' => [
        ...array_filter(
            explode(',', (string) env('APP_PREVIOUS_KEYS', ''))
        ),
    ],

    'maintenance' => [
        'driver' => env('APP_MAINTENANCE_DRIVER', 'file'),
        'store' => env('APP_MAINTENANCE_STORE', 'database'),
    ],

    'locales' => [
        'tr'          => ['code' => 'tr', 'name' => 'Türkçe', 'tr' => 'Türkçe', 'regional' => 'tr_TR'],
        'en'          => ['code' => 'en', 'name' => 'English', 'tr' => 'İngilizce', 'regional' => 'en_GB'],
        'de'          => ['code' => 'de', 'name' => 'Deutsch', 'tr' => 'Almanca', 'regional' => 'de_DE'],
        'ru'          => ['code' => 'ru', 'name' => 'русский', 'tr' => 'Rusça', 'regional' => 'ru_RU'],
        'fr'          => ['code' => 'fr', 'name' => 'Français', 'tr' => 'Fransızca', 'regional' => 'fr_FR'],
        'it'          => ['code' => 'it', 'name' => 'Italiano', 'tr' => 'İtalyanca', 'regional' => 'it_IT'],
        'bg'          => ['code' => 'bg', 'name' => 'български', 'tr' => 'Bulgarca', 'regional' => 'bg_BG'],
        'el'          => ['code' => 'el', 'name' => 'Ελληνικά', 'tr' => 'Yunanca', 'regional' => 'el_GR'],
        'ro'          => ['code' => 'ro', 'name' => 'Română', 'tr' => 'Romence', 'regional' => 'ro_RO'],
        'az'          => ['code' => 'az', 'name' => 'Azərbaycanca', 'tr' => 'Azerice', 'regional' => 'az_AZ'],
        'ar'          => ['code' => 'ar', 'name' => 'العربية', 'tr' => 'Arapça', 'regional' => 'ar_AE'],
    ],

    "money" => [
        'try' => ['name' => 'Türk Lirası',    'tr' => 'Türk Lirası',     'symbol' => '₺',],
        'usd' => ['name' => 'US Dollar',       'tr' => 'Amerikan Doları', 'symbol' => '$',],
        'eur' => ['name' => 'Euro',            'tr' => 'Euro',            'symbol' => '€',],
        'gbp' => ['name' => 'Pound Sterling',  'tr' => 'İngiliz Sterlini','symbol' => '£',],
    ],

    'crop_orj_img_witdh' => 2500,
    'crop_orj_img_height' => 1667,
    'crop_big_img_witdh' => 2000,
    'crop_big_img_height' => 1334,
    'crop_min_img_witdh' => 600,
    'crop_min_img_height' => 400,
];
