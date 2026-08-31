<?php
use Illuminate\Support\Facades\Route;

use \App\Http\Controllers\Mobix\MxProductController;

Route::group(['prefix' => 'product', 'as'=> 'product.'], function () {
    Route::get('/',[MxProductController::class,'index']);
    Route::get('/add',[MxProductController::class,'add']);
    Route::get('/test/{page}',[MxProductController::class,'test'])->where('page','[0-9]+');

    Route::get('/detail/{id}',[MxProductController::class,'detail'])->where('id','[0-9]+');
    Route::get('/upload/{id}',[MxProductController::class,'upload'])->where('id','[0-9]+');


    Route::post('/get-list',[MxProductController::class,'getList']);
    Route::post('/set-insert',[MxProductController::class,'setInsert']);

    Route::post('/get-images-list',[MxProductController::class,'getImageList']);
    Route::post('/get-seller-list',[MxProductController::class,'getSellerList']);

    Route::post('/get-color-search',[MxProductController::class,'colorSearch']);
    Route::post('/web-image-search',[MxProductController::class,'webImageSearch']);
});


