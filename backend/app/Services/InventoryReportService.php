<?php

namespace App\Services;

use App\Models\InventoryBalance;
use App\Models\InventoryCycleCount;
use App\Models\InventoryMovement;
use App\Models\InventoryTransfer;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;

class InventoryReportService
{
    public function build(array $filters): array
    {
        // Fallback: if inventory tables haven't migrated yet, return empty report
        if (! Schema::hasTable('inventory_balances')) {
            return $this->emptyReport($filters);
        }

        $dateFrom = CarbonImmutable::parse($filters['date_from'] ?? now()->subDays(30)->toDateString())->startOfDay();
        $dateTo   = CarbonImmutable::parse($filters['date_to']   ?? now()->toDateString())->endOfDay();
        if ($dateFrom->greaterThan($dateTo)) {
            [$dateFrom, $dateTo] = [$dateTo->startOfDay(), $dateFrom->endOfDay()];
        }

        $balanceQuery = InventoryBalance::query()
            ->with(['variant.product', 'location'])
            ->whereHas('variant', function ($q) use ($filters): void {
                if ($filters['search'] ?? null) {
                    $q->where('sku', 'like', '%'.$filters['search'].'%');
                }
            })
            ->whereHas('variant.product', function ($q) use ($filters): void {
                if ($filters['category_id'] ?? null) {
                    $q->where('category_id', (int) $filters['category_id']);
                }
            });

        if ($filters['location_id'] ?? null) {
            $balanceQuery->where('location_id', (int) $filters['location_id']);
        }

        $balances        = $balanceQuery->get();
        $periodMovements = InventoryMovement::query()->whereBetween('created_at', [$dateFrom, $dateTo])->get();
        $priorMovements  = InventoryMovement::query()->where('created_at', '<', $dateFrom)->get();

        $periodAggregates = $this->aggregateMovements($periodMovements);
        $priorAggregates  = $this->aggregateMovements($priorMovements);
        $rows = [];

        foreach ($balances as $balance) {
            $key     = $balance->product_variant_id.'|'.$balance->location_id;
            $period  = $periodAggregates->get($key, $this->emptyAggregate());
            $prior   = $priorAggregates->get($key, $this->emptyAggregate());
            $variant = $balance->variant;
            $product = $variant?->product;

            if (! $product) {
                continue;
            }

            $retailPrice  = (float) ($variant->sale_price_override ?? $variant->price_override ?? $product->sale_price ?? $product->base_price ?? 0);
            $unitCost     = (float) ($balance->unit_cost ?? 0);
            $onHandQty    = (int) $balance->on_hand_qty;
            $reservedQty  = (int) $balance->reserved_qty;
            $reorderPoint = (int) ($balance->reorder_point ?: ($variant->reorder_point ?? 5));
            $reorderStatus = $this->reorderStatus($onHandQty, $reorderPoint);
            $periodDays    = max(1, $dateFrom->diffInDays($dateTo) + 1);
            $dailyOut      = (int) $period['stock_out_qty'] / $periodDays;
            $daysOfCover   = $dailyOut > 0 ? round($onHandQty / $dailyOut, 1) : null;

            $rowAnomalies = [];
            if ($onHandQty < 0)                                   $rowAnomalies[] = 'NEGATIVE_STOCK';
            if ($onHandQty > 0 && $balance->unit_cost === null)   $rowAnomalies[] = 'MISSING_UNIT_COST';

            $row = [
                'product_id'           => $product->id,
                'product_name_en'      => $product->name_en,
                'product_name_km'      => $product->name_km,
                'category_id'          => $product->category_id,
                'category_name_en'     => $product->category?->name_en,
                'category_name_km'     => $product->category?->name_km,
                'variant_id'           => $variant->id,
                'variant_sku'          => $variant->sku,
                'size'                 => $variant->size_label ?? $variant->size_value ?? null,
                'color_en'             => $variant->color_name_en ?? null,
                'color_km'             => $variant->color_name_km ?? null,
                'location_id'          => $balance->location_id,
                'location_code'        => $balance->location?->code ?? 'MAIN',
                'location_name_en'     => $balance->location?->name_en ?? 'Main',
                'location_name_km'     => $balance->location?->name_km ?? null,
                'opening_qty'          => (int) $balance->opening_qty + (int) $prior['net_delta'],
                'stock_in_qty'         => (int) $period['stock_in_qty'],
                'stock_out_qty'        => (int) $period['stock_out_qty'],
                'transfer_in_qty'      => (int) $period['transfer_in_qty'],
                'transfer_out_qty'     => (int) $period['transfer_out_qty'],
                'return_qty'           => (int) $period['return_qty'],
                'damaged_qty'          => (int) $period['damaged_qty'],
                'audit_variance_qty'   => (int) $period['audit_variance_qty'],
                'on_hand_qty'          => $onHandQty,
                'reserved_qty'         => $reservedQty,
                'available_to_promise' => $onHandQty - $reservedQty,
                'unit_cost'            => $unitCost,
                'retail_price'         => $retailPrice,
                'stock_cost_value'     => round($onHandQty * $unitCost, 4),
                'stock_retail_value'   => round($onHandQty * $retailPrice, 4),
                'write_off_value'      => round(abs((int) $period['damaged_qty']) * $unitCost, 4),
                'reorder_status'       => $reorderStatus,
                'days_of_cover'        => $daysOfCover,
                'anomalies'            => $rowAnomalies,
            ];

            if (($filters['stock_status'] ?? null) && $row['reorder_status'] !== $filters['stock_status']) {
                continue;
            }

            $rows[] = $row;
        }

        $inTransitTransfers = InventoryTransfer::query()
            ->whereIn('status', ['IN_TRANSIT', 'PARTIAL_RECEIVED'])
            ->get()
            ->map(fn (InventoryTransfer $t): array => [
                'type'            => 'IN_TRANSIT',
                'transfer_id'     => $t->id,
                'variant_id'      => $t->product_variant_id,
                'from_location_id'=> $t->from_location_id,
                'to_location_id'  => $t->to_location_id,
                'remaining_qty'   => $t->expected_qty - $t->received_qty,
            ]);

        $unapprovedCounts = InventoryCycleCount::query()
            ->where('approval_status', '!=', 'APPROVED')
            ->get()
            ->map(fn (InventoryCycleCount $c): array => [
                'type'           => 'UNAPPROVED_CYCLE_COUNT',
                'cycle_count_id' => $c->id,
                'variant_id'     => $c->product_variant_id,
                'location_id'    => $c->location_id,
                'variance_qty'   => $c->variance_qty,
            ]);

        $anomalies = $inTransitTransfers->concat($unapprovedCounts)->values()->all();

        return [
            'data'    => $rows,
            'summary' => [
                'total_rows'                  => count($rows),
                'total_on_hand_qty'           => array_sum(array_column($rows, 'on_hand_qty')),
                'total_reserved_qty'          => array_sum(array_column($rows, 'reserved_qty')),
                'total_available_to_promise'  => array_sum(array_column($rows, 'available_to_promise')),
                'total_stock_cost_value'      => round(array_sum(array_column($rows, 'stock_cost_value')), 4),
                'total_stock_retail_value'    => round(array_sum(array_column($rows, 'stock_retail_value')), 4),
                'total_write_off_value'       => round(array_sum(array_column($rows, 'write_off_value')), 4),
            ],
            'anomalies' => $anomalies,
            'filters'   => [
                'date_from'    => $dateFrom->toIso8601String(),
                'date_to'      => $dateTo->toIso8601String(),
                'category_id'  => $filters['category_id']  ?? null,
                'location_id'  => $filters['location_id']  ?? null,
                'stock_status' => $filters['stock_status'] ?? null,
                'search'       => $filters['search']       ?? null,
            ],
        ];
    }

