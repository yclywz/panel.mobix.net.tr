<?php

namespace App\Services\Server;

use App\Models\Mx\MxOctane;
use Illuminate\Support\Facades\Process;

class OctaneManagerService
{
    public const SUPPORTED_SERVERS = ['swoole', 'roadrunner', 'frankenphp'];

    public function detectHardware(): array
    {
        $cpuInfo = @file_get_contents('/proc/cpuinfo') ?: '';
        preg_match_all('/^processor\s*:/m', $cpuInfo, $processors);
        $hostCores = max(1, count($processors[0]) ?: (int) (getenv('NUMBER_OF_PROCESSORS') ?: 1));
        $cpuCores = $hostCores;

        $memoryInfo = @file_get_contents('/proc/meminfo') ?: '';
        preg_match('/^MemTotal:\s+(\d+)\s+kB/im', $memoryInfo, $memoryMatch);
        $hostMemoryBytes = max(512 * 1024 ** 2, ((int) ($memoryMatch[1] ?? 0)) * 1024);
        if ($hostMemoryBytes <= 512 * 1024 ** 2) {
            $hostMemoryBytes = 8 * 1024 ** 3;
        }
        $memoryBytes = $hostMemoryBytes;

        preg_match('/^MemAvailable:\s+(\d+)\s+kB/im', $memoryInfo, $availMatch);
        $availableBytes = isset($availMatch[1]) ? ((int) $availMatch[1]) * 1024 : null;

        $cpuMax = @file_get_contents('/sys/fs/cgroup/cpu.max');
        if ($cpuMax !== false) {
            [$quota, $period] = array_pad(preg_split('/\s+/', trim($cpuMax)), 2, null);
            if ($quota !== null && $quota !== 'max' && (int) $quota > 0 && (int) $period > 0) {
                $cpuCores = min($cpuCores, max(1, (int) ceil((int) $quota / (int) $period)));
            }
        } else {
            $quota = @file_get_contents('/sys/fs/cgroup/cpu/cpu.cfs_quota_us');
            $period = @file_get_contents('/sys/fs/cgroup/cpu/cpu.cfs_period_us');
            if ((int) $quota > 0 && (int) $period > 0) {
                $cpuCores = min($cpuCores, max(1, (int) ceil((int) $quota / (int) $period)));
            }
        }

        $cgroupMemory = @file_get_contents('/sys/fs/cgroup/memory.max');
        if ($cgroupMemory === false || trim($cgroupMemory) === 'max') {
            $cgroupMemory = @file_get_contents('/sys/fs/cgroup/memory/memory.limit_in_bytes');
        }
        if ($cgroupMemory !== false && is_numeric(trim($cgroupMemory))) {
            $limit = (int) trim($cgroupMemory);
            if ($limit >= 512 * 1024 ** 2 && $limit < $memoryBytes) {
                $memoryBytes = $limit;
            }
        }

        $loadAvg = function_exists('sys_getloadavg') ? (sys_getloadavg() ?: [0, 0, 0]) : [0, 0, 0];

        return [
            'cpuCores' => $cpuCores,
            'ramGb' => round($memoryBytes / 1024 ** 3, 1),
            'ramAvailableGb' => $availableBytes !== null ? round(min($availableBytes, $memoryBytes) / 1024 ** 3, 1) : null,
            'hostCpuCores' => $hostCores,
            'hostRamGb' => round($hostMemoryBytes / 1024 ** 3, 1),
            'loadAvg' => array_map(fn ($v) => round((float) $v, 2), $loadAvg),
            'limitedByContainer' => $cpuCores < $hostCores || $memoryBytes < $hostMemoryBytes,
            'platform' => PHP_OS_FAMILY.' '.php_uname('r').' ('.php_uname('m').')',
        ];
    }

    public function detectProjects(): array
    {
        $roots = ['/www/wwwroot'];
        $projects = [];

        foreach ($roots as $root) {
            if (!is_dir($root)) {
                continue;
            }
            $entries = @scandir($root) ?: [];
            foreach ($entries as $entry) {
                if ($entry === '.' || $entry === '..') {
                    continue;
                }
                $fullPath = $root.'/'.$entry;
                if (is_dir($fullPath) && is_file($fullPath.'/artisan')) {
                    $envHost = null;
                    $envPort = null;
                    $envServer = null;
                    $envPath = $fullPath.'/.env';
                    if (is_readable($envPath)) {
                        $envContent = @file_get_contents($envPath) ?: '';
                        if (preg_match('/^OCTANE_HOST=(.+)$/m', $envContent, $m)) {
                            $envHost = trim($m[1], " \t\n\r\"'");
                        }
                        if (preg_match('/^OCTANE_PORT=(\d+)$/m', $envContent, $m)) {
                            $envPort = (int) $m[1];
                        }
                        if (preg_match('/^OCTANE_SERVER=(.+)$/m', $envContent, $m)) {
                            $envServer = trim($m[1], " \t\n\r\"'");
                        }
                    }

                    $projects[] = [
                        'name' => $entry,
                        'path' => $fullPath,
                        'has_octane' => is_file($fullPath.'/config/octane.php'),
                        'octane_host' => $envHost,
                        'octane_port' => $envPort,
                        'server' => $envServer,
                    ];
                }
            }
        }

        return $projects;
    }

