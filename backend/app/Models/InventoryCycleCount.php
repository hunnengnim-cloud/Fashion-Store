<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryCycleCount extends Model
{
    protected $fillable = [
        'product_variant_id', 'location_id',
        'system_qty', 'counted_qty', 'variance_qty',
        'threshold_qty', 'approval_status',
        'approved_by', 'approval_reference',
        'actor_user_id', 'idempotency_key', 'movement_id',
    ];

    protected $casts = [
        'system_qty'   => 'integer',
        'counted_qty'  => 'integer',
        'variance_qty' => 'integer',
        'threshold_qty'=> 'integer',
    ];

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(InventoryLocation::class, 'location_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
