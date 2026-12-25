<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SiteContent;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderImageApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
    }

    public function test_customer_order_history_returns_a_full_product_image_url(): void
    {
        $user = User::factory()->create();
        $category = Category::create([
            'name_en' => 'Shirts',
            'name_km' => 'អាវ',
            'slug' => 'shirts',
        ]);
        $product = Product::create([
            'category_id' => $category->id,
            'name_en' => 'Classic Shirt',
            'name_km' => 'អាវ',
            'slug' => 'classic-shirt',
            'base_price' => 25,
        ]);
        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'size_label' => 'M',
            'size_type' => 'label',
            'sku' => 'SHIRT-M',
            'stock_quantity' => 10,
        ]);
        $order = Order::create([
            'order_number' => 'ORDER-IMAGE-API',
            'user_id' => $user->id,
            'shipping_recipient' => $user->name,
            'shipping_phone' => '012345678',
            'shipping_address_line1' => 'Phnom Penh',
            'shipping_city' => 'Phnom Penh',
            'shipping_province' => 'Phnom Penh',
            'subtotal' => 25,
            'total_amount' => 25,
            'currency' => 'USD',
            'fulfillment_status' => 'pending',
            'payment_status' => 'unpaid',
        ]);
        OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'product_name_en' => 'Classic Shirt',
            'product_name_km' => 'អាវ',
            'product_sku' => 'SHIRT-M',
            'size_label' => 'M',
            'size_value' => 'M',
            'product_image' => '/uploads/classic-shirt.jpg',
            'unit_price' => 25,
            'final_price' => 25,
            'quantity' => 1,
            'line_total' => 25,
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/customer/orders')
            ->assertOk()
            ->assertJsonPath('orders.0.items.0.product_image', url('/uploads/classic-shirt.jpg'))
            ->assertJsonPath('orders.0.items.0.image', url('/uploads/classic-shirt.jpg'));
    }

    public function test_admin_order_history_returns_a_full_product_image_url(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        SiteContent::setValue('store_orders', [
            [
                'num' => 'ORDER-ADMIN-IMAGE',
                'products' => [
                    [
                        'name' => 'Classic Shirt',
                        'qty' => 1,
                        'price' => 25,
                        'product_image' => '/uploads/classic-shirt.jpg',
                    ],
                ],
            ],
        ]);

        $this->getJson('/api/v1/admin/orders')
            ->assertOk()
            ->assertJsonPath('data.0.products.0.product_image', url('/uploads/classic-shirt.jpg'))
            ->assertJsonPath('data.0.products.0.image', url('/uploads/classic-shirt.jpg'));
    }
}
