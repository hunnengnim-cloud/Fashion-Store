<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileImageUploadTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_upload_a_jpg_avatar(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $avatarPath = null;

        try {
            $response = $this->post('/api/v1/user/avatar', [
                'avatar' => UploadedFile::fake()->image('avatar.jpg'),
            ], [
                'Accept' => 'application/json',
            ]);
            $response->assertOk();
            $avatarPath = $response->json('data.avatar');

            $this->assertStringStartsWith('/avatars/avatar_'.$user->id.'_', $avatarPath);
            $this->assertStringEndsWith('.jpg', $avatarPath);
            $this->assertDatabaseHas('users', [
                'id' => $user->id,
                'avatar' => $avatarPath,
            ]);
            $this->assertFileExists(public_path(ltrim($avatarPath, '/')));
        } finally {
            if ($avatarPath !== null) {
                $storedPath = public_path(ltrim($avatarPath, '/'));
                if (is_file($storedPath)) {
                    unlink($storedPath);
                }
            }
        }
    }

    public function test_authenticated_user_cannot_upload_a_bmp_avatar(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->post('/api/v1/user/avatar', [
            'avatar' => UploadedFile::fake()->image('avatar.bmp'),
        ], [
            'Accept' => 'application/json',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('avatar');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'avatar' => null,
        ]);
    }

    public function test_authenticated_user_cannot_upload_a_jpeg_file_with_the_jpeg_extension(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->post('/api/v1/user/avatar', [
            'avatar' => UploadedFile::fake()->image('avatar.jpeg'),
        ], [
            'Accept' => 'application/json',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors('avatar');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'avatar' => null,
        ]);
    }
}
