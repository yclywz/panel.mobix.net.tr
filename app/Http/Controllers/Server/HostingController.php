<?php

namespace App\Http\Controllers\Server;

use App\Http\Controllers\Controller;
use App\Models\Mx\MxServer;
use App\Traits\AApanel\HostingTraits;
use Illuminate\Http\Request;
use Inertia\Inertia;

class HostingController extends Controller
{
    use HostingTraits;

    public function index(){
        return Inertia::render('Server/Hosting/HostingList', [
            'server' => MxServer::get()
        ]);
    }

    public function detail(){
        return Inertia::render('Server/Hosting/HostingDetail', [

        ]);
    }

    public function hostingGetData(Request $request){
        return $this->getData([
            'server_id' => $request->id,
            'page' => $request->page ?? 1,
            'limit' => $request->limit ?? 10,
            'table' => $request->table ?? 'sites',
            'search' => $request->search ?? '',
        ]);
    }

    public function siteThirtyTotal(Request $request)
    {
        return $this->getSiteThirtyTotal([
            'server_id' => $request->id,
        ]);
    }
    public function siteOverview(Request $request)
    {
        return $this->getSiteOverview([
            'server_id' => $request->id,
            'site_name' => $request->site_name,
        ]);
    }
}
