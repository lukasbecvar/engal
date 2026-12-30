<?php

namespace App\Controller;

use OpenApi\Attributes\Tag;
use App\Manager\UserManager;
use OpenApi\Attributes\Response;
use App\Repository\MediaRepository;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;

/**
 * Class UserStatusController
 *
 * Controller handling user information
 *
 * @package App\Controller\User
 */
class UserStatusController extends AbstractController
{
    private UserManager $userManager;

    public function __construct(UserManager $userManager)
    {
        $this->userManager = $userManager;
    }

    /**
     * Retrieves user status data
     *
     * This endpoint retrieves user status data and returns it in JSON format
     *
     * @param MediaRepository $mediaRepository The media repository
     * @param Security $security The security service
     *
     * @return JsonResponse The JSON response containing user status data
     */
    #[Tag(name: "User")]
    #[Response(response: 200, description: 'The user data json')]
    #[Response(response: 401, description: 'The JWT token Invalid message')]
    #[Route('/api/user/status', methods: ['GET'], name: 'api_user_status')]
    public function getUserStatus(MediaRepository $mediaRepository, Security $security): JsonResponse
    {
        // get user data
        $userData = $this->userManager->getUserData($security);

        // get user galleries with media counts
        $galleries = $mediaRepository->findGalleriesByUserId($userData->getId());

        // return user data
        return $this->json([
            'status' => 'success',
            'code' => JsonResponse::HTTP_OK,
            'user_status' => [
                'username' => $userData->getUsername(),
                'roles' => $userData->getRoles(),
                'register_time' => $userData->getRegisterTime(),
                'last_login_time' => $userData->getLastLoginTime(),
                'ip_address' => $userData->getIpAddress()
            ],
            'stats' => [
                'images_count' => array_sum(array_column($galleries, 'images_count')),
                'videos_count' => array_sum(array_column($galleries, 'videos_count')),
                'galleries_count' => count($galleries)
            ]
        ], JsonResponse::HTTP_OK);
    }
}
