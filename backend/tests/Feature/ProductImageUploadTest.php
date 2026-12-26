<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductImageUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
    }

    public function test_shop_admin_can_upload_bmp_image_with_server_detected_extension(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('shop_admin');
        Sanctum::actingAs($admin);

        $temporaryImage = UploadedFile::fake()->createWithContent(
            'product.bmp',
            'BM'.pack('VvvV', 58, 0, 0, 54)
                .pack('V3v2V6', 40, 1, 1, 1, 24, 0, 4, 2835, 2835, 0, 0)
                ."\0\0\xff\0",
        );
        $image = new UploadedFile($temporaryImage->getPathname(), 'product.bin', null, UPLOAD_ERR_OK, true);
        $response = $this->post('/api/v1/admin/upload', ['image' => $image], [
            'Accept' => 'application/json',
        ]);

        $response->assertOk()
            ->assertJsonPath('message', 'Image uploaded successfully.');

        $filename = basename((string) parse_url($response->json('url'), PHP_URL_PATH));
        $publicImagePath = public_path('uploads/'.$filename);
        $storedImagePath = storage_path('app/public/uploads/'.$filename);

        try {
            $this->assertStringEndsWith('.bmp', $filename);
            $this->assertFileExists($publicImagePath);
            $this->assertFileExists($storedImagePath);
        } finally {
            File::delete([$publicImagePath, $storedImagePath]);
        }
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
    }
}
