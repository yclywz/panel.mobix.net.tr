<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
class AiController extends Controller
{
    public function productAI(Request $request)
    {
        $domain = 'localhost'; // API'nin çalıştığı domain (örn: siteseo.com)
        // 1. Giriş Yap
        $loginResponse = Http::post("http://localhost:3031/api/login", [
            'username' => 'admin',
            'password' => 'Link4125!!##'
        ]);
        // Yanıttan 'siteseo.sid' çerezini al
        $cookies = $loginResponse->cookies();
        $sessionCookie = $cookies->getCookieByName('siteseo.sid');
        if (!$sessionCookie) {
            return response()->json(['error' => 'Oturum çerezi alınamadı'], 401);
        }


        $response = Http::/*withCookies([
            'siteseo.sid' => $sessionCookie->getValue()
        ], $domain)*/
        withHeaders(['X-Tenant-Api-Key' => 'b37baacbda6f3dde13d7ee872d53ad09'])
            ->post('http://localhost:3031/api/product/generate', [
                'productName' => $request->name,
                'fields' => $request->fields,
                'category' => $request->category,
                'material' => '',
                'dimensions' => '',
                'color' => '',
                "forceRefresh" => $request->forceRefresh,
                'features' => [],
                'keywordCount' => 15,
                'explanationWords' => 300,
                'language' => 'tr',
                'tone' => 'professional',
                'targetAudience' => '',
                'extraContext' => '',
                'brandVoice' => 'Samimi, şehirli ve rahat bir mobilya markası dili.',
                'tenant_id' => 1,
            ]);

        if ($response->successful()) {
            $data = $response->json();
            return $data;
            // $data ile devam et
        } else {
            // Hata durumu
            $statusCode = $response->status();
            $errorBody = $response->body();

            return  ['status' => $statusCode , 'body' => $errorBody ];
        }
    }
}
