<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryTransfer extends Model
{
    protected $fillable = [
        'product_variant_id', 'from_location_id', 'to_location_id',
        'expected_qty', 'received_qty', 'status',
        'discrepancy_notes', 'actor_user_id',
        'source_movement_id', 'idempotency_key', 'received_at',
    ];

    protected $casts = [
        'expected_qty' => 'integer',
        'received_qty' => 'integer',
        'received_at'  => 'datetime',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function fromLocation(): BelongsTo
    {
        return $this->belongsTo(InventoryLocation::class, 'from_location_id');
    }

    public function toLocation(): BelongsTo
    {
        return $this->belongsTo(InventoryLocation::class, 'to_location_id');
    }
}
