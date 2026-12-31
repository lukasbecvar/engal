<?php

namespace App\Controller;

use OpenApi\Attributes\Tag;
use App\Manager\UserManager;
use OpenApi\Attributes\Schema;
use OpenApi\Attributes\Response;
use OpenApi\Attributes\Property;
use OpenApi\Attributes\MediaType;
use OpenApi\Attributes\RequestBody;
use OpenApi\Attributes\Parameter;
use App\Repository\MediaRepository;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;

/**
 * Class GalleryController
 *
 * GalleryController: get gallery data info and rename gallery
 *
 * @package App\Controller
 */
class GalleryController extends AbstractController
{
    private UserManager $userManager;
    private MediaRepository $mediaRepository;

    public function __construct(UserManager $userManager, MediaRepository $mediaRepository)
    {
        $this->userManager = $userManager;
        $this->mediaRepository = $mediaRepository;
    }

    /**
     * Retrieves the gallery list for the logged-in user
     *
     * Return gallery list from database by user ID from provided JWT auth token
     *
     * @param Security $security The security component for user authentication
     *
     * @return JsonResponse The JSON response containing the gallery list
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'Gallery list by user')]
    #[Response(response: 500, description: 'Gallery list get error')]
    #[Route('/api/gallery/list', methods: ['GET'], name: 'gallery_list')]
    public function getGalleryList(Security $security): JsonResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        // get gallery list array
        $galleryList = $this->mediaRepository->findGalleriesByUserId($userId);

        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'gallery_list' => $galleryList
        ], JsonResponse::HTTP_OK);
    }

    /**
     * Retrieves a list of content by gallery name
     *
     * Return gallery data from gallery_name in request parameter but only if logged user have permission to view data
     *
     * @param Security $security The security context
     * @param Request $request The request object
     *
     * @return JsonResponse JSON response containing the gallery data or an error message
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'Get list of content by gallery name')]
    #[Response(response: 400, description: 'Unknown gallery_name parameter error')]
    #[Response(response: 404, description: 'Gallery not found in database error')]
    #[Parameter(name: 'gallery_name', in: 'query', schema: new Schema(type: 'string'), description: 'Database gallery name')]
    #[Route('/api/gallery/data', methods: ['GET'], name: 'gallery_data')]
    public function galleryData(Security $security, Request $request): JsonResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        // get gallery name from request data
        $galleryName = $request->query->get('gallery_name');

        // check if gallery name given
        if (!isset($galleryName)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'gallery_name parameters is required'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check if gallery exist
        if (!$this->mediaRepository->isGalleryExists($userId, $galleryName)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_NOT_FOUND,
                'message' => 'gallery: ' . $galleryName . ' not found in database'
            ], JsonResponse::HTTP_NOT_FOUND);
        }

        // get gallery content
        $gallery_content = $this->mediaRepository->findGalleryMedia($userId, $galleryName);

        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'gallery_data' => $gallery_content
        ], JsonResponse::HTTP_OK);
    }

    /**
     * Retrieves media from all galleries of the logged-in user
     *
     * @param Security $security The security context
     *
     * @return JsonResponse JSON response containing the media list
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'Get list of media from all galleries')]
    #[Route('/api/gallery/all', methods: ['GET'], name: 'gallery_all')]
    public function getAllMedia(Security $security): JsonResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'gallery_data' => $this->mediaRepository->findGalleryMedia($userId)
        ], JsonResponse::HTTP_OK);
    }

    /**
     * Rename gallery of the logged-in user
     *
     * @param Security $security The security context
     * @param Request $request The request object
     *
     * @return JsonResponse JSON response with success or error message
     */
    #[Tag(name: "Resources")]
    #[Response(response: 200, description: 'The gallery renamed message')]
    #[Response(response: 400, description: 'Invalid gallery_name or new_name parameter error')]
    #[Response(response: 404, description: 'Gallery not found in database error')]
    #[Response(response: 409, description: 'Gallery with the new name already exists error')]
    #[RequestBody(content: [new MediaType(mediaType: 'multipart/form-data', schema: new Schema(properties: [
        new Property(property: 'gallery_name', type: 'string', description: 'Current gallery name'),
        new Property(property: 'new_name', type: 'string', description: 'New gallery name')
    ]))])]
    #[Route('/api/gallery/rename', methods: ['POST'], name: 'gallery_rename')]
    public function renameGallery(Security $security, Request $request): JsonResponse
    {
        // get logged user ID
        $userId = $this->userManager->getUserData($security)->getId();

        // get names from request data
        $galleryName = $request->request->getString('gallery_name');
        $newName = trim($request->request->getString('new_name'));

        // check new name length
        if ($newName === '' || mb_strlen($newName) > intval($_ENV['MAX_GALLERY_NAME_LENGTH'])) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'gallery name must have 1 - ' . $_ENV['MAX_GALLERY_NAME_LENGTH'] . ' characters'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check if gallery exist
        if (!$this->mediaRepository->isGalleryExists($userId, $galleryName)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_NOT_FOUND,
                'message' => 'gallery: ' . $galleryName . ' not found in database'
            ], JsonResponse::HTTP_NOT_FOUND);
        }

        // check if new name is not used
        if ($newName !== $galleryName && $this->mediaRepository->isGalleryExists($userId, $newName)) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_CONFLICT,
                'message' => 'gallery: ' . $newName . ' already exists'
            ], JsonResponse::HTTP_CONFLICT);
        }

        // rename gallery
        $this->mediaRepository->renameGallery($userId, $galleryName, $newName);

        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'message' => 'gallery renamed successfully'
        ], JsonResponse::HTTP_OK);
    }
}
