<?php

namespace Tests\Feature;

use App\Models\UploadedImage;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ProductImageUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
    }

    #[DataProvider('supportedImageFormats')]
    public function test_shop_admin_can_upload_each_supported_image_format(string $extension, string $mimeType): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        $imageContents = $this->createImageContents($extension);
        $image = UploadedFile::fake()->createWithContent('product.'.$extension, $imageContents);
        $response = $this->post('/api/v1/admin/upload', ['image' => $image], [
            'Accept' => 'application/json',
        ]);

        $response->assertOk()
            ->assertJsonPath('message', 'Image uploaded successfully.');

        $filename = basename((string) parse_url($response->json('url'), PHP_URL_PATH));
        $this->assertStringEndsWith('.'.$extension, $filename);
        $uploadedImage = UploadedImage::query()->where('filename', $filename)->firstOrFail();
        $this->assertModelExists($uploadedImage);
        $this->assertSame($imageContents, base64_decode($uploadedImage->image_data, true));

        $this->get($response->json('url'))
            ->assertOk()
            ->assertHeader('Content-Type', $mimeType);
    }

    public static function supportedImageFormats(): array
    {
        return [
            'jpg' => ['jpg', 'image/jpeg'],
            'png' => ['png', 'image/png'],
            'webp' => ['webp', 'image/webp'],
            'avif' => ['avif', 'image/avif'],
        ];
    }

    private function createImageContents(string $extension): string
    {
        $image = imagecreatetruecolor(1, 1);
        $encoders = [
            'jpg' => 'imagejpeg',
            'png' => 'imagepng',
            'webp' => 'imagewebp',
            'avif' => 'imageavif',
        ];

        ob_start();
        $encoders[$extension]($image);
        $contents = ob_get_clean();
        imagedestroy($image);

        $this->assertIsString($contents);

        return $contents;
    }

    public function test_shop_admin_cannot_upload_bmp_image(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        $image = UploadedFile::fake()->image('product.bmp');
        $response = $this->post('/api/v1/admin/upload', ['image' => $image], [
            'Accept' => 'application/json',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('image');

        $this->assertDatabaseCount('uploaded_images', 0);
    }

    public function test_shop_admin_cannot_upload_a_jpeg_file_with_the_jpeg_extension(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        $image = UploadedFile::fake()->createWithContent('product.jpeg', $this->createImageContents('jpg'));
        $response = $this->post('/api/v1/admin/upload', ['image' => $image], [
            'Accept' => 'application/json',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('image');

        $this->assertDatabaseCount('uploaded_images', 0);
    }

    public function test_shop_admin_cannot_upload_non_image_files(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        $response = $this->post('/api/v1/admin/upload', [
            'image' => UploadedFile::fake()->createWithContent('notes.txt', 'not an image'),
        ], [
            'Accept' => 'application/json',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('image')
            ->assertJsonPath('errors.image.0', trans('validation.image', ['attribute' => 'image']));

        $this->assertDatabaseCount('uploaded_images', 0);
    }
}
