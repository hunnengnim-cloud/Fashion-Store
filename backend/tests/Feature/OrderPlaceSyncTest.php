<?php

namespace Tests\Feature;

use App\Models\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderPlaceSyncTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Test that placing an order keeps the full customer and product details for the admin receipt.
     */
    public function test_placed_order_keeps_customer_and_product_details(): void
    {
        $response = $this->postJson('/api/v1/orders/place', [
            'num' => 'ORD-24239117',
            'date' => 'Dec 13, 2026',
            'total' => 79.99,
            'payment' => 'Cash on Delivery (COD)',
            'payment_method' => 'cod',
            'payment_status' => 'unpaid',
            'status' => 'pending',
            'courier' => 'J&T Express',
            'tracking_number' => 'JT-519177KH',
            'customer' => [
                'name' => 'Nim Huonneng',
                'phone' => '0882187550',
                'email' => 'nim@example.com',
                'address' => 'Street 907, Phnom Penh',
            ],
            'products' => [
                ['name' => 'Silk Shirt', 'size' => 'M', 'qty' => 1, 'price' => 79.99],
            ],
        ]);

        $response->assertOk()->assertJson(['ok' => true]);

        $storedOrder = SiteContent::getValue('store_orders', [])[0];

        $this->assertSame('Nim Huonneng', $storedOrder['customer']['name']);
        $this->assertSame('0882187550', $storedOrder['customer']['phone']);
        $this->assertSame('Street 907, Phnom Penh', $storedOrder['customer']['address']);
        $this->assertSame('Silk Shirt', $storedOrder['products'][0]['name']);
        $this->assertSame(1, $storedOrder['products'][0]['qty']);
        $this->assertSame(79.99, $storedOrder['products'][0]['price']);
        $this->assertSame('cod', $storedOrder['payment_method']);
        $this->assertSame('JT-519177KH', $storedOrder['tracking_number']);
    }

    /**
     * Test that a flat legacy order payload is converted to the customer and products shape.
     */
    public function test_flat_order_payload_is_normalized_for_admin_receipt(): void
    {
        $this->postJson('/api/v1/orders/place', [
            'num' => 'ORD-1001',
            'name' => 'Sok Dara',
            'phone' => '012345678',
            'address' => 'BKK1, Phnom Penh',
            'items' => [
                ['name' => 'Linen Pants', 'qty' => 2, 'price' => 20],
            ],
            'payment' => 'Cash on Delivery (COD)',
            'paymentStatus' => 'unpaid',
        ])->assertOk();

        $storedOrder = SiteContent::getValue('store_orders', [])[0];

        $this->assertSame('Sok Dara', $storedOrder['customer']['name']);
        $this->assertSame('012345678', $storedOrder['customer']['phone']);
        $this->assertSame('BKK1, Phnom Penh', $storedOrder['customer']['address']);
        $this->assertSame('Linen Pants', $storedOrder['products'][0]['name']);
        $this->assertSame('unpaid', $storedOrder['payment_status']);
        $this->assertSame('cod', $storedOrder['payment_method']);
    }

    /**
     * Test that non-text customer fields are rejected so they cannot break the admin order list.
     */
    public function test_non_text_customer_name_is_rejected(): void
    {
        $this->postJson('/api/v1/orders/place', [
            'num' => 'ORD-1002',
            'customer' => ['name' => ['nested' => 'value']],
        ])->assertUnprocessable()->assertJsonValidationErrors('customer.name');
    }
}
