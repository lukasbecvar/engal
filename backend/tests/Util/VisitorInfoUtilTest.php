<?php

namespace App\Tests\Util;

use App\Util\VisitorInfoUtil;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * Class VisitorInfoUtilTest
 *
 * @covers \App\Util\VisitorInfoUtil
 *
 * @package App\Tests\Util
 */
class VisitorInfoUtilTest extends TestCase
{
    /**
     * Get ip of request with forwarded header
     *
     * @param list<string> $trustedProxies The trusted proxies
     *
     * @return string The visitor ip
     */
    private function getForwardedIp(array $trustedProxies): string
    {
        $request = Request::create('/', 'GET', [], [], [], [
            'REMOTE_ADDR' => '10.0.0.1',
            'HTTP_CLIENT_IP' => '1.1.1.1',
            'HTTP_X_FORWARDED_FOR' => '192.168.0.1'
        ]);
        $requestStack = new RequestStack();
        $requestStack->push($request);

        Request::setTrustedProxies($trustedProxies, Request::HEADER_X_FORWARDED_FOR);
        try {
            return (new VisitorInfoUtil($requestStack))->getIP();
        } finally {
            Request::setTrustedProxies([], Request::HEADER_X_FORWARDED_FOR);
        }
    }

    /**
     * @covers \App\Util\VisitorInfoUtil::getIP
     *
     * @return void
     */
    public function testGetIp(): void
    {
        // forwarded ip can be faked by visitor
        $this->assertSame('10.0.0.1', $this->getForwardedIp([]));

        // forwarded ip from known proxy
        $this->assertSame('192.168.0.1', $this->getForwardedIp(['10.0.0.1']));

        // console without request
        $this->assertSame('127.0.0.1', (new VisitorInfoUtil(new RequestStack()))->getIP());
    }
}
