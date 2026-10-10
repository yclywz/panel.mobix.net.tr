<?php

namespace App\Http\Controllers;

use App\Models\Address\City;
use App\Models\Address\Country;
use App\Models\Address\Town;
use App\Models\Mobix\MobixCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Stichoza\GoogleTranslate\GoogleTranslate;

use Symfony\Component\Process\Exception\ProcessFailedException;
use Symfony\Component\Process\Process;

use Illuminate\Support\Facades\Http;

class LookUpController extends Controller
{
    public function addressCountry(Request $request)
    {
        return Country::select('id','name','iso2','phonecode','inputmask')->where('statu','1')->orderBy('orderby','asc')->get();
    }
    public function addressCity(Request $request)
    {
        return City::select('id','name')->where('country_id',$request->country_id)->orderBy('name','asc')->get();
    }
    public function addressTown(Request $request)
    {
        return Town::select('id','name')->where('city_id',$request->city_id)->orderBy('name','asc')->get();
    }


    public function translate(Request $request)
    {
        if ($request->input('source') == '') {
            return [
                'status' => 'error',
                'msg' => 'Kaynak çeviri kod boş',
            ];
        } elseif ($request->input('target') == '') {
            return [
                'status' => 'error',
                'msg' => 'Hedef çeviri kod boş',
            ];
        } elseif ($request->input('q') == '') {
            return [
                'status' => 'error',
                'msg' => 'Çevrilecek kelime boş ',
            ];
        } else {
            $tr = new GoogleTranslate();
            $req = $tr->setSource($request->input('source'))
                ->setTarget($request->input('target'))
                ->translate($request->input('q'));

            return [
                'status' => 'success',
                'data' => $req,
                'slug' => Str::slug($req)
            ];
        }
    }

    public function pythonScrapper(Request $request)
    {
        $startTime = microtime(true); // İşlem başlamadan önce zaman damgası al

        $arguments = [
            '/usr/bin/python3',
            '-u',
            base_path('python/scraper.py'),
            $request->url,
            '--min_width',
            $request->min_width ?? $request->witdh ?? 500,
        ];

        // Pass user's current session cookies for authentication bypass
        $cookies = $request->cookies->all();
        if (!empty($cookies)) {
            $arguments[] = '--cookies';
            $arguments[] = json_encode($cookies);
        }

        // Pass proxy configuration if requested
        if ($request->proxy) {
            $arguments[] = '--proxy';
            $arguments[] = $request->proxy;
        }

        // Pass optional AI classification flag
        if ($request->ai_classify) {
            $arguments[] = '--ai_classify';
        }

        if($request->browser){
            $arguments[] = '--browser';
        }

        if($request->formats){
            $arguments[] = '--formats';
            $arguments[] = $request->formats;
        }
        $arguments[] = '--extract_exif';
        $arguments[] = '--phash';
        $arguments[] = '--stream';
        $arguments[] = '--aspect_groups';
        $arguments[] = 'square,portrait,landscape,widescreen';


        if($request->url_filter) {
            $arguments[] = '--url_filter';
            $arguments[] = $request->url_filter;
        }

        if($request->aspect_ratio){
            $arguments[] = '--aspect_ratio';
            $arguments[] = $request->aspect_ratio;
        }

        $types = $request->type ?? [];

        if (in_array('type_img', $types)) {
            $arguments[] = '--type_img';
        }
        if (in_array('a_href', $types)) {
            $arguments[] = '--a_href';
        }
        if (in_array('background', $types)) {
            $arguments[] = '--background_url';
        }
        if (in_array('a_data_fancybox', $types)) {
            $arguments[] = '--a_data_fancybox';
        }



        $process = new Process($arguments);
        $process->setTimeout(300);
        $process->start();    // <--- run() yerine start()

// Eğer stream isteniyorsa, output satır satır okunup EventStream / SSE / chunk olarak yollanmalı.
// Burada örnek: SSE response

        return response()->stream(function () use ($process, $startTime) {
            while ($process->isRunning()) {
                $out = $process->getIncrementalOutput();
                if ($out !== '') {
                    $lines = explode("\n", $out);
                    foreach ($lines as $line) {
                        $line = trim($line);
                        if ($line === '') continue;
                        echo "data: $line\n\n";
                        ob_flush(); flush();
                    }
                }
                usleep(50000); // 50ms bekle
            }
            // Son kalan output
            $remain = $process->getIncrementalOutput();
            foreach (explode("\n", $remain) as $line) {
                $line = trim($line);
                if ($line === '') continue;
                echo "data: $line\n\n";
                ob_flush(); flush();
            }

            $endTime = microtime(true);
            $exec = sprintf("%d saniye", (int)($endTime - $startTime));
            echo "data: {\"event\":\"done\",\"execution_time\":\"$exec\"}\n\n";
            flush();
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }
    public function categorySub(Request $request)
    {
        return MobixCategory::select('id','icon','sort','json')->where('category_id',$request->category_id)->get();
    }

    public function proxyImage(Request $request)
    {
        $request->validate([
            'url' => 'required|url'
        ]);

        try {
            $response = Http::timeout(30)->get($request->url);

            if ($response->successful()) {
                $contentType = $response->header('Content-Type') ?: 'application/octet-stream';
                return response($response->body(), 200)
                    ->header('Content-Type', $contentType)
                    ->header('Cache-Control', 'public, max-age=3600');
            }

            return response()->json([
                'status' => 'error',
                'msg' => 'Görsel indirilemedi. HTTP ' . $response->status()
            ], 500);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'msg' => 'Görsel indirilemedi: ' . $e->getMessage()
            ], 500);
        }
    }

