<?php

use App\Http\Controllers\MobixSyncController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Mobix\MxCategoryController;
use App\Http\Controllers\AiController;
use App\Http\Controllers\LookUpController;
use App\Http\Controllers\DatabaseTransferController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DevNoteController;
use App\Http\Controllers\Settings\MobixPermissionController;
use App\Http\Controllers\Settings\MobixUserController;
use App\Http\Controllers\Settings\SellerBuilderController;

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'login'])->name('login');
    Route::post('/login', [AuthController::class, 'authenticate'])->middleware('throttle:6,1')->name('login.store');
    Route::get('/setup', [AuthController::class, 'setup'])->name('setup');
    Route::post('/setup', [AuthController::class, 'createFirstUser'])->name('setup.store');
});

Route::middleware('auth')->prefix('dev-notes')->as('dev-notes.')->group(function () {
    Route::get('/', [DevNoteController::class, 'index'])->name('index');
    Route::get('/manage', [DevNoteController::class, 'page'])->name('page');
    Route::post('/', [DevNoteController::class, 'store'])->name('store');
    Route::post('/optimize', [DevNoteController::class, 'optimize'])->name('optimize');
    Route::post('/versions/rename', [DevNoteController::class, 'renameVersion'])->name('versions.rename');
    Route::put('/{id}', [DevNoteController::class, 'update'])->whereNumber('id')->name('update');
    Route::post('/{id}/status', [DevNoteController::class, 'setStatus'])->whereNumber('id')->name('status');
    Route::post('/{id}/replies', [DevNoteController::class, 'storeReply'])->whereNumber('id')->name('replies.store');
    Route::put('/{id}/replies/{replyId}', [DevNoteController::class, 'updateReply'])->whereNumber(['id', 'replyId'])->name('replies.update');
    Route::delete('/{id}/replies/{replyId}', [DevNoteController::class, 'destroyReply'])->whereNumber(['id', 'replyId'])->name('replies.destroy');
    Route::post('/{id}/toggle-pin', [DevNoteController::class, 'togglePin'])->whereNumber('id')->name('toggle-pin');
    Route::post('/{id}/toggle-seller', [DevNoteController::class, 'toggleSellerVisibility'])->whereNumber('id')->name('toggle-seller');
    Route::delete('/{id}', [DevNoteController::class, 'destroy'])->whereNumber('id')->name('destroy');
});

