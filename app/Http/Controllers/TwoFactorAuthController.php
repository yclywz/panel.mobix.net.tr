<?php

namespace App\Http\Controllers;

use App\Models\OptToken;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Inertia\Inertia;
use OTPHP\Factory;
use OTPHP\TOTP;
use OTPHP\HOTP;
use Zxing\QrReader;
use Illuminate\Support\Facades\Storage;

class TwoFactorAuthController extends Controller
{
    public function index()
    {
        return Inertia::render('2FAuth/2fauth/2fauth', []);
    }

    public function caseList(Request $request)
    {
        return OptToken::where('user_id',session('user_id') ?? 0)->paginate(20);
    }

    public function generateCode(Request $request)
    {
        $opt = OptToken::where('id',$request->id)->first();
        if($opt){
            $totp = TOTP::create($opt->secret, $opt->period, 'sha1', $opt->digits);
            $totp->now();

            return response()->json([
                'status' => 'success',
                'code' => $totp->now(),
                'time' => $opt->period - (time() % $opt->period),
            ]);
        }else{

        }
    }

    public function storeFromQrUri(Request $request)
    {

        // Factory::loadFromProvisioningUri() -> URI'yi parse edip
        // içindeki tipe göre (totp/hotp) doğru nesneyi otomatik döner
        $otp = Factory::loadFromProvisioningUri($request->uri);

        // $otp artık bir TOTP ya da HOTP nesnesi (URI'deki host'a göre)
        $secret = $otp->getSecret();
        $issuer = $otp->getIssuer();
        $label  = $otp->getLabel();
        $digits = $otp->getDigits();

        // TOTP ise period, HOTP ise counter bilgisi olur
        $period = $otp instanceof TOTP ? $otp->getPeriod() : 30;
        $counter = $otp instanceof HOTP ? $otp->getCounter() : null;

        $account = str_contains($label, ':')
            ? trim(explode(':', $label, 2)[1])
            : $label;

        $secretHash = hash_hmac('sha256', $secret, config('app.key'));

        OptToken::updateOrCreate([
                'user_id' => session('user_id') ?? 0,
                'secret_hash' => $secretHash,
            ],
            [
                'issuer'  => str_replace(['.','_','-'],' ',$issuer),
                'account' => $account,
                'secret' => $secret,
                'label'  => $label,
                'digits' => $digits,
                'period' => $period,
            ]);

        return response()->json([
            'tip' => $otp instanceof TOTP ? 'totp' : 'hotp',
            'qr_dan_cikarilanlar' => [
                'issuer' => $issuer,
                'label' => $label,
                'account' => $account,
                'secret' => $secret,
            ],
            'digits' => $digits,
            'period' => $period,
            'counter' => $counter,
            'su_anki_kod' => $otp->now(), // hem TOTP hem HOTP'de now() çalışır
        ], 200);
    }

    public function decodeQR(Request $request)
    {
        $request->validate([
            'image' => 'required|image|max:5120',
        ]);

        $path = $request->file('image')->store('temp-qr');
        $fullPath = Storage::path($path);

        $text = $this->tryDecodeWithFallbacks($fullPath);

        //Storage::delete($path);

        if ($text === false || empty($text)) {
            return response()->json([
                'success' => false,
                'message' => 'QR okunamadı',
            ]);
        }

        return response()->json([
            'success' => true,
            'result' => $text,
        ]);
    }

    private function tryDecodeWithFallbacks(string $originalPath): string|false
    {
        $attempts = [
            fn() => $originalPath,
            fn() => $this->preprocessMedianBlur($originalPath),
            fn() => $this->preprocessSharpen($originalPath),
        ];

        foreach ($attempts as $prepare) {
            $path = $prepare();

            $text = $this->decodeWithZbar($path);

            if ($path !== $originalPath) {
                @unlink($path);
            }

            if ($text !== false && !empty($text)) {
                return $text;
            }
        }

        return false;
    }

    private function decodeWithZbar(string $path): string|false
    {
        $output = shell_exec('zbarimg --quiet --raw ' . escapeshellarg($path) . ' 2>/dev/null');
        $output = trim((string) $output);

        return $output !== '' ? $output : false;
    }

    private function preprocessMedianBlur(string $inputPath): string
    {
        $imagick = new \Imagick($inputPath);
        $imagick->transformImageColorspace(\Imagick::COLORSPACE_GRAY);
        $imagick->medianFilterImage(3);
        $imagick->normalizeImage();
        $out = $inputPath . '_median.png';
        $imagick->writeImage($out);
        $imagick->clear();
        $imagick->destroy();
        return $out;
    }

    private function preprocessSharpen(string $inputPath): string
    {
        $imagick = new \Imagick($inputPath);
        $imagick->transformImageColorspace(\Imagick::COLORSPACE_GRAY);
        $imagick->sharpenImage(0, 1);
        $imagick->contrastImage(true);
        $out = $inputPath . '_sharpen.png';
        $imagick->writeImage($out);
        $imagick->clear();
        $imagick->destroy();
        return $out;
    }
}
