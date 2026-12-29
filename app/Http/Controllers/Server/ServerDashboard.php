<?php

namespace App\Http\Controllers\Server;

use App\Http\Controllers\Controller;
use App\Traits\AApanel\ServerTraits;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ServerDashboard extends Controller
{
    use ServerTraits;

    public function index(){
        return Inertia::render('Server/Dashboard/ServerDashboard', [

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
            'ip'  => MxCrypt::encode('192.168.2.150'),
            'port' => MxCrypt::encode('4125'),
            'token' => MxCrypt::encode('S4PfzDV7q2c3GTYdsnvOhPuoeEvm8wf4')
        ]);*/
    }
}
