<?php

use App\Http\Controllers\Api\V1\Admin\InventoryController;
use App\Http\Controllers\Api\V1\Admin\InventoryReportController;
use App\Http\Controllers\Api\V1\Admin\ProductActivityReportController;
use App\Http\Controllers\Api\V1\Auth\ForgotPasswordController;
use App\Http\Controllers\Api\V1\Auth\GoogleAuthController;
use App\Http\Controllers\Api\V1\Auth\LoginController;
use App\Http\Controllers\Api\V1\Auth\LogoutController;
use App\Http\Controllers\Api\V1\Auth\RegisterController;
use App\Http\Controllers\Api\V1\Customer\AddressController;
use App\Http\Controllers\Api\V1\Customer\ProfileController;
use App\Http\Controllers\Api\V1\Payment\BakongPaymentController;
use App\Models\Address;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\SiteContent;
use App\Models\UploadedImage;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use App\Services\EmailVerificationService;
use App\Services\TelegramService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

/*
|--------------------------------------------------------------------------
| API Routes — /api/v1/
|--------------------------------------------------------------------------
*/

Route::prefix('v1')->group(function (): void {

    // ── Health check (public) ─────────────────────────────────────
    Route::get('health', fn () => response()->json([
        'status' => 'ok',
        'version' => 'v1',
        'db' => config('database.default'),
        'time' => now()->toIso8601String(),
    ]));

    // ── Contact Form — sends email to store owner ─────────────────
    Route::post('contact', function (Request $request): JsonResponse {
        $validated = $request->validate([
            'first_name' => 'nullable|string|max:100',
            'last_name' => 'nullable|string|max:100',
            'email' => 'required|email|max:255',
            'subject' => 'nullable|string|max:255',
            'message' => 'required|string|max:5000',
        ]);

        $firstName = trim((string) ($validated['first_name'] ?? ''));
        $lastName = trim((string) ($validated['last_name'] ?? ''));
        $fullName = trim("{$firstName} {$lastName}") ?: 'Anonymous';
        $email = trim((string) $validated['email']);
        $subject = trim((string) ($validated['subject'] ?? '')) ?: 'New Message from Fashion Store Contact Form';
        $body = trim((string) $validated['message']);

        if ($body === '') {
            return response()->json(['ok' => false, 'message' => 'Message cannot be empty.'], 422);
        }

        try {
            Mail::raw(
                "New contact form message from Fashion Store\n\n"
                ."From:    {$fullName}\n"
                ."Email:   {$email}\n"
                ."Subject: {$subject}\n\n"
                ."Message:\n{$body}\n",
                function ($mail) use ($fullName, $email, $subject): void {
                    $mail->to('hunnengnim@gmail.com')
                        ->replyTo($email, $fullName)
                        ->subject("[Fashion Store Contact] {$subject}");
                }
            );

            return response()->json(['ok' => true, 'message' => 'Message sent successfully.']);
        } catch (Throwable $e) {
            Log::error('Contact form mail error: '.$e->getMessage());

            return response()->json(['ok' => false, 'message' => 'Failed to send email.'], 500);
        }
    })->name('contact.send');

    // ── One-time setup: seed admin + roles into fresh PostgreSQL ──
    Route::get('setup-admin', function () {
        $log = [];
        try {
            // 1. Test connection
            $log[] = 'DB: '.config('database.default');
            DB::statement('SELECT 1');
            $log[] = 'Connection: OK';

            // 2. Run migrations
            Artisan::call('migrate', ['--force' => true]);
            $log[] = 'Migrate: done';

            // 3. Create roles directly
            $roles = ['super_admin', 'shop_admin', 'inventory_manager', 'order_manager', 'customer'];
            foreach ($roles as $r) {
                DB::table('roles')->insertOrIgnore([
                    'name' => $r, 'guard_name' => 'web',
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }
            $log[] = 'Roles: OK';

            // 4. Create admin user
            $pw = Hash::make('store168');
            $existing = DB::table('users')
                ->where('email', 'adminstore@clothingshop.com')->first();

            if ($existing) {
                DB::table('users')
                    ->where('email', 'adminstore@clothingshop.com')
                    ->update([
                        'name' => 'AdminStore', 'password' => $pw,
                        'is_active' => true, 'deleted_at' => null,
                        'email_verified_at' => now(), 'updated_at' => now(),
                    ]);
                $adminId = $existing->id;
                $log[] = 'Admin: updated ID='.$adminId;
            } else {
                $adminId = DB::table('users')->insertGetId([
                    'name' => 'AdminStore',
                    'email' => 'adminstore@clothingshop.com',
                    'password' => $pw,
                    'phone' => '+85512345678',
                    'avatar' => '/avatars/admin_avatar.jpg',
                    'is_active' => true,
                    'preferred_language' => 'en',
                    'preferred_currency' => 'USD',
                    'email_verified_at' => now(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $log[] = 'Admin: created ID='.$adminId;
            }

            // 5. Assign super_admin role
            $role = DB::table('roles')
                ->where('name', 'super_admin')->where('guard_name', 'web')->first();
            if ($role) {
                DB::table('model_has_roles')->insertOrIgnore([
                    'role_id' => $role->id,
                    'model_type' => 'App\Models\User',
                    'model_id' => $adminId,
                ]);
                $log[] = 'Role super_admin: assigned';
            }

            return response()->json([
                'status' => 'ok',
                'message' => 'Setup complete! AdminStore is ready.',
                'email' => 'adminstore@clothingshop.com',
                'password' => 'store168',
                'db' => config('database.default'),
                'log' => $log,
            ]);

        } catch (Throwable $e) {
            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
                'file' => basename($e->getFile()).':'.$e->getLine(),
                'db' => config('database.default'),
                'log' => $log,
            ], 500);
        }
    });

    // ── Dynamic Storefront Bootstrap (Admin-controlled live across all devices) ──
    Route::get('storefront/bootstrap', function (): JsonResponse {
        return response()->json([
            'products' => SiteContent::getValue('catalog_products', null),
            'categories' => SiteContent::getValue('catalog_categories', null),
            'layout' => SiteContent::getValue('storefront_layout', null),
            'cms' => SiteContent::getValue('store_cms', null),
            'synced_at' => now()->toIso8601String(),
        ]);
    })->name('storefront.bootstrap');

    $resolveOrderItemImage = static function (mixed $value): string {
        $image = is_scalar($value) ? trim((string) $value) : '';
        if ($image === '') {
            return 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&q=80';
        }

        if (preg_match('#^https?://#i', $image)) {
            return $image;
        }

        if (str_starts_with($image, '/')) {
            return url($image);
        }

        if (str_starts_with($image, 'storage/')) {
            return url('/'.$image);
        }

        if (str_starts_with($image, 'uploads/')) {
            return url('/'.$image);
        }

        return url('/storage/'.$image);
    };

    $normalizeStoreOrder = static function (array $raw) use ($resolveOrderItemImage): array {
        $toString = static fn (mixed $value): string => is_scalar($value) ? trim((string) $value) : '';
        $customerRaw = is_array($raw['customer'] ?? null) ? $raw['customer'] : [];

        $customerName = $toString($customerRaw['name'] ?? null);
        if ($customerName === '') {
            $customerName = $toString($raw['name'] ?? null);
        }
        $customerPhone = $toString($customerRaw['phone'] ?? null);
        if ($customerPhone === '') {
            $customerPhone = $toString($raw['phone'] ?? null);
        }
        $customerAddress = $toString($customerRaw['address'] ?? null);
        if ($customerAddress === '') {
            $customerAddress = $toString($raw['address'] ?? null);
        }
        $customerEmail = $toString($customerRaw['email'] ?? null);
        if ($customerEmail === '') {
            $customerEmail = $toString($raw['user_email'] ?? null);
        }
        $customerMapsUrl = $toString($customerRaw['google_maps_url'] ?? null);
        if ($customerMapsUrl === '') {
            $customerMapsUrl = $toString($raw['google_maps_url'] ?? null);
        }

        $customer = [
            'name' => $customerName,
            'email' => $customerEmail,
            'phone' => $customerPhone,
            'address' => $customerAddress,
            'google_maps_url' => $customerMapsUrl !== '' ? $customerMapsUrl : null,
            'avatar' => $toString($customerRaw['avatar'] ?? null),
            'coords' => is_array($customerRaw['coords'] ?? null) ? $customerRaw['coords'] : null,
            'location_source' => $toString($customerRaw['location_source'] ?? null),
        ];

        $rawProducts = is_array($raw['products'] ?? null) && count($raw['products']) > 0
            ? $raw['products']
            : (is_array($raw['items'] ?? null) ? $raw['items'] : []);

        $products = [];
        foreach ($rawProducts as $item) {
            if (! is_array($item)) {
                continue;
            }
            $selectedImage = $toString($item['selected_image'] ?? null);
            $image = $resolveOrderItemImage(
                $selectedImage !== '' ? $selectedImage : ($item['image'] ?? $item['product_image'] ?? null)
            );
            $products[] = [
                'name' => $toString($item['name'] ?? null),
                'sku' => $toString($item['sku'] ?? null),
                'size' => $toString($item['size'] ?? null) ?: 'M',
                'color' => $toString($item['color'] ?? $item['color_name_en'] ?? null),
                'qty' => max(1, (int) ($item['qty'] ?? 1)),
                'price' => (float) ($item['price'] ?? $item['sale_price'] ?? 0),
                'selected_image' => $image,
                'image' => $image,
                'product_image' => $image,
            ];
        }

        $payment = $toString($raw['payment'] ?? null) ?: 'Cash on Delivery (COD)';
        $paymentLower = strtolower($payment);
        $paymentMethod = $toString($raw['payment_method'] ?? null);
        if ($paymentMethod === '') {
            $paymentMethod = (str_contains($paymentLower, 'cash') || str_contains($paymentLower, 'cod')) ? 'cod' : 'khqr';
        }

        $status = $toString($raw['status'] ?? null) ?: 'pending';
        $paymentStatus = $toString($raw['payment_status'] ?? null);
        if ($paymentStatus === '') {
            $paymentStatus = $toString($raw['paymentStatus'] ?? null);
        }
        if ($paymentStatus === '') {
            $paymentStatus = ($status === 'delivered' || $paymentMethod === 'khqr') ? 'paid' : 'unpaid';
        }

        $courier = $toString($raw['courier'] ?? null) ?: 'J&T Express 🚚';
        $trackingNumber = $toString($raw['tracking_number'] ?? null);
        if ($trackingNumber === '') {
            $trackingNumber = $toString($raw['trackingNumber'] ?? null);
        }

        $total = (float) ($raw['total'] ?? 0);
        $subtotal = isset($raw['subtotal']) ? (float) $raw['subtotal'] : $total;
        $shipping = (float) ($raw['shipping'] ?? 0);
        $khrTotal = isset($raw['khr_total']) ? (float) $raw['khr_total'] : round($total * 4100);

        return [
            'num' => $toString($raw['num'] ?? null),
            'client_order_id' => $toString($raw['client_order_id'] ?? null),
            'date' => $toString($raw['date'] ?? null),
            'customer' => $customer,
            'name' => $customer['name'],
            'phone' => $customer['phone'],
            'address' => $customer['address'],
            'google_maps_url' => $customer['google_maps_url'],
            'user_email' => $customer['email'] !== '' ? $customer['email'] : null,
            'products' => $products,
            'items' => $products,
            'subtotal' => $subtotal,
            'shipping' => $shipping,
            'total' => $total,
            'khr_total' => $khrTotal,
            'payment' => $payment,
            'payment_method' => $paymentMethod,
            'payment_status' => $paymentStatus,
            'paymentStatus' => $paymentStatus,
            'status' => $status,
            'deliveryStage' => isset($raw['deliveryStage']) ? (int) $raw['deliveryStage'] : ($status === 'delivered' ? 5 : ($status === 'shipped' ? 4 : ($status === 'processing' ? 3 : 1))),
            'courier' => $courier,
            'tracking_number' => $trackingNumber !== '' ? $trackingNumber : null,
            'trackingNumber' => $trackingNumber !== '' ? $trackingNumber : null,
            'user_id' => $raw['user_id'] ?? null,
            'created_at' => $toString($raw['created_at'] ?? null) ?: now()->toIso8601String(),
        ];
    };

    // ── Place Order Sync (persists storefront orders across all devices) ──
    Route::post('orders/place', function (Request $request, TelegramService $telegram) use ($normalizeStoreOrder): JsonResponse {
        $payload = $request->validate([
            'num' => 'required|string|max:120',
            'client_order_id' => 'nullable|string|max:120',
            'date' => 'nullable|string|max:120',
            'name' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:60',
            'address' => 'nullable|string|max:1000',
            'google_maps_url' => 'nullable|string|max:1000',
            'customer' => 'nullable|array',
            'customer.name' => 'nullable|string|max:255',
            'customer.email' => 'nullable|string|max:255',
            'customer.phone' => 'nullable|string|max:60',
            'customer.address' => 'nullable|string|max:1000',
            'customer.google_maps_url' => 'nullable|string|max:1000',
            'customer.avatar' => 'nullable|string|max:1000',
            'customer.location_source' => 'nullable|string|max:120',
            'customer.coords' => 'nullable|array',
            'products' => 'nullable|array',
            'products.*.name' => 'nullable|string',
            'products.*.sku' => 'nullable|string|max:120',
            'products.*.size' => 'nullable|string|max:60',
            'products.*.color' => 'nullable|string|max:60',
            'products.*.qty' => 'nullable|numeric|min:1',
            'products.*.price' => 'nullable|numeric|min:0',
            'products.*.selected_image' => 'nullable|string|max:2000',
            'products.*.image' => 'nullable|string|max:2000',
            'products.*.product_image' => 'nullable|string|max:2000',
            'items' => 'nullable|array',
            'items.*.name' => 'nullable|string',
            'items.*.sku' => 'nullable|string|max:120',
            'items.*.size' => 'nullable|string|max:60',
            'items.*.color' => 'nullable|string|max:60',
            'items.*.qty' => 'nullable|numeric|min:1',
            'items.*.price' => 'nullable|numeric|min:0',
            'items.*.selected_image' => 'nullable|string|max:2000',
            'items.*.image' => 'nullable|string|max:2000',
            'items.*.product_image' => 'nullable|string|max:2000',
            'subtotal' => 'nullable|numeric',
            'shipping' => 'nullable|numeric',
            'total' => 'nullable|numeric',
            'khr_total' => 'nullable|numeric',
            'payment' => 'nullable|string|max:120',
            'payment_method' => 'nullable|string|max:60',
            'payment_status' => 'nullable|string|max:60',
            'paymentStatus' => 'nullable|string|max:60',
            'status' => 'nullable|string|max:60',
            'deliveryStage' => 'nullable|integer',
            'courier' => 'nullable|string|max:120',
            'tracking_number' => 'nullable|string|max:120',
            'trackingNumber' => 'nullable|string|max:120',
            'user_id' => 'nullable',
            'user_email' => 'nullable|string|max:255',
            'created_at' => 'nullable|string|max:120',
        ]);

        $normalized = $normalizeStoreOrder($payload);

        $orderWasCreated = false;
        $stockUpdates = DB::transaction(function () use (&$normalized, &$orderWasCreated): array {
            $ordersRow = SiteContent::query()
                ->where('key', 'store_orders')
                ->lockForUpdate()
                ->first();
            $orders = $ordersRow ? json_decode($ordersRow->value, true) : [];
            if (! is_array($orders)) {
                $orders = [];
            }

            $clientOrderId = $normalized['client_order_id'];
            $orderNumberExists = false;
            foreach ($orders as $existingOrder) {
                if (! is_array($existingOrder)) {
                    continue;
                }

                if ($clientOrderId !== '' && ($existingOrder['client_order_id'] ?? null) === $clientOrderId) {
                    $normalized = $existingOrder;

                    return [];
                }

                if (($existingOrder['num'] ?? null) !== $normalized['num']) {
                    continue;
                }

                if (($existingOrder['created_at'] ?? null) === $normalized['created_at']) {
                    $normalized = $existingOrder;

                    return [];
                }

                $orderNumberExists = true;
            }

            if ($clientOrderId !== '' || $orderNumberExists) {
                $lastOrderSequence = 0;
                $existingOrderNumbers = [];
                foreach ($orders as $existingOrder) {
                    $existingOrderNumber = is_array($existingOrder) ? (string) ($existingOrder['num'] ?? '') : '';
                    $existingOrderNumbers[] = $existingOrderNumber;
                    if (preg_match('/^ORD-(\d+)$/', $existingOrderNumber, $matches) === 1) {
                        $lastOrderSequence = max($lastOrderSequence, (int) $matches[1]);
                    }
                }

                do {
                    $lastOrderSequence++;
                    $nextOrderNumber = 'ORD-'.str_pad((string) $lastOrderSequence, 4, '0', STR_PAD_LEFT);
                } while (in_array($nextOrderNumber, $existingOrderNumbers, true));

                $normalized['num'] = $nextOrderNumber;
            }

            $productsRow = SiteContent::query()
                ->where('key', 'catalog_products')
                ->lockForUpdate()
                ->first();
            $catalogProducts = $productsRow ? json_decode($productsRow->value, true) : [];
            if (! is_array($catalogProducts)) {
                $catalogProducts = [];
            }

            $requestedQuantities = [];
            foreach ($normalized['products'] as $item) {
                $sku = trim((string) ($item['sku'] ?? ''));
                $name = trim((string) ($item['name'] ?? ''));
                $key = $sku !== '' ? 'sku:'.$sku : 'name:'.mb_strtolower($name);
                $requestedQuantities[$key] = ($requestedQuantities[$key] ?? 0) + (int) $item['qty'];
            }

            $stockOutMovements = [];
            $movementTimestamp = now();
            foreach ($requestedQuantities as $key => $quantity) {
                $productIndex = null;
                foreach ($catalogProducts as $index => $product) {
                    if (! is_array($product)) {
                        continue;
                    }
                    $sku = trim((string) ($product['sku'] ?? ''));
                    $name = trim((string) ($product['name'] ?? ''));
                    $matchesSku = str_starts_with($key, 'sku:')
                        && $sku !== ''
                        && $key === 'sku:'.$sku;
                    $matchesName = str_starts_with($key, 'name:')
                        && $name !== ''
                        && $key === 'name:'.mb_strtolower($name);

                    if ($matchesSku || $matchesName) {
                        $productIndex = $index;
                        break;
                    }
                }

                if ($productIndex === null) {
                    throw ValidationException::withMessages([
                        'products' => ['One or more purchased products no longer exist in the catalog.'],
                    ]);
                }

                $availableStock = max(0, (int) ($catalogProducts[$productIndex]['stock'] ?? 0));
                if ($availableStock < $quantity) {
                    throw ValidationException::withMessages([
                        'products' => ['Insufficient stock for '.($catalogProducts[$productIndex]['name'] ?? 'a purchased product').'.'],
                    ]);
                }

                $stockAfter = $availableStock - $quantity;
                $catalogProducts[$productIndex]['stock'] = $stockAfter;
                $catalogProduct = $catalogProducts[$productIndex];

                $stockOutMovements[] = [
                    'id' => 'MOV-'.hash('sha256', $normalized['num'].'|'.$key),
                    'type' => 'stock_out',
                    'sku' => (string) ($catalogProduct['sku'] ?? ''),
                    'productName' => (string) ($catalogProduct['name'] ?? ''),
                    'productImage' => (string) ($catalogProduct['image'] ?? $catalogProduct['product_image'] ?? ''),
                    'qty' => $quantity,
                    'quantity_change' => -$quantity,
                    'stockBefore' => $availableStock,
                    'stockAfter' => $stockAfter,
                    'stock_before' => $availableStock,
                    'stock_after' => $stockAfter,
                    'reference' => $normalized['num'],
                    'location' => 'Customer Purchase',
                    'reason' => 'Customer purchase',
                    'timestamp' => $movementTimestamp->toIso8601String(),
                    'dateStr' => $movementTimestamp->format('M j, Y · h:i A'),
                    'user' => $normalized['customer']['name'] !== '' ? $normalized['customer']['name'] : 'Customer',
                ];
            }

            SiteContent::setValue('catalog_products', $catalogProducts);

            $inventoryMovements = SiteContent::getValue('inventory_movements', []);
            if (! is_array($inventoryMovements)) {
                $inventoryMovements = [];
            }
            SiteContent::setValue(
                'inventory_movements',
                array_slice(array_values(array_merge($stockOutMovements, $inventoryMovements)), 0, 500)
            );

            $orders = array_values(array_filter($orders, fn ($o) => ($o['num'] ?? null) !== $normalized['num']));
            array_unshift($orders, $normalized);
            SiteContent::setValue('store_orders', $orders);
            $orderWasCreated = true;

            return array_map(
                fn (array $movement): array => [
                    'sku' => $movement['sku'],
                    'stock' => $movement['stockAfter'],
                ],
                $stockOutMovements
            );
        });

        if ($orderWasCreated) {
            $telegramResult = $telegram->sendOrderReceipt([
                'id' => $normalized['num'],
                'date' => $normalized['date'],
                'name' => $normalized['name'],
                'phone' => $normalized['phone'],
                'address' => $normalized['address'],
                'google_maps_url' => $normalized['google_maps_url'],
                'items' => $normalized['products'],
                'subtotal' => $normalized['subtotal'],
                'shipping' => $normalized['shipping'],
                'total' => $normalized['total'],
                'khr_total' => $normalized['khr_total'],
                'payment' => $normalized['payment'],
                'payment_method' => $normalized['payment_method'],
                'status' => $normalized['status'],
                'courier' => $normalized['courier'],
                'tracking_number' => $normalized['tracking_number'],
            ]);

            if (! ($telegramResult['ok'] ?? false)) {
                Log::warning('Telegram order notification was not delivered.', [
                    'order_id' => $normalized['num'],
                    'reason' => $telegramResult['error'] ?? $telegramResult['message'] ?? 'Unknown Telegram error.',
                ]);
            }
        }

        return response()->json([
            'ok' => true,
            'order' => $normalized,
            'stock_updates' => $stockUpdates,
        ]);
    })->middleware('auth:sanctum')->name('orders.place');

    // ── Bakong KHQR Payment Gateway ──────────────────────────────
    Route::prefix('payment/bakong')->name('payment.bakong.')->group(function (): void {
        Route::post('qr', [BakongPaymentController::class, 'generateQr'])->name('qr');
        Route::post('check', [BakongPaymentController::class, 'checkTransaction'])->name('check');
        Route::get('info', [BakongPaymentController::class, 'gatewayInfo'])->name('info');
    });

    // ── Telegram Order Receipt Notification ───────────────────────
    Route::post('telegram/send-receipt', function (Request $request, TelegramService $telegram): JsonResponse {
        $validated = $request->validate([
            'id' => 'nullable|string',
            'order_id' => 'nullable|string',
            'date' => 'nullable|string',
            'name' => 'required|string|min:2',
            'phone' => 'nullable|string',
            'address' => 'nullable|string',
            'google_maps_url' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.name' => 'nullable|string|max:255',
            'items.*.size' => 'nullable|string|max:60',
            'items.*.color' => 'nullable|string|max:60',
            'items.*.qty' => 'nullable|numeric|min:1',
            'items.*.price' => 'nullable|numeric|min:0',
            'items.*.sale_price' => 'nullable|numeric|min:0',
            'items.*.total' => 'nullable|numeric|min:0',
            'items.*.selected_image' => 'nullable|string|max:2000',
            'items.*.image' => 'nullable|string|max:2000',
            'items.*.product_image' => 'nullable|string|max:2000',
            'subtotal' => 'nullable|numeric',
            'shipping' => 'nullable|numeric',
            'total' => 'required|numeric|min:0.01',
            'khr_total' => 'nullable|numeric',
            'payment' => 'nullable|string',
            'payment_method' => 'nullable|string',
            'status' => 'nullable|string',
            'courier' => 'nullable|string',
            'tracking_number' => 'nullable|string',
        ]);

        // ── Guard: trim + real-content checks ────────────────────
        // 1. Name must exist and have actual characters after trim() (not empty or just ".")
        $name = trim((string) ($validated['name'] ?? ''));
        $nameChars = preg_replace('/[\s.\-_*~•·]+/u', '', $name);
        $hasName = $name !== '' && $name !== '.' && $name !== '-' && mb_strlen((string) $nameChars) >= 2;

        // 2. Total must be a real positive number
        $hasTotal = ! empty($validated['total']) && floatval($validated['total']) > 0;

        // 3. Items must exist and have at least one real item with actual characters (not just ".")
        $items = $validated['items'] ?? [];
        $hasItems = is_array($items) && count($items) > 0;
        if ($hasItems) {
            $realItems = array_filter($items, function ($item) {
                $itemName = trim(is_array($item) ? (string) ($item['name'] ?? '') : (string) $item);
                $itemChars = preg_replace('/[\s.\-_*~•·]+/u', '', $itemName);

                return $itemName !== '' && $itemName !== '.' && $itemChars !== null && $itemChars !== '';
            });
            $hasItems = count($realItems) > 0;
        }

        if (! $hasName || ! $hasTotal || ! $hasItems) {
            return response()->json([
                'ok' => false,
                'skipped' => true,
                'reason' => [
                    'has_name' => $hasName,
                    'has_total' => $hasTotal,
                    'has_items' => $hasItems,
                ],
                'message' => 'Skipped: data is empty, dot-only, or missing required order fields.',
            ]);
        }

        $orderData = $validated;
        $orderData['id'] = $validated['id'] ?? $validated['order_id'] ?? 'CS-'.date('YmdHis');

        $result = $telegram->sendOrderReceipt($orderData);

        return response()->json($result, $result['ok'] ? 200 : 422);
    })->name('telegram.receipt');

    // ── Customer Confirms Order Delivery (Controlled by User) ───
    Route::post('orders/{order}/confirm-delivery', function (string $order): JsonResponse {
        $orders = SiteContent::getValue('store_orders', []);
        if (is_array($orders)) {
            $changed = false;
            foreach ($orders as &$item) {
                if (($item['num'] ?? null) === $order || (string) ($item['id'] ?? '') === $order) {
                    $item['status'] = 'delivered';
                    $item['payment_status'] = 'paid';
                    $item['paymentStatus'] = 'paid';
                    $item['deliveryStage'] = 5;
                    $changed = true;
                }
            }
            unset($item);
            if ($changed) {
                SiteContent::setValue('store_orders', $orders);
            }
        }

        $found = Order::where('id', $order)->orWhere('order_number', $order)->first();
        if ($found) {
            $found->fulfillment_status = 'delivered';
            $found->delivered_at = now();
            if ($found->payment_status !== 'paid') {
                $found->payment_status = 'paid';
            }
            $found->save();

            return response()->json([
                'success' => true,
                'message' => 'ការបញ្ជាទិញត្រូវបានបញ្ជាក់ថាបានទទួលទំនិញ និងទូទាត់ប្រាក់រួចរាល់ (Delivered & Paid)!',
                'order' => $found,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Order delivery noted.',
        ]);
    })->name('orders.confirm-delivery');

    // ── Public Auth (rate limited: 10/min per IP) ─────────────────
    Route::middleware('throttle:auth')->group(function (): void {
        Route::post('register', RegisterController::class)->name('auth.register');
        Route::post('login', LoginController::class)->name('auth.login');
        Route::post('auth/google', GoogleAuthController::class)->name('auth.google');
        Route::post('auth/validate-email', [GoogleAuthController::class, 'validateRealEmail'])->name('auth.validate-email');
        Route::post('forgot-password', [ForgotPasswordController::class, 'sendResetLink'])->name('auth.forgot');
        Route::post('reset-password', [ForgotPasswordController::class, 'resetPassword'])->name('auth.reset');
    });

    // ── Authenticated Routes (rate limited: 60/min per user) ──────
    Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () use ($normalizeStoreOrder, $resolveOrderItemImage): void {

        // ── Auth ──────────────────────────────────────────────────
        Route::post('logout', LogoutController::class)->name('auth.logout');
        Route::post('logout-all', [LogoutController::class, 'logoutAll'])->name('auth.logout-all');

        // ── Profile ───────────────────────────────────────────────
        Route::get('user', [ProfileController::class, 'show'])->name('profile.show');
        Route::patch('user', [ProfileController::class, 'update'])->name('profile.update');
        Route::post('user/change-password', [ProfileController::class, 'changePassword'])->name('profile.password');
        Route::post('user/set-password', function (Request $request): JsonResponse {
            $validated = $request->validate([
                'password' => ['required', 'string', 'min:6'],
            ]);

            $request->user()->update([
                'password' => Hash::make($validated['password']),
            ]);

            return response()->json([
                'status' => 'success',
                'message' => 'ពាក្យសម្ងាត់ត្រូវបានរក្សាទុកជោគជ័យ! លោកអ្នកអាចប្រើប្រាស់វាសម្រាប់ Login លើកក្រោយបាន។',
            ]);
        })->name('user.set-password');
        Route::post('user/avatar', [ProfileController::class, 'uploadAvatar'])->name('profile.avatar');

        // ── Addresses ─────────────────────────────────────────────
        Route::prefix('addresses')->name('addresses.')->group(function (): void {
            Route::get('/', [AddressController::class, 'index'])->name('index');
            Route::post('/', [AddressController::class, 'store'])->name('store');
            Route::patch('/{address}', [AddressController::class, 'update'])->name('update');
            Route::delete('/{address}', [AddressController::class, 'destroy'])->name('destroy');
            Route::patch('/{address}/set-default', [AddressController::class, 'setDefault'])->name('default');
        });

        // ── Customer Order History ────────────────────────────────
        Route::get('customer/orders', function (Request $request) use ($resolveOrderItemImage): JsonResponse {
            $user = $request->user();
            $orders = Order::where('user_id', $user->id)
                ->with('items')
                ->latest()
                ->get();

            $orders->each(function (Order $order) use ($resolveOrderItemImage): void {
                $order->items->transform(function (OrderItem $item) use ($resolveOrderItemImage): OrderItem {
                    $image = $resolveOrderItemImage($item->product_image);
                    $item->setAttribute('product_image', $image);
                    $item->setAttribute('image', $image);

                    return $item;
                });
            });

            return response()->json([
                'success' => true,
                'customer' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                ],
                'orders_count' => $orders->count(),
                'total_spent_usd' => (float) $orders->sum('total_amount'),
                'orders' => $orders,
            ]);
        })->name('customer.orders');

        // ── Admin-only Routes ─────────────────────────────────────
        Route::prefix('admin')
            ->name('admin.')
            ->middleware('role:super_admin|shop_admin|inventory_manager|order_manager')
            ->group(function () use ($normalizeStoreOrder): void {

                Route::get('dashboard', function (Request $request): JsonResponse {
                    $user = $request->user();

                    return response()->json([
                        'message' => 'Admin dashboard',
                        'admin' => [
                            'name' => $user->name,
                            'email' => $user->email,
                            'roles' => $user->getRoleNames(),
                        ],
                    ]);
                })->name('dashboard');

                // Dynamic Storefront & Website CMS Sync (Admin Controls Everything)
                Route::get('storefront/sync', function (): JsonResponse {
                    return response()->json([
                        'products' => SiteContent::getValue('catalog_products', null),
                        'categories' => SiteContent::getValue('catalog_categories', null),
                        'layout' => SiteContent::getValue('storefront_layout', null),
                        'cms' => SiteContent::getValue('store_cms', null),
                        'inventory_movements' => SiteContent::getValue('inventory_movements', null),
                        'orders' => SiteContent::getValue('store_orders', []),
                    ]);
                })->name('storefront.sync.show');

                Route::put('storefront/sync', function (Request $request) use ($normalizeStoreOrder): JsonResponse {
                    $userId = $request->user()?->id;
                    $updatedKeys = [];

                    if ($request->has('products')) {
                        SiteContent::setValue('catalog_products', $request->input('products'), $userId);
                        $updatedKeys[] = 'products';
                    }
                    if ($request->has('categories')) {
                        SiteContent::setValue('catalog_categories', $request->input('categories'), $userId);
                        $updatedKeys[] = 'categories';
                    }
                    if ($request->has('layout')) {
                        SiteContent::setValue('storefront_layout', $request->input('layout'), $userId);
                        $updatedKeys[] = 'layout';
                    }
                    if ($request->has('cms')) {
                        SiteContent::setValue('store_cms', $request->input('cms'), $userId);
                        $updatedKeys[] = 'cms';
                    }
                    if ($request->has('inventory_movements')) {
                        SiteContent::setValue('inventory_movements', $request->input('inventory_movements'), $userId);
                        $updatedKeys[] = 'inventory_movements';
                    }
                    if ($request->has('orders')) {
                        $incomingOrders = $request->input('orders');
                        if (is_array($incomingOrders)) {
                            $incomingOrders = array_values(array_map(
                                fn ($item) => is_array($item) ? $normalizeStoreOrder($item) : $item,
                                array_filter($incomingOrders, fn ($item) => is_array($item))
                            ));
                        }
                        SiteContent::setValue('store_orders', $incomingOrders, $userId);
                        $updatedKeys[] = 'orders';
                    }

                    return response()->json([
                        'ok' => true,
                        'updated' => $updatedKeys,
                        'synced_at' => now()->toIso8601String(),
                    ]);
                })->name('storefront.sync.update');

                Route::prefix('inventory')->name('inventory.')->group(function (): void {
                    Route::post('operations', [InventoryController::class, 'operate'])->name('operations');
                    Route::post('transfers/{transfer}/receive', [InventoryController::class, 'receiveTransfer'])->name('transfers.receive');
                    Route::post('movements/{movement}/void', [InventoryController::class, 'voidMovement'])->name('movements.void');
                });

                Route::get('reports/inventory/all-stock', [InventoryReportController::class, 'allStock'])
                    ->name('reports.inventory.all-stock');

                Route::get('reports/product-activity', [ProductActivityReportController::class, 'index'])
                    ->name('reports.product-activity');

                // Phase 3 — Products
                Route::get('products', fn () => response()->json([
                    'data' => SiteContent::getValue('catalog_products', []),
                ]))->name('products.index');

                // Orders API (Synced across all devices)
                Route::get('orders', function () use ($normalizeStoreOrder): JsonResponse {
                    $orders = SiteContent::getValue('store_orders', []);
                    if (! is_array($orders)) {
                        $orders = [];
                    }
                    $normalized = array_values(array_map(
                        fn ($item) => is_array($item) ? $normalizeStoreOrder($item) : $item,
                        array_filter($orders, fn ($item) => is_array($item))
                    ));

                    return response()->json(['data' => $normalized]);
                })->name('orders.index');

                Route::patch('orders/{order}/status', function (Request $request, string $order): JsonResponse {
                    $validated = $request->validate([
                        'status' => 'nullable|string',
                        'delivery_stage' => 'nullable|integer',
                        'payment_status' => 'nullable|string',
                        'shipping_provider' => 'nullable|string',
                        'tracking_number' => 'nullable|string',
                    ]);

                    $orders = SiteContent::getValue('store_orders', []);
                    if (is_array($orders)) {
                        $changed = false;
                        foreach ($orders as &$item) {
                            if (($item['num'] ?? null) === $order || (string) ($item['id'] ?? '') === $order) {
                                if (isset($validated['status'])) {
                                    $item['status'] = $validated['status'];
                                    if ($validated['status'] === 'delivered') {
                                        $item['payment_status'] = 'paid';
                                        $item['paymentStatus'] = 'paid';
                                        $item['deliveryStage'] = 5;
                                    }
                                }
                                if (isset($validated['delivery_stage'])) {
                                    $item['deliveryStage'] = $validated['delivery_stage'];
                                }
                                if (isset($validated['payment_status'])) {
                                    $item['payment_status'] = $validated['payment_status'];
                                    $item['paymentStatus'] = $validated['payment_status'];
                                }
                                if (isset($validated['shipping_provider'])) {
                                    $item['courier'] = $validated['shipping_provider'];
                                }
                                if (isset($validated['tracking_number'])) {
                                    $item['tracking_number'] = $validated['tracking_number'];
                                    $item['trackingNumber'] = $validated['tracking_number'];
                                }
                                $changed = true;
                            }
                        }
                        unset($item);
                        if ($changed) {
                            SiteContent::setValue('store_orders', $orders, $request->user()?->id);
                        }
                    }

                    $found = Order::where('id', $order)->orWhere('order_number', $order)->first();
                    if ($found) {
                        if (isset($validated['status'])) {
                            $found->fulfillment_status = $validated['status'];
                            if ($validated['status'] === 'delivered') {
                                $found->delivered_at = now();
                                if ($found->payment_status !== 'paid') {
                                    $found->payment_status = 'paid';
                                }
                            } elseif ($validated['status'] === 'shipped') {
                                $found->shipped_at = now();
                            } elseif ($validated['status'] === 'confirmed') {
                                $found->confirmed_at = now();
                            }
                        }
                        if (isset($validated['payment_status'])) {
                            $found->payment_status = $validated['payment_status'];
                        }
                        if (isset($validated['shipping_provider'])) {
                            $found->shipping_provider = $validated['shipping_provider'];
                        }
                        if (isset($validated['tracking_number'])) {
                            $found->tracking_number = $validated['tracking_number'];
                        }
                        $found->save();

                        return response()->json(['message' => 'Order status updated successfully.', 'order' => $found]);
                    }

                    return response()->json(['message' => 'Order status updated.']);
                })->name('orders.update-status');

                Route::delete('orders/{order}', function (Request $request, string $order): JsonResponse {
                    $orders = SiteContent::getValue('store_orders', []);
                    if (is_array($orders)) {
                        $filtered = array_values(array_filter($orders, fn ($item) => ($item['num'] ?? null) !== $order && (string) ($item['id'] ?? '') !== $order));
                        SiteContent::setValue('store_orders', $filtered, $request->user()?->id);
                    }

                    $found = Order::where('id', $order)->orWhere('order_number', $order)->first();
                    if ($found) {
                        $found->delete();
                    }

                    return response()->json(['message' => 'Order deleted successfully.']);
                })->name('orders.destroy');

                Route::delete('orders-all', function (Request $request): JsonResponse {
                    SiteContent::setValue('store_orders', [], $request->user()?->id);
                    if (Schema::hasTable('order_items')) {
                        OrderItem::query()->delete();
                    }
                    if (Schema::hasTable('payments')) {
                        Payment::whereNotNull('order_id')->delete();
                    }
                    if (Schema::hasTable('orders')) {
                        Order::query()->delete();
                    }

                    return response()->json(['message' => 'All orders deleted successfully.']);
                })->name('orders.clear-all');

                // Reports API
                Route::get('reports', function (Request $request): JsonResponse {
                    $startDate = $request->query('start_date');
                    $endDate = $request->query('end_date');

                    $query = Order::query()->with('items');
                    if ($startDate) {
                        $query->whereDate('created_at', '>=', $startDate);
                    }
                    if ($endDate) {
                        $query->whereDate('created_at', '<=', $endDate);
                    }

                    $orders = $query->latest()->get();

                    $totalRevenueUsd = (float) $orders->sum('total_amount');
                    $totalRevenueKhr = (float) $orders->sum('khr_total');
                    if ($totalRevenueKhr <= 0) {
                        $totalRevenueKhr = round($totalRevenueUsd * 4100);
                    }
                    $orderCount = $orders->count();
                    $avgOrderValue = $orderCount > 0 ? round($totalRevenueUsd / $orderCount, 2) : 0.00;

                    return response()->json([
                        'summary' => [
                            'total_revenue_usd' => $totalRevenueUsd,
                            'total_revenue_khr' => $totalRevenueKhr,
                            'total_orders' => $orderCount,
                            'avg_order_value' => $avgOrderValue,
                        ],
                        'orders' => $orders,
                    ]);
                })->name('reports.index');
                // Users API
                Route::get('users', function (Request $request): JsonResponse {
                    $baseUrl = $request->getSchemeAndHttpHost();
                    if ($request->header('x-forwarded-proto') === 'https' || str_starts_with((string) config('app.url'), 'https://')) {
                        $baseUrl = preg_replace('#^http://#', 'https://', $baseUrl);
                    }
                    $users = User::with(['roles', 'tokens'])->latest()->get()->map(function ($u) use ($baseUrl) {
                        $avatarUrl = null;
                        if ($u->avatar) {
                            if (filter_var($u->avatar, FILTER_VALIDATE_URL) || str_starts_with($u->avatar, 'data:')) {
                                $avatarUrl = preg_replace('#^https?://(localhost|127\.0\.0\.1):8000#', $baseUrl, $u->avatar);
                            } elseif (str_starts_with($u->avatar, '/')) {
                                $avatarUrl = $baseUrl.$u->avatar;
                            } else {
                                $avatarUrl = $baseUrl.'/storage/'.$u->avatar;
                            }
                        }
                        $isAdminUser = strtolower($u->name ?? '') === 'adminstore' ||
                            in_array(strtolower(trim($u->email ?? '')), ['adminstore@clothingshop.com', 'admin@clothingshop.com', 'admin@fashionstore.com'], true) ||
                            $u->hasRole('super_admin');

                        if (! $avatarUrl || ($isAdminUser && str_contains($avatarUrl, 'pravatar.cc'))) {
                            $avatarUrl = match (strtolower(trim($u->email ?? ''))) {
                                'adminstore@clothingshop.com', 'admin@clothingshop.com', 'admin@fashionstore.com' => $baseUrl.'/avatars/admin_avatar.jpg',
                                'hunnengnim@gmail.com' => $baseUrl.'/avatars/hunnengnim.jpg',
                                'neng120726@gmail.com', 'neng12072006@gmail.com' => $baseUrl.'/avatars/neng.jpg',
                                default => $isAdminUser ? $baseUrl.'/avatars/admin_avatar.jpg' : ($u->email ? 'https://i.pravatar.cc/150?u='.urlencode(strtolower(trim($u->email))) : null),
                            };
                        }

                        $activeTokens = $u->tokens->filter(function ($tok) {
                            return $tok->expires_at === null || $tok->expires_at->isFuture();
                        });

                        $devices = $activeTokens->map(function ($tok) {
                            $name = strtolower((string) ($tok->name ?? ''));
                            if (str_contains($name, 'mobile') || str_contains($name, 'phone') || str_contains($name, 'ios') || str_contains($name, 'android')) {
                                return 'Mobile';
                            }
                            if (str_contains($name, 'tablet') || str_contains($name, 'ipad')) {
                                return 'Tablet';
                            }
                            if (str_contains($name, 'desktop') || str_contains($name, 'react_web') || str_contains($name, 'web')) {
                                return 'Computer';
                            }
                            if (str_contains($name, 'google')) {
                                return 'Google Web';
                            }

                            return 'Web';
                        })->unique()->values()->all();

                        return [
                            'id' => $u->id,
                            'name' => $u->name,
                            'email' => $u->email,
                            'phone' => $u->phone,
                            'avatar' => $avatarUrl,
                            'roles' => $u->getRoleNames(),
                            'is_active' => (bool) $u->is_active,
                            'email_verified' => (bool) ($u->email_verified_at || str_ends_with(strtolower((string) $u->email), '@gmail.com')),
                            'devices' => $devices,
                            'session_count' => $activeTokens->count(),
                            'last_login_at' => $u->last_login_at ? $u->last_login_at->diffForHumans() : null,
                            'created_at' => $u->created_at ? $u->created_at->format('M d, Y') : 'Oct 18, 2026',
                        ];
                    });

                    return response()->json(['data' => $users]);
                })->name('users.index');

                Route::post('users', function (Request $request, EmailVerificationService $emailVerifier): JsonResponse {
                    $validated = $request->validate([
                        'name' => 'required|string|max:255',
                        'email' => 'required|string|email|max:255|unique:users,email',
                        'phone' => 'nullable|string|max:20',
                        'password' => 'required|string|min:8',
                        'role' => 'nullable|string',
                    ]);

                    $requestedRole = strtolower($validated['role'] ?? 'customer');
                    if (in_array($requestedRole, ['super_admin', 'admin', 'shop_admin', 'order_manager', 'inventory_manager'], true)) {
                        return response()->json([
                            'message' => 'Admin account is strictly unique (AdminStore). Additional admin accounts cannot be created. Only customer accounts can be created.',
                            'errors' => ['role' => ['ការបង្កើតអាខោនគឺបានតែ Customer ទេ។ Admin មានតែមួយអាខោនប៉ុណ្ណោះ។']],
                        ], 422);
                    }

                    $check = $emailVerifier->validateRealEmail($validated['email']);
                    if (! $check['valid']) {
                        return response()->json([
                            'message' => $check['message'],
                            'errors' => ['email' => [$check['message']]],
                        ], 422);
                    }

                    $user = User::create([
                        'name' => $validated['name'],
                        'email' => $validated['email'],
                        'phone' => $validated['phone'] ?? null,
                        'password' => Hash::make($validated['password']),
                        'email_verified_at' => now(),
                        'is_active' => true,
                    ]);

                    $user->assignRole('customer');

                    $avatarUrl = 'https://i.pravatar.cc/150?u='.urlencode(strtolower(trim($user->email)));
                    $user->update(['avatar' => $avatarUrl]);

                    return response()->json([
                        'message' => 'Customer account created successfully',
                        'user' => [
                            'id' => $user->id,
                            'name' => $user->name,
                            'email' => $user->email,
                            'phone' => $user->phone,
                            'avatar' => $avatarUrl,
                            'roles' => ['customer'],
                            'is_active' => true,
                            'created_at' => $user->created_at ? $user->created_at->format('M d, Y') : 'Oct 18, 2026',
                        ],
                    ], 201);
                })->name('users.store');

                Route::patch('users/{user}/status', function (User $user): JsonResponse {
                    $user->update(['is_active' => ! $user->is_active]);

                    return response()->json([
                        'message' => 'User status updated',
                        'is_active' => (bool) $user->is_active,
                    ]);
                })->name('users.toggle-status');

                Route::delete('users/{user}', function (Request $request, string $userId): JsonResponse {
                    $user = User::withTrashed()->find($userId);
                    if (! $user) {
                        return response()->json(['message' => 'User not found.'], 404);
                    }

                    if ($request->user() && (int) $request->user()->id === (int) $user->id) {
                        return response()->json(['message' => 'You cannot delete your own logged-in account.'], 403);
                    }

                    if ($user->hasRole('super_admin') || in_array($user->email, ['adminstore@clothingshop.com', 'admin@clothingshop.com', 'admin@fashionstore.com'], true) || (int) $user->id === 1) {
                        return response()->json(['message' => 'Cannot delete the Super Admin account.'], 403);
                    }

                    try {
                        DB::transaction(function () use ($user) {
                            // 1. Delete associated orders and items (satisfies restrictOnDelete)
                            if (Schema::hasTable('orders')) {
                                $orders = Order::where('user_id', $user->id)->get();
                                foreach ($orders as $order) {
                                    if (Schema::hasTable('order_items')) {
                                        OrderItem::where('order_id', $order->id)->delete();
                                    }
                                    if (Schema::hasTable('payments')) {
                                        Payment::where('order_id', $order->id)->delete();
                                    }
                                    $order->forceDelete();
                                }
                            }

                            // 2. Delete cart & cart items
                            if (Schema::hasTable('carts')) {
                                if (Schema::hasTable('cart_items')) {
                                    CartItem::whereHas('cart', fn ($q) => $q->where('user_id', $user->id))->delete();
                                }
                                Cart::where('user_id', $user->id)->delete();
                            }

                            // 3. Delete wishlist & wishlist items
                            if (Schema::hasTable('wishlists')) {
                                if (Schema::hasTable('wishlist_items')) {
                                    WishlistItem::whereHas('wishlist', fn ($q) => $q->where('user_id', $user->id))->delete();
                                }
                                Wishlist::where('user_id', $user->id)->delete();
                            }

                            // 4. Delete addresses
                            if (Schema::hasTable('addresses')) {
                                Address::where('user_id', $user->id)->delete();
                            }

                            // 5. Delete tokens & roles
                            $user->tokens()->delete();
                            $user->roles()->detach();

                            // 6. Permanently force delete the user
                            $user->forceDelete();
                        });

                        return response()->json([
                            'status' => 'success',
                            'message' => 'User deleted successfully.',
                        ]);
                    } catch (Throwable $e) {
                        Log::error('User deletion error: '.$e->getMessage());

                        return response()->json(['message' => 'Cannot delete user: '.$e->getMessage()], 422);
                    }
                })->name('users.destroy');

                Route::get('customers/{user}/orders', function (User $user): JsonResponse {
                    $orders = Order::where('user_id', $user->id)
                        ->with('items')
                        ->latest()
                        ->get();

                    return response()->json([
                        'customer' => [
                            'id' => $user->id,
                            'name' => $user->name,
                            'email' => $user->email,
                            'phone' => $user->phone,
                            'avatar' => $user->avatar ? asset('storage/'.$user->avatar) : null,
                            'created_at' => $user->created_at?->format('M d, Y'),
                        ],
                        'orders_count' => $orders->count(),
                        'total_spent_usd' => (float) $orders->sum('total_amount'),
                        'orders' => $orders,
                    ]);
                })->name('customers.orders');

                Route::post('upload', function (Request $request): JsonResponse {
                    $request->validate([
                        'image' => ['required', 'image', 'mimes:jpg,png,webp,avif', 'extensions:jpg,png,webp,avif', 'max:8192'],
                    ]);

                    $file = $request->file('image');
                    $filename = time().'_'.uniqid().'.'.$file->extension();
                    UploadedImage::query()->create([
                        'filename' => $filename,
                        'mime_type' => $file->getMimeType(),
                        'image_data' => base64_encode($file->get()),
                    ]);

                    $relativeUrl = '/uploads/'.$filename;

                    return response()->json([
                        'message' => 'Image uploaded successfully.',
                        'url' => $relativeUrl,
                        'path' => $relativeUrl,
                    ]);
                })->name('upload');

            });

    }); // end auth:sanctum

    // ── Catch-all: unknown /api/v1/* endpoints ────────────────────
    Route::fallback(fn () => response()->json([
        'message' => 'API endpoint not found.',
    ], 404));

}); // end v1
