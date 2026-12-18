<?php

use App\Http\Controllers\Integration\ZeptoMailDomainController;
use Illuminate\Support\Facades\Route;

Route::group(['prefix' => 'zeptomail', 'as'=> 'zeptomail.'], function () {
    Route::get('/', [ZeptoMailDomainController::class, 'index']);
    Route::get('/store', [ZeptoMailDomainController::class, 'store']);
    Route::get('/domain-key/{domainKey}', [ZeptoMailDomainController::class, 'show']);
    Route::get('/domain-key/{domainKey}/verify', [ZeptoMailDomainController::class, 'verify']);
    Route::delete('/domain-key/{domainKey}', [ZeptoMailDomainController::class, 'destroy']);
});