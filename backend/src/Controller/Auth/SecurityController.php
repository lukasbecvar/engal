<?php

namespace App\Controller\Auth;

use Exception;
use OpenApi\Attributes\Tag;
use App\Manager\LogManager;
use App\Manager\ErrorManager;
use OpenApi\Attributes\Response;
use App\Manager\AuthTokenManager;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;

/**
 * Class SecurityController
 *
 * Controller handling security-related actions such as logout
 *
 * @package App\Controller\Auth
 */
class SecurityController extends AbstractController
{
    private LogManager $logManager;
    private ErrorManager $errorManager;
    private AuthTokenManager $authTokenManager;

    public function __construct(LogManager $logManager, ErrorManager $errorManager, AuthTokenManager $authTokenManager)
    {
        $this->logManager = $logManager;
        $this->errorManager = $errorManager;
        $this->authTokenManager = $authTokenManager;
    }

    /**
     * Logout action
     *
     * Logs out the user and blacklists the old authentication token
     *
     * @param Request $request The HTTP request
     * @param Security $security The security bundle security
     *
     * @return JsonResponse The JSON response
     */
    #[Tag(name: "Auth")]
    #[Response(response: 200, description: 'The logout successful message')]
    #[Response(response: 401, description: 'The JWT token Invalid message')]
    #[Response(response: 500, description: 'The logout error message')]
    #[Route('/api/logout', methods: ['POST'], name: 'api_security_logout')]
    public function logout(Request $request, Security $security): JsonResponse
    {
        // get user
        $user = $security->getUser();

        try {
            // log logout
            $this->logManager->log('authenticator', 'User ' . $user->getUserIdentifier() . ' logged out');

            // blacklist old tokens
            foreach ($this->authTokenManager->getTokensFromRequest($request) as $token) {
                $this->authTokenManager->blacklistToken($token);
            }

            // return response
            $response = new JsonResponse([
                'status' => 'success',
                'code' => JsonResponse::HTTP_OK,
                'message' => 'Logout successful'
            ], JsonResponse::HTTP_OK);

            // clear auth cookie
            $secure = ($_ENV['SSL_ONLY'] ?? 'false') === 'true';
            $response->headers->clearCookie('auth_token', '/', null, $secure, true, 'lax');

            return $response;
        } catch (Exception $e) {
            return $this->errorManager->handleError('logout error: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }
    }
}
