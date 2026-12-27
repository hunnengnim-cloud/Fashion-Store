<?php

namespace Tests\Feature;

use App\Models\SiteContent;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductActivityReportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
    }

    public function test_admin_can_view_product_sales_and_inventory_activity_for_a_date_range(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        SiteContent::setValue('store_orders', [
            [
                'num' => 'ORD-1001',
                'status' => 'pending',
                'created_at' => '2026-12-27T09:00:00+07:00',
                'products' => [
                    ['name' => 'Linen Shirt', 'sku' => 'SHIRT-01', 'qty' => 2, 'price' => 10],
                    ['name' => 'Chino Pants', 'sku' => 'PANTS-01', 'qty' => 1, 'price' => 20],
                ],
            ],
            [
                'num' => 'ORD-1002',
                'status' => 'cancelled',
                'created_at' => '2026-12-27T10:00:00+07:00',
                'products' => [['name' => 'Linen Shirt', 'sku' => 'SHIRT-01', 'qty' => 5, 'price' => 10]],
            ],
            [
                'num' => 'ORD-0999',
                'status' => 'delivered',
                'created_at' => '2026-12-26T10:00:00+07:00',
                'products' => [['name' => 'Linen Shirt', 'sku' => 'SHIRT-01', 'qty' => 8, 'price' => 10]],
            ],
        ], $admin->id);
        SiteContent::setValue('inventory_movements', [
            ['type' => 'stock_in', 'sku' => 'SHIRT-01', 'productName' => 'Linen Shirt', 'qty' => 8, 'timestamp' => '2026-12-27T08:00:00+07:00'],
            ['type' => 'damaged', 'sku' => 'SHIRT-01', 'productName' => 'Linen Shirt', 'qty' => 2, 'timestamp' => '2026-12-27T09:00:00+07:00'],
            ['type' => 'return', 'sku' => 'PANTS-01', 'productName' => 'Chino Pants', 'qty' => 1, 'condition' => 'Minor Defect', 'timestamp' => '2026-12-27T10:00:00+07:00'],
            ['type' => 'stock_in', 'sku' => 'SHIRT-01', 'qty' => 100, 'timestamp' => '2026-12-26T08:00:00+07:00'],
        ], $admin->id);

        $response = $this->getJson('/api/v1/admin/reports/product-activity?date_from=2026-12-27&date_to=2026-12-27');

        $response->assertOk()
            ->assertJsonPath('summary.orders_count', 1)
            ->assertJsonPath('summary.units_sold', 3)
            ->assertJsonPath('summary.total_sales', 40)
            ->assertJsonPath('summary.stock_in_quantity', 8)
            ->assertJsonPath('summary.damaged_quantity', 3)
            ->assertJsonPath('products_sold.0.product_name', 'Linen Shirt')
            ->assertJsonPath('products_sold.0.units_sold', 2)
            ->assertJsonPath('products_sold.0.sales_total', 20)
            ->assertJsonCount(2, 'products_sold')
            ->assertJsonCount(3, 'inventory_activity');
    }

    public function test_returns_401_when_a_guest_requests_the_report(): void
    {
        $this->getJson('/api/v1/admin/reports/product-activity?date_from=2026-12-27&date_to=2026-12-27')
            ->assertUnauthorized();
    }

    public function test_returns_403_when_a_customer_requests_the_report(): void
    {
        $customer = User::factory()->create();
        $customer->assignRole('customer');
        Sanctum::actingAs($customer);

        $this->getJson('/api/v1/admin/reports/product-activity?date_from=2026-12-27&date_to=2026-12-27')
            ->assertForbidden();
    }

    public function test_rejects_a_date_range_that_ends_before_it_starts(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        $this->getJson('/api/v1/admin/reports/product-activity?date_from=2026-12-28&date_to=2026-12-27')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('date_to');
    }

    public function test_report_dates_follow_the_requested_local_timezone(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);
        SiteContent::setValue('store_orders', [
            [
                'num' => 'ORD-TZ-1',
                'status' => 'delivered',
                'created_at' => '2026-12-26T18:30:00Z',
                'products' => [['name' => 'Local-Day Shirt', 'sku' => 'TZ-01', 'qty' => 1, 'price' => 12]],
            ],
        ], $admin->id);

        $this->getJson('/api/v1/admin/reports/product-activity?date_from=2026-12-27&date_to=2026-12-27&timezone=Asia%2FPhnom_Penh')
            ->assertOk()
            ->assertJsonPath('summary.units_sold', 1)
            ->assertJsonPath('summary.total_sales', 12);
    }
}
