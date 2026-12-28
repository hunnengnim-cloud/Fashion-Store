<?php

namespace App\Services;

use App\Models\UploadedImage;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Intervention\Image\Format;
use Intervention\Image\Interfaces\ImageManagerInterface;

class TelegramService
{
    protected string $botToken;

    protected string $chatId;

    protected string $botUsername;

    public function __construct(protected ImageManagerInterface $imageManager)
    {
        $this->botToken = trim((string) config('services.telegram.bot_token', ''));
        $this->chatId = trim((string) config('services.telegram.chat_id', ''));
        $this->botUsername = trim((string) config('services.telegram.bot_username', ''));
    }

    // ── Helper: does a string contain real characters (not empty / whitespace / "." only)? ──
    protected function hasActualCharacters(mixed $value): bool
    {
        $trimmed = trim((string) ($value ?? ''));

        // Reject empty, lone dot, lone dash
        if ($trimmed === '' || $trimmed === '.' || $trimmed === '-') {
            return false;
        }

        // Reject strings made entirely of separators / whitespace
        $meaningful = preg_replace('/[\s.\-_*~•·]+/u', '', $trimmed);

        return $meaningful !== null && $meaningful !== '';
    }

    // ── Helper: skip the message entirely if it is blank or dot-only after stripping HTML ──
    protected function isValidMessage(string $message): bool
    {
        $trimmed = trim($message);
        $plainText = trim(strip_tags($trimmed));

        if (! $this->hasActualCharacters($plainText)) {
            Log::info('Telegram: message skipped — empty or dot-only after stripping HTML tags.');

            return false;
        }

        // Extra safety: if the entire plain-text content is just punctuation / separators
        $stripped = preg_replace('/[━✨\s\-_.·•*~]+/u', '', $plainText);
        if ($stripped === '' || $stripped === null) {
            Log::info('Telegram: message skipped — only decorative separators, no real content.');

            return false;
        }

        return true;
    }

    /**
     * Send an order receipt to the configured Telegram chat.
     * All guards run before ANY network call is made.
     */
    public function sendOrderReceipt(array $order): array
    {
        // ── Guard 1: customer name must be real ──────────────────
        $name = trim((string) ($order['name'] ?? ''));
        $nameClean = preg_replace('/[\s.\-_*~•·]+/u', '', $name);
        if (! $this->hasActualCharacters($name) || mb_strlen((string) $nameClean) < 2) {
            return ['ok' => false, 'skipped' => true,
                'message' => 'Skipped: customer name is empty, whitespace-only, or just a dot.'];
        }

        // ── Guard 2: total must be positive ──────────────────────
        $total = floatval($order['total'] ?? 0);
        if ($total <= 0) {
            return ['ok' => false, 'skipped' => true, 'message' => 'Skipped: order total is zero.'];
        }

        // ── Guard 3: at least one real item ──────────────────────
        $items = $order['items'] ?? [];
        if (! is_array($items) || count($items) === 0) {
            return ['ok' => false, 'skipped' => true, 'message' => 'Skipped: no order items.'];
        }

        $validItems = array_filter($items, function ($item) {
            $n = trim(is_array($item) ? (string) ($item['name'] ?? '') : (string) $item);

            return $this->hasActualCharacters($n);
        });
        if (count($validItems) === 0) {
            return ['ok' => false, 'skipped' => true,
                'message' => 'Skipped: all item names are empty or dot-only.'];
        }

        // ── Build the message ─────────────────────────────────────
        $message = $this->buildReceiptMessage($order);

        // ── Guard 4: the final message text must be real content ──
        if (! $this->isValidMessage($message)) {
            return ['ok' => false, 'skipped' => true,
                'message' => 'Skipped: built message is empty or contains only dots/separators.'];
        }

        if ($this->botToken === '') {
            Log::error('Telegram: TELEGRAM_BOT_TOKEN is not configured.');

            return ['ok' => false, 'message' => 'Telegram bot token is not configured.'];
        }

        // ── Resolve chat ID (always from config — never from getUpdates) ──
        $chatId = $this->resolveChatId();
        if (! $chatId) {
            return ['ok' => false, 'message' => 'No chat_id configured.'];
        }

        $imageUrls = $this->resolveItemImageUrls($items);
        if (count($imageUrls) > 1) {
            $photoResult = $this->sendMediaGroup($chatId, $imageUrls, $this->buildPhotoCaption($order));
            if ($photoResult['ok'] || ! ($photoResult['retry_as_text'] ?? false)) {
                return $photoResult;
            }

            Log::warning('Telegram rejected order photos; retrying the order alert as text.');

            return $this->sendMessage($chatId, $message);
        }
        if (count($imageUrls) === 1) {
            $photoResult = $this->sendPhoto($chatId, $imageUrls[0], $this->buildPhotoCaption($order));
            if ($photoResult['ok'] || ! ($photoResult['retry_as_text'] ?? false)) {
                return $photoResult;
            }

            Log::warning('Telegram rejected the order photo; retrying the order alert as text.');

            return $this->sendMessage($chatId, $message);
        }

        return $this->sendMessage($chatId, $message);
    }

