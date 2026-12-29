<?php

namespace App\Traits\AApanel;

use App\Traits\AApanel;

trait DnsTraits
{
    use AApanel;

    public function get_domain_list($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'plugin?action=a&name=dns_manager&s=get_domain_list');
    }

    public function get_soa_record($request)
    {
        return $this->getHttp($request->server_id, 'plugin?action=a&name=dns_manager&s=get_soa_record', [
            'domain' => $request->domain,
        ]);
    }

    public function get_resolve($request)
    {
        return $this->getHttp($request->server_id, 'plugin?action=a&name=dns_manager&s=get_resolve', [
            'domain' => $request->domain,
        ]);
    }

    public function act_resolve($request)
    {
        $request = (object) $request;

        return $this->getHttp($request->server_id, 'plugin?action=a&name=dns_manager&s=act_resolve', [
            'domain' => $request->domain,
            'type' => $request->type,
            'host' => $request->host,
            'ttl' => $request->ttl,
            'value' => $request->value,
            'act' =>  $request->act,
        ]);
    }

    public function add_domain($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'plugin?action=a&name=dns_manager&s=add_domain', $request->post);
    }

    public function delete_domain($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'plugin?action=a&name=dns_manager&s=delete_domain', $request->post);
    }

    public function cloudflare_create_dns_record($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'v2/ssl_domain?action=create_dns_record', $request->post);
    }
}