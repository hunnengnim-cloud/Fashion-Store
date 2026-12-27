<?php

namespace Tests\Feature;

use App\Services\TelegramService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TelegramOrderReceiptTest extends TestCase
{
    public function test_single_item_order_with_image_sends_only_the_official_receipt(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            '*/sendPhoto' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 9, 'chat' => ['id' => 123456]],
            ]),
            '*/sendMediaGroup' => Http::response([
                'ok' => true,
                'result' => [['message_id' => 8]],
            ]),
            '*/sendMessage' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 10, 'chat' => ['id' => 123456]],
            ]),
        ]);

        $result = app(TelegramService::class)->sendOrderReceipt([
            'id' => 'ORDER-001',
            'name' => 'Customer',
            'phone' => '+855 12 345 678',
            'address' => '#24B, St. 240 & Phnom Penh',
            'google_maps_url' => 'https://www.google.com/maps?q=11.5,104.9&z=15',
            'total' => 25,
            'items' => [
                [
                    'name' => 'Shirt',
                    'size' => 'M',
                    'qty' => 1,
                    'price' => 25,
                    'image' => 'https://example.com/shirt.jpg',
                ],
            ],
        ]);

        $this->assertTrue($result['ok']);
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendMessage')
            && str_contains($request['text'], 'FASHION STORE — OFFICIAL RECEIPT')
            && str_contains($request['text'], 'Shirt')
            && str_contains($request['text'], '<code>+855 12 345 678</code>')
            && str_contains($request['text'], '#24B, St. 240 &amp; Phnom Penh')
            && str_contains($request['text'], '🗺️ <b>Map Location:</b> <a href="https://www.google.com/maps?q=11.5,104.9&amp;z=15">📍 View on Google Maps</a>'));
    }

    public function test_multiple_items_with_images_send_only_one_official_receipt(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            '*/sendPhoto' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 9, 'chat' => ['id' => 123456]],
            ]),
            '*/sendMediaGroup' => Http::response([
                'ok' => true,
                'result' => [['message_id' => 8]],
            ]),
            '*/sendMessage' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 11, 'chat' => ['id' => 123456]],
            ]),
        ]);

        $result = app(TelegramService::class)->sendOrderReceipt([
            'id' => 'ORDER-002',
            'name' => 'Customer',
            'total' => 50,
            'items' => [
                [
                    'name' => 'Shirt',
                    'qty' => 1,
                    'price' => 25,
                    'image' => 'https://example.com/shirt.jpg',
                ],
                [
                    'name' => 'Pants',
                    'qty' => 1,
                    'price' => 25,
                    'image' => 'https://example.com/pants.jpg',
                ],
            ],
        ]);

        $this->assertTrue($result['ok']);
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendMessage')
            && str_contains($request['text'], 'FASHION STORE — OFFICIAL RECEIPT')
            && str_contains($request['text'], 'Shirt')
            && str_contains($request['text'], 'Pants'));
    }
}