    private function aggregateMovements(Collection $movements): Collection
    {
        $aggregates = collect();

        foreach ($movements as $movement) {
            $movementType = $movement->original_movement_type ?: $movement->movement_type;
            $locationIds  = $this->locationIdsForMovement($movement, $movementType);

            foreach ($locationIds as $locationId) {
                $key       = $movement->product_variant_id.'|'.$locationId;
                $aggregate = $aggregates->get($key, $this->emptyAggregate());
                $qtyDelta  = (int) $movement->qty_delta;
                $isReversal = $movement->movement_type === 'REVERSAL';
                $originalStatus = $movement->metadata['original_status'] ?? $movement->status;

                if ($movementType === 'STOCK_IN' && ($isReversal ? $movement->from_location_id === $locationId : $movement->to_location_id === $locationId)) {
                    $aggregate['stock_in_qty'] += $qtyDelta;
                } elseif ($movementType === 'STOCK_OUT' && ($isReversal ? $movement->to_location_id === $locationId : $movement->from_location_id === $locationId)) {
                    $aggregate['stock_out_qty'] += -$qtyDelta;
                } elseif ($movementType === 'TRANSFER' && $originalStatus === 'RECEIVED' && ($isReversal ? $movement->from_location_id === $locationId : $movement->to_location_id === $locationId)) {
                    $aggregate['transfer_in_qty'] += $qtyDelta;
                } elseif ($movementType === 'TRANSFER' && $originalStatus === 'IN_TRANSIT' && ($isReversal ? $movement->to_location_id === $locationId : $movement->from_location_id === $locationId)) {
                    $aggregate['transfer_out_qty'] += -$qtyDelta;
                } elseif ($movementType === 'RETURN' && ($isReversal ? $movement->from_location_id === $locationId : $movement->to_location_id === $locationId)) {
                    $aggregate['return_qty'] += $qtyDelta;
                } elseif ($movementType === 'DAMAGED' && ($isReversal ? $movement->to_location_id === $locationId : $movement->from_location_id === $locationId)) {
                    $aggregate['damaged_qty'] += -$qtyDelta;
                } elseif ($movementType === 'CYCLE_COUNT_ADJ') {
                    $aggregate['audit_variance_qty'] += $qtyDelta;
                }

                $aggregate['net_delta'] += $qtyDelta;
                $aggregates->put($key, $aggregate);
            }
        }

        return $aggregates;
    }