    /**
     * Collect live runtime statistics for a single MxOctane record.
     */
    public function collectStats(MxOctane $octane, ?int $currentPort = null): array
    {
        $host = trim((string) $octane->octane_host) ?: '127.0.0.1';
        $port = (int) $octane->octane_port;
        $connectHost = $this->resolveConnectHost($host);
        $projectPath = $octane->project_path ? rtrim($octane->project_path, '/') : null;

        $tcp = $this->probeTcp($connectHost, $port);
        $http = $tcp['reachable'] ? $this->probeHttp($connectHost, $port, (bool) $octane->https) : [
            'status' => null,
            'latency_ms' => null,
            'server_header' => null,
            'error' => null,
        ];

        $stateData = $this->readStateFile($projectPath);
        $statePort = isset($stateData['state']['port']) ? (int) $stateData['state']['port'] : null;
        $stateMatchesPort = $statePort !== null && $statePort === $port;

        $masterPid = $this->findMasterPid($port, $stateMatchesPort ? ($stateData['masterProcessId'] ?? null) : null);
        $processStats = $masterPid ? $this->inspectProcessTree($masterPid) : $this->emptyProcessStats();

        $connections = $this->countConnections($port);
        $logInfo = $this->inspectLogFile($projectPath, $port);

        $isRunning = $tcp['reachable'] || ($masterPid !== null && $this->isPidAlive($masterPid));
        $statusCode = $isRunning
            ? ($tcp['reachable'] ? 'running' : 'degraded')
            : 'stopped';

        $stateOptions = $stateData['state']['defaultServerOptions'] ?? [];

        return [
            'id' => $octane->id,
            'name' => $octane->name,
            'project_path' => $projectPath,
            'server' => $octane->server,
            'octane_host' => $host,
            'octane_port' => $port,
            'workers' => $octane->workers,
            'task_workers' => $octane->task_workers,
            'max_requests' => $octane->max_requests,
            'https' => (bool) $octane->https,
            'watch' => (bool) $octane->watch,
            'status' => (bool) $octane->status,
            'last_action' => $octane->last_action,
            'last_action_at' => $octane->last_action_at?->toIso8601String(),
            'notes' => $octane->notes,
            'is_current_panel' => $currentPort !== null && $currentPort === $port && $this->isSameHost($host, ['127.0.0.1', 'localhost', '0.0.0.0']),
            'runtime' => [
                'state' => $statusCode,
                'running' => $isRunning,
                'tcp_reachable' => $tcp['reachable'],
                'tcp_latency_ms' => $tcp['latency_ms'],
                'tcp_error' => $tcp['error'],
                'http_status' => $http['status'],
                'http_latency_ms' => $http['latency_ms'],
                'server_header' => $http['server_header'],
                'active_connections' => $connections,
                'master_pid' => $masterPid,
                'manager_pid' => $stateMatchesPort ? ($stateData['managerProcessId'] ?? null) : $processStats['manager_pid'],
                'process_count' => $processStats['total_processes'],
                'worker_count' => $processStats['worker_count'],
                'task_worker_count' => $processStats['task_worker_count'],
                'configured_workers' => $stateMatchesPort ? ($stateData['state']['workers'] ?? $octane->workers) : $octane->workers,
                'configured_task_workers' => $stateMatchesPort ? ($stateData['state']['taskWorkers'] ?? $octane->task_workers) : $octane->task_workers,
                'configured_max_requests' => $stateMatchesPort ? (int) ($stateData['state']['maxRequests'] ?? ($octane->max_requests ?: 0)) : $octane->max_requests,
                'reactor_threads' => $stateMatchesPort ? ($stateOptions['reactor_num'] ?? null) : null,
                'total_rss_mb' => $processStats['total_rss_mb'],
                'avg_worker_rss_mb' => $processStats['avg_worker_rss_mb'],
                'peak_worker_rss_mb' => $processStats['peak_worker_rss_mb'],
                'total_cpu_pct' => $processStats['total_cpu_pct'],
                'uptime_seconds' => $processStats['uptime_seconds'],
                'uptime_human' => $this->formatUptime($processStats['uptime_seconds']),
                'state_file_found' => $stateData !== null,
                'state_port_mismatch' => $statePort !== null && $statePort !== $port,
                'log_file' => $logInfo['path'],
                'log_size_kb' => $logInfo['size_kb'],
                'log_updated_at' => $logInfo['updated_at'],
                'has_artisan' => $projectPath ? is_file($projectPath.'/artisan') : false,
                'can_control' => $projectPath !== null && is_file($projectPath.'/artisan') && $this->isLocalHost($host),
                'checked_at' => now()->toIso8601String(),
            ],
        ];
    }

