<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MobixDevNote extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_dev_notes';

    public const PROJECTS = ['seller', 'panel', 'all'];
    public const TYPES = ['bug', 'feature', 'improvement', 'todo', 'note'];
    public const STATUSES = ['open', 'in_progress', 'fixed', 'completed'];
    public const PRIORITIES = ['low', 'normal', 'high'];

    protected $fillable = [
        'user_id',
        'author_name',
        'project',
        'version',
        'module',
        'title',
        'content',
        'type',
        'status',
        'priority',
        'is_pinned',
        'visible_in_seller',
        'page_url',
        'fixed_at',
    ];

    protected $casts = [
        'is_pinned' => 'boolean',
        'visible_in_seller' => 'boolean',
        'fixed_at' => 'datetime',
    ];

    public function replies(): HasMany
    {
        return $this->hasMany(MobixDevNoteReply::class, 'dev_note_id')->orderBy('created_at')->orderBy('id');
    }
}
