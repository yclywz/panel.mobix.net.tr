<?php

use Laravel\Octane\Contracts\OperationTerminated;
use Laravel\Octane\Events\RequestHandled;
use Laravel\Octane\Events\RequestReceived;
use Laravel\Octane\Events\RequestTerminated;
use Laravel\Octane\Events\TaskReceived;
use Laravel\Octane\Events\TaskTerminated;
use Laravel\Octane\Events\TickReceived;
use Laravel\Octane\Events\TickTerminated;
use Laravel\Octane\Events\WorkerErrorOccurred;
use Laravel\Octane\Events\WorkerStarting;
use Laravel\Octane\Events\WorkerStopping;
use Laravel\Octane\Listeners\CloseMonologHandlers;
use Laravel\Octane\Listeners\CollectGarbage;
use Laravel\Octane\Listeners\DisconnectFromDatabases;
use Laravel\Octane\Listeners\EnsureUploadedFilesAreValid;
use Laravel\Octane\Listeners\EnsureUploadedFilesCanBeMoved;
use Laravel\Octane\Listeners\FlushOnce;
use Laravel\Octane\Listeners\FlushTemporaryContainerInstances;
use Laravel\Octane\Listeners\FlushUploadedFiles;
use Laravel\Octane\Listeners\ReportException;
use Laravel\Octane\Listeners\StopWorkerIfNecessary;
use Laravel\Octane\Octane;

use App\Octane\Listeners\FlushStaleBusBindings;

return [

    /*
    |--------------------------------------------------------------------------
    | Octane Server
    |--------------------------------------------------------------------------
    */
    'server' => env('OCTANE_SERVER', 'swoole'),

    /*
    |--------------------------------------------------------------------------
    | HTTPS
    |--------------------------------------------------------------------------
    */
    'https' => env('OCTANE_HTTPS', false),

    /*
    |--------------------------------------------------------------------------
    | Event Listeners
    |--------------------------------------------------------------------------
    */
    'listeners' => [
        WorkerStarting::class => [
            EnsureUploadedFilesAreValid::class,
            EnsureUploadedFilesCanBeMoved::class,
            FlushStaleBusBindings::class,
        ],

        RequestReceived::class => [
            ...Octane::prepareApplicationForNextOperation(),
            ...Octane::prepareApplicationForNextRequest(),
        ],

        RequestHandled::class => [
            //
        ],

        RequestTerminated::class => [
            FlushUploadedFiles::class,
        ],

        OperationTerminated::class => [
            FlushOnce::class,
            FlushTemporaryContainerInstances::class,
            DisconnectFromDatabases::class,
            CollectGarbage::class,
        ],

        WorkerErrorOccurred::class => [
            ReportException::class,
            StopWorkerIfNecessary::class,
        ],

        WorkerStopping::class => [
            CloseMonologHandlers::class,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Warm Services
    |--------------------------------------------------------------------------
    */
    'warm' => [
        ...Octane::defaultServicesToWarm(),
    ],

    /*
    |--------------------------------------------------------------------------
    | Flush Bindings
    |--------------------------------------------------------------------------
    | Her istek sonunda bellekten temizlenecek sınıflar.
    | YALNIZCA state tutan repository ve factory sınıfları temizlenmelidir.
    | Dispatcher veya QueueingFactory gibi ana servisler BURAYA EKLENMEMELİDİR.
    */
    'flush' => [
        \Illuminate\Contracts\Bus\Dispatcher::class,
        \Illuminate\Bus\BatchRepository::class,
    ],

    /*
    |--------------------------------------------------------------------------
    | Swoole Tables
    |--------------------------------------------------------------------------
    */
    'tables' => [
        //
    ],

    /*
    |--------------------------------------------------------------------------
    | Octane Cache
    |--------------------------------------------------------------------------
    */
    'cache' => [
        'rows'  => 50000,
        'bytes' => 100000,
    ],

    /*
    |--------------------------------------------------------------------------
    | File Watcher
    |--------------------------------------------------------------------------
    */
    'watch' => [
        'app',
        'bootstrap',
        'config',
        'database',
        'resources',
        'routes',
        'composer.lock',
        '.env',
    ],

    /*
    |--------------------------------------------------------------------------
    | Garbage Collection & Limits
    |--------------------------------------------------------------------------
    */
    'garbage' => 512,

    'max_execution_time' => 60,

    'max_requests' => env('OCTANE_MAX_REQUESTS', 2000),

    /*
    |--------------------------------------------------------------------------
    | Swoole Options
    |--------------------------------------------------------------------------
    */
    'swoole' => [
        'options' => [
            'worker_num'      => (int) env('SWOOLE_WORKERS', 8),
            'task_worker_num' => (int) env('SWOOLE_TASK_WORKERS', 4),
            'reactor_num'     => (int) env('SWOOLE_REACTOR_THREADS', 4),

            'backlog'         => 2048,
            'max_conn'        => 4000,

            'package_max_length'  => (int) env('SWOOLE_MAX_PACKAGE', 100 * 1024 * 1024),
            'buffer_output_size'  => 100 * 1024 * 1024,
            'socket_buffer_size'  => 8   * 1024 * 1024,

            'http_autoindex'  => 0,
            'http_gzip_level' => (int) env('SWOOLE_GZIP_LEVEL', 0),

            'enable_static_handler'    => env('SWOOLE_STATIC_HANDLER', false),
            'document_root'            => public_path(),

            'open_tcp_nodelay'  => true,
            'open_cpu_affinity' => true,

            'daemonize' => 0,
            'log_level'  => (int) env('SWOOLE_LOG_LEVEL', 4),
        ],
    ],
];