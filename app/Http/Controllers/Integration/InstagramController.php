<?php

namespace App\Http\Controllers\Integration;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Inertia;

class InstagramController extends Controller
{
    public function index()
    {
        return Inertia::render('Integration/Instagram/instagram_list');
    }

    public function getApiTokenList(Request $request)
    {
        try {
            $response = Http::withoutVerifying()
                ->withBasicAuth('api_user', 'Mx%204125Dijital3900@*')
                ->throw()
                ->post(env('APP_MXGRAP') . 'apify/get-list', [
                    "page" => $request->page,
                    "record" => 10
                ]);
            return $response->json();
        } catch (\Illuminate\Http\Client\RequestException $e) {
            report_unless(false, $e);
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }
}
