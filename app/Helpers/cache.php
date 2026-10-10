<?php

use App\Models\Mobix\MobixCategory;
use App\Models\Mobix\MobixProdecer;

function MxCategoryCache(){
    return Cache::driver('redis_mobix')->remember('mx_category', now()->addHours(2) , function (){
        return MobixCategory::where('category_id',0)->orderBy('sort','asc')->get()->toArray();
    });
}
function MxCategoryFullCache(){
    return Cache::driver('redis_mobix')->remember('mx_category', now()->addHours(2) , function (){
        return MobixCategory::where('category_id',0)->with('children')->orderBy('sort','asc')->get()->toArray();
    });
}

function MxProdecerCache(){
    return Cache::driver('redis_mobix')->remember('mx_prodecer', now()->addHours(2) , function (){
        return MobixProdecer::orderBy('id','desc')->get()->toArray();
    });
}