    protected function buildPhotoCaption(array $order): string
    {
        $item = is_array($order['items'][0] ?? null) ? $order['items'][0] : [];
        $quantity = max(1, (int) ($item['qty'] ?? 1));
        $price = (float) ($item['price'] ?? $item['sale_price'] ?? 0);
        $total = (float) ($order['total'] ?? 0);
        $size = trim((string) ($item['size'] ?? ''));
        $color = trim((string) ($item['color'] ?? ''));
        $phone = htmlspecialchars((string) ($order['phone'] ?? 'N/A'), ENT_QUOTES, 'UTF-8');
        $address = trim((string) ($order['address'] ?? ''));
        $address = htmlspecialchars($address !== '' ? $address : 'Phnom Penh, Cambodia', ENT_QUOTES, 'UTF-8');
        $googleMapsUrl = trim((string) ($order['google_maps_url'] ?? ''));
        $mapSection = '';
        if (filter_var($googleMapsUrl, FILTER_VALIDATE_URL) && str_starts_with(strtolower($googleMapsUrl), 'https://')) {
            $safeMapsUrl = htmlspecialchars($googleMapsUrl, ENT_QUOTES, 'UTF-8');
            $mapSection = "🗺️ <b>Map Location:</b> 📍 <a href=\"{$safeMapsUrl}\">View on Google Maps</a>\n";
        }

        $details = [];
        if ($size !== '') {
            $details[] = 'Size: '.htmlspecialchars($size, ENT_QUOTES, 'UTF-8');
        }
        if ($color !== '') {
            $details[] = 'Color: '.htmlspecialchars($color, ENT_QUOTES, 'UTF-8');
        }

        return "🛍️ <b>FASHION STORE ORDER</b>\n"
            .'📦 <b>Order ID:</b> <code>#'.htmlspecialchars((string) ($order['id'] ?? ''), ENT_QUOTES, 'UTF-8')."</code>\n"
            .'👤 <b>Customer:</b> '.htmlspecialchars((string) ($order['name'] ?? ''), ENT_QUOTES, 'UTF-8')."\n"
            ."📞 <b>Phone:</b> <code>{$phone}</code>\n"
            ."📍 <b>Delivery Address:</b> {$address}\n"
            .$mapSection
            .'🛒 <b>Product:</b> '.htmlspecialchars((string) ($item['name'] ?? 'Fashion Product'), ENT_QUOTES, 'UTF-8')."\n"
            .($details !== [] ? '▫️ '.implode(' · ', $details)."\n" : '')
            .'▫️ <b>Quantity:</b> '.$quantity."\n"
            .'💵 <b>Unit Price:</b> $'.number_format($price, 2)."\n"
            .'💰 <b>Total:</b> $'.number_format($total, 2)."\n"
            .'💳 <b>Payment Status:</b> '.htmlspecialchars((string) ($order['status'] ?? $order['payment'] ?? 'Pending'), ENT_QUOTES, 'UTF-8');
    }

