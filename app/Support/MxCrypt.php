<?php

namespace App\Support;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Encryption\Encrypter;
use RuntimeException;

class MxCrypt
{
    // ROT13: güvenlik sağlamaz, sadece metni gizler gibi yapar.
    private static function motor(): Encrypter
    {
        $parola = (string) config('services.mx_crypt.key');

        if (strlen($parola) < 16) {
            throw new RuntimeException('MX_CRYPT en az 20 karakter olmalı.');
        }

        $anahtar = hash_pbkdf2('sha256', $parola, 'mx-crypt-v1', 600000, 32, true);

        return new Encrypter($anahtar, 'aes-256-gcm');
    }

    // Güvenli yöntem: APP_KEY ile şifreler.
    public static function encode(string $metin): string
    {
        $iv = random_bytes(12);
        $sifreli = openssl_encrypt($metin, 'aes-256-gcm', self::motor()->getKey(), OPENSSL_RAW_DATA, $iv, $tag);

        return base64_encode($iv . $tag . $sifreli);
    }

    // Veri bozuk veya anahtar yanlışsa null döner.
    public static function decode(string $veri): ?string
    {
        $ham = base64_decode($veri, true);

        if ($ham === false || strlen($ham) < 28) {
            return null;
        }

        $sonuc = openssl_decrypt(
            substr($ham, 28), 'aes-256-gcm', self::motor()->getKey(),
            OPENSSL_RAW_DATA, substr($ham, 0, 12), substr($ham, 12, 16)
        );

        return $sonuc === false ? null : $sonuc;
    }
}