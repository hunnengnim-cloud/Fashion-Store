<?php

namespace Database\Seeders;

use App\Models\Cart;
use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['email' => 'adminstore@clothingshop.com'],
            [
                'name' => 'AdminStore',
                'password' => Hash::make('store168'),
                'phone' => '+85512345678',
                'avatar' => '/avatars/admin_avatar.jpg',
                'is_active' => true,
                'preferred_language' => 'en',
                'preferred_currency' => 'USD',
                'email_verified_at' => now(),
            ]
        );
        $admin->name = 'AdminStore';
        $admin->avatar = '/avatars/admin_avatar.jpg';
        $admin->password = Hash::make('store168');
        $admin->save();

        try {
            $admin->assignRole('super_admin');
        } catch (\Throwable $e) {
            // Role may be populated by RolesAndPermissionsSeeder
        }

        // Permanently remove any demo test accounts (e.g. dara@example.com) so they never resurrect after being deleted
        $demoCustomer = User::where('email', 'dara@example.com')->first();
        if ($demoCustomer) {
            try {
                DB::transaction(function () use ($demoCustomer) {
                    if (Schema::hasTable('orders')) {
                        Order::where('user_id', $demoCustomer->id)->delete();
                    }
                    if (Schema::hasTable('carts')) {
                        Cart::where('user_id', $demoCustomer->id)->delete();
                    }
                    $demoCustomer->roles()->detach();
                    $demoCustomer->forceDelete();
                });
            } catch (\Throwable $e) {
                // Ignore if already deleted
            }
        }

        $this->command->info('Users seeded: AdminStore (adminstore@clothingshop.com) / store168');
    }
}
