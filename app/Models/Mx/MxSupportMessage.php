<?php

namespace App\Models\Mx;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MxSupportMessage extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mx_support_message';

    protected $fillable = [
        'support_id',
        'sender_type',
        'sender_id',
        'sender_name',
        'message',
        'is_internal',
    ];

    protected $casts = [
        'is_internal' => 'boolean',
    ];

    public function support(): BelongsTo
    {
        return $this->belongsTo(MxSupport::class, 'support_id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(MxSupportAttachment::class, 'message_id')->orderBy('id');
    }
}
