<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\ProductActivityReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductActivityReportController extends Controller
{
    public function __construct(private ProductActivityReportService $reportService) {}

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date_from' => ['required', 'date_format:Y-m-d'],
            'date_to' => ['required', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'timezone' => ['nullable', 'timezone'],
        ]);

        return response()->json($this->reportService->build(
            $validated['date_from'],
            $validated['date_to'],
            $validated['timezone'] ?? config('app.timezone')
        ));
    }
}
