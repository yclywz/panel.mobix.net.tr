<?php

namespace App\Http\Controllers\Mobix;

use App\Http\Controllers\Controller;
use App\Models\Mobix\MobixProdecer;
use App\Models\Mobix\MobixSeller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;

class MxSellerController extends Controller
{
    public function index(){
        return Inertia::render('Mobix/Seller/MxSellerList');
    }
    public function add(){
        return Inertia::render('Mobix/Seller/MxSellerAdd');
    }

    public function edit(Request $request)
    {
        $seller = MobixSeller::where('id',$request->id)->firstOrFail();
        if($seller){
            return Inertia::render('Mobix/Seller/MxSellerEdit',[
                "edit" => $seller
            ]);
        }
    }

    public function Detail(Request $request){
        return Inertia::render('Mobix/Seller/MxSellerDetail',[
            "detail" => MobixSeller::with([
                'country:id,name',
                'city:id,name',
                'town:id,name',
            ])
        ->where('id',$request->id)->firstOrFail()
        ]);
    }

    // POST
    public function getList(Request $request){
        $exp = explode('@', $request->orderby);
        $sql = MobixSeller::
        select('id', 'country_id','city_id','town_id', 'name', 'logo', 'seller_count', 'product_count', 'special_product_count', 'map_x', 'map_y')
            ->with([
                'country:id,name',
                'city:id,name',
                'town:id,name',
            ])
            ->when($request->search, fn($q) => $q->where("search_key", 'like', Str::slug($request->search) . "%"))
            ->when($request->country_id > 0, fn($q) => $q->where('country_id', $request->country_id))
            ->when($request->city_id > 0, fn($q) => $q->where('city_id', $request->city_id))
            ->when($request->town_id > 0, fn($q) => $q->where('town_id', $request->town_id));

        if ($request->grid == 'map') {
            $prodecer = $sql->get();
        } else {
            $prodecer = $sql->orderBy($exp[0], $exp[1])->paginate(15);
        }

        return $prodecer;
    }

    private function nullify(?string $value): ?string
    {
        if ($value === null || $value === 'null' || $value === '') {
            return null;
        }
        return $value;
    }
    public function setInsert(Request $request)
    {
        $folder = 'SLR-' . str()->random(15);
        $fileName = '';
        if ($request->hasFile('logo') && $request->file('logo')->isValid()) {
            $fileName = Str::slug($request->name) . '_' . uniqid() . '.webp';
            $savePath = 'seller/' . $fileName;

            // WebP'ye çevir ve boyutlandır
            $manager = new ImageManager(new Driver());

            $image = $manager->decode($request->file('logo'))
                ->scaleDown(width: 345, height: 259) // Oranı koruyarak küçült, büyütme
                ->encodeUsingFileExtension('webp', 95);

            // Storage ile public diske yaz (Intervention Image v3/v4 toWebp metodu bir nesne döndürdüğü için stringe çeviriyoruz)
            Storage::disk('public')->put($savePath, (string)$image);
        }

        $seller = MobixSeller::create([
            'user_id' => session('id') ?? 0,
            'country_id' => $request->country_id,
            'city_id' => $request->city_id,
            'town_id' => $request->town_id,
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
            'instagram' =>  $this->nullify($request->instagram),
            'facebook' =>  $this->nullify($request->facebook),
            'logo' => $fileName,
            'map_x' =>  $this->nullify($request->map_x),
            'map_y' =>  $this->nullify($request->map_y),
        ]);

        return ['status' => 'success', 'id' => $seller->id];
    }
    public function setUpdate(Request $request)
    {
        $fileName = $request->old_logo;
        if ($request->hasFile('logo') && $request->file('logo')->isValid()) {
            $fileName = Str::slug($request->name) . '_' . uniqid() . '.webp';
            $savePath = 'seller/' . $fileName;

            // WebP'ye çevir ve boyutlandır
            $manager = new ImageManager(new Driver());

            $image = $manager->decode($request->file('logo'))
                ->scaleDown(width: 345, height: 259) // Oranı koruyarak küçült, büyütme
                ->encodeUsingFileExtension('webp', 95);

            // Storage ile public diske yaz (Intervention Image v3/v4 toWebp metodu bir nesne döndürdüğü için stringe çeviriyoruz)
            Storage::disk('public')->put($savePath, (string)$image);
            if (Storage::disk('public')->exists('seller/' . $request->old_logo)) {
                Storage::disk('public')->delete('seller/' . $request->old_logo);
            }
        }

        MobixSeller::where('id',$request->id)->update([
            'country_id' => $request->country_id,
            'city_id' => $request->city_id,
            'town_id' => $request->town_id,
            'country_name' => $request->country_name,
            'city_name' => $request->city_name,
            'town_name' => $request->town_name,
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
            'instagram' => $this->nullify($request->instagram),
            'facebook' => $this->nullify($request->facebook),
            'logo' => $fileName,
            'map_x' => $this->nullify($request->map_x),
            'map_y' => $this->nullify($request->map_y)
        ]);

        return ['status' => 'success', 'id' => $request->id];
    }


}