    public function downloadImages(Request $request)
    {
        $urls = $request->input('urls', []);
        if (empty($urls)) {
            return response()->json(['status' => 'error', 'msg' => 'URL listesi boş'], 422);
        }

        // Geçici liste dosyası
        $tempDir = sys_get_temp_dir() . '/laravel_scraper_' . uniqid();
        mkdir($tempDir, 0755, true);
        $listFile = $tempDir . '/download_list.txt';
        file_put_contents($listFile, implode("\n", array_map('trim', $urls)));

        // İndirme klasörü
        $downloadDir = storage_path('app/public/temp/scraped');
        if (!is_dir($downloadDir)) {
            mkdir($downloadDir, 0755, true);
        }

        $arguments = [
            '/usr/bin/python3',
            '-u',
            base_path('python/scraper.py'),
            '--download_list',
            $listFile,
            '--download',
            $downloadDir,
            '--stream',
            '--retries',
            '3',
            '--max_bytes',
            '10000000',
            '--convert_webp',
            '--webp_quality',
            '85',
            '--resize_smart',
            config('app.crop_orj_img_witdh') . 'x' . config('app.crop_orj_img_height'),
        ];

        $process = new Process($arguments);
        $process->setTimeout(300);
        $process->start();

        $success = [];
        $failed = [];
        $buffer = '';

        $parseLine = function ($line) use (&$success, &$failed) {
            $line = trim($line);
            if ($line === '') return;
            if (strpos($line, 'data:') === 0) {
                $line = trim(substr($line, 5));
            }
            try {
                $event = json_decode($line, true);
                if (!$event || !isset($event['event'])) return;

                if ($event['event'] === 'image_result' && isset($event['data'])) {
                    $data = $event['data'];
                    $src = $data['src'] ?? null;
                    $downloadedPath = $data['downloaded_path'] ?? null;
                    if ($src && $downloadedPath && file_exists($downloadedPath)) {
                        $success[] = [
                            'src' => $src,
                            'url' => '/storage/temp/scraped/' . basename($downloadedPath),
                            'path' => $downloadedPath
                        ];
                    }
                } elseif ($event['event'] === 'image_failed' && isset($event['data'])) {
                    $data = $event['data'];
                    $failed[] = [
                        'src' => $data['src'] ?? null,
                        'reason' => $data['reason'] ?? 'Bilinmeyen hata'
                    ];
                }
            } catch (\Exception $e) {
                // parse hatalarını yoksay
            }
        };

        while ($process->isRunning()) {
            $out = $process->getIncrementalOutput();
            if ($out !== '') {
                $buffer .= $out;
                while (($pos = strpos($buffer, "\n")) !== false) {
                    $line = substr($buffer, 0, $pos);
                    $buffer = substr($buffer, $pos + 1);
                    $parseLine($line);
                }
            }
            usleep(50000);
        }

        // Son kalan output
        $buffer .= $process->getIncrementalOutput();
        foreach (explode("\n", $buffer) as $line) {
            $parseLine($line);
        }

        // Temp dosyaları temizle
        @unlink($listFile);
        @rmdir($tempDir);

        // Sıralamayı koru: gelen URL sırasına göre düzenle
        $urlOrder = array_flip(array_map('trim', $urls));
        usort($success, function ($a, $b) use ($urlOrder) {
            return ($urlOrder[$a['src']] ?? 0) <=> ($urlOrder[$b['src']] ?? 0);
        });

        // Dosya adlarının önüne tarih prefix'i ekle
        foreach ($success as &$item) {
            $oldPath = $item['path'];
            if (!file_exists($oldPath)) {
                continue;
            }
            $fileName = basename($oldPath);
            $newFileName = date('Ymd_His') . '_' . $fileName;
            $newPath = $downloadDir . DIRECTORY_SEPARATOR . $newFileName;
            if (rename($oldPath, $newPath)) {
                $item['path'] = $newPath;
                $item['url'] = '/storage/temp/scraped/' . $newFileName;
            }
        }
        unset($item);

        return response()->json([
            'status' => 'success',
            'success' => $success,
            'failed' => $failed
        ]);
    }

