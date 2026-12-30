<?php

namespace App\Tests\Controller;

use App\Tests\CustomCase;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Component\HttpFoundation\JsonResponse;

/**
 * Class UploadControllerTest
 *
 * Test media upload component
 *
 * @package App\Tests\Controller
 */
class UploadControllerTest extends CustomCase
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
     * Test retrieving upload policy configuration
     *
     * @return void
     */
    public function testGetUploadPolicy(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // GET request to the API endpoint
        $this->client->request('GET', '/api/upload/config/policy');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame(200, $responseData['code']);
        $this->assertEquals('success', $responseData['status']);
        $this->assertSame($responseData['policy']['FILE_UPLOAD_STATUS'], $_ENV['FILE_UPLOAD_STATUS']);
        $this->assertSame($responseData['policy']['MAX_FILES_COUNT'], $_ENV['MAX_FILES_COUNT']);
        $this->assertSame($responseData['policy']['MAX_FILES_SIZE'], $_ENV['MAX_FILES_SIZE']);
        $this->assertSame($responseData['policy']['MAX_GALLERY_NAME_LENGTH'], $_ENV['MAX_GALLERY_NAME_LENGTH']);
        $this->assertSame($responseData['policy']['ALLOWED_FILE_EXTENSIONS'], json_decode($_ENV['ALLOWED_FILE_EXTENSIONS'], true));
    }

    /**
     * Test retrieving upload policy configuration without authentication
     *
     * @return void
     */
    public function testGetUploadPolicyNonAuth(): void
    {
        // GET request to the API endpoint
        $this->client->request('GET', '/api/upload/config/policy');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
        $this->assertSame(401, $responseData['code']);
        $this->assertEquals('JWT Token not found', $responseData['message']);
    }

    /**
     * Test file upload with an empty gallery name
     *
     * @return void
     */
    public function testFileUploadEmptyGalleryName(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // make request to the endpoint
        $this->client->request(
            'POST',
            '/api/upload',
        );

        // get response
        $response = $this->client->getResponse();
        $responseData = json_decode($response->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_BAD_REQUEST);
        $this->assertSame(400, $responseData['code']);
        $this->assertSame('error', $responseData['status']);
        $this->assertSame('your gallery name is empty', $responseData['message']);
    }

    /**
     * Test file upload with a long gallery name
     *
     * @return void
     */
    public function testFileUploadLongGalleryName(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // make request to the endpoint
        $this->client->request(
            'POST',
            '/api/upload',
            ['gallery_name' => 'ofkoewfkwofkwofofkfowkfowekfowkfowfkofkewofkewofkwofkfowkfokfoewf'], // gallery name
        );

        // get response
        $response = $this->client->getResponse();
        $responseData = json_decode($response->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_BAD_REQUEST);
        $this->assertSame(400, $responseData['code']);
        $this->assertSame('error', $responseData['status']);
        $this->assertSame('maximal gallery name length is ' . $_ENV['MAX_GALLERY_NAME_LENGTH'], $responseData['message']);
    }

    /**
     * Test file upload with empty files
     *
     * @return void
     */
    public function testFileUploadEmptyFiles(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // make request to the endpoint
        $this->client->request(
            'POST',
            '/api/upload',
            ['gallery_name' => 'test_gallery'], // gallery name
        );

        // get response
        $response = $this->client->getResponse();
        $responseData = json_decode($response->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_BAD_REQUEST);
        $this->assertSame(400, $responseData['code']);
        $this->assertSame('error', $responseData['status']);
        $this->assertSame('your files input is empty', $responseData['message']);
    }

    /**
     * Test successful file upload
     *
     * @return void
     */
    public function testFileUploadSuccess(): void
    {
        // simulate user authentication
        $this->simulateUserAuthentication($this->client);

        // prepare files for upload
        $files = [
            $this->createFakeUploadedFile('test1.png', 'image/png'),
            $this->createFakeUploadedFile('test2.jpg', 'image/jpg')
        ];

        // make request to the endpoint
        $this->client->request(
            'POST',
            '/api/upload',
            ['gallery_name' => 'test_gallery'], // gallery name
            ['files' => $files] // files to upload
        );

        // get response
        $response = $this->client->getResponse();
        $responseData = json_decode($response->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame(200, $responseData['code']);
        $this->assertSame('success', $responseData['status']);
        $this->assertSame('files uploaded successfully', $responseData['message']);
    }

    /**
     * Test upload to gallery with special characters and file with uppercase extension
     *
     * @return void
     */
    public function testFileUploadSpecialCharacters(): void
    {
        $this->ensureTestUser();
        $this->loginAndGetToken($this->client);
        $galleryName = "Šumava & <Tom's>";

        // upload file
        $this->client->request(
            'POST',
            '/api/upload',
            ['gallery_name' => $galleryName],
            ['files' => [$this->createFakeUploadedFile('IMG_0001.JPG', 'image/jpeg')]]
        );
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);

        // open gallery by the same name
        $this->client->request('GET', '/api/gallery/data', ['gallery_name' => $galleryName]);
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
        $this->assertSame('IMG_0001', $responseData['gallery_data'][0]['name']);

        // gallery list must contain original name
        $this->client->request('GET', '/api/gallery/list');
        $responseData = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertContains($galleryName, array_column($responseData['gallery_list'], 'name'));
    }

    /**
     * Test upload of file with the longest possible name
     *
     * @return void
     */
    public function testFileUploadLongName(): void
    {
        $this->simulateUserAuthentication($this->client);

        // upload file
        $this->client->request(
            'POST',
            '/api/upload',
            ['gallery_name' => 'test-gallery'],
            ['files' => [$this->createFakeUploadedFile(str_repeat('ř', 125) . '.jpg', 'image/jpeg')]]
        );

        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_OK);
    }

    /**
     * Test file upload without authentication
     *
     * @return void
     */
    public function testUploadNonAuth(): void
    {
        // GET request to the API endpoint
        $this->client->request('POST', '/api/upload');

        // decoding the content of the JsonResponse
        $responseData = json_decode($this->client->getResponse()->getContent(), true);

        // check response
        $this->assertResponseStatusCodeSame(JsonResponse::HTTP_UNAUTHORIZED);
        $this->assertEquals(401, $responseData['code']);
        $this->assertEquals('JWT Token not found', $responseData['message']);
    }
}
