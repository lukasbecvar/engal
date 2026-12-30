<?php

namespace App\Controller\Auth;

use Exception;
use OpenApi\Attributes\Tag;
use App\Manager\UserManager;
use App\Util\VisitorInfoUtil;
use OpenApi\Attributes\Schema;
use OpenApi\Attributes\Response;
use OpenApi\Attributes\Property;
use OpenApi\Attributes\MediaType;
use OpenApi\Attributes\RequestBody;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;

/**
 * Class RegisterController
 *
 * Controller handling user registration
 *
 * @package App\Controller\Auth
 */
class RegisterController extends AbstractController
{
    private UserManager $userManager;
    private VisitorInfoUtil $visitorInfoUtil;

    public function __construct(UserManager $userManager, VisitorInfoUtil $visitorInfoUtil)
    {
        $this->userManager = $userManager;
        $this->visitorInfoUtil = $visitorInfoUtil;
    }

    /**
     * Registers a new user
     *
     * Register new user with provided username and password in request parameters
     *
     * @param Request $request The request object
     * @param RateLimiterFactoryInterface $registerLimiter The limiter of registrations from one ip
     *
     * @return JsonResponse The JSON response
     */
    #[Tag(name: "Auth")]
    #[Response(response: 200, description: 'The success user register message')]
    #[Response(response: 400, description: 'Invalid request data message')]
    #[Response(response: 403, description: 'New register is disabled by server admin')]
    #[Response(response: 429, description: 'Too many registrations from one ip')]
    #[Response(response: 409, description: 'Username is already exist error')]
    #[RequestBody(
        content: [
            new MediaType(
                mediaType: "multipart/form-data",
                schema: new Schema(properties: [
                    new Property(property: "username", type: "string", description: "New username"),
                    new Property(property: "password", type: "string", description: "New password")
                ])
            )
        ]
    )]
    #[Route('/api/register', methods:['POST'], name: 'api_security_register')]
    public function register(Request $request, RateLimiterFactoryInterface $registerLimiter): JsonResponse
    {
        // check if register is enabled
        if ($_ENV['REGISTER_ENABLED'] != 'true') {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_FORBIDDEN,
                'message' => 'New registration is disabled by server admin'
            ], JsonResponse::HTTP_FORBIDDEN);
        }

        // get data from request
        $username = $request->request->get('username');
        $password = $request->request->get('password');

        // get user ip
        $ipAddress = $this->visitorInfoUtil->getIP();

        // check required data
        if ($username == null || $password == null) {
            $errorMessage = null;
            if ($username == null) {
                $errorMessage = 'input username is required';
            }
            if ($password == null) {
                $errorMessage = 'input password is required';
            }
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => $errorMessage
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check username length
        if (mb_strlen($username) < $_ENV['MIN_USERNAME_LENGTH']) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'username must be at least ' . $_ENV['MIN_USERNAME_LENGTH'] . ' characters long'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }
        if (mb_strlen($username) > $_ENV['MAX_USERNAME_LENGTH']) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'username must be maximal ' . $_ENV['MAX_USERNAME_LENGTH'] . ' characters long'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // check password length
        if (mb_strlen($password) < $_ENV['MIN_PASSWORD_LENGTH']) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'password must be at least ' . $_ENV['MIN_PASSWORD_LENGTH'] . ' characters long'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }
        if (mb_strlen($password) > $_ENV['MAX_PASSWORD_LENGTH']) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_BAD_REQUEST,
                'message' => 'password must be maximal ' . $_ENV['MAX_PASSWORD_LENGTH'] . ' characters long'
            ], JsonResponse::HTTP_BAD_REQUEST);
        }

        // limit count of registrations from one ip
        if (!$registerLimiter->create($ipAddress)->consume()->isAccepted()) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_TOO_MANY_REQUESTS,
                'message' => 'Too many registrations, please try again later'
            ], JsonResponse::HTTP_TOO_MANY_REQUESTS);
        }

        // check if user is exist
        if ($this->userManager->getUserRepo($username) != null) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_CONFLICT,
                'message' => 'user: ' . $username . ' is already exist'
            ], JsonResponse::HTTP_CONFLICT);
        }

        // check if IP is registred
        if ($_ENV['ONE_USER_PER_IP'] == 'true') {
            if ($this->userManager->getUserRepoByIP($ipAddress) != null) {
                return $this->json([
                    'status' => 'error',
                    'code' => JsonResponse::HTTP_CONFLICT,
                    'message' => 'Your ip address is already registred in the system'
                ], JsonResponse::HTTP_CONFLICT);
            }
        }

        try {
            // execute register
            $this->userManager->registerUser($username, $password);

            // return success message
            return $this->json([
                'status' => 'success',
                'code' => JsonResponse::HTTP_OK,
                'message' => 'Registration success'
            ], JsonResponse::HTTP_OK);
        } catch (Exception) {
            return $this->json([
                'status' => 'error',
                'code' => JsonResponse::HTTP_INTERNAL_SERVER_ERROR,
                'message' => 'Unexpected register error'
            ], JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }
    }
}
