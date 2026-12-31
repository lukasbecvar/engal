<?php

namespace App\Repository;

use App\Entity\Media;
use App\Util\SecurityUtil;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;

/**
 * Class MediaRepository
 *
 * Repository for media database entity
 *
 * @extends ServiceEntityRepository<Media>
 *
 * @package App\Repository
 */
class MediaRepository extends ServiceEntityRepository
{
    private SecurityUtil $securityUtil;
    private bool $encryptionEnabled;

    public function __construct(ManagerRegistry $registry, SecurityUtil $securityUtil)
    {
        parent::__construct($registry, Media::class);
        $this->securityUtil = $securityUtil;
        $this->encryptionEnabled = ($_ENV['STORAGE_ENCRYPTION_ENABLED'] ?? 'false') === 'true';
    }

    /**
     * Finds galleries of a given user with their media counts and cover
     *
     * Names are decrypted here, because old non-encrypted rows can belong to the same gallery as encrypted ones
     *
     * @param int $userId The ID of the user
     *
     * @return list<array{name: string, first_token: string|null, images_count: int, videos_count: int}> The gallery list
     */
    public function findGalleriesByUserId(int $userId): array
    {
        $rows = $this->createQueryBuilder('m')
            ->select('m.gallery_name, MIN(m.id) AS first_id, COUNT(m.id) AS media_count')
            ->addSelect("SUM(CASE WHEN m.type LIKE '%image%' THEN 1 ELSE 0 END) AS images_count")
            ->where('m.owner_id = :user_id')
            ->setParameter('user_id', $userId)
            ->groupBy('m.gallery_name')
            ->orderBy('first_id', 'ASC')
            ->getQuery()
            ->getResult();

        // get tokens of the gallery covers
        $tokens = array_column(
            $this->createQueryBuilder('m')
                ->select('m.id, m.token')
                ->where('m.id IN (:ids)')
                ->setParameter('ids', array_column($rows, 'first_id'))
                ->getQuery()
                ->getResult(),
            'token',
            'id'
        );

        $galleries = [];
        foreach ($rows as $row) {
            $name = $this->securityUtil->decryptName($row['gallery_name']);
            $galleries[$name] ??= [
                'name' => $name,
                'first_token' => $tokens[$row['first_id']] ?? null,
                'images_count' => 0,
                'videos_count' => 0
            ];
            $galleries[$name]['images_count'] += (int) $row['images_count'];
            $galleries[$name]['videos_count'] += (int) $row['media_count'] - (int) $row['images_count'];
        }

        return array_values($galleries);
    }

    /**
     * Checks if a gallery exists for a given owner ID and gallery name
     *
     * @param int    $ownerId     The ID of the owner
     * @param string $galleryName The name of the gallery
     *
     * @return bool True if the gallery exists, false otherwise
     */
    public function isGalleryExists(int $ownerId, string $galleryName): bool
    {
        $result = $this->createQueryBuilder('m')
            ->select('COUNT(m.id)')
            ->andWhere('m.owner_id = :owner_id')
            ->andWhere('m.gallery_name IN (:gallery_names)')
            ->setParameter('owner_id', $ownerId)
            ->setParameter('gallery_names', $this->buildGalleryNames($galleryName))
            ->getQuery()
            ->getSingleScalarResult();

        return $result > 0;
    }

    /**
     * Find user media with decrypted names, photos are first
     *
     * @param int $ownerId The owner ID
     * @param string|null $galleryName The gallery name (null for all galleries)
     *
     * @return list<array<string, int|string|null>> The media list
     */
    public function findGalleryMedia(int $ownerId, ?string $galleryName = null): array
    {
        $images = [];
        $videos = [];

        foreach ($this->findMedia($ownerId, $galleryName) as $media) {
            // entity keeps encrypted name, otherwise next flush would save the decrypted one
            $data = [
                'id' => $media->getId(),
                'name' => $this->securityUtil->decryptName((string) $media->getName()),
                'token' => $media->getToken(),
                'type' => $media->getType(),
                'length' => $media->getLength(),
                'ownerId' => $media->getOwnerId(),
                'galleryName' => $this->securityUtil->decryptName((string) $media->getGalleryName()),
                'uploadTime' => $media->getUploadTime(),
                'lastEditTime' => $media->getLastEditTime()
            ];

            // split result types
            if (str_contains((string) $media->getType(), 'image')) {
                $images[] = $data;
            } else {
                $videos[] = $data;
            }
        }

        return array_merge($images, $videos);
    }

    /**
     * Find media entities
     *
     * @param int|null $ownerId The owner ID (null for all users)
     * @param string|null $galleryName The gallery name (null for all galleries)
     *
     * @return list<Media> The media list
     */
    public function findMedia(?int $ownerId = null, ?string $galleryName = null): array
    {
        $qb = $this->createQueryBuilder('m')->orderBy('m.id', 'ASC');

        if ($ownerId !== null) {
            $qb->andWhere('m.owner_id = :owner_id')->setParameter('owner_id', $ownerId);
        }
        if ($galleryName !== null) {
            $qb->andWhere('m.gallery_name IN (:gallery_names)')->setParameter('gallery_names', $this->buildGalleryNames($galleryName));
        }

        return $qb->getQuery()->getResult();
    }

    /**
     * Rename gallery
     *
     * @param int $ownerId The owner ID
     * @param string $galleryName The current gallery name
     * @param string $newName The new gallery name
     *
     * @return void
     */
    public function renameGallery(int $ownerId, string $galleryName, string $newName): void
    {
        $this->createQueryBuilder('m')
            ->update()
            ->set('m.gallery_name', ':new_name')
            ->where('m.owner_id = :owner_id')
            ->andWhere('m.gallery_name IN (:gallery_names)')
            ->setParameter('owner_id', $ownerId)
            ->setParameter('new_name', $this->securityUtil->encryptName($newName))
            ->setParameter('gallery_names', $this->buildGalleryNames($galleryName))
            ->getQuery()
            ->execute();
    }

    /**
     * Build possible stored variants (encrypted + legacy plaintext) for queries
     *
     * @return array<int, string> The array of possible stored variants
     */
    private function buildGalleryNames(string $galleryName): array
    {
        $encrypted = $this->securityUtil->encryptName($galleryName);

        if ($this->encryptionEnabled && $encrypted !== $galleryName) {
            return [$encrypted, $galleryName];
        }

        return [$encrypted];
    }
}
