<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class SetPanelSessionDriver
{
    /**
     * Handle an incoming request.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  \Closure  $next
     * @return mixed
     */
    public function handle(Request $request, Closure $next)
    {
        // Eğer istek 'admin' prefix'ine sahip değilse, session driver'ı 'file' olarak değiştiririz.
        // Böylece sadece admin paneline girenler için Redis (veya .env'deki default) kullanılır.
        // Not: 'array' kullanmak CSRF token'ı sıfırlayacağı için form gönderimlerini bozabilir, 
        // bu yüzden ön yüz için 'file' kullanılması daha sağlıklıdır.
        if (! $request->is('admin*') && ! $request->is('panel*')) {
            config(['session.driver' => 'file']);
        }

        return $next($request);
    }
}