    public function buildSummary(array $items): array
    {
        $total = count($items);
        $running = 0;
        $stopped = 0;
        $degraded = 0;
        $workers = 0;
        $taskWorkers = 0;
        $rssMb = 0.0;
        $cpuPct = 0.0;
        $connections = 0;
        $latencies = [];

        foreach ($items as $item) {
            $rt = $item['runtime'];
            if ($rt['state'] === 'running') {
                $running++;
            } elseif ($rt['state'] === 'degraded') {
                $degraded++;
            } else {
                $stopped++;
            }
            $workers += (int) $rt['worker_count'];
            $taskWorkers += (int) $rt['task_worker_count'];
            $rssMb += (float) $rt['total_rss_mb'];
            $cpuPct += (float) $rt['total_cpu_pct'];
            $connections += (int) $rt['active_connections'];
            if ($rt['http_latency_ms'] !== null) {
                $latencies[] = (float) $rt['http_latency_ms'];
            } elseif ($rt['tcp_latency_ms'] !== null) {
                $latencies[] = (float) $rt['tcp_latency_ms'];
            }
        }

        return [
            'total' => $total,
            'running' => $running,
            'stopped' => $stopped,
            'degraded' => $degraded,
            'total_workers' => $workers,
            'total_task_workers' => $taskWorkers,
            'total_rss_mb' => round($rssMb, 1),
            'total_cpu_pct' => round($cpuPct, 1),
            'total_connections' => $connections,
            'avg_latency_ms' => count($latencies) ? round(array_sum($latencies) / count($latencies), 1) : null,
        ];
    }

    public function start(MxOctane $octane): array
    {
        $validation = $this->validateControllable($octane);
        if (!$validation['ok']) {
            return $validation;
        }

        $host = trim($octane->octane_host) ?: '127.0.0.1';
        $port = (int) $octane->octane_port;
        $connectHost = $this->resolveConnectHost($host);

        if ($this->probeTcp($connectHost, $port)['reachable']) {
            return [
                'ok' => false,
                'message' => "{$host}:{$port} portu zaten çalışıyor.",
            ];
        }

        $projectPath = rtrim($octane->project_path, '/');
        $logDir = $projectPath.'/storage/logs';
        if (!is_dir($logDir)) {
            @mkdir($logDir, 0775, true);
        }
        $logFile = $logDir.'/octane-'.$port.'.log';

        $phpBin = $this->resolvePhpBinary();
        $server = in_array($octane->server, self::SUPPORTED_SERVERS, true) ? $octane->server : 'swoole';

        $args = [
            $phpBin,
            'artisan',
            'octane:start',
            '--server='.$server,
            '--host='.$host,
            '--port='.$port,
        ];

        if ($octane->workers && $octane->workers > 0) {
            $args[] = '--workers='.$octane->workers;
        }
        if ($octane->task_workers && $octane->task_workers > 0) {
            $args[] = '--task-workers='.$octane->task_workers;
        }
        if ($octane->max_requests && $octane->max_requests > 0) {
            $args[] = '--max-requests='.$octane->max_requests;
        }
        if ($octane->https && $server === 'frankenphp') {
            $args[] = '--https';
        }
        if ($octane->watch) {
            $args[] = '--watch';
        }

        $escapedCmd = implode(' ', array_map('escapeshellarg', $args));
        $launcher = is_executable('/usr/bin/setsid') ? '/usr/bin/setsid nohup' : 'nohup';
        $shell = sprintf(
            'cd %s && %s %s >> %s 2>&1 < /dev/null & echo $!',
            escapeshellarg($projectPath),
            $launcher,
            $escapedCmd,
            escapeshellarg($logFile)
        );

        $result = Process::run($shell);
        if (!$result->successful()) {
            return [
                'ok' => false,
                'message' => 'Octane başlatma komutu başarısız oldu: '.trim($result->errorOutput() ?: $result->output()),
            ];
        }

        // Wait up to 6 seconds for the port to bind.
        $started = false;
        for ($i = 0; $i < 24; $i++) {
            usleep(250000);
            if ($this->probeTcp($connectHost, $port)['reachable']) {
                $started = true;
                break;
            }
        }

        $octane->forceFill([
            'last_action' => 'start',
            'last_action_at' => now(),
        ])->save();

        if (!$started) {
            $tail = $this->readLogTail($logFile, 12);
            $tailHint = !empty($tail) ? ' Son log: '.end($tail) : '';
            return [
                'ok' => false,
                'message' => 'Başlatma komutu gönderildi ancak port 6 saniye içinde açılmadı. Log dosyasını kontrol edin.'.$tailHint,
                'log_tail' => $tail,
            ];
        }

        return [
            'ok' => true,
            'message' => "{$octane->name} ({$host}:{$port}) başarıyla başlatıldı.",
        ];
    }

