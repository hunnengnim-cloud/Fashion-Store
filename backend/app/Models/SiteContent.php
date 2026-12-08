<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class SiteContent extends Model
{
    protected $fillable = [
        'key',
        'value',
        'updated_by',
    ];

    /**
     * Retrieve a decoded JSON value by key from site_contents.
     */
    public static function getValue(string $key, mixed $default = null): mixed
    {
        try {
            if (! Schema::hasTable('site_contents')) {
                return $default;
            }
            $row = static::where('key', $key)->first();
            if (! $row || $row->value === null) {
                return $default;
            }
            $decoded = json_decode($row->value, true);

            return json_last_error() === JSON_ERROR_NONE ? $decoded : $default;
        } catch (\Throwable $e) {
            return $default;
        }
    }

    /**
     * Store a JSON-encoded value by key in site_contents.
     */
    public static function setValue(string $key, mixed $value, ?int $userId = null): void
    {
        if (! Schema::hasTable('site_contents')) {
            return;
        }
        static::updateOrCreate(
            ['key' => $key],
            [
                'value' => json_encode($value, JSON_UNESCAPED_UNICODE),
                'updated_by' => $userId,
            ]
        );
    }
}
