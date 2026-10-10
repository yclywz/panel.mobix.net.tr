<?php

namespace App\Http\Controllers;
use App\Models\Mobix\MobixStatistics;
use Inertia\Inertia;
use App\Models\Mx\ExchangeRate;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index()
    {
        return Inertia::render('Dashboard', [
            'exchangeRates' => ExchangeRate::orderBy('sort','asc')->get(),
            'mobixStatistics' => MobixStatistics::where('id',1)->first()
        ]);
    }
}