    public function stop(MxOctane $octane, ?int $currentPort = null): array
    {
        $host = trim($octane->octane_host) ?: '127.0.0.1';
        $port = (int) $octane->octane_port;

        if (!$this->isLocalHost($host)) {
            return [
                'ok' => false,
                'message' => 'Yalnızca yerel (127.0.0.1 / localhost / 0.0.0.0) Octane sunucuları panelden kontrol edilebilir.',
            ];
        }

        $projectPath = $octane->project_path ? rtrim($octane->project_path, '/') : null;
        $stateData = $this->readStateFile($projectPath);
        $statePort = isset($stateData['state']['port']) ? (int) $stateData['state']['port'] : null;
        $stateMatchesPort = $statePort !== null && $statePort === $port;
        $masterPid = $this->findMasterPid($port, $stateMatchesPort ? ($stateData['masterProcessId'] ?? null) : null);

        $isSelf = $currentPort !== null && $currentPort === $port;

        if (!$masterPid && !$this->probeTcp($this->resolveConnectHost($host), $port)['reachable']) {
            $octane->forceFill([
                'last_action' => 'stop',
                'last_action_at' => now(),
            ])->save();

            return [
                'ok' => true,
                'message' => "{$octane->name} ({$host}:{$port}) zaten durdurulmuş durumda.",
            ];
        }

        if ($isSelf) {
            $this->scheduleDeferredStop($projectPath, $octane->server, $masterPid, $stateMatchesPort);
            $octane->forceFill([
                'last_action' => 'stop',
                'last_action_at' => now(),
            ])->save();

            return [
                'ok' => true,
                'deferred' => true,
                'message' => "{$octane->name} panelin kendi portu üzerinde çalışıyor. Durdurma komutu 1 saniye içinde yürütülecek.",
            ];
        }

        $stopped = $this->executeStopNow($projectPath, $octane->server, $masterPid, $stateMatchesPort, $host, $port);

        $octane->forceFill([
            'last_action' => 'stop',
            'last_action_at' => now(),
        ])->save();

        return $stopped;
    }

    public function restart(MxOctane $octane, string $mode = 'reload', ?int $currentPort = null): array
    {
        $validation = $this->validateControllable($octane);
        if (!$validation['ok']) {
            return $validation;
        }

        $host = trim($octane->octane_host) ?: '127.0.0.1';
        $port = (int) $octane->octane_port;
        $connectHost = $this->resolveConnectHost($host);
        $projectPath = rtrim($octane->project_path, '/');
        $stateData = $this->readStateFile($projectPath);
        $statePort = isset($stateData['state']['port']) ? (int) $stateData['state']['port'] : null;
        $stateMatchesPort = $statePort !== null && $statePort === $port;
        $masterPid = $this->findMasterPid($port, $stateMatchesPort ? ($stateData['masterProcessId'] ?? null) : null);
        $isRunning = $masterPid !== null || $this->probeTcp($connectHost, $port)['reachable'];

        // Not running yet -> just start it.
        if (!$isRunning) {
            return $this->start($octane);
        }

        $isSelf = $currentPort !== null && $currentPort === $port;

        // Graceful reload (zero downtime)
        if ($mode !== 'full') {
            $server = in_array($octane->server, self::SUPPORTED_SERVERS, true) ? $octane->server : 'swoole';

            if ($stateMatchesPort && is_file($projectPath.'/artisan')) {
                $phpBin = $this->resolvePhpBinary();
                $result = Process::path($projectPath)->timeout(15)->run([
                    $phpBin,
                    'artisan',
                    'octane:reload',
                    '--server='.$server,
                ]);

                if ($result->successful()) {
                    $octane->forceFill([
                        'last_action' => 'restart',
                        'last_action_at' => now(),
                    ])->save();

                    return [
                        'ok' => true,
                        'mode' => 'reload',
                        'message' => "{$octane->name} ({$host}:{$port}) worker'ları kesintisiz yenilendi (reload).",
                    ];
                }
            }

            // Fallback: send SIGUSR1 directly to Swoole master process.
            if ($masterPid && $server === 'swoole' && $this->isOctaneProcess($masterPid)) {
                $ok = function_exists('posix_kill')
                    ? @posix_kill($masterPid, defined('SIGUSR1') ? SIGUSR1 : 10)
                    : Process::run('kill -USR1 '.(int) $masterPid)->successful();

                if ($ok) {
                    $octane->forceFill([
                        'last_action' => 'restart',
                        'last_action_at' => now(),
                    ])->save();

                    return [
                        'ok' => true,
                        'mode' => 'reload',
                        'message' => "{$octane->name} ({$host}:{$port}) Swoole master süreci (PID {$masterPid}) yenilendi.",
                    ];
                }
            }

            return [
                'ok' => false,
                'message' => 'Kesintisiz yenileme (reload) yapılamadı. Tam yeniden başlatmayı (stop + start) deneyin.',
            ];
        }

        // Full restart (stop + start)
        if ($isSelf) {
            $this->scheduleDeferredRestart($octane, $masterPid, $stateMatchesPort);
            $octane->forceFill([
                'last_action' => 'restart',
                'last_action_at' => now(),
            ])->save();

            return [
                'ok' => true,
                'deferred' => true,
                'mode' => 'full',
                'message' => "{$octane->name} panelin kendi portu üzerinde çalışıyor. Tam yeniden başlatma 1 saniye içinde arka planda yapılacak.",
            ];
        }

        $stopResult = $this->executeStopNow($projectPath, $octane->server, $masterPid, $stateMatchesPort, $host, $port);
        if (!$stopResult['ok']) {
            return $stopResult;
        }

        $startResult = $this->start($octane);
        if ($startResult['ok']) {
            $octane->forceFill([
                'last_action' => 'restart',
                'last_action_at' => now(),
            ])->save();
            $startResult['mode'] = 'full';
            $startResult['message'] = "{$octane->name} ({$host}:{$port}) durdurulup yeniden başlatıldı.";
        }

        return $startResult;
    }

