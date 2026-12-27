<?php

namespace App\Services;

use App\Models\SiteContent;
use Carbon\CarbonImmutable;

class ProductActivityReportService
{
    public function build(string $dateFrom, string $dateTo, string $timezone): array
    {
        $startDate = CarbonImmutable::parse($dateFrom, $timezone)->startOfDay();
        $endDate = CarbonImmutable::parse($dateTo, $timezone)->endOfDay();
        $orders = SiteContent::getValue('store_orders', []);
        $movements = SiteContent::getValue('inventory_movements', []);

        $productsSold = [];
        $unitsSold = 0;
        $totalSales = 0.0;
        $ordersCount = 0;

        foreach (is_array($orders) ? $orders : [] as $orderIndex => $order) {
            if (! is_array($order)) {
                continue;
            }

            $orderDateValue = $order['created_at'] ?? null;
            if (! is_scalar($orderDateValue) || trim((string) $orderDateValue) === '') {
                $orderDateValue = $order['date'] ?? null;
            }
            $orderDate = $this->dateInRange($orderDateValue, $startDate, $endDate, $timezone);
            if ($orderDate === null || in_array(strtolower((string) ($order['status'] ?? '')), ['cancelled', 'canceled'], true)) {
                continue;
            }

            $ordersCount++;
            $orderNumber = trim((string) ($order['num'] ?? $order['order_number'] ?? ''));
            $orderKey = $orderNumber !== '' ? $orderNumber : (string) $orderIndex;
            $items = is_array($order['products'] ?? null) && $order['products'] !== []
                ? $order['products']
                : (is_array($order['items'] ?? null) ? $order['items'] : []);

            foreach ($items as $item) {
                if (! is_array($item)) {
                    continue;
                }

                $quantity = max(0, (int) ($item['qty'] ?? $item['quantity'] ?? 0));
                if ($quantity === 0) {
                    continue;
                }

                $productName = trim((string) ($item['name'] ?? $item['product_name_en'] ?? '')) ?: 'Unknown product';
                $sku = trim((string) ($item['sku'] ?? $item['product_sku'] ?? ''));
                $unitPrice = max(0, (float) ($item['price'] ?? $item['sale_price'] ?? $item['final_price'] ?? 0));
                $lineSales = round($unitPrice * $quantity, 2);
                $productKey = strtolower($sku !== '' ? $sku : $productName);

                if (! isset($productsSold[$productKey])) {
                    $productsSold[$productKey] = [
                        'product_name' => $productName,
                        'sku' => $sku,
                        'product_image' => $this->productImage($item),
                        'units_sold' => 0,
                        'sales_total' => 0.0,
                        'orders' => [],
                    ];
                } elseif ($productsSold[$productKey]['product_image'] === '') {
                    $productsSold[$productKey]['product_image'] = $this->productImage($item);
                }

                $productsSold[$productKey]['units_sold'] += $quantity;
                $productsSold[$productKey]['sales_total'] = round($productsSold[$productKey]['sales_total'] + $lineSales, 2);
                $productsSold[$productKey]['orders'][$orderKey] = true;
                $unitsSold += $quantity;
                $totalSales = round($totalSales + $lineSales, 2);
            }
        }

        $productsSold = array_values(array_map(static function (array $product): array {
            $product['orders_count'] = count($product['orders']);
            unset($product['orders']);

            return $product;
        }, $productsSold));
        usort($productsSold, static fn (array $left, array $right): int => ($right['units_sold'] <=> $left['units_sold']) ?: ($right['sales_total'] <=> $left['sales_total'])
        );

        $stockInQuantity = 0;
        $damagedQuantity = 0;
        $inventoryRows = [];

        foreach (is_array($movements) ? $movements : [] as $movement) {
            if (! is_array($movement)) {
                continue;
            }

            $movementDate = $this->dateInRange(
                $movement['timestamp'] ?? $movement['created_at'] ?? null,
                $startDate,
                $endDate,
                $timezone
            );
            if ($movementDate === null) {
                continue;
            }

            $movementType = strtolower((string) ($movement['type'] ?? $movement['movement_type'] ?? ''));
            $condition = strtolower((string) ($movement['condition'] ?? $movement['condition_grade'] ?? ''));
            $isDamagedReturn = $movementType === 'return' && (
                str_contains($condition, 'damaged')
                || str_contains($condition, 'ខូច')
                || str_contains($condition, 'defect')
            );
            if ($movementType !== 'stock_in' && $movementType !== 'damaged' && ! $isDamagedReturn) {
                continue;
            }

            $quantity = abs((int) ($movement['qty'] ?? $movement['quantity_change'] ?? $movement['qty_delta'] ?? 0));
            if ($quantity === 0) {
                continue;
            }

            $reportType = $movementType === 'stock_in' ? 'stock_in' : 'damaged';
            if ($reportType === 'stock_in') {
                $stockInQuantity += $quantity;
            } else {
                $damagedQuantity += $quantity;
            }

            $inventoryRows[] = [
                'date' => $movementDate,
                'type' => $reportType,
                'product_name' => trim((string) ($movement['productName'] ?? $movement['product_name'] ?? '')) ?: 'Unknown product',
                'product_image' => $this->productImage($movement),
                'sku' => trim((string) ($movement['sku'] ?? '')),
                'quantity' => $quantity,
                'reference' => trim((string) ($movement['reference'] ?? $movement['reference_code'] ?? '')) ?: '—',
                'reason' => trim((string) ($movement['reason'] ?? $movement['reason_code'] ?? '')),
            ];
        }

        usort($inventoryRows, static fn (array $left, array $right): int => [$right['date'], $right['type']] <=> [$left['date'], $left['type']]
        );

        return [
            'filters' => [
                'date_from' => $startDate->toDateString(),
                'date_to' => $endDate->toDateString(),
            ],
            'summary' => [
                'orders_count' => $ordersCount,
                'units_sold' => $unitsSold,
                'total_sales' => $totalSales,
                'stock_in_quantity' => $stockInQuantity,
                'damaged_quantity' => $damagedQuantity,
            ],
            'products_sold' => $productsSold,
            'inventory_activity' => $inventoryRows,
        ];
    }

    private function productImage(array $record): string
    {
        foreach (['productImage', 'product_image', 'image'] as $key) {
            $image = $record[$key] ?? null;
            if (is_scalar($image) && trim((string) $image) !== '') {
                return trim((string) $image);
            }
        }

        return '';
    }

    private function dateInRange(
        mixed $value,
        CarbonImmutable $startDate,
        CarbonImmutable $endDate,
        string $timezone
    ): ?string {
        if (! is_scalar($value) || trim((string) $value) === '') {
            return null;
        }

        try {
            $date = CarbonImmutable::parse((string) $value, $timezone)->setTimezone($timezone);
        } catch (\Exception) {
            return null;
        }

        if ($date->lt($startDate) || $date->gt($endDate)) {
            return null;
        }

        return $date->toDateString();
    }
}
