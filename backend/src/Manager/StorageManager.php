<?php

namespace App\Manager;

use Generator;
use Exception;
use Aws\S3\S3Client;
use App\Entity\Media;
use App\Util\SecurityUtil;
use Aws\Exception\AwsException;
use App\Repository\MediaRepository;
use Psr\Http\Message\StreamInterface;
use Symfony\Component\String\ByteString;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\File\UploadedFile;

/**
 * Class StorageManager
 *
 * StorageManager class for manipulate with media storage (S3/MinIO) & database
 *
 * @package App\Manager
 */
class StorageManager
{
    // maximal lifetime of presigned urls, to avoid long-lived public links
    private const MAX_PRESIGNED_TTL = 300;

    private ?string $sse;
    private string $bucket;
    private S3Client $s3Client;
    private S3Client $presignClient;
    private ErrorManager $errorManager;
    private SecurityUtil $securityUtil;
    private bool $bucketChecked = false;
    private MediaRepository $mediaRepository;
    private EntityManagerInterface $entityManager;

    public function __construct(
        ErrorManager $errorManager,
        SecurityUtil $securityUtil,
        MediaRepository $mediaRepository,
        EntityManagerInterface $entityManager
    ) {
        $this->errorManager = $errorManager;
        $this->securityUtil = $securityUtil;
        $this->entityManager = $entityManager;
        $this->mediaRepository = $mediaRepository;
        $this->bucket = $_ENV['S3_BUCKET'];
        $this->sse = $_ENV['S3_SSE'] ?? null;
        $clientConfig = [
            'version' => 'latest',
            'region' => $_ENV['S3_REGION'],
            'endpoint' => $_ENV['S3_ENDPOINT'],
            'use_path_style_endpoint' => ($_ENV['S3_USE_PATH_STYLE'] ?? 'false') === 'true',
            'credentials' => [
                'key' => $_ENV['S3_ACCESS_KEY'],
                'secret' => $_ENV['S3_SECRET_KEY'],
            ],
        ];
        $this->s3Client = new S3Client($clientConfig);

        // presign client may use a public endpoint reachable from browser
        if (!empty($_ENV['S3_PUBLIC_ENDPOINT'])) {
            $clientConfig['endpoint'] = $_ENV['S3_PUBLIC_ENDPOINT'];
        }
        $this->presignClient = new S3Client($clientConfig);
    }

    /**
     * Get media entity of a specific user
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     *
     * @return Media|null The media entity or null if user does not have media with this token
     */
    public function getMedia(int $userId, string $token): ?Media
    {
        return $this->mediaRepository->findOneBy(['token' => $token, 'owner_id' => $userId]);
    }

