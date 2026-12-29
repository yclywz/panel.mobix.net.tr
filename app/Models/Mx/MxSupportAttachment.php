<?php

namespace App\Models\Mx;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MxSupportAttachment extends Model
{
    protected $connection = 'mysql';
    protected $table = 'mx_support_attachment';

    protected $fillable = [
        'support_id',
        'message_id',
        'original_name',
        'stored_name',
        'path',
        'mime_type',
        'extension',
        'size',
        'uploaded_by_type',
        'uploaded_by_id',
        'uploaded_by_name',
    ];

    protected $casts = [
        'size' => 'integer',
    ];

    public function support(): BelongsTo
    {
        return $this->belongsTo(MxSupport::class, 'support_id');
    }

    public function message(): BelongsTo
    {
        return $this->belongsTo(MxSupportMessage::class, 'message_id');
    }

    public function isImage(): bool
    {
        return in_array(strtolower((string) $this->extension), ['jpg', 'jpeg', 'png', 'gif', 'webp'], true);
    }
}
