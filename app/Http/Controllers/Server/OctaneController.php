<?php

namespace App\Http\Controllers\Server;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Inertia\Inertia;
use Inertia\Response;

class OctaneController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Server/Octane/Index', [
            'hardware' => $this->detectHardware(),
        ]);
    }

    public function hardware(): JsonResponse
    {
        return response()->json($this->detectHardware());
    }

    private function detectHardware(): array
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

        return [
            'cpuCores' => $cpuCores,
            'ramGb' => round($memoryBytes / 1024 ** 3, 1),
            'hostCpuCores' => $hostCores,
            'hostRamGb' => round($hostMemoryBytes / 1024 ** 3, 1),
            'limitedByContainer' => $cpuCores < $hostCores || $memoryBytes < $hostMemoryBytes,
            'platform' => PHP_OS_FAMILY.' '.php_uname('r').' ('.php_uname('m').')',
        ];
    }
}
