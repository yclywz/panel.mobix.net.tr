<?php

namespace App\Models\Mx;

use Illuminate\Database\Eloquent\Model;

class MxOctane extends Model
{
    protected $connection = 'mysql';

    protected $table = 'mx_octane';

    protected $attributes = [
        'server' => 'swoole',
        'octane_host' => '127.0.0.1',
        'https' => false,
        'watch' => false,
        'status' => true,
    ];

    protected $fillable = [
        'name',
        'project_path',
        'server',
        'octane_host',
        'octane_port',
        'workers',
        'task_workers',
        'max_requests',
        'https',
        'watch',
        'status',
        'last_action',
        'last_action_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'octane_port' => 'integer',
            'workers' => 'integer',
            'task_workers' => 'integer',
            'max_requests' => 'integer',
            'https' => 'boolean',
            'watch' => 'boolean',
            'status' => 'boolean',
            'last_action_at' => 'datetime',
        ];
    }
}
