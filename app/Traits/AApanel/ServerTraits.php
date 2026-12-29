<?php
namespace App\Traits\AApanel;

use App\Traits\AApanel;

trait ServerTraits {
    use AApanel;

    public function get_config($request)
    {
        return $this->getHttp(1, 'config?action=get_config');
    }
    public function get_network($id)
    {
        return $this->getHttp($id, 'v2/system?action=GetNetWork');
    }

    public function ngix_firewall($request){
        return $this->getHttp(1, 'plugin?action=a&name=free_waf&s=get_total_all');
    }
    public function panel_version($request){
        return $this->getHttp(1, 'v2/ajax?action=UpdatePanel');
    }
    public function supervisor($request){
        return $this->getHttp(1, 'plugin?action=a&name=supervisor&s=GetProcessList');
    }
    public function supervisor_status($request){
        return $this->getHttp(1, 'plugin?action=a&name=supervisor&s=GetServerStatus');
    }
    public function get_index_list($request){
        return $this->getHttp(1, 'v2/plugin?action=get_index_list');
    }
    // Klasor Oluşturma
    public function get_create_dir($request)
    {
        return $this->getHttp(1, 'files?action=CreateDir',[
            'path' => $request->path
        ]);
    }
    public function get_delete_dir($server_id,$path)
    {
        return $this->getHttp($server_id, 'files?action=DeleteDir',[
            'path' => $path
        ]);
    }
    // Dosya Oluşturma
    public function get_create_file($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'files?action=CreateFile',$request->data);
    }
    public function get_save_file($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'files?action=SaveFileBody',$request->post);
    }
    public function set_site_run_path($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'v2/site?action=SetSiteRunPath',$request->post);
    }


    # Redis
    public function delete_redis_val($request)
    {
        $request = (object) $request;
        return $this->getHttp($request->server_id, 'v2/database/redis/del_redis_val',$request->post);
    }
}