    public function readLogs(MxOctane $octane, int $lines = 120): array
    {
        $projectPath = $octane->project_path ? rtrim($octane->project_path, '/') : null;
        $port = (int) $octane->octane_port;
        $logInfo = $this->inspectLogFile($projectPath, $port);

        if (!$logInfo['path'] || !is_readable($logInfo['path'])) {
            return [
                'path' => $logInfo['path'],
                'size_kb' => $logInfo['size_kb'],
                'updated_at' => $logInfo['updated_at'],
                'lines' => [],
                'message' => 'Okunabilir bir Octane log dosyası bulunamadı.',
            ];
        }

        return [
            'path' => $logInfo['path'],
            'size_kb' => $logInfo['size_kb'],
            'updated_at' => $logInfo['updated_at'],
            'lines' => $this->readLogTail($logInfo['path'], max(10, min(300, $lines))),
        ];
    }

    private function validateControllable(MxOctane $octane): array
    {
        $host = trim($octane->octane_host) ?: '127.0.0.1';
        if (!$this->isLocalHost($host)) {
            return [
                'ok' => false,
                'message' => 'Uzak sunucular için yalnızca izleme ve istatistik desteklenir; start/restart/stop yalnızca yerel hostlar içindir.',
            ];
        }

        $projectPath = $octane->project_path ? rtrim($octane->project_path, '/') : '';
        if ($projectPath === '' || !is_dir($projectPath) || !is_file($projectPath.'/artisan')) {
            return [
                'ok' => false,
                'message' => 'Geçerli bir Laravel proje dizini (artisan dosyası olan) tanımlı değil.',
            ];
        }

        return ['ok' => true];
    }

    private function executeStopNow(?string $projectPath, string $server, ?int $masterPid, bool $stateMatchesPort, string $host, int $port): array
    {
        $server = in_array($server, self::SUPPORTED_SERVERS, true) ? $server : 'swoole';
        $connectHost = $this->resolveConnectHost($host);

        if ($stateMatchesPort && $projectPath && is_file($projectPath.'/artisan')) {
            $phpBin = $this->resolvePhpBinary();
            Process::path($projectPath)->timeout(20)->run([
                $phpBin,
                'artisan',
                'octane:stop',
                '--server='.$server,
            ]);
        } elseif ($masterPid && $this->isOctaneProcess($masterPid)) {
            if (function_exists('posix_kill')) {
                @posix_kill($masterPid, defined('SIGTERM') ? SIGTERM : 15);
            } else {
                Process::run('kill -TERM '.(int) $masterPid);
            }
        } else {
            return [
                'ok' => false,
                'message' => "{$host}:{$port} portuna ait durdurulabilir bir Octane master süreci bulunamadı. Süreç farklı bir kullanıcıya ait olabilir.",
            ];
        }

        // Wait up to 5 seconds for port to close.
        for ($i = 0; $i < 20; $i++) {
            usleep(250000);
            if (!$this->probeTcp($connectHost, $port)['reachable']) {
                return [
                    'ok' => true,
                    'message' => "{$host}:{$port} Octane sunucusu durduruldu.",
                ];
            }
        }

        return [
            'ok' => false,
            'message' => "Durdurma sinyali gönderildi ancak {$host}:{$port} portu 5 saniye içinde kapanmadı.",
        ];
    }

