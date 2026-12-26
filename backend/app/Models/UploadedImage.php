<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UploadedImage extends Model
{
    protected $fillable = [
        'filename',
        'mime_type',
        'image_data',
    ];

    protected $hidden = [
        'image_data',
    ];
}
