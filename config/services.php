<?php

return [

    'mobix_socket' => [
        'url' => env('MOBIX_SOCKET_URL'),
        'token' => env('MOBIX_SOCKET_TOKEN'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    "zeptomail" => [
        "client_id" => env('ZEPTO_CLIENT_ID'),
        "client_secret" => env('ZEPTO_CLIENT_SECRET'),
        "agent_key" => env('ZEPTO_AGENT_KEY'),
        "refresh_token" => env('ZEPTO_REFRESH_TOKEN'),
        "accounts_url" => env('ZEPTO_ACCOUNTS_URL', 'https://accounts.zoho.eu'),
        "api_url" => env('ZEPTO_API_URL', 'https://api.zeptomail.eu/v1.1'),
    ],

    'pocketbase' => [
        'url' => env('POCKETBASE_URL', 'http://127.0.0.1:8090'),
        'admin_email' => env('POCKETBASE_ADMIN_EMAIL'),
        'admin_password' => env('POCKETBASE_ADMIN_PASSWORD'),
    ],

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
