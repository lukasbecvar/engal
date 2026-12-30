<?php

namespace App\Tests\Command;

use App\Entity\Media;
use App\Tests\CustomCase;
use App\Util\SecurityUtil;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Bundle\FrameworkBundle\Console\Application;

/**
 * Class UnescapeNamesCommandTest
 *
 * Unit test for the UnescapeNamesCommand
 *
 * @package App\Tests\Command
 */
class UnescapeNamesCommandTest extends CustomCase
{
    /**
     * Test repair of gallery name escaped by old version
     *
     * @return void
     */
    public function testUnescapeGalleryName(): void
    {
        self::bootKernel();
        $securityUtil = self::getContainer()->get(SecurityUtil::class);
        $entityManager = self::getContainer()->get(EntityManagerInterface::class);

        // create media with name escaped twice
        $token = $this->createTestMedia($this->ensureTestUser());
        $media = $entityManager->getRepository(Media::class)->findOneBy(['token' => $token]);
        $media->setGalleryName($securityUtil->encryptName('Tom &amp;amp; Jerry&apos;s'));
        $entityManager->flush();

        $application = new Application(self::$kernel);
        $commandTester = new CommandTester($application->find('app:names:unescape'));

        // dry run must not save anything
        $commandTester->execute(['--dry-run' => true]);
        $entityManager->clear();
        $media = $entityManager->getRepository(Media::class)->findOneBy(['token' => $token]);
        $this->assertSame('Tom &amp;amp; Jerry&apos;s', $securityUtil->decryptName($media->getGalleryName()));

        // repair names
        $commandTester->execute([]);
        $commandTester->assertCommandIsSuccessful();
        $entityManager->clear();
        $media = $entityManager->getRepository(Media::class)->findOneBy(['token' => $token]);
        $this->assertSame("Tom & Jerry's", $securityUtil->decryptName($media->getGalleryName()));
    }
}
