<?php

namespace App\Models\Mobix;

use Illuminate\Database\Eloquent\Model;

class MobixAutoScript extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mx_autoscript';

    protected $fillable = [
        'prodecer_id',
        'name',
        'source_url',
        'config',
        'last_run_at',
        'last_result',
    ];

    protected $casts = [
        'config' => 'array',
        'last_result' => 'array',
    ];

    public function prodecer()
    {
        return $this->hasOne(MobixProdecer::class, 'id', 'prodecer_id');
    }

    public function logs()
    {
        return $this->hasMany(MobixAutoScriptLog::class, 'script_id', 'id')->orderBy('id', 'desc');
    }
}
