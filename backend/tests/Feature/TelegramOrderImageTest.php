<?php

namespace Tests\Feature;

use App\Services\TelegramService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TelegramOrderImageTest extends TestCase
{
    public function test_single_item_order_uses_send_photo(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            '*/sendPhoto' => Http::response([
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
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendPhoto')
            && $request['photo'] === 'https://example.com/shirt.jpg'
            && str_contains($request['caption'], '<code>+855 12 345 678</code>')
            && str_contains($request['caption'], '#24B, St. 240 &amp; Phnom Penh')
            && str_contains($request['caption'], '🗺️ <b>Map Location:</b> 📍 <a href="https://www.google.com/maps?q=11.5,104.9&amp;z=15">View on Google Maps</a>'));
    }

    public function test_photo_failure_falls_back_to_send_message(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::fake([
            '*/sendPhoto' => Http::response([
                'ok' => false,
                'description' => 'Photo failed',
            ], 400),
            '*/sendMessage' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 11, 'chat' => ['id' => 123456]],
            ]),
        ]);

        $result = app(TelegramService::class)->sendOrderReceipt([
            'id' => 'ORDER-002',
            'name' => 'Customer',
            'total' => 25,
            'items' => [
                [
                    'name' => 'Shirt',
                    'qty' => 1,
                    'price' => 25,
                    'image' => 'https://example.com/shirt.jpg',
                ],
            ],
        ]);

        $this->assertTrue($result['ok']);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendMessage')
            && str_contains($request['text'], 'ORDER-002'));
    }

    public function test_multiple_items_use_send_media_group(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::fake([
            '*/sendMediaGroup' => Http::response([
                'ok' => true,
                'result' => [['message_id' => 12]],
            ]),
        ]);

        $result = app(TelegramService::class)->sendOrderReceipt([
            'id' => 'ORDER-003',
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
        Http::assertSent(function ($request): bool {
            if (! str_contains($request->url(), '/sendMediaGroup')) {
                return false;
            }

            return count($request['media']) === 2
                && $request['media'][0]['media'] === 'https://example.com/shirt.jpg'
                && $request['media'][1]['media'] === 'https://example.com/pants.jpg';
        });
    }
}
