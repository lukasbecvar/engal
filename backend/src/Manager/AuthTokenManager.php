<?php

namespace App\Manager;

use Exception;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\JsonResponse;
use Lexik\Bundle\JWTAuthenticationBundle\Encoder\JWTEncoderInterface;

/**
 * Class AuthTokenManager
 *
 * Manages authentication tokens, including blacklisting and retrieval from request
 *
 * @package App\Manager
 */
class AuthTokenManager
{
    private ErrorManager $errorManager;
    private CacheManager $cacheManager;
    private JWTEncoderInterface $jwtEncoderInterface;

    public function __construct(ErrorManager $errorManager, CacheManager $cacheManager, JWTEncoderInterface $jwtEncoderInterface)
    {
        $this->errorManager = $errorManager;
        $this->cacheManager = $cacheManager;
        $this->jwtEncoderInterface = $jwtEncoderInterface;
    }

    /**
     * Checks if a token is blacklisted
     *
     * @param string $token The token to check
     *
     * @return bool True if the token is blacklisted, false otherwise
     *
     * @throws Exception If there is an error while checking if the token is blacklisted
     */
    public function isTokenBlacklisted(string $token): bool
    {
        try {
            return $this->cacheManager->isCatched('auth_token_' . $token);
        } catch (Exception $e) {
            $this->errorManager->handleError('error to check if token is blacklisted: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
            return false;
        }
    }

    /**
     * Blacklists a token
     *
     * @param string $token The token to blacklist
     *
     * @throws Exception If there is an error while blacklisting the token
     *
     * @return void
     */
    public function blacklistToken(string $token): void
    {
        try {
            if (!$this->isTokenBlacklisted($token)) {
                $this->cacheManager->setValue('auth_token_' . $token, 'auth_token', (int) $_ENV['JWT_TOKEN_TTL']);
            }
        } catch (Exception $e) {
            $this->errorManager->handleError('error to blacklisted token: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Get all auth tokens sent with the request
     *
     * Request can contain more tokens (header and cookie), all of them must be checked,
     * because the firewall accepts the first one it finds
     *
     * @param Request $request The request object
     *
     * @return list<string> The auth tokens
     */
    public function getTokensFromRequest(Request $request): array
    {
        $tokens = [];

        // get token from header
        $authHeader = (string) $request->headers->get('Authorization');
        if (stripos($authHeader, 'Bearer ') === 0) {
            $tokens[] = trim(substr($authHeader, 7));
        }

        // get token from cookie
        $tokens[] = (string) $request->cookies->get('auth_token');

        return array_values(array_unique(array_filter($tokens, static fn(string $token) => $token !== '')));
    }

    /**
     * Get auth token from request
     *
     * @param Request $request The request object
     *
     * @return string|null The auth token or null if not found
     */
    public function getTokenFromRequest(Request $request): ?string
    {
        return $this->getTokensFromRequest($request)[0] ?? null;
    }

    /**
     * Decodes a JWT token
     *
     * @param string $token The JWT token to decode
     *
     * @throws Exception If there is an error while decoding the token
     *
     * @return array<mixed> The decoded token data
     */
    public function decodeToken(string $token): array
    {
        try {
            return $this->jwtEncoderInterface->decode($token);
        } catch (Exception $e) {
            $this->errorManager->handleError('error to decode token: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
            return [];
        }
    }

    /**
     * Checks if a JWT token is valid
     *
     * @param string $token The JWT token to validate
     *
     * @throws Exception If there is an error while validating the token
     *
     * @return bool True if the token is valid, false otherwise
     */
    public function isTokenValid(string $token): bool
    {
        try {
            // decode the token
            $decodedToken = $this->decodeToken($token);

            // check if the token is expired
            if ($decodedToken['exp'] < time()) {
                return false;
            }

            // check if token is blacklisted
            if ($this->isTokenBlacklisted($token)) {
                return false;
            }

            // the token is valid
            return true;
        } catch (Exception $e) {
            $this->errorManager->handleError('error to validate token: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
            return false;
        }
    }
}
