<?php

namespace App\Http\Controllers\Mobix;

use App\Http\Controllers\Controller;
use App\Models\Mobix\MobixCategory;
use Illuminate\Http\Request;

class MxCategoryController extends Controller
{
    public function categoryList(Request $request)
    {
        return MobixCategory::where('category_id',0)->get();
    }
    public function categorySubList(Request $request)
    {
        return MobixCategory::where('category_id',$request->category_id)->get();
    }
}
