<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Redis;

class HorizonResetStats extends Command
{
    protected $signature = 'horizon:reset-stats {--force}';
    protected $description = 'Horizon içindeki tüm istatistik, metrik ve job kayıtlarını Redis üzerinden temizler';

    public function handle(): int
    {
        $connection = config('horizon.use', 'default');
        $prefix = config('horizon.prefix', 'horizon:');

        $this->info("Kullanılan connection: {$connection}");
        $this->info("Kullanılan prefix: {$prefix}");

        $redis = Redis::connection('horizon');

        // Debug: gerçekten kaç key var görelim
        $keys = $redis->keys('*');

        $this->info('Bulunan key sayısı: '.count($keys));

        if (empty($keys)) {
            $this->warn('Hiç key bulunamadı. Prefix veya connection yanlış olabilir.');
            $this->line('Manuel kontrol: redis-cli KEYS "'.$prefix.'*"');
            return self::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm(count($keys).' key silinecek. Emin misiniz?')) {
            return self::SUCCESS;
        }

        foreach (array_chunk($keys, 500) as $chunk) {
            $redis->del($chunk);
        }

        $this->info(count($keys).' key silindi.');

        return self::SUCCESS;
    }
}