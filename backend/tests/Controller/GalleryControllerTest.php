<?php

namespace App\Tests\Controller;

use App\Entity\User;
use App\Tests\CustomCase;
use App\Repository\MediaRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Component\HttpFoundation\JsonResponse;

/**
 * Class GalleryControllerTest
 *
 * Test get gallery list
 *
 * @package App\Tests\Controller
 */
class GalleryControllerTest extends CustomCase
{
    /**
     * Instance for making requests
     */
    private KernelBrowser $client;

    /**
     * Set up before each test
     *
     * @return void
    */
    protected function setUp(): void
    {
        $this->client = static::createClient();
        parent::setUp();
    }

    /**
     * Test retrieving the list of galleries with authentication
     *
     * @return void
     */
    public function testGetGalleryList(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/gallery/list');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame(200, $responseData['code']);
        $this->assertEquals('success', $responseData['status']);
        $this->assertIsArray($responseData['gallery_list']);
    }

    /**
     * Test retrieving the list of galleries without authentication
     *
     * @return void
     */
    public function testGetGalleryListNonAuth(): void
    {
        // GET request to the API endpoint
        $this->client->request('GET', '/api/gallery/list');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
        $this->assertSame(401, $responseData['code']);
        $this->assertEquals('JWT Token not found', $responseData['message']);
    }

    /**
     * Test for retrieving gallery data with empty name
     *
     * @return void
     */
    public function testGetGalleryDataEmptyName(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/gallery/data');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_BAD_REQUEST);
        $this->assertSame(400, $responseData['code']);
        $this->assertEquals('gallery_name parameters is required', $responseData['message']);
    }

    /**
     * Test for retrieving gallery data with non-existing gallery name
     *
     * @return void
     */
    public function testGetGalleryDataNotFound(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/gallery/data', [
            'gallery_name' => 'asdfwfwfew_fwfewfwf'
        ]);

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);
        $this->assertSame(404, $responseData['code']);
        $this->assertEquals('gallery: asdfwfwfew_fwfewfwf not found in database', $responseData['message']);
    }

    /**
     * Test for retrieving gallery data with existing gallery name
     *
     * @return void
     */
    public function testGetGalleryDataSuccess(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // ensure gallery exists for authenticated user
        $user = $this->ensureTestUser();
        $this->createTestMedia($user);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/gallery/data', [
            'gallery_name' => 'testing gallery'
        ]);

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame(200, $responseData['code']);
        $this->assertIsArray($responseData['gallery_data']);
    }

    /**
     * Test for retrieving gallery data without authentication
     *
     * @return void
     */
    public function testGetGalleryDataNonAuth(): void
    {
        // GET request to the API endpoint
        $this->client->request('GET', '/api/gallery/data');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
        $this->assertSame(401, $responseData['code']);
        $this->assertEquals('JWT Token not found', $responseData['message']);
    }

    /**
     * Test get media from all galleries
     *
     * @return void
     */
    public function testGetAllMedia(): void
    {
        // create media of logged user and another user
        $token = $this->createTestMedia($this->ensureTestUser());
        $anotherUser = $this->createMock(User::class);
        $anotherUser->method('getId')->willReturn(999999);
        $anotherToken = $this->createTestMedia($anotherUser);

        // get all media
        $this->loginAndGetToken($this->client);
        $this->client->request('GET', '/api/gallery/all');
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $galleries = array_column($responseData['gallery_data'], 'galleryName', 'token');
        $this->assertSame('testing gallery', $galleries[$token]);
        $this->assertArrayNotHasKey($anotherToken, $galleries);
    }

    /**
     * Test get media from all galleries without login
     *
     * @return void
     */
    public function testGetAllMediaNonAuth(): void
    {
        $this->client->request('GET', '/api/gallery/all');
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
    }

    /**
     * Test rename gallery
     *
     * @return void
     */
    public function testRenameGallery(): void
    {
        // create gallery with random name
        $user = $this->ensureTestUser();
        $token = $this->createTestMedia($user);
        $name = 'rename ' . bin2hex(random_bytes(4));
        $repository = self::getContainer()->get(MediaRepository::class);
        $media = $repository->findOneBy(['token' => $token]);
        $media->setGalleryName($name); // not encrypted name from old version
        self::getContainer()->get(EntityManagerInterface::class)->flush();
        $this->createTestMedia($user);
        $this->loginAndGetToken($this->client);

        // check errors
        $cases = [
            [$name, ' ', JsonResponse::HTTP_BAD_REQUEST],
            [$name, str_repeat('a', $_ENV['MAX_GALLERY_NAME_LENGTH'] + 1), JsonResponse::HTTP_BAD_REQUEST],
            ['unknown gallery', 'new name', JsonResponse::HTTP_NOT_FOUND],
            [$name, 'testing gallery', JsonResponse::HTTP_CONFLICT]
        ];
        foreach ($cases as [$galleryName, $newName, $code]) {
            $this->client->request('POST', '/api/gallery/rename', ['gallery_name' => $galleryName, 'new_name' => $newName]);
            $this->assertResponseStatusCodeSame($code);
        }

        // rename gallery
        $this->client->request('POST', '/api/gallery/rename', ['gallery_name' => $name, 'new_name' => $name . ' & co']);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->client->request('GET', '/api/gallery/data', ['gallery_name' => $name]);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_NOT_FOUND);
        $this->client->request('GET', '/api/gallery/data', ['gallery_name' => $name . ' & co']);
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
    }
}