    protected function resolveItemImageUrls(array $items): array
    {
        $urls = [];

        foreach ($items as $item) {
            if (! is_array($item)) {
                continue;
            }

            $image = '';
            foreach (['selected_image', 'image', 'product_image', 'productImage'] as $key) {
                $candidate = $item[$key] ?? null;
                if (is_scalar($candidate) && trim((string) $candidate) !== '') {
                    $image = trim((string) $candidate);
                    break;
                }
            }
            if ($image === '') {
                continue;
            }

            if (! preg_match('#^https?://#i', $image)) {
                $image = url($image);
            }

            if (! filter_var($image, FILTER_VALIDATE_URL) || ! preg_match('#^https?://#i', $image)) {
                continue;
            }

            $urls[] = $image;
        }

        return array_values(array_unique($urls));
    }

    protected function sendPhoto(string $chatId, string $photoUrl, string $caption): array
    {
        try {
            $parameters = [
                'chat_id' => $chatId,
                'caption' => mb_substr($caption, 0, 1024),
                'parse_mode' => 'HTML',
            ];
            $request = Http::connectTimeout(5)->timeout(10);
            $photoAttachment = $this->imageAttachmentForUrl($photoUrl);

            if ($photoAttachment !== null) {
                $response = $request->attach(
                    'photo',
                    $photoAttachment['contents'],
                    $photoAttachment['filename'],
                    ['Content-Type' => $photoAttachment['mime_type']]
                )->post("https://api.telegram.org/bot{$this->botToken}/sendPhoto", $parameters);
            } else {
                $response = $request->post(
                    "https://api.telegram.org/bot{$this->botToken}/sendPhoto",
                    [...$parameters, 'photo' => $photoUrl]
                );
            }

            $result = $this->telegramResponse($response, 'photo');
            if (! $result['ok'] && $photoAttachment !== null) {
                $urlResponse = Http::connectTimeout(5)->timeout(10)->post(
                    "https://api.telegram.org/bot{$this->botToken}/sendPhoto",
                    [...$parameters, 'photo' => $photoUrl]
                );
                $result = $this->telegramResponse($urlResponse, 'photo_url_retry');
            }

            if (! $result['ok']) {
                $result['retry_as_text'] = true;
            }

            return $result;
        } catch (\Throwable $e) {
            Log::error('Telegram sendPhoto exception: '.str_replace($this->botToken, '[redacted]', $e->getMessage()));

            return ['ok' => false, 'error' => 'Telegram photo request failed.', 'retry_as_text' => true];
        }
    }