    private function scheduleDeferredStop(?string $projectPath, string $server, ?int $masterPid, bool $stateMatchesPort): void
    {
        $server = in_array($server, self::SUPPORTED_SERVERS, true) ? $server : 'swoole';
        $phpBin = $this->resolvePhpBinary();

        if ($stateMatchesPort && $projectPath && is_file($projectPath.'/artisan')) {
            $cmd = sprintf(
                'sleep 1 && cd %s && %s artisan octane:stop --server=%s',
                escapeshellarg($projectPath),
                escapeshellarg($phpBin),
                escapeshellarg($server)
            );
        } elseif ($masterPid) {
            $cmd = sprintf('sleep 1 && kill -TERM %d', (int) $masterPid);
        } else {
            return;
        }

        $launcher = is_executable('/usr/bin/setsid') ? '/usr/bin/setsid nohup' : 'nohup';
        Process::run(sprintf('%s sh -c %s > /dev/null 2>&1 < /dev/null &', $launcher, escapeshellarg($cmd)));
    }

    private function scheduleDeferredRestart(MxOctane $octane, ?int $masterPid, bool $stateMatchesPort): void
    {
        $projectPath = rtrim($octane->project_path, '/');
        $host = trim($octane->octane_host) ?: '127.0.0.1';
        $port = (int) $octane->octane_port;
        $server = in_array($octane->server, self::SUPPORTED_SERVERS, true) ? $octane->server : 'swoole';
        $phpBin = $this->resolvePhpBinary();
        $logFile = $projectPath.'/storage/logs/octane-'.$port.'.log';

        $stopCmd = $stateMatchesPort
            ? sprintf('%s artisan octane:stop --server=%s', escapeshellarg($phpBin), escapeshellarg($server))
            : ($masterPid ? sprintf('kill -TERM %d', (int) $masterPid) : 'true');

        $startArgs = [
            $phpBin,
            'artisan',
            'octane:start',
            '--server='.$server,
            '--host='.$host,
            '--port='.$port,
        ];
        if ($octane->workers && $octane->workers > 0) {
            $startArgs[] = '--workers='.$octane->workers;
        }
        if ($octane->task_workers && $octane->task_workers > 0) {
            $startArgs[] = '--task-workers='.$octane->task_workers;
        }
        if ($octane->max_requests && $octane->max_requests > 0) {
            $startArgs[] = '--max-requests='.$octane->max_requests;
        }
        if ($octane->watch) {
            $startArgs[] = '--watch';
        }

        $startCmd = implode(' ', array_map('escapeshellarg', $startArgs));
        $full = sprintf(
            'sleep 1 && cd %s && %s ; sleep 1 && %s >> %s 2>&1',
            escapeshellarg($projectPath),
            $stopCmd,
            $startCmd,
            escapeshellarg($logFile)
        );

        $launcher = is_executable('/usr/bin/setsid') ? '/usr/bin/setsid nohup' : 'nohup';
        Process::run(sprintf('%s sh -c %s > /dev/null 2>&1 < /dev/null &', $launcher, escapeshellarg($full)));
    }

    private function probeTcp(string $host, int $port, float $timeout = 0.8): array
    {
        $start = microtime(true);
        $errno = 0;
        $errstr = '';
        $socket = @fsockopen($host, $port, $errno, $errstr, $timeout);
        $latency = round((microtime(true) - $start) * 1000, 1);

        if (is_resource($socket)) {
            fclose($socket);
            return [
                'reachable' => true,
                'latency_ms' => $latency,
                'error' => null,
            ];
        }

        return [
            'reachable' => false,
            'latency_ms' => null,
            'error' => $errstr ?: ($errno ? "ERR #{$errno}" : 'Bağlantı reddedildi'),
        ];
    }

    private function probeHttp(string $host, int $port, bool $https = false, float $timeout = 1.2): array
    {
        $transport = $https ? 'ssl' : 'tcp';
        $target = "{$transport}://{$host}:{$port}";
        $start = microtime(true);
        $errno = 0;
        $errstr = '';

        $context = stream_context_create([
            'ssl' => [
                'verify_peer' => false,
                'verify_peer_name' => false,
            ],
        ]);

        $stream = @stream_socket_client($target, $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $context);
        if (!is_resource($stream)) {
            return [
                'status' => null,
                'latency_ms' => null,
                'server_header' => null,
                'error' => $errstr ?: 'HTTP bağlantı hatası',
            ];
        }

        stream_set_timeout($stream, (int) ceil($timeout), (int) (($timeout - floor($timeout)) * 1_000_000));
        $req = "HEAD /up HTTP/1.1\r\nHost: {$host}:{$port}\r\nUser-Agent: MobixOctaneMonitor/1.0\r\nConnection: close\r\n\r\n";
        @fwrite($stream, $req);

        $headers = '';
        while (!feof($stream) && strlen($headers) < 4096) {
            $line = @fgets($stream, 1024);
            if ($line === false || $line === "\r\n" || $line === "\n") {
                break;
            }
            $headers .= $line;
        }
        fclose($stream);

        $latency = round((microtime(true) - $start) * 1000, 1);
        $status = null;
        $serverHeader = null;

        if (preg_match('/^HTTP\/\d(?:\.\d)?\s+(\d{3})/i', $headers, $m)) {
            $status = (int) $m[1];
        }
        if (preg_match('/^Server:\s*(.+)$/im', $headers, $m)) {
            $serverHeader = trim($m[1]);
        }

        return [
            'status' => $status,
            'latency_ms' => $latency,
            'server_header' => $serverHeader,
            'error' => null,
        ];
    }

