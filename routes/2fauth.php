<?php

use App\Http\Controllers\TwoFactorAuthController;
use Illuminate\Support\Facades\Route;
Route::group(['prefix' => '2fauth', 'as'=> '2fauth.'], function () {
    Route::get('/',[TwoFactorAuthController::class,'index']);

    Route::post('get-case-list',[TwoFactorAuthController::class,'caseList']);
    Route::post('get-generate-code',[TwoFactorAuthController::class,'generateCode']);
    Route::post('decode-qr',[TwoFactorAuthController::class,'decodeQR']);

    Route::get('/test',[TwoFactorAuthController::class,'storeFromQrUri']);
});