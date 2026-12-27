<?php

namespace Tests\Feature;

use App\Models\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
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

    public function test_checkout_order_sends_telegram_the_selected_product_image(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.telegram.org/*/sendPhoto' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 9, 'chat' => ['id' => 123456]],
            ]),
        ]);

        $selectedImage = 'https://example.com/selected-gallery-image.avif';
        SiteContent::setValue('catalog_products', [
            [
                'sku' => 'SKU-001',
                'name' => 'Mens Clothing',
                'image' => 'https://example.com/catalog-default.jpg',
                'stock' => 10,
            ],
        ]);

        $response = $this->postJson('/api/v1/orders/place', [
            'num' => 'ORDER-TELEGRAM-001',
            'customer' => ['name' => 'Customer'],
            'products' => [
                [
                    'sku' => 'SKU-001',
                    'name' => 'Mens Clothing',
                    'qty' => 1,
                    'price' => 50,
                    'image' => $selectedImage,
                ],
            ],
            'total' => 50,
            'payment' => 'Cash on Delivery (COD)',
            'notify_telegram' => true,
        ]);

        $response->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('telegram_notification.ok', true)
            ->assertJsonPath('order.products.0.image', $selectedImage);
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendPhoto')
            && $request['photo'] === $selectedImage
            && str_contains($request['caption'], 'ORDER-TELEGRAM-001'));

        $products = SiteContent::getValue('catalog_products', []);
        $this->assertSame(9, $products[0]['stock']);
    }

    public function test_retrying_a_checkout_order_does_not_send_a_duplicate_telegram_alert(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.telegram.org/*/sendPhoto' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 9, 'chat' => ['id' => 123456]],
            ]),
        ]);

        SiteContent::setValue('catalog_products', [
            ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'stock' => 10],
        ]);
        $payload = [
            'num' => 'ORDER-TELEGRAM-RETRY',
            'customer' => ['name' => 'Customer'],
            'products' => [
                [
                    'sku' => 'SKU-001',
                    'name' => 'Mens Clothing',
                    'qty' => 1,
                    'price' => 50,
                    'image' => 'https://example.com/shirt.jpg',
                ],
            ],
            'total' => 50,
            'notify_telegram' => true,
        ];

        $this->postJson('/api/v1/orders/place', $payload)->assertOk();
        $retryResponse = $this->postJson('/api/v1/orders/place', $payload);

        $retryResponse->assertOk()
            ->assertJsonPath('telegram_notification.ok', true)
            ->assertJsonPath('telegram_notification.skipped', true);
        Http::assertSentCount(1);

        $products = SiteContent::getValue('catalog_products', []);
        $this->assertSame(9, $products[0]['stock']);
    }

    public function test_order_sync_without_checkout_flag_does_not_send_telegram_alerts(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.telegram.org/*' => Http::response(['ok' => true]),
        ]);

        SiteContent::setValue('catalog_products', [
            ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'stock' => 10],
        ]);

        $this->postJson('/api/v1/orders/place', [
            'num' => 'ORDER-SYNC-001',
            'customer' => ['name' => 'Customer'],
            'products' => [
                [
                    'sku' => 'SKU-001',
                    'name' => 'Mens Clothing',
                    'qty' => 1,
                    'price' => 50,
                    'image' => 'https://example.com/shirt.jpg',
                ],
            ],
            'total' => 50,
        ])->assertOk();

        Http::assertSentCount(0);
    }

    public function test_telegram_failure_does_not_undo_the_placed_order(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.telegram.org/*/sendPhoto' => Http::failedConnection(),
        ]);

        SiteContent::setValue('catalog_products', [
            ['sku' => 'SKU-001', 'name' => 'Mens Clothing', 'stock' => 10],
        ]);

        $response = $this->postJson('/api/v1/orders/place', [
            'num' => 'ORDER-TELEGRAM-FAILURE',
            'customer' => ['name' => 'Customer'],
            'products' => [
                [
                    'sku' => 'SKU-001',
                    'name' => 'Mens Clothing',
                    'qty' => 1,
                    'price' => 50,
                    'image' => 'https://example.com/shirt.jpg',
                ],
            ],
            'total' => 50,
            'notify_telegram' => true,
        ]);

        $response->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('telegram_notification.ok', false)
            ->assertJsonPath('telegram_notification.error', 'Telegram notification failed.');
        Http::assertSentCount(1);

        $products = SiteContent::getValue('catalog_products', []);
        $orders = SiteContent::getValue('store_orders', []);
        $this->assertSame(9, $products[0]['stock']);
        $this->assertCount(1, $orders);
    }
}
