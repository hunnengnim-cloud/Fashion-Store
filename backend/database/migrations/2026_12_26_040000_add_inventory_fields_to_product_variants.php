<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_variants', function (Blueprint $table): void {
            if (! Schema::hasColumn('product_variants', 'reserved_quantity')) {
                $table->unsignedInteger('reserved_quantity')->default(0)->after('stock_quantity');
            }
            if (! Schema::hasColumn('product_variants', 'weighted_average_cost')) {
                $table->decimal('weighted_average_cost', 15, 4)->nullable()->after('reserved_quantity');
            }
            if (! Schema::hasColumn('product_variants', 'reorder_point')) {
                $table->unsignedInteger('reorder_point')->default(5)->after('weighted_average_cost');
            }
        });
    }

    public function down(): void
    {
        Schema::table('product_variants', function (Blueprint $table): void {
            $table->dropColumnIfExists('reserved_quantity');
            $table->dropColumnIfExists('weighted_average_cost');
            $table->dropColumnIfExists('reorder_point');
        });
    }
};
