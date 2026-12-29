<?php

namespace App\Http\Controllers;

use App\Models\MobixDevNote;
use App\Models\MobixDevNoteReply;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DevNoteController extends Controller
{
    public function page(): Response
    {
        return Inertia::render('DevNotes/Index', $this->listPayload());
    }

    public function index(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            ...$this->listPayload(),
        ]);
    }

    /**
     * @return array{notes: array<int, array<string, mixed>>, counts: array<string, int>, version_info: array{latest: ?string, next: string, versions: array<int, array{version: string, count: int}>}}
     */
    protected function listPayload(): array
    {
        $statusRank = ['open' => 0, 'in_progress' => 1, 'fixed' => 2, 'completed' => 3];
        $priorityRank = ['high' => 0, 'normal' => 1, 'low' => 2];

        $notes = MobixDevNote::query()
            ->with('replies')
            ->get()
            ->sort(function (MobixDevNote $a, MobixDevNote $b) use ($statusRank, $priorityRank): int {
                if ((bool) $a->is_pinned !== (bool) $b->is_pinned) {
                    return $a->is_pinned ? -1 : 1;
                }

                $va = trim((string) ($a->version ?? ''));
                $vb = trim((string) ($b->version ?? ''));
                if ($va !== $vb) {
                    if ($va === '') return 1;
                    if ($vb === '') return -1;
                    $cmp = version_compare(ltrim($vb, "vV \t"), ltrim($va, "vV \t"));
                    if ($cmp !== 0) return $cmp;
                }

                $sa = $statusRank[$a->status] ?? 9;
                $sb = $statusRank[$b->status] ?? 9;
                if ($sa !== $sb) return $sa <=> $sb;

                $pa = $priorityRank[$a->priority] ?? 9;
                $pb = $priorityRank[$b->priority] ?? 9;
                if ($pa !== $pb) return $pa <=> $pb;

                return ($b->updated_at?->getTimestamp() ?? 0) <=> ($a->updated_at?->getTimestamp() ?? 0);
            })
            ->values();

        return [
            'notes' => $notes->map(fn (MobixDevNote $note) => $this->transform($note))->values()->all(),
            'counts' => $this->counts(),
            'version_info' => $this->versionInfo(),
        ];
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'project' => ['nullable', 'string', Rule::in(MobixDevNote::PROJECTS)],
            'version' => ['nullable', 'string', 'max:32'],
            'module' => ['nullable', 'string', 'max:80'],
            'title' => ['nullable', 'string', 'max:180'],
            'content' => ['required', 'string', 'max:20000'],
            'type' => ['nullable', 'string', Rule::in(MobixDevNote::TYPES)],
            'status' => ['nullable', 'string', Rule::in(MobixDevNote::STATUSES)],
            'priority' => ['nullable', 'string', Rule::in(MobixDevNote::PRIORITIES)],
            'is_pinned' => ['nullable', 'boolean'],
            'visible_in_seller' => ['nullable', 'boolean'],
            'page_url' => ['nullable', 'string', 'max:255'],
        ]);

        $status = $validated['status'] ?? 'open';
        $user = Auth::user();
        $version = filled($validated['version'] ?? null)
            ? trim((string) $validated['version'])
            : $this->versionInfo()['next'];

        $note = MobixDevNote::create([
            'user_id' => $user?->id,
            'author_name' => $user?->name ?? null,
            'project' => $validated['project'] ?? 'seller',
            'version' => $version,
            'module' => filled($validated['module'] ?? null) ? trim((string) $validated['module']) : null,
            'title' => filled($validated['title'] ?? null) ? trim((string) $validated['title']) : null,
            'content' => $this->sanitizeHtml((string) $validated['content']),
            'type' => $validated['type'] ?? 'note',
            'status' => $status,
            'priority' => $validated['priority'] ?? 'normal',
            'is_pinned' => (bool) ($validated['is_pinned'] ?? false),
            'visible_in_seller' => (bool) ($validated['visible_in_seller'] ?? true),
            'page_url' => filled($validated['page_url'] ?? null) ? trim((string) $validated['page_url']) : null,
            'fixed_at' => in_array($status, ['fixed', 'completed'], true) ? now() : null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Geliştirme notu eklendi.',
            'note' => $this->transform($note),
            'counts' => $this->counts(),
            'version_info' => $this->versionInfo(),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);

        $validated = $request->validate([
            'project' => ['nullable', 'string', Rule::in(MobixDevNote::PROJECTS)],
            'version' => ['nullable', 'string', 'max:32'],
            'module' => ['nullable', 'string', 'max:80'],
            'title' => ['nullable', 'string', 'max:180'],
            'content' => ['required', 'string', 'max:20000'],
            'type' => ['nullable', 'string', Rule::in(MobixDevNote::TYPES)],
            'status' => ['nullable', 'string', Rule::in(MobixDevNote::STATUSES)],
            'priority' => ['nullable', 'string', Rule::in(MobixDevNote::PRIORITIES)],
            'visible_in_seller' => ['nullable', 'boolean'],
            'page_url' => ['nullable', 'string', 'max:255'],
        ]);

        $status = $validated['status'] ?? $note->status;

        $note->update([
            'project' => $validated['project'] ?? $note->project,
            'version' => array_key_exists('version', $validated)
                ? (filled($validated['version']) ? trim((string) $validated['version']) : null)
                : $note->version,
            'module' => array_key_exists('module', $validated)
                ? (filled($validated['module']) ? trim((string) $validated['module']) : null)
                : $note->module,
            'title' => filled($validated['title'] ?? null) ? trim((string) $validated['title']) : null,
            'content' => $this->sanitizeHtml((string) $validated['content']),
            'type' => $validated['type'] ?? $note->type,
            'status' => $status,
            'priority' => $validated['priority'] ?? $note->priority,
            'visible_in_seller' => array_key_exists('visible_in_seller', $validated)
                ? (bool) $validated['visible_in_seller']
                : $note->visible_in_seller,
            'page_url' => array_key_exists('page_url', $validated)
                ? (filled($validated['page_url']) ? trim((string) $validated['page_url']) : null)
                : $note->page_url,
            'fixed_at' => in_array($status, ['fixed', 'completed'], true) ? ($note->fixed_at ?? now()) : null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Not güncellendi.',
            'note' => $this->transform($note->fresh()),
            'counts' => $this->counts(),
            'version_info' => $this->versionInfo(),
        ]);
    }

    public function setStatus(Request $request, int $id): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);

        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(MobixDevNote::STATUSES)],
        ]);

        $status = $validated['status'];
        $note->update([
            'status' => $status,
            'fixed_at' => in_array($status, ['fixed', 'completed'], true) ? ($note->fixed_at ?? now()) : null,
        ]);

        return response()->json([
            'status' => 'success',
            'note' => $this->transform($note->fresh()),
            'counts' => $this->counts(),
        ]);
    }

    public function togglePin(int $id): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);
        $note->update(['is_pinned' => ! $note->is_pinned]);

        return response()->json([
            'status' => 'success',
            'note' => $this->transform($note->fresh()),
            'counts' => $this->counts(),
        ]);
    }

    public function toggleSellerVisibility(int $id): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);
        $note->update(['visible_in_seller' => ! $note->visible_in_seller]);

        return response()->json([
            'status' => 'success',
            'note' => $this->transform($note->fresh()),
            'counts' => $this->counts(),
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);
        $note->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Not silindi.',
            'counts' => $this->counts(),
            'version_info' => $this->versionInfo(),
        ]);
    }

    public function storeReply(Request $request, int $id): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);

        $validated = $request->validate([
            'content' => ['required', 'string', 'max:20000'],
            'status' => ['nullable', 'string', Rule::in(MobixDevNote::STATUSES)],
            'visible_in_seller' => ['nullable', 'boolean'],
        ]);

        $cleanContent = $this->sanitizeHtml((string) $validated['content']);
        if ($this->htmlToPlainText($cleanContent) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Alt not içeriği boş olamaz.',
            ], 422);
        }

        $user = Auth::user();
        $nextStatus = $validated['status'] ?? null;

        MobixDevNoteReply::create([
            'dev_note_id' => $note->id,
            'user_id' => $user?->id,
            'author_name' => $user?->name ?? null,
            'status' => $nextStatus,
            'content' => $cleanContent,
            'visible_in_seller' => (bool) ($validated['visible_in_seller'] ?? $note->visible_in_seller),
        ]);

        if ($nextStatus !== null) {
            $note->update([
                'status' => $nextStatus,
                'fixed_at' => in_array($nextStatus, ['fixed', 'completed'], true) ? ($note->fixed_at ?? now()) : null,
            ]);
        } else {
            $note->touch();
        }

        $fresh = $note->fresh('replies');

        return response()->json([
            'status' => 'success',
            'message' => 'Alt not eklendi.',
            'note' => $this->transform($fresh),
            'counts' => $this->counts(),
        ], 201);
    }

    public function updateReply(Request $request, int $id, int $replyId): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);
        $reply = MobixDevNoteReply::query()
            ->where('dev_note_id', $note->id)
            ->findOrFail($replyId);

        $validated = $request->validate([
            'content' => ['required', 'string', 'max:20000'],
            'status' => ['nullable', 'string', Rule::in(MobixDevNote::STATUSES)],
        ]);

        $cleanContent = $this->sanitizeHtml((string) $validated['content']);
        if ($this->htmlToPlainText($cleanContent) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Alt not içeriği boş olamaz.',
            ], 422);
        }

        $nextStatus = array_key_exists('status', $validated) ? ($validated['status'] ?: null) : $reply->status;

        $reply->update([
            'content' => $cleanContent,
            'status' => $nextStatus,
        ]);

        $latestReplyId = $note->replies()->latest('id')->value('id');
        if ($nextStatus !== null && (int) $latestReplyId === (int) $reply->id) {
            $note->update([
                'status' => $nextStatus,
                'fixed_at' => in_array($nextStatus, ['fixed', 'completed'], true) ? ($note->fixed_at ?? now()) : null,
            ]);
        }

        $fresh = $note->fresh('replies');

        return response()->json([
            'status' => 'success',
            'message' => 'Alt not güncellendi.',
            'note' => $this->transform($fresh),
            'counts' => $this->counts(),
        ]);
    }

    public function destroyReply(int $id, int $replyId): JsonResponse
    {
        $note = MobixDevNote::query()->findOrFail($id);
        $reply = MobixDevNoteReply::query()
            ->where('dev_note_id', $note->id)
            ->findOrFail($replyId);
        $reply->delete();

        $fresh = $note->fresh('replies');

        return response()->json([
            'status' => 'success',
            'message' => 'Alt not silindi.',
            'note' => $this->transform($fresh),
            'counts' => $this->counts(),
        ]);
    }

    public function renameVersion(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'old_version' => ['required', 'string', 'max:32'],
            'new_version' => ['required', 'string', 'max:32'],
        ]);

        $oldVersion = trim((string) $validated['old_version']);
        $newVersion = trim((string) $validated['new_version']);

        if ($oldVersion === '' || $newVersion === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Eski ve yeni sürüm bilgisi boş olamaz.',
            ], 422);
        }

        $updatedCount = MobixDevNote::query()
            ->where('version', $oldVersion)
            ->update(['version' => $newVersion]);

        return response()->json([
            'status' => 'success',
            'message' => "{$updatedCount} kaydın sürümü '{$newVersion}' olarak güncellendi.",
            'updated_count' => $updatedCount,
            'version_info' => $this->versionInfo(),
        ]);
    }

    public function optimize(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'content' => ['required', 'string', 'min:3', 'max:20000'],
            'title' => ['nullable', 'string', 'max:180'],
            'type' => ['nullable', 'string', Rule::in(MobixDevNote::TYPES)],
            'project' => ['nullable', 'string', Rule::in(MobixDevNote::PROJECTS)],
            'version' => ['nullable', 'string', 'max:32'],
            'module' => ['nullable', 'string', 'max:80'],
        ]);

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

        $typeLabels = [
            'bug' => 'Sorun / Hata',
            'feature' => 'Yeni Özellik / Geliştirme',
            'improvement' => 'İyileştirme',
            'todo' => 'Yapılacak',
            'note' => 'Geliştirme Notu',
        ];

        $typeLabel = $typeLabels[$validated['type'] ?? 'note'] ?? 'Geliştirme Notu';
        $titleInput = trim((string) ($validated['title'] ?? ''));

        $topic = $titleInput !== '' ? mb_substr($titleInput, 0, 500) : 'Kısa sürüm notu metin düzenleme';
        if (mb_strlen($topic) < 5) {
            $topic = 'Kısa sürüm notu metin düzenleme';
        }

        $extraContext = mb_substr(implode("\n", [
            "Notun bağlamı (yalnızca üslup için, metinde tekrarlama): {$typeLabel}.",
            'Aşağıdaki ham notu Türkçe yazım ve imla kurallarına göre düzelt, akıcı ve profesyonel hale getir.',
            'KESİN KURALLAR:',
            '- Metinde veya başlıkta sürüm numarası (v1.0, v1.1 vb.), panel/site adı ("Seller Paneli", "Mobix Panel", "seller.mobix.net.tr" vb.) veya modül/kategori adını KESİNLİKLE yazma; bunlar arayüzde zaten ayrıca etiket olarak gösteriliyor.',
            '- "Sürümü kapsamında", "geliştirmesi yapılmıştır", "panelinde" gibi yapay giriş/kalıp cümleler kurma.',
            '- Doğrudan yapılan işi, değişikliği, sorunu veya düzeltmeyi sade ve net şekilde anlat.',
            '- Başlık (title) çok kısa ve doğal olsun (maks. 3-6 kelime); sonuna "Geliştirmesi", "Düzeltmesi", "Güncellemesi" gibi tekrarlayan ekler koyma.',
            '- Verilen tüm teknik detayları koru; olmayan bilgi uydurma, metni gereksiz yere uzatma.',
            '- content alanında yalnızca gerekiyorsa <p>, <br>, <strong>, <em>, <ul>, <ol>, <li>, <code> etiketlerini kullan; başlık etiketi (h1-h6) ve emoji kullanma.',
        ]), 0, 1000);

        $headers = ['Accept' => 'application/json'];
        $payload = [
            'type' => 'rewrite',
            'topic' => $topic,
            'originalText' => mb_substr($this->htmlToPlainText((string) $validated['content']), 0, 5000),
            'extraContext' => $extraContext,
            'language' => 'tr',
            'tone' => 'professional',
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

        if (! $response->successful()) {
            $code = $response->status();
            $apiError = $response->json('error') ?? $response->json('message') ?? 'AI iyileştirme işlemi başarısız oldu.';

            $message = match ($code) {
                401 => 'mx_ai kimlik doğrulaması başarısız (API anahtarını kontrol edin).',
                402 => 'mx_ai kredi bakiyesi yetersiz.',
                403 => 'mx_ai tenant hesabı pasif veya yetkisiz.',
                429 => 'mx_ai istek limiti aşıldı, lütfen biraz sonra tekrar deneyin.',
                default => (string) $apiError,
            };

            return response()->json([
                'status' => 'error',
                'message' => $message,
            ], $code >= 400 && $code < 600 ? $code : 502);
        }

        $data = $response->json('data');
        $rawContent = is_array($data) ? (string) ($data['content'] ?? '') : '';
        $rawTitle = is_array($data) ? trim((string) ($data['title'] ?? '')) : '';

        $cleanContent = $this->sanitizeHtml($rawContent);
        $cleanTitle = $this->htmlToPlainText($rawTitle);

        if ($this->htmlToPlainText($cleanContent) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'mx_ai boş içerik döndürdü.',
            ], 502);
        }

        return response()->json([
            'status' => 'success',
            'title' => $cleanTitle !== '' ? mb_substr($cleanTitle, 0, 180) : null,
            'content' => $cleanContent,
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
        $text = preg_replace('/<\s*li[^>]*>/i', '• ', $text) ?? $text;
        $text = preg_replace('/<\/\s*(p|div|li|h[1-6]|tr)\s*>/i', "\n", $text) ?? $text;
        $text = strip_tags($text);
        $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace("/[ \t]+\n/", "\n", $text) ?? $text;
        $text = preg_replace("/\n{3,}/", "\n\n", $text) ?? $text;

        return trim($text);
    }

    /**
     * @return array<string, mixed>
     */
    protected function transform(MobixDevNote $note): array
    {
        return [
            'id' => $note->id,
            'author_name' => $note->author_name,
            'project' => $note->project,
            'version' => $note->version,
            'module' => $note->module,
            'title' => $note->title,
            'content' => $note->content,
            'type' => $note->type,
            'status' => $note->status,
            'priority' => $note->priority,
            'is_pinned' => (bool) $note->is_pinned,
            'visible_in_seller' => (bool) $note->visible_in_seller,
            'page_url' => $note->page_url,
            'fixed_at' => $note->fixed_at?->toAtomString(),
            'created_at' => $note->created_at?->toAtomString(),
            'updated_at' => $note->updated_at?->toAtomString(),
            'replies' => ($note->relationLoaded('replies') ? $note->replies : $note->replies()->get())
                ->map(fn (MobixDevNoteReply $reply) => [
                    'id' => $reply->id,
                    'author_name' => $reply->author_name,
                    'status' => $reply->status,
                    'content' => $reply->content,
                    'visible_in_seller' => (bool) $reply->visible_in_seller,
                    'created_at' => $reply->created_at?->toAtomString(),
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * @return array<string, int>
     */
    protected function counts(): array
    {
        return [
            'total' => MobixDevNote::count(),
            'open' => MobixDevNote::where('status', 'open')->count(),
            'in_progress' => MobixDevNote::where('status', 'in_progress')->count(),
            'fixed' => MobixDevNote::where('status', 'fixed')->count(),
            'completed' => MobixDevNote::where('status', 'completed')->count(),
            'bugs_open' => MobixDevNote::where('type', 'bug')->whereNotIn('status', ['fixed', 'completed'])->count(),
            'pinned' => MobixDevNote::where('is_pinned', true)->count(),
        ];
    }

    /**
     * Mevcut sürümleri ve otomatik bir sonraki sürüm önerisini döndürür.
     *
     * @return array{latest: ?string, next: string, versions: array<int, array{version: string, count: int}>}
     */
    protected function versionInfo(): array
    {
        $rows = MobixDevNote::query()
            ->selectRaw('version, COUNT(*) as total')
            ->whereNotNull('version')
            ->where('version', '!=', '')
            ->groupBy('version')
            ->get()
            ->map(fn ($row) => [
                'version' => (string) $row->version,
                'count' => (int) $row->total,
            ])
            ->values()
            ->all();

        usort($rows, function (array $a, array $b): int {
            $na = ltrim($a['version'], "vV \t");
            $nb = ltrim($b['version'], "vV \t");

            return version_compare($nb, $na);
        });

        $latest = $rows[0]['version'] ?? null;

        return [
            'latest' => $latest,
            'next' => $this->incrementVersion($latest),
            'versions' => $rows,
        ];
    }

    protected function incrementVersion(?string $version): string
    {
        if ($version === null || trim($version) === '') {
            return 'v1.00';
        }

        $trimmed = trim($version);
        if (preg_match('/^(v?)(\d+(?:\.\d+)*)(.*)$/i', $trimmed, $m)) {
            $prefix = $m[1] !== '' ? $m[1] : 'v';
            $rawParts = explode('.', $m[2]);
            $suffix = $m[3];

            $lastIdx = count($rawParts) - 1;
            $nextNum = ((int) $rawParts[$lastIdx]) + 1;
            $padWidth = $lastIdx > 0 ? max(2, strlen($rawParts[$lastIdx])) : strlen($rawParts[$lastIdx]);
            $rawParts[$lastIdx] = str_pad((string) $nextNum, $padWidth, '0', STR_PAD_LEFT);

            return $prefix . implode('.', $rawParts) . $suffix;
        }

        return $trimmed . '.01';
    }
}
