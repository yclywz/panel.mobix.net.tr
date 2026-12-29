<?php

namespace App\Traits\AApanel;

use App\Traits\AApanel;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

trait HostingTraits
{
    use AApanel;

    public function getData($request)
    {
        $request = (object) $request;
        $table = $request->table ?? 'sites';
        $data = [
            'p' => $request->page ?? 1,
            'limit' => $request->limit ?? 100,
            'table' => $table,
            'search' => $request->search ?? '',
            'order' => '',
            'type' => -1,
        ];

        if($table == 'domain'){
            $data = [
                'table' => $table,
                'list' => 'True',
                'search' => $request->search
            ];
        }

        return $this->getHttp($request->server_id, 'v2/data?action=getData', $data);
    }

    public function getSiteThirtyTotal($request){
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'v2/data?action=getSiteThirtyTotal', [
            'site_type' => 'PHP',
            'start_date' => Carbon::today()->subDays(30)->toDateString(),
            'end_date' => Carbon::today()->toDateString(),
        ]);
    }

    public function getSiteOverview($request){
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'v2/site_monitor?action=get_site_overview', [
            'site_name' => $request->site_name,
        ]);
    }


    public function hostingAddSite($request) {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'v2/site?action=AddSite', [
            'webname' => $request->webname,
            'port' => 80,
            'type' => 'PHP',
            'ps' => Str::slug($request->domain),
            'path' => '/www/wwwroot/seller.mx.net.tr',
            'ftp' => 'false',
            'sql' => 'false',
            'codeing' => 'utf8',
            'version' => $request->version ?? 82,
            'type_id' => 0,
            'set_ssl' => 0,
            'force_ssl' => 0,
            'is_create_default_file' => 'false'
        ]);
    }

    /* SSL::BEGIN */
    public function get_auto_restart_rph($request)
    {
        return $this->getHttp($request->server_id, 'site?action=get_auto_restart_rph', ['sitename' => $request->domain]);
    }

    public function get_restart_rph($request)
    {
        return $this->getHttp($request->server_id, 'site?action=auto_restart_rph', ['sitename' => $request->domain]);
    }

    public function apply_cert_api($request)
    {
        return $this->getHttp($request->server_id, 'acme?action=apply_cert_api', $request->post);
    }

    public function apply_new_ssl($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'v2/ssl_domain?action=apply_new_ssl', $request->post);
    }

    public function set_ssl($request)
    {
        return $this->getHttp($request->server_id, '/site?action=SetSSL', $request->post);
    }

    public function get_ssl($request)
    {
        return $this->getHttp($request->server_id, '/site?action=GetSSL', $request->post);
    }

    public function ssl_tasks_status($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, '/v2/ssl_domain?action=ssl_tasks_status', $request->post);
    }

    public function close_to_https($request)
    {
        return $this->getHttp($request->server_id, 'site?action=CloseToHttps', ['siteName' => $request->domain]);
    }

    public function force_to_https($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'site?action=HttpToHttps', ['siteName' => $request->domain]);
    }
    /* SSL::END */
}