<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\InventoryReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InventoryReportController extends Controller
{
    public function __construct(private InventoryReportService $reportService) {}

    public function allStock(Request $request): JsonResponse|StreamedResponse
    {
        $validated = $request->validate([
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'location_id' => ['nullable', 'integer', 'exists:inventory_locations,id'],
            'stock_status' => ['nullable', 'string', 'in:OUT_OF_STOCK,LOW_STOCK,HEALTHY,OVERSTOCK'],
            'search' => ['nullable', 'string', 'max:100'],
            'format' => ['nullable', 'string', 'in:json,csv'],
        ]);

        $report = $this->reportService->build($validated);
        if (($validated['format'] ?? 'json') === 'csv') {
            return response()->streamDownload(function () use ($report): void {
                $output = fopen('php://output', 'w');
                fputcsv($output, [
                    'Product', 'SKU', 'Size', 'Color', 'Location', 'Opening Qty',
                    'Stock In', 'Stock Out', 'Transfer In', 'Transfer Out', 'Return',
                    'Damaged', 'Audit Variance', 'On Hand', 'Reserved', 'ATP',
                    'Unit Cost', 'Retail Price', 'Stock Cost Value', 'Stock Retail Value',
                    'Write-off Value', 'Reorder Status', 'Days of Cover',
                ]);
                foreach ($report['data'] as $row) {
                    fputcsv($output, [
                        $row['product_name_en'],
                        $row['variant_sku'],
                        $row['size'],
                        $row['color_en'],
                        $row['location_code'],
                        $row['opening_qty'],
                        $row['stock_in_qty'],
                        $row['stock_out_qty'],
                        $row['transfer_in_qty'],
                        $row['transfer_out_qty'],
                        $row['return_qty'],
                        $row['damaged_qty'],
                        $row['audit_variance_qty'],
                        $row['on_hand_qty'],
                        $row['reserved_qty'],
                        $row['available_to_promise'],
                        $row['unit_cost'],
                        $row['retail_price'],
                        $row['stock_cost_value'],
                        $row['stock_retail_value'],
                        $row['write_off_value'],
                        $row['reorder_status'],
                        $row['days_of_cover'],
                    ]);
                }
                fclose($output);
            }, 'inventory-all-stock.csv', [
                'Content-Type' => 'text/csv; charset=UTF-8',
            ]);
        }

        return response()->json($report);
    }
}
