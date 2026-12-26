<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ── 1. Inventory Locations ────────────────────────────────
        Schema::create('inventory_locations', function (Blueprint $table): void {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('name_en', 120);
            $table->string('name_km', 120)->nullable();
            $table->string('type', 30)->default('WAREHOUSE'); // WAREHOUSE | STORE | QUARANTINE | TRANSIT
            $table->boolean('is_active')->default(true);
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index('code');
            $table->index('is_active');
        });

        // ── 2. Inventory Balances (per variant × location) ────────
        Schema::create('inventory_balances', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('product_variant_id');
            $table->unsignedBigInteger('location_id');
            $table->integer('opening_qty')->default(0);
            $table->integer('on_hand_qty')->default(0);
            $table->integer('reserved_qty')->default(0);
            $table->decimal('unit_cost', 15, 4)->nullable();
            $table->integer('reorder_point')->default(5);
            $table->unsignedBigInteger('version')->default(0); // optimistic lock
            $table->timestamps();

            $table->unique(['product_variant_id', 'location_id']);
            $table->index('product_variant_id');
            $table->index('location_id');
            $table->index(['product_variant_id', 'location_id', 'on_hand_qty']);
        });

        // ── 3. Inventory Movements (append-only ledger) ──────────
        Schema::create('inventory_movements', function (Blueprint $table): void {
            $table->id();
            $table->string('movement_type', 30);         // STOCK_IN | STOCK_OUT | TRANSFER | RETURN | DAMAGED | CYCLE_COUNT_ADJ | REVERSAL
            $table->unsignedBigInteger('product_variant_id');
            $table->unsignedBigInteger('from_location_id')->nullable();
            $table->unsignedBigInteger('to_location_id')->nullable();
            $table->integer('qty_delta');                // signed: positive = in, negative = out
            $table->decimal('unit_cost', 15, 4)->nullable();
            $table->string('reference_code', 100)->nullable();
            $table->string('reason_code', 80)->nullable();
            $table->unsignedBigInteger('actor_user_id')->nullable();
            $table->string('idempotency_key', 100)->nullable()->unique();
            $table->string('status', 30)->default('POSTED'); // POSTED | IN_TRANSIT | RECEIVED | PARTIAL_RECEIVED
            $table->string('condition_grade', 20)->nullable(); // RESELLABLE | DAMAGED | REFURBISH
            $table->unsignedBigInteger('order_id')->nullable();
            $table->unsignedBigInteger('transfer_id')->nullable();
            $table->unsignedBigInteger('source_movement_id')->nullable();
            $table->unsignedBigInteger('reversal_of_movement_id')->nullable();
            $table->string('original_movement_type', 30)->nullable(); // for reversals
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index('movement_type');
            $table->index('product_variant_id');
            $table->index('from_location_id');
            $table->index('to_location_id');
            $table->index('actor_user_id');
            $table->index('reference_code');
            $table->index('status');
            $table->index('created_at');
            $table->index(['product_variant_id', 'created_at']);
            $table->index(['product_variant_id', 'location_id', 'created_at'],
                'inv_mov_variant_loc_created_idx')
                ->algorithm('btree')
            ;
        });

        // ── 4. Inventory Transfers (2-step state machine) ─────────
        Schema::create('inventory_transfers', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('product_variant_id');
            $table->unsignedBigInteger('from_location_id');
            $table->unsignedBigInteger('to_location_id');
            $table->integer('expected_qty');
            $table->integer('received_qty')->default(0);
            $table->string('status', 30)->default('IN_TRANSIT'); // IN_TRANSIT | PARTIAL_RECEIVED | RECEIVED
            $table->text('discrepancy_notes')->nullable();
            $table->unsignedBigInteger('actor_user_id')->nullable();
            $table->unsignedBigInteger('source_movement_id')->nullable();
            $table->string('idempotency_key', 100)->nullable()->unique();
            $table->timestamp('received_at')->nullable();
            $table->timestamps();

            $table->index('product_variant_id');
            $table->index('status');
            $table->index(['product_variant_id', 'status']);
        });

        // ── 5. Inventory Cycle Counts ─────────────────────────────
        Schema::create('inventory_cycle_counts', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('product_variant_id');
            $table->unsignedBigInteger('location_id');
            $table->integer('system_qty');
            $table->integer('counted_qty');
            $table->integer('variance_qty');
            $table->integer('threshold_qty')->default(0);
            $table->string('approval_status', 20)->default('PENDING'); // PENDING | APPROVED | REJECTED
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->string('approval_reference', 120)->nullable();
            $table->unsignedBigInteger('actor_user_id')->nullable();
            $table->string('idempotency_key', 100)->nullable()->unique();
            $table->unsignedBigInteger('movement_id')->nullable();
            $table->timestamps();

            $table->index('product_variant_id');
            $table->index('approval_status');
            $table->index(['product_variant_id', 'location_id']);
        });

        // ── Seed default locations ────────────────────────────────
        $now = now()->toDateTimeString();
        DB::table('inventory_locations')->insert([
            ['code' => 'MAIN',      'name_en' => 'Central Warehouse',    'name_km' => 'ឃ្លាំងកណ្តាល',          'type' => 'WAREHOUSE', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'BKK1',      'name_en' => 'BKK1 Flagship Boutique','name_km' => 'ហាងបឹងកេងកង',           'type' => 'STORE',     'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'TK',        'name_en' => 'Toul Kork Branch',      'name_km' => 'សាខាទួលគោក',             'type' => 'STORE',     'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'AIRPORT',   'name_en' => 'Airport Hub',           'name_km' => 'មជ្ឈមណ្ឌលព្រលានយន្ដហោះ', 'type' => 'WAREHOUSE', 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['code' => 'QUARANTINE','name_en' => 'Quarantine / Write-off','name_km' => 'ដំណាំ / ទំនិញខូច',       'type' => 'QUARANTINE','is_active' => true, 'created_at' => $now, 'updated_at' => $now],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_cycle_counts');
        Schema::dropIfExists('inventory_transfers');
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('inventory_balances');
        Schema::dropIfExists('inventory_locations');
    }
};
