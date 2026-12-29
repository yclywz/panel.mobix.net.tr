<?php

namespace App\Http\Controllers;

use App\Models\Mobix\MobixUser;
use App\Models\Mx\MxService;
use App\Models\Mx\MxSupport;
use App\Models\Mx\MxSupportAttachment;
use App\Models\Mx\MxSupportCategory;
use App\Models\Mx\MxSupportMessage;
use App\Models\Mx\MxSupportType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SupportController extends Controller
{
    public function dashboard(): Response
    {
        $counts = $this->counts();

        $byPriority = MxSupport::query()
            ->whereIn('status', [MxSupport::STATUS_PENDING, MxSupport::STATUS_IN_PROGRESS])
            ->selectRaw('priority, COUNT(*) as total')
            ->groupBy('priority')
            ->pluck('total', 'priority');

        $byType = MxSupport::query()
            ->selectRaw('type_id, COUNT(*) as total')
            ->groupBy('type_id')
            ->pluck('total', 'type_id');

        $byStaff = MxSupport::query()
            ->whereIn('status', [MxSupport::STATUS_PENDING, MxSupport::STATUS_IN_PROGRESS])
            ->whereNotNull('assigned_user_name')
            ->selectRaw('assigned_user_name, COUNT(*) as total')
            ->groupBy('assigned_user_name')
            ->orderByDesc('total')
            ->limit(6)
            ->get()
            ->map(fn ($row) => [
                'name' => $row->assigned_user_name,
                'total' => (int) $row->total,
            ])
            ->values()
            ->all();

        // Son 7 günlük trafik
        $days = [];
        $startDate = now()->subDays(6)->startOfDay();
        $createdByDay = MxSupport::query()
            ->where('created_at', '>=', $startDate)
            ->selectRaw('DATE(created_at) as d, COUNT(*) as total')
            ->groupBy('d')
            ->pluck('total', 'd');

        $resolvedByDay = MxSupport::query()
            ->where('resolved_at', '>=', $startDate)
            ->selectRaw('DATE(resolved_at) as d, COUNT(*) as total')
            ->groupBy('d')
            ->pluck('total', 'd');

        for ($i = 6; $i >= 0; $i--) {
            $dt = now()->subDays($i);
            $key = $dt->format('Y-m-d');
            $days[] = [
                'date' => $key,
                'label' => $dt->translatedFormat('d M'),
                'created' => (int) ($createdByDay[$key] ?? 0),
                'resolved' => (int) ($resolvedByDay[$key] ?? 0),
            ];
        }

        $recentTickets = MxSupport::query()
            ->with(['category', 'type'])
            ->orderByDesc('unread_by_staff')
            ->orderByRaw("FIELD(status, 1, 2, 3, 4)")
            ->orderByRaw("FIELD(priority, 'urgent', 'high', 'normal', 'low')")
            ->orderByDesc('last_reply_at')
            ->orderByDesc('id')
            ->limit(10)
            ->get()
            ->map(fn (MxSupport $ticket) => [
                'id' => $ticket->id,
                'ticket_no' => $ticket->ticket_no,
                'subject' => $ticket->subject,
                'status' => $ticket->status,
                'status_label' => MxSupport::STATUS_LABELS[$ticket->status] ?? '-',
                'priority' => $ticket->priority,
                'priority_label' => MxSupport::PRIORITY_LABELS[$ticket->priority] ?? $ticket->priority,
                'sender_company' => $ticket->sender_company,
                'sender_name' => $ticket->sender_name,
                'unread_by_staff' => (bool) $ticket->unread_by_staff,
                'last_reply_at' => $ticket->last_reply_at?->toAtomString(),
                'created_at' => $ticket->created_at?->toAtomString(),
                'category' => $ticket->category ? [
                    'id' => $ticket->category->id,
                    'name' => $ticket->category->name,
                    'icon' => $ticket->category->icon,
                    'color' => $ticket->category->color,
                ] : null,
                'type' => $ticket->type ? [
                    'id' => $ticket->type->id,
                    'name' => $ticket->type->name,
                    'icon' => $ticket->type->icon,
                    'color' => $ticket->type->color,
                ] : null,
            ])
            ->values()
            ->all();

        $categories = $this->categoriesPayload(true);
        $types = $this->typesPayload(true);

        return Inertia::render('Support/Dashboard', [
            'counts' => $counts,
            'byPriority' => [
                'urgent' => (int) ($byPriority['urgent'] ?? 0),
                'high' => (int) ($byPriority['high'] ?? 0),
                'normal' => (int) ($byPriority['normal'] ?? 0),
                'low' => (int) ($byPriority['low'] ?? 0),
            ],
            'byType' => $byType,
            'byStaff' => $byStaff,
            'trafficDays' => $days,
            'recentTickets' => $recentTickets,
            'categories' => $categories,
            'types' => $types,
            'staffUsers' => $this->staffUsers(),
            'services' => $this->servicesList(),
            'statusLabels' => MxSupport::STATUS_LABELS,
            'priorityLabels' => MxSupport::PRIORITY_LABELS,
            'allowedExtensions' => MxSupport::ALLOWED_EXTENSIONS,
        ]);
    }

    public function index(Request $request, int $status = MxSupport::STATUS_PENDING): Response
    {
        if (!array_key_exists($status, MxSupport::STATUS_LABELS)) {
            $status = MxSupport::STATUS_PENDING;
        }

        $filters = [
            'status' => $status,
            'category_id' => $request->integer('category_id') ?: null,
            'type_id' => $request->integer('type_id') ?: null,
            'priority' => $request->string('priority')->toString() ?: null,
            'search' => trim($request->string('search')->toString()),
            'unread_only' => $request->boolean('unread_only'),
        ];

        return Inertia::render('Support/Index', [
            'activeStatus' => $status,
            'filters' => $filters,
            'tickets' => $this->queryTickets($filters),
            'counts' => $this->counts($filters['category_id']),
            'categories' => $this->categoriesPayload(true),
            'types' => $this->typesPayload(true),
            'staffUsers' => $this->staffUsers(),
            'services' => $this->servicesList(),
            'statusLabels' => MxSupport::STATUS_LABELS,
            'priorityLabels' => MxSupport::PRIORITY_LABELS,
            'allowedExtensions' => MxSupport::ALLOWED_EXTENSIONS,
        ]);
    }

    public function list(Request $request): JsonResponse
    {
        $status = (int) $request->input('status', MxSupport::STATUS_PENDING);
        if ($status !== 0 && !array_key_exists($status, MxSupport::STATUS_LABELS)) {
            $status = MxSupport::STATUS_PENDING;
        }

        $filters = [
            'status' => $status,
            'category_id' => $request->filled('category_id') ? (int) $request->input('category_id') : null,
            'type_id' => $request->filled('type_id') ? (int) $request->input('type_id') : null,
            'priority' => $request->input('priority') ?: null,
            'search' => trim((string) $request->input('search', '')),
            'unread_only' => $request->boolean('unread_only'),
        ];

        return response()->json([
            'status' => 'success',
            'tickets' => $this->queryTickets($filters),
            'counts' => $this->counts($filters['category_id']),
        ]);
    }

    public function show(int $id): Response
    {
        $ticket = MxSupport::query()
            ->with([
                'category',
                'type',
                'attachments',
                'messages.attachments',
            ])
            ->findOrFail($id);

        if ($ticket->unread_by_staff) {
            $ticket->unread_by_staff = false;
            $ticket->save();
        }

        return Inertia::render('Support/Show', [
            'ticket' => $this->transformTicketDetail($ticket),
            'counts' => $this->counts(),
            'categories' => $this->categoriesPayload(true),
            'types' => $this->typesPayload(true),
            'staffUsers' => $this->staffUsers(),
            'statusLabels' => MxSupport::STATUS_LABELS,
            'priorityLabels' => MxSupport::PRIORITY_LABELS,
            'allowedExtensions' => MxSupport::ALLOWED_EXTENSIONS,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['required', 'integer', 'exists:mx_support_category,id'],
            'type_id' => ['required', 'integer', 'exists:mx_support_type,id'],
            'tenant_id' => ['nullable', 'integer'],
            'sender_company' => ['nullable', 'string', 'max:180'],
            'sender_name' => ['nullable', 'string', 'max:120'],
            'sender_email' => ['nullable', 'email', 'max:150'],
            'subject' => ['required', 'string', 'max:255'],
            'message' => ['required', 'string', 'max:30000'],
            'priority' => ['nullable', 'string', Rule::in(MxSupport::PRIORITIES)],
            'status' => ['nullable', 'integer', Rule::in(array_keys(MxSupport::STATUS_LABELS))],
            'assigned_user_id' => ['nullable', 'integer'],
            'files' => ['nullable', 'array', 'max:10'],
            'files.*' => [
                'file',
                'max:15360',
                'mimes:' . implode(',', MxSupport::ALLOWED_EXTENSIONS),
            ],
        ]);

        $user = Auth::user();
        $category = MxSupportCategory::find($validated['category_id']);
        $company = $validated['sender_company'] ?? null;
        if (!$company && !empty($validated['tenant_id'])) {
            $service = MxService::with('seller:id,name')->find($validated['tenant_id']);
            $company = $service?->seller?->name ?: $service?->domain;
        }

        $assignedUser = !empty($validated['assigned_user_id'])
            ? MobixUser::find($validated['assigned_user_id'])
            : null;

        $ticket = DB::connection('mysql')->transaction(function () use ($validated, $user, $category, $company, $assignedUser, $request) {
            $status = (int) ($validated['status'] ?? MxSupport::STATUS_PENDING);

            $ticket = MxSupport::create([
                'ticket_no' => MxSupport::generateTicketNo(),
                'category_id' => $validated['category_id'],
                'type_id' => $validated['type_id'],
                'tenant_id' => $validated['tenant_id'] ?? null,
                'sender_company' => $company ?: ($user?->name ?? 'Mobix'),
                'sender_user_id' => $user?->id,
                'sender_name' => $validated['sender_name'] ?: ($user?->name ?? 'Yetkili'),
                'sender_email' => $validated['sender_email'] ?: ($user?->email ?? null),
                'source' => $category?->slug === 'uretici' ? 'producer' : ($category?->slug === 'bayi' ? 'seller' : 'panel'),
                'subject' => trim($validated['subject']),
                'message' => trim($validated['message']),
                'status' => $status,
                'priority' => $validated['priority'] ?? 'normal',
                'assigned_user_id' => $assignedUser?->id,
                'assigned_user_name' => $assignedUser?->name,
                'last_reply_by' => 'staff',
                'last_reply_at' => now(),
                'unread_by_staff' => false,
                'unread_by_customer' => true,
                'resolved_at' => $status === MxSupport::STATUS_COMPLETED ? now() : null,
                'closed_at' => $status === MxSupport::STATUS_CANCELLED ? now() : null,
            ]);

            $this->storeAttachments(
                $request->file('files', []),
                $ticket->id,
                null,
                'staff',
                $user?->id,
                $user?->name ?? 'Yetkili'
            );

            return $ticket;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Destek talebi oluşturuldu.',
            'ticket' => [
                'id' => $ticket->id,
                'ticket_no' => $ticket->ticket_no,
                'status' => $ticket->status,
            ],
            'counts' => $this->counts(),
        ], 201);
    }

    public function reply(Request $request, int $id): JsonResponse
    {
        $ticket = MxSupport::findOrFail($id);

        $validated = $request->validate([
            'message' => ['required', 'string', 'max:30000'],
            'is_internal' => ['nullable', 'boolean'],
            'new_status' => ['nullable', 'integer', Rule::in(array_keys(MxSupport::STATUS_LABELS))],
            'files' => ['nullable', 'array', 'max:10'],
            'files.*' => [
                'file',
                'max:15360',
                'mimes:' . implode(',', MxSupport::ALLOWED_EXTENSIONS),
            ],
        ]);

        $user = Auth::user();
        $isInternal = $request->boolean('is_internal');
        $cleanMessage = $this->sanitizeHtml((string) $validated['message']);

        if ($this->htmlToPlainText($cleanMessage) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Lütfen bir yanıt metni yazın.',
            ], 422);
        }

        $message = DB::connection('mysql')->transaction(function () use ($ticket, $cleanMessage, $user, $isInternal, $request) {
            $msg = MxSupportMessage::create([
                'support_id' => $ticket->id,
                'sender_type' => 'staff',
                'sender_id' => $user?->id,
                'sender_name' => $user?->name ?? 'Destek Ekibi',
                'message' => $cleanMessage,
                'is_internal' => $isInternal,
            ]);

            $this->storeAttachments(
                $request->file('files', []),
                $ticket->id,
                $msg->id,
                'staff',
                $user?->id,
                $user?->name ?? 'Destek Ekibi'
            );

            if (!$isInternal) {
                $ticket->last_reply_by = 'staff';
                $ticket->last_reply_at = now();
                $ticket->unread_by_staff = false;
                $ticket->unread_by_customer = true;

                if ($ticket->status === MxSupport::STATUS_PENDING && empty($validated['new_status'])) {
                    $ticket->status = MxSupport::STATUS_IN_PROGRESS;
                }
            }

            if (!empty($validated['new_status'])) {
                $oldStatus = (int) $ticket->status;
                $newStatus = (int) $validated['new_status'];
                if ($oldStatus !== $newStatus) {
                    $this->applyStatusChange($ticket, $newStatus, $user?->name ?? 'Yetkili');
                }
            }

            if (!$ticket->assigned_user_id && $user) {
                $ticket->assigned_user_id = $user->id;
                $ticket->assigned_user_name = $user->name;
            }

            $ticket->save();

            return $msg;
        });

        $ticket->refresh()->load(['category', 'type', 'attachments', 'messages.attachments']);

        return response()->json([
            'status' => 'success',
            'message' => $isInternal ? 'İç not eklendi.' : 'Yanıt gönderildi.',
            'ticket' => $this->transformTicketDetail($ticket),
            'counts' => $this->counts(),
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $ticket = MxSupport::findOrFail($id);
        $validated = $request->validate([
            'status' => ['required', 'integer', Rule::in(array_keys(MxSupport::STATUS_LABELS))],
        ]);

        $newStatus = (int) $validated['status'];
        $user = Auth::user();

        if ((int) $ticket->status !== $newStatus) {
            $this->applyStatusChange($ticket, $newStatus, $user?->name ?? 'Yetkili');
            $ticket->save();
        }

        $ticket->refresh()->load(['category', 'type', 'attachments', 'messages.attachments']);

        return response()->json([
            'status' => 'success',
            'message' => 'Talep durumu güncellendi.',
            'ticket' => $this->transformTicketDetail($ticket),
            'counts' => $this->counts(),
        ]);
    }

    public function updatePriority(Request $request, int $id): JsonResponse
    {
        $ticket = MxSupport::findOrFail($id);
        $validated = $request->validate([
            'priority' => ['required', 'string', Rule::in(MxSupport::PRIORITIES)],
        ]);

        $ticket->priority = $validated['priority'];
        $ticket->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Öncelik güncellendi.',
            'priority' => $ticket->priority,
        ]);
    }

    public function assign(Request $request, int $id): JsonResponse
    {
        $ticket = MxSupport::findOrFail($id);
        $validated = $request->validate([
            'assigned_user_id' => ['nullable', 'integer'],
        ]);

        $assignedUser = !empty($validated['assigned_user_id'])
            ? MobixUser::find($validated['assigned_user_id'])
            : null;

        $ticket->assigned_user_id = $assignedUser?->id;
        $ticket->assigned_user_name = $assignedUser?->name;
        $ticket->save();

        return response()->json([
            'status' => 'success',
            'message' => $assignedUser ? "Talep {$assignedUser->name} kişisine atandı." : 'Atama kaldırıldı.',
            'assigned_user_id' => $ticket->assigned_user_id,
            'assigned_user_name' => $ticket->assigned_user_name,
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $ticket = MxSupport::findOrFail($id);
        $ticket->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Destek talebi silindi.',
            'counts' => $this->counts(),
        ]);
    }

    public function downloadAttachment(Request $request, int $id): StreamedResponse|BinaryFileResponse
    {
        $attachment = MxSupportAttachment::findOrFail($id);
        $disk = Storage::disk('support');

        if (!$disk->exists($attachment->path)) {
            abort(404, 'Dosya bulunamadı.');
        }

        $inline = $request->boolean('inline') && $attachment->isImage();
        $fullPath = $disk->path($attachment->path);

        if ($inline) {
            return response()->file($fullPath, [
                'Content-Type' => $attachment->mime_type ?: 'application/octet-stream',
                'Content-Disposition' => 'inline; filename="' . addslashes($attachment->original_name) . '"',
            ]);
        }

        return response()->download($fullPath, $attachment->original_name, [
            'Content-Type' => $attachment->mime_type ?: 'application/octet-stream',
        ]);
    }

    public function saveCategory(Request $request): JsonResponse
    {
        $id = $request->input('id');
        $validated = $request->validate([
            'id' => ['nullable', 'integer', 'exists:mx_support_category,id'],
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['nullable', 'string', 'max:60', Rule::unique('mx_support_category', 'slug')->ignore($id)],
            'description' => ['nullable', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:80'],
            'color' => ['nullable', 'string', 'max:30'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['nullable', 'boolean'],
        ]);

        $slug = filled($validated['slug'] ?? null)
            ? Str::slug($validated['slug'])
            : Str::slug($validated['name']);

        $data = [
            'name' => trim($validated['name']),
            'slug' => $slug ?: 'kategori-' . time(),
            'description' => filled($validated['description'] ?? null) ? trim($validated['description']) : null,
            'icon' => filled($validated['icon'] ?? null) ? trim($validated['icon']) : 'fa-light fa-folder',
            'color' => filled($validated['color'] ?? null) ? trim($validated['color']) : 'indigo',
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
            'status' => array_key_exists('status', $validated) ? (bool) $validated['status'] : true,
        ];

        if ($id) {
            $category = MxSupportCategory::findOrFail($id);
            $category->update($data);
        } else {
            $category = MxSupportCategory::create($data);
        }

        return response()->json([
            'status' => 'success',
            'message' => $id ? 'Kategori güncellendi.' : 'Kategori eklendi.',
            'categories' => $this->categoriesPayload(true),
            'item' => $category,
        ]);
    }

    public function deleteCategory(int $id): JsonResponse
    {
        $category = MxSupportCategory::findOrFail($id);
        $category->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Kategori silindi.',
            'categories' => $this->categoriesPayload(true),
        ]);
    }

    public function saveType(Request $request): JsonResponse
    {
        $id = $request->input('id');
        $validated = $request->validate([
            'id' => ['nullable', 'integer', 'exists:mx_support_type,id'],
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['nullable', 'string', 'max:60', Rule::unique('mx_support_type', 'slug')->ignore($id)],
            'description' => ['nullable', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:80'],
            'color' => ['nullable', 'string', 'max:30'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['nullable', 'boolean'],
        ]);

        $slug = filled($validated['slug'] ?? null)
            ? Str::slug($validated['slug'])
            : Str::slug($validated['name']);

        $data = [
            'name' => trim($validated['name']),
            'slug' => $slug ?: 'tip-' . time(),
            'description' => filled($validated['description'] ?? null) ? trim($validated['description']) : null,
            'icon' => filled($validated['icon'] ?? null) ? trim($validated['icon']) : 'fa-light fa-tag',
            'color' => filled($validated['color'] ?? null) ? trim($validated['color']) : 'slate',
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
            'status' => array_key_exists('status', $validated) ? (bool) $validated['status'] : true,
        ];

        if ($id) {
            $type = MxSupportType::findOrFail($id);
            $type->update($data);
        } else {
            $type = MxSupportType::create($data);
        }

        return response()->json([
            'status' => 'success',
            'message' => $id ? 'Talep tipi güncellendi.' : 'Talep tipi eklendi.',
            'types' => $this->typesPayload(true),
            'item' => $type,
        ]);
    }

    public function deleteType(int $id): JsonResponse
    {
        $type = MxSupportType::findOrFail($id);
        $type->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Talep tipi silindi.',
            'types' => $this->typesPayload(true),
        ]);
    }

    protected function applyStatusChange(MxSupport $ticket, int $newStatus, string $actorName): void
    {
        $oldLabel = MxSupport::STATUS_LABELS[$ticket->status] ?? (string) $ticket->status;
        $newLabel = MxSupport::STATUS_LABELS[$newStatus] ?? (string) $newStatus;

        $ticket->status = $newStatus;
        if ($newStatus === MxSupport::STATUS_COMPLETED) {
            $ticket->resolved_at = now();
        } elseif ($newStatus === MxSupport::STATUS_CANCELLED) {
            $ticket->closed_at = now();
        }

        MxSupportMessage::create([
            'support_id' => $ticket->id,
            'sender_type' => 'system',
            'sender_id' => Auth::id(),
            'sender_name' => $actorName,
            'message' => "Durum \"{$oldLabel}\" → \"{$newLabel}\" olarak güncellendi.",
            'is_internal' => false,
        ]);
    }

    /**
     * @param array<int, UploadedFile> $files
     */
    protected function storeAttachments(
        array $files,
        int $supportId,
        ?int $messageId,
        string $uploadedByType,
        ?int $uploadedById,
        ?string $uploadedByName
    ): void {
        if (empty($files)) {
            return;
        }

        $folder = 'tickets/' . $supportId . '/' . now()->format('Ym');
        $disk = Storage::disk('support');

        foreach ($files as $file) {
            if (!$file instanceof UploadedFile || !$file->isValid()) {
                continue;
            }

            $ext = strtolower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: 'bin');
            $storedName = Str::uuid()->toString() . '.' . $ext;
            $path = $disk->putFileAs($folder, $file, $storedName);

            if ($path) {
                MxSupportAttachment::create([
                    'support_id' => $supportId,
                    'message_id' => $messageId,
                    'original_name' => $file->getClientOriginalName(),
                    'stored_name' => $storedName,
                    'path' => $path,
                    'mime_type' => $file->getClientMimeType(),
                    'extension' => $ext,
                    'size' => $file->getSize() ?: 0,
                    'uploaded_by_type' => $uploadedByType,
                    'uploaded_by_id' => $uploadedById,
                    'uploaded_by_name' => $uploadedByName,
                ]);
            }
        }
    }

    protected function queryTickets(array $filters): array
    {
        $query = MxSupport::query()
            ->with(['category', 'type'])
            ->withCount([
                'messages as replies_count' => fn ($q) => $q->where('sender_type', '!=', 'system'),
                'attachments as attachments_count',
            ]);

        if (!empty($filters['status']) && (int) $filters['status'] > 0) {
            $query->where('status', (int) $filters['status']);
        }

        if (!empty($filters['category_id'])) {
            $query->where('category_id', (int) $filters['category_id']);
        }

        if (!empty($filters['type_id'])) {
            $query->where('type_id', (int) $filters['type_id']);
        }

        if (!empty($filters['priority'])) {
            $query->where('priority', $filters['priority']);
        }

        if (!empty($filters['unread_only'])) {
            $query->where('unread_by_staff', true);
        }

        if (!empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('ticket_no', 'like', "%{$search}%")
                    ->orWhere('subject', 'like', "%{$search}%")
                    ->orWhere('sender_company', 'like', "%{$search}%")
                    ->orWhere('sender_name', 'like', "%{$search}%")
                    ->orWhere('sender_email', 'like', "%{$search}%")
                    ->orWhere('message', 'like', "%{$search}%");
            });
        }

        return $query
            ->orderByDesc('unread_by_staff')
            ->orderByRaw("FIELD(priority, 'urgent', 'high', 'normal', 'low')")
            ->orderByDesc('last_reply_at')
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn (MxSupport $ticket) => [
                'id' => $ticket->id,
                'ticket_no' => $ticket->ticket_no,
                'subject' => $ticket->subject,
                'message_preview' => Str::limit(strip_tags($ticket->message), 140),
                'status' => $ticket->status,
                'status_label' => MxSupport::STATUS_LABELS[$ticket->status] ?? '-',
                'priority' => $ticket->priority,
                'priority_label' => MxSupport::PRIORITY_LABELS[$ticket->priority] ?? $ticket->priority,
                'source' => $ticket->source,
                'tenant_id' => $ticket->tenant_id,
                'sender_company' => $ticket->sender_company,
                'sender_name' => $ticket->sender_name,
                'sender_email' => $ticket->sender_email,
                'assigned_user_id' => $ticket->assigned_user_id,
                'assigned_user_name' => $ticket->assigned_user_name,
                'unread_by_staff' => (bool) $ticket->unread_by_staff,
                'last_reply_by' => $ticket->last_reply_by,
                'last_reply_at' => $ticket->last_reply_at?->toAtomString(),
                'created_at' => $ticket->created_at?->toAtomString(),
                'updated_at' => $ticket->updated_at?->toAtomString(),
                'replies_count' => (int) $ticket->replies_count,
                'attachments_count' => (int) $ticket->attachments_count,
                'category' => $ticket->category ? [
                    'id' => $ticket->category->id,
                    'name' => $ticket->category->name,
                    'slug' => $ticket->category->slug,
                    'icon' => $ticket->category->icon,
                    'color' => $ticket->category->color,
                ] : null,
                'type' => $ticket->type ? [
                    'id' => $ticket->type->id,
                    'name' => $ticket->type->name,
                    'slug' => $ticket->type->slug,
                    'icon' => $ticket->type->icon,
                    'color' => $ticket->type->color,
                ] : null,
            ])
            ->values()
            ->all();
    }

    protected function transformTicketDetail(MxSupport $ticket): array
    {
        $initialAttachments = $ticket->attachments
            ->whereNull('message_id')
            ->map(fn (MxSupportAttachment $att) => $this->transformAttachment($att))
            ->values()
            ->all();

        return [
            'id' => $ticket->id,
            'ticket_no' => $ticket->ticket_no,
            'subject' => $ticket->subject,
            'message' => $ticket->message,
            'status' => $ticket->status,
            'status_label' => MxSupport::STATUS_LABELS[$ticket->status] ?? '-',
            'priority' => $ticket->priority,
            'priority_label' => MxSupport::PRIORITY_LABELS[$ticket->priority] ?? $ticket->priority,
            'source' => $ticket->source,
            'tenant_id' => $ticket->tenant_id,
            'sender_company' => $ticket->sender_company,
            'sender_name' => $ticket->sender_name,
            'sender_email' => $ticket->sender_email,
            'assigned_user_id' => $ticket->assigned_user_id,
            'assigned_user_name' => $ticket->assigned_user_name,
            'last_reply_by' => $ticket->last_reply_by,
            'last_reply_at' => $ticket->last_reply_at?->toAtomString(),
            'resolved_at' => $ticket->resolved_at?->toAtomString(),
            'closed_at' => $ticket->closed_at?->toAtomString(),
            'created_at' => $ticket->created_at?->toAtomString(),
            'updated_at' => $ticket->updated_at?->toAtomString(),
            'category' => $ticket->category ? [
                'id' => $ticket->category->id,
                'name' => $ticket->category->name,
                'slug' => $ticket->category->slug,
                'icon' => $ticket->category->icon,
                'color' => $ticket->category->color,
            ] : null,
            'type' => $ticket->type ? [
                'id' => $ticket->type->id,
                'name' => $ticket->type->name,
                'slug' => $ticket->type->slug,
                'icon' => $ticket->type->icon,
                'color' => $ticket->type->color,
            ] : null,
            'initial_attachments' => $initialAttachments,
            'all_attachments' => $ticket->attachments
                ->map(fn (MxSupportAttachment $att) => $this->transformAttachment($att))
                ->values()
                ->all(),
            'messages' => $ticket->messages
                ->map(fn (MxSupportMessage $msg) => [
                    'id' => $msg->id,
                    'sender_type' => $msg->sender_type,
                    'sender_id' => $msg->sender_id,
                    'sender_name' => $msg->sender_name,
                    'message' => $msg->message,
                    'is_internal' => (bool) $msg->is_internal,
                    'created_at' => $msg->created_at?->toAtomString(),
                    'attachments' => $msg->attachments
                        ->map(fn (MxSupportAttachment $att) => $this->transformAttachment($att))
                        ->values()
                        ->all(),
                ])
                ->values()
                ->all(),
        ];
    }

    protected function transformAttachment(MxSupportAttachment $att): array
    {
        return [
            'id' => $att->id,
            'original_name' => $att->original_name,
            'extension' => strtolower((string) $att->extension),
            'mime_type' => $att->mime_type,
            'size' => (int) $att->size,
            'is_image' => $att->isImage(),
            'uploaded_by_type' => $att->uploaded_by_type,
            'uploaded_by_name' => $att->uploaded_by_name,
            'created_at' => $att->created_at?->toAtomString(),
            'download_url' => "/support/attachments/{$att->id}",
            'preview_url' => "/support/attachments/{$att->id}?inline=1",
        ];
    }

    protected function counts(?int $categoryId = null): array
    {
        $base = MxSupport::query();
        if ($categoryId) {
            $base->where('category_id', $categoryId);
        }

        $byStatus = (clone $base)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $unread = (clone $base)->where('unread_by_staff', true)->count();

        $byCategory = MxSupport::query()
            ->selectRaw('category_id, COUNT(*) as total')
            ->groupBy('category_id')
            ->pluck('total', 'category_id');

        return [
            'status_1' => (int) ($byStatus[1] ?? 0),
            'status_2' => (int) ($byStatus[2] ?? 0),
            'status_3' => (int) ($byStatus[3] ?? 0),
            'status_4' => (int) ($byStatus[4] ?? 0),
            'total' => (int) $byStatus->sum(),
            'unread' => (int) $unread,
            'by_category' => $byCategory,
        ];
    }

    protected function categoriesPayload(bool $includeInactive = false): array
    {
        $q = MxSupportCategory::query()->orderBy('sort_order')->orderBy('id');
        if (!$includeInactive) {
            $q->where('status', true);
        }

        return $q->get()->map(fn (MxSupportCategory $c) => [
            'id' => $c->id,
            'name' => $c->name,
            'slug' => $c->slug,
            'description' => $c->description,
            'icon' => $c->icon,
            'color' => $c->color,
            'sort_order' => (int) $c->sort_order,
            'status' => (bool) $c->status,
        ])->values()->all();
    }

    protected function typesPayload(bool $includeInactive = false): array
    {
        $q = MxSupportType::query()->orderBy('sort_order')->orderBy('id');
        if (!$includeInactive) {
            $q->where('status', true);
        }

        return $q->get()->map(fn (MxSupportType $t) => [
            'id' => $t->id,
            'name' => $t->name,
            'slug' => $t->slug,
            'description' => $t->description,
            'icon' => $t->icon,
            'color' => $t->color,
            'sort_order' => (int) $t->sort_order,
            'status' => (bool) $t->status,
        ])->values()->all();
    }

    protected function staffUsers(): array
    {
        return MobixUser::query()
            ->select(['id', 'name', 'email'])
            ->where('status', 1)
            ->orderBy('name')
            ->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
            ])
            ->values()
            ->all();
    }

    public function optimizeReply(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'min:3', 'max:5000'],
            'is_internal' => ['nullable', 'boolean'],
            'tone' => ['nullable', 'string', Rule::in(['professional', 'friendly'])],
        ]);

        $ticket = MxSupport::query()->findOrFail($id);

        $baseUrl = rtrim((string) config('services.mx_ai.url', 'https://ai.mobix.net.tr'), '/');
        $tenantKey = trim((string) config('services.mx_ai.tenant_api_key', ''));
        $adminKey = trim((string) config('services.mx_ai.admin_api_key', ''));
        $tenantId = (int) config('services.mx_ai.tenant_id', 1);
        $timeout = max(5, (int) config('services.mx_ai.timeout', 35));

        if ($tenantKey === '' && $adminKey === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'mx_ai API anahtarı tanımlı değil (.env içinde MX_AI_TENANT_API_KEY ayarlayın).',
            ], 500);
        }

        $isInternal = (bool) ($validated['is_internal'] ?? false);
        $tone = (string) ($validated['tone'] ?? 'professional');
        $subject = trim((string) $ticket->subject);
        $topic = $subject !== '' ? mb_substr("Destek yanıtı: {$subject}", 0, 500) : 'Destek talebi yanıtı düzenleme';
        if (mb_strlen($topic) < 5) {
            $topic = 'Destek talebi yanıtı düzenleme';
        }

        $rawInput = $this->htmlToPlainText((string) $validated['message']);
        if (mb_strlen($rawInput) < 3) {
            return response()->json([
                'status' => 'error',
                'message' => 'AI ile iyileştirme için en az 3 karakter yazın.',
            ], 422);
        }

        $rules = $isInternal
            ? [
                'Bu metin yalnızca destek ekibinin göreceği bir İÇ NOTTUR.',
                'Türkçe yazım ve imla kurallarını düzelt, metni net, öz ve anlaşılır hale getir.',
                'Müşteriye hitap veya kapanış cümlesi ekleme.',
                'Verilen tüm teknik bilgileri ve anlamı koru; olmayan bilgi uydurma.',
                'content alanında yalnızca gerekiyorsa <p>, <br>, <strong>, <em>, <ul>, <ol>, <li>, <code> etiketlerini kullan; başlık etiketi (h1-h6) ve emoji kullanma.',
            ]
            : [
                'Bu metin bir müşteriye/bayiye gönderilecek resmi destek talebi yanıtıdır.',
                "Talep konusu (yalnızca bağlam için, gereksiz yere tekrarlama): {$subject}.",
                'Aşağıdaki taslak yanıtı Türkçe yazım ve imla kurallarına göre düzelt; nazik, açık, çözüm odaklı ve profesyonel hale getir.',
                'Uygun ise kısa bir hitap (ör. "Merhaba,") ve nazik bir kapanış cümlesi ekle; abartılı veya yapay ifadeler kullanma.',
                'Verilen tüm bilgi, tarih, tutar ve teknik detayları eksiksiz koru; olmayan bilgi, söz veya tarih uydurma.',
                'content alanında yalnızca gerekiyorsa <p>, <br>, <strong>, <em>, <ul>, <ol>, <li>, <code> etiketlerini kullan; başlık etiketi (h1-h6) ve emoji kullanma.',
            ];

        $headers = ['Accept' => 'application/json'];
        $payload = [
            'type' => 'rewrite',
            'topic' => $topic,
            'originalText' => mb_substr($rawInput, 0, 5000),
            'extraContext' => mb_substr(implode("\n", $rules), 0, 1000),
            'language' => 'tr',
            'tone' => $tone,
            'htmlStructure' => 'basit',
        ];

        if ($tenantKey !== '') {
            $headers['X-Tenant-Api-Key'] = $tenantKey;
        } else {
            $headers['X-Admin-Api-Key'] = $adminKey;
            $payload['tenant_id'] = $tenantId;
        }

        try {
            $response = Http::withHeaders($headers)
                ->timeout($timeout)
                ->post("{$baseUrl}/api/general/generate", $payload);
        } catch (\Throwable $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'mx_ai servisine ulaşılamadı: ' . $e->getMessage(),
            ], 502);
        }

        if (!$response->successful()) {
            $code = $response->status();
            $apiError = $response->json('error') ?? $response->json('message') ?? 'AI düzenleme işlemi başarısız oldu.';

            $errorMessage = match ($code) {
                401 => 'mx_ai kimlik doğrulaması başarısız (API anahtarını kontrol edin).',
                402 => 'mx_ai kredi bakiyesi yetersiz.',
                403 => 'mx_ai tenant hesabı pasif veya yetkisiz.',
                429 => 'mx_ai istek limiti aşıldı, lütfen biraz sonra tekrar deneyin.',
                default => (string) $apiError,
            };

            return response()->json([
                'status' => 'error',
                'message' => $errorMessage,
            ], $code >= 400 && $code < 600 ? $code : 502);
        }

        $data = $response->json('data');
        $rawContent = is_array($data) ? (string) ($data['content'] ?? '') : '';
        $cleanContent = $this->sanitizeHtml($rawContent);

        if ($this->htmlToPlainText($cleanContent) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'mx_ai boş içerik döndürdü.',
            ], 502);
        }

        return response()->json([
            'status' => 'success',
            'message' => $cleanContent,
            'meta' => $response->json('meta'),
        ]);
    }

    protected function sanitizeHtml(string $html): string
    {
        $trimmed = trim($html);
        if ($trimmed === '') {
            return '';
        }

        $allowed = '<p><br><strong><b><em><i><u><s><code><pre><blockquote><ul><ol><li>';
        $stripped = strip_tags($trimmed, $allowed);

        // Remove all attributes from allowed tags so event handlers / styles cannot slip in.
        $cleaned = preg_replace('/<(\/?)([a-z0-9]+)(?:\s+[^>]*)?>/i', '<$1$2>', $stripped) ?? $stripped;

        return trim($cleaned);
    }

    protected function htmlToPlainText(string $value): string
    {
        if ($value === '') {
            return '';
        }

        $text = preg_replace('/<\s*br\s*\/?>/i', "\n", $value) ?? $value;
        $text = preg_replace('/<\s*li[^>]*>/i', '- ', $text) ?? $text;
        $text = preg_replace('/<\/\s*(p|div|li|h[1-6]|tr)\s*>/i', "\n\n", $text) ?? $text;
        $text = strip_tags($text);
        $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace("/[ \t]+\n/", "\n", $text) ?? $text;
        $text = preg_replace("/\n{3,}/", "\n\n", $text) ?? $text;

        return trim($text);
    }

    protected function servicesList(): array
    {
        return MxService::query()
            ->with('seller:id,name')
            ->select(['id', 'parent_id', 'domain'])
            ->orderBy('domain')
            ->limit(300)
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'parent_id' => $s->parent_id,
                'domain' => $s->domain,
                'name' => $s->seller?->name,
            ])
            ->values()
            ->all();
    }
}
