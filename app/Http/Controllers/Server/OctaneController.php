<?php

namespace App\Http\Controllers\Server;

use App\Http\Controllers\Controller;
use App\Models\Mx\MxOctane;
use App\Services\Server\OctaneManagerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OctaneController extends Controller
{
    public function __construct(
        private readonly OctaneManagerService $manager
    ) {}

    public function index(Request $request): Response
    {
        $currentPort = $this->currentPort($request);
        $servers = $this->loadServerStats($currentPort);

        return Inertia::render('Server/Octane/Index', [
            'servers' => $servers,
            'summary' => $this->manager->buildSummary($servers),
            'hardware' => $this->manager->detectHardware(),
            'detectedProjects' => $this->manager->detectProjects(),
            'currentPort' => $currentPort,
        ]);
    }

    public function hardware(): JsonResponse
    {
        return response()->json($this->manager->detectHardware());
    }

    public function stats(Request $request): JsonResponse
    {
        $currentPort = $this->currentPort($request);
        $servers = $this->loadServerStats($currentPort);

        return response()->json([
            'servers' => $servers,
            'summary' => $this->manager->buildSummary($servers),
            'hardware' => $this->manager->detectHardware(),
            'updated_at' => now()->toIso8601String(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validatePayload($request);

        $octane = MxOctane::create($data);
        $currentPort = $this->currentPort($request);

        return response()->json([
            'message' => "{$octane->name} ({$octane->octane_host}:{$octane->octane_port}) eklendi.",
            'server' => $this->manager->collectStats($octane, $currentPort),
        ], 201);
    }

    public function update(Request $request, MxOctane $octane): JsonResponse
    {
        $data = $this->validatePayload($request, $octane->id);

        $octane->update($data);
        $currentPort = $this->currentPort($request);

        return response()->json([
            'message' => "{$octane->name} güncellendi.",
            'server' => $this->manager->collectStats($octane->fresh(), $currentPort),
        ]);
    }

    public function destroy(MxOctane $octane): JsonResponse
    {
        $label = "{$octane->name} ({$octane->octane_host}:{$octane->octane_port})";
        $octane->delete();

        return response()->json([
            'message' => "{$label} kaydı silindi.",
        ]);
    }

    public function start(Request $request, MxOctane $octane): JsonResponse
    {
        try {
            $result = $this->manager->start($octane);
        } catch (\Throwable $e) {
            report($e);
            $result = [
                'ok' => false,
                'message' => 'Başlatma sırasında beklenmeyen hata: '.$e->getMessage(),
            ];
        }
        $currentPort = $this->currentPort($request);

        return response()->json(array_merge($result, [
            'server' => $this->manager->collectStats($octane->fresh(), $currentPort),
        ]), $result['ok'] ? 200 : 422);
    }

    public function restart(Request $request, MxOctane $octane): JsonResponse
    {
        $mode = $request->input('mode') === 'full' ? 'full' : 'reload';
        $currentPort = $this->currentPort($request);
        try {
            $result = $this->manager->restart($octane, $mode, $currentPort);
        } catch (\Throwable $e) {
            report($e);
            $result = [
                'ok' => false,
                'message' => 'Yeniden başlatma sırasında beklenmeyen hata: '.$e->getMessage(),
            ];
        }

        return response()->json(array_merge($result, [
            'server' => $this->manager->collectStats($octane->fresh(), $currentPort),
        ]), $result['ok'] ? 200 : 422);
    }

    public function stop(Request $request, MxOctane $octane): JsonResponse
    {
        $currentPort = $this->currentPort($request);
        try {
            $result = $this->manager->stop($octane, $currentPort);
        } catch (\Throwable $e) {
            report($e);
            $result = [
                'ok' => false,
                'message' => 'Durdurma sırasında beklenmeyen hata: '.$e->getMessage(),
            ];
        }

        return response()->json(array_merge($result, [
            'server' => $this->manager->collectStats($octane->fresh(), $currentPort),
        ]), $result['ok'] ? 200 : 422);
    }

    public function logs(Request $request, MxOctane $octane): JsonResponse
    {
        $lines = (int) $request->query('lines', 120);

        return response()->json($this->manager->readLogs($octane, $lines));
    }

    private function loadServerStats(?int $currentPort): array
    {
        return MxOctane::query()
            ->orderBy('octane_port')
            ->orderBy('name')
            ->get()
            ->map(fn (MxOctane $octane) => $this->manager->collectStats($octane, $currentPort))
            ->values()
            ->all();
    }

    private function validatePayload(Request $request, ?int $ignoreId = null): array
    {
        $host = trim((string) $request->input('octane_host', '127.0.0.1'));
        $request->merge(['octane_host' => $host]);

        $uniquePort = Rule::unique('mysql.mx_octane', 'octane_port')
            ->where(fn ($query) => $query->where('octane_host', $host));

        if ($ignoreId !== null) {
            $uniquePort->ignore($ignoreId);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'project_path' => ['nullable', 'string', 'max:500'],
            'server' => ['required', 'string', Rule::in(OctaneManagerService::SUPPORTED_SERVERS)],
            'octane_host' => ['required', 'string', 'max:120', 'regex:/^[a-zA-Z0-9.\-:]+$/'],
            'octane_port' => ['required', 'integer', 'min:1', 'max:65535', $uniquePort],
            'workers' => ['nullable', 'integer', 'min:0', 'max:512'],
            'task_workers' => ['nullable', 'integer', 'min:0', 'max:256'],
            'max_requests' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'https' => ['nullable', 'boolean'],
            'watch' => ['nullable', 'boolean'],
            'status' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ], [
            'octane_port.unique' => 'Bu OCTANE_HOST ve OCTANE_PORT kombinasyonu zaten kayıtlı.',
            'octane_host.regex' => 'OCTANE_HOST geçerli bir IP veya hostname olmalıdır.',
        ]);

        $data['project_path'] = isset($data['project_path']) && trim($data['project_path']) !== ''
            ? rtrim(trim($data['project_path']), '/')
            : null;
        $data['workers'] = !empty($data['workers']) ? (int) $data['workers'] : null;
        $data['task_workers'] = !empty($data['task_workers']) ? (int) $data['task_workers'] : null;
        $data['max_requests'] = !empty($data['max_requests']) ? (int) $data['max_requests'] : null;
        $data['https'] = (bool) ($data['https'] ?? false);
        $data['watch'] = (bool) ($data['watch'] ?? false);
        $data['status'] = (bool) ($data['status'] ?? true);

        return $data;
    }

    private function currentPort(Request $request): ?int
    {
        $serverPort = $request->server('SERVER_PORT');
        if ($serverPort && is_numeric($serverPort) && !in_array((int) $serverPort, [80, 443], true)) {
            return (int) $serverPort;
        }

        // Behind a reverse proxy (e.g. Nginx), detect the running Octane port from local state.
        if (PHP_SAPI === 'cli') {
            $statePath = storage_path('logs/octane-server-state.json');
            if (is_readable($statePath)) {
                $state = json_decode((string) @file_get_contents($statePath), true);
                $statePort = $state['state']['port'] ?? null;
                if ($statePort && is_numeric($statePort)) {
                    return (int) $statePort;
                }
            }
        }

        $envPort = env('OCTANE_PORT');
        return $envPort ? (int) $envPort : null;
    }
}
