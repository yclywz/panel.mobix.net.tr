<?php

namespace App\Octane\Listeners;

use Laravel\Octane\Events\WorkerStarting;

class FlushStaleBusBindings
{
    /**
     * Worker fork edilmeden önce master process'te resolve edilmiş olabilecek
     * Dispatcher / BatchRepository instance'larını, worker ilk isteğini
     * almadan önce container'dan siler. Böylece her worker kendi taze
     * DB bağlantısı ve container referansı ile bu servisleri yeniden kurar.
     */
    public function handle(WorkerStarting $event): void
    {
        $event->app->forgetInstance(\Illuminate\Contracts\Bus\Dispatcher::class);
        $event->app->forgetInstance(\Illuminate\Bus\BatchRepository::class);
    }
}