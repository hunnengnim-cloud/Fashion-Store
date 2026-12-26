<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryMovement extends Model
{
    public const UPDATED_AT = null; // append-only ledger — no updated_at

    protected $fillable = [
        'movement_type', 'product_variant_id',
        'from_location_id', 'to_location_id',
        'qty_delta', 'unit_cost',
        'reference_code', 'reason_code',
        'actor_user_id', 'idempotency_key',
        'status', 'condition_grade',
        'order_id', 'transfer_id',
        'source_movement_id', 'reversal_of_movement_id',
        'original_movement_type', 'metadata',
    ];

    protected $casts = [
        'qty_delta'  => 'integer',
        'unit_cost'  => 'float',
        'metadata'   => 'array',
        'created_at' => 'datetime',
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

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_user_id');
    }

    public function reversalOf(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reversal_of_movement_id');
    }
}
