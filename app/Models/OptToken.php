<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Support\Facades\Crypt;

class OptToken extends Model
{
    protected $connection = 'mysql';
    protected $table = 'opt_token';

    protected $hidden = ['secret'];

    protected $fillable = [
        'user_id',
        'issuer',
        'label',
        'account',
        'secret',
        'secret_hash',
        'digits',
        'period',
    ];

    protected function secret(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value) => $value ? Crypt::decryptString($value) : null,
            set: fn (?string $value) => $value ? Crypt::encryptString($value) : null,
        );
    }
}