    private function readStateFile(?string $projectPath): ?array
    {
        if (!$projectPath) {
            return null;
        }
        $path = $projectPath.'/storage/logs/octane-server-state.json';
        if (!is_readable($path)) {
            return null;
        }
        $decoded = json_decode((string) @file_get_contents($path), true);

        return is_array($decoded) ? $decoded : null;
    }

    private function findMasterPid(int $port, ?int $stateMasterPid = null): ?int
    {
        if ($stateMasterPid && $stateMasterPid > 0 && $this->isPidAlive($stateMasterPid)) {
            return $stateMasterPid;
        }

        // Try discovering listening PIDs from ss -tlnp.
        $res = Process::timeout(3)->run('ss -tlnp 2>/dev/null');
        $pids = [];
        if ($res->successful()) {
            foreach (preg_split('/\R/', $res->output()) as $line) {
                if (!preg_match('/:'.$port.'\s/', $line)) {
                    continue;
                }
                if (preg_match_all('/pid=(\d+)/', $line, $matches)) {
                    foreach ($matches[1] as $pid) {
                        $pids[] = (int) $pid;
                    }
                }
            }
        }

        $pids = array_values(array_unique(array_filter($pids)));
        if (empty($pids)) {
            return null;
        }

        // Prefer the Swoole master process or walk up to parent matching octane/swoole.
        foreach ($pids as $pid) {
            $cmd = $this->readCmdline($pid);
            if (str_contains($cmd, 'master process')) {
                return $pid;
            }
        }

        sort($pids);

        return $pids[0];
    }

    private function inspectProcessTree(int $masterPid): array
    {
        $allPids = $this->collectProcessTree($masterPid);
        if (empty($allPids)) {
            return $this->emptyProcessStats();
        }

        $pidList = implode(',', array_map('intval', $allPids));
        $res = Process::timeout(3)->run('ps -o pid=,ppid=,pcpu=,rss=,etimes=,args= -p '.$pidList);
        if (!$res->successful()) {
            return $this->emptyProcessStats();
        }

        $workerCount = 0;
        $taskWorkerCount = 0;
        $managerPid = null;
        $totalRssKb = 0;
        $totalCpu = 0.0;
        $workerRssKb = [];
        $uptimeSeconds = null;
        $totalProcesses = 0;

        foreach (preg_split('/\R/', trim($res->output())) as $line) {
            $line = trim($line);
            if ($line === '') {
                continue;
            }
            if (!preg_match('/^(\d+)\s+(\d+)\s+([\d.]+)\s+(\d+)\s+(\d+)\s+(.*)$/', $line, $m)) {
                continue;
            }

            $totalProcesses++;
            $pid = (int) $m[1];
            $cpu = (float) $m[3];
            $rssKb = (int) $m[4];
            $etimes = (int) $m[5];
            $args = $m[6];

            $totalRssKb += $rssKb;
            $totalCpu += $cpu;

            if ($pid === $masterPid) {
                $uptimeSeconds = $etimes;
            }

            if (str_contains($args, 'manager process')) {
                $managerPid = $pid;
            } elseif (str_contains($args, 'task worker process')) {
                $taskWorkerCount++;
                $workerRssKb[] = $rssKb;
            } elseif (str_contains($args, 'worker process')) {
                $workerCount++;
                $workerRssKb[] = $rssKb;
            }
        }

        // For RoadRunner / FrankenPHP where swoole worker labels don't exist
        if ($workerCount === 0 && $taskWorkerCount === 0 && $totalProcesses > 1) {
            $workerCount = $totalProcesses - 1;
        }

        $avgWorkerRssMb = count($workerRssKb) ? round((array_sum($workerRssKb) / count($workerRssKb)) / 1024, 1) : 0.0;
        $peakWorkerRssMb = count($workerRssKb) ? round(max($workerRssKb) / 1024, 1) : 0.0;

        return [
            'manager_pid' => $managerPid,
            'total_processes' => $totalProcesses,
            'worker_count' => $workerCount,
            'task_worker_count' => $taskWorkerCount,
            'total_rss_mb' => round($totalRssKb / 1024, 1),
            'avg_worker_rss_mb' => $avgWorkerRssMb,
            'peak_worker_rss_mb' => $peakWorkerRssMb,
            'total_cpu_pct' => round($totalCpu, 1),
            'uptime_seconds' => $uptimeSeconds,
        ];
    }

