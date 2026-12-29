<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MobixDevNoteReply extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mobix_dev_note_replies';

    protected $fillable = [
        'dev_note_id',
        'user_id',
        'author_name',
        'status',
        'content',
        'visible_in_seller',
    ];

    protected $casts = [
        'visible_in_seller' => 'boolean',
    ];

    public function note(): BelongsTo
    {
        return $this->belongsTo(MobixDevNote::class, 'dev_note_id');
    }
}
