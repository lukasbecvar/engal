<?php

namespace App\Event\Subscriber;

use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * Class ExceptionEventSubscriber
 *
 * Subscriber to handle internal (profiler) errors
 *
 * @package App\EventSubscriber
 */
class ExceptionEventSubscriber implements EventSubscriberInterface
{
    /**
     * Returns an array of event names this subscriber wants to listen to
     *
     * @return array<string, array{string, int}> The event names to listen to
     */
    public static function getSubscribedEvents(): array
    {
        return [
            // run after symfony writes the exception to log
            KernelEvents::EXCEPTION => ['onKernelException', -10],
        ];
    }

    /**
     * Method called when the KernelEvents::EXCEPTION event is dispatched
     *
     * @param ExceptionEvent $event The event object
     *
     * @return void
     */
    public function onKernelException(ExceptionEvent $event): void
    {
        // get exception data
        $exception = $event->getThrowable();

        // get error values
        $code = JsonResponse::HTTP_INTERNAL_SERVER_ERROR;
        $headers = [];
        $message = $exception->getMessage();
        if ($exception instanceof HttpExceptionInterface) {
            $code = $exception->getStatusCode();
            $headers = $exception->getHeaders();
        }

        // protect error message in production env (original one is in the exception log)
        if ($_ENV['APP_ENV'] == 'prod' && $code >= JsonResponse::HTTP_INTERNAL_SERVER_ERROR) {
            $message = 'Unexpected server error';
        }

        // send response
        $event->setResponse(new JsonResponse([
            'status' => 'error',
            'code' => $code,
            'message' => $message,
        ], $code, $headers));
    }
}
