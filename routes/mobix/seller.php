<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Mobix\MxSellerController;

Route::group(['prefix' => 'seller', 'as'=> 'seller.'], function () {
    Route::get('/',[MxSellerController::class,'index']);
    Route::get('/add',[MxSellerController::class,'add']);
    Route::get('/edit/{id}',[MxSellerController::class,'edit'])->where('id','[0-9]+');
    Route::get('/detail/{id}',[MxSellerController::class,'detail'])->where('id','[0-9]+');

    Route::post('/get-list',[MxSellerController::class,'getList']);
    Route::post('/set-insert',[MxSellerController::class,'setInsert']);
    Route::post('/set-update',[MxSellerController::class,'setUpdate']);
});