    public function cleanupScrapedImages(Request $request)
    {
        $request->validate([
            'before_date' => 'required|date_format:Y-m-d'
        ]);

        $beforeDate = $request->input('before_date');
        $before = \DateTime::createFromFormat('Y-m-d', $beforeDate);
        if (!$before) {
            return response()->json(['status' => 'error', 'msg' => 'Geçersiz tarih'], 422);
        }
        $beforeTimestamp = $before->getTimestamp();

        $downloadDir = storage_path('app/public/temp/scraped');
        if (!is_dir($downloadDir)) {
            return response()->json(['status' => 'success', 'deleted' => 0, 'msg' => 'Klasör bulunamadı']);
        }

        $deleted = 0;
        $errors = [];

        foreach (glob($downloadDir . DIRECTORY_SEPARATOR . '*') as $filePath) {
            if (!is_file($filePath)) {
                continue;
            }

            $fileName = basename($filePath);
            if (!preg_match('/^(\d{8})_(\d{6})_/', $fileName, $matches)) {
                continue;
            }

            $fileDate = \DateTime::createFromFormat('Ymd', $matches[1]);
            if (!$fileDate) {
                continue;
            }

            if ($fileDate->getTimestamp() < $beforeTimestamp) {
                if (@unlink($filePath)) {
                    $deleted++;
                } else {
                    $errors[] = $fileName;
                }
            }
        }

        // Klasör boşsa klasörü de sil
        if (is_dir($downloadDir) && count(glob($downloadDir . DIRECTORY_SEPARATOR . '*')) === 0) {
            @rmdir($downloadDir);
        }

        return response()->json([
            'status' => 'success',
            'deleted' => $deleted,
            'errors' => $errors,
            'before_date' => $beforeDate
        ]);
    }

    public function deleteScrapedFiles(Request $request)
    {
        $request->validate([
            'urls' => 'required|array',
            'urls.*' => 'string'
        ]);

        $urls = $request->input('urls', []);
        $downloadDir = storage_path('app/public/temp/scraped');
        $realDownloadDir = realpath($downloadDir) ?: $downloadDir;
        $deleted = 0;
        $errors = [];

        foreach ($urls as $url) {
            if (substr($url, 0, 22) !== '/storage/temp/scraped/') {
                continue;
            }

            $fileName = basename($url);
            $filePath = $downloadDir . DIRECTORY_SEPARATOR . $fileName;
            $realFilePath = realpath($filePath);

            if ($realFilePath === false || !str_starts_with($realFilePath, $realDownloadDir)) {
                continue;
            }

            if (file_exists($filePath) && @unlink($filePath)) {
                $deleted++;
            } else {
                $errors[] = $fileName;
            }
        }

        // Klasör boşsa klasörü de sil
        if (is_dir($downloadDir) && count(glob($downloadDir . DIRECTORY_SEPARATOR . '*')) === 0) {
            @rmdir($downloadDir);
        }

        return response()->json([
            'status' => 'success',
            'deleted' => $deleted,
            'errors' => $errors
        ]);
    }

