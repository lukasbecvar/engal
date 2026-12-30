import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

// engal config
import { DEV_MODE } from '../config'

// engal utils
import { apiRequest } from '../util/ApiUtils'
import { formatTime, getGalleryPath, getVideoPath, isImage } from '../util/MediaUtils'

// engal components
import IconComponent from './sub-component/IconComponent'
import LoadingComponent from './sub-component/LoadingComponent'
import ErrorMessageComponent from './error/ErrorMessageComponent'

// delay before controls are hidden while playing (ms)
const HIDE_CONTROLS_DELAY = 2000

/**
 * Component video player
 */
export default function VideoPlayerComponent() {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const videoToken = searchParams.get('media_token')
    const galleryName = searchParams.get('name')

    // references
    const videoRef = useRef(null)
    const playerRef = useRef(null)
    const controlsTimerRef = useRef(null)
    const resumeRef = useRef({ time: 0, play: false, refreshedAt: 0 })

    // data states
    const [videos, setVideos] = useState([])
    const [mediaUrl, setMediaUrl] = useState(null)
    const [mediaInfo, setMediaInfo] = useState(null)

    // status states
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    // player states
    const [isPlaying, setIsPlaying] = useState(false)
    const [duration, setDuration] = useState(0)
    const [currentTime, setCurrentTime] = useState(0)
    const [volume, setVolume] = useState(0.85)
    const [isMuted, setIsMuted] = useState(false)
    const [isFullscreen, setIsFullscreen] = useState(false)
    const [showControls, setShowControls] = useState(true)

    // get temporary url of video file
    const fetchVideoUrl = async () => {
        const data = await apiRequest('/api/media/presigned?media_token=' + encodeURIComponent(videoToken))
        return data.url
    }

    // fetch video details
    useEffect(() => {
        let active = true
        const fetchVideo = async () => {
            setLoading(true)
            setError(null)
            setCurrentTime(0)
            setDuration(0)
            setIsPlaying(false)
            resumeRef.current = { time: 0, play: false, refreshedAt: 0 }
            try {
                const [info, url] = await Promise.all([
                    apiRequest('/api/media/info?media_token=' + encodeURIComponent(videoToken)),
                    fetchVideoUrl()
                ])
                if (active) {
                    setMediaInfo(info.media_info)
                    setMediaUrl(url)
                }
            } catch (error) {
                if (DEV_MODE) {
                    console.log('Error to fetch video: ' + error)
                }
                if (active) {
                    setError('Unable to load video')
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }
        fetchVideo()
        return () => {
            active = false
        }
    }, [videoToken])

    // fetch other videos of the same gallery
    useEffect(() => {
        if (!galleryName) {
            return
        }
        apiRequest('/api/gallery/data?gallery_name=' + encodeURIComponent(galleryName))
            .then((data) => setVideos(data.gallery_data.filter((item) => !isImage(item))))
            .catch(() => setVideos([]))
    }, [galleryName])

    // get previous and next video
    const [previousVideo, nextVideo] = useMemo(() => {
        const index = videos.findIndex((item) => item.token === videoToken)
        return index === -1 ? [undefined, undefined] : [videos[index - 1], videos[index + 1]]
    }, [videos, videoToken])

    const openVideo = (video) => {
        if (video) {
            navigate(getVideoPath(galleryName, video.token), { replace: true })
        }
    }

    // synchronize volume with player
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.volume = volume
            videoRef.current.muted = isMuted
        }
    }, [volume, isMuted, mediaUrl, loading])

    // detect fullscreen changes
    useEffect(() => {
        const handleChange = () => setIsFullscreen(document.fullscreenElement !== null)
        document.addEventListener('fullscreenchange', handleChange)
        return () => {
            document.removeEventListener('fullscreenchange', handleChange)
            clearTimeout(controlsTimerRef.current)
        }
    }, [])

    // show controls and hide them later if video is playing
    const revealControls = () => {
        setShowControls(true)
        clearTimeout(controlsTimerRef.current)
        controlsTimerRef.current = setTimeout(() => {
            if (videoRef.current && !videoRef.current.paused) {
                setShowControls(false)
            }
        }, HIDE_CONTROLS_DELAY)
    }

    const togglePlay = () => {
        const video = videoRef.current
        if (video === null) {
            return
        }
        if (video.paused) {
            video.play().catch(() => setIsPlaying(false))
        } else {
            video.pause()
        }
        revealControls()
    }

    const seekTo = (time) => {
        const video = videoRef.current
        if (video === null || !Number.isFinite(video.duration)) {
            return
        }
        video.currentTime = Math.min(Math.max(time, 0), video.duration)
        setCurrentTime(video.currentTime)
        revealControls()
    }

    const changeVolume = (value) => {
        setVolume(Math.min(Math.max(value, 0), 1))
        setIsMuted(false)
        revealControls()
    }

    const toggleMute = () => {
        setIsMuted(!isMuted)
        revealControls()
    }

    const toggleFullscreen = () => {
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {})
        } else {
            playerRef.current?.requestFullscreen().catch(() => {})
        }
    }

    // temporary url expires, so the first error after a while only means that new one is needed
    const handleError = async () => {
        const video = videoRef.current
        const resume = resumeRef.current
        if (Date.now() - resume.refreshedAt < 10000) {
            setError('Unable to play video')
            return
        }
        resumeRef.current = { time: video?.currentTime ?? 0, play: isPlaying, refreshedAt: Date.now() }
        try {
            setMediaUrl(await fetchVideoUrl())
        } catch {
            setError('Unable to play video')
        }
    }

    const handleLoadedMetadata = () => {
        const video = videoRef.current
        const resume = resumeRef.current
        setDuration(video.duration)
        if (resume.time > 0) {
            video.currentTime = resume.time
        }
        if (resume.play) {
            video.play().catch(() => setIsPlaying(false))
        }
    }

    // keyboard control
    useEffect(() => {
        const handleKey = (event) => {
            if (event.ctrlKey || event.altKey || event.metaKey || videoRef.current === null) {
                return
            }

            // space and arrows belong to the focused control
            const isControl = event.target.closest?.('input, select, textarea, button, a') !== null
            const time = videoRef.current.currentTime
            const actions = {
                ' ': togglePlay,
                'k': togglePlay,
                'ArrowLeft': () => seekTo(time - 5),
                'ArrowRight': () => seekTo(time + 5),
                'j': () => seekTo(time - 10),
                'l': () => seekTo(time + 10),
                'ArrowUp': () => changeVolume(volume + 0.05),
                'ArrowDown': () => changeVolume(volume - 0.05),
                'm': toggleMute,
                'f': toggleFullscreen,
                'PageUp': () => openVideo(previousVideo),
                'PageDown': () => openVideo(nextVideo)
            }
            const action = actions[event.key]
            if (action && !(isControl && (event.key === ' ' || event.key.startsWith('Arrow')))) {
                event.preventDefault()
                action()
            }
        }
        window.addEventListener('keydown', handleKey)
        return () => window.removeEventListener('keydown', handleKey)
    })

    // render loading component
    if (loading) {
        return <LoadingComponent/>
    }

    // render error message
    if (error) {
        return <ErrorMessageComponent message={error}/>
    }

    const isSilent = isMuted || volume === 0

    return (
        <div
            className={`video-player ${showControls || !isPlaying ? '' : 'controls-hidden'}`}
            ref={playerRef}
            onMouseMove={revealControls}
        >
            <video
                ref={videoRef}
                src={mediaUrl}
                playsInline
                onClick={togglePlay}
                onDoubleClick={toggleFullscreen}
                onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime ?? 0)}
                onLoadedMetadata={handleLoadedMetadata}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={handleError}
            >
                Your browser does not support the video tag.
            </video>

            {/* title line */}
            <div className="player-top">
                <span className="media-name">{mediaInfo.name}</span>
                {galleryName &&
                    <button
                        type="button"
                        className="icon-button"
                        onClick={() => navigate(getGalleryPath(galleryName))}
                        aria-label="Close"
                        title="Close"
                    >
                        <IconComponent name="close"/>
                    </button>
                }
            </div>

            {/* big play button */}
            {!isPlaying &&
                <button type="button" className="player-play" onClick={togglePlay} aria-label="Play">
                    <IconComponent name="play" size={32}/>
                </button>
            }

            {/* previous and next video */}
            {previousVideo &&
                <button type="button" className="player-side previous" onClick={() => openVideo(previousVideo)} aria-label="Previous video">
                    <IconComponent name="chevron-left" size={28}/>
                </button>
            }
            {nextVideo &&
                <button type="button" className="player-side next" onClick={() => openVideo(nextVideo)} aria-label="Next video">
                    <IconComponent name="chevron-right" size={28}/>
                </button>
            }

            {/* bottom controls */}
            <div className="player-controls">
                <input
                    type="range"
                    className="slider player-seek"
                    min="0"
                    max={duration || 0}
                    step="0.01"
                    value={Math.min(currentTime, duration || 0)}
                    style={{ '--value': `${duration ? (currentTime / duration) * 100 : 0}%` }}
                    onChange={(event) => seekTo(parseFloat(event.target.value))}
                    aria-label="Seek"
                />
                <div className="controls-row">
                    <button type="button" className="icon-button" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
                        <IconComponent name={isPlaying ? 'pause' : 'play'}/>
                    </button>
                    <button type="button" className="icon-button" onClick={toggleMute} aria-label={isSilent ? 'Unmute' : 'Mute'}>
                        <IconComponent name={isSilent ? 'volume-x' : 'volume'}/>
                    </button>
                    <input
                        type="range"
                        className="slider player-volume"
                        min="0"
                        max="1"
                        step="0.01"
                        value={isMuted ? 0 : volume}
                        style={{ '--value': `${isMuted ? 0 : volume * 100}%` }}
                        onChange={(event) => changeVolume(parseFloat(event.target.value))}
                        aria-label="Volume"
                    />
                    <span className="player-time">{formatTime(currentTime)} / {formatTime(duration)}</span>
                    <button
                        type="button"
                        className="icon-button player-fullscreen"
                        onClick={toggleFullscreen}
                        aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
                    >
                        <IconComponent name={isFullscreen ? 'minimize' : 'maximize'}/>
                    </button>
                </div>
            </div>
        </div>
    )
}
