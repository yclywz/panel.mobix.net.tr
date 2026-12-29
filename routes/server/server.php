<?php
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Server\ServerDashboard;
use App\Http\Controllers\Server\OctaneController;

Route::prefix('/dashboard')->group(function () {
    Route::get('/', [ServerDashboard::class, 'index']);
    Route::post('/get-network', [ServerDashboard::class, 'getNetwork']);
    Route::get('/store', [ServerDashboard::class, 'store']);
});


Route::prefix('/octane')->group(function () {
    Route::get('/', [OctaneController::class, 'index']);
    Route::get('/hardware', [OctaneController::class, 'hardware']);
    Route::get('/stats', [OctaneController::class, 'stats']);
    Route::post('/', [OctaneController::class, 'store']);
    Route::put('/{octane}', [OctaneController::class, 'update']);
    Route::delete('/{octane}', [OctaneController::class, 'destroy']);
    Route::post('/{octane}/start', [OctaneController::class, 'start']);
    Route::post('/{octane}/restart', [OctaneController::class, 'restart']);
    Route::post('/{octane}/stop', [OctaneController::class, 'stop']);
    Route::get('/{octane}/logs', [OctaneController::class, 'logs']);
});
