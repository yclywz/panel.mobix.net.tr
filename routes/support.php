<?php

use App\Http\Controllers\SupportController;
use Illuminate\Support\Facades\Route;

Route::prefix('support')->as('support.')->group(function () {
    Route::get('/', [SupportController::class, 'dashboard'])->name('home');
    Route::get('/dashboard', [SupportController::class, 'dashboard'])->name('dashboard');
    Route::post('/list', [SupportController::class, 'list'])->name('list');
    Route::post('/store', [SupportController::class, 'store'])->name('store');

    Route::get('/detail/{id}', [SupportController::class, 'show'])->whereNumber('id')->name('show');
    Route::post('/detail/{id}/reply', [SupportController::class, 'reply'])->whereNumber('id')->name('reply');
    Route::post('/detail/{id}/ai-optimize', [SupportController::class, 'optimizeReply'])->whereNumber('id')->name('ai-optimize');
    Route::post('/detail/{id}/status', [SupportController::class, 'updateStatus'])->whereNumber('id')->name('status');
    Route::post('/detail/{id}/priority', [SupportController::class, 'updatePriority'])->whereNumber('id')->name('priority');
    Route::post('/detail/{id}/assign', [SupportController::class, 'assign'])->whereNumber('id')->name('assign');
    Route::delete('/detail/{id}', [SupportController::class, 'destroy'])->whereNumber('id')->name('destroy');

    Route::get('/attachments/{id}', [SupportController::class, 'downloadAttachment'])->whereNumber('id')->name('attachment');

    Route::post('/categories/save', [SupportController::class, 'saveCategory'])->name('categories.save');
    Route::delete('/categories/{id}', [SupportController::class, 'deleteCategory'])->whereNumber('id')->name('categories.delete');

    Route::post('/types/save', [SupportController::class, 'saveType'])->name('types.save');
    Route::delete('/types/{id}', [SupportController::class, 'deleteType'])->whereNumber('id')->name('types.delete');

    Route::get('/{status}', [SupportController::class, 'index'])->whereIn('status', ['1', '2', '3', '4'])->name('index');
});
