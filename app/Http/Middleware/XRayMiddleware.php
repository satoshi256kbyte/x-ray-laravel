<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class XRayMiddleware
{
    public function handle(Request $request, Closure $next)
    {
        // X-Rayサイドカーが自動的にトレースするため、手動設定は不要
        return $next($request);
    }
}
