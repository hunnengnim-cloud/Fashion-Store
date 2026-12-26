<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\InventoryBalance;
use App\Models\InventoryLocation;
use App\Models\InventoryMovement;
use App\Models\InventoryTransfer;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\InventoryReportService;
use App\Services\InventoryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class InventoryOperationTest extends TestCase
{
    use RefreshDatabase;

    public function test_double_submit_returns_the_same_movement_without_adjusting_stock_twice(): void
    {
        [$variant, $location, $actor] = $this->createInventoryFixture(10);
        $service = app(InventoryService::class);
        $payload = [
            'movement_type' => 'STOCK_IN',
            'variant_sku' => $variant->sku,
            'qty' => 5,
            'location_code' => $location->code,
            'reference_code' => 'PO-001',
            'reason_code' => 'PURCHASE_RECEIPT',
            'unit_cost' => 10,
        ];

        $first = $service->postOperation($payload, $actor->id, 'idem-stock-in');
        $second = $service->postOperation($payload, $actor->id, 'idem-stock-in');

        $this->assertSame($first->id, $second->id);
        $this->assertSame(15, $variant->fresh()->stock_quantity);
        $this->assertSame(1, InventoryMovement::where('idempotency_key', 'idem-stock-in')->count());
    }

    public function test_stock_out_is_rejected_when_available_stock_is_insufficient(): void
    {
        [$variant, $location, $actor] = $this->createInventoryFixture(2);
        $service = app(InventoryService::class);

        try {
            $service->postOperation([
                'movement_type' => 'STOCK_OUT',
                'variant_sku' => $variant->sku,
                'qty' => 3,
                'location_code' => $location->code,
                'reason_code' => 'MANUAL_ORDER',
            ], $actor->id, 'idem-insufficient');
            $this->fail('Expected insufficient stock validation to fail.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('qty', $exception->errors());
        }

        $this->assertSame(2, $variant->fresh()->stock_quantity);
        $this->assertSame(0, InventoryMovement::count());
    }

    public function test_return_can_use_an_rma_reference_without_an_order_id(): void
    {
        [$variant, $location, $actor] = $this->createInventoryFixture(3);

        $movement = app(InventoryService::class)->postOperation([
            'movement_type' => 'RETURN',
            'variant_sku' => $variant->sku,
            'qty' => 1,
            'location_code' => $location->code,
            'reference_code' => 'RMA-001',
            'condition_grade' => 'RESELLABLE',
        ], $actor->id, 'idem-return');

        $this->assertSame(1, $movement->qty_delta);
        $this->assertNull($movement->order_id);
        $this->assertSame(4, $variant->fresh()->stock_quantity);
    }

    public function test_partial_transfer_receipt_updates_the_transfer_and_both_locations(): void
    {
        [$variant, $source, $actor] = $this->createInventoryFixture(10);
        $destination = InventoryLocation::create([
            'code' => 'BRANCH-1',
            'name_en' => 'Branch 1',
            'name_km' => 'សាខា ១',
            'type' => 'BRANCH',
            'is_active' => true,
        ]);
        $service = app(InventoryService::class);

        $shipMovement = $service->postOperation([
            'movement_type' => 'TRANSFER',
            'variant_sku' => $variant->sku,
            'qty' => 6,
            'from_location_code' => $source->code,
            'to_location_code' => $destination->code,
            'reference_code' => 'TRF-001',
        ], $actor->id, 'idem-transfer-ship');

        $transfer = InventoryTransfer::findOrFail($shipMovement->transfer_id);
        $service->receiveTransfer($transfer->id, [
            'received_qty' => 4,
            'reference_code' => 'TRF-001',
        ], $actor->id, 'idem-transfer-receipt-1');
        $this->assertSame('PARTIAL_RECEIVED', $transfer->fresh()->status);

        $service->receiveTransfer($transfer->id, [
            'received_qty' => 2,
            'reference_code' => 'TRF-001',
        ], $actor->id, 'idem-transfer-receipt-2');

        $transfer->refresh();
        $this->assertSame('RECEIVED', $transfer->status);
        $this->assertSame(6, $transfer->received_qty);
        $this->assertSame(4, InventoryBalance::where('product_variant_id', $variant->id)->where('location_id', $source->id)->value('on_hand_qty'));
        $this->assertSame(6, InventoryBalance::where('product_variant_id', $variant->id)->where('location_id', $destination->id)->value('on_hand_qty'));
    }

    public function test_cycle_count_variance_requires_approval_above_threshold(): void
    {
        [$variant, $location, $actor] = $this->createInventoryFixture(10);
        $service = app(InventoryService::class);

        try {
            $service->postOperation([
                'movement_type' => 'CYCLE_COUNT_ADJ',
                'variant_sku' => $variant->sku,
                'counted_qty' => 12,
                'location_code' => $location->code,
                'threshold_qty' => 1,
            ], $actor->id, 'idem-cycle-no-approval');
            $this->fail('Expected cycle count approval validation to fail.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('approval_reference', $exception->errors());
        }

        $movement = $service->postOperation([
            'movement_type' => 'CYCLE_COUNT_ADJ',
            'variant_sku' => $variant->sku,
            'counted_qty' => 12,
            'location_code' => $location->code,
            'threshold_qty' => 1,
            'approval_reference' => 'APPROVAL-001',
        ], $actor->id, 'idem-cycle-approved');

        $this->assertSame(2, $movement->qty_delta);
        $this->assertSame(12, $variant->fresh()->stock_quantity);
    }

    public function test_all_stock_report_returns_valuation_and_movement_totals(): void
    {
        [$variant, $location, $actor] = $this->createInventoryFixture(10);
        $service = app(InventoryService::class);
        $service->postOperation([
            'movement_type' => 'STOCK_IN',
            'variant_sku' => $variant->sku,
            'qty' => 5,
            'location_code' => $location->code,
            'reference_code' => 'PO-001',
            'unit_cost' => 12,
        ], $actor->id, 'idem-report-stock-in');
        $service->postOperation([
            'movement_type' => 'STOCK_OUT',
            'variant_sku' => $variant->sku,
            'qty' => 2,
            'location_code' => $location->code,
            'reason_code' => 'MANUAL_ORDER',
        ], $actor->id, 'idem-report-stock-out');

        $report = app(InventoryReportService::class)->build([
            'date_from' => now()->subDay()->toDateString(),
            'date_to' => now()->toDateString(),
            'location_id' => $location->id,
        ]);

        $this->assertCount(1, $report['data']);
        $row = $report['data'][0];
        $this->assertSame(5, $row['stock_in_qty']);
        $this->assertSame(2, $row['stock_out_qty']);
        $this->assertSame(13, $row['on_hand_qty']);
        $this->assertSame(13, $row['available_to_promise']);
    }

    private function createInventoryFixture(int $stockQuantity): array
    {
        $category = Category::create([
            'name_en' => 'Men',
            'name_km' => 'បុរស',
            'slug' => 'men-'.uniqid(),
            'is_active' => true,
        ]);
        $product = Product::create([
            'category_id' => $category->id,
            'name_en' => 'Test Shirt',
            'name_km' => 'អាវសាកល្បង',
            'slug' => 'test-shirt-'.uniqid(),
            'base_price' => 25,
            'sale_price' => 20,
            'currency' => 'USD',
            'is_active' => true,
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'size_label' => 'M',
            'size_type' => 'label',
            'color_name_en' => 'Blue',
            'color_name_km' => 'ខៀវ',
            'sku' => 'SKU-'.uniqid(),
            'stock_quantity' => $stockQuantity,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 5,
            'reorder_point' => 5,
            'weighted_average_cost' => 10,
            'is_active' => true,
        ]);
        $location = InventoryLocation::where('code', 'MAIN')->firstOrFail();
        InventoryBalance::create([
            'product_variant_id' => $variant->id,
            'location_id' => $location->id,
            'opening_qty' => $stockQuantity,
            'on_hand_qty' => $stockQuantity,
            'reserved_qty' => 0,
            'unit_cost' => 10,
            'reorder_point' => 5,
            'version' => 0,
        ]);

        return [$variant, $location, User::factory()->create()];
    }
}
