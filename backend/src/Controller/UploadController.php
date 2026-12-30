<?php

namespace App\Controller;

use getID3;
use Exception;
use App\Manager\LogManager;
use OpenApi\Attributes\Tag;
use App\Manager\UserManager;
use App\Manager\ErrorManager;
use OpenApi\Attributes\Items;
use OpenApi\Attributes\Schema;
use App\Manager\StorageManager;
use OpenApi\Attributes\Response;
use OpenApi\Attributes\Property;
use OpenApi\Attributes\MediaType;
use OpenApi\Attributes\RequestBody;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;

/**
 * Class UploadController
 *
 * Media upload controller api
 *
 * @package App\Controller
 */
class UploadController extends AbstractController
{
    private LogManager $logManager;
    private UserManager $userManager;
    private ErrorManager $errorManager;
    private StorageManager $storageManager;
    private EntityManagerInterface $entityManager;

    public function __construct(
        LogManager $logManager,
        UserManager $userManager,
        ErrorManager $errorManager,
        StorageManager $storageManager,
        EntityManagerInterface $entityManager
    ) {
        $this->logManager = $logManager;
        $this->userManager = $userManager;
        $this->errorManager = $errorManager;
        $this->entityManager = $entityManager;
        $this->storageManager = $storageManager;
    }