    private function collectProcessTree(int $rootPid, int $maxDepth = 4): array
    {
        $collected = [$rootPid];
        $frontier = [$rootPid];
        $depth = 0;

        while (!empty($frontier) && $depth < $maxDepth) {
            $next = [];
            foreach ($frontier as $pid) {
                $res = Process::timeout(2)->run('pgrep -P '.(int) $pid);
                if (!$res->successful()) {
                    continue;
                }
                foreach (preg_split('/\R/', trim($res->output())) as $child) {
                    $childPid = (int) trim($child);
                    if ($childPid > 0 && !in_array($childPid, $collected, true)) {
                        $collected[] = $childPid;
                        $next[] = $childPid;
                    }
                }
            }
            $frontier = $next;
            $depth++;
        }

        return $collected;
    }

    private function countConnections(int $port): int
    {
        $res = Process::timeout(2)->run('ss -Htn sport = :'.$port.' 2>/dev/null');
        if (!$res->successful()) {
            return 0;
        }
        $lines = array_filter(array_map('trim', preg_split('/\R/', $res->output())));

        return count($lines);
    }

    private function inspectLogFile(?string $projectPath, int $port): array
    {
        if (!$projectPath) {
            return ['path' => null, 'size_kb' => null, 'updated_at' => null];
        }

        $candidates = [
            $projectPath.'/storage/logs/octane-'.$port.'.log',
            $projectPath.'/storage/logs/swoole_http.log',
        ];

        foreach ($candidates as $path) {
            if (is_file($path)) {
                return [
                    'path' => $path,
                    'size_kb' => round((int) @filesize($path) / 1024, 1),
                    'updated_at' => ($mtime = @filemtime($path)) ? date('c', $mtime) : null,
                ];
            }
        }

        return ['path' => null, 'size_kb' => null, 'updated_at' => null];
    }

    private function readLogTail(string $path, int $lines = 100): array
    {
        $size = (int) @filesize($path);
        if ($size <= 0) {
            return [];
        }

        $maxBytes = 65536;
        $fh = @fopen($path, 'rb');
        if (!$fh) {
            return [];
        }

        if ($size > $maxBytes) {
            fseek($fh, -$maxBytes, SEEK_END);
        }
        $chunk = (string) fread($fh, $maxBytes);
        fclose($fh);

        $allLines = preg_split('/\R/', rtrim($chunk, "\r\n"));
        if ($size > $maxBytes && count($allLines) > 1) {
            array_shift($allLines);
        }

        return array_slice($allLines, -$lines);
    }

    private function emptyProcessStats(): array
    {
        return [
            'manager_pid' => null,
            'total_processes' => 0,
            'worker_count' => 0,
            'task_worker_count' => 0,
            'total_rss_mb' => 0.0,
            'avg_worker_rss_mb' => 0.0,
            'peak_worker_rss_mb' => 0.0,
            'total_cpu_pct' => 0.0,
            'uptime_seconds' => null,
        ];
    }

    private function isPidAlive(int $pid): bool
    {
        if ($pid <= 0) {
            return false;
        }
        if (is_dir('/proc/'.$pid)) {
            return true;
        }
        if (function_exists('posix_kill')) {
            return @posix_kill($pid, 0);
        }

        return false;
    }

    private function isOctaneProcess(int $pid): bool
    {
        $cmd = strtolower($this->readCmdline($pid));

        return str_contains($cmd, 'swoole')
            || str_contains($cmd, 'octane')
            || str_contains($cmd, 'roadrunner')
            || str_contains($cmd, 'frankenphp');
    }

    private function readCmdline(int $pid): string
    {
        $raw = @file_get_contents('/proc/'.$pid.'/cmdline');
        if ($raw === false) {
            return '';
        }

        return trim(str_replace("\0", ' ', $raw));
    }

    private function resolveConnectHost(string $host): string
    {
        if ($host === '0.0.0.0' || $host === '::') {
            return '127.0.0.1';
        }

        return $host;
    }

    private function isLocalHost(string $host): bool
    {
        return $this->isSameHost($host, ['127.0.0.1', 'localhost', '0.0.0.0', '::1', '::']);
    }

    private function isSameHost(string $host, array $candidates): bool
    {
        return in_array(strtolower(trim($host)), $candidates, true);
    }

    private function resolvePhpBinary(): string
    {
        if (is_executable('/usr/bin/php')) {
            return '/usr/bin/php';
        }

        return PHP_BINARY ?: 'php';
    }

    private function formatUptime(?int $seconds): ?string
    {
        if ($seconds === null || $seconds < 0) {
            return null;
        }

        $days = intdiv($seconds, 86400);
        $hours = intdiv($seconds % 86400, 3600);
        $minutes = intdiv($seconds % 3600, 60);
        $secs = $seconds % 60;

        if ($days > 0) {
            return "{$days}g {$hours}s {$minutes}d";
        }
        if ($hours > 0) {
            return "{$hours}s {$minutes}d";
        }
        if ($minutes > 0) {
            return "{$minutes}d {$secs}sn";
        }

        return "{$secs}sn";
    }
}
