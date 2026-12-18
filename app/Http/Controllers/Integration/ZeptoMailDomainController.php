<?php

namespace App\Http\Controllers\Integration;

use App\Http\Controllers\Controller;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class ZeptoMailDomainController extends Controller
{
    private const TOKEN_CACHE_KEY = 'zeptomail_access_token';
    private const SCOPE = 'Zeptomail.Domains.ALL';

    /** Tüm domainleri listeler */
    public function index(): JsonResponse
    {
        return $this->send('get', '/domains');
    }

    /** Yeni domain ekler */
    public function store(Request $request): JsonResponse
    {


        return $this->send('post', '/domains', [
            'domain_name'       => strtolower('yucelyavuz.com.tr'),
            'sub_domain_prefix' => 'bounce',
            'mailagent_keys'    => [config('services.zeptomail.agent_key')],
        ]);
    }

    /** Tek domainin detayını getirir */
    public function show(string $domainKey): JsonResponse
    {
        return $this->send('get', $this->domainPath($domainKey));
    }

    /** DNS kayıtları eklendikten sonra doğrulamayı tetikler */
    public function verify(string $domainKey): JsonResponse
    {
        return $this->send('put', $this->domainPath($domainKey) . '/verify');
    }

    /** Domaini siler */
    public function destroy(string $domainKey): JsonResponse
    {
        return $this->send('delete', $this->domainPath($domainKey));
    }

    /* ------------------------------------------------------------------ */
    /* Yardımcı metotlar                                                   */
    /* ------------------------------------------------------------------ */

    private function domainPath(string $domainKey): string
    {
        abort_unless(preg_match('/^[A-Za-z0-9_-]+$/', $domainKey), 422, 'Geçersiz domain key.');

        return "/domains/{$domainKey}";
    }

    private function send(string $method, string $path, array $data = []): JsonResponse
    {
        try {
            $response = $this->call($method, $path, $data);

            // Token beklenmedik şekilde geçersiz olduysa: cache'i sil, yeni token al, bir kez daha dene
            if ($response->status() === 401) {
                Cache::forget(self::TOKEN_CACHE_KEY);
                $response = $this->call($method, $path, $data);
            }
        } catch (ConnectionException | RuntimeException $e) {
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'ZeptoMail ile iletişim kurulamadı.',
            ], 502);
        }

        return response()->json([
            'success' => $response->successful(),
            'data'    => $response->json(),
        ], $response->status());
    }

    private function call(string $method, string $path, array $data): Response
    {
        $url = rtrim(config('services.zeptomail.api_url'), '/') . $path;

        return $data
            ? $this->client()->{$method}($url, $data)
            : $this->client()->{$method}($url);
    }

    private function client(): PendingRequest
    {
        return Http::withToken($this->getAccessToken(), 'Zoho-oauthtoken')
            ->acceptJson()
            ->timeout(30);
    }

    /**
     * Cache'te geçerli token varsa onu döner; yoksa (ilk kullanım ya da süre dolmuş)
     * sıfırdan yeni token alır.
     */
    private function getAccessToken(): string
    {
        $cached = Cache::get(self::TOKEN_CACHE_KEY);

        if ($cached) {
            return $cached;
        }

        $config = config('services.zeptomail');

        $response = Http::asForm()->timeout(30)->post(
            rtrim($config['accounts_url'], '/') . '/oauth/v2/token',
            [
                'grant_type'    => 'refresh_token',
                'client_id'     => $config['client_id'],
                'client_secret' => $config['client_secret'],
                'refresh_token' => $config['refresh_token'],
            ]
        );

        $token = $response->json('access_token');

        // Zoho hatayı bazen HTTP 200 ile döndürür; token yoksa cache'lemeden hata ver
        if (! $token) {
            throw new RuntimeException('Zoho token alınamadı: ' . $response->body());
        }

        // Süresi dolmadan yenilemek için 2 dakika erken düşür
        $ttl = max(60, (int) $response->json('expires_in', 3600) - 120);

        Cache::put(self::TOKEN_CACHE_KEY, $token, $ttl);

        return $token;
    }
}