    /**
     * Stores a media entity with the provided data
     *
     * @param array<string> $data The array containing data for the media entity
     *
     * @throws Exception If an error occurs while storing the entity data
     *
     * @return string|null The token associated with the stored media entity
     */
    public function storeMediaEntity(array $data): ?string
    {
        // generate entity token
        $token = ByteString::fromRandom(32)->toString();

        try {
            // set entity data
            $media = new Media();
            $media->setName($this->securityUtil->encryptName(pathinfo($data['name'], PATHINFO_FILENAME)));
            $media->setGalleryName($this->securityUtil->encryptName($data['gallery_name']));
            $media->setType($data['type']);
            $media->setLength($data['length']);
            $media->setOwnerId(intval($data['owner_id']));
            $media->setToken($token);
            $media->setUploadTime($data['upload_time']);
            $media->setLastEditTime('non-edited');

            // store data to database
            $this->entityManager->persist($media);
            $this->entityManager->flush();

            return $token;
        } catch (Exception $e) {
            $this->errorManager->handleError('error to store entity data: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
            return null;
        }
    }

    /**
     * Store uploaded media file
     *
     * @param string $token The unique token for the file
     * @param UploadedFile $file The uploaded file object
     * @param int $userId The ID of the user uploading the file
     *
     * @return void
     */
    public function storeMediaFile(string $token, UploadedFile $file, int $userId): void
    {
        $mimeType = (string) $file->getMimeType();
        $folder = str_contains($mimeType, 'image') ? 'photos' : 'videos';
        $key = $this->buildObjectKey($userId, $folder, $token, strtolower($file->getClientOriginalExtension()));

        // open file as stream, big videos do not fit in memory
        $stream = fopen($file->getPathname(), 'rb');
        if ($stream === false) {
            $this->errorManager->handleError('failed to read file content', JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
            return;
        }

        try {
            $this->putObject($key, $stream, $mimeType);
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
        }
    }

    /**
     * Store raw content to storage
     *
     * @param int $userId The content owner id
     * @param string $folder The target folder (photos, videos, thumbnails)
     * @param string $token The media token
     * @param string $extension The file extension
     * @param string $mimeType The content mime type
     * @param string $content The content data
     *
     * @return void
     */
    public function storeRawContent(int $userId, string $folder, string $token, string $extension, string $mimeType, string $content): void
    {
        $this->putObject($this->buildObjectKey($userId, $folder, $token, $extension), $content, $mimeType);
    }

    /**
     * Rename media of a specific user
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     * @param string $newName The new media name
     *
     * @return bool True if media is renamed, false if user does not have media with this token
     */
    public function renameMedia(int $userId, string $token, string $newName): bool
    {
        $media = $this->getMedia($userId, $token);
        if ($media === null) {
            return false;
        }

        $media->setName($this->securityUtil->encryptName($newName));
        $media->setLastEditTime(date('d.m.Y H:i:s'));
        $this->entityManager->flush();
        return true;
    }

    /**
     * Delete media of a specific user (database data and files)
     *
     * @param int $userId The media owner id
     * @param list<string> $tokens The media tokens
     *
     * @return int The count of deleted media (unknown tokens are skipped)
     */
    public function deleteMedia(int $userId, array $tokens): int
    {
        $deleted = 0;
        foreach ($this->mediaRepository->findBy(['token' => $tokens, 'owner_id' => $userId]) as $media) {
            // delete file first, media without file can be deleted again
            $this->deleteMediaFile($userId, (string) $media->getToken());
            $this->entityManager->remove($media);
            $this->entityManager->flush();
            $deleted++;
        }

        return $deleted;
    }

    /**
     * Delete media file and its thumbnail from storage
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     *
     * @return void
     */
    public function deleteMediaFile(int $userId, string $token): void
    {
        $keys = [$this->buildObjectKey($userId, 'thumbnails', $token, 'jpg')];
        $mediaKey = $this->findMediaObjectKey($userId, $token);
        if ($mediaKey !== null) {
            $keys[] = $mediaKey;
        }

        try {
            foreach ($keys as $key) {
                $this->s3Client->deleteObject(['Bucket' => $this->bucket, 'Key' => $key]);
            }
        } catch (AwsException $e) {
            $this->errorManager->handleError('error to delete media file: ' . $e->getAwsErrorMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Checks if media file of the given owner exists in storage
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     *
     * @return bool True if the file exists, false otherwise
     */
    public function isMediaFileExist(int $userId, string $token): bool
    {
        return $this->findMediaObjectKey($userId, $token) !== null;
    }

    /**
     * Open media file for reading, without loading it to memory
     *
     * @param Media $media The media entity
     * @param string|null $range The http range header (for example bytes=0-1023)
     *
     * @return array{stream: StreamInterface, length: int, range: string|null, extension: string} The opened file
     */
    public function openMediaFile(Media $media, ?string $range = null): array
    {
        $key = $this->getMediaObjectKey($media);
        $params = [
            'Bucket' => $this->bucket,
            'Key' => $key,
            '@http' => ['stream' => true],
        ];
        if ($range !== null) {
            $params['Range'] = $range;
        }

        try {
            $object = $this->s3Client->getObject($params);
        } catch (AwsException $e) {
            if ($e->getStatusCode() === JsonResponse::HTTP_REQUESTED_RANGE_NOT_SATISFIABLE) {
                $this->errorManager->handleError('requested range is not satisfiable', JsonResponse::HTTP_REQUESTED_RANGE_NOT_SATISFIABLE);
            }
            $this->errorManager->handleError('error to read media file: ' . $e->getAwsErrorMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
            throw $e;
        }

        return [
            'stream' => $object['Body'],
            'length' => (int) $object['ContentLength'],
            'range' => !empty($object['ContentRange']) ? (string) $object['ContentRange'] : null,
            'extension' => pathinfo($key, PATHINFO_EXTENSION),
        ];
    }

    /**
     * Download media file to temporary file, caller must delete it
     *
     * @param Media $media The media entity
     *
     * @return string The path of temporary file
     */
    public function downloadMediaFile(Media $media): string
    {
        $key = $this->getMediaObjectKey($media);
        $tempFile = (string) tempnam(sys_get_temp_dir(), 'engal_media_');

        try {
            $this->s3Client->getObject([
                'Bucket' => $this->bucket,
                'Key' => $key,
                'SaveAs' => $tempFile,
            ]);
        } catch (AwsException $e) {
            unlink($tempFile);
            $this->errorManager->handleError('error to download media file: ' . $e->getAwsErrorMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }

        return $tempFile;
    }

    /**
     * Get list of all media files in storage (without thumbnails)
     *
     * @return Generator<array{folder: string, user_id: int, token: string}> The media files
     */
    public function getAllMediaFiles(): Generator
    {
        // storage returns maximal 1000 objects at once
        $pages = $this->s3Client->getPaginator('ListObjectsV2', [
            'Bucket' => $this->bucket,
            'Prefix' => $_ENV['APP_ENV'] . '/',
        ]);

        foreach ($pages as $page) {
            foreach ($page['Contents'] ?? [] as $object) {
                $parts = explode('/', $object['Key']);
                if (count($parts) !== 4 || $parts[2] === 'thumbnails') {
                    continue;
                }

                yield [
                    'folder' => $parts[2],
                    'user_id' => (int) $parts[1],
                    'token' => pathinfo($parts[3], PATHINFO_FILENAME),
                ];
            }
        }
    }

    /**
     * Store thumbnail to storage
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     * @param string $content The jpeg content
     *
     * @return void
     */
    public function storeThumbnailContent(int $userId, string $token, string $content): void
    {
        $this->storeRawContent($userId, 'thumbnails', $token, 'jpg', 'image/jpeg', $content);
    }

    /**
     * Get stored thumbnail
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     *
     * @return string|null The thumbnail content or null if it is not generated yet
     */
    public function getThumbnailContent(int $userId, string $token): ?string
    {
        try {
            $object = $this->s3Client->getObject([
                'Bucket' => $this->bucket,
                'Key' => $this->buildObjectKey($userId, 'thumbnails', $token, 'jpg'),
            ]);

            return (string) $object['Body'];
        } catch (AwsException $e) {
            if ($e->getStatusCode() !== JsonResponse::HTTP_NOT_FOUND) {
                $this->errorManager->handleError('error to read thumbnail: ' . $e->getAwsErrorMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
            }
            return null;
        }
    }

    /**
     * Check if thumbnail is stored
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     *
     * @return bool True if the thumbnail exists, false otherwise
     */
    public function isThumbnailExist(int $userId, string $token): bool
    {
        return $this->s3Client->doesObjectExistV2($this->bucket, $this->buildObjectKey($userId, 'thumbnails', $token, 'jpg'));
    }

    /**
     * Generate temporary url of media file for browser
     *
     * @param Media $media The media entity
     *
     * @return string The presigned url
     */
    public function generatePresignedUrl(Media $media): string
    {
        return $this->presignUrl($this->presignClient, $media);
    }

    /**
     * Generate temporary url of media file reachable from the server
     *
     * @param Media $media The media entity
     *
     * @return string The presigned url
     */
    public function generateInternalUrl(Media $media): string
    {
        return $this->presignUrl($this->s3Client, $media);
    }

    /**
     * Get lifetime of presigned urls
     *
     * @return int The lifetime in seconds
     */
    public function getPresignedTtl(): int
    {
        return max(60, min((int) ($_ENV['S3_PRESIGNED_TTL'] ?? self::MAX_PRESIGNED_TTL), self::MAX_PRESIGNED_TTL));
    }

    /**
     * Generate presigned url with selected client
     *
     * @param S3Client $client The client with required endpoint
     * @param Media $media The media entity
     *
     * @return string The presigned url
     */
    private function presignUrl(S3Client $client, Media $media): string
    {
        $command = $client->getCommand('GetObject', [
            'Bucket' => $this->bucket,
            'Key' => $this->getMediaObjectKey($media),
        ]);

        return (string) $client->createPresignedRequest($command, '+' . $this->getPresignedTtl() . ' seconds')->getUri();
    }

    /**
     * Put object to storage, big streams are uploaded in parts
     *
     * @param string $key The object key
     * @param mixed $body The object content (string or stream)
     * @param string $mimeType The content mime type
     *
     * @return void
     */
    private function putObject(string $key, mixed $body, string $mimeType): void
    {
        $params = ['ContentType' => $mimeType];
        if (!empty($this->sse)) {
            $params['ServerSideEncryption'] = $this->sse;
        }

        try {
            $this->ensureBucketExists();
            $this->s3Client->upload($this->bucket, $key, $body, 'private', ['params' => $params]);
        } catch (Exception $e) {
            $this->errorManager->handleError('error to store file to s3: ' . $e->getMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Build object key in storage
     *
     * @param int $userId The object owner id
     * @param string $folder The object folder
     * @param string $token The media token
     * @param string $extension The file extension
     *
     * @return string The object key
     */
    private function buildObjectKey(int $userId, string $folder, string $token, string $extension): string
    {
        return sprintf('%s/%d/%s/%s.%s', $_ENV['APP_ENV'], $userId, $folder, $token, $extension);
    }

    /**
     * Get object key of media file
     *
     * @param Media $media The media entity
     *
     * @return string The object key
     */
    private function getMediaObjectKey(Media $media): string
    {
        // look first to the folder where the file should be
        $folders = str_contains((string) $media->getType(), 'image') ? ['photos', 'videos'] : ['videos', 'photos'];
        $key = $this->findMediaObjectKey((int) $media->getOwnerId(), (string) $media->getToken(), $folders);

        if ($key === null) {
            $this->errorManager->handleError('media file: ' . $media->getToken() . ' not found in storage', JsonResponse::HTTP_NOT_FOUND);
        }

        return (string) $key;
    }

    /**
     * Find object key of media file (file extension is not stored in database)
     *
     * @param int $userId The media owner id
     * @param string $token The media token
     * @param list<string> $folders The folders to search
     *
     * @return string|null The object key or null if the file does not exist
     */
    private function findMediaObjectKey(int $userId, string $token, array $folders = ['photos', 'videos']): ?string
    {
        try {
            foreach ($folders as $folder) {
                $objects = $this->s3Client->listObjectsV2([
                    'Bucket' => $this->bucket,
                    'Prefix' => $this->buildObjectKey($userId, $folder, $token, ''),
                    'MaxKeys' => 1,
                ]);

                if (!empty($objects['Contents'][0]['Key'])) {
                    return $objects['Contents'][0]['Key'];
                }
            }
        } catch (AwsException $e) {
            $this->errorManager->handleError('error to find media file: ' . $e->getAwsErrorMessage(), JsonResponse::HTTP_INTERNAL_SERVER_ERROR);
        }

        return null;
    }

    /**
     * Create storage bucket if it does not exist
     *
     * @return void
     */
    private function ensureBucketExists(): void
    {
        if ($this->bucketChecked) {
            return;
        }

        if (!$this->s3Client->doesBucketExistV2($this->bucket, true)) {
            $params = ['Bucket' => $this->bucket];
            if ($_ENV['S3_REGION'] !== 'us-east-1') {
                $params['CreateBucketConfiguration'] = [
                    'LocationConstraint' => $_ENV['S3_REGION'],
                ];
            }

            $this->s3Client->createBucket($params);
            $this->s3Client->waitUntil('BucketExists', ['Bucket' => $this->bucket]);
        }

        $this->bucketChecked = true;
    }
}
