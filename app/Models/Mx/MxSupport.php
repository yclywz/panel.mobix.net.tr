<?php

namespace App\Models\Mx;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class MxSupport extends Model
{
    use SoftDeletes;

    protected $connection = 'mysql';
    protected $table = 'mx_support';

    public const STATUS_PENDING = 1;
    public const STATUS_IN_PROGRESS = 2;
    public const STATUS_COMPLETED = 3;
    public const STATUS_CANCELLED = 4;

    public const STATUS_LABELS = [
        self::STATUS_PENDING => 'Bekleyen',
        self::STATUS_IN_PROGRESS => 'İşlemde',
        self::STATUS_COMPLETED => 'Tamamlanan',
        self::STATUS_CANCELLED => 'İptal',
    ];

    public const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

    public const PRIORITY_LABELS = [
        'low' => 'Düşük',
        'normal' => 'Normal',
        'high' => 'Yüksek',
        'urgent' => 'Acil',
    ];

    public const ALLOWED_EXTENSIONS = [
        'jpg', 'jpeg', 'png', 'gif', 'webp',
        'pdf', 'doc', 'docx', 'xls', 'xlsx',
        'csv', 'txt', 'ppt', 'pptx', 'zip', 'rar',
    ];

    protected $fillable = [
        'ticket_no',
        'category_id',
        'type_id',
        'tenant_id',
        'sender_company',
        'sender_user_id',
        'sender_name',
        'sender_email',
        'source',
        'subject',
        'message',
        'status',
        'priority',
        'assigned_user_id',
        'assigned_user_name',
        'last_reply_by',
        'last_reply_at',
        'unread_by_staff',
        'unread_by_customer',
        'resolved_at',
        'closed_at',
    ];

    protected $casts = [
        'status' => 'integer',
        'unread_by_staff' => 'boolean',
        'unread_by_customer' => 'boolean',
        'last_reply_at' => 'datetime',
        'resolved_at' => 'datetime',
        'closed_at' => 'datetime',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(MxSupportCategory::class, 'category_id');
    }

    public function type(): BelongsTo
    {
        return $this->belongsTo(MxSupportType::class, 'type_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(MxSupportMessage::class, 'support_id')->orderBy('created_at')->orderBy('id');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(MxSupportAttachment::class, 'support_id')->orderBy('created_at')->orderBy('id');
    }

    public static function generateTicketNo(): string
    {
        $prefix = 'DST-' . now()->format('Ym') . '-';
        $last = static::withTrashed()
            ->where('ticket_no', 'like', $prefix . '%')
            ->orderByDesc('id')
            ->value('ticket_no');

        $next = 1;
        if ($last && preg_match('/(\d+)$/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return $prefix . str_pad((string) $next, 4, '0', STR_PAD_LEFT);
    }
}
