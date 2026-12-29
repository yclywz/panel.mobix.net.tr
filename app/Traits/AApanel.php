<?php

namespace App\Traits;

use App\Models\Mx\MxServer;
use App\Support\MxCrypt;

trait AApanel
{
    protected $server;

    protected function getServer($id)
    {
        $server = MxServer::findOrFail($id);

        return $this->server = [
            'protokol' => 'https://',
            'ip_address' => MxCrypt::decode($server->ip),
            'port' => MxCrypt::decode($server->port),
            'token' => MxCrypt::decode($server->token),
        ];
    }

    public function get_lines($request)
    {
        return $this->getHttp($request->server_id, 'ajax?action=get_lines', $request->post);
    }

    public function getUrl($server_id)
    {
        $server = $this->getServer($server_id);
        $url = $server->protokol ?? 'https://'.$server["ip_address"].':'.$server["port"].'/';
        $token = $this->GetKeyData($server["token"]);

        return ['http' => $url, 'token' => $token];
    }

    /* @ SYSTEM  ::: BEGIN */
    public function getHttp($server_id, $url, $post = null)
    {
        $r = $this->getUrl($server_id);

        if (is_null($post)) {
            $p_data = $r['token'];
        } else {
            $p_data = array_merge($post, $r['token']);
        }
        $result = self::HttpPostCookie($r['http'].$url, $p_data);

        $data = json_decode($result, true);

        return $data;
    }

    public static function GetKeyData($key)
    {
        $now_time = time();
        $p_data = [
            'request_token' => md5($now_time.''.md5($key)),
            'request_time' => $now_time,
        ];

        return $p_data;
    }

    private static function HttpPostCookie($url, $data, $timeout = 60)
    {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
        curl_setopt($ch, CURLOPT_POST, 1);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $data);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
        curl_setopt($ch, CURLOPT_HEADER, 0);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, false);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);

        // Cookie dosyası kullanılmasın
        // curl_setopt($ch, CURLOPT_COOKIEJAR, 'aapanel_cache/somecookie.txt'); // Bunu kaldır

        $output = curl_exec($ch);
        curl_close($ch);
        return $output;
    }
    /* @ SYSTEM  ::: END */
}