    private function locationIdsForMovement(InventoryMovement $movement, string $movementType): array
    {
        if ($movement->movement_type === 'REVERSAL') {
            return array_values(array_filter([$movement->from_location_id, $movement->to_location_id]));
        }
        if ($movementType === 'TRANSFER') {
            return $movement->status === 'IN_TRANSIT' ? [$movement->from_location_id] : [$movement->to_location_id];
        }
        if (in_array($movementType, ['STOCK_IN', 'RETURN'], true)) {
            return [$movement->to_location_id];
        }
        if (in_array($movementType, ['STOCK_OUT', 'DAMAGED'], true)) {
            return [$movement->from_location_id];
        }

        return array_values(array_filter([$movement->from_location_id, $movement->to_location_id]));
    }

    private function emptyAggregate(): array
    {
        return [
            'stock_in_qty'       => 0,
            'stock_out_qty'      => 0,
            'transfer_in_qty'    => 0,
            'transfer_out_qty'   => 0,
            'return_qty'         => 0,
            'damaged_qty'        => 0,
            'audit_variance_qty' => 0,
            'net_delta'          => 0,
        ];
    }

    private function reorderStatus(int $onHandQty, int $reorderPoint): string
    {
        if ($onHandQty <= 0) return 'OUT_OF_STOCK';
        if ($onHandQty <= $reorderPoint) return 'LOW_STOCK';
        if ($reorderPoint > 0 && $onHandQty > $reorderPoint * 2) return 'OVERSTOCK';
        return 'HEALTHY';
    }

    private function emptyReport(array $filters): array
    {
        return [
            'data'      => [],
            'summary'   => [
                'total_rows'                 => 0,
                'total_on_hand_qty'          => 0,
                'total_reserved_qty'         => 0,
                'total_available_to_promise' => 0,
                'total_stock_cost_value'     => 0,
                'total_stock_retail_value'   => 0,
                'total_write_off_value'      => 0,
            ],
            'anomalies' => [],
            'filters'   => $filters,
            'notice'    => 'Inventory tables not yet migrated.',
        ];
    }
}
