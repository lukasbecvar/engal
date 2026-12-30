<?php

namespace App\Command;

use Exception;
use App\Entity\User;
use App\Entity\Media;
use App\Util\SecurityUtil;
use App\Manager\UserManager;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Class UnescapeNamesCommand
 *
 * Command to repair gallery names and usernames stored with html entities by older versions
 *
 * @package App\Command
 */
#[AsCommand(name: 'app:names:unescape', description: 'Repair names stored with html entities by versions older than 4.6')]
class UnescapeNamesCommand extends Command
{
    private UserManager $userManager;
    private SecurityUtil $securityUtil;
    private EntityManagerInterface $entityManager;

    public function __construct(UserManager $userManager, SecurityUtil $securityUtil, EntityManagerInterface $entityManager)
    {
        $this->userManager = $userManager;
        $this->securityUtil = $securityUtil;
        $this->entityManager = $entityManager;
        parent::__construct();
    }

    /**
     * Configures the command arguments
     */
    protected function configure(): void
    {
        $this->addOption('dry-run', null, InputOption::VALUE_NONE, 'Only show what would be changed');
    }

    /**
     * Executes the command to repair stored names
     *
     * @param InputInterface $input The input interface
     * @param OutputInterface $output The output interface
     *
     * @return int The status code
     */
    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);

        try {
            $mediaCount = 0;
            $usersCount = 0;

            // repair gallery names
            foreach ($this->entityManager->getRepository(Media::class)->findAll() as $media) {
                $name = $this->securityUtil->decryptName((string) $media->getGalleryName());
                $unescaped = $this->unescape($name);
                if ($unescaped !== $name) {
                    $media->setGalleryName($this->securityUtil->encryptName($unescaped));
                    $mediaCount++;
                }
            }

            // repair usernames
            foreach ($this->entityManager->getRepository(User::class)->findAll() as $user) {
                $username = (string) $user->getUsername();
                $unescaped = $this->unescape($username);
                if ($unescaped === $username) {
                    continue;
                }

                // another user can already have the repaired name
                if ($this->userManager->getUserRepo($unescaped) !== null) {
                    $io->warning('User: ' . $username . ' skipped, name: ' . $unescaped . ' is already used');
                    continue;
                }
                $user->setUsername($unescaped);
                $usersCount++;
            }

            // save changes
            if (!$input->getOption('dry-run')) {
                $this->entityManager->flush();
            }

            $io->success('Names to repair: ' . $mediaCount . ' media, ' . $usersCount . ' users' . ($input->getOption('dry-run') ? ' (dry run, nothing changed)' : ' (saved)'));
            return Command::SUCCESS;
        } catch (Exception $e) {
            $io->error('error to repair names: ' . $e->getMessage());
            return Command::FAILURE;
        }
    }

    /**
     * Decode html entities, also when the name was escaped more than once
     *
     * @param string $name The stored name
     *
     * @return string The decoded name
     */
    private function unescape(string $name): string
    {
        do {
            $previous = $name;
            $name = htmlspecialchars_decode($name, ENT_QUOTES | ENT_HTML5);
        } while ($name !== $previous);

        return $name;
    }
}
