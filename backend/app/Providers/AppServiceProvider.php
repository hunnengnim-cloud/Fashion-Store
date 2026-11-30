<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        // Enforce HTTPS in production or behind SSL termination reverse-proxies (e.g. Render, Cloudflare)
        if (app()->environment('production') ||
            (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') ||
            str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }
        // ── API rate limiter ───────────────────────────────────────
        // 60 requests / minute — keyed by authenticated user ID or IP
        RateLimiter::for('api', function (Request $request): Limit {
            return Limit::perMinute(60)->by(
                optional($request->user())->id ?: $request->ip()
            );
        });

        // ── Auth rate limiter ──────────────────────────────────────
        // 10 requests / minute — keyed by IP (login / register brute-force)
        RateLimiter::for('auth', function (Request $request): Limit {
            return Limit::perMinute(10)->by($request->ip());
        });
    }
}
