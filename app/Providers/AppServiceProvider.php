<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->scoped(\Illuminate\Bus\BatchRepository::class, function ($app) {
            $connectionName = config('queue.batching.database', config('database.default'));
            $connection = $app->make('db')->connection($connectionName);

            try {
                $connection->getPdo();
            } catch (\Throwable $e) {
                $connection = $app->make('db')->reconnect($connectionName);
            }

            try {
                $connection->statement('SET SESSION wsrep_sync_wait = 1');
                \Illuminate\Support\Facades\Log::info('wsrep_sync_wait AYARLANDI', [
                    'connection' => $connectionName,
                ]);
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::error('wsrep_sync_wait HATASI: ' . $e->getMessage());
            }

            return new \Illuminate\Bus\DatabaseBatchRepository(
                $app->make(\Illuminate\Bus\BatchFactory::class),
                $connection,
                config('queue.batching.table', 'job_batches')
            );
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (config('app.env') === 'production') {
            \URL::forceScheme('https');
        }
    }
}
