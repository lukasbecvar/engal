<?php

namespace App\Util;

use Symfony\Component\HttpFoundation\RequestStack;

/**
 * Class VisitorInfoUtil
 *
 * Utility class for getting information about visitors
 *
 * @package App\Util
 */
class VisitorInfoUtil
{
    private RequestStack $requestStack;

    public function __construct(RequestStack $requestStack)
    {
        $this->requestStack = $requestStack;
    }

    /**
     * Get the visitor's IP address
     *
     * Forwarded address is used only if the request comes from trusted proxy (TRUSTED_PROXIES in .env)
     *
     * @return string The IP address of the visitor (localhost in console)
     */
    public function getIP(): string
    {
        return $this->requestStack->getMainRequest()?->getClientIp() ?? '127.0.0.1';
    }
}