Route::middleware(['auth', \App\Http\Middleware\CheckMobixPermission::class])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/', [DashboardController::class, 'index']);
    Route::get('/settings/users', [MobixUserController::class, 'index']);
    Route::post('/settings/users', [MobixUserController::class, 'store']);
    Route::put('/settings/users/{user}', [MobixUserController::class, 'update']);
    Route::delete('/settings/users/{user}', [MobixUserController::class, 'destroy']);
    Route::get('/settings/permissions', [MobixPermissionController::class, 'index']);
    Route::post('/settings/permissions/create', [MobixPermissionController::class, 'save']);
    Route::post('/settings/permissions/save', [MobixPermissionController::class, 'save']);
    Route::delete('/settings/permissions/{permission}', [MobixPermissionController::class, 'destroy']);
    Route::get('/settings/users/permissions', [MobixPermissionController::class, 'index']);
    Route::post('/settings/users/permissions/save', [MobixPermissionController::class, 'save']);
    Route::delete('/settings/users/permissions/{permission}', [MobixPermissionController::class, 'destroy']);
    Route::get('/settings/builder', [SellerBuilderController::class, 'index']);
    Route::post('/settings/builder/search-domain', [SellerBuilderController::class, 'searchDomain']);
    Route::post('/settings/builder/run', [SellerBuilderController::class, 'run']);

    Route::group(['prefix' => '/mobix', 'as' => 'mobix.'], function () {
        Route::post('mx-category-list', [MxCategoryController::class, 'categoryList']);
        Route::post('mx-category-sub-list', [MxCategoryController::class, 'categorySubList']);


        require base_path('routes/mobix/product.php');
        require base_path('routes/mobix/prodecer.php');
        require base_path('routes/mobix/seller.php');

    });

    Route::group(['prefix' => '/integration', 'as' => 'integration.'], function () {
        require base_path('routes/service/instagram.php');
        require base_path('routes/service/zepto.php');
    });


    Route::group(['prefix' => 'lookup', 'as' => 'lookup.'], function () {
        Route::post('country', [LookUpController::class, 'addressCountry']);
        Route::post('city', [LookUpController::class, 'addressCity']);
        Route::post('town', [LookUpController::class, 'addressTown']);
        Route::post('translate', [LookUpController::class, 'translate']);

        Route::post('get-python-scrapper', [LookUpController::class, 'pythonScrapper']);
        Route::post('proxy-image', [LookUpController::class, 'proxyImage']);
        Route::post('download-images', [LookUpController::class, 'downloadImages']);
        Route::post('cleanup-scraped-images', [LookUpController::class, 'cleanupScrapedImages']);
        Route::post('delete-scraped-files', [LookUpController::class, 'deleteScrapedFiles']);
        Route::post('get-category-sub-list', [LookUpController::class, 'categorySub']);
        Route::get('get-mail', [LookUpController::class, 'mailTest']);
        Route::get('addDomain', [LookUpController::class, 'addDomain']);
        Route::get('get-domain', [LookUpController::class, 'domainAdd']);
    });

    Route::group(['prefix' => '/ai', 'as' => 'ai.'], function () {
        Route::post('product', [AiController::class, 'productAI']);
    });

    Route::get('blog', function () {
        return Inertia::render('BlogEditor', []);
    });

    require base_path('routes/sync.php');
    require base_path('routes/2fauth.php');
    require base_path('routes/support.php');

    Route::group(['prefix' => 'server', 'as' => 'server.'], function () {
        require base_path('routes/server/server.php');
        require base_path('routes/server/hosting.php');
    });


    Route::get('job', function () {
        $page = request()->get('page', 1);
        /*
        \App\Models\Mobix\MobixProduct::with(['image', 'category', 'category_sub'])
            ->paginate(10000, ['*'], 'page', $page)
            ->each(function ($item) {
                \App\Models\Mobix\MobixProduct::where('id', $item->id)->update([
                    'folder'            => $item->image[0]->folder ?? null,
                    'src_1'             => $item->image[0]?->src ?? null,
                    'src_2'             => $item->image[1]?->src ?? null,
                    'category_name'     => $item->category?->name,
                    'category_sub_name' => $item->category_sub?->name,
                ]);
            });
            */

        foreach (\App\Models\Mobix\MobixSeller::with(['country', 'city', 'town'])->get() as $item) {
            \App\Models\Mobix\MobixSeller::where('id', $item->id)->update([
                'country_name' => $item->country->name,
                'city_name' => $item->city->name ?? '',
                'town_name' => $item->town->name ?? '',
            ]);
        }
        /*\App\Jobs\ProductImageJob::dispatch([
            'data' => 'test'
        ]);

        return response()->json(['message' => 'Job dispatched successfully']);*/
    });

    Route::get('db-transfer', [DatabaseTransferController::class, 'index']);
    Route::post('db-transfer/databases', [DatabaseTransferController::class, 'getDatabases']);
    Route::post('db-transfer/tables', [DatabaseTransferController::class, 'getTables']);
    Route::post('db-transfer/transfer', [DatabaseTransferController::class, 'transferTable']);


    Route::get('/test-batch-status', function () {
        return [
            'bound' => app()->bound(\Illuminate\Bus\BatchRepository::class),
            'repository' => get_class(app(\Illuminate\Bus\BatchRepository::class)),
        ];
    });

    Route::group(['prefix' => 'sync', 'as' => 'sync.'], function () {
        Route::get('/', [MobixSyncController::class, 'index']);
        Route::post('/prodecers', [MobixSyncController::class, 'prodecers']);
        Route::post('/products', [MobixSyncController::class, 'products']);
        Route::post('/images', [MobixSyncController::class, 'images']);
        Route::post('/sync', [MobixSyncController::class, 'sync']); // geriye uyumluluk
    });

// Catch all route for demo links in the sidebar
    Route::get('/{any}', function () {
        return Inertia::render('404');
    })->where('any', '^(?!build|storage|images|css|js|fonts).*$');
});
