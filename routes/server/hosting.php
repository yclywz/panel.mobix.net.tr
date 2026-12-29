<?php

use App\Http\Controllers\Server\HostingController;
use Illuminate\Support\Facades\Route;

Route::group(['prefix' => 'hosting' , 'as' => 'hosting.'], function () {
    Route::get('/', [HostingController::class, 'index'])->name('index');
    Route::get('/detail/{hosting_id}', [HostingController::class, 'detail'])->name('detail')->where(['hosting_id' => '[0-9]+']);


    Route::post('/get-data', [HostingController::class, 'hostingGetData'])->name('index');
    Route::post('/get-site-thirty-total', [HostingController::class, 'siteThirtyTotal'])->name('index');
    Route::post('/get-site-overview', [HostingController::class, 'siteOverview'])->name('index');
});