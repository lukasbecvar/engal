<?php

namespace App\Middleware;

use App\Manager\ErrorManager;
use App\Manager\AuthTokenManager;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\RequestEvent;

/**
 * Class AuthTokenValidateMiddleware
 *
 * Middleware for validating authentication tokens
 *
 * @package App\Middleware
 */
class AuthTokenValidateMiddleware
{
    private ErrorManager $errorManager;
    private AuthTokenManager $authTokenManager;

    public function __construct(ErrorManager $errorManager, AuthTokenManager $authTokenManager)
    {
        $this->errorManager = $errorManager;
        $this->authTokenManager = $authTokenManager;
    }

    /**
     * Handles the kernel request event
     *
     * @param RequestEvent $event The request event
     *
     * @throws \Exception If there is an error while processing the request
     *
     * @return void
     */
    public function onKernelRequest(RequestEvent $event): void
    {
        // check if tokens are not blacklisted
        foreach ($this->authTokenManager->getTokensFromRequest($event->getRequest()) as $token) {
            if ($this->authTokenManager->isTokenBlacklisted($token)) {
                $this->errorManager->handleError('Invalid JWT token', JsonResponse::HTTP_UNAUTHORIZED);
            }
        }
    }
}
