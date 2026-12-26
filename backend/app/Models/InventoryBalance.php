<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryBalance extends Model
{
    protected $fillable = [
        'product_variant_id', 'location_id',
        'opening_qty', 'on_hand_qty', 'reserved_qty',
        'unit_cost', 'reorder_point', 'version',
    ];

    protected $casts = [
        'opening_qty'  => 'integer',
        'on_hand_qty'  => 'integer',
        'reserved_qty' => 'integer',
        'unit_cost'    => 'float',
        'reorder_point'=> 'integer',
        'version'      => 'integer',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(InventoryLocation::class, 'location_id');
    }
}