    public function mailTest()
    {
        $curl = curl_init();

        curl_setopt_array($curl, array(
            CURLOPT_URL => "https://api.zeptomail.eu/v1.1/email",
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_ENCODING => "",
            CURLOPT_MAXREDIRS => 10,
            CURLOPT_TIMEOUT => 30,
            CURLOPT_HTTP_VERSION => CURL_HTTP_VERSION_1_1,
            CURLOPT_CUSTOMREQUEST => "POST",
            CURLOPT_POSTFIELDS => '{
                "from": { "address": "bildirim@mobixsys.com"},
                "reply_to": [ { "address": "noreply@mobixsys.com", "name": "Mobix Yazılım" } ],
                "to": [{"email_address": {"address": "yucel@yucelyavuz.com.tr","name": "MX Dijital"}}],
                "subject":"Test Email",
                "htmlbody":"<div><b> Test email sent successfully. </b></div>",
                }',
            CURLOPT_HTTPHEADER => array(
                "accept: application/json",
                "authorization: Zoho-enczapikey yA6KbHteug/wxzpWEkY+3MLdoo8xqKo9j3+04ijqLJMkLoTgiaE70BU/IdO+LjqM2NLQtPhQaY5CJIHsvdFff5g2NdNRLJTGTuv4P2uV48xh8ciEYNYlgJqhB7MSE6dJdR4tDC00QPkpWA==",
                "cache-control: no-cache",
                "content-type: application/json",
            ),
        ));

        $response = curl_exec($curl);
        $err = curl_error($curl);

        curl_close($curl);

        if ($err) {
            echo "cURL Error #:" . $err;
        } else {
            echo $response;
        }
    }

    private function getAccessToken(): string
    {
        /*
         Döküman sayfası : https://www.zoho.com/developer/oauth/self-client/client-credentials-flow.html

         https://api-console.zoho.eu/client/1000.JR956LQGHUS5FP8RA0UXHAI3ZDF2QC  adresinden "scope=Zeptomail.Domains.All" ile alacaz.  post code kısmını

         code yerine refresh_token kullanabiliriz. daha önceden aldığımızda var.

        */

        return Cache::remember('zeptomail_access_token', 3500, function () {
            $response = Http::asForm()->post('https://accounts.zoho.eu/oauth/v2/token', [
                'grant_type' => 'authorization_code',
                'client_id' => '1000.JR956LQGHUS5FP8RA0UXHAI3ZDF2QC',
                'client_secret' => 'ea325184f1185c8b4d951dcd55558a840057fdf4f5',
                'code' => '1000.803860bbada8ed72db8f0009b315db03.9fbd3181dca7dd8d1b13b896e551dfb8',
            ]);

            dd($response->json(), $response->status()); // TARAYICIDA GÖRMEK İÇİN
        });
    }

    public function addDomain(Request $request)
    {
        /*
         *  "access_token" => "1000.65005e59d3eff377c3dd71bf311ddbe1.87244d7d4ed92e8287ffb82b907403e0"
  "refresh_token" => "1000.1bd65fbe4e8065a61afb8865c4c98d8c.9348a1aa3fa0044eb11d9f566e4afac3"
  "scope" => "Zeptomail.Domains.ALL"
  "api_domain" => "https://www.zohoapis.eu"
  "token_type" => "Bearer"
  "expires_in" => 3600
         */

        $accessToken = '1000.65005e59d3eff377c3dd71bf311ddbe1.87244d7d4ed92e8287ffb82b907403e0';//$this->getAccessToken();

        $response = Http::withHeaders([
            'Authorization' => 'Zoho-oauthtoken ' . $accessToken,
            'Content-Type' => 'application/json',
        ])
            ->post('https://api.zeptomail.eu/v1.1/domains', [
                'domain_name' => 'xmobilya.com.tr',
                'sub_domain_prefix' => 'bounce',
                'mailagent_keys' => [
                    '7306e41d31020199',
                ],
            ]);

        /*$response = Http::withHeaders([
            'Authorization' => 'Zoho-oauthtoken ' . $accessToken,
            'Content-Type' => 'application/json',
        ])
            ->get('https://api.zeptomail.eu/v1.1/domains');*/

        if ($response->successful()) {
            return response()->json($response->json());
        }

        return response()->json([
            'error' => $response->json(),
            'status' => $response->status(),
        ], $response->status());
    }

    public function domainAdd()
    {
        $response = Http::withHeaders([
            'Authorization' => 'Zoho-oauthtoken 1000.505b641970783bd6751f74a9de5bf413.2ab341940ca2fb8fdb84165df0a829f6', // "Zoho-oauthtoken xxxx"
            'Content-Type' => 'application/json',
        ])
            ->post('https://api.zeptomail.in/v1.1/domains', [
                'domain_name' => 'xmobilya.com.tr',
                'sub_domain_prefix' => 'bounce',
                'mailagent_keys' => [
                    '7306e41d31020199',
                ],
            ]);

        if ($response->successful()) {
            return response()->json($response->json());
        }

        return response()->json([
            'error' => $response->json(),
            'status' => $response->status(),
        ], $response->status());
    }
}
