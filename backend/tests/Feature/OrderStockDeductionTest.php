<?php

namespace Tests\Feature;

use App\Models\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderStockDeductionTest extends TestCase
{
    use RefreshDatabase;

    public function test_placing_an_order_deducts_the_purchased_quantity(): void
    {
        SiteContent::setValue('catalog_products', [
            ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'stock' => 10],
        ]);

        $response = $this->postJson('/api/v1/orders/place', [
            'num' => 'ORDER-001',
            'products' => [
                ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'qty' => 3],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('order.num', 'ORDER-001')
            ->assertJsonPath('stock_updates.0.sku', 'SKU-001')
            ->assertJsonPath('stock_updates.0.stock', 7);

        $products = SiteContent::getValue('catalog_products', []);
        $this->assertSame(7, $products[0]['stock']);

        $movements = SiteContent::getValue('inventory_movements', []);
        $this->assertCount(1, $movements);
        $this->assertSame('stock_out', $movements[0]['type']);
        $this->assertSame('SKU-001', $movements[0]['sku']);
        $this->assertSame(3, $movements[0]['qty']);
        $this->assertSame(-3, $movements[0]['quantity_change']);
        $this->assertSame(10, $movements[0]['stockBefore']);
        $this->assertSame(7, $movements[0]['stockAfter']);
        $this->assertSame('ORDER-001', $movements[0]['reference']);
    }

    public function test_repeating_the_same_order_does_not_deduct_stock_twice(): void
    {
        SiteContent::setValue('catalog_products', [
            ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'stock' => 10],
        ]);

        $payload = [
            'num' => 'ORDER-001',
            'products' => [
                ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'qty' => 3],
            ],
        ];

        $this->postJson('/api/v1/orders/place', $payload)->assertOk();
        $this->postJson('/api/v1/orders/place', $payload)->assertOk();

        $products = SiteContent::getValue('catalog_products', []);
        $orders = SiteContent::getValue('store_orders', []);
        $movements = SiteContent::getValue('inventory_movements', []);

        $this->assertSame(7, $products[0]['stock']);
        $this->assertCount(1, $orders);
        $this->assertCount(1, $movements);
    }

    public function test_order_is_rejected_when_stock_is_insufficient(): void
    {
        SiteContent::setValue('catalog_products', [
            ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'stock' => 2],
        ]);

        $response = $this->postJson('/api/v1/orders/place', [
            'num' => 'ORDER-001',
            'products' => [
                ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'qty' => 3],
            ],
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['products']);

        $products = SiteContent::getValue('catalog_products', []);
        $orders = SiteContent::getValue('store_orders', []);
        $movements = SiteContent::getValue('inventory_movements', []);

        $this->assertSame(2, $products[0]['stock']);
        $this->assertSame([], $orders);
        $this->assertSame([], $movements);
    }

    public function test_order_snapshots_the_selected_product_image(): void
    {
        SiteContent::setValue('catalog_products', [
            ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'stock' => 10],
        ]);

        $response = $this->postJson('/api/v1/orders/place', [
            'num' => 'ORDER-IMAGE-001',
            'products' => [
                [
                    'sku' => 'SKU-001',
                    'name' => 'Mens Clothing',
                    'qty' => 1,
                    'product_image' => '/uploads/selected-shirt.jpg',
                ],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('order.products.0.product_image', url('/uploads/selected-shirt.jpg'))
            ->assertJsonPath('order.products.0.image', url('/uploads/selected-shirt.jpg'));

        $orders = SiteContent::getValue('store_orders', []);
        $this->assertSame(url('/uploads/selected-shirt.jpg'), $orders[0]['products'][0]['product_image']);
    }
}
