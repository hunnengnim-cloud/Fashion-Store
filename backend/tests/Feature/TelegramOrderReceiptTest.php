<?php

namespace Tests\Feature;

use App\Services\TelegramService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TelegramOrderReceiptTest extends TestCase
{
    public function test_single_item_order_with_image_sends_one_photo_alert(): void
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
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendPhoto')
            && $request['photo'] === 'https://example.com/shirt.jpg'
            && str_contains($request['caption'], 'FASHION STORE ORDER')
            && str_contains($request['caption'], 'Shirt')
            && str_contains($request['caption'], '<code>+855 12 345 678</code>')
            && str_contains($request['caption'], '#24B, St. 240 &amp; Phnom Penh')
            && str_contains($request['caption'], '🗺️ <b>Map Location:</b> 📍 <a href="https://www.google.com/maps?q=11.5,104.9&amp;z=15">View on Google Maps</a>'));
    }

    public function test_receipt_endpoint_sends_the_selected_product_image(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.telegram.org/*/sendPhoto' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 9, 'chat' => ['id' => 123456]],
            ]),
        ]);

        $response = $this->postJson('/api/v1/telegram/send-receipt', [
            'id' => 'ORDER-SELECTED-IMAGE',
            'name' => 'Customer',
            'total' => 25,
            'items' => [
                [
                    'name' => 'Blazer',
                    'size' => 'M',
                    'qty' => 1,
                    'price' => 25,
                    'image' => 'https://example.com/selected-gallery-image.avif',
                ],
            ],
        ]);

        $response->assertOk()->assertJsonPath('ok', true);
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendPhoto')
            && $request['photo'] === 'https://example.com/selected-gallery-image.avif');
    }

    public function test_receipt_endpoint_returns_422_without_sending_when_bot_token_is_missing(): void
    {
        config([
            'services.telegram.bot_token' => '',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.telegram.org/*' => Http::response(['ok' => true]),
        ]);

        $response = $this->postJson('/api/v1/telegram/send-receipt', [
            'name' => 'Customer',
            'total' => 25,
            'items' => [['name' => 'Blazer', 'image' => 'https://example.com/blazer.jpg']],
        ]);

        $response->assertUnprocessable()
            ->assertJsonPath('ok', false)
            ->assertJsonPath('message', 'Telegram bot token is not configured.');
        Http::assertSentCount(0);
    }

    public function test_receipt_endpoint_does_not_expose_bot_token_when_photo_request_fails(): void
    {
        $botToken = 'test-secret-token';
        config([
            'services.telegram.bot_token' => $botToken,
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.telegram.org/*/sendPhoto' => Http::failedConnection(),
        ]);

        $response = $this->postJson('/api/v1/telegram/send-receipt', [
            'name' => 'Customer',
            'total' => 25,
            'items' => [['name' => 'Blazer', 'image' => 'https://example.com/blazer.jpg']],
        ]);

        $response->assertUnprocessable()
            ->assertJsonPath('ok', false)
            ->assertJsonPath('error', 'Telegram photo request failed.');
        $this->assertStringNotContainsString($botToken, $response->getContent());
        Http::assertSentCount(1);
    }

    public function test_multiple_items_with_images_send_one_media_group_alert(): void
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
        Http::assertSent(function ($request): bool {
            if (! str_contains($request->url(), '/sendMediaGroup')) {
                return false;
            }

            $media = json_decode((string) $request['media'], true);

            return is_array($media)
                && count($media) === 2
                && str_contains($media[0]['caption'] ?? '', 'FASHION STORE ORDER');
        });
    }

    public function test_order_without_images_sends_the_text_receipt(): void
    {
        config([
            'services.telegram.bot_token' => 'test-token',
            'services.telegram.chat_id' => '123456',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            '*/sendMessage' => Http::response([
                'ok' => true,
                'result' => ['message_id' => 12, 'chat' => ['id' => 123456]],
            ]),
        ]);

        $result = app(TelegramService::class)->sendOrderReceipt([
            'id' => 'ORDER-003',
            'name' => 'Customer',
            'total' => 25,
            'items' => [
                [
                    'name' => 'Shirt',
                    'qty' => 1,
                    'price' => 25,
                ],
            ],
        ]);

        $this->assertTrue($result['ok']);
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/sendMessage')
            && str_contains($request['text'], 'FASHION STORE — OFFICIAL RECEIPT')
            && str_contains($request['text'], 'Shirt'));
    }
}
