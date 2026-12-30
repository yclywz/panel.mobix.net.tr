<?php

namespace App\Http\Controllers\Server;

use App\Http\Controllers\Controller;
use App\Models\Mx\MxServer;
use App\Support\MxCrypt;
use App\Traits\AApanel\ServerTraits;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ServerDashboard extends Controller
{
    use ServerTraits;

    public function index(){
        return Inertia::render('Server/Dashboard/ServerDashboard', [
            'server' => MxServer::get()
        ]);
    }

    public function getNetwork(Request $request)
    {
        return $this->get_network($request->id);
    }

    public function store()
    {
        /*MxServer::create([
           'name' => 'Local',
            'ip'  => MxCrypt::encode('178.208.187.178'),
            'port' => MxCrypt::encode('4125'),
            'token' => MxCrypt::encode('W0C6g736EaCj3oh1u761G9suf3RmuZVS')
        ]);*/
    }
}