    /**
     * Get upload policy config
     *
     * Return upload policy config from env config
     *
     * @return JsonResponse
     */
    #[Tag(name: "Upload")]
    #[Response(response: 200, description: 'Get upload policy config')]
    #[Route('/api/upload/config/policy', methods: ['GET'], name: 'api_file_upload_policy')]
    public function getUploadConfigPolicy(): JsonResponse
    {
        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'policy' => [
                'FILE_UPLOAD_STATUS' => $_ENV['FILE_UPLOAD_STATUS'],
                'MAX_FILES_COUNT' => $_ENV['MAX_FILES_COUNT'],
                'MAX_FILES_SIZE' => $_ENV['MAX_FILES_SIZE'],
                'MAX_GALLERY_NAME_LENGTH' => $_ENV['MAX_GALLERY_NAME_LENGTH'],
                'ALLOWED_FILE_EXTENSIONS' => json_decode($_ENV['ALLOWED_FILE_EXTENSIONS'], true)
            ]
        ], JsonResponse::HTTP_OK);
    }

    /**
     * File upload endpoint
     *
     * Upload files function for upload singe or multiple media(image/video) to gallery
     *
     * @param Request $request The current request object
     * @param Security $security The security component for user authentication
     *
     * @return JsonResponse
     */
    #[Tag(name: "Upload")]
    #[RequestBody(
        content: [
            new MediaType(
                mediaType: "multipart/form-data",
                schema: new Schema(properties: [
                    new Property(
                        property: "gallery_name",
                        type: "string",
                        description: "Media gallery name",
                    ),
                    new Property(
                        property: "files[]",
                        type: "array",
                        description: "Files to upload",
                        items: new Items(type: "string", format: "binary")
                    )
                ])
            )
        ]
    )]
    #[Response(response: 200, description: 'File upload success message')]
    #[Response(response: 400, description: 'Bad data request error')]
    #[Response(response: 403, description: 'File upload is disabled by server admin')]
    #[Response(response: 500, description: 'Internal upload error')]
    #[Route('/api/upload', methods: ['POST'], name: 'api_file_upload')]
    public function fileUpload(Request $request, Security $security): JsonResponse
    {
        // check if upload is enabled
        if ($_ENV['FILE_UPLOAD_STATUS'] != 'true') {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_FORBIDDEN,
                'message' => 'File upload is disabled by server admin'
            ], JsonResponse::HTTP_FORBIDDEN);
        }

        // get files from request (one file can be sent without array)
        $uploadedFiles = $request->files->get('files');
        if ($uploadedFiles instanceof UploadedFile) {
            $uploadedFiles = [$uploadedFiles];
        }

        // get gallery name from request
        $galleryName = $request->request->get('gallery_name');

        // check gallery name set
        if (empty($galleryName)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'your gallery name is empty'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check gallery name lenth
        if (mb_strlen($galleryName) > intval($_ENV['MAX_GALLERY_NAME_LENGTH'])) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'maximal gallery name length is ' . $_ENV['MAX_GALLERY_NAME_LENGTH']
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check file input set
        if ($uploadedFiles == null) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'your files input is empty'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // max files count check
        $total_files = count($uploadedFiles);
        if ($total_files > intval($_ENV['MAX_FILES_COUNT'])) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'maximum number of allowable file uploads (' . $_ENV['MAX_FILES_COUNT'] . ') has been exceeded.'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check if all files were received
        foreach ($uploadedFiles as $file) {
            if (!$file->isValid()) {
                return $this->json([
                    'status' => 'error',
                    'code' => JsonResponse::HTTP_BAD_REQUEST,
                    'message' => 'file ' . $file->getClientOriginalName() . ' was not uploaded: ' . $file->getErrorMessage()
                ], JsonResponse::HTTP_BAD_REQUEST);
            }
        }

        // max files size check
        $maxFileSizeBytes = $_ENV['MAX_FILES_SIZE'] * 1024 * 1024 * 1024; // get GB
        foreach ($uploadedFiles as $file) {
            if ($file->getSize() > $maxFileSizeBytes) {
                return $this->json([
                    'status' => 'error',
                    'code' => JsonResponse::HTTP_BAD_REQUEST,
                    'message' => 'maximum file size (' . $_ENV['MAX_FILES_SIZE'] . ' GB) has been exceeded for file: ' . $file->getClientOriginalName()
                ], JsonResponse::HTTP_BAD_REQUEST);
            }
        }

        // file extensions check
        $allowedFileExtensions = array_map('strtolower', json_decode($_ENV['ALLOWED_FILE_EXTENSIONS'], true));
        foreach ($uploadedFiles as $file) {
            $fileExtension = strtolower($file->getClientOriginalExtension());
            if (!in_array($fileExtension, $allowedFileExtensions)) {
                return $this->json([
                    'status' => 'error',
                    'code' => JsonResponse::HTTP_BAD_REQUEST,
                    'message' => 'file ' . $file->getClientOriginalName() . ' has an invalid extension.'
                ], JsonResponse::HTTP_BAD_REQUEST);
            }
        }

        // store files data
        $this->entityManager->beginTransaction(); // start upload transaction

        // get uploader user data
        $userData = $this->userManager->getUserData($security);

        // tokens of files already saved in storage
        $storedTokens = [];

        // init getID lib
        $getID3 = new getID3();

        try {
            foreach ($uploadedFiles as $file) {
                // get owner ID
                $ownerId = $userData->getID();

                // default video length
                $videoLength = '00:00';

                // get video length (best effort)
                if (str_contains((string) $file->getMimeType(), 'video')) {
                    $fileInfo = $getID3->analyze($file->getPathname());
                    if (!empty($fileInfo['playtime_string'])) {
                        $videoLength = $fileInfo['playtime_string'];
                    }
                }

                // store media entity data
                $token = $this->storageManager->storeMediaEntity([
                    'name' => $file->getClientOriginalName(),
                    'gallery_name' => $galleryName,
                    'type' => $file->getMimeType(),
                    'length' => $videoLength,
                    'owner_id' => $ownerId,
                    'upload_time' => date('d.m.Y H:i:s'),
                ]);

                $storedTokens[] = $token;

                // store media file
                $this->storageManager->storeMediaFile($token, $file, $ownerId);
            }

            $this->entityManager->commit(); // commit transaction
        } catch (Exception $e) {
            $this->entityManager->rollback();

            // delete files without database data
            foreach ($storedTokens as $token) {
                $this->storageManager->deleteMediaFile($userData->getId(), $token);
            }
            $this->errorManager->handleError('error to upload media: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }

        // log action
        $this->logManager->log('uploader', 'user: ' . $userData->getUsername() . ' uploaded new content to gallery: ' . $galleryName);

        // return success message
        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'message' => 'files uploaded successfully'
        ], JsonResponse::HTTP_OK);
    }
}
