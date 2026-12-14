<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TelegramService
{
    protected string $botToken;

    protected string $chatId;

    protected string $botUsername;

    public function __construct()
    {
        $this->botToken = (string) config('services.telegram.bot_token', '8914044934:AAHYn5I5loQlw7L0CQv-TNbU5I8GdIkq2w8');
        $this->chatId = (string) config('services.telegram.chat_id', '8039165243');
        $this->botUsername = (string) config('services.telegram.bot_username', 'ClothingOnlineShop_bot');
    }

    /**
     * Check whether a value has actual meaningful characters (not empty, whitespace-only, or just ".").
     */
    protected function hasActualCharacters(mixed $value): bool
    {
        $trimmed = trim((string) ($value ?? ''));
        if ($trimmed === '' || $trimmed === '.' || $trimmed === '-') {
            return false;
        }

        $meaningful = preg_replace('/[\s.\-_*~•·]+/u', '', $trimmed);

        return $meaningful !== null && $meaningful !== '';
    }

    /**
     * Send an order receipt to the configured Telegram chat.
     */
    public function sendOrderReceipt(array $order): array
    {
        // ── Trim + real-content guard ────────────────────────────
        // Remove spaces with trim() and verify actual characters exist (not empty or just ".")
        $name = trim((string) ($order['name'] ?? ''));
        $total = floatval($order['total'] ?? 0);
        $items = $order['items'] ?? [];

        if (! $this->hasActualCharacters($name) || mb_strlen(preg_replace('/[\s.\-_*~•·]+/u', '', $name)) < 2) {
            return ['ok' => false, 'skipped' => true, 'message' => 'Skipped: customer name is empty, spaces, or just a dot (.).'];
        }
        if ($total <= 0) {
            return ['ok' => false, 'skipped' => true, 'message' => 'Skipped: order total is zero.'];
        }
        if (! is_array($items) || count($items) === 0) {
            return ['ok' => false, 'skipped' => true, 'message' => 'Skipped: no order items.'];
        }

        $validItems = array_filter($items, function ($item) {
            $itemName = trim(is_array($item) ? (string) ($item['name'] ?? '') : (string) $item);

            return $this->hasActualCharacters($itemName);
        });
        if (count($validItems) === 0) {
            return ['ok' => false, 'skipped' => true, 'message' => 'Skipped: order items are empty or only contain dots (.).'];
        }

        $chatId = $this->resolveChatId();

        if (! $chatId) {
            Log::warning('Telegram: No chat_id found for order receipt notification.');

            return [
                'ok' => false,
                'message' => 'No chat_id configured or found.',
            ];
        }

        $message = trim($this->buildReceiptMessage($order));
        $plainText = trim(strip_tags($message));
        if (! $this->hasActualCharacters($plainText)) {
            Log::info('Telegram: Skipped sending empty or dot-only message.');

            return [
                'ok' => false,
                'skipped' => true,
                'message' => 'Skipped: Telegram message is empty or only contains a dot (.).',
            ];
        }

        try {
            $response = Http::timeout(10)->post("https://api.telegram.org/bot{$this->botToken}/sendMessage", [
                'chat_id' => $chatId,
                'text' => $message,
                'parse_mode' => 'HTML',
                'disable_web_page_preview' => true,
                'link_preview_options' => [
                    'is_disabled' => true,
                ],
            ]);

            if ($response->successful() && $response->json('ok')) {
                Log::info("Telegram: Order receipt sent successfully for order {$order['id']} to chat {$chatId}");

                return [
                    'ok' => true,
                    'chat_id' => $chatId,
                    'message_id' => $response->json('result.message_id'),
                ];
            }

            Log::error('Telegram API error: '.$response->body());

            return [
                'ok' => false,
                'error' => $response->json('description', 'Unknown error'),
            ];
        } catch (\Throwable $e) {
            Log::error('Telegram send exception: '.$e->getMessage());

            return [
                'ok' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Build the luxury formatted HTML receipt message.
     */
    protected function buildReceiptMessage(array $order): string
    {
        $orderId = htmlspecialchars($order['id'] ?? 'CS-'.date('YmdHis'), ENT_QUOTES, 'UTF-8');
        $date = htmlspecialchars($order['date'] ?? date('M d, Y, h:i A'), ENT_QUOTES, 'UTF-8');
        $name = htmlspecialchars($order['name'] ?? 'Valued Customer', ENT_QUOTES, 'UTF-8');
        $phone = htmlspecialchars($order['phone'] ?? 'N/A', ENT_QUOTES, 'UTF-8');
        $payment = htmlspecialchars($order['payment'] ?? 'Bakong KHQR Paid', ENT_QUOTES, 'UTF-8');
        $status = htmlspecialchars($order['status'] ?? 'Paid & Confirmed', ENT_QUOTES, 'UTF-8');
        $courier = htmlspecialchars($order['courier'] ?? 'J&T Express 🚚', ENT_QUOTES, 'UTF-8');
        $tracking = htmlspecialchars($order['tracking_number'] ?? ('JT-'.rand(100000, 999999).'KH'), ENT_QUOTES, 'UTF-8');

        $totalUsd = (float) ($order['total'] ?? 0);
        $totalKhr = (int) ($order['khr_total'] ?? round($totalUsd * 4100));

        $formattedUsd = '$'.number_format($totalUsd, 2);
        $formattedKhr = number_format($totalKhr).' ៛';

        // Clean up delivery address and extract Google Maps URL cleanly
        $rawAddress = $order['address'] ?? 'Phnom Penh, Cambodia';
        $googleMapsUrl = $order['google_maps_url'] ?? null;

        if (preg_match('#(https?://(?:www\.)?google\.com/maps[^\s\n]+)#i', $rawAddress, $matches)) {
            if (! $googleMapsUrl) {
                $googleMapsUrl = $matches[1];
            }
            $cleanAddress = trim(preg_replace('#📍?\s*Google Maps:?\s*https?://\S+#i', '', $rawAddress));
        } else {
            $cleanAddress = trim($rawAddress);
        }
        $cleanAddress = htmlspecialchars($cleanAddress ?: 'Phnom Penh, Cambodia', ENT_QUOTES, 'UTF-8');

        $mapRow = '';
        if ($googleMapsUrl) {
            $safeMapUrl = htmlspecialchars(trim($googleMapsUrl), ENT_QUOTES, 'UTF-8');
            $mapRow = "🗺️ <b>Map Location:</b> <a href=\"{$safeMapUrl}\">📍 View on Google Maps</a>\n";
        }

        // Build purchased items section
        $itemsText = '';
        $items = $order['items'] ?? [];
        $itemCount = count($items);
        $numberEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

        if (! empty($items) && is_array($items)) {
            $index = 0;
            foreach ($items as $item) {
                $numIcon = $numberEmojis[$index] ?? '▫️';
                $index++;

                if (is_array($item)) {
                    $itemName = htmlspecialchars($item['name'] ?? 'Fashion Product', ENT_QUOTES, 'UTF-8');
                    $qty = max(1, (int) ($item['qty'] ?? 1));
                    $price = (float) ($item['price'] ?? $item['sale_price'] ?? 0);

                    // If price missing/zero but line total is provided
                    if ($price <= 0 && ! empty($item['total'])) {
                        $price = (float) $item['total'] / $qty;
                    }
                    // If single item order and price is missing, fallback to totalUsd
                    if ($price <= 0 && $itemCount === 1 && $totalUsd > 0) {
                        $price = $totalUsd / $qty;
                    }

                    $lineTotal = $price * $qty;
                    $unitKhr = number_format(round($price * 4100)).' ៛';
                    $lineKhr = number_format(round($lineTotal * 4100)).' ៛';

                    $size = ! empty($item['size']) ? ' · Size: <b>'.htmlspecialchars($item['size'], ENT_QUOTES, 'UTF-8').'</b>' : '';
                    $color = ! empty($item['color']) ? ' · Color: <b>'.htmlspecialchars($item['color'], ENT_QUOTES, 'UTF-8').'</b>' : '';

                    $itemsText .= "{$numIcon} <b>{$itemName}</b>{$size}{$color}\n"
                                .'   ▫️ Unit Price: <b>$'.number_format($price, 2)."</b> ({$unitKhr})\n"
                                ."   ▫️ Quantity: <b>{$qty} pcs</b>\n"
                                .'   ▫️ Subtotal: <b>$'.number_format($lineTotal, 2)." USD</b> ({$lineKhr})\n\n";
                } elseif (is_string($item)) {
                    // String fallback e.g. "Essential Linen Shirt (M) x1" or "Sunglasses - $25.00"
                    $raw = trim($item);
                    $qty = 1;
                    $size = '';
                    $price = 0;

                    if (preg_match('/\(([A-Za-z0-9\s]+)\)/', $raw, $mSize)) {
                        $size = ' · Size: <b>'.htmlspecialchars($mSize[1], ENT_QUOTES, 'UTF-8').'</b>';
                    }
                    if (preg_match('/[xX×](\d+)/', $raw, $mQty)) {
                        $qty = max(1, (int) $mQty[1]);
                    }
                    if (preg_match('/\$([0-9.]+)/', $raw, $mPrice)) {
                        $price = (float) $mPrice[1];
                    }
                    if ($price <= 0 && $itemCount === 1 && $totalUsd > 0) {
                        $price = $totalUsd / $qty;
                    }

                    $cleanName = preg_replace('/(\([A-Za-z0-9\s]+\)|[xX×]\d+|\$[0-9.]+)/', '', $raw);
                    $cleanName = htmlspecialchars(trim($cleanName, " \t\n\r\0\x0B-·"), ENT_QUOTES, 'UTF-8') ?: 'Fashion Product';

                    $lineTotal = $price * $qty;
                    $unitKhr = number_format(round($price * 4100)).' ៛';
                    $lineKhr = number_format(round($lineTotal * 4100)).' ៛';

                    $itemsText .= "{$numIcon} <b>{$cleanName}</b>{$size}\n"
                                .'   ▫️ Unit Price: <b>$'.number_format($price, 2)."</b> ({$unitKhr})\n"
                                ."   ▫️ Quantity: <b>{$qty} pcs</b>\n"
                                .'   ▫️ Subtotal: <b>$'.number_format($lineTotal, 2)." USD</b> ({$lineKhr})\n\n";
                }
            }
        } else {
            $itemsText = "1️⃣ <b>Fashion Apparel Order</b>\n"
                        ."   ▫️ Quantity: <b>1</b>\n"
                        ."   ▫️ Total: <b>{$formattedUsd} USD</b> ({$formattedKhr})\n\n";
        }

        $paymentLower = strtolower($payment);
        $paymentIcon = str_contains($paymentLower, 'bakong') || str_contains($paymentLower, 'khqr') ? '🇰🇭' : '💵';
        $statusIcon = str_contains(strtolower($status), 'paid') || str_contains($paymentLower, 'bakong') || str_contains($paymentLower, 'khqr') ? '✅' : '⏳';

        $totalItemCount = 0;
        foreach ($items as $it) {
            $totalItemCount += is_array($it) ? (int) ($it['qty'] ?? 1) : 1;
        }
        $itemCountHeader = $totalItemCount > 0 ? " ({$totalItemCount} ITEM".($totalItemCount > 1 ? 'S' : '').')' : '';

        return "✨━━━━━━━━━━━━━━━━━━━━━━━━━━✨\n"
             ."🛍️ <b>FASHION STORE — OFFICIAL RECEIPT</b>\n"
             ."✨━━━━━━━━━━━━━━━━━━━━━━━━━━✨\n\n"
             ."📦 <b>Order ID:</b> <code>#{$orderId}</code>\n"
             ."📅 <b>Date:</b> {$date}\n"
             ."👤 <b>Customer:</b> {$name}\n"
             ."📞 <b>Phone:</b> <code>{$phone}</code>\n"
             ."📍 <b>Delivery Address:</b> {$cleanAddress}\n"
             ."{$mapRow}\n"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
             ."🛒 <b>PURCHASED PRODUCTS{$itemCountHeader}:</b>\n"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
             ."{$itemsText}"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
             ."💳 <b>PAYMENT & ORDER SUMMARY:</b>\n"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
             ."💵 <b>Items Subtotal:</b> <b>{$formattedUsd} USD</b>\n"
             ."🚚 <b>Shipping:</b> <b>FREE (Express Delivery ⚡)</b>\n"
             ."💰 <b>TOTAL PAID:</b> <b>{$formattedUsd} USD</b>\n"
             ."🇰🇭 <b>In Riel:</b> <b>{$formattedKhr}</b>\n"
             ."{$paymentIcon} <b>Payment Method:</b> <b>{$payment}</b>\n"
             ."{$statusIcon} <b>Order Status:</b> <b>{$status}</b>\n"
             ."🚚 <b>Courier:</b> <b>{$courier}</b>\n"
             ."🔖 <b>Tracking No:</b> <code>{$tracking}</code>\n"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
             ."✨ <i>Thank you for your purchase with Fashion Store!</i>\n"
             ."🌟 <i>Your order is being carefully packed & delivered.</i>\n"
             ."🤖 <b>Bot:</b> @{$this->botUsername}\n"
             .'✨━━━━━━━━━━━━━━━━━━━━━━━━━━✨';
    }

    /**
     * Resolve chat ID from config or Telegram getUpdates.
     */
    protected function resolveChatId(): ?string
    {
        if (! empty($this->chatId)) {
            return $this->chatId;
        }

        try {
            $res = Http::timeout(5)->get("https://api.telegram.org/bot{$this->botToken}/getUpdates");
            if ($res->successful()) {
                $updates = $res->json('result', []);
                if (! empty($updates)) {
                    $last = end($updates);
                    $found = $last['message']['chat']['id']
                        ?? $last['channel_post']['chat']['id']
                        ?? $last['my_chat_member']['chat']['id']
                        ?? null;
                    if ($found) {
                        return (string) $found;
                    }
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Telegram resolveChatId: '.$e->getMessage());
        }

        return null;
    }
}