    protected function sendMediaGroup(string $chatId, array $imageUrls, string $caption): array
    {
        try {
            $media = [];
            $attachments = [];

            foreach ($imageUrls as $index => $imageUrl) {
                $photoAttachment = $this->imageAttachmentForUrl($imageUrl);
                $mediaUrl = $imageUrl;

                if ($photoAttachment !== null) {
                    $attachmentName = 'photo'.$index;
                    $mediaUrl = 'attach://'.$attachmentName;
                    $attachments[] = [
                        'name' => $attachmentName,
                        ...$photoAttachment,
                    ];
                }

                $media[] = [
                    'type' => 'photo',
                    'media' => $mediaUrl,
                    ...($index === 0 && mb_strlen($caption) <= 1024
                        ? ['caption' => $caption, 'parse_mode' => 'HTML']
                        : []),
                ];
            }

            $request = Http::connectTimeout(5)->timeout(10);
            foreach ($attachments as $attachment) {
                $request = $request->attach(
                    $attachment['name'],
                    $attachment['contents'],
                    $attachment['filename'],
                    ['Content-Type' => $attachment['mime_type']]
                );
            }

            $mediaPayload = json_encode($media, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            $response = $request->post(
                "https://api.telegram.org/bot{$this->botToken}/sendMediaGroup",
                [
                    'chat_id' => $chatId,
                    'media' => $mediaPayload,
                ]
            );

            $result = $this->telegramResponse($response, 'media_group');
            if (! $result['ok'] && $attachments !== []) {
                $urlMedia = [];
                foreach ($imageUrls as $index => $imageUrl) {
                    $urlMedia[] = [
                        'type' => 'photo',
                        'media' => $imageUrl,
                        ...($index === 0 && mb_strlen($caption) <= 1024
                            ? ['caption' => $caption, 'parse_mode' => 'HTML']
                            : []),
                    ];
                }

                $urlResponse = Http::connectTimeout(5)->timeout(10)->post(
                    "https://api.telegram.org/bot{$this->botToken}/sendMediaGroup",
                    [
                        'chat_id' => $chatId,
                        'media' => json_encode($urlMedia, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                    ]
                );
                $result = $this->telegramResponse($urlResponse, 'media_group_url_retry');
            }

            if (! $result['ok']) {
                $result['retry_as_text'] = true;
            }

            return $result;
        } catch (\Throwable $e) {
            Log::error('Telegram sendMediaGroup exception: '.str_replace($this->botToken, '[redacted]', $e->getMessage()));

            return ['ok' => false, 'error' => 'Telegram media group request failed.', 'retry_as_text' => true];
        }
    }

    protected function uploadedImageForUrl(string $imageUrl): ?UploadedImage
    {
        $urlParts = parse_url($imageUrl);
        if (! is_array($urlParts)
            || ! str_starts_with((string) ($urlParts['path'] ?? ''), '/uploads/')) {
            return null;
        }

        $filename = basename(rawurldecode((string) $urlParts['path']));

        return UploadedImage::query()->where('filename', $filename)->first();
    }

    /**
     * @return array{contents: string, filename: string, mime_type: string}|null
     */
    protected function imageAttachmentForUrl(string $imageUrl): ?array
    {
        $uploadedImage = $this->uploadedImageForUrl($imageUrl);
        if ($uploadedImage !== null) {
            $imageContents = base64_decode($uploadedImage->image_data, true);
            if ($imageContents === false) {
                Log::error('Telegram selected product image could not be decoded.', [
                    'filename' => $uploadedImage->filename,
                ]);

                return null;
            }

            return $this->jpegAttachment($imageContents, $uploadedImage->filename);
        }

        $urlParts = parse_url($imageUrl);
        if (! is_array($urlParts)) {
            return null;
        }

        $scheme = strtolower((string) ($urlParts['scheme'] ?? ''));
        $host = trim((string) ($urlParts['host'] ?? ''), '[]');
        if (! in_array($scheme, ['http', 'https'], true)
            || $host === ''
            || isset($urlParts['user'])
            || isset($urlParts['pass'])
            || ! $this->hasPublicImageHost($host)) {
            return null;
        }

        try {
            $response = Http::connectTimeout(3)
                ->timeout(8)
                ->withOptions(['allow_redirects' => false])
                ->get($imageUrl);
        } catch (\Throwable) {
            return null;
        }

        $mimeType = strtolower(trim(explode(';', (string) $response->header('Content-Type'), 2)[0]));
        $imageContents = $response->body();
        if (! $response->successful()
            || ! str_starts_with($mimeType, 'image/')
            || strlen($imageContents) > 10 * 1024 * 1024) {
            return null;
        }

        return $this->jpegAttachment($imageContents, 'selected-product-image');
    }

    /**
     * @return array{contents: string, filename: string, mime_type: string}|null
     */
    protected function jpegAttachment(string $imageContents, string $sourceFilename): ?array
    {
        try {
            $jpegContents = $this->imageManager
                ->decodeBinary($imageContents)
                ->encodeUsingFormat(Format::JPEG, quality: 88);
        } catch (\Throwable $exception) {
            Log::warning('Telegram could not convert the selected product image to JPEG.', [
                'source_filename' => basename($sourceFilename),
                'exception' => $exception::class,
            ]);

            return null;
        }

        return [
            'contents' => (string) $jpegContents,
            'filename' => pathinfo($sourceFilename, PATHINFO_FILENAME).'.jpg',
            'mime_type' => 'image/jpeg',
        ];
    }

    protected function hasPublicImageHost(string $host): bool
    {
        $ipValidationFlags = FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE;
        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            return filter_var($host, FILTER_VALIDATE_IP, $ipValidationFlags) !== false;
        }

        $records = @dns_get_record($host, DNS_A | DNS_AAAA);
        if (! is_array($records) || $records === []) {
            return false;
        }

        $resolvedAddress = false;
        foreach ($records as $record) {
            $address = $record['ip'] ?? $record['ipv6'] ?? null;
            if (! is_string($address)) {
                continue;
            }

            $resolvedAddress = true;
            if (filter_var($address, FILTER_VALIDATE_IP, $ipValidationFlags) === false) {
                return false;
            }
        }

        return $resolvedAddress;
    }

    protected function sendMessage(string $chatId, string $message): array
    {
        try {
            $response = Http::connectTimeout(5)->timeout(10)->post(
                "https://api.telegram.org/bot{$this->botToken}/sendMessage",
                [
                    'chat_id' => $chatId,
                    'text' => $message,
                    'parse_mode' => 'HTML',
                    'disable_web_page_preview' => true,
                    'link_preview_options' => ['is_disabled' => true],
                ]
            );

            return $this->telegramResponse($response, 'message');
        } catch (\Throwable $e) {
            Log::error('Telegram sendMessage exception: '.str_replace($this->botToken, '[redacted]', $e->getMessage()));

            return ['ok' => false, 'error' => 'Telegram message request failed.'];
        }
    }

    protected function telegramResponse(mixed $response, string $method): array
    {
        if ($response->successful() && $response->json('ok')) {
            Log::info("Telegram: {$method} sent successfully.");

            return [
                'ok' => true,
                'chat_id' => $response->json('result.chat.id'),
                'message_id' => $response->json('result.message_id'),
            ];
        }

        Log::error("Telegram {$method} API error: ".$response->body());

        return [
            'ok' => false,
            'error' => $response->json('description', 'Unknown error'),
        ];
    }

    /**
     * Build the luxury formatted HTML receipt message.
     * The {$mapRow} placeholder is now safely conditionally appended
     * so it never injects a bare newline when no map URL exists.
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
        $tracking = htmlspecialchars(
            $order['tracking_number'] ?? ('JT-'.rand(100000, 999999).'KH'),
            ENT_QUOTES, 'UTF-8'
        );

        $totalUsd = (float) ($order['total'] ?? 0);
        $totalKhr = (int) ($order['khr_total'] ?? round($totalUsd * 4100));
        $formattedUsd = '$'.number_format($totalUsd, 2);
        $formattedKhr = number_format($totalKhr).' ៛';

        // Address — strip any embedded Google Maps URL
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

        // FIX: only add the map row line when a URL actually exists
        // Previously ".{$mapRow}\n" always added a bare "\n" even when $mapRow was ''
        // which could make the stripped plain-text appear as just decorators/dots.
        $mapSection = '';
        if ($googleMapsUrl) {
            $safeUrl = htmlspecialchars(trim($googleMapsUrl), ENT_QUOTES, 'UTF-8');
            $mapSection = "🗺️ <b>Map Location:</b> <a href=\"{$safeUrl}\">📍 View on Google Maps</a>\n";
        }

        // Items
        $itemsText = '';
        $items = $order['items'] ?? [];
        $itemCount = count($items);
        $numEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

        if (! empty($items) && is_array($items)) {
            $index = 0;
            foreach ($items as $item) {
                $numIcon = $numEmojis[$index] ?? '▫️';
                $index++;

                if (is_array($item)) {
                    $itemName = htmlspecialchars($item['name'] ?? 'Fashion Product', ENT_QUOTES, 'UTF-8');
                    $qty = max(1, (int) ($item['qty'] ?? 1));
                    $price = (float) ($item['price'] ?? $item['sale_price'] ?? 0);
                    if ($price <= 0 && ! empty($item['total'])) {
                        $price = (float) $item['total'] / $qty;
                    }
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
                    $raw = trim($item);
                    $qty = 1;
                    $size = '';
                    $price = 0;
                    if (preg_match('/\(([A-Za-z0-9\s]+)\)/', $raw, $m)) {
                        $size = ' · Size: <b>'.htmlspecialchars($m[1], ENT_QUOTES, 'UTF-8').'</b>';
                    }
                    if (preg_match('/[xX×](\d+)/', $raw, $m)) {
                        $qty = max(1, (int) $m[1]);
                    }
                    if (preg_match('/\$([0-9.]+)/', $raw, $m)) {
                        $price = (float) $m[1];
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

        $payLower = strtolower($payment);
        $payIcon = (str_contains($payLower, 'bakong') || str_contains($payLower, 'khqr')) ? '🇰🇭' : '💵';
        $statusIcon = (str_contains(strtolower($status), 'paid') || str_contains($payLower, 'bakong') || str_contains($payLower, 'khqr')) ? '✅' : '⏳';
        $totalItems = array_sum(array_map(fn ($it) => is_array($it) ? (int) ($it['qty'] ?? 1) : 1, $items));
        $itemHdr = $totalItems > 0 ? " ({$totalItems} ITEM".($totalItems > 1 ? 'S' : '').')' : '';

        // Build the message — $mapSection is either a full line or empty string (never a bare "\n")
        return "✨━━━━━━━━━━━━━━━━━━━━━━━━━━✨\n"
             ."🛍️ <b>FASHION STORE — OFFICIAL RECEIPT</b>\n"
             ."✨━━━━━━━━━━━━━━━━━━━━━━━━━━✨\n\n"
             ."📦 <b>Order ID:</b> <code>#{$orderId}</code>\n"
             ."📅 <b>Date:</b> {$date}\n"
             ."👤 <b>Customer:</b> {$name}\n"
             ."📞 <b>Phone:</b> <code>{$phone}</code>\n"
             ."📍 <b>Delivery Address:</b> {$cleanAddress}\n"
             .($mapSection !== '' ? $mapSection : '')  // FIX: no bare "\n" when empty
             ."\n━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
             ."🛒 <b>PURCHASED PRODUCTS{$itemHdr}:</b>\n"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n"
             ."{$itemsText}"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
             ."💳 <b>PAYMENT & ORDER SUMMARY:</b>\n"
             ."━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
             ."💵 <b>Items Subtotal:</b> <b>{$formattedUsd} USD</b>\n"
             ."🚚 <b>Shipping:</b> <b>FREE (Express Delivery ⚡)</b>\n"
             ."💰 <b>TOTAL PAID:</b> <b>{$formattedUsd} USD</b>\n"
             ."🇰🇭 <b>In Riel:</b> <b>{$formattedKhr}</b>\n"
             ."{$payIcon} <b>Payment Method:</b> <b>{$payment}</b>\n"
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
     * Resolve chat ID — ALWAYS from config only.
     * Never calls getUpdates (that was draining the bot's message queue
     * and could trigger unexpected bot responses including "." echoes).
     */
    protected function resolveChatId(): ?string
    {
        $id = trim($this->chatId);
        if ($id !== '') {
            return $id;
        }

        // chatId is not configured — log and bail
        // NOTE: getUpdates has been intentionally removed to prevent the bot
        // from accidentally consuming pending "." or empty messages from users
        // who typed something to the bot, which then got forwarded as a notification.
        Log::error('Telegram: TELEGRAM_CHAT_ID is not configured. Set it in the deployment environment to enable notifications.');

        return null;
    }
}
