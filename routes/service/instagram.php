<?php
use Illuminate\Support\Facades\Route;
use \App\Http\Controllers\Integration\InstagramController;

Route::group(['prefix' => 'instagram', 'as'=> 'instagram.'], function () {
    Route::get('/', [InstagramController::class, 'index']);

    Route::post('/get-api-token-list', [InstagramController::class, 'getApiTokenList']);
});
