<?php

use Illuminate\Support\Facades\Route;
use \App\Http\Controllers\Mobix\MxProdecerController;

Route::group(['prefix' => 'prodecer', 'as'=> 'prodecer.'], function () {
    Route::get('/',[MxProdecerController::class,'index']);
    Route::get('/add',[MxProdecerController::class,'add']);
    Route::get('/edit/{id}',[MxProdecerController::class,'edit'])->where('id','[0-9]+');
    Route::get('/detail/{id}',[MxProdecerController::class,'detail'])->where('id','[0-9]+');

    Route::post('/list',[MxProdecerController::class,'getList']);
    Route::post('/set-insert',[MxProdecerController::class,'setInsert']);
    Route::post('/set-update',[MxProdecerController::class,'setUpdate']);
    Route::post('/set-sponsor-premium-update',[MxProdecerController::class,'setSponsorPremiumUpdate']);

    Route::post('/get-seller-prodecer-list',[MxProdecerController::class,'getSellerProdecerList']);
    Route::post('/get-prodecer-product-list',[MxProdecerController::class,'getProdecerProductList']);
    Route::post('/get-prodecer-special-product-list',[MxProdecerController::class,'getProdecerSpecialProductList']);
    Route::post('/get-prodecer-comment-list',[MxProdecerController::class,'getProdecerCommentList']);
});

