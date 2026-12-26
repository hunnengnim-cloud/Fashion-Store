<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InventoryController extends Controller
{
    public function __construct(private InventoryService $inventoryService) {}

    public function operate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'movement_type' => ['required', 'string', Rule::in(InventoryService::MOVEMENT_TYPES)],
            'variant_sku' => ['required', 'string', 'max:100'],
            'qty' => ['nullable', 'integer', 'min:1'],
            'counted_qty' => ['nullable', 'integer', 'min:0'],
            'location_id' => ['nullable', 'integer', 'exists:inventory_locations,id'],
            'location_code' => ['nullable', 'string', 'max:40'],
            'from_location_id' => ['nullable', 'integer', 'exists:inventory_locations,id'],
            'from_location_code' => ['nullable', 'string', 'max:40'],
            'to_location_id' => ['nullable', 'integer', 'exists:inventory_locations,id'],
            'to_location_code' => ['nullable', 'string', 'max:40'],
            'reference_code' => ['nullable', 'string', 'max:100'],
            'reason_code' => ['nullable', 'string', 'max:80'],
            'unit_cost' => ['nullable', 'numeric', 'min:0.0001'],
            'order_id' => ['nullable', 'integer', 'exists:orders,id'],
            'condition_grade' => ['nullable', 'string', 'in:RESELLABLE,DAMAGED,REFURBISH'],
            'metadata' => ['nullable', 'array'],
            'allow_backorder' => ['nullable', 'boolean'],
            'manager_approval_reference' => ['nullable', 'string', 'max:120'],
            'threshold_qty' => ['nullable', 'integer', 'min:0'],
            'approval_reference' => ['nullable', 'string', 'max:120'],
        ]);

        $idempotencyKey = $this->idempotencyKey($request);
        $movement = $this->inventoryService->postOperation(
            $validated,
            (int) $request->user()->id,
            $idempotencyKey
        );

        return response()->json([
            'ok' => true,
            'movement' => $movement,
        ], 201);
    }

    public function receiveTransfer(Request $request, int $transfer): JsonResponse
    {
        $validated = $request->validate([
            'received_qty' => ['required', 'integer', 'min:1'],
            'reference_code' => ['nullable', 'string', 'max:100'],
            'discrepancy_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $movement = $this->inventoryService->receiveTransfer(
            $transfer,
            $validated,
            (int) $request->user()->id,
            $this->idempotencyKey($request)
        );

        return response()->json([
            'ok' => true,
            'movement' => $movement,
        ], 201);
    }

    public function voidMovement(Request $request, int $movement): JsonResponse
    {
        $validated = $request->validate([
            'reason_code' => ['required', 'string', 'max:80'],
            'reason' => ['nullable', 'string', 'max:2000'],
        ]);

        $reversal = $this->inventoryService->voidMovement(
            $movement,
            $validated,
            (int) $request->user()->id,
            $this->idempotencyKey($request)
        );

        return response()->json([
            'ok' => true,
            'movement' => $reversal,
        ], 201);
    }

    private function idempotencyKey(Request $request): string
    {
        $key = trim((string) $request->header('Idempotency-Key'));
        if ($key === '') {
            throw ValidationException::withMessages([
                'Idempotency-Key' => ['An Idempotency-Key header is required.'],
            ]);
        }

        return $key;
    }
}
