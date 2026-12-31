<?php

namespace App\Manager;

use Throwable;
use App\Entity\Media;
use App\Repository\MediaRepository;
use Intervention\Image\ImageManager;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\JpegEncoder;

/**
 * Class ThumbnailManager
 *
 * ThumbnailManager class for generating and getting media thumbnails
 *
 * @package App\Manager
 */
class ThumbnailManager
{
    // maximal thumbnail width and height
    private const MAX_SIZE = 640;
    private const JPEG_QUALITY = 80;

    // containers allowed for ffmpeg (playlists could make it open other files and addresses)
    private const VIDEO_FORMATS = 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,flv,asf,mpeg,mpegts,mpegvideo';

    private StorageManager $storageManager;
    private MediaRepository $mediaRepository;

    public function __construct(StorageManager $storageManager, MediaRepository $mediaRepository)
    {
        $this->storageManager = $storageManager;
        $this->mediaRepository = $mediaRepository;
    }

    /**
     * Get media thumbnail, it is generated if it does not exist yet
     *
     * @param Media $media The media entity
     *
     * @return string The thumbnail jpeg content
     */
    public function getMediaThumbnail(Media $media): string
    {
        return $this->storageManager->getThumbnailContent((int) $media->getOwnerId(), (string) $media->getToken())
            ?? $this->createThumbnail($media);
    }

    /**
     * Generate thumbnails which do not exist yet
     *
     * @param int|null $userId The media owner id (null for all users)
     * @param string|null $galleryName The gallery name (null for all galleries)
     * @param callable(int, int, string, string|null): void|null $onProgress Called after each media with done count, total count, token and error
     *
     * @return void
     */
    public function preloadThumbnails(?int $userId = null, ?string $galleryName = null, ?callable $onProgress = null): void
    {
        $mediaList = $this->mediaRepository->findMedia($userId, $galleryName);

        foreach ($mediaList as $index => $media) {
            $error = null;
            try {
                if (!$this->storageManager->isThumbnailExist((int) $media->getOwnerId(), (string) $media->getToken())) {
                    $this->createThumbnail($media);
                }
            } catch (Throwable $e) {
                // one broken file must not stop the others
                $error = $e->getMessage();
            }

            if ($onProgress !== null) {
                $onProgress($index + 1, count($mediaList), (string) $media->getToken(), $error);
            }
        }
    }

    /**
     * Generate and store media thumbnail
     *
     * @param Media $media The media entity
     *
     * @return string The thumbnail jpeg content
     */
    private function createThumbnail(Media $media): string
    {
        $isImage = str_contains((string) $media->getType(), 'image');
        $file = $isImage ? $this->storageManager->downloadMediaFile($media) : $this->extractVideoFrame($media);

        try {
            $thumbnail = $this->resizeImage($file);
        } finally {
            unlink($file);
        }

        $this->storageManager->storeThumbnailContent((int) $media->getOwnerId(), (string) $media->getToken(), $thumbnail);
        return $thumbnail;
    }

    /**
     * Resize image file to thumbnail
     *
     * @param string $file The image file path
     *
     * @return string The jpeg content
     */
    private function resizeImage(string $file): string
    {
        $manager = new ImageManager(new Driver(), decodeAnimation: false);

        try {
            $image = $manager->decodePath($file)->scaleDown(self::MAX_SIZE, self::MAX_SIZE);
        } catch (Throwable) {
            // file can not be decoded, use empty picture
            $image = $manager->createImage(320, 180)->fill('#000000');
        }

        return $image->encode(new JpegEncoder(self::JPEG_QUALITY))->toString();
    }

    /**
     * Save one frame from the middle of the video
     *
     * The video is read directly from the storage, ffmpeg downloads only the needed parts
     *
     * @param Media $media The media entity
     *
     * @return string The path of temporary image file, it is empty if the frame can not be read
     */
    private function extractVideoFrame(Media $media): string
    {
        $url = escapeshellarg($this->storageManager->generateInternalUrl($media));
        $input = '-v error -protocol_whitelist http,https,tcp,tls -format_whitelist ' . self::VIDEO_FORMATS;
        $frameFile = (string) tempnam(sys_get_temp_dir(), 'engal_frame_');

        // get video duration
        $duration = (float) shell_exec('timeout 30 ffprobe ' . $input . ' -show_entries format=duration -of csv=p=0 ' . $url . ' 2>/dev/null');

        // save video frame
        exec('timeout 60 ffmpeg -y ' . $input . ' -ss ' . sprintf('%.2F', $duration / 2.1) . ' -i ' . $url . ' -frames:v 1 -f image2 -c:v mjpeg ' . escapeshellarg($frameFile) . ' 2>/dev/null');

        return $frameFile;
    }
}
