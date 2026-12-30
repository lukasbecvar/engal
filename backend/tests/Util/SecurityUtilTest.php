<?php

namespace App\Tests\Util;

use App\Util\SecurityUtil;
use PHPUnit\Framework\TestCase;

/**
 * Class SecurityUtilTest
 *
 * Test class for SecurityUtil
 *
 * @package App\Tests\Util
 */
class SecurityUtilTest extends TestCase
{
    private SecurityUtil $securityUtil;

    protected function setUp(): void
    {
        $this->securityUtil = new SecurityUtil();
        parent::setUp();
    }

    /**
     * Test encryption and decryption of stored names
     *
     * @return void
     */
    public function testEncryptName(): void
    {
        $encrypted = $this->securityUtil->encryptName('Šumava & Alps');

        // same name must have same result, it is used for searching
        $this->assertNotSame('Šumava & Alps', $encrypted);
        $this->assertSame($encrypted, $this->securityUtil->encryptName('Šumava & Alps'));
        $this->assertSame('Šumava & Alps', $this->securityUtil->decryptName($encrypted));
    }

    /**
     * Test that names stored before encryption was enabled stay readable
     *
     * @return void
     */
    public function testDecryptNonEncryptedName(): void
    {
        $this->assertSame('old gallery', $this->securityUtil->decryptName('old gallery'));
    }
}
