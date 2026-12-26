<?php

use App\Models\UploadedImage;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes — SPA Catch-All
|--------------------------------------------------------------------------
| This app is a React SPA served by Laravel. Every non-API, non-asset
| request must return index.html so React Router can handle the URL.
| The {any?} wildcard below catches ALL paths including /admin, /login, etc.
*/

// ── Static asset helpers (images, uploads, avatars) ──────────────

Route::get('/uploads/{filename}', function (string $filename) {
    $file = basename($filename);

    $uploadedImage = UploadedImage::query()->where('filename', $file)->first();
    if ($uploadedImage !== null) {
        $imageContents = base64_decode($uploadedImage->image_data, true);
        if ($imageContents === false) {
            throw new UnexpectedValueException('Stored product image data is invalid.');
        }

        return response($imageContents, 200, [
            'Content-Type' => $uploadedImage->mime_type,
            'Cache-Control' => 'public, max-age=31536000',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    foreach ([
        public_path('uploads/'.$file),
        storage_path('app/public/uploads/'.$file),
        storage_path('app/uploads/'.$file),
    ] as $path) {
        if (file_exists($path) && is_file($path)) {
            return response()->file($path, [
                'Content-Type' => @mime_content_type($path) ?: 'image/jpeg',
                'Cache-Control' => 'public, max-age=31536000',
            ]);
        }
    }

    return response()->json(['message' => 'Not found'], 404);
})->where('filename', '[A-Za-z0-9_.\\-]+');

Route::get('/avatars/{filename}', function (string $filename) {
    $file = basename($filename);
    foreach ([
        public_path('avatars/'.$file),
        storage_path('app/public/avatars/'.$file),
    ] as $path) {
        if (file_exists($path) && is_file($path)) {
            return response()->file($path, [
                'Content-Type'  => @mime_content_type($path) ?: 'image/jpeg',
                'Cache-Control' => 'public, max-age=31536000',
            ]);
        }
    }
    return response()->json(['message' => 'Not found'], 404);
})->where('filename', '[A-Za-z0-9_.\\-]+');

Route::get('/storage/{path}', function (string $path) {
    $clean = ltrim(str_replace(['../', '..\\'], '', $path), '/');
    foreach ([
        storage_path('app/public/'.$clean),
        public_path('storage/'.$clean),
        public_path($clean),
    ] as $p) {
        if (file_exists($p) && is_file($p)) {
            return response()->file($p, [
                'Content-Type'  => @mime_content_type($p) ?: 'application/octet-stream',
                'Cache-Control' => 'public, max-age=31536000',
            ]);
        }
    }
    return response()->json(['message' => 'Not found'], 404);
})->where('path', '.*');

// ── SPA wildcard — serves index.html for EVERY other URL ─────────
// This covers /, /admin, /admin/login, /login, /register,
// /men, /women, /kids, /shoes, /accessories, /sale, and anything else.

Route::get('/{any?}', function () {
    $index = public_path('index.html');

    if (! file_exists($index)) {
        return response()->json([
            'error'   => 'index.html not found in public/',
            'public'  => public_path(),
            'files'   => array_slice(scandir(public_path()) ?: [], 0, 20),
        ], 500);
    }

    return response(file_get_contents($index), 200, [
        'Content-Type'  => 'text/html; charset=UTF-8',
        'Cache-Control' => 'no-store, no-cache, must-revalidate',
    ]);
})->where('any', '.*');
