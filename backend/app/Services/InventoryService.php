<?php

namespace App\Services;

use App\Models\InventoryBalance;
use App\Models\InventoryCycleCount;
use App\Models\InventoryLocation;
use App\Models\InventoryMovement;
use App\Models\InventoryTransfer;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    public const MOVEMENT_TYPES = [
        'STOCK_IN',
        'STOCK_OUT',
        'TRANSFER',
        'RETURN',
        'DAMAGED',
        'CYCLE_COUNT_ADJ',
        'REVERSAL',
    ];

    public function postOperation(array $payload, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $existing = InventoryMovement::where('idempotency_key', $idempotencyKey)->first();
        if ($existing) {
            return $existing;
        }

        return DB::transaction(function () use ($payload, $actorId, $idempotencyKey): InventoryMovement {
            $existing = InventoryMovement::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing;
            }

            $movementType = strtoupper((string) ($payload['movement_type'] ?? ''));
            if (! in_array($movementType, self::MOVEMENT_TYPES, true) || $movementType === 'REVERSAL') {
                throw ValidationException::withMessages(['movement_type' => ['Unsupported inventory operation.']]);
            }

            $variant = $this->resolveVariant((string) ($payload['variant_sku'] ?? ''));
            $qty = (int) ($payload['qty'] ?? 0);

            return match ($movementType) {
                'STOCK_IN' => $this->stockIn($variant, $payload, $qty, $actorId, $idempotencyKey),
                'STOCK_OUT' => $this->stockOut($variant, $payload, $qty, $actorId, $idempotencyKey),
                'TRANSFER' => $this->shipTransfer($variant, $payload, $qty, $actorId, $idempotencyKey),
                'RETURN' => $this->stockReturn($variant, $payload, $qty, $actorId, $idempotencyKey),
                'DAMAGED' => $this->damaged($variant, $payload, $qty, $actorId, $idempotencyKey),
                'CYCLE_COUNT_ADJ' => $this->cycleCount($variant, $payload, $actorId, $idempotencyKey),
            };
        });
    }

    public function receiveTransfer(int $transferId, array $payload, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $existing = InventoryMovement::where('idempotency_key', $idempotencyKey)->first();
        if ($existing) {
            return $existing;
        }

        return DB::transaction(function () use ($transferId, $payload, $actorId, $idempotencyKey): InventoryMovement {
            $existing = InventoryMovement::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing;
            }

            $transfer = InventoryTransfer::query()->lockForUpdate()->findOrFail($transferId);
            if ($transfer->status === 'RECEIVED') {
                throw ValidationException::withMessages(['transfer' => ['This transfer has already been received.']]);
            }

            $receivedQty = (int) ($payload['received_qty'] ?? 0);
            if ($receivedQty <= 0) {
                throw ValidationException::withMessages(['received_qty' => ['Received quantity must be greater than zero.']]);
            }

            $remainingQty = $transfer->expected_qty - $transfer->received_qty;
            if ($receivedQty > $remainingQty) {
                throw ValidationException::withMessages(['received_qty' => ['Received quantity exceeds the remaining transfer quantity.']]);
            }

            $variant = ProductVariant::query()->lockForUpdate()->findOrFail($transfer->product_variant_id);
            $destinationBalance = $this->getBalance($variant, $transfer->to_location_id);
            $this->applyBalanceDelta($destinationBalance, $receivedQty, null);

            $movement = $this->createMovement([
                'movement_type' => 'TRANSFER',
                'product_variant_id' => $variant->id,
                'from_location_id' => $transfer->from_location_id,
                'to_location_id' => $transfer->to_location_id,
                'qty_delta' => $receivedQty,
                'unit_cost' => $destinationBalance->unit_cost,
                'reference_code' => $payload['reference_code'] ?? null,
                'reason_code' => 'TRANSFER_RECEIVED',
                'actor_user_id' => $actorId,
                'idempotency_key' => $idempotencyKey,
                'status' => 'RECEIVED',
                'metadata' => ['discrepancy_notes' => $payload['discrepancy_notes'] ?? null],
                'source_movement_id' => $transfer->source_movement_id,
                'transfer_id' => $transfer->id,
            ]);

            $transfer->received_qty += $receivedQty;
            $transfer->status = $transfer->received_qty === $transfer->expected_qty
                ? 'RECEIVED'
                : 'PARTIAL_RECEIVED';
            $transfer->discrepancy_notes = $payload['discrepancy_notes'] ?? $transfer->discrepancy_notes;
            $transfer->received_at = now();
            $transfer->save();

            $this->updateVariantAggregate($variant);

            return $movement;
        });
    }

    public function voidMovement(int $movementId, array $payload, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $existing = InventoryMovement::where('idempotency_key', $idempotencyKey)->first();
        if ($existing) {
            return $existing;
        }

        return DB::transaction(function () use ($movementId, $payload, $actorId, $idempotencyKey): InventoryMovement {
            $existing = InventoryMovement::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing;
            }

            $original = InventoryMovement::query()->lockForUpdate()->findOrFail($movementId);
            if (InventoryMovement::where('reversal_of_movement_id', $original->id)->exists()) {
                throw ValidationException::withMessages(['movement' => ['This movement has already been reversed.']]);
            }

            $variant = ProductVariant::query()->lockForUpdate()->findOrFail($original->product_variant_id);
            $locationId = $original->qty_delta >= 0
                ? $original->to_location_id
                : $original->from_location_id;
            if (! $locationId) {
                throw ValidationException::withMessages(['movement' => ['The original movement does not have a stock location.']]);
            }

            $balance = $this->getBalance($variant, $locationId);
            $this->applyBalanceDelta($balance, -$original->qty_delta, null);

            $movement = $this->createMovement([
                'movement_type' => 'REVERSAL',
                'product_variant_id' => $variant->id,
                'from_location_id' => $original->qty_delta >= 0 ? $original->to_location_id : null,
                'to_location_id' => $original->qty_delta < 0 ? $original->from_location_id : null,
                'qty_delta' => -$original->qty_delta,
                'unit_cost' => $original->unit_cost,
                'reference_code' => 'VOID-'.$original->id,
                'reason_code' => $payload['reason_code'] ?? 'VOID',
                'actor_user_id' => $actorId,
                'idempotency_key' => $idempotencyKey,
                'status' => 'POSTED',
                'metadata' => [
                    'reason' => $payload['reason'] ?? null,
                    'original_status' => $original->status,
                ],
                'reversal_of_movement_id' => $original->id,
                'original_movement_type' => $original->movement_type,
            ]);

            $this->updateVariantAggregate($variant);

            return $movement;
        });
    }

    private function stockIn(ProductVariant $variant, array $payload, int $qty, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $this->requirePositiveQty($qty);
        $referenceCode = trim((string) ($payload['reference_code'] ?? ''));
        $unitCost = $payload['unit_cost'] ?? null;
        if ($referenceCode === '' || ! is_numeric($unitCost) || (float) $unitCost <= 0) {
            throw ValidationException::withMessages([
                'reference_code' => ['Stock in requires a PO/reference code.'],
                'unit_cost' => ['Stock in requires a positive unit cost.'],
            ]);
        }

        $location = $this->resolveLocation($payload);
        $balance = $this->getBalance($variant, $location->id);
        $this->applyBalanceDelta($balance, $qty, (float) $unitCost);

        $movement = $this->createMovement([
            'movement_type' => 'STOCK_IN',
            'product_variant_id' => $variant->id,
            'to_location_id' => $location->id,
            'qty_delta' => $qty,
            'unit_cost' => (float) $unitCost,
            'reference_code' => $referenceCode,
            'reason_code' => $payload['reason_code'] ?? 'PURCHASE_RECEIPT',
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
            'status' => 'POSTED',
            'metadata' => $payload['metadata'] ?? [],
        ]);

        $this->updateVariantAggregate($variant);

        return $movement;
    }

    private function stockOut(ProductVariant $variant, array $payload, int $qty, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $this->requirePositiveQty($qty);
        $reasonCode = trim((string) ($payload['reason_code'] ?? ''));
        if ($reasonCode === '') {
            throw ValidationException::withMessages(['reason_code' => ['Stock out requires a reason code.']]);
        }

        $location = $this->resolveLocation($payload);
        $balance = $this->getBalance($variant, $location->id);
        $allowBackorder = filter_var($payload['allow_backorder'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $approvalReference = trim((string) ($payload['manager_approval_reference'] ?? ''));
        if ($allowBackorder && $approvalReference === '') {
            throw ValidationException::withMessages([
                'manager_approval_reference' => ['Backorder override requires manager approval.'],
            ]);
        }

        $this->applyBalanceDelta($balance, -$qty, null, $allowBackorder);

        $movement = $this->createMovement([
            'movement_type' => 'STOCK_OUT',
            'product_variant_id' => $variant->id,
            'from_location_id' => $location->id,
            'qty_delta' => -$qty,
            'unit_cost' => $balance->unit_cost,
            'reference_code' => $payload['reference_code'] ?? null,
            'reason_code' => $reasonCode,
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
            'status' => 'POSTED',
            'metadata' => [
                'allow_backorder' => $allowBackorder,
                'manager_approval_reference' => $approvalReference ?: null,
                ...($payload['metadata'] ?? []),
            ],
        ]);

        $this->updateVariantAggregate($variant);

        return $movement;
    }

    private function shipTransfer(ProductVariant $variant, array $payload, int $qty, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $this->requirePositiveQty($qty);
        $fromLocation = $this->resolveLocation([
            'location_id' => $payload['from_location_id'] ?? null,
            'location_code' => $payload['from_location_code'] ?? null,
        ]);
        $toLocation = $this->resolveLocation([
            'location_id' => $payload['to_location_id'] ?? null,
            'location_code' => $payload['to_location_code'] ?? null,
        ]);
        if ($fromLocation->id === $toLocation->id) {
            throw ValidationException::withMessages(['to_location_id' => ['Transfer destination must differ from source.']]);
        }

        $sourceBalance = $this->getBalance($variant, $fromLocation->id);
        $this->applyBalanceDelta($sourceBalance, -$qty, null);

        $transfer = InventoryTransfer::create([
            'product_variant_id' => $variant->id,
            'from_location_id' => $fromLocation->id,
            'to_location_id' => $toLocation->id,
            'expected_qty' => $qty,
            'received_qty' => 0,
            'status' => 'IN_TRANSIT',
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
        ]);

        $movement = $this->createMovement([
            'movement_type' => 'TRANSFER',
            'product_variant_id' => $variant->id,
            'from_location_id' => $fromLocation->id,
            'to_location_id' => $toLocation->id,
            'qty_delta' => -$qty,
            'unit_cost' => $sourceBalance->unit_cost,
            'reference_code' => $payload['reference_code'] ?? null,
            'reason_code' => $payload['reason_code'] ?? 'TRANSFER',
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
            'status' => 'IN_TRANSIT',
            'metadata' => $payload['metadata'] ?? [],
            'transfer_id' => $transfer->id,
        ]);

        $transfer->source_movement_id = $movement->id;
        $transfer->save();
        $this->updateVariantAggregate($variant);

        return $movement;
    }

    private function stockReturn(ProductVariant $variant, array $payload, int $qty, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $this->requirePositiveQty($qty);
        $conditionGrade = strtoupper((string) ($payload['condition_grade'] ?? ''));
        if (! in_array($conditionGrade, ['RESELLABLE', 'DAMAGED', 'REFURBISH'], true)) {
            throw ValidationException::withMessages(['condition_grade' => ['A valid return condition is required.']]);
        }
        if (! ($payload['order_id'] ?? null) && ! trim((string) ($payload['reference_code'] ?? ''))) {
            throw ValidationException::withMessages(['reference_code' => ['A linked order or RMA reference is required.']]);
        }

        $location = $this->resolveLocation($payload);
        $balance = $this->getBalance($variant, $location->id);
        $this->applyBalanceDelta($balance, $qty, null);

        $movement = $this->createMovement([
            'movement_type' => 'RETURN',
            'product_variant_id' => $variant->id,
            'to_location_id' => $location->id,
            'qty_delta' => $qty,
            'unit_cost' => $balance->unit_cost,
            'reference_code' => $payload['reference_code'] ?? null,
            'reason_code' => $payload['reason_code'] ?? 'CUSTOMER_RETURN',
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
            'status' => 'POSTED',
            'order_id' => $payload['order_id'] ?? null,
            'condition_grade' => $conditionGrade,
            'metadata' => $payload['metadata'] ?? [],
        ]);

        $this->updateVariantAggregate($variant);

        return $movement;
    }

    private function damaged(ProductVariant $variant, array $payload, int $qty, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $this->requirePositiveQty($qty);
        $reasonCode = trim((string) ($payload['reason_code'] ?? ''));
        $metadata = $payload['metadata'] ?? [];
        if (
            $reasonCode === '' ||
            ! trim((string) ($metadata['defect_code'] ?? '')) ||
            ! trim((string) ($metadata['photo_url'] ?? ''))
        ) {
            throw ValidationException::withMessages([
                'reason_code' => ['Damaged goods requires a reason code.'],
                'metadata' => ['Damaged goods requires a defect code and photo URL.'],
            ]);
        }

        $location = $this->resolveLocation($payload);
        $balance = $this->getBalance($variant, $location->id);
        $this->applyBalanceDelta($balance, -$qty, null);

        $movement = $this->createMovement([
            'movement_type' => 'DAMAGED',
            'product_variant_id' => $variant->id,
            'from_location_id' => $location->id,
            'qty_delta' => -$qty,
            'unit_cost' => $balance->unit_cost,
            'reference_code' => $payload['reference_code'] ?? null,
            'reason_code' => $reasonCode,
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
            'status' => 'POSTED',
            'metadata' => $metadata,
        ]);

        $this->updateVariantAggregate($variant);

        return $movement;
    }

    private function cycleCount(ProductVariant $variant, array $payload, int $actorId, string $idempotencyKey): InventoryMovement
    {
        $countedQty = (int) ($payload['counted_qty'] ?? -1);
        if ($countedQty < 0) {
            throw ValidationException::withMessages(['counted_qty' => ['A non-negative physical count is required.']]);
        }

        $location = $this->resolveLocation($payload);
        $balance = $this->getBalance($variant, $location->id);
        $variance = $countedQty - $balance->on_hand_qty;
        $threshold = (int) ($payload['threshold_qty'] ?? 0);
        $approvalReference = trim((string) ($payload['approval_reference'] ?? ''));
        if (abs($variance) > $threshold && $approvalReference === '') {
            throw ValidationException::withMessages([
                'approval_reference' => ['Variance above threshold requires manager approval.'],
            ]);
        }

        $this->applyBalanceDelta($balance, $variance, null, true);

        $movement = $this->createMovement([
            'movement_type' => 'CYCLE_COUNT_ADJ',
            'product_variant_id' => $variant->id,
            'from_location_id' => $variance < 0 ? $location->id : null,
            'to_location_id' => $variance >= 0 ? $location->id : null,
            'qty_delta' => $variance,
            'unit_cost' => $balance->unit_cost,
            'reference_code' => $payload['reference_code'] ?? null,
            'reason_code' => $payload['reason_code'] ?? 'CYCLE_COUNT',
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
            'status' => 'POSTED',
            'metadata' => [
                'system_qty' => $balance->on_hand_qty - $variance,
                'counted_qty' => $countedQty,
                'variance_qty' => $variance,
            ],
        ]);

        InventoryCycleCount::create([
            'product_variant_id' => $variant->id,
            'location_id' => $location->id,
            'system_qty' => $balance->on_hand_qty - $variance,
            'counted_qty' => $countedQty,
            'variance_qty' => $variance,
            'threshold_qty' => $threshold,
            'approval_status' => 'APPROVED',
            'approved_by' => $approvalReference !== '' ? $actorId : null,
            'approval_reference' => $approvalReference ?: null,
            'actor_user_id' => $actorId,
            'idempotency_key' => $idempotencyKey,
            'movement_id' => $movement->id,
        ]);

        $this->updateVariantAggregate($variant);

        return $movement;
    }

    private function resolveVariant(string $sku): ProductVariant
    {
        $variant = ProductVariant::query()->lockForUpdate()->where('sku', $sku)->first();
        if (! $variant) {
            throw ValidationException::withMessages(['variant_sku' => ['The selected variant SKU was not found.']]);
        }

        return $variant;
    }

    private function resolveLocation(array $payload): InventoryLocation
    {
        $query = InventoryLocation::query()->where('is_active', true);
        if ($payload['location_id'] ?? null) {
            $query->where('id', (int) $payload['location_id']);
        } else {
            $query->where('code', (string) ($payload['location_code'] ?? 'MAIN'));
        }

        $location = $query->first();
        if (! $location) {
            throw ValidationException::withMessages(['location_id' => ['The selected inventory location was not found.']]);
        }

        return $location;
    }

    private function getBalance(ProductVariant $variant, int $locationId): InventoryBalance
    {
        $balance = InventoryBalance::query()
            ->where('product_variant_id', $variant->id)
            ->where('location_id', $locationId)
            ->lockForUpdate()
            ->first();

        if ($balance) {
            return $balance;
        }

        return InventoryBalance::create([
            'product_variant_id' => $variant->id,
            'location_id' => $locationId,
            'opening_qty' => 0,
            'on_hand_qty' => 0,
            'reserved_qty' => 0,
            'unit_cost' => $variant->weighted_average_cost,
            'reorder_point' => $variant->reorder_point,
            'version' => 0,
        ]);
    }

    private function applyBalanceDelta(
        InventoryBalance $balance,
        int $delta,
        ?float $unitCost,
        bool $allowBackorder = false
    ): void {
        if ($delta < 0 && ! $allowBackorder) {
            $availableQty = $balance->on_hand_qty - $balance->reserved_qty;
            if ($availableQty < abs($delta)) {
                throw ValidationException::withMessages([
                    'qty' => ['Insufficient available stock for this operation.'],
                ]);
            }
        }

        if ($delta > 0 && $unitCost !== null) {
            $existingQty = $balance->on_hand_qty;
            $existingCost = (float) ($balance->unit_cost ?? 0);
            $balance->unit_cost = $existingQty > 0
                ? (($existingQty * $existingCost) + ($delta * $unitCost)) / ($existingQty + $delta)
                : $unitCost;
        }

        $balance->on_hand_qty += $delta;
        $balance->version += 1;
        $balance->save();
    }

    private function updateVariantAggregate(ProductVariant $variant): void
    {
        $balances = InventoryBalance::where('product_variant_id', $variant->id)->get();
        $onHandQty = (int) $balances->sum('on_hand_qty');
        $reservedQty = (int) $balances->sum('reserved_qty');
        $costBasis = $balances->sum(fn (InventoryBalance $balance): float => $balance->on_hand_qty * (float) ($balance->unit_cost ?? 0));
        $weightedAverageCost = $onHandQty > 0 ? $costBasis / $onHandQty : null;

        $variant->stock_quantity = $onHandQty;
        $variant->reserved_quantity = $reservedQty;
        $variant->weighted_average_cost = $weightedAverageCost;
        $variant->save();
    }

    private function createMovement(array $attributes): InventoryMovement
    {
        return InventoryMovement::create([
            ...$attributes,
            'created_at' => now(),
        ]);
    }

    private function requirePositiveQty(int $qty): void
    {
        if ($qty <= 0) {
            throw ValidationException::withMessages(['qty' => ['Quantity must be greater than zero.']]);
        }
    }
}
