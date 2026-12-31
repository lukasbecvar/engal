<?php

namespace App\Tests\Controller;

use App\Tests\CustomCase;
use App\Manager\StorageManager;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Component\HttpFoundation\JsonResponse;

/**
 * Class MediaControllerTest
 *
 * Unit test case for the MediaController class
 *
 * @package App\Tests\Controller
 */
class MediaControllerTest extends CustomCase
{
    /**
     * Instance for making requests
     */
    private KernelBrowser $client;

    private string $mediaToken;

    /**
     * Set up before each test
     *
     * @return void
    */
    protected function setUp(): void
    {
        $this->client = static::createClient();

        // ensure test user exists
        $user = $this->ensureTestUser();

        // create media for tests
        $this->mediaToken = $this->createTestMedia($user);

        parent::setUp();
    }

    /**
     * Test case for when auth_token & media_token parameters are missing
     *
     * @return void
     */
    public function testGetMediaContentEmptyAuthTokenToken(): void
    {
        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/content');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
        $this->assertSame(401, $responseData['code']);
        $this->assertEquals('JWT Token not found', $responseData['message']);
    }

    /**
     * Test case for when media_token parameter is missing
     *
     * @return void
     */
    public function testGetMediaContentEmptyMediaToken(): void
    {
        $token = $this->loginAndGetToken($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/content', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer ' . $token,
        ]);

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_BAD_REQUEST);
        $this->assertSame(400, $responseData['code']);
        $this->assertEquals('media_token parameter is required', $responseData['message']);
    }

    /**
     * Test case for when an incorrect auth_token is provided
     *
     * @return void
     */
    public function testGetMediaContentInvalidAuthToken(): void
    {
        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/content', [
            'media_token' => $this->mediaToken,
        ], [], [
            'HTTP_AUTHORIZATION' => 'Bearer invalid_token'
        ]);

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
        $this->assertSame(401, $responseData['code']);
        $this->assertEquals('Invalid JWT Token', $responseData['message']);
    }

    /**
     * Test case for when media_token is not found
     *
     * @return void
     */
    public function testGetMediaContentNotFound(): void
    {
        $token = $this->loginAndGetToken($this->client);

        $this->client->request('GET', '/api/media/content', [
            'media_token' => 'wrong_token',
        ], [], [
            'HTTP_AUTHORIZATION' => 'Bearer ' . $token,
        ]);

        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);
        $this->assertSame(404, $responseData['code']);
        $this->assertEquals('media token: wrong_token not found', $responseData['message']);
    }

    /**
     * Test case for successful retrieval of media content
     *
     * @return void
     */
    public function testGetMediaContentSuccess(): void
    {
        $token = $this->loginAndGetToken($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/content', [
            'media_token' => $this->mediaToken,
        ]);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
    }

    /**
     * Test get part of media content
     *
     * @return void
     */
    public function testGetMediaContentRange(): void
    {
        $this->loginAndGetToken($this->client);

        // get first bytes (png signature)
        $this->client->request('GET', '/api/media/content', ['media_token' => $this->mediaToken], [], ['HTTP_RANGE' => 'bytes=0-7']);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_PARTIAL_CONTENT);
        $this->assertResponseHeaderSame('Content-Length', '8');
        $this->assertStringStartsWith('bytes 0-7/', (string) $this->client->getResponse()->headers->get('Content-Range'));
        $this->assertSame("\x89PNG\r\n\x1a\n", $this->client->getInternalResponse()->getContent());

        // private content must not be stored by proxies
        $this->assertTrue($this->client->getResponse()->headers->hasCacheControlDirective('private'));

        // range out of file
        $this->client->request('GET', '/api/media/content', ['media_token' => $this->mediaToken], [], ['HTTP_RANGE' => 'bytes=999999-']);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_REQUESTED_RANGE_NOT_SATISFIABLE);
    }

    /**
     * Test download of media with original file name
     *
     * @return void
     */
    public function testDownloadMediaContent(): void
    {
        $this->loginAndGetToken($this->client);
        $this->client->request('GET', '/api/media/content', ['media_token' => $this->mediaToken, 'download' => '1']);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $disposition = (string) $this->client->getResponse()->headers->get('Content-Disposition');
        $this->assertStringStartsWith('attachment;', $disposition);
        $this->assertStringEndsWith("filename*=utf-8''test.png", $disposition);
    }

    /**
     * Test that media of another user is not accessible
     *
     * @return void
     */
    public function testGetMediaOfAnotherUser(): void
    {
        // create user without media
        $username = 'other_' . bin2hex(random_bytes(4));
        $this->client->request('POST', '/api/register', ['username' => $username, 'password' => 'other-password']);
        $this->client->jsonRequest('POST', '/api/login', ['username' => $username, 'password' => 'other-password']);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);

        foreach (['/api/media/content?media_token=', '/api/media/info?media_token=', '/api/media/presigned?media_token=', '/api/thumbnail?token='] as $path) {
            $this->client->request('GET', $path . $this->mediaToken);
            $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);
        }
    }

    /**
     * Test get presigned url
     *
     * @return void
     */
    public function testGetPresignedUrl(): void
    {
        $this->loginAndGetToken($this->client);
        $this->client->request('GET', '/api/media/presigned', ['media_token' => $this->mediaToken]);
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame(300, $responseData['expires_in']);
        $this->assertStringContainsString('X-Amz-Expires=300', $responseData['url']);
    }

    /**
     * Test case for when media_token parameter is missing
     *
     * @return void
     */
    public function testGetMediaInfoEmptyToken(): void
    {
        $this->simulateUserAuthentication($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/info');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_BAD_REQUEST);
        $this->assertSame(400, $responseData['code']);
        $this->assertEquals('media_token parameter is required', $responseData['message']);
    }

    /**
     * Test case for when media_token is not found
     *
     * @return void
     */
    public function testGetMediaInfoWrongToken(): void
    {
        $this->simulateUserAuthentication($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/info', [
            'media_token' => 'wrong_token'
        ]);

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);
        $this->assertSame(404, $responseData['code']);
        $this->assertEquals('media token: wrong_token not found', $responseData['message']);
    }

    /**
     * Test case for successful retrieval of media info
     *
     * @return void
     */
    public function testGetMediaInfoSuccess(): void
    {
        $this->simulateUserAuthentication($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/info', [
            'media_token' => $this->mediaToken
        ]);

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame(200, $responseData['code']);
        $this->assertIsArray($responseData['media_info']);
    }

    /**
     * Test case for when user is not authenticated
     *
     * @return void
     */
    public function testGetMediaInfoNonAuth(): void
    {
        // GET request to the API endpoint
        $this->client->request('GET', '/api/media/info');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
        $this->assertSame(401, $responseData['code']);
        $this->assertEquals('JWT Token not found', $responseData['message']);
    }

    /**
     * Test delete media with invalid tokens parameter
     *
     * @return void
     */
    public function testDeleteMediaInvalidTokens(): void
    {
        $this->loginAndGetToken($this->client);

        foreach ([[], ['tokens' => 'text'], ['tokens' => [['nested']]], ['tokens' => array_fill(0, 101, 'token')]] as $parameters) {
            $this->client->request('POST', '/api/media/delete', $parameters);
            $this->assertResponseStatusCodeSame(JsonResponse::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Test rename media
     *
     * @return void
     */
    public function testRenameMedia(): void
    {
        $this->loginAndGetToken($this->client);

        // check errors
        $cases = [
            [$this->mediaToken, ' ', JsonResponse::HTTP_BAD_REQUEST],
            [$this->mediaToken, str_repeat('a', 101), JsonResponse::HTTP_BAD_REQUEST],
            ['unknown', 'new name', JsonResponse::HTTP_NOT_FOUND]
        ];
        foreach ($cases as [$token, $newName, $code]) {
            $this->client->request('POST', '/api/media/rename', ['media_token' => $token, 'new_name' => $newName]);
            $this->assertResponseStatusCodeSame($code);
        }

        // rename media (the longest name with 4 byte characters)
        $newName = str_repeat('😀', 100);
        $this->client->request('POST', '/api/media/rename', ['media_token' => $this->mediaToken, 'new_name' => " $newName "]);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->client->request('GET', '/api/media/info', ['media_token' => $this->mediaToken]);
        $this->assertStringContainsString($newName, json_encode(
            json_decode($this->client->getResponse()->getContent(), true),
            JSON_UNESCAPED_UNICODE
        ));
    }

    /**
     * Test that media of another user can not be renamed
     *
     * @return void
     */
    public function testRenameMediaOfAnotherUser(): void
    {
        $username = 'other_' . bin2hex(random_bytes(4));
        $this->client->request('POST', '/api/register', ['username' => $username, 'password' => 'other-password']);
        $this->client->jsonRequest('POST', '/api/login', ['username' => $username, 'password' => 'other-password']);
        $this->client->request('POST', '/api/media/rename', ['media_token' => $this->mediaToken, 'new_name' => 'stolen']);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);
    }

    /**
     * Test that media of another user can not be deleted
     *
     * @return void
     */
    public function testDeleteMediaOfAnotherUser(): void
    {
        // try to delete media as another user
        $username = 'other_' . bin2hex(random_bytes(4));
        $this->client->request('POST', '/api/register', ['username' => $username, 'password' => 'other-password']);
        $this->client->jsonRequest('POST', '/api/login', ['username' => $username, 'password' => 'other-password']);
        $this->client->request('POST', '/api/media/delete', ['tokens' => [$this->mediaToken]]);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);

        // media is still available for owner
        $this->loginAndGetToken($this->client);
        $this->client->request('GET', '/api/media/content', ['media_token' => $this->mediaToken]);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
    }

    /**
     * Test delete media success
     *
     * @return void
     */
    public function testDeleteMedia(): void
    {
        $this->loginAndGetToken($this->client);
        $userId = $this->ensureTestUser()->getId();

        // create thumbnail
        $this->client->request('GET', '/api/thumbnail', ['token' => $this->mediaToken]);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);

        // delete media
        $this->client->request('POST', '/api/media/delete', ['tokens' => [$this->mediaToken, 'unknown']]);
        $responseData = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame(1, $responseData['deleted_count']);

        // check if data and files are deleted
        $this->client->request('GET', '/api/media/info', ['media_token' => $this->mediaToken]);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);
        $storageManager = self::getContainer()->get(StorageManager::class);
        $this->assertFalse($storageManager->isMediaFileExist($userId, $this->mediaToken));
        $this->assertFalse($storageManager->isThumbnailExist($userId, $this->mediaToken));
    }
}
