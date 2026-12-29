<?php

namespace App\Http\Controllers\Mobix;

use App\Http\Controllers\Controller;
use App\Models\Mobix\MobixProdecer;
use App\Models\Mobix\MobixProdecerComment;
use App\Models\Mobix\MobixProduct;
use App\Models\Seller\SellerProdecer;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

use Illuminate\Support\Facades\Storage;
use Intervention\Image\ImageManager;
use Intervention\Image\Drivers\Gd\Driver;

class MxProdecerController extends Controller
{
    public function index()
    {
        return Inertia::render('Mobix/Prodecer/MxProdecerList');
    }

    public function add()
    {
        return Inertia::render('Mobix/Prodecer/MxProdecerAdd');
    }

    public function edit(Request $request)
    {
        $prodecer = MobixProdecer::where('id',$request->id)->firstOrFail();
        if($prodecer){
            return Inertia::render('Mobix/Prodecer/MxProdecerEdit',[
                "edit" => $prodecer
            ]);
        }
    }

    public function detail(Request $request)
    {
        return Inertia::render('Mobix/Prodecer/MxProdecerDetail',[
            "detail" => MobixProdecer::with([
                'country:id,name',
                'city:id,name',
                'town:id,name',
            ])->where('id',$request->id)->firstOrFail()
        ]);
    }

    public function getList(Request $request)
    {
        $exp = explode('@', $request->orderby);
        $sql = MobixProdecer::
        select('id', 'country_id', 'city_id', 'town_id', 'name', 'folder', 'logo', 'seller_count', 'product_count', 'special_product_count', 'map_x', 'map_y', 'is_premium', 'is_sponsor')
            ->with([
                'country:id,name',
                'city:id,name',
                'town:id,name',
            ])
            ->when($request->search != '', fn($q) => $q->where("search_key", 'like', Str::slug($request->search) . "%"))
            ->when($request->country_id > 0, fn($q) => $q->where('country_id', $request->country_id))
            ->when($request->city_id > 0, fn($q) => $q->where('city_id', $request->city_id))
            ->when($request->town_id > 0, fn($q) => $q->where('town_id', $request->town_id))
            ->when($request->is_sponsor == true, fn($q) => $q->where('is_sponsor', 1))
            ->when($request->is_premium == true, fn($q) => $q->where('is_premium', 1));

        if ($request->grid == 'map') {
            $prodecer = $sql->get();
        } else {
            $prodecer = $sql->orderBy($exp[0], $exp[1])->paginate(15);
        }

        return $prodecer;
    }



    public function setInsert(Request $request)
    {
        $folder = 'PRD-' . str()->random(15);
        $fileName = '';
        if ($request->hasFile('logo') && $request->file('logo')->isValid()) {
            $fileName = Str::slug($request->name) . '_' . uniqid() . '.webp';
            $savePath = $folder . '/' . $fileName;

            // WebP'ye çevir ve boyutlandır
            $manager = new ImageManager(new Driver());

            $image = $manager->decode($request->file('logo'))
                ->scaleDown(width: 345, height: 259) // Oranı koruyarak küçült, büyütme
                ->encodeUsingFileExtension('webp', 95);

            // Storage ile public diske yaz (Intervention Image v3/v4 toWebp metodu bir nesne döndürdüğü için stringe çeviriyoruz)
            Storage::disk('public')->put($savePath, (string)$image);
        }

        $prodecer = MobixProdecer::create([
            'country_id' => $request->country_id,
            'city_id' => $request->city_id,
            'town_id' => $request->town_id,
            'folder' => $folder,
            'name' => $request->name,
            'search_key' => Str::slug($request->name),
            'company' =>  $this->nullify($request->company),
            'tax_office' =>  $this->nullify($request->tax_office),
            'tax_number' =>  $this->nullify($request->tax_number),
            'address' =>  $this->nullify($request->address),
            'phone_country_id' => $request->phone_country_id,
            'phone_code' => $request->phone_code,
            'phone' =>  $this->nullify($request->phone),
            'whatsapp_country_id' => $request->whatsapp_country_id,
            'whatsapp_code' => $request->whatsapp_code,
            'whatsapp' =>  $this->nullify($request->whatsapp),
            'email' =>  $this->nullify($request->email),
            'web' =>  $this->nullify($request->web),
            'instagram' =>  $this->nullify($request->instagram),
            'facebook' =>  $this->nullify($request->facebook),
            'product_site_1' =>  $this->nullify($request->product_site_1),
            'product_site_2' =>  $this->nullify($request->product_site_2),
            'logo' => $fileName,
            'map_x' =>  $this->nullify($request->map_x),
            'map_y' =>  $this->nullify($request->map_y),
            'is_premium' => $request->is_premium == true ? 1 : 0,
            'is_sponsor' => $request->is_sponsor ? 1 : 0,
        ]);

        return ['status' => 'success', 'id' => $prodecer->id];
    }

