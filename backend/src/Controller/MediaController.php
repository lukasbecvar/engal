<?php

namespace App\Controller;

use App\Util\SecurityUtil;
use OpenApi\Attributes\Tag;
use OpenApi\Attributes\Items;
use App\Manager\UserManager;
use OpenApi\Attributes\Schema;
use App\Manager\StorageManager;
use OpenApi\Attributes\Response;
use OpenApi\Attributes\Property;
use OpenApi\Attributes\MediaType;
use OpenApi\Attributes\RequestBody;
use OpenApi\Attributes\Parameter;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;

/**
 * Class MediaController
 *
 * Main media content get controller
 *
 * @package App\Controller
 */
class MediaController extends AbstractController
{
    // encrypted name must fit in the database column
    private const MAX_NAME_LENGTH = 100;

    private UserManager $userManager;
    private SecurityUtil $securityUtil;
    private StorageManager $storageManager;

    public function __construct(
        UserManager $userManager,
        SecurityUtil $securityUtil,
        StorageManager $storageManager
    ) {
        $this->userManager = $userManager;
        $this->securityUtil = $securityUtil;
        $this->storageManager = $storageManager;
    }

    /**
     * Retrieve the content associated with the provided token
     *
     * This method fetches the content file corresponding to the given token, checks its validity,
     * and returns a streamed response with the file content if the token is valid
     * If the token is missing or the associated media is not found, it returns a JSON response
     * with an appropriate error message and status code
     *
     * @param Request $request The current request object
     * @param Security $security The security service
     *
     * @return JsonResponse|StreamedResponse A streamed response with the content file, or a JSON response with an error message
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'The success photo content resource')]
    #[Response(response: 400, description: 'The token parameter not found in requets')]
    #[Response(response: 404, description: 'The media not found error')]
    #[Parameter(name: 'media_token', in: 'query', schema: new Schema(type: 'string'), description: 'Media token', required: true)]
    #[Parameter(name: 'download', in: 'query', schema: new Schema(type: 'boolean'), description: 'Send content as file for download')]
    #[Route('/api/media/content', methods: ['GET'], name: 'api_media_content')]
    public function getContent(Request $request, Security $security): JsonResponse|StreamedResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        // get media token from request
        $mediaToken = $request->query->get('media_token');

        // check if token set
        if (!isset($mediaToken)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'media_token parameter is required'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check if media exists
        $media = $this->storageManager->getMedia($userId, $mediaToken);
        if ($media === null) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_NOT_FOUND,
                'message' => 'media token: ' . $mediaToken . ' not found'
            ], JsonResponse::HTTP_NOT_FOUND);
        }

        // set cache headers, content of token never changes
        $response = new StreamedResponse();
        $response->setCache(['private' => true, 'max_age' => 604800, 'etag' => $mediaToken]);
        if ($response->isNotModified($request)) {
            return $response;
        }

        // open file, only the requested part is read from storage
        $file = $this->storageManager->openMediaFile($media, $request->headers->get('Range'));
        if ($file['range'] !== null) {
            $response->setStatusCode(JsonResponse::HTTP_PARTIAL_CONTENT);
            $response->headers->set('Content-Range', $file['range']);
        }

        // use original file name for download
        $isDownload = $request->query->getBoolean('download');
        $name = $isDownload ? $this->securityUtil->decryptName((string) $media->getName()) : $mediaToken;

        // set content headers
        $response->headers->set('Accept-Ranges', 'bytes');
        $response->headers->set('Content-Length', (string) $file['length']);
        $response->headers->set('Content-Type', $media->getType() ?? 'application/octet-stream');
        $response->headers->set('Content-Disposition', HeaderUtils::makeDisposition(
            $isDownload ? HeaderUtils::DISPOSITION_ATTACHMENT : HeaderUtils::DISPOSITION_INLINE,
            str_replace(['/', '\\'], '_', $name) . '.' . $file['extension'],
            $mediaToken . '.' . $file['extension']
        ));

        // uploaded file must not run scripts, even if it is html or svg
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Content-Security-Policy', "default-src 'none'; sandbox");

        // send file by small parts
        $stream = $file['stream'];
        $response->setCallback(function () use ($stream) {
            while (!$stream->eof()) {
                echo $stream->read(65536);
                flush();
            }
            $stream->close();
        });

        // return streamed response
        return $response;
    }

    /**
     * Retrieve the media information associated with the provided token
     *
     * This method fetches the media information corresponding to the given token and returns a JSON response with the media details
     * If the token is missing or the associated media is not found, it returns a JSON response with an appropriate error message and status code
     *
     * @param Request $request The current request object
     * @param Security $security The security component to get the logged-in user
     *
     * @return JsonResponse A JSON response with the media information or an error message
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'The success media info response')]
    #[Response(response: 400, description: 'The media_token parameter not found in request')]
    #[Response(response: 404, description: 'The media not found error')]
    #[Parameter(name: 'media_token', in: 'query', schema: new Schema(type: 'string'), description: 'Media token', required: true)]
    #[Route('/api/media/info', methods: ['GET'], name: 'api_media_info')]
    public function getMediaInfo(Request $request, Security $security): JsonResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        $mediaToken = $request->query->get('media_token');

        // check if media token is set
        if (!isset($mediaToken)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'media_token parameter is required'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // get media info
        $media = $this->storageManager->getMedia($userId, $mediaToken);

        // check if media exist
        if ($media == null) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_NOT_FOUND,
                'message' => 'media token: ' . $mediaToken . ' not found'
            ], JsonResponse::HTTP_NOT_FOUND);
        }

        $name = $this->securityUtil->decryptName((string) $media->getName());

        // get media info array
        $mediaInfo = [
            'id' => $media->getId(),
            'name' => $name,
            'token' => $media->getToken(),
            'type' => $media->getType(),
            'length' => $media->getLength(),
            'owner_id' => $media->getOwnerId(),
            'upload_time' => $media->getUploadTime(),
            'last_edit_time' => $media->getLastEditTime()
        ];

        // return media info response
        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'media_info' => $mediaInfo
        ], JsonResponse::HTTP_OK);
    }

    /**
     * Return a presigned URL for direct media access (S3/MinIO)
     *
     * @param Request $request The current request object
     * @param Security $security The security component to get the logged-in user
     *
     * @return JsonResponse A JSON response with the media information or an error message
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'Presigned URL for media content')]
    #[Response(response: 400, description: 'Missing media_token parameter')]
    #[Response(response: 404, description: 'Media not found')]
    #[Parameter(name: 'media_token', in: 'query', schema: new Schema(type: 'string'), description: 'Media token', required: true)]
    #[Route('/api/media/presigned', methods: ['GET'], name: 'api_media_presigned')]
    public function getPresignedUrl(Request $request, Security $security): JsonResponse
    {
        $userId = $this->userManager->getUserData($security)->getId();
        $mediaToken = $request->query->get('media_token');

        // check if media token is set
        if (!isset($mediaToken)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'media_token parameter is required'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check if media exist
        $media = $this->storageManager->getMedia($userId, $mediaToken);
        if ($media === null) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_NOT_FOUND,
                'message' => 'media token: ' . $mediaToken . ' not found'
            ], JsonResponse::HTTP_NOT_FOUND);
        }

        // return success response
        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'expires_in' => $this->storageManager->getPresignedTtl(),
            'url' => $this->storageManager->generatePresignedUrl($media)
        ], JsonResponse::HTTP_OK);
    }

    /**
     * Rename media of the logged-in user
     *
     * @param Request $request The current request object
     * @param Security $security The security service
     *
     * @return JsonResponse The JSON response with success or error message
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'The media renamed message')]
    #[Response(response: 400, description: 'Invalid new_name parameter error')]
    #[Response(response: 404, description: 'The media not found error')]
    #[RequestBody(content: [new MediaType(mediaType: 'multipart/form-data', schema: new Schema(properties: [
        new Property(property: 'media_token', type: 'string', description: 'Media token'),
        new Property(property: 'new_name', type: 'string', description: 'New media name')
    ]))])]
    #[Route('/api/media/rename', methods: ['POST'], name: 'api_media_rename')]
    public function renameMedia(Request $request, Security $security): JsonResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        // get data from request
        $token = $request->request->getString('media_token');
        $newName = trim($request->request->getString('new_name'));

        // check new name length
        if ($newName === '' || mb_strlen($newName) > self::MAX_NAME_LENGTH) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'media name must have 1 - ' . self::MAX_NAME_LENGTH . ' characters'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // rename media
        if (!$this->storageManager->renameMedia($userId, $token, $newName)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_NOT_FOUND,
                'message' => 'media not found'
            ], JsonResponse::HTTP_NOT_FOUND);
        }

        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'message' => 'media renamed successfully'
        ], JsonResponse::HTTP_OK);
    }

    /**
     * Delete media of the logged-in user
     *
     * @param Request $request The current request object
     * @param Security $security The security service
     *
     * @return JsonResponse The JSON response with count of deleted media
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'The media deleted message')]
    #[Response(response: 400, description: 'The tokens parameter not found in request')]
    #[Response(response: 404, description: 'The media not found error')]
    #[RequestBody(content: [new MediaType(mediaType: 'multipart/form-data', schema: new Schema(properties: [
        new Property(property: 'tokens[]', type: 'array', items: new Items(type: 'string'), description: 'Media tokens (maximal 100)')
    ]))])]
    #[Route('/api/media/delete', methods: ['POST'], name: 'api_media_delete')]
    public function deleteMedia(Request $request, Security $security): JsonResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        // get media tokens from request
        $tokens = $request->request->all()['tokens'] ?? null;

        // check if tokens are valid
        if (!is_array($tokens) || count($tokens) < 1 || count($tokens) > 100 || array_filter($tokens, 'is_string') !== $tokens) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'tokens parameter must be array with 1 - 100 media tokens'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // delete media
        $deleted = $this->storageManager->deleteMedia($userId, array_values($tokens));
        if ($deleted === 0) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_NOT_FOUND,
                'message' => 'media not found'
            ], JsonResponse::HTTP_NOT_FOUND);
        }

        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'message' => 'media deleted successfully',
            'deleted_count' => $deleted
        ], JsonResponse::HTTP_OK);
    }
}
