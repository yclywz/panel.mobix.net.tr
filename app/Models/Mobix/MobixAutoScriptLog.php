<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;

class MobixAutoScriptLog extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mx_autoscript_log';

    public $timestamps = false;

    protected $fillable = [
        'script_id',
        'prodecer_id',
        'action',
        'message',
        'meta',
        'created_at',
    ];

    protected $casts = [
        'meta' => 'array',
    ];

    public function script()
    {
        return $this->hasOne(MobixAutoScript::class, 'id', 'script_id');
    }
}