    public function setUpdate(Request $request)
    {
        $folder = $request->folder;
        $fileName = $request->old_logo;
        if ($request->hasFile('logo') && $request->file('logo')->isValid()) {
            $fileName = Str::slug($request->name) . '_' . uniqid() . '.webp';
            $savePath = $folder . '/' . $fileName;

            // WebP'ye çevir ve boyutlandır
            $manager = new ImageManager(new Driver());

            $image = $manager->decode($request->file('logo'))
                ->scaleDown(width: 345, height: 259) // Oranı koruyarak küçült, büyütme
                ->encodeUsingFileExtension('webp', 95);

            // Storage ile public diske yaz (Intervention Image v3/v4 toWebp metodu bir nesne döndürdüğü için stringe çeviriyoruz)
            Storage::disk('public')->put($savePath, (string)$image);
            if (Storage::disk('public')->exists($folder . '/' . $request->old_logo)) {
                Storage::disk('public')->delete($folder . '/' . $request->old_logo);
            }
        }

        MobixProdecer::where('id',$request->id)->update([
            'country_id' => $request->country_id,
            'city_id' => $request->city_id,
            'town_id' => $request->town_id,
            'country_name' => $request->country_name,
            'city_name' => $request->city_name,
            'town_name' => $request->town_name,
            'folder' => $folder,
            'name' => $request->name,
            'search_key' => Str::slug($request->name),
            'company' => $this->nullify($request->company),
            'tax_office' => $this->nullify($request->tax_office),
            'tax_number' => $this->nullify($request->tax_number),
            'address' => $this->nullify($request->address),
            'phone_country_id' => $request->phone_country_id,
            'phone_code' => $request->phone_code,
            'phone' => $this->nullify($request->phone),
            'whatsapp_country_id' => $request->whatsapp_country_id,
            'whatsapp_code' => $request->whatsapp_code,
            'whatsapp' => $this->nullify($request->whatsapp),
            'email' => $this->nullify($request->email),
            'web' => $this->nullify($request->web),
            'instagram' => $this->nullify($request->instagram),
            'facebook' => $this->nullify($request->facebook),
            'product_site_1' => $this->nullify($request->product_site_1),
            'product_site_2' => $this->nullify($request->product_site_2),
            'logo' => $fileName,
            'map_x' => $this->nullify($request->map_x),
            'map_y' => $this->nullify($request->map_y),
            'is_premium' => $this->nullify($request->is_premium == true ? 1 : 0),
            'is_sponsor' => $this->nullify($request->is_sponsor ? 1 : 0),
        ]);

        return ['status' => 'success', 'id' => $request->id];
    }

    private function nullify(?string $value): ?string
    {
        if ($value === null || $value === 'null' || $value === '') {
            return null;
        }
        return $value;
    }

    public function setSponsorPremiumUpdate(Request $request)
    {
        MobixProdecer::where('id',$request->prodecer_id)->update([
            $request->type => $request->value,
        ]);
    }



    // Detail
    public function getSellerProdecerList(Request $request){
        return ['total' => 0 , "data" => []];
    }

    public function getProdecerProductList(Request $request)
    {
        return MobixProduct::with([
                'category:id,json',
                'category_sub:id,json',
            ])
            ->where('prodecer_id',$request->prodecer_id)
            ->orderBy('id','desc')
            ->paginate(20);
    }
    public function getProdecerSpecialProductList(Request $request)
    {
        return ['total' => 0 , "data" => []];
    }

    public function getProdecerCommentList(Request $request)
    {
        return MobixProdecerComment::where('prodecer_id',$request->prodecer_id)->orderBy('id','desc')->paginate(20);
    }


    public function autoScript() {
        return Inertia::render('Mobix/Prodecer/AutoScript/MxAutoScriptList');
    }

    public function autoScriptAdd() {
        return Inertia::render('Mobix/Prodecer/AutoScript/MxAutoScriptDetail', [
            "script" => null,
            "webappUrl" => config('app.mx_webapp_url'),
            "webappToken" => config('app.mx_webapp_token'),
        ]);
    }

    public function autoScriptDetail(Request $request) {
        $script = \App\Models\Mobix\MobixAutoScript::with([
            'prodecer' => fn($q) => $q->select('id', 'name'),
        ])->findOrFail($request->id);
        return Inertia::render('Mobix/Prodecer/AutoScript/MxAutoScriptDetail', [
            "script" => $script,
            "webappUrl" => config('app.mx_webapp_url'),
            "webappToken" => config('app.mx_webapp_token'),
        ]);
    }

    public function autoScriptWizard() {
        return Inertia::render('Mobix/Prodecer/AutoScript/MxAutoScriptWizard');
    }

    public function autoScriptReview() {
        return Inertia::render('Mobix/Prodecer/AutoScript/MxAutoScriptReview');
    }
}
