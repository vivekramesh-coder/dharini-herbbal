import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, SkipForward } from 'lucide-react';
import './JourneyReels.css';
import { useLanguage } from '../context/LanguageContext';

const DEFAULT_REELS = [
  'https://vedanmart.com/videos/new1.mp4',
  'https://vedanmart.com//videos/new4..mp4',
];

const DEFAULT_PARAGRAPHS = [
  "He never lets today's limits define tomorrow's possibilities. With a curious mind, a clear vision and an unwavering drive, he turns ideas into progress. For him, every milestone is a stepping stone to something greater. His journey reflects a simple belief: the best is always yet to come.",
];

export default function JourneyReels({
  reels = DEFAULT_REELS,
  eyebrow,
  titleLines = ['The First Employee.', 'The Driving Force.'],
  paragraphs = DEFAULT_PARAGRAPHS,
  closingLines = ['FROM SOIL, THROUGH FARMERS, TO CONSUMERS.'],
  autoplayOnMount = true,
  silentMode = false
}) {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const frameRef = useRef(null);
  const headingRef = useRef(null);
  const videoRefs = useRef([]);
  const mutedRef = useRef(true);
  const userPausedRef = useRef(false);
  const inViewRef = useRef(autoplayOnMount);
  const isSeekingRef = useRef(false);
  const lastValidTimeRef = useRef(0);
  const retryCountRef = useRef(0);

  const getActive = useCallback(() => videoRefs.current[activeIndex], [activeIndex]);

  const safePlay = useCallback((video) => {
    if (!video) return;
    const p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'NotAllowedError' && !video.muted) {
          video.muted = true;
          mutedRef.current = true;
          setIsMuted(true);
          video.play().catch(() => {});
        }
      });
    }
  }, []);

  // Active reel maarumbodhu from 0 play aagum
  useEffect(() => {
    lastValidTimeRef.current = 0;
    retryCountRef.current = 0;

    videoRefs.current.forEach((video, i) => {
      if (!video) return;
      if (i === activeIndex) {
        if (video.currentTime > 0) video.currentTime = 0;
        video.muted = mutedRef.current;
        video.volume = 1;
        setProgress(0);
        if (!userPausedRef.current && inViewRef.current) safePlay(video);
        setIsPlaying(!video.paused);
      } else {
        video.pause();
        video.muted = true;
      }
    });
  }, [activeIndex, safePlay]);

  // Screen la theriyumbodhu play, scroll aana pause
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
        const video = videoRefs.current[activeIndex];
        if (!video) return;
        if (entry.isIntersecting) {
          if (!userPausedRef.current) safePlay(video);
        } else {
          video.pause();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, [activeIndex, safePlay]);

  
  // Fade in the "Our Journey" heading once
  useEffect(() => {
    const el = headingRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      el.classList.add('is-visible');
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        el.classList.add('is-visible');
        observer.disconnect();
      }
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // ---- Controls ----
  const toggleMute = () => {
    const video = getActive();
    const next = !mutedRef.current;
    mutedRef.current = next;
    setIsMuted(next);
    if (video) {
      video.muted = next;
      video.volume = 1;
      if (!next && video.paused && !userPausedRef.current) safePlay(video);
    }
  };

  const togglePlay = () => {
    const video = getActive();
    if (!video) return;
    if (video.paused) {
      userPausedRef.current = false;
      safePlay(video);
    } else {
      userPausedRef.current = true;
      video.pause();
    }
  };

  const restartActiveReel = useCallback(() => {
    const video = getActive();
    if (!video) return;
    lastValidTimeRef.current = 0;
    retryCountRef.current = 0;
    video.currentTime = 0;
    video.muted = mutedRef.current;
    setProgress(0);
    if (!userPausedRef.current && inViewRef.current) safePlay(video);
  }, [getActive, safePlay]);

  const nextReel = useCallback(() => {
    if (reels.length <= 1) {
      // Single reel (like new2.mp4): Skip button skips +10s (or restarts if near end)
      const video = getActive();
      if (!video || !video.duration) {
        restartActiveReel();
        return;
      }
      if (video.currentTime + 10 >= video.duration - 0.5) {
        restartActiveReel();
      } else {
        video.currentTime = video.currentTime + 10;
        setProgress((video.currentTime / video.duration) * 100);
        if (!userPausedRef.current && inViewRef.current) safePlay(video);
      }
      return;
    }
    setActiveIndex((prev) => (prev + 1) % reels.length);
  }, [reels.length, getActive, restartActiveReel, safePlay]);

  const handleSeekStart = () => {
    isSeekingRef.current = true;
  };

  const handleSeekEnd = () => {
    isSeekingRef.current = false;
    const video = getActive();
    if (video && !userPausedRef.current && inViewRef.current && video.paused) {
      safePlay(video);
    }
  };

  const handleSeek = (e) => {
    const video = getActive();
    if (!video || !video.duration) return;
    const pct = Number(e.target.value);
    const targetTime = Math.min((pct / 100) * video.duration, Math.max(0, video.duration - 0.15));
    lastValidTimeRef.current = targetTime;
    video.currentTime = targetTime;
    setProgress(pct);
    if (!userPausedRef.current && inViewRef.current && video.paused) {
      safePlay(video);
    }
  };

  // ---- Video events ----
  const handleTimeUpdate = (index) => (e) => {
    if (index !== activeIndex || isSeekingRef.current) return;
    const v = e.currentTarget;
    lastValidTimeRef.current = v.currentTime;
    if (v.duration) setProgress((v.currentTime / v.duration) * 100);
  };

  const handlePlay = (index) => () => {
    if (index === activeIndex) {
      retryCountRef.current = 0;
      setIsPlaying(true);
    }
  };

  const handlePause = (index) => () => {
    if (index === activeIndex && !isSeekingRef.current) setIsPlaying(false);
  };

  // Seek pannadhuku apram stuck aagama auto-resume panna
  const handleSeekedOrCanPlay = (index) => (e) => {
    if (index !== activeIndex) return;
    const video = e.currentTarget;
    if (!userPausedRef.current && inViewRef.current && video.paused) {
      safePlay(video);
    }
  };

  // Video full-ah mudinja mattume next reel / loop pogum; 30s la stream drop aana recover pannum
  const handleEnded = (index) => (e) => {
    if (index !== activeIndex) return;
    const video = e.currentTarget;

    if (video.duration && video.currentTime < video.duration - 1.5 && retryCountRef.current < 2) {
      retryCountRef.current += 1;
      const resumeAt = lastValidTimeRef.current || video.currentTime;
      const onLoaded = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.currentTime = resumeAt;
        if (!userPausedRef.current && inViewRef.current) safePlay(video);
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.load();
      return;
    }

    if (reels.length <= 1) {
      restartActiveReel();
    } else {
      setActiveIndex((prev) => (prev + 1) % reels.length);
    }
  };

  return (
    <section className="journey-reels">
      {/* Left Column: Story Text */}
      <div className="journey-reels-text">
        <p
          ref={eyebrow ? undefined : headingRef}
          className={`journey-reels-eyebrow ${eyebrow ? '' : 'is-journey-heading'}`}
        >
          <span>{eyebrow || t('journeySub')}</span>
        </p>
        <h3 className="journey-reels-title">
          {titleLines.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </h3>
        <div className="journey-reels-body">
          {paragraphs.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        <p className="journey-reels-closing">
          {closingLines.map((line, i) => (
            <span key={i} className="journey-reels-closing-line">
              {line}
            </span>
          ))}
        </p>
      </div>

      {/* Right Column: Video Reel with Mute, Play/Pause, Seek & Skip */}
      <div className="journey-reels-frame" ref={frameRef}>
        {reels.map((src, index) => (
          <video
            key={src}
            ref={(el) => (videoRefs.current[index] = el)}
            src={src}
            className={`journey-reel ${index === activeIndex ? 'is-active' : ''}`}
            muted
            autoPlay={autoplayOnMount && index === 0}
            playsInline
            preload="auto"
            onClick={!silentMode && index === activeIndex ? togglePlay : undefined}
            onTimeUpdate={handleTimeUpdate(index)}
            onPlay={handlePlay(index)}
            onPause={handlePause(index)}
            onSeeked={handleSeekedOrCanPlay(index)}
            onCanPlay={handleSeekedOrCanPlay(index)}
            onEnded={handleEnded(index)}
            aria-label={`Dharani Herbbals journey reel ${index + 1}`}
          />
        ))}

        {/* Sound ON / OFF */}

        {!silentMode && (
          <>

        <button
          type="button"
          className={`journey-reel-sound ${isMuted ? 'is-muted' : ''}`}
          onClick={toggleMute}
          aria-label={isMuted ? 'Turn sound on' : 'Turn sound off'}
          aria-pressed={!isMuted}
        >
          {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>

        {/* Media controller bar */}
        <div className="journey-reel-controls">
          <button
            type="button"
            className="journey-reel-btn"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} />}
          </button>

          <input
            type="range"
            className="journey-reel-seek"
            min="0"
            max="100"
            step="0.1"
            value={progress}
            onMouseDown={handleSeekStart}
            onTouchStart={handleSeekStart}
            onMouseUp={handleSeekEnd}
            onTouchEnd={handleSeekEnd}
            onChange={handleSeek}
            aria-label="Seek video"
            style={{ '--seek-progress': `${progress}%` }}
          />

          <button
            type="button"
            className="journey-reel-btn"
            onClick={nextReel}
            aria-label={reels.length > 1 ? 'Next video' : 'Skip forward 10 seconds'}
          >
            <SkipForward size={18} />
          </button>
        </div>
        </>
        )}
      </div>
    </section>
  );
}